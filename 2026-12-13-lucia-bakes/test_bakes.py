"""Interaction checks with Python Playwright and Chromium."""
import unittest
from pathlib import Path
import struct

from playwright.sync_api import sync_playwright


class BakesTests(unittest.TestCase):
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

    def test_tray_and_export(self):
        page = self.page
        self.assertTrue(page.locator("#save").is_disabled())
        for shape in ("Lucia", "Heart", "Coil", "Wave"):
            page.click("#" + shape)
            self.assertEqual(page.inner_text("#state"), "Fresh dough")
            page.click("#bake")
            self.assertEqual(page.inner_text("#state"), "Golden brown")
        self.assertTrue(page.locator("#bake").is_disabled())
        images = page.locator("#tray img").evaluate_all("imgs => imgs.map(img => img.src)")
        self.assertEqual(len(set(images)), 4)
        with page.expect_download() as export:
            page.click("#save")
        with export.value.path().open("rb") as png:
            self.assertEqual(png.read(8), b"\x89PNG\r\n\x1a\n")
            png.read(8)
            self.assertEqual(struct.unpack(">II", png.read(8)), (1440, 1440))
        page.click("#undo")
        self.assertFalse(page.locator("#bake").is_disabled())
        self.assertEqual(page.inner_text("#count"), "3 / 4")

    def test_freehand_and_thickness(self):
        page = self.page
        page.press("#width", "End")
        self.assertEqual(page.inner_text("#size"), "Plump")
        box = page.locator("canvas").bounding_box()
        x, y = box["x"] + box["width"] / 2, box["y"] + box["height"] / 2
        page.mouse.move(x - 90, y)
        page.mouse.down()
        page.mouse.move(x + 90, y, steps=10)
        page.mouse.up()
        self.assertEqual(page.locator(".shapes [aria-pressed=true]").count(), 0)
        self.assertTrue(page.evaluate("ctx.getImageData(400,400,1,1).data[3] === 255"))
        self.assertTrue(page.evaluate("ctx.getImageData(400,200,1,1).data[3] === 0"))
        page.click("#bake")
        self.assertEqual(page.locator("#tray img").count(), 1)


if __name__ == "__main__":
    unittest.main()
