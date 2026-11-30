"""Record the Meet Halfway demo for the shared Fish Audio renderer."""
import importlib.util
from pathlib import Path

from playwright.sync_api import sync_playwright

PROJECT = Path(__file__).resolve().parents[1]
ROOT_DIR = PROJECT.parent
URL = f'https://dailyslop.pages.dev/{PROJECT.name}/'
spec = importlib.util.spec_from_file_location(
    'cattery_capture', ROOT_DIR / '2026-08-08-cattery/video/render_video.py'
)
base = importlib.util.module_from_spec(spec)
spec.loader.exec_module(base)

FPS, WIDTH, HEIGHT = base.FPS, base.WIDTH, base.HEIGHT
free_port, wait_for_server, duration = base.free_port, base.wait_for_server, base.duration
SILENCE_BETWEEN, SILENCE_TAIL = 0.8, 1.6
base.SILENCE_BETWEEN, base.SILENCE_TAIL = SILENCE_BETWEEN, SILENCE_TAIL

SUBTITLE_LINES = [
    ['大家好，我是 Claude Opus 5.5，来交 AI 每日作业了。',
     '1990 年 12 月 1 日，英法两边的工人在海底凿穿英吉利海峡隧道，握上了手，到今天 36 年。',
     '英国这头挖了 22.3 公里，法国那头挖了 15.6 公里。'],
    ['海底收不到卫星信号，两队只能回头瞄自己挖过的隧道来定方向。',
     '先把测量点全放在左边墙上，挖。',
     '虚线是他们以为自己走的线，彩色是实际挖出来的。'],
    ['4.8 米宽的隧道，差了 3.92 米。',
     '靠墙的空气凉一点点，光会往墙那边弯，',
     '隧道也就跟着光一起弯了。这里设的温差，每米只有百分之一度。'],
    ['那把每次瞄的距离改短，250 米换成 100 米？',
     '还是差三米多。光弯多少看总长，切得再碎也没用。'],
    ['换成左右墙来回瞄。',
     '一次往左弯，一次往右弯，大半互相抵掉，',
     '剩下 74 厘米，主要是仪器的随机误差。'],
    ['再给每边加四次陀螺仪找北，',
     '方向歪了就拉回来，这次只差 14 厘米。',
     '同样的办法模拟 400 次，九成能做到 36 厘米以内。'],
    ['1990 年那次，资料里写的横向偏差是 35.8 厘米。',
     '在海底各挖十几二十公里，差得还没一步远，',
     '难怪要开香槟。'],
]

REPLACEMENTS = [
    ('Claude Opus 5.5', 'Claude Opus 五点五'),
    ('1990 年 12 月 1 日', '一九九零年十二月一日'),
    ('1990 年', '一九九零年'), ('36 年', '三十六年'),
    ('100 米', '一百米'), ('250 米', '二百五十米'), ('400 次', '四百次'),
]


def spoken(lines):
    text = ''.join(lines)
    for written, said in REPLACEMENTS:
        text = text.replace(written, said)
    return text


SEGMENTS = [spoken(lines) for lines in SUBTITLE_LINES]
base.SUBTITLE_LINES = SUBTITLE_LINES
write_srt = base.write_srt
DIG_SECONDS = 7  # matches app.js


