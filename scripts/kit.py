"""Crea il kit portatile a partire dalla distribuzione e dai test correnti."""
import subprocess
import sys
import zipfile
from pathlib import Path

root = Path(__file__).resolve().parents[1]
subprocess.run([sys.executable, str(root/'scripts/build.py'), '--sala'], check=True)
dest = root/'StageBrio-11.6-Beta1-Collaudo.zip'
with zipfile.ZipFile(dest, 'w', compression=zipfile.ZIP_DEFLATED) as z:
    for name in ('ESITI-ALPHA8.html','DIAGNOSTICA.cmd','prepara.py','SALA.cmd','COLLAUDO.cmd','copertura.py','AVVIA.cmd','STAGEBRIO.cmd','LIVE.cmd','arena.py','pubblico.py','pubblico.html','TELEFONO.cmd','stagebrio.py','telecomando.py','qr_regia.py','telefono.html','OSPITE.cmd','AVVII.cmd','NOTTE.cmd','RAPIDO.cmd','LEGGIMI.txt',
                 'avvia.py','rapporto.py','risorse.py','serata.py','verifica.py','requirements.txt'):
        data = (root/'collaudo'/name).read_bytes()
        if name.endswith('.cmd'):
            data = data.replace(b'\r\n', b'\n').replace(b'\n', b'\r\n')
        z.writestr(name, data)
    for name in ('tests/test_browser.py','tests/test_pubblico.py','scripts/bench_regia.py'):
        z.write(root/name,name)
    for p in sorted((root/'dist').rglob('*')):
        if p.is_file():
            z.write(p,p.relative_to(root))
print(dest)
