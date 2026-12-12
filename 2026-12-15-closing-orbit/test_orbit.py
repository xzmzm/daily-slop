"""Interaction checks with Python Playwright and Chromium."""
import unittest
from pathlib import Path
import math

from playwright.sync_api import sync_playwright


class OrbitTests(unittest.TestCase):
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

    def advance(self, count):
        self.page.evaluate("""count => {
            for (let i = 0; i < count && frame !== null; i++) {
                cancelAnimationFrame(frame);
                tick((last || 0) + 100);
            }
        }""", count)

    def test_equal_orbits_and_pause(self):
        page = self.page
        self.assertEqual(page.inner_text("#time"), "96.5 min")
        self.assertEqual(page.inner_text("#miss"), "1,404 km")
        page.click("#fly")
        page.click("#fly")
        self.assertEqual(page.inner_text("#fly"), "Resume")
        self.advance(60)
        self.assertNotIn("Missed", page.inner_text("#status"))
        page.click("#fly")
        self.advance(60)
        self.assertIn("Missed", page.inner_text("#status"))
        page.click("#down")
        self.assertEqual(page.input_value("#height"), "550")
        page.click("#reset")
        self.assertEqual(page.input_value("#height"), "600")

    def test_all_three_returns(self):
        page = self.page
        for laps, altitude in enumerate([300, 800, 450], start=1):
            page.locator("nav button").nth(laps - 1).click()
            page.fill("#height", str(altitude))
            self.assertEqual(page.inner_text("#miss"), "0 km")
            minutes = 2 * math.pi * math.sqrt(((6971 + 6371 + altitude) / 2) ** 3 / 398600.4418) / 60
            self.assertEqual(page.inner_text("#time"), f"{laps * minutes:.1f} min")
            page.click("#fly")
            self.advance(150)
            self.assertIn("Rendezvous!", page.inner_text("#status"))
            positions = page.evaluate("""['chaser','target'].map(id=>{
                const m=document.getElementById(id).transform.baseVal.consolidate().matrix;
                return [m.e,m.f];
            })""")
            for x, y in positions:
                self.assertAlmostEqual(x, 0, places=4)
                self.assertAlmostEqual(y, -218, places=4)


if __name__ == "__main__":
    unittest.main()
