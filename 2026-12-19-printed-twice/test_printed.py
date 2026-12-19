"""Interaction checks with Python Playwright and Chromium."""
import unittest
from pathlib import Path

from playwright.sync_api import sync_playwright


class PrintedTwiceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.pw = sync_playwright().start()
        cls.browser = cls.pw.chromium.launch()

    @classmethod
    def tearDownClass(cls):
        cls.browser.close()
        cls.pw.stop()

    def setUp(self):
        self.page = self.browser.new_page(viewport={"width": 1400, "height": 900})
        self.addCleanup(self.page.close)
        self.errors = []
        self.page.on("pageerror", lambda exc: self.errors.append(str(exc)))
        self.page.goto(Path(__file__).with_name("index.html").resolve().as_uri())

    def tearDown(self):
        self.assertEqual(self.errors, [])

    def set(self, sel, value):
        self.page.fill(sel, str(value))
        self.page.dispatch_event(sel, "input")

    def halves_match(self):
        # Compare the upper and lower copy on the tape, pixel for pixel.
        return self.page.evaluate("""() => {
          const c = document.getElementById('tape'), d = devicePixelRatio;
          const x = c.getContext('2d'), w = c.width, top = 13 * d, h = 105 * d;
          const a = x.getImageData(0, top, w, h).data, b = x.getImageData(0, top + h, w, h).data;
          let ink = 0, diff = 0;
          for (let i = 0; i < a.length; i += 4) {
            const p = a[i] < 100, q = b[i] < 100;
            ink += p; diff += p !== q;
          }
          return [ink, diff];
        }""")

    def test_stream_shape(self):
        n = self.page.evaluate("hell.elements('HELL 1929').length")
        self.assertEqual(n, 9 * 49)
        self.assertEqual(self.page.evaluate("hell.clean('hé llo#1')"), "H LLO1")
        # 'L' column 1 is a full vertical bar; columns 0 and 6 are blank
        col = self.page.evaluate("hell.elements('L').slice(7, 14)")
        self.assertEqual(col, [True] * 7)
        self.assertFalse(any(self.page.evaluate("hell.elements('L')")[:7]))
        self.assertEqual(self.page.inner_text("#sent"), "9/9")

    def test_two_copies_identical_in_step(self):
        ink, diff = self.halves_match()
        self.assertGreater(ink, 1000)
        self.assertEqual(diff, 0)
        still = self.page.evaluate("document.getElementById('tape').toDataURL()")
        self.set("#err", 1)
        # Drift moves the text, but both turns of the helix still print the same thing.
        self.assertNotEqual(self.page.evaluate("document.getElementById('tape').toDataURL()"), still)
        self.assertEqual(self.halves_match()[1], 0)
        self.assertEqual(self.page.inner_text("#slant"), "-4.0°")
        self.assertIn("slow", self.page.inner_text("#note"))

    def test_phase_wraps_whole_columns(self):
        # Starting half a column late lifts every dot by half a line; dots that
        # pass the top wrap into the next column.
        before = self.page.evaluate("hell.place(3, 0, 0)")
        after = self.page.evaluate("hell.place(3, 0, 50)")
        self.assertEqual(before["col"], 0)
        self.assertAlmostEqual(after["v"], 3 / 7 + .5)
        self.set("#phase", 50)
        self.assertIn("read across the middle", self.page.inner_text("#note"))
        self.page.uncheck("#twin")
        self.assertIn("One turn only", self.page.inner_text("#note"))

    def test_sending_animates(self):
        page = self.page
        page.check("#fast")
        page.click('[data-msg="CQ CQ DE DL1HS"]')
        self.assertEqual(page.inner_text("#elements"), "0")
        page.wait_for_function("hell.state.sent > 49 && hell.state.sending")
        page.wait_for_function("!hell.state.sending", timeout=10000)
        self.assertEqual(page.inner_text("#sent"), "14/14")
        self.assertEqual(page.input_value("#msg"), "CQ CQ DE DL1HS")

    def test_narrow_layout(self):
        self.page.set_viewport_size({"width": 360, "height": 740})
        self.page.wait_for_timeout(100)
        self.assertTrue(self.page.evaluate("document.documentElement.scrollWidth <= innerWidth"))


if __name__ == "__main__":
    unittest.main()
