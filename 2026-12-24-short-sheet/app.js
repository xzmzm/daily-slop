'use strict';
const $ = id => document.getElementById(id);
const {clamp, ease} = fold;

const PRESENTS = [
  {id: 'chocolates', name: 'Chocolates', print: 'dots', box: {a: 20, b: 20, h: 3}, sheet: {w: 47, h: 24}, start: 20},
  {id: 'book', name: 'Book', print: 'stars', box: {a: 24, b: 17, h: 4}, sheet: {w: 36, h: 36}},
  {id: 'umbrella', name: 'Umbrella', print: 'stripes', box: {a: 58, b: 8, h: 8}, sheet: {w: 60, h: 60}},
  {id: 'train', name: 'Train set', print: 'trees', box: {a: 40, b: 15, h: 5}, sheet: {w: 42, h: 46}},
  {id: 'own', name: 'Yours', print: 'snow', box: {a: 32, b: 22, h: 10}, sheet: {w: 70, h: 50}},
].map(p => ({...p, tries: [], done: false, curve: null, shown: 0}));

const state = {now: PRESENTS[0], turn: 0, t: 0, angle: 0, spin: 0, ribbon: 0, wrapped: null, parts: null, busy: false, doing: '', goal: null};

// ---- animation: every step is a tween on requestAnimationFrame's own clock --------
const calm = matchMedia('(prefers-reduced-motion:reduce)');
let running = [], ticking = false, job = 0;
function tick(time) {
  for (const w of [...running]) {
    if (w.job !== job) { running.splice(running.indexOf(w), 1); continue; }
    w.from ??= time;
    const u = clamp((time - w.from) / w.ms);
    w.step(u);
    if (u === 1) { running.splice(running.indexOf(w), 1); w.done(); }
  }
  paint();
  if (running.length) requestAnimationFrame(tick); else ticking = false;
}
function tween(ms, step) {
  if (calm.matches) { step(1); paint(); return Promise.resolve(); }
  return new Promise(done => {
    running.push({ms, step, done, job});
    if (!ticking) { ticking = true; requestAnimationFrame(tick); }
  });
}
// A new action drops whatever was still moving.
async function act(doing, steps) {
  const mine = ++job;
  Object.assign(state, {busy: true, doing});
  render();
  await steps();
  if (mine === job) { state.busy = false; render(); }
}

// ---- the present on its sheet ------------------------------------------------------
function settle(turn) {
  const {box, sheet} = state.now;
  state.turn = clamp(turn, 0, 90);
  state.wrapped = fold.wrap(box, sheet, state.turn);
  state.parts = fold.pieces(box, sheet, state.wrapped);
}
// Finish on the side that shows the most bare cardboard, or else the nearest one.
function viewpoint() {
  const {faces, bareArea} = state.wrapped, R = fold.RAD;
  let best = null;
  for (let c = -150; c <= 210; c += 30) if (c % 90) {
    const co = Math.cos(c * R), si = Math.sin(c * R);
    const seen = (co > 0 ? faces.front : faces.back) + (si < 0 ? faces.right : faces.left);
    const score = (bareArea ? seen / bareArea * 1000 : 0) - Math.abs(c - state.turn);
    if (!best || score > best.score) best = {c, score};
  }
  return best.c;
}
const covered = () => state.wrapped.bareArea === 0;

async function unfold() {
  if (!state.t && !state.ribbon) return;
  const t = state.t, spin = state.spin, r = state.ribbon;
  await tween(1000 * Math.max(.3, t), u => { state.ribbon = r * clamp(1 - u * 4); state.t = t * (1 - ease(u)); state.spin = spin * (1 - ease(u)); });
}
async function glide(goal) {
  state.goal = goal;
  await unfold();
  const from = state.turn;
  await tween(250 + 8 * Math.abs(goal - from), u => settle(from + (goal - from) * ease(u)));
  state.goal = null;
}
const turnTo = goal => act(`Turning ${the(state.now)}…`, () => glide(goal));
const foldUp = () => act(`Folding round ${the(state.now)}…`, async () => {
  if (state.goal !== null) await glide(state.goal);     // finish a turn that was still under way
  settle(state.turn);
  const from = state.t;
  state.angle = viewpoint();
  await tween(3800 * (1 - from), u => { state.t = from + (1 - from) * u; });
  const p = state.now, {bare} = state.wrapped;
  p.tries = [...p.tries.filter(q => q.turn !== state.turn), {turn: state.turn, bare}];
  if (covered()) { p.done = true; render(); await tween(800, u => { state.ribbon = u; }); }
});
const sweepAll = () => act('Trying every angle…', async () => {
  const p = state.now;
  state.goal = null;
  await unfold();
  p.curve ??= fold.sweep(p.box, p.sheet);
  const from = state.turn;
  await tween(150 + 4 * from, u => settle(from * (1 - ease(u))));
  await tween(2600, u => { settle(90 * u); p.shown = Math.max(p.shown, 90 * u); });
  const goal = bestTurn(p.curve);
  await tween(700, u => settle(90 + (goal - 90) * ease(u)));
});

