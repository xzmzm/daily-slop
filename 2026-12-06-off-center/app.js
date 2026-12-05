/* Interactive canvas view and controls for Off-Center. */
(function () {
  'use strict';

  const M = window.OffCenterModel;
  const CAV = M.CAVITY;

  const state = {
    dish: 'bowl',       // 'bowl' | 'chocolate'
    spinning: true,     // turntable ON | OFF
    offset: 0.0,        // bowl center radius from turntable axis (0..9 cm)
    time: 60.0,         // cook elapsed time (0..60 s)
    showField: true,    // show standing-wave |E|^2 overlay
    playing: false,
    dragging: false,
    hoverTemp: null,
  };

  // Playback speed: 60 simulated seconds play in ~6.0 real seconds (10x real time)
  const PLAY_SPEED = 10.0;

  // DOM references
  const cavityCanvas = document.getElementById('cavity-canvas');
  const cavityCtx = cavityCanvas.getContext('2d');
  const detailCanvas = document.getElementById('detail-canvas');
  const detailCtx = detailCanvas.getContext('2d');
  const radialCanvas = document.getElementById('radial-canvas');
  const radialCtx = radialCanvas.getContext('2d');

  const offsetInput = document.getElementById('offset');
  const offsetOut = document.getElementById('offset-out');
  const offsetBlock = document.getElementById('offset-block');
  const timeInput = document.getElementById('time');
  const timeOut = document.getElementById('time-out');
  const playBtn = document.getElementById('play');
  const showFieldInput = document.getElementById('show-field');
  const presetBtns = Array.from(document.querySelectorAll('.preset'));
  const dishRadios = Array.from(document.querySelectorAll('input[name="dish"]'));
  const spinRadios = Array.from(document.querySelectorAll('input[name="spin"]'));

  const cavityMeta = document.getElementById('cavity-meta');
  const stageHint = document.getElementById('stage-hint');
  const inspectorTitle = document.getElementById('inspector-title');
  const probeReadout = document.getElementById('probe-readout');
  const avgReadout = document.getElementById('avg-readout');
  const meterSpan = document.getElementById('meter-span');
  const meterCenter = document.getElementById('meter-center');
  const statCenterLabel = document.getElementById('stat-center-label');
  const statCenter = document.getElementById('stat-center');
  const statSpread = document.getElementById('stat-spread');
  const statMin = document.getElementById('stat-min');
  const statMax = document.getElementById('stat-max');
  const radialLabel = document.getElementById('radial-label');
  const footprintMeta = document.getElementById('footprint-meta');
  const verdictEl = document.getElementById('verdict');

  // Cavity viewport mapping (cm -> canvas px)
  const PAD_X = 48;
  const PAD_Y = 36;
  const INNER_W = cavityCanvas.width - PAD_X * 2;
  const INNER_H = cavityCanvas.height - PAD_Y * 2;
  const PX_PER_CM = Math.min(INNER_W / CAV.lx, INNER_H / CAV.ly);
  const CAV_W_PX = CAV.lx * PX_PER_CM;
  const CAV_H_PX = CAV.ly * PX_PER_CM;
  const CAV_X0 = (cavityCanvas.width - CAV_W_PX) / 2;
  const CAV_Y0 = (cavityCanvas.height - CAV_H_PX) / 2;
  const CX = cavityCanvas.width / 2;
  const CY = cavityCanvas.height / 2;

  function cmToPx(xCm, yCm) {
    return [CX + xCm * PX_PER_CM, CY + yCm * PX_PER_CM];
  }

  function pxToCm(xPx, yPx) {
    return [(xPx - CX) / PX_PER_CM, (yPx - CY) / PX_PER_CM];
  }

  // Pre-render the static standing-wave intensity heatmap onto an offscreen canvas
  const fieldLayer = (function buildFieldLayer() {
    const off = document.createElement('canvas');
    off.width = Math.round(CAV_W_PX);
    off.height = Math.round(CAV_H_PX);
    const octx = off.getContext('2d');
    const img = octx.createImageData(off.width, off.height);
    const data = img.data;

    for (let py = 0; py < off.height; py += 1) {
      const yCm = ((py + 0.5) / off.height - 0.5) * CAV.ly;
      for (let px = 0; px < off.width; px += 1) {
        const xCm = ((px + 0.5) / off.width - 0.5) * CAV.lx;
        const val = Math.min(1, M.rawField(xCm, yCm));
        // Warm copper-amber glow on antinodes, deep slate-blue on nodes
        const idx = (py * off.width + px) * 4;
        const hot = Math.pow(val, 0.92);
        data[idx] = Math.round(28 + 215 * hot);
        data[idx + 1] = Math.round(44 + 108 * hot * (0.45 + 0.55 * hot));
        data[idx + 2] = Math.round(78 + 30 * (1 - hot));
        data[idx + 3] = Math.round(26 + 150 * hot);
      }
    }
    octx.putImageData(img, 0, 0);
    return off;
  })();

  // Offscreen buffers for bowl and chocolate thermal textures
  const bowlTex = document.createElement('canvas');
  const chocTex = document.createElement('canvas');

  let lastSim = null;
  let lastFrameTs = null;
  let rafId = null;

  function updateBowlTexture(sim) {
    const n = sim.gridN;
    if (bowlTex.width !== n || bowlTex.height !== n) {
      bowlTex.width = n;
      bowlTex.height = n;
    }
    const ctx = bowlTex.getContext('2d');
    const img = ctx.createImageData(n, n);
    const data = img.data;
    for (let i = 0; i < n * n; i += 1) {
      const p = i * 4;
      const rgb = M.thermalColor(sim.temps[i]);
      data[p] = rgb[0];
      data[p + 1] = rgb[1];
      data[p + 2] = rgb[2];
      data[p + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
  }

  function updateChocolateTexture(sim) {
    const { cols, rows } = sim;
    if (chocTex.width !== cols || chocTex.height !== rows) {
      chocTex.width = cols;
      chocTex.height = rows;
    }
    const ctx = chocTex.getContext('2d');
    const img = ctx.createImageData(cols, rows);
    const data = img.data;
    for (let i = 0; i < cols * rows; i += 1) {
      const t = sim.temps[i];
      const p = i * 4;
      // Blend from rich dark chocolate solid (#3b2419) into glossy molten amber-orange above 34 C
      if (t < CAV.chocMeltTemp) {
        const u = Math.max(0, (t - 20) / (CAV.chocMeltTemp - 20));
        data[p] = Math.round(52 + 24 * u);
        data[p + 1] = Math.round(33 + 15 * u);
        data[p + 2] = Math.round(24 + 10 * u);
        data[p + 3] = 255;
      } else {
        const u = Math.min(1, (t - CAV.chocMeltTemp) / 30);
        data[p] = Math.round(126 + 114 * u);
        data[p + 1] = Math.round(62 + 92 * u);
        data[p + 2] = Math.round(32 + 28 * u);
        data[p + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
  }

  function drawCavity(sim) {
    const ctx = cavityCtx;
    const W = cavityCanvas.width;
    const H = cavityCanvas.height;
    ctx.clearRect(0, 0, W, H);

    // Outer chassis frame
    ctx.fillStyle = '#14171c';
    ctx.fillRect(0, 0, W, H);

    // Brushed interior wall
    ctx.fillStyle = '#1e232b';
    ctx.fillRect(CAV_X0, CAV_Y0, CAV_W_PX, CAV_H_PX);

    // Standing-wave field overlay
    if (state.showField) {
      ctx.save();
      ctx.drawImage(fieldLayer, CAV_X0, CAV_Y0, CAV_W_PX, CAV_H_PX);

      // Mark the center cold node line x = 0 clearly
      ctx.strokeStyle = 'rgba(130, 198, 255, 0.42)';
      ctx.lineWidth = 1.25;
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.moveTo(CX, CAV_Y0 + 4);
      ctx.lineTo(CX, CAV_Y0 + CAV_H_PX - 4);
      ctx.stroke();
      ctx.setLineDash([]);

      // Subtle antinode ticks along the top edge of the cavity
      ctx.fillStyle = 'rgba(255, 200, 138, 0.72)';
      ctx.font = '600 10px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.textAlign = 'center';
      for (let k = 0; k < 6; k += 1) {
        const xCm = (k + 0.5) * M.HALF_GUIDE_WAVELENGTH_CM - CAV.lx / 2;
        const [px] = cmToPx(xCm, 0);
        ctx.fillRect(px - 0.75, CAV_Y0, 1.5, 6);
      }
      ctx.fillStyle = 'rgba(155, 212, 255, 0.78)';
      ctx.fillText('COLD NODE (x = 0)', CX, CAV_Y0 + 18);
      ctx.restore();
    }

    // Cavity metal rim
    ctx.strokeStyle = '#525a67';
    ctx.lineWidth = 2;
    ctx.strokeRect(CAV_X0, CAV_Y0, CAV_W_PX, CAV_H_PX);

    // Right-wall magnetron waveguide slot
    const wgH = 92;
    const wgY = CY - wgH / 2;
    ctx.fillStyle = '#d14d28';
    ctx.fillRect(CAV_X0 + CAV_W_PX - 2, wgY, 7, wgH);
    ctx.save();
    ctx.translate(CAV_X0 + CAV_W_PX + 23, CY);
    ctx.rotate(-Math.PI / 2);
    ctx.fillStyle = '#c8cfd9';
    ctx.font = '600 10.5px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.textAlign = 'center';
    ctx.fillText('2.45 GHz FEED', 0, 0);
    ctx.restore();

    // Door label along bottom
    ctx.fillStyle = '#8b93a0';
    ctx.font = '600 10.5px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.textAlign = 'center';
    ctx.fillText('OVEN DOOR (FRONT)', CX, CAV_Y0 + CAV_H_PX + 21);

    // Dimension tag top-left
    ctx.textAlign = 'left';
    ctx.fillText('38.2 cm', CAV_X0, CAV_Y0 - 11);
    ctx.textAlign = 'right';
    ctx.fillText('λg/2 = 6.37 cm', CAV_X0 + CAV_W_PX, CAV_Y0 - 11);

    // Glass turntable platter (28 cm diameter)
    const rPlatePx = CAV.plateRadius * PX_PER_CM;
    ctx.save();
    ctx.beginPath();
    ctx.arc(CX, CY, rPlatePx, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(210, 232, 244, 0.09)';
    ctx.fill();
    ctx.lineWidth = 2.2;
    ctx.strokeStyle = 'rgba(212, 234, 245, 0.48)';
    ctx.stroke();

    // Rotating radial ribs on the glass platter so rotation is unmistakably visible
    ctx.save();
    ctx.translate(CX, CY);
    ctx.rotate(sim.angle);
    ctx.strokeStyle = 'rgba(212, 234, 245, 0.14)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 6; i += 1) {
      const a = (i * Math.PI) / 3;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 18, Math.sin(a) * 18);
      ctx.lineTo(Math.cos(a) * (rPlatePx - 6), Math.sin(a) * (rPlatePx - 6));
      ctx.stroke();
    }
    // Small rim tick mark to follow rotation
    ctx.fillStyle = 'rgba(225, 242, 250, 0.65)';
    ctx.beginPath();
    ctx.arc(rPlatePx - 7, 0, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Concentric radius guide rings (4.5 cm and 9 cm)
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.15)';
    ctx.lineWidth = 1;
    ctx.setLineDash([3, 4]);
    [4.5, 9.0].forEach((rCm) => {
      ctx.beginPath();
      ctx.arc(CX, CY, rCm * PX_PER_CM, 0, Math.PI * 2);
      ctx.stroke();
    });
    ctx.setLineDash([]);

    // Turntable center drive axle
    ctx.fillStyle = '#9aa6b4';
    ctx.beginPath();
    ctx.arc(CX, CY, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#171a20';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();

    if (sim.dish === 'bowl') {
      drawBowlOnTurntable(ctx, sim);
    } else {
      drawChocolateOnTurntable(ctx, sim);
    }
  }

  function drawBowlOnTurntable(ctx, sim) {
    const rOffPx = sim.offset * PX_PER_CM;
    const rBowlPx = CAV.bowlRadius * PX_PER_CM;

    // Orbit path of bowl center
    if (sim.offset > 0.2) {
      ctx.save();
      ctx.strokeStyle = sim.spinning
        ? 'rgba(255, 244, 214, 0.72)'
        : 'rgba(255, 244, 214, 0.26)';
      ctx.lineWidth = 1.6;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.arc(CX, CY, rOffPx, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    // Current bowl position on the rotating platter
    const bx = CX + rOffPx * Math.cos(sim.angle);
    const by = CY + rOffPx * Math.sin(sim.angle);

    // Offset radius arm from axle to bowl center
    if (sim.offset > 0.35) {
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.52)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(CX, CY);
      ctx.lineTo(bx, by);
      ctx.stroke();
      ctx.restore();
    }

    // Drop shadow
    ctx.save();
    ctx.translate(bx, by);
    ctx.beginPath();
    ctx.arc(2, 4, rBowlPx + 7, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
    ctx.fill();

    // Ceramic rim
    ctx.beginPath();
    ctx.arc(0, 0, rBowlPx + 6.5, 0, Math.PI * 2);
    ctx.fillStyle = '#f2ede2';
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = '#bfb6a4';
    ctx.stroke();

    // Rotated thermal soup interior
    ctx.save();
    ctx.rotate(sim.angle);
    ctx.beginPath();
    ctx.arc(0, 0, rBowlPx, 0, Math.PI * 2);
    ctx.clip();
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(bowlTex, -rBowlPx, -rBowlPx, rBowlPx * 2, rBowlPx * 2);
    ctx.restore();

    // Inner lip ring
    ctx.beginPath();
    ctx.arc(0, 0, rBowlPx, 0, Math.PI * 2);
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = 'rgba(24, 20, 18, 0.42)';
    ctx.stroke();

    // Center dot inside bowl
    ctx.beginPath();
    ctx.arc(0, 0, 2.5, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(20, 20, 20, 0.7)';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Subtle rising steam arcs if max > 76 C
    if (sim.stats.max > 76) {
      const alpha = Math.min(0.65, (sim.stats.max - 76) / 36);
      ctx.strokeStyle = `rgba(255, 250, 240, ${alpha.toFixed(2)})`;
      ctx.lineWidth = 1.5;
      ctx.lineCap = 'round';
      const phase = sim.time * 0.45;
      for (let i = -1; i <= 1; i += 1) {
        const sx = i * 16;
        const sy = -10 + Math.sin(phase + i * 2) * 3;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.quadraticCurveTo(sx - 5, sy - 9, sx + 2, sy - 18);
        ctx.stroke();
      }
    }

    // Crisp tag under bowl showing offset
    ctx.fillStyle = 'rgba(20, 23, 28, 0.82)';
    const label = sim.offset < 0.05 ? 'r = 0 cm' : `r = ${sim.offset.toFixed(1)} cm`;
    ctx.font = '600 11px ui-monospace, SFMono-Regular, Menlo, monospace';
    const tw = ctx.measureText(label).width + 12;
    const tagY = rBowlPx + 12;
    ctx.fillRect(-tw / 2, tagY, tw, 18);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.24)';
    ctx.lineWidth = 1;
    ctx.strokeRect(-tw / 2, tagY, tw, 18);
    ctx.fillStyle = '#f6f2e9';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, 0, tagY + 9.5);
    ctx.restore();
  }

  function drawChocolateOnTurntable(ctx, sim) {
    const barW = CAV.chocLength * PX_PER_CM;
    const barH = CAV.chocWidth * PX_PER_CM;

    ctx.save();
    ctx.translate(CX, CY);
    ctx.rotate(sim.angle);

    // Shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.44)';
    ctx.fillRect(-barW / 2 + 3, -barH / 2 + 5, barW, barH);

    // Chocolate thermal texture
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(chocTex, -barW / 2, -barH / 2, barW, barH);

    // Scored chocolate squares grid (8 x 2 squares)
    ctx.strokeStyle = 'rgba(24, 12, 8, 0.42)';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(-barW / 2, -barH / 2, barW, barH);
    for (let i = 1; i < 8; i += 1) {
      const gx = -barW / 2 + (barW * i) / 8;
      ctx.beginPath();
      ctx.moveTo(gx, -barH / 2);
      ctx.lineTo(gx, barH / 2);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(-barW / 2, 0);
    ctx.lineTo(barW / 2, 0);
    ctx.stroke();

    // Peak-to-peak caliper when turntable is off and melted peaks are clear
    if (!sim.spinning && sim.peaks.length >= 2) {
      const p1 = sim.peaks[1] !== undefined && sim.peaks.length >= 3 ? sim.peaks[1] : sim.peaks[0];
      const p2 = sim.peaks[1] !== undefined && sim.peaks.length >= 3 ? sim.peaks[2] : sim.peaks[1];
      const x1 = p1 * PX_PER_CM;
      const x2 = p2 * PX_PER_CM;
      const cyLine = -barH / 2 - 22;

      ctx.strokeStyle = '#ffdf9e';
      ctx.fillStyle = '#ffdf9e';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(x1, -barH / 2 - 4);
      ctx.lineTo(x1, cyLine - 5);
      ctx.moveTo(x2, -barH / 2 - 4);
      ctx.lineTo(x2, cyLine - 5);
      ctx.moveTo(x1, cyLine);
      ctx.lineTo(x2, cyLine);
      ctx.stroke();

      const spacing = Math.abs(p2 - p1);
      const pill = `d = ${spacing.toFixed(2)} cm (λg/2)`;
      ctx.font = '600 11.5px ui-monospace, SFMono-Regular, Menlo, monospace';
      const pw = ctx.measureText(pill).width + 14;
      const midX = (x1 + x2) / 2;
      ctx.fillStyle = 'rgba(20, 23, 28, 0.9)';
      ctx.fillRect(midX - pw / 2, cyLine - 26, pw, 20);
      ctx.strokeStyle = '#ffdf9e';
      ctx.lineWidth = 1;
      ctx.strokeRect(midX - pw / 2, cyLine - 26, pw, 20);
      ctx.fillStyle = '#ffdf9e';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(pill, midX, cyLine - 15.5);
    }

    ctx.restore();
  }

  // Enlarged upright thermal map (for soup) or 1D temperature cross-section (for chocolate)
  function drawDetail(sim) {
    const ctx = detailCtx;
    const W = detailCanvas.width;
    const H = detailCanvas.height;
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = '#171a20';
    ctx.fillRect(0, 0, W, H);

    if (sim.dish === 'bowl') {
      const cx = W / 2;
      const cy = H / 2;
      const rPx = 68;

      // Ceramic outer rim
      ctx.beginPath();
      ctx.arc(cx, cy, rPx + 8, 0, Math.PI * 2);
      ctx.fillStyle = '#f2ede2';
      ctx.fill();
      ctx.strokeStyle = '#aba18f';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Upright bowl thermal map (left = inner edge toward axle, right = outer rim)
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, rPx, 0, Math.PI * 2);
      ctx.clip();
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(bowlTex, cx - rPx, cy - rPx, rPx * 2, rPx * 2);
      ctx.restore();

      // Subtle center crosshair
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(cx - 7, cy);
      ctx.lineTo(cx + 7, cy);
      ctx.moveTo(cx, cy - 7);
      ctx.lineTo(cx, cy + 7);
      ctx.stroke();

      // Coldest and hottest dot markers
      const toDetail = (pt) => [
        cx + (pt.bx / CAV.bowlRadius) * rPx,
        cy + (pt.by / CAV.bowlRadius) * rPx,
      ];
      const [minX, minY] = toDetail(sim.stats.minPt);
      const [maxX, maxY] = toDetail(sim.stats.maxPt);

      ctx.fillStyle = '#7ec8ff';
      ctx.beginPath();
      ctx.arc(minX, minY, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#111';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      ctx.fillStyle = '#ffefbd';
      ctx.beginPath();
      ctx.arc(maxX, maxY, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#7a190c';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      // Side direction annotations
      ctx.fillStyle = '#9aa3b2';
      ctx.font = '600 10px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.textAlign = 'left';
      ctx.fillText('← AXLE', 10, H - 10);
      ctx.textAlign = 'right';
      ctx.fillText('RIM →', W - 10, H - 10);

      // Center temp badge top-left
      ctx.textAlign = 'left';
      ctx.fillStyle = '#e7edf5';
      ctx.fillText(`CENTER ${sim.stats.center.toFixed(1)} °C`, 10, 16);
    } else {
      // Chocolate bar midline temperature curve
      const padL = 36;
      const padR = 14;
      const padT = 22;
      const padB = 26;
      const plotW = W - padL - padR;
      const plotH = H - padT - padB;

      // Grid lines (20, 34 melt, 60, 80 C)
      const tMin = 15;
      const tMax = 80;
      const yFor = (t) => padT + plotH * (1 - (t - tMin) / (tMax - tMin));

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
      ctx.lineWidth = 1;
      [20, 40, 60, 80].forEach((temp) => {
        const y = yFor(temp);
        ctx.beginPath();
        ctx.moveTo(padL, y);
        ctx.lineTo(W - padR, y);
        ctx.stroke();
        ctx.fillStyle = '#8b93a0';
        ctx.font = '600 9.5px ui-monospace, SFMono-Regular, Menlo, monospace';
        ctx.textAlign = 'right';
        ctx.fillText(`${temp}°`, padL - 6, y + 3);
      });

      // Melt threshold dashed line (34 C)
      const yMelt = yFor(CAV.chocMeltTemp);
      ctx.strokeStyle = 'rgba(255, 198, 108, 0.58)';
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(padL, yMelt);
      ctx.lineTo(W - padR, yMelt);
      ctx.stroke();
      ctx.setLineDash([]);

      // Midline temperature curve
      ctx.beginPath();
      for (let i = 0; i < sim.cols; i += 1) {
        const x = padL + (i / (sim.cols - 1)) * plotW;
        const y = yFor(sim.midline[i]);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = '#f28c45';
      ctx.lineWidth = 2.4;
      ctx.stroke();

      // Melt badge pill (top-right, clear of curve)
      ctx.fillStyle = 'rgba(23, 26, 32, 0.88)';
      ctx.fillRect(W - padR - 80, padT - 14, 80, 15);
      ctx.fillStyle = '#ffc66c';
      ctx.textAlign = 'right';
      ctx.fillText('MELTS 34 °C', W - padR - 2, padT - 3);

      // Axis ticks (-12, 0, +12 cm)
      ctx.fillStyle = '#8b93a0';
      ctx.textAlign = 'left';
      ctx.fillText('-12 cm', padL, H - 8);
      ctx.textAlign = 'center';
      ctx.fillText('0 cm (node)', padL + plotW / 2, H - 8);
      ctx.textAlign = 'right';
      ctx.fillText('+12 cm', W - padR, H - 8);
    }
  }

  function drawRadialChart(sim) {
    const ctx = radialCtx;
    const W = radialCanvas.width;
    const H = radialCanvas.height;
    ctx.clearRect(0, 0, W, H);

    const padL = 26;
    const padR = 12;
    const padT = 12;
    const padB = 20;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;

    const xForR = (r) => padL + (r / CAV.plateRadius) * plotW;
    const yForI = (v) => padT + plotH * (1 - Math.min(1.5, Math.max(0, v)) / 1.5);

    // Reference line at mean = 1.0x
    const yMean = yForI(1.0);
    ctx.strokeStyle = 'rgba(88, 92, 99, 0.35)';
    ctx.setLineDash([3, 3]);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(padL, yMean);
    ctx.lineTo(W - padR, yMean);
    ctx.stroke();
    ctx.setLineDash([]);

    // Shaded radial footprint for bowl (or chocolate half-length)
    const rLow = sim.dish === 'bowl' ? Math.max(0, sim.offset - CAV.bowlRadius) : 0;
    const rHigh = sim.dish === 'bowl'
      ? Math.min(CAV.plateRadius, sim.offset + CAV.bowlRadius)
      : CAV.chocLength / 2;

    ctx.fillStyle = 'rgba(209, 77, 40, 0.17)';
    ctx.fillRect(xForR(rLow), padT, xForR(rHigh) - xForR(rLow), plotH);
    ctx.strokeStyle = 'rgba(209, 77, 40, 0.45)';
    ctx.lineWidth = 1;
    ctx.strokeRect(xForR(rLow), padT, xForR(rHigh) - xForR(rLow), plotH);

    // Bessel-averaged radial intensity curve I_bar(R)
    ctx.beginPath();
    M.RADIAL_PROFILE.forEach((pt, idx) => {
      const x = xForR(pt.r);
      const y = yForI(pt.intensity);
      if (idx === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.strokeStyle = '#1b1e23';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Mark bowl center radius on the curve
    if (sim.dish === 'bowl') {
      const centerI = M.radialAverageIntensity(sim.offset, 90);
      const cx = xForR(sim.offset);
      const cy = yForI(centerI);
      ctx.fillStyle = '#d14d28';
      ctx.beginPath();
      ctx.arc(cx, cy, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 1.3;
      ctx.stroke();
    }

    // Labels
    ctx.fillStyle = '#585c63';
    ctx.font = '600 9.5px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.textAlign = 'right';
    ctx.fillText('1×', padL - 5, yMean + 3);
    ctx.textAlign = 'center';
    ctx.fillText('0 cm', xForR(0), H - 5);
    ctx.fillText('7 cm', xForR(7), H - 5);
    ctx.fillText('14 cm', xForR(14) - 6, H - 5);
  }

  function buildVerdict(sim) {
    if (sim.time < 0.5) {
      return 'Press “Replay 60 s cook” or drag the timer to heat the dish.';
    }
    if (sim.dish === 'chocolate') {
      if (!sim.spinning) {
        const cEst = (sim.apparentSpeedMs / 1e8).toFixed(2);
        return `Four melted stripes appear ${sim.peakSpacingCm.toFixed(2)} cm apart (λg/2) — giving 2df ≈ ${cEst} × 10⁸ m/s, while the center stays solid.`;
      }
      return 'Spinning smears the standing-wave stripes into warm rings, but the center axle still stays below melting point.';
    }
    if (!sim.spinning) {
      return `With the turntable stopped, stationary bands push hot spots to ${sim.stats.max.toFixed(0)} °C while cold troughs stay at ${sim.stats.min.toFixed(0)} °C (${sim.stats.spread.toFixed(1)} °C spread).`;
    }
    if (sim.offset < 0.5) {
      return `Dead center stays pinned on the cold node (${sim.stats.center.toFixed(1)} °C) while the outer ring hits ${sim.stats.max.toFixed(1)} °C. Slide the bowl past 4.5 cm to clear the axle.`;
    }
    if (sim.offset <= CAV.bowlRadius + 0.2) {
      return `At ${sim.offset.toFixed(1)} cm offset, the bowl’s inner edge still grazes the center node, keeping the coldest spot at ${sim.stats.min.toFixed(1)} °C.`;
    }
    const baseCenter = M.simulateBowl({ offset: 0, spinning: true, time: sim.time });
    const drop = Math.max(0, baseCenter.stats.spread - sim.stats.spread);
    return `Clearing the axle cuts the temperature spread by ${drop.toFixed(1)} °C (from ${baseCenter.stats.spread.toFixed(1)} °C to ${sim.stats.spread.toFixed(1)} °C), and lifts the bowl center to ${sim.stats.center.toFixed(1)} °C.`;
  }

  function syncControls() {
    offsetInput.value = state.offset.toFixed(1);
    offsetOut.textContent = `${state.offset.toFixed(1)} cm`;
    timeInput.value = state.time.toFixed(1);
    timeOut.textContent = `${state.time.toFixed(1)} s`;
    showFieldInput.checked = state.showField;

    offsetBlock.classList.toggle('is-disabled', state.dish === 'chocolate');

    dishRadios.forEach((r) => {
      r.checked = r.value === state.dish;
    });
    spinRadios.forEach((r) => {
      r.checked = r.value === (state.spinning ? 'on' : 'off');
    });

    presetBtns.forEach((btn) => {
      const target = Number(btn.dataset.offset);
      btn.classList.toggle('is-active', state.dish === 'bowl' && Math.abs(state.offset - target) < 0.25);
    });

    playBtn.textContent = state.playing
      ? 'Pause cook'
      : state.time >= CAV.maxTime - 0.1
        ? 'Replay 60 s cook'
        : 'Resume cook';
    playBtn.classList.toggle('is-running', state.playing);

    cavityMeta.textContent = `38.2 × 31.8 cm · 2.45 GHz · ${state.spinning ? '5 RPM' : 'STOPPED'}`;
    stageHint.textContent = state.dish === 'bowl'
      ? 'Drag the bowl directly on the turntable to change its radius from the center axle.'
      : 'A 24 cm dark chocolate bar reveals the 2.45 GHz standing-wave peaks when the turntable is stopped.';
  }

  function render() {
    syncControls();
    const sim = state.dish === 'bowl'
      ? M.simulateBowl({ offset: state.offset, spinning: state.spinning, time: state.time })
      : M.simulateChocolate({ spinning: state.spinning, time: state.time });
    lastSim = sim;

    if (sim.dish === 'bowl') {
      updateBowlTexture(sim);
      inspectorTitle.textContent = 'Bowl thermal map';
      statCenterLabel.textContent = 'Bowl center';
      radialLabel.textContent = 'Turn-averaged heat by radius';
      const rLo = Math.max(0, sim.offset - CAV.bowlRadius);
      const rHi = Math.min(CAV.plateRadius, sim.offset + CAV.bowlRadius);
      footprintMeta.textContent = `R = ${rLo.toFixed(1)}–${rHi.toFixed(1)} cm`;
    } else {
      updateChocolateTexture(sim);
      inspectorTitle.textContent = 'Midline heat profile';
      statCenterLabel.textContent = 'Bar center';
      radialLabel.textContent = 'Radial turn average (for comparison)';
      footprintMeta.textContent = `R = 0.0–${(CAV.chocLength / 2).toFixed(1)} cm`;
    }

    drawCavity(sim);
    drawDetail(sim);
    drawRadialChart(sim);

    const s = sim.stats;
    statCenter.textContent = `${s.center.toFixed(1)} °C`;
    statSpread.textContent = `${s.spread.toFixed(1)} °C`;
    statMin.textContent = `${s.min.toFixed(1)} °C`;
    statMax.textContent = `${s.max.toFixed(1)} °C`;
    avgReadout.textContent = `Avg ${s.avg.toFixed(1)} °C`;

    const pct = (t) => `${Math.max(0, Math.min(100, ((t - 20) / 80) * 100)).toFixed(1)}%`;
    const leftPct = Math.max(0, Math.min(100, ((s.min - 20) / 80) * 100));
    const rightPct = Math.max(0, Math.min(100, ((s.max - 20) / 80) * 100));
    meterSpan.style.left = `${leftPct.toFixed(1)}%`;
    meterSpan.style.width = `${Math.max(1.5, rightPct - leftPct).toFixed(1)}%`;
    meterCenter.style.left = pct(s.center);

    if (state.hoverTemp === null) {
      probeReadout.textContent = sim.dish === 'bowl' ? 'Hover map to probe' : `Melts at ${CAV.chocMeltTemp} °C`;
    }
    verdictEl.textContent = buildVerdict(sim);
  }

  function tick(ts) {
    if (!state.playing) {
      lastFrameTs = null;
      return;
    }
    if (lastFrameTs === null) lastFrameTs = ts;
    const dtReal = Math.min(0.1, (ts - lastFrameTs) / 1000);
    lastFrameTs = ts;

    state.time = Math.min(CAV.maxTime, state.time + dtReal * PLAY_SPEED);
    if (state.time >= CAV.maxTime) {
      state.playing = false;
      render();
      return;
    }
    render();
    rafId = window.requestAnimationFrame(tick);
  }

  function startPlayback() {
    if (state.time >= CAV.maxTime - 0.1) {
      state.time = 0;
    }
    state.playing = true;
    lastFrameTs = null;
    render();
    if (rafId) window.cancelAnimationFrame(rafId);
    rafId = window.requestAnimationFrame(tick);
  }

  function pausePlayback() {
    state.playing = false;
    lastFrameTs = null;
    if (rafId) window.cancelAnimationFrame(rafId);
    rafId = null;
    render();
  }

  // Event listeners
  dishRadios.forEach((radio) => {
    radio.addEventListener('change', () => {
      state.dish = radio.value;
      // Classic chocolate bar test defaults to turntable stopped so stripes appear immediately
      if (state.dish === 'chocolate') {
        state.spinning = false;
      } else {
        state.spinning = true;
      }
      state.hoverTemp = null;
      render();
    });
  });

  spinRadios.forEach((radio) => {
    radio.addEventListener('change', () => {
      state.spinning = radio.value === 'on';
      render();
    });
  });

  offsetInput.addEventListener('input', () => {
    state.offset = Number(offsetInput.value);
    render();
  });

  presetBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      state.dish = 'bowl';
      state.offset = Number(btn.dataset.offset);
      render();
    });
  });

  timeInput.addEventListener('input', () => {
    if (state.playing) pausePlayback();
    state.time = Number(timeInput.value);
    render();
  });

  playBtn.addEventListener('click', () => {
    if (state.playing) pausePlayback();
    else startPlayback();
  });

  showFieldInput.addEventListener('change', () => {
    state.showField = showFieldInput.checked;
    render();
  });

  // Direct drag of the soup bowl on the turntable canvas
  function pointerToCanvas(canvas, evt) {
    const rect = canvas.getBoundingClientRect();
    return [
      ((evt.clientX - rect.left) / rect.width) * canvas.width,
      ((evt.clientY - rect.top) / rect.height) * canvas.height,
    ];
  }

  function updateOffsetFromPointer(evt) {
    const [px, py] = pointerToCanvas(cavityCanvas, evt);
    const [xCm, yCm] = pxToCm(px, py);
    const dist = Math.hypot(xCm, yCm);
    state.offset = Math.round(Math.min(CAV.maxOffset, Math.max(0, dist)) * 10) / 10;
    render();
  }

  cavityCanvas.addEventListener('pointerdown', (evt) => {
    if (state.dish !== 'bowl') return;
    state.dragging = true;
    cavityCanvas.classList.add('is-dragging');
    cavityCanvas.setPointerCapture(evt.pointerId);
    updateOffsetFromPointer(evt);
  });

  cavityCanvas.addEventListener('pointermove', (evt) => {
    if (!state.dragging) return;
    updateOffsetFromPointer(evt);
  });

  function stopDrag() {
    if (!state.dragging) return;
    state.dragging = false;
    cavityCanvas.classList.remove('is-dragging');
  }

  cavityCanvas.addEventListener('pointerup', stopDrag);
  cavityCanvas.addEventListener('pointercancel', stopDrag);

  // Hover temperature probe on the enlarged bowl thermal map
  detailCanvas.addEventListener('pointermove', (evt) => {
    if (!lastSim || lastSim.dish !== 'bowl') return;
    const [px, py] = pointerToCanvas(detailCanvas, evt);
    const cx = detailCanvas.width / 2;
    const cy = detailCanvas.height / 2;
    const rPx = 68;
    const nx = (px - cx) / rPx;
    const ny = (py - cy) / rPx;
    if (nx * nx + ny * ny > 1) {
      state.hoverTemp = null;
      probeReadout.textContent = 'Hover map to probe';
      return;
    }
    const ix = Math.round(((nx + 1) / 2) * (lastSim.gridN - 1));
    const iy = Math.round(((ny + 1) / 2) * (lastSim.gridN - 1));
    const t = lastSim.temps[iy * lastSim.gridN + ix];
    if (Number.isFinite(t)) {
      state.hoverTemp = t;
      probeReadout.textContent = `Probe: ${t.toFixed(1)} °C`;
    }
  });

  detailCanvas.addEventListener('pointerleave', () => {
    state.hoverTemp = null;
    if (lastSim && lastSim.dish === 'bowl') {
      probeReadout.textContent = 'Hover map to probe';
    }
  });

  // Expose deterministic hooks for automated verification and video capture
  window.OffCenterApp = {
    getState: () => ({ ...state }),
    getSim: () => lastSim,
    setState: (patch) => {
      Object.assign(state, patch);
      render();
    },
    step: (dtSimSec) => {
      state.time = Math.min(CAV.maxTime, Math.max(0, state.time + dtSimSec));
      render();
    },
    play: startPlayback,
    pause: pausePlayback,
    render,
  };

  render();
})();
