'use strict';

const duration = 30;
const decayMinutes = 9;
const storm = document.querySelector('fieldset');
const time = document.querySelector('#time');
const play = document.querySelector('#play');
const minute = document.querySelector('#minute');
const rainTotal = document.querySelector('#rain');
const comparison = document.querySelector('#comparison');
const unit = ' <small>mm</small>';
const profiles = [
  { id: 'loose', initial: 35, floor: 13, pore: 1 },
  { id: 'packed', initial: 14, floor: 4, pore: .43 },
];
const samples = profiles.map(profile => {
  const card = document.querySelector('#' + profile.id);
  return {
    ...profile,
    canvas: card.querySelector('canvas'),
    infiltration: card.querySelector('.infil'),
    runoff: card.querySelector('.runoff'),
    infiltrationBar: card.querySelector('.infil-bar'),
    runoffBar: card.querySelector('.runoff-bar'),
  };
});
let intensity = 24;
let elapsed = duration;
let frame = null;
let startedAt;

function partition(rate, minutes, { initial, floor }) {
  const total = rate * minutes / 60;
  const crossing = rate <= floor
    ? minutes
    : Math.min(minutes, Math.max(0, decayMinutes * Math.log((initial - floor) / (rate - floor))));
  const limited = minutes - crossing;
  const extra = (initial - floor) * decayMinutes
    * Math.exp(-crossing / decayMinutes) * -Math.expm1(-limited / decayMinutes);
  const infiltrated = Math.min(total, (rate * crossing + floor * limited + extra) / 60);
  return { infiltrated, runoff: total - infiltrated };
}

function randomSource() {
  let state = 64012;
  return () => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function draw(sample, infiltrated, runoff) {
  const ctx = sample.canvas.getContext('2d');
  const random = randomSource();
  const surface = 130;
  const ground = ctx.createLinearGradient(0, surface, 0, 340);
  ground.addColorStop(0, '#a17551');
  ground.addColorStop(.55, '#795439');
  ground.addColorStop(1, '#4f3728');

  ctx.fillStyle = '#dce9e1';
  ctx.fillRect(0, 0, 624, surface);
  ctx.strokeStyle = '#c6d8d0';
  ctx.lineWidth = 1;
  for (let y = 18; y < surface; y += 24) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(624, y);
    ctx.stroke();
  }

  ctx.fillStyle = ground;
  ctx.fillRect(0, surface, 624, 210);
  const wetDepth = Math.min(191, infiltrated * 12);
  if (wetDepth > 0) {
    const wet = ctx.createLinearGradient(0, surface, 0, surface + wetDepth);
    wet.addColorStop(0, '#244e48cb');
    wet.addColorStop(1, '#3e6b5988');
    ctx.fillStyle = wet;
    ctx.beginPath();
    ctx.moveTo(0, surface);
    ctx.lineTo(624, surface);
    for (let x = 624; x >= 0; x -= 8) {
      ctx.lineTo(x, surface + wetDepth * (.9 + .1 * Math.sin(x * .065) * Math.cos(x * .015)));
    }
    ctx.closePath();
    ctx.fill();
  }

  for (let i = 0; i < 620; i++) {
    const x = random() * 624;
    const y = surface + 3 + random() * 209;
    const size = 1.1 + random() * 4;
    ctx.fillStyle = i % 5 === 0 ? '#2a2118a0' : i % 2 === 0 ? '#c2a48160' : '#36271d66';
    ctx.beginPath();
    ctx.ellipse(x, y, size * (1.4 - sample.pore * .4), size * sample.pore, (random() - .5) * sample.pore, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = '#423c28';
  ctx.fillRect(0, surface, 624, 3);
  if (elapsed > 0) {
    ctx.strokeStyle = '#4a889d';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < 7 + intensity * .58; i++) {
      const x = random() * 624;
      const y = 8 + (random() * 96 + elapsed * 36) % 101;
      const length = 8 + random() * 12;
      ctx.moveTo(x, y);
      ctx.lineTo(x - 3, Math.min(surface - 5, y + length));
    }
    ctx.stroke();
  }

  if (runoff > .05) {
    const reach = Math.min(590, 85 + runoff * 20);
    ctx.fillStyle = '#c67944';
    ctx.beginPath();
    ctx.moveTo(624 - reach, surface);
    ctx.quadraticCurveTo(624 - reach * .44, surface - Math.min(25, 6 + runoff * 2.5), 624, surface - 4);
    ctx.lineTo(624, surface + 2);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#934221';
    ctx.lineWidth = 3;
    for (let x = 595; x > 624 - reach + 26; x -= 56) {
      ctx.beginPath();
      ctx.moveTo(x - 26, 110);
      ctx.lineTo(x, 110);
      ctx.lineTo(x - 6, 104);
      ctx.moveTo(x, 110);
      ctx.lineTo(x - 6, 116);
      ctx.stroke();
    }
  }
}

function render() {
  const total = intensity * elapsed / 60;
  const roundedTotal = Math.round(total * 10);
  time.value = Math.round(elapsed * 10) / 10;
  time.setAttribute('aria-valuetext', time.value + ' of 30 minutes');
  minute.textContent = Math.floor(elapsed) + ' / 30 min';
  rainTotal.innerHTML = (roundedTotal / 10).toFixed(1) + unit;
  const runs = samples.map(sample => {
    const { infiltrated, runoff } = partition(intensity, elapsed, sample);
    const tenthsIn = Math.round(infiltrated * 10);
    const tenthsOut = roundedTotal - tenthsIn;
    sample.infiltration.innerHTML = (tenthsIn / 10).toFixed(1) + unit;
    sample.runoff.innerHTML = (tenthsOut / 10).toFixed(1) + unit;
    sample.infiltrationBar.style.width = (total ? infiltrated / total * 100 : 0) + '%';
    sample.runoffBar.style.width = (total ? runoff / total * 100 : 0) + '%';
    draw(sample, infiltrated, runoff);
    return tenthsOut;
  });
  const difference = runs[1] - runs[0];
  if (!roundedTotal) comparison.textContent = 'Run the storm or drag the timeline to compare the trays.';
  else if (!difference) comparison.textContent = 'Both trays have the same runoff so far.';
  else comparison.textContent = 'Compacted soil shed ' + (difference / 10).toFixed(1) + ' mm more water.';
}

function updatePlayLabel() {
  play.textContent = frame !== null ? 'Pause storm' : elapsed === duration ? 'Replay storm' : 'Play storm';
}

function stop() {
  if (frame !== null) cancelAnimationFrame(frame);
  frame = null;
  updatePlayLabel();
}

function tick(now) {
  elapsed = Math.min(duration, (now - startedAt) * duration / 6500);
  render();
  if (elapsed < duration) frame = requestAnimationFrame(tick);
  else stop();
}

play.addEventListener('click', () => {
  if (frame !== null) {
    stop();
    return;
  }
  if (elapsed === duration) elapsed = 0;
  startedAt = performance.now() - elapsed * 6500 / duration;
  frame = requestAnimationFrame(tick);
  updatePlayLabel();
});
time.addEventListener('input', () => {
  elapsed = time.valueAsNumber;
  stop();
  render();
});
storm.addEventListener('change', event => {
  intensity = Number(event.target.value);
  elapsed = duration;
  stop();
  render();
});
render();
