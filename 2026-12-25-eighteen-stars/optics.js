// What a star looks like through 18 separate mirrors. Every pixel adds up 18 light waves, then squares.
const optics = (() => {
  const LAMBDA = 2.12e-6;                      // metres; a narrow infrared filter on Webb's main camera
  const ARCSEC = Math.PI / 180 / 3600;
  const FLAT = 1.309;                          // polished width of a segment, edge to opposite edge, metres
  const STRUT = 0.1189;                        // width of the arms that hold the small mirror
  const W = 752, H = 512, PAD = 16;            // the picture is the middle 720 × 480
  const WIDE = 0.025, CLOSE = 0.005;         // arcseconds per pixel, before and after zooming in
  const A = [0, 1.3235], B = [0, 2.634719], C = [1.142963, 1.97967];
  const around = ([x, y], n) => {              // 60° clockwise at a time
    const t = -n * Math.PI / 3, c = Math.cos(t), s = Math.sin(t);
    return [x * c - y * s, x * s + y * c];
  };
  const NAMES = [], CENTRES = [];
  for (const [letter, first] of [['A', A], ['B', B], ['C', C]])
    for (let n = 0; n < 6; n++) { NAMES.push(letter + (n + 1)); CENTRES.push(around(first, n)); }

  const R = FLAT / Math.sqrt(3);               // centre to corner
  const HEX = [0, 1, 2, 3, 4, 5].map(k => [R * Math.cos(k * Math.PI / 3), R * Math.sin(k * Math.PI / 3)]);
  const area = p => p.reduce((s, [x, y], i) => { const q = p[(i + 1) % p.length]; return s + x * q[1] - y * q[0]; }, 0) / 2;

  // The part of a convex shape that lies inside a convex counterclockwise window.
  function clip(shape, window) {
    return window.reduce((poly, a, i) => {
      const b = window[(i + 1) % window.length], side = p => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
      return poly.flatMap((p, k) => {
        const q = poly[(k + 1) % poly.length], sp = side(p), sq = side(q), out = sp >= 0 ? [p] : [];
        if (sp >= 0 !== sq >= 0) out.push([0, 1].map(d => p[d] + (q[d] - p[d]) * sp / (sp - sq)));
        return out;
      });
    }, shape);
  }
  const STRUTS = [90, -60, -120].map(deg => {
    const c = Math.cos(deg * Math.PI / 180), s = Math.sin(deg * Math.PI / 180), h = STRUT / 2;
    return [[0, -h], [3.3, -h], [3.3, h], [0, h]].map(([x, y]) => [x * c - y * s, x * s + y * c]);
  });
  // The shadows on each segment, measured from that segment's own centre.
  const SHADOWS = CENTRES.map(([cx, cy]) => STRUTS.map(s => clip(s.map(([x, y]) => [x - cx, y - cy]), HEX)).filter(p => p.length > 2 && area(p) > 1e-6));
  const AREAS = SHADOWS.map(list => area(HEX) - list.reduce((s, p) => s + area(p), 0));
  const UNIT = AREAS.reduce((a, b) => a + b) / 18;
  const WEIGHTS = AREAS.map(a => a / UNIT);    // light from each mirror, 1 on average

  const sinc = x => Math.abs(x) < 1e-6 ? 1 : Math.sin(x) / x;
  // Fourier transform of a hexagon: real, because the shape looks the same from both ends.
  const EDGES = [0, 1, 2].map(i => { const p = HEX[i], q = HEX[i + 1]; return [q[0] - p[0], q[1] - p[1], (p[0] + q[0]) / 2, (p[1] + q[1]) / 2]; });
  const HEXAREA = area(HEX) / UNIT;
  function hexWave(kx, ky) {
    const k2 = kx * kx + ky * ky;
    if (k2 < 1e-6) return HEXAREA;
    let sum = 0;
    for (const [ex, ey, mx, my] of EDGES) sum += (kx * ey - ky * ex) * Math.sin(kx * mx + ky * my) * sinc((kx * ex + ky * ey) / 2);
    return 2 * sum / k2 / UNIT;
  }
  // The same for any polygon, by walking round its edge.
  function polyWave(poly, kx, ky, out) {
    const k2 = kx * kx + ky * ky;
    if (k2 < 1e-6) { out[0] = area(poly) / UNIT; out[1] = 0; return; }
    let re = 0, im = 0;
    for (let i = 0; i < poly.length; i++) {
      const p = poly[i], q = poly[(i + 1) % poly.length], ex = q[0] - p[0], ey = q[1] - p[1];
      const w = (kx * ey - ky * ex) * sinc((kx * ex + ky * ey) / 2), a = (kx * (p[0] + q[0]) + ky * (p[1] + q[1])) / 2;
      re += w * Math.sin(a); im += w * Math.cos(a);
    }
    out[0] = re / k2 / UNIT; out[1] = im / k2 / UNIT;
  }

  const wavenumber = scale => 2 * Math.PI * scale * ARCSEC / LAMBDA;   // radians per metre of mirror, per pixel
  // cos and sin of −k·c along the columns and the rows: a mirror's place in the array only shifts its phase.
  function ramps(j, scale, phase, w, h, step) {
    const k = wavenumber(scale) * step, [cx, cy] = CENTRES[j], X = new Float64Array(2 * w), Y = new Float64Array(2 * h);
    for (let x = 0; x < w; x++) { const a = phase - k * (x - w / 2) * cx; X[2 * x] = Math.cos(a); X[2 * x + 1] = Math.sin(a); }
    for (let y = 0; y < h; y++) { const a = -k * (h / 2 - y) * cy; Y[2 * y] = Math.cos(a); Y[2 * y + 1] = Math.sin(a); }
    return [X, Y];
  }

  let quarter = null, close = null;
  const QW = W / 2 + 372, QH = H / 2 + 252;
  function wideTable() {
    if (quarter) return quarter;
    quarter = new Float32Array(QW * QH);
    const k = wavenumber(WIDE);
    for (let y = 0, i = 0; y < QH; y++) for (let x = 0; x < QW; x++, i++) quarter[i] = hexWave(k * x, k * y);
    return quarter;
  }
  // Each mirror's wave across the close-up, struts included, with its height left out.
  function closeTables() {
    if (close) return close;
    const k = wavenumber(CLOSE), hex = new Float32Array(W * H), o = [0, 0];
    const STEP = 4, cw = W / STEP + 1, ch = H / STEP + 1;       // a strut's own wave is smooth, so sample it and fill in
    for (let y = 0; y <= H / 2; y++) for (let x = 0; x <= W / 2; x++) {
      const v = hexWave(k * x, k * y);
      for (const xx of [W / 2 + x, W / 2 - x]) for (const yy of [H / 2 + y, H / 2 - y]) if (xx < W && yy < H) hex[yy * W + xx] = v;
    }
    close = NAMES.map((_, j) => {
      const re = new Float32Array(W * H), im = new Float32Array(W * H), [X, Y] = ramps(j, CLOSE, 0, W, H, 1), dark = SHADOWS[j].length > 0;
      const da = new Float64Array(dark ? cw * ch : 0), db = new Float64Array(da.length);
      for (const s of SHADOWS[j]) for (let y = 0, i = 0; y < ch; y++) for (let x = 0; x < cw; x++, i++) {
        polyWave(s, k * (x * STEP - W / 2), k * (H / 2 - y * STEP), o); da[i] += o[0]; db[i] += o[1];
      }
      for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i++) {
        let a = hex[i], b = 0;
        if (dark) {
          const q = (y / STEP | 0) * cw + (x / STEP | 0), f = x % STEP / STEP, g = y % STEP / STEP;
          const w0 = (1 - f) * (1 - g), w1 = f * (1 - g), w2 = (1 - f) * g, w3 = f * g;
          a -= da[q] * w0 + da[q + 1] * w1 + da[q + cw] * w2 + da[q + cw + 1] * w3;
          b -= db[q] * w0 + db[q + 1] * w1 + db[q + cw] * w2 + db[q + cw + 1] * w3;
        }
        const c = X[2 * x] * Y[2 * y] - X[2 * x + 1] * Y[2 * y + 1], d = X[2 * x] * Y[2 * y + 1] + X[2 * x + 1] * Y[2 * y];
        re[i] = a * c - b * d; im[i] = a * d + b * c;
      }
      return [re, im];
    });
    return close;
  }

  function addWide(j, tilt, phase, re, im) {
    const T = wideTable(), [X, Y] = ramps(j, WIDE, phase, W, H, 1), ix = new Int32Array(W), fx = new Float64Array(W);
    for (let x = 0; x < W; x++) { const d = Math.abs(x - W / 2 - tilt.x); ix[x] = d; fx[x] = d - ix[x]; }
    for (let y = 0, i = 0; y < H; y++) {
      const d = Math.abs(y - H / 2 - tilt.y), iy = d | 0, f = d - iy, r0 = iy * QW, r1 = r0 + QW, yc = Y[2 * y], ys = Y[2 * y + 1];
      for (let x = 0; x < W; x++, i++) {
        const a = r0 + ix[x], b = r1 + ix[x], g = fx[x];
        const v = (T[a] * (1 - g) + T[a + 1] * g) * (1 - f) + (T[b] * (1 - g) + T[b + 1] * g) * f, c = X[2 * x], s = X[2 * x + 1];
        re[i] += v * (c * yc - s * ys); im[i] += v * (c * ys + s * yc);
      }
    }
  }
  function addClose(j, phase, re, im) {
    const [a, b] = closeTables()[j], c = Math.cos(phase), s = Math.sin(phase);
    for (let i = 0; i < a.length; i++) { re[i] += a[i] * c - b[i] * s; im[i] += a[i] * s + b[i] * c; }
  }

  // Only the mirrors in `moving` are worked out afresh. The sum of the rest is kept until one of them changes.
  const N = W * H, rest = { key: '', re: new Float32Array(N), im: new Float32Array(N) }, sum = { re: new Float32Array(N), im: new Float32Array(N) };
  let last = [], swaps = 0;                    // what `sum` was made from
  function field(view, tilts, phases, moving) {
    const add = ({ tilt, phase }, j, to, turn = 0) => view === 'wide' ? addWide(j, tilt, phase + turn, to.re, to.im) : addClose(j, phase + turn, to.re, to.im);
    const now = NAMES.map((_, j) => {
      const tilt = view === 'wide' ? { ...tilts[j] } : null;
      return { tilt, phase: phases[j], key: view + phases[j] + (tilt ? `,${tilt.x},${tilt.y}` : '') };
    });
    const still = now.map((_, j) => j).filter(j => !moving.includes(j)), key = still.map(j => j + now[j].key).join();
    if (key !== rest.key) {
      // Usually another mirror has been picked and nothing else is different: take it out by adding it upside down.
      const quick = last.length && last[0].key.startsWith(view) && moving.length < 9 && swaps++ < 200 && still.every(j => last[j].key === now[j].key);
      if (quick) { rest.re.set(sum.re); rest.im.set(sum.im); moving.forEach(j => add(last[j], j, rest, Math.PI)); }
      else { rest.re.fill(0); rest.im.fill(0); still.forEach(j => add(now[j], j, rest)); swaps = 0; }
      rest.key = key;
    }
    sum.re.set(rest.re); sum.im.set(rest.im);
    moving.forEach(j => add(now[j], j, sum));
    last = now;
    return sum;
  }
  // All mirrors on target, at any scale, on a coarser grid: used while zooming.
  function between(scale, phases) {
    const w = W / 2, h = H / 2, re = new Float32Array(w * h), im = new Float32Array(w * h), k = wavenumber(scale) * 2, hex = new Float32Array((w / 2 + 1) * (h / 2 + 1));
    for (let y = 0, i = 0; y <= h / 2; y++) for (let x = 0; x <= w / 2; x++, i++) hex[i] = hexWave(k * x, k * y);
    for (let j = 0; j < 18; j++) {
      const [X, Y] = ramps(j, scale, phases[j], w, h, 2);
      for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) {
        const v = hex[Math.abs(y - h / 2) * (w / 2 + 1) + Math.abs(x - w / 2)];
        re[i] += v * (X[2 * x] * Y[2 * y] - X[2 * x + 1] * Y[2 * y + 1]); im[i] += v * (X[2 * x] * Y[2 * y + 1] + X[2 * x + 1] * Y[2 * y]);
      }
    }
    return { re, im };
  }

  const phaseOf = nm => 4 * Math.PI * nm * 1e-9 / LAMBDA;   // a mirror moved by h changes the light's path by 2h
  const TURN = LAMBDA / 2 * 1e9;                            // so 1,060 nm brings a mirror back into step
  // The middle of the star: total wave, leaving out one mirror if asked.
  function middle(phases, skip = -1) {
    let re = 0, im = 0;
    phases.forEach((p, j) => { if (j !== skip) { re += WEIGHTS[j] * Math.cos(p); im += WEIGHTS[j] * Math.sin(p); } });
    return { re, im, size: Math.hypot(re, im), angle: Math.atan2(im, re) };
  }
  return { NAMES, CENTRES, HEX, STRUTS, SHADOWS, WEIGHTS, W, H, PAD, WIDE, CLOSE, TURN, LAMBDA, field, between, closeTables, phaseOf, middle };
})();
