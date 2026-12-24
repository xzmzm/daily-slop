"""Diffraction and interaction checks with Python Playwright, Chromium and numpy.

Run it all with `python3 test_eighteen_stars.py`, or one class at a time with
`python3 test_eighteen_stars.py OpticsTests`.
"""
import math
import unittest
from pathlib import Path

import numpy as np
from playwright.sync_api import sync_playwright

URL = Path(__file__).with_name("index.html").resolve().as_uri()
LAMBDA = 2.12e-6
ARCSEC = math.pi / 180 / 3600
FIELD = """([view, tilts, phases, moving, points]) => {
  const { re, im } = optics.field(view, tilts, phases, moving);
  return points.map(([x, y]) => [re[y * optics.W + x], im[y * optics.W + x]]);
}"""


def pupil(step):
    """The mirror drawn from scratch as a grid of samples: position and segment number of each."""
    flat, strut = 1.309, 0.1189
    first = [(0, 1.3235), (0, 2.634719), (1.142963, 1.97967)]
    centres = [complex(*c) * np.exp(-1j * n * math.pi / 3) for c in first for n in range(6)]
    axis = np.arange(-3.6, 3.6, step) + step / 2
    x, y = np.meshgrid(axis, axis)
    owner = np.full(x.shape, -1)
    for j, c in enumerate(centres):
        dx, dy = x - c.real, y - c.imag
        reach = np.max([abs(dx * math.cos(a) + dy * math.sin(a)) for a in np.radians([30, 90, 150])], axis=0)
        owner[reach <= flat / 2] = j
    shaded = np.zeros(x.shape, bool)
    for a in np.radians([90, -60, -120]):
        along, across = x * math.cos(a) + y * math.sin(a), -x * math.sin(a) + y * math.cos(a)
        shaded |= (along > 0) & (abs(across) < strut / 2)
    return x, y, owner, shaded, centres


class Base(unittest.TestCase):
    motion = "reduce"

    @classmethod
    def setUpClass(cls):
        cls.pw = sync_playwright().start()
        cls.browser = cls.pw.chromium.launch()

    @classmethod
    def tearDownClass(cls):
        cls.browser.close()
        cls.pw.stop()

    def setUp(self):
        self.page = self.browser.new_page(viewport={"width": 1440, "height": 900}, reduced_motion=self.motion)
        self.addCleanup(self.page.close)
        self.errors = []
        self.page.on("pageerror", lambda exc: self.errors.append(str(exc)))
        self.page.goto(URL)
        self.page.wait_for_function("document.querySelector('#status').textContent !== ''")

    def tearDown(self):
        self.assertEqual(self.errors, [])

    def ready(self):
        self.page.wait_for_function("!starsApp.state.busy")
        self.page.evaluate("new Promise(f => requestAnimationFrame(() => requestAnimationFrame(f)))")

    def click(self, selector):
        self.page.click(selector)
        self.ready()

    def middle(self, selector):
        box = self.page.locator(selector).bounding_box()
        return box["x"] + box["width"] / 2, box["y"] + box["height"] / 2

    def drag(self, start, dx, dy):
        self.page.mouse.move(*start)
        self.page.mouse.down()
        self.page.mouse.move(start[0] + dx / 2, start[1] + dy / 2, steps=3)
        self.page.mouse.move(start[0] + dx, start[1] + dy, steps=3)
        self.page.mouse.up()
        self.ready()

    def now(self):
        return self.page.evaluate("starsApp.now()")


