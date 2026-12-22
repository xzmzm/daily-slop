'use strict';
const {bloodOk, canGive, strangerCanGive, best, draw} = match;
const $ = id => document.getElementById(id);
const S = 'S';

// p = patient's blood type, d = donor's, block = donors this patient has antibodies against.
const POOLS = {
  six: [
    {p: 'A', d: 'A', block: [0, 3, 4, S], names: ['Ada', 'Tom']},
    {p: 'O', d: 'A', block: [], names: ['Ines', 'Marco']},
    {p: 'A', d: 'B', block: [0, 4, 5, S], names: ['Theo', 'Ruth']},
    {p: 'B', d: 'O', block: [0, 1, 3, 5], names: ['Mei', 'Jun']},
    {p: 'A', d: 'B', block: [], names: ['Omar', 'Lena']},
    {p: 'B', d: 'A', block: [], names: ['Nora', 'Paul']},
  ],
  ten: [
    {p: 'O', d: 'O', block: [0, 1, 2, 3, 6, 8, 9]},
    {p: 'A', d: 'A', block: [0, 1, 2, 3, 4, 5, 6, 8, 9]},
    {p: 'O', d: 'O', block: [0, 1, 2, 3, 5, 8]},
    {p: 'O', d: 'A', block: []},
    {p: 'B', d: 'A', block: [6]},
    {p: 'B', d: 'A', block: []},
    {p: 'A', d: 'B', block: [0, 2, 3, 4, 5, 7, 9, S]},
    {p: 'AB', d: 'A', block: [7]},
    {p: 'A', d: 'A', block: [1, 2, 3, 4, 6, 7, 8, 9, S]},
    {p: 'A', d: 'B', block: [1, 5, S]},
  ],
};
const NAMES = [['Kofi', 'Ama'], ['Sara', 'Dina'], ['Luis', 'Rosa'], ['Elif', 'Can'], ['Ravi', 'Anil'],
  ['Greta', 'Finn'], ['Yuki', 'Ken'], ['Hugo', 'Iris'], ['Zoe', 'Max'], ['Ivan', 'Olga']];
const named = pairs => pairs.map((q, i) => ({names: NAMES[i], ...q}));

const state = {pool: 'six', pairs: POOLS.six, limit: 3, stranger: false,
  path: [], rings: [], chain: [], note: '', target: null, moving: null};

// ---- rules on top of the current plan ---------------------------------------
const used = () => new Set([...state.rings.flat(), ...state.chain]);
const isChain = () => state.path[0] === S;
const gives = (i, j) => i === S ? strangerCanGive(state.pairs, j) : canGive(state.pairs, i, j);
const patient = i => state.pairs[i].names[0];
const donor = i => i === S ? 'the stranger' : state.pairs[i].names[1];
const cap = s => s[0].toUpperCase() + s.slice(1);
const free = () => { const u = used(); return state.pairs.map((_, i) => i).filter(i => !u.has(i) && !state.path.includes(i)); };
const count = () => used().size;

function nextPairs() {
  const {path, limit} = state;
  if (!path.length || (!isChain() && path.length >= limit)) return [];
  return free().filter(j => gives(path[path.length - 1], j));
}
const canClose = () => state.path.length > 1 && !isChain() && gives(state.path[state.path.length - 1], state.path[0]);
// Could this ring still be closed within the size limit after going through `path`?
function closes(path) {
  const last = path[path.length - 1];
  if (path.length > 1 && gives(last, path[0])) return true;
  return path.length < state.limit && free().some(j => !path.includes(j) && gives(last, j) && closes([...path, j]));
}
function movesLeft() {
  if (state.stranger && !state.chain.length && free().some(j => gives(S, j))) return true;
  return free().some(i => closes([i]));
}