function runs(curve) {                            // stretches of angles that cover everything
  const out = [];
  for (const q of curve) if (q.bare === 0) { const r = out.at(-1); if (r && r[1] === q.turn - 1) r[1] = q.turn; else out.push([q.turn, q.turn]); }
  return out;
}
function bestTurn(curve) {
  const good = runs(curve);
  if (!good.length) return curve.reduce((m, q) => q.bare < m.bare ? q : m).turn;
  if (good[0][0] === 0) return 0;
  const [lo, hi] = good.reduce((m, r) => r[1] - r[0] > m[1] - m[0] ? r : m);
  return hi === 90 ? 90 : Math.round((lo + hi) / 2);
}

const stop = () => { job++; Object.assign(state, {busy: false, goal: null}); };
function choose(p) {
  job++;
  Object.assign(state, {now: p, t: 0, spin: 0, ribbon: 0, busy: false, goal: null});
  settle(p.start ?? 0);
  render();
}

// ---- words ---------------------------------------------------------------------------
const cm = v => String(Math.round(v * 10) / 10);
const by = (...v) => v.map(cm).join(' × ');
const pct = v => v > 0 && v < .001 ? 'under 0.1%' : `${(v * 100).toFixed(1)}%`;
const the = p => p.id === 'own' ? 'your present' : `the ${p.name.toLowerCase()}`;
const cap = s => s[0].toUpperCase() + s.slice(1);
const WHERE = {top: 'on top', bottom: 'underneath', front: 'on the long sides', back: 'on the long sides', left: 'at the short ends', right: 'at the short ends'};
function where() {
  const sums = {};
  for (const [f, area] of Object.entries(state.wrapped.faces)) sums[WHERE[f]] = (sums[WHERE[f]] ?? 0) + area;
  return Object.entries(sums).sort((p, q) => q[1] - p[1])[0][0];
}
function verdict(p) {
  const good = runs(p.curve);
  if (!good.length) { const t = bestTurn(p.curve); return `No angle covers ${the(p)}. The closest is ${t}°, with ${pct(p.curve[t].bare)} left over.`; }
  if (good.every(([lo, hi]) => hi <= 1 || lo >= 89)) return `This sheet covers ${the(p)} only at ${good.map(([lo]) => lo ? '90°' : '0°').join(' or ')}.`;
  return `This sheet covers ${the(p)} ${good.map(([lo, hi]) => lo === hi ? `at ${lo}°` : `from ${lo}° to ${hi}°`).join(' and ')}.`;
}
function status() {
  const p = state.now, games = PRESENTS.slice(0, 4), left = games.filter(q => !q.done).length;
  if (state.busy && !(state.t === 1 && state.doing.startsWith('Folding'))) return state.doing;
  if (state.t === 1) {
    if (!covered()) return `${cap(pct(state.wrapped.bare))} isn’t covered, mostly ${where()}. ${state.wrapped.plainArea > state.wrapped.bareArea / 2 ? 'The white back of the paper is showing.' : p.shown ? 'Try another angle.' : 'Turn it and try again.'}`;
    return `Covered, at ${Math.round(state.turn)}°. ` + (p.id === 'own' ? 'Leave a bit over for tape.' : left ? `${['', 'One more', 'Two more', 'Three more'][left]} to wrap.` : 'That’s all four. Go to bed.');
  }
  if (p.shown === 90) return verdict(p);
  return p.tries.length ? `Turn ${the(p)} and fold it again.` : `Drag ${the(p)} round on the paper, then fold.`;
}
function needText(p) {
  if (!p.done && p.shown < 90 && p.id !== 'own') return '';
  const n = fold.needs(p.box), fits = ([w, h]) => { const {w: W, h: H} = p.sheet; return Math.max(w, h) <= Math.max(W, H) && Math.min(w, h) <= Math.min(W, H); };
  const straight = n.straight.find(fits) ?? n.straight[0];
  return `Wrapping ${the(p)} straight takes ${by(Math.max(...straight), Math.min(...straight))} cm. At 45° it takes a ${cm(Math.ceil(n.turned * 10 - 1e-6) / 10)} cm square.`;
}

