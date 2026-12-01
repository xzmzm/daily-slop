(() => {
  'use strict';

  const {width, height, scale, palettes} = Harbour;
  const plate = Harbour.makePlate();
  const get = id => document.getElementById(id);
  const canvas = get('painting'), lens = get('lens'), target = get('target');
  const source = canvas.getContext('2d', {willReadFrequently: true});
  const detail = get('detail'), inks = get('inks'), average = get('average');
  const lightButtons = [...document.querySelectorAll('[data-light]')];
  const powerButtons = [...document.querySelectorAll('[data-power]')];
  const anchors = {
    sun: [375, 163], sail: [220, 420], tower: [924, 284], water: [404, 465],
  };
  let light = 'dusk', power = 8, point = anchors.water.slice();
  let centre = point, radius = 1, frame = 0;
  const linear = Array.from({length: 256}, (_, i) => {
    const n = i / 255;
    return n <= .04045 ? n / 12.92 : ((n + .055) / 1.055) ** 2.4;
  });
  function hexChannel(n) {
    const srgb = n <= .0031308 ? 12.92 * n : 1.055 * n ** (1 / 2.4) - .055;
    return Math.round(srgb * 255).toString(16).padStart(2, '0');
  }

  function averageDisc(x, y, r) {
    const left = Math.floor(x - r), top = Math.floor(y - r);
    const w = Math.ceil(x + r) - left, h = Math.ceil(y + r) - top;
    const pixels = source.getImageData(left, top, w, h).data;
    const sums = [0, 0, 0];
    let count = 0;
    for (let row = 0; row < h; row++) {
      for (let col = 0; col < w; col++) {
        if ((left + col + .5 - x) ** 2 + (top + row + .5 - y) ** 2 > r * r) continue;
        const i = 4 * (row * w + col);
        for (let ch = 0; ch < 3; ch++) sums[ch] += linear[pixels[i + ch]];
        count++;
      }
    }
    return '#' + sums.map(sum => hexChannel(sum / count)).join('').toUpperCase();
  }

  function showSample() {
    const displayScale = canvas.getBoundingClientRect().width / width;
    const lensWidth = lens.getBoundingClientRect().width - 2 * parseFloat(getComputedStyle(lens).borderLeftWidth);
    radius = Math.min(lensWidth / displayScale / power / 2, height / 2);
    const x = Math.max(radius, Math.min(width - radius, point[0]));
    const y = Math.max(radius, Math.min(height - radius, point[1]));
    centre = [x, y];
    const pigments = plate.inspect(lens, light, x, y, radius);

    target.style.left = (100 * x / width) + '%';
    target.style.top = (100 * y / height) + '%';
    target.style.width = (100 * 2 * radius / width) + '%';
    target.style.height = (100 * 2 * radius / height) + '%';

    if (detail.value === 'free') detail.options[0].textContent = plate.label(x, y);
    const palette = palettes[light];
    inks.replaceChildren(...pigments.map(({ink}) => {
      const item = document.createElement('li'), chip = document.createElement('span');
      const [name, colour] = palette[ink];
      chip.className = 'ink-chip';
      chip.style.setProperty('--chip', colour);
      item.append(chip, name);
      return item;
    }));
    const result = averageDisc(x * scale, y * scale, radius * scale);
    average.textContent = result;
    average.style.setProperty('--chip', result);
    lens.setAttribute('aria-label', detail.selectedOptions[0].textContent + ' at ' + power + ' times magnification');
    frame = 0;
  }
  function queueSample() {
    if (!frame) frame = requestAnimationFrame(showSample);
  }
  function announce() {
    get('sample-status').textContent = detail.selectedOptions[0].textContent + ', ' + light + ', '
      + power + ' times. ' + Array.from(inks.children, li => li.textContent).join(', ')
      + '. Sample average ' + average.textContent + '.';
  }
  function changeLight(next) {
    light = next;
    plate.paint(canvas, light);
    get('print-title').textContent = 'Outer harbour, ' + light;
    lightButtons.forEach(b => b.setAttribute('aria-pressed', b.dataset.light === light));
    showSample();
  }
  lightButtons.forEach(button => button.addEventListener('click', () => {
    if (light !== button.dataset.light) changeLight(button.dataset.light);
    announce();
  }));
  powerButtons.forEach(button => button.addEventListener('click', () => {
    power = Number(button.dataset.power);
    powerButtons.forEach(b => b.setAttribute('aria-pressed', Number(b.dataset.power) === power));
    showSample();
    announce();
  }));
  detail.addEventListener('change', () => {
    point = anchors[detail.value].slice();
    showSample();
    announce();
  });

  function pick(event) {
    const box = canvas.getBoundingClientRect();
    point = [(event.clientX - box.left) / box.width * width, (event.clientY - box.top) / box.height * height];
    detail.value = 'free';
    queueSample();
  }
  canvas.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0) return;
    canvas.setPointerCapture(event.pointerId);
    pick(event);
  });
  canvas.addEventListener('pointermove', event => {
    if (canvas.hasPointerCapture(event.pointerId)) pick(event);
  });
  canvas.addEventListener('pointerup', event => {
    if (!canvas.hasPointerCapture(event.pointerId)) return;
    canvas.releasePointerCapture(event.pointerId);
    pick(event);
    requestAnimationFrame(announce);
  });
  const directions = {ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1]};
  canvas.addEventListener('keydown', event => {
    const move = directions[event.key];
    if (!move) return;
    event.preventDefault();
    const step = event.shiftKey ? 24 : 3;
    point = [centre[0] + move[0] * step, centre[1] + move[1] * step];
    detail.value = 'free';
    showSample();
    announce();
  });

  get('save').addEventListener('click', () => {
    const filename = 'dot-harbour-' + light + '.png';
    canvas.toBlob(blob => {
      if (!blob) { get('save-status').textContent = 'The print could not be saved.'; return; }
      const link = document.createElement('a'), url = URL.createObjectURL(blob);
      link.href = url;
      link.download = filename;
      document.body.append(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 30000);
      get('save-status').textContent = filename + ' is ready to download.';
    }, 'image/png');
  });
  const notes = get('notes');
  get('open-notes').addEventListener('click', () => notes.showModal());
  get('close-notes').addEventListener('click', () => notes.close());
  notes.addEventListener('click', event => {
    const box = notes.getBoundingClientRect();
    if (event.target === notes && (event.clientX < box.left || event.clientX > box.right ||
      event.clientY < box.top || event.clientY > box.bottom)) notes.close();
  });

  changeLight(light);
  const sizeObserver = new ResizeObserver(queueSample);
  sizeObserver.observe(canvas);
  sizeObserver.observe(lens);
})();
