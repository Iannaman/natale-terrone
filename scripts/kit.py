"""Crea il kit portatile a partire dalla distribuzione e dai test correnti."""
import ast
import subprocess
import sys
import tempfile
import zipfile
from pathlib import Path

root = Path(__file__).resolve().parents[1]
sys.path.insert(0,str(root/'collaudo'))
from prepara import TESTS, TOOLS

# Count the exact mixins included in the offline test plan, without requiring Playwright at build time.
cases = [method.name for path in TESTS if path.startswith('tests/')
         for cls in ast.parse((root/path).read_bytes()).body if isinstance(cls,ast.ClassDef)
         for method in cls.body if isinstance(method,ast.FunctionDef) and method.name.startswith('test_')]
if not cases or len(cases)!=len(set(cases)):
    raise ValueError('Piano di collaudo vuoto o con nomi duplicati')
total = str(len(cases)).encode()
guests = str(sum(k.startswith('test_guest_') for k in cases)).encode()

subprocess.run([sys.executable, str(root/'scripts/build.py'), '--sala'], check=True)
dest = root/'StageBrio-11.8-Beta1-Collaudo.zip'
# Stable order and timestamps make consecutive builds comparable. An interrupted
# build must leave the previous working kit available.
extras = ('ESITI-ALPHA8.html','DIAGNOSTICA.cmd','SALA.cmd','COLLAUDO.cmd','AVVIA.cmd',
          'STAGEBRIO.cmd','OSPITE.cmd','AVVII.cmd','NOTTE.cmd','RAPIDO.cmd','LEGGIMI.txt')


def write_file(archive, name, data):
    info = zipfile.ZipInfo(name)
    info.create_system = 3
    info.external_attr = 0o100644 << 16
    archive.writestr(info, data, compress_type=zipfile.ZIP_DEFLATED)


with tempfile.TemporaryDirectory(dir=root, prefix='.stagebrio-kit-') as tmp:
    staging = Path(tmp)/dest.name
    with zipfile.ZipFile(staging, 'w') as archive:
        for name in sorted((*TOOLS, *extras)):
            data = (root/'collaudo'/name).read_bytes()
            if name in ('AVVIA.cmd', 'LEGGIMI.txt'):
                data = data.replace(b'tutti i test',total+b' test').replace(b'prove ospite',guests+b' prove ospite')
            if name.endswith('.cmd'):
                data = data.replace(b'\r\n', b'\n').replace(b'\n', b'\r\n')
            write_file(archive, name, data)
        for name in (*TESTS,'tests/test_pubblico.py'):
            write_file(archive, name, (root/name).read_bytes())
        for path in sorted((root/'dist').rglob('*')):
            if path.is_file():
                write_file(archive, path.relative_to(root).as_posix(), path.read_bytes())
    with zipfile.ZipFile(staging) as archive:
        if len(archive.namelist()) != len(set(archive.namelist())) or archive.testzip():
            raise ValueError('Archivio incompleto o con voci duplicate')
    staging.replace(dest)
print(dest)
