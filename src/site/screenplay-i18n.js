// SCREENPLAY in other languages: the model, its page and the daily-data notes are written in Ukrainian, and the model
// recognises states by their Ukrainian names, so nothing in it is changed. What is translated is what reaches the
// screen: every text and label inside the space, as it is drawn and whenever it changes, piece by piece from
// src/i18n/screenplay-en.json (the pieces come from scripts/screenplay-strings.py). Every language but Ukrainian
// shows the English version; in Ukrainian nothing is touched.

/** A translator for a dictionary: whole pieces only (not inside a longer word), longest first (pure — tested). */
export function makeTranslator(dict) {
  const keys = Object.keys(dict).filter(Boolean).sort((a, b) => b.length - a.length);
  if (!keys.length) return (s) => s;
  const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  // a piece that starts (ends) with a letter must not be the middle of a longer word; one that starts or ends with a
  // sign («, :, ( …) may sit right against a number or a name
  const L = /^\p{L}/u; const R = /\p{L}$/u;
  const one = (k) => `${L.test(k) ? '(?<![\\p{L}\\p{N}])' : ''}${esc(k)}${R.test(k) ? '(?![\\p{L}])' : ''}`;
  const re = new RegExp(keys.map(one).join('|'), 'gu');
  return (s) => {
    if (!s || !/[А-Яа-яІіЇїЄєҐґ]/.test(s)) return s;
    return s.replace(re, (m) => dict[m]).replace(/(\d),(\d)/g, '$1.$2');
  };
}

/** Translates `root` now and keeps it translated as the space redraws it. */
export function translateLive(root, tr) {
  const ATTRS = ['aria-label', 'title', 'placeholder'];
  const text = (n) => { const v = tr(n.nodeValue); if (v !== n.nodeValue) n.nodeValue = v; };
  const attrs = (el) => ATTRS.forEach((a) => { const v = el.getAttribute?.(a); if (v) { const t = tr(v); if (t !== v) el.setAttribute(a, t); } });
  const walk = (node) => {
    if (node.nodeType === 3) return text(node);
    if (node.nodeType !== 1) return;
    attrs(node);
    const w = document.createTreeWalker(node, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
    for (let n = w.nextNode(); n; n = w.nextNode()) { if (n.nodeType === 3) text(n); else attrs(n); }
  };
  walk(root);
  const mo = new MutationObserver((list) => {
    for (const m of list) {
      if (m.type === 'characterData') text(m.target);
      else if (m.type === 'attributes') attrs(m.target);
      else m.addedNodes.forEach(walk);
    }
  });
  mo.observe(root, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS });
  return mo;
}