// ---- actions ----------------------------------------------------------------
function clickPair(i) {
  const {path} = state, last = path[path.length - 1];
  state.note = '';
  settle();
  const ring = state.rings.findIndex(r => r.includes(i));
  if (!path.length && ring >= 0) state.rings.splice(ring, 1);
  else if (!path.length && state.chain.includes(i)) state.chain = [];
  else if (ring >= 0 || state.chain.includes(i)) state.note = `${patient(i)} already has a kidney in this plan.`;
  else if (!path.length) path.push(i);
  else if (i === path[0] && canClose()) { state.rings.push([...path]); start([...path], true); state.path = []; }
  else if (i === last) path.pop();
  else if (path.includes(i)) state.path = path.slice(0, path.indexOf(i) + 1);
  else if (nextPairs().includes(i)) path.push(i);
  else state.note = refusal(last, i);
  render();
}

function clickStranger() {
  state.note = '';
  settle();
  if (state.path.length > 1 && isChain()) endChain();
  else if (state.chain.length) state.chain = [];
  else state.path = isChain() ? [] : [S];
  render();
}

function endChain() {
  state.chain = state.path.slice(1);
  start([S, ...state.chain], false);
  state.path = [];
}

function refusal(i, j) {
  if (!isChain() && state.path.length >= state.limit) return `This ring already has ${state.limit} pairs. Click ${patient(i)} to step back.`;
  const type = i === S ? 'O' : state.pairs[i].d;
  if (!bloodOk(type, state.pairs[j].p)) return `${cap(donor(i))} is type ${type} and ${patient(j)} is type ${state.pairs[j].p}. That kidney doesn’t match.`;
  return `The blood types fit, but ${patient(j)} has antibodies against ${donor(i)}’s kidney.`;
}

function reset() {
  Object.assign(state, {path: [], rings: [], chain: [], note: ''});
  settle();
}
function retarget() { state.target = best(state.pairs, state.limit, state.stranger); }
function setPool(name, pairs) { Object.assign(state, {pool: name, pairs}); reset(); retarget(); render(); }

function solve() {
  reset();
  state.rings = state.target.rings.map(r => [...r]);
  state.chain = [...state.target.chain];
  const legs = [...state.rings.flatMap(r => legsOf(r, true)), ...(state.chain.length ? legsOf([S, ...state.chain], false) : [])];
  startLegs(legs);
  render();
}

// ---- words ------------------------------------------------------------------
const list = names => names.length < 2 ? names.join('') : names.slice(0, -1).join(', ') + ' and ' + names[names.length - 1];
function status() {
  const {path, target, note} = state, last = path[path.length - 1], n = state.pairs.length;
  if (note) return note;
  if (path.length === 1 && last !== S) {
    const k = nextPairs().length;
    if (!k) return `No one left here can take ${donor(last)}’s kidney. Start from another pair.`;
    return `${donor(last)} can give to ${k === 1 ? 'one patient' : k + ' patients'}. Pick who gets the kidney.`
      + (nextPairs().some(j => !closes([last, j])) ? ` Dotted arrows can’t close a ring within ${state.limit} pairs.` : '');
  }
  if (isChain()) {
    if (path.length === 1) return 'The stranger gives first and expects nothing back. Pick who gets the kidney.';
    const k = nextPairs().length;
    return k ? `${patient(last)} gets a kidney, so ${donor(last)} gives next. Carry on, or end the chain.`
      : `No one left can take ${donor(last)}’s kidney here. End the chain and it goes to the waiting list.`;
  }
  if (path.length > 1) {
    if (canClose()) return `${donor(last)} can give to ${patient(path[0])}. Click ${patient(path[0])} to close the ring${nextPairs().length ? ', or add another pair' : ''}.`;
    if (path.length >= state.limit) return `${donor(last)} can’t give to ${patient(path[0])}, so this ring won’t close. Click ${patient(last)} to step back.`;
    return `${donor(last)} gives next. The last donor has to give to ${patient(path[0])}.`;
  }
  if (!count()) return 'Pick any pair to start. Their donor gives first, and the last donor must give back to them.';
  if (movesLeft()) return 'Those operations are booked. Look for more among the pairs still waiting.';
  const waiting = free();
  if (count() < target.count) return `Stuck. ${waiting.length} still waiting and no more swaps fit. Clear the board and try a different first move.`;
  if (!waiting.length) return `Everyone gets a kidney. All ${n} patients.`;
  const allO = waiting.every(i => state.pairs[i].p === 'O');
  return `No plan does better. ${list(waiting.map(patient))} still wait${waiting.length === 1 ? 's' : ''}.`
    + (allO ? ` ${waiting.length === 1 ? 'Type O patients' : 'All are type O, and they'} can only take type O kidneys.` : '');
}

