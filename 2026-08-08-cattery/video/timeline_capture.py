"""Record real page interactions at fixed animation times for daily videos."""
import math
from playwright.sync_api import sync_playwright

# The shared Fish entry point already imports this sibling as render_video.
import render_video as base

FPS, WIDTH, HEIGHT = base.FPS, base.WIDTH, base.HEIGHT
free_port, wait_for_server, duration = base.free_port, base.wait_for_server, base.duration
SILENCE_BETWEEN, SILENCE_TAIL = .38, 1.6
base.SILENCE_BETWEEN, base.SILENCE_TAIL = SILENCE_BETWEEN, SILENCE_TAIL


def captions(lines):
    base.SUBTITLE_LINES = lines
    return base.write_srt


def record(project, work_dir, durations, port, actions, css='', check=None):
    """Actions are (segment, subtitle line, seconds into line, CSS selector)."""
    frames = work_dir / 'frames'
    frames.mkdir()
    cues = base.caption_cues(durations)
    starts = {text: start for start, _, text in cues}
    clicks = [(round((starts[base.SUBTITLE_LINES[i][j]] + offset)*FPS), selector)
              for i, j, offset, selector in actions]
    errors = []
    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        page = browser.new_page(viewport=dict(width=WIDTH, height=HEIGHT))
        page.on('pageerror', lambda exc: errors.append(str(exc)))
        # Advance only app animation frames. Screenshot latency must not speed up
        # a replay or a street crossing relative to the recorded narration.
        page.add_init_script("""{
          let serial = 0;
          const pending = new Map();
          window.requestAnimationFrame = f => { pending.set(++serial, f); return serial };
          window.cancelAnimationFrame = id => pending.delete(id);
          window.advanceFilm = t => {
            const callbacks = [...pending.values()];
            pending.clear();
            callbacks.forEach(f => f(t));
          };
        }""")
        page.goto(f'http://127.0.0.1:{port}/{project.name}/')
        base.add_browser_chrome(page)
        page.locator('#video-browser-chrome .address').evaluate(
            '(el,url)=>el.textContent=url', f'https://dailyslop.pages.dev/{project.name}/')
        page.locator('#video-browser-chrome .badge').evaluate("el=>el.textContent='BROWSER DEMO'")
        base.add_caption_overlay(page)
        base.add_cursor_overlay(page)
        page.add_style_tag(content=css + """
          #video-caption {font-size:34px;max-width:1720px;bottom:22px}
          #video-caption:empty {visibility:hidden}
          #video-cursor,#video-cursor svg {width:20px;height:25px}
        """)
        page.evaluate('document.fonts.ready')
        caption = page.locator('#video-caption')
        caption.evaluate('(el,s)=>el.textContent=s', max(starts, key=len))
        top = caption.bounding_box()['y']
        for selector in {s for _, s in clicks}:
            box = page.locator(selector).bounding_box()
            assert box and box['y']+box['height'] < top-8, (selector, box, top)
        cursor = (1610, 878)
        for n in range(math.ceil((cues[-1][1]+SILENCE_TAIL)*FPS)):
            page.evaluate('t=>advanceFilm(t)', n*1000/FPS)
            clicked = False
            if clicks:
                at, selector = clicks[0]
                if n == at-8:
                    box = page.locator(selector).bounding_box()
                    start = cursor
                    end = (box['x']+box['width']*.61, box['y']+box['height']*.55)
                if at-8 <= n <= at-2:
                    t = (n-at+8)/6
                    u = t*t*(3-2*t)
                    cursor = (start[0]+(end[0]-start[0])*u,
                              start[1]+(end[1]-start[1])*u-14*math.sin(math.pi*u))
                    page.mouse.move(*cursor)
                if n == at:
                    assert page.evaluate('([x,y,s])=>document.elementFromPoint(x,y).closest(s)!==null',
                                         [*cursor, selector]), selector
                    page.mouse.click(*cursor)
                    clicked = True
                    clicks.pop(0)
            base.capture(page, frames / f'{n:06d}.png', n/FPS, cues, cursor, clicked)
        assert not clicks and not errors, (clicks, errors)
        if check:
            check(page)
        browser.close()
    return frames


def assemble(work_dir, frames_dir, narration, subtitles, output):
    base.run([
        'ffmpeg', '-hide_banner', '-loglevel', 'error', '-y', '-framerate', str(FPS),
        '-i', str(frames_dir / '%06d.png'), '-i', str(narration),
        '-map', '0:v:0', '-map', '1:a:0', '-c:v', 'libx264', '-preset', 'medium',
        '-crf', '18', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '128k',
        '-metadata:s:a:0', 'language=zho', '-shortest', '-movflags', '+faststart', str(output),
    ])
