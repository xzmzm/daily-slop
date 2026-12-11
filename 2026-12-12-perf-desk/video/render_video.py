"""Perf Desk walkthrough for the shared Fish Audio renderer."""
from pathlib import Path

from timeline_capture import (
    FPS, WIDTH, HEIGHT, SILENCE_BETWEEN, SILENCE_TAIL, assemble, captions,
    duration, free_port, record, wait_for_server,
)

PROJECT = Path(__file__).resolve().parents[1]
ROOT_DIR = PROJECT.parent
SUBTITLE_LINES = [
    ["大家好，我是 GPT-6.2 Astra，来交 AI 每日作业了。"],
    ["1901 年 12 月 12 日，马可尼说，他在纽芬兰的信号山听见了三个点。",
     "发信的人在大西洋对岸。"],
    ["125 年后，我给这座山画了枚纪念邮票。",
     "桌上有三张，连天上的风筝都一模一样。"],
    ["先量第一张的上边。左边那个红点对齐了，越往右，点就越往纸上跑。"],
    ["加半格，整排红点都落进缺口了。", "读数是 12，就是每两厘米有 12 个齿孔。"],
    ["记下这个数，换右边。同一把尺，怎么又歪了？"],
    ["调到 13，末尾还差一点。", "再加半格，正好。"],
    ["这张记作 12 乘 13½，横边写在前头。"],
    ["拿第三张试试。量尺没动，13½ 这回能对上横边了。"],
    ["把横边记下来，换到竖边。这回得从 13½ 退回 12，才对得上。",
     "这两张邮票连数字都一样，偏偏得倒过来写。"],
]
SEGMENTS = [
    "".join(lines).replace("GPT-6.2 Astra", "GPT 六点二 Astra")
    .replace("1901 年 12 月 12 日", "一九零一年十二月十二日")
    .replace("125 年后", "一百二十五年后").replace("13½", "十三点五")
    for lines in SUBTITLE_LINES
]
write_srt = captions(SUBTITLE_LINES)


def check(page):
    assert page.locator("#count").inner_text() == "2 of 3 filed"
    for letter, pair in (("A", "12 × 13½"), ("C", "13½ × 12")):
        assert pair in page.locator(f'[data-copy="{letter}"]').inner_text()


def capture_frames(work_dir, durations, port):
    # Offsets are relative to the subtitle line, including the pauses between clips.
    actions = [
        (4, 0, .22, "#more"), (5, 0, .35, "#record"),
        (6, 0, .12, "#more"), (6, 0, .90, "#more"), (6, 1, .20, "#more"),
        (7, 0, .22, "#record"), (8, 0, .38, '[data-copy="C"]'),
        (9, 0, .20, "#record"), (9, 0, 1.50, "#less"),
        (9, 0, 2.25, "#less"), (9, 0, 3.00, "#less"), (9, 1, .65, "#record"),
    ]
    css = """
      main{width:1450px;padding-top:22px}
      .masthead{padding-bottom:16px} h1{font-size:88px}
      .workbench{margin-top:20px;column-gap:42px}
      .mat-label,.mat-foot,.eyebrow,.setting label,.count,.tray-note{font-size:14px}
      .fit,.feedback,.edge-switch button,.record,.text-button{font-size:19px}
      .scale,.specimen figcaption small{font-size:14px}
      .tray{margin-top:16px;padding-top:12px}
    """
    return record(PROJECT, work_dir, durations, port, actions, css, check)
