"""Esegue le prove in processi isolati con un controllore esterno al browser."""
import argparse
from contextlib import nullcontext
import csv
import datetime
import json
import os
from pathlib import Path
import platform
import shutil
import subprocess
import sys
import time
import traceback
import psutil
from risorse import Monitor,awake
from rapporto import genera

ROOT=Path(__file__).resolve().parent
MIB=1024**2

def browser():
    if os.environ.get('TEST_CHROMIUM'):
        return Path(os.environ['TEST_CHROMIUM'])
    for family in ('Microsoft/Edge','Google/Chrome'):
        for loc in ('ProgramFiles(x86)','ProgramFiles','LOCALAPPDATA'):
            if os.environ.get(loc):
                f=Path(os.environ[loc])/family/'Application'/('msedge.exe' if family.startswith('Microsoft') else 'chrome.exe')
                if f.is_file():
                    return f
    for cmd in ('google-chrome','chromium','chromium-browser'):
        if shutil.which(cmd):
            return Path(shutil.which(cmd))
    raise RuntimeError('Installa Microsoft Edge o Google Chrome, oppure indica il percorso in TEST_CHROMIUM.')

def terminate(process):
    if process.poll() is not None:
        return
    try:
        root=psutil.Process(process.pid)
        group=[root,*root.children(recursive=True)]
    except psutil.Error:
        return
    for item in group:
        try:
            item.terminate()
        except psutil.Error:
            pass
    _,alive=psutil.wait_procs(group,timeout=4)
    for item in alive:
        try:
            item.kill()
        except psutil.Error:
            pass