// ---- drawing ------------------------------------------------------------------------
let cam = {cx: 0, cy: 0, se: 1};
function paint() {
  const {box, sheet, print, name} = state.now;
  cam = draw.frame($('stage'), {...state, box, sheet, print, name});
  $('turn').value = Math.round(state.turn);
  $('read').textContent = `Turned ${Math.round(state.turn)}°`;
  chart();
}
const PAD = 46, CH = 96;
let hover = null;
function chart() {
  const p = state.now, W = $('chart').clientWidth, x = v => PAD + (W - 2 * PAD) * v / 90;
  p.top ??= Math.max(.1, Math.ceil(Math.max(...(p.curve ??= fold.sweep(p.box, p.sheet)).map(q => q.bare)) * 20) / 20);
  const y = v => CH - 6 - (CH - 24) * v / p.top;
  let s = '';
  for (const v of [p.top, p.top / 2]) s += `<line class="grid" x1="0" x2="${W}" y1="${y(v)}" y2="${y(v)}"/><text x="0" y="${y(v) - 4}">${cm(v * 100)}%</text>`;
  s += `<line class="base" x1="0" x2="${W}" y1="${y(0)}" y2="${y(0)}"/>`;
  if (p.shown) {
    const pts = p.curve.filter(q => q.turn <= p.shown);
    if (p.shown === 90) for (const [lo, hi] of runs(p.curve)) s += `<line class="good" x1="${x(lo)}" x2="${x(hi) + .01}" y1="${y(0)}" y2="${y(0)}"/>`;
    s += `<polyline class="line" points="${pts.map(q => `${x(q.turn).toFixed(1)},${y(q.bare).toFixed(1)}`).join(' ')}"/>`;
  }
  s += `<line class="now" x1="${x(state.turn)}" x2="${x(state.turn)}" y1="6" y2="${CH}"/>`;
  for (const q of p.tries) s += `<circle class="try ${q.bare ? '' : 'ok'}" cx="${x(q.turn)}" cy="${y(q.bare)}" r="6.5"><title>${Math.round(q.turn)}°: ${q.bare ? pct(q.bare) + ' not covered' : 'covered'}</title></circle>`;
  if (hover !== null && p.shown === 90) {
    const q = p.curve[hover], text = `${hover}°: ${q.bare ? pct(q.bare) + ' not covered' : 'covered'}`, bx = clamp(x(hover) - 84, 0, W - 168);
    s += `<circle class="try ${q.bare ? '' : 'ok'}" cx="${x(hover)}" cy="${y(q.bare)}" r="4.5"/><g class="tip"><rect x="${bx}" y="-20" width="168" height="22" rx="6"/><text x="${bx + 84}" y="-4.5" text-anchor="middle">${text}</text></g>`;
  }
  $('chart').innerHTML = s;
  [...$('ticks').children].forEach(b => { b.style.left = `${x(+b.dataset.turn)}px`; });
}
function render() {
  const p = state.now;
  $('status').textContent = status();
  $('need').textContent = needText(p);
  $('fold').textContent = state.t === 1 && !state.busy ? 'Unfold' : 'Fold it up';
  $('own').hidden = p.id !== 'own';
  for (const q of PRESENTS) {
    const b = $(`p-${q.id}`);
    b.classList.toggle('on', q === p);
    b.setAttribute('aria-pressed', q === p);
    b.querySelector('b').innerHTML = q.name + (q.done ? '<i>Wrapped</i>' : '');
    b.querySelector('span').innerHTML = q.id === 'own' ? 'Type in your box and paper' : `${by(q.box.a, q.box.b, q.box.h)} cm<br>Paper ${by(q.sheet.w, q.sheet.h)} cm`;
    draw.parcel(b.querySelector('canvas'), q.print, q.done);
  }
  $('stage').setAttribute('aria-label', `${cap(the(p))}, ${by(p.box.a, p.box.b, p.box.h)} cm, turned ${Math.round(state.turn)}° on a ${by(p.sheet.w, p.sheet.h)} cm sheet${state.t === 1 ? `, folded, ${covered() ? 'fully covered' : pct(state.wrapped.bare) + ' not covered'}` : ''}`);
  paint();
}

