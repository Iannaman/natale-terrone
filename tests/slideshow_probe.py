"""Confronto isolato a 30 fps. Eseguire dalla radice dopo la build --sala."""
import csv
import os
import statistics
import sys
import time
from functools import partial
from pathlib import Path
from threading import Thread

ROOT = Path(__file__).resolve().parents[1]
if __name__ == '__main__':
    sys.path.insert(0, str(ROOT))
from collaudo import renderer, risorse

CYCLES = 15
ORDERS = {'video': ('video', 'controllo'), 'controllo': ('controllo', 'video'),
          'logo': ('logo', 'diretto'), 'diretto': ('diretto', 'logo')}
SOURCE_FIELDS = ('dirette', 'composte', 'audio', 'avvii')
WINDOWS = {'prima': (4, 6, 8), 'salvato': (30, 32, 34), 'fine': (50, 52, 54)}
MEASURES = (*renderer.FIELDS, 'collegati', 'video_dom', 'rss_bytes', 'renderer_bytes')


def summarize(rows, video, cycles):
    """Mediana della differenza fine − prima per ciclo. Esige coppie complete."""
    if len(rows) != cycles * sum(map(len, WINDOWS.values())):
        raise ValueError('Numero di campioni inatteso')
    changes = {key: [] for key in MEASURES}
    it = iter(rows)
    for cycle in range(1, cycles + 1):
        medians = {}
        for phase, offsets in WINDOWS.items():
            group = [next(it) for _ in offsets]
            expected = (cycle - (phase == 'prima')) if video else 0
            for row in group:
                if (row['ciclo'], row['fase'], row['scaricati']) != (cycle, phase, expected):
                    raise ValueError('Sequenza o conteggio delle riprese incoerente')
                if (any(type(row[k]) is not int or row[k] < 0 for k in MEASURES)
                        or row['JSHeapUsedSize'] > row['JSHeapTotalSize']
                        or not 0 < row['renderer_bytes'] <= row['rss_bytes']
                        or not row['collegati'] or not row['Nodes']):
                    raise ValueError('Contatori mancanti o incoerenti')
            medians[phase] = {k: statistics.median(row[k] for row in group) for k in MEASURES}
        for key in MEASURES:
            changes[key].append(medians['fine'][key] - medians['prima'][key])
    return {key: statistics.median(series) for key, series in changes.items()}


def observe_source(page):
    # Solo nella coppia logo/diretto. Il riferimento debole non mantiene vive le tracce.
    return page.evaluate_handle("""() => {
        const canvasTracks = new WeakSet()
        const counts = {dirette:0, composte:0, audio:0, avvii:0}
        const capture = HTMLCanvasElement.prototype.captureStream
        HTMLCanvasElement.prototype.captureStream = function(...args) {
            const stream = capture.apply(this, args)
            for (const track of stream.getVideoTracks()) canvasTracks.add(track)
            return stream
        }
        const start = MediaRecorder.prototype.start
        MediaRecorder.prototype.start = function(...args) {
            const video = this.stream.getVideoTracks()
            const audio = this.stream.getAudioTracks()
            const camera = document.querySelector('#previewFrame video')?.srcObject?.getVideoTracks()[0]
            const result = start.apply(this, args)
            counts.avvii++
            if (audio.length === 1 && audio[0].readyState === 'live') counts.audio++
            if (video.length === 1 && video[0].readyState === 'live') {
                if (video[0] === camera) counts.dirette++
                if (canvasTracks.has(video[0])) counts.composte++
            }
            return result
        }
        return counts
    }""")


def check_source(variant, cycle, counts):
    expected = dict(dirette=cycle if variant == 'diretto' else 0,
                    composte=cycle if variant == 'logo' else 0, audio=cycle, avvii=cycle)
    if counts != expected:
        raise ValueError(f'Tracce inattese al ciclo {cycle} per {variant}: {counts}')


def check_output(helper, download, variant):
    # Decodifica fuori dalla finestra di misura per non alterare heap, DOM e RSS.
    try:
        if helper.has_logo(download, True) != (variant == 'logo'):
            raise RuntimeError('Logo nel file finale diverso dalla configurazione')
    finally:
        download.delete()


def record(page):
    with page.expect_download(timeout=55000) as clip:
        page.keyboard.press('v')
        page.wait_for_selector('#take.red', timeout=40000)
    download = clip.value
    if download.path().stat().st_size < 1000:
        raise RuntimeError('Ripresa vuota')
    page.locator('#take').wait_for(state='hidden')
    return download


def prepare(page, base, variant):
    from test_browser import BrowserTests
    page.goto(base, wait_until='domcontentloaded')
    page.wait_for_function("document.documentElement.dataset.stage==='ready'", timeout=30000)
    helper = BrowserTests()
    helper.p = page
    helper.open_logo()
    helper.upload_logo()
    page.check('#logoOn-video')
    page.select_option('#logoAnchor', '50,50')
    if variant in ('logo', 'diretto'):
        page.uncheck('#titleOn-video')
        page.set_checked('#logoOn-video', variant == 'logo')
    page.click('#logoApply')
    page.set_input_files('#filesPick', [ROOT/'dist'/'assets'/f for f in ('albero.png','villaggio.png','slitta.png')])
    page.evaluate("""() => {
        for (const [id, value] of Object.entries({fps:30,videoSec:1,duration:10,every:3})) {
            const el = document.getElementById(id)
            el.value = value
            el.dispatchEvent(new Event('change'))
            if (Number(el.value) !== value) throw Error('Configurazione non applicata')
        }
        if (document.querySelector('#autoMovie:checked,#hallKiss:checked,#autoGames:checked'))
            throw Error('Automatismi attivi')
    }""")
    page.click('#runSlides')
    page.wait_for_selector('#memories img', state='attached')
    return helper


