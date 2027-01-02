import contextlib
import io
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[2]))
import validate_static_export as v  # noqa: E402


class StaticExportTests(unittest.TestCase):
    def run_check(self, files, *extra):
        with tempfile.TemporaryDirectory() as tmp:
            for name, text in files.items():
                path = Path(tmp, name)
                path.parent.mkdir(parents=True, exist_ok=True)
                path.write_text(text, encoding="utf-8")
            output = io.StringIO()
            with contextlib.redirect_stdout(output), contextlib.redirect_stderr(output):
                code = v.main([str(Path(tmp, "out")), "--project", tmp, *extra])
            return code, output.getvalue()

    def test_valid_export_passes(self):
        code, _ = self.run_check({
            "capacitor.config.json": '{"webDir": "out"}',
            "out/index.html": '<a href="/about">a</a><a href="https://example.com">e</a><a href="#top">t</a>',
            "out/about.html": '<a href="/">home</a>',
        }, "--require-capacitor")
        self.assertEqual(code, 0)

    def test_broken_link_and_missing_asset(self):
        code, output = self.run_check({
            "out/index.html": '<a href="/nope">n</a><script src="/gone.js"></script>',
        })
        self.assertEqual(code, 1)
        self.assertIn("broken link: /nope", output)
        self.assertIn("missing asset: /gone.js", output)

    def test_oversized_script(self):
        code, output = self.run_check({"out/index.html": "", "out/big.js": "x" * 2048}, "--max-js-kb", "1")
        self.assertEqual(code, 1)
        self.assertIn("oversized: big.js", output)

    def test_capacitor_config_required(self):
        code, _ = self.run_check({"out/index.html": ""}, "--require-capacitor")
        self.assertEqual(code, 1)

    def test_missing_folder(self):
        code, _ = self.run_check({})
        self.assertEqual(code, 2)


if __name__ == "__main__":
    unittest.main()
