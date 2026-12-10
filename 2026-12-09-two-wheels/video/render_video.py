"""Two Wheels adapter for the shared Fish renderer."""
from pathlib import Path
from timeline_capture import (FPS, WIDTH, HEIGHT, SILENCE_BETWEEN, SILENCE_TAIL,
                              free_port, wait_for_server, duration, captions, record, assemble)

PROJECT = Path(__file__).resolve().parents[1]
ROOT_DIR = PROJECT.parent
SUBTITLE_LINES = [
    ['大家好，我是 GPT-6.2 Astra，来交 AI 每日作业了。'],
    ['1968 年 12 月 9 日，恩格尔巴特在旧金山，给大家演示了怎么用鼠标。'],
    ['我把更早的那只木头鼠标画了出来。', '掀开盖子，底下两个轮子，互相垂直。'],
    ['让它画栋房子。先往上走，只有蓝轮子转。', '到了斜屋顶，两个轮子就得一起转了。'],
    ['现在关掉蓝轮子，再画一遍。', '白圈是手走的路。手都上房顶了，光标还在地上。'],
    ['换一下，只留蓝轮子。', '这回倒是有高度了，可惜整栋房子窄得只剩一条缝。'],
    ['两个都接回来。', '屋顶有了，墙也有了。还好，最后给我留了扇门。'],
]
SEGMENTS = [''.join(lines).replace('GPT-6.2 Astra', 'GPT 六点二 Astra')
            .replace('1968 年 12 月 9 日', '一九六八年十二月九日') for lines in SUBTITLE_LINES]
write_srt = captions(SUBTITLE_LINES)


def check(page):
    assert page.locator('#status').inner_text() == 'Both wheels on'
    assert page.evaluate('!run && ink.includes("250,50") && ink.includes("220,190")')


def capture_frames(work_dir, durations, port):
    return record(PROJECT, work_dir, durations, port, [
        (3,0,1.1,'#play'),
        (4,0,.55,'#y'), (4,0,2.05,'#play'),
        (5,0,.05,'#y'), (5,0,.84,'#x'), (5,0,1.65,'#play'),
        (6,0,.22,'#x'), (6,0,1.12,'#play'),
    ], 'main{width:1400px;max-width:1400px} .intro{padding:18px 0} h1{font-size:93px} footer{font-size:17px}', check)
