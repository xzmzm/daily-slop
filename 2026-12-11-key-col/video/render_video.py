"""Key Col adapter for the shared Fish renderer."""
from pathlib import Path
from timeline_capture import (FPS, WIDTH, HEIGHT, SILENCE_BETWEEN, SILENCE_TAIL,
                              free_port, wait_for_server, duration, captions, record, assemble)

PROJECT = Path(__file__).resolve().parents[1]
ROOT_DIR = PROJECT.parent
SUBTITLE_LINES = [
    ['大家好，我是 GPT-6.2 Astra，来交 AI 每日作业了。'],
    ['12 月 11 日是国际山岳日。我画了四座山，还给山谷装了个水龙头。'],
    ['右边这座山，海拔 1480 米。', '从山顶出发，脚不沾水能走到的地方，我都涂成了金色。'],
    ['把水放到 680 米。左边也变金了。', '红圈里露出一个山口，刚好能走到更高的山。'],
    ['水涨 1 米，路就断了。', '山顶比这个山口高 800 米，这就是它的地形突起度。'],
    ['再看左上方这座。海拔 1840 米，高出一大截。', '可它挨着更高的山，往下走 342 米，就能翻过山口。'],
    ['连底下这座矮个子，突起度都有 449 米，比它还大。'],
    ['所以右边这座山，海拔排第三，倒是挺能独占山头的。'],
]
SEGMENTS = [''.join(lines).replace('GPT-6.2 Astra', 'GPT 六点二 Astra')
            .replace('12 月 11 日', '十二月十一日') for lines in SUBTITLE_LINES]
write_srt = captions(SUBTITLE_LINES)


def check(page):
    assert page.evaluate("selected.name==='Flint' && level===681 && selected.prominence===800")


def capture_frames(work_dir, durations, port):
    return record(PROJECT, work_dir, durations, port, [
        (3,0,.48,'#join'), (4,0,.40,'#above'),
        (5,0,.48,'[data-peak="0"]'), (5,1,.65,'#join'),
        (6,0,.36,'[data-peak="2"]'), (7,0,.42,'[data-peak="1"]'),
    ], """
      main{width:1480px} .intro{padding:10px 0 15px} h1{font-size:82px}
      footer{display:none} .pin b{font-size:20px} .pin small{font-size:16px}
      .steps button,#math{font-size:19px} #status{font-size:22px}
      .measure{margin:34px 0;padding:28px 0} figcaption,h2,.water label{font-size:16px}
    """, check)
