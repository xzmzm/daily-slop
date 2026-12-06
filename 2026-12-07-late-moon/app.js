(function () {
  'use strict';

  const Model = window.LateMoonModel;

  const state = {
    law: 'modern',
    phiDeg: 96,
    watchMin: 10.0,
    showStations: true,
    wavePhase: 0.35,
    animMode: null, // 'eclipse' | 'year' | null
    lastTs: 0,
  };

  // DOM references
  const orbitCanvas = document.getElementById('orbit-canvas');
  const eyepieceCanvas = document.getElementById('eyepiece-canvas');
  const curveCanvas = document.getElementById('curve-canvas');

  const lawInputs = Array.from(document.querySelectorAll('input[name="law"]'));
  const phiInput = document.getElementById('phi');
  const phiOut = document.getElementById('phi-out');
  const presetBtns = Array.from(document.querySelectorAll('.preset'));
  const playYearBtn = document.getElementById('play-year');
  const watchInput = document.getElementById('watch');
  const watchOut = document.getElementById('watch-out');
  const playEclipseBtn = document.getElementById('play-eclipse');
  const showConesInput = document.getElementById('show-cones');

  const orbitMeta = document.getElementById('orbit-meta');
  const eyepieceTitle = document.getElementById('eyepiece-title');
  const clockReadout = document.getElementById('clock-readout');
  const statDelay = document.getElementById('stat-delay');
  const statDrift = document.getElementById('stat-drift');
  const statDist = document.getElementById('stat-dist');
  const statForty = document.getElementById('stat-forty');
  const lawMeta = document.getElementById('law-meta');
  const verdictEl = document.getElementById('verdict');

  const LOGICAL_DIMS = new Map();
  for (const c of [orbitCanvas, eyepieceCanvas, curveCanvas]) {
    LOGICAL_DIMS.set(c, {
      w: Number(c.getAttribute('width')),
      h: Number(c.getAttribute('height')),
    });
  }

  function getLogicalSize(canvas) {
    return LOGICAL_DIMS.get(canvas);
  }

  function setupHiDpi(canvas) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const { w, h } = getLogicalSize(canvas);
    const targetW = Math.round(w * dpr);
    const targetH = Math.round(h * dpr);
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { ctx, w, h };
  }

  // Schematic layout constants on #orbit-canvas (650 x 528)
  const ORBIT_GEOM = {
    sunX: 168,
    sunY: 264,
    auPx: 74, // 1 AU radius = 74 px; Jupiter schematic center at x = 548 (~5.14 schematic AU)
    jupX: 548,
    jupY: 264,
    jupDiskR: 17,
    ioOrbitR: 46,
  };

  function stationTagForPhi(phiDeg) {
    const p = Model.normalizePhi(phiDeg);
    if (p <= 6 || p >= 354) return ' · E';
    if (Math.abs(p - 38) <= 5) return ' · F';
    if (Math.abs(p - 96) <= 5) return ' · G';
    if (Math.abs(p - 180) <= 7) return ' · H';
    if (Math.abs(p - 264) <= 5) return ' · K';
    return p < 180 ? ' · Rec' : ' · App';
  }

  function syncControls(snap) {
    for (const input of lawInputs) {
      const active = input.value === state.law;
      input.checked = active;
      if (input.parentElement) {
        input.parentElement.classList.toggle('is-active', active);
      }
    }
    phiInput.value = String(snap.pos.phiDeg);
    phiOut.textContent = `${snap.pos.phiDeg.toFixed(1)}°${stationTagForPhi(snap.pos.phiDeg)}`;

    for (const btn of presetBtns) {
      const target = Number(btn.dataset.phi);
      const diff = Math.min(
        Math.abs(snap.pos.phiDeg - target),
        360 - Math.abs(snap.pos.phiDeg - target)
      );
      btn.classList.toggle('is-active', diff <= 2.0);
    }

    watchInput.value = String(state.watchMin);
    const wSign = state.watchMin > 0.04 ? '+' : state.watchMin < -0.04 ? '−' : '';
    watchOut.textContent = `${wSign}${Math.abs(state.watchMin).toFixed(1)} min`;
    showConesInput.checked = state.showStations;

    playYearBtn.textContent =
      state.animMode === 'year' ? 'Pause synodic sweep' : 'Sweep 399-day synodic year';
    playEclipseBtn.textContent =
      state.animMode === 'eclipse' ? 'Pause eyepiece replay' : 'Replay eclipse in eyepiece';

    const extraSign = snap.pos.extraDistanceAu >= 0.005 ? '+' : '';
    orbitMeta.textContent = `d = ${snap.pos.distanceAu.toFixed(2)} AU · ${extraSign}${snap.pos.extraDistanceAu.toFixed(2)} AU vs opp`;
    eyepieceTitle.textContent = `Paris eyepiece · ${snap.vis.shortLabel}`;
    clockReadout.textContent = `Clock ${Model.formatClockTime(snap.eye.timetableClockSec)}`;

    statDelay.textContent = Model.formatSignedDuration(snap.delaySec);
    statDelay.className = snap.delaySec > 5 ? 'accent' : '';

    statDrift.textContent = Model.formatSignedDuration(snap.drift1Sec, true);
    statDrift.className =
      snap.drift1Sec > 0.2 ? 'accent' : snap.drift1Sec < -0.2 ? 'cool' : '';

    statDist.textContent = `${snap.pos.distanceAu.toFixed(2)} AU`;

    statForty.textContent = Model.formatSignedDuration(snap.drift40Sec);
    statForty.className =
      snap.drift40Sec > 5 ? 'accent' : snap.drift40Sec < -5 ? 'cool' : '';

    if (state.law === 'infinite') {
      lawMeta.textContent = 'c = ∞ · 0m 00s';
    } else if (state.law === 'romer') {
      lawMeta.textContent = '226,660 km/s · 22m 00s';
    } else {
      lawMeta.textContent = '299,792 km/s · 16m 38s';
    }

    verdictEl.textContent = buildVerdict(snap);
  }

  function buildVerdict(snap) {
    if (state.law === 'infinite') {
      return 'Under Descartes and Cassini’s instantaneous-light assumption (c = ∞), distance adds zero travel time: Io crosses the shadow edge on the dot at 17:25:45 all year round.';
    }
    if (snap.vis.kind === 'glare') {
      const fullLag = Model.formatSignedDuration(snap.delaySec);
      return `Near conjunction H (${snap.pos.distanceAu.toFixed(2)} AU), Earth sits a full orbit diameter farther than opposition (${fullLag} light delay), though solar glare hides Jupiter from the telescope.`;
    }
    if (snap.vis.kind === 'opposition') {
      return `At opposition E (${snap.pos.distanceAu.toFixed(2)} AU), Earth is closest to Jupiter and sets the baseline timetable (0 s lag), while Jupiter’s disk nearly covers both edges of its shadow cone.`;
    }
    const obsClock = Model.formatClockTime(snap.eye.observedEventClockSec);
    const lagText = Model.formatSignedDuration(snap.delaySec);
    const driftText = Model.formatSignedDuration(snap.drift1Sec, true);
    if (snap.vis.kind === 'emersion') {
      return `Earth is ${snap.pos.extraDistanceAu.toFixed(2)} AU farther than opposition and receding (${driftText} per Io orbit). Jupiter hides entry C, and emersion D arrives at ${obsClock} (${lagText} behind the 17:25:45 table).`;
    }
    return `Approaching Jupiter on the morning side (${driftText} per Io orbit), Jupiter hides exit D and exposes immersion C. Each 42.5-hour orbit arrives earlier, trimming the ${lagText} opposition lag back toward zero.`;
  }

  function drawOrbitStage(snap) {
    const { ctx, w, h } = setupHiDpi(orbitCanvas);
    const { sunX, sunY, auPx, jupX, jupY, jupDiskR, ioOrbitR } = ORBIT_GEOM;

    // Deep celestial background
    const bgGrad = ctx.createRadialGradient(sunX, sunY, 12, sunX + 140, sunY, 480);
    bgGrad.addColorStop(0, '#182338');
    bgGrad.addColorStop(1, '#0d1421');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, w, h);

    // Deterministic faint background stars
    ctx.fillStyle = 'rgba(235, 240, 255, 0.24)';
    for (let i = 0; i < 48; i++) {
      const sx = ((i * 137 + 41) % (w - 24)) + 12;
      const sy = ((i * 89 + 23) % (h - 24)) + 12;
      const sr = i % 5 === 0 ? 1.3 : 0.85;
      ctx.beginPath();
      ctx.arc(sx, sy, sr, 0, Math.PI * 2);
      ctx.fill();
    }

    // Heliocentric AU distance grid circles
    ctx.strokeStyle = 'rgba(180, 196, 224, 0.10)';
    ctx.lineWidth = 1;
    for (let au = 2; au <= 5; au++) {
      ctx.beginPath();
      ctx.arc(sunX, sunY, au * auPx, -1.25, 1.25);
      ctx.stroke();
    }

    // Sun-Jupiter principal axis (H -- A -- E -- B)
    ctx.save();
    ctx.strokeStyle = 'rgba(210, 220, 238, 0.16)';
    ctx.setLineDash([4, 5]);
    ctx.beginPath();
    ctx.moveTo(46, sunY);
    ctx.lineTo(w - 18, sunY);
    ctx.stroke();
    ctx.restore();

    // Jupiter's umbra shadow cone extending away from Sun (+x)
    const coneLen = w - jupX + 8;
    const shGrad = ctx.createLinearGradient(jupX, jupY, jupX + coneLen, jupY);
    shGrad.addColorStop(0, 'rgba(3, 5, 10, 0.92)');
    shGrad.addColorStop(1, 'rgba(3, 5, 10, 0.55)');
    ctx.fillStyle = shGrad;
    ctx.beginPath();
    ctx.moveTo(jupX, jupY - jupDiskR);
    ctx.lineTo(jupX + coneLen, jupY - jupDiskR * 0.82);
    ctx.lineTo(jupX + coneLen, jupY + jupDiskR * 0.82);
    ctx.lineTo(jupX, jupY + jupDiskR);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = 'rgba(255, 214, 150, 0.22)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(jupX, jupY - jupDiskR);
    ctx.lineTo(jupX + coneLen, jupY - jupDiskR * 0.82);
    ctx.moveTo(jupX, jupY + jupDiskR);
    ctx.lineTo(jupX + coneLen, jupY + jupDiskR * 0.82);
    ctx.stroke();

    // Magnified schematic Io orbit around Jupiter (counterclockwise in screen coords: y up = -y? Wait:
    // Let top of canvas (y < sunY) be receding half E -> F -> G -> H so standard counter-clockwise math
    // has +phi going UPWARD (screen y = sunY - r * sin(phi)), matching astronomical north-up!)
    const phiRad = (snap.pos.phiDeg * Math.PI) / 180;
    const earthX = sunX + auPx * Math.cos(phiRad);
    const earthY = sunY - auPx * Math.sin(phiRad);

    // Opposition-distance reference arc centered on Jupiter passing through Opposition E (sunX + auPx, sunY)
    const oppPixelDist = jupX - (sunX + auPx);
    ctx.save();
    ctx.strokeStyle = 'rgba(225, 232, 245, 0.24)';
    ctx.lineWidth = 1.2;
    ctx.setLineDash([5, 5]);
    ctx.beginPath();
    ctx.arc(jupX, jupY, oppPixelDist, Math.PI - 0.52, Math.PI + 0.52);
    ctx.stroke();
    ctx.restore();

    // Earth's 1 AU orbit split into Receding (top, 0..180, warm) and Approaching (bottom, 180..360, cool)
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(224, 102, 65, 0.78)';
    ctx.beginPath();
    ctx.arc(sunX, sunY, auPx, 0, Math.PI, true); // counterclockwise top half
    ctx.stroke();

    ctx.strokeStyle = 'rgba(72, 154, 216, 0.78)';
    ctx.beginPath();
    ctx.arc(sunX, sunY, auPx, Math.PI, Math.PI * 2, true); // counterclockwise bottom half
    ctx.stroke();

    // Io schematic orbit & C / D eclipse points around Jupiter
    // Counterclockwise orbit: behind Jupiter (+x) Io moves from bottom (+y, Immersion C) to top (-y, Emersion D)!
    const dyShadowAtIo = jupDiskR * 0.94;
    const dxShadowAtIo = Math.sqrt(Math.max(4, ioOrbitR * ioOrbitR - dyShadowAtIo * dyShadowAtIo));
    const pointD = { x: jupX + dxShadowAtIo, y: jupY - dyShadowAtIo }; // Emersion (top/east)
    const pointC = { x: jupX + dxShadowAtIo, y: jupY + dyShadowAtIo }; // Immersion (bottom/west)

    ctx.save();
    ctx.strokeStyle = 'rgba(238, 198, 116, 0.42)';
    ctx.lineWidth = 1.4;
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.arc(jupX, jupY, ioOrbitR, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // Direction arrow on Io's orbit (left side)
    ctx.fillStyle = 'rgba(238, 198, 116, 0.7)';
    ctx.beginPath();
    ctx.moveTo(jupX - ioOrbitR, jupY + 5);
    ctx.lineTo(jupX - ioOrbitR - 4, jupY - 4);
    ctx.lineTo(jupX - ioOrbitR + 4, jupY - 4);
    ctx.closePath();
    ctx.fill();

    // Active eclipse target & blocked edge sightline check
    const targetPt = snap.pos.phiDeg <= 180 ? pointD : pointC;
    const hiddenPt = snap.pos.phiDeg <= 180 ? pointC : pointD;

    // Faint blocked line toward the occulted shadow edge stopping at Jupiter's limb
    if (snap.vis.kind === 'emersion' || snap.vis.kind === 'immersion') {
      ctx.save();
      ctx.strokeStyle = 'rgba(180, 190, 210, 0.17)';
      ctx.lineWidth = 1;
      ctx.setLineDash([2, 4]);
      ctx.beginPath();
      ctx.moveTo(earthX, earthY);
      ctx.lineTo(jupX - 3, jupY + (hiddenPt.y > jupY ? 9 : -9));
      ctx.stroke();
      ctx.restore();
    }

    // Active sightline from eclipse edge (D or C) to Earth, split into baseline 4.20 AU + extra Δd!
    const rayDx = earthX - targetPt.x;
    const rayDy = earthY - targetPt.y;
    const rayLen = Math.hypot(rayDx, rayDy);
    const fracBaseline = snap.pos.minDistanceAu / snap.pos.distanceAu;
    const splitX = targetPt.x + rayDx * fracBaseline;
    const splitY = targetPt.y + rayDy * fracBaseline;

    if (snap.vis.kind !== 'glare') {
      // 4.20 AU baseline portion
      ctx.strokeStyle = 'rgba(228, 236, 248, 0.55)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(targetPt.x, targetPt.y);
      ctx.lineTo(splitX, splitY);
      ctx.stroke();

      // Extra Δd portion (highlighted warm orange/gold)
      if (snap.pos.extraDistanceAu > 0.015) {
        ctx.strokeStyle = state.law === 'infinite' ? 'rgba(228, 236, 248, 0.7)' : '#f07849';
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.moveTo(splitX, splitY);
        ctx.lineTo(earthX, earthY);
        ctx.stroke();

        // Divider tick on the 4.20 AU boundary
        const nx = -rayDy / rayLen;
        const ny = rayDx / rayLen;
        ctx.strokeStyle = '#f8d38a';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(splitX - nx * 6, splitY - ny * 6);
        ctx.lineTo(splitX + nx * 6, splitY + ny * 6);
        ctx.stroke();
      }

      // Animated light pulses propagating from Io (targetPt) -> Earth
      if (state.law !== 'infinite') {
        const pulseCount = 7;
        for (let i = 0; i < pulseCount; i++) {
          const u = ((i + state.wavePhase) % pulseCount) / pulseCount;
          const px = targetPt.x + rayDx * u;
          const py = targetPt.y + rayDy * u;
          const inExtra = u > fracBaseline;
          ctx.fillStyle = inExtra ? '#ffb35c' : 'rgba(244, 224, 172, 0.78)';
          ctx.beginPath();
          ctx.arc(px, py, inExtra ? 3.1 : 2.3, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Distance + lag callout pill placed in clear sky away from Earth & station letters
      const labelX = Math.max(sunX + 92, (splitX + earthX) * 0.5 + 44);
      const labelY =
        snap.pos.phiDeg <= 180
          ? Math.min(earthY, splitY) - 28
          : Math.max(earthY, splitY) + 30;
      const pillText =
        snap.pos.extraDistanceAu < 0.02
          ? '4.20 AU · baseline 0 s'
          : `+${snap.pos.extraDistanceAu.toFixed(2)} AU (${Model.formatSignedDuration(snap.delaySec)})`;
      drawPill(ctx, labelX, labelY, pillText, snap.pos.extraDistanceAu < 0.02 ? '#253248' : '#7b2c17');
    } else {
      // Solar glare dashed ray through Sun
      ctx.save();
      ctx.strokeStyle = 'rgba(245, 190, 90, 0.35)';
      ctx.lineWidth = 1.6;
      ctx.setLineDash([4, 5]);
      ctx.beginPath();
      ctx.moveTo(targetPt.x, targetPt.y);
      ctx.lineTo(earthX, earthY);
      ctx.stroke();
      ctx.restore();
      drawPill(ctx, (sunX + jupX) * 0.5, sunY - 26, 'Blocked by solar glare near H', '#5c4314');
    }

    // Draw Sun (A)
    const sunGlow = ctx.createRadialGradient(sunX, sunY, 3, sunX, sunY, 34);
    sunGlow.addColorStop(0, '#fff7d1');
    sunGlow.addColorStop(0.35, '#f6b93b');
    sunGlow.addColorStop(1, 'rgba(246, 185, 59, 0)');
    ctx.fillStyle = sunGlow;
    ctx.beginPath();
    ctx.arc(sunX, sunY, 34, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ffd978';
    ctx.beginPath();
    ctx.arc(sunX, sunY, 11, 0, Math.PI * 2);
    ctx.fill();

    // Draw Jupiter (B) with subtle bands
    ctx.save();
    ctx.beginPath();
    ctx.arc(jupX, jupY, jupDiskR, 0, Math.PI * 2);
    ctx.clip();
    ctx.fillStyle = '#d8c39e';
    ctx.fillRect(jupX - jupDiskR, jupY - jupDiskR, jupDiskR * 2, jupDiskR * 2);
    ctx.fillStyle = '#a96f44';
    ctx.fillRect(jupX - jupDiskR, jupY - 7, jupDiskR * 2, 4.5);
    ctx.fillRect(jupX - jupDiskR, jupY + 3, jupDiskR * 2, 4);
    // Night hemisphere shading on right half of Jupiter
    ctx.fillStyle = 'rgba(10, 14, 24, 0.35)';
    ctx.fillRect(jupX + 2, jupY - jupDiskR, jupDiskR, jupDiskR * 2);
    ctx.restore();

    // Eclipse edge markers D (emersion) and C (immersion)
    drawEclipseMarker(ctx, pointD.x, pointD.y, 'D', snap.vis.kind === 'emersion', -13);
    drawEclipseMarker(ctx, pointC.x, pointC.y, 'C', snap.vis.kind === 'immersion', 15);

    // Historical Rømer 1676 woodcut stations (A, B, E, F, G, H, L, K)
    if (state.showStations) {
      const stations = [
        { code: 'E', deg: 0, dx: 14, dy: -8 },
        { code: 'F', deg: 38, dx: 13, dy: -8 },
        { code: 'G', deg: 96, dx: -2, dy: -15 },
        { code: 'H', deg: 180, dx: -15, dy: -8 },
        { code: 'L', deg: 218, dx: -14, dy: 14 },
        { code: 'K', deg: 264, dx: -2, dy: 18 },
      ];
      ctx.font = '600 11px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (const st of stations) {
        const rad = (st.deg * Math.PI) / 180;
        const sx = sunX + auPx * Math.cos(rad);
        const sy = sunY - auPx * Math.sin(rad);
        ctx.fillStyle = 'rgba(235, 240, 250, 0.72)';
        ctx.beginPath();
        ctx.arc(sx, sy, 2.7, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(220, 228, 244, 0.85)';
        ctx.fillText(st.code, sx + st.dx, sy + st.dy);
      }
      ctx.fillStyle = '#ffe59e';
      ctx.fillText('A · Sun', sunX, sunY + 24);
      ctx.fillStyle = '#ebd9b9';
      ctx.textAlign = 'right';
      ctx.fillText('B · Jupiter', jupX - ioOrbitR - 8, jupY - 16);
    }

    // Earth orbital velocity tangent arrow
    const vx = -Math.sin(phiRad);
    const vy = -Math.cos(phiRad); // screen y inverted
    const arrowLen = 24;
    ctx.strokeStyle = snap.pos.phiDeg <= 180 ? '#ff9d76' : '#7ec4ff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(earthX, earthY);
    ctx.lineTo(earthX + vx * arrowLen, earthY + vy * arrowLen);
    ctx.stroke();

    // Draw draggable Earth
    ctx.fillStyle = 'rgba(92, 168, 245, 0.26)';
    ctx.beginPath();
    ctx.arc(earthX, earthY, 13, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#4ba3f2';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(earthX, earthY, 7.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Bottom-left & top-left subtle captions inside canvas
    ctx.font = '500 11px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(244, 168, 138, 0.88)';
    ctx.fillText('Receding half: period stretches (+13.9 s max)', 18, 24);
    ctx.fillStyle = 'rgba(138, 198, 248, 0.88)';
    ctx.fillText('Approaching half: period shrinks (−13.9 s max)', 18, h - 16);

    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(210, 220, 238, 0.65)';
    ctx.fillText('Dashed arc: 4.20 AU opposition range', w - 18, 24);
  }

  function drawEclipseMarker(ctx, x, y, letter, active, labelOffsetY) {
    ctx.save();
    if (active) {
      ctx.fillStyle = 'rgba(255, 192, 76, 0.28)';
      ctx.beginPath();
      ctx.arc(x, y, 10, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = active ? '#ffc44d' : 'rgba(200, 210, 228, 0.48)';
    ctx.strokeStyle = active ? '#fff6db' : 'rgba(200, 210, 228, 0.65)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(x, y, active ? 4.6 : 3.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.font = '700 11px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = active ? '#ffd884' : 'rgba(200, 210, 228, 0.68)';
    const tag = letter === 'D' ? 'D (Emersion)' : 'C (Immersion)';
    ctx.fillText(tag, x - 6, y + labelOffsetY);
    ctx.restore();
  }

  function drawPill(ctx, x, y, text, bgColor) {
    ctx.save();
    ctx.font = '600 11px ui-monospace, SFMono-Regular, Menlo, monospace';
    const padX = 7;
    const tw = ctx.measureText(text).width;
    const bw = tw + padX * 2;
    const bh = 20;
    const rx = Math.max(12, Math.min(638 - bw, x - bw / 2));
    const ry = y - bh / 2;

    ctx.fillStyle = bgColor;
    ctx.strokeStyle = 'rgba(255, 235, 205, 0.35)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(rx, ry, bw, bh, 4);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#fff6ea';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, rx + bw / 2, ry + bh / 2 + 0.5);
    ctx.restore();
  }

  function drawEyepiece(snap) {
    const { ctx, w, h } = setupHiDpi(eyepieceCanvas);
    const eye = snap.eye;
    const vis = snap.vis;

    ctx.fillStyle = '#0c121e';
    ctx.fillRect(0, 0, w, h);

    // Center Jupiter slightly away from the active shadow side so Io's orbital track fits generously
    const scaleRj = 28;
    const cx =
      vis.kind === 'emersion'
        ? w * 0.34
        : vis.kind === 'immersion'
          ? w * 0.66
          : w * 0.5;
    const cy = h * 0.52;

    // Crosshairs
    ctx.strokeStyle = 'rgba(180, 198, 228, 0.12)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(10, cy);
    ctx.lineTo(w - 10, cy);
    ctx.moveTo(cx, 12);
    ctx.lineTo(cx, h - 12);
    ctx.stroke();

    // Projected shadow corridor behind Jupiter (immersionSkyRj .. emersionSkyRj)
    const shLeft = cx + vis.immersionSkyRj * scaleRj;
    const shRight = cx + vis.emersionSkyRj * scaleRj;
    const shGrad = ctx.createLinearGradient(shLeft, cy - 26, shRight, cy + 26);
    shGrad.addColorStop(0, 'rgba(2, 4, 8, 0.94)');
    shGrad.addColorStop(1, 'rgba(4, 7, 14, 0.94)');
    ctx.fillStyle = shGrad;
    ctx.fillRect(shLeft, cy - scaleRj * 0.96, shRight - shLeft, scaleRj * 1.92);

    // Active shadow edge dashed marker line (D or C)
    const edgeX = cx + vis.activeEdgeRj * scaleRj;
    ctx.save();
    ctx.strokeStyle =
      vis.kind === 'immersion'
        ? 'rgba(112, 182, 245, 0.62)'
        : 'rgba(246, 168, 96, 0.65)';
    ctx.lineWidth = 1.2;
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.moveTo(edgeX, cy - 42);
    ctx.lineTo(edgeX, cy + 42);
    ctx.stroke();
    ctx.restore();

    ctx.font = '600 10px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillStyle = 'rgba(225, 232, 246, 0.72)';
    ctx.textAlign = 'center';
    if (vis.kind === 'emersion' || vis.kind === 'immersion') {
      ctx.fillText(`Shadow edge ${vis.code}`, edgeX, cy - 47);
    }

    // Magnified horizontal motion scale around the active shadow edge (2.15 px per minute)
    // so at 0.0 min Observed Io sits visibly inside the exposed shadow wedge beside Jupiter's limb,
    // and at +10.0 min the two positions stand ~22 px apart with a clean caliper bracket.
    const pxPerMin = 2.15;
    const tableX = edgeX + eye.watchMin * pxPerMin;
    const obsX = edgeX + (eye.watchMin - eye.delayMin) * pxPerMin;
    const tableBehindDisk = Math.abs(tableX - cx) < scaleRj * 0.96;
    const obsBehindDisk = Math.abs(obsX - cx) < scaleRj * 0.96;

    // Draw Jupiter banded globe
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, scaleRj, 0, Math.PI * 2);
    ctx.clip();

    const jGrad = ctx.createRadialGradient(cx - 8, cy - 8, 4, cx, cy, scaleRj);
    jGrad.addColorStop(0, '#efe0c2');
    jGrad.addColorStop(0.75, '#cdb38b');
    jGrad.addColorStop(1, '#8c7453');
    ctx.fillStyle = jGrad;
    ctx.fillRect(cx - scaleRj, cy - scaleRj, scaleRj * 2, scaleRj * 2);

    const bands = [
      { y: -15, h: 4.5, c: 'rgba(154, 96, 56, 0.68)' },
      { y: -6, h: 5.5, c: 'rgba(168, 102, 58, 0.78)' },
      { y: 5, h: 5.0, c: 'rgba(152, 92, 54, 0.74)' },
      { y: 15, h: 3.5, c: 'rgba(130, 88, 60, 0.55)' },
    ];
    for (const b of bands) {
      ctx.fillStyle = b.c;
      ctx.fillRect(cx - scaleRj, cy + b.y, scaleRj * 2, b.h);
    }
    ctx.restore();

    // Draw Timetable Io ghost (c = infinity) if not behind Jupiter's solid disk
    if (!tableBehindDisk && tableX > 12 && tableX < w - 12) {
      ctx.save();
      ctx.strokeStyle = 'rgba(235, 242, 255, 0.85)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([2.5, 2.5]);
      ctx.beginPath();
      ctx.arc(tableX, cy, 5.2, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      ctx.font = '600 10px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.fillStyle = 'rgba(220, 230, 248, 0.84)';
      ctx.textAlign = 'center';
      ctx.fillText('Table c=∞', tableX, cy + 20);
    }

    // Draw Observed Io
    const obsSunlit =
      vis.kind === 'immersion' ? eye.watchMin < eye.delayMin : eye.watchMin >= eye.delayMin;
    if (!obsBehindDisk && obsX > 12 && obsX < w - 12) {
      if (obsSunlit) {
        const glow = ctx.createRadialGradient(obsX, cy, 1, obsX, cy, 14);
        glow.addColorStop(0, '#fffbe0');
        glow.addColorStop(0.45, 'rgba(255, 198, 82, 0.65)');
        glow.addColorStop(1, 'rgba(255, 198, 82, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(obsX, cy, 14, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#ffd269';
        ctx.beginPath();
        ctx.arc(obsX, cy, 5.0, 0, Math.PI * 2);
        ctx.fill();

        ctx.font = '700 10px ui-monospace, SFMono-Regular, Menlo, monospace';
        ctx.fillStyle = '#ffd87d';
        ctx.textAlign = 'center';
        ctx.fillText('Io (seen)', obsX, cy - 16);
      } else {
        // Hidden in Jupiter's shadow cone
        ctx.strokeStyle = 'rgba(232, 130, 84, 0.78)';
        ctx.fillStyle = 'rgba(42, 24, 20, 0.88)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(obsX, cy, 4.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.font = '600 10px ui-monospace, SFMono-Regular, Menlo, monospace';
        ctx.fillStyle = 'rgba(244, 158, 118, 0.94)';
        const nearRightOfDisk = obsX > cx && obsX - cx < scaleRj + 28;
        ctx.textAlign = nearRightOfDisk ? 'left' : 'center';
        ctx.fillText('Io in shadow', nearRightOfDisk ? obsX - 5 : obsX, cy - 16);
      }
    }

    // Caliper bracket when Observed Io and Timetable Io are separated
    const sepPx = Math.abs(tableX - obsX);
    if (
      !tableBehindDisk &&
      !obsBehindDisk &&
      tableX > 12 &&
      tableX < w - 12 &&
      obsX > 12 &&
      obsX < w - 12 &&
      sepPx > 10 &&
      vis.kind !== 'glare'
    ) {
      const by = cy + 33;
      ctx.strokeStyle = 'rgba(245, 162, 108, 0.88)';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(obsX, by - 4);
      ctx.lineTo(obsX, by);
      ctx.lineTo(tableX, by);
      ctx.lineTo(tableX, by - 4);
      ctx.stroke();

      ctx.font = '700 10px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.fillStyle = '#ffba84';
      ctx.textAlign = 'center';
      ctx.fillText(Model.formatSignedDuration(snap.delaySec), (obsX + tableX) / 2, by + 11);
    }

    // West / East orientation labels + timetable vs actual timestamps
    ctx.font = '500 10px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillStyle = 'rgba(180, 194, 218, 0.62)';
    ctx.textAlign = 'left';
    ctx.fillText('← West (C)', 10, 16);
    ctx.textAlign = 'right';
    ctx.fillText('East (D) →', w - 10, 16);

    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(220, 230, 245, 0.78)';
    ctx.fillText(
      `Table: ${Model.formatClockTime(eye.predictedEventClockSec)}  ·  Seen: ${Model.formatClockTime(eye.observedEventClockSec)}`,
      10,
      h - 9
    );

    // Solar glare veil near conjunction
    if (vis.kind === 'glare') {
      ctx.fillStyle = 'rgba(244, 186, 72, 0.76)';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#231804';
      ctx.font = '700 12px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('Solar conjunction H — hidden in daytime glare', w / 2, h / 2);
    }
  }

  function drawCurve(snap) {
    const { ctx, w, h } = setupHiDpi(curveCanvas);
    const pad = { l: 34, r: 22, t: 10, b: 19 };
    const pw = w - pad.l - pad.r;
    const ph = h - pad.t - pad.b;
    const maxMin = 24;

    ctx.fillStyle = '#f6f2e8';
    ctx.fillRect(0, 0, w, h);

    // Regime background tints: Receding (left) vs Solar Glare (middle) vs Approaching (right)
    ctx.fillStyle = 'rgba(197, 75, 39, 0.08)';
    ctx.fillRect(pad.l, pad.t, pw * (167 / 360), ph);

    ctx.fillStyle = 'rgba(216, 150, 38, 0.16)';
    ctx.fillRect(pad.l + pw * (167 / 360), pad.t, pw * (26 / 360), ph);

    ctx.fillStyle = 'rgba(33, 95, 138, 0.08)';
    ctx.fillRect(pad.l + pw * (193 / 360), pad.t, pw * (167 / 360), ph);

    // Horizontal grid lines (0m, 11m, 22m)
    ctx.strokeStyle = 'rgba(120, 115, 102, 0.22)';
    ctx.lineWidth = 1;
    ctx.font = '500 9.5px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillStyle = '#62666f';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';

    for (const tick of [0, 11, 22]) {
      const y = pad.t + ph * (1 - tick / maxMin);
      ctx.beginPath();
      ctx.moveTo(pad.l, y);
      ctx.lineTo(pad.l + pw, y);
      ctx.stroke();
      ctx.fillText(`${tick}m`, pad.l - 4, y);
    }

    // Reference Modern c dashed curve when user switches to Rømer 1676 or Instant ∞
    if (state.law !== 'modern') {
      const refSamples = Model.buildCurveSamples('modern', 4);
      ctx.save();
      ctx.strokeStyle = 'rgba(90, 96, 108, 0.45)';
      ctx.lineWidth = 1.2;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      refSamples.forEach((pt, idx) => {
        const x = pad.l + (pt.phiDeg / 360) * pw;
        const y = pad.t + ph * (1 - pt.delayMin / maxMin);
        if (idx === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.stroke();
      ctx.restore();
    }

    // Active O - C curve
    const samples = Model.buildCurveSamples(state.law, 3);
    ctx.strokeStyle = state.law === 'infinite' ? '#49505c' : '#c54b27';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    samples.forEach((pt, idx) => {
      const x = pad.l + (pt.phiDeg / 360) * pw;
      const y = pad.t + ph * (1 - pt.delayMin / maxMin);
      if (idx === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();

    // Playhead for current phiDeg
    const curX = pad.l + (snap.pos.phiDeg / 360) * pw;
    const curY = pad.t + ph * (1 - snap.delaySec / 60 / maxMin);

    ctx.strokeStyle = '#191d24';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(curX, pad.t);
    ctx.lineTo(curX, pad.t + ph);
    ctx.stroke();

    ctx.fillStyle = '#c54b27';
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(curX, curY, 4.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // X-axis station ticks
    ctx.fillStyle = '#555b66';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    const xTicks = [
      { deg: 0, label: 'E 0°' },
      { deg: 96, label: 'G 96°' },
      { deg: 180, label: 'H 180°' },
      { deg: 264, label: 'K 264°' },
      { deg: 360, label: 'E 360°' },
    ];
    for (const xt of xTicks) {
      const tx = pad.l + (xt.deg / 360) * pw;
      ctx.textAlign = xt.deg === 0 ? 'left' : xt.deg === 360 ? 'right' : 'center';
      ctx.fillText(xt.label, tx, pad.t + ph + 4);
    }
  }

  function render() {
    const snap = Model.snapshot(state.phiDeg, state.law, state.watchMin);
    syncControls(snap);
    drawOrbitStage(snap);
    drawEyepiece(snap);
    drawCurve(snap);
  }

  // Interactive dragging on #orbit-canvas
  let draggingOrbit = false;
  function updatePhiFromOrbitPointer(e) {
    const rect = orbitCanvas.getBoundingClientRect();
    const { w, h } = getLogicalSize(orbitCanvas);
    const scaleX = w / rect.width;
    const scaleY = h / rect.height;
    const mx = (e.clientX - rect.left) * scaleX;
    const my = (e.clientY - rect.top) * scaleY;
    const dx = mx - ORBIT_GEOM.sunX;
    const dy = ORBIT_GEOM.sunY - my;
    if (Math.hypot(dx, dy) < 6) return;
    const deg = Model.normalizePhi((Math.atan2(dy, dx) * 180) / Math.PI);
    state.phiDeg = Math.round(deg * 2) / 2;
    if (state.animMode === 'year') state.animMode = null;
    render();
  }

  orbitCanvas.addEventListener('pointerdown', (e) => {
    draggingOrbit = true;
    orbitCanvas.setPointerCapture(e.pointerId);
    updatePhiFromOrbitPointer(e);
  });
  orbitCanvas.addEventListener('pointermove', (e) => {
    if (draggingOrbit) updatePhiFromOrbitPointer(e);
  });
  orbitCanvas.addEventListener('pointerup', () => {
    draggingOrbit = false;
  });

  // Interactive scrubbing on #curve-canvas
  let draggingCurve = false;
  function updatePhiFromCurvePointer(e) {
    const rect = curveCanvas.getBoundingClientRect();
    const { w } = getLogicalSize(curveCanvas);
    const scaleX = w / rect.width;
    const mx = (e.clientX - rect.left) * scaleX;
    const padL = 34;
    const pw = w - padL - 22;
    const u = Math.max(0, Math.min(1, (mx - padL) / pw));
    state.phiDeg = Math.round(u * 360 * 2) / 2;
    if (state.animMode === 'year') state.animMode = null;
    render();
  }

  curveCanvas.addEventListener('pointerdown', (e) => {
    draggingCurve = true;
    curveCanvas.setPointerCapture(e.pointerId);
    updatePhiFromCurvePointer(e);
  });
  curveCanvas.addEventListener('pointermove', (e) => {
    if (draggingCurve) updatePhiFromCurvePointer(e);
  });
  curveCanvas.addEventListener('pointerup', () => {
    draggingCurve = false;
  });

  // Control listeners
  for (const input of lawInputs) {
    input.addEventListener('change', () => {
      if (input.checked) {
        state.law = input.value;
        render();
      }
    });
  }

  phiInput.addEventListener('input', () => {
    state.phiDeg = Number(phiInput.value);
    if (state.animMode === 'year') state.animMode = null;
    render();
  });

  for (const btn of presetBtns) {
    btn.addEventListener('click', () => {
      state.phiDeg = Number(btn.dataset.phi);
      if (state.animMode === 'year') state.animMode = null;
      // Align watchMin nicely to highlight the selected preset's lag
      const lagMin = Model.delayVsOppositionSec(state.phiDeg, state.law) / 60;
      state.watchMin = Math.min(24, Math.max(-4, Number(lagMin.toFixed(1))));
      render();
    });
  }

  watchInput.addEventListener('input', () => {
    state.watchMin = Number(watchInput.value);
    if (state.animMode === 'eclipse') state.animMode = null;
    render();
  });

  showConesInput.addEventListener('change', () => {
    state.showStations = showConesInput.checked;
    render();
  });

  playEclipseBtn.addEventListener('click', () => {
    if (state.animMode === 'eclipse') {
      state.animMode = null;
    } else {
      state.watchMin = -3.0;
      state.animMode = 'eclipse';
      state.lastTs = 0;
    }
    render();
  });

  playYearBtn.addEventListener('click', () => {
    if (state.animMode === 'year') {
      state.animMode = null;
    } else {
      state.animMode = 'year';
      state.lastTs = 0;
    }
    render();
  });

  function tick(ts) {
    if (!state.lastTs) state.lastTs = ts;
    const dt = Math.min(0.08, (ts - state.lastTs) / 1000);
    state.lastTs = ts;

    // Gentle continuous wavefront motion when finite c is selected
    if (state.law !== 'infinite') {
      const rate = state.law === 'romer' ? 0.48 : 0.64;
      state.wavePhase = (state.wavePhase + dt * rate) % 7;
    }

    if (state.animMode === 'eclipse') {
      const targetEnd = Math.min(
        24,
        Math.max(13.5, Model.delayVsOppositionSec(state.phiDeg, state.law) / 60 + 3.0)
      );
      state.watchMin += dt * 3.4; // ~5 seconds for an 17-minute eyepiece replay
      if (state.watchMin >= targetEnd) {
        state.watchMin = Number(targetEnd.toFixed(1));
        state.animMode = null;
      }
    } else if (state.animMode === 'year') {
      state.phiDeg = Model.normalizePhi(state.phiDeg + dt * 38); // ~9.5 s full synodic loop
      const lagMin = Model.delayVsOppositionSec(state.phiDeg, state.law) / 60;
      state.watchMin = Number(Math.min(24, lagMin).toFixed(1));
    }

    render();
    if (!pausedForCapture) {
      rafId = requestAnimationFrame(tick);
    }
  }

  let pausedForCapture = false;
  let rafId = requestAnimationFrame(tick);

  window.LateMoonApp = {
    pause() {
      pausedForCapture = true;
      state.animMode = null;
      if (rafId) cancelAnimationFrame(rafId);
      render();
    },
    setState(patch) {
      if (typeof patch.law === 'string') state.law = patch.law;
      if (typeof patch.phiDeg === 'number') state.phiDeg = Model.normalizePhi(patch.phiDeg);
      if (typeof patch.watchMin === 'number') state.watchMin = patch.watchMin;
      if (typeof patch.showStations === 'boolean') state.showStations = patch.showStations;
      if (typeof patch.wavePhase === 'number') state.wavePhase = patch.wavePhase;
      render();
    },
    getState() {
      return { ...state };
    },
  };

  window.addEventListener('resize', render);
  render();
})();
