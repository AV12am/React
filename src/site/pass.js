// The owner's pass: the site's owner opens the products (CONTEXT, SITUATION, SCREENPLAY) without signing in.
// Opening any page once with ?pass=<the owner's key> keeps the pass in this browser; ?pass=off forgets it. Only the
// key's SHA-256 is in the code, so the key itself is not in the site's files. (Like the sign-in card it is a gate in
// the browser, not a lock on data.)
const PASS_HASH = '2c218fdc2c842924fc53564150c59d57497dc672dad9e82346a153794a31f256';
const FLAG = 'reaction-site/pass';

/** SHA-256 of a text, as hex (pure — tested). */
export async function sha256hex(text) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(String(text)));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
export const isPass = async (key) => (await sha256hex(key)) === PASS_HASH;

const store = { get: () => { try { return localStorage.getItem(FLAG); } catch { return null; } }, set: (v) => { try { if (v) localStorage.setItem(FLAG, v); else localStorage.removeItem(FLAG); } catch { /* private mode */ } } };

/** Takes ?pass= from the address (and removes it from the address bar). */
export const passReady = (async () => {
  if (typeof location === 'undefined') return;
  const url = new URL(location.href); const key = url.searchParams.get('pass');
  if (key == null) return;
  if (key === 'off') store.set(null); else if (await isPass(key)) store.set(PASS_HASH);
  url.searchParams.delete('pass'); history.replaceState(null, '', url.pathname + url.search + url.hash);
})();

/** Whether this browser holds the owner's pass. */
export async function hasPass() { await passReady; return store.get() === PASS_HASH; }
/** Forgets the pass in this browser. */
export function dropPass() { store.set(null); }
