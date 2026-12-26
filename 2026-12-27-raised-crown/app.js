// Raised Crown — interactive canvas renderer, drag handle, and 558 AD tremor collapse sim.
(function () {
  'use strict';

  const P = window.RaisedCrownPhysics;
  const C = P.CONSTANTS;

  const canvas = document.getElementById('dome-canvas');
  const ctx = canvas.getContext('2d');

  const riseSlider = document.getElementById('rise-slider');
  const riseOutput = document.getElementById('rise-output');
  const apexOutput = document.getElementById('apex-output');
  const buttressToggle = document.getElementById('buttress-toggle');
  const buttressState = document.getElementById('buttress-state');
  const tremorBtn = document.getElementById('tremor-btn');

  const statusPill = document.getElementById('status-pill');
  const statusLabel = document.getElementById('status-label');
  const metricThrust = document.getElementById('metric-thrust');
  const metricThrustDelta = document.getElementById('metric-thrust-delta');
  const metricWeight = document.getElementById('metric-weight');
  const metricWeightDelta = document.getElementById('metric-weight-delta');
  const metricAngle = document.getElementById('metric-angle');
  const metricRatio = document.getElementById('metric-ratio');
  const metricMargin = document.getElementById('metric-margin');
  const metricMarginSub = document.getElementById('metric-margin-sub');
  const storyNote = document.getElementById('story-note');

  const presetButtons = Array.from(document.querySelectorAll('.preset-btn'));

  // Reference 537 AD static analysis for delta percentages
  const REF_537 = P.analyzeDome(C.RISE_537, { buttress: false, seismicG: 0 });
  const REF_562 = P.analyzeDome(C.RISE_562, { buttress: false, seismicG: 0 });

  // World-to-canvas coordinate transform
  // World coordinates: x = 0 at dome center (m), y = 0 at marble floor (m), y up.
  const VIEW = {
    width: canvas.width,
    height: canvas.height,
    originX: canvas.width * 0.5,
    floorY: canvas.height - 64,
    scale: 10.2, // px per meter (60m height -> 612px)
  };

  function wx(x) {
    return VIEW.originX + x * VIEW.scale;
  }

  function wy(y) {
    return VIEW.floorY - y * VIEW.scale;
  }

  function invY(py) {
    return (VIEW.floorY - py) / VIEW.scale;
  }

  const state = {
    rise: C.RISE_537,
    buttress: false,
    dragging: false,
    hoverCrown: false,
    // Tremor / collapse simulation state
    tremorActive: false,
    tremorTime: 0,
    seismicG: 0,
    collapsed: false,
    survivedTremor: false,
    blocks: [],
    dust: [],
    lastTime: 0,
    clock: 0,
  };

  function clampRise(r) {
    return Math.max(C.RISE_MIN, Math.min(C.RISE_MAX, Math.round(r * 20) / 20));
  }

  function getAnalysis() {
    return P.analyzeDome(state.rise, {
      buttress: state.buttress,
      seismicG: Math.abs(state.seismicG),
    });
  }

  function updatePresetHighlight() {
    presetButtons.forEach((btn) => {
      const target = parseFloat(btn.dataset.rise);
      btn.classList.toggle('active', Math.abs(state.rise - target) < 0.08);
    });
  }

  function updateUI(analysis) {
    riseSlider.value = state.rise.toFixed(2);
    riseOutput.textContent = `${state.rise.toFixed(2)} m`;
    apexOutput.textContent = `${analysis.apexHeight.toFixed(1)} m`;

    buttressToggle.setAttribute('aria-pressed', state.buttress ? 'true' : 'false');
    buttressState.textContent = state.buttress ? 'ON' : 'OFF';

    // Thrust & weight metrics
    metricThrust.textContent = `${Math.round(analysis.totalThrust).toLocaleString()} t`;
    const thrustDiffPct = ((analysis.totalThrust - REF_537.totalThrust) / REF_537.totalThrust) * 100;
    if (Math.abs(thrustDiffPct) < 0.8) {
      metricThrustDelta.textContent = 'baseline 537 AD';
    } else if (thrustDiffPct < 0) {
      metricThrustDelta.textContent = `${Math.round(thrustDiffPct)}% vs 537 AD`;
    } else {
      metricThrustDelta.textContent = `+${Math.round(thrustDiffPct)}% vs 537 AD`;
    }

    metricWeight.textContent = `${Math.round(analysis.totalDomeWeight).toLocaleString()} t`;
    const weightDiffPct = ((analysis.totalDomeWeight - REF_537.totalDomeWeight) / REF_537.totalDomeWeight) * 100;
    if (Math.abs(weightDiffPct) < 0.8) {
      metricWeightDelta.textContent = '40 ribs · brick shell';
    } else {
      metricWeightDelta.textContent = `${weightDiffPct > 0 ? '+' : ''}${Math.round(weightDiffPct)}% brick mass`;
    }

    metricAngle.textContent = `${analysis.thrustAngleDeg.toFixed(1)}°`;
    metricRatio.textContent = `H / V = ${analysis.thrustRatio.toFixed(2)}`;

    const margin = analysis.minMargin;
    metricMargin.textContent = `${margin >= 0 ? '+' : ''}${margin.toFixed(2)} m`;
    metricMargin.className = 'metric-value ' + (analysis.status === 'safe' ? 'good' : analysis.status === 'marginal' ? 'warn' : 'bad');
    metricMarginSub.textContent =
      margin < 0
        ? 'exits outer pier wall!'
        : analysis.status === 'safe'
          ? 'inside middle-third core'
          : 'outside core · near edge';

    // Status pill
    let st = analysis.status;
    let label = 'SAFE · INSIDE CORE';
    if (state.collapsed) {
      st = 'collapse';
      label = 'COLLAPSED IN 558 TREMOR';
    } else if (st === 'collapse') {
      label = 'OVER-THRUST · COLLAPSE';
    } else if (st === 'marginal') {
      label = state.tremorActive ? 'TREMOR · SURVIVING' : 'MARGINAL · OUTSIDE CORE';
    } else if (state.survivedTremor) {
      label = '558 TREMOR SURVIVED';
    }
    statusPill.dataset.status = st;
    statusLabel.textContent = label;

    // Tremor button label
    if (state.collapsed) {
      tremorBtn.textContent = 'Rebuild Dome';
      tremorBtn.classList.add('reset-mode');
    } else if (state.tremorActive) {
      tremorBtn.textContent = '558 Tremor Shaking…';
      tremorBtn.classList.remove('reset-mode');
    } else {
      tremorBtn.textContent = 'Test 558 Tremor (0.11g)';
      tremorBtn.classList.remove('reset-mode');
    }

    // Dynamic story caption
    if (state.collapsed) {
      storyNote.textContent =
        'The 558 AD quake pushed the line of thrust past the outer pier wall. Without tension strength in unreinforced mortar, the masonry hinged open and the dome fell into the nave.';
    } else if (state.survivedTremor) {
      storyNote.textContent =
        'The raised dome rode out the 0.11g tremor with its line of thrust still inside the limestone piers—the same geometry Isidore the Younger used in 562 AD.';
    } else if (state.rise < 8.5) {
      storyNote.textContent =
        'In 537 AD, the shallow saucer dome pushed sideways with 959 tonnes of radial thrust. The piers leaned outward and held for 21 years—until the 558 earthquake pushed the thrust line past the stone.';
    } else if (state.rise < 11.54 && !state.buttress) {
      storyNote.textContent =
        'Raising the crown pulls the thrust line inward, but below 11.54 m an 0.11g tremor will still drive it outside the unbuttressed piers. Keep lifting toward 13.85 m.';
    } else if (state.buttress) {
      storyNote.textContent =
        'Stepped exterior buttresses add weight and width to the piers, bending the thrust line steeply downward into the middle-third core for wide seismic margin.';
    } else {
      storyNote.textContent =
        'At 13.85 m (+6.25 m / 20 Byzantine feet), the dome carries 42% more brick yet cuts outward thrust by 33%. Test the 558 tremor—now the thrust stays inside the stone.';
    }

    updatePresetHighlight();
  }

  function spawnCollapseBlocks(analysis) {
    const blocks = [];
    const n = analysis.pts.length - 1;
    // Create left and right masonry voussoir blocks
    for (const side of [-1, 1]) {
      for (let i = 0; i < n; i += 2) {
        const p0 = analysis.pts[i];
        const p1 = analysis.pts[Math.min(n, i + 2)];
        const xm = side * 0.5 * (p0.x + p1.x);
        const ym = C.PIER_HEIGHT + state.rise - 0.5 * (p0.y + p1.y);
        const w = Math.hypot(p1.x - p0.x, p1.y - p0.y);
        const ang = Math.atan2(-(p1.y - p0.y), side * (p1.x - p0.x));
        // Inner crown blocks fall inward/down; haunch blocks kick outward
        const crownFactor = 1 - i / n;
        const vx = side * (1.8 - crownFactor * 3.1) + (Math.random() - 0.5) * 1.4;
        const vy = -1.2 - crownFactor * 2.5 - Math.random() * 1.6;
        const omega = side * (crownFactor > 0.5 ? -1.4 : 1.8) + (Math.random() - 0.5) * 1.2;
        blocks.push({
          x: xm,
          y: ym,
          w: Math.max(0.9, w),
          h: C.SHELL_THICK * 1.05,
          ang,
          vx,
          vy,
          omega,
          settled: false,
        });
      }
    }
    state.blocks = blocks;

    // Dust puffs at the crown & haunches
    state.dust = [];
    for (let i = 0; i < 24; i++) {
      const side = i % 2 === 0 ? 1 : -1;
      state.dust.push({
        x: side * (2 + Math.random() * 14),
        y: C.PIER_HEIGHT + state.rise * (0.3 + Math.random() * 0.65),
        r: 1.2 + Math.random() * 2.2,
        vx: (Math.random() - 0.5) * 3.2,
        vy: 0.8 + Math.random() * 2.2,
        alpha: 0.45 + Math.random() * 0.25,
      });
    }
  }

  function resetCollapse() {
    state.collapsed = false;
    state.tremorActive = false;
    state.tremorTime = 0;
    state.seismicG = 0;
    state.survivedTremor = false;
    state.blocks = [];
    state.dust = [];
  }

  function triggerTremor() {
    if (state.collapsed) {
      resetCollapse();
      updateUI(getAnalysis());
      return;
    }
    state.tremorActive = true;
    state.tremorTime = 0;
    state.survivedTremor = false;
    updateUI(getAnalysis());
  }

  // --- Drawing helpers ---

  function drawParchmentGrid() {
    ctx.save();
    ctx.strokeStyle = 'rgba(130, 110, 84, 0.11)';
    ctx.lineWidth = 1;
    const step = 5 * VIEW.scale; // 5 m grid
    for (let gx = VIEW.originX % step; gx < VIEW.width; gx += step) {
      ctx.beginPath();
      ctx.moveTo(gx, 0);
      ctx.lineTo(gx, VIEW.height);
      ctx.stroke();
    }
    for (let gy = VIEW.floorY % step; gy < VIEW.height; gy += step) {
      ctx.beginPath();
      ctx.moveTo(0, gy);
      ctx.lineTo(VIEW.width, gy);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawSunbeams(rise) {
    if (state.collapsed) return;
    ctx.save();
    const beamGrad = ctx.createLinearGradient(wx(-14), wy(C.PIER_HEIGHT + 2), wx(10), wy(0));
    beamGrad.addColorStop(0, 'rgba(240, 200, 115, 0.22)');
    beamGrad.addColorStop(0.65, 'rgba(240, 200, 115, 0.07)');
    beamGrad.addColorStop(1, 'rgba(240, 200, 115, 0.0)');
    ctx.fillStyle = beamGrad;

    const beamStarts = [-14.2, -10.5, -6.2];
    beamStarts.forEach((bx, idx) => {
      const topY = C.PIER_HEIGHT + 1.2;
      const spread = 2.6 + idx * 0.4;
      const shift = 14 + (rise - 7.6) * 0.35;
      ctx.beginPath();
      ctx.moveTo(wx(bx), wy(topY));
      ctx.lineTo(wx(bx + 1.4), wy(topY));
      ctx.lineTo(wx(bx + shift + spread), wy(0));
      ctx.lineTo(wx(bx + shift - 1.2), wy(0));
      ctx.closePath();
      ctx.fill();
    });
    ctx.restore();
  }

  function drawBackgroundNave() {
    // Subtle recessed nave arcade and apse silhouette between the piers
    ctx.save();
    const inner = C.HALF_SPAN;
    ctx.fillStyle = 'rgba(210, 195, 170, 0.22)';
    ctx.fillRect(wx(-inner), wy(C.PIER_HEIGHT), wx(inner) - wx(-inner), wy(0) - wy(C.PIER_HEIGHT));

    // Faint gallery levels (ground arcade + upper gallery)
    ctx.strokeStyle = 'rgba(130, 112, 90, 0.24)';
    ctx.lineWidth = 1.2;
    [14.5, 27.5, C.PIER_HEIGHT].forEach((h) => {
      ctx.beginPath();
      ctx.moveTo(wx(-inner), wy(h));
      ctx.lineTo(wx(inner), wy(h));
      ctx.stroke();
    });

    // Subtle semicircular nave arches
    const archCols = 5;
    const colW = (inner * 2) / archCols;
    for (let i = 0; i < archCols; i++) {
      const cx = -inner + (i + 0.5) * colW;
      // Lower arcade
      ctx.beginPath();
      ctx.arc(wx(cx), wy(11.0), (colW * 0.42) * VIEW.scale, Math.PI, 0);
      ctx.stroke();
      // Upper gallery arcade
      ctx.beginPath();
      ctx.arc(wx(cx), wy(24.0), (colW * 0.42) * VIEW.scale, Math.PI, 0);
      ctx.stroke();
    }

    // Pendentive great arch suggestion
    ctx.strokeStyle = 'rgba(145, 115, 80, 0.28)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(wx(0), wy(25.9), C.HALF_SPAN * VIEW.scale, Math.PI, 0);
    ctx.stroke();
    ctx.restore();
  }

  function drawPiersAndButtresses(analysis, shakeX) {
    ctx.save();
    ctx.translate(shakeX, 0);

    const inner = C.HALF_SPAN;
    const baseW = C.PIER_WIDTH_BASE;
    const buttW = C.PIER_WIDTH_BUTTRESS;

    for (const side of [-1, 1]) {
      // Main pier polygon (with optional stepped buttress shoulder)
      ctx.beginPath();
      if (state.buttress) {
        const xIn = wx(side * inner);
        const xBaseOut = wx(side * (inner + baseW));
        const xButtOut = wx(side * (inner + buttW));
        ctx.moveTo(xIn, wy(C.PIER_HEIGHT));
        ctx.lineTo(xBaseOut, wy(C.PIER_HEIGHT));
        ctx.lineTo(xBaseOut, wy(C.PIER_HEIGHT - 5.5));
        ctx.lineTo(xButtOut, wy(C.PIER_HEIGHT - 13.5));
        ctx.lineTo(xButtOut, wy(0));
        ctx.lineTo(xIn, wy(0));
      } else {
        const x0 = wx(side * inner);
        const x1 = wx(side * (inner + baseW));
        ctx.moveTo(x0, wy(C.PIER_HEIGHT));
        ctx.lineTo(x1, wy(C.PIER_HEIGHT));
        ctx.lineTo(x1, wy(0));
        ctx.lineTo(x0, wy(0));
      }
      ctx.closePath();

      // Limestone fill
      const pierGrad = ctx.createLinearGradient(
        wx(side * inner),
        0,
        wx(side * (inner + buttW)),
        0
      );
      pierGrad.addColorStop(0, '#ddd0b9');
      pierGrad.addColorStop(1, '#c8b699');
      ctx.fillStyle = pierGrad;
      ctx.fill();
      ctx.strokeStyle = '#6c5c48';
      ctx.lineWidth = 1.8;
      ctx.stroke();

      // Ashlar coursing lines
      ctx.save();
      ctx.clip();
      ctx.strokeStyle = 'rgba(95, 80, 62, 0.22)';
      ctx.lineWidth = 1;
      for (let y = 2.6; y < C.PIER_HEIGHT; y += 2.6) {
        ctx.beginPath();
        ctx.moveTo(wx(side * inner), wy(y));
        ctx.lineTo(wx(side * (inner + buttW + 1)), wy(y));
        ctx.stroke();
      }

      // Middle-third safe core band inside the pier
      ctx.beginPath();
      analysis.pierThrust.forEach((pt, idx) => {
        const localW = pt.outerX - inner;
        const coreIn = inner + localW / 3;
        const px = wx(side * coreIn);
        const py = wy(C.PIER_HEIGHT - pt.z);
        if (idx === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      for (let idx = analysis.pierThrust.length - 1; idx >= 0; idx--) {
        const pt = analysis.pierThrust[idx];
        const px = wx(side * pt.coreOuterX);
        const py = wy(C.PIER_HEIGHT - pt.z);
        ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fillStyle = 'rgba(74, 107, 72, 0.19)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(74, 107, 72, 0.42)';
      ctx.setLineDash([4, 3]);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();

      // Springing cornice cap
      const capIn = wx(side * (inner - 0.6));
      const capOut = wx(side * (inner + baseW + 0.5));
      ctx.fillStyle = '#b9a384';
      ctx.fillRect(
        Math.min(capIn, capOut),
        wy(C.PIER_HEIGHT + 0.6),
        Math.abs(capOut - capIn),
        1.2 * VIEW.scale
      );
      ctx.strokeStyle = '#6c5c48';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(
        Math.min(capIn, capOut),
        wy(C.PIER_HEIGHT + 0.6),
        Math.abs(capOut - capIn),
        1.2 * VIEW.scale
      );
    }

    // Marble floor line
    ctx.fillStyle = '#c5b49b';
    ctx.fillRect(wx(-34), wy(0), wx(34) - wx(-34), 10);
    ctx.strokeStyle = '#5a4b3a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(wx(-34), wy(0));
    ctx.lineTo(wx(34), wy(0));
    ctx.stroke();

    ctx.restore();
  }

  function drawReferenceGhost(shakeX) {
    // Show the alternate historical dome (562 if near 537, else 537) as a subtle dashed reference
    const show562 = state.rise < 10.7;
    const ref = show562 ? REF_562 : REF_537;
    const label = show562 ? '562 AD (+6.25 m)' : '537 AD (7.6 m)';

    ctx.save();
    ctx.translate(shakeX, 0);
    ctx.strokeStyle = 'rgba(130, 112, 90, 0.48)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([6, 5]);
    ctx.beginPath();
    for (let i = ref.pts.length - 1; i >= 0; i--) {
      const p = ref.pts[i];
      const px = wx(-p.x);
      const py = wy(C.PIER_HEIGHT + ref.rise - p.y);
      if (i === ref.pts.length - 1) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    for (let i = 1; i < ref.pts.length; i++) {
      const p = ref.pts[i];
      ctx.lineTo(wx(p.x), wy(C.PIER_HEIGHT + ref.rise - p.y));
    }
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.font = '600 11.5px -apple-system, BlinkMacSystemFont, sans-serif';
    ctx.fillStyle = 'rgba(115, 96, 74, 0.8)';
    ctx.textAlign = 'center';
    ctx.fillText(label, wx(0), wy(C.PIER_HEIGHT + ref.rise) - 10);
    ctx.restore();
  }

  function drawDomeShell(analysis, shakeX) {
    if (state.collapsed) {
      // Draw tumbling masonry blocks + dust
      ctx.save();
      state.dust.forEach((d) => {
        ctx.fillStyle = `rgba(186, 166, 138, ${Math.max(0, d.alpha)})`;
        ctx.beginPath();
        ctx.arc(wx(d.x), wy(d.y), d.r * VIEW.scale, 0, Math.PI * 2);
        ctx.fill();
      });

      state.blocks.forEach((b) => {
        ctx.save();
        ctx.translate(wx(b.x), wy(b.y));
        ctx.rotate(-b.ang);
        ctx.fillStyle = '#b95439';
        ctx.strokeStyle = '#6c2b1a';
        ctx.lineWidth = 1.1;
        const pw = b.w * VIEW.scale;
        const ph = b.h * VIEW.scale;
        ctx.fillRect(-pw / 2, -ph / 2, pw, ph);
        ctx.strokeRect(-pw / 2, -ph / 2, pw, ph);
        ctx.restore();
      });
      ctx.restore();
      return;
    }

    ctx.save();
    ctx.translate(shakeX, 0);

    const ext = analysis.extrados;
    const intr = analysis.intrados;
    const apexY = C.PIER_HEIGHT + analysis.rise;

    // Draw full dome shell polygon (left + right)
    ctx.beginPath();
    // Left extrados from springing to crown
    for (let i = ext.length - 1; i >= 0; i--) {
      const px = wx(-ext[i].x);
      const py = wy(apexY - ext[i].y);
      if (i === ext.length - 1) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    // Right extrados from crown to springing
    for (let i = 1; i < ext.length; i++) {
      ctx.lineTo(wx(ext[i].x), wy(apexY - ext[i].y));
    }
    // Right intrados from springing to crown
    for (let i = intr.length - 1; i >= 0; i--) {
      ctx.lineTo(wx(intr[i].x), wy(apexY - intr[i].y));
    }
    // Left intrados from crown to springing
    for (let i = 1; i < intr.length; i++) {
      ctx.lineTo(wx(-intr[i].x), wy(apexY - intr[i].y));
    }
    ctx.closePath();

    const domeGrad = ctx.createLinearGradient(wx(0), wy(apexY + 1), wx(0), wy(C.PIER_HEIGHT));
    domeGrad.addColorStop(0, '#c86043');
    domeGrad.addColorStop(1, '#9e432b');
    ctx.fillStyle = domeGrad;
    ctx.fill();
    ctx.strokeStyle = '#5e2415';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Voussoir mortar joints
    ctx.strokeStyle = 'rgba(255, 238, 215, 0.35)';
    ctx.lineWidth = 1;
    for (let i = 2; i < ext.length - 1; i += 2) {
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(wx(side * ext[i].x), wy(apexY - ext[i].y));
        ctx.lineTo(wx(side * intr[i].x), wy(apexY - intr[i].y));
        ctx.stroke();
      }
    }

    // 40 clerestory base windows (small glowing arched cutouts along the drum)
    const winCount = 11;
    for (let w = 0; w < winCount; w++) {
      const frac = (w + 0.5) / winCount;
      const angle = (frac - 0.5) * Math.PI * 0.88;
      const xw = Math.sin(angle) * (C.HALF_SPAN - 0.5);
      const yw = C.PIER_HEIGHT + 1.35;
      const ww = 0.65 * Math.cos(angle) * VIEW.scale;
      const wh = 1.75 * VIEW.scale;
      ctx.fillStyle = '#fff3cf';
      ctx.strokeStyle = '#6d3523';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(wx(xw) - ww / 2, wy(yw) - wh / 2, Math.max(2, ww), wh, [ww / 2, ww / 2, 1, 1]);
      ctx.fill();
      ctx.stroke();
    }

    // Golden finial & draggable crown handle
    const handleX = wx(0);
    const handleY = wy(apexY + 0.9);
    ctx.beginPath();
    ctx.arc(handleX, handleY, state.dragging || state.hoverCrown ? 11.5 : 9.5, 0, Math.PI * 2);
    ctx.fillStyle = state.dragging ? '#e8b643' : '#d19829';
    ctx.fill();
    ctx.strokeStyle = '#5a3a08';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Up/down chevron arrows inside handle
    ctx.strokeStyle = '#fff9eb';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(handleX - 3.5, handleY - 2);
    ctx.lineTo(handleX, handleY - 5.2);
    ctx.lineTo(handleX + 3.5, handleY - 2);
    ctx.moveTo(handleX - 3.5, handleY + 2);
    ctx.lineTo(handleX, handleY + 5.2);
    ctx.lineTo(handleX + 3.5, handleY + 2);
    ctx.stroke();

    ctx.restore();
  }

  function drawThrustLine(analysis, shakeX) {
    if (state.collapsed) return;

    ctx.save();
    ctx.translate(shakeX, 0);

    const apexY = C.PIER_HEIGHT + analysis.rise;
    const isDanger = analysis.status === 'collapse';
    const isMarginal = analysis.status === 'marginal';

    const strokeColor = isDanger ? '#c92e22' : isMarginal ? '#d47c15' : '#c48d1d';
    const glowColor = isDanger
      ? 'rgba(201, 46, 34, 0.28)'
      : isMarginal
        ? 'rgba(212, 124, 21, 0.24)'
        : 'rgba(196, 141, 29, 0.26)';

    // During tremor, show leeward side under positive seismicG and windward side under reduced load
    const sides = [-1, 1];
    sides.forEach((side) => {
      // Determine seismic direction
      const gDir = state.seismicG === 0 ? 0 : Math.sign(state.seismicG);
      const sideAnalysis =
        gDir === 0
          ? analysis
          : side === gDir
            ? analysis
            : P.analyzeDome(state.rise, { buttress: state.buttress, seismicG: 0 });

      const pts = [];
      sideAnalysis.domeThrust.forEach((p) => {
        pts.push({ x: wx(side * p.x), y: wy(apexY - p.y) });
      });
      sideAnalysis.pierThrust.forEach((p) => {
        pts.push({ x: wx(side * p.x), y: wy(C.PIER_HEIGHT - p.z) });
      });

      // Soft glow
      ctx.beginPath();
      pts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
      ctx.strokeStyle = glowColor;
      ctx.lineWidth = 8.5;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.stroke();

      // Crisp core thrust curve
      ctx.beginPath();
      pts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
      ctx.strokeStyle = strokeColor;
      ctx.lineWidth = 3.2;
      ctx.stroke();

      // If thrust line exits the pier, mark the breach point with a red warning X
      if (sideAnalysis.exitZ !== null) {
        const exitPt = sideAnalysis.pierThrust.find((p) => p.z >= sideAnalysis.exitZ);
        if (exitPt) {
          const ex = wx(side * exitPt.outerX);
          const ey = wy(C.PIER_HEIGHT - exitPt.z);
          ctx.fillStyle = '#c92e22';
          ctx.beginPath();
          ctx.arc(ex, ey, 6, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#fff5f4';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(ex - 3, ey - 3);
          ctx.lineTo(ex + 3, ey + 3);
          ctx.moveTo(ex + 3, ey - 3);
          ctx.lineTo(ex - 3, ey + 3);
          ctx.stroke();
        }
      }
    });

    // Force-vector diagram (V and H) at the right springing cornice
    const sx = wx(C.HALF_SPAN + 0.5);
    const sy = wy(C.PIER_HEIGHT);
    const vecScale = 0.095; // px per tonne of total thrust/weight (visual clarity)
    const hLen = Math.min(130, analysis.totalThrust * vecScale);
    const vLen = Math.min(130, analysis.totalDomeWeight * 0.042);

    // Outward horizontal thrust arrow H
    drawArrow(sx, sy, sx + hLen, sy, isDanger ? '#c92e22' : '#b54e34', 2.8);
    // Vertical weight arrow V
    drawArrow(sx, sy, sx, sy + vLen, '#3c5a3a', 2.4);

    ctx.font = '700 12px -apple-system, BlinkMacSystemFont, sans-serif';
    ctx.fillStyle = isDanger ? '#c92e22' : '#9c3e26';
    ctx.textAlign = 'left';
    ctx.fillText(`H = ${Math.round(analysis.totalThrust)} t`, sx + hLen + 6, sy + 4);

    ctx.fillStyle = '#3c5a3a';
    ctx.fillText(`W = ${Math.round(analysis.totalDomeWeight)} t`, sx + 6, sy + vLen + 14);

    ctx.restore();
  }

  function drawArrow(x1, y1, x2, y2, color, width) {
    const ang = Math.atan2(y2 - y1, x2 - x1);
    const head = 8;
    ctx.save();
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(x2, y2);
    ctx.lineTo(x2 - head * Math.cos(ang - 0.42), y2 - head * Math.sin(ang - 0.42));
    ctx.lineTo(x2 - head * Math.cos(ang + 0.42), y2 - head * Math.sin(ang + 0.42));
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawDimensions(analysis) {
    ctx.save();
    ctx.strokeStyle = 'rgba(92, 78, 62, 0.55)';
    ctx.fillStyle = '#5c4e3e';
    ctx.lineWidth = 1.2;
    ctx.font = '600 12px -apple-system, BlinkMacSystemFont, sans-serif';

    // Clear span dimension at bottom
    const dimY = wy(-3.2);
    ctx.beginPath();
    ctx.moveTo(wx(-C.HALF_SPAN), dimY);
    ctx.lineTo(wx(C.HALF_SPAN), dimY);
    ctx.moveTo(wx(-C.HALF_SPAN), dimY - 5);
    ctx.lineTo(wx(-C.HALF_SPAN), dimY + 5);
    ctx.moveTo(wx(C.HALF_SPAN), dimY - 5);
    ctx.lineTo(wx(C.HALF_SPAN), dimY + 5);
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillText('31.8 m clear span', wx(0), dimY + 15);

    // Height dimension on left side
    const dimX = wx(-C.HALF_SPAN - C.PIER_WIDTH_BUTTRESS - 3.6);
    const apexY = C.PIER_HEIGHT + analysis.rise;
    ctx.beginPath();
    ctx.moveTo(dimX, wy(0));
    ctx.lineTo(dimX, wy(apexY));
    ctx.moveTo(dimX - 5, wy(0));
    ctx.lineTo(dimX + 5, wy(0));
    ctx.moveTo(dimX - 5, wy(C.PIER_HEIGHT));
    ctx.lineTo(dimX + 5, wy(C.PIER_HEIGHT));
    ctx.moveTo(dimX - 5, wy(apexY));
    ctx.lineTo(dimX + 5, wy(apexY));
    ctx.stroke();

    ctx.textAlign = 'right';
    ctx.fillText(`${apexY.toFixed(1)} m`, dimX - 8, wy(apexY) + 4);
    ctx.fillText('41.8 m', dimX - 8, wy(C.PIER_HEIGHT) + 4);
    ctx.fillText('0 m', dimX - 8, wy(0) + 4);

    // Rise callout bracket near crown
    const riseX = wx(-C.HALF_SPAN - C.PIER_WIDTH_BUTTRESS - 3.6);
    ctx.fillStyle = '#b54e34';
    ctx.fillText(`+${analysis.rise.toFixed(2)} m`, riseX - 8, wy(C.PIER_HEIGHT + analysis.rise * 0.5) + 4);

    ctx.restore();
  }

  function stepSimulation(dt) {
    state.clock += dt;

    if (state.tremorActive) {
      state.tremorTime += dt;
      const dur = 2.6;
      if (state.tremorTime < dur) {
        const env = Math.sin((state.tremorTime / dur) * Math.PI);
        const wave = Math.sin(state.tremorTime * 22.0);
        state.seismicG = C.TREMOR_G * env * wave;

        // Check peak failure against the full 0.11g pulse
        const peakCheck = P.analyzeDome(state.rise, {
          buttress: state.buttress,
          seismicG: Math.abs(state.seismicG),
        });
        if (!state.collapsed && peakCheck.status === 'collapse') {
          state.collapsed = true;
          spawnCollapseBlocks(peakCheck);
          updateUI(peakCheck);
        }
      } else {
        state.tremorActive = false;
        state.seismicG = 0;
        if (!state.collapsed) {
          state.survivedTremor = true;
        }
        updateUI(getAnalysis());
      }
    }

    if (state.collapsed) {
      const g = 18.5; // m/s^2 visual gravity
      state.blocks.forEach((b) => {
        if (b.settled) return;
        b.vy -= g * dt;
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.ang += b.omega * dt;

        // Bounce / settle on marble floor
        if (b.y < 0.6) {
          b.y = 0.6;
          b.vy *= -0.22;
          b.vx *= 0.65;
          b.omega *= 0.6;
          if (Math.abs(b.vy) < 0.8 && Math.abs(b.vx) < 0.5) {
            b.settled = true;
          }
        }
      });

      state.dust.forEach((d) => {
        d.x += d.vx * dt;
        d.y += d.vy * dt;
        d.r += 1.4 * dt;
        d.alpha -= 0.18 * dt;
      });
    }
  }

  function render() {
    const analysis = getAnalysis();
    const shakeX = state.tremorActive ? state.seismicG * 72 : 0;

    ctx.clearRect(0, 0, VIEW.width, VIEW.height);
    drawParchmentGrid();
    drawBackgroundNave();
    drawSunbeams(state.rise);
    drawReferenceGhost(shakeX);
    drawPiersAndButtresses(analysis, shakeX);
    drawDomeShell(analysis, shakeX);
    drawThrustLine(analysis, shakeX);
    drawDimensions(analysis);
  }

  function tick(now) {
    if (!state.lastTime) state.lastTime = now;
    const dt = Math.min(0.05, Math.max(0.001, (now - state.lastTime) / 1000));
    state.lastTime = now;
    stepSimulation(dt);
    render();
    requestAnimationFrame(tick);
  }

  // --- Pointer dragging on the crown handle ---

  function canvasPoint(evt) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((evt.clientX - rect.left) / rect.width) * VIEW.width,
      y: ((evt.clientY - rect.top) / rect.height) * VIEW.height,
    };
  }

  function isNearCrown(pt) {
    const handleX = wx(0);
    const handleY = wy(C.PIER_HEIGHT + state.rise + 0.9);
    return Math.hypot(pt.x - handleX, pt.y - handleY) < 36;
  }

  canvas.addEventListener('pointerdown', (evt) => {
    const pt = canvasPoint(evt);
    // Allow grabbing near crown or anywhere along upper dome centerline
    if (isNearCrown(pt) || (Math.abs(pt.x - wx(0)) < 160 && pt.y < wy(C.PIER_HEIGHT - 2))) {
      if (state.collapsed) resetCollapse();
      state.dragging = true;
      canvas.classList.add('dragging');
      canvas.setPointerCapture(evt.pointerId);
      const newRise = clampRise(invY(pt.y) - C.PIER_HEIGHT);
      state.rise = newRise;
      state.survivedTremor = false;
      updateUI(getAnalysis());
    }
  });

  canvas.addEventListener('pointermove', (evt) => {
    const pt = canvasPoint(evt);
    if (state.dragging) {
      const newRise = clampRise(invY(pt.y) - C.PIER_HEIGHT);
      if (newRise !== state.rise) {
        state.rise = newRise;
        state.survivedTremor = false;
        updateUI(getAnalysis());
      }
    } else {
      state.hoverCrown = isNearCrown(pt);
    }
  });

  function stopDrag() {
    state.dragging = false;
    canvas.classList.remove('dragging');
  }

  canvas.addEventListener('pointerup', stopDrag);
  canvas.addEventListener('pointercancel', stopDrag);

  // --- Controls ---

  riseSlider.addEventListener('input', () => {
    if (state.collapsed) resetCollapse();
    state.rise = clampRise(parseFloat(riseSlider.value));
    state.survivedTremor = false;
    updateUI(getAnalysis());
  });

  presetButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      if (state.collapsed) resetCollapse();
      state.rise = clampRise(parseFloat(btn.dataset.rise));
      state.survivedTremor = false;
      updateUI(getAnalysis());
    });
  });

  buttressToggle.addEventListener('click', () => {
    if (state.collapsed) resetCollapse();
    state.buttress = !state.buttress;
    state.survivedTremor = false;
    updateUI(getAnalysis());
  });

  tremorBtn.addEventListener('click', triggerTremor);

  window.addEventListener('keydown', (evt) => {
    if (evt.target.tagName === 'INPUT') return;
    if (evt.key === 'ArrowUp') {
      evt.preventDefault();
      if (state.collapsed) resetCollapse();
      state.rise = clampRise(state.rise + 0.25);
      updateUI(getAnalysis());
    } else if (evt.key === 'ArrowDown') {
      evt.preventDefault();
      if (state.collapsed) resetCollapse();
      state.rise = clampRise(state.rise - 0.25);
      updateUI(getAnalysis());
    } else if (evt.key === ' ') {
      evt.preventDefault();
      triggerTremor();
    }
  });

  // Expose API for tests & video capture
  window.RaisedCrownApp = {
    getState: () => ({
      rise: state.rise,
      buttress: state.buttress,
      collapsed: state.collapsed,
      tremorActive: state.tremorActive,
      survivedTremor: state.survivedTremor,
      analysis: getAnalysis(),
    }),
    setRise: (r) => {
      if (state.collapsed) resetCollapse();
      state.rise = clampRise(r);
      state.survivedTremor = false;
      updateUI(getAnalysis());
      render();
    },
    setButtress: (on) => {
      if (state.collapsed) resetCollapse();
      state.buttress = Boolean(on);
      state.survivedTremor = false;
      updateUI(getAnalysis());
      render();
    },
    triggerTremor,
    resetCollapse,
  };

  // Initial render
  updateUI(getAnalysis());
  render();
  requestAnimationFrame(tick);
})();
