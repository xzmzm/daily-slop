/* Microwave cavity standing-wave and turntable heating model (2.45 GHz). */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
  root.OffCenterModel = api;
})(typeof globalThis !== 'undefined' ? globalThis : window, function () {
  'use strict';

  const C_CM_GHZ = 29.9792458; // speed of light in cm * GHz
  const FREQ_GHZ = 2.45;
  const LAMBDA_FREE_CM = C_CM_GHZ / FREQ_GHZ; // 12.236 cm

  // Standard ~27 L countertop cavity (cm)
  const CAVITY = {
    lx: 38.2,
    ly: 31.8,
    lz: 22.0,
    plateRadius: 14.0, // 28 cm glass turntable
    bowlRadius: 4.5,   // 9 cm soup bowl
    maxOffset: 9.0,    // keeps bowl cleanly inside the 14 cm turntable rim
    rpm: 5.0,          // 12 s per full turn -> 5 full turns in 60 s
    maxTime: 60.0,
    startTemp: 20.0,
    boilTemp: 100.0,
    soupRise60s: 46.0,      // +46 C in 60 s at plate-average field intensity
    chocRise60s: 26.5,      // lower dielectric loss in dark chocolate
    chocMeltTemp: 34.0,     // dark chocolate melting onset (C)
    chocLength: 24.0,
    chocWidth: 6.4,
  };

  // Mode frequencies for TE_601 (dominant side waveguide mode) and TE_051 (cross mode)
  const MODE_TE601_GHZ = (C_CM_GHZ / 2) * Math.hypot(6 / CAVITY.lx, 1 / CAVITY.lz);
  const MODE_TE051_GHZ = (C_CM_GHZ / 2) * Math.hypot(5 / CAVITY.ly, 1 / CAVITY.lz);
  const HALF_GUIDE_WAVELENGTH_CM = CAVITY.lx / 6; // 6.367 cm

  // Weights: dominant horizontal standing wave + small cross mode + diffuse floor
  const W_TE601 = 0.86;
  const W_TE051 = 0.08;
  const W_DIFFUSE = 0.06;

  function rawField(x, y) {
    const u = (x + CAVITY.lx / 2) / CAVITY.lx;
    const v = (y + CAVITY.ly / 2) / CAVITY.ly;
    const e601 = Math.sin(6 * Math.PI * u);
    const e051 = Math.sin(5 * Math.PI * v);
    return W_TE601 * e601 * e601 + W_TE051 * e051 * e051 + W_DIFFUSE;
  }

  // Normalize so the spatial average over the circular turntable equals 1.0
  const PLATE_MEAN = (function computePlateMean() {
    let sum = 0;
    let count = 0;
    const rMax = CAVITY.plateRadius;
    for (let ix = -28; ix <= 28; ix += 1) {
      const x = ix * 0.5;
      for (let iy = -28; iy <= 28; iy += 1) {
        const y = iy * 0.5;
        if (x * x + y * y <= rMax * rMax) {
          sum += rawField(x, y);
          count += 1;
        }
      }
    }
    return sum / count;
  })();

  function fieldIntensity(x, y) {
    return rawField(x, y) / PLATE_MEAN;
  }

  // Exact angular average of field intensity at radius R on the turntable
  function radialAverageIntensity(radius, samples) {
    const n = samples || 180;
    let sum = 0;
    for (let k = 0; k < n; k += 1) {
      const th = (2 * Math.PI * k) / n;
      sum += fieldIntensity(radius * Math.cos(th), radius * Math.sin(th));
    }
    return sum / n;
  }

  // Precompute radial curve from R = 0 .. 14 cm in 0.25 cm steps
  const RADIAL_PROFILE = (function buildRadialProfile() {
    const pts = [];
    for (let i = 0; i <= 56; i += 1) {
      const r = i * 0.25;
      pts.push({ r, intensity: radialAverageIntensity(r, 180) });
    }
    return pts;
  })();

  function clamp(val, lo, hi) {
    return Math.max(lo, Math.min(hi, val));
  }

  function turntableAngle(timeSec, spinning) {
    if (!spinning) return 0;
    return (2 * Math.PI * CAVITY.rpm * timeSec) / 60.0;
  }

  // Simulate soup bowl thermal grid (N x N) over [0, durationSec]
  function simulateBowl(options) {
    const offset = clamp(Number(options.offset || 0), 0, CAVITY.maxOffset);
    const spinning = Boolean(options.spinning);
    const duration = clamp(Number(options.time || 0), 0, CAVITY.maxTime);
    const gridN = options.gridN || 37;

    const rBowl = CAVITY.bowlRadius;
    const step = (2 * rBowl) / (gridN - 1);
    const omega = spinning ? (2 * Math.PI * CAVITY.rpm) / 60.0 : 0;
    const rate = CAVITY.soupRise60s / CAVITY.maxTime;

    const nSteps = duration <= 0 ? 0 : Math.max(1, Math.round(duration * 3));
    const dt = nSteps > 0 ? duration / nSteps : 0;

    const cosList = new Float64Array(nSteps);
    const sinList = new Float64Array(nSteps);
    for (let k = 0; k < nSteps; k += 1) {
      const th = omega * (k + 0.5) * dt;
      cosList[k] = Math.cos(th);
      sinList[k] = Math.sin(th);
    }

    const temps = new Float32Array(gridN * gridN);
    const mask = new Uint8Array(gridN * gridN);

    let minT = Infinity;
    let maxT = -Infinity;
    let sumT = 0;
    let count = 0;
    let centerT = CAVITY.startTemp;
    let minPt = { bx: 0, by: 0 };
    let maxPt = { bx: 0, by: 0 };

    const half = (gridN - 1) / 2;

    for (let iy = 0; iy < gridN; iy += 1) {
      const by = -rBowl + iy * step;
      for (let ix = 0; ix < gridN; ix += 1) {
        const bx = -rBowl + ix * step;
        const idx = iy * gridN + ix;
        const inside = bx * bx + by * by <= rBowl * rBowl + 1e-6;
        let t = CAVITY.startTemp;
        if (nSteps > 0) {
          const rx = offset + bx;
          const ry = by;
          let acc = 0;
          for (let k = 0; k < nSteps; k += 1) {
            const c = cosList[k];
            const s = sinList[k];
            acc += fieldIntensity(rx * c - ry * s, rx * s + ry * c);
          }
          t = Math.min(CAVITY.boilTemp, CAVITY.startTemp + rate * dt * acc);
        }
        temps[idx] = t;
        if (!inside) continue;
        mask[idx] = 1;
        sumT += t;
        count += 1;
        if (t < minT) {
          minT = t;
          minPt = { bx, by };
        }
        if (t > maxT) {
          maxT = t;
          maxPt = { bx, by };
        }
        if (ix === half && iy === half) {
          centerT = t;
        }
      }
    }

    const avgT = count > 0 ? sumT / count : CAVITY.startTemp;
    let varSum = 0;
    for (let i = 0; i < temps.length; i += 1) {
      if (mask[i]) {
        const d = temps[i] - avgT;
        varSum += d * d;
      }
    }

    return {
      dish: 'bowl',
      offset,
      spinning,
      time: duration,
      angle: turntableAngle(duration, spinning),
      gridN,
      temps,
      mask,
      stats: {
        center: centerT,
        min: minT,
        max: maxT,
        avg: avgT,
        spread: maxT - minT,
        std: count > 0 ? Math.sqrt(varSum / count) : 0,
        minPt,
        maxPt,
      },
    };
  }

  // Simulate 24 cm x 6.4 cm chocolate bar centered on the turntable
  function simulateChocolate(options) {
    const spinning = Boolean(options.spinning);
    const duration = clamp(Number(options.time || 0), 0, CAVITY.maxTime);
    const cols = options.cols || 65;
    const rows = options.rows || 19;

    const halfL = CAVITY.chocLength / 2;
    const halfW = CAVITY.chocWidth / 2;
    const dx = CAVITY.chocLength / (cols - 1);
    const dy = CAVITY.chocWidth / (rows - 1);
    const omega = spinning ? (2 * Math.PI * CAVITY.rpm) / 60.0 : 0;
    const rate = CAVITY.chocRise60s / CAVITY.maxTime;

    const nSteps = duration <= 0 ? 0 : Math.max(1, Math.round(duration * 3));
    const dt = nSteps > 0 ? duration / nSteps : 0;

    const cosList = new Float64Array(nSteps);
    const sinList = new Float64Array(nSteps);
    for (let k = 0; k < nSteps; k += 1) {
      const th = omega * (k + 0.5) * dt;
      cosList[k] = Math.cos(th);
      sinList[k] = Math.sin(th);
    }

    const temps = new Float32Array(cols * rows);
    const midline = new Float32Array(cols);
    const midRow = (rows - 1) >> 1;

    let minT = Infinity;
    let maxT = -Infinity;
    let sumT = 0;
    let meltedCount = 0;
    let centerT = CAVITY.startTemp;
    const midCol = (cols - 1) >> 1;

    for (let iy = 0; iy < rows; iy += 1) {
      const by = -halfW + iy * dy;
      for (let ix = 0; ix < cols; ix += 1) {
        const bx = -halfL + ix * dx;
        let t = CAVITY.startTemp;
        if (nSteps > 0) {
          let acc = 0;
          for (let k = 0; k < nSteps; k += 1) {
            const c = cosList[k];
            const s = sinList[k];
            acc += fieldIntensity(bx * c - by * s, bx * s + by * c);
          }
          t = Math.min(85.0, CAVITY.startTemp + rate * dt * acc);
        }
        temps[iy * cols + ix] = t;
        if (iy === midRow) midline[ix] = t;
        sumT += t;
        if (t < minT) minT = t;
        if (t > maxT) maxT = t;
        if (t >= CAVITY.chocMeltTemp) meltedCount += 1;
        if (ix === midCol && iy === midRow) centerT = t;
      }
    }

    // Find inner peak positions along midline (cm) with parabolic sub-grid refinement
    const peaks = [];
    for (let ix = 1; ix < cols - 1; ix += 1) {
      const yL = midline[ix - 1];
      const yC = midline[ix];
      const yR = midline[ix + 1];
      if (yC >= yL && yC > yR && yC >= CAVITY.chocMeltTemp) {
        const denom = yL - 2 * yC + yR;
        const frac = Math.abs(denom) > 1e-9 ? 0.5 * (yL - yR) / denom : 0;
        peaks.push(-halfL + (ix + frac) * dx);
      }
    }
    let avgPeakSpacing = HALF_GUIDE_WAVELENGTH_CM;
    if (peaks.length >= 2) {
      let s = 0;
      for (let i = 1; i < peaks.length; i += 1) s += peaks[i] - peaks[i - 1];
      avgPeakSpacing = s / (peaks.length - 1);
    }

    const total = cols * rows;
    return {
      dish: 'chocolate',
      offset: 0,
      spinning,
      time: duration,
      angle: turntableAngle(duration, spinning),
      cols,
      rows,
      temps,
      midline,
      peaks,
      peakSpacingCm: avgPeakSpacing,
      apparentSpeedMs: avgPeakSpacing * 2 * FREQ_GHZ * 1e7, // (2d cm -> m) * f(Hz)
      stats: {
        center: centerT,
        min: minT,
        max: maxT,
        avg: sumT / total,
        spread: maxT - minT,
        meltedFrac: meltedCount / total,
      },
    };
  }

  // Map temperature (20..100 C) to a clear thermal RGB tuple
  function thermalColor(tempC) {
    const t = clamp((tempC - 20) / 80, 0, 1);
    const stops = [
      [0.00, [34, 88, 152]],   // 20 C: cold blue
      [0.22, [48, 146, 174]],  // 38 C: lukewarm teal
      [0.45, [224, 184, 72]],  // 56 C: warm gold
      [0.72, [226, 98, 42]],   // 78 C: hot orange-red
      [0.92, [198, 34, 38]],   // 94 C: scalding crimson
      [1.00, [255, 240, 206]], // 100 C: boiling bright core
    ];
    for (let i = 0; i < stops.length - 1; i += 1) {
      const [t0, c0] = stops[i];
      const [t1, c1] = stops[i + 1];
      if (t <= t1) {
        const u = (t - t0) / (t1 - t0);
        return [
          Math.round(c0[0] + (c1[0] - c0[0]) * u),
          Math.round(c0[1] + (c1[1] - c0[1]) * u),
          Math.round(c0[2] + (c1[2] - c0[2]) * u),
        ];
      }
    }
    return stops[stops.length - 1][1];
  }

  return {
    C_CM_GHZ,
    FREQ_GHZ,
    LAMBDA_FREE_CM,
    CAVITY,
    MODE_TE601_GHZ,
    MODE_TE051_GHZ,
    HALF_GUIDE_WAVELENGTH_CM,
    PLATE_MEAN,
    RADIAL_PROFILE,
    rawField,
    fieldIntensity,
    radialAverageIntensity,
    turntableAngle,
    simulateBowl,
    simulateChocolate,
    thermalColor,
  };
});
