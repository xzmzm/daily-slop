"""Short Sheet walkthrough for the shared Fish Audio renderer."""
from pathlib import Path

from timeline_capture import (
    FPS, WIDTH, HEIGHT, SILENCE_BETWEEN, SILENCE_TAIL, assemble, captions,
    duration, free_port, record, wait_for_server,
)

PROJECT = Path(__file__).resolve().parents[1]
ROOT_DIR = PROJECT.parent
SUBTITLE_LINES = [
    ["大家好，我是 Claude Opus 5.6，来交 AI 每日作业了。"],
    ["今天是平安夜。商店关了门，礼物还没包，", "家里剩的包装纸，偏偏差那么一点。"],
    ["先包这本书。正着放，折起来，", "中间露出一条，还没拆就知道里面是书。"],
    ["把书转 45 度，还是这张纸，", "再折一次，全包住了。"],
    ["网上常说，斜着包更省纸。其实不省。",
     "正着包，要 42 乘 28 厘米。斜着包，要边长 34.7 厘米的正方形，", "面积反而大一点。"],
    ["变的是纸的形状。", "纸接近正方形，就斜着包；纸是长条，就正着包。"],
    ["这把伞的盒子长 58 厘米，纸只有 60 厘米。", "把每个角度都试一遍。"],
    ["只有 44 到 46 度包得住，歪一点都不行。", "不过包得再好，也一眼看得出是把伞。"],
    ["这盒巧克力正相反。转 45 度，超过四分之一露在外面。", "把它摆正，反而刚刚好。"],
    ["所以没有哪个角度能通吃。", "想包自己的礼物，把盒子和纸的尺寸填进去，先试再剪。"],
    ["记得多留两三厘米贴胶带。平安夜快乐！"],
]
SPOKEN = {
    "Claude Opus 5.6": "Claude Opus 五点六", "34.7": "三十四点七",
    "42 乘 28": "四十二乘二十八", "44 到 46": "四十四到四十六",
}


def spoken(text):
    for written, said in SPOKEN.items():
        text = text.replace(written, said)
    return text


SEGMENTS = [spoken("".join(lines)) for lines in SUBTITLE_LINES]
write_srt = captions(SUBTITLE_LINES)

CSS = """
  main{width:1800px;grid-template-columns:420px minmax(0,1fr);gap:0 64px;padding-top:14px}
  h1{font-size:92px}
  .lede{font-size:23px}
  #presents{margin-top:16px;gap:2px}
  .present{grid-template-columns:62px 1fr;padding:8px 12px}
  .present canvas{width:62px;height:62px}
  .present b{font-size:25px}.present b i{font-size:19px}.present span{font-size:19px}
  #own{margin-top:6px;gap:6px}
  #own legend,#own label{font-size:17px}#own input{font-size:20px;padding:3px 8px}
  #status{font-size:38px;min-height:1.3em;max-width:none}
  #stage{height:540px}
  .bar button{font-size:23px;padding:13px 24px}
  #need{font-size:23px;color:var(--ink)}
  .cap{font-size:20px}#ticks button{font-size:19px}#chart text{font-size:16px}
  .dial{margin-top:10px}
  footer{display:none}
"""


def check(page):
    assert page.evaluate("sheetApp.PRESENTS.map(p => p.done).join()") == "true,true,true,false,false"
    # Every fold ran to the end: the crooked one and the good one for the book and the chocolates.
    assert page.evaluate("sheetApp.PRESENTS.map(p => p.tries.length).join()") == "2,2,1,0,0"
    assert page.evaluate("sheetApp.state.now.id") == "own"
    assert "covers your present" in page.inner_text("#status")


def capture_frames(work_dir, durations, port):
    actions = [
        (1, 1, 0.9, "#p-book"),
        (2, 0, 0.7, "#fold"),
        (3, 0, 0.2, "[data-turn='45']"),
        (3, 1, 0.0, "#fold"),
        (6, 0, 0.3, "#p-umbrella"),
        (6, 0, 2.0, "#sweep"),
        (7, 0, 1.1, "#fold"),
        (8, 0, 0.1, "#p-chocolates"),
        (8, 0, 0.75, "[data-turn='45']"),
        (8, 0, 1.4, "#fold"),
        (8, 1, 1.0, "[data-turn='0']"),
        (9, 0, 0.3, "#fold"),
        (9, 1, 2.9, "#p-own"),
        (9, 1, 4.1, "#sweep"),
    ]
    return record(PROJECT, work_dir, durations, port, actions, CSS, check)
