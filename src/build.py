"""Builds index.html by putting the model data (data.js) into the page template (app.html)."""
from pathlib import Path
root = Path(__file__).resolve().parent
page = (root / 'app.html').read_text().replace('/*__DATA__*/', (root / 'data.js').read_text())
(root.parent / 'index.html').write_text(page)
print('wrote', root.parent / 'index.html')
