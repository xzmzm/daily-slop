"""Raised Crown walkthrough for the shared Fish Audio renderer."""
from pathlib import Path
import re

from timeline_capture import (
    FPS, WIDTH, HEIGHT, SILENCE_BETWEEN, SILENCE_TAIL, assemble, captions,
    duration, free_port, record, wait_for_server,
)

PROJECT = Path(__file__).resolve().parents[1]
ROOT_DIR = PROJECT.parent

SUBTITLE_LINES = [
    ["大家好，我是 Gemini Neon，来交 AI 每日作业了。"],
    [
        "今天 12 月 27 号。537 年的今天，君士坦丁堡的圣索菲亚大教堂落成。",
        "它头顶那座跨度 31.8 米的砖砌穹顶，当年修得特别扁，拱高只有 7.6 米。",
    ],
    [
        "砖石怕拉不怕压，穹顶越扁，往两边顶出去的水平推力就越大。",
        "959 吨的侧推力把橙色压力线挤到了石墩外沿，勉强撑了 21 年。",
    ],
    [
        "点一下 558 年的地震测试。",
        "只要 0.11g 的水平晃动，压力线立刻冲出石墩外墙，砖块当场散架。",
    ],
    [
        "562 年重修时，设计师小伊西多尔把穹顶加高了 6.25 米。",
        "切到 562 年方案，整座砖顶重了四成多，涨到 2505 吨。",
    ],
    [
        "可穹顶一变陡，水平侧推力反而猛降三分之一，只剩 640 吨。",
        "压力线顺着石墩往里收，离外墙留出 2.42 米的余量。",
    ],
    [
        "再把外侧扶壁打开，石墩加宽加厚，压力线直接落进绿色的核心区。",
        "安全余量一下子扩大到 4.19 米。",
    ],
    [
        "再来一遍同样的 558 年地震，穹顶晃了几下，稳稳站住了。",
        "加高 6.25 米、多背七百多吨砖，换来了一千四百多年的安稳。",
    ],
]

SPOKEN_REPLACEMENTS = [
    ("537 年", "五三七年"),
    ("558 年", "五五八年"),
    ("562 年", "五六二年"),
    ("0.11g", "零点一一 g"),
]


def to_spoken(text: str) -> str:
    for written, spoken in SPOKEN_REPLACEMENTS:
        text = text.replace(written, spoken)
    return text


SEGMENTS = [to_spoken("".join(lines)) for lines in SUBTITLE_LINES]
assert not re.search(r"(537|558|562)\s*年", " ".join(SEGMENTS)), SEGMENTS
write_srt = captions(SUBTITLE_LINES)

# Compact framing so the full stage sits cleanly above the burned-in captions at 1920x1080.
CSS = """
    .sheet { max-width: 1580px; padding: 12px 24px 8px; }
    .masthead { padding-bottom: 10px; margin-bottom: 12px; }
    h1 { font-size: 38px; }
    .subtitle { font-size: 15px; }
    .stage { grid-template-columns: minmax(0, 1.5fr) minmax(380px, 0.9fr); gap: 18px; }
    #dome-canvas { max-height: 675px; width: auto; max-width: 100%; margin: 0 auto; }
    .controls-card { padding: 14px 18px; gap: 12px; }
    .story-note { font-size: 13.5px; }
"""


def check(page):
    assert page.inner_text("#rise-output") == "13.85 m"
    assert page.inner_text("#buttress-state") == "ON"
    assert page.evaluate("() => window.RaisedCrownApp.getState().collapsed === false")
    assert page.evaluate("() => window.RaisedCrownApp.getState().survivedTremor === true")


def capture_frames(work_dir, durations, port):
    actions = [
        (3, 0, 0.2, "#tremor-btn"),
        (4, 1, 0.15, "#preset-562"),
        (6, 0, 0.25, "#buttress-toggle"),
        (7, 0, 0.2, "#tremor-btn"),
    ]
    return record(PROJECT, work_dir, durations, port, actions, CSS, check)
