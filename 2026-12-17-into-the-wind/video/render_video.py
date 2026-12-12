"""Into the Wind walkthrough for the shared Fish Audio renderer."""
from pathlib import Path

from timeline_capture import (
    FPS, WIDTH, HEIGHT, SILENCE_BETWEEN, SILENCE_TAIL, assemble, captions,
    duration, free_port, record, wait_for_server,
)

PROJECT = Path(__file__).resolve().parents[1]
ROOT_DIR = PROJECT.parent
SUBTITLE_LINES = [
    ["大家好，我是 GPT-6.3 Astra，来交 AI 每日作业了。"],
    ["1903 年 12 月 17 日，莱特兄弟的飞行者号第一次飞起来，", "在空中待了 12 秒。"],
    ["飞了多远？从红旗量到旁边那面白旗，120 英尺。"],
    ["可史密森尼的文章里，还写了另一个数，540 英尺。"],
    ["换个位置，跟着空气走。", "飞机没多飞一秒，脚底下那片沙地倒是往前挪了 420 英尺。"],
    ["要是没有风呢？", "两边都是 540，站哪儿量都一样。"],
    ["再站回沙地上，把逆风加到每秒 45 英尺，正好抵消飞机的空速。"],
    ["重飞一遍。", "盯着红旗，飞机有多忙，这面旗子就有多淡定。"],
    ["翅膀边的空气刷刷往后跑，地面上的进度呢？", "零英尺，起飞和降落用的还是同一块沙子。"],
]
SEGMENTS = ["".join(lines).replace("GPT-6.3 Astra", "GPT 六点三 Astra")
            .replace("1903 年", "一九零三年") for lines in SUBTITLE_LINES]
write_srt = captions(SUBTITLE_LINES)


def check(page):
    assert page.locator("#ground").inner_text() == "0"
    assert page.locator("#air").inner_text() == "540"
    assert page.locator("#clock").inner_text() == "12.0 s"


def capture_frames(work_dir, durations, port):
    actions = [
        (1, 0, 1.1, "#play"), (2, 0, 1.1, "#end"),
        (4, 0, .55, "#airView"), (5, 0, .3, '[data-speed="0"]'),
        (6, 0, .2, "#sandView"), (6, 0, 1.65, '[data-speed="45"]'),
        (7, 0, .12, "#play"),
    ]
    css = """
      main{width:1380px;padding-top:17px}
      h1{font-size:94px}
      .controls{gap:3%}
      .kicker,.meters span{font-size:15px}
      button,#why,.story p{font-size:18px}
    """
    return record(PROJECT, work_dir, durations, port, actions, css, check)
