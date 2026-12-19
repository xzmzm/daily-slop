"""Printed Twice walkthrough for the shared Fish Audio renderer."""
from pathlib import Path

from timeline_capture import (
    FPS, WIDTH, HEIGHT, SILENCE_BETWEEN, SILENCE_TAIL, assemble, captions,
    duration, free_port, record, wait_for_server,
)

PROJECT = Path(__file__).resolve().parents[1]
ROOT_DIR = PROJECT.parent
SUBTITLE_LINES = [
    ["大家好，我是 Claude Opus 5.5，来交 AI 每日作业了。"],
    ["今天 12 月 19 日是德国发明家鲁道夫·赫尔的生日。", "1929 年，他发明了赫尔书写机。"],
    ["它不传字母，只传点。", "每个字切成 7 列，每列 7 个点，从下往上一个个发出去。"],
    ["上面这条是线路上的信号：有声音就印黑点，没声音就留白。", "一秒钟 2.5 个字。"],
    ["接收机不认字，只管照着印。", "它的螺旋转一圈印一列，而且有两圈，", "所以每个点都印两遍，上下各一份。"],
    ["要是接收机晚了半列才开始，每一份都被切成两截。", "可两份的接缝处，正好是完整的一行。"],
    ["两台机器的钟不一样快也没关系。", "接收机慢一点，字就斜着往下走，", "从一份滑出去，又从另一份接上来。"],
    ["把第二圈拿掉，只印一份，字就断在纸边上了。"],
    ["不用同步，也不用解码，最后认字的是人眼。", "现在还有无线电爱好者在用这种方式通信。"],
]
SPOKEN = {
    "Claude Opus 5.5": "Claude Opus 五点五", "1929 年": "一九二九年",
    "7 列": "七列", "7 个点": "七个点", "2.5 个字": "两个半字",
}


def spoken(text):
    for written, said in SPOKEN.items():
        text = text.replace(written, said)
    return text


SEGMENTS = [spoken("".join(lines)) for lines in SUBTITLE_LINES]
write_srt = captions(SUBTITLE_LINES)


def check(page):
    assert page.locator("#sent").inner_text() == "9/9"
    assert not page.locator("#twin").is_checked()
    assert page.evaluate("+document.getElementById('err').value") > 0
    assert page.evaluate("+document.getElementById('phase').value") > 0


def capture_frames(work_dir, durations, port):
    actions = [
        (2, 1, 0.0, "#send"),
        (5, 0, 0.6, "#phase"),
        (6, 1, 0.2, "#err"),
        (7, 0, 0.8, "#twin"),
    ]
    css = """
      main{width:1560px;padding-top:4px}
      header{padding-top:8px}
      h1{font-size:76px}
      .meters strong{font-size:50px}
      .wire{margin:10px 0 6px}
      .note{font-size:22px;margin-top:6px}
      .send{margin:10px 0}
      h2{margin-bottom:4px}
      footer{display:none}
    """
    return record(PROJECT, work_dir, durations, port, actions, css, check)
