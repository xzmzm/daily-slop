(function () {
  const M = window.Meet;
  const manual = Boolean(window.__mhManualClock);
  const $ = (id) => document.getElementById(id);
  const css = (n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
  const C = { ink: css('--ink'), dim: css('--dim'), rule: css('--rule'), en: css('--en'), fr: css('--fr'), sun: css('--sun'), good: css('--good'), sea: css('--sea'), chalk: css('--chalk'), paper: css('--paper') };
  const FONT = '"Avenir Next", Avenir, "Segoe UI", system-ui, sans-serif';
  const NAMES = { wall: 'One wall', zigzag: 'Zigzag', centre: 'Middle' };
  const DIG_SECONDS = 7, TOTAL = M.ENGLAND + M.FRANCE;

  const views = {};
  for (const id of ['plan', 'sightView', 'face', 'hist']) {
    const cv = $(id), w = +cv.dataset.w, h = +cv.dataset.h;
    cv.width = w * 2; cv.height = h * 2;
    const g = cv.getContext('2d');
    g.scale(2, 2);
    views[id] = { g, w, h };
  }

  const plan = { layout: 'wall', sight: 250, gyros: 0, gradient: 0.01 };
  let seed = 175, t = 0, running = false, tunnel, stats, logged = false, history = [], last = 0;

  const metres = (v) => (Math.abs(v) < 1 ? `${Math.round(Math.abs(v) * 100)} cm` : `${Math.abs(v).toFixed(2)} m`);

  function replan() {
    tunnel = M.dig(plan, seed); stats = M.many(plan);
    t = 0; running = false; logged = false;
    $('sightOut').textContent = `${plan.sight} m`;
    $('gyrosOut').textContent = plan.gyros ? `${plan.gyros} per side` : 'none';
    $('gradientOut').textContent = plan.gradient ? `${plan.gradient.toFixed(3)} °C/m cooler` : 'same temperature';
    document.querySelectorAll('[data-layout]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.layout === plan.layout)));
    $('hours').textContent = `${Math.round(tunnel.hours)} h`;
    draw();
  }

  function dig() { t = 0; logged = false; running = true; draw(); }

  function advance(dt) {
    if (!running) return;
    t = Math.min(1, t + dt / DIG_SECONDS);
    if (t >= 1) {
      running = false;
      if (!logged) {
        logged = true;
        history.unshift({ name: `${NAMES[plan.layout]}, ${plan.sight} m, ${plan.gyros} gyro`, gap: tunnel.gap, hours: tunnel.hours });
        history = history.slice(0, 4);
      }
    }
    draw();
  }

  function draw() { drawPlan(); drawSight(); drawFace(); drawHist(); panel(); }

  function text(g, s, x, y, color, align = 'left', size = 13, weight = 500) {
    g.font = `${weight} ${size}px ${FONT}`; g.fillStyle = color; g.textAlign = align; g.fillText(s, x, y);
  }

  function drawPlan() {
    const { g, w, h } = views.plan;
    g.clearRect(0, 0, w, h);
    const l = 76, r = w - 76, mid = h / 2 + 2;
    const peak = Math.max(...tunnel.en.path.map((p) => Math.abs(p[1])), ...tunnel.fr.path.map((p) => Math.abs(p[1])));
    const top = [0.25, 0.5, 1, 2, 4, 8, 16].find((v) => v >= peak * 1.15) || 32;
    const X = (m) => l + m / TOTAL * (r - l), Y = (m) => mid - m / top * (h / 2 - 34);
    g.fillStyle = C.sea; g.fillRect(0, 0, w, h);
    g.fillStyle = C.chalk;
    for (const side of [0, 1]) {
      g.beginPath(); g.moveTo(side ? w : 0, 0);
      for (let i = 0; i <= 18; i++) {
        const wob = 60 + 9 * Math.sin(i * 1.3 + side * 2) + 5 * Math.sin(i * 2.9);
        g.lineTo(side ? w - wob : wob, i / 18 * h);
      }
      g.lineTo(side ? w : 0, h); g.fill();
    }
    text(g, 'England', 8, 20, C.en, 'left', 14, 700);
    text(g, 'France', w - 8, 20, C.fr, 'right', 14, 700);
    // Sideways scale.
    for (const v of [-top, -top / 2, top / 2, top]) {
      g.strokeStyle = 'rgba(34,49,47,0.12)'; g.lineWidth = 1; g.beginPath(); g.moveTo(l, Y(v)); g.lineTo(r, Y(v)); g.stroke();
      const label = `${v > 0 ? '+' : '−'}${Math.abs(v)} m`;
      text(g, label, r - 4, Y(v) - 4, C.dim, 'right', 12);
    }
    text(g, 'north', l + 8, 22, C.dim, 'left', 12);
    text(g, 'sideways scale enlarged', l + 8, h - 10, C.dim, 'left', 12);
    // The line both crews believe they are on.
    g.setLineDash([7, 5]); g.strokeStyle = C.dim; g.lineWidth = 1.5; g.beginPath(); g.moveTo(X(0), mid); g.lineTo(X(TOTAL), mid); g.stroke(); g.setLineDash([]);
    text(g, 'planned line: where both crews think they are', X(1600), mid + (tunnel.en.y > 0 ? 17 : -8), C.dim, 'left', 12);

    const tip = (drive, len, dir) => {
      const reach = len * t, pts = [];
      for (let i = 0; i < drive.path.length; i++) {
        const [a, y] = drive.path[i];
        if (a <= reach) { pts.push([a, y]); continue; }
        if (i) { const [b, z] = drive.path[i - 1], f = (reach - b) / (a - b); pts.push([reach, z + (y - z) * f]); }
        break;
      }
      const color = dir > 0 ? C.en : C.fr;
      const toX = (a) => dir > 0 ? X(a) : X(TOTAL - a), toY = (y) => Y(dir > 0 ? y : -y);
      g.strokeStyle = color; g.lineWidth = 5; g.lineJoin = 'round'; g.beginPath();
      pts.forEach(([a, y], i) => (i ? g.lineTo(toX(a), toY(y)) : g.moveTo(toX(a), toY(y)))); g.stroke();
      for (const [a, y] of drive.gyros) if (a <= reach) {
        g.fillStyle = C.paper; g.strokeStyle = C.sun; g.lineWidth = 2.5; g.beginPath(); g.arc(toX(a), toY(y), 6, 0, 7); g.fill(); g.stroke();
      }
      const end = pts[pts.length - 1];
      g.fillStyle = color; g.fillRect(toX(end[0]) - (dir > 0 ? 0 : 10), toY(end[1]) - 8, 10, 16);
      return [toX(end[0]), toY(end[1])];
    };
    const a = tip(tunnel.en, M.ENGLAND, 1), b = tip(tunnel.fr, M.FRANCE, -1);
    if (t >= 1) {
      g.strokeStyle = C.ink; g.lineWidth = 1.5; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke();
      // Keep the label clear of the planned line's caption and the scale labels.
      const ly = Math.abs(a[1] - b[1]) > 80 ? (a[1] + b[1]) / 2 - 8 : Math.min(a[1], b[1]) - 16;
      text(g, metres(tunnel.gap) + ' apart', a[0] + 16, ly, C.ink, 'left', 17, 700);
    } else if (t > 0) {
      text(g, `${(M.ENGLAND * t / 1000).toFixed(1)} km`, a[0], a[1] - 14, C.en, 'center', 13, 700);
      text(g, `${(M.FRANCE * t / 1000).toFixed(1)} km`, b[0], b[1] + 24, C.fr, 'center', 13, 700);
    }
    if (plan.gyros) text(g, '○ gyro check', r - 170, h - 10, C.sun, 'left', 13, 700);
  }

  function drawSight() {
    const { g, w, h } = views.sightView;
    g.clearRect(0, 0, w, h);
    const top = 26, bot = h - 26, mid = (top + bot) / 2, half = (bot - top) / 2 - 16;
    // Cooler air near the walls; the right wall (bottom) is a little warmer.
    const cool = plan.gradient / 0.02;
    const grad = g.createLinearGradient(0, top, 0, bot);
    grad.addColorStop(0, `rgba(31,95,168,${0.5 * cool})`); grad.addColorStop(0.5, 'rgba(31,95,168,0)'); grad.addColorStop(1, `rgba(31,95,168,${0.5 * cool * 0.85})`);
    g.fillStyle = grad; g.fillRect(0, top, w, bot - top);
    g.fillStyle = C.chalk; g.fillRect(0, 0, w, top); g.fillRect(0, bot, w, h - bot);
    text(g, 'left wall', 8, 18, C.dim, 'left', 12); text(g, 'right wall', 8, h - 8, C.dim, 'left', 12);
    text(g, 'digging →', w - 8, 18, C.dim, 'right', 12);
    const xs = [26, 119, 212, 305], s = 1;
    const yOf = (p) => mid - p * half;
    const stations = xs.map((x, k) => [x, M.place(plan.layout, k)]);
    for (let k = 0; k < 3; k++) {
      const [x0, p0] = stations[k], [x1, p1] = stations[k + 1];
      const c0 = M.bend(p0, plan.gradient), c1 = M.bend(p1, plan.gradient);
      g.setLineDash([4, 4]); g.strokeStyle = C.dim; g.lineWidth = 1; g.beginPath(); g.moveTo(x0, yOf(p0)); g.lineTo(x1, yOf(p1)); g.stroke(); g.setLineDash([]);
      g.strokeStyle = C.sun; g.lineWidth = 2.5; g.beginPath();
      for (let i = 0; i <= 24; i++) {
        const u = i / 24;
        const d = s * (c0 * u * u / 2 + (c1 - c0) * u ** 3 / 6 - u * (c0 / 2 + (c1 - c0) / 6));
        const y = yOf(p0 + (p1 - p0) * u) - d * 1.3e10;
        i ? g.lineTo(x0 + (x1 - x0) * u, y) : g.moveTo(x0, y);
      }
      g.stroke();
    }
    for (const [x, p] of stations) { g.fillStyle = C.ink; g.beginPath(); g.arc(x, yOf(p), 5, 0, 7); g.fill(); }
    if (plan.gradient === 0) text(g, 'no bending', w / 2, mid + 24, C.dim, 'center', 12);
  }

  function drawFace() {
    const { g, w, h } = views.face;
    g.clearRect(0, 0, w, h);
    g.fillStyle = C.chalk; g.fillRect(0, 0, w, h);
    if (t < 1) { text(g, 'not met yet', w / 2, h / 2 + 5, C.dim, 'center', 14); return; }
    const gap = Math.max(-9, Math.min(9, tunnel.gap));
    const scale = Math.min(24, (w - 24) / (M.DIAMETER + Math.abs(gap))), rad = M.DIAMETER / 2 * scale;
    const a = w / 2 - gap / 2 * scale, b = w / 2 + gap / 2 * scale, cy = h / 2 - 8;
    const ring = (x, color) => { g.beginPath(); g.arc(x, cy, rad, 0, 7); g.globalAlpha = 0.22; g.fillStyle = color; g.fill(); g.globalAlpha = 1; g.strokeStyle = color; g.lineWidth = 3; g.stroke(); };
    ring(a, C.en); ring(b, C.fr);
    g.fillStyle = C.en; g.beginPath(); g.arc(a, cy, 3, 0, 7); g.fill();
    g.fillStyle = C.fr; g.beginPath(); g.arc(b, cy, 3, 0, 7); g.fill();
    text(g, `${metres(tunnel.gap)} in a 4.8 m bore`, w / 2, h - 8, C.ink, 'center', 13, 700);
  }

  function drawHist() {
    const { g, w, h } = views.hist;
    g.clearRect(0, 0, w, h);
    if (t < 1) { text(g, 'dig to find out', w / 2, h / 2 + 5, C.dim, 'center', 14); return; }
    const span = 6, l = 14, r = w - 14, base = h - 34, bins = 60;
    const X = (v) => l + (Math.max(-span, Math.min(span, v)) + span) / (2 * span) * (r - l);
    g.fillStyle = 'rgba(34,116,74,0.22)'; g.fillRect(X(-M.REAL), 22, X(M.REAL) - X(-M.REAL), base - 22);
    const n = new Array(bins).fill(0);
    for (const v of stats.gaps) n[Math.max(0, Math.min(bins - 1, Math.floor((v + span) / (2 * span) * bins)))]++;
    const peak = Math.max(...n), bw = (r - l) / bins;
    g.fillStyle = C.dim;
    n.forEach((c, i) => { if (c) g.fillRect(l + i * bw + 0.5, base - c / peak * (base - 34), bw - 1, c / peak * (base - 34)); });
    g.strokeStyle = C.ink; g.lineWidth = 1; g.beginPath(); g.moveTo(l, base); g.lineTo(r, base); g.stroke();
    for (const v of [-4, -2, 0, 2, 4]) text(g, v ? `${v > 0 ? '+' : '−'}${Math.abs(v)} m` : '0', X(v), h - 7, C.dim, 'center', 12);
    g.fillStyle = C.sun; g.beginPath(); g.moveTo(X(tunnel.gap), base + 1); g.lineTo(X(tunnel.gap) - 6, base + 10); g.lineTo(X(tunnel.gap) + 6, base + 10); g.fill();
    const left = stats.gaps.reduce((s, v) => s + v, 0) / stats.gaps.length > 1;
    text(g, `${Math.round(stats.good * 100)}% as close as 1990`, left ? l : r, 16, C.good, left ? 'left' : 'right', 13, 700);
  }

  function panel() {
    const v = $('verdict'), miss = Math.abs(tunnel.gap);
    $('typical').textContent = t >= 1 ? metres(stats.median) : '–';
    let cls = '', head = 'Ready to dig', body = 'Both crews think they are on the dashed line.';
    if (t > 0 && t < 1) { head = 'Digging…'; body = `${((1 - t) * TOTAL / 1000).toFixed(1)} km of chalk still between them.`; }
    if (t >= 1) {
      head = `${metres(miss)} apart`;
      if (miss > M.DIAMETER) { cls = 'bad'; body = 'The two bores missed each other completely.'; }
      else if (miss > 1) { cls = 'bad'; body = 'The bores overlap, but not enough for a straight tunnel.'; }
      else if (miss > M.REAL) { cls = 'mid'; body = 'They met. The 1990 crews were closer: 36 cm.'; }
      else { cls = 'good'; body = 'As close as the 1990 crews, who were 36 cm apart.'; }
    }
    v.className = 'verdict ' + cls;
    v.replaceChildren(Object.assign(document.createElement('b'), { textContent: head }), body);
    $('log').replaceChildren(...history.map((e) => {
      const tr = document.createElement('tr');
      for (const s of [e.name, metres(e.gap), `${Math.round(e.hours)} h`]) tr.append(Object.assign(document.createElement('td'), { textContent: s }));
      return tr;
    }));
  }

  document.querySelectorAll('[data-layout]').forEach((b) => b.addEventListener('click', () => { plan.layout = b.dataset.layout; replan(); }));
  for (const id of ['sight', 'gyros', 'gradient']) $(id).addEventListener('input', (e) => { plan[id] = +e.target.value; replan(); });
  $('dig').addEventListener('click', dig);
  $('luck').addEventListener('click', () => { seed = 1 + Math.floor(Math.random() * 1e9); replan(); dig(); });

  replan();
  window.__mh = { advance, state: () => ({ t, running, gap: tunnel.gap, median: stats.median, good: stats.good, plan: { ...plan } }) };
  if (!manual) {
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    dig();
    if (reduced) advance(DIG_SECONDS);
    requestAnimationFrame(function loop(now) {
      const dt = last ? Math.min(0.1, (now - last) / 1000) : 0;
      last = now;
      if (running) advance(dt);
      requestAnimationFrame(loop);
    });
  }
})();
