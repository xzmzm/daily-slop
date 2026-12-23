'use strict';
// Geometry only. Lengths are cm. The box lies with its largest face on the sheet:
// a (along x) >= b (along y) >= h (up). The sheet and the box share a centre, and
// `turn` is how far the box is turned, in degrees. A paper point is written (x, y)
// in the box's own axes, so the sheet is what looks tilted.
const fold = (() => {
const RAD = Math.PI / 180, SNAP = 1.25, EPS = 1e-9;
const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
const ease = v => { v = clamp(v); return v * v * (3 - 2 * v); };
const span = (t, from, to) => ease((t - from) / (to - from));

function onSheet(sheet, turn) {
  const c = Math.cos(turn * RAD), s = Math.sin(turn * RAD), w = sheet.w / 2 + EPS, h = sheet.h / 2 + EPS;
  return (x, y) => Math.abs(x * c - y * s) <= w && Math.abs(x * s + y * c) <= h;
}
function sheetPoly(sheet, turn) {
  const c = Math.cos(turn * RAD), s = Math.sin(turn * RAD), w = sheet.w / 2, h = sheet.h / 2;
  return [[-w, -h], [w, -h], [w, h], [-w, h]].map(([x, y]) => [x * c + y * s, -x * s + y * c]);
}

// ---- which paper lands on each point of the box -------------------------------
// Two ways to close a parcel. "corners": all four sides come up, the spare paper at each
// corner is pleated against one pair of walls, those two flaps close over the top, and the
// other two fold over them with their corners tucked under. "straight": roll the sheet
// round the box as a tube, then fold in the two open ends.
// Each cover function answers for the outermost layer at a point: PRINT, PLAIN (the back of
// the paper is facing out) or 0 (cardboard).
const PRINT = 1, PLAIN = 2;
const flip = p => (x, y) => p(y, x);

function cornersCover({a, b, h}, paper) {
  const long = (x, v, sy) => {                    // v = distance up the long wall and over the top
    const pleat = at => [-1, 1].some(sx => { const s = a / 2 - sx * x; return s <= v && at(sx, s); });
    if (pleat((sx, s) => paper(sx * (a / 2 + v), sy * (b / 2 + s)))) return PRINT;     // its outer layer
    if (pleat((sx, s) => paper(sx * (a / 2 + s), sy * (b / 2 + v)))) return PLAIN;     // and its inner one
    return paper(x, sy * (b / 2 + v)) ? PRINT : 0;
  };
  const short = (y, u, sx) => paper(sx * (a / 2 + u), y);
  const reach = Math.min(a, b / 2) + EPS;
  const point = (y, d, sx) => {                   // d = distance in from the short edge of the top
    const near = b / 2 - Math.abs(y), sy = y < 0 ? -1 : 1;
    if (d > near + EPS || d > reach) return 0;
    if (short(y, h + d, sx)) return PRINT;
    return [near, b - near].some((w, i) => w <= reach && short((i ? -sy : sy) * (b / 2 - d), h + w, sx)) ? PLAIN : 0;
  };
  return {
    bottom: (x, y) => paper(x, y) ? PRINT : 0,
    top: (x, y) => point(y, a / 2 + x, -1) || point(y, a / 2 - x, 1) || long(x, h + b / 2 + y, -1) || long(x, h + b / 2 - y, 1),
    back: (x, z) => long(x, z, 1), front: (x, z) => long(x, z, -1),
    right: (y, z) => short(y, z, 1) ? PRINT : 0, left: (y, z) => short(y, z, -1) ? PRINT : 0,
  };
}
function straightCover({a, b, h}, paper) {       // the tube runs along x
  const reach = Math.min(h, b / 2) + EPS;         // longer ends than this are trimmed off, they add nothing
  const side = b / 2 + h;
  const end = (y, z, sx) => {                     // from the outside: top flap, pushed-in sides, bottom flap
    const near = b / 2 - Math.abs(y), ks = [1, -1], at = (d, v) => paper(sx * (a / 2 + d), v);
    const flat = (d, v) => d <= near + EPS && d <= reach && at(d, v(y));
    const tuck = (d, v) => d <= near + EPS && ks.some(k => { const w = b / 2 - k * y; return w <= reach && at(w, v(k * (b / 2 - d))); });
    for (const v of [q => -(side + b / 2 + q), q => side + b / 2 - q])
      if (flat(h - z, v)) return PRINT; else if (tuck(h - z, v)) return PLAIN;
    if (ks.some(k => b / 2 - k * y <= reach && at(b / 2 - k * y, k * (b / 2 + z)))) return PRINT;
    return tuck(z, q => q) ? PLAIN : flat(z, q => q) ? PRINT : 0;
  };
  const is = on => on ? PRINT : 0;
  return {
    bottom: (x, y) => is(paper(x, y)),
    top: (x, y) => is(paper(x, side + b / 2 - y) || paper(x, -(side + b / 2 + y))),
    back: (x, z) => is(paper(x, b / 2 + z)), front: (x, z) => is(paper(x, -b / 2 - z)),
    right: (y, z) => end(y, z, 1), left: (y, z) => end(y, z, -1),
  };
}

const FACES = ['bottom', 'top', 'back', 'front', 'right', 'left'];
function measure(cover, {a, b, h}, step) {
  const size = {bottom: [a, b, 1], top: [a, b, 1], back: [a, h, 0], front: [a, h, 0], right: [b, h, 0], left: [b, h, 0]};
  const faces = {}; let area = 0, bareArea = 0, plainArea = 0;
  for (const f of FACES) {
    const [p, q, centred] = size[f], n = 2 * Math.ceil(p / step / 2), m = 2 * Math.ceil(q / step / 2);
    let miss = 0, plain = 0;
    for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) {
      const wt = (i % n ? 1 : .5) * (j % m ? 1 : .5);
      const got = cover[f](p * (i / n - .5), q * (j / m - (centred ? .5 : 0)));
      if (got !== PRINT) miss += wt;
      if (got === PLAIN) plain += wt;
    }
    faces[f] = miss / (n * m) * p * q;
    area += p * q; bareArea += faces[f]; plainArea += plain / (n * m) * p * q;
  }
  return {bare: bareArea / area, bareArea, plainArea, area, faces};
}

const snap = turn => { const near = Math.round(turn / 90) * 90; return Math.abs(turn - near) <= SNAP ? near : turn; };
const fine = ({a}) => Math.max(.5, a / 60);        // cm between sample points
function wrap(box, sheet, turn, step = fine(box)) {
  turn = snap(turn);
  const paper = onSheet(sheet, turn);
  const options = [];
  for (const style of turn % 90 ? ['corners'] : ['straight', 'corners']) for (const swap of [false, true]) {
    const lie = swap ? {a: box.b, b: box.a, h: box.h} : box, cover = style === 'corners' ? cornersCover : straightCover;
    const m = measure(cover(lie, swap ? flip(paper) : paper), lie, step);
    if (swap) m.faces = {...m.faces, back: m.faces.right, front: m.faces.left, right: m.faces.back, left: m.faces.front};
    options.push({style, swap, ...m});
  }
  return {turn, ...options.reduce((best, o) => o.bare < best.bare - 1e-9 ? o : best)};
}
const sweep = (box, sheet, every = 1, step) =>
  Array.from({length: Math.round(90 / every) + 1}, (_, i) => ({turn: i * every, bare: wrap(box, sheet, i * every, step).bare}));

// ---- the sheet cut along its creases, and where each piece goes ------------------
// Every piece moves rigidly: pos(x, y, T) is linear inside the piece and keeps lengths.
function clip(poly, tests) {                      // keep the part where every test(x, y) >= 0
  for (const f of tests) {
    const out = [];
    poly.forEach((p, i) => {
      const q = poly[(i + 1) % poly.length], fp = f(...p), fq = f(...q);
      if (fp >= -EPS) out.push(p);
      if ((fp > EPS && fq < -EPS) || (fp < -EPS && fq > EPS)) {
        const k = fp / (fp - fq);
        out.push([p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k]);
      }
    });
    poly = out;
    if (poly.length < 3) return null;
  }
  const area = poly.reduce((sum, p, i) => { const q = poly[(i + 1) % poly.length]; return sum + p[0] * q[1] - q[0] * p[1]; }, 0);
  return Math.abs(area) > 1e-5 ? poly : null;
}

// Fold progress 0..1 to the angle of every crease.
function phases(style, t) {
  const Q = Math.PI / 2, T = {cut: span(t, 0, .08), wall: 0, pleat: 0, over: [0, 0], push: 0, drop: 0, last: [0, 0]};
  // Pushing two sides in by an angle swings the flap between them by a larger one. It can
  // go either way: `drop` swings in with them, `last` swings out and is folded over at the end.
  const dragged = push => push > Q - 1e-6 ? Q : Math.acos((1 - Math.sin(push)) / Math.cos(push));
  if (style === 'corners') {
    T.wall = Q * span(t, .05, .34);
    T.pleat = span(t, .35, .52);
    T.push = Q * span(t, .53, .74);
    T.over = [T.push, T.push];
    T.last = [[.75, .92], [.83, 1]].map(([p, q]) => 2 * Q * span(t, p, q) - dragged(T.push));
  } else {
    T.wall = Q * span(t, .05, .3);
    T.over = [Q * span(t, .31, .48), Q * span(t, .4, .58)];
    T.push = Q * span(t, .6, .8);
    T.last = Array(2).fill(2 * Q * span(t, .81, 1) - dragged(T.push));
  }
  T.drop = dragged(T.push);
  return T;
}

// Up a wall, then over the top edge: [distance out from the wall, height].
const profile = (v, h, wall, over) => v <= h ? [v * Math.cos(wall), v * Math.sin(wall)]
  : [h * Math.cos(wall) + (v - h) * Math.cos(wall + over), h * Math.sin(wall) + (v - h) * Math.sin(wall + over)];

const inside = (v, lo, hi) => [(x, y) => v(x, y) - lo, (x, y) => hi - v(x, y)];
function pieces(box, sheet, {turn, style, swap}) {
  const {b: b0, a: a0, h} = box, a = swap ? b0 : a0, b = swap ? a0 : b0, out = [];
  let paper = sheetPoly(sheet, turn);
  if (swap) paper = paper.map(([x, y]) => [y, x]);
  const X = x => x, Y = (_, y) => y;
  const add = (tests, layer, pos, facesIn = () => false) => {
    const uv = clip(paper, tests);
    if (uv) out.push({uv: swap ? uv.map(([x, y]) => [y, x]) : uv, layer, facesIn, swap,
      pos: swap ? (x, y, T) => { const p = pos(y, x, T); return [p[1], p[0], p[2]]; } : pos});
  };
  const flat = (x, y) => [x, y, 0];
  const spare = tests => { const n = out.length; add(tests, 1, flat); if (out.length > n) out[n].spare = true; };
  const midX = inside(X, -a / 2, a / 2), midY = inside(Y, -b / 2, b / 2);
  const U = sx => x => sx * x - a / 2, V = sy => (_, y) => sy * y - b / 2;
  add([...midX, ...midY], 1, flat);

  [1, -1].forEach((sy, k) => {                    // the long walls and their half of the top
    const v = V(sy), pos = (x, y, T) => { const [o, z] = profile(v(x, y), h, T.wall, T.over[k]); return [x, sy * (b / 2 + o), z]; };
    add([...midX, ...inside(v, 0, h)], 1, pos);
    add([...midX, ...inside(v, h, h + b)], style === 'corners' ? 1 + 3 * k : 1 + k, pos);
    spare([...midX, (x, y) => v(x, y) - h - b]);
  });

  if (style === 'corners') {
    const pushed = T => T.push > Math.PI / 2 - 1e-6;
    [1, -1].forEach((sx, i) => {                  // the short walls, and the points they end in
      const u = U(sx), d = x => u(x) - h;
      const wall = (x, y, T) => [sx * (a / 2 + u(x) * Math.cos(T.wall)), y, u(x) * Math.sin(T.wall)];
      const lid = (w, sy) => (x, y, T) => {       // w = how much hangs with the flap, the rest follows the long flap
        const hang = w(x, y), rest = d(x) - hang;
        if (!T.push) return wall(x, y, T);
        return [sx * (a / 2 - hang * Math.sin(T.last[i])), sy * (sy * y - rest * Math.sin(T.push)), h + hang * Math.cos(T.last[i]) + rest * Math.cos(T.push)];
      };
      const reach = Math.min(a, b / 2), tip = inside(d, 0, reach);
      add([...midY, ...inside(u, 0, h)], 1, wall);
      add([...tip, (x, y) => b / 2 - y - d(x), (x, y) => b / 2 + y - d(x)], 8, lid(d, 1));
      for (const sy of [1, -1]) {
        const near = (x, y) => b / 2 - sy * y;
        add([...tip, near, (x, y) => sy * y, (x, y) => d(x) - near(x, y)], 7, lid(near, sy), pushed);
      }
      spare([...midY, x => d(x) - reach]);
    });
    for (const sx of [1, -1]) [1, -1].forEach((sy, k) => {   // each corner square makes one pleat of two layers
      const u = U(sx), v = V(sy);
      for (const half of [0, 1]) {
        const s = half ? v : u, d = half ? u : v;           // s across the pleat, d up it
        const pos = (x, y, T) => {
          const across = s(x, y), up = d(x, y);
          if (T.pleat === 1) {
            const [o, z] = profile(up, h, T.wall, T.over[k]);
            return [sx * (a / 2 - across), sy * (b / 2 + o), z];
          }
          const S = Math.sin(T.wall), C = Math.cos(T.wall), q = Math.sqrt(1 + S * S);
          let ex, ey, ez;                                   // the crease down the middle of the corner square, times root 2
          if (T.pleat) { const w = Math.PI / 4 - T.pleat * Math.PI * .75; [ex, ey, ez] = [Math.sin(w), Math.cos(w), 1]; }
          else { ex = ey = C / (q * q) + S * S * Math.SQRT2 / (q * q); ez = 2 * S / (q * q) - S * C * Math.SQRT2 / (q * q); }
          const wallX = half ? C : 0, wallY = half ? 0 : C, rest = up - across;
          return [sx * (a / 2 + across * ex + rest * wallX), sy * (b / 2 + across * ey + rest * wallY), across * ez + rest * S];
        };
        const corner = [x => u(x), (x, y) => v(x, y), (x, y) => d(x, y) - s(x, y), (x, y) => a - s(x, y)];
        const facesIn = T => !half && T.pleat === 1;
        add([...corner, ...inside(d, 0, h)], 2 + half, pos, facesIn);
        add([...corner, ...inside(d, h, h + b)], 2 + half + 3 * k, pos, facesIn);
        spare([...corner, (x, y) => d(x, y) - h - b]);
        spare([...corner.slice(0, 3), (x, y) => s(x, y) - a]);
      }
    });
    return out;
  }

  const reach = Math.min(h, b / 2);
  for (const sx of [1, -1]) {                     // the two open ends of the tube
    const u = U(sx), end = inside(u, 0, reach), pushed = T => T.push > Math.PI / 2 - 1e-6;
    const ends = (x, y, T, w, swing) => a / 2 + w * Math.cos(swing) + (u(x) - w) * Math.cos(T.push);
    add([...end, (x, y) => b / 2 - y - u(x), (x, y) => b / 2 + y - u(x)], 1,
      (x, y, T) => [sx * (a / 2 + u(x) * Math.cos(T.drop)), y, u(x) * Math.sin(T.drop)]);
    [1, -1].forEach((sy, k) => {
      const v = V(sy), near = (x, y) => -v(x, y);
      add([...end, (x, y) => sy * y, near, (x, y) => u(x) - near(x, y)], 2, (x, y, T) => {
        const w = near(x, y);
        return [sx * ends(x, y, T, w, T.drop), sy * (b / 2 - w - (u(x) - w) * Math.sin(T.push)), w * Math.sin(T.drop)];
      }, pushed);
      add([...end, ...inside(v, 0, h)], 3 + k / 2, (x, y, T) => {
        const [o, z] = profile(v(x, y), h, T.wall, 0);
        return [sx * (a / 2 + u(x) * Math.cos(T.push)), sy * (b / 2 + o - u(x) * Math.sin(T.push)), z];
      });
      const over = (x, y) => v(x, y) - h, far = (x, y) => b - over(x, y);
      const lid = (w, side) => (x, y, T) => {     // w = how much of u hangs with the top flap, the rest follows the side
        const [o, z] = profile(v(x, y), h, T.wall, T.over[k]), hang = w(x, y);
        return [sx * ends(x, y, T, hang, T.last[k]), sy * (b / 2 + o - side * (u(x) - hang) * Math.sin(T.push)), z - hang * Math.sin(T.last[k])];
      };
      add([...end, over, far, (x, y) => over(x, y) - u(x), (x, y) => far(x, y) - u(x)], 5 + 2 * k, lid(x => u(x), 0));
      add([...end, over, (x, y) => u(x) - over(x, y), (x, y) => b / 2 - over(x, y)], 4 + 2 * k, lid(over, 1), pushed);
      add([...end, far, (x, y) => u(x) - far(x, y), (x, y) => over(x, y) - b / 2], 4 + 2 * k, lid(far, -1), pushed);
      spare([...end, (x, y) => v(x, y) - h - b]);
    });
    spare([x => u(x) - reach]);
  }
  return out;
}

// Smallest sheets with no overlap for tape.
const needs = ({a, b, h}) => ({
  straight: [[2 * (b + h), a + h], [2 * (a + h), b + h]],
  turned: Math.SQRT2 * ((a + b) / 2 + h),
});

return {PRINT, PLAIN, RAD, clamp, ease, span, onSheet, sheetPoly, cornersCover, straightCover, wrap, sweep, needs, snap, phases, pieces, FACES};
})();
if (typeof module !== 'undefined') module.exports = fold;
