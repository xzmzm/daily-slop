'use strict';

const dice = {
  A: [0, 0, 4, 4, 4, 4],
  B: [3, 3, 3, 3, 3, 3],
  C: [2, 2, 2, 2, 6, 6],
  D: [1, 1, 1, 5, 5, 5],
};

function sum(values) {
  return values.reduce((total, value) => total + value, 0);
}

function totals(die, count) {
  const faces = dice[die];
  return count === 1 ? faces : faces.flatMap(first => faces.map(second => first + second));
}

function outcome(margin) {
  return margin > 0 ? 'left' : margin < 0 ? 'right' : 'tie';
}

function compare(left, right, count) {
  const margins = new Map();
  const wins = { left: 0, tie: 0, right: 0 };
  const leftTotals = totals(left, count);
  const rightTotals = totals(right, count);
  for (const a of leftTotals) {
    for (const b of rightTotals) {
      const margin = a - b;
      wins[outcome(margin)]++;
      margins.set(margin, (margins.get(margin) ?? 0) + 1);
    }
  }
  return {
    wins,
    total: leftTotals.length * rightTotals.length,
    margins: [...margins].sort(([a], [b]) => a - b),
  };
}

function roll(die, count) {
  const faces = dice[die];
  return Array.from({ length: count }, () => faces[Math.floor(Math.random() * faces.length)]);
}

if (typeof module !== 'undefined') module.exports = { dice, sum, outcome, compare, roll };
