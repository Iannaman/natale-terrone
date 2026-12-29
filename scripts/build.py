"""Build the static site using an explicit list. Never package personal directories."""
import argparse
import hashlib
import json
import re
from pathlib import Path
import shutil
import subprocess
import tempfile
from html.parser import HTMLParser
from urllib.parse import unquote, urlsplit

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'dist'
FILES = [
    'index.html', 'archivio.html', 'control-protocol.js', 'capture-engine.js', 'remote-director.js', 'stage-themes.js', 'themes.css', 'arena.js','smorfia.js','borgo.js','borgo-desk.js','village-music.js','evolution.js','show-plan.js', 'passage.js', 'round-controller.js', 'draw-session.js','draw-report.js','projection-album.js','scene-router.js','show-desk.js', 'scene-catalog.js', 'projection-monitor.js', 'desk-control.js','audience.js', 'participation.js', 'stagebrio.js', 'presentation.js', 'live-guest.js', 'live-guest.css', 'mixer.js', 'av-session.js', 'crowd-record.js', 'crowd-fx.js', 'gingerbread.js', 'festival.js', 'festival.css', 'app.js', 'style.css', 'frames.css', 'cam-scene.js', 'serate.css', 'serate.js', 'event-store.js', 'recovery.js', 'regia.js', 'regia.css', 'media-jobs.js', 'title.js', 'logo.js', 'logo.css',
    'assets/borgo.webp', 'assets/albero.png', 'assets/doppietta.mp3', 'assets/festa.mp3',
    'assets/personaggi.png', 'assets/ritornello.mp3', 'assets/scoiattolo.png',
    'assets/slitta.png', 'assets/titolo.png', 'assets/villaggio.png',
    'music/A NATALE CON IL MAIALE PUOI.mp3', 'music/ora-dello-sbusto.mp3',
]

class Page(HTMLParser):
    def __init__(self, out, node):
        super().__init__()
        self.out = out
        self.node = node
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
                if ref.path and not ref.scheme and not ref.netloc and not (self.out / (ref.path.lstrip('/') or 'index.html')).is_file():
                    raise ValueError(f'Missing dependency {ref.path}')
        self.inline = tag == 'script' and 'src' not in info

    def handle_data(self, text):
        if self.inline and self.node:
            subprocess.run([self.node, '--check'], input=text, text=True, encoding="utf-8", check=True)

    def handle_endtag(self, tag):
        if tag == 'script':
            self.inline = False

def stamp_assets(out, version):
    """Fingerprint dependencies before the page that links them, including CSS images."""
    def versioned(ref):
        parts=urlsplit(ref)
        if parts.scheme or parts.netloc or not parts.path:
            return ref
        path=(out/unquote(parts.path).lstrip('/')).resolve()
        if not path.is_relative_to(out.resolve()) or not path.is_file():
            raise ValueError(f'Missing dependency {ref}')
        digest=hashlib.sha256(path.read_bytes()).hexdigest()[:12]
        fragment='#'+parts.fragment if parts.fragment else ''
        return f'{parts.path}?v={version}&h={digest}{fragment}'

    for sheet in out.glob('*.css'):
        source=sheet.read_text(encoding='utf-8')
        pattern=r"""url\(\s*(['"]?)([^'")\s]+)\1\s*\)"""
        css=re.sub(pattern,lambda m:'url("'+versioned(m[2])+'")',source)
        sheet.write_text(css,encoding='utf-8',newline='')
    for page in out.glob('*.html'):
        source=page.read_text(encoding='utf-8')
        pattern=r"""((?:src|href)=["'])([^"']+\.(?:css|js))(\?[^"']*)?(?=["'])"""
        html=re.sub(pattern,lambda m:m[1]+versioned(m[2]).replace('&','&amp;'),source)
        page.write_text(html,encoding='utf-8',newline='')


def build(out, local=False, sala=False):
    # Fail before touching a working build. Never remove a non-generated tree.
    if out.exists() and any(out.iterdir()):
        manifest=out/'build-manifest.json'
        if not manifest.is_file():
            raise ValueError(f'Distribuzione non riconosciuta: {out}')
        expected=json.loads(manifest.read_text(encoding='utf-8'))['files']
        for path in out.rglob('*'):
            name=path.relative_to(out).as_posix()
            if path.is_symlink() or path.is_file() and (name not in expected and path!=manifest or
               name.startswith('immagini/') and hashlib.sha256(path.read_bytes()).hexdigest()!=expected[name]):
                raise ValueError(f'Conserva i file personali prima di ricostruire: {path}')
    with tempfile.TemporaryDirectory(dir=out.parent,prefix='.stagebrio-build-') as tmp:
        target=Path(tmp)/'dist'
        prepare(target,local,sala)
        backup=Path(tmp)/'old'
        if out.exists():
            out.rename(backup)
        try:
            target.rename(out)
        except OSError:
            if backup.exists():
                backup.rename(out)
            raise


def prepare(out, local, sala):
    node = shutil.which('node')
    if not node and not local:
        raise RuntimeError('Node.js necessario per la validazione completa CI.')
    if not node:
        print('Build locale: controllo risorse e HTML; sintassi JS demandata al collaudo browser.')
    # Check every source before touching the destination.
    for name in FILES:
        src = ROOT / name
        if src.resolve() != src or not src.is_file() or not src.stat().st_size:
            raise ValueError(f'Risorsa sorgente mancante o vuota: {name}')
    # Diagnostics, operator labels, cached assets and kit must identify the same release.
    version=re.search(r"const version='([^']+)'",(ROOT/'stagebrio.js').read_text(encoding='utf-8')).group(1)
    for name in FILES:
        dest = out / name
        dest.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(ROOT / name, dest)
    (out / 'immagini').mkdir()
    (out / 'immagini/index.json').write_text(json.dumps([]))
    if sala:
        for name in ('sala.html', 'sala-media.js'):
            shutil.copyfile(ROOT / 'collaudo' / name, out / name)
    stamp_assets(out,version)
    for page in out.glob('*.html'):
        parser = Page(out, node)
        parser.feed(page.read_text(encoding='utf-8'))
        parser.close()
    if node:
        for path in out.glob('*.js'):
            subprocess.run([node, '--check', str(path)], check=True)
    manifest = {p.relative_to(out).as_posix(): hashlib.sha256(p.read_bytes()).hexdigest()
                for p in sorted(out.rglob('*')) if p.is_file()}
    (out / 'build-manifest.json').write_text(json.dumps({'version': version, 'files': manifest}, indent=2), encoding='utf-8')
    print(f'Validated {len(FILES)} release files and an empty slideshow manifest.')


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--local', action='store_true', help='Consente build senza Node.js sul PC di collaudo')
    parser.add_argument('--sala', action='store_true')
    parser.add_argument('--output', type=Path, default=OUT)
    args = parser.parse_args()
    # Restrict custom output to generated dist directories inside this source tree.
    out = args.output.resolve()
    if not out.is_relative_to(ROOT) or out.name != 'dist':
        parser.error('Output consentito: una directory dist dentro i sorgenti')
    build(out, args.local, args.sala)
