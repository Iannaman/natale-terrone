"""Preflight locali; nessun upload, nessun accesso a webcam/microfono."""
import hashlib
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile

VERSION = '11.8-beta.1'
TOOLS = ('avvia.py', 'stagebrio.py','telecomando.py','qr_regia.py','telefono.html','LIVE.cmd','arena.py','pubblico.py','pubblico.html','TELEFONO.cmd', 'rapporto.py', 'risorse.py', 'serata.py',
         'verifica.py', 'copertura.py', 'requirements.txt', 'prepara.py')
BROWSER_SUITES = ('storage', 'director', 'games', 'events', 'branding', 'capture', 'guest', 'festival', 'stage', 'devices')
TESTS = ('tests/test_browser.py', 'scripts/bench_regia.py',
         *(f'tests/browser_{group}.py' for group in BROWSER_SUITES))
# Fixed minimum; the build manifest additionally covers all shipped assets.
MIN_DIST = ('index.html', 'sala.html', 'sala-media.js', 'app.js', 'stagebrio.js', 'stage-themes.js','control-protocol.js','remote-director.js',
            'capture-engine.js','round-controller.js','smorfia.js','borgo.js','borgo-desk.js','village-music.js','arena.js','evolution.js','show-plan.js','passage.js','draw-session.js','draw-report.js','projection-album.js','scene-router.js','show-desk.js','scene-catalog.js','projection-monitor.js', 'desk-control.js','audience.js', 'themes.css', 'participation.js', 'mixer.js',
            'style.css', 'immagini/index.json')


class PreflightError(Exception):
    pass


def require(root, names):
    for name in names:
        path = root / name
        try:
            if not path.is_file() or path.stat().st_size == 0:
                raise PreflightError(f'FILE_MANCANTE: {path}')
            # Opening also detects unavailable cloud placeholders.
            with path.open('rb') as f:
                f.read(1)
        except OSError as exc:
            raise PreflightError(f'FILE_NON_LEGGIBILE: {path}: {exc}') from exc


def validate_dist(dist):
    require(dist, (*MIN_DIST, 'build-manifest.json'))
    manifest = json.loads((dist / 'build-manifest.json').read_text(encoding='utf-8'))
    files = manifest['files']
    if manifest['version'] != VERSION or not set(MIN_DIST).issubset(files):
        raise PreflightError('BUILD_INCOMPATIBILE: manifest non valido o versione diversa.')
    for name, digest in files.items():
        path = dist / name
        if not path.resolve().is_relative_to(dist.resolve()):
            raise PreflightError(f'BUILD_NON_VALIDA: percorso {name}')
        require(dist, (name,))
        if name != 'immagini/index.json' and hashlib.sha256(path.read_bytes()).hexdigest() != digest:
            raise PreflightError(f'FILE_ALTERATO: {path}')


def cloud_path(root):
    for env in ('OneDrive', 'OneDriveConsumer', 'OneDriveCommercial'):
        value = os.environ.get(env)
        if value and root.is_relative_to(Path(value).resolve()):
            return True
    return any(part.casefold().startswith('onedrive') for part in root.parts)


