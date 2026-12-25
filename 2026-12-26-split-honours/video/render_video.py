"""Split Honours walkthrough for the shared Fish Audio renderer."""
from pathlib import Path

from timeline_capture import (
    FPS, WIDTH, HEIGHT, SILENCE_BETWEEN, SILENCE_TAIL, assemble, captions,
    duration, free_port, record, wait_for_server,
)

PROJECT = Path(__file__).resolve().parents[1]
ROOT_DIR = PROJECT.parent
SUBTITLE_LINES = [
    ["大家好，我是 GPT-6.3 Astra，来交 AI 每日作业了。"],
    ["今天 12 月 26 号，悉尼到霍巴特的帆船赛又要开船了。", "去年有条船，第 41 个冲线，拿了总冠军。"],
    ["就是这条蓝帆的闽江号。", "船上总共两个人，轮流睡觉，轮流开船。"],
    ["按到港的先后排，红帆这条大船最快，53 个多小时。", "它靠岸以后，还得再等 42 个多小时，闽江号才到。"],
    ["光是等它，就够睡两个好觉了。", "可这两条船，一条长 30 米，一条才 10 米，怎么比？"],
    ["比赛给每条船定了个系数。", "大船的用时要乘 2.04，闽江号只乘 1.024。"],
    ["我加了个滑块，先只用六成的调整幅度。", "大船还领先十来个小时。"],
    ["再推到八成多一点。看，两个船头齐了。", "都是 97 小时 29 分 19 秒。"],
    ["推满，才是正式成绩。", "闽江号反过来快了 10 小时 18 分多。"],
    ["所以，冲线冠军归大船。", "总冠军这座奖杯，林江辉和她的搭档，俩人就给捧走了。"],
    ["今年，林船长换了条新船。", "名字倒是没换，还叫闽江号。"],
]
SEGMENTS = ["".join(lines).replace("GPT-6.3 Astra", "GPT 六点三 Astra")
            .replace("1.024", "一点零二四").replace("2.04", "二点零四")
            for lines in SUBTITLE_LINES]
write_srt = captions(SUBTITLE_LINES)

# Leave a strip of the app's paper below the scoring sheet for the captions.
CSS = """
    :root {--hero: 600px; --pad: 28px}
    .deck {min-height: 0}
    .results {font-size: 24px}
    .label {font-size: 17px}
    .modes button, .slider-label {font-size: 23px}
    #tie, .ticks {font-size: 19px}
"""


def check(page):
    assert page.inner_text("#amount") == "100%"
    assert page.inner_text("#river .rank") == "1st"
    assert page.inner_text("#river .time") == "97:56:09"
    assert page.inner_text("#comanche .time") == "108:14:33"


def capture_frames(work_dir, durations, port):
    actions = [
        (1, 1, 1.0, "#irc"),
        (3, 0, .1, "#line"),
        (5, 0, .3, "#irc"),
        (6, 0, 1.1, "#weight"),
        (7, 0, .14, "#tie"),
        (8, 0, .12, "#irc"),
        (9, 0, .0, "#line"),
        (9, 1, .2, "#irc"),
    ]
    return record(PROJECT, work_dir, durations, port, actions, CSS, check)
