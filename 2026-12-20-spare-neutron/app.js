'use strict';
// Neutron budget per fuel absorption. η = neutrons back per neutron the fuel absorbs
// (rounded textbook values). One keeps the chain going; the rest are spare.
const ETA = {u235: {fast: 2.3, thermal: 2.07}, pu239: {fast: 2.6, thermal: 2.11}};
const BASE_LOSS = {fast: .05, thermal: .25};   // moderator/water soaks up slow neutrons
const MEAN_PATH = {fast: 12, thermal: 6};      // cm of U-238 that stops 1/e of escapees
const PRESETS = {
  ebr: {spec: 'fast', fuel: 'u235', blanket: 25, steel: 10},
  water: {spec: 'thermal', fuel: 'u235', blanket: 25, steel: 10},
  pu: {spec: 'fast', fuel: 'pu239', blanket: 40, steel: 5},
};
const state = {...PRESETS.ebr};
const $ = id => document.getElementById(id);

function budget(s = state) {
  const eta = ETA[s.fuel][s.spec], spare = eta - 1;
  const lost = Math.min(spare, BASE_LOSS[s.spec] + s.steel * .01);
  const leak = (spare - lost) * Math.exp(-s.blanket / MEAN_PATH[s.spec]);
  const bred = spare - lost - leak;
  return {eta, spare, chain: 1, bred, lost, leak, br: bred};
}

function verdict(b) {
  const r = b.br.toFixed(2);
  if (b.br < .05) return `Almost no spare neutrons reach uranium-238. The fuel only <b>burns</b>.`;
  if (b.br >= 1.005) return `<b>Breeds.</b> Every fuel atom burned leaves ${r} new ones behind, so the fuel pile grows while it makes power.`;
  if (b.br > .995) return `<b>Breaks even.</b> Each fuel atom burned is replaced by one new one.`;
  return `<b>Burns.</b> Only ${r} new fuel atoms per atom burned. Some U-238 still turns into fuel, but the pile runs down.`;
}

function render() {
  const b = budget();
  $('spare').textContent = b.spare.toFixed(2);
  $('br').textContent = b.br.toFixed(2);
  const max = 2.6;
  for (const k of ['chain', 'bred', 'lost', 'leak']) {
    const seg = $('seg' + k[0].toUpperCase() + k.slice(1));
    seg.style.width = (b[k] / max * 100) + '%';
    $('n' + k[0].toUpperCase() + k.slice(1)).textContent = Math.round(b[k] * 100);
  }
  $('scaleEnd').textContent = Math.round(max * 100) + ' neutrons';
  $('verdict').innerHTML = verdict(b);
  $('blanket').value = state.blanket; $('steel').value = state.steel;
  $('blanketOut').textContent = state.blanket + ' cm';
  $('steelOut').textContent = state.steel + '%';
  document.querySelectorAll('[data-spec]').forEach(el => el.classList.toggle('on', el.dataset.spec === state.spec));
  document.querySelectorAll('[data-fuel]').forEach(el => el.classList.toggle('on', el.dataset.fuel === state.fuel));
  resetSim();
}

// ---- animation --------------------------------------------------------------
const cv = $('core'), ctx = cv.getContext('2d');
const W = cv.width, C = W / 2, RC = 62, PX_PER_CM = 5, SPEED = 330, PERIOD = .9, FISSIONS = 4;
const sim = {neutrons: [], specks: [], flashes: [], acc: {}, burned: 0, made: 0, clock: 0, next: 0};
let seed = 7;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const rb = () => RC + state.blanket * PX_PER_CM;

function resetSim() {
  Object.assign(sim, {neutrons: [], specks: [], flashes: [], acc: {chain: 0, bred: 0, lost: 0, leak: 0},
    burned: 0, made: 0, next: sim.clock});
  $('tally').textContent = '0 / 0';
}

function launch(fate, ox, oy) {
  const a = rnd() * Math.PI * 2;
  let r;
  if (fate === 'chain') r = RC * (.2 + .7 * rnd());
  else if (fate === 'bred') r = RC + (rb() - RC) * (.1 + .85 * rnd());
  else if (fate === 'lost') r = (state.blanket ? rb() : RC + 25) * (.3 + .65 * rnd());
  else r = W;
  const ex = C + Math.cos(a) * r, ey = C + Math.sin(a) * r;
  const dist = Math.hypot(ex - ox, ey - oy);
  sim.neutrons.push({fate, ox, oy, ex, ey, t: 0, life: Math.max(.25, dist / SPEED)});
}

function cycle() {
  const b = budget();
  for (let i = 0; i < FISSIONS; i++) {
    const a = rnd() * Math.PI * 2, r = RC * .75 * Math.sqrt(rnd());
    sim.flashes.push({x: C + Math.cos(a) * r, y: C + Math.sin(a) * r, t: 0});
  }
  sim.burned += FISSIONS;
  for (const k of ['chain', 'bred', 'lost', 'leak']) {
    sim.acc[k] += FISSIONS * b[k];
    while (sim.acc[k] >= 1) {
      sim.acc[k] -= 1;
      const f = sim.flashes[sim.flashes.length - 1 - Math.floor(rnd() * FISSIONS)];
      launch(k, f.x, f.y);
    }
  }
}

