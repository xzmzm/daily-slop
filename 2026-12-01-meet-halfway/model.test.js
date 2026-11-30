// Run with: node model.test.js
const assert = require('node:assert');
const M = require('./model.js');
const base = { layout: 'wall', sight: 250, gyros: 0, gradient: 0.01 };
const quiet = (o) => M.dig({ ...base, noise: false, ...o }, 1);
const near = (a, b, tol, m) => assert(Math.abs(a - b) <= tol, `${m}: ${a} vs ${b}`);

// One wall, no noise: the tunnel follows the light, kL^2/2 on each side.
const k = M.N_PER_K * 0.01;
const expected = k * (M.ENGLAND ** 2 + M.FRANCE ** 2) / 2;
near(quiet().gap, expected, 0.01 * expected, 'kL^2/2');
// Sight length makes no difference to that.
for (const sight of [100, 400]) near(quiet({ sight }).gap, expected, 0.02 * expected, 'sight length');
// Uniform air and perfect instruments meet exactly.
assert.strictEqual(quiet({ gradient: 0 }).gap, 0);
// Zigzag leaves only what the unequal walls leave.
near(quiet({ layout: 'zigzag' }).gap, expected * 0.075, 0.03, 'zigzag');
near(quiet({ layout: 'centre' }).gap, expected * 0.075, 0.01, 'centre');
// Gyro checks cut the drift to about 1/(G+1).
near(quiet({ gyros: 4 }).gap, expected / 5, 0.05 * expected, 'gyro');
// Short and long sights are both noisier than ~280 m.
const med = (o) => M.many({ ...base, layout: 'zigzag', ...o }).median;
assert(med({ sight: 100 }) > med({ sight: 280 }) && med({ sight: 400 }) > med({ sight: 280 }));
// Same seed, same tunnel.
assert.strictEqual(M.dig(base, 9).gap, M.dig(base, 9).gap);
console.log('model ok');
if (process.argv[2]) for (const layout of ['wall', 'zigzag', 'centre']) for (const gyros of [0, 2, 4, 8]) {
  const p = { ...base, layout, gyros }, m = M.many(p);
  console.log(layout, gyros, 'median', m.median.toFixed(2), 'good', m.good.toFixed(2), 'hours', M.dig(p, 1).hours, 'gaps', [1,2,3,1990].map(s => M.dig(p, s).gap.toFixed(2)).join(' '));
}
