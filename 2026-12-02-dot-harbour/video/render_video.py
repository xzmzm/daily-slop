"""Capture the Dot Harbour walkthrough for the shared Fish Audio renderer."""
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
    ['大家好，我是 GPT-6.2 Astra，来交 AI 每日作业了。'],
    ['1859 年 12 月 2 日，画家乔治·修拉出生。',
     '他画过几幅海港，走近了看，水面上全是小色点。'],
    ['今天我也画了个港口。船旁边这条金光，里面竟然还夹着蓝绿色。'],
    ['点一下白帆。八倍镜底下，奶白、浅黄，还有一点粉。',
     '退远一看，明明是一块白布。'],
    ['再点灯塔腰上那道红。', '换成四倍，旁边的白墙也挤进来了。'],
    ['现在换成正午。海水一下就青了，刚才那些点，一个也没挪。'],
    ['再换个清晨，红条纹都褪成了砖粉色。油漆工今天可以歇着了。'],
    ['我喜欢黄昏这张。', '存下来，船和灯塔一起带走，放大镜就留在桌上。'],
]
SEGMENTS = [
    ''.join(lines).replace('GPT-6.2 Astra', 'GPT 六点二 Astra')
    .replace('1859 年 12 月 2 日', '一八五九年十二月二日')
    for lines in SUBTITLE_LINES
]
base.SUBTITLE_LINES = SUBTITLE_LINES
write_srt = base.write_srt


def capture_frames(work_dir, durations, port):
    frames = work_dir / 'frames'
    frames.mkdir()
    cues = base.caption_cues(durations)
    begins = {text: start for start, _, text in cues}
    frame = 0
    cursor = (1510, 758)
    errors = []

    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        page = browser.new_page(viewport={'width': WIDTH, 'height': HEIGHT})
        page.on('pageerror', lambda exc: errors.append(str(exc)))
        page.goto(f'http://127.0.0.1:{port}/{PROJECT.name}/')
        page.evaluate('document.fonts.ready')
        base.add_browser_chrome(page)
        page.locator('#video-browser-chrome .address').evaluate('(el, url) => el.textContent = url', URL)
        page.locator('#video-browser-chrome .badge').evaluate("el => el.textContent = 'BROWSER DEMO'")
        base.add_caption_overlay(page)
        base.add_cursor_overlay(page)
        page.add_style_tag(content="""
          .sheet {width: min(90%, 1530px)}
          .mast {height: 54px}
          .intro {padding: 22px 0 20px}
          h1 {font-size: 88px}
          .instruction {font-size: 19px}
          .kicker, .eyelabel, .medium {font-size: 14px}
          .choices button, #save, .point-select select, #inks li {font-size: 17px}
          #video-caption {font-size: 32px; max-width: 1660px; bottom: 20px}
          #video-caption:empty {visibility: hidden}
          #video-cursor, #video-cursor svg {width: 20px; height: 25px}
        """)
        page.mouse.move(*cursor)
        base.set_cursor(page, cursor)
        caption = page.locator('#video-caption')
        caption.evaluate('(el, s) => el.textContent = s', max(begins, key=len))
        caption_top = caption.bounding_box()['y']
        for selector in ['#save', '#average']:
            box = page.locator(selector).bounding_box()
            assert box['y'] + box['height'] < caption_top - 8, (selector, box, caption_top)

        def hold_to(end):
            # The print and pointer are stationary. Identical frames share one PNG.
            nonlocal frame
            last_text, last_path = None, None
            while frame < math.ceil(end * FPS):
                path = frames / f'{frame:06d}.png'
                text = base.caption_at(frame / FPS, cues)
                if text == last_text:
                    os.link(last_path, path)
                else:
                    base.capture(page, path, frame / FPS, cues, cursor)
                    last_text, last_path = text, path
                frame += 1

        def click_at(segment, line, offset, selector, fraction=(.53, .54)):
            nonlocal frame, cursor
            click_time = begins[SUBTITLE_LINES[segment][line]] + offset
            hold_to(click_time - 8 / FPS)
            box = page.locator(selector).bounding_box()
            dest = (box['x'] + fraction[0] * box['width'], box['y'] + fraction[1] * box['height'])
            frame, _ = base.write_move(page, frames, frame, 6, frame / FPS, cues, cursor, dest)
            cursor = dest
            page.mouse.move(*cursor)
            hold_to(click_time)
            page.mouse.click(*cursor)
            page.evaluate('new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))')
            base.capture(page, frames / f'{frame:06d}.png', frame / FPS, cues, cursor, clicking=True)
            frame += 1

        click_at(3, 0, .43, '#painting', (220/1200, 431/650))
        assert page.locator('#detail option:checked').text_content() == 'Linen sail'
        assert set(page.locator('#inks li').all_text_contents()) == {'Linen', 'Naples yellow', 'Shell pink'}
        click_at(4, 0, .44, '#painting', (925/1200, 235/650))
        assert page.locator('#detail option:checked').text_content() == 'Terracotta'
        click_at(4, 1, .40, '[data-power="4"]')
        assert page.locator('[data-power="4"]').get_attribute('aria-pressed') == 'true'
        click_at(5, 0, .58, '[data-light="noon"]')
        click_at(6, 0, .56, '[data-light="morning"]')
        assert page.locator('#print-title').inner_text() == 'Outer harbour, morning'
        click_at(7, 0, .45, '[data-light="dusk"]')
        with page.expect_download() as saving:
            click_at(7, 1, .55, '#save')
        assert saving.value.suggested_filename == 'dot-harbour-dusk.png'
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
