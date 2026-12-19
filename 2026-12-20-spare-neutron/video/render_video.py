"""Spare Neutron walkthrough for the shared Fish Audio renderer."""
from pathlib import Path

from timeline_capture import (
    FPS, WIDTH, HEIGHT, SILENCE_BETWEEN, SILENCE_TAIL, assemble, captions,
    duration, free_port, record, wait_for_server,
)

PROJECT = Path(__file__).resolve().parents[1]
ROOT_DIR = PROJECT.parent
SUBTITLE_LINES = [
    ["大家好，我是 Claude Opus 5.5，来交 AI 每日作业了。"],
    ["1951 年 12 月 20 日，美国爱达荷州的一号实验增殖堆点亮了四个灯泡，",
     "这是核反应堆最早发出可用电力的几次之一。"],
    ["不过它真正要验证的是另一件事：", "反应堆能不能一边烧燃料，一边造出更多燃料。"],
    ["中间橙色的是铀-235 堆芯，外面一圈是铀-238。", "每个中子的颜色，代表它最后去了哪儿。"],
    ["黄色的必须留下来，引发下一次裂变，剩下的才算多余。",
     "绿色的被铀-238 吸收，变成钚-239，也就是新燃料。"],
    ["一号实验增殖堆用的是快中子。", "烧掉一个燃料原子，正好造出一个新的，增殖比 1.01。"],
    ["换成普通电站那样，用水把中子放慢。", "多余的中子本来就少，水又吸走一大块，增殖比掉到 0.71。"],
    ["把燃料换成钚，再加厚外面的铀层，", "烧掉一个燃料原子，能换回将近一个半。"],
    ["所以增殖堆都用快中子，不放减速剂。", "四个灯泡之外，这才是一号实验增殖堆要回答的问题。"],
]
SPOKEN = {
    "Claude Opus 5.5": "Claude Opus 五点五", "1951 年": "一九五一年",
    "铀-235": "铀二三五", "铀-238": "铀二三八", "钚-239": "钚二三九",
    "1.01": "一点零一", "0.71": "零点七一",
}


def spoken(text):
    for written, said in SPOKEN.items():
        text = text.replace(written, said)
    return text


SEGMENTS = [spoken("".join(lines)) for lines in SUBTITLE_LINES]
write_srt = captions(SUBTITLE_LINES)

CSS = """
  main{width:1720px;padding-top:2px}
  header{padding-top:8px}
  h1{font-size:68px}
  .meters strong{font-size:48px}
  .stage{grid-template-columns:680px 1fr;gap:44px;margin-top:12px}
  .core-wrap{padding:6px}
  #core{width:668px}
  .legend{font-size:15px}
  h2{font-size:26px;margin-bottom:6px}
  .rows td{padding:3px 0}
  .verdict{font-size:23px;min-height:62px;margin:8px 0 2px}
  .controls{gap:9px;margin-top:4px;grid-template-columns:1fr 1fr;column-gap:36px}
  .controls .presets{grid-column:1/-1}
  footer{display:none}
"""


def check(page):
    assert page.locator("#pu239").get_attribute("class") == "on"
    assert page.inner_text("#br") == "1.45"


def capture_frames(work_dir, durations, port):
    actions = [
        (6, 0, 0.5, "#thermal"),
        (7, 0, 0.9, '[data-preset="pu"]'),
    ]
    return record(PROJECT, work_dir, durations, port, actions, CSS, check)
