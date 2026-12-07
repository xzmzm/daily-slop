(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.FlatStepModel = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  // Base crank radius r = 1.00 a = 100 mm
  const CRANK_A = 1.0;
  const CRANK_MM = 100.0;
  const FLAT_TOLERANCE_MM = 2.0;
  const FLAT_TOLERANCE_A = FLAT_TOLERANCE_MM / CRANK_MM; // 0.02 a
  const CLEARANCE_UNDER_BEAM_A = 1.25; // vertical gap from carriage pivot axis down to grounded ski-sole
  const STIRRUP_DROP_A = 5.25; // reference drop at 1878 Paris (4.00 + 1.25)
  const PAIR_SPAN_A = 1.85; // longitudinal offset between front & rear synchronized lambda twins
  const PHASE_B_SHIFT_A = 0.28; // slight longitudinal frame offset so Phase B bars remain distinct
  const SOLE_HALF_LEN_A = 1.18; // half-length of each rigid plantigrade wooden ski
  const SAMPLE_STEP_DEG = 0.5;
  const SAMPLE_COUNT = Math.round(360 / SAMPLE_STEP_DEG); // 720 samples

  const PRESETS = [
    {
      id: 'paris1878',
      label: '1878 Paris',
      d: 2.0,
      L: 2.5,
      ext: 1.0,
      mounting: 'stirrup',
      pair: true,
      summary: 'Chebyshev’s 1 : 2 : 2.5 : 2.5 lambda ratio with overhead stirrup skis.',
    },
    {
      id: 'wide',
      label: 'Wide Base',
      d: 2.4,
      L: 2.5,
      ext: 1.0,
      mounting: 'stirrup',
      pair: true,
      summary: 'Stretching pivot span d bows the stance chord and kills handoff overlap.',
    },
    {
      id: 'shorttoe',
      label: 'Short Toe',
      d: 2.0,
      L: 2.5,
      ext: 0.65,
      mounting: 'stirrup',
      pair: true,
      summary: 'Shortening coupler extension CP turns the W-curve into a single rocking arc.',
    },
    {
      id: 'jam',
      label: 'Taut Lockup',
      d: 2.35,
      L: 1.6,
      ext: 1.0,
      mounting: 'stirrup',
      pair: true,
      summary: 'When d + r > 2L, arm O₄–C–A pulls dead straight and locks before 180°.',
    },
  ];

  function normalizeDeg(deg) {
    const m = Number(deg) % 360;
    return m < 0 ? m + 360 : m;
  }

  function signedDeg(deg) {
    const n = normalizeDeg(deg);
    return n > 180 ? n - 360 : n;
  }

  function clamp(v, lo, hi) {
    return Math.max(lo, Math.min(hi, v));
  }

  function sanitizeParams(raw = {}) {
    return {
      d: clamp(Number.isFinite(Number(raw.d)) ? Number(raw.d) : 2.0, 1.35, 2.60),
      L: clamp(Number.isFinite(Number(raw.L)) ? Number(raw.L) : 2.5, 1.50, 3.20),
      ext: clamp(Number.isFinite(Number(raw.ext)) ? Number(raw.ext) : 1.0, 0.55, 1.45),
      mounting: raw.mounting === 'direct' ? 'direct' : 'stirrup',
      pair: raw.pair !== undefined ? Boolean(raw.pair) : true,
    };
  }

  /**
   * Compute Grashof rotability for symmetrical arm/rocker (AC = O₄C = L) with crank r = 1.
   * Triangle O₄-C-A closes for all θ iff max|O₄ - A| = d + r <= 2L (and d != r so dist > 0).
   */
  function rotationLimits(rawParams) {
    const p = sanitizeParams(rawParams);
    const maxReach = p.d + CRANK_A;
    const twoL = 2 * p.L;
    if (maxReach <= twoL - 1e-7) {
      return {
        rotatable: true,
        limitDeg: 180,
        deadZoneDeg: 0,
        marginMm: (twoL - maxReach) * CRANK_MM,
      };
    }
    const cosLim = clamp((p.d * p.d + CRANK_A * CRANK_A - twoL * twoL) / (2 * p.d * CRANK_A), -1, 1);
    const limitDeg = (Math.acos(cosLim) * 180) / Math.PI;
    return {
      rotatable: false,
      limitDeg,
      deadZoneDeg: Math.max(0, 360 - 2 * limitDeg),
      marginMm: (twoL - maxReach) * CRANK_MM,
    };
  }

  /**
   * Clamp a requested crank angle into the valid arc [-limitDeg, +limitDeg] if non-rotatable.
   */
  function clampAngleToValid(thetaDeg, rawParams) {
    const lim = rotationLimits(rawParams);
    const norm = normalizeDeg(thetaDeg);
    if (lim.rotatable) {
      return { thetaDeg: norm, clamped: false, limitDeg: 180 };
    }
    const s = signedDeg(norm);
    const safeLimit = Math.max(0.5, lim.limitDeg - 0.02);
    if (Math.abs(s) <= safeLimit) {
      return { thetaDeg: norm, clamped: false, limitDeg: lim.limitDeg };
    }
    const clampedSigned = s >= 0 ? safeLimit : -safeLimit;
    return {
      thetaDeg: normalizeDeg(clampedSigned),
      clamped: true,
      limitDeg: lim.limitDeg,
    };
  }

  /**
   * Solve single lambda linkage at crank angle thetaDeg (in carriage coordinates: O2=(0,0), O4=(d,0), +y UP).
   */
  function solveLeg(thetaDeg, rawParams, dropOverrideA) {
    const p = sanitizeParams(rawParams);
    const norm = normalizeDeg(thetaDeg);
    const rad = (norm * Math.PI) / 180;
    const ax = CRANK_A * Math.cos(rad);
    const ay = CRANK_A * Math.sin(rad);
    const dx = p.d - ax;
    const dy = -ay;
    const dist = Math.hypot(dx, dy);

    if (dist > 2 * p.L + 1e-7 || dist < 1e-7) {
      return null;
    }

    const halfDist = 0.5 * dist;
    const h = Math.sqrt(Math.max(0, p.L * p.L - halfDist * halfDist));
    const mx = ax + 0.5 * dx;
    const my = ay + 0.5 * dy;
    const ux = dx / dist;
    const uy = dy / dist;

    // 'stirrup': upper lambda (+y up); 'direct': inverted downward lambda (-y down)
    const sign = p.mounting === 'stirrup' ? 1 : -1;
    const cx = mx - sign * h * uy;
    const cy = my + sign * h * ux;

    const scale = 1 + p.ext;
    const px = ax + scale * (cx - ax);
    const py = ay + scale * (cy - ay);

    const dropA = Number.isFinite(dropOverrideA) ? dropOverrideA : STIRRUP_DROP_A;
    const soleX = px;
    const soleY = p.mounting === 'stirrup' ? py - dropA : py;

    return {
      thetaDeg: norm,
      O2: { x: 0, y: 0 },
      O4: { x: p.d, y: 0 },
      A: { x: ax, y: ay },
      C: { x: cx, y: cy },
      P: { x: px, y: py },
      sole: { x: soleX, y: soleY },
      dropA,
      distO4A: dist,
      tautRatio: dist / (2 * p.L),
    };
  }

  /**
   * Full-cycle kinematic analysis across 720 samples (0.5 deg step).
   */
  function analyzeMechanism(rawParams) {
    const p = sanitizeParams(rawParams);
    const lim = rotationLimits(p);

    if (!lim.rotatable) {
      // Sample valid oscillating arc [-limitDeg, +limitDeg] so we can still draw the open locus!
      const rawArc = [];
      const safe = Math.max(0.5, lim.limitDeg - 0.02);
      const steps = 180;
      let minArcPy = Infinity;
      for (let i = 0; i <= steps; i++) {
        const deg = -safe + (2 * safe * i) / steps;
        const leg = solveLeg(deg, p, 0);
        if (leg) {
          rawArc.push(leg);
          if (leg.P.y < minArcPy) minArcPy = leg.P.y;
        }
      }
      const dropA = p.mounting === 'stirrup' && Number.isFinite(minArcPy)
        ? minArcPy + CLEARANCE_UNDER_BEAM_A
        : STIRRUP_DROP_A;
      const arcPoints = rawArc.map((leg) => solveLeg(leg.thetaDeg, p, dropA));
      return {
        params: p,
        rotatable: false,
        limitDeg: lim.limitDeg,
        deadZoneDeg: lim.deadZoneDeg,
        marginMm: lim.marginMm,
        stirrupDropA: dropA,
        arcPoints,
        samples: [],
        cumTravelA: [0],
        turnAdvanceA: 0,
        bounceMm: null,
        singleBounceMm: null,
        dutyPct: 0,
        stanceSpanDeg: 0,
        handoffOverlapDeg: 0,
        liftMm: 0,
        strideMm: 0,
        halfTurnRippleMm: null,
        isEquioscillating: false,
      };
    }

    const rawLegs = new Array(SAMPLE_COUNT);
    let minPy = Infinity;
    for (let i = 0; i < SAMPLE_COUNT; i++) {
      const leg = solveLeg(i * SAMPLE_STEP_DEG, p, 0);
      rawLegs[i] = leg;
      if (leg.P.y < minPy) minPy = leg.P.y;
    }
    const stirrupDropA = p.mounting === 'stirrup' ? minPy + CLEARANCE_UNDER_BEAM_A : STIRRUP_DROP_A;

    const legs = new Array(SAMPLE_COUNT);
    let minSoleY = Infinity;
    let maxSoleY = -Infinity;

    for (let i = 0; i < SAMPLE_COUNT; i++) {
      const deg = i * SAMPLE_STEP_DEG;
      const leg = solveLeg(deg, p, stirrupDropA);
      legs[i] = leg;
      if (leg.sole.y < minSoleY) minSoleY = leg.sole.y;
      if (leg.sole.y > maxSoleY) maxSoleY = leg.sole.y;
    }

    const halfIdx = SAMPLE_COUNT / 2; // 180 deg offset = 360 steps
    const samples = new Array(SAMPLE_COUNT);
    let flatCount = 0;
    let bothFlatCount = 0;
    let minStanceX = Infinity;
    let maxStanceX = -Infinity;
    let minDeckA = Infinity;
    let maxDeckA = -Infinity;

    for (let i = 0; i < SAMPLE_COUNT; i++) {
      const legA = legs[i];
      const legB = legs[(i + halfIdx) % SAMPLE_COUNT];
      const singleClearMm = (legA.sole.y - minSoleY) * CRANK_MM;
      const singleClearBMm = (legB.sole.y - minSoleY) * CRANK_MM;
      const isFlatA = singleClearMm <= FLAT_TOLERANCE_MM;
      const isFlatB = singleClearBMm <= FLAT_TOLERANCE_MM;

      if (isFlatA) {
        flatCount++;
        if (legA.sole.x < minStanceX) minStanceX = legA.sole.x;
        if (legA.sole.x > maxStanceX) maxStanceX = legA.sole.x;
      }
      if (isFlatA && isFlatB) {
        bothFlatCount++;
      }

      const supportSoleY = p.pair ? Math.min(legA.sole.y, legB.sole.y) : legA.sole.y;
      const deckHeightA = -supportSoleY;
      if (deckHeightA < minDeckA) minDeckA = deckHeightA;
      if (deckHeightA > maxDeckA) maxDeckA = deckHeightA;

      samples[i] = {
        thetaDeg: legA.thetaDeg,
        P: legA.P,
        soleA: legA.sole,
        soleB: legB.sole,
        singleClearMm,
        singleClearBMm,
        isFlatA,
        isFlatB,
        supportPhase: !p.pair || legA.sole.y <= legB.sole.y ? 'A' : 'B',
        liveClearAMm: (legA.sole.y - supportSoleY) * CRANK_MM,
        liveClearBMm: (legB.sole.y - supportSoleY) * CRANK_MM,
        deckHeightA,
        deckBounceMm: 0, // filled in pass 2
      };
    }

    for (let i = 0; i < SAMPLE_COUNT; i++) {
      samples[i].deckBounceMm = (samples[i].deckHeightA - minDeckA) * CRANK_MM;
    }

    // Cumulative carriage forward travel (no-slip ground propulsion by whichever foot supports the load)
    const cumTravelA = new Array(SAMPLE_COUNT + 1);
    cumTravelA[0] = 0;
    for (let i = 0; i < SAMPLE_COUNT; i++) {
      const next = (i + 1) % SAMPLE_COUNT;
      const phase = samples[i].supportPhase;
      const x0 = phase === 'A' ? samples[i].soleA.x : samples[i].soleB.x;
      const x1 = phase === 'A' ? samples[next].soleA.x : samples[next].soleB.x;
      // Foot moving -x in carriage coords pushes carriage +x forward over the floor
      cumTravelA[i + 1] = cumTravelA[i] + (x0 - x1);
    }
    const turnAdvanceA = cumTravelA[SAMPLE_COUNT];

    // Measure nominal stance window [90 deg, 270 deg] ripple & [70 deg, 290 deg] magnifier ceiling
    let minHalfY = Infinity;
    let maxHalfY = -Infinity;
    for (let i = Math.round(90 / SAMPLE_STEP_DEG); i <= Math.round(270 / SAMPLE_STEP_DEG); i++) {
      const y = legs[i].sole.y;
      if (y < minHalfY) minHalfY = y;
      if (y > maxHalfY) maxHalfY = y;
    }
    const halfTurnRippleMm = (maxHalfY - minHalfY) * CRANK_MM;

    let maxWindowClearMm = 0;
    for (let i = Math.round(70 / SAMPLE_STEP_DEG); i <= Math.round(290 / SAMPLE_STEP_DEG); i++) {
      if (samples[i].singleClearMm > maxWindowClearMm) {
        maxWindowClearMm = samples[i].singleClearMm;
      }
    }

    // Check Chebyshev W-curve equioscillation signature: near-equal values at 90, 180, 270 below twin peaks near ~129 and ~231
    const y90 = legs[Math.round(90 / SAMPLE_STEP_DEG)].sole.y;
    const y129 = legs[Math.round(129 / SAMPLE_STEP_DEG)].sole.y;
    const y180 = legs[Math.round(180 / SAMPLE_STEP_DEG)].sole.y;
    const y231 = legs[Math.round(231 / SAMPLE_STEP_DEG)].sole.y;
    const y270 = legs[Math.round(270 / SAMPLE_STEP_DEG)].sole.y;
    const isEquioscillating =
      p.mounting === 'stirrup' &&
      Math.abs(y90 - y180) * CRANK_MM < 0.35 &&
      Math.abs(y270 - y180) * CRANK_MM < 0.35 &&
      (y129 - y180) * CRANK_MM > 0.25 &&
      (y231 - y180) * CRANK_MM > 0.25 &&
      halfTurnRippleMm < 2.5;

    const dutyPct = (flatCount / SAMPLE_COUNT) * 100;
    const stanceSpanDeg = flatCount * SAMPLE_STEP_DEG;
    // Two handoffs per 360 deg turn; per-handoff dual-foot overlap is half of total dual-flat degrees
    const totalOverlapDeg = p.pair ? bothFlatCount * SAMPLE_STEP_DEG : 0;
    const perHandoffOverlapDeg = totalOverlapDeg / 2;

    return {
      params: p,
      rotatable: true,
      limitDeg: 180,
      deadZoneDeg: 0,
      marginMm: lim.marginMm,
      stirrupDropA,
      cumTravelA,
      turnAdvanceA,
      minSoleY,
      maxSoleY,
      minDeckA,
      maxDeckA,
      bounceMm: (maxDeckA - minDeckA) * CRANK_MM,
      singleBounceMm: (maxSoleY - minSoleY) * CRANK_MM,
      dutyPct,
      stanceSpanDeg,
      handoffOverlapDeg: perHandoffOverlapDeg,
      totalOverlapDeg,
      liftMm: (maxSoleY - minSoleY) * CRANK_MM,
      strideMm: Number.isFinite(minStanceX) ? (maxStanceX - minStanceX) * CRANK_MM : 0,
      halfTurnRippleMm,
      maxWindowClearMm,
      isEquioscillating,
      samples,
    };
  }

  function travelAtContinuousTheta(continuousDeg, analysis) {
    if (!analysis || !analysis.rotatable || !analysis.cumTravelA) return 0;
    const turns = Math.floor(continuousDeg / 360);
    const rem = continuousDeg - turns * 360;
    const fIdx = rem / SAMPLE_STEP_DEG;
    const i0 = clamp(Math.floor(fIdx), 0, SAMPLE_COUNT - 1);
    const frac = fIdx - i0;
    const local = analysis.cumTravelA[i0] * (1 - frac) + analysis.cumTravelA[i0 + 1] * frac;
    return turns * analysis.turnAdvanceA + local;
  }

  /**
   * Snapshot at a live crank angle thetaDeg, including both Phase A (θ) and Phase B (θ + 180°).
   */
  function snapshot(thetaDeg, rawParams) {
    const p = sanitizeParams(rawParams);
    const analysis = analyzeMechanism(p);
    const clamped = clampAngleToValid(thetaDeg, p);
    const dropA = analysis.stirrupDropA;
    const legA = solveLeg(clamped.thetaDeg, p, dropA);

    if (!analysis.rotatable) {
      const oppClamped = clampAngleToValid(clamped.thetaDeg + 180, p);
      const legB = p.pair ? solveLeg(oppClamped.thetaDeg, p, dropA) : null;
      const supportSoleY = Math.min(-CLEARANCE_UNDER_BEAM_A, legB ? Math.min(legA.sole.y, legB.sole.y) : legA.sole.y);
      return {
        params: p,
        analysis,
        thetaDeg: clamped.thetaDeg,
        continuousDeg: Number(thetaDeg) || 0,
        floorTravelA: 0,
        clampedToStop: clamped.clamped,
        legA,
        legB,
        deckWorldY: -supportSoleY,
        deckBounceNowMm: 0,
        clearAMm: (legA.sole.y - supportSoleY) * CRANK_MM,
        clearBMm: legB ? (legB.sole.y - supportSoleY) * CRANK_MM : 0,
        phaseState: 'jammed',
      };
    }

    const legB = solveLeg(clamped.thetaDeg + 180, p, dropA);
    const supportSoleY = p.pair ? Math.min(legA.sole.y, legB.sole.y) : legA.sole.y;
    const deckWorldY = -supportSoleY;
    const deckBounceNowMm = Math.max(0, (deckWorldY - analysis.minDeckA) * CRANK_MM);
    const clearAMm = Math.max(0, (legA.sole.y - supportSoleY) * CRANK_MM);
    const clearBMm = Math.max(0, (legB.sole.y - supportSoleY) * CRANK_MM);

    const flatA = (legA.sole.y - analysis.minSoleY) * CRANK_MM <= FLAT_TOLERANCE_MM;
    const flatB = p.pair && (legB.sole.y - analysis.minSoleY) * CRANK_MM <= FLAT_TOLERANCE_MM;

    let phaseState = 'swing';
    if (flatA && flatB) {
      phaseState = 'handoff';
    } else if (clearAMm < 0.05) {
      phaseState = 'stanceA';
    } else if (p.pair && clearBMm < 0.05) {
      phaseState = 'stanceB';
    }

    return {
      params: p,
      analysis,
      thetaDeg: clamped.thetaDeg,
      continuousDeg: Number.isFinite(Number(thetaDeg)) ? Number(thetaDeg) : clamped.thetaDeg,
      floorTravelA: travelAtContinuousTheta(
        Number.isFinite(Number(thetaDeg)) ? Number(thetaDeg) : clamped.thetaDeg,
        analysis
      ),
      clampedToStop: false,
      legA,
      legB: p.pair ? legB : null,
      deckWorldY,
      deckBounceNowMm,
      clearAMm,
      clearBMm,
      flatA,
      flatB,
      phaseState,
    };
  }

  return {
    CRANK_A,
    CRANK_MM,
    FLAT_TOLERANCE_MM,
    FLAT_TOLERANCE_A,
    CLEARANCE_UNDER_BEAM_A,
    STIRRUP_DROP_A,
    PAIR_SPAN_A,
    PHASE_B_SHIFT_A,
    SOLE_HALF_LEN_A,
    SAMPLE_STEP_DEG,
    SAMPLE_COUNT,
    PRESETS,
    normalizeDeg,
    signedDeg,
    sanitizeParams,
    rotationLimits,
    clampAngleToValid,
    solveLeg,
    analyzeMechanism,
    travelAtContinuousTheta,
    snapshot,
  };
});
