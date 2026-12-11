"""Run with python3 test_desk.py and Playwright Chromium installed."""
import unittest
from pathlib import Path

from playwright.sync_api import sync_playwright


class PerfDeskTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.playwright = sync_playwright().start()
        cls.browser = cls.playwright.chromium.launch()

    @classmethod
    def tearDownClass(cls):
        cls.browser.close()
        cls.playwright.stop()

    def setUp(self):
        self.page = self.browser.new_page()
        self.addCleanup(self.page.close)
        self.page.goto(Path(__file__).with_name("index.html").resolve().as_uri())

    def set_gauge(self, value):
        self.page.locator("#gauge").fill(str(value))

    def record(self):
        self.page.locator("#record").click()

    def test_wrong_reading_and_keyboard_limits(self):
        self.record()
        self.assertEqual(self.page.locator("#feedback").get_attribute("data-error"), "true")
        self.assertIn("Awaiting inspection", self.page.locator('[data-copy="A"]').inner_text())
        slider = self.page.locator("#gauge")
        slider.press("Home")
        self.assertTrue(self.page.locator("#less").is_disabled())
        slider.press("ArrowRight")
        self.assertEqual(self.page.locator("#reading").inner_text(), "10½")
        slider.press("End")
        self.assertTrue(self.page.locator("#more").is_disabled())

    def test_scale_matches_perforations_at_both_magnifications(self):
        for side, rate in (("top", 12), ("right", 13.5)):
            self.page.locator(f'[data-edge="{side}"]').click()
            self.set_gauge(rate)
            axis, other = ("cx", "cy") if side == "top" else ("cy", "cx")
            holes = self.page.locator(f'#punches circle[{other}="0"]').evaluate_all(
                "(els,attr) => els.map(el => Number(el.getAttribute(attr)))", axis)
            dots = self.page.locator("#dots circle").evaluate_all(
                "els => els.map(el => Number(el.getAttribute('cx')))")
            self.assertEqual(holes[0], 10)
            self.assertEqual(dots[0], 26)
            for pin, dot in enumerate(dots):
                self.assertAlmostEqual((holes[pin] - holes[0]) / 10, pin * 20 / rate)
                self.assertAlmostEqual((dot - dots[0]) / 17, pin * 20 / rate)
            self.assertEqual(self.page.locator("#fit").get_attribute("data-match"), "true")

    def test_partial_records_survive_switches_and_file_in_catalogue_order(self):
        page = self.page
        page.locator('[data-edge="right"]').click()
        self.set_gauge(13.5)
        self.record()
        page.locator('[data-copy="B"]').click()
        self.set_gauge(12)
        self.record()
        self.record()
        self.assertIn("First printing · 12 × 12", page.locator('[data-copy="B"]').inner_text())
        self.record()  # The next unfinished copy is A, with its right edge saved.
        self.assertIn("Right 13½", page.locator('[data-copy="A"]').inner_text())
        self.record()
        self.assertIn("Second printing · 12 × 13½", page.locator('[data-copy="A"]').inner_text())
        self.record()
        self.set_gauge(13.5)
        self.record()
        self.set_gauge(12)
        self.record()
        self.assertIn("Third printing · 13½ × 12", page.locator('[data-copy="C"]').inner_text())
        self.assertEqual(page.locator("#count").inner_text(), "3 of 3 filed")
        page.locator('[data-edge="top"]').click()
        self.assertEqual(page.locator("#gauge").input_value(), "13.5")
        self.assertTrue(page.locator("#gauge").is_disabled())
        self.record()
        self.assertEqual(page.locator("#count").inner_text(), "0 of 3 filed")
        self.assertEqual(page.locator("#gauge").input_value(), "11.5")
        self.assertEqual(page.locator(".tray-note").all_text_contents(), ["Awaiting inspection"] * 3)

    def test_narrow_layout_and_guide(self):
        self.page.set_viewport_size({"width": 320, "height": 700})
        self.assertTrue(self.page.evaluate("document.documentElement.scrollWidth <= innerWidth"))
        self.page.locator("#guide-open").click()
        self.assertTrue(self.page.locator("dialog").is_visible())
        self.page.keyboard.press("Escape")
        self.assertFalse(self.page.locator("dialog").is_visible())
        self.assertTrue(self.page.locator("#guide-open").evaluate("el => el === document.activeElement"))


if __name__ == "__main__":
    unittest.main()
