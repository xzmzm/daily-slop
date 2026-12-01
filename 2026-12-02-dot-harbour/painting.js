/* An original harbour in three lights. Coordinates are in painting units. */
const Harbour = (() => {
  'use strict';

  const width = 1200, height = 650, scale = 2;
  const palettes = {
    dusk: [
      ['Linen', '#fff0cd'], ['Naples yellow', '#ffd173'], ['Apricot', '#f4aa71'],
      ['Tangerine', '#ed834e'], ['Dusty rose', '#cf8792'], ['Lilac', '#b3a7c7'],
      ['Shell pink', '#f5c4ac'], ['Slate violet', '#827895'], ['Sea glass', '#79a3a0'],
      ['Harbour blue', '#577989'], ['Prussian blue', '#3d536e'], ['Olive', '#969057'],
      ['Pine', '#4d6254'], ['Ochre', '#bc894b'], ['Vermilion', '#c5533b'],
      ['Blue-black', '#273e4b'], ['Celadon', '#a4b9ab'],
    ],
    morning: [
      ['Porcelain', '#fff5df'], ['Straw', '#f5dda0'], ['Blush', '#e6b8a6'],
      ['Salmon', '#dca496'], ['Heather', '#ae97af'], ['Periwinkle', '#a3bad2'],
      ['Pearl', '#d9d7d1'], ['Wisteria', '#8d90ac'], ['Mist green', '#9ec5bc'],
      ['Cornflower', '#799bb5'], ['Denim', '#526e90'], ['Sage', '#9ca887'],
      ['Juniper', '#597d71'], ['Raw sienna', '#b49a73'], ['Brick rose', '#b77469'],
      ['Indigo', '#3a5268'], ['Opal', '#c6d6c4'],
    ],
    noon: [
      ['Chalk', '#fff4d4'], ['Buttercup', '#ffda64'], ['Sand', '#eac589'],
      ['Marigold', '#e3aa50'], ['Coral', '#df9a84'], ['Sky blue', '#79b8d2'],
      ['Pale blue', '#c1e0d9'], ['Blue slate', '#7a9faa'], ['Turquoise', '#50b1ad'],
      ['Cerulean', '#348fa9'], ['Cobalt', '#316d94'], ['Leaf green', '#92a751'],
      ['Cypress', '#437353'], ['Yellow ochre', '#c99b4e'], ['Scarlet', '#cc6244'],
      ['Midnight', '#26495c'], ['Eau de nil', '#a3d7c2'],
    ],
  };

  // Each list is a small weighted bag of pigment indices. Each mark gets one ink.
  const recipes = {
    skyTop: [5,5,5,5,5,6,4], skyMid: [6,6,6,6,5,4,2], skyLow: [2,6,6,2,2,6,4],
    cloud: [6,6,0,6,2], sun: [1,1,1,1,1,0,0],
    hills: [7,7,7,5,5,4], ridge: [7,9,9,9,8,7], farBank: [7,12,9,11,13],
    waterFar: [8,16,9,8,5,16], waterMid: [9,8,8,9,7,9,10],
    waterDeep: [9,10,10,8,10,15,9], ripple: [16,8,16,7,8,9],
    current: [10,9,10,7,15], glint: [1,2,2,0,3,6], glintEdge: [4,6,2,16,13],
    grass: [11,11,13,12,12,11], cliff: [13,2,13,4,13,14], rock: [12,15,10,7,12],
    leaf: [12,12,15,11,10], bark: [15,12,13], wall: [0,0,1,6,2],
    shade: [5,7,6,13,2], roof: [14,14,3,13,15], iron: [15,15,10,13],
    sail: [0,0,1,0,6,2], redSail: [14,14,3,3,2,13], hull: [15,15,10,12,14],
  };
  const zones = {
    sky: 'Open sky', cloud: 'Cloud bank', sun: 'Sun disc', hills: 'Distant hills',
    ridge: 'Distant hills', farBank: 'Far shore', water: 'Open water',
    ripple: 'Water ripple', current: 'Open water', glint: 'Sun path', glintEdge: 'Sun path',
    grass: 'Headland', cliff: 'Cliff face', rock: 'Shore rocks', leaf: 'Cypress grove',
    bark: 'Cypress grove', wall: 'Whitewash', shade: 'Shaded wall', roof: 'Terracotta',
    iron: 'Ironwork', sail: 'Linen sail', redSail: 'Ochre sail', hull: 'Boat hull',
  };
  const names = Object.keys(zones);
  const code = Object.fromEntries(names.map((name, i) => [name, i]));

  function randomSource(seed) {
    return () => {
      seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
  }

  function makeMap() {
    const mask = document.createElement('canvas');
    mask.width = width;
    mask.height = height;
    const ctx = mask.getContext('2d', {willReadFrequently: true});
    const random = randomSource(18591202);
    const ink = name => 'rgb(' + code[name] * 8 + ',0,0)';
    function path(name, outline) {
      ctx.fillStyle = ink(name);
      ctx.fill(new Path2D(outline));
    }
    function rect(name, x, y, w, h) {
      ctx.fillStyle = ink(name);
      ctx.fillRect(x, y, w, h);
    }
    function oval(name, x, y, rx, ry, angle = 0) {
      ctx.fillStyle = ink(name);
      ctx.beginPath();
      ctx.ellipse(x, y, rx, ry, angle, 0, Math.PI * 2);
      ctx.fill();
    }
    function streak(name, x, y, length, depth) {
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(length, depth);
      path(name, 'M0 0 Q.32 -.8 .74 -.28 L1 .07 Q.64 .09 .37 .46 Z');
      ctx.restore();
    }
    function cottage(x, y, size) {
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(size, size);
      rect('wall', -19, -20, 34, 20);
      path('shade', 'M15 -20 L24 -13 L24 0 H15Z');
      path('roof', 'M-24 -18 L-13 -32 H13 L24 -17 H-24Z');
      rect('iron', -10, -14, 4, 6);
      rect('shade', 2, -12, 5, 12);
      rect('roof', 6, -36, 4, 8);
      ctx.restore();
    }
    function tree(x, y, tall, lean) {
      ctx.save();
      ctx.translate(x, y);
      ctx.transform(tall, 0, -lean, tall, 0, 0);
      rect('bark', -.022, -.37, .044, .37);
      path('leaf', 'M-.02 -.08 Q-.17 -.15 -.125 -.37 Q-.15 -.5 -.10 -.64 Q-.075 -.83 -.012 -1 Q.04 -.88 .047 -.77 Q.13 -.56 .10 -.43 Q.19 -.16 .065 -.10Z');
      ctx.restore();
    }
    function boat(x, y, size) {
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(size, size);
      for (let i = 0; i < 14; i++) {
        const breadth = (1 - i / 18) * 62;
        streak(i % 3 === 0 ? 'glintEdge' : 'current', -breadth + random() * 17,
          10 + i * 3.6, breadth * (1 + random()), 1.8 + random() * 2.4);
      }
      path('iron', 'M-3 -139 L.8 -140 L4 0 H0Z');
      path('sail', 'M-6 -130 Q-20 -92 -66 -25 Q-38 -30 -6 -22Z');
      path('redSail', 'M3 -116 Q37 -87 56 -35 Q36 -27 5 -24Z');
      path('shade', 'M-6 -120 L-7 -23 L-14 -25Z');
      path('roof', 'M-3 -140 L-26 -136 L-4 -132Z');
      path('hull', 'M-76 -10 Q-17 -4 71 -14 L51 3 Q7 13 -50 6Z');
      path('cliff', 'M-76 -11 Q-5 -5 69 -15 L62 -10 Q-5 -1 -71 -6Z');
      rect('iron', 13, -20, 7, 13);
      ctx.restore();
    }

    rect('sky', 0, 0, width, height);
    path('cloud', 'M-22 91 Q27 89 44 81 Q64 77 82 82 Q101 76 125 84 Q163 84 182 91 Q113 89 70 94 Q18 98 -22 94Z');
    path('cloud', 'M672 80 Q721 75 748 69 Q763 64 787 69 Q808 63 822 68 Q849 67 872 74 Q836 77 799 75 Q739 82 672 80Z');
    for (const [x, y, span] of [[-60,105,226],[152,83,102],[570,92,144],[730,71,304],[929,182,204],[29,222,165]]) {
      for (let i = 0; i < 16; i++)
        streak('cloud', x + random() * span * .8, y + random() * 12, span * (.15 + random() * .5), 2 + random() * 5);
    }
    oval('sun', 375, 163, 62, 62);
    path('hills', 'M0 254 Q60 235 125 249 T247 253 Q312 245 375 265 T495 264 Q565 236 648 257 Q690 268 742 252 T841 239 Q915 250 981 225 T1102 217 Q1151 203 1200 209 V315 H0Z');
    path('ridge', 'M0 267 Q76 239 146 261 T291 281 Q362 275 410 287 Q511 297 591 271 T704 273 Q746 285 816 261 T939 249 Q1058 260 1200 232 V320 H0Z');
    path('farBank', 'M0 283 Q72 264 132 277 T244 292 L309 304 H0Z');
    rect('water', 0, 300, width, height - 300);

    for (let i = 0; i < 490; i++) {
      const y = 302 + random() * 350, near = (y - 300) / 350;
      streak(random() < .66 ? 'ripple' : 'current', random() * width - 35, y,
        4 + random() * (15 + near * 86), 1.4 + near * (1.4 + random() * 6));
    }
    for (let row = 0; row < 102; row++) {
      const depth = row / 101, y = 302 + 348 * depth ** 1.45;
      const spread = 12 + 115 * depth + 10 * Math.sin(row * .32);
      const middle = 375 - 24 * depth + Math.sin(row * .76) * (4 + 9 * depth);
      for (let i = 0; i < 6; i++) {
        const side = (random() * 2 - 1) * spread;
        const length = 5 + random() * (13 + 40 * depth);
        streak(Math.abs(side) < spread * .63 ? 'glint' : 'glintEdge',
          middle + side - length / 2, y + random() * 3, length, 2.3 + depth * 6);
      }
    }

    // Harbour mouth, low village and a nearer, terraced headland.
    path('rock', 'M664 357 L730 350 L788 349 L856 336 L964 337 L1200 354 V409 L1142 404 L1100 393 L1051 396 L985 380 L939 379 L911 370 L838 369 L805 362 L733 365Z');
    path('cliff', 'M702 353 L812 341 L924 327 L1059 318 L1200 277 V385 L1158 378 L1124 381 L1091 366 L1042 372 L988 359 L955 367 L896 357 L862 362 L816 353 L769 359Z');
    path('grass', 'M676 353 Q728 350 771 337 Q830 339 874 319 T946 313 Q999 314 1044 295 Q1121 302 1200 253 V340 Q1159 344 1105 336 Q1067 353 1006 340 L960 349 Q906 334 858 348 Q805 342 771 351Z');
    for (let i = 0; i < 38; i++) {
      const x = 825 + random() * 360;
      streak('rock', x, 360 + (x - 825) * .085 + random() * 5, 7 + random() * 29, 2 + random() * 5);
    }
    cottage(781, 338, .48);
    cottage(820, 334, .62);
    cottage(852, 325, .48);
    cottage(1022, 311, .95);
    for (const [x,y,t,l] of [[972,316,47,2],[988,312,38,1],[1066,307,54,4],[1081,305,72,4],[1099,303,58,3],[1125,297,78,2],[1144,293,92,3],[1163,285,65,2],[1181,283,81,2],[1201,275,75,3]])
      tree(x, y, t, l);

    // The tower widens at its foot. Its shaded side runs through the stripe.
    path('wall', 'M913 170 L938 170 L947 325 Q928 330 904 325Z');
    path('shade', 'M930 170 H938 L947 325 Q939 328 932 327Z');
    path('roof', 'M910 221 L941 220 L943 249 L909 251Z');
    path('iron', 'M905 170 H945 L940 177 H911Z');
    rect('iron', 911, 148, 28, 17);
    rect('sun', 916, 150, 7, 12);
    rect('wall', 926, 150, 5, 12);
    path('roof', 'M906 148 L924 133 L944 148Z');
    rect('iron', 923, 127, 2.5, 9);
    rect('iron', 905, 164, 40, 4);
    rect('iron', 905, 161, 2, 10);
    rect('iron', 942, 161, 2, 10);
    rect('iron', 919, 194, 4.7, 9);
    rect('iron', 918, 264, 5.5, 10);
    path('iron', 'M916 327 V308 Q921 299 926 308 V327Z');
    cottage(884, 330, .95);
    boat(243, 470, .98);
    boat(611, 377, .45);
    // A near bank interrupts the open water and sets off the distant headland.
    path('rock', 'M0 537 Q46 549 61 570 L105 582 L115 596 L154 602 L175 622 L218 631 L239 650 H0Z');
    path('cliff', 'M0 541 L35 551 L53 569 L89 578 L102 595 L141 602 L154 616 L184 625 L199 640 Q123 614 89 608 L38 579 L0 583Z');
    path('leaf', 'M0 533 Q32 538 48 558 Q65 571 92 575 L103 589 Q129 589 145 608 Q109 600 70 592 L0 568Z');
    for (let i = 0; i < 65; i++) {
      const x = random() * 128, y = 542 + .50 * x + random() * 14;
      const tall = 4 + (1 - x / 160) * random() * 21;
      oval(i % 4 ? 'grass' : 'cliff', x, y - tall * .45, 1.2 + random() * 2, tall * .65, .25 + random() * .5);
    }
    return ctx.getImageData(0, 0, width, height).data;
  }

  const clamp = (n, low, high) => Math.max(low, Math.min(high, n));
  function makePlate() {
    const map = makeMap();
    const random = randomSource(20261202);
    const zoneAt = (x, y) => names[Math.round(map[4 * (clamp(Math.floor(y), 0, height-1) * width
      + clamp(Math.floor(x), 0, width-1))] / 8)];
    const marks = [];
    // Spatial bins serve the loupe, so dragging never traverses the whole painting.
    const binSize = 32, columns = Math.ceil(width / binSize);
    const bins = Array.from({length: columns * Math.ceil(height / binSize)}, () => []);
    function layer(step, radius) {
      for (let row = 0; row * step < height + step; row++) {
        for (let col = 0; col * step < width + step; col++) {
          const x = clamp((col + .5 * (row % 2) + (random() - .5) * .95) * step, 0, width - .01);
          const y = clamp((row + (random() - .5) * .96) * step, 0, height - .01);
          const zone = zoneAt(x, y);
          let mix = zone;
          if (zone === 'sky') {
            const band = y + (random() - .5) * 110 + 10 * Math.sin(x / 96);
            mix = band < 91 ? 'skyTop' : band < 216 ? 'skyMid' : 'skyLow';
          } else if (zone === 'water') {
            const band = y + (random() - .5) * 90 + 12 * Math.sin(x / 85);
            mix = band < 371 ? 'waterFar' : band < 510 ? 'waterMid' : 'waterDeep';
          }
          const bag = recipes[mix];
          const ink = bag[Math.floor(random() * bag.length)];
          const wet = ['water','ripple','current','glint','glintEdge'].includes(zone);
          const size = radius * (.69 + random() * .65);
          const rx = size * (wet ? 1.40 : 1.07), ry = size * (wet ? .64 : .82);
          const angle = wet ? (random() - .5) * .24 : -.36 + (random() - .5) * 1.65;
          const mark = {x, y, rx, ry, angle, ink, order: marks.length};
          marks.push(mark);
          bins[Math.floor(y / binSize) * columns + Math.floor(x / binSize)].push(mark);
        }
      }
    }
    layer(6.6, 5.2);
    layer(3.65, 1.94);

    function drawMarks(ctx, dots, palette) {
      for (const {x, y, rx, ry, angle, ink} of dots) {
        ctx.fillStyle = palette[ink][1];
        ctx.beginPath();
        ctx.ellipse(x, y, rx, ry, angle, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    function paint(canvas, light) {
      canvas.width = width * scale;
      canvas.height = height * scale;
      const ctx = canvas.getContext('2d', {willReadFrequently: true});
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      ctx.fillStyle = palettes[light][6][1];
      ctx.fillRect(0, 0, width, height);
      drawMarks(ctx, marks, palettes[light]);
    }

    function nearby(x, y, radius) {
      const dots = [];
      const xmin = Math.floor(Math.max(0, x - radius) / binSize);
      const xmax = Math.floor(Math.min(width - 1, x + radius) / binSize);
      const ymin = Math.floor(Math.max(0, y - radius) / binSize);
      const ymax = Math.floor(Math.min(height - 1, y + radius) / binSize);
      for (let row = ymin; row <= ymax; row++) {
        for (let col = xmin; col <= xmax; col++) {
          dots.push(...bins[row * columns + col]);
        }
      }
      return dots;
    }

    function inspect(lens, light, x, y, radius) {
      // Include marks that overhang the crop. Restore their original stacking order.
      const dots = nearby(x, y, radius + 11).sort((a, b) => a.order - b.order);
      const zoom = lens.width / (2 * radius);
      const ctx = lens.getContext('2d');
      ctx.setTransform(zoom, 0, 0, zoom, (radius - x) * zoom, (radius - y) * zoom);
      ctx.fillStyle = palettes[light][6][1];
      ctx.fillRect(x - radius - 1, y - radius - 1, 2 * radius + 2, 2 * radius + 2);
      drawMarks(ctx, dots, palettes[light]);
      const hits = Array(palettes[light].length).fill(0);
      for (const dot of dots) {
        if ((dot.x - x) ** 2 + (dot.y - y) ** 2 <= radius ** 2) hits[dot.ink]++;
      }
      return hits.map((count, ink) => ({count, ink})).filter(p => p.count)
        .sort((a, b) => b.count - a.count || a.ink - b.ink).slice(0, 3);
    }
    return {paint, inspect, label: (x, y) => zones[zoneAt(x, y)]};
  }
  return {width, height, scale, palettes, makePlate};
})();
