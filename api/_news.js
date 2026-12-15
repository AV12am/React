// CONTEXT News — one issue a day, made at 17:00 Kyiv time, each section from its own open sources. Served by
// api/pulse.js (the Hobby plan allows 12 functions per deployment; files starting with «_» are not routes):
//
// GET /api/pulse?news=1              → { v, at, for, sections: [{ id, part, title, items }] } — open, no sign-in
//                                      (public news from open sources, for the standalone page news.html)
// GET /api/pulse?news=1&img=<url>    a thumbnail of the current issue, for PDF and Word (only pictures it holds)
// GET /api/pulse?news=1&status=1     how the last making went (no model asked)
// GET /api/pulse?news=1&imgcheck=<url> whether one of its pictures has words on it (the picture model's yes / no)
//
// There is no refresh: the issue stays as it is until the next 17:00. The first request after 17:00 — the daily
// cron (vercel.json) or the first reader — makes the next one; a lock keeps two requests from making it twice.
//
// Each item: { title, url, domain, at, image, summary, ai } — summary is a 2–3 sentence Ukrainian retelling by
// Cloudflare Workers AI from the item's own feed text (src/lib/news.js), or that text shortened when the model
// is not available. Section 1 is the day's key news, chosen by the model from the headlines of all the others.
import { json, db, env, caller } from './_core.js';
import Anthropic from '@anthropic-ai/sdk';
import sample from '../src/news/sample.js';
import { refreshAlerts } from './_alerts.js';
import { SECTIONS, PER_SECTION, POOL, FRESH, offTopic, KEY_COUNT, parseNewsFeed, pickItems, pageImage, summaryPrompt, readSummaries, translatePrompt, readTranslations, outlets, host, keepPrompt, readKeep, keyPrompt, eventsPrompt, repeatsPrompt, readRepeats, storiesPrompt, readStories, storyCap, readEvents, sameEvents, dropRepeats, checkGroups, readPick, fitItems, issueTime, kyivDay, findReport, reportPrompt, composeReport, sharedWords, needsFix, fixPrompt, nameSource, nameSourceEn, emptyNews, speakerOf, brokenSummary, roundUp, talksNews, offSection, talksVenue, LEAD_IMAGE, ruPicture, nightReport, airTally } from '../src/lib/news.js';


const MIN = 60000;
const VERSION = 35; // (one big story capped per section and per issue — a rule of the making, not a new version) 35: 35: a section takes up to twelve candidates, a second look under ten; «1.» off every retelling; a speaker named first in a headline counted; 34: 34: the last 24 hours only, never the day before; a section short of news looks at a bigger pool of the day; what a section never takes is barred before the editor, so it holds no place; 32: 32: one news per talks across the issue, list numbers off the summaries; 31: 31: names as the source gives them (no first names or posts from memory), shelling and foreign politicians out of 4.1, explainers and other armies' purchases out of 4.2, partners' aid out of 2.1, one news per talks in a section; 30: 30: a summary cut off («…», «[лише заголовок]») or about someone else than the headline's speaker out, round-ups of the day out of the sections, peace talks out of 4.2; 29: 29: one speaker once in a section, a news with no details out, «російське ЗМІ / видання» named, consumer prices, rents and PR out of 4.1, trifles out of 3 and of the key news; 28: sport kept out (trampoline, gymnastics, football…), Russian outlets named at a sentence's end and in English, Latin place names and G7 / G20 set right, aid decisions not in section 3, civil industry not in 4.2, consequences of one event counted as a repeat; 27: Russian outlets named, English words and mixed letters set right, «ВСУ» told as Ukraine's army; 26: 26: no news about russia among the key news; section 3 repeating another section gives way; // 23: 4.2 reads the big newsrooms and takes the supply news first; 22: photos: only real photographs from the archive, text only when it covers the picture, Russian sites' own pictures kept; 21: a repeat is kept in the thinnest section; 5.2 judged by headline; 20: the editor scores 2 / 1 / 0, a short section takes the partly-on-topic ones; 19: a quiet day reaches back to 48 hours; 18: news of the last 24 hours only, no analysis; fewer false repeats; the key news picked after repeats; archive photos checked to fit the news, else the plain picture
const ACCOUNT = env.CF_ACCOUNT_ID || env.R2_ACCOUNT_ID || '';
const TOKEN = env.CF_AI_TOKEN || '';
const MODEL = env.CF_AI_MODEL || '@cf/meta/llama-3.3-70b-instruct-fp8-fast';
// A small model that sees pictures: it tells a clean photo from one with words on it (about 256 tokens a picture).
// The first one this account may use is kept (not every account is let in to every model).
const VISIONS = env.CF_AI_VISION_MODEL ? [env.CF_AI_VISION_MODEL] : ['@cf/meta/llama-4-scout-17b-16e-instruct', '@cf/mistralai/mistral-small-3.1-24b-instruct', '@cf/google/gemma-3-12b-it'];
const UA = 'ReactionCore/1.0 (+https://reactioncore.uk/news; news digest)'; // who asks, with a page to find out more (Wikimedia's policy)

const read = async (id = 'issue') => (await db(`core_docs?kind=eq.news&id=eq.${id}&select=doc`).catch(() => []))[0]?.doc || null;
const put = (doc, id) => db('core_docs?on_conflict=kind,id', { method: 'POST', prefer: 'resolution=merge-duplicates,return=minimal', body: { kind: 'news', id, doc: { ...doc, id, clearance: 0 } } }).catch(() => {});
// The archive: every good issue that goes on show is also kept under its day (Kyiv), «day-2026-11-18» — one per day,
// the last one of that day standing. Made without the model, a stand-in or a test issue never goes in.
// An issue goes under the day of its 17:00 only if it was made for it: in the hours before (prep) or after (retries).
// A good older issue kept on show while the day's one failed (its «for» moved to just before today's 17:00) is
// yesterday's news — it must not stand as today's in the archive.
export const madeFor = (doc) => !doc?.at || !doc?.for || Date.parse(doc.at) >= Date.parse(doc.for) - 3 * 3600 * 1000;
export const archiveDay = (doc) => {
  if (!doc?.sections?.some((x) => x.items?.length) || doc.degraded || doc.standIn || doc.stale || !doc.for || !madeFor(doc)) return '';
  const d = kyivDay(Date.parse(doc.for));
  return `${d.year}-${String(d.month).padStart(2, '0')}-${String(d.day).padStart(2, '0')}`;
};
// The day's issue goes into the archive at 21:00 Kyiv (four hours after its 17:00) — as it stands then; the next
// morning's figures added to the issue on show do not reach the archived copy. A remake for that day made later
// (a retry after a failed 17:00) replaces it.
export const ARCHIVE_AFTER = 4 * 3600 * 1000;
async function archiveIfDue(doc, now = Date.now()) {
  const day = doc?.v === VERSION ? archiveDay(doc) : '';
  if (!day || now < Date.parse(doc.for) + ARCHIVE_AFTER) return '';
  const had = await read(`day-${day}`);
  if (had?.at === doc.at) return day; // this very issue is there already
  const clean = { ...doc };
  delete clean.leadsAt;
  await put({ ...clean, archivedAt: new Date(now).toISOString() }, `day-${day}`);
  return day;
}
const keep = async (doc, id = 'issue') => {
  await put(doc, id);
  if (id === 'issue') await archiveIfDue(doc);
};

// Insert-if-absent, then read back: the request whose mark is in the row made the claim.
async function claim(now) {
  const id = `make-${issueTime(now)}-${Math.floor(now / (10 * MIN))}`;
  const mark = `${now}-${Math.random().toString(36).slice(2)}`;
  try {
    await db('core_docs?on_conflict=kind,id', { method: 'POST', prefer: 'resolution=ignore-duplicates,return=minimal', body: { kind: 'news', id, doc: { id, mark, clearance: 0 } } });
    return (await read(id))?.mark === mark;
  } catch { return true; } // without the lock store, making it beats giving nothing
}

async function get(url, ms = 8000, accept = 'application/rss+xml, application/xml, text/xml, text/html') {
  const res = await fetch(url, { headers: { 'User-Agent': UA, Accept: accept }, redirect: 'follow', signal: AbortSignal.timeout(ms) });
  if (!res.ok) throw new Error(`${res.status}`);
  return res;
}
const feed = async (url) => { try { return parseNewsFeed(await (await get(url)).text()); } catch { return []; } };

