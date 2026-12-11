const copies = [
  { letter: "A", top: 12, right: 13.5, printing: "Second printing" },
  { letter: "B", top: 12, right: 12, printing: "First printing" },
  { letter: "C", top: 13.5, right: 12, printing: "Third printing" },
];
const byId = id => document.getElementById(id);
const edges = ["top", "right"];
const widthMM = 38;
const heightMM = 27;
const firstHoleMM = 1;
const radiusMM = 0.48;
const slider = byId("gauge");
const records = copies.map(() => ({ top: null, right: null }));
let active = 0;
let edge = "top";

function formatGauge(value) {
  return Number.isInteger(value) ? String(value) : Math.floor(value) + "½";
}

function holeOffsets(gauge, spanMM) {
  const count = Math.floor(spanMM * gauge / 20);
  return Array.from({ length: count + 1 }, (_, pin) => pin * 20 / gauge);
}

function circle(x, y, radius) {
  return `<circle cx="${x}" cy="${y}" r="${radius}"/>`;
}

function drawStamp() {
  const copy = copies[active];
  const holes = [];
  for (const offset of holeOffsets(copy.top, widthMM - 2 * firstHoleMM)) {
    const x = 10 * (firstHoleMM + offset);
    holes.push(circle(x, 0, radiusMM * 10), circle(x, heightMM * 10, radiusMM * 10));
  }
  for (const offset of holeOffsets(copy.right, heightMM - 2 * firstHoleMM)) {
    const y = 10 * (firstHoleMM + offset);
    holes.push(circle(0, y, radiusMM * 10), circle(widthMM * 10, y, radiusMM * 10));
  }
  byId("punches").innerHTML = holes.join("");
  byId("mat-copy").textContent = "Copy " + copy.letter;
  byId("edge-marker").setAttribute("transform", edge === "right" ? "translate(380 0) rotate(90)" : "");
  byId("specimen-desc").textContent = `Copy ${copy.letter} of the Signal Hill stamp. The gold bracket marks 20 mm along the ${edge} edge.`;
}

function drawLoupe(gauge) {
  // The printed ruler runs from x=26 to x=366. Both rows share its first pin.
  const x = offsetMM => 26 + 17 * offsetMM;
  const radius = 17 * radiusMM;
  let profile = "M0 30";
  for (const offset of holeOffsets(copies[active][edge], 22)) {
    profile += ` H${x(offset) - radius} a${radius} ${radius} 0 0 0 ${2 * radius} 0`;
  }
  byId("loupe-paper").setAttribute("d", profile + " H410 V90 H0 Z");
  byId("dots").innerHTML = holeOffsets(gauge, 22).map(offset => circle(x(offset), 30, 4.5)).join("");
}

function remainingEdge(index) {
  return edges.find(side => records[index][side] === null);
}

function nextCopy() {
  return copies.findIndex((_, index) => remainingEdge(index));
}

function updateGauge() {
  const gauge = Number(slider.value);
  const target = copies[active][edge];
  const recorded = records[active][edge] !== null;
  byId("reading").textContent = formatGauge(gauge);
  slider.setAttribute("aria-valuetext", gauge + " holes per 20 millimetres");
  slider.disabled = recorded;
  byId("less").disabled = recorded || gauge <= Number(slider.min);
  byId("more").disabled = recorded || gauge >= Number(slider.max);
  const fit = byId("fit");
  fit.dataset.match = String(gauge === target);
  if (gauge === target) fit.textContent = "Every red dot sits in a notch.";
  else if (gauge < target) fit.textContent = "The red dots sit farther apart than the notches.";
  else fit.textContent = "The red dots sit closer together than the notches.";
  drawLoupe(gauge);
}

const trayButtons = copies.map((copy, index) => {
  const button = document.createElement("button");
  button.className = "copy-card";
  button.dataset.copy = copy.letter;
  button.innerHTML = `<img class="thumb" src="assets/signal-hill.webp" alt=""><span><span class="card-name">Copy ${copy.letter}</span><span class="tray-note"></span></span><span class="file-sign" aria-hidden="true"></span>`;
  button.addEventListener("click", () => selectCopy(index));
  byId("copies").append(button);
  return button;
});

function updateDesk(message = "", error = false) {
  const copy = copies[active];
  const missing = remainingEdge(active);
  const recorded = records[active][edge];
  if (recorded !== null) slider.value = recorded;
  for (const button of document.querySelectorAll("[data-edge]")) {
    button.setAttribute("aria-pressed", String(button.dataset.edge === edge));
  }
  trayButtons.forEach((button, index) => {
    const { top, right } = records[index];
    const filed = !remainingEdge(index);
    let note = "Awaiting inspection";
    if (filed) note = `${copies[index].printing} · ${formatGauge(top)} × ${formatGauge(right)}`;
    else if (top !== null || right !== null) note = `Top ${top === null ? "—" : formatGauge(top)} · Right ${right === null ? "—" : formatGauge(right)}`;
    button.querySelector(".tray-note").textContent = note;
    button.querySelector(".file-sign").textContent = filed ? "✓" : "";
    button.setAttribute("aria-pressed", String(index === active));
  });
  byId("count").textContent = `${copies.filter((_, i) => !remainingEdge(i)).length} of 3 filed`;
  let action = `Record ${edge} edge`;
  if (!missing) {
    const next = nextCopy();
    action = next < 0 ? "Start a fresh tray" : "Inspect copy " + copies[next].letter;
    if (!message) message = `Copy ${copy.letter} filed. ${copy.printing}, ${formatGauge(copy.top)} × ${formatGauge(copy.right)}.`;
  } else if (recorded !== null) {
    action = `Inspect ${missing} edge`;
  }
  byId("action-label").textContent = action;
  byId("feedback").textContent = message;
  byId("feedback").dataset.error = String(error);
  drawStamp();
  updateGauge();
}

function selectCopy(index) {
  active = index;
  edge = remainingEdge(active) || "top";
  updateDesk();
}

function record() {
  const missing = remainingEdge(active);
  if (!missing) {
    const next = nextCopy();
    if (next >= 0) return selectCopy(next);
    records.forEach(entry => { entry.top = null; entry.right = null; });
    slider.value = slider.defaultValue;
    return selectCopy(0);
  }
  if (records[active][edge] !== null) {
    edge = missing;
    return updateDesk();
  }
  const gauge = Number(slider.value);
  if (gauge !== copies[active][edge]) {
    return updateDesk("Check the dots at the far end before recording.", true);
  }
  records[active][edge] = gauge;
  const other = remainingEdge(active);
  if (!other) return updateDesk();
  const saved = edge === "top" ? "Top" : "Right";
  edge = other;
  updateDesk(`${saved} edge recorded at ${formatGauge(gauge)}. Now measure the ${edge} edge.`);
}

function adjust() {
  byId("feedback").textContent = "";
  updateGauge();
}
slider.addEventListener("input", adjust);
byId("less").addEventListener("click", () => { slider.stepDown(); adjust(); });
byId("more").addEventListener("click", () => { slider.stepUp(); adjust(); });
byId("record").addEventListener("click", record);
document.querySelectorAll("[data-edge]").forEach(button => {
  button.addEventListener("click", () => { edge = button.dataset.edge; updateDesk(); });
});
byId("guide-open").addEventListener("click", () => byId("guide").showModal());
updateDesk();
