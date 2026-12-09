# The Ukrainian text pieces SCREENPLAY can show (from its model, its page and the daily-data notes), for translation.
# Each piece is what reaches the screen between tags and between the data put in it, so the page can translate what it
# shows (src/site/screenplay-i18n.js) without touching the model, which recognises states by their Ukrainian names.
# Run: python3 scripts/screenplay-strings.py   → src/i18n/screenplay-strings.json, and lists what src/i18n/screenplay-en.json
# still lacks (every language but Ukrainian shows the English version)
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CYR = re.compile('[А-Яа-яІіЇїЄєҐґ]')


def pieces(text):
    for part in re.split(r'<[^>]*>|\{[XR]\}|\$\{[^}]*\}', text):
        part = part.replace("\\'", "'").replace('\\n', ' ').strip()
        if CYR.search(part) and '${' not in part:
            yield part


found = set()
js = (ROOT / 'src/site/screenplay-space.js').read_text(encoding='utf-8')
for lit in re.findall(r"'((?:[^'\\\n]|\\.)*)'", js):
    found.update(pieces(lit))
live = (ROOT / 'src/site/screenplay-live.js').read_text(encoding='utf-8') + (ROOT / 'src/site/screenplay.js').read_text(encoding='utf-8')
for lit in re.findall(r"`((?:[^`\\]|\\.)*)`|'((?:[^'\\\n]|\\.)*)'", live):
    found.update(pieces(lit[0] or lit[1]))
html = (ROOT / 'screenplay.html').read_text(encoding='utf-8')
sp = re.search(r'<section class="sp".*?</section>', html, re.S).group(0)
for t in re.findall(r'>([^<>]+)<', sp) + re.findall(r'aria-label="([^"]+)"', sp):
    found.update(pieces(t))
out = sorted(found, key=lambda s: (-len(s), s))
(ROOT / 'src/i18n/screenplay-strings.json').write_text(json.dumps(out, ensure_ascii=False, indent=0), encoding='utf-8')
have = json.loads((ROOT / 'src/i18n/screenplay-en.json').read_text(encoding='utf-8'))
missing = [s for s in out if s not in have]
print('en: missing', len(missing), 'of', len(out))
for s in missing[:40]:
    print('  ', s)
