// Ранковий бриф: what happened since yesterday and what needs a decision today.
// One pure function, used by the platform (Огляд) and by the daily e-mail (api/brief.js).
//
// A reader sees only records within their clearance. For the e-mail, `nameUpTo` hides the titles of
// anything above that level (it travels through a mail provider): such items are counted, not named.

import { reviewQueue, isOpen, attention } from './provenance.js';
import { registerOf } from '../data/workspaces.js';

const DAY = 86400000;
const DONE = new Set(['Видано', 'Вирішено', 'Закрито', 'Усунено', 'Архів', 'Отримано', 'Завершено', 'Впроваджено', 'Реліз', 'Підтримка', 'Затверджено']);
const isoDay = (t) => new Date(t).toISOString().slice(0, 10);

export const titleOfRecord = (r) => {
  const reg = registerOf(r.div, r.col);
  return String((reg && r[reg.title]) || r.title || r.name || r.statement || 'Без назви');
};

/**
 * @param {object} p
 * @param {object[]} p.records  all records the caller has
 * @param {object} p.me         {id, role, clearance}
 * @param {number} [p.now]
 * @param {number} [p.hours]    look-back window (default 24)
 * @param {number} [p.nameUpTo] highest level whose titles may be shown (default: the reader's clearance)
 * @param {number} [p.limit]    items listed per section (default 6)
 */
export function buildBrief({ records = [], tasks = [], comments = [], users = [], me, now = Date.now(), hours = 24, nameUpTo, limit = 6 }) {
  const since = new Date(now - hours * 3600000).toISOString();
  const today = isoDay(now);
  const soon = isoDay(now + 7 * DAY);
  const in3 = isoDay(now + 3 * DAY);
  const top = nameUpTo ?? me.clearance;
  const mine = records.filter((r) => (r.clearance ?? 0) <= me.clearance && r.div !== 'info'); // «Інформація» is no work record
  const byId = new Map(mine.map((r) => [r.id, r]));
  const item = (r, note) => {
    const level = r.clearance ?? 0;
    return { id: r.id, div: r.div, col: r.col, level, title: level <= top ? titleOfRecord(r) : null, note: note || '' };
  };
  const section = (id, title, list, empty) => ({ id, title, total: list.length, items: list.slice(0, limit), empty });


  const forecasts = mine.filter((r) => r.col === 'judgments' && r.kind === 'Прогноз' && isOpen(r) && r.due && r.due <= soon)
    .sort((a, b) => a.due.localeCompare(b.due));
  const due = forecasts.map((r) => item(r, r.due <= today ? `настала дата перевірки (${r.due})` : `перевірка ${r.due}`));

  const review = reviewQueue(mine, me)
    .filter((x) => x.reasons.some((rr) => attention(rr) && rr.kind !== 'due'))
    .map((x) => item(x.record, x.reasons.find((rr) => rr.kind === 'review')?.text));

  // Companies the team follows (a relation set on the card): changes to their cards.
  const orgs = mine.filter((r) => r.col === 'orgs' && r.relation && r.relation !== 'Немає');
  const orgNews = orgs.filter((o) => (o.updated || '') >= since && (o.at || '') < since).map((o) => item(o, 'картку змінено'));

  const deadlines = mine.filter((r) => {
    const d = r.due || r.deadline;
    return d && d <= in3 && r.col !== 'judgments' && !DONE.has(r.stage) && r.state !== 'Закрите';
  }).sort((a, b) => (a.due || a.deadline).localeCompare(b.due || b.deadline))
    .map((r) => { const d = r.due || r.deadline; return item(r, d < today ? `прострочено з ${d}` : d === today ? 'сьогодні' : d); });

  // Tasks: mine, open, late or due within three days, or newly given to me.
  const myTasks = tasks.filter((t) => t.assignee === me.id && t.status !== 'done' && (t.clearance ?? 0) <= me.clearance
    && ((t.due && t.due <= in3) || (t.at || '') >= since))
    .sort((a, b) => (a.due || '9999').localeCompare(b.due || '9999'))
    .map((t) => ({ id: t.id, task: true, target: t.target || null, level: t.clearance ?? 0, title: (t.clearance ?? 0) <= top ? t.title : null, note: t.due ? (t.due < today ? `прострочено з ${t.due}` : t.due === today ? 'сьогодні' : `строк ${t.due}`) : 'нове' }));
  const who = (id) => users.find((u) => u.id === id)?.name || 'колега';
  const mentions = comments.filter((c) => (c.mentions || []).includes(me.id) && c.author !== me.id && (c.at || '') >= since && (c.clearance ?? 0) <= me.clearance)
    .map((c) => { const r = byId.get(c.target); return { id: c.id, comment: true, target: c.target, div: r?.div, col: r?.col, level: c.clearance ?? 0, title: (c.clearance ?? 0) <= top ? `${who(c.author)}: ${c.text.slice(0, 140)}` : null, note: r && (r.clearance ?? 0) <= top ? titleOfRecord(r) : '' }; });

  const sections = [
    section('tasks', 'Мої завдання', myTasks, 'Термінових завдань немає'),
    section('mentions', 'Вас згадали', mentions, 'Згадок немає'),
    section('due', 'Прогнози на перевірку', due, 'Прогнозів із близькою датою немає'),
    section('review', 'Потребують перегляду', review, 'Усе переглянуто'),
    section('orgs', 'Змінені картки компаній', orgNews, 'Змін у компаніях немає'),
    section('deadlines', 'Терміни на 3 дні', deadlines, 'Термінових справ немає'),
  ];
  const attentionCount = myTasks.filter((x) => /прострочено|сьогодні/.test(x.note)).length + mentions.length + due.filter((x) => x.note.startsWith('настала')).length + review.length + deadlines.filter((x) => !/^\d/.test(x.note)).length;
  return { since, until: new Date(now).toISOString(), sections, total: sections.reduce((a, s) => a + s.total, 0), attention: attentionCount };
}

