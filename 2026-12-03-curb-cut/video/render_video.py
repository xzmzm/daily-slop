"""Capture the Curb Cut walkthrough for the shared Fish Audio renderer."""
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
    ['2026 年 12 月 3 日是国际残疾人日。', '今天这张地图上，车站和图书馆隔着同一条街。'],
    ['直走只要 680 米，可是路上有高路缘，还有台阶。', '绕南边走，全程没有台阶，一共 1,056 米。'],
    ['先把车站这头的路缘放低。', '蓝线改走北边，近了 48 米。'],
    ['再给图书馆前的台阶加个坡道。', '现在蓝线从车站直通图书馆，680 米。'],
    ['刚才地图一寸也没缩小。', '只是这条街终于能从头走到尾了。'],
]
SEGMENTS = [
    ''.join(lines).replace('GPT-6.2 Sol', 'GPT 六点二 Sol')
    .replace('2026 年 12 月 3 日', '二零二六年十二月三日')
    .replace('1,056', '1056')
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
    cursor = (1470, 564)
    errors = []

    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        page = browser.new_page(viewport={'width': WIDTH, 'height': HEIGHT})
        page.on('pageerror', lambda error: errors.append(str(error)))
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
        map_box = page.locator('.map-panel').bounding_box()
        caption_top = caption.bounding_box()['y']
        assert map_box['y'] + map_box['height'] < caption_top, (map_box, caption_top)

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

        assert page.locator('#distance').inner_text() == '1,056'
        click_at(3, '#curb')
        assert page.locator('#distance').inner_text() == '1,008'
        click_at(4, '#steps')
        assert page.locator('#distance').inner_text() == '680'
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
