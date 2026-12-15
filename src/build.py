"""Builds the site.

1. Puts the model data (data.js) into the page template (app.html) and writes index.html at the repo root.
2. Assembles dist/: index.html plus everything in public/ (headers, favicon, social image, robots, sitemap).
   dist/ is what Cloudflare Pages serves.
"""
import shutil
from pathlib import Path

src = Path(__file__).resolve().parent
root = src.parent
page = (src / 'app.html').read_text().replace('/*__DATA__*/', (src / 'data.js').read_text())
(root / 'index.html').write_text(page)
print('wrote', root / 'index.html')

dist = root / 'dist'
if dist.exists():
    shutil.rmtree(dist)
shutil.copytree(root / 'public', dist)
(dist / 'index.html').write_text(page)
print('wrote', dist, sorted(p.name for p in dist.iterdir()))
