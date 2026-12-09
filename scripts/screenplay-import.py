# Brings a new version of the scenario space (a stand-alone scenario-space.html) into SCREENPLAY (/screenplay).
# The model and its texts are taken as written; what changes is only how it runs on the site:
#   · its styles are kept inside .sp (they would otherwise restyle the site), its markup goes into screenplay.html;
#   · three.js and OrbitControls come from the site's own bundle (the site loads no outside scripts or fonts);
#   · on a phone the detail starts at «від 10%» (the model is heavy);
#   · the day's market data (api/screenplay.js) are laid onto the model before it is drawn (screenplay-live.js).
# Run: python3 scripts/screenplay-import.py path/to/scenario-space.html
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
src = Path(sys.argv[1]).read_text(encoding='utf-8')

# ── styles, scoped to .sp ──
css = '\n'.join(re.findall(r'<style>(.*?)</style>', src, re.S))
css = re.sub(r'/\*.*?\*/', '', css, flags=re.S)
for drop in [r':root\{[^}]*\}', r'(?<![\w.#-])\*\{box-sizing:border-box;min-width:0\}', r'(?<![\w.#-])body\{[^}]*\}',
             r'@media \(prefers-reduced-motion:reduce\)\{\*,\*::before,\*::after\{[^}]*\}\}']:
    css = re.sub(drop, '', css)
css = css.replace('.wrap{', '.sp-stage{')
css = re.sub(r'\.sp-stage\{position:relative;height:100vh', '.sp-stage{position:relative;height:calc(100vh - 72px)', css)


def scope(block):
    out = ''
    for m in re.finditer(r'([^{}]+)\{([^{}]*)\}', block):
        sel = ','.join('.sp ' + s.strip() for s in m.group(1).split(',') if s.strip())
        out += sel + '{' + m.group(2) + '}\n'
    return out


media = re.findall(r'@media([^{]+)\{((?:[^{}]*\{[^{}]*\})*)\}', css)
plain = re.sub(r'@media[^{]+\{(?:[^{}]*\{[^{}]*\})*\}', '', css)
res = '/* SCREENPLAY (/screenplay): the scenario space — the styles of its own page, kept inside .sp.\n   Made by scripts/screenplay-import.py; edit the source page and run it again. */\n'
res += '.sp{--bg:#070707;--ink:#ededed;--mute:#8a8a8a;--line:#2a2a2a;background:var(--bg);color:var(--ink);font:14px/1.5 "JetBrains Mono",ui-monospace,monospace}\n.sp *{box-sizing:border-box;min-width:0}\n'
res += scope(plain)
for q, b in media:
    res += '@media' + q + '{' + scope(b) + '}\n'
res += '@media (prefers-reduced-motion:reduce){.sp *{animation:none!important;transition:none!important}}\n'
(ROOT / 'src/site/screenplay.css').write_text(res, encoding='utf-8')

# ── markup, into screenplay.html between its markers ──
body = re.search(r'<div class="wrap">(.*?)</div>\s*\n\s*<script src', src, re.S).group(1).rstrip()
markup = '<section class="sp" id="sp" hidden data-no-i18n lang="uk"><div class="sp-stage">' + body + '</div></section>'
page = (ROOT / 'screenplay.html').read_text(encoding='utf-8')
page = re.sub(r'<section class="sp" id="sp".*?</section>', lambda _: markup, page, count=1, flags=re.S)
(ROOT / 'screenplay.html').write_text(page, encoding='utf-8')

# ── the script, as a module ──
js = re.findall(r'<script>\n\{(.*)\}\n</script>', src, re.S)[0]
assert 'new THREE.OrbitControls(cam,cv)' in js and 'dIn.value=8;' in js, 'the page changed shape: check the import'
js = js.replace('new THREE.OrbitControls(cam,cv)', 'new OrbitControls(cam,cv)')
# the day's market data (api/screenplay.js → src/site/screenplay-live.js) laid onto the model before it is drawn
assert js.count('const C=ALLC.filter(') == 1, 'the page changed shape: the model list is no longer ALLC'
js = js.replace('const C=ALLC.filter(', 'applyLive(ALLC,SRC,LIVE);\nconst C=ALLC.filter(', 1)
js = js.replace('dIn.value=8;', "dIn.value=8;\n// on a phone the model is heavy (600+ points, more after clicks): start at «від 10%» detail\nif(matchMedia('(max-width: 800px)').matches)qIn.value=1;", 1)
mod = '''// SCREENPLAY (/screenplay): the scenario space — a 3D map of the world's possible states over the coming year.
// The model and its drawing as written in its own page (scenario-space.html), run as a module: three.js and its
// orbit controls come from the site's bundle (the site allows no outside scripts). Opens after sign-in.
// Made by scripts/screenplay-import.py; edit the source page and run it again.
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { applyLive } from './screenplay-live.js';

/* eslint-disable */
export function startScreenplay(LIVE) {
''' + js + '''
}
'''
(ROOT / 'src/site/screenplay-space.js').write_text(mod, encoding='utf-8')
print('screenplay: css', len(res), '· markup', len(markup), '· script', len(mod))
