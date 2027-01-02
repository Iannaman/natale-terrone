"""Rigenera il rapporto da dati completi o parziali anche senza Playwright."""
import csv, json, statistics, re, sys, math, zipfile
from html import escape
from itertools import groupby
from pathlib import Path

if __package__:
    from . import renderer
else:
    import renderer

def read(f):
    return f.read_text(encoding='utf-8',errors='replace') if f.exists() else ''
def obj(f):
    try:
        return json.loads(read(f))
    except ValueError:
        return {}
def rows(f):
    return list(csv.DictReader(read(f).splitlines()))
def values(rows,key):
    return [float(r[key]) for r in rows if r.get(key) and re.fullmatch(r'\d+(?:\.\d+)?',r[key])]
def fmt(x):
    return 'n/d' if x is None else f'{x:.1f}'.replace('.',',')
def perc(a,r):
    return sorted(a)[max(0,math.ceil(r*len(a))-1)] if a else None
def med(a):
    return statistics.median(a) if a else None
def table(headers,data):
    return '<div class="scroll"><table><thead><tr>'+''.join('<th>'+escape(str(x))+'</th>' for x in headers)+'</tr></thead><tbody>'+''.join('<tr>'+''.join('<td>'+escape(str(x))+'</td>' for x in row)+'</tr>' for row in data)+'</tbody></table></div>'
