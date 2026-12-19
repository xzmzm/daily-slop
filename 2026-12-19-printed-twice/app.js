// 5×7 glyphs, rows top to bottom. Each character is sent as 7 columns:
// one blank, five glyph columns, one blank. A column is 7 dots, scanned bottom to top.
const FONT = {
  A: ".###.#...##...#######...##...##...#", B: "####.#...##...#####.#...##...#####.",
  C: ".###.#...##....#....#....#...#.###.", D: "####.#...##...##...##...##...#####.",
  E: "######....#....####.#....#....#####", F: "######....#....####.#....#....#....",
  G: ".###.#...##....#.####...##...#.####", H: "#...##...##...#######...##...##...#",
  I: ".###...#....#....#....#....#...###.", J: "..###...#....#....#....#.#..#..##..",
  K: "#...##..#.#.#..##...#.#..#..#.#...#", L: "#....#....#....#....#....#....#####",
  M: "#...###.###.#.##.#.##...##...##...#", N: "#...##...###..##.#.##..###...##...#",
  O: ".###.#...##...##...##...##...#.###.", P: "####.#...##...#####.#....#....#....",
  Q: ".###.#...##...##...##.#.##..#..##.#", R: "####.#...##...#####.#.#..#..#.#...#",
  S: ".#####....#.....###.....#....#####.", T: "#####..#....#....#....#....#....#..",
  U: "#...##...##...##...##...##...#.###.", V: "#...##...##...##...##...#.#.#...#..",
  W: "#...##...##...##.#.##.#.##.#.#.#.#.", X: "#...##...#.#.#...#...#.#.#...##...#",
  Y: "#...##...#.#.#...#....#....#....#..", Z: "#####....#...#...#...#...#....#####",
  0: ".###.#...##..###.#.###..##...#.###.", 1: "..#...##....#....#....#....#...###.",
  2: ".###.#...#....#...#...#...#...#####", 3: "#####...#...#.....#.....##...#.###.",
  4: "...#...##..#.#.#..#.#####...#....#.", 5: "######....####.....#....##...#.###.",
  6: "..##..#...#....####.#...##...#.###.", 7: "#####....#...#...#...#....#....#...",
  8: ".###.#...##...#.###.#...##...#.###.", 9: ".###.#...##...#.####....#...#..##..",
  ".": "..........................##...##..", ",": ".....................##....#...#...",
  "?": ".###.#...#....#...#...#.........#..", "!": "..#....#....#....#....#.........#..",
  "-": "...............#####...............", "/": "....#....#...#...#...#...#....#....",
  "'": "..#....#...#.......................", ":": "......##...##.........##...##......",
  "+": ".......#....#..#####..#....#.......", " ": ".".repeat(35),
};
const BAUD = 122.5, COLS = 7, ROWS = 7;
const $ = id => document.getElementById(id);
const tape = $("tape"), tctx = tape.getContext("2d");
const wire = $("wire"), wctx = wire.getContext("2d");
const C = 15, H = ROWS * C, TOP = 13, TAPE_H = 236;

const clean = s => [...s.toUpperCase()].filter(c => FONT[c]).join("").slice(0, 32);

// The transmitted stream: one boolean per element, in time order.
function elements(msg) {
  const out = [];
  for (const ch of clean(msg)) {
    const g = FONT[ch].padEnd(35, ".");
    for (let col = 0; col < COLS; col++) {
      for (let r = ROWS - 1; r >= 0; r--) {
        out.push(col > 0 && col < 6 && g[r * 5 + col - 1] === "#");
      }
    }
  }
  return out;
}

// Where the receiver's helix is when element k arrives: which tape column,
// and how far up the column (v, 0..1). The receiver runs its own clock.
function place(k, err, phase) {
  const per = COLS * (1 + err / 100);          // receiver column time in elements
  const s = k / per + phase / 100;
  const col = Math.floor(s);
  return { col, v: s - col, dv: 1 / per };
}