def measure(page, session, monitor):
    # Il TreeWalker include il documento e i nodi di testo. Esclude lo shadow DOM.
    connected, videos = page.evaluate("""() => {
        const hidden = id => document.getElementById(id).hidden
        if (hidden('slidesView') || !hidden('hall') || !hidden('timeUp') || !hidden('take')
            || document.querySelector('[data-guest-output],#mediaLog[open]') || document.hidden)
            throw Error('Scena inattesa durante la misura')
        const walker = document.createTreeWalker(document, NodeFilter.SHOW_ALL)
        let count = 1
        while (walker.nextNode()) count++
        return [count, document.querySelectorAll('video').length]
    }""")
    metrics = renderer.counters(session.send('Performance.getMetrics'))
    monitor.sample(os.getpid())
    total = sum(size for _, _, size in monitor.processes)
    rendering = sum(size for _, kind, size in monitor.processes if kind == 'renderer')
    return dict(zip(MEASURES, (*metrics, connected, videos, total, rendering), strict=True))


def run(page, base, variant, output, monitor):
    video = variant != 'controllo'
    failures, downloads = [], []

    def dialog(d):
        if video and d.type == 'confirm' and d.message.startswith('Rimuovere 1 elementi dalla scheda'):
            d.accept()
        else:
            failures.append('Dialogo inatteso')
            d.dismiss()

    page.on('dialog', dialog)
    page.on('pageerror', lambda _: failures.append('Errore pagina'))
    page.on('popup', lambda _: failures.append('Popup inatteso'))
    page.on('download', lambda _: downloads.append(1))
    helper = prepare(page, base, variant)
    source = observe_source(page) if variant in ('logo', 'diretto') else None
    counts = source.json_value() if source else {}
    if source:
        check_source(variant, 0, counts)
    session = page.context.new_cdp_session(page)
    session.send('Performance.enable')
    rows = []
    start = time.monotonic()

    def until(seconds):
        remaining = start + seconds - time.monotonic()
        if remaining > 0:
            page.wait_for_timeout(remaining * 1000)
        if failures:
            raise RuntimeError(failures[0])
        if time.monotonic() - start - seconds > 1:
            raise RuntimeError('Finestra di misura superata')

    with output.open('w', newline='', encoding='utf-8') as file:
        writer = csv.DictWriter(file, fieldnames=['ciclo','fase','secondi','scaricati',*MEASURES,*(SOURCE_FIELDS if source else ())])
        writer.writeheader()
        for cycle in range(1, CYCLES + 1):
            t = (cycle - 1) * 60
            for phase, offsets in WINDOWS.items():
                if phase == 'salvato':
                    until(t + 12)
                    if video:
                        download = record(page)
                        if source:
                            counts = source.json_value()
                            check_source(variant, cycle, counts)
                        if not source or cycle < CYCLES:
                            download.delete()
                if phase == 'fine':
                    until(t + 37)
                    # Stessa apertura anche nel controllo, dove il pulsante è nascosto.
                    page.evaluate("document.getElementById('showMedia').click()")
                    page.locator('#mediaLog[open]').wait_for()
                    if page.locator('#savedTakes a').count() != int(video):
                        raise RuntimeError('Numero di copie inatteso')
                    if video:
                        page.click('#clearMediaLog')
                        page.locator('#savedTakes a').wait_for(state='detached')
                    until(t + 42)
                    page.click('#mediaLog .close')
                for offset in offsets:
                    until(t + offset)
                    row = dict(ciclo=cycle, fase=phase, secondi=round(time.monotonic()-start, 3),
                               scaricati=len(downloads), **measure(page, session, monitor), **counts)
                    writer.writerow(row)
                    rows.append(row)
                file.flush()
            print(output.stem, cycle, 'riprese', len(downloads), flush=True)
        until(CYCLES * 60)
    if len(downloads) != CYCLES * int(video):
        raise RuntimeError('Download inattesi o mancanti')
    if source:
        check_source(variant, CYCLES, source.json_value())
        source.dispose()
        check_output(helper, download, variant)
        print(variant, 'tracce verificate', counts, 'logo verificato nel file finale', flush=True)
    print(output.stem, 'variazione mediana per ciclo', summarize(rows, video, CYCLES), flush=True)


def main(first, dest):
    from playwright.sync_api import sync_playwright
    from test_browser import LocalTestServer, QuietHandler
    dest.mkdir(exist_ok=True)
    order = ORDERS[first]
    with LocalTestServer(('127.0.0.1', 0), partial(QuietHandler, directory=str(ROOT/'dist'))) as server, \
            sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        base = f'http://127.0.0.1:{server.server_port}/'
        try:
            for variant in order:
                browser = pw.chromium.launch(executable_path=pw.chromium.executable_path, headless=True,
                    args=['--start-maximized','--mute-audio','--use-fake-device-for-media-stream',
                          '--use-fake-ui-for-media-stream'])
                monitor = risorse.Monitor()
                try:
                    context = browser.new_context(no_viewport=True, accept_downloads=True, reduced_motion='no-preference')
                    context.grant_permissions(['camera','microphone'], origin=base.rstrip('/'))
                    page = context.new_page()
                    page.set_default_timeout(20000)
                    print('Chromium', browser.version, flush=True)
                    run(page, base, variant, dest/(variant+'.csv'), monitor)
                finally:
                    monitor.gpu.close()
                    browser.close()
        finally:
            server.shutdown()


if __name__ == '__main__':
    main(sys.argv[1], Path(sys.argv[2]))