// An item without a picture in its feed: the article page's own preview picture (og:image).
async function withImage(x) {
  if (x.image) return x;
  try {
    const res = await get(x.url, 6000, 'text/html');
    const reader = res.body.getReader();
    let html = '';
    while (html.length < 250000) { const { done, value } = await reader.read(); if (done) break; html += new TextDecoder().decode(value); if (/<\/head>/i.test(html)) break; }
    reader.cancel().catch(() => {});
    return { ...x, image: pageImage(html) };
  } catch { return x; }
}

// The article's own paragraphs (the first few thousand characters) — for the numbers of an official report.
async function articleText(url) {
  try {
    const res = await get(url, 7000, 'text/html');
    const html = (await res.text()).slice(0, 600000).replace(/<(script|style|noscript)[^>]*>[\s\S]*?<\/\1>/gi, ' ');
    const paras = [...html.matchAll(/<p[^>]*>([\s\S]*?)<\/p>/gi)].map((m) => m[1].replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim()).filter((t) => t.length > 40);
    return paras.join('\n').slice(0, 3500);
  } catch { return ''; }
}

// A feed that gives only a headline (or a line under it) leaves the model one fact to retell — one sentence.
// Such a news is read from its own page first, so that its retelling has the two or three sentences of the rest.
export const THIN = 300;
async function fuller(x) {
  const own = String(x.text || '').replace(/\s+/g, ' ').trim();
  if (own.length >= THIN || !x.url || left() < 45000) return x;
  const page = (await articleText(x.url)).split('\n').filter((t) => !/cookie|subscribe|newsletter|підпис|передплат|подпис|реклам|telegram|телеграм|©|всі права|все права|all rights|читайте також|читайте также|read more/i.test(t)).join('\n');
  // The page's paragraphs are taken only when they add to what the feed gave (not a cookie notice or a menu).
  return page.length > own.length + 120 ? { ...x, text: `${own}\n${page.slice(0, 1200)}` } : x;
}

// The model's free allowance is counted per day (it renews at 00:00 UTC). Once it is spent, nothing more is asked
// that day — every further call fails at once instead of costing a round trip; a passing fault (a 5xx, a timeout)
// is asked once more. A refusal of the request itself (400, 403) is not asked again.
// Cloudflare says the allowance renews at 00:00 UTC, but on 1 Nov it still answered «spent» at 00:21 UTC — so a
// spent answer holds for an hour, not for the rest of the day: the retries later in the night can still make it.
const SPENT_FOR = 60 * 60 * 1000;
let spentAt = 0;
export const aiSpent = () => Date.now() - spentAt < SPENT_FOR;
export const resetSpent = () => { spentAt = 0; }; // for the tests
export const SPENT = /neurons|daily free allocation|\b429\b/;
// The function may run 120 s; the making keeps to 105 s so that whatever was made is still saved. Every request to
// the model is cut at the time left, and nothing is asked once it is up.
let deadline = Infinity;
const left = () => deadline - Date.now();
export const setDeadline = (at) => { deadline = at; };
// Claude Haiku 5.5 stands in when Cloudflare cannot answer (its free allowance spent, a fault, a refused model):
// the same request, the same answer shape. Only on the server, with ANTHROPIC_API_KEY set in Vercel.
const CLAUDE = 'claude-haiku-5-5';
// The key's variable in Vercel: ANTHROPIC_API_KEY, or context_new (the name it was first saved under).
const claudeKey = () => env.ANTHROPIC_API_KEY || env.context_new || '';
const claudeOn = () => Boolean(claudeKey());
let claudeClient = null;
export const canAsk = () => (on() && !aiSpent()) || claudeRoom();
// Our requests are written chat-style ({ role: 'system' | 'user', content }); Claude takes the system text apart
// and a picture as an image block.
export function toClaude(messages) {
  const system = messages.filter((m) => m.role === 'system').map((m) => m.content).join('\n\n');
  const rest = messages.filter((m) => m.role !== 'system').map((m) => ({
    role: m.role === 'assistant' ? 'assistant' : 'user',
    content: Array.isArray(m.content) ? m.content.map((c) => {
      if (c.type !== 'image_url') return { type: 'text', text: c.text };
      const [, media, data] = /^data:([^;]+);base64,(.*)$/s.exec(c.image_url.url) || [];
      return media ? { type: 'image', source: { type: 'base64', media_type: media, data } } : { type: 'image', source: { type: 'url', url: c.image_url.url } };
    }) : m.content,
  }));
  return { system, messages: rest };
}
async function askClaude(messages, maxTokens) {
  if (left() < 4000) { timedOut = true; throw new Error('AI time up'); }
  claudeClient ||= new Anthropic({ apiKey: claudeKey(), maxRetries: 1 });
  const { system, messages: msgs } = toClaude(messages);
  try {
    const res = await claudeClient.messages.create({
      model: CLAUDE,
      max_tokens: maxTokens,
      // Short, fixed-format answers (JSON, yes/no): no thinking, low effort — cheaper and faster.
      thinking: { type: 'disabled' },
      output_config: { effort: 'low' },
      ...(system ? { system } : {}),
      messages: msgs,
    }, { timeout: Math.max(1000, Math.min(40000, left() - 2000)) });
    if (res.stop_reason === 'refusal') throw new Error('Claude refused');
    claudeUsed++;
    // Haiku 5.5: $0.10 per million tokens in, $0.50 out (prompts under 100K).
    claudeUSD += ((res.usage?.input_tokens || 0) * 0.10 + (res.usage?.output_tokens || 0) * 0.50) / 1e6;
    return res.content.filter((b) => b.type === 'text').map((b) => b.text).join('');
  } catch (e) {
    if (e instanceof Anthropic.APIError) throw new Error(`Claude ${e.status ?? ''} ${String(e.message).slice(0, 80)}`);
    if (left() < 4000) timedOut = true;
    throw e;
  }
}
let claudeUsed = 0;
let claudeUSD = 0;
// Claude Haiku is the first choice; one issue may spend at most 3 cents on it — past that, and whenever Haiku
// cannot answer, Cloudflare's free model takes the request.
export const CLAUDE_CAP_USD = 0.03;
const claudeRoom = () => claudeOn() && claudeUSD < CLAUDE_CAP_USD;

async function ask(messages, maxTokens, model = MODEL, retry = 1) {
  if (claudeRoom()) {
    try { return await askClaude(messages, maxTokens); } catch (e) {
      if (/time up/.test(String(e?.message)) || !on()) throw e;
    }
  }
  return askCloudflare(messages, maxTokens, model, retry);
}
async function askCloudflare(messages, maxTokens, model = MODEL, retry = 1) {
  if (!on()) throw new Error('AI off');
  if (aiSpent()) throw new Error('AI 429 daily neurons spent');
  if (left() < 4000) { timedOut = true; throw new Error('AI time up'); }
  let res, data;
  try {
    res = await fetch(`https://api.cloudflare.com/client/v4/accounts/${ACCOUNT}/ai/run/${model}`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${TOKEN}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ messages, max_tokens: maxTokens, temperature: 0.1 }),
      signal: AbortSignal.timeout(Math.max(1000, Math.min(28000, left() - 2000))),
    });
    data = await res.json().catch(() => ({}));
  } catch (e) {
    if (retry > 0 && left() > 20000) { await new Promise((r) => setTimeout(r, 1500)); return askCloudflare(messages, maxTokens, model, retry - 1); }
    if (left() < 4000) timedOut = true;
    throw new Error(`AI network ${String(e?.message || e).slice(0, 60)}`);
  }
  if (!res.ok) {
    const msg = `AI ${res.status} ${JSON.stringify(data.errors || '').slice(0, 100)}`;
    if (res.status === 429 || SPENT.test(msg)) { spentAt = Date.now(); throw new Error(msg); }
    if (res.status >= 500 && retry > 0 && left() > 20000) { await new Promise((r) => setTimeout(r, 1500)); return askCloudflare(messages, maxTokens, model, retry - 1); }
    throw new Error(msg);
  }
  spend(model, data.result?.usage, messages, data.result?.response);
  return data.result?.response;
}

// What this making has spent, by the models' own token counts (Cloudflare's neurons per million tokens, in / out).
// The free allowance is 10,000 a day; the optional picture check runs only while enough is left for it.
const RATES = { 'llama-3.3': [26668, 204805], 'llama-4-scout': [24545, 77273], 'mistral-small': [31876, 50488], 'gemma-3': [31371, 50560] };
let spent = 0;
let timedOut = false;
export const spentNeurons = () => Math.round(spent);
export const resetNeurons = () => { spent = 0; timedOut = false; claudeUsed = 0; claudeUSD = 0; sumErrs.length = 0; };
function spend(model, usage, messages, answer) {
  const [rin, rout] = Object.entries(RATES).find(([k]) => model.includes(k))?.[1] || RATES['llama-3.3'];
  const tin = usage?.prompt_tokens ?? JSON.stringify(messages).length / 3;
  const tout = usage?.completion_tokens ?? String(answer || '').length / 3;
  spent += (tin * rin + tout * rout) / 1e6;
}
const on = () => Boolean(ACCOUNT && TOKEN);
const any = () => on() || claudeOn(); // some model can be asked

