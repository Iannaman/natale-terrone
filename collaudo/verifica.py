"""Esegue prove sintetiche. In caso di errore conserva entrambi i tentativi."""
import csv, json, sys, unittest, time, re
from pathlib import Path
from contextlib import redirect_stderr
sys.path.insert(0,str(Path(__file__).resolve().parent/'tests'))
from test_browser import BrowserTests

out=Path(sys.argv[1])
class Esiti(unittest.TextTestResult):
    def registra(self,test,err):
        nome=test.id().split('.')[-1]
        fase='replica' if self.replica else 'prima'
        file=out/(fase+'-'+nome)
        page=getattr(test,'p',None)
        if page and not page.is_closed():
            try:
                page.screenshot(path=str(file)+'.png',timeout=4000)
            except Exception:
                pass
        # I messaggi completi restano sul PC. Il riepilogo contiene solo campi ammessi.
        selector=re.search(r'locator\("(#[\w-]+)"\)',str(err[1]))
        local={'id':nome,'tentativo':fase,'errore':err[0].__name__,
               'selettore':selector[1] if selector else None,
               'erroriJS':len(getattr(test,'errors',[]))}
        try:
            if page and not page.is_closed():
                local['ingressi']=page.evaluate('()=>window.testInputs?.slice(-5)||[]')
        except Exception:
            pass
        with (out/'anomalie.jsonl').open('a',encoding='utf-8') as f:
            print(json.dumps(local),file=f)
        Path(str(file)+'.txt').write_text(str(err[1])+'\n'+'\n'.join(getattr(test,'errors',[])),encoding='utf-8')
    replica=False
    def addError(self,test,err):
        self.registra(test,err)
        super().addError(test,err)
    def addFailure(self,test,err):
        self.registra(test,err)
        super().addFailure(test,err)

def suite():
    runner=unittest.TextTestRunner(verbosity=2,resultclass=Esiti)
    names=unittest.defaultTestLoader.getTestCaseNames(BrowserTests)
    if '--guest' in sys.argv:
        names=[n for n in names if n.startswith('test_guest_')]
    if not names:
        raise RuntimeError('Nessuna prova individuata.')
    # Pin the list before execution, so a truncated log or a repeated test cannot pass.
    (out/'piano-test.json').write_text(json.dumps(names), encoding='utf-8')
    result=runner.run(unittest.TestSuite(BrowserTests(n) for n in names))
    names=sorted({t._testMethodName for t,_ in result.errors+result.failures if isinstance(t,BrowserTests)})
    if names:
        Esiti.replica=True
        with (out/'replica.log').open('w',encoding='utf-8') as f:
            replica=unittest.TextTestRunner(stream=f,verbosity=2,resultclass=Esiti).run(
                unittest.TestSuite(BrowserTests(n) for n in names))
            (out/'replica.json').write_text(json.dumps({'test':names,'ok':replica.wasSuccessful()}))
    return result.wasSuccessful()

def avvii():
    BrowserTests.setUpClass()
    success=0
    try:
        with (out/'avvii.csv').open('w',newline='',encoding='utf-8') as f:
            w=csv.writer(f)
            w.writerow(['numero','esito','ms','erroriJS'])
            for i in range(1,21):
                test=BrowserTests()
                start=time.monotonic()
                result='OK'
                try:
                    test.setUp()
                    test.p.locator('#join').wait_for()
                    test.p.keyboard.press('r')
                    test.p.locator('#desk[open]').wait_for()
                    test.tearDown()
                    success+=1
                except Exception as e:
                    result=type(e).__name__
                    print(e)
                    try:
                        test.p.screenshot(path=str(out/f'avvio-{i}.png'),timeout=4000)
                    except Exception:
                        pass
                finally:
                    test.doCleanups()
                w.writerow([i,result,round((time.monotonic()-start)*1000),len(test.errors)])
                f.flush()
                print(i,result,flush=True)
    finally:
        BrowserTests.tearDownClass()
    return success==20

if __name__=='__main__':
    sys.exit(0 if (avvii() if '--avvii' in sys.argv else suite()) else 1)