def prepare(root, emit):
    root = root.resolve()
    parent = root.parent
    source = root.name.casefold() == 'collaudo' and (
        (parent / 'scripts/build.py').exists() or (parent / 'index.html').exists()
        or (parent / 'scripts').is_dir())
    emit(f'FORMATO: {"SORGENTI" if source else "KIT"}')
    emit(f'CARTELLA: {root}')
    emit(f'PYTHON: {sys.version.split()[0]}')
    if cloud_path(root):
        emit('ONEDRIVE: mantieni tutti i file disponibili su questo dispositivo; '
             'se la sincronizzazione blocca i file, copia la cartella fuori da OneDrive.')
    if len(str(root)) > 150:
        emit('PERCORSO_LUNGO: in caso di errore usa una cartella piu corta, es. C:/StageBrio.')
    if shutil.disk_usage(root).free < 1200 * 1024**2:
        emit('SPAZIO_RIDOTTO: consigliati almeno 1,2 GiB liberi (3 GiB per prove lunghe).')
    require(root, TOOLS)
    with tempfile.TemporaryDirectory(prefix='.preflight-', dir=root) as folder:
        tmp = Path(folder)
        if source:
            require(parent, ('scripts/build.py', 'index.html', *TESTS))
            require(root, ('sala.html', 'sala-media.js',))
            # Never remove an unknown/non-generated directory.
            target = root / 'dist'
            if target.exists():
                if not (target / 'build-manifest.json').is_file():
                    raise PreflightError(f'BUILD_NON_GESTITA: rinomina {target} e riprova.')
                previous = json.loads((target/'build-manifest.json').read_text(encoding='utf-8'))
                expected = set(previous['files']) | {'build-manifest.json'}
                extra = [p for p in target.rglob('*') if p.is_file()
                         and p.relative_to(target).as_posix() not in expected]
                # Refuse to delete personal photos or other user additions.
                photos = target/'immagini/index.json'
                if extra or (photos.is_file() and
                             hashlib.sha256(photos.read_bytes()).hexdigest() != previous['files'].get('immagini/index.json')):
                    raise PreflightError(f'BUILD_CON_FILE_PERSONALI: conserva o rinomina {target} prima di rigenerare.')
            emit('BUILD: generazione automatica dai sorgenti.')
            result = subprocess.run([sys.executable, str(parent/'scripts/build.py'),
                                     '--local', '--sala', '--output', str(tmp/'dist')],
                                    cwd=parent, stdout=subprocess.PIPE,
                                    stderr=subprocess.STDOUT, text=True, encoding='utf-8',
                                    errors='replace', env=dict(os.environ, PYTHONUTF8='1'))
            emit(result.stdout.rstrip())
            if result.returncode:
                raise PreflightError(f'BUILD_FALLITA: codice {result.returncode}.')
            validate_dist(tmp/'dist')
            for name in TESTS:
                dest = root/name
                dest.parent.mkdir(parents=True, exist_ok=True)
                shutil.copyfile(parent/name, dest)
            backup = tmp/'precedente'
            if target.exists():
                target.rename(backup)
            try:
                (tmp/'dist').rename(target)
            except OSError:
                if backup.exists():
                    backup.rename(target)
                raise
        validate_dist(root/'dist')
        require(root, TESTS)
    browser = os.environ.get('TEST_CHROMIUM')
    if browser:
        emit('BROWSER: ' + ('percorso configurato valido' if Path(browser).is_file()
                            else 'TEST_CHROMIUM non valido; correggilo prima del collaudo.'))
    else:
        candidates = [Path(os.environ[key])/subpath
                      for key in ('ProgramFiles(x86)', 'ProgramFiles', 'LOCALAPPDATA') if os.environ.get(key)
                      for subpath in ('Microsoft/Edge/Application/msedge.exe', 'Google/Chrome/Application/chrome.exe')]
        found = any(p.is_file() for p in candidates) or any(shutil.which(x) for x in ('chromium', 'google-chrome', 'chromium-browser'))
        emit('BROWSER: ' + ('Chrome/Edge/Chromium rilevato' if found else 'non rilevato; installa Chrome o Edge per le prove.'))
    emit('PREFLIGHT_OK: distribuzione, risorse e strumenti di collaudo pronti.')


def main():
    root = Path(__file__).resolve().parent
    try:
        log = (root/'Avvio.log').open('w', encoding='utf-8')
    except OSError as exc:
        print(f'CARTELLA_NON_SCRIVIBILE: {root}: {exc}', flush=True)
        return 2
    with log:
        def emit(message):
            print(message, flush=True)
            print(message, file=log, flush=True)
        try:
            prepare(root, emit)
            return 0
        except (PreflightError, OSError, ValueError, KeyError, TypeError) as exc:
            emit(f'ERRORE: {exc}')
            emit('Controlla Avvio.log. Estrai tutti i file; su OneDrive rendili disponibili offline.')
            return 2


if __name__ == '__main__':
    raise SystemExit(main())
