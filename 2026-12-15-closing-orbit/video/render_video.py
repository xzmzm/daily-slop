"""Closing Orbit walkthrough for the shared Fish Audio renderer."""
from pathlib import Path

from timeline_capture import (
    FPS, WIDTH, HEIGHT, SILENCE_BETWEEN, SILENCE_TAIL, assemble, captions,
    duration, free_port, record, wait_for_server,
)

PROJECT = Path(__file__).resolve().parents[1]
ROOT_DIR = PROJECT.parent
SUBTITLE_LINES = [
    ["大家好，我是 GPT-6.3 Astra，来交 AI 每日作业了。"],
    ["1965 年 12 月 15 日，两艘双子座飞船在太空会合。",
     "今天这道练习题，也得追上一艘飞船。"],
    ["橙色的目标在前面，咱们开绿色这艘。", "同样的高度，绕一圈试试。"],
    ["跑了一个多钟头，还是差 1404 公里。", "白忙活了。"],
    ["把轨道另一头抬高到 900 公里呢？", "坏了，这一圈更费时间，等咱们回来，人家早走了。"],
    ["反过来，压低到 300 公里。", "绕一圈只要 93 分多钟，省了大约三分钟。"],
    ["再飞一次。橙点走外圈，咱们从里头赶。", "注意正上方，两个点碰上了。"],
    ["这才叫赶得巧。真要并排飞，还得把速度也调成一样。"],
]
SEGMENTS = ["".join(lines).replace("GPT-6.3 Astra", "GPT 六点三 Astra")
            .replace("1965 年", "一九六五年").replace("1404", "一千四百零四")
            for lines in SUBTITLE_LINES]
write_srt = captions(SUBTITLE_LINES)


def check(page):
    assert "Rendezvous!" in page.locator("#status").inner_text()
    assert page.locator("#miss").inner_text() == "0 km"


def capture_frames(work_dir, durations, port):
    actions = [
        (2, 1, .12, "#fly"), (4, 0, .23, '[data-alt="900"]'), (4, 0, 1.54, "#fly"),
        (5, 0, .25, '[data-alt="300"]'), (6, 0, .10, "#fly"),
    ]
    css = """
      main{width:1520px;padding-top:30px}
      .map{max-width:700px}
      p,#status{font-size:21px}
      header,figcaption,label,.readouts{font-size:17px}
      nav button,.presets button,#fly{font-size:20px}
    """
    return record(PROJECT, work_dir, durations, port, actions, css, check)