/** The public site's visits for the brief, as the workspace's «Відвідування» shows them: `v` is visitStats(7) plus `prevVisitors` (the 7 days before). */
const REGION = (() => { try { const d = new Intl.DisplayNames(['uk'], { type: 'region' }); return (c) => { try { return c && c !== '—' ? d.of(c) : 'Невідомо'; } catch { return c; } }; } catch { return (c) => c; } })();
export function visitsPicture(v) {
  if (!v?.daily?.length || !v.views) return null;
  const label = (s) => `${s.slice(8)}.${s.slice(5, 7)}`;
  const share = (title, rows, name = (x) => x, n = 8) => ({ title, rows: (rows || []).slice(0, n).map((r) => ({ name: name(r.id), visitors: r.visitors, views: r.views, pct: v.visitors ? Math.round((r.visitors / v.visitors) * 100) : 0 })) });
  return {
    visitors: v.visitors, views: v.views,
    perVisitor: v.visitors ? (v.views / v.visitors).toFixed(1) : '—',
    countryCount: (v.countries || []).filter((c) => c.id !== '—').length,
    change: v.prevVisitors ? Math.round(((v.visitors - v.prevVisitors) / v.prevVisitors) * 100) : null,
    daily: v.daily.map((x) => ({ ...x, label: label(x.day) })),
    // only the main cuts, the top three of each (the full tables are in the workspace's «Відвідування»)
    shares: [share('Країни', v.countries, REGION, 3), share('Пристрої', v.devices, (x) => x, 3), share('Сторінки', v.pages, (x) => x, 3), share('Звідки прийшли', v.refs, (x) => x, 3)].filter((x) => x.rows.length),
  };
}

