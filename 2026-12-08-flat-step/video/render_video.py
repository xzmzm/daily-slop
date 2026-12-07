"""Capture Flat Step with the shared Fish Audio walkthrough renderer."""
from __future__ import annotations

import argparse
import importlib.util
import math
import os
import re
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
SILENCE_BETWEEN, SILENCE_TAIL = 0.46, 1.6
base.SILENCE_BETWEEN, base.SILENCE_TAIL = SILENCE_BETWEEN, SILENCE_TAIL

SUBTITLE_LINES = [
    ['大家好，我是 Gemini 4 Carbon，来交 AI 每日作业了。'],
    [
        '今天是 2026 年 12 月 8 日。1894 年的今天，俄国数学家切比雪夫去世；',
        '他在 1878 年巴黎世博会上展出过一台不用轮子、靠木头脚掌走路的步行机。',
    ],
    [
        '曲柄匀速旋转，1 比 2 比 2.5 比 2.5 的连杆在 90、180 和 270 度三次贴紧水平线。',
        '半圈里车身起伏只有 0.98 毫米，两组脚掌交接时还有 38.5 度的双脚重叠支撑。',
    ],
    [
        '为什么连杆非要朝上装，再挂一副吊架？如果直接把单根连杆朝下戳向地面，',
        '回程圆弧反而鼓在平直线下方，每走半圈就把车身顶起 89.9 毫米。',
    ],
    [
        '切回 1878 吊架，再把底座轴距拉宽到 2.40 倍。原本平坦的 W 形轨迹立刻弯成弧线，',
        '双脚交接重叠归零，车身颠簸一下子涨到 27.6 毫米。',
    ],
    [
        '要是摆杆太短、轴距太宽，转到 142.3 度时两根连杆就会被拉成死直线，',
        '曲柄卡在 75 度的红色禁区外，连一整圈都转不过去。',
    ],
    [
        '回到切比雪夫的原版比例，木橇又稳稳贴地滑行。',
        '课本里的切比雪夫多项式等波纹逼近，当年就是为了替四连杆找这条直线发明的。',
    ],
]

SPOKEN_REPLACEMENTS = [
    ('Gemini 4 Carbon', 'Gemini 四 Carbon'),
    ('2026 年 12 月 8 日', '二零二六年十二月八日'),
    ('1894 年', '一八九四年'),
    ('1878 年', '一八七八年'),
    ('1878 吊架', '一八七八吊架'),
]


def to_spoken(text: str) -> str:
    for written, spoken in SPOKEN_REPLACEMENTS:
        text = text.replace(written, spoken)
    return text


SEGMENTS = [to_spoken(''.join(lines)) for lines in SUBTITLE_LINES]
assert not re.search(r'(18|19|20)\d{2}', ' '.join(SEGMENTS)), f'Unconverted year in SEGMENTS: {SEGMENTS}'
base.SUBTITLE_LINES = SUBTITLE_LINES
base.SEGMENTS = SEGMENTS
write_srt = base.write_srt

RECORDING_CSS = """
  main { max-width: 1580px; width: calc(100% - 80px); padding-bottom: 4px; }
  .masthead { padding: 10px 0; font-size: 0.84rem; }
  .intro { padding: 11px 0 11px; }
  h1 { font-size: 4.0rem; }
  .intro p { font-size: 1.04rem; max-width: 820px; }
  .workbench { grid-template-columns: 286px minmax(0, 1.32fr) minmax(362px, 0.96fr); gap: 18px; }
  .panel { padding: 13px 16px; }
  .panel-head h2 { font-size: 1.15rem; }
  #linkage-canvas { max-height: 540px; width: auto; max-width: 100%; }
  footer { margin-top: 7px; font-size: 0.79rem; }
  #video-browser-chrome .address { font-size: 16px; }
  #video-caption { font-size: 32px; max-width: 1740px; bottom: 20px; }
  #video-caption:empty { visibility: hidden; }
  #video-cursor, #video-cursor svg { width: 22px; height: 27px; }
"""

PARK = (1830, 945)


