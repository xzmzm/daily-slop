import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const Model = require('./model.js');

test('Chebyshev 1878 ratios (1 : 2 : 2.5 : 2.5) touch y = 4.0000 a at 90°, 180°, and 270°', () => {
  const params = { d: 2.0, L: 2.5, ext: 1.0, mounting: 'stirrup', pair: true };
  const p0 = Model.solveLeg(0, params);
  const p90 = Model.solveLeg(90, params);
  const p180 = Model.solveLeg(180, params);
  const p270 = Model.solveLeg(270, params);

  // At 0 deg, arch peak is 2*sqrt(6) ≈ 4.898979 a
  assert.ok(Math.abs(p0.P.y - 2 * Math.sqrt(6)) < 1e-6);

  // Three exact equioscillation baseline touches at y = 4.0000 a across a 4.0000 a horizontal chord
  assert.ok(Math.abs(p90.P.y - 4.0) < 1e-6);
  assert.ok(Math.abs(p180.P.y - 4.0) < 1e-6);
  assert.ok(Math.abs(p270.P.y - 4.0) < 1e-6);
  assert.ok(Math.abs(p90.P.x - 4.0) < 1e-6);
  assert.ok(Math.abs(p180.P.x - 2.0) < 1e-6);
  assert.ok(Math.abs(p270.P.x - 0.0) < 1e-6);
});

test('1878 Paris stirrup walker keeps 2-phase carriage bounce under 1.0 mm with >60% flat duty', () => {
  const analysis = Model.analyzeMechanism({ d: 2.0, L: 2.5, ext: 1.0, mounting: 'stirrup', pair: true });

  assert.equal(analysis.rotatable, true);
  assert.equal(analysis.isEquioscillating, true);
  assert.ok(analysis.bounceMm > 0.95 && analysis.bounceMm < 1.0, `Expected ~0.98 mm bounce, got ${analysis.bounceMm}`);
  assert.ok(analysis.dutyPct > 60 && analysis.dutyPct < 62, `Expected ~60.8% duty, got ${analysis.dutyPct}`);
  assert.ok(analysis.handoffOverlapDeg > 38 && analysis.handoffOverlapDeg < 40, `Expected ~39° overlap, got ${analysis.handoffOverlapDeg}`);
  assert.ok(Math.abs(analysis.liftMm - (2 * Math.sqrt(6) - 4) * 100) < 0.05);
});

test('Naive direct downward mounting inverts the arch into the floor (~89.9 mm carriage bounce)', () => {
  const direct = Model.analyzeMechanism({ d: 2.0, L: 2.5, ext: 1.0, mounting: 'direct', pair: true });

  assert.equal(direct.rotatable, true);
  assert.equal(direct.isEquioscillating, false);
  assert.ok(Math.abs(direct.bounceMm - 89.9) < 0.2, `Expected ~89.9 mm pogo bounce, got ${direct.bounceMm}`);
  assert.equal(direct.handoffOverlapDeg, 0);
});

test('Detuning pivot span d or extension ratio destroys flatness and handoff overlap', () => {
  const wide = Model.analyzeMechanism({ d: 2.4, L: 2.5, ext: 1.0, mounting: 'stirrup', pair: true });
  const shortToe = Model.analyzeMechanism({ d: 2.0, L: 2.5, ext: 0.65, mounting: 'stirrup', pair: true });

  assert.ok(wide.bounceMm > 27 && wide.bounceMm < 28.5);
  assert.equal(wide.handoffOverlapDeg, 0);
  assert.ok(shortToe.bounceMm > 28.5 && shortToe.bounceMm < 30);
  assert.equal(shortToe.handoffOverlapDeg, 0);
});

test('Non-Grashof geometry (d + r > 2L) detects dead-center toggle lockup angle accurately', () => {
  const jam = Model.analyzeMechanism({ d: 2.35, L: 1.6, ext: 1.0, mounting: 'stirrup', pair: true });

  assert.equal(jam.rotatable, false);
  assert.ok(jam.limitDeg > 142.0 && jam.limitDeg < 142.6, `Expected ~142.3° lockup, got ${jam.limitDeg}`);
  assert.ok(jam.deadZoneDeg > 74.8 && jam.deadZoneDeg < 76.0);

  // Snapshot at 180° clamps cleanly onto the taut mechanical stop
  const snap = Model.snapshot(180, { d: 2.35, L: 1.6, ext: 1.0, mounting: 'stirrup', pair: true });
  assert.equal(snap.clampedToStop, true);
  assert.equal(snap.phaseState, 'jammed');
  assert.ok(snap.legA.tautRatio > 0.999);
});
