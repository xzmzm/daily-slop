"""Interaction checks with Python Playwright and Chromium."""
import unittest
from pathlib import Path

from playwright.sync_api import sync_playwright


class WatchTests(unittest.TestCase):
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

    def test_undo_recomputes_peaks_across_visits(self):
        page = self.page
        page.click("#bird0")
        page.click("#bird4")
        page.click('[data-visit="1"]')
        page.click("#bird1")
        self.assertEqual(page.locator(".peak").all_text_contents(), ["2", "0", "0"])
        page.click('[data-visit="0"]')
        self.assertEqual(page.locator(".bird[aria-pressed=true]").count(), 2)
        page.press("#bird0", "Space")
        page.click("#bird4")
        self.assertEqual(page.locator(".peak").all_text_contents(), ["1", "0", "0"])
        self.assertTrue(page.locator("#next").is_disabled())

    def test_three_flocks_and_restart(self):
        page = self.page
        for counts in (["2", "1", "2"], ["1", "2", "1"], ["1", "1", "3"]):
            for bird in page.locator(".bird").all():
                bird.click()
            self.assertEqual(page.locator("#list .row span:nth-child(2)").all_text_contents(), counts)
            if page.inner_text("#next") == "Start again":
                break
            page.click("#next")
        self.assertEqual(page.locator(".peak").all_text_contents(), ["2", "2", "3"])
        self.assertIn("14 sightings, 7 birds", page.inner_text("#message"))
        page.click("#next")
        self.assertEqual(page.locator(".peak").all_text_contents(), ["0", "0", "0"])
        self.assertEqual(page.inner_text("#visit"), "VISIT 1 OF 3")


if __name__ == "__main__":
    unittest.main()