function planRows() {
  const rows = state.rings.map(r => [`Ring of ${r.length}`, `${r.length * 2} operating rooms at once`]);
  if (state.chain.length) rows.push([`Chain of ${state.chain.length}`, 'spread over days, last kidney to the waiting list']);
  return rows.map(([a, b]) => `<li><b>${a}</b><span>${b}</span></li>`).join('');
}

// ---- drawing ----------------------------------------------------------------
const BEAN = 'M-5,-21C10,-26 21,-13 20,1C19,16 6,26 -6,21C-15,17 -13,9 -7,5C-3,2 -3,-3 -7,-6C-13,-10 -14,-18 -5,-21Z';
const narrow = matchMedia('(max-width:600px)');
const HW = 80, HH = 43;   // half a token
let box = {w: 900, h: 690};

function place(i) {
  const n = state.pairs.length;
  if (narrow.matches) {
    const rows = Math.ceil(n / 2), top = state.stranger ? 166 : 56;
    return i === S ? {x: 240, y: 50, s: 1.1} : {x: i < rows ? 104 : 376, y: top + (i < rows ? i : n - 1 - i) * 138, s: 1.15};
  }
  // The stranger takes a seat at the top of the ring and everyone else moves along.
  const seats = n + state.stranger, seat = i === S ? 0 : i + state.stranger;
  const a = seat / seats * Math.PI * 2 - Math.PI / 2, s = n > 6 ? 1.05 : 1.25;
  return {x: 450 + 345 * Math.cos(a), y: 345 + 278 * Math.sin(a), s};
}

function route(i, j) {
  const a = place(i), b = place(j), dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy);
  const cx = box.w / 2, cy = narrow.matches ? (a.y + b.y) / 2 : 345, bow = .3;
  const c = {x: (a.x + b.x) / 2 * (1 - bow) + cx * bow - dy / len * 26, y: (a.y + b.y) / 2 * (1 - bow) + cy * bow + dx / len * 26};
  const edge = (p, gap) => {
    const ux = c.x - p.x, uy = c.y - p.y;
    const t = Math.min((HW * p.s + gap) / Math.abs(ux || 1e-6), (HH * p.s + gap) / Math.abs(uy || 1e-6), .9);
    return {x: p.x + ux * t, y: p.y + uy * t};
  };
  const p = edge(a, 4), q = edge(b, 11), f = v => v.toFixed(1);
  const curve = `${f(p.x)},${f(p.y)}Q${f(c.x)},${f(c.y)} ${f(q.x)},${f(q.y)}`;
  const from = i === S ? a.x : a.x + 40 * a.s;
  return {line: 'M' + curve, full: `M${f(from)},${f(a.y - 9 * a.s)}L${curve}L${f(b.x - 40 * b.s)},${f(b.y - 9 * b.s)}`};
}

const legsOf = (ids, ring) => ids.slice(0, ring ? undefined : -1).map((i, k) => ({i, j: ids[(k + 1) % ids.length], delay: ring ? 0 : k * .45}));
const received = () => {   // patient → donor in the finished plan
  const got = new Map();
  for (const r of state.rings) for (const l of legsOf(r, true)) got.set(l.j, l.i);
  if (state.chain.length) for (const l of legsOf([S, ...state.chain], false)) got.set(l.j, l.i);
  return got;
};
const typeOf = i => i === S ? 'O' : state.pairs[i].d;

