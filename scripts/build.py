"""Build the static site using an explicit list. Never package personal directories."""
import argparse
import graphlib
import hashlib
import json
import re
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
from html.parser import HTMLParser
from urllib.parse import unquote, urlsplit

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'dist'
sys.path.insert(0,str(ROOT / 'collaudo'))
from runtime_catalog import FILES, MODULES, ROOM_FILES, SCRIPTS, validate_order


class Page(HTMLParser):
    def __init__(self, out, node):
        super().__init__()
        self.out = out
        self.node = node
        self.ids = set()
        self.scripts = []
        self.inline = False

    def handle_starttag(self, tag, attrs):
        info = dict(attrs)
        if tag == 'script' and 'src' in info:
            entry = urlsplit(info['src']).path == 'app.js'
            if 'async' in info or 'defer' in info or (info.get('type') == 'module') != entry:
                raise ValueError('Unexpected script execution order')
            self.scripts.append(urlsplit(info['src']).path)
        if 'id' in info:
            if info['id'] in self.ids:
                raise ValueError(f"Duplicate ID {info['id']}")
            self.ids.add(info['id'])
        if tag in ('link', 'script', 'a'):
            for attr in ('src', 'href'):
                ref = urlsplit(info.get(attr) or '')
                if ref.path and not ref.scheme and not ref.netloc and not (self.out / (ref.path.lstrip('/') or 'index.html')).is_file():
                    raise ValueError(f'Missing dependency {ref.path}')
        self.inline = tag == 'script' and 'src' not in info and info.get('type') != 'importmap'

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
        if page.name == 'index.html':
            # Import maps fingerprint transitive dependencies without rewriting JS.
            imports = {'./'+name+'.js': versioned('./'+name+'.js') for name in MODULES}
            data = json.dumps({'imports': imports}, separators=(',', ':'))
            entry = '<script type="module"'
            if html.count(entry) != 1 or 'type="importmap"' in html:
                raise ValueError('Expected one application entry and no manual import map')
            html = html.replace(entry, f'<script type="importmap">{data}</script>\n'+entry)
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


def validate_catalogues(out, node):
    """Reject duplicate wire keys before JSON or JavaScript can discard them."""
    def unique(pairs):
        values = {}
        for key, value in pairs:
            if key in values:
                raise ValueError(f'Chiave di protocollo duplicata: {key}')
            values[key] = value
        return values

    protocol = (out/'control-protocol.js').read_text(encoding='utf-8')
    json.loads(protocol.removeprefix('window.StageProtocol = '), object_pairs_hook=unique)
    if node:
        # Exercise the actual registry constructors even on a static-only build.
        subprocess.run([node, '-e', """
            global.window = globalThis
            for (const name of ['control-protocol', 'game-rules', 'theme-profiles', 'stage-themes',
                                'evolution', 'show-plan', 'camera-games']) require('./'+name+'.js')
            for (const id of Object.keys(StagePlan.presets)) {
                const plan = StagePlan.setup(id)
                StagePlan.validate(StagePlan.fresh(plan), plan.theme)
                const theme = StageThemes.get(plan.theme)
                for (const file of [theme.music, theme.alarm]) {
                    if (!require('node:fs').existsSync(file)) throw Error('Audio mancante · '+file)
                }
            }
        """], cwd=out, check=True)


def validate_modules(out):
    """Check the small named-import dialect even on Windows kits without Node."""
    names = ('app', *MODULES)
    if len(set(names)) != len(names) or set(MODULES).intersection(SCRIPTS):
        raise ValueError('Duplicate module in runtime catalogue')
    sources = {n: (out/(n+'.js')).read_text(encoding='utf-8') for n in names}
    exports = {n: set(re.findall(r'^export (?:const|(?:async )?function) ([\w$]+)', src, re.M))
               for n, src in sources.items()}
    graph = {n: set() for n in names}
    for owner, source in sources.items():
        for line in source.splitlines():
            if not line.lstrip().startswith('import ') and not re.search(r'\bimport\s*\(', line):
                continue
            match = re.fullmatch(r"import \{ ([\w$, ]+) \} from '\./([a-z0-9-]+)\.js'", line)
            if not match or match[2] not in MODULES:
                raise ValueError(f'{owner}: unexpected module import {line}')
            dependency = match[2]
            missing = {n.strip() for n in match[1].split(',')} - exports[dependency]
            if missing:
                raise ValueError(f'{owner}: {dependency} missing exports {sorted(missing)}')
            graph[owner].add(dependency)
    # A finite DAG in which only app has no incoming edge has no orphan subtrees.
    list(graphlib.TopologicalSorter(graph).static_order())
    unused = set(MODULES).difference(*graph.values())
    if unused:
        raise ValueError(f'Unreachable modules: {sorted(unused)}')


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
        for name in ROOM_FILES:
            shutil.copyfile(ROOT / 'collaudo' / name, out / name)
    validate_modules(out)
    validate_catalogues(out, node)
    stamp_assets(out,version)
    for page in out.glob('*.html'):
        parser = Page(out, node)
        parser.feed(page.read_text(encoding='utf-8'))
        parser.close()
        validate_order(page.name,parser.scripts)
    if node:
        for path in out.glob('*.js'):
            subprocess.run([node, '--check', str(path)], check=True)
    # Identify the exact installed frontend even between two builds of the same beta.
    digest=hashlib.sha256()
    for path in sorted(out.rglob('*')):
        if path.is_file():
            digest.update(path.relative_to(out).as_posix().encode()+b'\0')
            digest.update(hashlib.sha256(path.read_bytes()).digest())
    build_id=digest.hexdigest()[:16]
    page=out/'index.html'
    html=page.read_text(encoding='utf-8')
    page.write_text(html.replace('<html ',f'<html data-build="{build_id}" ',1),encoding='utf-8',newline='')
    manifest = {p.relative_to(out).as_posix(): hashlib.sha256(p.read_bytes()).hexdigest()
                for p in sorted(out.rglob('*')) if p.is_file()}
    (out / 'build-manifest.json').write_text(json.dumps({'version': version, 'build':build_id, 'files': manifest}, indent=2), encoding='utf-8')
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
