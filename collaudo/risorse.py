"""Campioni dell'host e dei soli processi di prova. Nessun accesso di rete."""
import ctypes as c
import os
import re
import time
import psutil

class Valore(c.Structure):
    _fields_=[('status',c.c_uint32),('valore',c.c_double)]

class Elemento(c.Structure):
    _fields_=[('nome',c.c_wchar_p),('dato',Valore)]

class GPU:
    """Su Windows PDH espone un contatore per PID e motore. Somma per motore, poi massimo."""
    def __init__(self):
        self.q=c.c_void_p()
        self.counter=c.c_void_p()
        self.ok=False
        if os.name!='nt':
            return
        try:
            self.dll=c.WinDLL('pdh')
            if self.dll.PdhOpenQueryW(None,c.c_size_t(0),c.byref(self.q)):
                return
            if self.dll.PdhAddEnglishCounterW(self.q,r'\GPU Engine(*)\Utilization Percentage',
                                             c.c_size_t(0),c.byref(self.counter)):
                return
            self.dll.PdhCollectQueryData(self.q)
            self.ok=True
        except (OSError,AttributeError):
            pass

    def read(self,pids):
        if not self.ok or self.dll.PdhCollectQueryData(self.q):
            return ''
        size=c.c_uint32()
        count=c.c_uint32()
        def query(buf):
            return self.dll.PdhGetFormattedCounterArrayW(self.counter,0x200,c.byref(size),c.byref(count),buf)
        query(None)
        if not 0<size.value<32*1024*1024:
            return ''
        buf=c.create_string_buffer(size.value)
        if query(buf) or count.value*c.sizeof(Elemento)>len(buf):
            return ''
        arr=c.cast(buf,c.POINTER(Elemento))
        engines={}
        for i in range(count.value):
            item=arr[i]
            if item.dato.status not in (0,1):
                continue
            m=re.match(r'pid_(\d+)_(.+?)_engtype_',item.nome or '',re.I)
            if m and int(m[1]) in pids:
                engines[m[2]]=engines.get(m[2],0)+item.dato.valore
        return round(min(100,max(engines.values())),1) if engines else ''

    def close(self):
        if self.q:
            self.dll.PdhCloseQuery(self.q)
            self.q=c.c_void_p()

def process_type(process):
    """Solo etichette note. Gli argomenti non escono da questa funzione."""
    try:
        args=process.cmdline()
    except psutil.Error:
        return 'unknown'
    if not args:
        return 'unknown'
    kind=next((v[7:] for v in args if v.startswith('--type=')),None)
    if kind is None:
        return 'browser'
    if kind=='utility':
        service=next((v.split('=',1)[1] for v in args if v.startswith('--utility-sub-type=')),None)
        return {'audio.mojom.AudioService':'audio',
                'video_capture.mojom.VideoCaptureService':'video-capture',
                'network.mojom.NetworkService':'network',
                'storage.mojom.StorageService':'storage'}.get(service,'utility')
    return kind if kind in ('renderer','gpu-process','zygote','broker','gpu-broker') else 'unknown'

class Monitor:
    def __init__(self):
        self.gpu=GPU()
        self.prev={}
        self.identities={}
        self.serial=0
        self.processes=[]
        self.time=time.monotonic()
        psutil.cpu_percent()
        psutil.cpu_percent(percpu=True)

    def sample(self,pid):
        host=psutil.cpu_percent()
        cores=psutil.cpu_percent(percpu=True)
        ram=psutil.virtual_memory()
        identities={}
        self.processes=[]
        data={}
        now=time.monotonic()
        try:
            children=psutil.Process(pid).children(recursive=True)
        except psutil.Error:
            children=[]
        for p in children:
            try:
                if p.name().lower().removesuffix('.exe') not in ('msedge','chrome','chromium','chrome-headless-shell','headless_shell'):
                    continue
                times=p.cpu_times()
                key=(p.pid,p.create_time())
                rss=p.memory_info().rss
            except psutil.Error:
                continue
            if key in identities:
                continue
            if key not in self.identities:
                self.serial+=1
                identities[key]=(self.serial,process_type(p))
            else:
                identities[key]=self.identities[key]
            data[key]=times.user+times.system
            self.processes.append((*identities[key],rss))
        self.identities=identities
        rss=sum(size for _,_,size in self.processes)
        overlap=self.prev.keys() & data.keys()
        cpu=sum(max(0,data[k]-self.prev[k]) for k in overlap)*100/max(.001,now-self.time)/(psutil.cpu_count() or 1)
        self.time=now
        self.prev=data
        return [host,max(cores) if cores else '',ram.percent,round(ram.available/1048576),
                round(cpu,1) if overlap else '',round(rss/1048576,1) if data else '',
                self.gpu.read({k[0] for k in data}),len(data)]

def awake(enabled):
    if os.name=='nt':
        return bool(c.windll.kernel32.SetThreadExecutionState(c.c_uint32(0x80000003 if enabled else 0x80000000)))
    return False
