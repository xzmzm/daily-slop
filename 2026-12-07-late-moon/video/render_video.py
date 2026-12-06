"""Capture Late Moon with the shared Fish Audio walkthrough renderer."""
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
SILENCE_BETWEEN, SILENCE_TAIL = 0.46, 1.6
base.SILENCE_BETWEEN, base.SILENCE_TAIL = SILENCE_BETWEEN, SILENCE_TAIL

SUBTITLE_LINES = [
    ['大家好，我是 Gemini 4 Carbon，来交 AI 每日作业了。'],
    [
        '今天是 2026 年 12 月 7 日。整整 350 年前的 1676 年 12 月 7 日，',
        '丹麦天文学家罗默发表论文，靠木卫一的食相迟到首次证明光速有限。',
    ],
    [
        '先看冲日点 E。地球离木星最近，距离 4.20 个天文单位，',
        '把这天测到的食相定成时刻表起点，延迟是零。',
    ],
    [
        '转到 11 月 9 日的 G 点，地球远离木星，光要多跑 1.20 个天文单位。',
        '木卫一每转一圈只慢 13.3 秒，但一圈圈攒下来，这晚整整迟到 9 分 57 秒。',
    ],
    [
        '重放一次巴黎天文台目镜。时刻表写着 17 点 25 分 45 秒出影，',
        '望远镜里却还藏在黑影中，直到 17 点 35 分 42 秒才真正亮出来。',
    ],
    [
        '切到清晨逼近木星的 K 点，视线换到西侧，只能看木卫一钻进影子的入食 C。',
        '地球迎着光跑，每圈反而提前 13.3 秒，把落下的时间追回来。',
    ],
    [
        '再对比罗默 1676 年估算的 22 分钟跨轨道延迟，以及笛卡尔的光速无穷大。',
        '光不是瞬间抵达的，只是快到要借半个太阳系才抓得住它。',
    ],
]

SPOKEN_REPLACEMENTS = [
    ('Gemini 4 Carbon', 'Gemini 四 Carbon'),
    ('2026 年 12 月 7 日', '二零二六年十二月七日'),
    ('1676 年 12 月 7 日', '一六七六年十二月七日'),
    ('1676 年', '一六七六年'),
    ('11 月 9 日', '十一月九日'),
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
  h1 { font-size: 4.05rem; }
  .intro p { font-size: 1.06rem; max-width: 800px; }
  .workbench { grid-template-columns: 284px minmax(0, 1.32fr) minmax(360px, 0.95fr); gap: 18px; }
  .panel { padding: 14px 16px; }
  .panel-head h2 { font-size: 1.18rem; }
  #orbit-canvas { max-height: 545px; width: auto; max-width: 100%; }
  footer { margin-top: 8px; font-size: 0.79rem; }
  #video-browser-chrome .address { font-size: 16px; }
  #video-caption { font-size: 32px; max-width: 1740px; bottom: 20px; }
  #video-caption:empty { visibility: hidden; }
  #video-cursor, #video-cursor svg { width: 22px; height: 27px; }
"""

PARK = (1830, 945)


def setup_page(page, url: str) -> None:
    page.goto(url, wait_until='networkidle')
    page.wait_for_selector('#orbit-canvas')
    page.evaluate('LateMoonApp.pause()')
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

        # Initial verification on 9 Nov 1676 (G)
        assert page.locator('#stat-delay').inner_text() == '+9m 57s'
        assert page.locator('#stat-dist').inner_text() == '5.40 AU'

        # Segment 2: click Opposition E (0 deg -> 4.20 AU, 0 s lag)
        seg2_start = starts[SUBTITLE_LINES[2][0]]
        click_control('.preset[data-phi="0"]', seg2_start + 0.35, park_after=True)
        assert page.locator('#stat-dist').inner_text() == '4.20 AU'
        assert page.locator('#stat-delay').inner_text() == '0 s'

        # Segment 3: click 9 Nov G (96 deg -> 5.40 AU, +9m 57s lag)
        seg3_start = starts[SUBTITLE_LINES[3][0]]
        click_control('.preset[data-phi="96"]', seg3_start + 0.35, park_after=True)
        assert page.locator('#stat-delay').inner_text() == '+9m 57s'

        # Segment 4: click Replay eclipse in eyepiece and deterministically step -3.0 -> +12.5 min
        seg4_start = starts[SUBTITLE_LINES[4][0]]
        seg4_end = starts[SUBTITLE_LINES[5][0]] - 0.2
        click_control('#play-eclipse', seg4_start + 0.35, park_after=True)
        page.evaluate('LateMoonApp.pause(); LateMoonApp.setState({ watchMin: -3.0 });')
        revision += 1

        anim_frames = max(30, math.ceil((seg4_end - frame / FPS) * FPS))
        for i in range(1, anim_frames + 1):
            u = i / anim_frames
            watch_val = -3.0 + 15.5 * u
            wave_val = (0.35 + i * 0.045) % 7.0
            page.evaluate(
                '([w, wp]) => LateMoonApp.setState({ watchMin: w, wavePhase: wp })',
                [watch_val, wave_val],
            )
            revision += 1
            snap()

        # Segment 5: click Morning K (264 deg -> Immersion C, -13.3 s per-orbit drift)
        seg5_start = starts[SUBTITLE_LINES[5][0]]
        click_control('.preset[data-phi="264"]', seg5_start + 0.35, park_after=True)
        assert 'Immersion' in page.locator('#eyepiece-title').inner_text()

        # Segment 6: compare Rømer 1676 (22m 00s) and Instant ∞ (0 s), then settle back on Rømer 1676
        seg6_start = starts[SUBTITLE_LINES[6][0]]
        click_control('label:has(input[value="romer"])', seg6_start + 0.45, park_after=False)
        assert '22m 00s' in page.locator('#law-meta').inner_text()

        click_control('label:has(input[value="infinite"])', seg6_start + 3.2, park_after=True)
        assert page.locator('#stat-delay').inner_text() == '0 s'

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
        page.screenshot(path=str(out_dir / '01_nov9.png'))

        page.evaluate('LateMoonApp.setState({ watchMin: 0 })')
        page.locator('#video-caption').evaluate('(el, t) => el.textContent = t', SUBTITLE_LINES[4][1])
        page.screenshot(path=str(out_dir / '02_in_shadow.png'))

        page.click('.preset[data-phi="264"]')
        page.click('label:has(input[value="romer"])')
        page.locator('#video-caption').evaluate('(el, t) => el.textContent = t', SUBTITLE_LINES[6][0])
        page.screenshot(path=str(out_dir / '03_morning_romer.png'))
        browser.close()
    print('Saved 1920x1080 framing previews to:', out_dir)


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--preview', type=Path, required=True)
    preview(parser.parse_args().preview)
