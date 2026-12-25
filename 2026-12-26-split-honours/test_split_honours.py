"""Check the printed results, interpolated clocks and local browser controls."""
import unittest
from fractions import Fraction
from pathlib import Path

from playwright.sync_api import sync_playwright

PAGE = Path(__file__).with_name("index.html").resolve().as_uri()


def clock(elapsed, excess, weight):
    # Independent reference using the printed race times in days and seconds
    # and exact fractions. Round just once, to a whole second.
    days, hours, minutes, seconds = elapsed
    total = days * 86400 + hours * 3600 + minutes * 60 + seconds
    result = int(total * (1 + weight * excess / 1000) + Fraction(1, 2))
    return f"{result // 3600:02}:{result // 60 % 60:02}:{result % 60:02}"


class Race(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.pw = sync_playwright().start()
        cls.browser = cls.pw.chromium.launch()

    @classmethod
    def tearDownClass(cls):
        cls.browser.close()
        cls.pw.stop()

    def setUp(self):
        self.errors = []
        self.page = self.browser.new_page(reduced_motion="reduce", offline=True)
        self.page.on("pageerror", lambda error: self.errors.append(str(error)))
        self.page.goto(PAGE)
        self.page.evaluate("document.fonts.ready")

    def tearDown(self):
        self.page.close()
        self.assertEqual(self.errors, [])

    def test_finish_sheets(self):
        page = self.page
        for button, winner, values, gap in (
            ("irc", "river", ["×2.040", "108:14:33", "53rd", "×1.024", "97:56:09", "1st"], "10:18:24"),
            ("line", "comanche", ["×1.000", "53:03:36", "1st", "×1.000", "95:38:26", "41st"], "42:34:50"),
        ):
            page.click("#" + button)
            self.assertEqual(page.locator("td").all_text_contents(), values)
            self.assertEqual(page.get_attribute(".winner", "id"), winner)
            self.assertIn(gap, page.inner_text("#story"))
            self.assertEqual(page.get_attribute("#" + button, "aria-pressed"), "true")

    def test_all_slider_stops(self):
        actual = self.page.evaluate("""() => {
          const range = document.querySelector('input');
          const times = document.querySelectorAll('.time');
          const places = document.querySelectorAll('.rank');
          return Array.from({length: 1001}, (_,i) => {
            range.value = i;
            range.dispatchEvent(new Event('input'));
            return [times[0].textContent, times[1].textContent,
                    places[0].textContent, places[1].textContent];
          });
        }""")
        for i, (maxi, jpk, a, b) in enumerate(actual):
            # At the tick nearest the crossing, solve the equality exactly.
            p = Fraction(153290000, 191016*1040 - 344306*24) if i == 805 else Fraction(i, 1000)
            self.assertEqual(maxi, clock((2, 5, 3, 36), 1040, p), i)
            self.assertEqual(jpk, clock((3, 23, 38, 26), 24, p), i)
            if 0 < i < 1000:
                self.assertEqual((a, b), ("—", "—"), i)

    def test_exact_crossing_and_keyboard(self):
        page = self.page
        page.click("#tie")
        self.assertEqual(page.inner_text("#amount"), "80.51%")
        self.assertEqual(page.locator(".time").all_text_contents(), ["97:29:19"] * 2)
        self.assertTrue(page.is_visible(".plumb"))
        self.assertEqual(page.locator(".winner").count(), 0)
        for key, winner in [("ArrowLeft", "comanche"), ("ArrowRight", None),
                            ("ArrowRight", "river"), ("Home", "comanche"), ("End", "river")]:
            page.press("#weight", key)
            self.assertEqual(page.locator(".winner").evaluate_all("els => els[0]?.id || null"), winner)
        self.assertEqual(page.inner_text("#amount"), "100%")

    def test_interrupt_and_finish(self):
        page = self.page
        page.emulate_media(reduced_motion="no-preference")
        page.click("#irc")
        page.wait_for_function("document.querySelector('input').valueAsNumber > 40")
        page.click("#tie")
        page.wait_for_selector(".plumb", timeout=6000)
        self.assertEqual(page.inner_text("#amount"), "80.51%")
        page.click("#line")
        page.wait_for_selector('#line[aria-pressed="true"]', timeout=6000)
        self.assertEqual(page.inner_text("#river .rank"), "41st")

    def test_offline_layout_and_guide(self):
        page = self.page
        self.assertTrue(page.evaluate("[...document.images].every(img => img.naturalWidth > 0)"))
        self.assertTrue(page.evaluate("document.fonts.check('80px Instrument')"))
        for w, h in [(320, 568), (390, 844), (768, 1024), (1280, 800), (1920, 1080)]:
            page.set_viewport_size({"width": w, "height": h})
            for mode in ["line", "tie", "irc"]:
                page.click("#" + mode)
                self.assertLessEqual(page.evaluate("document.documentElement.scrollWidth"), w)
                self.assertTrue(page.evaluate("""[...document.querySelectorAll('td, th, .modes button')]
                  .every(cell => cell.scrollWidth <= cell.clientWidth+1)"""), (w, mode))
                gap = page.evaluate("""() => {
                  const bows = [...document.querySelectorAll('.boat')].map(b => {
                    const r = b.getBoundingClientRect();
                    return r.left + r.width * .9725;
                  });
                  return Math.round(bows[0] - bows[1]);
                }""")
                self.assertEqual((gap > 0) - (gap < 0), {"line": 1, "tie": 0, "irc": -1}[mode])
            page.click("#guide")
            self.assertTrue(page.get_by_role("dialog").is_visible())
            self.assertTrue(page.evaluate("document.querySelector('dialog').scrollWidth <= document.querySelector('dialog').clientWidth"))
            page.keyboard.press("Escape")
            self.assertFalse(page.is_visible("dialog"))


if __name__ == "__main__":
    unittest.main()
