// The e-mail splash: an animated GIF of the REACTIONcore mark for the top of a letter (600 px wide in the letter,
// drawn at 2× for sharp screens). The first frame is the finished splash — Outlook on Windows shows only that one —
// then the petals fold into the centre and open again one by one, a light passes over the mark, and it rests.
// Minimal, as on the site: the mark, the wordmark and one line on black — no grid, frame or ring.
// Run: node scripts/mail-splash.cjs [en|uk]   → public/email/splash[-uk].gif and a still splash[-uk].png
const { chromium } = require('playwright');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const OUT = path.join(ROOT, 'public', 'email');
const LANG = process.argv[2] === 'uk' ? 'uk' : 'en';
const TEXT = {
  en: { line: 'Open sources. One picture.' },
  uk: { line: 'Відкриті джерела. Одна картина.' },
}[LANG];
const W = 1200, H = 600, FPS = 20;
const font = (f) => `url(data:font/ttf;base64,${fs.readFileSync(path.join(ROOT, 'public', 'fonts', f)).toString('base64')}) format('truetype')`;
const PETAL = 'M0 -96L13.44 -57.6L2.4 -23.04L0 -26.88L-2.4 -23.04L-13.44 -57.6Z';

const HTML = `<!doctype html><meta charset="utf-8"><style>
@font-face{font-family:Corm;src:${font('CormorantGaramond-Medium.ttf')}}
@font-face{font-family:Cinzel;src:${font('Cinzel-Medium.ttf')}}
@font-face{font-family:Mono;src:${font('JetBrainsMono-Regular.ttf')}}
*{margin:0;box-sizing:border-box}
body{width:${W}px;height:${H}px;background:#0a0a0a;overflow:hidden;position:relative;font-family:Corm;color:#ededed}
.mark{position:absolute;left:50%;top:222px;width:230px;height:230px;margin:-115px 0 0 -115px}
.wm{position:absolute;left:0;right:0;top:374px;text-align:center;font-family:Cinzel;font-size:46px;letter-spacing:.34em;padding-left:.34em;white-space:nowrap}
.wm sup{font-family:Mono;font-size:19px;letter-spacing:.08em;color:#8c8c8c;vertical-align:28px;margin-left:-.5em}
.rule{position:absolute;left:50%;top:448px;height:2px;background:#3a3a3a}
.line{position:absolute;left:0;right:0;top:468px;text-align:center;font-size:34px;font-style:italic;color:#a3a3a3;letter-spacing:.01em}
</style>
<svg class="mark" viewBox="-110 -110 220 220"><defs>
<linearGradient id="glint" gradientUnits="userSpaceOnUse" x1="-110" y1="-110" x2="110" y2="110"><stop offset="0" stop-color="#ededed"/><stop id="g1" offset="0" stop-color="#ededed"/><stop id="g2" offset="0" stop-color="#ffffff"/><stop id="g3" offset="0" stop-color="#ededed"/><stop offset="1" stop-color="#ededed"/></linearGradient></defs>
<g id="petals" fill="url(#glint)">${Array.from({ length: 8 }, (_, i) => `<path d="${PETAL}" data-i="${i}"/>`).join('')}</g>
<path id="core" d="M0 -8.64L8.64 0L0 8.64L-8.64 0Z" fill="#ededed"/></svg>
<div class="wm" id="wm">REACTION<sup>core</sup></div><div class="rule" id="rule"></div>
<div class="line" id="line">${TEXT.line}</div>
<script>
const clamp=(x)=>Math.max(0,Math.min(1,x));
const ease=(x)=>1-Math.pow(1-clamp(x),3);
const inout=(x)=>{x=clamp(x);return x<.5?4*x*x*x:1-Math.pow(-2*x+2,3)/2};
const petals=[...document.querySelectorAll('#petals path')];
// t in seconds over one loop of 6.0 s: rest 0–1.6, fold 1.6–2.3, open 2.3–3.9 (staggered), glint 3.9–4.8, rest to 6.0
window.at=(t)=>{
  const fold=inout((t-1.6)/0.7);              // 0 → 1: petals into the centre
  const spin=inout((t-1.6)/2.2);              // the mark turns 45° once over fold+open
  const rot=spin*45;
  petals.forEach((p,i)=>{
    const open=ease((t-2.3-i*0.12)/0.7);       // each opens after the one before
    const s= t<2.3 ? 1-fold*0.96 : 0.04+open*0.96;
    const o= t<2.3 ? 1-fold*0.75 : 0.25+open*0.75;
    p.setAttribute('transform','rotate('+(i*45+rot).toFixed(2)+') scale('+s.toFixed(3)+')');
    p.setAttribute('opacity',o.toFixed(3));
  });
  const core=document.getElementById('core');
  const pulse=t>1.9&&t<3.0?1+0.6*Math.sin(Math.PI*clamp((t-1.9)/1.1)):1;
  // the centre is a square: it turns twice as far (90°) so it turns visibly and ends as it began — no jump at the loop
  core.setAttribute('transform','rotate('+(rot*2).toFixed(2)+') scale('+pulse.toFixed(3)+')');
  const g=clamp((t-3.9)/0.9)*1.6-0.3;          // the light passes from top-left to bottom-right
  document.getElementById('g1').setAttribute('offset',clamp(g-0.12));
  document.getElementById('g2').setAttribute('offset',clamp(g));
  document.getElementById('g3').setAttribute('offset',clamp(g+0.12));
  // the words dip while the mark folds and come back after it opens
  const words=t<2.3?1-0.7*inout((t-1.6)/0.5):0.3+0.7*ease((t-3.2)/0.8);
  document.getElementById('wm').style.opacity=words;
  document.getElementById('wm').style.letterSpacing=(0.34+0.06*(1-words))+'em';
  const lineO=t<2.3?1-inout((t-1.6)/0.4):ease((t-3.6)/0.7);
  document.getElementById('line').style.opacity=lineO;
  document.getElementById('line').style.transform='translateY('+(10*(1-lineO)).toFixed(1)+'px)';
  const rw=t<2.3?1-inout((t-1.6)/0.5):ease((t-3.3)/0.8);
  const rule=document.getElementById('rule');rule.style.width=(240*rw)+'px';rule.style.marginLeft=(-120*rw)+'px';
};
</script>`;

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const tmp = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'splash-'));
  const b = await chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {});
  const p = await b.newPage({ viewport: { width: W, height: H } });
  await p.setContent(HTML, { waitUntil: 'load' });
  await p.evaluate(() => document.fonts.ready);
  const LOOP = 6.0, N = Math.round(LOOP * FPS);
  for (let k = 0; k < N; k++) {
    await p.evaluate((t) => window.at(t), k / FPS);
    await p.screenshot({ path: path.join(tmp, `f${String(k).padStart(4, '0')}.png`) });
  }
  await b.close();
  const suf = LANG === 'uk' ? '-uk' : '';
  fs.copyFileSync(path.join(tmp, 'f0000.png'), path.join(OUT, `splash${suf}.png`));
  // one palette for the whole loop (greys and white), no dithering on the flat background: small and clean
  const pal = path.join(tmp, 'pal.png');
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', path.join(tmp, 'f%04d.png'), '-vf', 'palettegen=max_colors=48:stats_mode=full', pal]);
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', path.join(tmp, 'f%04d.png'), '-i', pal, '-lavfi', 'paletteuse=dither=none:diff_mode=rectangle', '-loop', '0', path.join(OUT, `splash${suf}.gif`)]);
  execFileSync('convert', [path.join(OUT, `splash${suf}.png`), '-colors', '48', path.join(OUT, `splash${suf}.png`)]);
  fs.rmSync(tmp, { recursive: true, force: true });
  console.log('splash', LANG, fs.statSync(path.join(OUT, `splash${suf}.gif`)).size, 'bytes');
})();
