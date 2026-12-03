'use strict';

const $ = id => document.getElementById(id);
const sides = ['left', 'right'];
const outcomes = ['left', 'tie', 'right'];
const selects = sides.map(side => $(side));
const pairButtons = [...document.querySelectorAll('[data-pair]')];
const formatter = new Intl.NumberFormat('en', { maximumFractionDigits: 1 });
const percent = (value, total) => `${formatter.format(100 * value / total)}%`;
const pipLayouts = [[], [5], [1, 9], [1, 5, 9], [1, 3, 7, 9], [1, 3, 5, 7, 9], [1, 3, 4, 6, 7, 9]];
let currentPair = ['A', 'B'];
let observed;

function count() {
  return Number(document.querySelector('input[name="count"]:checked').value);
}

function make(tag, className, content = '') {
  const element = document.createElement(tag);
  element.className = className;
  element.textContent = content;
  return element;
}

function dieTile(value) {
  const tile = make('span', 'die');
  if (value === undefined) {
    tile.classList.add('unrolled');
    return tile;
  }
  if (value === 0) tile.append(make('span', 'zero', '0'));
  for (const position of pipLayouts[value]) {
    const pip = make('i', 'pip');
    pip.style.gridArea = `${Math.ceil(position / 3)} / ${(position - 1) % 3 + 1}`;
    tile.append(pip);
  }
  return tile;
}

function showRolls(side, values) {
  const result = $(`${side}-roll`);
  result.replaceChildren(...values.map(dieTile));
  if (values.length > 1 && values[0] !== undefined) result.append(make('span', 'roll-total', `= ${sum(values)}`));
}

function showExact() {
  const [left, right] = currentPair;
  const { wins, total, margins } = compare(left, right, count());
  $('total').textContent = `${total.toLocaleString('en')} equally likely outcomes`;
  if (wins.left === wins.right) {
    $('verdict').textContent = 'Even matchup';
    $('verdict').dataset.winner = 'tie';
  } else {
    const winner = wins.left > wins.right ? 'left' : 'right';
    $('verdict').textContent = `Die ${winner === 'left' ? left : right} is favored`;
    $('verdict').dataset.winner = winner;
  }
  $('odds-bar').replaceChildren(...outcomes.map(side => {
    const bar = make('span', side);
    bar.style.flexGrow = wins[side];
    return bar;
  }));
  const labels = { left: `Die ${left} wins`, tie: 'Tie', right: `Die ${right} wins` };
  $('stats').replaceChildren(...outcomes.map(side => {
    const stat = make('div', `stat ${side}`);
    stat.append(make('span', 'stat-label', labels[side]), make('strong', '', percent(wins[side], total)),
      make('span', 'stat-count', `${wins[side].toLocaleString('en')} of ${total.toLocaleString('en')}`));
    return stat;
  }));
  const highest = Math.max(...margins.map(([, frequency]) => frequency));
  $('chart').replaceChildren(...margins.map(([margin, frequency]) => {
    const label = margin > 0 ? `+${margin}` : String(margin).replace('-', '−');
    const column = make('div', `column ${outcome(margin)}`);
    const tip = `${label} points: ${frequency} of ${total.toLocaleString('en')} outcomes`;
    column.setAttribute('role', 'listitem');
    column.setAttribute('aria-label', tip);
    column.title = tip;
    const plot = make('span', 'plot');
    const bar = make('i', 'bar');
    bar.style.height = `${100 * frequency / highest}%`;
    plot.append(bar);
    column.append(plot, make('span', 'tick', label));
    return column;
  }));
}

function showObserved(last) {
  $('reset').disabled = observed.total === 0;
  if (!last) {
    $('observed').textContent = 'No rolls yet.';
    return;
  }
  const margin = sum(last[0]) - sum(last[1]);
  const result = margin === 0 ? 'Tie' : `Die ${currentPair[margin > 0 ? 0 : 1]} won`;
  const scores = last.map(values => values.length === 1 ? sum(values) : `${values.join(' + ')} = ${sum(values)}`);
  const trials = observed.total === 1 ? 'trial' : 'trials';
  $('observed').textContent = `Last: ${scores.join(' vs ')} · ${result}. ${observed.total.toLocaleString('en')} ${trials} · ${observed.left} left wins / ${observed.tie} ties / ${observed.right} right wins.`;
}

function resetObserved() {
  observed = { left: 0, tie: 0, right: 0, total: 0 };
  sides.forEach(side => showRolls(side, Array(count()).fill(undefined)));
  showObserved();
}

function renderMatchup() {
  sides.forEach((side, index) => {
    const die = currentPair[index];
    selects[index].value = die;
    const faces = $(`${side}-faces`);
    faces.setAttribute('aria-label', `Die ${die} faces: ${dice[die].join(', ')}`);
    faces.replaceChildren(...dice[die].map(value => make('span', '', value)));
  });
  for (const button of pairButtons) button.setAttribute('aria-pressed', button.dataset.pair === currentPair.join(''));
  showExact();
  resetObserved();
}

function rollTrials(trials) {
  let last;
  const amount = count();
  for (let index = 0; index < trials; index++) {
    last = currentPair.map(die => roll(die, amount));
    observed[outcome(sum(last[0]) - sum(last[1]))]++;
  }
  observed.total += trials;
  sides.forEach((side, index) => showRolls(side, last[index]));
  showObserved(last);
}

selects.forEach((select, index) => {
  select.append(...Object.keys(dice).map(die => new Option(`Die ${die}`, die)));
  select.addEventListener('change', () => {
    const other = 1 - index;
    if (select.value === currentPair[other]) currentPair[other] = currentPair[index];
    currentPair[index] = select.value;
    renderMatchup();
  });
});
for (const button of pairButtons) button.addEventListener('click', () => {
  if (button.dataset.pair === currentPair.join('')) return;
  currentPair = [...button.dataset.pair];
  renderMatchup();
});
for (const radio of document.querySelectorAll('[name="count"]')) radio.addEventListener('change', renderMatchup);
$('roll-one').addEventListener('click', () => rollTrials(1));
$('roll-batch').addEventListener('click', () => rollTrials(100));
$('reset').addEventListener('click', resetObserved);
renderMatchup();
