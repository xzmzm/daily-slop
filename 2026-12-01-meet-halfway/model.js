// Survey model for Meet Halfway. Lengths in metres, angles in radians.
// Positive = to the left of the direction of digging.
(function (root) {
  const ENGLAND = 22300, FRANCE = 15600, DIAMETER = 4.8, REAL = 0.358;
  const ARCSEC = Math.PI / 180 / 3600;
  const N_PER_K = 0.93e-6;     // change of air's refractive index per kelvin
  const RIGHT_WALL = 0.85;     // the right wall is a little warmer than the left
  const GYRO_SIGMA = 3 * ARCSEC;
  const HOURS = { wall: 1, zigzag: 1.5, centre: 3 };
  const GYRO_HOURS = 8;

  function rng(seed) {
    let a = seed >>> 0;
    const u = () => {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    return () => Math.sqrt(-2 * Math.log(1 - u())) * Math.cos(2 * Math.PI * u());
  }

  // Where station k sits: +1 left wall, 0 middle, -1 right wall.
  function place(layout, k) {
    if (layout === 'centre') return 0;
    if (layout === 'zigzag') return k % 2 ? -1 : 1;
    return 1;
  }

  // Curvature of a light ray at lateral position p (rad per metre).
  function bend(p, gradient) {
    const k = N_PER_K * gradient;
    return (1 + p) / 2 * k - (1 - p) / 2 * k * RIGHT_WALL;
  }

  // Angle between the ray and the straight chord at the near end of a sight.
  const nearEnd = (c0, c1, s) => s * (c0 / 3 + c1 / 6);

  function angleSigma(s) {
    const aim = 0.8, centring = 0.4e-3 / s / ARCSEC, haze = 0.7 * (s / 300) ** 2;
    return Math.hypot(aim, centring, haze) * ARCSEC;
  }

  function drive(length, plan, gauss) {
    const n = Math.max(1, Math.round(length / plan.sight)), s = length / n;
    const sigma = angleSigma(s) * (plan.noise === false ? 0 : 1);
    const gyroSigma = plan.noise === false ? 0 : GYRO_SIGMA;
    const gyroAt = new Set();
    for (let j = 1; j <= plan.gyros; j++) gyroAt.add(Math.round(n * j / (plan.gyros + 1)));
    const c = (k) => bend(place(plan.layout, k), plan.gradient);
    let y = 0, heading = 0;
    const path = [[0, 0]], gyros = [];
    for (let k = 0; k < n; k++) {
      const start = nearEnd(c(k), c(k + 1), s);
      const z = gauss();
      if (k && gyroAt.has(k)) {
        heading = start + gyroSigma * z;
        gyros.push([k * s, y]);
      } else {
        heading += start + (k ? nearEnd(c(k), c(k - 1), s) : 0) + sigma * z;
      }
      y += heading * s;
      path.push([(k + 1) * s, y]);
    }
    return { path, gyros, stations: n, y };
  }

  function dig(plan, seed) {
    const gauss = rng(seed);
    const en = drive(ENGLAND, plan, gauss), fr = drive(FRANCE, plan, gauss);
    // English left is north, French left is south.
    return { en, fr, gap: en.y + fr.y, hours: hours(plan, en.stations + fr.stations) };
  }

  function hours(plan, stations) { return stations * HOURS[plan.layout] + 2 * plan.gyros * GYRO_HOURS; }

  function many(plan, count = 400) {
    const gaps = [];
    for (let i = 0; i < count; i++) gaps.push(dig(plan, 5000 + i * 7919).gap);
    const abs = gaps.map(Math.abs).sort((a, b) => a - b);
    return { gaps, median: abs[count >> 1], good: abs.filter((g) => g <= REAL).length / count };
  }

  const api = { ENGLAND, FRANCE, DIAMETER, REAL, N_PER_K, ARCSEC, place, bend, nearEnd, angleSigma, drive, dig, many, rng };
  if (typeof module !== 'undefined') module.exports = api; else root.Meet = api;
})(this);