// Every news gets its Ukrainian retelling: one request for the section, then the ones it left without a
// retelling (a reply cut short, a malformed list) asked again, three at a time. Why any stayed without one is noted.
const sumErrs = [];
async function summarize(items, tries = 2) {
  if (!any() || !items.length) return readSummaries('', items);
  let out;
  try { out = readSummaries(await ask(summaryPrompt(items), 4000), items); } catch (e) {
    sumErrs.push(String(e?.message || e).slice(0, 80));
    out = readSummaries('', items);
  }
  for (let round = 1; round < tries + 1; round++) {
    const missing = out.map((x, i) => (x.ai ? -1 : i)).filter((i) => i >= 0);
    if (!missing.length || left() < 30000 || !canAsk()) break;
    for (let a = 0; a < missing.length; a += 3) {
      const part = missing.slice(a, a + 3);
      try {
        const again = readSummaries(await ask(summaryPrompt(part.map((i) => items[i])), 2000), part.map((i) => items[i]));
        part.forEach((i, j) => { if (again[j].ai) out[i] = again[j]; });
      } catch (e) { sumErrs.push(String(e?.message || e).slice(0, 80)); }
    }
  }
  // The Russian outlet named instead of «a pro-Kremlin outlet»; English words or mixed letters set right.
  out.forEach((x, i) => { if (x.ai) x.text = nameSource(x.text, items[i].domain); });
  const bad = out.map((x, i) => (x.ai && needsFix(x.text) ? i : -1)).filter((i) => i >= 0);
  if (bad.length && canAsk() && left() > 20000) {
    try {
      const raw = await ask(fixPrompt(bad.map((i) => out[i].text)), 1500);
      const j = typeof raw === 'object' && raw ? raw : JSON.parse(String(raw).slice(String(raw).indexOf('{'), String(raw).lastIndexOf('}') + 1));
      bad.forEach((i, k) => { const t = String(j?.t?.[k] || '').trim(); if (t && !needsFix(t)) out[i] = { ...out[i], text: t }; });
    } catch (e) { sumErrs.push(`fix: ${String(e?.message || e).slice(0, 60)}`); }
  }
  // Still broken («Кремль… ні — Міноборони рф…»): never printed — the news falls back to its own text (shown only
  // when Ukrainian), and a spare takes its place.
  out.forEach((x, i) => { if (x.ai && needsFix(x.text)) { out[i] = readSummaries('', [items[i]])[0]; sumErrs.push('unfixed retelling dropped'); } });
  const left_ = out.filter((x) => !x.ai).length;
  if (left_) sumErrs.push(`${left_} of ${items.length} without a retelling`);
  return out;
}
async function translate(texts, tries = 2) {
  const none = { t: texts.map(() => ''), q: texts.map(() => '') };
  if (!any() || !texts.length) return none;
  try {
    const out = readTranslations(await ask(translatePrompt(texts), 2200), texts);
    if (tries > 1 && left() > 30000 && out.t.filter(Boolean).length < texts.length) return translate(texts, tries - 1); // missing ones: once more
    return out;
  } catch { return tries > 1 && left() > 30000 && canAsk() ? translate(texts, tries - 1) : none; }
}

// A news item with no picture of its own: a photo of its subject from Wikimedia Commons (an open,
// freely licensed archive), found by the short query the model gave with the English summary.
async function commonsImage(q) {
  if (!q) return '';
  try {
    const u = `https://commons.wikimedia.org/w/api.php?action=query&format=json&generator=search&gsrnamespace=6&gsrlimit=5&gsrsearch=${encodeURIComponent(`${q} filetype:bitmap`)}&prop=imageinfo&iiprop=url|mime&iiurlwidth=640`;
    const j = await (await get(u, 6000, 'application/json')).json();
    const pages = Object.values(j?.query?.pages || {}).sort((a, b) => (a.index || 0) - (b.index || 0));
    // Only a photo whose own name has a word of the search in it: Commons' search also turns up files that merely
    // mention a word in their description (a beach for «Zelensky Turkey generators»).
    const words = q.toLowerCase().split(/[^\p{L}\d]+/u).filter((w) => w.length >= 4);
    // Two words of the search in the name when it has two or more («China Forum», not any file with «China»).
    const need = Math.min(2, words.length);
    const named = (t) => { const n = String(t || '').toLowerCase().replace(/_/g, ' '); return words.filter((w) => n.includes(w.slice(0, Math.max(4, w.length - 2)))).length >= need; };
    // Photographs only: no maps, flags, emblems, logos, diagrams or satellite views (a black-and-sand map of
    // Western Sahara reads as a broken picture).
    const notPhoto = /\b(map|maps|locator|location|flag|coat of arms|emblem|logo|diagram|chart|graph|scheme|satellite|sat|topographic|relief|outline|blank|svg|icon|symbol|seal)\b|карта|прапор|герб/i;
    const hit = pages.find((p) => named(p.title) && !notPhoto.test(String(p.title).replace(/_/g, ' ')) && p.imageinfo?.[0] && /image\/jpeg/.test(p.imageinfo[0].mime || '') && p.imageinfo[0].thumburl);
    return hit?.imageinfo[0].thumburl || '';
  } catch { return ''; }
}

// Openverse: openly licensed photos from Flickr and other collections (many more than Commons alone), with the
// author and licence kept for the credit line. Photographs only, and a word of the search in the title.
async function openverseImage(q) {
  if (!q) return null;
  try {
    const u = `https://api.openverse.org/v1/images/?q=${encodeURIComponent(q)}&page_size=8&category=photograph&mature=false`;
    const j = await (await get(u, 6000, 'application/json')).json();
    const words = q.toLowerCase().split(/[^\p{L}\d]+/u).filter((w) => w.length >= 4);
    const named = (t) => { const n = String(t || '').toLowerCase(); return words.some((w) => n.includes(w.slice(0, Math.max(4, w.length - 2)))); };
    const hit = (j?.results || []).find((r) => named(r.title) && !/\b(map|flag|logo|diagram|chart|poster|screenshot)\b/i.test(r.title || '') && (r.thumbnail || r.url));
    if (!hit) return null;
    return { url: hit.thumbnail || hit.url, credit: [hit.creator, hit.license && `CC ${String(hit.license).toUpperCase()}`, hit.source].filter(Boolean).join(' · ') };
  } catch { return null; }
}

