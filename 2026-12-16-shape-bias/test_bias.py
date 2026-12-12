"""Interaction checks with Python Playwright and Chromium."""
import unittest
from pathlib import Path
from itertools import permutations
from xml.etree import ElementTree

from playwright.sync_api import sync_playwright


class BiasTests(unittest.TestCase):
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

    def test_narrow_layout(self):
        self.page.set_viewport_size({"width": 320, "height": 720})
        self.assertTrue(self.page.evaluate("document.documentElement.scrollWidth <= innerWidth"))

    def selected(self):
        return self.page.locator(".choice [aria-pressed=true]").evaluate_all(
            "buttons => buttons.map(b => Number(b.dataset.ink))")

    def test_all_palettes_and_comparison(self):
        page = self.page
        for palette in permutations(range(3)):
            for i, ink in enumerate(palette):
                page.click(f'[data-shape="{i}"][data-ink="{ink}"]')
            self.assertEqual(self.selected(), list(palette))
            page.click("#compare")
            self.assertEqual(self.selected(), [0, 1, 2])
            self.assertIn(f"{sum(i == ink for i, ink in enumerate(palette))} of 3", page.inner_text("#note"))
            page.click("#compare")
            self.assertEqual(self.selected(), list(palette))

    def test_layout_wrap_and_vector_download(self):
        page = self.page
        page.click("#prev")
        self.assertEqual(page.inner_text("#edition"), "03 / 03")
        with page.expect_download() as svg:
            page.click("#save")
        self.assertEqual(svg.value.suggested_filename, "shape-bias-03.svg")
        root = ElementTree.parse(svg.value.path()).getroot()
        self.assertEqual(root.get("viewBox"), "0 0 760 950")
        self.assertEqual(root.find("{*}title").text, "Red triangle, Blue square, Yellow circle")
        page.click("#next")
        self.assertEqual(page.inner_text("#edition"), "01 / 03")
        self.assertEqual(self.selected(), [1, 2, 0])


if __name__ == "__main__":
    unittest.main()
