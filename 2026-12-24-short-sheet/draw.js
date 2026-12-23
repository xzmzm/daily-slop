'use strict';
// Draws the folded sheet on a plain 2D canvas. The view is orthographic, so every flat
// piece of paper reaches the screen by an affine map and its pattern can be painted with
// setTransform. A small BSP tree puts the pieces in back-to-front order.
const draw = (() => {
const {RAD, clamp, ease, span} = fold;
const INK = '74,15,38', LAYER = .008;
const dot = (p, q) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2];
const sub = (p, q) => [p[0] - q[0], p[1] - q[1], p[2] - q[2]];
const cross = (p, q) => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]];
const unit = p => { const l = Math.hypot(...p); return p.map(v => v / l); };
const mix = (p, q, k) => p + (q - p) * k;

// ---- wrapping paper ------------------------------------------------------------
const RES = 26;                                   // tile pixels per cm
const star = (g, x, y, r, points = 5, inner = .42) => {
  g.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const a = i * Math.PI / points - Math.PI / 2, d = i % 2 ? r * inner : r;
    g.lineTo(x + d * Math.cos(a), y + d * Math.sin(a));
  }
  g.closePath(); g.fill();
};
const disc = (g, x, y, r) => { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
const PRINTS = {
  stars: [6, g => {
    g.fillStyle = '#17694a'; g.fillRect(0, 0, 6, 6);
    g.fillStyle = '#ffd9d2'; star(g, 1.5, 1.6, 1.15); star(g, 4.5, 4.6, 1.15);
    g.fillStyle = '#f2b84b'; for (const [x, y] of [[4.5, 1.6], [1.5, 4.6]]) disc(g, x, y, .3);
  }],
  stripes: [4, g => {
    g.fillStyle = '#fff'; g.fillRect(0, 0, 4, 4);
    g.fillStyle = '#d3202f';
    for (let i = -4; i < 8; i += 4) { g.beginPath(); g.moveTo(i, 4); g.lineTo(i + 4, 0); g.lineTo(i + 6.3, 0); g.lineTo(i + 2.3, 4); g.fill(); }
  }],
  trees: [6, g => {
    g.fillStyle = '#2458ab'; g.fillRect(0, 0, 6, 6);
    const tree = (x, y, c) => {
      g.fillStyle = c;
      for (const [top, w, h] of [[0, .75, 1.1], [.65, 1, 1.2], [1.4, 1.25, 1.3]]) { g.beginPath(); g.moveTo(x, y + top); g.lineTo(x + w, y + top + h); g.lineTo(x - w, y + top + h); g.fill(); }
      g.fillRect(x - .16, y + 2.6, .32, .45);
    };
    tree(1.5, .1, '#fff'); tree(4.5, 2.95, '#a9d4f5');
    g.fillStyle = '#fff'; for (const [x, y] of [[4.5, 1.1], [3.4, 2.2], [1.5, 4.4], [.4, 5.4], [5.7, 5.4]]) disc(g, x, y, .14);
  }],
  dots: [4, g => {
    g.fillStyle = '#5a276d'; g.fillRect(0, 0, 4, 4);
    g.fillStyle = '#f4b942'; disc(g, 1, 1, .72); disc(g, 3, 3, .72);
    g.fillStyle = '#5a276d'; disc(g, 1, 1, .4);
    g.fillStyle = '#f7c9d8'; disc(g, 3, 1, .24); disc(g, 1, 3, .24);
  }],
  snow: [5, g => {
    g.fillStyle = '#1f3440'; g.fillRect(0, 0, 5, 5);
    g.strokeStyle = '#fff'; g.lineWidth = .17; g.lineCap = 'round';
    for (const [x, y, r] of [[1.3, 1.3, 1], [3.8, 3.8, 1], [3.8, 1.3, .42], [1.3, 3.8, .42]]) for (let i = 0; i < 6; i++) {
      const a = i * Math.PI / 3, p = k => [x + r * k * Math.cos(a), y + r * k * Math.sin(a)];
      g.beginPath(); g.moveTo(x, y); g.lineTo(...p(1)); g.stroke();
      if (r > .5) for (const s of [-1, 1]) { g.beginPath(); g.moveTo(...p(.6)); g.lineTo(x + r * .95 * Math.cos(a + s * .33), y + r * .95 * Math.sin(a + s * .33)); g.stroke(); }
    }
  }],
  back: [5, g => {                                // the plain side, with a 5 cm cutting grid
    g.fillStyle = '#fffaf6'; g.fillRect(0, 0, 5, 5);
    g.fillStyle = '#e6d6d6'; g.fillRect(0, 0, 5, .07); g.fillRect(0, 0, .07, 5);
  }],
};
const tiles = {};
function tile(name) {
  if (tiles[name]) return tiles[name];
  const [size, paint] = PRINTS[name], c = document.createElement('canvas'), g = c.getContext('2d');
  c.width = c.height = size * RES; g.scale(RES, RES); paint(g);
  return tiles[name] = c;
}
function pattern(g, name) {
  const p = g.createPattern(tile(name), 'repeat');
  p.setTransform(new DOMMatrix().scale(1 / RES));
  return p;
}

// ---- back-to-front order ---------------------------------------------------------
function build(list) {
  if (!list.length) return null;
  const root = list[0], on = [root], front = [], behind = [];
  for (const p of list.slice(1)) {
    const side = p.pts.map(q => { const d = dot(root.n, q) - root.d; return Math.abs(d) < 1e-4 ? 0 : d; });
    const up = side.some(d => d > 0), down = side.some(d => d < 0);
    if (!up && !down) on.push(p);
    else if (!down) front.push(p);
    else if (!up) behind.push(p);
    else {
      const halves = [{...p, pts: [], edge: []}, {...p, pts: [], edge: []}];
      p.pts.forEach((q, i) => {
        const j = (i + 1) % p.pts.length, r = p.pts[j], a = side[i], b = side[j];
        halves.forEach((h, k) => {
          const s = k ? -1 : 1;
          if (a * s >= 0) { h.pts.push(q); h.edge.push(a === 0 && b * s < 0 ? 0 : p.edge[i]); }
          if (a * b < 0) { const t = a / (a - b); h.pts.push(q.map((v, m) => mix(v, r[m], t))); h.edge.push(a * s > 0 ? 0 : p.edge[i]); }
        });
      });
      front.push(halves[0]); behind.push(halves[1]);
    }
  }
  return {root, on, front: build(front), behind: build(behind)};
}
function walk(node, view, visit) {
  if (!node) return;
  const facing = dot(node.root.n, view) > 0;
  walk(facing ? node.behind : node.front, view, visit);
  node.on.forEach(visit);
  walk(facing ? node.front : node.behind, view, visit);
}
function solid(pts, extra) {
  const n = unit(cross(sub(pts[1], pts[0]), sub(pts[2], pts[0])));
  return {pts, n, d: dot(n, pts[0]), edge: pts.map(() => 0), ...extra};
}

function hull(pts) {
  pts = [...pts].sort((p, q) => p[0] - q[0] || p[1] - q[1]);
  const half = list => { const h = []; for (const p of list) { while (h.length > 1 && (h.at(-1)[0] - h.at(-2)[0]) * (p[1] - h.at(-2)[1]) <= (h.at(-1)[1] - h.at(-2)[1]) * (p[0] - h.at(-2)[0])) h.pop(); h.push(p); } h.pop(); return h; };
  return [...half(pts), ...half(pts.reverse())];
}

// ---- one frame -------------------------------------------------------------------
const FLAT = 60, FOLDED = 36;                     // camera height above the table, degrees
function frame(canvas, s) {
  const {box, sheet, turn, wrapped, parts, t, angle, spin, ribbon, print, name} = s, {a, b, h} = box;
  const dpr = Math.min(2, devicePixelRatio || 1), W = canvas.clientWidth, H = canvas.clientHeight, g = canvas.getContext('2d');
  if (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(H * dpr)) { canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); }
  g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);

  const k = span(t, .05, .95), el = mix(FLAT, FOLDED, k) * RAD, w = (mix(turn, angle, k) + spin) * RAD;
  const ce = Math.cos(el), se = Math.sin(el), cw = Math.cos(w), sw = Math.sin(w);
  const near = Math.min(W * .88 / sheet.w, (H - 60) / (sheet.h * Math.sin(FLAT * RAD)));
  const ca = Math.abs(Math.cos(angle * RAD)), sa = Math.abs(Math.sin(angle * RAD));
  const far = Math.min(W * .74 / (a * ca + b * sa), H * .72 / ((a * sa + b * ca) * Math.sin(FOLDED * RAD) + h * Math.cos(FOLDED * RAD)), near * 2.1);
  let px = near * Math.pow(far / near, span(t, .45, 1)), Y0 = H / 2 - 8 + h / 2 * ce * px * k;
  const X0 = W / 2;
  const screen = p => [X0 + (p[0] * cw - p[1] * sw) * px, Y0 - ((p[0] * sw + p[1] * cw) * se + p[2] * ce) * px];
  const view = [-ce * sw, -ce * cw, se];
  const light = unit([-.42 * cw - .5 * sw, .42 * sw - .5 * cw, 1.05]);
  const shade = n => clamp(.5 - .5 * dot(n, light)) * .95;

  const T = fold.phases(wrapped.style, t), list = [], ground = [];
  const face = (pts, top) => { const f = solid(pts, {box: true, top}); if (dot(f.n, view) > 0) list.push(f); };
  const A = a / 2, B = b / 2;
  face([[-A, -B, h], [A, -B, h], [A, B, h], [-A, B, h]], true);
  face([[-A, -B, 0], [A, -B, 0], [A, -B, h], [-A, -B, h]]);
  face([[A, B, 0], [-A, B, 0], [-A, B, h], [A, B, h]]);
  face([[A, -B, 0], [A, B, 0], [A, B, h], [A, -B, h]]);
  face([[-A, B, 0], [-A, -B, 0], [-A, -B, h], [-A, B, h]]);
  const ct = Math.cos(turn * RAD), st = Math.sin(turn * RAD), D = .01;
  const rim = ([x, y], [u, v]) => [[x * ct - y * st, u * ct - v * st, sheet.w / 2], [x * st + y * ct, u * st + v * ct, sheet.h / 2]]
    .some(([p, q, m]) => Math.abs(p - q) < 1e-6 && Math.abs(Math.abs(p) - m) < 1e-6);
  // Until something folds, the sheet is one piece.
  const whole = {uv: fold.sheetPoly(sheet, turn), layer: 1, pos: (x, y) => [x, y, 0], facesIn: () => false};
  for (const p of t ? parts : [whole]) {
    if (p.spare && T.cut === 1) continue;
    const mid = [0, 1].map(i => p.uv.reduce((sum, q) => sum + q[i], 0) / p.uv.length);
    const O = p.pos(...mid, T), E = p.pos(mid[0] + D, mid[1], T).map((v, i) => (v - O[i]) / D), F = p.pos(mid[0], mid[1] + D, T).map((v, i) => (v - O[i]) / D);
    const N = unit(cross(E, F)), out = (p.facesIn(T) ? 1 : -1) * p.layer * LAYER, lift = N.map(v => v * out);
    const place = q => p.pos(...q, T).map((v, i) => v + lift[i]), pts = p.uv.map(place);
    // How a step along each side of the sheet moves on screen, once the scale is known.
    const base = O.map((v, i) => v + lift[i] - E[i] * mid[0] - F[i] * mid[1]);
    const map = () => {
      const S = screen(base), P = screen(base.map((v, i) => v + E[i] * ct - F[i] * st)), Q = screen(base.map((v, i) => v + E[i] * st + F[i] * ct));
      return [P[0] - S[0], P[1] - S[1], Q[0] - S[0], Q[1] - S[1], S[0], S[1]];
    };
    list.push({pts, n: N, d: dot(N, pts[0]), alpha: p.spare ? 1 - T.cut : 1, plain: dot(N, view) > 0,
      edge: p.uv.map((q, i) => rim(q, p.uv[(i + 1) % p.uv.length]) ? 2 : 1), map});
    if (!p.spare) ground.push(...pts);
  }
  // Zoom out while tall flaps are standing up, and keep everything on the canvas.
  const ys = [...ground, ...list.flatMap(p => p.pts)].map(p => (p[0] * sw + p[1] * cw) * se + p[2] * ce), top = Math.max(...ys), low = Math.min(...ys);
  const foot = mix(34, 14, k);
  px = Math.min(px, (H - foot - 12) / (top - low));
  Y0 = Math.max(12 + top * px, Math.min(Y0, H - foot + low * px));
  if (ribbon > 0) {
    const half = clamp(b * .05, .45, 1.1), up = .09, u = ease(clamp(ribbon * 2)), v = ease(clamp(ribbon * 2 - 1));
    const band = (R, o) => {                      // over the top along one axis, then down both walls
      const at = (p, q, z) => o ? [q, p, z] : [p, q, z];
      const strip = pts => list.push(solid(pts, {ribbon: true}));
      strip([at(-R * u, -half, h + up + o * .02), at(R * u, -half, h + up + o * .02), at(R * u, half, h + up + o * .02), at(-R * u, half, h + up + o * .02)]);
      if (v > .01) for (const m of [-1, 1]) { const r = m * (R + up); strip([at(r, -half, h + up), at(r, half, h + up), at(r, half, h * (1 - v)), at(r, -half, h * (1 - v))]); }
    };
    band(A, 0); band(B, 1);
  }

  // Shadow on the table.
  const cast = hull(ground.map(p => { const q = screen([p[0], p[1], 0]); return [q[0] + p[2] * .42 * px, q[1] - p[2] * .22 * px]; }));
  g.fillStyle = `rgba(${INK},.17)`; g.beginPath(); cast.forEach(p => g.lineTo(p[0], p[1] + 3)); g.fill();

  const front = pattern(g, print), back = pattern(g, 'back');
  const paint = p => {
    // Grown by a fraction of a pixel so neighbouring pieces leave no gap.
    const raw = p.pts.map(screen), mid = [0, 1].map(i => raw.reduce((sum, q) => sum + q[i], 0) / raw.length);
    const grow = t ? .6 : 0, pts = raw.map(q => { const l = Math.hypot(q[0] - mid[0], q[1] - mid[1]) || 1; return q.map((v, i) => v + (v - mid[i]) / l * grow); });
    const path = () => { g.beginPath(); pts.forEach(q => g.lineTo(...q)); g.closePath(); };
    const n = dot(p.n, view) > 0 ? p.n : p.n.map(v => -v);
    g.lineJoin = 'round';
    if (p.box || p.ribbon) {
      path(); g.fillStyle = p.box ? '#cf9862' : '#fff3df'; g.fill();
      if (p.top) boxTop(g, screen, box, name);
      path(); g.fillStyle = `rgba(${INK},${shade(n)})`; g.fill();
      if (p.ribbon) { g.strokeStyle = `rgba(${INK},.35)`; g.lineWidth = 1; g.stroke(); }
      return;
    }
    const m = p.map();
    if (Math.abs(m[0] * m[3] - m[1] * m[2]) < .02) return;      // edge-on
    g.globalAlpha = p.alpha;
    path();
    g.save(); g.transform(...m); g.fillStyle = p.plain ? back : front; g.fill(); g.restore();
    g.fillStyle = `rgba(${INK},${shade(n)})`; g.fill();
    for (let i = 0; i < pts.length; i++) if (p.edge[i]) {
      g.strokeStyle = `rgba(${INK},${p.edge[i] === 2 ? .5 : t ? .16 : 0})`; g.lineWidth = 1;
      g.beginPath(); g.moveTo(...pts[i]); g.lineTo(...pts[(i + 1) % pts.length]); g.stroke();
    }
    g.globalAlpha = 1;
  };
  if (t) walk(build(list), view, paint);
  else { paint(list.pop()); list.forEach(paint); }      // the flat sheet is always under the box
  if (t < .05) flatExtras(g, {sheet, screen, ct, st, fade: 1 - t / .05, front, W});
  if (ribbon > .35) bow(g, screen([0, 0, h + .3]), clamp(Math.max(b * .3, a * .07), 2.2, 4.6) * px * ease((ribbon - .35) / .65));
  return {cx: X0, cy: Y0, se, near};
}