function step(dt) {
  sim.clock += dt;
  while (sim.clock >= sim.next) { cycle(); sim.next += PERIOD; }
  for (const n of sim.neutrons) {
    n.t += dt;
    if (n.t >= n.life && !n.done) {
      n.done = true;
      if (n.fate === 'bred') { sim.made++; sim.specks.push({x: n.ex, y: n.ey}); if (sim.specks.length > 500) sim.specks.shift(); }
      if (n.fate === 'chain') sim.flashes.push({x: n.ex, y: n.ey, t: 0, small: true});
      if (n.fate === 'lost') n.mark = 0;
    }
    if (n.done && n.fate === 'lost') n.mark += dt;
  }
  sim.neutrons = sim.neutrons.filter(n => !n.done || (n.fate === 'lost' && n.mark < .7));
  for (const f of sim.flashes) f.t += dt;
  sim.flashes = sim.flashes.filter(f => f.t < .45);
  $('tally').textContent = `${sim.made} / ${sim.burned}`;
}

const COLOR = {chain: '#e0a526', bred: '#3fc187', lost: '#e05a40', leak: '#aab2ba'};
function draw() {
  ctx.fillStyle = '#17232a'; ctx.fillRect(0, 0, W, W);
  const R = rb();
  if (state.blanket) {
    ctx.fillStyle = '#3b3a2e'; ctx.beginPath(); ctx.arc(C, C, R, 0, 7); ctx.fill();
    ctx.strokeStyle = '#5b5844'; ctx.lineWidth = 1;
    for (let r = RC + 12; r < R; r += 12) { ctx.beginPath(); ctx.arc(C, C, r, 0, 7); ctx.stroke(); }
    ctx.fillStyle = '#c9c1a0'; ctx.font = '600 13px system-ui'; ctx.textAlign = 'center';
    ctx.fillText('U-238 BLANKET', C, C - R + 18);
  }
  // coolant and steel channels
  ctx.strokeStyle = `rgba(150,170,185,${.12 + state.steel * .012})`; ctx.lineWidth = 2;
  const reach = Math.max(R, RC);
  for (let x = C - reach; x <= C + reach; x += 26) {
    const h = Math.sqrt(Math.max(0, reach * reach - (x - C) ** 2));
    ctx.beginPath(); ctx.moveTo(x, C - h); ctx.lineTo(x, C + h); ctx.stroke();
  }
  const g = ctx.createRadialGradient(C, C, 5, C, C, RC);
  g.addColorStop(0, state.fuel === 'pu239' ? '#ffd9a8' : '#ffe9a0');
  g.addColorStop(1, state.spec === 'thermal' ? '#5a8fb8' : '#d9682a');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(C, C, RC, 0, 7); ctx.fill();
  for (const s of sim.specks) { ctx.fillStyle = '#3fc187'; ctx.fillRect(s.x - 2, s.y - 2, 4, 4); }
  for (const f of sim.flashes) {
    ctx.fillStyle = `rgba(255,250,220,${1 - f.t / .45})`;
    ctx.beginPath(); ctx.arc(f.x, f.y, (f.small ? 5 : 10) * (1 + f.t * 2), 0, 7); ctx.fill();
  }
  for (const n of sim.neutrons) {
    const u = Math.min(1, n.t / n.life), x = n.ox + (n.ex - n.ox) * u, y = n.oy + (n.ey - n.oy) * u;
    ctx.fillStyle = COLOR[n.fate];
    if (n.done) {
      ctx.strokeStyle = COLOR.lost; ctx.globalAlpha = 1 - n.mark / .7; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(x - 5, y - 5); ctx.lineTo(x + 5, y + 5); ctx.moveTo(x + 5, y - 5); ctx.lineTo(x - 5, y + 5); ctx.stroke();
      ctx.globalAlpha = 1;
    } else { ctx.beginPath(); ctx.arc(x, y, 4, 0, 7); ctx.fill(); }
  }
  ctx.fillStyle = '#1f2a2e'; ctx.font = '700 13px system-ui'; ctx.textAlign = 'center';
  ctx.fillText(state.fuel === 'pu239' ? 'Pu-239 CORE' : 'U-235 CORE', C, C + 5);
}

let last = null;
function frame(t) {
  const dt = last === null ? 0 : Math.min(.1, (t - last) / 1000);
  last = t;
  step(dt); draw();
  requestAnimationFrame(frame);
}

document.querySelectorAll('[data-spec]').forEach(el => el.onclick = () => { state.spec = el.dataset.spec; render(); });
document.querySelectorAll('[data-fuel]').forEach(el => el.onclick = () => { state.fuel = el.dataset.fuel; render(); });
document.querySelectorAll('[data-preset]').forEach(el => el.onclick = () => { Object.assign(state, PRESETS[el.dataset.preset]); render(); });
$('blanket').oninput = e => { state.blanket = +e.target.value; render(); };
$('steel').oninput = e => { state.steel = +e.target.value; render(); };

window.reactor = {budget, state, sim, step, render, PRESETS};
render(); draw();
requestAnimationFrame(frame);
