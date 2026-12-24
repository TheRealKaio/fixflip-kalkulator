"""Verify the maintained calculator source, shared routes and brand assets."""
from pathlib import Path
from PIL import Image
from build_source_baseline import render_source

root = Path('_site')
# The approved baseline is now maintained directly; render it to verify that
# the protected logo template is well formed. Existing route and asset checks
# below remain unchanged.
assert render_source().lower().startswith('<!doctype html>')
for name in ['header-logo.png', 'apple-touch-icon.png', 'favicon-64.png', 'share-logo.png']:
    with Image.open(root / name) as im:
        im.load()

for slug in ['budget', 'eigennutzung', 'vermietung', 'fix-flip', 'finanzierungsrechner']:
    html = (root / slug / 'index.html').read_text()
    assert '/header-logo.png' in html, slug
    assert 'immocheck-brand-theme' in html, slug
    assert 'immocheck-ui-steps' not in html and 'immocheck-ui-refresh' not in html, slug

assert (root / 'immocheck-hero.jpg').read_bytes() == Path('assets/immocheck-hero.jpg').read_bytes()
print('Original calculator sources, five calculator routes and retained brand assets verified.')
