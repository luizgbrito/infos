"""Verify the landing page assets, public atlas samples, checkout links and scripts."""
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlparse
import re
import subprocess

from PIL import Image

ROOT = Path(__file__).resolve().parent


class Page(HTMLParser):
    def __init__(self):
        super().__init__()
        self.tags = []
        self.inline = []
        self.script = None

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        self.tags.append((tag, attrs))
        if tag == 'script' and 'src' not in attrs:
            self.script = []

    def handle_data(self, data):
        if self.script is not None:
            self.script.append(data)

    def handle_endtag(self, tag):
        if tag == 'script' and self.script is not None:
            self.inline.append(''.join(self.script))
            self.script = None


source = (ROOT / 'index.html').read_text()
page = Page()
page.feed(source)
tags = page.tags
assert [a['lang'] for tag, a in tags if tag == 'html'] == ['es']
assert sum(tag == 'h1' for tag, _ in tags) == 1
ids = {a['id'] for _, a in tags if 'id' in a}
assert {'comprar', 'atlas-preview-dialog', 'atlas-sample-map', 'atlas-sample-3d'} <= ids
assert all({'alt', 'width', 'height'} <= a.keys() for tag, a in tags if tag == 'img')
sample_links = [a['href'] for tag, a in tags if tag == 'a' and a.get('aria-label', '').startswith('Ampliar lámina')]
assert len(sample_links) == len(set(sample_links)) == 6
assets = set(sample_links) | {'images/es/relieve-mediterraneo.webp'}
for tag, attrs in tags:
    address = attrs.get('src') or attrs.get('poster')
    if tag == 'link' and attrs.get('rel') == 'stylesheet':
        address = attrs['href']
    if address and not address.startswith(('https:', 'http:', 'data:', '//')):
        assets.add(address.split('?', 1)[0])
missing = [asset for asset in assets if not (ROOT / asset).is_file()]
assert not missing, missing
for asset in assets:
    if asset.startswith('images/'):
        assert asset.startswith('images/es/'), asset
        with Image.open(ROOT / asset) as image:
            image.verify()

config = (ROOT / 'js/config.js').read_text()
checkout = re.search(r'checkoutUrl:\s*"([^"]+)"', config).group(1)
payment_url = urlparse(checkout)
assert (payment_url.scheme, payment_url.netloc) == ('https', 'pay.cakto.com.br') and payment_url.path.strip('/')
assert [a['href'] for tag, a in tags if tag == 'a' and 'data-bw3d-checkout' in a] == [checkout] * 2
assert all(a['href'][1:] in ids for tag, a in tags if tag == 'a' and a.get('href','').startswith('#'))
assert not any(domain in source.lower() for domain in ('impultienda.ar', 'shopify.com'))
for script in page.inline:
    subprocess.run(['node', '--check', '-'], input=script, text=True, check=True, capture_output=True)
for script in (ROOT / 'js').glob('*.js'):
    subprocess.run(['node', '--check', str(script)], check=True)
print('Aprobado: láminas, demos, imágenes, vistas, checkout y sintaxis JavaScript.')