// GDELT: the world's news of the last two days, searched by words — a fresh photo of this very event from another
// newsroom (its page's own picture), where the feeds and the archives gave none. GDELT answers one question in five
// seconds, so the questions of one making wait their turn, and only the first few are asked.
const GDELT_DOC = 'https://api.gdeltproject.org/api/v2/doc/doc';
let gdeltNext = 0;
let gdeltAsked = 0;
export const resetGdelt = () => { gdeltAsked = 0; };
async function gdeltImages(q) {
  if (!q || gdeltAsked >= 8) return [];
  gdeltAsked++;
  const wait = Math.max(0, gdeltNext - Date.now());
  gdeltNext = Math.max(Date.now(), gdeltNext) + 5200;
  if (wait) await new Promise((r) => setTimeout(r, wait));
  if (left() < 20000) return [];
  try {
    const u = `${GDELT_DOC}?${new URLSearchParams({ query: q, mode: 'artlist', format: 'json', timespan: '2d', maxrecords: '10', sort: 'datedesc' })}`;
    const res = await get(u, 8000, 'application/json');
    const j = JSON.parse(await res.text());
    const words = q.toLowerCase().split(/[^\p{L}\d]+/u).filter((w) => w.length >= 4);
    const named = (t) => { const n = String(t || '').toLowerCase(); return words.filter((w) => n.includes(w.slice(0, Math.max(4, w.length - 2)))).length >= Math.min(2, words.length); };
    return (j?.articles || []).filter((a) => /^https:\/\//.test(a.socialimage || '') && named(a.title) && !/logo|placeholder|default|favicon|sprite/i.test(a.socialimage)).map((a) => a.socialimage).slice(0, 3);
  } catch { return []; }
}

const COMMON_CAPS = /^(The|This|That|These|According|After|Before|During|Ukraine’s|Russia’s|January|February|March|April|May|June|July|August|September|October|November|December|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday|President|Minister|Deputy|Office|Head|Leader|Supreme|Separate|Express|Federation|General|Staff|Defence|Forces|Ministry|Foreign|Republic)$/;
// A picture's bytes, only when it is one (and small enough to pass on).
async function fetchImage(u) {
  const res = await get(u, 8000, 'image/*');
  const type = res.headers.get('content-type') || '';
  const buf = await res.arrayBuffer();
  if (!/^image\//.test(type) || buf.byteLength > 4 * 1024 * 1024) throw new Error('not an image');
  return { type, buf };
}

// Whether a picture carries words: a headline card, a caption or slogan laid over it, a poster, a screenshot.
// true / false; null when it could not be told (no model, the picture unreadable) — such a picture stays.
// Only text that takes over the picture counts: a headline card, a quote laid across it, a poster, a screenshot.
// A small corner logo or watermark, a sign in the street, text on a uniform or a vehicle do not — a news photo
// keeps its place rather than giving way to a plain one.
export const TEXT_CHECK = 'Look at this picture. Is it mainly text or does large text cover a big part of it — a headline card, a quote or caption laid across the image, a poster, an infographic or a screenshot of text? A small logo or watermark in a corner, street signs, text on uniforms, vehicles or buildings do not count. Answer only yes or no.';
export let visionWhy = ''; // why the last check could not tell (for the imgcheck diagnosis)
// For an archive photo found by search, also whether it shows the news' own subject (not the Kremlin for a forum in China).
export const FIT_CHECK = (news) => `Look at this picture, meant to illustrate the news: «${String(news).slice(0, 300)}». Answer with two words. First: is it mainly text, or does large text cover a big part of it — a headline card, a quote laid across it, a poster, an infographic or a screenshot (a small corner logo or watermark, signs, text on uniforms or vehicles do not count)? yes or no. Second: is it a real photograph (not a map, flag, emblem, diagram or drawing) that shows this news' own subject — the very person, weapon or equipment, place, organisation or event named in it? A generic scene (a hospital corridor, an office, a street, people in folk costume, a landscape), another country's landmark or an unrelated person is no. Answer yes only when a reader would see at once that the photo is about this news. yes or no.`;
/** true: the picture is not to be used (words on it, or — with `news` given — not about that news). */
export async function hasText(url, deps = {}, news = '') {
  const run = deps.ask || ask;
  const spent = !deps.ask && !canAsk();
  if ((!deps.ask && !any()) || spent || !url || url.startsWith('/')) { visionWhy = spent ? 'spent' : 'off'; return null; }
  try {
    const { type, buf } = await (deps.fetchImage || fetchImage)(url);
    const data = `data:${type.split(';')[0]};base64,${Buffer.from(buf).toString('base64')}`;
    const msg = [{ role: 'user', content: [{ type: 'text', text: news ? FIT_CHECK(news) : TEXT_CHECK }, { type: 'image_url', image_url: { url: data } }] }];
    let r;
    for (;;) {
      try { r = await run(msg, news ? 8 : 4, VISIONS[0]); break; } catch (e) {
        // A model this account is not let in to, or one that takes no pictures: the next one, for good.
        if (VISIONS.length > 1 && /AI (403|400|404)/.test(String(e?.message))) { VISIONS.shift(); continue; }
        throw e;
      }
    }
    const a = String(r || '').trim().toLowerCase();
    visionWhy = `${VISIONS[0]}: ${a.slice(0, 40)}`;
    if (news) {
      const [t, f] = a.split(/[^a-zа-яії]+/).filter((w) => /^(yes|no|так|ні)$/.test(w));
      if (!t || !f) return null;
      return /^(yes|так)$/.test(t) || /^(no|ні)$/.test(f);
    }
    return /^(yes|так)/.test(a) ? true : /^(no|ні)/.test(a) ? false : null;
  } catch (e) {
    visionWhy = `${VISIONS[0]}: ${String(e?.message || e).slice(0, 200)}`;
    return null;
  }
}

// When nothing on the news' own subject is found, so that no news goes without a picture: not a general photo of a section's subject (the Kremlin under a forum in China misleads): the site's own plain
// picture, the CONTEXT nib on black, with no words on it.
export const PLAIN_IMAGE = '/news-img/plain.jpg';
// A Commons search for a news item: the names in its English summary (places, people, systems), else its title.
export function commonsQuery(x) {
  if (!x) return '';
  const words = (x.summary_en || '').match(/(?<![.!?]\s)(?<!^)\b[A-Z][\p{L}\d-]{2,}/gu) || [];
  const names = [...new Set(words.filter((w) => !COMMON_CAPS.test(w)))].slice(0, 3);
  return names.length >= 2 ? names.join(' ') : (x.title || '').split(/\s+/).slice(0, 6).join(' ');
}

// The first news of each section in turn — the key news when the model cannot choose.
function roundRobin(lists) {
  const out = [];
  for (let i = 0; i < POOL; i++) lists.forEach((l) => { if (i < l.length) out.push(l[i]); });
  return out;
}

export async function makeIssue(now = Date.now()) {
  const started = Date.now(); // the whole making must end within the function's 120 s
  resetNeurons();
  resetGdelt();
  setDeadline(started + 105 * 1000);
  const own = SECTIONS.filter((s) => !s.key);
  const urls = [...new Set(own.flatMap((s) => s.feeds))];
  const got = new Map(await Promise.all(urls.map(async (u) => [u, await feed(u)])));

  // 1. Candidates: each section's freshest news from its own verified outlets only.
  const norm = (x) => x.url.split('?')[0];
  // A section with a word list (2.1, 3, 5.1, 5.2) reads only the headlines that have its words: TASS and RIA give
  // a hundred news a day, most of them not about the war.
  // A news «not about Ukraine» (5.2) is judged by its headline: a conflict story that mentions Russia in passing stays.
  const fits = (x, s) => (!s.match || s.match.test(`${x.title} ${x.text}`)) && (!s.skip || !s.skip.test(x.title));
  // The last 24 hours only — the feeds give enough news in a day.
  // What a section never takes (its own «не підходить», checked by rule) is not offered to it at all — so it does
  // not hold a place that a fitting news could take, and may still go to the section it belongs to.
  const barred = (x, s) => offSection(s.id, x) || roundUp(x.title) || (s.id === 'defence' && talksNews(x));
  const allOf = own.map((s) => s.feeds.flatMap((u) => (got.get(u) || []).map((x) => ({ ...x, outlet: host(u) }))).filter((x) => !offTopic(x) && fits(x, s) && !barred(x, s)));
  const takeOf = (k, fresh) => pickItems(allOf[k], now, own[k].pool || POOL, own[k].pool ? (own[k].pool > 36 ? 12 : 8) : 4, fresh);
  const cands = own.map((s, k) => {
    return takeOf(k, FRESH);
  });
  // All candidates once (a feed two sections share gives the same news to both).
  const pool = [];
  const at = new Map();
  for (const x of cands.flat()) if (!at.has(norm(x))) { at.set(norm(x), pool.length); pool.push(x); }

  // 2. The editor, in small requests side by side: for each section, which of its candidates are plainly about
  //    its topic (yes or no); over all headlines together, the news telling the same event and the key news.
  const note = { sections: own.length, judged: 0, events: false };
  const [verdicts, events] = await Promise.all([
    Promise.all(own.map(async (s, k) => {
      if (!any() || !cands[k].length) return null;
      try { return readKeep(await ask(keepPrompt(s, cands[k]), 600), cands[k]); } catch (e) { note.err = String(e.message || e).slice(0, 120); return null; }
    })),
    (async () => {
      if (!any() || !pool.length) return null;
      try { return readEvents(await ask(eventsPrompt(pool), 1500), pool); } catch (e) { note.err = String(e.message || e).slice(0, 120); return null; }
    })(),
  ]);
  note.judged = verdicts.filter(Boolean).length;
  note.events = Boolean(events);
  // Each news to the first section (Chapter 3 first) that keeps it; without the editor's answer, the section's keyword rule.
  const sec = pool.map(() => null);
  const order = own.map((s, k) => k).sort((a, b) => Number(Boolean(own[b].first)) - Number(Boolean(own[a].first)));
  for (const k of order) {
    cands[k].forEach((x, i) => {
      const said = verdicts[k]?.[i];
      const keep = said === undefined ? fits(x, own[k]) : said === true;
      const p = at.get(norm(x));
      if (keep && !sec[p]) sec[p] = own[k].id;
    });
  }
  // A section the editor left short of news takes the ones it judged partly on its topic.
  for (const k of order) {
    cands[k].forEach((x, i) => {
      const p = at.get(norm(x));
      if (verdicts[k]?.[i] === 'maybe' && !sec[p] && sec.filter((v) => v === own[k].id).length < 12) sec[p] = own[k].id;
    });
  }
  // A section still short of news after that (fewer than ten — four to five shown, the rest spare: repeats and the
  // rules after the summaries take some away) gets a second look: a bigger pool of the same day from its feeds (more per outlet), judged
  // by the editor the same way.
  const short = own.map((s, k) => k).filter((k) => !own[k].key && sec.filter((v) => v === own[k].id).length < 10);
  if (short.length && any()) {
    await Promise.all(short.map(async (k) => {
      const more = pickItems(allOf[k], now, 3 * (own[k].pool || POOL), 16, FRESH).filter((x) => !at.has(norm(x)));
      if (!more.length) return;
      let said = null;
      try { said = readKeep(await ask(keepPrompt(own[k], more), 600), more); } catch (e) { note.secondErr = String(e.message || e).slice(0, 120); return; }
      let got2 = 0;
      for (const v of [true, 'maybe']) {
        more.forEach((x, i) => {
          if (said?.[i] !== v || at.has(norm(x)) || sec.filter((id) => id === own[k].id).length >= 12) return;
          at.set(norm(x), pool.length); pool.push(x); sec.push(own[k].id); got2 += 1;
        });
      }
      note.second = { ...note.second, [own[k].id]: [more.length, got2] };
    }));
  }
  // What the editor said per section: [clearly, partly, not] — to see why a page came out thin.
  note.said = Object.fromEntries(own.map((s, k) => [s.id, verdicts[k] ? [true, 'maybe', false].map((v) => verdicts[k].filter((x) => x === v).length) : cands[k].length ? 'none' : 'empty']));
  note.kept = Object.fromEntries(own.map((s) => [s.id, sec.filter((v) => v === s.id).length]));
  note.pool = pool.length;
  // One news per event — the editor's groups and the shared-words rule together.
  // The copy kept is the one in the section with fewest news (a news of no section is the last to be kept).
  const { drop, root: eventOf } = dropRepeats(pool, [...checkGroups(pool, events?.groups || []), ...sameEvents(pool)], (i) => (sec[i] ? note.kept[sec[i]] : 1e9));
  // The night's air-defence reports that open 2.1 (Russian claim) and 2.2 (Ukrainian Air Force) — never twice.
  // The morning capture keeps the day's reports (the feeds move on by 17:00); otherwise look in today's feeds.
  const kept = await captured(now);
  const reports = { ru: kept.ru || findReport([...got.values()].flat(), 'ru', now), ua: kept.ua || findReport([...got.values()].flat(), 'ua', now) };
  // What each feed gave and which headlines look like air-defence reports — to see why a report was not found.
  note.feeds = Object.fromEntries([...got].map(([u, l]) => [host(u) + new URL(u).pathname.slice(0, 24), l.length]));
  note.airHeads = [...got.values()].flat().filter((x) => /ППО|ПВО|протиповітрян|Повітрян\S* сил|беспилотн|БПЛА|БпЛА|drones?\b/i.test(x.title) && /\d{2,}/.test(x.title))
    .sort((a, b) => String(b.at).localeCompare(String(a.at))).slice(0, 10).map((x) => `${String(x.at).slice(5, 16)} ${x.domain}: ${x.title.slice(0, 110)}`);
  const isReport = (x) => Object.values(reports).some((r) => r && (norm(r) === norm(x) || sharedWords(r, x) >= 3));
  // Another outlet's item on the same night report repeats the lead of 2.1 / 2.2: out. The day's tallies stay.
  const nightAgain = (x) => nightReport(x, 'ru') || nightReport(x, 'ua');
  const live = pool.map((_, i) => i).filter((i) => sec[i] && !drop.has(i) && !isReport(pool[i]) && !((sec[i] === 'infospace' || sec[i] === 'media') && nightAgain(pool[i]) && !airTally(pool[i], true)));
  const bySec = Object.fromEntries(own.map((s) => [s.id, pickItems(live.filter((i) => sec[i] === s.id).map((i) => ({ ...pool[i], i })), now, POOL, 4, 2 * FRESH).map((x) => x.i)]));
  const SPARE = 5; // candidates beyond five, for the news whose summary comes out shorter than two sentences
  // The key news: the editor's ranking, at most one from a section, and never from a section left with fewer than
  // three — the key news must not empty the chapters they come from.
  // Only the editor's own choice of key news; the plain round of sections only when the editor gave none at all
  // (it filled the page with whatever came first — tank engines in Poland, a Gripen for Canada).
  // After the repeats are gone, the editor's own short pick of the key news from what is left — the first news of
  // each section — so that a chosen news is never lost as a repeat. Its earlier pick, then the plain round of
  // sections, only when this one gives nothing.
  // The key news are of the last day: a news of the day before stays in its section, never on top of the page.
  const today = (i) => now - Date.parse(pool[i].at) < FRESH;
  // Never a news about russia on the first page: the aggressor's sections (2.1, 3) give no key news.
  const keyOk = (i) => !['infospace', 'agenda'].includes(sec[i]);
  const roster = roundRobin(own.filter((s) => !['infospace', 'agenda'].includes(s.id)).map((s) => bySec[s.id].slice(0, 8)));
  const shortlist = roster.filter(today).length >= KEY_COUNT ? roster.filter(today) : roster;
  let picked0 = [];
  if (any() && shortlist.length) {
    try { picked0 = readPick(await ask(keyPrompt(shortlist.map((i) => pool[i])), 120), shortlist, KEY_COUNT + 2).map((k) => shortlist[k]); } catch (e) { note.keyErr = String(e.message || e).slice(0, 120); }
  }
  note.keyPick = picked0.length;
  const editorKey = (events?.key || []).filter((i) => live.includes(i) && keyOk(i));
  const ranked = picked0.length ? [...picked0, ...editorKey.filter((i) => !picked0.includes(i))] : editorKey.length ? editorKey : roster;
  // The key news are simply the editor's most resonant ones, from whichever sections they come.
  const key = ranked.slice(0, KEY_COUNT);
  const keySpare = ranked.slice(0, KEY_COUNT + 2); // two more, should a key news turn out to repeat another one
  // Where each section's news went (to see why a page came out thin).
  note.bySec = Object.fromEntries(own.map((s) => [s.id, bySec[s.id].length]));
  note.repeats = drop.size;
  const picked = SECTIONS.map((s) => (s.key ? keySpare : bySec[s.id].filter((i) => !key.includes(i)).slice(0, PER_SECTION + SPARE)).map((i) => pool[i]));

  // 3. Pictures from the article pages and the Ukrainian summaries, side by side; then the news to keep:
  //    two or three sentences each (one-sentence ones only when nothing else is left), four or five a page.
  const lead = async (side) => {
    const r = reports[side];
    if (!r || !any()) return null;
    try {
      const [text, pic] = await Promise.all([r.article ? Promise.resolve(r.article) : articleText(r.url), withImage(r)]);
      const summary = composeReport(side, await ask(reportPrompt(side, `${r.title}\n${r.text || ''}\n${text}`), 300), r.at);
      return summary ? { ...pic, image: LEAD_IMAGE[side], summary, ai: true, n: 2, lead: side } : null;
    } catch { return null; }
  };
  const [pictured, uk, leadRu, leadUa] = await Promise.all([
    Promise.all(picked.map((l) => Promise.all(l.map(withImage)))),
    Promise.all(picked.map(async (l) => summarize(await Promise.all(l.map(fuller))))),
    lead('ru'),
    lead('ua'),
  ]);
  note.reports = { ru: reports.ru ? (leadRu ? 'used' : 'unread') : 'none', ua: reports.ua ? (leadUa ? 'used' : 'unread') : 'none' };
  const full = pictured.map((l, k) => {
    const rows = l.map((x, i) => ({ ...x, summary: uk[k][i].text, ai: uk[k][i].ai, n: uk[k][i].n }));
    const good = rows.filter((x) => x.n >= 2);
    const first = SECTIONS[k].id === 'infospace' ? leadRu : SECTIONS[k].id === 'media' ? leadUa : null;
    // The last day's news first; one of the day before only where the day gave too few. n 0: not Ukrainian — left out.
    const day = (x) => now - Date.parse(x.at) < FRESH;
    const short = rows.filter((x) => x.n === 1);
    return [...(first ? [first] : []), ...good.filter(day), ...short.filter(day), ...good.filter((x) => !day(x)), ...short.filter((x) => !day(x))];
  });
  // The same event told twice across the page (one outlet in Ukrainian, another in English; the key news and its
  // section): the editor reads the summaries once more, and the later one gives way to a spare. The aggressor's
  // own view (2.1, 3) of an event told in Ukraine's sections is no repeat; the leads and the key news always stay.
  const RU_SIDE = new Set(['infospace', 'agenda']);
  const shown = () => full.flatMap((l, k) => l.slice(0, SECTIONS[k].key ? KEY_COUNT : PER_SECTION).map((x) => ({ x, k })));
  if (any()) {
    try {
      const now0 = shown();
      const pairs = readRepeats(await ask(repeatsPrompt(now0.map((r) => r.x)), 200), now0.map((r) => r.x));
      const gone = new Set();
      for (const [a, b] of pairs) {
        const [p, q] = [now0[a], now0[b]];
        // 2.1 is the aggressor's own account of the war: told next to Ukraine's, it is no repeat. Section 3 telling
        // what another section tells (Finland's border ditches in 3 and in 5.1) is: the copy in 3 gives way.
        const cross = RU_SIDE.has(SECTIONS[p.k].id) !== RU_SIDE.has(SECTIONS[q.k].id);
        if (cross && (SECTIONS[p.k].id === 'infospace' || SECTIONS[q.k].id === 'infospace')) continue;
        if (gone.has(p.x) || gone.has(q.x)) continue;
        // The second one gives way — unless it is a lead, or a key news repeated in a section (then the section's goes).
        const later = cross ? (SECTIONS[p.k].id === 'agenda' ? p : q) : q.x.lead || (SECTIONS[q.k].key && !SECTIONS[p.k].key) ? p : q;
        if (later.x.lead) continue;
        if (full[later.k].filter((x) => !gone.has(x)).length <= 4) continue; // never below four in a section
        gone.add(later.x);
      }
      if (gone.size) full.forEach((l, k) => { full[k] = l.filter((x) => !gone.has(x)); });
      note.twice = gone.size;
    } catch (e) { note.twiceErr = String(e.message || e).slice(0, 120); }
  }
  // One big story told many times over (the bridge, its damage, the memes, a general's view, Moscow's claim): at most
  // once a section and three times in the issue — the key news first; Moscow's own account in 2.1 does not count.
  if (any()) {
    try {
      const now0 = shown();
      const groups = readStories(await ask(storiesPrompt(now0.map((r) => r.x)), 300), now0.length);
      const gone = new Set();
      for (const g of groups) {
        const list = g.map((i) => ({ x: now0[i].x, k: now0[i].k, sec: SECTIONS[now0[i].k].id, key: Boolean(SECTIONS[now0[i].k].key), lead: Boolean(now0[i].x.lead) }));
        for (const x of storyCap(list)) {
          const k = now0.find((r) => r.x === x).k;
          if (full[k].filter((y) => !gone.has(y)).length <= 4) continue; // never below four in a section
          gone.add(x);
        }
      }
      if (gone.size) full.forEach((l, k) => { full[k] = l.filter((x) => !gone.has(x)); });
      if (gone.size) note.story = gone.size;
    } catch (e) { note.storyErr = String(e.message || e).slice(0, 120); }
  }
  // Rules no editor round catches every time: a news with nothing in it («the source gives no details») goes, and
  // one speaker speaks once in a section — four headlines from one speech are one news. A spare takes the place.
  const venues = new Set(); // one news per talks across the issue (the Russian side's view in 2.1 and 3 aside)
  full.forEach((l, k) => {
    const said = new Set();
    full[k] = l.filter((x) => {
      if (!x.lead && offSection(SECTIONS[k].id, x)) return false;
      const venue = talksNews(x) ? talksVenue(x) : '';
      const ruSide = SECTIONS[k].id === 'infospace' || SECTIONS[k].id === 'agenda';
      if (venue && !x.lead && !ruSide) { if (venues.has(venue) && !SECTIONS[k].key) return false; if (!SECTIONS[k].key || l.indexOf(x) < KEY_COUNT) venues.add(venue); }
      if (!x.lead && emptyNews(x.summary)) return false;
      if (!x.lead && brokenSummary(x.summary, x.title)) return false;
      if (!x.lead && !SECTIONS[k].key && roundUp(x.title)) return false;
      if (!x.lead && SECTIONS[k].id === 'defence' && talksNews(x)) return false;
      const who = speakerOf(x.title);
      if (who && !x.lead) { if (said.has(who)) return false; said.add(who); }
      return true;
    });
  });
  // The key news finally shown leave their sections (a spare key news, when it was needed, among them).
  const keyAt = SECTIONS.findIndex((s) => s.key);
  const shownKey = new Set(full[keyAt].slice(0, KEY_COUNT).map((x) => x.url));
  // A list number the model put in front of a retelling («1. …») never shows.
  const unnumber = (t) => (typeof t === 'string' ? t.replace(/^\s*\d{1,2}[.)]\s+/, '') : t);
  full.forEach((l) => l.forEach((x) => { x.summary = unnumber(x.summary); }));
  const chosen = full.map((l, k) => fitItems(k === keyAt ? l.slice(0, KEY_COUNT) : l.filter((x) => !shownKey.has(x.url)).slice(0, PER_SECTION)));
  note.short = chosen.flat().filter((x) => x.n < 2).length;

  // 4. The English issue: the Ukrainian summaries translated; with them, the photo queries.
  const en = await Promise.all(chosen.map((l) => translate(l.map((x) => x.summary))));
  note.translated = en.flatMap((e) => e.t).filter(Boolean).length;

  // 5. Still no picture: first the photo another outlet ran with the same event today (fresh, and of this very
  //    event), then an open photo of the subject — Openverse (Flickr and other open collections, far more photos),
  //    then Wikimedia Commons. Each one found this way is checked to fit the news before it stays (step 6).
  const queries = (x, k, i) => {
    const words = commonsQuery({ ...x, summary_en: en[k].t[i] }).split(' ');
    return [...new Set([en[k].q[i], words.join(' '), words.slice(0, 2).join(' ')])].filter((q) => q && q.trim());
  };
  const everything = [...got.values()].flat();
  const sameEventPictures = (x) => {
    const p = at.get(norm(x));
    const out = [];
    if (p != null) pool.forEach((y, j) => { if (j !== p && eventOf(j) === eventOf(p) && y.image) out.push(y.image); });
    // Not grouped, but three telling words in common with a fresh headline elsewhere in today's feeds.
    for (const y of everything) {
      if (out.length >= 4) break;
      if (y.image && norm(y) !== norm(x) && y.at && now - Date.parse(y.at) < 2 * FRESH && sharedWords(x, y, { numbers: false }) >= 3) out.push(y.image);
    }
    return [...new Set(out)].filter((u) => u !== x.image);
  };
  async function* candidates(x, k, i) {
    for (const u of sameEventPictures(x)) yield { image: u, imageFrom: 'event' };
    // A fresh photo of the event from the world's news before any archive photo of its subject.
    for (const u of await gdeltImages(queries(x, k, i)[0])) yield { image: u, imageFrom: 'fresh' };
    for (const q of queries(x, k, i)) {
      const o = await openverseImage(q);
      if (o) yield { image: o.url, imageFrom: 'openverse', imageCredit: o.credit };
      const c = await commonsImage(q);
      if (c) yield { image: c, imageFrom: 'commons' };
    }
  }
  const found = await Promise.all(chosen.map((l, k) => Promise.all(l.map(async (x, i) => {
    // Its own picture — a Russian site's too: the page shows it through the site's own server (blocked in Ukraine
    // otherwise), and the check for words comes next.
    if (x.lead || x.image) return x;
    if (left() < 15000) return { ...x, image: '' }; // no time to look
    for await (const c of candidates(x, k, i)) return { ...x, ...c };
    return { ...x, image: '' };
  }))));

  // 6. Photos only, no words on them; and a photo not the news' own must show the news' own subject.
  //    One that fails gives way to the next candidate that passes; else the site's plain picture.
  //    The leads keep theirs. The check is the first to go: not when the allowance is spent, nor late in the making.
  note.textPics = 0;
  note.unfit = 0;
  const looks = canAsk() && left() > 35 * 1000 && (spent < 7000 || claudeOn());
  note.neurons = spentNeurons();
  note.picsChecked = looks;
  // A photo found by search (not the news' own, nor another outlet's of the same event) stays only when the check
  // said plainly that it fits: unchecked or undecided, the plain picture is better than a photo of something else.
  const searched = (f) => f === 'openverse' || f === 'commons' || f === 'fresh';
  const photoFits = async (image, news, from) => {
    const r = await hasText(image, {}, from ? news : '');
    return searched(from) ? r === false : r !== true;
  };
  const withPhotos = await Promise.all(found.map((l, k) => Promise.all(l.map(async (x, i) => {
    if (x.lead || !x.image) return x;
    if (!looks) return searched(x.imageFrom) ? { ...x, image: PLAIN_IMAGE, imageFrom: 'plain', imageCredit: undefined } : x;
    const news = en[k].t[i] || x.title;
    if (await photoFits(x.image, news, x.imageFrom)) return x;
    if (x.imageFrom) note.unfit++; else note.textPics++;
    let tries = 0;
    for await (const c of candidates(x, k, i)) {
      if (left() < 15000 || ++tries > 5) break;
      if (c.image !== x.image && (await photoFits(c.image, news, c.imageFrom))) return { ...x, imageCredit: undefined, ...c };
    }
    return { ...x, image: PLAIN_IMAGE, imageFrom: 'plain', imageCredit: undefined };
  }))));
  note.from = withPhotos.flat().reduce((m, x) => { const f = x.lead ? 'lead' : x.imageFrom || 'own'; m[f] = (m[f] || 0) + 1; return m; }, {});

  // Any news still without a picture: the site's plain picture — never a photo of something else.
  for (const l of withPhotos) for (const x of l) if (!x.image) { x.image = PLAIN_IMAGE; x.imageFrom = 'plain'; }
  note.plain = withPhotos.flat().filter((x) => x.image === PLAIN_IMAGE).length;
  note.noImage = withPhotos.flat().filter((x) => !x.image).length;

  const sections = SECTIONS.map((s, k) => ({
    id: s.id, part: s.part, title: s.title, en: s.en, sources: s.feeds.length,
    items: withPhotos[k].map((x, i) => ({
      title: x.title, url: x.url, domain: x.domain, at: x.at, image: x.image || null, ...(x.imageFrom && x.image ? { imageFrom: x.imageFrom } : {}), ...(x.imageCredit ? { imageCredit: x.imageCredit } : {}),
      summary: x.summary, summary_en: nameSourceEn(en[k].t[i] || x.summary, x.domain), ai: x.ai, ...(x.lead ? { lead: x.lead } : {}),
    })),
  }));
  // Made without the model (its daily free allowance spent, or it did not answer at all): a stand-in, not the
  // day's issue — it is marked to be made again as soon as the model answers (the allowance renews at 00:00 UTC).
  // The same when the allowance ran out half-way: too few news retold in Ukrainian, or the English mostly missing —
  // the issue is made again after 00:00 UTC rather than kept as the day's (it never replaces a good one).
  const items = sections.flatMap((s) => s.items);
  if (!canAsk()) note.err = note.err || 'AI 429 daily neurons spent';
  note.claude = claudeUsed;
  if (sumErrs.length) note.sumErrs = [...new Set(sumErrs)].slice(0, 8);
  note.claudeCents = Math.round(claudeUSD * 10000) / 100;
  const thin = any() && (items.filter((x) => x.ai).length < 24 || note.translated < items.length / 2);
  if (timedOut) note.timedOut = true;
  const degraded = any() && ((!note.judged && !note.events) || ((!canAsk() || timedOut) && thin));
  setDeadline(Infinity);
  note.secs = Math.round((Date.now() - started) / 1000);
  note.neuronsAll = spentNeurons();
  // Made within two hours before a 17:00 (ahead, or a remake asked for then): it is that 17:00's issue.
  const due = issueTime(now + 2 * 3600 * 1000);
  return { v: VERSION, at: new Date(now).toISOString(), for: new Date(due).toISOString(), editor: note, ...(degraded ? { degraded: true } : {}), sections };
}

// ── Morning capture ─────────────────────────────────────────────────────────────────────────────────────
// The Air Force's report and the Russian defence ministry's claim come out each morning; by the 17:00 issue the
// busiest feeds have moved past them. Two morning crons (vercel.json) look for the day's reports and keep them
// with the article's own text — no model involved — so the 17:00 issue can quote them.
const dayKey = (now) => { const d = kyivDay(now); return `${d.year}-${d.month}-${d.day}`; };
async function captured(now) {
  const doc = await read('reports');
  // A kept one that is not the night's report (an earlier rule let a monthly tally through) is looked for again.
  if (doc?.day !== dayKey(now)) return {};
  return { ru: nightReport(doc.ru, 'ru') ? doc.ru : null, ua: nightReport(doc.ua, 'ua') ? doc.ua : null };
}
// The morning's reports go onto the page at once: the issue on show gets the night's figures in its 2.1 and 2.2 leads
// (two short model answers and one translation — a fraction of a cent), without waiting for the 17:00 issue.
async function refreshLeads(reports, now) {
  const issue = await read();
  if (!issue?.sections || !any()) return 0;
  setDeadline(Date.now() + 60 * 1000);
  const where = { ru: 'infospace', ua: 'media' };
  let changed = 0;
  for (const side of ['ru', 'ua']) {
    const r = reports[side];
    const sec = issue.sections.find((x) => x.id === where[side]);
    if (!r || !sec) continue;
    // Another item on the same night report would repeat the lead: out (the day's tallies stay).
    const before = sec.items.length;
    sec.items = sec.items.filter((x) => x.lead || !(nightReport(x, side) && !airTally(x, true)));
    if (sec.items.length !== before) changed++;
    const at = sec.items.findIndex((x) => x.lead === side);
    if (at >= 0 && sec.items[at].url === r.url) continue; // already the night's own report
    try {
      const summary = composeReport(side, await ask(reportPrompt(side, `${r.title}\n${r.text || ''}\n${r.article || ''}`), 300), r.at);
      if (!summary) continue;
      const en = await translate([summary]);
      const item = { title: r.title, url: r.url, domain: r.domain || host(r.url), at: r.at, image: LEAD_IMAGE[side], summary, summary_en: nameSourceEn(en.t[0] || summary, r.domain || host(r.url)), ai: true, lead: side };
      if (at >= 0) sec.items[at] = item; else sec.items.unshift(item);
      changed++;
    } catch { /* the lead stays as it was */ }
  }
  if (changed) await keep({ ...issue, leadsAt: new Date(now).toISOString() });
  return changed;
}

export async function captureReports(now = Date.now()) {
  const have = await captured(now);
  if (have.ru && have.ua) { await refreshLeads(have, now); return have; }
  const urls = [...new Set(SECTIONS.flatMap((s) => s.feeds))];
  const items = (await Promise.all(urls.map(feed))).flat();
  const out = { ...have };
  for (const side of ['ru', 'ua']) {
    if (out[side]) continue;
    const r = findReport(items, side, now);
    if (r) out[side] = { ...r, article: await articleText(r.url) };
  }
  if (out.ru || out.ua) {
    await keep({ day: dayKey(now), ru: out.ru || null, ua: out.ua || null }, 'reports');
    await refreshLeads(out, now);
  }
  return out;
}

// The next issue, made in the hour before its 17:00 (only then, only once): kept as «next» until it is due.
async function prepare(now) {
  const due = issueTime(now + 86400000); // the coming 17:00 Kyiv
  const ahead = due - now;
  if (ahead <= 0 || ahead > 2 * 3600 * 1000) return { prep: 'not-now', due: new Date(due).toISOString() };
  const have = await read('next');
  if (have?.v === VERSION && Date.parse(have.for) === due && have.sections?.length) return { prep: 'ready', due: have.for };
  const id = `make-prep-${due}-${Math.floor(now / (10 * MIN))}`;
  const mark = `${now}-${Math.random().toString(36).slice(2)}`;
  await db('core_docs?on_conflict=kind,id', { method: 'POST', prefer: 'resolution=ignore-duplicates,return=minimal', body: { kind: 'news', id, doc: { id, mark, clearance: 0 } } }).catch(() => {});
  if ((await read(id))?.mark !== mark) return { prep: 'busy' };
  const issue = await makeIssue(now);
  if (issue.degraded || !issue.sections.some((s) => s.items.length)) return { prep: 'failed', degraded: Boolean(issue.degraded) }; // the 17:00 cron makes it then
  await keep({ ...issue, for: new Date(due).toISOString(), preparedAt: issue.at }, 'next');
  return { prep: 'made', due: new Date(due).toISOString() };
}

// The service actions — the morning capture, making the next issue ahead, publishing it early, the 21:00 archive
// save, the status and the picture check (the last two ask nothing of readers and the check costs a model call) — are
// for the crons (Vercel sends «Bearer CRON_SECRET») and the workspace's administrator only, never an open address.
// Without a CRON_SECRET set they stay open, as the crons would otherwise stop.
const SERVICE_ONLY = ['capture', 'prep', 'publish', 'status', 'imgcheck'];
export async function staff(req) {
  const secret = env.CRON_SECRET;
  if (!secret) return true;
  if ((req.headers.get('authorization') || '') === `Bearer ${secret}`) return true;
  const m = await caller(req).catch(() => null);
  return m?.doc?.role === 'admin';
}

export async function newsGet(req) {
  try {
    const q = new URL(req.url).searchParams;
    if ((SERVICE_ONLY.some((k) => q.has(k)) || q.get('archive') === 'save') && !(await staff(req))) return json(403, { error: 'service', message: 'Лише для розкладу й адміністратора' });
    if (q.has('capture')) {
      const [r] = await Promise.all([captureReports(), refreshAlerts(25000).catch(() => null)]); // the brief's alerts map too
      return json(200, { day: dayKey(Date.now()), ru: r.ru ? r.ru.title : null, ua: r.ua ? r.ua.title : null });
    }
    const cached = await read();

    // The archive (a calendar on /context): ?archive=list → the days there are; ?archive=2026-11-18 → that day's issue.
    const arch = q.get('archive');
    if (arch === 'save') return json(200, { saved: (await archiveIfDue(cached)) || null }); // the 21:00 cron
    if (arch === 'list') {
      // The issue on show goes in too once its 21:00 has passed (a cron that did not fire).
      const today = await archiveIfDue(cached);
      const rows = await db('core_docs?kind=eq.news&id=like.day-*&select=id,at:doc->>at,for:doc->>for&order=id.desc&limit=2000').catch(() => []);
      // Kept before the rule above: a day holding an older issue is taken out of the archive.
      const wrong = (rows || []).filter((r) => !madeFor(r));
      for (const r of wrong) await db(`core_docs?kind=eq.news&id=eq.${encodeURIComponent(r.id)}`, { method: 'DELETE' }).catch(() => {});
      const days = (rows || []).filter((r) => madeFor(r)).map((r) => String(r.id).slice(4));
      if (today && !days.includes(today)) days.unshift(today);
      return json(200, { days: [...new Set(days)].sort().reverse() });
    }
    if (arch) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(arch)) return json(400, { error: 'day', message: 'Потрібна дата РРРР-ММ-ДД' });
      const doc = await read(`day-${arch}`);
      return doc?.sections && madeFor(doc) ? json(200, doc) : json(404, { error: 'day', message: 'За цей день випуску в архіві немає' });
    }

    // How the last making went (no model asked): when, for which 17:00, whether it was cut short and why.
    if (q.has('status')) {
      const items = (cached?.sections || []).flatMap((s) => s.items);
      return json(200, { at: cached?.at || null, for: cached?.for || null, v: cached?.v ?? null, degraded: Boolean(cached?.degraded), items: items.length, ai: items.filter((x) => x.ai).length, editor: cached?.editor || null, spentNow: aiSpent(), claude: claudeOn() });
    }

    // A check of one of the issue's pictures for words on it (to see the picture model answer): yes / no / unknown.
    const check = q.get('imgcheck');
    if (check) {
      const known = [...(cached?.sections || []), ...sample.sections].some((s) => s.items.some((x) => x.image === check));
      if (!known) return json(404, { error: 'img', message: 'Немає такого зображення у випуску' });
      const text = await hasText(check);
      return json(200, { text, why: visionWhy });
    }

    // A thumbnail for the documents: only one the current issue holds — never an arbitrary address.
    const img = q.get('img');
    if (img) {
      const day = /^\d{4}-\d{2}-\d{2}$/.test(q.get('day') || '') ? await read(`day-${q.get('day')}`) : null; // an archived issue's own pictures too
      const known = [...(cached?.sections || []), ...(day?.sections || []), ...sample.sections].some((s) => s.items.some((x) => x.image === img)); // the issue's own, or the hand-made test issue's
      if (!known) return json(404, { error: 'img', message: 'Немає такого зображення у випуску' });
      const send = ({ type, buf }) => new Response(buf, { status: 200, headers: { 'Content-Type': type, 'Cache-Control': 'private, max-age=3600' } });
      try { return send(await fetchImage(img)); } catch { /* the source would not give it: an open picture instead */ }
      // When the source turns the picture away, a picture on the same subject from Wikimedia Commons stands in.
      const item = [...(cached?.sections || []), ...(day?.sections || []), ...sample.sections].flatMap((s) => s.items).find((x) => x.image === img);
      try {
        // The names together first, then fewer of them: Commons finds only what matches every word.
        const words = commonsQuery(item).split(' ');
        for (const q of [...new Set([words.join(' '), words.slice(0, 2).join(' '), words[0]])].filter(Boolean)) {
          const alt = await commonsImage(q);
          if (alt) return send(await fetchImage(alt));
        }
      } catch { /* nothing open on the subject either */ }
      return json(502, { error: 'img', message: 'Джерело не віддало зображення' });
    }

    // Vercel's free plan fires a cron anywhere within its hour: «17:02» may come at 17:50. So the issue is made
    // ahead, in the hour before (prep), kept aside, and shown from 17:00 sharp — by the first reader after it.
    const now = Date.now();
    if (q.has('prep')) return json(200, await prepare(now));
    // Show the prepared issue now, before its 17:00 (only one already made, due within two hours).
    if (q.has('publish')) {
      const next = await read('next');
      const ahead = next ? Date.parse(next.for) - now : -1;
      if (next?.v === VERSION && next.sections?.length && ahead > 0 && ahead <= 2 * 3600 * 1000 && !(cached && Date.parse(cached.for) >= Date.parse(next.for))) {
        await keep(next);
        return json(200, { published: next.for });
      }
      return json(200, { published: false });
    }
    if (!(cached && Date.parse(cached.for) >= issueTime(now))) {
      const next = await read('next');
      if (next?.v === VERSION && next.sections?.length && Date.parse(next.for) === issueTime(now)) {
        await keep(next);
        return json(200, next);
      }
    }
    // The current issue holds until the next 17:00 Kyiv.
    // An issue made in the two hours before 17:00 (a remake asked for then) already is that 17:00's issue.
    const current = cached?.v === VERSION && cached.sections?.length && (Date.parse(cached.for) >= issueTime(now) || (!cached.degraded && Date.parse(cached.at) >= issueTime(now) - 2 * 3600 * 1000 && Date.parse(cached.at) < issueTime(now)));
    if (current) return json(200, cached);
    // While the day's issue is only a stand-in made without the model, the hand-made test issue of the same day
    // (real news, src/news/sample.js) is shown instead — never after its day has passed.
    const standIn = (doc) => (doc?.degraded && Date.parse(sample.for) === issueTime(now) ? { ...sample, standIn: true } : doc);

    // The model's allowance was found spent within the last hour: no point asking again so soon.
    const spent = !claudeOn() && cached?.degraded && SPENT.test(cached.editor?.err || '') && now - Date.parse(cached.at) < SPENT_FOR;
    if (spent) return json(200, standIn(cached));

    // Only one request makes it: the first to file the lock for this issue (and this ten minutes, so a failed
    // attempt is tried again); the others give what there is.
    if (!(await claim(now))) return json(200, cached?.sections?.length ? standIn({ ...cached, making: true }) : { making: true, sections: [] });

    const issue = await makeIssue(now);
    if (issue.degraded) {
      // Keep a good issue rather than replace it with one made without the model; either way try again later
      // (a stand-in counts as from the day before, so the next request after ten minutes makes it anew).
      const retry = { ...issue, for: new Date(issueTime(now) - 1).toISOString() };
      if (cached?.sections?.length && !cached.degraded && cached.v === VERSION) { await keep({ ...cached, for: retry.for }); return json(200, { ...cached, stale: true }); }
      if (issue.sections.some((s) => s.items.length)) await keep(retry);
      return json(200, standIn(retry));
    }
    if (issue.sections.some((s) => s.items.length)) {
      await keep(issue);
      await db('core_docs?kind=eq.news&id=like.make-*', { method: 'DELETE' }).catch(() => {});
      return json(200, issue);
    }
    return json(200, cached?.sections?.length ? { ...cached, stale: true } : issue);
  } catch (e) {
    return json(500, { error: 'error', message: e.message });
  }
}
