// A PDF opened on the site before it is downloaded: the brief's (or a study's) pages drawn one under another with
// pdf.js in a full-window reader, with «Download» and «Close» above. Any link marked data-pdf-view opens here; without
// script the same link simply opens the file in the browser (no download attribute on it).
import { lang } from './i18n.js';

const PAGES = { uk: 'стор.', de: 'S.', fr: 'p.', en: 'pp.' };
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const DL = '<svg width="15" height="15" viewBox="0 0 16 16" aria-hidden="true"><path d="M8 2v8.5M4.5 7 8 10.5 11.5 7M3 13.5h10" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const X = '<svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 3.5l9 9M12.5 3.5l-9 9" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg>';

let pdfjs = null;
const lib = async () => {
  if (!pdfjs) {
    pdfjs = await import('pdfjs-dist');
    pdfjs.GlobalWorkerOptions.workerSrc = new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url).href;
  }
  return pdfjs;
};

/** The file's name for saving: the link's own, else the last part of its address. */
export const fileName = (src) => decodeURIComponent(String(src).split('?')[0].split('#')[0].split('/').pop() || 'document.pdf');

/** Opens `src` in the reader. `title` heads it. Returns the dialog (closed and removed on Esc, ×, or a click outside). */
export function openPdf(src, title = '') {
  const dlg = document.createElement('dialog');
  dlg.className = 'pv';
  dlg.setAttribute('aria-label', title || fileName(src));
  dlg.innerHTML = `<div class="pv-bar"><span class="pv-t" data-no-i18n>${esc(title || fileName(src))}</span><span class="pv-n" data-no-i18n></span>
<a class="pv-dl" href="${esc(src)}" download="${esc(fileName(src))}">${DL}<span>Download PDF</span></a>
<button type="button" class="pv-x" aria-label="Close">${X}</button></div>
<div class="pv-pages"><p class="pv-wait">Loading…</p></div>`;
  (document.querySelector('.mx') || document.body).appendChild(dlg); // inside .mx: the site's colours and links
  const prevOverflow = document.documentElement.style.overflow;
  document.documentElement.style.overflow = 'hidden';
  let doc = null; let io = null; let gone = false;
  const close = () => { if (gone) return; gone = true; io?.disconnect(); doc?.destroy?.(); document.documentElement.style.overflow = prevOverflow; if (dlg.open) dlg.close(); dlg.remove(); };
  dlg.addEventListener('close', close);
  dlg.querySelector('.pv-x').addEventListener('click', close);
  // a click on the dark field around the pages closes it, as on any viewer
  dlg.addEventListener('click', (e) => { if (e.target === dlg || e.target.classList.contains('pv-pages')) close(); });
  if (typeof dlg.showModal === 'function') dlg.showModal(); else dlg.setAttribute('open', '');
  dlg.querySelector('.pv-x').focus({ preventScroll: true });

  const box = dlg.querySelector('.pv-pages');
  (async () => {
    try {
      const pj = await lib();
      doc = await pj.getDocument(src).promise;
      if (!dlg.isConnected) return;
      box.innerHTML = '';
      dlg.querySelector('.pv-n').textContent = `${doc.numPages} ${PAGES[lang] || PAGES.en}`;
      const first = await doc.getPage(1);
      const vp1 = first.getViewport({ scale: 1 });
      const width = Math.min(880, box.clientWidth - 32 || 880);
      const scale = (width / vp1.width) * Math.min(2.5, window.devicePixelRatio || 1);
      // every page holds its place at once (the scroll does not jump), and is drawn as it comes near the screen
      const draw = async (c) => {
        if (c.dataset.drawn) return; c.dataset.drawn = '1';
        const page = await doc.getPage(+c.dataset.p);
        const vp = page.getViewport({ scale });
        c.width = Math.round(vp.width); c.height = Math.round(vp.height);
        await page.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise;
      };
      io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { io.unobserve(e.target); draw(e.target).catch(() => {}); } }), { root: box, rootMargin: '600px 0px' });
      for (let i = 1; i <= doc.numPages; i++) {
        const c = document.createElement('canvas');
        c.dataset.p = String(i);
        c.setAttribute('role', 'img'); c.setAttribute('aria-label', `Page ${i}`);
        c.style.aspectRatio = `${vp1.width} / ${vp1.height}`;
        box.appendChild(c); io.observe(c);
      }
    } catch {
      if (dlg.isConnected) box.innerHTML = `<p class="pv-wait">The document did not open here. <a class="lnk" href="${esc(src)}" target="_blank" rel="noopener">Open the PDF</a></p>`;
    }
  })();
  return dlg;
}

/** Every link marked data-pdf-view opens in the reader (a plain click; Ctrl/⌘-click and the middle button stay the browser's). */
export function startPdfLinks(root = document) {
  root.addEventListener('click', (e) => {
    const a = e.target.closest?.('a[data-pdf-view]');
    if (!a || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault(); e.stopPropagation();
    openPdf(a.getAttribute('href'), a.dataset.pdfView || '');
  });
}
