(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.LateMoonModel = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const AU_KM = 149597870.7;
  const EARTH_ORBIT_AU = 1.0;
  const JUPITER_ORBIT_AU = 5.20336;
  const EARTH_PERIOD_DAYS = 365.25636;
  const JUPITER_PERIOD_DAYS = 4332.589;
  const SYNODIC_DAYS = 1 / (1 / EARTH_PERIOD_DAYS - 1 / JUPITER_PERIOD_DAYS); // ~398.88 d
  const IO_PERIOD_SEC = 152853.5047; // 42h 27m 33.5s (synodic period of Io)
  const IO_PERIOD_DAYS = IO_PERIOD_SEC / 86400;
  const DELTA_PHI_PER_IO_DEG = (IO_PERIOD_DAYS / SYNODIC_DAYS) * 360; // ~1.5967 deg

  // Jupiter & Io physical scale for shadow-cone and eyepiece geometry
  const JUPITER_RADIUS_KM = 71492;
  const IO_ORBIT_KM = 421700; // ~5.899 R_J
  const IO_ORBIT_RJ = IO_ORBIT_KM / JUPITER_RADIUS_KM;

  const LIGHT_MODES = {
    modern: {
      id: 'modern',
      label: 'Modern c',
      speedKmS: 299792.458,
      secPerAu: AU_KM / 299792.458, // 499.00478 s (~8m 19s)
      twoAuLabel: '16m 38s / 2 AU',
    },
    romer: {
      id: 'romer',
      label: 'Rømer 1676',
      speedKmS: AU_KM / 660, // 22 min across 2 AU => 660 s / AU (~226,663 km/s)
      secPerAu: 660,
      twoAuLabel: '22m 00s / 2 AU',
    },
    infinite: {
      id: 'infinite',
      label: 'Instant ∞',
      speedKmS: Infinity,
      secPerAu: 0,
      twoAuLabel: '0m 00s / 2 AU',
    },
  };

  // Historical presets in synodic angle phi (0 deg = Opposition E, 180 deg = Conjunction H)
  const PRESETS = [
    {
      id: 'opposition',
      code: 'E',
      label: 'Opposition · E',
      dateLabel: 'Jul 1676',
      phiDeg: 0,
    },
    {
      id: 'august',
      code: 'F',
      label: 'Aug · F',
      dateLabel: 'Aug 1676',
      phiDeg: 38,
    },
    {
      id: 'nov9',
      code: 'G',
      label: '9 Nov · G',
      dateLabel: '09 Nov 1676',
      phiDeg: 96,
    },
    {
      id: 'morning',
      code: 'K',
      label: 'Morning · K',
      dateLabel: 'Mar 1677',
      phiDeg: 264,
    },
  ];

  // Base Paris Observatory timetable time on 9 Nov 1676: 17:25:45 (5:25:45 PM local)
  const TABLE_BASE_CLOCK_SEC = 17 * 3600 + 25 * 60 + 45;

  function normalizePhi(deg) {
    const m = Number(deg) % 360;
    return m < 0 ? m + 360 : m;
  }

  function degToRad(deg) {
    return (deg * Math.PI) / 180;
  }

  function radToDeg(rad) {
    return (rad * 180) / Math.PI;
  }

  /**
   * Heliocentric coordinates in the synodic frame where the Sun is at (0, 0)
   * and Jupiter sits on the +x axis at (R_J, 0).
   * At phi = 0 (Opposition E), Earth is at (1, 0).
   * As phi increases (0 -> 180), Earth moves counterclockwise into positive y (receding from Jupiter).
   */
  function positionsAtPhi(phiDeg) {
    const phi = degToRad(normalizePhi(phiDeg));
    const earth = {
      x: EARTH_ORBIT_AU * Math.cos(phi),
      y: EARTH_ORBIT_AU * Math.sin(phi),
    };
    const jupiter = {
      x: JUPITER_ORBIT_AU,
      y: 0,
    };
    const dx = jupiter.x - earth.x;
    const dy = jupiter.y - earth.y;
    const distanceAu = Math.hypot(dx, dy);
    const minDistanceAu = JUPITER_ORBIT_AU - EARTH_ORBIT_AU;
    const extraDistanceAu = distanceAu - minDistanceAu;

    // Phase angle alpha at Jupiter between Sun->Jupiter (+x) and Earth->Jupiter vector:
    // Positive sin(phi) means Earth is on the +y (evening/receding) side of the Sun-Jupiter line.
    // From Earth, Jupiter's shadow cone (+x away from Sun) tilts toward the eastern (+skyX) side
    // after opposition (0 < phi < 180) and toward the western (-skyX) side before opposition (180 < phi < 360).
    const sinAlpha = (EARTH_ORBIT_AU * Math.sin(phi)) / distanceAu;
    const phaseAngleRad = Math.asin(Math.max(-1, Math.min(1, sinAlpha)));

    return {
      phiDeg: normalizePhi(phiDeg),
      earth,
      jupiter,
      distanceAu,
      minDistanceAu,
      extraDistanceAu,
      phaseAngleRad,
      phaseAngleDeg: radToDeg(phaseAngleRad),
    };
  }

  function distanceAuAtPhi(phiDeg) {
    return positionsAtPhi(phiDeg).distanceAu;
  }

  /**
   * Cumulative light-time lag (seconds) relative to an eclipse timetable calibrated at Opposition (phi = 0).
   */
  function delayVsOppositionSec(phiDeg, modeId = 'modern') {
    const mode = LIGHT_MODES[modeId] || LIGHT_MODES.modern;
    if (mode.secPerAu === 0) return 0;
    const { extraDistanceAu } = positionsAtPhi(phiDeg);
    return extraDistanceAu * mode.secPerAu;
  }

  /**
   * Apparent period shift (T_app - T_0) in seconds for a single 42.5-hour orbit of Io starting at phiDeg.
   */
  function perOrbitDriftSec(phiDeg, modeId = 'modern') {
    const mode = LIGHT_MODES[modeId] || LIGHT_MODES.modern;
    if (mode.secPerAu === 0) return 0;
    const d0 = distanceAuAtPhi(phiDeg);
    const d1 = distanceAuAtPhi(phiDeg + DELTA_PHI_PER_IO_DEG);
    return (d1 - d0) * mode.secPerAu;
  }

  /**
   * Cumulative drift accumulated across N consecutive Io revolutions starting at phiDeg.
   * Rømer compared runs of ~40 revolutions on the receding vs approaching arcs.
   */
  function multiOrbitDriftSec(phiDeg, orbits = 40, modeId = 'modern') {
    const mode = LIGHT_MODES[modeId] || LIGHT_MODES.modern;
    if (mode.secPerAu === 0) return 0;
    const d0 = distanceAuAtPhi(phiDeg);
    const dN = distanceAuAtPhi(phiDeg + orbits * DELTA_PHI_PER_IO_DEG);
    return (dN - d0) * mode.secPerAu;
  }

  /**
   * Visibility of Io's shadow entry (Immersion C) vs shadow exit (Emersion D) from Earth.
   * At Io's orbital radius r_Io = 5.899 R_J, the shadow half-width is ~1.0 R_J.
   * Because our line of sight makes angle `phaseAngleRad` with the shadow axis,
   * the shadow cone center at Io's distance is displaced laterally by `r_Io * sin(phaseAngleRad)`
   * in units of R_J relative to Jupiter's disk center!
   * - If |shift| <= ~0.08 R_J (within ~5 deg of opposition), Jupiter's disk hides both edges.
   * - Within ~13 deg of conjunction (167..193 deg), Jupiter sits in solar glare.
   * - For 5 < phi < 167 (receding, evening sky): shift > 0, shadow extends past Jupiter's eastern (+x) limb -> Emersion (D) visible, Immersion (C) hidden behind Jupiter.
   * - For 193 < phi < 355 (approaching, morning sky): shift < 0, shadow extends past Jupiter's western (-x) limb -> Immersion (C) visible, Emersion (D) hidden behind Jupiter.
   */
  function shadowVisibility(phiDeg) {
    const pos = positionsAtPhi(phiDeg);
    const p = pos.phiDeg;
    const shadowShiftRj = IO_ORBIT_RJ * Math.sin(pos.phaseAngleRad);
    // Lateral positions (in R_J on the sky plane, + = East / receding shadow side, - = West / approaching side)
    // Io orbits prograde: behind Jupiter it moves from West (-x) to East (+x) through the shadow cone!
    const immersionSkyRj = shadowShiftRj - 0.98;
    const emersionSkyRj = shadowShiftRj + 0.98;

    if (p > 167 && p < 193) {
      return {
        kind: 'glare',
        code: 'H',
        shortLabel: 'Solar glare',
        detailLabel: 'Behind the Sun (unobservable)',
        shadowShiftRj,
        immersionSkyRj,
        emersionSkyRj,
        activeEdgeRj: emersionSkyRj,
      };
    }
    if (p <= 5 || p >= 355) {
      return {
        kind: 'opposition',
        code: 'E',
        shortLabel: 'Transit / occulted',
        detailLabel: 'Jupiter blocks shadow edges',
        shadowShiftRj,
        immersionSkyRj,
        emersionSkyRj,
        activeEdgeRj: emersionSkyRj,
      };
    }
    if (p < 180) {
      return {
        kind: 'emersion',
        code: 'D',
        shortLabel: 'Emersion · D',
        detailLabel: 'Io pops out of shadow (East)',
        shadowShiftRj,
        immersionSkyRj,
        emersionSkyRj,
        activeEdgeRj: emersionSkyRj,
      };
    }
    return {
      kind: 'immersion',
      code: 'C',
      shortLabel: 'Immersion · C',
      detailLabel: 'Io vanishes into shadow (West)',
      shadowShiftRj,
      immersionSkyRj,
      emersionSkyRj,
      activeEdgeRj: immersionSkyRj,
    };
  }

  /**
   * Compute Io's sky-plane position (in Jupiter radii R_J) inside the Paris eyepiece
   * at `watchMin` minutes relative to the Opposition-calibrated timetable mark (`0.0 min`).
   *
   * At `watchMin = 0`, the Instantaneous-light timetable predicts Io crosses `activeEdgeRj`.
   * In reality, for finite light speed, that crossing is seen on Earth at `watchMin = delaySec / 60`.
   */
  function eyepieceState(phiDeg, modeId = 'modern', watchMin = 0) {
    const vis = shadowVisibility(phiDeg);
    const delaySec = delayVsOppositionSec(phiDeg, modeId);
    const delayMin = delaySec / 60;
    const omegaRadPerMin = (2 * Math.PI) / (IO_PERIOD_SEC / 60); // ~0.002466 rad/min

    // Angle theta = 0 is straight behind Jupiter (superior geocentric conjunction) if shadowShift = 0.
    // More precisely, let theta_event be the orbital angle where Io crosses the active shadow boundary.
    const clampedRatio = Math.max(-0.98, Math.min(0.98, vis.activeEdgeRj / IO_ORBIT_RJ));
    const thetaEvent = Math.asin(clampedRatio);

    function sampleIo(deltaFromEventMin) {
      const theta = thetaEvent + deltaFromEventMin * omegaRadPerMin;
      const xRj = IO_ORBIT_RJ * Math.sin(theta);
      const zRj = IO_ORBIT_RJ * Math.cos(theta); // z > 0 means behind Jupiter (far side)
      const behindDisk = zRj > 0 && Math.abs(xRj) < 1.0;
      const inShadow =
        zRj > 0 && xRj > vis.immersionSkyRj && xRj < vis.emersionSkyRj;
      const sunlit = !behindDisk && !inShadow;
      return {
        theta,
        xRj,
        zRj,
        behindDisk,
        inShadow,
        sunlit,
      };
    }

    // Timetable ghost (c = infinity) crosses the shadow edge at watchMin = 0
    const timetableIo = sampleIo(watchMin);
    // Real observed Io crosses the shadow edge at watchMin = delayMin
    const observedIo = sampleIo(watchMin - delayMin);

    return {
      vis,
      delaySec,
      delayMin,
      watchMin,
      timetableClockSec: TABLE_BASE_CLOCK_SEC + watchMin * 60,
      predictedEventClockSec: TABLE_BASE_CLOCK_SEC,
      observedEventClockSec: TABLE_BASE_CLOCK_SEC + delaySec,
      timetableIo,
      observedIo,
    };
  }

  function formatSignedDuration(sec, includeTenths = false) {
    const sign = sec > 0.05 ? '+' : sec < -0.05 ? '−' : '';
    const abs = Math.abs(sec);
    if (abs < 60 && includeTenths) {
      return `${sign}${abs.toFixed(1)} s`;
    }
    const totalSec = Math.round(abs);
    const mins = Math.floor(totalSec / 60);
    const remSec = totalSec % 60;
    if (mins === 0) {
      return `${sign}${remSec} s`;
    }
    return `${sign}${mins}m ${String(remSec).padStart(2, '0')}s`;
  }

  function formatClockTime(totalSec) {
    const wrapped = ((Math.round(totalSec) % 86400) + 86400) % 86400;
    const hh = Math.floor(wrapped / 3600);
    const mm = Math.floor((wrapped % 3600) / 60);
    const ss = wrapped % 60;
    return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
  }

  function snapshot(phiDeg, modeId = 'modern', watchMin = 0) {
    const pos = positionsAtPhi(phiDeg);
    const delaySec = delayVsOppositionSec(pos.phiDeg, modeId);
    const drift1Sec = perOrbitDriftSec(pos.phiDeg, modeId);
    const drift40Sec = multiOrbitDriftSec(pos.phiDeg, 40, modeId);
    const eye = eyepieceState(pos.phiDeg, modeId, watchMin);
    const orbitsFromOpposition = pos.phiDeg / DELTA_PHI_PER_IO_DEG;

    return {
      mode: LIGHT_MODES[modeId] || LIGHT_MODES.modern,
      pos,
      vis: eye.vis,
      delaySec,
      drift1Sec,
      drift40Sec,
      orbitsFromOpposition,
      eye,
    };
  }

  function buildCurveSamples(modeId = 'modern', stepDeg = 2) {
    const samples = [];
    for (let deg = 0; deg <= 360; deg += stepDeg) {
      samples.push({
        phiDeg: deg,
        delayMin: delayVsOppositionSec(deg, modeId) / 60,
        drift1Sec: perOrbitDriftSec(deg, modeId),
        kind: shadowVisibility(deg).kind,
      });
    }
    return samples;
  }

  return {
    AU_KM,
    EARTH_ORBIT_AU,
    JUPITER_ORBIT_AU,
    SYNODIC_DAYS,
    IO_PERIOD_SEC,
    DELTA_PHI_PER_IO_DEG,
    IO_ORBIT_RJ,
    LIGHT_MODES,
    PRESETS,
    TABLE_BASE_CLOCK_SEC,
    normalizePhi,
    positionsAtPhi,
    distanceAuAtPhi,
    delayVsOppositionSec,
    perOrbitDriftSec,
    multiOrbitDriftSec,
    shadowVisibility,
    eyepieceState,
    formatSignedDuration,
    formatClockTime,
    snapshot,
    buildCurveSamples,
  };
});
