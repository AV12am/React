// The account mark at the top right of every page of the public site (src/site/partials/header.html): signed out —
// a person outline that opens «Continue with Google / LinkedIn»; signed in — the person's initial, opening their name,
// e-mail and «Sign out». Shown only once sign-in is on (SITE_OPEN false and Supabase configured): while the site is
// open to everyone there is nothing to sign in to, so it stays hidden.
import { PROVIDERS, session, signInWith, signOut, enabled } from './auth.js';
import { SITE_OPEN } from '../lib/site-open.js';
import { closeOthers } from './menus.js';
import { hasPass, dropPass } from './pass.js';

const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const PERSON = '<svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><circle cx="9" cy="6.2" r="3.2" fill="none" stroke="currentColor" stroke-width="1.3"/><path d="M2.8 16c.6-3.3 3.1-5.1 6.2-5.1s5.6 1.8 6.2 5.1" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/></svg>';

/** What the person is called and their initial, from the provider's profile (pure — tested). */
export function whoOf(s) {
  const u = s?.user || {};
  const m = u.user_metadata || {};
  const name = String(m.full_name || m.name || '').trim();
  const email = String(u.email || m.email || '').trim();
  const letter = (name || email).trim().charAt(0).toUpperCase();
  const first = name.split(/\s+/)[0] || email.split('@')[0] || '';
  const pic = String(m.avatar_url || m.picture || '');
  return { name, email, letter, first, picture: /^https:\/\//.test(pic) ? pic : '' };
}

export async function mountAccount(open = SITE_OPEN, on = enabled) {
  const box = document.querySelector('[data-acct]');
  // «Sign in» offers beside the products (the menu note, the home page): they open this menu; hidden when there is
  // nothing to sign in to or the person is already in.
  const offers = [...document.querySelectorAll('[data-signin]')];
  const hideOffers = () => offers.forEach((o) => { o.hidden = true; });
  if (!box || open || !on) return hideOffers();
  const btn = box.querySelector('.acct-btn');
  const menu = box.querySelector('.acct-menu');
  box.hidden = false;
  const s = await session().catch(() => null);
  if (s) {
    const me = whoOf(s);
    // Signed in, as on most sites: the person's picture (or initial) and first name; the name gives way on a phone.
    const face = me.picture ? `<img class="acct-pic" src="${esc(me.picture)}" alt="" referrerpolicy="no-referrer">` : esc(me.letter || '•');
    btn.innerHTML = `<span class="acct-in" aria-hidden="true">${face}</span><span class="acct-name" data-no-i18n>${esc(me.first)}</span>`;
    btn.classList.add('is-in');
    btn.setAttribute('aria-label', 'Account');
    btn.title = me.name || me.email;
    const img = btn.querySelector('.acct-pic');
    if (img) img.addEventListener('error', () => { img.replaceWith(document.createTextNode(me.letter || '•')); });
    hideOffers();
    menu.innerHTML = `<div class="acct-who">${me.name ? `<b data-no-i18n>${esc(me.name)}</b>` : ''}<span data-no-i18n>${esc(me.email)}</span></div><button type="button" data-out>Sign out</button>`;
  } else if (await hasPass()) {
    // the owner's pass (src/site/pass.js): the products open without signing in; the menu can forget it
    hideOffers();
    btn.innerHTML = `<span class="acct-in" aria-hidden="true">R</span>`;
    btn.classList.add('is-in');
    btn.setAttribute('aria-label', 'Account');
    menu.innerHTML = `<div class="acct-who"><b>Owner access</b><span>The products open without signing in in this browser.</span></div><button type="button" data-drop>Forget owner access</button>`;
  } else {
    btn.innerHTML = PERSON;
    btn.setAttribute('aria-label', 'Sign in');
    menu.innerHTML = `<div class="acct-who"><span>Sign in</span></div>${PROVIDERS.map((p) => `<button type="button" data-p="${p.id}">Continue with ${p.name}</button>`).join('')}`;
  }
  const close = () => { box.classList.remove('open'); btn.setAttribute('aria-expanded', 'false'); };
  btn.addEventListener('click', (e) => { e.stopPropagation(); const o = !box.classList.contains('open'); if (o) closeOthers(box); box.classList.toggle('open', o); btn.setAttribute('aria-expanded', String(o)); });
  menu.addEventListener('click', (e) => {
    const p = e.target.closest('[data-p]');
    if (p) return signInWith(p.dataset.p);
    if (e.target.closest('[data-out]')) { signOut(); location.reload(); }
    if (e.target.closest('[data-drop]')) { dropPass(); location.reload(); }
  });
  offers.forEach((o) => o.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); closeOthers(box); box.classList.add('open'); btn.setAttribute('aria-expanded', 'true'); btn.focus({ preventScroll: true }); }));
  document.addEventListener('click', (e) => { if (!box.contains(e.target)) close(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
}
