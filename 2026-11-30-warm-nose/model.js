"use strict";

const AirColumn = (() => {
  const CLOUD = 3000;
  const WARM_TOP = 2000;
  const COLD_TEMP = -3;
  const MELT_BUDGET = 3600;
  const FREEZE_ONSET = 500;
  const FREEZE_BUDGET = 4200;

  const presets = {
    snow: { warm: -2, depth: 250 },
    sleet: { warm: 3, depth: 1150 },
    ice: { warm: 3, depth: 250 },
    rain: { warm: 3, depth: 0 },
  };

  function trace(warm, depth, height = 0) {
    const warmDistance = Math.max(0, WARM_TOP - Math.max(depth, height));
    const melt = Math.min(1, Math.max(0, warm) * warmDistance / MELT_BUDGET);
    const coldExposure = Math.abs(COLD_TEMP) * Math.max(0, depth - height);
    // Remaining ice gives partly melted flakes a head start when refreezing.
    const freezeAt = Math.max(FREEZE_ONSET, FREEZE_BUDGET * melt);
    if (melt === 0) return "snow";
    if (coldExposure >= freezeAt) return "sleet";
    if (melt < 1) return "wet";
    if (height !== 0 || depth === 0) return "rain";
    return "ice";
  }

  return { CLOUD, WARM_TOP, COLD_TEMP, presets, trace };
})();

if (typeof module !== "undefined") module.exports = AirColumn;
