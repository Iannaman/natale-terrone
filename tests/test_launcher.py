"""Regression tests for source ZIP and compiled kit; no third-party packages."""
import shutil
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
import zipfile

ROOT = Path(__file__).resolve().parents[1]
KIT = ROOT/'StageBrio-11.8-Beta1-Collaudo.zip'


class LauncherTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        subprocess.run([sys.executable, str(ROOT/'scripts/kit.py')], check=True)

    def setUp(self):
        self.temp = tempfile.TemporaryDirectory(prefix='StageBrio tests ')
        self.addCleanup(self.temp.cleanup)
        self.cloud = Path(self.temp.name)/'OneDrive - Test'
        self.cloud.mkdir()
        self.env = dict(os.environ, OneDrive=str(self.cloud), PYTHONUTF8='1')

    def test_report_matches_exact_plan(self):
        import json
        sys.path.insert(0,str(ROOT/'collaudo'))
        try:
            from rapporto import genera
            out=self.cloud
            (out/'esiti.json').write_text(json.dumps({'kit':'B11.8','version':'11.8-beta.1',
                'completo':True,'esiti':{'suite':'OK'}}),encoding='utf-8')
            plan=out/'piano-test.json'
            log=out/'suite.log'
            plan.write_text(json.dumps(['test_uno','test_due']),encoding='utf-8')
            line='test_uno (test_browser.BrowserTests.test_uno) ... ok\n'
            log.write_text(line+line.replace('uno','due'),encoding='utf-8')
            self.assertTrue(genera(out))
            with zipfile.ZipFile(out/'Diagnostica.zip') as archive:
                self.assertIn('piano-test.json',archive.namelist())
            for wrong in [line, line*2, line+line.replace('uno','altro'), line+line.replace('uno','due').replace('ok','FAIL')]:
                log.write_text(wrong,encoding='utf-8')
                self.assertFalse(genera(out))
            plan.unlink()
            self.assertFalse(genera(out))
        finally:
            sys.path.pop(0)

    def test_offline_report_includes_documented_tests(self):
        import json
        sys.path.insert(0,str(ROOT/'collaudo'))
        self.addCleanup(sys.path.pop,0)
        from rapporto import genera
        from verifica import suite

        class Documented(unittest.TestCase):
            def test_named(self):
                """Unittest normally writes this on a second line."""
                self.assertTrue(True)

        out=self.cloud
        (out/'esiti.json').write_text(json.dumps({'kit':'B11.8','version':'11.8-beta.1',
            'completo':True,'esiti':{'suite':'OK'}}),encoding='utf-8')
        with (out/'suite.log').open('w',encoding='utf-8') as stream:
            self.assertTrue(suite(out,Documented,stream=stream))
        self.assertTrue(genera(out))
        self.assertIn('1 / 1 riusciti',(out/'Rapporto.html').read_text(encoding='utf-8'))

    def test_retry_cannot_override_first_failure_or_leak_into_later_runs(self):
        import io, json
        sys.path.insert(0,str(ROOT/'collaudo'))
        try:
            from verifica import suite
        finally:
            sys.path.pop(0)

        class Transient(unittest.TestCase):
            tries=0
            def test_guest_sample(self):
                Transient.tries+=1
                self.assertGreater(Transient.tries,1)
            def test_unrelated(self):
                self.fail('Should be filtered out')

        for n in range(2):
            out=self.cloud/str(n)
            out.mkdir()
            Transient.tries=0
            self.assertFalse(suite(out,Transient,guest=True,stream=io.StringIO()))
            self.assertEqual(Transient.tries,2)
            self.assertEqual(json.loads((out/'piano-test.json').read_text()),['test_guest_sample'])
            self.assertEqual(json.loads((out/'replica.json').read_text()),{'test':['test_guest_sample'],'ok':True})
            self.assertEqual(json.loads((out/'anomalie.jsonl').read_text())['tentativo'],'prima')

    def test_beta_kit_scope_and_count(self):
        import ast, json, re
        with zipfile.ZipFile(KIT) as z:
            self.assertIsNone(z.testzip())
            self.assertFalse(any('pilot/' in path or path.endswith('voto.py') for path in z.namelist()))
            for name in ('qr_regia.py','telefono.html','telecomando.py','LIVE.cmd','arena.py','pubblico.py','pubblico.html','TELEFONO.cmd'):
                self.assertIn(name,z.namelist())
                self.assertNotIn('dist/'+name,z.namelist())
            self.assertFalse(any(name.lower().endswith(('.pem','.key','.pfx')) for name in z.namelist()))
            version=json.loads(z.read('dist/build-manifest.json'))['version']
            self.assertEqual(version,'11.8-beta.1')
            tree=ast.parse(z.read('tests/test_browser.py'))
            suite=next(n for n in tree.body if isinstance(n,ast.ClassDef) and n.name=='BrowserTests')
            groups={n.id for n in suite.bases if isinstance(n,ast.Name)}
            names=[n.name for n in suite.body if isinstance(n,ast.FunctionDef) and n.name.startswith('test_')]
            for filename in z.namelist():
                if not filename.startswith('tests/browser_'):
                    continue
                group=next(n for n in ast.parse(z.read(filename)).body if isinstance(n,ast.ClassDef))
                groups.remove(group.name)
                names.extend(n.name for n in group.body if isinstance(n,ast.FunctionDef) and n.name.startswith('test_'))
            self.assertFalse(groups)
            self.assertEqual(len(names),len(set(names)))
            self.assertTrue(any(name.startswith('test_p0_') for name in names))
            for path in ['AVVIA.cmd','LEGGIMI.txt']:
                counts=re.findall(r'(\d+) test\b',z.read(path).decode('utf-8-sig'))
                self.assertTrue(counts)
                self.assertEqual({int(x) for x in counts},{len(names)})

    def source(self):
        # Produce a true ZIP with the same nested layout as GitHub Download ZIP.
        dest = self.cloud/'Sorgenti città'
        with zipfile.ZipFile(Path(self.temp.name)/'source.zip', 'w') as archive:
            for path in ROOT.iterdir():
                if path.suffix in ('.html', '.js', '.css') and path.is_file():
                    archive.write(path, 'natale-terrone-develop/'+path.name)
            for name in ('assets', 'music', 'scripts', 'tests', 'collaudo'):
                for path in (ROOT/name).rglob('*'):
                    rel = path.relative_to(ROOT)
                    if path.is_file() and not any(part.startswith('.') or part in ('dist', 'Risultati', '__pycache__') for part in rel.parts) and path.name != 'Avvio.log':
                        archive.write(path, 'natale-terrone-develop/'+rel.as_posix())
        with zipfile.ZipFile(Path(self.temp.name)/'source.zip') as archive:
            archive.extractall(dest)
        return dest/'natale-terrone-develop'/'collaudo'

    def kit(self, cloud=True):
        dest = (self.cloud if cloud else Path(self.temp.name))/'Kit per città'
        with zipfile.ZipFile(KIT) as archive:
            archive.extractall(dest)
        return dest

    def run_preflight(self, folder, *, cmd=False, no_node=False):
        env = self.env.copy()
        if no_node:
            env['PATH'] = ''
        args = [sys.executable, str(folder/'prepara.py')]
        if cmd:
            # From a different working directory, like launching via Explorer.
            args = ['cmd.exe', '/d', '/c', 'call', str(folder/'DIAGNOSTICA.cmd')]
        result = subprocess.run(args, cwd=self.temp.name, env=env, text=True,
                                encoding='utf-8', errors='replace',
                                stdout=subprocess.PIPE, stderr=subprocess.STDOUT, timeout=180)
        return result

    def check_ok(self, result, mode):
        self.assertEqual(result.returncode, 0, result.stdout)
        self.assertIn('FORMATO: '+mode, result.stdout)
        self.assertIn('PREFLIGHT_OK', result.stdout)

    def test_source_zip_build_without_node(self):
        folder = self.source()
        self.assertFalse((folder/'dist').exists())
        self.check_ok(self.run_preflight(folder, no_node=True), 'SORGENTI')
        self.assertTrue((folder/'dist/sala.html').is_file())
        self.assertTrue((folder/'tests/test_browser.py').is_file())
        self.assertIn('ONEDRIVE', (folder/'Avvio.log').read_text(encoding="utf-8"))
        self.assertIn('sintassi JS demandata', (folder/'Avvio.log').read_text(encoding="utf-8"))

    def test_kit_space_unicode_no_build(self):
        folder = self.kit(False)
        result = self.run_preflight(folder, no_node=True)
        self.check_ok(result, 'KIT')
        self.assertNotIn('BUILD: generazione', result.stdout)

    def test_kit_onedrive(self):
        folder = self.kit()
        result = self.run_preflight(folder)
        self.check_ok(result, 'KIT')
        self.assertIn('ONEDRIVE', result.stdout)

    def test_missing_kit_file(self):
        folder = self.kit()
        (folder/'dist/mixer.js').unlink()
        result = self.run_preflight(folder)
        self.assertEqual(result.returncode, 2)
        self.assertIn('FILE_MANCANTE', result.stdout)
        self.assertIn('mixer.js', result.stdout)

    def test_corrupted_kit_file(self):
        folder = self.kit()
        (folder/'dist/app.js').write_text('corrupt')
        result = self.run_preflight(folder)
        self.assertEqual(result.returncode, 2)
        self.assertIn('FILE_ALTERATO', result.stdout)

    def test_missing_source_asset(self):
        folder = self.source()
        (folder.parent/'assets/albero.png').unlink()
        result = self.run_preflight(folder, no_node=True)
        self.assertEqual(result.returncode, 2)
        self.assertIn('BUILD_FALLITA', result.stdout)
        self.assertIn('assets/albero.png', result.stdout)
        self.assertFalse((folder/'dist').exists())

    def test_css_dependencies_and_cache_refresh(self):
        import re
        folder=self.source()
        css=folder.parent/'serate.css'
        css.write_text(css.read_text(encoding='utf-8')+'\n.missing{background:url(assets/absent.webp)}',encoding='utf-8')
        result=self.run_preflight(folder,no_node=True)
        self.assertIn('assets/absent.webp',result.stdout)
        self.assertEqual(result.returncode,2)
        self.assertFalse((folder/'dist').exists())
        shutil.copyfile(ROOT/'serate.css',css)
        def rebuild():
            self.check_ok(self.run_preflight(folder,no_node=True),'SORGENTI')
            page=(folder/'dist/index.html').read_text(encoding='utf-8')
            return re.search(r'serate[.]css[?]v=[^"]+amp;h=([a-f0-9]{12})',page)[1]
        old=rebuild()
        with css.open('a',encoding='utf-8') as f:
            f.write('\n/* changed */')
        self.assertNotEqual(old,rebuild())

    def test_rebuild_keeps_results(self):
        folder = self.source()
        self.check_ok(self.run_preflight(folder, no_node=True), 'SORGENTI')
        results = folder/'Risultati'
        results.mkdir()
        sentinel = results/'report.txt'
        sentinel.write_text('keep')
        self.check_ok(self.run_preflight(folder, no_node=True), 'SORGENTI')
        self.assertEqual(sentinel.read_text(), 'keep')

    def test_rebuild_refuses_to_delete_personal_files(self):
        folder = self.source()
        self.check_ok(self.run_preflight(folder, no_node=True), 'SORGENTI')
        personal = folder/'dist/immagini/personale.jpg'
        personal.write_bytes(b'personal')
        result = self.run_preflight(folder, no_node=True)
        self.assertEqual(result.returncode, 2)
        self.assertIn('BUILD_CON_FILE_PERSONALI', result.stdout)
        self.assertEqual(personal.read_bytes(), b'personal')

    @unittest.skipUnless(sys.platform == 'win32', 'Launcher CMD nativo solo Windows')
    def test_windows_cmd_source(self):
        folder = self.source()
        self.check_ok(self.run_preflight(folder, cmd=True), 'SORGENTI')

    @unittest.skipUnless(sys.platform == 'win32', 'Launcher CMD nativo solo Windows')
    def test_windows_cmd_kit(self):
        folder = self.kit()
        self.check_ok(self.run_preflight(folder, cmd=True), 'KIT')
        (folder/'dist/index.html').unlink()
        result = self.run_preflight(folder, cmd=True)
        self.assertEqual(result.returncode, 2, result.stdout)
        self.assertIn('FILE_MANCANTE', result.stdout)


if __name__ == '__main__':
    unittest.main()
