(function () {
  'use strict';

  const M = window.FlatStepModel;

  const state = {
    d: 2.0,
    L: 2.5,
    ext: 1.0,
    mounting: 'stirrup',
    pair: true,
    continuousDeg: 135,
    playing: true,
    oscDir: 1, // +1 or -1 when oscillating inside a Grashof dead-center limit
    draggingCrank: false,
  };

  const els = {
    mountingRadios: Array.from(document.querySelectorAll('input[name="mounting"]')),
    presets: Array.from(document.querySelectorAll('.preset')),
    sliderD: document.getElementById('param-d'),
    outD: document.getElementById('d-out'),
    sliderL: document.getElementById('param-L'),
    outL: document.getElementById('L-out'),
    sliderExt: document.getElementById('param-ext'),
    outExt: document.getElementById('ext-out'),
    sliderTheta: document.getElementById('theta'),
    outTheta: document.getElementById('theta-out'),
    togglePlay: document.getElementById('toggle-play'),
    showPair: document.getElementById('show-pair'),
    ratioMeta: document.getElementById('ratio-meta'),
    stageHint: document.getElementById('stage-hint'),
    rideTitle: document.getElementById('ride-title'),
    phaseReadout: document.getElementById('phase-readout'),
    traceMeta: document.getElementById('trace-meta'),
    rippleMeta: document.getElementById('ripple-meta'),
    statBounce: document.getElementById('stat-bounce'),
    statDuty: document.getElementById('stat-duty'),
    statOverlap: document.getElementById('stat-overlap'),
    statLift: document.getElementById('stat-lift'),
    verdict: document.getElementById('verdict'),
    linkageCanvas: document.getElementById('linkage-canvas'),
    traceCanvas: document.getElementById('trace-canvas'),
    rippleCanvas: document.getElementById('ripple-canvas'),
  };

  // Cache logical canvas dimensions once to prevent IDL attribute reflection doubling!
  const logicalSizes = new Map();
  function setupHiDpi(canvas) {
    if (!logicalSizes.has(canvas)) {
      logicalSizes.set(canvas, {
        w: Number(canvas.getAttribute('width')),
        h: Number(canvas.getAttribute('height')),
      });
    }
    const { w, h } = logicalSizes.get(canvas);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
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

  function currentParams() {
    return {
      d: state.d,
      L: state.L,
      ext: state.ext,
      mounting: state.mounting,
      pair: state.pair,
    };
  }

  let cachedKey = '';
  let cachedAnalysis = null;
  function getAnalysis() {
    const p = currentParams();
    const key = `${p.d.toFixed(3)}|${p.L.toFixed(3)}|${p.ext.toFixed(3)}|${p.mounting}|${p.pair ? 1 : 0}`;
    if (key !== cachedKey) {
      cachedKey = key;
      cachedAnalysis = M.analyzeMechanism(p);
    }
    return cachedAnalysis;
  }

  function currentSnapshot() {
    const p = currentParams();
    return M.snapshot(state.continuousDeg, p);
  }

  // Last screen position of crank pivot O2 and scale so pointer dragging feels direct
  let lastCam = null;

  function computeCamera(snap, w, h) {
    const p = snap.params;
    const analysis = snap.analysis;
    const floorPxY = h - 62;

    const topDeckY = analysis.rotatable ? analysis.maxDeckA : snap.deckWorldY;
    const refDeckY = analysis.rotatable ? analysis.minDeckA : snap.deckWorldY;
    let minX = -1.25;
    let maxX = p.d + 1.25;
    let maxY = topDeckY + 1.35;

    const pts = analysis.rotatable ? analysis.samples : analysis.arcPoints;
    for (let i = 0; i < pts.length; i += 2) {
      const item = pts[i];
      const P = item.P;
      const pyWorld = refDeckY + P.y;
      if (P.x < minX) minX = P.x;
      if (P.x > maxX) maxX = P.x;
      if (pyWorld > maxY) maxY = pyWorld;
    }

    if (p.mounting === 'stirrup') {
      minX = Math.min(minX, -M.PAIR_SPAN_A - 1.15);
      maxX = Math.max(maxX, p.d + (p.pair ? M.PHASE_B_SHIFT_A : 0) + 1.55);
      maxY = Math.max(maxY, topDeckY + 4.95);
    } else {
      maxY = Math.max(maxY, topDeckY + 1.35);
    }

    const padLeft = 42;
    const padRight = 42;
    const padTop = 38;
    const spanX = Math.max(4.5, maxX - minX);
    const spanY = Math.max(4.5, maxY + 0.15);

    const scaleX = (w - padLeft - padRight) / spanX;
    const scaleY = (floorPxY - padTop) / spanY;
    const scale = Math.min(scaleX, scaleY);

    const midX = 0.5 * (minX + maxX);
    const originX = w * 0.5 - midX * scale;

    return {
      scale,
      originX,
      floorPxY,
      toScreen(wx, wy) {
        return {
          x: originX + wx * scale,
          y: floorPxY - wy * scale,
        };
      },
      toWorld(sx, sy) {
        return {
          x: (sx - originX) / scale,
          y: (floorPxY - sy) / scale,
        };
      },
    };
  }

  function drawDraftingGrid(ctx, w, h, cam) {
    ctx.fillStyle = '#f8f3e7';
    ctx.fillRect(0, 0, w, h);

    const stepPx = Math.max(24, 0.5 * cam.scale);
    ctx.strokeStyle = 'rgba(182, 170, 148, 0.28)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    const startX = ((cam.originX % stepPx) + stepPx) % stepPx;
    for (let x = startX; x < w; x += stepPx) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, cam.floorPxY);
    }
    for (let y = cam.floorPxY; y > 0; y -= stepPx) {
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
    }
    ctx.stroke();
  }

  function drawRollingFloor(ctx, w, h, cam, snap) {
    const fy = cam.floorPxY;

    // Sub-floor oak wash
    ctx.fillStyle = '#ece3cf';
    ctx.fillRect(0, fy, w, h - fy);

    // Top floor surface line
    ctx.strokeStyle = '#5c4c38';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, fy);
    ctx.lineTo(w, fy);
    ctx.stroke();

    // Rolling ruler ticks every 0.5 a (50 mm), labeled every 1.0 a (100 mm)
    // Carriage advances +x by floorTravelA, so ground markers in carriage frame sit at x_world = k - floorTravelA
    const travel = snap.floorTravelA || 0;
    const leftWorld = cam.toWorld(0, fy).x + travel;
    const rightWorld = cam.toWorld(w, fy).x + travel;
    const kMin = Math.floor(leftWorld * 2) - 1;
    const kMax = Math.ceil(rightWorld * 2) + 1;

    ctx.font = '600 10.5px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.textAlign = 'center';

    for (let k = kMin; k <= kMax; k++) {
      const groundA = k * 0.5;
      const wx = groundA - travel;
      const sx = cam.toScreen(wx, 0).x;
      const isMajor = ((k % 2) + 2) % 2 === 0;

      ctx.strokeStyle = isMajor ? 'rgba(74, 59, 41, 0.65)' : 'rgba(74, 59, 41, 0.32)';
      ctx.lineWidth = isMajor ? 1.4 : 1;
      ctx.beginPath();
      ctx.moveTo(sx, fy);
      ctx.lineTo(sx, fy + (isMajor ? 13 : 7));
      ctx.stroke();

      // Diagonal timber hatch
      if (isMajor) {
        ctx.strokeStyle = 'rgba(139, 94, 52, 0.16)';
        ctx.beginPath();
        ctx.moveTo(sx, fy + 16);
        ctx.lineTo(sx - 18, h);
        ctx.stroke();

        const mmLabel = `${Math.round(groundA * 100)}`;
        ctx.fillStyle = '#6c5c47';
        ctx.fillText(mmLabel, sx, fy + 26);
      }
    }

    // Bottom status bar inside floor strip
    ctx.fillStyle = '#5c4c38';
    ctx.textAlign = 'left';
    ctx.font = '600 11px ui-monospace, SFMono-Regular, Menlo, monospace';
    const travelMm = Math.round(travel * 100);
    ctx.fillText(`WORKSHOP FLOOR (mm) · CARRIAGE ADVANCE ${travelMm >= 0 ? '+' : ''}${travelMm} mm →`, 14, h - 10);
  }

  function drawLocusCurve(ctx, cam, snap, deckRefY) {
    const analysis = snap.analysis;
    const p = snap.params;

    if (!analysis.rotatable) {
      if (analysis.arcPoints.length < 2) return;
      ctx.save();
      ctx.strokeStyle = '#bf4626';
      ctx.lineWidth = 2.2;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      analysis.arcPoints.forEach((pt, idx) => {
        const s = cam.toScreen(pt.P.x, deckRefY + pt.P.y);
        if (idx === 0) ctx.moveTo(s.x, s.y);
        else ctx.lineTo(s.x, s.y);
      });
      ctx.stroke();
      ctx.restore();
      return;
    }

    const samples = analysis.samples;

    // 1. Upper coupler locus P(θ) (or direct tip locus in direct mode)
    ctx.save();
    ctx.strokeStyle = 'rgba(191, 70, 38, 0.34)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < samples.length; i++) {
      const pt = samples[i].P;
      const s = cam.toScreen(pt.x, deckRefY + pt.y);
      if (i === 0) ctx.moveTo(s.x, s.y);
      else ctx.lineTo(s.x, s.y);
    }
    ctx.closePath();
    ctx.stroke();

    // Highlight flat stance chord (<= 2 mm ripple) in rich emerald-copper!
    ctx.strokeStyle = '#236c51';
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    let penDown = false;
    for (let i = 0; i <= samples.length; i++) {
      const item = samples[i % samples.length];
      if (item.isFlatA) {
        const s = cam.toScreen(item.P.x, deckRefY + item.P.y);
        if (!penDown) {
          ctx.moveTo(s.x, s.y);
          penDown = true;
        } else {
          ctx.lineTo(s.x, s.y);
        }
      } else {
        penDown = false;
      }
    }
    ctx.stroke();

    // Mark the 3 Chebyshev equioscillation contact ticks (90°, 180°, 270°) when equioscillating
    if (analysis.isEquioscillating) {
      [90, 180, 270].forEach((deg) => {
        const idx = Math.round(deg / M.SAMPLE_STEP_DEG) % samples.length;
        const pt = samples[idx].P;
        const s = cam.toScreen(pt.x, deckRefY + pt.y);
        ctx.fillStyle = '#236c51';
        ctx.beginPath();
        ctx.arc(s.x, s.y, 3.6, 0, Math.PI * 2);
        ctx.fill();
      });
    }

    // In stirrup mode, also draw a subtle floor-level D-curve showing the ski center trajectory!
    if (p.mounting === 'stirrup') {
      ctx.strokeStyle = 'rgba(191, 70, 38, 0.25)';
      ctx.lineWidth = 1.6;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      for (let i = 0; i < samples.length; i++) {
        const sole = samples[i].soleA;
        const s = cam.toScreen(sole.x - 0.5 * M.PAIR_SPAN_A, deckRefY + sole.y);
        if (i === 0) ctx.moveTo(s.x, s.y);
        else ctx.lineTo(s.x, s.y);
      }
      ctx.closePath();
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.restore();
  }

  function drawCarriageBeam(ctx, cam, snap, w) {
    const p = snap.params;
    const analysis = snap.analysis;
    const deckY = snap.deckWorldY;

    // Baseline level datum line at minDeckA so vertical bounce ΔY is immediately visible
    if (analysis.rotatable) {
      const datumScreenY = cam.toScreen(0, analysis.minDeckA).y;
      ctx.save();
      ctx.strokeStyle = 'rgba(35, 108, 81, 0.42)';
      ctx.lineWidth = 1.2;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.moveTo(14, datumScreenY);
      ctx.lineTo(w - 14, datumScreenY);
      ctx.stroke();
      ctx.restore();
    }

    const leftX = p.mounting === 'stirrup' ? -M.PAIR_SPAN_A - 0.55 : -0.65;
    const rightX = p.d + (p.pair && p.mounting === 'stirrup' ? M.PHASE_B_SHIFT_A : 0) + 0.65;
    const pLeft = cam.toScreen(leftX, deckY);
    const pRight = cam.toScreen(rightX, deckY);
    const beamHalfH = Math.max(6, 0.14 * cam.scale);

    ctx.save();
    // Timber carriage frame
    ctx.fillStyle = '#d9c39e';
    ctx.strokeStyle = '#6f4e2a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(pLeft.x, pLeft.y - beamHalfH, pRight.x - pLeft.x, beamHalfH * 2, 4);
    ctx.fill();
    ctx.stroke();

    // Inner brass center-rail line
    ctx.strokeStyle = 'rgba(111, 78, 42, 0.35)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(pLeft.x + 8, pLeft.y);
    ctx.lineTo(pRight.x - 8, pRight.y);
    ctx.stroke();
    ctx.restore();
  }

  function drawBar(ctx, p1, p2, color, width, alpha = 1) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(p1.x, p1.y);
    ctx.lineTo(p2.x, p2.y);
    ctx.stroke();
    ctx.restore();
  }

  function drawPin(ctx, pt, r, fill, stroke, alpha = 1) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = fill;
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  function drawLambdaAssembly(ctx, cam, snap, leg, opts) {
    if (!leg) return;
    const {
      xShift = 0,
      mainColor,
      rockerColor,
      crankColor,
      alpha = 1,
      showLabels = false,
      showTwinStirrup = false,
      isGrounded = false,
      footLabel = '',
    } = opts;

    const deckY = snap.deckWorldY;
    const O2 = cam.toScreen(leg.O2.x + xShift, deckY + leg.O2.y);
    const O4 = cam.toScreen(leg.O4.x + xShift, deckY + leg.O4.y);
    const A = cam.toScreen(leg.A.x + xShift, deckY + leg.A.y);
    const C = cam.toScreen(leg.C.x + xShift, deckY + leg.C.y);
    const P = cam.toScreen(leg.P.x + xShift, deckY + leg.P.y);

    if (showTwinStirrup) {
      const span = M.PAIR_SPAN_A;
      const O2r = cam.toScreen(leg.O2.x + xShift - span, deckY + leg.O2.y);
      const O4r = cam.toScreen(leg.O4.x + xShift - span, deckY + leg.O4.y);
      const Ar = cam.toScreen(leg.A.x + xShift - span, deckY + leg.A.y);
      const Cr = cam.toScreen(leg.C.x + xShift - span, deckY + leg.C.y);
      const Pr = cam.toScreen(leg.P.x + xShift - span, deckY + leg.P.y);

      // Ghosted synchronized rear twin lambda
      const ghostA = alpha * 0.24;
      drawBar(ctx, O2r, Ar, crankColor, 2.5, ghostA);
      drawBar(ctx, O4r, Cr, rockerColor, 2.5, ghostA);
      drawBar(ctx, Ar, Pr, mainColor, 3.0, ghostA);
      drawPin(ctx, O2r, 3, '#f8f3e7', rockerColor, ghostA);
      drawPin(ctx, O4r, 3, '#f8f3e7', rockerColor, ghostA);
      drawPin(ctx, Cr, 2.8, '#f8f3e7', mainColor, ghostA);

      // Rigid horizontal upper coupler bridge Pr <-> P + two vertical hanging stirrup drop rods!
      const soleFront = cam.toScreen(leg.sole.x + xShift, deckY + leg.sole.y);
      const soleRear = cam.toScreen(leg.sole.x + xShift - span, deckY + leg.sole.y);

      drawBar(ctx, Pr, P, mainColor, 3.2, alpha * 0.78);
      drawBar(ctx, P, soleFront, mainColor, 2.4, alpha * 0.72);
      drawBar(ctx, Pr, soleRear, mainColor, 2.4, alpha * 0.52);
      drawPin(ctx, Pr, 3.6, '#fbf8f1', mainColor, alpha * 0.75);

      // Flat plantigrade wooden ski-sole at bottom!
      const skiMidX = 0.5 * (leg.sole.x + xShift + (leg.sole.x + xShift - span));
      const skiLeft = cam.toScreen(skiMidX - M.SOLE_HALF_LEN_A, deckY + leg.sole.y);
      const skiRight = cam.toScreen(skiMidX + M.SOLE_HALF_LEN_A + 0.16, deckY + leg.sole.y);
      const skiThick = Math.max(6, 0.11 * cam.scale);

      ctx.save();
      ctx.globalAlpha = alpha;
      if (isGrounded) {
        ctx.fillStyle = 'rgba(35, 108, 81, 0.18)';
        ctx.fillRect(skiLeft.x - 3, cam.floorPxY - 3, skiRight.x - skiLeft.x + 6, 6);
      }
      ctx.fillStyle = mainColor;
      ctx.strokeStyle = '#1b2228';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(skiLeft.x, skiLeft.y);
      ctx.lineTo(skiRight.x - 10, skiRight.y);
      // Curved ski tip on the leading (+x) front toe!
      ctx.quadraticCurveTo(skiRight.x + 3, skiRight.y, skiRight.x + 7, skiRight.y - skiThick * 1.35);
      ctx.lineTo(skiRight.x - 4, skiRight.y - skiThick);
      ctx.lineTo(skiLeft.x, skiLeft.y - skiThick);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      drawPin(ctx, { x: soleFront.x, y: soleFront.y - skiThick * 0.5 }, 3.2, '#fbf8f1', '#1b2228', 1);
      drawPin(ctx, { x: soleRear.x, y: soleRear.y - skiThick * 0.5 }, 3.2, '#fbf8f1', '#1b2228', 1);

      if (footLabel) {
        ctx.font = '700 10.5px ui-monospace, SFMono-Regular, Menlo, monospace';
        ctx.fillStyle = mainColor;
        ctx.textAlign = 'left';
        ctx.fillText(footLabel, skiRight.x + 10, skiRight.y - 2);
      }
      ctx.restore();
    } else {
      // Naive direct downward mode: draw small boot pad right at P
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = mainColor;
      ctx.strokeStyle = '#1b2228';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(P.x - 16, P.y - 7, 32, 7, 3);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Primary foreground four-bar (O2-A crank, O4-C rocker, A-C-P coupler forming λ)
    drawBar(ctx, O4, C, rockerColor, 4.4, alpha);
    drawBar(ctx, A, P, mainColor, 5.2, alpha);
    drawBar(ctx, O2, A, crankColor, 5.0, alpha);

    // Taut dead-center warning highlight when locked
    if (leg.tautRatio > 0.996) {
      ctx.save();
      ctx.strokeStyle = '#d92d20';
      ctx.lineWidth = 2.2;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.moveTo(O4.x, O4.y);
      ctx.lineTo(A.x, A.y);
      ctx.stroke();
      ctx.restore();
    }

    drawPin(ctx, O2, 5.2, '#e9c47a', '#1b2228', alpha);
    drawPin(ctx, O4, 5.0, '#e9c47a', '#1b2228', alpha);
    drawPin(ctx, C, 4.6, '#fbf8f1', mainColor, alpha);
    drawPin(ctx, P, 4.6, mainColor, '#fbf8f1', alpha);

    // Crank pin A with draggable outer ring on Phase A
    if (showLabels) {
      ctx.save();
      ctx.strokeStyle = 'rgba(191, 70, 38, 0.38)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(A.x, A.y, 10.5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    drawPin(ctx, A, 5.2, '#fbf8f1', '#1b2228', alpha);

    if (showLabels) {
      ctx.save();
      ctx.font = '700 11px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.fillStyle = '#1b2228';
      ctx.textAlign = 'left';
      ctx.fillText('O₂', O2.x - 19, O2.y + 16);
      ctx.fillText('O₄', O4.x + 8, O4.y + 16);
      ctx.fillText('A', A.x + 11, A.y + 4);
      ctx.fillStyle = mainColor;
      ctx.fillText('C', C.x + 8, C.y - 6);
      ctx.fillText('P', P.x + 8, P.y - 6);
      ctx.restore();
    }
  }

  function drawCrankWheel(ctx, cam, snap) {
    const O2 = cam.toScreen(0, snap.deckWorldY);
    const rPx = M.CRANK_A * cam.scale;

    ctx.save();
    ctx.fillStyle = 'rgba(176, 120, 34, 0.08)';
    ctx.strokeStyle = 'rgba(176, 120, 34, 0.55)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(O2.x, O2.y, rPx, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // If Grashof locked, shade the forbidden dead-zone arc around 180 deg!
    if (!snap.analysis.rotatable) {
      const limRad = (snap.analysis.limitDeg * Math.PI) / 180;
      // Screen angles go clockwise: +limRad is bottom-left (-limitDeg world), 2π-limRad is top-left (+limitDeg world)
      ctx.fillStyle = 'rgba(217, 45, 32, 0.22)';
      ctx.strokeStyle = '#d92d20';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(O2.x, O2.y);
      ctx.arc(O2.x, O2.y, rPx, limRad, 2 * Math.PI - limRad, false);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  function renderLinkageStage(snap) {
    const { ctx, w, h } = setupHiDpi(els.linkageCanvas);
    const cam = computeCamera(snap, w, h);
    lastCam = { cam, deckWorldY: snap.deckWorldY };

    drawDraftingGrid(ctx, w, h, cam);
    drawRollingFloor(ctx, w, h, cam, snap);

    const deckRefY = snap.analysis.rotatable ? snap.analysis.minDeckA : snap.deckWorldY;
    drawLocusCurve(ctx, cam, snap, snap.deckWorldY);
    drawCarriageBeam(ctx, cam, snap, w);
    drawCrankWheel(ctx, cam, snap);

    const isStirrup = snap.params.mounting === 'stirrup';

    // Opposed Phase B behind Phase A
    if (snap.params.pair && snap.legB) {
      drawLambdaAssembly(ctx, cam, snap, snap.legB, {
        xShift: isStirrup ? M.PHASE_B_SHIFT_A : 0,
        mainColor: '#245d7a',
        rockerColor: '#486d82',
        crankColor: '#245d7a',
        alpha: 0.78,
        showLabels: false,
        showTwinStirrup: isStirrup,
        isGrounded: snap.clearBMm < 0.5,
        footLabel: 'Ski B (θ+180°)',
      });
    }

    // Primary Phase A in foreground
    drawLambdaAssembly(ctx, cam, snap, snap.legA, {
      xShift: 0,
      mainColor: '#bf4626',
      rockerColor: '#4a5560',
      crankColor: '#b07822',
      alpha: 1,
      showLabels: true,
      showTwinStirrup: isStirrup,
      isGrounded: snap.clearAMm < 0.5,
      footLabel: 'Ski A (θ)',
    });

    // Top-left live mechanical badge inside stage
    ctx.save();
    ctx.font = '700 11px ui-monospace, SFMono-Regular, Menlo, monospace';
    if (!snap.analysis.rotatable) {
      ctx.fillStyle = '#d92d20';
      ctx.fillText(
        `GRASHOF LOCKUP · O₄–C–A TAUT AT ±${snap.analysis.limitDeg.toFixed(1)}° (${snap.analysis.deadZoneDeg.toFixed(0)}° DEAD ZONE)`,
        14,
        22
      );
    } else {
      ctx.fillStyle = '#586068';
      const bounceNow = snap.deckBounceNowMm.toFixed(2);
      ctx.fillText(
        isStirrup
          ? `OVERHEAD λ + PARALLEL STIRRUP · LIVE DECK ΔY = +${bounceNow} mm`
          : `NAIVE INVERTED λ · ARCH DIGS INTO FLOOR · LIVE DECK ΔY = +${bounceNow} mm`,
        14,
        22
      );
    }
    ctx.restore();
  }

  function renderTraceChart(snap) {
    const { ctx, w, h } = setupHiDpi(els.traceCanvas);
    ctx.fillStyle = '#f8f3e7';
    ctx.fillRect(0, 0, w, h);

    const pad = { l: 38, r: 12, t: 14, b: 22 };
    const pw = w - pad.l - pad.r;
    const ph = h - pad.t - pad.b;

    const analysis = snap.analysis;
    if (!analysis.rotatable) {
      ctx.fillStyle = '#bf4626';
      ctx.font = '600 11.5px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`Crank cannot complete 360° (d + r > 2L)`, w / 2, h / 2 - 6);
      ctx.fillStyle = '#586068';
      ctx.fillText(`Oscillates between −${analysis.limitDeg.toFixed(1)}° and +${analysis.limitDeg.toFixed(1)}°`, w / 2, h / 2 + 13);
      return;
    }

    const samples = analysis.samples;
    const yMax = Math.max(95, Math.ceil(analysis.liftMm / 10) * 10 + 6);
    const xAt = (deg) => pad.l + (deg / 360) * pw;
    const yAt = (mm) => pad.t + ph - Math.min(1, Math.max(0, mm / yMax)) * ph;

    // Highlight dual-foot handoff overlap bands in soft emerald
    if (snap.params.pair) {
      ctx.fillStyle = 'rgba(35, 108, 81, 0.14)';
      for (let i = 0; i < samples.length; i++) {
        if (samples[i].isFlatA && samples[i].isFlatB) {
          const x0 = xAt(samples[i].thetaDeg);
          const x1 = xAt(samples[i].thetaDeg + M.SAMPLE_STEP_DEG);
          ctx.fillRect(x0, pad.t, Math.max(1, x1 - x0 + 0.4), ph);
        }
      }
    }

    // Horizontal gridlines
    ctx.strokeStyle = 'rgba(182, 170, 148, 0.45)';
    ctx.lineWidth = 1;
    ctx.font = '600 9.5px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillStyle = '#586068';
    ctx.textAlign = 'right';
    [0, Math.round(yMax / 2), yMax].forEach((val) => {
      const y = yAt(val);
      ctx.beginPath();
      ctx.moveTo(pad.l, y);
      ctx.lineTo(w - pad.r, y);
      ctx.stroke();
      ctx.fillText(`${val}`, pad.l - 5, y + 3);
    });

    // X-axis angle ticks
    ctx.textAlign = 'center';
    [0, 90, 180, 270, 360].forEach((deg) => {
      const x = xAt(deg);
      ctx.fillText(`${deg}°`, x, h - 6);
    });

    // Ski B lift curve (cool blue)
    if (snap.params.pair) {
      ctx.strokeStyle = 'rgba(36, 93, 122, 0.72)';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      samples.forEach((s, idx) => {
        const x = xAt(s.thetaDeg);
        const y = yAt(s.singleClearBMm);
        if (idx === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.stroke();
    }

    // Ski A lift curve (vermilion)
    ctx.strokeStyle = '#bf4626';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    samples.forEach((s, idx) => {
      const x = xAt(s.thetaDeg);
      const y = yAt(s.singleClearMm);
      if (idx === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();

    // Carriage vertical bounce ΔY curve (ink dashed)
    ctx.strokeStyle = '#1b2228';
    ctx.lineWidth = 1.6;
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    samples.forEach((s, idx) => {
      const x = xAt(s.thetaDeg);
      const y = yAt(s.deckBounceMm);
      if (idx === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();
    ctx.setLineDash([]);

    // Current crank cursor
    const cx = xAt(snap.thetaDeg);
    ctx.strokeStyle = 'rgba(27, 34, 40, 0.55)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(cx, pad.t);
    ctx.lineTo(cx, pad.t + ph);
    ctx.stroke();

    const idxNow = Math.min(samples.length - 1, Math.round(snap.thetaDeg / M.SAMPLE_STEP_DEG));
    drawPin(ctx, { x: cx, y: yAt(samples[idxNow].singleClearMm) }, 3.3, '#bf4626', '#fbf8f1', 1);
    if (snap.params.pair) {
      drawPin(ctx, { x: cx, y: yAt(samples[idxNow].singleClearBMm) }, 3.0, '#245d7a', '#fbf8f1', 1);
    }

    // Compact legend top-right
    ctx.font = '600 9.5px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.textAlign = 'right';
    ctx.fillStyle = '#bf4626';
    ctx.fillText('Ski A', w - pad.r - 88, pad.t + 10);
    if (snap.params.pair) {
      ctx.fillStyle = '#245d7a';
      ctx.fillText('Ski B', w - pad.r - 48, pad.t + 10);
    }
    ctx.fillStyle = '#1b2228';
    ctx.fillText('Deck ΔY', w - pad.r, pad.t + 10);
  }

  function renderRippleMagnifier(snap) {
    const { ctx, w, h } = setupHiDpi(els.rippleCanvas);
    ctx.fillStyle = '#f8f3e7';
    ctx.fillRect(0, 0, w, h);

    const analysis = snap.analysis;
    if (!analysis.rotatable) {
      ctx.fillStyle = '#586068';
      ctx.font = '600 10.5px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.textAlign = 'center';
      ctx.fillText('Increase arm L or narrow base d to restore full rotation.', w / 2, h / 2 + 4);
      return;
    }

    const pad = { l: 38, r: 12, t: 10, b: 19 };
    const pw = w - pad.l - pad.r;
    const ph = h - pad.t - pad.b;

    const minDeg = 70;
    const maxDeg = 290;
    const peakInWindow = Math.max(analysis.halfTurnRippleMm, analysis.maxWindowClearMm || 0);
    const yMax = analysis.halfTurnRippleMm <= 2.4 && snap.params.mounting === 'stirrup'
      ? 2.5
      : Math.min(105, Math.max(5, Math.ceil(peakInWindow * 1.12)));

    const xAt = (deg) => pad.l + ((deg - minDeg) / (maxDeg - minDeg)) * pw;
    const yAt = (mm) => pad.t + ph - Math.min(1, Math.max(0, mm / yMax)) * ph;

    // 2.0 mm flat tolerance band
    const bandTop = yAt(Math.min(yMax, M.FLAT_TOLERANCE_MM));
    ctx.fillStyle = 'rgba(35, 108, 81, 0.13)';
    ctx.fillRect(pad.l, bandTop, pw, pad.t + ph - bandTop);

    ctx.strokeStyle = 'rgba(35, 108, 81, 0.5)';
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.moveTo(pad.l, bandTop);
    ctx.lineTo(pad.l + pw, bandTop);
    ctx.stroke();
    ctx.setLineDash([]);

    // Y labels
    ctx.font = '600 9.5px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillStyle = '#586068';
    ctx.textAlign = 'right';
    ctx.fillText('0', pad.l - 5, pad.t + ph + 3);
    ctx.fillText(`${yMax.toFixed(yMax <= 3 ? 1 : 0)}`, pad.l - 5, pad.t + 7);

    // X ticks (90, 180, 270)
    ctx.textAlign = 'center';
    [90, 180, 270].forEach((deg) => {
      const x = xAt(deg);
      ctx.strokeStyle = 'rgba(182, 170, 148, 0.45)';
      ctx.beginPath();
      ctx.moveTo(x, pad.t);
      ctx.lineTo(x, pad.t + ph);
      ctx.stroke();
      ctx.fillText(`${deg}°`, x, h - 4);
    });

    // Zoomed Ski A clearance curve over [70°, 290°]
    const samples = analysis.samples;
    ctx.strokeStyle = '#bf4626';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    let started = false;
    for (let i = 0; i < samples.length; i++) {
      const deg = samples[i].thetaDeg;
      if (deg < minDeg || deg > maxDeg) continue;
      const x = xAt(deg);
      const y = yAt(samples[i].singleClearMm);
      if (!started) {
        ctx.moveTo(x, y);
        started = true;
      } else {
        ctx.lineTo(x, y);
      }
    }
    ctx.stroke();

    if (analysis.isEquioscillating) {
      [90, 180, 270].forEach((deg) => {
        const idx = Math.round(deg / M.SAMPLE_STEP_DEG);
        drawPin(ctx, { x: xAt(deg), y: yAt(samples[idx].singleClearMm) }, 2.8, '#236c51', '#fbf8f1', 1);
      });
    }

    if (snap.thetaDeg >= minDeg && snap.thetaDeg <= maxDeg) {
      const idxNow = Math.round(snap.thetaDeg / M.SAMPLE_STEP_DEG) % samples.length;
      const cx = xAt(snap.thetaDeg);
      ctx.strokeStyle = 'rgba(27, 34, 40, 0.5)';
      ctx.beginPath();
      ctx.moveTo(cx, pad.t);
      ctx.lineTo(cx, pad.t + ph);
      ctx.stroke();
      drawPin(ctx, { x: cx, y: yAt(samples[idxNow].singleClearMm) }, 3.2, '#bf4626', '#fbf8f1', 1);
    }
  }

  function updateReadouts(snap) {
    const p = snap.params;
    const a = snap.analysis;
    const cpLen = (p.L * p.ext).toFixed(2);

    els.outD.textContent = `${p.d.toFixed(2)} a`;
    els.outL.textContent = `${p.L.toFixed(2)} a`;
    els.outExt.textContent = `${p.ext.toFixed(2)}× · ${cpLen}a`;
    els.outTheta.textContent = `${snap.thetaDeg.toFixed(0)}°`;
    els.sliderTheta.value = String(snap.thetaDeg);

    els.ratioMeta.textContent = `r : d : L : CP = 1 : ${p.d.toFixed(2)} : ${p.L.toFixed(2)} : ${cpLen}`;

    // Highlight matching preset if exact
    els.presets.forEach((btn) => {
      const pr = M.PRESETS.find((item) => item.id === btn.dataset.preset);
      const match =
        pr &&
        Math.abs(pr.d - p.d) < 0.005 &&
        Math.abs(pr.L - p.L) < 0.005 &&
        Math.abs(pr.ext - p.ext) < 0.005 &&
        pr.mounting === p.mounting;
      btn.classList.toggle('is-active', Boolean(match));
    });

    els.togglePlay.textContent = state.playing ? 'Pause crank drive' : 'Turn crank drive';
    els.togglePlay.classList.toggle('is-paused', !state.playing);

    if (!a.rotatable) {
      els.rideTitle.textContent = 'Grashof toggle lockup';
      els.phaseReadout.textContent = `θ = ${snap.thetaDeg.toFixed(0)}° · Stop ±${a.limitDeg.toFixed(1)}°`;
      els.statBounce.textContent = 'Locked';
      els.statDuty.textContent = '0.0%';
      els.statOverlap.textContent = 'Jammed';
      els.statLift.textContent = '—';
      els.rippleMeta.textContent = `d + r exceeds 2L by ${Math.abs(a.marginMm).toFixed(0)} mm`;
      els.verdict.textContent =
        `Full crank rotation fails: at θ = ±${a.limitDeg.toFixed(1)}°, pivot span |O₄A| reaches 2L (${(2 * p.L).toFixed(2)} a), pulling rocker O₄C and coupler AC dead straight so the crank rebounds off a ${a.deadZoneDeg.toFixed(0)}° forbidden arc.`;
      return;
    }

    const phaseLabels = {
      handoff: 'Dual-ski handoff',
      stanceA: 'Ski A stance',
      stanceB: 'Ski B stance',
      swing: 'Single-ski swing',
    };
    els.phaseReadout.textContent = `θ = ${snap.thetaDeg.toFixed(0)}° · ${phaseLabels[snap.phaseState] || 'Walking'}`;

    els.statBounce.textContent = `${a.bounceMm.toFixed(2)} mm`;
    els.statDuty.textContent = `${a.dutyPct.toFixed(1)}%`;
    els.statOverlap.textContent = p.pair
      ? a.handoffOverlapDeg > 0.2
        ? `${a.handoffOverlapDeg.toFixed(1)}° / step`
        : '0° (gap!)'
      : 'Single ski';
    els.statLift.textContent = `${a.liftMm.toFixed(1)} mm`;

    if (p.mounting === 'direct') {
      els.rideTitle.textContent = 'Inverted arch pogo trap';
      els.rippleMeta.textContent = `Belly drops ${a.bounceMm.toFixed(1)} mm below chord`;
      els.verdict.textContent =
        `Pointing a single λ-leg straight down puts the flat 4.00 a chord on top and the 4.90 a return arch underneath — so instead of lifting off the floor, the return belly vaults the carriage up by ${a.bounceMm.toFixed(1)} mm twice every turn.`;
    } else if (a.isEquioscillating && p.pair) {
      els.rideTitle.textContent = 'Three-touch stance';
      els.rippleMeta.textContent = `W-curve · ${a.halfTurnRippleMm.toFixed(2)} mm peak`;
      els.verdict.textContent =
        `Chebyshev’s 1 : 2 : 2.5 : 2.5 linkage touches y = 4.000 a at 90°, 180°, and 270°, holding vertical ripple to ${a.bounceMm.toFixed(2)} mm across a 400 mm stride with ${a.handoffOverlapDeg.toFixed(0)}° of two-ski overlap at every step change.`;
    } else if (!p.pair) {
      els.rideTitle.textContent = 'Single-phase hopping ski';
      els.rippleMeta.textContent = `Stance ripple ${a.halfTurnRippleMm.toFixed(2)} mm`;
      els.verdict.textContent =
        `With the 180°-opposed partner disabled, Ski A still glides flat during its ${a.dutyPct.toFixed(0)}% stance arc, but during the ${a.liftMm.toFixed(1)} mm return arch the unassisted carriage drops back onto the sole.`;
    } else {
      els.rideTitle.textContent = a.handoffOverlapDeg > 0 ? 'Bowed stance stride' : 'Gapped rocking gait';
      els.rippleMeta.textContent = `90°–270° bow · ${a.halfTurnRippleMm.toFixed(1)} mm`;
      els.verdict.textContent =
        `Detuning the 1 : 2 : 2.5 : 2.5 proportion bends the three-point Chebyshev W-curve into an arc: flat duty falls to ${a.dutyPct.toFixed(1)}%, handoff overlap ${a.handoffOverlapDeg > 0 ? `shrinks to ${a.handoffOverlapDeg.toFixed(1)}°` : 'vanishes'}, and carriage bounce climbs to ${a.bounceMm.toFixed(1)} mm.`;
    }
  }

  function render() {
    const snap = currentSnapshot();
    updateReadouts(snap);
    renderLinkageStage(snap);
    renderTraceChart(snap);
    renderRippleMagnifier(snap);
  }

  function syncSlidersFromState() {
    els.sliderD.value = state.d.toFixed(2);
    els.sliderL.value = state.L.toFixed(2);
    els.sliderExt.value = state.ext.toFixed(2);
    els.showPair.checked = state.pair;
    els.mountingRadios.forEach((r) => {
      r.checked = r.value === state.mounting;
    });
  }

  // Event bindings
  els.mountingRadios.forEach((radio) => {
    radio.addEventListener('change', () => {
      if (radio.checked) {
        state.mounting = radio.value;
        render();
      }
    });
  });

  els.presets.forEach((btn) => {
    btn.addEventListener('click', () => {
      const pr = M.PRESETS.find((item) => item.id === btn.dataset.preset);
      if (!pr) return;
      state.d = pr.d;
      state.L = pr.L;
      state.ext = pr.ext;
      state.mounting = pr.mounting;
      state.pair = pr.pair;
      if (pr.id === 'jam') {
        state.continuousDeg = 142.2;
        state.oscDir = -1;
      }
      syncSlidersFromState();
      render();
    });
  });

  function onParamInput() {
    state.d = Number(els.sliderD.value);
    state.L = Number(els.sliderL.value);
    state.ext = Number(els.sliderExt.value);
    const clamped = M.clampAngleToValid(state.continuousDeg, currentParams());
    if (clamped.clamped) {
      state.continuousDeg = clamped.thetaDeg;
    }
    render();
  }

  els.sliderD.addEventListener('input', onParamInput);
  els.sliderL.addEventListener('input', onParamInput);
  els.sliderExt.addEventListener('input', onParamInput);

  els.sliderTheta.addEventListener('input', () => {
    state.playing = false;
    const raw = Number(els.sliderTheta.value);
    const clamped = M.clampAngleToValid(raw, currentParams());
    state.continuousDeg = clamped.thetaDeg;
    render();
  });

  els.togglePlay.addEventListener('click', () => {
    state.playing = !state.playing;
    if (state.playing) lastTick = performance.now();
    render();
  });

  els.showPair.addEventListener('change', () => {
    state.pair = els.showPair.checked;
    render();
  });

  // Direct crank dragging on #linkage-canvas
  function setCrankFromPointer(e) {
    if (!lastCam) return;
    const rect = els.linkageCanvas.getBoundingClientRect();
    const { w, h } = logicalSizes.get(els.linkageCanvas);
    const sx = ((e.clientX - rect.left) / rect.width) * w;
    const sy = ((e.clientY - rect.top) / rect.height) * h;
    const world = lastCam.cam.toWorld(sx, sy);
    const dx = world.x;
    const dy = world.y - lastCam.deckWorldY;
    const deg = M.normalizeDeg((Math.atan2(dy, dx) * 180) / Math.PI);
    const clamped = M.clampAngleToValid(deg, currentParams());

    // Keep continuousDeg smooth across 0/360 wrap when dragging
    const prevNorm = M.normalizeDeg(state.continuousDeg);
    let delta = clamped.thetaDeg - prevNorm;
    if (delta > 180) delta -= 360;
    if (delta < -180) delta += 360;
    state.continuousDeg = aRot() ? state.continuousDeg + delta : clamped.thetaDeg;
    render();
  }

  function aRot() {
    return getAnalysis().rotatable;
  }

  els.linkageCanvas.addEventListener('pointerdown', (e) => {
    state.draggingCrank = true;
    state.playing = false;
    els.linkageCanvas.setPointerCapture(e.pointerId);
    setCrankFromPointer(e);
  });

  els.linkageCanvas.addEventListener('pointermove', (e) => {
    if (!state.draggingCrank) return;
    setCrankFromPointer(e);
  });

  function endDrag(e) {
    if (!state.draggingCrank) return;
    state.draggingCrank = false;
    if (els.linkageCanvas.hasPointerCapture(e.pointerId)) {
      els.linkageCanvas.releasePointerCapture(e.pointerId);
    }
  }
  els.linkageCanvas.addEventListener('pointerup', endDrag);
  els.linkageCanvas.addEventListener('pointercancel', endDrag);

  window.addEventListener('resize', render);

  // Animation loop (~48 deg/sec steady workshop cadence)
  let lastTick = performance.now();
  function tick(now) {
    const dt = Math.min(0.05, Math.max(0, (now - lastTick) / 1000));
    lastTick = now;
    if (state.playing && !state.draggingCrank) {
      const speedDegPerSec = 52;
      const analysis = getAnalysis();
      if (analysis.rotatable) {
        state.continuousDeg += speedDegPerSec * dt;
      } else {
        // Oscillate between [-limitDeg, +limitDeg] when Grashof-locked
        const lim = Math.max(1, analysis.limitDeg - 0.15);
        let s = M.signedDeg(state.continuousDeg) + state.oscDir * speedDegPerSec * dt;
        if (s >= lim) {
          s = lim;
          state.oscDir = -1;
        } else if (s <= -lim) {
          s = -lim;
          state.oscDir = 1;
        }
        state.continuousDeg = M.normalizeDeg(s);
      }
      render();
    }
    requestAnimationFrame(tick);
  }

  // Automation API for deterministic tests and video capture
  window.FlatStepApp = {
    pause() {
      state.playing = false;
      render();
    },
    play() {
      state.playing = true;
      lastTick = performance.now();
      render();
    },
    setState(patch = {}) {
      if (patch.d !== undefined) state.d = Number(patch.d);
      if (patch.L !== undefined) state.L = Number(patch.L);
      if (patch.ext !== undefined) state.ext = Number(patch.ext);
      if (patch.mounting !== undefined) state.mounting = patch.mounting;
      if (patch.pair !== undefined) state.pair = Boolean(patch.pair);
      if (patch.thetaDeg !== undefined) state.continuousDeg = Number(patch.thetaDeg);
      if (patch.playing !== undefined) state.playing = Boolean(patch.playing);
      syncSlidersFromState();
      render();
    },
    getState() {
      return { ...state, snapshot: currentSnapshot() };
    },
  };

  syncSlidersFromState();
  render();
  requestAnimationFrame(tick);
})();