function boxTop(g, screen, {a, b, h}, name) {
  const O = screen([0, 0, h]), P = screen([1, 0, h]), Q = screen([0, -1, h]);
  g.save(); g.transform(P[0] - O[0], P[1] - O[1], Q[0] - O[0], Q[1] - O[1], O[0], O[1]);
  g.fillStyle = 'rgba(255,240,215,.4)'; g.fillRect(-a / 2, -b * .15, a, b * .3);
  const size = Math.min(b * .27, a * .85 / (name.length * .66));
  g.scale(size / 100, size / 100);
  g.fillStyle = `rgba(${INK},.8)`; g.font = '700 100px "Gill Sans",Cabin,"Trebuchet MS",sans-serif'; g.textAlign = 'center';
  g.fillText(name.toUpperCase(), 0, 35);
  g.restore();
}

// Sheet sizes, and one corner turned back so you can see the print.
function flatExtras(g, {sheet, screen, ct, st, fade, front, W}) {
  const at = (x, y) => screen([x * ct + y * st, -x * st + y * ct, 0]);
  const w = sheet.w / 2, h = sheet.h / 2, ear = Math.min(sheet.w, sheet.h) * .13;
  const tri = pts => { g.beginPath(); pts.forEach(p => g.lineTo(...p)); g.closePath(); };
  const p = at(w - ear, h), q = at(w, h - ear), c = at(w, h), o = at(0, 0), i = at(1, 0), j = at(0, 1);
  g.globalAlpha = fade;
  g.fillStyle = g.strokeStyle = '#f4c6c1'; g.lineWidth = 2.5; tri([p, c, q]); g.fill(); g.stroke();
  g.save(); tri([p, q, at(w - ear, h - ear)]); g.transform(i[0] - o[0], i[1] - o[1], j[0] - o[0], j[1] - o[1], ...o); g.fillStyle = front; g.fill(); g.restore();
  g.strokeStyle = `rgba(${INK},.5)`; g.lineWidth = 1; g.stroke();
  g.fillStyle = `rgb(${INK})`; g.font = '600 17px "Gill Sans",Cabin,"Trebuchet MS",sans-serif'; g.textAlign = 'center';
  const under = at(0, -h), left = at(-w, 0);
  g.fillText(`${sheet.w} cm`, under[0], under[1] + 21);
  if (left[0] > 56) { g.textAlign = 'right'; g.fillText(`${sheet.h} cm`, left[0] - 10, left[1] + 6); }
  else { g.textAlign = 'left'; g.fillText(`${sheet.h} cm`, left[0] + 8, left[1] + 6); }
  g.globalAlpha = 1;
}

