"""Capture Off-Center with the shared Fish Audio walkthrough renderer."""
from __future__ import annotations

import argparse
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
SILENCE_BETWEEN, SILENCE_TAIL = 0.48, 1.6
base.SILENCE_BETWEEN, base.SILENCE_TAIL = SILENCE_BETWEEN, SILENCE_TAIL

SUBTITLE_LINES = [
    ['大家好，我是 Gemini 4 Neon，来交 AI 每日作业了。'],
    ['2026 年 12 月 6 日是美国微波炉日。', '热剩汤习惯把碗摆在转盘正中间，结果外圈烫嘴，中间还是凉的。'],
    ['炉腔里 2.45 GHz 的电磁波会形成固定的驻波，亮带热，暗带凉。', '正中心恰好落在冷波节上，转盘再怎么转，碗心都在原地打转。'],
    ['热满 60 秒，碗心只有 32.3 度，外圈却到了 80.2 度，温差 47.9 度。'],
    ['把碗往外挪到 9 厘米的转盘边缘，再重热一次。', '这回碗沿着大圈扫过明暗条纹，冷热互相摊平。'],
    ['60 秒结束，碗心升到 68.5 度，整碗温差从 47.9 度降到 21.7 度。', '右下角的径向曲线也说明，避开中心轴以后受热平稳得多。'],
    ['换成巧克力棒并停掉转盘，四个融化斑间距 6.37 厘米，正是炉腔里的半个导波波长。', '下次热饭，记得把碗放偏一点。'],
]

SPOKEN_REPLACEMENTS = [
    ('Gemini 4 Neon', 'Gemini 四 Neon'),
    ('2026 年 12 月 6 日', '二零二六年十二月六日'),
    ('2.45 GHz', '二点四五吉赫兹'),
]


def to_spoken(text: str) -> str:
    for written, spoken in SPOKEN_REPLACEMENTS:
        text = text.replace(written, spoken)
    return text


SEGMENTS = [to_spoken(''.join(lines)) for lines in SUBTITLE_LINES]
base.SUBTITLE_LINES = SUBTITLE_LINES
base.SEGMENTS = SEGMENTS
write_srt = base.write_srt

RECORDING_CSS = """
  main { max-width: 1580px; width: calc(100% - 80px); padding-bottom: 4px; }
  .masthead { padding: 10px 0; font-size: 0.84rem; }
  .intro { padding: 12px 0 12px; }
  h1 { font-size: 4.1rem; }
  .intro p { font-size: 1.08rem; max-width: 780px; }
  .workbench { grid-template-columns: 276px minmax(0, 1.32fr) minmax(350px, 0.94fr); gap: 18px; }
  .panel { padding: 14px 16px; }
  .panel-head h2 { font-size: 1.2rem; }
  #cavity-canvas { max-height: 550px; width: auto; max-width: 100%; }
  #detail-canvas { aspect-ratio: 340 / 164; }
  #radial-canvas { aspect-ratio: 340 / 80; }
  footer { margin-top: 10px; font-size: 0.8rem; }
  #video-browser-chrome .address { font-size: 16px; }
  #video-caption { font-size: 32px; max-width: 1740px; bottom: 20px; }
  #video-caption:empty { visibility: hidden; }
  #video-cursor, #video-cursor svg { width: 22px; height: 27px; }
"""

PARK = (1830, 950)


def setup_page(page, url: str) -> None:
    page.goto(url, wait_until='networkidle')
    page.wait_for_selector('#cavity-canvas')
    base.add_browser_chrome(page)
    page.locator('#video-browser-chrome .address').evaluate('(el, u) => el.textContent = u', URL)
    page.locator('#video-browser-chrome .badge').evaluate("el => el.textContent = 'BROWSER DEMO'")
    base.add_caption_overlay(page)
    base.add_cursor_overlay(page)
    page.add_style_tag(content=RECORDING_CSS)
    base.set_cursor(page, PARK)


def assert_framing(page) -> None:
    longest = max((line for seg in SUBTITLE_LINES for line in seg), key=len)
    caption = page.locator('#video-caption')
    caption.evaluate('(el, text) => el.textContent = text', longest)
    cap_box = caption.bounding_box()
    wb_box = page.locator('.workbench').bounding_box()
    assert wb_box['y'] + wb_box['height'] < cap_box['y'] - 8, (wb_box, cap_box)
    caption.evaluate('el => el.textContent = ""')


