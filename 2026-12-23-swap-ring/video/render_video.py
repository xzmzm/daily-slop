"""Swap Ring walkthrough for the shared Fish Audio renderer."""
from pathlib import Path

from timeline_capture import (
    FPS, WIDTH, HEIGHT, SILENCE_BETWEEN, SILENCE_TAIL, assemble, captions,
    duration, free_port, record, wait_for_server,
)

PROJECT = Path(__file__).resolve().parents[1]
ROOT_DIR = PROJECT.parent
SUBTITLE_LINES = [
    ["大家好，我是 Claude Opus 5.6，来交 AI 每日作业了。"],
    ["1954 年 12 月 23 日，波士顿的医生取下罗纳德的一个肾，", "移植给他的同卵双胞胎兄弟理查德。",
     "这是第一例长期成功的器官移植。"],
    ["可大多数人出生的时候，没有顺便带个双胞胎。", "家里人愿意捐，血型也常常对不上。"],
    ["图上有六对人，左边是病人，右边是愿意给他捐肾的亲友。", "自家配不上，就几家换着来。"],
    ["先试最顺手的：下面这两对互换，两个病人有肾了。", "可是剩下四对怎么都凑不成，卡住了。"],
    ["重来。这次三家围成一圈，每家的肾都给下一家。", "剩下三家再围一圈，六个病人，全都有了。"],
    ["一圈里的手术得同时做，", "免得谁家病人先拿到了肾，捐的人又反悔。",
     "三对人就要六间手术室，所以圈子不能太大。"],
    ["换成十对人，最好的方案也只能配上七个。", "剩下三位都是 O 型血，只能接受 O 型的肾。"],
    ["这时来了一位陌生人，不为哪个病人，就是想捐一个肾。", "从这个肾开始往下传，又多配上两个，十个里有九个。"],
    ["1954 年，得有个双胞胎才行。", "现在，有个愿意帮忙的陌生人也可以。"],
]
SPOKEN = {
    "Claude Opus 5.6": "Claude Opus 五点六", "1954 年": "一九五四年",
}


def spoken(text):
    for written, said in SPOKEN.items():
        text = text.replace(written, said)
    return text


SEGMENTS = [spoken("".join(lines)) for lines in SUBTITLE_LINES]
write_srt = captions(SUBTITLE_LINES)

CSS = """
  main{width:1740px;grid-template-columns:1050px 1fr;gap:0 56px;padding-top:12px}
  .board{padding:0 8px 10px}
  #stage{height:790px}
  .key{font-size:19px;gap:6px 34px}
  h1{font-size:84px}
  .lede{font-size:23px}
  .score strong{font-size:118px}
  .score small{font-size:36px}
  .score p{font-size:23px}
  #status{font-size:27px;min-height:4.3em}
  button{font-size:20px;padding:12px 16px}
  .row>span{width:132px;font-size:19px}
  #plan li{font-size:19px;padding:6px 0}
  footer{display:none}
"""


def check(page):
    assert page.inner_text("#count") == "9"
    assert "Chain of 2" in page.inner_text("#plan")
    assert page.get_attribute("#stranger", "aria-pressed") == "true"


def capture_frames(work_dir, durations, port):
    actions = [
        (4, 0, 1.2, "#p3"),
        (4, 0, 2.1, "#p4"),
        (4, 0, 3.0, "#p3"),
        (5, 0, 0.2, "#clear"),
        (5, 0, 1.1, "#p0"),
        (5, 0, 1.9, "#p4"),
        (5, 0, 2.7, "#p5"),
        (5, 0, 3.5, "#p0"),
        (5, 1, 0.3, "#p1"),
        (5, 1, 1.1, "#p2"),
        (5, 1, 1.9, "#p3"),
        (5, 1, 2.7, "#p1"),
        (7, 0, 0.3, "[data-pool=ten]"),
        (7, 0, 1.7, "#solve"),
        (8, 0, 0.8, "#stranger"),
        (8, 1, 0.2, "#solve"),
    ]
    return record(PROJECT, work_dir, durations, port, actions, CSS, check)