function rnd(k) {
  const x = Math.sin(k * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

const state = { msg: "", stream: [], sent: 0, sending: false, start: null, scrollLock: true };
const opts = () => ({
  err: +$("err").value, phase: +$("phase").value, noise: +$("noise").value / 100,
  twin: $("twin").checked, speed: $("fast").checked ? 4 : 1,
});

function slantDeg(err) {
  return -Math.atan(COLS * err / 100) * 180 / Math.PI;
}

function drawTape() {
  const o = opts();
  const n = state.sent;
  const lastCol = n ? place(n - 1, o.err, o.phase).col : 0;
  const view = tape.parentElement.clientWidth || 1200;
  const width = Math.max(view, (lastCol + 3) * C);
  const dpr = window.devicePixelRatio || 1;
  if (tape.width !== Math.round(width * dpr)) {
    tape.width = Math.round(width * dpr);
    tape.height = Math.round(TAPE_H * dpr);
    tape.style.width = width + "px";
    tape.style.height = TAPE_H + "px";
  }
  tctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  tctx.clearRect(0, 0, width, TAPE_H);

  const bandTop = o.twin ? TOP : TOP + H / 2;
  const bandH = o.twin ? 2 * H : H;
  if (!o.twin) {
    tctx.fillStyle = "#d9cfb8";
    tctx.fillRect(0, 0, width, bandTop);
    tctx.fillRect(0, bandTop + bandH, width, TAPE_H - bandTop - bandH);
  }
  tctx.strokeStyle = "#e0d2b2";
  tctx.setLineDash([4, 6]);
  tctx.beginPath();
  for (const y of o.twin ? [bandTop, bandTop + H, bandTop + 2 * H] : [bandTop, bandTop + H]) {
    tctx.moveTo(0, y + .5); tctx.lineTo(width, y + .5);
  }
  tctx.stroke();
  tctx.setLineDash([]);

  const copies = o.twin ? [0, 1] : [0];
  tctx.save();
  tctx.beginPath();
  tctx.rect(0, bandTop, width, bandH);
  tctx.clip();
  for (let k = 0; k < n; k++) {
    let on = state.stream[k];
    if (o.noise && rnd(k) < o.noise) on = !on;
    if (!on) continue;
    const { col, v, dv } = place(k, o.err, o.phase);
    const x = col * C;
    tctx.fillStyle = state.stream[k] === on ? "#22304f" : "#5b6278";
    for (const c of copies) {
      const top = v + c + dv;                       // upper edge in band units
      const y = bandTop + (bandH / H - top) * H;
      tctx.fillRect(x + 1.5, y + 1.2, C - 3, dv * H - 1.6);
    }
  }
  tctx.restore();
  // Print head position while receiving
  tctx.fillStyle = "#b23a2a";
  if (state.sending && n) tctx.fillRect(lastCol * C + C, bandTop, 2, bandH);

  const scroller = tape.parentElement;
  if (state.sending) scroller.scrollLeft = scroller.scrollWidth;
}

function drawWire() {
  const w = wire.width, h = wire.height;
  wctx.fillStyle = "#1c2230";
  wctx.fillRect(0, 0, w, h);
  const span = 84, n = state.sent, step = w / span;
  wctx.strokeStyle = "#f0b64a";
  wctx.lineWidth = 2.5;
  wctx.beginPath();
  for (let i = 0; i < span; i++) {
    const k = n - span + i;
    const on = state.sending && k >= 0 && state.stream[k];
    const y = on ? 12 : h - 12;
    if (i === 0) wctx.moveTo(0, y); else wctx.lineTo(i * step, y);
    wctx.lineTo((i + 1) * step, y);
  }
  wctx.stroke();
  wctx.fillStyle = "rgba(240,182,74,.18)";
  for (let c = 0; c <= span; c += COLS) {
    const k0 = n - span;
    const x = ((Math.ceil(k0 / COLS) * COLS - k0) + c) * step;
    wctx.fillRect(x, 0, 1, h);
  }
}

function note() {
  const o = opts();
  const deg = slantDeg(o.err);
  if (!o.twin && (o.err || o.phase))
    return "One turn only: the paper holds a single copy, and characters break at its edge.";
  if (!o.twin) return "One turn, clocks in step: readable — until the receiver starts late or drifts.";
  if (o.err) return `Receiver clock ${o.err > 0 ? "slow" : "fast"} by ${Math.abs(o.err).toFixed(1)}%: the line ${deg > 0 ? "climbs" : "sinks"} ${Math.abs(deg).toFixed(1)}°. As one copy leaves the paper the other comes in.`;
  if (o.phase) return `Started ${o.phase}% into a column: each copy is cut, but read across the middle and the line is whole.`;
  return "Clocks in step: two identical copies, one above the other.";
}

function render() {
  const o = opts();
  $("errOut").textContent = (o.err > 0 ? "+" : "") + o.err.toFixed(1) + "%";
  $("phaseOut").textContent = o.phase + "%";
  $("noiseOut").textContent = Math.round(o.noise * 100) + "%";
  const chars = clean(state.msg).length;
  $("sent").textContent = Math.min(chars, Math.floor(state.sent / (COLS * ROWS))) + "/" + chars;
  $("elements").textContent = state.sent;
  const deg = slantDeg(o.err);
  $("slant").textContent = (deg > 0.05 ? "+" : "") + (Math.abs(deg) < .05 ? "0.0" : deg.toFixed(1)) + "°";
  $("note").textContent = note();
  drawTape();
  drawWire();
}

let audio = null;
function beep() {
  if (!$("sound").checked) return;
  audio ??= new AudioContext();
  const osc = audio.createOscillator(), gain = audio.createGain();
  osc.frequency.value = 980;
  osc.connect(gain).connect(audio.destination);
  const t0 = audio.currentTime + .05, dt = 1 / (BAUD * opts().speed);
  gain.gain.setValueAtTime(0, audio.currentTime);
  state.stream.forEach((on, k) => gain.gain.setValueAtTime(on ? .15 : 0, t0 + k * dt));
  gain.gain.setValueAtTime(0, t0 + state.stream.length * dt);
  osc.start(); osc.stop(t0 + state.stream.length * dt + .1);
}

function send(msg) {
  state.msg = clean(msg);
  $("msg").value = state.msg;
  state.stream = elements(state.msg);
  state.sent = 0;
  state.start = null;
  state.sending = state.stream.length > 0;
  tape.parentElement.scrollLeft = 0;
  beep();
  render();
  if (state.sending) requestAnimationFrame(frame);
}

function frame(ts) {
  if (!state.sending) return;
  if (state.start === null) state.start = ts;
  const k = Math.floor((ts - state.start) / 1000 * BAUD * opts().speed);
  state.sent = Math.min(state.stream.length, k);
  if (state.sent >= state.stream.length) state.sending = false;
  render();
  if (state.sending) requestAnimationFrame(frame);
}

$("form").addEventListener("submit", e => { e.preventDefault(); send($("msg").value); });
document.querySelectorAll("[data-msg]").forEach(b => b.addEventListener("click", () => send(b.dataset.msg)));
for (const id of ["err", "phase", "noise", "twin", "fast"]) $(id).addEventListener("input", render);
window.addEventListener("resize", render);

// Start with a message already on the tape.
state.msg = clean($("msg").value);
state.stream = elements(state.msg);
state.sent = state.stream.length;
render();

window.hell = { elements, place, clean, state, opts };
