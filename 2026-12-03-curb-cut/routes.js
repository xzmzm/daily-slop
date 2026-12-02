'use strict';

const Westbank = (() => {
  const columns = [110, 330, 560, 790];
  const rows = [116, 280, 468];
  const junctions = rows.flatMap(y => columns.map(x => ({ x, y })));
  const barriers = new Map([
    ['0-1', 'gate'], ['4-5', 'curb'], ['6-7', 'steps'],
  ]);
  const streets = [];
  function connect(from, to) {
    const a = junctions[from];
    const b = junctions[to];
    streets.push({
      from, to,
      meters: Math.abs(a.x - b.x) + Math.abs(a.y - b.y),
      barrier: barriers.get(from + '-' + to),
    });
  }
  for (let row = 0; row < rows.length; row++) {
    for (let col = 0; col < columns.length; col++) {
      const index = row * columns.length + col;
      if (col < columns.length - 1) connect(index, index + 1);
      if (row < rows.length - 1) connect(index, index + columns.length);
    }
  }

  function shortestRoute(upgrades, start = 4, end = 7) {
    const distances = junctions.map(() => Infinity);
    const previous = junctions.map(() => null);
    const remaining = new Set(junctions.keys());
    distances[start] = 0;
    while (remaining.size) {
      const current = [...remaining].reduce((a, b) => distances[a] <= distances[b] ? a : b);
      if (distances[current] === Infinity) return null;
      if (current === end) break;
      remaining.delete(current);
      for (const { from, to, meters, barrier } of streets) {
        const neighbor = from === current ? to : to === current ? from : null;
        if (!remaining.has(neighbor) || (barrier && !upgrades.has(barrier))) continue;
        const next = distances[current] + meters;
        if (next < distances[neighbor]) {
          distances[neighbor] = next;
          previous[neighbor] = current;
        }
      }
    }
    const path = [];
    for (let node = end; node !== null; node = previous[node]) path.unshift(node);
    return { path, meters: distances[end] };
  }

  return { junctions, streets, shortestRoute };
})();

if (typeof module !== 'undefined') module.exports = Westbank;
