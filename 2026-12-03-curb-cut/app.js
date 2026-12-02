'use strict';

const { junctions, streets, shortestRoute } = Westbank;
const canvas = document.querySelector('#map');
const ctx = canvas.getContext('2d');
const controls = [...document.querySelectorAll('input[type="checkbox"]')];
const reset = document.querySelector('#reset');
const direct = shortestRoute(new Set(['curb', 'steps'])).meters;
const blue = '#2146d0';
const ink = '#172b2b';
const number = new Intl.NumberFormat('en');

function line(points, width, color, dash = []) {
  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  for (const { x, y } of points.slice(1)) ctx.lineTo(x, y);
  ctx.lineWidth = width;
  ctx.strokeStyle = color;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.setLineDash(dash);
  ctx.stroke();
  ctx.setLineDash([]);
}

function text(value, x, y, font, color, align = 'center') {
  ctx.font = font;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(value, x, y);
}

function dot(x, y, radius, color) {
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
}

function block(x, y, w, h, name, park = false) {
  ctx.fillStyle = park ? '#d1dec7' : '#e2d9c5';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = park ? '#adbba1' : '#cfc2aa';
  ctx.lineWidth = 1;
  ctx.strokeRect(x + .5, y + .5, w - 1, h - 1);
  if (park) {
    for (const [u, v] of [[.1, .26], [.2, .20], [.14, .7], [.85, .25], [.9, .64], [.78, .78]]) {
      dot(x + w * u, y + h * v, 7, '#a7b99a');
      dot(x + w * u - 1, y + h * v - 2, 4, '#8ea787');
    }
  } else {
    ctx.fillStyle = '#d4c8b0';
    for (let left = x + 11; left + 21 < x + w; left += 36) {
      ctx.fillRect(left, y + 10, 20, 19);
      ctx.fillRect(left + 5, y + h - 27, 19, 16);
    }
  }
  text(name, x + w / 2, y + h / 2, '600 14px system-ui', '#4b5b54');
}

function marker(x, y, label, symbol, color, offset) {
  dot(x, y, 14, '#fffcf4');
  dot(x, y, 11, color);
  text(symbol, x, y + .5, '750 16px system-ui', 'white');
  ctx.font = '700 15px system-ui';
  const width = ctx.measureText(label).width + 16;
  ctx.fillStyle = '#fffcf4';
  ctx.fillRect(x - width / 2, y + offset - 11, width, 22);
  text(label, x, y + offset, '700 15px system-ui', color);
}

function draw(route, upgrades) {
  const pixelRatio = Math.max(1, window.devicePixelRatio);
  const width = Math.max(900, canvas.clientWidth) * pixelRatio;
  canvas.width = Math.round(width);
  canvas.height = Math.round(width * 522 / 900);
  ctx.setTransform(canvas.width / 900, 0, 0, canvas.height / 522, 0, 0);
  ctx.fillStyle = '#ebe7d8';
  ctx.fillRect(0, 0, 900, 522);

  block(134, 142, 172, 111, 'Wren Garden', true);
  block(354, 142, 182, 111, 'Market Hall');
  block(584, 142, 182, 111, 'Library Square', true);
  block(134, 307, 172, 134, 'Station Yard');
  block(354, 307, 182, 134, 'School Grounds', true);
  block(584, 307, 182, 134, 'Old Foundry');
  for (const { from, to } of streets) line([junctions[from], junctions[to]], 34, '#c9c0ad');
  for (const { from, to } of streets) line([junctions[from], junctions[to]], 30, '#fffcf4');
  for (const { from, to } of streets) line([junctions[from], junctions[to]], 1, '#d4ccbb', [4, 7]);

  text('WREN STREET', 449, 87, '700 14px ui-monospace, monospace', ink);
  text('MARKET STREET', 449, 254, '700 14px ui-monospace, monospace', ink);
  text('FOUNDRY LANE', 449, 494, '700 14px ui-monospace, monospace', ink);
  text('↑ N', 826, 84, '700 16px ui-monospace, monospace', ink);
  line([{ x: 64, y: 47 }, { x: 164, y: 47 }], 2, ink);
  line([{ x: 64, y: 42 }, { x: 64, y: 52 }], 2, ink);
  line([{ x: 164, y: 42 }, { x: 164, y: 52 }], 2, ink);
  text('100 m', 114, 32, '500 15px ui-monospace, monospace', ink);

  const points = route.path.map(index => junctions[index]);
  line(points, 14, '#fffcf4');
  line(points, 8, blue);

  for (const { from, to, barrier } of streets) {
    if (!barrier || upgrades.has(barrier)) continue;
    const x = (junctions[from].x + junctions[to].x) / 2;
    const y = junctions[from].y;
    if (barrier === 'gate') marker(x, y, 'Closed gate', '!', '#4b5b54', -29);
    if (barrier === 'curb') marker(x, y, 'High curb', '×', '#9d3a26', -27);
    if (barrier === 'steps') marker(x, y, 'Steps', '×', '#9d3a26', -27);
  }
  marker(110, 280, 'Station', 'S', blue, -29);
  marker(790, 280, 'Library', 'L', blue, -29);
}

function update() {
  const upgrades = new Set(controls.filter(control => control.checked).map(control => control.id));
  const route = shortestRoute(upgrades);
  const extra = route.meters - direct;
  const via = route.path.some(index => index >= 8) ? 'Foundry Lane'
    : route.path.some(index => index < 4) ? 'Wren Street' : 'Market Street';
  document.querySelector('#distance').textContent = number.format(route.meters);
  document.querySelector('#comparison').textContent = extra
    ? number.format(extra) + ' m longer than the direct route' : 'Direct route is now step-free';
  document.querySelector('#directions').textContent = 'Via ' + via;
  reset.disabled = upgrades.size === 0;
  draw(route, upgrades);
}

controls.forEach(control => control.addEventListener('change', update));
reset.addEventListener('click', () => {
  controls.forEach(control => { control.checked = false; });
  update();
  controls[0].focus();
});
window.addEventListener('resize', update);
update();
