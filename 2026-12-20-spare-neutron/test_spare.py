"""Interaction checks with Python Playwright and Chromium."""
import unittest
from pathlib import Path

from playwright.sync_api import sync_playwright


class SpareNeutronTests(unittest.TestCase):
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

    def budget(self):
        return self.page.evaluate("reactor.budget()")

    def set(self, sel, value):
        self.page.fill(sel, str(value))
        self.page.dispatch_event(sel, "input")

    def test_budget_adds_up(self):
        b = self.budget()
        self.assertAlmostEqual(b["chain"] + b["bred"] + b["lost"] + b["leak"], b["eta"])
        self.assertAlmostEqual(b["spare"], 1.3)
        self.assertEqual(self.page.inner_text("#br"), "1.01")
        self.assertIn("Breeds", self.page.inner_text("#verdict"))
        rows = [int(self.page.inner_text(f"#n{k}")) for k in ("Chain", "Bred", "Lost", "Leak")]
        self.assertEqual(rows, [100, 101, 15, 14])

    def test_water_burns_and_pu_breeds(self):
        self.page.click("#thermal")
        self.assertLess(self.budget()["br"], 1)
        self.assertIn("Burns", self.page.inner_text("#verdict"))
        self.page.click('[data-preset="pu"]')
        self.assertGreater(self.budget()["br"], 1.3)
        self.assertEqual(self.page.get_attribute("#pu239", "class"), "on")
        self.assertEqual(self.page.input_value("#blanket"), "40")

    def test_blanket_and_steel(self):
        self.set("#blanket", 0)
        b = self.budget()
        self.assertAlmostEqual(b["bred"], 0)
        self.assertIn("only burns", self.page.inner_text("#verdict"))
        self.set("#blanket", 40)
        thick = self.budget()["br"]
        self.set("#steel", 30)
        self.assertAlmostEqual(thick - self.budget()["br"], .2, delta=.03)
        self.assertEqual(self.page.inner_text("#steelOut"), "30%")

    def test_simulation_matches_budget(self):
        made, burned = self.page.evaluate("""() => {
          for (let i = 0; i < 2000; i++) reactor.step(0.05);
          return [reactor.sim.made, reactor.sim.burned];
        }""")
        self.assertGreater(burned, 400)
        self.assertAlmostEqual(made / burned, self.budget()["br"], delta=.03)
        self.page.click("#fast")
        self.assertLessEqual(self.page.evaluate("reactor.sim.burned"), 8)  # counts restart

    def test_narrow_layout(self):
        self.page.set_viewport_size({"width": 360, "height": 740})
        self.page.wait_for_timeout(100)
        self.assertTrue(self.page.evaluate("document.documentElement.scrollWidth <= innerWidth"))


if __name__ == "__main__":
    unittest.main()
