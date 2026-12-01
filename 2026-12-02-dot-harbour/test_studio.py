"""Browser checks for the sampler, three registered prints and offline PNG export."""
import base64
import struct
import unittest
from pathlib import Path

from playwright.sync_api import sync_playwright

PROJECT = Path(__file__).resolve().parent


class StudioTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.pw = sync_playwright().start()
        cls.browser = cls.pw.chromium.launch()

    @classmethod
    def tearDownClass(cls):
        cls.browser.close()
        cls.pw.stop()

    def setUp(self):
        self.ctx = self.browser.new_context(viewport={'width': 1280, 'height': 800}, has_touch=True)
        self.addCleanup(self.ctx.close)
        self.page = self.ctx.new_page()
        self.errors = []
        self.page.on('pageerror', lambda error: self.errors.append(str(error)))
        self.ctx.set_offline(True)
        self.page.goto((PROJECT / 'index.html').as_uri())
        self.page.evaluate('document.fonts.ready')
        self.page.wait_for_function("document.querySelector('#average').textContent.startsWith('#')")

    def tearDown(self):
        self.assertEqual(self.errors, [])

    def check_readout(self):
        # Independently sample the actual print using only the visible ring geometry.
        expected = self.page.evaluate("""() => {
          const canvas = document.querySelector('#painting');
          const marker = document.querySelector('#target').style;
          const x = canvas.width * parseFloat(marker.left) / 100;
          const y = canvas.height * parseFloat(marker.top) / 100;
          const r = canvas.width * parseFloat(marker.width) / 200;
          const top = Math.floor(y - r), left = Math.floor(x - r);
          const n = Math.ceil(2 * r) + 2;
          const pixels = canvas.getContext('2d').getImageData(left, top, n, n).data;
          const total = [0, 0, 0];
          let count = 0;
          for (let j = 0; j < n; j++) {
            for (let i = 0; i < n; i++) {
              if (Math.hypot(left+i+.5-x, top+j+.5-y) > r) continue;
              for (let c = 0; c < 3; c++) {
                const s = pixels[(j*n+i)*4+c] / 255;
                total[c] += s < .04045 ? s / 12.92 : ((s+.055)/1.055)**2.4;
              }
              count++;
            }
          }
          return total.map(s => s / count).map(s => Math.round(255 *
            (s < .0031308 ? s*12.92 : 1.055*s**(1/2.4)-.055)));
        }""")
        colour = self.page.locator('#average').inner_text()
        actual = list(bytes.fromhex(colour[1:]))
        # The DOM rounds CSS percentages before we read them back.
        self.assertTrue(all(abs(a-b) <= 1 for a, b in zip(actual, expected)), (actual, expected))

    def test_loupe_follows_pointer_arrows_zoom_and_edges(self):
        page = self.page
        target = page.locator('#target')
        page.select_option('#detail', 'sun')
        self.assertIn('Sun disc', page.locator('#lens').get_attribute('aria-label'))
        self.check_readout()
        small = target.bounding_box()['width']
        page.click('[data-power="4"]')
        self.assertAlmostEqual(target.bounding_box()['width'], small * 2, delta=.1)
        self.check_readout()
        art = page.locator('#painting')
        box = art.bounding_box()
        page.mouse.move(box['x'] + box['width']/2, box['y'] + box['height']/2)
        page.mouse.down()
        page.mouse.move(box['x'] - 20, box['y'] - 20, steps=4)
        page.mouse.up()
        page.wait_for_function("document.querySelector('#detail').value === 'free'")
        page.wait_for_function("parseFloat(document.querySelector('#target').style.left) < 10")
        ring = target.bounding_box()
        self.assertAlmostEqual(ring['x'], box['x'], delta=.1)
        self.assertAlmostEqual(ring['y'], box['y'], delta=.1)
        art.press('Shift+ArrowRight')
        art.press('ArrowDown')
        moved = target.bounding_box()
        self.assertGreater(moved['x'], ring['x'] + 10)
        self.assertGreater(moved['y'], ring['y'] + 1)
        self.check_readout()

    def test_same_marks_across_lights_and_clean_png(self):
        page = self.page

        def solid_pixels():
            return page.evaluate("""() => {
              const mode = document.querySelector('[data-light][aria-pressed=true]').dataset.light;
              const colours = Harbour.palettes[mode].map(p => parseInt(p[1].slice(1), 16));
              const canvas = document.querySelector('#painting');
              const pixels = canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data;
              const indices = [];
              for (let y = 7; y < canvas.height; y += 53)
                for (let x = 4; x < canvas.width; x += 49) {
                  const i = (y * canvas.width + x) * 4;
                  indices.push(colours.indexOf(pixels[i] * 65536 + pixels[i+1] * 256 + pixels[i+2]));
                }
              return indices;
            }""")

        dusk = solid_pixels()
        for light in ['noon', 'morning']:
            page.click('[data-light=' + light + ']')
            sample = solid_pixels()
            comparable = [(a,b) for a,b in zip(dusk,sample) if min(a,b) >= 0]
            self.assertGreater(len(comparable), 550)
            self.assertTrue(all(a == b for a,b in comparable))
            self.check_readout()
        page.click('[data-light=dusk]')
        self.assertEqual(dusk, solid_pixels())
        page.select_option('#detail', 'tower')
        with page.expect_download() as download:
            page.click('#save')
        saved = download.value
        self.assertEqual(saved.suggested_filename, 'dot-harbour-dusk.png')
        data = saved.path().read_bytes()
        self.assertEqual(data[:8], b'\x89PNG\r\n\x1a\n')
        self.assertEqual(struct.unpack('>II', data[16:24]), (2400, 1300))
        original = page.locator('#painting').evaluate("c => c.toDataURL('image/png').split(',')[1]")
        self.assertEqual(data, base64.b64decode(original))

    def test_mobile_touch_and_notes_offline(self):
        page = self.page
        for w in [320, 390, 768]:
            page.set_viewport_size({'width': w, 'height': 820})
            page.evaluate('new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))')
            self.assertLessEqual(page.evaluate('document.documentElement.scrollWidth'), w)
            self.check_readout()
        page.set_viewport_size({'width': 390, 'height': 844})
        box = page.locator('#painting').bounding_box()
        page.touchscreen.tap(box['x'] + box['width']*375/1200, box['y'] + box['height']*163/650)
        page.wait_for_function("document.querySelector('#detail option:checked').textContent === 'Sun disc'")
        page.select_option('#detail', 'sail')
        self.assertIn('Linen', page.locator('#inks').inner_text())
        page.click('#open-notes')
        self.assertTrue(page.locator('#notes').is_visible())
        page.keyboard.press('Escape')
        self.assertFalse(page.locator('#notes').is_visible())
        self.assertTrue(page.locator('#open-notes').evaluate('b => b === document.activeElement'))


if __name__ == '__main__':
    unittest.main(verbosity=2)