function bean(x, cls, letter, on) {
  return `<g transform="translate(${x},-9)"><path class="bean ${cls}" d="${BEAN}"/>${letter ? `<text class="type ${on ? 'on-' + letter : ''}" x="4" y="6.5">${letter}</text>` : ''}</g>`;
}

function draw_() {
  const n = state.pairs.length, {path} = state, last = path[path.length - 1];
  box = narrow.matches ? {w: 480, h: (state.stranger ? 166 : 56) + (Math.ceil(n / 2) - 1) * 138 + 60} : {w: 900, h: 690};
  $('stage').setAttribute('viewBox', `0 0 ${box.w} ${box.h}`);
  const got = received(), gone = new Set(got.values()), next = nextPairs(), closing = canClose();
  const inFlight = new Set((state.moving?.legs ?? []).filter(l => !l.landed).map(l => l.j));

  let arrows = '';
  const done = used();
  const line = (i, j, cls) => { arrows += `<path class="arrow ${cls}" d="${route(i, j).line}"/>`; };
  const ids = [...(state.stranger ? [S] : []), ...state.pairs.keys()];
  for (const i of ids) for (const j of state.pairs.keys())
    if (i !== j && gives(i, j) && !done.has(i) && !done.has(j) && !(i === S && state.chain.length)) line(i, j, 'faint' + (path.length ? ' off' : ''));
  for (const [j, i] of got) line(i, j, 'done');
  path.slice(1).forEach((j, k) => line(path[k], j, 'path'));
  for (const j of next) line(last, j, 'can' + (isChain() || closes([...path, j]) ? '' : ' maybe'));
  if (closing) line(last, path[0], 'can');
  $('arrows').innerHTML = arrows;

  let html = '';
  for (const i of state.pairs.keys()) {
    const q = state.pairs[i], {x, y, s} = place(i);
    const cls = ['token'];
    if (done.has(i)) cls.push('done');
    else if (path.includes(i)) { cls.push('path'); if (i === path[0] && closing) cls.push('can'); }
    else if (next.includes(i)) cls.push('can');
    else if (path.length) cls.push('dim');
    const filled = got.has(i) && !inFlight.has(i);
    const why = bloodOk(q.d, q.p) ? 'antibodies' : 'blood type';
    html += `<g class="${cls.join(' ')}" id="p${i}" data-i="${i}" tabindex="0" role="button" transform="translate(${x.toFixed(1)},${y.toFixed(1)}) scale(${s})"
      aria-label="${q.names[0]}, type ${q.p}, needs a kidney. Donor ${q.names[1]}, type ${q.d}.${done.has(i) ? ' In the plan.' : ''}">
      <title>${q.names[1]} can’t give to ${q.names[0]}: ${why}</title>
      <rect class="card" x="${-HW}" y="${-HH}" width="${HW * 2}" height="${HH * 2}" rx="18"/>
      ${filled ? bean(-40, 't-' + typeOf(got.get(i)), typeOf(got.get(i)), true) : bean(-40, 'slot t-' + q.p, q.p)}
      ${gone.has(i) ? bean(40, 'gone') : bean(40, 't-' + q.d, q.d, true)}
      ${done.has(i) ? '' : '<path class="cross" d="M-5,-14L5,-4M5,-14L-5,-4"/>'}
      <text x="-40" y="32">${q.names[0]}</text><text x="40" y="32">${q.names[1]}</text></g>`;
  }
  if (state.stranger) {
    const {x, y, s} = place(S);
    const cls = state.chain.length ? 'done' : isChain() ? 'path' : path.length ? 'dim' : '';
    html += `<g class="token ${cls}" id="pS" data-i="S" tabindex="0" role="button" transform="translate(${x},${y}) scale(${s})" aria-label="A stranger, type O, offers a kidney and has no patient">
      <rect class="card" x="${-HW}" y="${-HH}" width="${HW * 2}" height="${HH * 2}" rx="18"/>
      ${state.chain.length ? bean(0, 'gone') : bean(0, 't-O', 'O', true)}<text y="32">A stranger</text></g>`;
  }
  const focus = document.activeElement?.closest?.('.token')?.id;
  $('tokens').innerHTML = html;
  if (focus) $(focus)?.focus();
}

