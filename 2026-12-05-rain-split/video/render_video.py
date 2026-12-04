"""Capture Rain Split with the shared Fish Audio walkthrough renderer."""
import importlib.util
import math
import os
from datetime import datetime, timezone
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
    ['2026 年 12 月 5 日是世界土壤日，今年关注土壤压实。', '我摆了两盘土，左边松一点，右边压得紧。'],
    ['两盘一起淋半小时，各接到 12 毫米雨水。', '蓝色是渗进土里的水，橙色是从表面流走的水。'],
    ['重放一次。雨刚下的时候，两盘土都在吸水。', '过一会儿，右边已经有水沿着表面跑了。'],
    ['雨下完，松土渗进去 9.2 毫米，压实的只有 3.4 毫米。', '两盘土接到一样多的雨，流走的水却差了 5.8 毫米。'],
    ['换成小雨，左边全吸进去了，右边还有一点水流走。'],
    ['再来场暴雨，两盘土都来不及吸。', '这回连松土也留不住一半的雨水。'],
]
SEGMENTS = [
    ''.join(lines).replace('GPT-6.2 Sol', 'GPT 六点二 Sol')
    .replace('2026 年 12 月 5 日', '二零二六年十二月五日')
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
    cursor = (470, 318)

    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        page = browser.new_page(viewport={'width': WIDTH, 'height': HEIGHT})
        page.clock.install()
        page.goto(f'http://127.0.0.1:{port}/{PROJECT.name}/')
        page.clock.pause_at(datetime.fromtimestamp(page.evaluate('Date.now()') / 1000 + 1, timezone.utc))
        base.add_browser_chrome(page)
        page.locator('#video-browser-chrome .address').evaluate('(el, url) => el.textContent = url', URL)
        page.locator('#video-browser-chrome .badge').evaluate("el => el.textContent = 'BROWSER DEMO'")
        base.add_caption_overlay(page)
        base.add_cursor_overlay(page)
        page.add_style_tag(content="""
          .intro {padding-top: 13px; padding-bottom: 16px}
          h1 {font-size: 110px}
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
        assert bench_box['y'] + bench_box['height'] < caption.bounding_box()['y']

        def hold_to(end, animate=False):
            nonlocal frame
            last_key, last_path = None, None
            while frame < math.ceil(end * FPS):
                path = frames / f'{frame:06d}.png'
                if animate:
                    page.clock.run_for(round(1000 / FPS))
                key = (base.caption_at(frame / FPS, cues), frame // 2 if animate else None)
                if key == last_key:
                    os.link(last_path, path)
                else:
                    base.capture(page, path, frame / FPS, cues, cursor)
                    last_key, last_path = key, path
                frame += 1

        def click_at(segment, selector):
            nonlocal frame, cursor
            click_time = starts[SUBTITLE_LINES[segment][0]] + .28
            hold_to(click_time - 7 / FPS)
            box = page.locator(selector).bounding_box()
            dest = (box['x'] + box['width'] / 2, box['y'] + box['height'] / 2)
            frame, _ = base.write_move(page, frames, frame, 5, frame / FPS, cues, cursor, dest)
            cursor = dest
            page.mouse.move(*cursor)
            hold_to(click_time)
            page.mouse.click(*cursor)
            base.capture(page, frames / f'{frame:06d}.png', frame / FPS, cues, cursor, clicking=True)
            frame += 1

        assert page.locator('#rain').inner_text() == '12.0 mm'
        click_at(3, '#play')
        replay_end = frame / FPS + 6.6
        hold_to(replay_end - 3.3, animate=True)
        assert 14 < float(page.locator('#time').input_value()) < 17
        hold_to(replay_end, animate=True)
        assert page.locator('#play').inner_text() == 'Replay storm'
        assert '5.8 mm' in page.locator('#comparison').inner_text()
        click_at(5, 'label:has([value="8"])')
        assert page.locator('#loose .runoff').inner_text() == '0.0 mm'
        click_at(6, 'label:has([value="60"])')
        assert page.locator('#rain').inner_text() == '30.0 mm'
        hold_to(cues[-1][1] + SILENCE_TAIL)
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