function bow(g, [x, y], r) {
  g.save(); g.translate(x, y); g.scale(r, r * .8);
  g.fillStyle = '#fff3df'; g.strokeStyle = `rgba(${INK},.55)`; g.lineWidth = .035; g.lineJoin = 'round';
  for (const s of [-1, 1]) {
    g.beginPath(); g.moveTo(0, 0); g.lineTo(s * .62, .62); g.lineTo(s * .7, .3); g.lineTo(s * .98, .34); g.closePath(); g.fill(); g.stroke();
    g.beginPath(); g.moveTo(0, -.05); g.bezierCurveTo(s * .35, -.95, s * 1.3, -.85, s * 1.02, -.2); g.bezierCurveTo(s * .9, .12, s * .4, .12, 0, -.05); g.fill(); g.stroke();
    g.beginPath(); g.moveTo(s * .2, -.12); g.bezierCurveTo(s * .45, -.5, s * .85, -.55, s * .82, -.26); g.stroke();
  }
  g.beginPath(); g.ellipse(0, -.05, .19, .17, 0, 0, 7); g.fill(); g.stroke();
  g.restore();
}

// Small parcel for the list.
function parcel(canvas, print, tied) {
  const g = canvas.getContext('2d'), n = canvas.width = canvas.height = 108;
  g.save(); g.scale(12, 12); g.fillStyle = pattern(g, print); g.fillRect(0, 0, 9, 9); g.restore();
  if (!tied) return;
  g.fillStyle = '#fff3df'; g.fillRect(n / 2 - 7, 0, 14, n); g.fillRect(0, n / 2 - 7, n, 14);
  bow(g, [n / 2, n / 2 + 2], 34);
}
return {frame, parcel, FLAT};
})();