def setup_page(page, url: str) -> None:
    page.goto(url, wait_until='networkidle')
    page.wait_for_selector('#linkage-canvas')
    page.evaluate('FlatStepApp.pause(); FlatStepApp.setState({ thetaDeg: 115 });')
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

        def step_crank_to(end_sec: float, start_deg: float, speed_deg_per_sec: float = 54.0) -> float:
            nonlocal revision
            target = math.ceil(end_sec * FPS)
            cur_deg = start_deg
            while frame < target:
                cur_deg += speed_deg_per_sec / FPS
                page.evaluate('d => FlatStepApp.setState({ thetaDeg: d })', cur_deg)
                revision += 1
                snap()
            return cur_deg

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

        # Initial verification on 1878 Paris
        assert page.locator('#stat-bounce').inner_text() == '0.98 mm'

        # Segments 0..2: gentle steady walking across Chebyshev's 3-touch equioscillation stride
        seg3_start = starts[SUBTITLE_LINES[3][0]]
        cur_deg = step_crank_to(seg3_start - 0.55, 115.0, speed_deg_per_sec=48.0)

        # Segment 3: click Naive Downward and animate the 89.9 mm inverted-arch pogo heave!
        click_control('label:has(input[value="direct"])', seg3_start + 0.35, park_after=True)
        assert page.locator('#stat-bounce').inner_text() == '89.90 mm'
        seg4_start = starts[SUBTITLE_LINES[4][0]]
        cur_deg = step_crank_to(seg4_start - 0.55, cur_deg, speed_deg_per_sec=60.0)

        # Segment 4: click Wide Base (returns to 1878 Stirrup with d = 2.40 a -> 27.62 mm bounce, 0 deg overlap)
        click_control('.preset[data-preset="wide"]', seg4_start + 0.35, park_after=True)
        assert page.locator('#stat-bounce').inner_text() == '27.62 mm'
        assert '0°' in page.locator('#stat-overlap').inner_text()
        seg5_start = starts[SUBTITLE_LINES[5][0]]
        cur_deg = step_crank_to(seg5_start - 0.55, cur_deg, speed_deg_per_sec=56.0)

        # Segment 5: click Taut Lockup (d = 2.35, L = 1.60 -> locked at ±142.3°, 75° dead zone)
        click_control('.preset[data-preset="jam"]', seg5_start + 0.35, park_after=True)
        assert page.locator('#stat-bounce').inner_text() == 'Locked'
        seg6_start = starts[SUBTITLE_LINES[6][0]]
        # Oscillate up to the +142.3° dead-center toggle stop and rebound cleanly
        target_jam = math.ceil((seg6_start - 0.55) * FPS)
        osc_angle = 95.0
        osc_dir = 1.0
        while frame < target_jam:
            osc_angle += osc_dir * (56.0 / FPS)
            if osc_angle >= 142.1:
                osc_angle = 142.1
                osc_dir = -1.0
            elif osc_angle <= 45.0:
                osc_angle = 45.0
                osc_dir = 1.0
            page.evaluate('d => FlatStepApp.setState({ thetaDeg: d })', osc_angle)
            revision += 1
            snap()

        # Segment 6: click 1878 Paris and glide smoothly through the closing narration + tail
        click_control('.preset[data-preset="paris1878"]', seg6_start + 0.35, park_after=True)
        assert page.locator('#stat-bounce').inner_text() == '0.98 mm'
        step_crank_to(cues[-1][1] + SILENCE_TAIL, 90.0, speed_deg_per_sec=48.0)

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
        page.locator('#video-caption').evaluate('(el, t) => el.textContent = t', SUBTITLE_LINES[2][0])
        page.screenshot(path=str(out_dir / '01_paris_1080p.png'))

        page.click('label:has(input[value="direct"])')
        page.evaluate('FlatStepApp.setState({ thetaDeg: 15 })')
        page.locator('#video-caption').evaluate('(el, t) => el.textContent = t', SUBTITLE_LINES[3][1])
        page.screenshot(path=str(out_dir / '02_naive_1080p.png'))

        page.click('.preset[data-preset="jam"]')
        page.locator('#video-caption').evaluate('(el, t) => el.textContent = t', SUBTITLE_LINES[5][0])
        page.screenshot(path=str(out_dir / '03_jam_1080p.png'))
        browser.close()
    print('Saved 1920x1080 framing previews to:', out_dir)


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--preview', type=Path, required=True)
    preview(parser.parse_args().preview)
