'use strict';

// Final fleet places are published results. Comparing just two times can't recover them.
const comanche = {id: 'comanche', name: 'Comanche', elapsed: 53*3600 + 3*60 + 36, rating: 2.040, line: 1, irc: 53};
const river = {id: 'river', name: 'Min River', elapsed: 95*3600 + 38*60 + 26, rating: 1.024, line: 41, irc: 1};
const change = boat => boat.elapsed * (boat.rating - 1);
const tie = (river.elapsed - comanche.elapsed) / (change(comanche) - change(river));
const byId = id => document.getElementById(id);
const fleet = document.querySelector('.fleet');
const slider = byId('weight');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const narrow = matchMedia('(max-width: 600px)');
const tablet = matchMedia('(max-width: 820px)');
let weight = 0;
let tween = null;
document.querySelector('.slider').style.setProperty('--tie', tie * 100 + '%');

function time(seconds) {
  return [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60]
    .map(x => String(x).padStart(2, '0')).join(':');
}

function score(boat, fraction) {
  const factor = 1 + fraction * (boat.rating - 1);
  return {factor, seconds: Math.round(boat.elapsed * factor)};
}

function row(boat, result, leads) {
  const tr = byId(boat.id);
  const place = weight === 0 ? boat.line : weight === 1 ? boat.irc : null;
  tr.querySelector('.factor').textContent = '×' + result.factor.toFixed(place ? 3 : 4);
  tr.querySelector('.time').textContent = time(result.seconds);
  tr.querySelector('.rank').textContent = place ? place + (place === 53 ? 'rd' : 'st') : '—';
  tr.classList.toggle('winner', leads);
}

function arrange(margin) {
  // Compress a 42-hour lead and expand a close finish. Only the order and the
  // crossing of the bows carry numerical meaning, never the distance in pixels.
  const small = narrow.matches;
  const centre = small ? 73 : tablet.matches ? 77 : 74.5;
  const lead = margin / (margin > 0 ? river.elapsed - comanche.elapsed
    : score(comanche, 1).seconds - score(river, 1).seconds);
  const gap = Math.sign(lead) * Math.abs(lead) ** .82;
  const maxi = centre + gap * (small ? 20 : tablet.matches ? 7 : 9.5);
  const jpk = centre - gap * (gap > 0 ? centre - (small ? 39 : 45) : (small ? 24 : 18));
  fleet.style.setProperty('--maxi-x', maxi + '%');
  fleet.style.setProperty('--jpk-x', jpk + '%');
  fleet.style.setProperty('--tie-x', centre + '%');
  fleet.classList.toggle('tied', margin === 0);
}

function render(value) {
  weight = value;
  const a = score(comanche, weight);
  const b = score(river, weight);
  const margin = b.seconds - a.seconds;
  const winner = margin > 0 ? comanche : river;
  const loser = margin > 0 ? river : comanche;
  const pct = weight === tie ? (tie * 100).toFixed(2) : +(weight * 100).toFixed(1);
  slider.value = Math.round(weight * 1000);
  slider.setAttribute('aria-valuetext', pct + '% of handicap applied');
  slider.parentNode.style.setProperty('--progress', weight * 100 + '%');
  byId('amount').textContent = pct + '%';
  byId('clock').textContent = weight === 0 ? 'Elapsed time' : weight === 1 ? 'Corrected' : 'What if?';
  byId('line').setAttribute('aria-pressed', weight === 0);
  byId('irc').setAttribute('aria-pressed', weight === 1);
  byId('tie').setAttribute('aria-pressed', margin === 0);
  row(comanche, a, margin > 0);
  row(river, b, margin < 0);
  arrange(margin);
  const gap = time(Math.abs(margin));
  const lead = '<b>' + winner.name + '</b>';
  const story = !margin ? '<b>Dead heat.</b> Both clocks read ' + time(a.seconds) + '.'
    : weight === 0 ? lead + ' finished ' + gap + ' ahead of Min River.'
    : weight === 1 ? lead + ' beat Comanche by ' + gap + ' on corrected time.'
    : lead + ' would lead ' + loser.name + ' by ' + gap + '.';
  byId('story').innerHTML = story;
  if (!tween) byId('announcement').textContent = byId('story').textContent;
}

// Use frame timestamps so interrupted transitions start at the visible score.
function select(target) {
  if (reduced.matches || weight === target) {
    tween = null;
    render(target);
  } else {
    tween = {from: weight, target, start: null, duration: 650 + 1550 * Math.abs(weight - target)};
  }
}

function frame(now) {
  if (tween) {
    tween.start ??= now;
    const t = Math.min(1, (now - tween.start) / tween.duration);
    const {from, target} = tween;
    if (t === 1) tween = null;
    render(t === 1 ? target : from + (target - from) * t*t*(3 - 2*t));
  }
  harbour.animate(now, reduced.matches);
  if (tween || !reduced.matches) requestAnimationFrame(frame);
}

byId('line').onclick = () => select(0);
byId('irc').onclick = () => select(1);
byId('tie').onclick = () => select(tie);
slider.oninput = () => {
  tween = null;
  const fraction = Number(slider.value) / 1000;
  render(fraction === Math.round(tie * 1000) / 1000 ? tie : fraction);
};
const guide = document.querySelector('dialog');
byId('guide').onclick = () => guide.showModal();
guide.addEventListener('click', event => {
  const r = guide.getBoundingClientRect();
  if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom)
    guide.close();
});
for (const query of [narrow, tablet]) query.addEventListener('change', () => render(weight));
reduced.addEventListener('change', () => {
  if (reduced.matches && tween) select(tween.target);
  if (!reduced.matches) requestAnimationFrame(frame);
});
render(0);
requestAnimationFrame(frame);