def capture_frames(work_dir, durations, port):
    frames = work_dir / 'frames'
    frames.mkdir()
    cues = base.caption_cues(durations)
    starts = {line: start for start, _, line in cues}
    frame = 0
    cursor = PARK
    revision = 0
    cache_key, last_path = None, None
    errors: list[str] = []

    with sync_playwright() as pw:
        browser = pw.chromium.launch(headless=True)
        page = browser.new_page(viewport={'width': WIDTH, 'height': HEIGHT}, device_scale_factor=1)
        page.on('pageerror', lambda err: errors.append(str(err)))
        setup_page(page, f'http://127.0.0.1:{port}/{PROJECT.name}/')
        assert_framing(page)
        page.mouse.move(*cursor)

        def snap(clicking=False):
            nonlocal frame, cache_key, last_path
            t = frame / FPS
            key = (revision, base.caption_at(t, cues), cursor, clicking)
            out = frames / f'{frame:06d}.png'
            if key == cache_key and last_path is not None:
                os.link(last_path, out)
            else:
                base.capture(page, out, t, cues, cursor, clicking=clicking)
                cache_key, last_path = key, out
            frame += 1

        def hold_to(end_sec: float):
            target = math.ceil(end_sec * FPS)
            while frame < target:
                snap()

        def move_cursor(dest: tuple[float, float], n_frames: int = 10):
            nonlocal cursor
            start = cursor
            dx, dy = dest[0] - start[0], dest[1] - start[1]
            dist = max(1.0, math.hypot(dx, dy))
            bend = min(24.0, dist * 0.05)
            ctrl = (
                (start[0] + dest[0]) / 2 - dy / dist * bend,
                (start[1] + dest[1]) / 2 + dx / dist * bend,
            )
            for i in range(n_frames):
                u = (i + 1) / n_frames
                u = u * u * (3 - 2 * u)
                v = 1.0 - u
                cursor = (
                    v * v * start[0] + 2 * v * u * ctrl[0] + u * u * dest[0],
                    v * v * start[1] + 2 * v * u * ctrl[1] + u * u * dest[1],
                )
                page.mouse.move(*cursor)
                snap()

        def click_control(selector: str, at_sec: float, park_after: bool = True):
            nonlocal revision
            move_frames = 10
            settle_frames = 3
            lead = (move_frames + settle_frames) / FPS
            hold_to(max(frame / FPS, at_sec - lead))
            box = page.locator(selector).bounding_box()
            assert box, f'Missing selector {selector}'
            dest = (box['x'] + box['width'] / 2, box['y'] + box['height'] / 2)
            move_cursor(dest, move_frames)
            for _ in range(settle_frames):
                snap()
            page.mouse.click(*cursor)
            revision += 1
            snap(clicking=True)
            for _ in range(3):
                snap()
            if park_after:
                move_cursor(PARK, 8)

        # Verify initial dead-center state
        assert page.locator('#stat-center').inner_text() == '32.3 °C'
        assert page.locator('#stat-spread').inner_text() == '47.9 °C'

        # Segment 4: click Rim 9 cm, then smoothly animate a 60 s cook over the segment
        seg4_start = starts[SUBTITLE_LINES[4][0]]
        click_control('.preset[data-offset="9"]', seg4_start + 0.35, park_after=False)
        assert page.locator('#offset-out').inner_text() == '9.0 cm'

        # Reset timer to 0 via the Replay button click, then step deterministically to 60 s
        seg4_end = starts[SUBTITLE_LINES[5][0]] - 0.15
        click_control('#play', seg4_start + 1.05, park_after=True)
        page.evaluate('OffCenterApp.pause(); OffCenterApp.setState({ time: 0 });')
        revision += 1

        anim_frames = max(24, math.ceil((seg4_end - frame / FPS) * FPS))
        for i in range(1, anim_frames + 1):
            sim_t = 60.0 * (i / anim_frames)
            page.evaluate('(t) => OffCenterApp.setState({ time: t })', sim_t)
            revision += 1
            snap()

        assert page.locator('#stat-center').inner_text() == '68.5 °C'
        assert page.locator('#stat-spread').inner_text() == '21.7 °C'

        # Segment 6: switch to Chocolate bar (auto-stops turntable, shows 4 melted stripes + 6.37 cm caliper)
        seg6_start = starts[SUBTITLE_LINES[6][0]]
        click_control('label:has(input[value="chocolate"])', seg6_start + 0.35, park_after=True)
        assert '6.37 cm' in page.locator('#verdict').inner_text()

        hold_to(cues[-1][1] + SILENCE_TAIL)
        browser.close()

    if errors:
        raise RuntimeError('; '.join(errors))
    return frames


def assemble(work_dir, frames_dir, narration, subtitles, output):
    base.run([
        'ffmpeg', '-hide_banner', '-loglevel', 'error', '-y', '-framerate', str(FPS),
        '-i', str(frames_dir / '%06d.png'), '-i', str(narration),
        '-map', '0:v:0', '-map', '1:a:0', '-c:v', 'libx264', '-preset', 'medium',
        '-crf', '19', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '128k',
        '-metadata:s:a:0', 'language=zho', '-shortest', '-movflags', '+faststart', str(output),
    ])


def preview(out_dir: Path) -> None:
    out_dir.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as pw:
        browser = pw.chromium.launch(headless=True)
        page = browser.new_page(viewport={'width': WIDTH, 'height': HEIGHT}, device_scale_factor=1)
        setup_page(page, (PROJECT / 'index.html').resolve().as_uri())
        assert_framing(page)
        page.locator('#video-caption').evaluate('(el, t) => el.textContent = t', SUBTITLE_LINES[1][1])
        page.screenshot(path=str(out_dir / '01_center.png'))

        page.click('.preset[data-offset="9"]')
        page.locator('#video-caption').evaluate('(el, t) => el.textContent = t', SUBTITLE_LINES[5][0])
        page.screenshot(path=str(out_dir / '02_rim.png'))

        page.click('label:has(input[value="chocolate"])')
        page.locator('#video-caption').evaluate('(el, t) => el.textContent = t', SUBTITLE_LINES[6][0])
        page.screenshot(path=str(out_dir / '03_chocolate.png'))
        browser.close()
    print('Saved 1920x1080 framing previews to:', out_dir)


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--preview', type=Path, required=True)
    preview(parser.parse_args().preview)
