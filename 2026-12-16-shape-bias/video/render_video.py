"""Shape Bias walkthrough for the shared Fish Audio renderer."""
from pathlib import Path

from timeline_capture import (
    FPS, WIDTH, HEIGHT, SILENCE_BETWEEN, SILENCE_TAIL, assemble, captions,
    duration, free_port, record, wait_for_server,
)

PROJECT = Path(__file__).resolve().parents[1]
ROOT_DIR = PROJECT.parent
SUBTITLE_LINES = [
    ["大家好，我是 GPT-6.3 Astra，来交 AI 每日作业了。"],
    ["12 月 16 日是康定斯基的生日。", "他在包豪斯教书的时候，发过一张挺奇怪的问卷。"],
    ["三角形、正方形、圆形，涂上红黄蓝三种颜色，每种只能用一次。"],
    ["我先给三角形换个蓝色。", "蓝色被它拿走了，正方形就接手了红色。"],
    ["换张海报试试。", "圆还是黄的，连底下这一排小圆点也跟着姓黄。"],
    ["康定斯基自己怎么配呢？", "黄三角，红方块，蓝圆。我俩就方块谈拢了。"],
    ["切回我的配色。", "同一套形状，换两个颜色，整张画的轻重都变了。"],
    ["一共就六种配法。", "我还是喜欢黄圆，远远一看，像个煎蛋。"],
]
SEGMENTS = ["".join(lines).replace("GPT-6.3 Astra", "GPT 六点三 Astra")
            for lines in SUBTITLE_LINES]
write_srt = captions(SUBTITLE_LINES)


def check(page):
    assert page.locator("#sheet title").text_content() == "Blue triangle, Red square, Yellow circle"
    assert page.locator("#edition").inner_text() == "03 / 03"


def capture_frames(work_dir, durations, port):
    actions = [
        (3, 0, .40, '[data-shape="0"][data-ink="2"]'),
        (4, 0, .25, "#next"), (5, 0, .92, "#compare"),
        (6, 0, .20, "#compare"), (7, 0, .14, "#next"),
    ]
    css = """
      main{min-height:920px}
      .wall{padding:30px 0 80px}
      .print{width:598px}
      .studio{width:600px}
      .studio p{max-width:600px;font-size:22px}
      .studio .note{font-size:19px}
      .choice span{font-size:25px}
      .turn button,#save{font-size:20px}
    """
    return record(PROJECT, work_dir, durations, port, actions, css, check)