def grafico(label,rows,key,top,color):
    v=[(float(i['secondi']),float(i[key])) for i in rows if i.get(key) and i.get('secondi')]
    if len(v)<2:
        return ''
    high=top or max(y for _,y in v)*1.1 or 1
    step=max(1,len(v)//550)
    peaks=[max(v[i:i+step],key=lambda t:t[1]) for i in range(0,len(v),step)]
    line=' '.join(f'{t/max(1,v[-1][0])*800:.1f},{100-100*y/high:.1f}' for t,y in peaks)
    return f'<section><b>{label}</b> <small>0 – {high:.0f}</small><svg viewBox="0 0 800 106" role="img" aria-label="{label}"><path stroke="#d4dfe8" d="M0 1H800M0 50H800M0 100H800"/><polyline fill="none" stroke="{color}" stroke-width="2" points="{line}"/></svg><small>Inizio · {v[-1][0]/60:.1f} minuti</small></section>'

def memory_by_type(soak,path):
    """Verifica i campioni in ordine e arrotonda solo dopo la somma in byte."""
    totals={}
    indices={}
    with path.open(encoding='utf-8',newline='') as source:
        groups=groupby(csv.DictReader(source),key=lambda r:r['timestamp'])
        for sample in soak:
            count=int(sample['processi_browser'])
            if count==0 and not sample['rss_browser_mib']:
                continue
            stamp,group=next(groups)
            seen=set()
            sizes={}
            for row in group:
                kind=row['tipo']
                index=int(row['indice'])
                size=int(row['rss_bytes'])
                if index in seen or index<1 or size<0 or not kind:
                    raise ValueError
                seen.add(index)
                indices.setdefault(kind,set()).add(index)
                sizes[kind]=sizes.get(kind,0)+size
            if (stamp!=sample['timestamp'] or len(seen)!=count or
                    round(sum(sizes.values())/1048576,1)!=float(sample['rss_browser_mib'])):
                raise ValueError
            for kind,size in sizes.items():
                totals.setdefault(kind,[]).append(size/1048576)
        if next(groups,None) is not None or not totals:
            raise ValueError
    return [[kind,len(v),len(indices[kind]),fmt(med(v)),fmt(perc(v,.95)),fmt(max(v))]
            for kind,v in sorted(totals.items())]

def genera(out):
    state=obj(out/'esiti.json')
    info=obj(out/'sessione.json')
    logs=state.get('esiti',{})
    hw=rows(out/'risorse.csv')
    samples=rows(out/'scene.csv')
    soak=[r for r in hw if r.get('fase')=='serata']
    guest='guest' in logs
    tests=read(out/('guest.log' if guest else 'suite.log'))
    expected=10 if guest else 40 if state.get('version')=='11.0-alpha.7' else 30
    if state.get('version')=='11.0-alpha.7.1':expected=11 if guest else 45
    if state.get('kit')=='R2':expected=12 if guest else 53
    if state.get('version') in ('11.0-alpha.8','11.0-alpha.8.1'):expected=12 if guest else 61
    if state.get('version')=='11.0-alpha.10':expected=12 if guest else 104
    if state.get('version')=='11.0-alpha.9.1':expected=12 if guest else 98
    if state.get('version')=='11.0-alpha.9':expected=12 if guest else 92
    if state.get('version')=='11.0-alpha.8.4':expected=12 if guest else {2:83,3:86}.get(state.get('revisione'),80)
    if state.get('version')=='11.0-alpha.8.3':expected=12 if guest else 72
    if state.get('version')=='11.0-alpha.8.2':expected=12 if guest else 65
    cases=re.findall(r'^(test_\w+) .*?\.\.\. (ok|FAIL|ERROR|skipped.*)$',tests,re.M)
    passed=sum(1 for _,v in cases if v=='ok')
    bench=read(out/'zip.log')
    zips=re.findall(r'^(\d+) (\d+)$',bench,re.M)
    failed=[]
    warns=[]
    starts=rows(out/'avvii.csv')
    successful=sum(r.get('esito')=='OK' for r in starts)
    if state.get('kit') in ('B1','B2','B11.1','B11.2','B11.3','B11.4','B11.5','B11.6','B11.7','B11.8') and ('suite' in logs or guest):
        plan=obj(out/'piano-test.json')
        if not isinstance(plan,list) or not plan or not all(isinstance(n,str) and n.startswith('test_') for n in plan):
            failed.append('Piano dei test mancante o illeggibile.')
            expected=0
        else:
            expected=len(plan)
            if len(set(plan))!=expected or sorted(plan)!=sorted(name for name,_ in cases):
                failed.append('I test eseguiti non corrispondono al piano. Verifica prove mancanti o duplicate.')
    if 'avvii' in logs and successful!=20:
        failed.append('Avvii incompleti. Consulta avvii.csv.')
    retry=obj(out/'replica.json')
    if retry:
        warns.append('Ripetizione dei test falliti · '+('superata, resta da verificare la prima anomalia' if retry.get('ok') else 'errore confermato'))
    if not state.get('completo') or not logs:
        failed.append(state.get('errore','Prova incompleta. I dati disponibili sono parziali.'))
    for name,result in logs.items():
        if result!='OK':
            failed.append(name+' · '+result+'. Consulta '+name+'.log.')
    if ('suite' in logs or guest) and (passed!=expected or len(cases)!=expected):
        failed.append(f'{passed} test riusciti su {expected}. Consulta il log della prova.')
    if 'zip' in logs and len(zips)!=3:
        failed.append('Benchmark ZIP incompleto.')
    gpu=values(soak,'gpu_browser')
    fps=values(samples,'fps_effetti')
    timers=values(samples,'ritardo_timer_ms')
    rss=values(soak,'rss_browser_mib')
    measured=info.get('contatori_renderer') is True
    if measured and not renderer.complete(samples):
        failed.append('Contatori della proiezione mancanti o incoerenti in scene.csv.')
        measured=False
    breakdown=[]
    if (out/'processi.csv').is_file():
        try:
            breakdown=memory_by_type(soak,out/'processi.csv')
        except (ValueError,TypeError,KeyError,StopIteration,csv.Error,OSError):
            failed.append('Dettaglio RSS incompleto o incoerente con risorse.csv. Verifica processi.csv.')
    target=state.get('profilo',30)
    if 'serata' in logs:
        if not info.get('completato') or not info.get('cicli') or not info.get('video'):
            failed.append('Simulazione o ripresa incompleta.')
        if state.get('version') in ('11.0-alpha.7','11.0-alpha.7.1','11.0-alpha.8','11.0-alpha.8.1','11.0-alpha.8.2','11.0-alpha.8.3','11.0-alpha.8.4','11.0-alpha.9','11.0-alpha.9.1','11.0-alpha.10','11.0-beta.1','11.0-beta.2','11.1-beta.1','11.1-beta.2','11.2-beta.1','11.3-beta.1','11.4-beta.1','11.5-beta.1','11.6-beta.1','11.7-beta.1','11.8-beta.1') and not state.get('reale') and (not info.get('ospiti') or info['ospiti']!=info.get('cicli')):
            failed.append('Verifica la prova di Live Guest in ogni ciclo.')
        if not gpu:
            warns.append('Carico GPU non disponibile. Controlla la GPU in Gestione attività durante la prova.')
        if not fps:
            warns.append('Dati sugli effetti insufficienti.')
        elif med(fps)<.8*target:
            warns.append('Giostra sotto l’80% del profilo scelto come valore mediano. Prova il profilo inferiore e confronta i risultati.')
        if max(values(samples,'nascosta_volte') or [0]):
            warns.append('Scheda nascosta durante la prova. Ripeti lasciando entrambe le finestre visibili.')
        if not timers or not rss:
            warns.append('Campioni incompleti della pagina o del processo browser.')
        if timers and perc(timers,.95)>200:
            warns.append('Ritardi frequenti superiori a 200 ms. Controlla le scene più lente.')
        if max(values(soak,'ram_pc') or [0])>90:
            warns.append('Memoria del PC oltre il 90% in almeno un campione.')
        if len(rss)>120 and med(rss[-30:])-med(rss[:30])>500:
            warns.append('Memoria aggregata cresciuta di oltre 500 MiB tra il primo e l’ultimo minuto. Confronta cicli simili prima di attribuirla a una perdita.')
        if any(b-a>15 for a,b in zip(values(samples,'timestamp'),values(samples,'timestamp')[1:])):
            warns.append('Rilevata una pausa di oltre 15 secondi nella raccolta della pagina.')
    title='Prova incompleta o con errori' if failed else ('Prove completate con avvisi' if warns else 'Prove selezionate superate')
    color='#ae3221' if failed else '#8a5200' if warns else '#006956'
    parts=['''<!doctype html><html lang="it"><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Rapporto di collaudo</title>
<style>body{margin:0;background:#f3f6f7;color:#182f40;font:16px/1.5 system-ui}main{max-width:970px;margin:26px auto;padding:16px}header{background:#112e41;color:white;padding:25px;border-radius:15px}header b{color:#8fe5d6;letter-spacing:2px;font-size:13px}h1{font-size:clamp(22px,4vw,36px);margin:5px 0}h2{font-size:21px;margin:26px 0 10px}section,.scroll,article{background:white;border:1px solid #dce5eb;border-radius:12px;padding:15px;margin-top:12px;break-inside:avoid}.scroll{overflow:auto}table{width:100%;border-collapse:collapse;font-variant-numeric:tabular-nums;font-size:14px}td,th{border-bottom:1px solid #e6eaed;padding:8px;text-align:right}td:first-child,th:first-child{text-align:left}th,small{color:#506478}small{font-size:13px}svg{display:block;width:100%;margin-top:10px}li{margin-bottom:5px}details{margin-top:17px}p{overflow-wrap:anywhere}summary{cursor:pointer}article{border-left:5px solid var(--t)}@media print{body{background:white}main{margin:0}header{background:white;color:#112e41}}</style><main><header><b>STAGEBRIO  /  '''+escape(state.get('version','11.0-alpha.6'))+'''</b>''',
    f'<h1>{title}</h1>{escape(out.name)} · {escape(state.get("piattaforma",""))} · {escape(state.get("browser",""))}</header>']
    if failed or warns:
        parts.append(f'<article style="--t:{color}"><b>Da controllare</b><ul>'+''.join('<li>'+escape(x)+'</li>' for x in failed+warns)+'</ul></article>')
    parts.append('<h2>Prove eseguite</h2>')
    results=[]
    for name,res in logs.items():
        details={'avvii':f'{successful} / 20 avvii · mediana {fmt(med(values(starts,"ms")))} ms','suite':f'{passed} / {expected} riusciti','guest':f'{passed} / {expected} ospite simulato','zip':f'{len(zips)} / 3 archivi verificati',
                 'serata':f"{info.get('cicli',0)} cicli · {info.get('video',0)} video · {info.get('trascorsi_s',0)} s"}
        results.append([name,res,details[name]])
    parts.append(table(['Fase','Processo','Verifiche'],results))
    if state.get('kit') in ('B2','B11.1','B11.2','B11.3','B11.4','B11.5','B11.6','B11.7','B11.8','B1','A10','A9','A8','R2') and ('suite' in logs or guest):
        if state.get('kit') in ('A8','A9','A10','B1','B2','B11.1','B11.2','B11.3','B11.4','B11.5','B11.6','B11.7','B11.8') and not guest:
            mixer=sum(n.startswith('test_mix_') and v=='ok' for n,v in cases)
            parts.append(f'<h2>Mixer e regia · {mixer} / 8 prove</h2>')
            parts.append('<p>Per verificare le casse e il proiettore, completa i controlli 6 e 7 in SALA.cmd. Il collaudo usa suoni e periferiche di prova.</p>')
        from copertura import riepilogo
        checklist=riepilogo(cases)
        auto=sum(r[2]=='Automatica' and r[3]=='OK' for r in checklist)
        parts.append(f'<h2>Checklist Alpha 7.1 · {auto} / 16 prove automatiche confermate</h2>')
        parts.append('<p>14 prove assistite e 3 osservazioni reali restano da completare con SALA.cmd. I risultati qui sotto riguardano il software in ambiente isolato. Nessuna chiamata WhatsApp o periferica personale è stata verificata da questi test.</p>')
        if guest:
            parts.append('<p>OSPITE controlla solo Live Guest. Per la copertura completa esegui RAPIDO.</p>')
        parts.append('<details><summary>Vedi le 33 prove e la parte eseguita dal software</summary>'+table(['ID','Prova','Modalità','Test software'],checklist)+'</details>')
    if zips:
        parts.append('<p>ZIP da 64 MiB · mediana di preparazione <b>'+fmt(med([int(z) for z,_ in zips]))+' ms</b> · intervallo massimo timer '+str(max(int(t) for _,t in zips))+' ms.</p>')
    if 'serata' in logs:
        parts.append('<h2>Serata simulata</h2><p>'+str(state.get('minuti'))+' min previsti · '+str(target)+' fps · '+('webcam e microfono reali' if state.get('reale') else 'periferiche simulate')+' · '+('senza finestra' if state.get('headless') else 'con finestra')+'</p>')
        dat=[]
        counters=[]
        for scene in ['Albero','Slideshow','Video','Giostra','Live Guest','Sbusto']:
            sub=[r for r in samples if r.get('scena')==scene]
            if measured and sub:
                used,total,documents,nodes,listeners=[med(values(sub,k)) for k in renderer.FIELDS]
                counters.append([scene,len(sub),fmt(used/1048576),fmt(total/1048576),
                                 fmt(documents),fmt(nodes),fmt(listeners)])
            dat.append([scene,len(sub),fmt(med(values(sub,'fps_pagina'))),fmt(med(values(sub,'fps_effetti'))),fmt(perc(values(sub,'ritardo_timer_ms'),.95)),fmt(perc(values(sub,'pausa_frame_ms'),1))])
        parts.append(table(['Scena','Campioni','FPS pagina¹','FPS effetti¹','Ritardo P95 ms','Pausa max ms'],dat))
        parts.append('<p><small>¹ Mediane. FPS pagina misura le callback di animazione, FPS effetti la frequenza indicata dalla regia per la Giostra. Il ritardo è il massimo scostamento del timer da 100 ms in ogni finestra di circa 2 s. P95 indica il 95° percentile. Le pause includono i cambi scena.</small></p>')
        if counters:
            parts.append('<h2>Contatori della proiezione · mediane per scena</h2>')
            parts.append(table(['Scena','Campioni','Heap JS usato MiB','Heap JS allocato MiB',
                                'Documenti','Nodi DOM','Listener JS'],counters))
            parts.append('<p><small>Sessione Chromium collegata alla proiezione. Alcuni contatori possono includere altre pagine dello stesso processo. La memoria JS è già compresa nella memoria del browser. Nessuna pulizia forzata.</small></p>')
        parts.append('<h2>Risorse durante la simulazione</h2>')
        dat=[]
        for k,label in [('cpu_pc','CPU PC %'),('cpu_core_max','Core più occupato %'),('ram_pc','RAM PC %'),('cpu_browser','CPU browser %'),('rss_browser_mib','RAM browser aggregata MiB'),('gpu_browser','GPU browser %')]:
            v=values(soak,k)
            dat.append([label,len(v),fmt(med(v)),fmt(perc(v,.95)),fmt(perc(v,1))])
        parts.append(table(['Risorsa','Campioni','Mediana','P95','Picco'],dat))
        if breakdown:
            parts.append('<h2>Memoria residente per tipo di processo Chromium</h2>')
            parts.append(table(['Tipo','Campioni attivi','Indici distinti','Mediana MiB','P95 MiB','Picco MiB'],breakdown))
            parts.append('<p><small>Totali per tipo nei soli campioni in cui è presente. Ogni indice segue un processo osservato senza interruzioni. Conteggi e somme verificati a ogni campione. Le mediane non sono additive.</small></p>')
        for name,k,top,c in [('CPU del PC (%)','cpu_pc',100,'#1761a1'),('RAM del browser (MiB)','rss_browser_mib',None,'#0b8476'),('GPU del browser (%)','gpu_browser',100,'#884bae')]:
            parts.append(grafico(name,soak,k,top,c))
        parts.append('<p><small>Grafici per intervalli con conservazione dei picchi. RAM aggregata dei processi browser, con possibili pagine condivise conteggiate più volte. CPU browser sul totale dei processori logici, stima sui processi presenti in campioni consecutivi. GPU Windows relativa al motore più occupato attribuibile al browser di test. n/d indica misura assente.</small></p>')
        dimensioni=sorted({r['larghezza']+' × '+r['altezza'] for r in samples if r.get('larghezza') and r.get('altezza')})
        sensori=sorted({r['video_x']+' × '+r['video_y'] for r in samples if r.get('video_x') and r.get('video_y')})
        parts.append('<p>Area della pagina in pixel CSS · '+escape(', '.join(dimensioni) or 'n/d')+'<br>Ingresso video in pixel · '+escape(', '.join(sensori) or 'n/d')+'</p>')
        parts.append('<h2>Configurazione</h2><p>'+escape(str(state.get('cpu','')))+f" · {state.get('thread')} processori logici · {state.get('ram')} GiB RAM · browser "+escape(info.get('browser','n/d'))+'</p><p>'+escape(' / '.join(info.get('gpu',[])) or 'GPU n/d')+'</p><p>'+escape(' · '.join(k+' = '+str(v) for k,v in info.get('accelerazione',{}).items()))+'</p>')
        parts.append('<small>Le capacità dichiarate dal browser non dimostrano l’uso della GPU per ogni fotogramma. Le soglie sono indicative. La qualità ottica della proiezione e l’ascolto richiedono una verifica in sala.</small>')
    if info.get('ospiti'):
        parts.append(f"<p>Collegamenti con webcam simulata completati · {int(info['ospiti'])}</p>")
    if cases:
        descrizioni={
            'p0_desk_extension_theme_and_round':'Nuovo tema e variante di gioco dalla regia alla riapertura',
            'p0_desk_unavailable_model_kept_on_save':'Conservazione dei modelli di serata incompatibili',
            'p0_cancelled_preload_log':'Windows · caricamento annullato senza alterare il log',
            'p0_storage_script_retry':'Ripristino del modulo di salvataggio all’avvio',
            'p0_storage_unavailable_blocks_probe':'Modulo mancante e blocco della prova di registrazione',
            'p0_fragments_survive_lost_recorder_and_stay_private':'Video interrotto · recupero dopo la chiusura della scheda e isolamento del replay',
            'p0_fragments_promote_atomically_and_isolate_events':'Video interrotto · conferma della clip e separazione delle serate',
            'p0_fragments_cancel_real_recorder_removes_local_bytes':'Video interrotto · annullamento e rimozione dei frammenti',
            'p0_portable_settings_ignore_unregistered_inputs':'Preferenze · esclusione dei campi temporanei dal backup',
            'p0_portable_rejects_malformed_switches_before_import':'Preferenze · rifiuto di valori non validi prima di applicare le modifiche',
            'p0_cleanup_rechecks_disk_and_restages':'Album · file spostati o modificati dopo la scrittura',
            'p0_rescue_bad_plan_preserves_original':'Ripristino con scaletta danneggiata',
            'p0_rescue_conflicting_round':'Conflitto fra regie e copia del turno',
            'p0_pages_upgrade_from_r3':'Aggiornamento web da Natale Terrone e continuità del sorteggio',
            'p0_arena_full_retry_and_private_backup':'Arena · disco pieno, backup e doppio clic',
            'p0_arena_stale_tab_never_reveals':'Arena · conflitto fra due regie',
            'p0_arena_midnight_reopen':'Arena · ripresa a mezzanotte',
            'p0_quota_pause_and_resume':'Riserva del browser e automatismi',
            'p0_revoked_folder_without_prompt':'Revoca cartella e riservatezza diagnostica',
            'p0_blackout_stops_independent_camera':'Buio durante la registrazione',
            'p0_completed_movie_survives_blackout':'Buio dopo la fine del video',
            'mix_levels_restore':'Cinque canali, silenzio selettivo e riapertura',
            'mix_track_change':'Dissolvenza incrociata, brano non valido e pausa',
            'mix_guest_levels':'Volume ospite e riduzione automatica del sottofondo',
            'mix_blackout_release':'Buio, disconnessione e ripristino senza ospite',
            'mix_microphone_bus':'Livello del microfono in registrazione e rilascio',
            'mix_preview_and_transitions':'Anteprima privata, tendina e taglio',
            'mix_mobile_search':'Ricerca del mixer e schermo stretto',
            'mix_silence_and_resume':'Silenzio, modifica del livello e riattivazione',
            'guest_private_region':'Isolamento della regione e blocco durante il ritaglio',
            'guest_window_retry_hall':'Finestra simulata, riselezione in Giostra e doppio stop',
            'stage_flat_slides_and_title':'Slideshow rettangolare e visibilità dei titoli',
            'stage_themes_and_upgrade':'Temi e migrazione',
            'stage_director_photo_source_and_pointer':'Sorgente foto, colori e cursore in regia separata',
            'stage_permission_check_and_release':'Accesso congiunto, rifiuto e rilascio',
            'sala_assistant':'Pagina di sala con dispositivi simulati, ricarica ed esportazione',
            'sala_device_cycle':'Video e livello audio simulati dopo stop e ricarica',
            'sala_denied_restore':'Microfono negato e recupero',
            'sala_source_swap':'Cambio da cartella a file singoli',
            'sala_scene_persistence':'Posizione e ampolla indipendenti dopo riapertura',
            'sala_custom_roundtrip':'Ripristino dei caratteri dopo i temi',
            'sala_fullscreen_idle':'Cursore a schermo intero, stato e legenda',
            'guest_private_and_formats':'Anteprima privata e cinque formati di proiezione',
            'guest_screen_refusal_and_cancel':'Rifiuto del desktop, schermata StageBrio e permesso negato',
            'guest_late_stream_released':'Annullamento con autorizzazione tardiva',
            'guest_crop_and_controls':'Ritaglio e tasti rapidi con finestra stretta',
            'guest_audio_and_report':'Audio facoltativo, sottofondo e dati esclusi dalla diagnostica',
            'guest_loss_and_reconnect':'Perdita segnale, variazioni del formato, regia nascosta e riconnessione',
            'guest_camera_and_director_close':'Webcam simulata e chiusura della regia',
            'guest_search_and_interlocks':'Ricerca, blocco delle riprese e ripristino degli automatismi',
            'guest_countdown_priority':'Priorità dello sbusto sulla diretta',
            'guest_stalled_signal':'Arresto protettivo a video fermo',
            'sala_assistant_capture':'Sala · Foto e video con una sola apertura degli ingressi, salvataggio e rilettura',
            'sala_assistant_cancel':'Sala · Annullamento prima del consenso e durante la registrazione',
            'sala_assistant_disk_failure':'Sala · Scrittura negata e segnalazione separata per foto e video',
            'stagebrio_diagnostics':'Diagnostica, esportazione e regia separata',
            'stagebrio_startup_error':'Segnalazione di avvio non riuscito',
            'home_and_archive':'Avvio e archivio',
            'create_duplicate_and_restore':'Creazione, copia e ripristino di una serata',
            'bad_backup_and_stale_writes':'Backup errato e modifiche concorrenti',
            'midnight_and_import':'Importazione a cavallo della mezzanotte',
            'capture_is_indexed_and_released':'Salvataggio e rilascio della webcam',
            'reload_and_legacy_migration':'Migrazione dei dati e ricarica',
            'midnight_cutoff_and_dedicated_folder':'Cambio data e cartella dedicata',
            'closed_chain_and_recap_recovery':'Chiusura sorteggio e recupero riepilogo',
            'logo_editor_text_drag_and_cancel':'Logo testuale, trascinamento e annullamento',
            'logo_backup_validation_and_legacy_name':'Controlli sul backup e nome precedente',
            'logo_transparent_png_and_restore':'Ripristino del logo PNG trasparente',
            'logo_jpeg_and_kiss_independent':'Logo in foto e Kiss Cam',
            'logo_recording_audio_and_cleanup':'Registrazione, audio e logo sul file',
            'logo_dance_projection_without_video_watermark':'Dance Cam con logo solo in proiezione',
            'title_format_image_and_rename':'Titolo, immagine e modifica del nome',
            'title_hall_and_slides_independent':'Titolo in Giostra e Slideshow',
            'title_legacy_and_invalid_style':'Titoli precedenti e stili non validi',
            'recovery_draw_commit_before_reveal':'Salvataggio prima del risultato',
            'recovery_denied_folder_and_retry_after_restart':'Accesso negato e recupero al riavvio',
            'recovery_disk_full_collision_and_content_check':'Disco pieno simulato, omonimie e integrità',
            'recovery_isolation_and_explicit_cleanup':'Recupero separato per serata',
            'recovery_webcam_disconnect':'Scollegamento simulato della webcam',
            'recovery_backup_on_clean_profile':'Backup su un profilo vuoto',
            'director_search_from_both_panels_and_shortcuts':'Ricerca e scorciatoie nei due pannelli',
            'director_detached_controls_and_projection':'Regia separata e proiezione',
            'director_mobile_and_persistence':'Layout mobile e mantenimento impostazioni',
            'director_zip_workers_and_fallback':'ZIP con e senza Web Worker',
            'director_effects_and_timer_guard':'Effetti, frequenza e protezione timer'}
        cases=[(descrizioni.get(n[5:],n),v) for n,v in cases]
        parts.append('<details><summary>Dettaglio dei test funzionali</summary>'+table(['Prova','Esito'],cases)+'</details>')
    (out/'Rapporto.html').write_text(''.join(parts)+'</main></html>',encoding='utf-8')
    with zipfile.ZipFile(out/'Diagnostica.zip','w',zipfile.ZIP_DEFLATED) as z:
        for name in ('Rapporto.html','risorse.csv','processi.csv','scene.csv','anomalie.jsonl','replica.json','avvii.csv','piano-test.json'):
            if (out/name).is_file():
                z.write(out/name,name)
    return not failed

if __name__=='__main__':
    genera(Path(sys.argv[1]) if len(sys.argv)>1 else max((Path(__file__).parent/'Risultati').iterdir()))
