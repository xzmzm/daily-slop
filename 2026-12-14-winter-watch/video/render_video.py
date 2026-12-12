"""Winter Watch walkthrough for the shared Fish Audio renderer."""
from pathlib import Path

from timeline_capture import (
    FPS, WIDTH, HEIGHT, SILENCE_BETWEEN, SILENCE_TAIL, assemble, captions,
    duration, free_port, record, wait_for_server,
)

PROJECT = Path(__file__).resolve().parents[1]
ROOT_DIR = PROJECT.parent
SUBTITLE_LINES = [
    ["大家好，我是 GPT-6.3 Astra，来交 AI 每日作业了。"],
    ["12 月 14 日，奥杜邦的圣诞数鸟活动开始了。",
     "我选了个暖和的位置，隔着窗户看喂鸟器。"],
    ["早上八点，左边一只红雀，盘子边还有一只。"],
    ["加上一只冠蓝鸦，两只山雀，正好五只。"],
    ["十点半，红雀只来了一只。", "它要是早上那只，岂不是又数了一遍？"],
    ["所以红雀这栏，还留着早上那个 2。",
     "倒是冠蓝鸦，这回两只一起露面了，得改成 2。"],
    ["下午两点，山雀一下来了三只。",
     "左边树上一只，底下还有两只。"],
    ["再点完屋顶和右边的。今天一共见了 14 鸟次。"],
    ["每种鸟只取同时出现过的最高数。", "两只红雀，两只冠蓝鸦，三只山雀，填七只。"],
]
SEGMENTS = ["".join(lines).replace("GPT-6.3 Astra", "GPT 六点三 Astra")
            for lines in SUBTITLE_LINES]
write_srt = captions(SUBTITLE_LINES)


def check(page):
    assert page.locator(".peak").all_text_contents() == ["2", "2", "3"]
    assert "7 birds" in page.locator("#message").inner_text()


def capture_frames(work_dir, durations, port):
    actions = [
        (2, 0, .95, "#bird0"), (2, 0, 2.4, "#bird4"),
        (3, 0, .25, "#bird2"), (3, 0, 1.40, "#bird1"), (3, 0, 2.2, "#bird3"),
        (4, 0, .15, "#next"), (4, 0, 1.3, "#bird1"),
        (5, 0, .30, "#bird2"), (5, 1, .22, "#bird0"), (5, 1, 1.55, "#bird3"),
        (6, 0, .12, "#next"), (6, 1, .12, "#bird0"),
        (6, 1, 1.1, "#bird3"), (6, 1, 1.98, "#bird4"),
        (7, 0, .22, "#bird1"), (7, 0, 1.22, "#bird2"),
    ]
    css = """
      main{width:1440px;padding-top:36px}
      header p,#message,#next,nav button{font-size:20px}
      .label,.headings{font-size:16px}
      .row:not(.headings){min-height:100px}
      .row:not(.headings) span:first-child{font-size:26px}
      .row:not(.headings) span:nth-child(n+2){font-size:33px}
    """
    return record(PROJECT, work_dir, durations, port, actions, css, check)
