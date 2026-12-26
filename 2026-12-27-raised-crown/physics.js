// Raised Crown — Heyman lune thrust-line physics for Hagia Sophia's dome (537 vs 562 AD).
// Pure math module (browser global + CommonJS/ESM friendly via UMD-style attach).

(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.RaisedCrownPhysics = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const CONSTANTS = {
    SPAN: 31.8,            // Clear span between springing cornices (m)
    HALF_SPAN: 15.9,       // a = 15.9 m
    PIER_HEIGHT: 41.8,     // Floor to dome springing cornice (m)
    SHELL_THICK: 0.95,     // Brick shell + rib effective thickness (m)
    PIER_WIDTH_BASE: 7.8,  // Main pier thickness without exterior buttress (m)
    PIER_WIDTH_BUTTRESS: 10.2, // Effective thickness with stepped buttress (m)
    NUM_RIBS: 40,          // 40 meridional ribs & 40 base windows
    SEGMENTS: 32,          // Voussoir segments per half-meridian
    PIER_STEPS: 18,        // Vertical integration steps down the pier
    BRICK_DENSITY: 1.80,   // t/m^3 (lightweight Byzantine brick + mortar)
    PIER_WEIGHT_LUNE: 235, // Effective ashlar pier + pendentive weight per 1/40th lune (t)
    BUTTRESS_WEIGHT_LUNE: 105, // Additional masonry weight per lune when buttressed (t)
    TREMOR_G: 0.11,        // 558 AD Constantinople earthquake peak lateral acceleration (g)
    RISE_MIN: 6.0,
    RISE_MAX: 18.0,
    RISE_537: 7.6,         // Original 537 AD shallow saucer dome (apex ~49.4 m)
    RISE_562: 13.85,       // Rebuilt 562 AD (+6.25 m / 20 Byzantine feet, apex ~55.65 m)
    HOOP_CRACK_DEG: 51.827, // Spherical-shell hoop tension onset: cos^2(phi) + cos(phi) - 1 = 0
  };

  /**
   * Sample the dome meridian centerline from crown (u=0) to springing (u=1).
   * Coordinates: x >= 0 outward from center, y >= 0 downward from crown apex.
   */
  function sampleMeridian(rise, n = CONSTANTS.SEGMENTS) {
    const a = CONSTANTS.HALF_SPAN;
    const h = rise;
    const pts = [];

    if (h <= a) {
      // Exact spherical cap of radius R = (a^2 + h^2) / (2h)
      const R = (a * a + h * h) / (2 * h);
      const phi0 = Math.asin(Math.min(1, a / R));
      for (let i = 0; i <= n; i++) {
        const phi = (i / n) * phi0;
        const x = R * Math.sin(phi);
        const y = R * (1 - Math.cos(phi));
        // Outward normal (pointing away from center of curvature)
        const nx = Math.sin(phi);
        const ny = -Math.cos(phi);
        pts.push({ x, y, nx, ny, phi, R });
      }
      return { pts, R, phi0, isPointed: false };
    } else {
      // Smooth prolate elliptical meridian for steep domes (h > a)
      for (let i = 0; i <= n; i++) {
        const theta = (i / n) * (Math.PI / 2);
        const x = a * Math.sin(theta);
        const y = h * (1 - Math.cos(theta));
        // Tangent: dx/dtheta = a cos(theta), dy/dtheta = h sin(theta)
        const tx = a * Math.cos(theta);
        const ty = h * Math.sin(theta);
        const len = Math.hypot(tx, ty) || 1;
        // Outward normal (rotated 90 deg CCW from tangent in downward-y coords)
        const nx = ty / len;
        const ny = -tx / len;
        const phi = Math.atan2(ty, tx);
        pts.push({ x, y, nx, ny, phi, R: null });
      }
      return { pts, R: null, phi0: Math.PI / 2, isPointed: true };
    }
  }

  /**
   * Solve Heyman's minimum horizontal thrust for a 1/40th meridional lune,
   * then trace the line of thrust through the dome shell and down the pier.
   * seismicG: optional horizontal seismic acceleration (in g, e.g. 0.12 for 558 AD quake)
   */
  function analyzeDome(rise, options = {}) {
    const buttress = Boolean(options.buttress);
    const seismicG = Number(options.seismicG || 0);
    const a = CONSTANTS.HALF_SPAN;
    const t = CONSTANTS.SHELL_THICK;
    const dTheta = (2 * Math.PI) / CONSTANTS.NUM_RIBS;
    const n = CONSTANTS.SEGMENTS;

    const { pts, R, phi0, isPointed } = sampleMeridian(rise, n);

    // Extrados (outer) and intrados (inner) surfaces in downward-y from crown
    const extrados = pts.map((p) => ({
      x: p.x + (t / 2) * p.nx,
      y: p.y + (t / 2) * p.ny,
    }));
    const intrados = pts.map((p) => ({
      x: p.x - (t / 2) * p.nx,
      y: p.y - (t / 2) * p.ny,
    }));

    // Segment weights for one 1/40th lune
    const segs = [];
    let totalLuneWeight = 0;
    for (let i = 0; i < n; i++) {
      const p0 = pts[i];
      const p1 = pts[i + 1];
      const xm = 0.5 * (p0.x + p1.x);
      const ym = 0.5 * (p0.y + p1.y);
      const ds = Math.hypot(p1.x - p0.x, p1.y - p0.y);
      // Slight thickening toward the base haunches (ribs + masonry infill)
      const frac = (i + 0.5) / n;
      const localThick = t * (0.88 + 0.36 * frac * frac);
      const vol = Math.max(0.08, xm) * dTheta * localThick * ds;
      const w = vol * CONSTANTS.BRICK_DENSITY; // tonnes
      totalLuneWeight += w;
      segs.push({ xm, ym, ds, w });
    }

    // Crown thrust point starts near extrados (top third of crown thickness)
    const y0 = extrados[0].y + 0.14 * t;

    // For each joint k (1..n), compute cumulative vertical weight V_k and
    // overturning moment M_k about joint x_k, then enforce y_thrust(k) <= y_intrados(k)
    // (or stay inside shell). Minimum H keeps the thrust line tangent to intrados at haunch.
    let Hmin = 0.01;
    let criticalJoint = n;
    const joints = [{ x: 0, y: y0, V: 0, M: 0 }];

    for (let k = 1; k <= n; k++) {
      const xk = pts[k].x;
      let V = 0;
      let M = 0;
      for (let j = 0; j < k; j++) {
        V += segs[j].w;
        M += segs[j].w * (xk - segs[j].xm);
      }
      joints.push({ x: xk, V, M });

      // Inner boundary y at xk (downward positive): allow thrust to reach intrados
      const yLimit = intrados[k].y;
      const dy = yLimit - y0;
      if (dy > 0.05) {
        const requiredH = M / dy;
        if (requiredH > Hmin) {
          Hmin = requiredH;
          criticalJoint = k;
        }
      }
    }

    // Build dome thrust-line coordinates (in dome-local downward-y)
    const domeThrust = joints.map((j, idx) => {
      const yt = idx === 0 ? y0 : y0 + j.M / Hmin;
      return { x: j.x, y: yt };
    });

    // Springing point of thrust line
    const xSpring = a + 0.25 * t;
    const Vdome = totalLuneWeight;

    // Pier & buttress geometry
    const pierW = buttress ? CONSTANTS.PIER_WIDTH_BUTTRESS : CONSTANTS.PIER_WIDTH_BASE;
    const pierInnerX = a;
    const pierOuterX = a + pierW;
    const pierTotalW = CONSTANTS.PIER_WEIGHT_LUNE + (buttress ? CONSTANTS.BUTTRESS_WEIGHT_LUNE : 0);

    // Seismic load adds lateral inertial push to the leeward pier
    const seismicDomePush = seismicG * Vdome * 1.15;
    const HtotalSpring = Hmin + seismicDomePush;

    // Trace thrust line down the pier from z = 0 (cornice) to z = PIER_HEIGHT (floor)
    const pierThrust = [];
    let maxExcursion = -Infinity; // > 0 means thrust line exited outer face of pier
    let minMargin = Infinity;     // > 0 means inside pier outer face
    let exitZ = null;

    for (let s = 0; s <= CONSTANTS.PIER_STEPS; s++) {
      const frac = s / CONSTANTS.PIER_STEPS;
      const z = frac * CONSTANTS.PIER_HEIGHT;
      const Wp = pierTotalW * frac;

      // Stepped buttress profile: outer wall widens below z = 10 m when buttress is on
      const localPierW = buttress
        ? CONSTANTS.PIER_WIDTH_BASE + (CONSTANTS.PIER_WIDTH_BUTTRESS - CONSTANTS.PIER_WIDTH_BASE) * Math.min(1, Math.max(0, (z - 5.5) / 8.0))
        : CONSTANTS.PIER_WIDTH_BASE;
      const localOuterX = pierInnerX + localPierW;
      const pierCgX = pierInnerX + 0.5 * localPierW;

      // Seismic inertial moment from pier's own mass above depth z
      const seismicPierMoment = seismicG * Wp * (z * 0.5) * 0.55;

      // Exact moment equilibrium about x = 0 at depth z:
      const xThrust =
        (Vdome * xSpring + HtotalSpring * z + Wp * pierCgX + seismicPierMoment) /
        (Vdome + Wp);

      const margin = localOuterX - xThrust;
      const excursion = xThrust - localOuterX;

      if (margin < minMargin) minMargin = margin;
      if (excursion > maxExcursion) maxExcursion = excursion;
      if (exitZ === null && excursion > 0) exitZ = z;

      // Middle-third core outer limit
      const coreOuterX = pierInnerX + (2 / 3) * localPierW;

      pierThrust.push({
        z,
        x: xThrust,
        outerX: localOuterX,
        coreOuterX,
        margin,
      });
    }

    const basePoint = pierThrust[pierThrust.length - 1];
    const totalDomeWeight = Vdome * CONSTANTS.NUM_RIBS; // tonnes
    const totalThrust = Hmin * CONSTANTS.NUM_RIBS;      // tonnes (sum of radial thrusts)
    const thrustRatio = Hmin / Vdome;
    const thrustAngleDeg = (Math.atan2(Hmin, Vdome) * 180) / Math.PI;

    // Stability classification
    let status = 'safe';
    if (minMargin < 0) {
      status = 'collapse';
    } else if (basePoint.x > basePoint.coreOuterX) {
      status = 'marginal';
    }

    // Hoop cracking point (where phi crosses 51.827 deg, if it does)
    let hoopCrackPoint = null;
    for (let i = 0; i < pts.length; i++) {
      if ((pts[i].phi * 180) / Math.PI >= CONSTANTS.HOOP_CRACK_DEG) {
        hoopCrackPoint = pts[i];
        break;
      }
    }

    return {
      rise,
      apexHeight: CONSTANTS.PIER_HEIGHT + rise,
      radiusOfCurvature: R,
      halfAngleDeg: (phi0 * 180) / Math.PI,
      isPointed,
      pts,
      extrados,
      intrados,
      domeThrust,
      pierThrust,
      criticalJoint,
      hoopCrackPoint,
      luneWeight: Vdome,
      luneThrust: Hmin,
      totalDomeWeight,
      totalThrust,
      thrustRatio,
      thrustAngleDeg,
      pierWidth: pierW,
      pierOuterX,
      baseThrustX: basePoint.x,
      minMargin,
      maxExcursion,
      exitZ,
      status,
      buttress,
      seismicG,
    };
  }

  /**
   * Binary search for the exact critical crown rise where minMargin == 0.
   */
  function findLimitRise(options = {}) {
    let lo = CONSTANTS.RISE_MIN;
    let hi = CONSTANTS.RISE_MAX;
    for (let i = 0; i < 32; i++) {
      const mid = 0.5 * (lo + hi);
      const res = analyzeDome(mid, options);
      if (res.minMargin < 0) {
        lo = mid;
      } else {
        hi = mid;
      }
    }
    return Math.round(((lo + hi) * 0.5) * 100) / 100;
  }

  return {
    CONSTANTS,
    sampleMeridian,
    analyzeDome,
    findLimitRise,
  };
});