class OpticsTests(Base):
    def compare(self, view, scale, struts, step, slack):
        rng = np.random.default_rng(12)
        x, y, owner, shaded, centres = pupil(step)
        lit = (owner >= 0) & ~shaded
        unit = 18 / lit.sum()                                        # the app counts in average mirrors
        keep = lit if struts else owner >= 0
        phases = rng.uniform(-math.pi, math.pi, 18)
        tilts = rng.integers(-60, 60, (18, 2)) if view == "wide" else np.zeros((18, 2))
        points = [(376, 256), *zip(rng.integers(150, 600, 40).tolist(), rng.integers(80, 430, 40).tolist())]
        got = self.page.evaluate(FIELD, [view, [{"x": int(a), "y": int(b)} for a, b in tilts], phases.tolist(), [3, 9], points])
        k = 2 * math.pi * scale * ARCSEC / LAMBDA
        c = np.array(centres)[owner]
        # A tipped mirror adds a slope to its part of the wave. Down the picture is −y on the mirror.
        slope = k * (tilts[owner, 0] * (x - c.real) - tilts[owner, 1] * (y - c.imag))
        light = np.where(keep, np.exp(1j * (phases[owner] + slope)), 0)
        px, py = np.array(points).T
        across = light @ np.exp(-1j * k * np.outer(x[0], px - 376))                 # one column per point
        waves = (across * np.exp(-1j * k * np.outer(y[:, 0], 256 - py))).sum(axis=0) * unit
        for wave, (re, im) in zip(waves, got):
            self.assertAlmostEqual(wave.real, re, delta=slack)
            self.assertAlmostEqual(wave.imag, im, delta=slack)

    def test_close_up_matches_a_sampled_mirror(self):
        self.compare("close", 0.005, True, 0.006, 0.03)

    def test_wide_view_matches_a_sampled_mirror(self):
        self.compare("wide", 0.025, False, 0.006, 0.04)

    def test_one_mirror_moving_gives_the_same_sum_as_starting_over(self):
        gap = self.page.evaluate("""() => {
          const still = optics.NAMES.map(() => ({ x: 0, y: 0 })), p = optics.NAMES.map((_, j) => j * 1.7), all = p.map((_, j) => j);
          optics.field('close', still, p, [4]); p[4] = 2.2;
          const a = Float32Array.from(optics.field('close', still, p, [4]).re), b = optics.field('close', still, p, all).re;
          return a.reduce((m, v, i) => Math.max(m, Math.abs(v - b[i])), 0);
        }""")
        self.assertLess(gap, 1e-4)
        drift = self.page.evaluate("""() => {              // pick 60 mirrors in turn, moving each, against a clean sum
          const still = optics.NAMES.map(() => ({ x: 0, y: 0 })), p = optics.NAMES.map((_, j) => j * 1.7), all = p.map((_, j) => j);
          let a;
          for (let n = 0; n < 60; n++) { const j = n * 7 % 18; optics.field('close', still, p, [j]); p[j] += .9; a = optics.field('close', still, p, [j]).re; }
          a = Float32Array.from(a);
          const b = optics.field('close', still, p, all).re;
          return a.reduce((m, v, i) => Math.max(m, Math.abs(v - b[i])), 0);
        }""")
        self.assertLess(drift, 1e-4)

    def test_levelling_moves_the_light_without_adding_any(self):
        total = """level => {
          const { state } = starsApp, p = state.height.map(h => level ? 0 : optics.phaseOf(h));
          const { re, im } = optics.field('close', state.tilt, p, []), i = 256 * optics.W + 376;
          return [re.reduce((s, v, k) => s + v * v + im[k] * im[k], 0), re[i] ** 2 + im[i] ** 2];
        }"""
        rough, flat = self.page.evaluate(total, False), self.page.evaluate(total, True)
        self.assertAlmostEqual(rough[0] / flat[0], 1, delta=.03)
        self.assertAlmostEqual(flat[1], 324, delta=.1)
        self.assertAlmostEqual(rough[1], self.now(), delta=.01)

    def test_mirror_layout(self):
        names, centres, weights = self.page.evaluate("[optics.NAMES, optics.CENTRES, optics.WEIGHTS]")
        at = dict(zip(names, centres))
        self.assertEqual(len(at), 18)
        self.assertAlmostEqual(sum(weights), 18, places=9)
        for name, (x, y) in {"A2": (1.146185, .66175), "B3": (2.281734, -1.317359), "C5": (-2.285926, 0)}.items():
            self.assertAlmostEqual(at[name][0], x, delta=.001)     # against STScI's published centres
            self.assertAlmostEqual(at[name][1], y, delta=.001)
        gaps = [math.dist(a, b) for i, a in enumerate(centres) for b in centres[:i]]
        self.assertGreater(min(gaps), 1.309)


class HandTests(Base):
    def test_click_names_a_dot_and_centre_brings_it_in(self):
        self.assertTrue(self.page.is_disabled("#one"))
        self.click("#m-B3")
        self.assertIn("B3", self.page.inner_text("#status"))
        self.assertEqual(self.page.text_content("#marks .tag"), "B3")
        self.click("#one")
        self.assertEqual(self.page.evaluate("starsApp.state.tilt[8]"), {"x": 0, "y": 0})
        self.assertIn("1 of 18", self.page.inner_text("#status"))

    def test_dragging_a_mirror_moves_its_dot_the_same_way(self):
        k = 720 / self.page.locator("#sky").bounding_box()["width"]
        before = self.page.evaluate("starsApp.state.tilt[2]")
        self.drag(self.middle("#m-A3"), 60, -30)
        after = self.page.evaluate("starsApp.state.tilt[2]")
        self.assertAlmostEqual(after["x"] - before["x"], 60 * k, delta=.01)
        self.assertAlmostEqual(after["y"] - before["y"], -30 * k, delta=.01)
        self.drag(self.middle("#m-A3"), (6 - after["x"]) / k, (5 - after["y"]) / k)     # near enough snaps in
        self.assertEqual(self.page.evaluate("starsApp.state.tilt[2]"), {"x": 0, "y": 0})

    def test_a_dot_can_be_dragged_in_the_picture(self):
        box = self.page.locator("#sky").bounding_box()
        k = box["width"] / 720
        t = self.page.evaluate("starsApp.state.tilt[11]")
        self.drag((box["x"] + (360 + t["x"]) * k, box["y"] + (240 + t["y"]) * k), -t["x"] * k, -t["y"] * k)
        self.assertEqual(self.page.evaluate("starsApp.state.tilt[11]"), {"x": 0, "y": 0})
        self.assertEqual(self.page.evaluate("starsApp.state.sel"), 11)

    def test_keyboard_only(self):
        self.page.focus("#m-C2")
        before = self.page.evaluate("starsApp.state.tilt[13]")
        self.page.keyboard.press("ArrowRight")
        self.page.keyboard.press("Shift+ArrowUp")
        self.ready()
        after = self.page.evaluate("starsApp.state.tilt[13]")
        self.assertEqual([after["x"] - before["x"], after["y"] - before["y"]], [8, -30])
        self.page.focus("#rest")
        self.page.keyboard.press("Enter")
        self.ready()
        self.assertEqual(self.page.evaluate("starsApp.state.stage"), "level")
        self.page.focus("#m-C2")
        self.page.keyboard.press("ArrowUp")
        self.page.keyboard.press("ArrowDown")
        self.ready()
        self.assertEqual(self.page.evaluate("starsApp.state.sel"), 13)

    def test_layout_fits(self):
        for width, height in ((1440, 900), (1280, 800), (900, 900), (390, 844)):
            self.page.set_viewport_size({"width": width, "height": height})
            self.assertLessEqual(self.page.evaluate("document.documentElement.scrollWidth"), width)
            sky = self.page.locator("#sky").bounding_box()
            self.assertAlmostEqual(sky["width"] / sky["height"], 1.5, delta=.01)


