import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const M = require('./model.js');

test('cavity modes resonate near 2.45 GHz with guide half-wavelength ~6.37 cm', () => {
  assert.ok(Math.abs(M.MODE_TE601_GHZ - 2.451) < 0.002, `TE601=${M.MODE_TE601_GHZ}`);
  assert.ok(Math.abs(M.MODE_TE051_GHZ - 2.4534) < 0.002, `TE051=${M.MODE_TE051_GHZ}`);
  assert.ok(Math.abs(M.HALF_GUIDE_WAVELENGTH_CM - 6.3667) < 0.01);
});

test('turntable axis sits on a cold node (well below plate-average intensity)', () => {
  const centerI = M.fieldIntensity(0, 0);
  const firstRingI = M.radialAverageIntensity(3.8, 180);
  assert.ok(centerI < 0.35, `Expected cold center node, got ${centerI}`);
  assert.ok(firstRingI > 1.2, `Expected strong antinode ring near 3.8 cm, got ${firstRingI}`);
});

test('dead-center spinning keeps bowl center identical to stopped turntable', () => {
  const stopped = M.simulateBowl({ offset: 0, spinning: false, time: 60 });
  const spinning = M.simulateBowl({ offset: 0, spinning: true, time: 60 });
  assert.ok(Math.abs(stopped.stats.center - spinning.stats.center) < 0.05);
  assert.ok(spinning.stats.center < 35, `Center should stay lukewarm, got ${spinning.stats.center}`);
  assert.ok(spinning.stats.spread > 45, `Dead-center spread should stay large, got ${spinning.stats.spread}`);
  assert.ok(stopped.stats.max === M.CAVITY.boilTemp, 'Stopped hot stripe should hit 100 C boiling cap');
});

test('sliding bowl to the rim (9 cm) halves temperature spread and heats the center', () => {
  const center = M.simulateBowl({ offset: 0, spinning: true, time: 60 });
  const rim = M.simulateBowl({ offset: 9, spinning: true, time: 60 });
  assert.ok(rim.stats.spread < center.stats.spread * 0.5,
    `Expected rim spread (${rim.stats.spread}) < half of center spread (${center.stats.spread})`);
  assert.ok(rim.stats.center > center.stats.center + 30,
    `Expected rim center (${rim.stats.center}) to rise by >30 C over dead-center (${center.stats.center})`);
  assert.ok(rim.stats.min > 54, `Expected coldest spot at rim > 54 C, got ${rim.stats.min}`);
});

test('chocolate bar with turntable stopped shows four melted peaks ~6.37 cm apart', () => {
  const choc = M.simulateChocolate({ spinning: false, time: 60 });
  assert.equal(choc.peaks.length, 4, `Expected 4 melted stripes, got ${choc.peaks}`);
  assert.ok(Math.abs(choc.peakSpacingCm - M.HALF_GUIDE_WAVELENGTH_CM) < 0.3,
    `Expected peak spacing ~6.37 cm, got ${choc.peakSpacingCm}`);
  assert.ok(choc.stats.center < M.CAVITY.chocMeltTemp, 'Center node should remain unmelted');
  assert.ok(choc.stats.max > 55, 'Antinode stripes should melt cleanly');
});
