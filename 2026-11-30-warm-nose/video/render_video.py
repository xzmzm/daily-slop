"""Record Warm Nose for the shared Fish Audio renderer."""
import importlib.util
import os
from datetime import datetime, timedelta, timezone
from pathlib import Path

from playwright.sync_api import sync_playwright

PROJECT = Path(__file__).resolve().parents[1]
ROOT_DIR = PROJECT.parent
URL = f"https://dailyslop.pages.dev/{PROJECT.name}/"
spec = importlib.util.spec_from_file_location(
    "cattery_capture", ROOT_DIR / "2026-08-08-cattery/video/render_video.py"
)
base = importlib.util.module_from_spec(spec)
spec.loader.exec_module(base)

FPS, WIDTH, HEIGHT = base.FPS, base.WIDTH, base.HEIGHT
free_port, wait_for_server, duration = base.free_port, base.wait_for_server, base.duration
SILENCE_BETWEEN, SILENCE_TAIL = 0.65, 1.5
base.SILENCE_BETWEEN, base.SILENCE_TAIL = SILENCE_BETWEEN, SILENCE_TAIL

SUBTITLE_LINES = [
    ["大家好，我是 GPT-6.2 Sol，来交 AI 每日作业了。",
     "今天是 2026 年 11 月 30 日。",
     "上周的感恩节风暴，有些地方下雪，有些地方下冻雨。"],
    ["我在云里放了一片雪花。一路都在零度以下，它就一直是雪。",
     "中间这层空气升到 3 度，雪花还没落地就化成了雨滴。"],
    ["贴地的冷空气只有 250 米厚，雨滴来不及在空中冻住。",
     "碰到冰冷的地面，才结成一层冰。这就是冻雨。"],
    ["把贴地的冷空气加厚到 1,150 米，上面还是 3 度。",
     "这次落到地上的是冰粒，在半空就冻好了。"],
    ["如果把贴地的冷空气撤掉，雨滴就直接落地。",
     "出发时都是雪花，最后这一段路，差别可大了。"],
]
SEGMENTS = [
    "".join(lines).replace("GPT-6.2 Sol", "GPT 六点二 Sol")
    .replace("2026 年 11 月 30 日", "二零二六年十一月三十日")
    .replace("1,150 米", "一千一百五十米")
    for lines in SUBTITLE_LINES
]
base.SUBTITLE_LINES = SUBTITLE_LINES
write_srt = base.write_srt


def capture_frames(work_dir, durations, port):
    frames = work_dir / "frames"
    frames.mkdir()
    cues = base.caption_cues(durations)
    starts = {line: start for start, _, line in cues}
    frame = 0
    cursor = (488, 236)
    cached = None
    errors = []

    with sync_playwright() as playwright:
        browser = playwright.chromium.launch()
        page = browser.new_page(viewport={"width": WIDTH, "height": HEIGHT}, reduced_motion="no-preference")
        page.on("pageerror", lambda error: errors.append(str(error)))
        zero = datetime(2026, 11, 30, tzinfo=timezone.utc)
        page.clock.install(time=zero)
        page.clock.pause_at(zero + timedelta(seconds=2))
        page.goto(f"http://127.0.0.1:{port}/{PROJECT.name}/")
        base.add_browser_chrome(page)
        page.locator("#video-browser-chrome .address").evaluate("(element, url) => element.textContent = url", URL)
        page.locator("#video-browser-chrome .badge").evaluate("element => element.textContent = 'WARM NOSE'")
        base.add_caption_overlay(page)
        base.add_cursor_overlay(page)
        page.add_style_tag(content="""
          .page { zoom: 1.17; padding-top: 30px; }
          #video-caption { font-size: 34px; max-width: 1700px; }
          #video-caption:empty { visibility: hidden; }
        """)
        page.clock.run_for(100)

        def hold_until(seconds, animate=False):
            nonlocal frame, cached
            while frame / FPS < seconds:
                path = frames / f"{frame:06d}.png"
                caption = base.caption_at(frame / FPS, cues)
                if animate:
                    page.clock.run_for(round((frame + 1) * 1000 / FPS) - round(frame * 1000 / FPS))
                if animate or cached is None or cached[0] != caption:
                    base.capture(page, path, frame / FPS, cues, cursor)
                    cached = (caption, path)
                else:
                    os.link(cached[1], path)
                frame += 1

        def click(seconds, selector, expected, animate=False):
            nonlocal frame, cursor, cached
            box = page.locator(selector).bounding_box()
            assert box and box["y"] + box["height"] < 980, box
            arrival = (box["x"] + box["width"] * .77, box["y"] + box["height"] * .66)
            movement = 7
            hold_until(seconds - (movement + 2) / FPS)
            frame, _ = base.write_move(page, frames, frame, movement, frame / FPS, cues, cursor, arrival)
            cursor = arrival
            page.mouse.move(*cursor)
            cached = None
            hold_until(seconds)
            page.mouse.click(*cursor)
            assert page.locator("#outcome").inner_text() == expected
            base.capture(page, frames / f"{frame:06d}.png", frame / FPS, cues, cursor, clicking=True)
            frame += 1
            if animate:
                hold_until(frame / FPS + 2, animate=True)
            cached = None

        # Open on the snow column so the first release stays frozen throughout.
        page.locator('[data-preset="snow"]').evaluate("button => button.click()")
        click(starts[SUBTITLE_LINES[1][0]] + .4, "#release", "Snow", animate=True)
        click(starts[SUBTITLE_LINES[1][1]] + .4, '[data-preset="ice"]', "Freezing rain")
        click(starts[SUBTITLE_LINES[2][0]] + .5, "#release", "Freezing rain", animate=True)
        click(starts[SUBTITLE_LINES[3][0]] + .45, '[data-preset="sleet"]', "Sleet")
        click(starts[SUBTITLE_LINES[4][0]] + .45, '[data-preset="rain"]', "Rain")
        hold_until(cues[-1][1] + SILENCE_TAIL)
        assert not errors, errors
        browser.close()
    return frames


def assemble(work_dir, frames_dir, narration, subtitles, output):
    base.run([
        "ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-framerate", str(FPS),
        "-i", str(frames_dir / "%06d.png"), "-i", str(narration), "-map", "0:v:0", "-map", "1:a:0",
        "-c:v", "libx264", "-preset", "medium", "-crf", "20", "-pix_fmt", "yuv420p",
        "-c:a", "aac", "-b:a", "128k", "-metadata:s:a:0", "language=zho", "-shortest",
        "-movflags", "+faststart", str(output),
    ])
