# Builds artifact.html (the page behind the Claude link) from index.html, without the desktop-only scripts.
#   python tools/build_web.py
import json, re
from pathlib import Path
ROOT = Path(__file__).resolve().parent.parent
h = (ROOT / 'index.html').read_text(encoding='utf-8')
version = json.loads((ROOT / 'package.json').read_text(encoding='utf-8'))['version']
assert f"GAME_VERSION = '{version}'" in (ROOT / 'js/feedback.js').read_text(encoding='utf-8'), f'set GAME_VERSION in js/feedback.js to {version}'
for name in ('desktop', 'steam', 'marketing'):
    tag = f'<script src="js/{name}.js"></script>\n'
    assert h.count(tag) == 1, name
    h = h.replace(tag, '')
h = re.sub(r'<link rel="(manifest|apple-touch-icon)"[^>]*>\n', '', h)  # no installable app inside claude.ai
about = ('A cartoon arcade game in German, English, Spanish, French and Portuguese: chase cheeky potatoes around a field and slap '
         'their butts for combos, with bosses, weather, story, versus, cooking show and a level editor. Potatoes and field are lit '
         'in 3D with shadows and reflections. It has a shared online leaderboard. Other names: whack-a-mole, clicker, score attack.')
h = h.replace('</title>\n', f'</title>\n<meta name="claude:search" content="{about}">\n', 1)
(ROOT / 'artifact.html').write_text(h, encoding='utf-8', newline='\n')
print('\n'.join(re.findall(r'(?:src|href)="([^"]+)"', h)))