class LevelTests(Base):
    def test_every_height_is_tried_and_the_best_one_kept(self):
        self.click("#rest")
        for name in ("B3", "A1"):
            self.click("#m-" + name)
            self.click("#one")
            j, height, rivals = self.page.evaluate("""() => {
              const { state } = starsApp, j = state.sel, p = state.height.map(optics.phaseOf), all = [];
              for (let h = -530; h <= 530; h += 5) { const q = [...p]; q[j] = optics.phaseOf(h); all.push([optics.middle(q).size ** 2, h]); }
              return [j, state.height[j], all.sort((a, b) => b[0] - a[0])[0]];
            }""")
            self.assertAlmostEqual(height, rivals[1], delta=3)
            self.assertGreaterEqual(self.now(), rivals[0] - 1e-6)
            self.assertEqual(self.page.evaluate("starsApp.state.tried.size"), 106)

    def test_dragging_up_raises_a_mirror(self):
        self.click("#rest")
        before = self.page.evaluate("starsApp.state.height[3]")
        self.drag(self.middle("#m-A4"), 0, -20)
        change = (self.page.evaluate("starsApp.state.height[3]") - before) % 1060
        self.assertAlmostEqual(change, 80, delta=.01)

    def test_levelling_always_reaches_324(self):
        for _ in range(6):
            self.assertLess(self.now(), 27)
            self.click("#rest")
            self.click("#rest")
            self.assertGreater(self.now(), 323.9)
            self.assertLess(self.page.evaluate("starsApp.spread()"), 1)
            self.assertEqual(self.page.inner_text("#times"), "324×")
            self.assertIn("one mirror", self.page.inner_text("#status"))
            self.click("#again")
            self.assertEqual(self.page.evaluate("starsApp.state.stage"), "tip")

    def test_one_mirror_a_quarter_wave_out(self):
        self.click("#rest")
        self.click("#rest")
        self.page.evaluate("starsApp.state.height[0] += 530")
        self.click("#m-B2")
        weight = self.page.evaluate("optics.WEIGHTS[0]")
        self.assertAlmostEqual(self.now(), (18 - 2 * weight) ** 2, delta=.2)
        self.assertIn("A1 is out of step", self.page.inner_text("#status"))      # names the culprit, not the mirror picked

    def test_two_stars_part_only_once_level(self):
        dip = """() => {
          const c = document.querySelector('#photo').getContext('2d'), light = (x, y) => { const d = c.getImageData(x, y, 1, 1).data; return d[0] + d[1] + d[2]; };
          return [light(349, 245), light(360, 240), light(371, 235)];
        }"""
        self.click("#rest")
        self.click("#pair")
        self.assertIn("One star or two?", self.page.inner_text("#status"))
        self.click("#rest")
        left, gap, right = self.page.evaluate(dip)
        self.assertLess(gap, min(left, right) - 60)
        self.assertIn("two stars", self.page.inner_text("#status"))


class MotionTests(Base):
    motion = "no-preference"

    def test_the_whole_run_at_normal_speed(self):
        self.page.click("#rest")
        self.page.wait_for_function("starsApp.state.stage === 'level' && !starsApp.state.busy")
        self.page.click("#rest")
        self.page.wait_for_function("starsApp.now() > 323.9 && !starsApp.state.busy")

    def test_start_again_interrupts_anything(self):
        for wait in (300, 1500, 4300):
            self.page.click("#rest")
            self.page.wait_for_timeout(wait)
            self.page.click("#again")
            self.page.wait_for_timeout(150)
            self.assertEqual(self.page.evaluate("[starsApp.state.stage, starsApp.state.busy, starsApp.state.tilt.filter(t => !t.x && !t.y).length]"), ["tip", False, 0])


if __name__ == "__main__":
    unittest.main()
