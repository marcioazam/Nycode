"""Regression tests for Supertonic UnicodeProcessor handling of non-BMP characters."""

import json
import tempfile
import unittest
from pathlib import Path

from supertonic_helper import UnicodeProcessor


class UnicodeProcessorNonBmpTest(unittest.TestCase):
    def setUp(self) -> None:
        self._tmp = tempfile.TemporaryDirectory()
        indexer_path = Path(self._tmp.name) / "unicode_indexer.json"
        # Mirror the 65536-entry BMP lookup table used by Supertonic.
        indexer_path.write_text(json.dumps(list(range(65536))))
        self.processor = UnicodeProcessor(str(indexer_path))

    def tearDown(self) -> None:
        self._tmp.cleanup()

    def test_non_bmp_non_emoji_does_not_overflow_uint16(self) -> None:
        # U+10000 (Linear B Syllable B008 A) and U+1D11E (Musical Symbol G Clef) are non-emoji astral code points.
        text_ids, text_mask = self.processor(
            ["Hello \U00010000 world \U0001d11e"], ["en"]
        )
        self.assertEqual(text_ids.shape[0], 1)
        self.assertEqual(text_mask.shape[0], 1)
        self.assertEqual(
            self.processor._preprocess_text("Hello \U00010000 world", "en"),
            "<en>Hello world.</en>",
        )

    def test_emoji_filtering_remains_intact(self) -> None:
        # Both BMP emoji (U+2600) and astral emoji (U+1F600) are still stripped.
        processed = self.processor._preprocess_text("Hi \u2600 \U0001f600 there", "en")
        self.assertEqual(processed, "<en>Hi there.</en>")


if __name__ == "__main__":
    unittest.main()