// ---- wiring --------------------------------------------------------------------------
$('presents').innerHTML = PRESENTS.map(p => `<button class="present" id="p-${p.id}"><canvas aria-hidden="true"></canvas><b></b><span></span></button>`).join('');
for (const p of PRESENTS) $(`p-${p.id}`).onclick = () => choose(p);
$('ticks').innerHTML = [0, 15, 30, 45, 60, 75, 90].map(v => `<button data-turn="${v}" aria-label="Turn to ${v} degrees">${v}°</button>`).join('');
$('ticks').onclick = e => { if (e.target.dataset.turn) turnTo(+e.target.dataset.turn); };
$('fold').onclick = () => state.t === 1 && !state.busy ? act('Unfolding…', unfold) : foldUp();
$('sweep').onclick = sweepAll;
$('turn').oninput = e => {
  const v = +e.target.value;
  if (state.t) turnTo(v); else { stop(); settle(v); render(); }
};
$('chart').onpointermove = e => { const r = $('chart').getBoundingClientRect(); hover = Math.round(clamp((e.clientX - r.left - PAD) / (r.width - 2 * PAD)) * 90); chart(); };
$('chart').onpointerleave = () => { hover = null; chart(); };
$('chart').onclick = () => { if (hover !== null) turnTo(hover); };

// On the flat sheet a drag turns the present. Once it's folded, a drag walks round it.
let grab = null;
const bearing = e => { const r = $('stage').getBoundingClientRect(); return Math.atan2(-(e.clientY - r.top - cam.cy) / cam.se, e.clientX - r.left - cam.cx) / fold.RAD; };
$('stage').onpointerdown = e => {
  if (state.t > 0 && state.t < 1) return;
  if (!state.t) stop();
  grab = {folded: state.t === 1, at: bearing(e), turn: state.turn, x: e.clientX, spin: state.spin};
  $('stage').setPointerCapture(e.pointerId);
};
$('stage').onpointermove = e => {
  if (!grab || grab.folded !== (state.t === 1)) return;
  if (grab.folded) { state.spin = grab.spin + (e.clientX - grab.x) * .4; paint(); return; }
  const now = bearing(e);
  grab.turn += ((now - grab.at + 540) % 360) - 180;
  grab.at = now;
  settle(grab.turn);
  render();
};
$('stage').onpointerup = $('stage').onpointercancel = () => {
  if (grab && !grab.folded) { settle(Math.round(state.turn)); render(); }
  grab = null;
};

const FIELDS = {ownA: ['box', 'a'], ownB: ['box', 'b'], ownH: ['box', 'h'], ownW: ['sheet', 'w'], ownK: ['sheet', 'h']};
const own = PRESENTS.at(-1);
for (const [id, [part, key]] of Object.entries(FIELDS)) $(id).value = own[part][key];
$('own').onsubmit = e => e.preventDefault();
$('own').oninput = () => {
  const v = {box: {}, sheet: {}};
  for (const [id, [part, key]] of Object.entries(FIELDS)) {
    const f = $(id);
    if (!f.value || !f.checkValidity()) return;
    v[part][key] = +f.value;
  }
  const [a, b, h] = Object.values(v.box).sort((p, q) => q - p);    // largest face down
  Object.assign(own, {box: {a, b, h}, sheet: v.sheet, tries: [], done: false, curve: null, shown: 0, top: undefined});
  choose(own);
};
addEventListener('resize', paint);

window.sheetApp = {state, PRESENTS, runs, bestTurn};
choose(PRESENTS[0]);
