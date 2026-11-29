"use strict";

const { CLOUD, WARM_TOP, COLD_TEMP, presets, trace } = AirColumn;
const cases = {
  snow: ["Snow", "✳", "The flake reaches the ground without melting."],
  wet: ["Wet snow", "❋", "The flake partly melts and still holds some ice when it lands."],
  sleet: ["Sleet", "◆", "Meltwater refreezes into an ice pellet before reaching the ground."],
  rain: ["Rain", "◕", "The flake melts completely and lands on a surface above freezing."],
  ice: ["Freezing rain", "◈", "The flake melts completely. The drop stays liquid until it hits the frozen ground."],
};
const warmInput = document.querySelector("#warm");
const depthInput = document.querySelector("#depth");
const results = document.querySelector("#result");
const outcome = document.querySelector("#outcome");
const explanation = document.querySelector("#explanation");
const presetButtons = document.querySelectorAll("[data-preset]");
const canvas = document.querySelector("#column");
const ctx = canvas.getContext("2d");
let warm, depth, phase, frame, fallingHeight;
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
const metres = new Intl.NumberFormat("en");
const temperature = value => `${value > 0 ? "+" : value < 0 ? "−" : ""}${Math.abs(value)} °C`;

function draw() {
  const { width, height } = canvas.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  const pixelWidth = Math.round(width * dpr), pixelHeight = Math.round(height * dpr);
  if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
    canvas.width = pixelWidth;
    canvas.height = pixelHeight;
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const left = width < 430 ? 44 : 63;
  const right = width - (width < 430 ? 12 : 22);
  const compact = width < 430;
  const top = 27;
  const ground = height - 37;
  const x = left + (right - left) * (compact ? .30 : .42);
  const axis = h => ground - h / CLOUD * (ground - top);
  const ink = "#203b4c";
  ctx.fillStyle = "#edf5f7";
  ctx.fillRect(0, 0, width, height);

  const bands = [
    { high: CLOUD, low: WARM_TOP, title: "Cloud layer", temp: -8 },
    { high: WARM_TOP, low: depth, title: warm > 0 ? "Warm layer" : "Middle layer", temp: warm },
    { high: depth, low: 0, title: "Surface cold layer", temp: COLD_TEMP },
  ];
  for (const { high, low, title, temp } of bands) {
    if (high === low) continue;
    const y = axis(high), size = axis(low) - y;
    const gradient = ctx.createLinearGradient(left, y, right, y + size);
    gradient.addColorStop(0, temp > 0 ? "#f9d8bd" : "#d8eaf1");
    gradient.addColorStop(1, temp > 0 ? "#efae88" : "#a9d3e4");
    ctx.fillStyle = gradient;
    ctx.fillRect(left, y, right - left, size);
    ctx.fillStyle = temp > 0 ? "#885033" : "#436a7d";
    ctx.globalAlpha = .22;
    for (let dotY = y + 11; dotY < y + size - 4; dotY += 13) {
      const offset = Math.floor(dotY / 13) % 2 * 7;
      for (let dotX = left + 8 + offset; dotX < right - 4; dotX += 15) {
        ctx.fillRect(dotX, dotY, 1, 1);
      }
    }
    ctx.globalAlpha = 1;
    ctx.textBaseline = "middle";
    ctx.textAlign = "right";
    ctx.fillStyle = ink;
    if (size >= 18) {
      ctx.font = `600 ${compact ? 10 : 13}px system-ui`;
      ctx.fillText(`${title} · ${temperature(temp)}`, right - 9, y + size / 2);
    }
    ctx.fillStyle = "#507382";
    ctx.fillRect(left, y, right - left, 1);
  }

  ctx.font = `${compact ? 9 : 11}px ui-monospace, monospace`;
  ctx.textAlign = "right";
  ctx.textBaseline = "middle";
  for (let h = 0; h <= CLOUD; h += 500) {
    const y = axis(h);
    ctx.fillStyle = "#395767";
    ctx.fillText(metres.format(h), left - 8, y);
    ctx.fillRect(left - 4, y, 4, 1);
    if (h !== 0) {
      ctx.fillStyle = "#20485821";
      ctx.fillRect(left, y, right - left, 1);
    }
  }

  ctx.fillStyle = "#255064";
  ctx.fillRect(left, ground, right - left, 2);
  ctx.fillStyle = "#dce9e9";
  ctx.fillRect(left, ground + 2, right - left, 14);
  ctx.textAlign = "right";
  ctx.fillStyle = "#395767";
  ctx.fillText("GROUND", right, ground + 27);

  ctx.strokeStyle = "#21465b";
  ctx.setLineDash([4, 5]);
  ctx.beginPath();
  ctx.moveTo(x, top + 12);
  ctx.lineTo(x, ground);
  ctx.stroke();
  ctx.setLineDash([]);

  const marks = new Set([CLOUD - 160, 160]);
  if (warm > 0) marks.add((WARM_TOP + depth) / 2);
  if (depth >= 660) marks.add(depth / 2);
  for (const h of marks) drawParticle(x, axis(h), trace(warm, depth, h), 9, ink);

  drawParticle(x, ground + 4, phase, 11, ink);
  if (fallingHeight !== undefined) {
    drawParticle(x, axis(fallingHeight), trace(warm, depth, fallingHeight), 15, ink);
  }
}

