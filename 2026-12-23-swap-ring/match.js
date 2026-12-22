'use strict';
// Matching rules and the exact solver. No DOM in here.
(root => {
  // A donor can give when the kidney carries no A or B marker the patient lacks.
  const MARKS = {O: '', A: 'A', B: 'B', AB: 'AB'};
  const bloodOk = (donor, patient) => [...MARKS[donor]].every(m => MARKS[patient].includes(m));
  // Donor of pair i to the patient of pair j. `block` lists donors j has antibodies against.
  const canGive = (pairs, i, j) =>
    i !== j && bloodOk(pairs[i].d, pairs[j].p) && !pairs[j].block.includes(i);
  // The stranger in this app always has type O, so blood type never rules them out.
  const strangerCanGive = (pairs, j) => !pairs[j].block.includes('S');

  const popcount = m => { let n = 0; for (; m; m &= m - 1) n++; return n; };

  // Every ring of at most `limit` pairs, listed once, starting at its lowest index.
  function rings(pairs, limit) {
    const out = [];
    const grow = path => {
      const last = path[path.length - 1];
      if (path.length > 1 && canGive(pairs, last, path[0])) out.push([...path]);
      if (path.length === limit) return;
      for (let j = path[0] + 1; j < pairs.length; j++)
        if (!path.includes(j) && canGive(pairs, last, j)) grow([...path, j]);
    };
    pairs.forEach((_, i) => grow([i]));
    return out;
  }

  // The most patients any plan can reach. Rings may not share a pair, so walk
  // over subsets of pairs; the stranger may also start one open chain of any length.
  function best(pairs, limit, stranger) {
    const n = pairs.length, full = (1 << n) - 1;
    const byLowest = pairs.map(() => []);
    for (const r of rings(pairs, limit))
      byLowest[r[0]].push({r, mask: r.reduce((m, i) => m | 1 << i, 0)});
    const value = new Int8Array(full + 1), pick = new Array(full + 1).fill(null);
    for (let mask = 1; mask <= full; mask++) {
      const low = 31 - Math.clz32(mask & -mask);
      value[mask] = value[mask & mask - 1];
      for (const c of byLowest[low]) {
        if ((c.mask & mask) !== c.mask) continue;
        const v = popcount(c.mask) + value[mask ^ c.mask];
        if (v > value[mask]) { value[mask] = v; pick[mask] = c; }
      }
    }
    const unpack = mask => {
      const plan = [];
      while (mask) {
        const c = pick[mask];
        if (c) { plan.push(c.r); mask ^= c.mask; } else mask &= mask - 1;
      }
      return plan;
    };
    let top = {count: value[full], rings: unpack(full), chain: []};
    if (!stranger) return top;
    // from[mask][last] = the pair before `last` in a chain that uses exactly `mask`.
    const from = Array.from({length: full + 1}, () => null);
    pairs.forEach((_, j) => { if (strangerCanGive(pairs, j)) (from[1 << j] = [])[j] = -1; });
    for (let mask = 1; mask <= full; mask++) {
      if (!from[mask]) continue;
      const total = popcount(mask) + value[full ^ mask];
      if (total > top.count) {
        const chain = [];
        let m = mask, last = Number(Object.keys(from[mask])[0]);
        while (last !== -1) { chain.unshift(last); const prev = from[m][last]; m ^= 1 << last; last = prev; }
        top = {count: total, rings: unpack(full ^ mask), chain};
      }
      for (const last of Object.keys(from[mask]).map(Number))
        for (let j = 0; j < n; j++) {
          if (mask & 1 << j || !canGive(pairs, last, j)) continue;
          const next = mask | 1 << j;
          from[next] ??= [];
          if (from[next][j] === undefined) from[next][j] = last;
        }
    }
    return top;
  }

  // A random pool: approximate US blood-type shares, and only pairs who can't
  // simply donate to each other, since those never need to join.
  function draw(n, rnd) {
    const type = () => { const u = rnd(); return u < .45 ? 'O' : u < .85 ? 'A' : u < .96 ? 'B' : 'AB'; };
    const pairs = [];
    while (pairs.length < n) {
      const p = type(), d = type(), sensitised = rnd() < .3;
      const clash = rnd() < (sensitised ? .6 : .08);
      if (bloodOk(d, p) && !clash) continue;
      pairs.push({p, d, sensitised, block: clash ? [pairs.length] : []});
    }
    pairs.forEach((q, j) => {
      for (let i = 0; i < n; i++) if (i !== j && rnd() < (q.sensitised ? .6 : .08)) q.block.push(i);
      if (rnd() < (q.sensitised ? .6 : .08)) q.block.push('S');
    });
    return pairs.map(({p, d, block}) => ({p, d, block}));
  }

  const lib = {bloodOk, canGive, strangerCanGive, rings, best, draw};
  if (typeof module === 'object') module.exports = lib; else root.match = lib;
})(globalThis);