/** Plain-text and HTML renderings for the e-mail. */
export function briefText(b, { name = '', appUrl = '', extraText = '' } = {}) {
  const lines = [`Morning briefing · Reaction Core${name ? ` — ${name}` : ''}`, `За добу до ${new Date(b.until).toLocaleString('uk-UA', { timeZone: 'Europe/Kyiv' })}`, '', ...(extraText ? [extraText, ''] : [])];
  for (const s of b.sections) {
    lines.push(`${s.title}: ${s.total}`);
    for (const i of s.items) lines.push(`  · ${i.title ?? 'запис вищого грифа'}${i.note ? ` — ${i.note}` : ''}`);
    if (s.total > s.items.length) lines.push(`  … і ще ${s.total - s.items.length}`);
  }
  if (appUrl) lines.push('', `Відкрити: ${appUrl}`);
  return lines.join('\n');
}

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export function briefHtml(b, { name = '', appUrl = '', extra = '' } = {}) {
  const quiet = b.sections.filter((s) => !s.total);
  const SERIF = "Inter,'Helvetica Neue',Helvetica,Arial,sans-serif"; // text
  const HEAD = "'Cormorant Garamond',Georgia,'Times New Roman',serif"; // headings
  const WORD = "Cinzel,'Cormorant Garamond',Inter,'Helvetica Neue',Helvetica,Arial,sans-serif"; // the wordmark
  const title = (t, n) => `<tr><td style="padding:28px 0 8px;border-bottom:1px solid #111111;font:600 10px/16px ${SERIF};letter-spacing:.18em;text-transform:uppercase;color:#111111">${esc(t)}${n == null ? '' : `<span style="color:#9a9892;letter-spacing:.04em"> &nbsp;${n}</span>`}</td></tr>`;
  const row = (inner) => `<tr><td style="padding:9px 0;border-bottom:1px solid #e6e6e6;font:15px/22px ${SERIF};color:#1a1a1a">${inner}</td></tr>`;
  const sec = (extra ? title('За добу') : '') + b.sections.filter((s) => s.total || !extra).map((s) => `
    ${title(s.title, s.total)}
    ${s.items.length ? s.items.map((i) => row(`${i.title ? esc(i.title) : '<i style="color:#777">запис вищого грифа — відкрийте платформу</i>'}${i.note ? ` <span style="color:#7a7872">— ${esc(i.note)}</span>` : ''}`)).join('') : `<tr><td style="padding:6px 0;font:14px/20px ${SERIF};color:#9a9892">${esc(s.empty)}</td></tr>`}
    ${s.total > s.items.length ? `<tr><td style="padding:8px 0 0;font:13px ${SERIF};color:#7a7872">… і ще ${s.total - s.items.length}</td></tr>` : ''}`).join('')
    + (extra && quiet.length ? `<tr><td style="padding:14px 0 0;font:13px/19px ${SERIF};color:#9a9892">Без змін: ${quiet.map((s) => esc(s.title.toLowerCase())).join(', ')}.</td></tr>` : '');
  const until = new Date(b.until).toLocaleString('uk-UA', { timeZone: 'Europe/Kyiv', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
  // The mark carries its own dark ground: a mail app in dark mode may invert the header to light, and a
  // transparent light mark would fade into it. ?v= changes when the picture does (mail proxies keep it).
  const mark = appUrl ? `<img src="${esc(appUrl.replace(/\/$/, ''))}/icons/brief-mark.png?v=2" width="52" height="52" alt="" style="display:block;border:0;outline:none">` : '<span style="font:26px/52px Arial,sans-serif;color:#8a8a8a">◆</span>';
  return `<!doctype html><html><body style="margin:0;background:#e9e7e3">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#e9e7e3"><tr><td align="center" style="padding:24px 12px">
  <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:#fff">
    <tr><td style="background:#141414;padding:30px 32px 30px">
      <table role="presentation" cellpadding="0" cellspacing="0"><tr>
        <td width="52" valign="middle">${mark}</td>
        <td valign="middle" style="padding-left:16px;font:500 13px/17px ${WORD};letter-spacing:.34em;color:#f1efe9">REACTION<br><span style="font-size:9px;letter-spacing:.5em;color:#8a8a8a">CORE</span></td>
      </tr></table>
      <div style="padding-top:36px;font:500 38px/42px ${HEAD};color:#f1efe9">Morning briefing${name ? `, ${esc(name.split(' ')[0])}` : ''}</div>
      <div style="padding-top:10px;font:14px/20px ${SERIF};color:#a8a6a1">За добу до ${esc(until)} · потребує уваги: <span style="color:#f1efe9">${b.attention}</span></div>
      <div style="margin-top:24px;width:44px;height:2px;line-height:2px;font-size:0;background:#8a8a8a">&nbsp;</div>
    </td></tr>
    <tr><td style="padding:4px 32px 30px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0">
      ${extra}
      ${sec}
      ${appUrl ? `<tr><td style="padding-top:30px"><a href="${esc(appUrl)}" style="display:inline-block;background:#141414;color:#f1efe9;text-decoration:none;font:600 14px ${SERIF};letter-spacing:.04em;padding:13px 24px">Відкрити платформу</a></td></tr>` : ''}
    </table></td></tr>
    <tr><td style="background:#141414;padding:20px 32px 22px;font:12px/18px ${SERIF};color:#8d8b86">Назви записів вище грифа LUMEN у листі не показуються. Вимкнути лист: Налаштування → Morning briefing.<div style="padding-top:10px;font-size:9px;letter-spacing:.3em;color:#6f6c66">ВІДКРИТІ ДЖЕРЕЛА · ОДНА КАРТИНА</div></td></tr>
  </table></td></tr></table></body></html>`;
}

/* ---------- The analytical part of the e-mail: charts, forecast, what to develop ---------- */

const PROJECT_STATES = ['Планується', 'Триває', 'На паузі', 'Завершено'];
const daysBetween = (a, b) => Math.floor((Date.parse(b) - Date.parse(a)) / DAY);

/**
 * Figures for the analytical part: the week's activity by day, projects by state, tasks, a forecast at the present
 * pace and the projects worth developing (or deciding on). Pure: the same records the brief reads.
 * Titles above `nameUpTo` are not given (only «засекречений проєкт»).
 */
export function buildInsights({ records = [], tasks = [], me, now = Date.now(), nameUpTo }) {
  const top = nameUpTo ?? me.clearance;
  const mine = records.filter((r) => (r.clearance ?? 0) <= me.clearance && r.div !== 'info');
  // A classified project is named by its number among the classified ones (never by its title).
  const hidden = new Map();
  const name = (r) => ((r.clearance ?? 0) <= top ? titleOfRecord(r) : `засекречений проєкт ${hidden.get(r.id) || hidden.set(r.id, hidden.size + 1).get(r.id)}`);
  const today = isoDay(now);
  const day0 = isoDay(now - 6 * DAY);

  // Activity of the last 7 days: records created, records changed, notes added to projects' work logs.
  const days = Array.from({ length: 7 }, (_, i) => isoDay(now - (6 - i) * DAY));
  const activity = days.map((d) => ({ day: d, created: 0, updated: 0, notes: 0 }));
  const at = (iso) => activity.find((x) => x.day === String(iso || '').slice(0, 10));
  for (const r of mine) {
    const c = at(r.at); if (c) c.created++;
    const u = at(r.updated); if (u && String(r.updated).slice(0, 10) !== String(r.at || '').slice(0, 10)) u.updated++;
    for (const e of Array.isArray(r.entries) ? r.entries : []) { const n = at(e.at); if (n) n.notes++; }
  }
  const sum = (list) => list.reduce((a, x) => a + x.created + x.updated + x.notes, 0);
  const prevWeek = mine.filter((r) => { const t = String(r.updated || r.at || '').slice(0, 10); return t >= isoDay(now - 13 * DAY) && t < day0; }).length;
  const thisWeek = sum(activity);

  // Projects.
  const projects = mine.filter((r) => r.div === 'prj' && r.col === 'projects');
  const byState = PROJECT_STATES.map((s) => ({ label: s, n: projects.filter((p) => (p.state || 'Планується') === s).length }));
  const live = projects.filter((p) => p.state !== 'Завершено');
  const lastMove = (p) => {
    const notes = (Array.isArray(p.entries) ? p.entries : []).map((e) => e.at).filter(Boolean);
    return [p.updated, p.at, ...notes].filter(Boolean).sort().pop() || p.at;
  };
  const view = (p, why, score) => ({ id: p.id, title: name(p), level: p.clearance ?? 0, state: p.state || 'Планується', why, score });
  const ideas = [];
  for (const p of live) {
    const idle = lastMove(p) ? daysBetween(lastMove(p), new Date(now).toISOString()) : 0;
    const notes7 = (Array.isArray(p.entries) ? p.entries : []).filter((e) => String(e.at || '') >= day0).length;
    if (p.deadline && p.deadline < today) ideas.push(view(p, `термін минув ${p.deadline} — оновіть термін або завершіть`, 90));
    else if (p.deadline && p.deadline <= isoDay(now + 14 * DAY)) ideas.push(view(p, `термін ${p.deadline}, лишилося ${daysBetween(today, p.deadline)} дн.`, 80 - daysBetween(today, p.deadline)));
    if (p.state === 'Триває' && idle >= 7) ideas.push(view(p, `без руху ${idle} дн. — варто повернутися або поставити на паузу`, 60 + Math.min(idle, 30)));
    if (p.state === 'Планується' && idle >= 14) ideas.push(view(p, `планується вже ${idle} дн. — запустити чи відкласти`, 50));
    if (p.state === 'Триває' && notes7 >= 3) ideas.push(view(p, `набирає темп: ${notes7} записів за тиждень — варто розвивати далі`, 40 + notes7));
    if (p.state === 'На паузі' && idle >= 30) ideas.push(view(p, `на паузі ${idle} дн. — вирішити: відновити чи закрити`, 30));
  }
  const seen = new Set();
  const develop = ideas.sort((a, b) => b.score - a.score).filter((x) => (seen.has(x.id) ? false : seen.add(x.id))).slice(0, 5);

  // Tasks: open, overdue, done this week, and the pace.
  const myTasks = tasks.filter((t) => (t.clearance ?? 0) <= me.clearance && (t.assignee === me.id || t.author === me.id));
  const open = myTasks.filter((t) => t.status !== 'done');
  const overdue = open.filter((t) => t.due && t.due < today);
  const doneWeek = myTasks.filter((t) => t.status === 'done' && String(t.doneAt || t.updated || '').slice(0, 10) >= day0);
  const newWeek = myTasks.filter((t) => String(t.at || '').slice(0, 10) >= day0);
  const pace = doneWeek.length / 7; // a day
  const forecast = {
    tasksOpen: open.length,
    clearDays: pace > 0 ? Math.ceil(open.length / pace) : null,
    backlogTrend: newWeek.length - doneWeek.length, // > 0: the pile grows
    deadlines30: live.filter((p) => p.deadline && p.deadline >= today && p.deadline <= isoDay(now + 30 * DAY)).length,
    forecastsDue: mine.filter((r) => r.col === 'judgments' && r.kind === 'Прогноз' && isOpen(r) && r.due && r.due <= isoDay(now + 7 * DAY)).length,
    activityTrend: prevWeek ? Math.round(((thisWeek - prevWeek) / prevWeek) * 100) : null,
  };
  return {
    activity, thisWeek, prevWeek,
    projects: { total: projects.length, live: live.length, byState },
    tasks: { open: open.length, overdue: overdue.length, doneWeek: doneWeek.length, newWeek: newWeek.length },
    forecast, develop,
  };
}

/** Conclusions without the model: plain statements read off the figures (also the fallback when no model answers). */
export function plainConclusions(ins) {
  const out = [];
  const f = ins.forecast;
  if (f.activityTrend != null) out.push(f.activityTrend >= 0 ? `Активність за тиждень зросла на ${f.activityTrend}% порівняно з попереднім.` : `Активність за тиждень знизилась на ${-f.activityTrend}% порівняно з попереднім.`);
  else if (ins.thisWeek) out.push(`За тиждень — ${ins.thisWeek} дій у записах і проєктах.`);
  if (ins.projects.live) out.push(`У роботі ${ins.projects.live} з ${ins.projects.total} проєктів.`);
  if (ins.tasks.overdue) out.push(`Прострочених завдань: ${ins.tasks.overdue} — їх варто закрити або перенести першими.`);
  if (f.backlogTrend > 0) out.push(`Нових завдань за тиждень більше, ніж виконаних (+${f.backlogTrend}): черга росте.`);
  if (f.clearDays != null && ins.tasks.open) out.push(`За поточного темпу відкриті завдання (${ins.tasks.open}) буде закрито приблизно за ${f.clearDays} дн.`);
  if (f.deadlines30) out.push(`Термінів проєктів у найближчі 30 днів: ${f.deadlines30}.`);
  if (!out.length) out.push('За тиждень змін небагато — гарний момент спланувати наступні кроки в проєктах.');
  return out.slice(0, 5);
}

/** What the model is given: figures and the names it may see, nothing above LUMEN. */
export function insightsPrompt(ins, b) {
  const facts = {
    activity7days: ins.activity.map((x) => ({ day: x.day, actions: x.created + x.updated + x.notes })),
    thisWeek: ins.thisWeek, prevWeek: ins.prevWeek,
    projects: ins.projects, tasks: ins.tasks, forecast: ins.forecast,
    candidates: ins.develop.map((x) => ({ project: x.title, state: x.state, signal: x.why })),
    today: b ? b.sections.filter((s) => s.total).map((s) => ({ section: s.title, count: s.total })) : [],
  };
  return [
    { role: 'system', content: 'Ти — аналітик внутрішньої платформи. За цифрами нижче напиши українською стислий ранковий аналіз для керівника. '
      + 'Спирайся лише на подані цифри й назви, нічого не вигадуй. Пиши «рф», «росія» з малої. '
      + 'Відповідай лише JSON: {"conclusions": ["2–4 висновки, кожен одне речення з цифрою"], "forecast": "1–2 речення: що буде за поточного темпу за тиждень", "develop": [{"project": "назва з candidates", "next": "один конкретний наступний крок"}]} — develop до 3, лише з candidates.' },
    { role: 'user', content: JSON.stringify(facts) },
  ];
}
export function readInsights(raw, ins) {
  try {
    const s = String(raw || '');
    const j = JSON.parse(s.slice(s.indexOf('{'), s.lastIndexOf('}') + 1));
    const names = new Set(ins.develop.map((x) => x.title));
    return {
      conclusions: (Array.isArray(j.conclusions) ? j.conclusions : []).map(String).filter((x) => x.length > 10).slice(0, 4),
      forecast: typeof j.forecast === 'string' ? j.forecast.slice(0, 400) : '',
      develop: (Array.isArray(j.develop) ? j.develop : []).filter((x) => x && names.has(x.project) && x.next).map((x) => ({ project: String(x.project), next: String(x.next).slice(0, 240) })).slice(0, 3),
    };
  } catch { return null; }
}

// E-mail-safe charts: plain table bars (pictures and SVG are blocked by many mail clients).
const bar = (n, max, color = '#111111') => (n > 0 && max
  ? `<table role="presentation" cellpadding="0" cellspacing="0" style="width:100%"><tr><td style="height:12px;width:${Math.max(2, Math.round((n / max) * 100))}%;background:${color}"></td><td style="height:12px"></td></tr></table>`
  : '<div style="height:12px;border-bottom:1px solid #e2e0dc"></div>');
const DAYS_UA = ['нд', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'];
export function insightsHtml(ins, ai = null, news = []) {
  const head = (t) => `<tr><td style="padding:28px 0 8px;border-bottom:1px solid #111111;font:600 10px/16px Inter,'Helvetica Neue',Helvetica,Arial,sans-serif;letter-spacing:.18em;text-transform:uppercase;color:#111111">${esc(t)}</td></tr>`;
  const p = (t, c = '#1a1a1a') => `<tr><td style="padding:3px 0;font:15px/22px Inter,'Helvetica Neue',Helvetica,Arial,sans-serif;color:${c}">${t}</td></tr>`;
  const maxA = Math.max(1, ...ins.activity.map((x) => x.created + x.updated + x.notes));
  const act = ins.activity.map((x) => { const n = x.created + x.updated + x.notes; return `<tr><td style="width:36px;font:12px Inter,'Helvetica Neue',Helvetica,Arial,sans-serif;color:#777;padding:2px 6px 2px 0">${DAYS_UA[new Date(x.day).getUTCDay()]} ${+x.day.slice(8)}</td><td style="padding:2px 0">${bar(n, maxA)}</td><td style="width:28px;text-align:right;font:12px Inter,'Helvetica Neue',Helvetica,Arial,sans-serif;color:#555">${n}</td></tr>`; }).join('');
  const maxS = Math.max(1, ...ins.projects.byState.map((x) => x.n));
  const states = ins.projects.byState.map((x) => `<tr><td style="width:96px;font:12px Inter,'Helvetica Neue',Helvetica,Arial,sans-serif;color:#777;padding:2px 6px 2px 0">${esc(x.label)}</td><td style="padding:2px 0">${bar(x.n, maxS, '#333')}</td><td style="width:28px;text-align:right;font:12px Inter,'Helvetica Neue',Helvetica,Arial,sans-serif;color:#555">${x.n}</td></tr>`).join('');
  const t = ins.tasks;
  const conclusions = (ai?.conclusions?.length ? ai.conclusions : plainConclusions(ins)).map((c) => p(`· ${esc(c)}`)).join('');
  const f = ins.forecast;
  const forecastText = ai?.forecast || [
    f.clearDays != null && t.open ? `За поточного темпу (${t.doneWeek} виконано за тиждень) відкриті завдання буде закрито приблизно за ${f.clearDays} дн.` : t.open ? `Відкритих завдань ${t.open}, а за тиждень жодне не закрито — без руху черга лишиться.` : 'Відкритих завдань немає.',
    f.deadlines30 ? `Найближчі 30 днів: ${f.deadlines30} термін(и) проєктів.` : '',
    f.forecastsDue ? `Аналітичних прогнозів на перевірку цього тижня: ${f.forecastsDue}.` : '',
  ].filter(Boolean).join(' ');
  const steps = new Map((ai?.develop || []).map((x) => [x.project, x.next]));
  const develop = ins.develop.length ? ins.develop.map((x) => p(`<b>${esc(x.title)}</b> <span style="color:#777">· ${esc(x.state)}</span><br><span style="color:#555">${esc(x.why)}${steps.get(x.title) ? `. Наступний крок: ${esc(steps.get(x.title))}` : ''}</span>`)).join('') : p('Усі проєкти рухаються за планом — нових сигналів немає.', '#999');
  // The first section of the current CONTEXT News issue: the picture beside the whole summary, as in the issue.
  const newsRows = news.length ? head('Ключові новини доби · CONTEXT') + news.map((n) => {
    const t = typeof n === 'string' ? { text: n } : n;
    const pic = t.image ? `<td style="width:132px;padding:6px 14px 6px 0;vertical-align:top">${t.url ? `<a href="${esc(t.url)}">` : ''}<img src="${esc(t.image)}" width="132" alt="" style="display:block;width:132px;height:auto;border-radius:3px;border:0">${t.url ? '</a>' : ''}</td>` : '';
    const src = t.domain ? `<div style="font:12px Inter,'Helvetica Neue',Helvetica,Arial,sans-serif;color:#777;padding-top:4px">${t.url ? `<a href="${esc(t.url)}" style="color:#777">${esc(t.domain)}</a>` : esc(t.domain)}</div>` : '';
    return `<tr><td style="padding:6px 0;border-bottom:1px solid #eee"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>${pic}<td style="vertical-align:top;font:15px/22px Inter,'Helvetica Neue',Helvetica,Arial,sans-serif;color:#1a1a1a">${esc(t.text)}${src}</td></tr></table></td></tr>`;
  }).join('') : '';
  return `
    ${p('<span style="font-size:13px;color:#777">Повний бриф із графіками й схемами — у PDF у вкладенні.</span>')}
    ${head('Аналітичні висновки')}${conclusions}
    ${head('Активність за 7 днів')}<tr><td><table role="presentation" width="100%" cellpadding="0" cellspacing="0">${act}</table></td></tr>
    ${p(`<span style="font-size:13px;color:#777">Створено, змінено записів і додано записів у роботу над проєктами. Цього тижня: ${ins.thisWeek}${ins.prevWeek ? `, минулого: ${ins.prevWeek}` : ''}.</span>`)}
    ${ins.projects.total ? `${head(`Проєкти за станом · ${ins.projects.total}`)}<tr><td><table role="presentation" width="100%" cellpadding="0" cellspacing="0">${states}</table></td></tr>` : ''}
    ${head('Завдання')}<tr><td><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
      ${[['відкрито', t.open, '#111'], ['прострочено', t.overdue, '#111111'], ['нових за тиждень', t.newWeek, '#555'], ['виконано за тиждень', t.doneWeek, '#2e6b3f']].map(([l, n, c]) => `<td style="padding:6px 8px 6px 0;vertical-align:top"><div style="font:400 26px/30px Inter,'Helvetica Neue',Helvetica,Arial,sans-serif;color:${c}">${n}</div><div style="font:12px Inter,'Helvetica Neue',Helvetica,Arial,sans-serif;color:#777">${l}</div></td>`).join('')}
    </tr></table></td></tr>
    ${head('Прогноз')}${p(esc(forecastText))}
    ${head('Що варто розвивати')}${develop}
    ${newsRows}`;
}

/** The analytical part in plain text (the letter's text version). */
export function insightsText(ins, ai = null, news = []) {
  const f = ins.forecast;
  const lines = ['АНАЛІТИЧНІ ВИСНОВКИ', ...(ai?.conclusions?.length ? ai.conclusions : plainConclusions(ins)).map((c) => `  · ${c}`)];
  lines.push('', `АКТИВНІСТЬ ЗА 7 ДНІВ: ${ins.activity.map((x) => x.created + x.updated + x.notes).join(' · ')} (цього тижня ${ins.thisWeek}${ins.prevWeek ? `, минулого ${ins.prevWeek}` : ''})`);
  lines.push(`ЗАВДАННЯ: відкрито ${ins.tasks.open}, прострочено ${ins.tasks.overdue}, виконано за тиждень ${ins.tasks.doneWeek}`);
  if (ai?.forecast) lines.push('', `ПРОГНОЗ: ${ai.forecast}`);
  else if (f.clearDays != null) lines.push('', `ПРОГНОЗ: відкриті завдання буде закрито приблизно за ${f.clearDays} дн.`);
  if (ins.develop.length) {
    const steps = new Map((ai?.develop || []).map((x) => [x.project, x.next]));
    lines.push('', 'ЩО ВАРТО РОЗВИВАТИ', ...ins.develop.map((x) => `  · ${x.title} (${x.state}): ${x.why}${steps.get(x.title) ? `. Наступний крок: ${steps.get(x.title)}` : ''}`));
  }
  if (news.length) lines.push('', 'КЛЮЧОВІ НОВИНИ ДОБИ · CONTEXT', ...news.map((n) => (typeof n === 'string' ? `  · ${n}` : `  · ${n.text}${n.url ? ` (${n.url})` : ''}`)));
  return lines.join('\n');
}

/* ---------- Security picture: the GPR index and the oblasts' official air-raid alerts ---------- */

// A schematic map of Ukraine: one tile per oblast in its rough place (west → east, north → south). A tile map reads
// at a glance in a letter and needs no borders; it is a scheme, not a geographic map.
export const UA_GRID = [
  ['Волинська', 1, 0], ['Рівненська', 2, 0], ['Житомирська', 3, 0], ['Київська', 4, 0], ['Чернігівська', 5, 0], ['Сумська', 6, 0],
  ['Львівська', 0, 1], ['Тернопільська', 1, 1], ['Хмельницька', 2, 1], ['Вінницька', 3, 1], ['Київ', 4, 1], ['Полтавська', 5, 1], ['Харківська', 6, 1], ['Луганська', 7, 1],
  ['Закарпатська', 0, 2], ['Івано-Франківська', 1, 2], ['Чернівецька', 2, 2], ['Кіровоградська', 3, 2], ['Черкаська', 4, 2], ['Дніпропетровська', 5, 2], ['Донецька', 6, 2],
  ['Одеська', 3, 3], ['Миколаївська', 4, 3], ['Херсонська', 5, 3], ['Запорізька', 6, 3],
  ['Севастополь', 4, 4], ['Крим', 5, 4],
];
const OCCUPIED = new Set(['Крим', 'Севастополь']); // temporarily occupied: no alerts data, shown apart
// An oblast's key from its name in any spelling the sources use (Ukrainian, with «область»; English, with «Oblast»).
const EN = [[/vinn/i, 'Вінницька'], [/volyn/i, 'Волинська'], [/dnipro/i, 'Дніпропетровська'], [/donet/i, 'Донецька'], [/zhyt|zhit/i, 'Житомирська'],
  [/zakarp|transcarp/i, 'Закарпатська'], [/zapor/i, 'Запорізька'], [/ivano|frank/i, 'Івано-Франківська'], [/kirov|kropyv/i, 'Кіровоградська'], [/luhan|lugan/i, 'Луганська'],
  [/lviv|lvov/i, 'Львівська'], [/mykol|nikol/i, 'Миколаївська'], [/odes/i, 'Одеська'], [/poltav/i, 'Полтавська'], [/rivn|rovn/i, 'Рівненська'], [/sumy|sumsk/i, 'Сумська'],
  [/ternop/i, 'Тернопільська'], [/khark|kharkov/i, 'Харківська'], [/kherson/i, 'Херсонська'], [/khmel/i, 'Хмельницька'], [/cherkas/i, 'Черкаська'], [/chernivt|chernovt/i, 'Чернівецька'],
  [/chernih|chernig/i, 'Чернігівська'], [/sevast/i, 'Севастополь'], [/crimea|krym/i, 'Крим']];
export function uaKeyOf(name) {
  const n = String(name || '');
  if (/[а-яіїєґ]/i.test(n)) return keyOf(n);
  if (/kyiv|kiev/i.test(n)) return /oblast|region|province/i.test(n) ? 'Київська' : 'Київ';
  return EN.find(([re]) => re.test(n))?.[1] || '';
}
const keyOf = (name) => String(name || '').replace(/^м\.\s*|^місто\s*/i, '').replace(/\s*(область|обл\.?)$/i, '').replace(/^Автономна Республіка\s*/i, '').trim();
/** Tiles with the oblasts' alert hours (7 days and 24 hours); null where no data was read. */
export function alertTiles(alerts) {
  const by = new Map(Object.entries(alerts?.byOblast || {}).map(([n, v]) => [keyOf(n), v]));
  return UA_GRID.map(([key, c, r]) => ({ key, c, r, occupied: OCCUPIED.has(key), h7: by.get(key)?.h7 ?? null, h24: by.get(key)?.h24 ?? null }));
}
/** The GPR picture: the last 30 days (raw daily values), the week's mean against the month's. */
export function gprPicture(series) {
  const s = (series || []).filter((p) => Number.isFinite(p?.value)).slice(-30);
  if (s.length < 10) return null;
  const mean = (l) => l.reduce((a, p) => a + p.value, 0) / (l.length || 1);
  const week = mean(s.slice(-7)); const month = mean(s);
  return { days: s, week: Math.round(week), month: Math.round(month), change: Math.round(((week - month) / month) * 100), last: s.at(-1).date };
}
// A tile's colour: the brand crimson at a strength that follows the hours (semi-transparent over the page).
export const heat = (h, max) => (h == null || !max ? 0 : Math.max(0.08, Math.min(1, h / max)));
const mix = (a) => { const c = [17, 17, 17]; const w = [255, 255, 255]; return `#${c.map((v, i) => Math.round(w[i] + (v - w[i]) * a).toString(16).padStart(2, '0')).join('')}`; };

export function worldHtml({ gpr, alerts, visits } = {}) {
  const head = (t) => `<tr><td style="padding:28px 0 8px;border-bottom:1px solid #111111;font:600 10px/16px Inter,'Helvetica Neue',Helvetica,Arial,sans-serif;letter-spacing:.18em;text-transform:uppercase;color:#111111">${esc(t)}</td></tr>`;
  const note = (t) => `<tr><td style="padding:4px 0;font:12px/17px Inter,'Helvetica Neue',Helvetica,Arial,sans-serif;color:#777">${t}</td></tr>`;
  let out = '';
  const g = gprPicture(gpr);
  if (g) {
    const max = Math.max(...g.days.map((d) => d.value));
    const bars = g.days.map((d) => `<td style="vertical-align:bottom;padding:0 1px"><div style="height:${Math.max(2, Math.round((d.value / max) * 56))}px;background:${d.value >= g.month ? '#111111' : '#bdbdbd'}"></div></td>`).join('');
    out += head('Індекс геополітичного ризику (GPR)')
      + `<tr><td style="font:15px/22px Inter,'Helvetica Neue',Helvetica,Arial,sans-serif;color:#1a1a1a">Середнє за тиждень <b>${g.week}</b> · за місяць ${g.month} · ${g.change >= 0 ? 'вище' : 'нижче'} місячного на ${Math.abs(g.change)}%</td></tr>`
      + `<tr><td style="padding-top:6px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="height:58px"><tr>${bars}</tr></table></td></tr>`
      + note(`Щоденний індекс Caldara–Iacoviello за 30 днів (100 — середній рівень 1985–2019), останній день у даних — ${esc(g.last)}. Бордовим — дні вище місячного середнього.`);
  }
  const vp = visitsPicture(visits);
  if (vp) {
    const mx = Math.max(1, ...vp.daily.map((d) => d.views));
    const col = (d) => `<td style="vertical-align:bottom;padding:0 2px;text-align:center"><div style="height:${Math.max(2, Math.round((d.views / mx) * 46))}px;background:#cfcfcf"></div><div style="height:${Math.max(2, Math.round((d.visitors / mx) * 46))}px;margin-top:-${Math.max(2, Math.round((d.visitors / mx) * 46))}px;width:50%;margin-left:25%;background:#111111"></div></td>`;
    const kpi = (l, x) => `<td style="padding:0 14px 0 0;vertical-align:top"><div style="font:300 28px/32px Inter,'Helvetica Neue',Helvetica,Arial,sans-serif;color:#111111">${x}</div><div style="font:11px/15px Inter,'Helvetica Neue',Helvetica,Arial,sans-serif;color:#777">${l}</div></td>`;
    const line = (sh) => `<tr><td style="padding:3px 0;font:13px/19px Inter,'Helvetica Neue',Helvetica,Arial,sans-serif;color:#333"><span style="color:#777">${esc(sh.title)}:</span> ${sh.rows.map((r) => `${esc(r.name)} <b>${r.visitors}</b>`).join(' · ')}</td></tr>`;
    out += head('Відвідування платформи за 7 днів')
      + `<tr><td style="padding-top:2px"><table role="presentation" cellpadding="0" cellspacing="0"><tr>${kpi('відвідувачі', vp.visitors)}${kpi('перегляди', vp.views)}${kpi('переглядів на відвідувача', vp.perVisitor)}${kpi('країн', vp.countryCount)}</tr></table></td></tr>`
      + (vp.change == null ? '' : note(`${vp.change >= 0 ? '+' : '−'}${Math.abs(vp.change)}% відвідувачів до попередніх 7 днів`))
      + `<tr><td style="padding-top:8px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr style="height:50px">${vp.daily.map(col).join('')}</tr><tr>${vp.daily.map((d) => `<td style="text-align:center;font:10px Inter,'Helvetica Neue',Helvetica,Arial,sans-serif;color:#777;padding-top:3px">${esc(d.label)}</td>`).join('')}</tr></table></td></tr>`
      + note('<span style="color:#111111">■</span> відвідувачі &nbsp; <span style="color:#cfcfcf">■</span> перегляди')
      + vp.shares.map(line).join('')
      + note('Сайт reactioncore.uk · без cookies і IP-адрес. Повні таблиці — у «Доступи → Відвідування».');
  }
  const tiles = alertTiles(alerts);
  const known = tiles.filter((t) => t.h7 != null);
  if (known.length) {
    const max = Math.max(1, ...known.map((t) => t.h7));
    const barCell = (n, m) => `<table role="presentation" cellpadding="0" cellspacing="0" style="width:100%"><tr><td style="height:12px;width:${Math.max(2, Math.round((n / m) * 100))}%;background:${mix(heat(n, m))}"></td><td></td></tr></table>`;
    const top = [...known].filter((t) => !t.occupied).sort((a, b) => b.h7 - a.h7).slice(0, 3);
    out += head('Повітряні тривоги за 7 днів')
      + `<tr><td style="font:15px/22px Inter,'Helvetica Neue',Helvetica,Arial,sans-serif;color:#1a1a1a">Найдовше під тривогою: ${top.map((t) => `<b>${esc(t.key)}</b> (${Math.round(t.h7)} год)`).join(', ')}.</td></tr>`
      + `<tr><td style="padding-top:6px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0">${[...known].filter((t) => !t.occupied).sort((a, b) => b.h7 - a.h7).slice(0, 8).map((t) => `<tr><td style="width:150px;font:13px Inter,'Helvetica Neue',Helvetica,Arial,sans-serif;color:#333;padding:2px 8px 2px 0">${esc(t.key)}</td><td style="padding:2px 0">${barCell(t.h7, max)}</td><td style="width:56px;text-align:right;font:12px Inter,'Helvetica Neue',Helvetica,Arial,sans-serif;color:#555">${Math.round(t.h7)} год</td></tr>`).join('')}</table></td></tr>`
      + note('Сумарні години офіційних повітряних тривог за тиждень (дані alerts.in.ua) — огляд минулого, не прогноз. Карта областей — у PDF у вкладенні.');
  }
  return out;
}