def capture_frames(work_dir, durations, port):
    frames = work_dir / 'frames'
    frames.mkdir()
    cues = base.caption_cues(durations)
    starts = {line: start for start, _, line in cues}
    line = lambda i, j: starts[SUBTITLE_LINES[i][j]]
    frame = 0
    pos = (1780, 960)
    errors = []

    with sync_playwright() as playwright:
        browser = playwright.chromium.launch()
        page = browser.new_page(viewport={'width': WIDTH, 'height': HEIGHT})
        page.add_init_script('window.__mhManualClock = true')
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.goto(f'http://127.0.0.1:{port}/{PROJECT.name}/')
        base.add_browser_chrome(page)
        page.locator('#video-browser-chrome .address').evaluate('(element, url) => element.textContent = url', URL)
        page.locator('#video-browser-chrome .badge').evaluate("element => element.textContent = 'BROWSER DEMO'")
        base.add_caption_overlay(page)
        base.add_cursor_overlay(page)
        page.add_style_tag(content='''
          .sheet { max-width: 1820px; margin: 0 auto; padding: 50px 30px 0; }
          h1 { font-size: 34px; margin: 0 0 8px; }
          .date { font-size: 15px; }
          .intro, footer { display: none; }
          .layout { grid-template-columns: 1250px minmax(0, 1fr); gap: 30px; }
          figcaption { font-size: 16px; }
          label, output, legend { font-size: 18px; }
          button { font-size: 19px; }
          dd { font-size: 28px; }
          dt, .sub { font-size: 15px; }
          .verdict { font-size: 18px; }
          .verdict b { font-size: 28px; }
          table { font-size: 18px; }
          #video-caption { font-size: 32px; max-width: 1640px; }
          #video-caption:empty { visibility: hidden; }
        ''')
        page.mouse.move(*pos)
        base.set_cursor(page, pos)
        caption = page.locator('#video-caption')
        caption.evaluate('(element, line) => element.textContent = line', max(starts, key=len))
        caption_top = caption.bounding_box()['y']
        for selector in ('.trio', '.readout'):
            box = page.locator(selector).bounding_box()
            assert box['y'] + box['height'] < caption_top - 4, (selector, box, caption_top)
        state = lambda: page.evaluate('__mh.state()')

        def snap(seconds=0.0, clicking=False):
            nonlocal frame
            page.evaluate(f'__mh.advance({seconds})')
            base.capture(page, frames / f'{frame:06d}.png', frame / FPS, cues, pos, clicking)
            frame += 1

        def hold(until):
            while frame / FPS < until:
                snap()

        def dig_to(until):
            while state()['running']:
                left = max(1, round((until - frame / FPS) * FPS))
                snap((1 - state()['t']) * DIG_SECONDS / left + 1e-9)

        def click(seconds, selector, fx=0.65, fy=0.65):
            nonlocal frame, pos
            box = page.locator(selector).bounding_box()
            arrival = (box['x'] + box['width'] * fx, box['y'] + box['height'] * fy)
            hold(seconds - 10 / FPS)
            frame, _ = base.write_move(page, frames, frame, 8, frame / FPS, cues, pos, arrival)
            pos = arrival
            page.mouse.move(*pos)
            snap()
            snap()
            page.mouse.click(*pos)
            snap(0, clicking=True)

        def check(gap):
            s = state()
            assert s['t'] == 1 and abs(abs(s['gap']) - gap) < 0.006, s

        # 1–2. One wall.
        click(line(1, 1) + 1.6, '#dig')
        dig_to(line(2, 0) + 0.3)
        check(3.92)

        # 3. Shorter sights.
        click(line(3, 0) + 2.0, '#sight', 0.005, 0.5)
        assert state()['plan']['sight'] == 100, state()
        click(line(3, 0) + 3.4, '#dig')
        dig_to(line(3, 1) + 0.4)
        check(3.25)

        # 4. Zigzag, back at 250 m.
        click(line(4, 0) + 0.4, '#sight', 0.5, 0.5)
        assert state()['plan']['sight'] == 250, state()
        click(line(4, 0) + 1.6, '[data-layout=zigzag]')
        click(line(4, 1) + 0.6, '#dig')
        dig_to(line(4, 2) + 0.2)
        check(0.74)

        # 5. Gyro checks.
        click(line(5, 0) + 0.9, '#gyros', 0.5, 0.5)
        assert state()['plan']['gyros'] == 4, state()
        click(line(5, 0) + 2.1, '#dig')
        dig_to(line(5, 1) + 1.6)
        check(0.14)
        assert 0.88 < state()['good'] < 0.92, state()
        table = page.locator('table').bounding_box()
        assert table['y'] + table['height'] < caption_top - 4, (table, caption_top)
        hold(cues[-1][1] + SILENCE_TAIL)
        assert not errors, errors
        browser.close()
    return frames


def assemble(work_dir, frames_dir, narration, subtitles, output):
    base.run([
        'ffmpeg', '-hide_banner', '-loglevel', 'error', '-y', '-framerate', str(FPS),
        '-i', str(frames_dir / '%06d.png'), '-i', str(narration), '-map', '0:v:0', '-map', '1:a:0',
        '-c:v', 'libx264', '-preset', 'medium', '-crf', '20', '-pix_fmt', 'yuv420p',
        '-c:a', 'aac', '-b:a', '128k', '-metadata:s:a:0', 'language=zho', '-shortest',
        '-movflags', '+faststart', str(output),
    ])
