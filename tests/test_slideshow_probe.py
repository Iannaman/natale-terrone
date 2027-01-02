"""Contratti del confronto Slideshow, indipendenti da webcam e browser."""
import unittest
from unittest.mock import MagicMock

import slideshow_probe as probe


class SlideshowProbeTests(unittest.TestCase):
    def samples(self, video):
        for cycle in (1, 2):
            for phase in ('prima', 'salvato', 'fine'):
                for offset in (0, 1, 2):
                    yield dict(ciclo=cycle, fase=phase, Nodes=7000+160*(cycle-(phase=='prima'))*video+offset,
                               collegati=5000+offset, JSHeapUsedSize=1048576, JSHeapTotalSize=2097152,
                               Documents=6, JSEventListeners=581, rss_bytes=1000000, renderer_bytes=800000,
                               video_dom=0, scaricati=(cycle-(phase=='prima'))*video)

    def test_growth_uses_medians_within_each_cycle(self):
        for video in (False, True):
            rows=list(self.samples(video))
            rows[-1]['Nodes']+=5000
            delta=probe.summarize(rows, video, 2)
            self.assertEqual(delta['Nodes'], 160*video)
            self.assertEqual(delta['collegati'], 0)

    def test_missing_phase_or_counter_cannot_pass(self):
        for key, value in [('Nodes', ''), ('fase', 'salvato'), ('renderer_bytes', 0),
                           ('collegati', 0), ('JSHeapTotalSize', 10), ('ciclo', 1)]:
            with self.subTest(key=key):
                rows=list(self.samples(True))
                rows[-1][key]=value
                with self.assertRaises(ValueError):
                    probe.summarize(rows, True, 2)
        with self.assertRaises(ValueError):
            probe.summarize(list(self.samples(False))[:-1], False, 2)

    def test_missing_or_unexpected_download_fails(self):
        for video in (True, False):
            with self.assertRaises(ValueError):
                probe.summarize(list(self.samples(not video)), video, 2)

    def test_capture_requires_nonempty_download(self):
        page=MagicMock()
        clip=page.expect_download.return_value.__enter__.return_value.value
        clip.path.return_value.stat.return_value.st_size=0
        with self.assertRaises(RuntimeError):
            probe.record(page)
        clip.delete.assert_not_called()


class CompositionTests(unittest.TestCase):
    def test_orders_keep_original_control_and_pair_only_recordings(self):
        for first, second in [('video', 'controllo'), ('logo', 'diretto')]:
            self.assertEqual(probe.ORDERS[first], (first, second))
            self.assertEqual(probe.ORDERS[second], (second, first))

    def test_each_recording_must_match_source_and_audio(self):
        for variant, direct, canvas in [('diretto', 3, 0), ('logo', 0, 3)]:
            counts = dict(dirette=direct, composte=canvas, audio=3, avvii=3)
            probe.check_source(variant, 3, counts)
            for field in counts:
                with self.subTest(variant=variant, field=field):
                    with self.assertRaises(ValueError):
                        probe.check_source(variant, 3, {**counts, field: counts[field]+1})
            with self.assertRaises(ValueError):
                probe.check_source(variant, 3, dict(counts, dirette=canvas, composte=direct))
            with self.assertRaises(ValueError):
                probe.check_source(variant, 3, dict(counts, audio=2))

    def test_final_video_requires_expected_mark_and_cleanup(self):
        for variant, expected in [('logo', True), ('diretto', False)]:
            helper = MagicMock()
            download = MagicMock()
            helper.has_logo.return_value = expected
            probe.check_output(helper, download, variant)
            helper.has_logo.assert_called_once_with(download, True)
            download.delete.assert_called_once()
            helper.has_logo.return_value = not expected
            with self.assertRaises(RuntimeError):
                probe.check_output(helper, download, variant)
            self.assertEqual(download.delete.call_count, 2)
