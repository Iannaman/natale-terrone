"""Measure DOM activity and ZIP latency with isolated, synthetic media."""
import sys
import zipfile
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'tests'))
from test_browser import BrowserTests


def measure(page):
    page.locator('#join').wait_for()
    page.keyboard.press('r')
    page.wait_for_selector('#desk[open]')
    page.wait_for_timeout(500)
    count = page.evaluate("""async()=>{
      let n=0
      const obs=new MutationObserver(records=>n+=records.length)
      obs.observe(document.querySelector('#desk .console'),{childList:true,attributes:true,subtree:true})
      await new Promise(resolve=>setTimeout(resolve,3500))
      obs.disconnect()
      return n
    }""")
    print('Mutazioni in 3,5 s:',count)
    page.keyboard.press('Escape')
    page.evaluate("""async ()=>{
      const {Nights}=await import('./event-store.js')
      const {CaptureRecovery}=await (await import('./runtime-services.js')).loadMedia()
      const id=(await Nights.list())[0].id
      const bytes=new Uint8Array(8*1024*1024)
      for(let i=0;i<8;i++)await CaptureRecovery.stage(id,'clip-'+i+'.webm',new Blob([bytes]))
    }""")
    page.reload()
    page.wait_for_selector('#join')
    page.keyboard.press('r')
    page.click('#desk [data-act="media"]')
    page.wait_for_selector('#savedTakes a')
    print('ZIP: tempo fino al download richiesto (ms), intervallo massimo del timer (ms)')
    for _ in range(3):
        with page.expect_download(timeout=40000) as download:
            result = page.evaluate("""async()=>{
              let max=0,t=performance.now(),p=t
              const timer=setInterval(()=>{
                let now=performance.now();max=Math.max(max,now-p);p=now
              },10)
              document.querySelector('#zipMedia').click()
              while(document.querySelector('#zipMedia').disabled)await new Promise(r=>setTimeout(r,10))
              clearInterval(timer)
              return [Math.round(performance.now()-t),Math.round(max)]
            }""")
        with zipfile.ZipFile(download.value.path()) as archive:
            if len(archive.namelist())!=8 or archive.testzip() is not None:
                raise ValueError('Archivio non valido')
        print(*result)


if __name__ == '__main__':
    BrowserTests.setUpClass()
    try:
        session=BrowserTests()
        session.setUp()
        try:
            measure(session.p)
        finally:
            session.tearDown()
    finally:
        BrowserTests.tearDownClass()
