"""Interaction checks with Python Playwright and Chromium."""
import unittest
from pathlib import Path

from playwright.sync_api import sync_playwright


class WindTests(unittest.TestCase):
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

    def test_relative_displacement_and_camera(self):
        page = self.page
        page.click("#end")
        self.assertEqual(page.inner_text("#ground"), "120")
        self.assertEqual(page.inner_text("#air"), "540")
        for speed in [0, 20, 35, 45, 50]:
            page.fill("#wind", str(speed))
            for time in [0, 3.5, 12]:
                page.fill("#time", str(time))
                self.assertEqual(float(page.inner_text("#ground")), (45 - speed) * time)
                self.assertEqual(float(page.inner_text("#air")), 45 * time)
                for view, velocity in (("airView", 45), ("sandView", 45 - speed)):
                    page.locator("#" + view).evaluate("button => button.click()")
                    position = page.locator("#plane").evaluate(
                        "g => g.transform.baseVal.getItem(0).matrix.e")
                    self.assertAlmostEqual(position, 260 + velocity * time * 1.32, places=3)

    def test_presets_pause_and_replay(self):
        page = self.page
        page.click('[data-speed="45"]')
        page.click("#end")
        page.click("#play")
        page.click("#play")
        self.assertEqual(page.inner_text("#play"), "Play")
        self.assertLess(float(page.input_value("#time")), 12)
        self.assertEqual(page.inner_text("#ground"), "0")
        page.click("#end")
        page.click('[data-speed="0"]')
        self.assertEqual(page.inner_text("#ground"), "540")
        page.click('[data-speed="35"]')
        self.assertEqual(page.inner_text("#ground"), "120")


if __name__ == "__main__":
    unittest.main()
