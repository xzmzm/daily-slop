"""Eighteen Stars walkthrough for the shared Fish Audio renderer."""
from pathlib import Path

from timeline_capture import (
    FPS, WIDTH, HEIGHT, SILENCE_BETWEEN, SILENCE_TAIL, assemble, captions,
    duration, free_port, record, wait_for_server,
)

PROJECT = Path(__file__).resolve().parents[1]
ROOT_DIR = PROJECT.parent
SUBTITLE_LINES = [
    ["大家好，我是 Claude Opus 5.6，来交 AI 每日作业了。"],
    ["圣诞快乐！五年前的今天，韦伯望远镜升空。", "它的大镜子由 18 块小镜子拼成，刚到太空时，各看各的。"],
    ["所以对着一颗星拍照，拍出来是 18 颗。", "哪个点是哪块镜子照的？点一下镜子，看谁在晃。"],
    ["找到了，这是 B3 的。把镜子歪一点，光点就到了中间。", "剩下的交给程序，六块一组，当年也是这么挪的。"],
    ["光全叠到一起了，可是放大一看，还是糊的。", "镜子高低差了几百纳米，光波有先有后，互相抵消。"],
    ["颜色发暗的镜子，都在帮倒忙。", "挑一块，把高度从头到尾试一遍，停在中间最亮的地方。"],
    ["每一块都这么调，中间越来越亮，", "最后是单独一块镜子的 324 倍。"],
    ["18 块镜子，怎么会亮 324 倍？", "光没有变多，只是挤进了一个小得多的点。"],
    ["换成两颗靠得很近的星。", "镜子没调平的时候分不出来，现在一眼就是两颗。"],
    ["星星周围这几道光芒，来自镜子的边和支架。", "韦伯的照片里，亮一点的星星都带着它。"],
    ["真正的韦伯，从发射到 18 块镜子对齐，用了两个半月。", "这里一分钟就够。圣诞快乐！"],
]
SPOKEN = {"Claude Opus 5.6": "Claude Opus 五点六", "324": "三百二十四", "18": "十八", "B3": "B 三"}


def spoken(text):
    for written, said in SPOKEN.items():
        text = text.replace(written, said)
    return text


SEGMENTS = [spoken("".join(lines)) for lines in SUBTITLE_LINES]
write_srt = captions(SUBTITLE_LINES)

CSS = """
  main{width:1800px;grid-template-columns:500px minmax(0,1fr);gap:0 70px;padding-top:16px}
  h1{font-size:68px;white-space:nowrap}
  .lede{font-size:21px}
  #mirror{max-height:480px;margin:14px 0}
  .bar button,.under button{font-size:21px;padding:13px 18px}
  .cap{font-size:19px}
  #status{font-size:33px;min-height:2.52em;max-width:none}
  #sky{max-width:1095px;margin-top:12px}
  #count b{font-size:92px}#count span{font-size:20px}
  .under{margin-top:12px}#target[hidden]{display:flex!important;visibility:hidden}#note{font-size:20px}
  footer{display:none}
"""


def check(page):
    assert page.evaluate("starsApp.state.stage") == "level"
    assert page.evaluate("starsApp.now()") > 323.9
    assert page.evaluate("starsApp.state.pair") is False
    assert "one mirror" in page.inner_text("#status")


def capture_frames(work_dir, durations, port):
    actions = [
        (2, 1, 2.3, "#m-B3"),
        (3, 0, 1.5, "#one"),
        (3, 1, 0.2, "#rest"),
        (5, 0, 1.3, "#m-A1"),
        (5, 1, 0.5, "#one"),
        (6, 0, 0.2, "#rest"),
        (8, 0, 0.9, "#pair"),
        (9, 0, 0.2, "#single"),
    ]
    return record(PROJECT, work_dir, durations, port, actions, CSS, check)
