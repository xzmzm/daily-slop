const starsApp = (() => {
  const { NAMES, CENTRES, HEX, WEIGHTS, W, H, PAD, TURN } = optics;
  const $ = id => document.getElementById(id), svg = (tag, attrs, parent) => {
    const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const k in attrs) el.setAttribute(k, attrs[k]);
    return parent.appendChild(el);
  };
  const ALL = NAMES.map((_, j) => j), HALF = TURN / 2, BEST = 324, BIN = 10, BINS = Math.round(TURN / BIN);
  const wrap = h => ((h + HALF) % TURN + TURN) % TURN - HALF;
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const state = { stage: 'tip', tilt: [], height: [], known: new Set(), sel: -1, moving: [], pair: false, busy: false, reached: false, tried: new Set(), triedFor: '' };
  let run = 0, seed = 7, queued = false;

  // ---- light ----
  const photo = $('photo').getContext('2d'), image = photo.createImageData(720, 480), pixels = new Uint32Array(image.data.buffer);
  const small = document.createElement('canvas'), smallCtx = small.getContext('2d');
  const STOPS = [[0, 9, 5, 12], [.16, 38, 9, 20], [.36, 128, 26, 18], [.56, 226, 84, 20], [.76, 255, 176, 58], [.9, 255, 232, 160], [1, 255, 253, 246]];
  const COLOURS = Uint32Array.from({ length: 1024 }, (_, i) => {
    const v = i / 1023, k = Math.max(1, STOPS.findIndex(s => s[0] >= v)), a = STOPS[k - 1], b = STOPS[k], f = (v - a[0]) / (b[0] - a[0]);
    const [r, g, bl] = [1, 2, 3].map(c => Math.round(a[c] + (b[c] - a[c]) * f));
    return (255 << 24 | bl << 16 | g << 8 | r) >>> 0;
  });
  // Brightness on a log scale. Zooming in (z from 0 to 1) moves white from 4 mirrors’ worth to 324.
  let gain = 0, floor = 0;
  const expose = z => { floor = .012 * .4 ** z; gain = 1023 / Math.log(1 + 4 * (BEST / 4) ** z / floor); };
  const shade = v => COLOURS[Math.min(1023, Math.log(1 + v / floor) * gain) | 0];
  const PAIR = { x: 11, y: 5, faint: .6 };       // pixels from the middle to each star

  const phases = () => state.height.map(optics.phaseOf);
  function drawPhoto() {
    const { re, im } = optics.field(state.stage === 'tip' ? 'wide' : 'close', state.tilt, phases(), state.moving);
    const at = (x, y) => { const i = y * W + x; return re[i] * re[i] + im[i] * im[i]; };
    const two = state.pair && state.stage === 'level';
    expose(state.stage === 'tip' ? 0 : 1);
    for (let y = 0, i = 0; y < 480; y++) for (let x = 0; x < 720; x++, i++) {
      const X = x + PAD, Y = y + PAD;
      pixels[i] = shade(two ? at(X + PAIR.x, Y - PAIR.y) + PAIR.faint * at(X - PAIR.x, Y + PAIR.y) : at(X, Y));
    }
    photo.putImageData(image, 0, 0);
  }
  function drawBetween(scale) {
    const { re, im } = optics.between(scale, phases()), w = W / 2, h = H / 2;
    small.width = w; small.height = h;
    const shot = smallCtx.createImageData(w, h), px = new Uint32Array(shot.data.buffer);
    for (let i = 0; i < px.length; i++) px[i] = shade(re[i] * re[i] + im[i] * im[i]);
    smallCtx.putImageData(shot, 0, 0);
    photo.drawImage(small, PAD / 2, PAD / 2, 360, 240, 0, 0, 720, 480);
  }

  // ---- the mirror ----
  const flip = ([x, y]) => `${x.toFixed(4)},${(-y).toFixed(4)}`;
  const mirror = $('mirror');
  for (const [cx, cy] of [[0, 0], ...CENTRES]) svg('polygon', { class: 'back', points: HEX.map(([x, y]) => flip([cx + x * 1.13, cy + y * 1.13])).join(' ') }, mirror);
  const hexes = ALL.map(j => {
    const g = svg('g', { class: 'hex', id: 'm-' + NAMES[j], tabindex: 0, role: 'button', 'aria-label': `Mirror ${NAMES[j]}` }, mirror);
    const face = svg('polygon', { points: HEX.map(([x, y]) => flip([CENTRES[j][0] + x, CENTRES[j][1] + y])).join(' ') }, g);
    return { g, face };
  });
  const arms = svg('g', { class: 'arms' }, mirror);
  for (const deg of [90, -60, -120]) svg('line', { x1: 0, y1: 0, x2: 3.3 * Math.cos(deg * Math.PI / 180), y2: -3.3 * Math.sin(deg * Math.PI / 180) }, arms);
  svg('circle', { r: .37 }, arms);
  hexes.forEach((hex, j) => { hex.name = svg('text', { x: CENTRES[j][0], y: -CENTRES[j][1] + .13 }, mirror); hex.name.textContent = NAMES[j]; });
  const ring = svg('polygon', { class: 'ring', points: '' }, mirror);
  const GOLD = [[74, 44, 20], [176, 112, 26], [255, 205, 84]];
  const gold = v => { const k = v < .5 ? 0 : 1, f = v * 2 - k; return `rgb(${[0, 1, 2].map(c => Math.round(GOLD[k][c] + (GOLD[k + 1][c] - GOLD[k][c]) * f))})`; };
  // How far each mirror's wave helps the total: 1 in step, 0 working against it.
  function helping() {
    const p = phases(), all = optics.middle(p);
    return p.map(a => (1 + Math.cos(a - all.angle)) / 2);
  }
  function drawMirror() {
    const help = state.stage === 'tip' ? null : helping();
    hexes.forEach(({ g, face, name }, j) => {
      const v = help ? help[j] : .74 + .16 * Math.sin(state.tilt[j].x / 70 + 1) * Math.cos(state.tilt[j].y / 60);
      face.setAttribute('fill', gold(v));
      name.setAttribute('fill', v < .5 ? '#ffe9b8' : '#3b2208'); name.setAttribute('stroke', gold(v));
      g.classList.toggle('on', j === state.sel);
      g.setAttribute('aria-pressed', j === state.sel);
    });
    ring.setAttribute('points', state.sel < 0 ? '' : HEX.map(([x, y]) => flip([CENTRES[state.sel][0] + x, CENTRES[state.sel][1] + y])).join(' '));
  }

  // ---- marks over the picture ----
  const marks = $('marks');
  function drawMarks() {
    marks.replaceChildren();
    const scale = state.stage === 'tip' ? optics.WIDE : optics.CLOSE, long = state.stage === 'tip' ? 2 : .5;
    if (state.stage === 'zoom') return;
    svg('path', { class: 'bar', d: `M24 452v6h${long / scale}v-6` }, marks);
    svg('text', { x: 24, y: 444 }, marks).textContent = long === 2 ? '2 arcseconds' : 'half an arcsecond';
    if (state.stage !== 'tip') return;
    svg('circle', { class: 'aim', cx: 360, cy: 240, r: 17 }, marks);
    ALL.forEach(j => {
      const t = state.tilt[j];
      if (!state.known.has(j) || home(j)) return;
      if (j === state.sel) svg('circle', { class: 'pick', cx: 360 + t.x, cy: 240 + t.y, r: 17 }, marks);
      svg('text', { class: 'tag', x: 360 + t.x, y: 240 + t.y + (t.y > 180 ? -22 : 36) }, marks).textContent = NAMES[j];
    });
  }

  // ---- height curve ----
  const curve = $('curve'), bin = h => Math.min(BINS - 1, Math.max(0, Math.round((wrap(h) + HALF) / BIN)));
  function without(j) { return optics.middle(phases(), j); }
  const level = (r, j, h) => { const a = optics.phaseOf(h), w = WEIGHTS[j]; return (r.re + w * Math.cos(a)) ** 2 + (r.im + w * Math.sin(a)) ** 2; };
  const now = () => optics.middle(phases()).size ** 2;
  const best = j => wrap(without(j).angle / (4 * Math.PI) * optics.LAMBDA * 1e9);
  function drawCurve() {
    curve.replaceChildren();
    const j = state.sel;
    svg('path', { class: 'grid', d: 'M0 78H440' }, curve);
    if (state.stage !== 'level' || j < 0) return;
    const r = without(j), top = (r.size + WEIGHTS[j]) ** 2, X = h => 11 + (h + HALF) / TURN * 418, Y = v => 78 - v / top * 58;
    freshen(j);
    let d = '', on = false;
    for (let b = 0; b < BINS; b++) {
      const h = -HALF + b * BIN;
      if (state.tried.has(b)) { d += `${on ? 'L' : 'M'}${X(h).toFixed(1)} ${Y(level(r, j, h)).toFixed(1)}`; on = true; } else on = false;
    }
    svg('path', { class: 'line', d }, curve);
    svg('circle', { r: 6.5, cx: X(state.height[j]), cy: Y(level(r, j, state.height[j])) }, curve);
  }
  // The heights tried so far only count while the other 17 mirrors stay where they are.
  function freshen(j) {
    const r = without(j), key = [j, r.re.toFixed(4), r.im.toFixed(4)].join();
    if (key !== state.triedFor) { state.tried.clear(); state.triedFor = key; }
    state.tried.add(bin(state.height[j]));
  }
  function moveTo(j, h, d = wrap(h - state.height[j])) {
    const from = h - d, n = Math.ceil(Math.abs(d) / BIN * 2);
    freshen(j);
    for (let i = 1; i <= n; i++) state.tried.add(bin(from + d * i / n));
    state.height[j] = wrap(h);
  }

  // ---- words ----
  const times = v => v < 9.95 ? v.toFixed(1) : Math.round(v).toLocaleString('en');
  const home = j => state.tilt[j].x === 0 && state.tilt[j].y === 0;
  const spread = () => { const a = optics.middle(phases()).angle; return Math.max(...phases().map(p => Math.abs(wrap((p - a) / (4 * Math.PI) * optics.LAMBDA * 1e9)))); };
  const worst = () => helping().reduce((w, v, j, all) => v < all[w] ? j : w, 0);
  function words() {
    const { stage, sel, pair } = state, placed = ALL.filter(home).length, name = NAMES[sel], bright = now();
    let s;
    if (stage === 'tip') s = sel < 0 ? 'Webb is looking at one star. Click a mirror to see which of the 18 dots is its picture.'
      : home(sel) ? `${name} is on target. ${placed} of 18 done.`
      : `That dot is ${name}’s. Drag the mirror to tip it, and bring the dot to the ring.`;
    else if (stage === 'zoom') s = 'All 18 pictures are in one place. Zooming in…';
    else if (bright > .97 * BEST) s = pair ? 'With the mirrors level you can see it’s two stars.' : `All 18 are level to within ${spread() <= 1 ? 'a nanometre' : Math.ceil(spread()) + ' nanometres'}. Now they work as one mirror, 6.5 metres across.`;
    else if (pair) s = 'One star or two? You can’t tell until the mirrors are level.';
    else if (state.reached) s = `${NAMES[worst()]} is out of step. The middle has dropped from 324 to ${times(bright)}.`;
    else if (sel < 0) s = 'All the light is in one place, but it’s a smudge. The mirrors aren’t level, so their waves arrive out of step. Pick a dark one.';
    else s = `Raise or lower ${name} until the middle is as bright as it gets.`;
    $('status').textContent = s;
    $('count').hidden = stage !== 'level';
    $('times').textContent = times(bright) + '×';
    $('lift').hidden = stage === 'tip';
    $('liftName').textContent = sel < 0 ? 'Middle of the star, as you raise a mirror' : `Middle of the star, as you raise ${name}`;
    $('liftRead').textContent = stage === 'level' && sel >= 0 ? `${state.height[sel] < -.5 ? '−' : ''}${Math.abs(Math.round(state.height[sel]))} nm` : '';
    $('height').disabled = stage !== 'level' || sel < 0;
    $('height').value = sel >= 0 ? state.height[sel] : 0;
    $('one').textContent = sel < 0 ? 'Pick a mirror' : stage === 'tip' ? `Centre ${name}` : `Try every height`;
    $('one').disabled = state.busy || sel < 0 || stage === 'zoom' || (stage === 'tip' && home(sel));
    $('rest').textContent = stage === 'tip' ? (placed ? 'Stack the rest' : 'Stack them all') : 'Level them all';
    $('rest').disabled = state.busy || stage === 'zoom' || (stage === 'level' && spread() < 1);
    $('target').hidden = stage !== 'level';
    $('single').setAttribute('aria-pressed', !pair); $('pair').setAttribute('aria-pressed', pair);
    $('note').textContent = stage !== 'level' ? '' : pair ? 'An invented pair, 0.12 arcseconds apart.' : 'Gold mirrors help. Dark ones work against the rest.';
  }
  function draw() {
    queued = false;
    if (state.stage !== 'zoom') drawPhoto();
    drawMirror(); drawMarks(); drawCurve(); words();
  }
  function refresh() { if (!queued) { queued = true; requestAnimationFrame(draw); } }

  // ---- motion ----
  const ease = t => t * t * (3 - 2 * t);
  function play(ms, step) {                       // false if something newer took over
    const mine = run;
    if (still.matches) { step(1); refresh(); return Promise.resolve(true); }
    return new Promise(done => {
      let start = null;
      const tick = t => {
        if (mine !== run) return done(false);
        start ??= t;
        const f = Math.min(1, (t - start) / ms);
        step(f); draw();
        f < 1 ? requestAnimationFrame(tick) : done(true);
      };
      requestAnimationFrame(tick);
    });
  }
  const busy = async work => { state.busy = true; const ok = await work(); if (ok !== false) { state.busy = false; refresh(); } };
  const stop = () => { run++; state.busy = false; };

  function select(j) { state.sel = j; state.moving = [j]; if (state.stage === 'tip') state.known.add(j); refresh(); }
  function twitch(j) {
    if (home(j)) return;
    const { x, y } = state.tilt[j];
    return play(900, f => { state.tilt[j] = { x: x + 9 * Math.sin(f * Math.PI * 6) * (1 - f), y }; });
  }
  function glide(list, ms) {
    const from = list.map(j => ({ ...state.tilt[j] }));
    state.moving = list;
    return play(ms, f => list.forEach((j, i) => { const k = 1 - ease(f); state.tilt[j] = f === 1 ? { x: 0, y: 0 } : { x: from[i].x * k, y: from[i].y * k }; }));
  }
  async function zoom() {
    state.stage = 'zoom'; state.sel = -1; state.moving = [];
    if (!await play(700, () => {})) return false;
    const ratio = optics.CLOSE / optics.WIDE;
    if (!await play(1700, f => { if (f < 1) { expose(ease(f)); drawBetween(optics.WIDE * ratio ** ease(f)); } })) return false;
    state.stage = 'level';
    draw();
    return true;
  }
  const settle = async () => ALL.every(home) ? zoom() : true;
  const centre = j => busy(async () => await glide([j], 700) && settle());
  const stack = () => busy(async () => {
    for (const group of [0, 1, 2]) {             // six at a time, as the Webb team did
      const list = ALL.slice(group * 6, group * 6 + 6).filter(j => !home(j));
      if (list.length && !await glide(list, 1000)) return false;
    }
    return settle();
  });
  async function lift(j, ms) {
    const from = state.height[j], d = wrap(best(j) - from);
    return play(ms, f => moveTo(j, from + d * ease(f)));
  }
  const tryAll = j => busy(async () => {
    const from = state.height[j];
    return await play(2000, f => moveTo(j, from + TURN * ease(f), TURN * ease(f))) && lift(j, 500);
  });
  const levelAll = () => busy(async () => {
    for (let pass = 0; pass < 12 && spread() >= 1; pass++)
      for (const j of ALL) {
        select(j);
        moveTo(j, state.height[j], TURN);         // every height tried
        if (Math.abs(wrap(best(j) - state.height[j])) > .5 && !await lift(j, pass ? 90 : 260)) return false;
      }
    state.reached = true;
    return true;
  });

  // ---- hands ----
  const reach = j => { if (now() > .97 * BEST) state.reached = true; refresh(); };
  function drag(el, j, event) {
    if (state.busy || state.stage === 'zoom') return;
    stop(); select(j);
    const from = { ...state.tilt[j] }, h = state.height[j], k = 720 / $('sky').clientWidth;
    let moved = false;
    el.setPointerCapture(event.pointerId);
    const move = e => {
      const dx = e.clientX - event.clientX, dy = e.clientY - event.clientY;
      if (!moved && Math.hypot(dx, dy) < 4) return;
      moved = true;
      if (state.stage === 'tip') state.tilt[j] = { x: Math.max(-345, Math.min(345, from.x + dx * k)), y: Math.max(-225, Math.min(225, from.y + dy * k)) };
      else moveTo(j, h - dy * 4);
      refresh();
    };
    const up = () => {
      el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up);
      if (state.stage !== 'tip') return reach();
      if (!moved) return twitch(j);
      if (Math.hypot(state.tilt[j].x, state.tilt[j].y) < 16) busy(async () => await glide([j], 160) && settle());
    };
    el.addEventListener('pointermove', move); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
  }
  hexes.forEach(({ g }, j) => {
    g.addEventListener('pointerdown', e => { e.preventDefault(); g.focus({ preventScroll: true }); drag(g, j, e); });
    g.addEventListener('keydown', e => {
      if (state.busy || state.stage === 'zoom') return;
      const arrow = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); stop(); select(j); if (state.stage === 'tip') twitch(j); return; }
      if (!arrow) return;
      e.preventDefault(); stop(); select(j);
      if (state.stage === 'tip') {
        const t = state.tilt[j], n = e.shiftKey ? 30 : 8;
        state.tilt[j] = { x: Math.max(-345, Math.min(345, t.x + arrow[0] * n)), y: Math.max(-225, Math.min(225, t.y + arrow[1] * n)) };
        if (Math.hypot(state.tilt[j].x, state.tilt[j].y) < 8) centre(j);
      } else moveTo(j, state.height[j] + (arrow[0] - arrow[1]) * (e.shiftKey ? 50 : 10));
      reach();
    });
  });
  marks.addEventListener('pointerdown', e => {
    if (state.stage !== 'tip' || state.busy) return;
    const box = marks.getBoundingClientRect(), x = (e.clientX - box.left) / box.width * 720 - 360, y = (e.clientY - box.top) / box.height * 480 - 240;
    const near = ALL.filter(j => !home(j)).map(j => [Math.hypot(state.tilt[j].x - x, state.tilt[j].y - y), j]).sort((a, b) => a[0] - b[0])[0];
    if (near && near[0] < 26) { e.preventDefault(); drag(marks, near[1], e); }
  });
  $('height').addEventListener('input', e => { if (state.busy) return; moveTo(state.sel, +e.target.value); reach(); });
  $('one').addEventListener('click', () => { stop(); state.stage === 'tip' ? centre(state.sel) : tryAll(state.sel).then(reach); });
  $('rest').addEventListener('click', () => { stop(); state.stage === 'tip' ? stack() : levelAll(); });
  $('single').addEventListener('click', () => { state.pair = false; refresh(); });
  $('pair').addEventListener('click', () => { state.pair = true; refresh(); });
  $('again').addEventListener('click', () => { stop(); scatter(++seed); });

  function scatter(n) {
    let a = n * 7919;
    const random = () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
    const spots = [];
    while (spots.length < 18) {
      const s = { x: Math.round(random() * 620 - 310), y: Math.round(random() * 370 - 185) };
      if (Math.hypot(s.x, s.y) > 60 && spots.every(o => Math.hypot(o.x - s.x, o.y - s.y) > 62)) spots.push(s);
    }
    Object.assign(state, { stage: 'tip', tilt: spots, sel: -1, moving: [], pair: false, reached: false, triedFor: '' });
    do state.height = ALL.map(() => Math.round(random() * TURN - HALF)); while (now() < 8 || now() > 26);   // a typical muddle
    state.known.clear();
    refresh();
  }
  scatter(seed);
  setTimeout(optics.closeTables, 600);
  return { state, now, best, spread, helping };
})();
