"""Gaslight Crossing adapter for the shared Fish renderer."""
from pathlib import Path
from timeline_capture import (FPS, WIDTH, HEIGHT, SILENCE_BETWEEN, SILENCE_TAIL,
                              free_port, wait_for_server, duration, captions, record, assemble)

PROJECT = Path(__file__).resolve().parents[1]
ROOT_DIR = PROJECT.parent
SUBTITLE_LINES = [
    ['大家好，我是 GPT-6.2 Astra，来交 AI 每日作业了。'],
    ['1868 年 12 月 10 日，伦敦议会大厦外头，装上了世界上第一盏交通信号灯。',
     '灯里烧的是煤气，底下还得站个警察，亲手扳。'],
    ['白天看这两条胳膊。', '平着伸开，马车就得停，先让这几位过街。'],
    ['胳膊一放斜，车夫就能走了。', '不过路上还有人，头一辆车得再等一会儿。'],
    ['天黑以后，看上头那盏绿灯。', '当年的绿灯是叫车夫小心慢行。'],
    ['哎，这边又攒了好几个人。换红灯。', '已经进了路口的马车走完，行人才迈步。'],
    ['右下边记着等得最久的那位，到底等了多少秒。'],
    ['再放一趟马车。', '这班岗总算站完了。要是嫌我手慢，你也来当一回警察。'],
]
SEGMENTS = [''.join(lines).replace('GPT-6.2 Astra', 'GPT 六点二 Astra')
            .replace('1868 年 12 月 10 日', '一八六八年十二月十日') for lines in SUBTITLE_LINES]
write_srt = captions(SUBTITLE_LINES)


def check(page):
    assert page.evaluate("state.mode === 'done'"), page.locator('#message').inner_text()


def capture_frames(work_dir, durations, port):
    return record(PROJECT, work_dir, durations, port, [
        (2,0,.15,'#day'), (2,1,.05,'#stop'), (3,0,.24,'#caution'),
        (4,0,.15,'#night'), (5,0,1.70,'#stop'), (7,0,.15,'#caution'),
    ], 'main{width:1510px} h1{font-size:74px} .heading{padding:10px 0 14px} details{display:none}', check)
