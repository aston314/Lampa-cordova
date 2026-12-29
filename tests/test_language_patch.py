import pathlib
import re
import sys
import unittest

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[1] / 'scripts'))
from language_patch import LANGUAGE_LOAD_PATTERN, embedded_language_replacement


class LanguagePatchTests(unittest.TestCase):
    def patch(self, source):
        return re.subn(LANGUAGE_LOAD_PATTERN, embedded_language_replacement('{"zh":{"hello":"你好"}}'), source)

    def test_legacy_loader(self):
        out, count = self.patch("if (['ru', 'en'].indexOf(code) >= 0) loadTask();else { fallback(); }")
        self.assertEqual(count, 1)
        self.assertEqual(out.count('loadTask();'), 2)
        self.assertIn('Lang.AddTranslation(code, embedded_langs[code])', out)
        self.assertIn('else { fallback(); }', out)

    def test_new_loader_preserves_developer(self):
        original = "if (['ru', 'en'].indexOf(code) >= 0) loadTask(developer);else { loadTask(developer); }"
        out, count = self.patch(original)
        self.assertEqual(count, 1)
        self.assertEqual(out.count('loadTask(developer);'), 3)
        self.assertNotIn('loadTask();', out)
        self.assertIn('Object.prototype.hasOwnProperty.call(embedded_langs, code)', out)

    def test_unknown_signature_fails_closed(self):
        original = "if (['ru', 'en'].indexOf(code) >= 0) loadTask(other);else { fallback(); }"
        self.assertEqual(self.patch(original), (original, 0))

    def test_duplicate_detectable(self):
        source = "if (['ru', 'en'].indexOf(code) >= 0) loadTask();else { fallback(); }"
        self.assertEqual(self.patch(source + source)[1], 2)


if __name__ == '__main__':
    unittest.main()