def fase(name,cmd,limit,out,w,csvfile,monitor):
    print('\n>>>',name,'|',datetime.datetime.now().strftime('%H:%M:%S'),flush=True)
    details=(out/'processi.csv').open('w',newline='',encoding='utf-8') if name=='serata' else nullcontext()
    with details as detail, (out/(name+'.log')).open('wb') as log:
        if detail:
            processes=csv.writer(detail)
            processes.writerow(['timestamp','indice','tipo','rss_bytes'])
        proc=subprocess.Popen([sys.executable,'-u',*cmd],cwd=ROOT,stdout=log,stderr=subprocess.STDOUT,
              env=dict(os.environ,PYTHONUTF8='1',PYTHONIOENCODING='utf-8',PYTHONDONTWRITEBYTECODE='1'))
        t=time.monotonic()
        show=0
        try:
            while proc.poll() is None:
                try:
                    proc.wait(timeout=2)
                except subprocess.TimeoutExpired:
                    pass
                dt=time.monotonic()-t
                sample=monitor.sample(proc.pid)
                stamp=round(time.time(),3)
                w.writerow([stamp,name,round(dt,2),*sample])
                if detail:
                    processes.writerows((stamp,*row) for row in monitor.processes)
                    detail.flush()
                csvfile.flush()
                if dt>=show:
                    show=dt+15
                    print(f'{int(dt)//60:03d} min {int(dt)%60:02d} s   CPU PC {sample[0]}%   RAM PC {sample[2]}%   GPU browser {str(sample[6])+"%" if sample[6]!="" else "n/d"}',flush=True)
                if dt>limit:
                    return 'Tempo massimo superato'
                if name=='serata' and dt>125:
                    f=out/'scene.csv'
                    if not f.exists() or time.time()-f.stat().st_mtime>95:
                        return 'Nessun campione dalla pagina per oltre 95 secondi'
                if shutil.disk_usage(out).free<300*MIB:
                    return 'Spazio libero inferiore a 300 MiB'
            return 'OK' if proc.returncode==0 else 'Errore (codice '+str(proc.returncode)+')'
        finally:
            terminate(proc)

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('--minuti',type=int,default=2,choices=range(1,721),metavar='1..720')
    parser.add_argument('--profilo',type=int,default=30,choices=[24,30,60])
    parser.add_argument('--reale',action='store_true',help='Usa webcam e microfono predefiniti durante la simulazione')
    parser.add_argument('--headless',action='store_true',help='Solo collaudo tecnico, senza finestra visibile')
    parser.add_argument('--solo',choices=['suite','zip','serata','avvii','guest'])
    parser.add_argument('--no-apri',action='store_true')
    a=parser.parse_args()
    if a.reale and (a.headless or a.solo in ('suite','zip','avvii','guest')):
        parser.error('Le periferiche reali richiedono la serata con finestra visibile')
    if a.reale and input('Attivero webcam e microfono reali con registrazioni temporanee. Scrivi SI per continuare: ').strip().upper()!='SI':
        print('Prova annullata.')
        return 2
    stamp=datetime.datetime.now().strftime('%Y%m%d-%H%M%S-%f')
    out=ROOT/'Risultati'/stamp
    out.mkdir(parents=True)
    print('Risultati:',out)
    status={'kit':'B11.8','revisione':1,'version':'11.8-beta.1','data':stamp,'piattaforma':platform.system()+' '+platform.release(),'cpu':platform.processor(),
            'thread':psutil.cpu_count(),'ram':round(psutil.virtual_memory().total/1024**3,1),
            'minuti':a.minuti,'profilo':a.profilo,'reale':a.reale,'headless':a.headless,
            'esiti':{},'solo':a.solo,'completo':False}
    def dump():
        (out/'esiti.json').write_text(json.dumps(status,indent=2,ensure_ascii=False),encoding='utf-8')
    monitor=None
    try:
        exe=browser()
        if not exe.is_file() or not (ROOT/'dist'/'index.html').exists():
            raise RuntimeError('Controlla il browser e la cartella dist. Estrai tutto lo ZIP.')
        if min(shutil.disk_usage(out).free,shutil.disk_usage(__import__('tempfile').gettempdir()).free)<1200*MIB:
            raise RuntimeError('Libera almeno 1,2 GiB sia sul disco del kit sia su quello dei file temporanei.')
        os.environ['TEST_CHROMIUM']=str(exe)
        status['browser']=exe.name
        print('Browser:',exe.name,'| Profilo',a.profilo,'fps | Serata',a.minuti,'minuti')
        status['veglia']=awake(True)
        monitor=Monitor()
        secs=a.minuti*60
        commands=[('avvii',['verifica.py',str(out),'--avvii'],1800),
                  ('guest',['verifica.py',str(out),'--guest'],600),
                  ('suite',['verifica.py',str(out)],1800),
                  ('zip',['scripts/bench_regia.py'],300),
                  ('serata',['serata.py',str(out),str(secs),str(a.profilo)]
                      +(['--headless'] if a.headless else [])+(['--reale'] if a.reale else []),secs+300)]
        with (out/'risorse.csv').open('w',newline='',encoding='utf-8') as cf:
            writer=csv.writer(cf)
            writer.writerow(['timestamp','fase','secondi','cpu_pc','cpu_core_max','ram_pc','ram_libera_mib',
                             'cpu_browser','rss_browser_mib','gpu_browser','processi_browser'])
            for name,cmd,limit in commands:
                if (name in ('avvii','guest') and a.solo!=name) or (a.solo and a.solo!=name):
                    continue
                status['esiti'][name]='Interrotto'
                dump()
                result=fase(name,cmd,limit,out,writer,cf,monitor)
                status['esiti'][name]=result
                dump()
                print(name,result,flush=True)
                if result.startswith('Spazio'):
                    break
            else:
                status['completo']=True
    except KeyboardInterrupt:
        print('Interruzione richiesta. Salvo il rapporto parziale.')
        status['errore']='Interrotto da tastiera'
    except Exception as e:
        status['errore']=str(e)
        traceback.print_exc()
    finally:
        awake(False)
        if monitor:
            monitor.gpu.close()
        dump()
        ok=genera(out)
        print('Rapporto:',out/'Rapporto.html')
        if os.name=='nt' and not a.no_apri:
            os.startfile(str(out/'Rapporto.html'))
    return 0 if ok else 1

if __name__=='__main__':
    sys.exit(main())
