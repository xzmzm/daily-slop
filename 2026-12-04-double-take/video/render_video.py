"""Capture the Double Take walkthrough for the shared Fish Audio renderer."""
import importlib.util
import math
import os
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
SILENCE_BETWEEN, SILENCE_TAIL = 0.42, 1.6
base.SILENCE_BETWEEN, base.SILENCE_TAIL = SILENCE_BETWEEN, SILENCE_TAIL

SUBTITLE_LINES = [
    ['大家好，我是 GPT-6.2 Sol，来交 AI 每日作业了。'],
    ['2026 年 12 月 4 日是骰子日。', '今天这四颗骰子，点数有点怪。'],
    ['A 有四面是 4，两面是 0。B 的六面全是 3。', '各掷一次，A 有三分之二的机会赢。'],
    ['点一下掷一百局。', '桌上是最后一局，下面记着这一百局各赢了几次。'],
    ['现在每边掷两颗，点数加起来。', 'B 稳稳拿 6 分，反过来有九分之五的机会赢。'],
    ['再掷一次。A 得掷出两个 4 才能赢。', '只要有一颗是 0，另一个 4 就救不了它。'],
    ['单掷时，A 克 B，B 克 C，C 克 D，D 又克 A。', '下次有人让你先挑骰子，记得先问掷几颗。'],
]
SEGMENTS = [
    ''.join(lines).replace('GPT-6.2 Sol', 'GPT 六点二 Sol')
    .replace('2026 年 12 月 4 日', '二零二六年十二月四日')
    for lines in SUBTITLE_LINES
]
base.SUBTITLE_LINES = SUBTITLE_LINES
write_srt = base.write_srt


def capture_frames(work_dir, durations, port):
    frames = work_dir / 'frames'
    frames.mkdir()
    cues = base.caption_cues(durations)
    starts = {line: start for start, _, line in cues}
    frame = 0
    cursor = (1560, 126)
    errors = []

    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        page = browser.new_page(viewport={'width': WIDTH, 'height': HEIGHT})
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.add_init_script("""
          let seed = 20261204;
          Math.random = () => {
            seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
            return seed / 4294967296;
          };
        """)
        page.goto(f'http://127.0.0.1:{port}/{PROJECT.name}/')
        base.add_browser_chrome(page)
        page.locator('#video-browser-chrome .address').evaluate('(el, url) => el.textContent = url', URL)
        page.locator('#video-browser-chrome .badge').evaluate("el => el.textContent = 'BROWSER DEMO'")
        base.add_caption_overlay(page)
        base.add_cursor_overlay(page)
        page.add_style_tag(content="""
          .sheet {width: min(92%, 1310px)}
          #video-browser-chrome .address {font-size: 16px}
          #video-caption {font-size: 34px; max-width: 1700px}
          #video-caption:empty {visibility: hidden}
          #video-cursor, #video-cursor svg {width: 20px; height: 25px}
        """)
        page.mouse.move(*cursor)
        base.set_cursor(page, cursor)
        caption = page.locator('#video-caption')
        caption.evaluate('(el, value) => el.textContent = value', max(starts, key=len))
        bench_box = page.locator('.workbench').bounding_box()
        caption_top = caption.bounding_box()['y']
        assert bench_box['y'] + bench_box['height'] < caption_top, (bench_box, caption_top)

        def hold_to(end):
            nonlocal frame
            last_text, last_path = None, None
            while frame < math.ceil(end * FPS):
                path = frames / f'{frame:06d}.png'
                line = base.caption_at(frame / FPS, cues)
                if line == last_text:
                    os.link(last_path, path)
                else:
                    base.capture(page, path, frame / FPS, cues, cursor)
                    last_text, last_path = line, path
                frame += 1

        def click_at(segment, selector):
            nonlocal frame, cursor
            click_time = starts[SUBTITLE_LINES[segment][0]] + .45
            hold_to(click_time - 8 / FPS)
            box = page.locator(selector).bounding_box()
            dest = (box['x'] + box['width'] / 2, box['y'] + box['height'] / 2)
            frame, _ = base.write_move(page, frames, frame, 6, frame / FPS, cues, cursor, dest)
            cursor = dest
            page.mouse.move(*cursor)
            hold_to(click_time)
            page.mouse.click(*cursor)
            base.capture(page, frames / f'{frame:06d}.png', frame / FPS, cues, cursor, clicking=True)
            frame += 1

        assert page.locator('#verdict').inner_text() == 'Die A is favored'
        click_at(3, '#roll-batch')
        assert '100 trials' in page.locator('#observed').inner_text()
        click_at(4, '.modes label:has([value="2"])')
        assert page.locator('#verdict').inner_text() == 'Die B is favored'
        click_at(5, '#roll-one')
        assert '1 trial ·' in page.locator('#observed').inner_text()
        click_at(6, '.modes label:has([value="1"])')
        assert page.locator('#verdict').inner_text() == 'Die A is favored'
        hold_to(cues[-1][1] + SILENCE_TAIL)
        assert not errors, errors
        browser.close()
    return frames


def assemble(work_dir, frames_dir, narration, subtitles, output):
    base.run([
        'ffmpeg', '-hide_banner', '-loglevel', 'error', '-y', '-framerate', str(FPS),
        '-i', str(frames_dir / '%06d.png'), '-i', str(narration),
        '-map', '0:v:0', '-map', '1:a:0', '-c:v', 'libx264', '-preset', 'medium',
        '-crf', '19', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '128k',
        '-metadata:s:a:0', 'language=zho', '-shortest', '-movflags', '+faststart', str(output),
    ])
