"""Diagnostica del kit senza avviare un browser o accedere ai processi reali."""
import tempfile
import unittest
import zipfile
from pathlib import Path
from unittest.mock import Mock, patch

from collaudo import rapporto, risorse


def process(pid, *args, birth=10, rss=1048576):
    p = Mock(pid=pid)
    p.name.return_value = 'msedge.exe'
    p.cpu_times.return_value = Mock(user=1, system=0)
    p.create_time.return_value = birth
    p.memory_info.return_value = Mock(rss=rss)
    p.cmdline.return_value = ['/privato/browser', *args, '--user-data-dir=/segreto']
    return p


class MemoryTests(unittest.TestCase):
    def setUp(self):
        gpu = patch.object(risorse, 'GPU')
        gpu.start()
        self.addCleanup(gpu.stop)
        root = patch.object(risorse.psutil, 'Process')
        self.children = root.start().return_value.children
        self.addCleanup(root.stop)
        self.monitor = risorse.Monitor()

    def test_types_and_private_arguments(self):
        self.children.return_value = [
            process(12341), process(12342, '--type=renderer'), process(12343, '--type=gpu-process'),
            process(12344, '--type=utility', '--utility-sub-type=audio.mojom.AudioService'),
            process(12345, '--type=utility', '--utility-sub-type=segreto'),
            process(12346, '--type=segreto')]
        result = self.monitor.sample(99)
        self.assertEqual((result[5], result[7]), (6, 6))
        self.assertEqual(self.monitor.processes, [(i, name, 1048576) for i, name in enumerate(
            ('browser', 'renderer', 'gpu-process', 'audio', 'utility', 'unknown'), 1)])

    def test_unreadable_command_and_vanished_process(self):
        denied, gone, other = process(701), process(702), process(703)
        denied.cmdline.side_effect = risorse.psutil.AccessDenied(701)
        gone.memory_info.side_effect = risorse.psutil.NoSuchProcess(702)
        other.name.return_value = 'unrelated'
        self.children.return_value = [denied, gone, other]
        sample = self.monitor.sample(99)
        self.assertEqual((sample[5], sample[7]), (1, 1))
        self.assertEqual(self.monitor.processes, [(1, 'unknown', 1048576)])
        self.assertEqual(denied.memory_info.call_count, 1)
        other.cmdline.assert_not_called()

    def test_contiguous_identity_pid_reuse_and_empty_sample(self):
        for birth, expected in [(10, 1), (10, 1), (11, 2)]:
            self.children.return_value = [process(845, birth=birth)]
            self.monitor.sample(99)
            self.assertEqual(self.monitor.processes[0][0], expected)
        self.children.return_value = []
        self.assertEqual(self.monitor.sample(99)[5], '')
        self.assertEqual(self.monitor.processes, [])
        self.children.return_value = [process(845, birth=11)]
        self.monitor.sample(99)
        self.assertEqual(self.monitor.processes[0][0], 3)


class ReportTests(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.out = Path(tmp.name)
        (self.out/'esiti.json').write_text('{"completo":true,"esiti":{"serata":"OK"}}')
        (self.out/'sessione.json').write_text('{"completato":true,"video":1,"cicli":1}')
        (self.out/'risorse.csv').write_text(
            'timestamp,fase,processi_browser,rss_browser_mib\n0,serata,0,\n1,serata,2,1.1\n2,serata,1,1.0\n')
        self.detail = self.out/'processi.csv'
        self.data = ('timestamp,indice,tipo,rss_bytes\n1,1,renderer,566231\n'
                     '1,2,renderer,566231\n2,1,renderer,1048576\n')

    def test_legacy_and_grouped_report(self):
        self.assertTrue(rapporto.genera(self.out))
        self.detail.write_text(self.data)
        self.assertTrue(rapporto.genera(self.out))
        with zipfile.ZipFile(self.out/'Diagnostica.zip') as archive:
            self.assertEqual(archive.read('processi.csv').decode(), self.data)
            self.assertIn('renderer</td><td>2</td><td>2</td>', archive.read('Rapporto.html').decode())

    def test_incomplete_or_inconsistent_details_fail(self):
        for data in ['', self.data.replace('1048576', '123'), self.data.replace('1,2,', '1,1,'),
                     self.data.replace('2,1,renderer', '3,1,renderer'), self.data+'4,3,gpu-process,1000\n']:
            with self.subTest(data=data):
                self.detail.write_text(data)
                self.assertFalse(rapporto.genera(self.out))
