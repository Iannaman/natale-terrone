"""Build the static site using an explicit list. Never package personal directories."""
import json
from pathlib import Path
import shutil
import subprocess
from html.parser import HTMLParser
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'dist'
FILES = [
    'index.html', 'archivio.html', 'stagebrio.js', 'presentation.js', 'live-guest.js', 'live-guest.css', 'mixer.js', 'app.js', 'style.css', 'cam-scene.js', 'serate.css', 'serate.js', 'event-store.js', 'recovery.js', 'regia.js', 'regia.css', 'media-jobs.js', 'title.js', 'logo.js', 'logo.css',
    'assets/albero.png', 'assets/doppietta.mp3', 'assets/festa.mp3',
    'assets/personaggi.png', 'assets/ritornello.mp3', 'assets/scoiattolo.png',
    'assets/slitta.png', 'assets/titolo.png', 'assets/villaggio.png',
    'music/A NATALE CON IL MAIALE PUOI.mp3', 'music/ora-dello-sbusto.mp3',
]

class Page(HTMLParser):
    def __init__(self):
        super().__init__()
        self.ids = set()
        self.inline = False

    def handle_starttag(self, tag, attrs):
        info = dict(attrs)
        if 'id' in info:
            if info['id'] in self.ids:
                raise ValueError(f"Duplicate ID {info['id']}")
            self.ids.add(info['id'])
        if tag in ('link', 'script', 'a'):
            for attr in ('src', 'href'):
                ref = urlsplit(info.get(attr) or '')
                if ref.path and not ref.scheme and not (OUT / ref.path).is_file():
                    raise ValueError(f'Missing dependency {ref.path}')
        self.inline = tag == 'script' and 'src' not in info

    def handle_data(self, text):
        if self.inline:
            subprocess.run(['node', '--check'], input=text, text=True, check=True)

    def handle_endtag(self, tag):
        if tag == 'script':
            self.inline = False

if __name__ == '__main__':
    if OUT.exists():
        shutil.rmtree(OUT)
    for name in FILES:
        src = ROOT / name
        if src.resolve() != src or not src.is_file() or not src.stat().st_size:
            raise ValueError(f'Missing or invalid resource {name}')
        dest = OUT / name
        dest.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(src, dest)
    (OUT / 'immagini').mkdir()
    (OUT / 'immagini/index.json').write_text(json.dumps([]))
    for page in OUT.glob('*.html'):
        parser = Page()
        parser.feed(page.read_text(encoding='utf-8'))
        parser.close()
    print(f'Validated {len(FILES)} release files and an empty slideshow manifest.')
