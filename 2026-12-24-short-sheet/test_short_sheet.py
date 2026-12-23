"""Folding geometry and interaction checks with Python Playwright and Chromium."""
import math
import random
import unittest
from pathlib import Path

from playwright.sync_api import sync_playwright

URL = Path(__file__).with_name("index.html").resolve().as_uri()
STEPS = [0.1, 0.2, 0.33, 0.45, 0.55, 0.63, 0.7, 0.78, 0.85, 0.93, 1]
# Everything about one folded sheet, as plain numbers, so Python can check it by itself.
FOLDED = """([box, sheet, turn, style, swap, steps]) => {
  const parts = fold.pieces(box, sheet, {turn, style, swap}).filter(p => !p.spare), end = fold.phases(style, 1);
  return parts.map(p => ({uv: p.uv, layer: p.layer, plain: p.facesIn(end),
    at: steps.map(t => { const T = fold.phases(style, t); return p.uv.map(q => p.pos(...q, T)); })}));
}"""
COVER = """([box, sheet, turn, style, swap, points]) => {
  const paper = fold.onSheet(sheet, turn), lie = swap ? {a: box.b, b: box.a, h: box.h} : box;
  const cover = (style === 'corners' ? fold.cornersCover : fold.straightCover)(lie, swap ? (x, y) => paper(y, x) : paper);
  return points.map(([face, p, q]) => cover[face](p, q));
}"""


def inside(poly, p, slack=1e-9):
    turns = [(b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]) for a, b in zip(poly, poly[1:] + poly[:1])]
    return min(turns) >= -slack or max(turns) <= slack


def random_cases(seed, count):
    rng = random.Random(seed)
    for k in range(count):
        a, b, h = sorted((rng.uniform(5, 35), rng.uniform(5, 35), rng.uniform(2, 22)), reverse=True)
        side = math.sqrt(2) * ((a + b) / 2 + h)
        sheet = {"w": side * rng.uniform(.7, 1.4), "h": side * rng.uniform(.7, 1.4)}
        straight = k % 3 == 0
        yield {"a": a, "b": b, "h": h}, sheet, (90 * (k % 2) if straight else rng.uniform(0, 90)), "straight" if straight else "corners", k % 4 > 1


class ShortSheetTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.pw = sync_playwright().start()
        cls.browser = cls.pw.chromium.launch()

    @classmethod
    def tearDownClass(cls):
        cls.browser.close()
        cls.pw.stop()

    def setUp(self):
        self.page = self.browser.new_page(viewport={"width": 1440, "height": 900}, reduced_motion="reduce")
        self.addCleanup(self.page.close)
        self.errors = []
        self.page.on("pageerror", lambda exc: self.errors.append(str(exc)))
        self.page.goto(URL)

    def tearDown(self):
        self.assertEqual(self.errors, [])

    def click(self, selector):
        self.page.click(selector)
        self.page.wait_for_function("!sheetApp.state.busy")

    def text(self, selector):
        return self.page.inner_text(selector)

    # ---- geometry ----
    def test_paper_never_stretches_or_tears(self):
        for box, sheet, turn, style, swap in random_cases(5, 24):
            parts = self.page.evaluate(FOLDED, [box, sheet, turn, style, swap, STEPS])
            for part in parts:
                for shape in part["at"]:
                    for i in range(len(shape)):
                        for j in range(i):
                            self.assertAlmostEqual(math.dist(shape[i], shape[j]), math.dist(part["uv"][i], part["uv"][j]), places=9)
            # Wherever two pieces share a corner on the flat sheet they still share it once folded.
            seen = {}
            for part in parts:
                for i, uv in enumerate(part["uv"]):
                    key = (round(uv[0], 6), round(uv[1], 6))
                    track = [shape[i] for shape in part["at"]]
                    for p, q in zip(seen.setdefault(key, track), track):
                        self.assertLess(math.dist(p, q), 1e-6)

    def test_coverage_matches_the_outermost_folded_layer(self):
        rng = random.Random(9)
        checked = 0
        for box, sheet, turn, style, swap in random_cases(21, 30):
            parts = self.page.evaluate(FOLDED, [box, sheet, turn, style, swap, [1]])
            size = (box["b"], box["a"], box["h"]) if swap else (box["a"], box["b"], box["h"])
            faces = {"bottom": (2, 0, 0, 1), "top": (2, size[2], 0, 1), "back": (1, size[1] / 2, 0, 2),
                     "front": (1, -size[1] / 2, 0, 2), "right": (0, size[0] / 2, 1, 2), "left": (0, -size[0] / 2, 1, 2)}
            points, want = [], []
            for name, (axis, level, i, j) in faces.items():
                lying = []
                for part in parts:
                    shape = [(q[1], q[0], q[2]) if swap else tuple(q) for q in part["at"][0]]
                    if all(abs(q[axis] - level) < 1e-6 for q in shape):
                        lying.append((part["layer"], part["plain"], [(q[i], q[j]) for q in shape]))
                for _ in range(60):
                    p = [rng.uniform(0, size[2]) if k == 2 else rng.uniform(-.5, .5) * size[k] for k in (i, j)]
                    on = [(layer, plain) for layer, plain, poly in lying if inside(poly, p)]
                    points.append([name, *p])
                    want.append(0 if not on else 2 if max(on)[1] else 1)
            self.assertEqual(self.page.evaluate(COVER, [box, sheet, turn, style, swap, points]), want)
            checked += len(points)
        self.assertEqual(checked, 10800)

    def test_smallest_sheets(self):
        bare = "([box, sheet, turn]) => fold.wrap(box, sheet, turn, .5).bareArea"
        rng = random.Random(3)
        boxes = [(10, 10, 10), (24, 17, 4), (58, 8, 8)] + [sorted((rng.randint(4, 40), rng.randint(4, 40), rng.randint(2, 25)), reverse=True) for _ in range(12)]
        for a, b, h in boxes:
            box = {"a": a, "b": b, "h": h}
            need = self.page.evaluate("box => fold.needs(box)", box)
            self.assertAlmostEqual(need["turned"], math.sqrt(2) * ((a + b) / 2 + h))
            self.assertEqual(self.page.evaluate(bare, [box, {"w": need["turned"], "h": need["turned"]}, 45]), 0)
            self.assertGreater(self.page.evaluate(bare, [box, {"w": need["turned"] * .97, "h": need["turned"] * .97}, 45]), 0)
            for long, wide in need["straight"]:
                sheet = {"w": long, "h": wide}
                self.assertEqual(min(self.page.evaluate(bare, [box, sheet, t]) for t in (0, 90)), 0)
                self.assertGreaterEqual(need["turned"] ** 2, 2 * (a + h) * (b + h) - 1e-6)  # turning never needs less
        # The known answer for a cube: a square of side 2√2 edges.
        self.assertAlmostEqual(self.page.evaluate("fold.needs({a: 1, b: 1, h: 1}).turned"), 2 * math.sqrt(2))

    def test_what_works_for_each_present(self):
        got = self.page.evaluate("Object.fromEntries(sheetApp.PRESENTS.map(p => [p.id, sheetApp.runs(fold.sweep(p.box, p.sheet))]))")
        self.assertEqual(got["chocolates"], [[0, 1], [89, 90]])
        self.assertEqual(got["book"], [[41, 49]])
        self.assertEqual(got["umbrella"], [[44, 46]])
        self.assertEqual(got["train"], [[89, 90]])

    # ---- the page ----
    def test_wrapping_all_four(self):
        self.click("#fold")  # the chocolates start crooked
        self.assertIn("14.9% isn’t covered", self.text("#status"))
        self.click("[data-turn='0']")
        self.click("#fold")
        self.assertIn("Covered, at 0°. Three more", self.text("#status"))
        self.click("#p-book")
        self.click("#fold")
        self.assertIn("8.8% isn’t covered, mostly on top", self.text("#status"))
        self.assertEqual(self.text("#need"), "")
        self.click("[data-turn='45']")
        self.assertEqual(self.page.evaluate("sheetApp.state.t"), 0)
        self.click("#fold")
        self.assertIn("34.7 cm square", self.text("#need"))
        self.assertEqual(self.page.locator("#chart .try").count(), 2)
        for present, turn in (("umbrella", 45), ("train", 90)):
            self.click(f"#p-{present}")
            self.click(f"[data-turn='{turn}']")
            self.click("#fold")
        self.assertIn("That’s all four", self.text("#status"))
        self.assertEqual(self.page.locator(".present i").count(), 4)
        self.click("#fold")  # now says Unfold
        self.assertEqual(self.page.evaluate("[sheetApp.state.t, sheetApp.state.ribbon]"), [0, 0])

    def test_try_every_angle(self):
        self.click("#p-book")
        self.click("#sweep")
        self.assertEqual(self.text("#status"), "This sheet covers the book from 41° to 49°.")
        self.assertEqual(self.page.input_value("#turn"), "45")
        box = self.page.locator("#chart").bounding_box()
        self.page.mouse.move(box["x"] + 60, box["y"] + 40)
        self.assertIn("not covered", self.page.text_content("#chart .tip"))

    def test_your_own_box(self):
        self.click("#p-own")
        for field, value in (("#ownA", "10"), ("#ownB", "4"), ("#ownH", "25"), ("#ownW", "31"), ("#ownK", "31")):
            self.page.fill(field, value)
        self.assertEqual(self.page.evaluate("sheetApp.state.now.box"), {"a": 25, "b": 10, "h": 4})
        self.assertIn("29 × 28 cm. At 45° it takes a 30.5 cm square", self.text("#need"))
        self.click("#sweep")
        self.assertIn("covers your present", self.text("#status"))
        self.page.fill("#ownW", "20")
        self.click("#sweep")
        self.assertIn("No angle covers your present", self.text("#status"))
        self.page.fill("#ownW", "")  # half-typed numbers are ignored
        self.assertEqual(self.page.evaluate("sheetApp.state.now.sheet.w"), 20)

    def test_drag_and_keyboard(self):
        stage = self.page.locator("#stage").bounding_box()
        x, y = stage["x"] + stage["width"] / 2, stage["y"] + stage["height"] / 2 - 8
        self.click("#p-book")
        self.page.mouse.move(x + 150, y)
        self.page.mouse.down()
        self.page.mouse.move(x + 110, y - 90, steps=8)
        self.page.mouse.up()
        turned = self.page.evaluate("sheetApp.state.turn")
        self.assertTrue(38 <= turned <= 48, turned)
        self.page.focus("#turn")
        self.page.keyboard.press("ArrowRight")
        self.assertEqual(self.page.evaluate("sheetApp.state.turn"), turned + 1)
        self.click("#fold")
        self.page.mouse.move(x, y)
        self.page.mouse.down()
        self.page.mouse.move(x + 100, y, steps=4)
        self.page.mouse.up()
        self.assertEqual(self.page.evaluate("[sheetApp.state.turn, sheetApp.state.spin]"), [turned + 1, 40])

    def test_animated_fold_and_interruption(self):
        self.page.emulate_media(reduced_motion="no-preference")
        self.page.click("#fold")
        self.page.wait_for_function("sheetApp.state.t > .2")
        self.assertEqual(self.text("#status"), "Folding round the chocolates…")
        self.page.click("#p-book")  # changing present drops the fold in progress
        self.assertEqual(self.page.evaluate("[sheetApp.state.t, sheetApp.state.now.id, sheetApp.PRESENTS[0].tries.length]"), [0, "book", 0])
        self.page.click("[data-turn='45']")
        self.page.click("#fold")
        self.page.wait_for_function("sheetApp.state.ribbon === 1")
        self.assertIn("Covered", self.text("#status"))

    def test_narrow_layout(self):
        self.page.set_viewport_size({"width": 360, "height": 740})
        self.click("#p-own")
        self.click("#sweep")
        self.click("#fold")
        self.assertTrue(self.page.evaluate("document.documentElement.scrollWidth <= innerWidth"))


if __name__ == "__main__":
    unittest.main()
