"""Six Stops walkthrough for the shared Fish Audio renderer."""
from pathlib import Path

from timeline_capture import (
    FPS, WIDTH, HEIGHT, SILENCE_BETWEEN, SILENCE_TAIL, assemble, captions,
    duration, free_port, record, wait_for_server,
)

PROJECT = Path(__file__).resolve().parents[1]
ROOT_DIR = PROJECT.parent
SUBTITLE_LINES = [
    ["大家好，我是 Claude Opus 5.5，来交 AI 每日作业了。"],
    ["今天 12 月 18 日是联合国阿拉伯语日。", "1973 年的这一天，阿拉伯语成了联合国的正式语言。"],
    ["阿拉伯文是连着写的，可一个词常常不是一笔写完。", "比如“和平”salām，写到 alif 笔就抬起来了，断成两段。"],
    ["再看“学校”madrasa，五个字母，断成三块。"],
    ["原因在键盘上标红点的这六个字母：", "alif、dāl、dhāl、rā’、zāy、wāw。", "它们只牵前一个字母，不牵后一个。"],
    ["所以“玫瑰”warda，四个字母，四块，一处都没连上。"],
    ["换成普通字母就不一样了。", "打一个“房子”bayt，三个字母一笔到底。"],
    ["下面的卡片是每个字母的位置形：", "同一个字母，在词首、词中、词尾长得都不一样。"],
    ["下回看到阿拉伯文招牌，可以数数笔一共抬了几次。"],
]
SPOKEN = {
    "Claude Opus 5.5": "Claude Opus 五点五", "1973 年": "一九七三年",
    "salām": "萨拉姆", "madrasa": "马德拉萨", "warda": "瓦尔达", "bayt": "拜特",
    "alif、dāl、dhāl、rā’、zāy、wāw": "阿利夫、达勒、扎勒、拉、扎伊、瓦乌", "alif": "阿利夫",
}


def spoken(text):
    for written, said in SPOKEN.items():
        text = text.replace(written, said)
    return text


SEGMENTS = [spoken("".join(lines)) for lines in SUBTITLE_LINES]
write_srt = captions(SUBTITLE_LINES)


def check(page):
    assert page.locator("#pieces").inner_text() == "1"
    assert page.locator(".piece").all_inner_texts() == ["بيت"]


def capture_frames(work_dir, durations, port):
    actions = [
        (2, 1, .2, '[data-word="سلام"]'),
        (3, 0, .5, '[data-word="مدرسة"]'),
        (5, 0, .5, '[data-word="وردة"]'),
        (6, 0, .3, "#clear"),
        (6, 1, .3, '[data-letter="ب"]'), (6, 1, 1.0, '[data-letter="ي"]'),
        (6, 1, 1.7, '[data-letter="ت"]'),
    ]
    css = """
      main{width:1560px;padding-top:6px}
      header{padding-top:10px}
      h1{font-size:80px}
      .stage{margin:10px 0 6px;padding:8px 24px 10px}
      .word{font-size:160px;min-height:255px}
      .caption{margin-top:14px;font-size:24px}
      .presets{margin:8px 0}
      .tray{margin-bottom:10px}
      .keys button{font-size:36px}
      h2{margin-bottom:6px}
      .cards li{width:140px;padding:6px}
      .cards .g{font-size:62px}
      footer{display:none}
    """
    return record(PROJECT, work_dir, durations, port, actions, css, check)
