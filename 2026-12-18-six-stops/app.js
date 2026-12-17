// Joining types follow Unicode ArabicShaping.txt: D joins both sides,
// R joins only to the letter before it (its right), U never joins.
const LETTERS = [
  ["ا", "alif", "R"], ["ب", "bā’", "D"], ["ت", "tā’", "D"], ["ث", "thā’", "D"],
  ["ج", "jīm", "D"], ["ح", "ḥā’", "D"], ["خ", "khā’", "D"], ["د", "dāl", "R"],
  ["ذ", "dhāl", "R"], ["ر", "rā’", "R"], ["ز", "zāy", "R"], ["س", "sīn", "D"],
  ["ش", "shīn", "D"], ["ص", "ṣād", "D"], ["ض", "ḍād", "D"], ["ط", "ṭā’", "D"],
  ["ظ", "ẓā’", "D"], ["ع", "‘ayn", "D"], ["غ", "ghayn", "D"], ["ف", "fā’", "D"],
  ["ق", "qāf", "D"], ["ك", "kāf", "D"], ["ل", "lām", "D"], ["م", "mīm", "D"],
  ["ن", "nūn", "D"], ["ه", "hā’", "D"], ["و", "wāw", "R"], ["ي", "yā’", "D"],
  ["ة", "tā’ marbūṭa", "R"], ["ء", "hamza", "U"],
];
const INFO = Object.fromEntries(LETTERS.map(([c, name, type]) => [c, { name, type }]));
const ZWJ = "‍";
const $ = id => document.getElementById(id);
let text = "سلام";

// Each letter: does it connect to the previous one, and to the next one?
function analyse(chars) {
  return chars.map((c, i) => {
    const t = INFO[c].type, prev = chars[i - 1] && INFO[chars[i - 1]].type,
      next = chars[i + 1] && INFO[chars[i + 1]].type;
    const back = prev === "D" && (t === "D" || t === "R");
    const fwd = t === "D" && (next === "D" || next === "R");
    const form = back && fwd ? "medial" : back ? "final" : fwd ? "initial" : "isolated";
    return { c, ...INFO[c], back, fwd, form };
  });
}

function pieces(cells) {
  const out = [];
  cells.forEach(cell => cell.back ? out[out.length - 1].push(cell) : out.push([cell]));
  return out;
}

const glyph = ({ c, form }) => form === "initial" ? c + ZWJ : form === "medial" ? ZWJ + c + ZWJ
  : form === "final" ? ZWJ + c : c;

function render() {
  const chars = [...text];
  const cells = analyse(chars), groups = pieces(cells);
  const joins = cells.filter(c => c.back).length;
  $("letters").textContent = chars.length;
  $("joins").textContent = joins;
  $("pieces").textContent = groups.length;
  const word = $("word");
  word.replaceChildren(...groups.map((g, i) => {
    const s = document.createElement("span");
    s.className = "piece";
    s.dataset.n = i + 1;
    s.textContent = g.map(x => x.c).join("");
    return s;
  }));
  if (!chars.length) word.innerHTML = '<span class="empty" dir="ltr">Tap letters below to write a word</span>';
  const stops = cells.filter(c => c.type !== "D" && cells.indexOf(c) < cells.length - 1);
  $("caption").textContent = !chars.length ? "" : groups.length === 1
    ? `One piece: the pen never lifts across ${chars.length} letter${chars.length > 1 ? "s" : ""}.`
    : joins === 0 ? `No joins at all: ${chars.length} letters, ${groups.length} separate pieces.`
    : `${groups.length} pieces. The pen lifts after ${stops.map(s => s.name).join(", ")}.`;
  $("cards").replaceChildren(...cells.map((cell, i) => {
    const li = document.createElement("li");
    if (cell.type !== "D") li.className = "stop";
    li.innerHTML = `<span class="g" lang="ar"></span><span class="nm"></span><span class="fm"></span>`;
    li.querySelector(".g").textContent = glyph(cell);
    li.querySelector(".nm").textContent = cell.name;
    li.querySelector(".fm").textContent = cell.form;
    if (!cell.fwd && i < cells.length - 1) {
      const lift = document.createElement("span");
      lift.className = "lift";
      lift.title = "pen lifts";
      li.append(lift);
    }
    return li;
  }));
}

$("keys").replaceChildren(...LETTERS.map(([c, name, type]) => {
  const b = document.createElement("button");
  b.textContent = c;
  b.dataset.letter = c;
  b.title = name;
  b.setAttribute("aria-label", name);
  if (type !== "D") b.classList.add("stop");
  b.onclick = () => { if ([...text].length < 12) text += c; render(); };
  return b;
}));
document.querySelectorAll("[data-word]").forEach(b => b.onclick = () => { text = b.dataset.word; render(); });
$("back").onclick = () => { text = [...text].slice(0, -1).join(""); render(); };
$("clear").onclick = () => { text = ""; render(); };
const mark = () => document.body.classList.toggle("marked", $("mark").checked);
$("mark").onchange = mark;
mark();
render();
