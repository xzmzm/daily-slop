"""Solver and interaction checks with Python Playwright and Chromium."""
import unittest
from functools import lru_cache
from itertools import permutations
from pathlib import Path

from playwright.sync_api import sync_playwright

MARKS = {"O": set(), "A": {"A"}, "B": {"B"}, "AB": {"A", "B"}}


def brute_force(pairs, limit, stranger):
    """Independent answer: try every ring and every chain, in Python."""
    n = len(pairs)

    def gives(i, j):
        return i != j and MARKS[pairs[i]["d"]] <= MARKS[pairs[j]["p"]] and i not in pairs[j]["block"]

    rings = {frozenset(c) for k in range(2, limit + 1) for c in permutations(range(n), k)
             if all(gives(c[x], c[(x + 1) % k]) for x in range(k))}

    @lru_cache(None)
    def pack(left):
        return max([0] + [len(r) + pack(left - r) for r in rings if r <= left])

    everyone = frozenset(range(n))
    top = pack(everyone)
    if stranger:
        stack = [(j,) for j in range(n) if "S" not in pairs[j]["block"]]
        while stack:
            chain = stack.pop()
            top = max(top, len(chain) + pack(everyone - set(chain)))
            stack += [chain + (j,) for j in range(n) if j not in chain and gives(chain[-1], j)]
    return top


class SwapRingTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.pw = sync_playwright().start()
        cls.browser = cls.pw.chromium.launch()

    @classmethod
    def tearDownClass(cls):
        cls.browser.close()
        cls.pw.stop()

    def setUp(self):
        self.page = self.browser.new_page(viewport={"width": 1440, "height": 900})
        self.addCleanup(self.page.close)
        self.errors = []
        self.page.on("pageerror", lambda exc: self.errors.append(str(exc)))
        self.page.goto(Path(__file__).with_name("index.html").resolve().as_uri())

    def tearDown(self):
        self.assertEqual(self.errors, [])

    def pick(self, *ids):
        for i in ids:
            self.page.click(f"#p{i}")

    def text(self, sel):
        return self.page.inner_text(sel)

    def test_easy_swap_gets_stuck_and_two_rings_reach_all(self):
        self.pick(3, 4, 3)
        self.assertEqual(self.text("#count"), "2")
        self.assertIn("Stuck. 4 still waiting", self.text("#status"))
        self.page.click("#clear")
        self.pick(0, 4, 5, 0)
        self.assertIn("Look for more", self.text("#status"))
        self.pick(1, 2, 3, 1)
        self.assertEqual(self.text("#count"), "6")
        self.assertIn("Everyone gets a kidney", self.text("#status"))
        self.assertEqual(self.page.locator("#plan li").count(), 2)
        self.pick(0)  # clicking a finished ring takes it apart again
        self.assertEqual(self.text("#count"), "3")

    def test_refusals_and_stepping_back(self):
        self.pick(1, 3)  # Marco is A, Mei is B
        self.assertIn("doesn’t match", self.text("#status"))
        self.pick(1)
        self.pick(3, 0)  # O fits by blood, but Ada has antibodies
        self.assertIn("antibodies", self.text("#status"))
        self.page.keyboard.press("Escape")
        self.assertEqual(self.page.evaluate("swap.state.path"), [])
        self.page.click("[data-limit='2']")
        self.pick(3, 5, 0)  # full at two pairs
        self.assertIn("already has 2 pairs", self.text("#status"))
        self.assertEqual(self.page.evaluate("swap.state.path"), [3, 5])

    def test_ten_pairs_targets(self):
        self.page.click("[data-pool=ten]")
        for limit, want in ((2, 4), (3, 7)):
            self.page.click(f"[data-limit='{limit}']")
            self.page.click("#solve")
            self.assertEqual(self.text("#count"), str(want))
        self.assertIn("All are type O", self.text("#status"))
        self.page.click("#stranger")
        self.assertEqual(self.text("#count"), "0")
        self.page.click("#solve")
        self.assertEqual(self.text("#count"), "9")
        self.assertIn("Chain of 2", self.text("#plan"))

    def test_building_a_chain_by_hand(self):
        self.page.click("[data-pool=ten]")
        self.page.click("#stranger")
        self.assertTrue(self.page.is_disabled("#end"))
        self.pick("S", 0, 3)
        self.page.click("#end")
        self.assertEqual(self.page.evaluate("swap.state.chain"), [0, 3])
        self.assertEqual(self.text("#count"), "2")

    def test_solver_matches_brute_force_and_plans_are_legal(self):
        cases = self.page.evaluate("""() => {
          let s = 11;
          const rnd = () => (s = s * 16807 % 2147483647) / 2147483647;
          return Array.from({length: 120}, (_, k) => {
            const pairs = swap.draw(4 + k % 4, rnd), limit = 2 + k % 2, stranger = k % 3 === 0;
            return {pairs, limit, stranger, got: swap.best(pairs, limit, stranger)};
          });
        }""")
        for c in cases:
            got, pairs = c["got"], c["pairs"]
            self.assertEqual(got["count"], brute_force(pairs, c["limit"], c["stranger"]))
            members = sum(got["rings"], []) + got["chain"]
            self.assertEqual(len(members), len(set(members)))
            self.assertEqual(len(members), got["count"])
            steps = [(r[k], r[(k + 1) % len(r)]) for r in got["rings"] for k in range(len(r))]
            steps += list(zip(got["chain"], got["chain"][1:]))
            for i, j in steps:
                self.assertTrue(MARKS[pairs[i]["d"]] <= MARKS[pairs[j]["p"]] and i not in pairs[j]["block"])
            for i, q in enumerate(pairs):  # nobody in the pool could just give to their own partner
                self.assertFalse(MARKS[q["d"]] <= MARKS[q["p"]] and i not in q["block"])

    def test_kidneys_arrive(self):
        self.pick(3, 4, 3)
        self.page.wait_for_selector("#moving g", state="attached")
        self.page.wait_for_function("!swap.state.moving")
        self.assertEqual(self.page.locator("#p3 .slot").count(), 0)
        self.assertEqual(self.page.locator("#p3 .t-B").count(), 1)  # Mei now has Lena's kidney
        self.assertEqual(self.page.locator("#p3 .gone").count(), 1)

    def test_keyboard_new_pool_and_narrow_layout(self):
        self.page.focus("#p3")
        self.page.keyboard.press("Enter")
        self.assertEqual(self.page.evaluate("swap.state.path"), [3])
        self.assertEqual(self.page.evaluate("document.activeElement.id"), "p3")
        self.page.set_viewport_size({"width": 360, "height": 740})
        for _ in range(5):
            self.page.click("#shuffle")
            self.page.click("#solve")
            self.assertEqual(self.text("#count"), str(self.page.evaluate("swap.state.target.count")))
        self.assertTrue(self.page.evaluate("document.documentElement.scrollWidth <= innerWidth"))


if __name__ == "__main__":
    unittest.main()
