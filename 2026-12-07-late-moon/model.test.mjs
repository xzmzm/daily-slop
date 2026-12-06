import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const Model = require('./model.js');

test('Earth-Jupiter distance spans exactly 2 AU from opposition to conjunction', () => {
  const opp = Model.positionsAtPhi(0);
  const conj = Model.positionsAtPhi(180);

  assert.ok(Math.abs(opp.distanceAu - 4.20336) < 1e-4);
  assert.ok(Math.abs(conj.distanceAu - 6.20336) < 1e-4);
  assert.ok(Math.abs(conj.extraDistanceAu - 2.0) < 1e-6);
});

test('Full 2 AU light delay matches modern 16m 38s, Rømer 22m 00s, and instantaneous 0s', () => {
  assert.equal(Model.formatSignedDuration(Model.delayVsOppositionSec(0, 'modern')), '0 s');
  assert.equal(Model.formatSignedDuration(Model.delayVsOppositionSec(180, 'modern')), '+16m 38s');
  assert.equal(Model.formatSignedDuration(Model.delayVsOppositionSec(180, 'romer')), '+22m 00s');
  assert.equal(Model.delayVsOppositionSec(180, 'infinite'), 0);
});

test('9 November 1676 (phi = 96 deg) is ~10 minutes late and shows Eastern Emersion D', () => {
  const snap = Model.snapshot(96, 'modern', 0);
  assert.equal(snap.vis.kind, 'emersion');
  assert.equal(snap.vis.code, 'D');
  assert.equal(Model.formatSignedDuration(snap.delaySec), '+9m 57s');
  assert.equal(Model.formatClockTime(snap.eye.predictedEventClockSec), '17:25:45');
  assert.equal(Model.formatClockTime(snap.eye.observedEventClockSec), '17:35:42');

  // At the timetable prediction (watchMin = 0), observed Io is still hidden in Jupiter's shadow!
  assert.equal(snap.eye.observedIo.inShadow, true);
  assert.equal(snap.eye.observedIo.sunlit, false);

  // One minute after the delayed arrival (watchMin = 11), observed Io has popped into sunlight!
  const emerged = Model.eyepieceState(96, 'modern', 11);
  assert.equal(emerged.observedIo.sunlit, true);
});

test('Receding arc stretches single Io orbits while approaching arc shrinks them symmetrically', () => {
  const rec = Model.perOrbitDriftSec(79, 'modern');
  const app = Model.perOrbitDriftSec(360 - 79, 'modern');

  assert.ok(rec > 13.5 && rec < 14.2, `Expected ~+13.9 s/orbit, got ${rec}`);
  assert.ok(app < -13.5 && app > -14.2, `Expected ~-13.9 s/orbit, got ${app}`);

  const visMorning = Model.shadowVisibility(264);
  assert.equal(visMorning.kind, 'immersion');
  assert.equal(visMorning.code, 'C');
});

test('Rømer 1676 mode yields ~10m 22s lag from August baseline F (38 deg) to 9 Nov G (96 deg)', () => {
  const augLag = Model.delayVsOppositionSec(38, 'romer');
  const novLag = Model.delayVsOppositionSec(96, 'romer');
  const deltaAugToNov = novLag - augLag;
  assert.equal(Model.formatSignedDuration(deltaAugToNov), '+10m 22s');
});