function drawParticle(x, y, kind, radius, ink) {
  ctx.fillStyle = radius === 15 ? "#ffe1a3" : "#f8fcfd";
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, 2 * Math.PI);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  const size = radius * .56;
  if (kind === "snow" || kind === "wet") {
    for (let i = 0; i < 3; i++) {
      const angle = i * Math.PI / 3;
      const dx = Math.cos(angle) * size, dy = Math.sin(angle) * size;
      ctx.moveTo(x - dx, y - dy);
      ctx.lineTo(x + dx, y + dy);
    }
    ctx.stroke();
    if (kind === "wet") {
      ctx.beginPath();
      ctx.arc(x, y, size * .42, 0, 2 * Math.PI);
      ctx.fillStyle = "#5e95ae";
      ctx.fill();
    }
  } else if (kind === "sleet") {
    ctx.moveTo(x, y - size);
    ctx.lineTo(x + size, y);
    ctx.lineTo(x, y + size);
    ctx.lineTo(x - size, y);
    ctx.fillStyle = ink;
    ctx.fill();
  } else {
    ctx.moveTo(x, y - size);
    ctx.bezierCurveTo(x + size * 1.7, y + size * .8, x + size * .5, y + size, x, y + size);
    ctx.bezierCurveTo(x - size * .5, y + size, x - size * 1.7, y + size * .8, x, y - size);
    ctx.fillStyle = kind === "ice" ? "#5e95ae" : ink;
    ctx.fill();
  }
}

function update() {
  cancelAnimationFrame(frame);
  fallingHeight = undefined;
  warm = Number(warmInput.value);
  depth = Number(depthInput.value);
  phase = trace(warm, depth);
  const [name, glyph, detail] = cases[phase];
  const size = `${metres.format(depth)} m`;
  document.querySelector("#warm-value").value = temperature(warm);
  document.querySelector("#depth-value").value = size;
  warmInput.setAttribute("aria-valuetext", temperature(warm));
  depthInput.setAttribute("aria-valuetext", size);
  results.dataset.kind = phase;
  if (outcome.textContent !== name) {
    document.querySelector("#result-icon").textContent = glyph;
    outcome.textContent = name;
    explanation.textContent = detail;
  }
  canvas.setAttribute("aria-label", `Snow starts at 3,000 metres and falls through a ${temperature(warm)} middle layer above ${size} of surface cold air. At the ground: ${name}.`);
  for (const button of presetButtons) {
    const preset = presets[button.dataset.preset];
    button.setAttribute("aria-pressed", warm === preset.warm && depth === preset.depth);
  }
  draw();
}

function release() {
  cancelAnimationFrame(frame);
  if (reducedMotion.matches) {
    fallingHeight = 0;
    draw();
    return;
  }
  const started = performance.now();
  function advance(now) {
    fallingHeight = Math.max(0, CLOUD * (1 - (now - started) / 1900));
    draw();
    if (fallingHeight > 0) frame = requestAnimationFrame(advance);
  }
  frame = requestAnimationFrame(advance);
}

for (const input of [warmInput, depthInput]) input.addEventListener("input", update);
for (const button of presetButtons) {
  button.addEventListener("click", () => {
    const preset = presets[button.dataset.preset];
    warmInput.value = preset.warm;
    depthInput.value = preset.depth;
    update();
  });
}
document.querySelector("#release").addEventListener("click", release);
update();
new ResizeObserver(draw).observe(canvas);
