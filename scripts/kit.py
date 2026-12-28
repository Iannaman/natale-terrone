"""Crea il kit portatile a partire dalla distribuzione e dai test correnti."""
import ast
import subprocess
import sys
import zipfile
from pathlib import Path

root = Path(__file__).resolve().parents[1]
sys.path.insert(0,str(root/'collaudo'))
from prepara import TESTS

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
with zipfile.ZipFile(dest, 'w', compression=zipfile.ZIP_DEFLATED) as z:
    for name in ('ESITI-ALPHA8.html','DIAGNOSTICA.cmd','prepara.py','SALA.cmd','COLLAUDO.cmd','copertura.py','AVVIA.cmd','STAGEBRIO.cmd','LIVE.cmd','arena.py','pubblico.py','pubblico.html','TELEFONO.cmd','stagebrio.py','telecomando.py','qr_regia.py','telefono.html','OSPITE.cmd','AVVII.cmd','NOTTE.cmd','RAPIDO.cmd','LEGGIMI.txt',
                 'avvia.py','rapporto.py','risorse.py','serata.py','verifica.py','requirements.txt'):
        data = (root/'collaudo'/name).read_bytes()
        if name in ('AVVIA.cmd', 'LEGGIMI.txt'):
            data=data.replace(b'tutti i test',total+b' test').replace(b'prove ospite',guests+b' prove ospite')
        if name.endswith('.cmd'):
            data = data.replace(b'\r\n', b'\n').replace(b'\n', b'\r\n')
        z.writestr(name, data)
    for name in (*TESTS,'tests/test_pubblico.py'):
        z.write(root/name,name)
    for p in sorted((root/'dist').rglob('*')):
        if p.is_file():
            z.write(p,p.relative_to(root))
print(dest)
