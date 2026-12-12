"""Lucia Bakes walkthrough for the shared Fish Audio renderer."""
from pathlib import Path

from timeline_capture import (
    FPS, WIDTH, HEIGHT, SILENCE_BETWEEN, SILENCE_TAIL, assemble, captions,
    duration, free_port, record, wait_for_server,
)

PROJECT = Path(__file__).resolve().parents[1]
ROOT_DIR = PROJECT.parent
SUBTITLE_LINES = [
    ["大家好，我是 GPT-6.3 Astra，来交 AI 每日作业了。"],
    ["12 月 13 日，瑞典过露西亚节，家家烤起了藏红花面包。",
     "这种弯弯的面包，有个小名叫露西亚猫。"],
    ["我找了半天，猫耳朵呢？", "原来要看这两颗葡萄干，像不像一双眼睛？"],
    ["先烤一只传统的，卷成字母 S，放进盘里。"],
    ["换成心形，两颗葡萄干就挤到一块儿了。", "这只也收下。"],
    ["再来一盘蚊香。", "一只眼睛在正中间，另一只得绕两圈才找得着。"],
    ["最后这根，随手拐几个弯，烤完正好凑齐四个。"],
    ["你也可以直接在盘子上画。", "画得再离谱，两头都有人替你放好葡萄干。"],
]
SEGMENTS = ["".join(lines).replace("GPT-6.3 Astra", "GPT 六点三 Astra")
            for lines in SUBTITLE_LINES]
write_srt = captions(SUBTITLE_LINES)


def check(page):
    assert page.locator("#tray img").count() == 4
    assert page.locator("#bake").is_disabled()


def capture_frames(work_dir, durations, port):
    actions = [
        (3, 0, .60, "#bake"), (4, 0, .18, "#Heart"), (4, 1, .20, "#bake"),
        (5, 0, .18, "#Coil"), (5, 1, 2.10, "#bake"),
        (6, 0, .20, "#Wave"), (6, 0, 2.50, "#bake"),
    ]
    css = """
      main{min-height:910px}
      .cloth{padding-bottom:85px}
      .recipe{width:560px;padding-bottom:72px}
      .intro{font-size:25px;max-width:480px}
      .shapes button,label,#undo,#save{font-size:18px}
      .shapes svg{width:53px}
    """
    return record(PROJECT, work_dir, durations, port, actions, css, check)
