"""Interaction checks with Python Playwright and Chromium."""
import unittest
from pathlib import Path

from playwright.sync_api import sync_playwright


class StopsTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.pw = sync_playwright().start()
        cls.browser = cls.pw.chromium.launch()

    @classmethod
    def tearDownClass(cls):
        cls.browser.close()
        cls.pw.stop()

    def setUp(self):
        self.page = self.browser.new_page()
        self.addCleanup(self.page.close)
        self.errors = []
        self.page.on("pageerror", lambda exc: self.errors.append(str(exc)))
        self.page.goto(Path(__file__).with_name("index.html").resolve().as_uri())

    def tearDown(self):
        self.assertEqual(self.errors, [])

    def counts(self):
        return [int(self.page.inner_text(f"#{k}")) for k in ("letters", "joins", "pieces")]

    def test_presets(self):
        expected = {"سلام": ([4, 2, 2], ["سلا", "م"]), "كتاب": ([4, 2, 2], ["كتا", "ب"]),
                    "مدرسة": ([5, 2, 3], ["مد", "ر", "سة"]), "وردة": ([4, 0, 4], ["و", "ر", "د", "ة"]),
                    "دار": ([3, 0, 3], ["د", "ا", "ر"]), "زر": ([2, 0, 2], ["ز", "ر"])}
        for word, (counts, pieces) in expected.items():
            self.page.click(f'[data-word="{word}"]')
            self.assertEqual(self.counts(), counts, word)
            self.assertEqual(self.page.locator(".piece").all_inner_texts(), pieces, word)
            self.assertEqual(self.page.locator(".cards li").count(), counts[0])

    def test_forms_and_typing(self):
        page = self.page
        page.click("#clear")
        self.assertEqual(self.counts(), [0, 0, 0])
        for c in "بيت":
            page.click(f'[data-letter="{c}"]')
        self.assertEqual(page.locator(".cards .fm").all_inner_texts(), ["INITIAL", "MEDIAL", "FINAL"])
        self.assertEqual(self.counts(), [3, 2, 1])
        page.click('[data-letter="ء"]')
        page.click('[data-letter="ب"]')
        self.assertEqual(self.counts(), [5, 2, 3])
        page.click("#back")
        self.assertEqual(self.counts(), [4, 2, 2])
        self.assertEqual(page.locator(".keys .stop").count(), 8)

    def test_narrow_layout(self):
        self.page.set_viewport_size({"width": 340, "height": 720})
        self.assertTrue(self.page.evaluate("document.documentElement.scrollWidth <= innerWidth"))


if __name__ == "__main__":
    unittest.main()