function render() {
  $('count').textContent = count();
  $('total').textContent = `of ${state.pairs.length}`;
  $('target').textContent = `The best plan reaches ${state.target.count}`;
  $('status').textContent = status();
  $('plan').innerHTML = planRows();
  $('end').disabled = !(isChain() && state.path.length > 1);
  $('clear').disabled = !count() && !state.path.length;
  document.querySelectorAll('[data-pool]').forEach(b => b.classList.toggle('on', b.dataset.pool === state.pool));
  document.querySelectorAll('[data-limit]').forEach(b => b.classList.toggle('on', +b.dataset.limit === state.limit));
  $('shuffle').classList.toggle('on', state.pool === 'random');
  $('stranger').classList.toggle('on', state.stranger);
  $('stranger').setAttribute('aria-pressed', state.stranger);
  draw_();
}

// ---- kidneys travelling along the arrows -------------------------------------
const TRAVEL = 1.3;
function start(ids, ring) { startLegs(legsOf(ids, ring)); }
function startLegs(legs) {
  if (matchMedia('(prefers-reduced-motion:reduce)').matches) return;
  state.moving = {legs, t0: null};
  requestAnimationFrame(tick);
}
function settle() { state.moving = null; $('moving').innerHTML = ''; }
function tick(t) {
  const m = state.moving;
  if (!m) return;
  m.t0 ??= t;
  let html = '', landed = false;
  for (const l of m.legs) {
    if (l.landed) continue;
    const u = Math.min(1, Math.max(0, (t - m.t0) / 1000 - l.delay) / TRAVEL), e = u * u * (3 - 2 * u);
    if (u === 1) { l.landed = landed = true; continue; }
    if (!l.path || l.wide !== box.w) {
      l.path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      l.path.setAttribute('d', route(l.i, l.j).full);
      l.wide = box.w;
    }
    const p = l.path.getPointAtLength(l.path.getTotalLength() * e), s = place(l.j).s, type = typeOf(l.i);
    html += `<g transform="translate(${p.x.toFixed(1)},${p.y.toFixed(1)}) scale(${s})"><path class="bean t-${type}" d="${BEAN}"/><text class="type on-${type}" x="4" y="6.5" text-anchor="middle" font-weight="700" font-size="18" fill="#0c2b2a">${type}</text></g>`;
  }
  $('moving').innerHTML = html;
  if (landed) draw_();
  if (m.legs.every(l => l.landed)) settle(); else requestAnimationFrame(tick);
}

// ---- wiring -------------------------------------------------------------------
const hit = el => { const g = el.closest('.token'); if (g) g.dataset.i === S ? clickStranger() : clickPair(+g.dataset.i); };
$('tokens').addEventListener('click', e => hit(e.target));
$('tokens').addEventListener('keydown', e => {
  if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); hit(e.target); }
});
addEventListener('keydown', e => { if (e.key === 'Escape' && state.path.length) { state.path.pop(); state.note = ''; render(); } });
$('solve').onclick = solve;
$('clear').onclick = () => { reset(); render(); };
$('end').onclick = () => { state.note = ''; endChain(); render(); };
$('stranger').onclick = () => { state.stranger = !state.stranger; reset(); retarget(); render(); };
document.querySelectorAll('[data-limit]').forEach(b => b.onclick = () => { state.limit = +b.dataset.limit; reset(); retarget(); render(); });
document.querySelectorAll('[data-pool]').forEach(b => b.onclick = () => setPool(b.dataset.pool, POOLS[b.dataset.pool]));
$('shuffle').onclick = () => {
  let pairs;
  do pairs = named(draw(10, Math.random)); while (best(pairs, 3, false).count < 4);
  setPool('random', pairs);
};
narrow.addEventListener('change', render);

POOLS.ten = named(POOLS.ten);
window.swap = {state, best, draw, canGive, strangerCanGive};
retarget();
render();
