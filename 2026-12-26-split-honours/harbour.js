'use strict';

// A small printed landscape. Redraw the coast only when the paper changes size.
// The moving layers are separate, so a slider drag never rebuilds the mountains.
const harbour = (() => {
  const paper = document.getElementById('harbour');
  const poster = paper.parentNode;
  const boats = [...document.querySelectorAll('.boat')];
  const ripple = document.createElement('canvas');
  ripple.setAttribute('aria-hidden', 'true');
  paper.after(ripple);
  let w, h, horizon, sun, unit, ctx, seed, glints, birds;
  const rand = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const between = (a, b) => a + (b - a) * rand();

  function rect(x, y, width, height, colour) {
    ctx.fillStyle = colour;
    ctx.fillRect(x, y, width, height);
  }
  function shape(colour, points) {
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.moveTo(points[0], points[1]);
    for (let i = 2; i < points.length; i += 2) ctx.lineTo(points[i], points[i+1]);
    ctx.closePath();
    ctx.fill();
  }
  function disc(x, y, radius, colour) {
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI*2);
    ctx.fill();
  }
  function gradient(y1, y2, stops) {
    const g = ctx.createLinearGradient(0, y1, 0, y2);
    for (const [at, colour] of stops) g.addColorStop(at, colour);
    return g;
  }

  function cloud(x, y, width, height) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(width, height);
    // Flat-bottomed banks with a sunlit rim and a few torn-off streamers.
    const path = new Path2D('M-.54 0 Q-.49-.1-.35-.1 Q-.34-.46-.25-.37 Q-.19-.87-.11-.68 Q-.036-1.32.05-.74 Q.13-.76.15-.46 Q.26-.57.29-.22 Q.38-.3.4-.11 L.55-.02 Z');
    ctx.fillStyle = '#fff9df';
    ctx.fill(path);
    shape('#f7eac9', [-.44,0, -.18,-.18, -.11,-.12, .04,-.39, .17,-.29, .21,-.13, .47,-.02]);
    for (let i = 0; i < 8; i++) {
      const X = between(-.58,.52), Y = between(-.07,.15);
      shape('#fff9df',[X,Y, X+rand()*.24,Y-.046, X+.32,Y-.028, X+.08,Y+.02]);
    }
    ctx.restore();
  }

  function sky() {
    rect(0,0,w,horizon,gradient(0,horizon,[[0,'#99d2e1'],[.53,'#c3e3e0'],[1,'#ffedc5']]));
    const wash = ctx.createRadialGradient(0,0,0,0,0,w*.75);
    wash.addColorStop(0,'#fbf9df83');
    wash.addColorStop(1,'#fdfae200');
    rect(0,0,w,horizon,wash);
    const compact = w < 601;
    disc(sun, horizon - unit*99, unit * 76, '#ffbd4c');
    cloud(w*.925,horizon-106*unit,unit*514,unit*106);
    cloud(w*.74,horizon-92*unit,unit*421,unit*35);
    cloud(w*.46,horizon-56*unit,unit*300,unit*36);
    cloud(-30*unit,horizon-62*unit,unit*456,unit*75);
    cloud(w*.27,horizon-55*unit,unit*360,unit*21);
    if (!compact) {
      cloud(w*.47,horizon-196*unit,unit*250,unit*19);
      cloud(w*1.07,horizon-231*unit,unit*398,unit*34);
    }
    for (let i=0; i<38; i++) {
      const x=rand()*w, y=horizon-unit*between(54, compact ? 129 : 180);
      const len=unit*between(19,118);
      shape('#fff6d6a6',[x,y, x+len*.62,y-2*unit, x+len,y-2*unit, x+len*.4,y+unit]);
    }
  }

  // Piecewise ridgelines in page-width fractions and heights above sea level.
  function ridge(points, colour, shadow, roughness) {
    const line = [0,horizon+1];
    let jitter = 0;
    for (let i = 1; i < points.length; i++) {
      const [ax,ay] = points[i-1], [bx,by] = points[i];
      for (let x = ax*w; x < bx*w; x += 2*unit) {
        const t = (x/w-ax)/(bx-ax);
        jitter = jitter*.76 + between(-roughness, roughness);
        line.push(x,horizon-unit*(ay + t*(by-ay) + jitter));
      }
    }
    shape(colour,[...line,w,horizon-unit*points.at(-1)[1],w,horizon+1]);
    for (let i=2; i<line.length-4; i+=2) {
      const x=line[i], y=line[i+1];
      if (rand() < .87) continue;
      const length = (horizon-y)*between(.3,1.1);
      shape(shadow,[x,y, x+length*.38,y+length*.65, x+length*.53,horizon, x+length*.33,horizon, x+length*.21,y+length*.48]);
    }
  }

  function town(x,y,s) {
    ctx.save();
    ctx.translate(x,y);
    ctx.scale(s,s);
    rect(0,-7,16,7,'#ffeabf');
    rect(12,-7,5,7,'#b5996d');
    shape('#c34e2a',[-1,-7,3,-11,14,-11,18,-7]);
    for (let i=0; i<3; i++) rect(2+i*4,-5,1.9,3,'#133849');
    ctx.restore();
  }

  function lighthouse(x, y, scale) {
    ctx.save();
    ctx.translate(x,y);
    ctx.scale(scale,scale);
    const dark = '#103448';
    shape('#fff8d9',[-13,3,-7,-57,7,-57,14,4]);
    shape('#95a9a5',[-13,3,-7,-57,-2,-57,-5,3]);
    shape('#dd4a29',[-10,-27,-9,-43,9,-43,11,-27]);
    shape('#9f3722',[-10,-27,-9,-43,-3,-43,-4,-27]);
    rect(-2,-21,3,6,dark);
    rect(-3,-9,6,12,dark);
    rect(-11,-59,22,4,dark);
    rect(-7,-72,14,13,dark);
    rect(-5,-70,10,10,'#ffd880');
    rect(-2,-70,2,10,'#fffce8');
    rect(-12,-65,24,1.5,dark);
    for (let dx=-12; dx<=12; dx+=4) rect(dx,-65,1,8,dark);
    shape('#c83919',[-10,-72,-2,-80,2,-80,10,-72]);
    rect(-.8,-87,1.6,9,dark);
    disc(0,-87,1.6,dark);
    town(-35,4,1.55);
    town(9,6,1.2);
    ctx.restore();
  }

  function coast() {
    ridge([[0,76],[.14,49],[.28,33],[.35,56],[.42,51],[.46,34],[.56,61],[.59,62],[.67,96],[.71,88],[.77,122],[.84,132],[.88,110],[.91,104],[1,61]], '#78a9b7','#6896aa55',1.25);
    ridge([[0,55],[.19,28],[.32,35],[.46,14],[.52,33],[.60,22],[.68,49],[.73,52],[.84,84],[.91,44],[1,91]], '#45869e','#2d708b52',1);
    ridge([[0,70],[.04,56],[.14,25],[.22,36],[.31,10],[.4,18],[.51,1],[.67,24],[.76,18],[.91,57],[1,70]], '#326882','#12496157',1.15);
    for (let i=0; i<235; i++) {
      const x=between(.71,1), y=horizon-(x-.70)*unit*between(50,154);
      const size=between(.8,3.7)*unit;
      rect(x*w,y,size*1.8,size,rand()>.28?'#f5d4a8':'#fff7de');
      if (rand()<.3) rect(x*w,y-unit,size*1.8,unit,'#be6c3f');
    }
    for (let i=0;i<80;i++) {
      const x=between(.76,1)*w;
      rect(x,horizon-unit*rand()*19,unit*.8,unit*18,'#e8d8b6');
    }
    const rock = '#143e52';
    shape(rock,[0,horizon,0,horizon-46*unit, .08*w,horizon-29*unit, .12*w,horizon-36*unit, .16*w,horizon-22*unit, .19*w,horizon-20*unit, .26*w,horizon]);
    for(let i=0;i<230;i++) {
      const x=between(0,.235);
      const y=horizon-(.25-x)*168*unit;
      const size=between(2,10)*unit;
      disc(x*w,y-size,size,rand()>.5?'#154352':'#215565');
      if (rand()<.16) shape(rock,[x*w-size*.48,y, x*w,y-size*between(2.1,3.8), x*w+size*.48,y]);
    }
    lighthouse(w*.123, horizon-26*unit, unit*.78);
    for(let i=0;i<22;i++) {
      const x=between(-.01,.218)*w, y=horizon-unit*between(1,12);
      shape(rand()<.5?'#986747':'#73584b',[x,y,x+18*unit,y-3*unit,x+40*unit,horizon,x-8*unit,horizon]);
    }
    for(let i=0; i<8; i++) {
      const x=between(.27, .97)*w, size=unit*between(5,17);
      shape('#fff9d9',[x,horizon,x+size*.54,horizon-size,x+size*.54,horizon]);
    }
  }

  function sea() {
    rect(0,horizon,w,h-horizon,gradient(horizon,h,[[0,'#55adb0'],[.19,'#188e9f'],[.57,'#087088'],[1,'#054363']]));
    rect(0,horizon,w,1.2*unit,'#e6e6ca');
    for (let i=0; i<3200; i++) {
      const x=rand()*w, p=rand()**1.75, y=horizon+p*(h-horizon);
      const dx=unit*between(5,83)*(.24+p), dy=unit*between(.6,5)*(.2+p);
      const lit = Math.abs(x-sun) < unit*between(12,112)*(1+p*.4);
      const c = lit && rand()<.59 ? '#ffda87bc' : rand()<.54 ? '#073d5a55' : '#8ee1cf66';
      shape(c,[x,y,x+dx*.72,y-dy,x+dx,y-.5*dy,x+dx*.86,y+dy*.2,x+dx*.2,y+dy*.44]);
    }
    for (let i=0; i<145; i++) {
      const x=between(-.1,1)*w, p=between(.1,1.08), y=horizon+p*(h-horizon);
      const dx=unit*between(25,130)*p, dy=unit*between(5,14)*p;
      shape('#06335068',[x,y,x+dx*.3,y-dy*.35,x+dx*.5,y-dy,x+dx*.7,y-dy*.45,x+dx,y,x+dx*.5,y+dy*.14]);
      if (rand()<.66) shape('#e5f6dcac',[x+dx*.1,y,x+dx*.45,y-dy*1.15,x+dx*.69,y-dy*.56,x+dx*.48,y-dy*.61]);
    }
    glints = Array.from({length: 235}, () => {
      const p=rand()**1.5;
      return [rand() < .43 ? sun+unit*between(-84,84) : rand()*w,
        horizon + p * (h-horizon), between(3,34)*unit*(.25+p), rand()*6];
    });
  }

  function wake(boat) {
    const spray = document.createElement('canvas');
    boat.append(spray);
    spray.width = 1400;
    spray.height = 160;
    ctx = spray.getContext('2d');
    ctx.setTransform(2,0,0,2,520,80);
    shape('#022b49bb',[-54,8,111,-4,386,4,348,15,99,20,-180,12]);
    for (let i=0; i<420; i++) {
      const x=between(-260,370), depth=between(0,1);
      const y=depth*depth*28;
      const colour = x>90 && x<340 ? '#032f4bb5' : '#98dacc8a';
      shape(colour,[x,y,x+between(4,55),y+2,x+12,y+4]);
    }
    for (let i=0; i<125; i++) {
      const x=between(-200,395), y=between(-2,20);
      const dx=between(3,26);
      shape('#faf9d6cc',[x,y,x+dx,y-2,x+dx*1.38,y-1]);
    }
    for (const [cx,space] of [[48,188],[379,123]]) {
      for(let i=0; i<280; i++) {
        const q=rand(), x=cx-q*space, y=between(-8,13)+5*q;
        const size=between(.5,4)*(1-q);
        shape('#fffde3',[x-size*3,y+size, x+size,y-size, x+size*2,y+size*.3]);
        if (rand()>.56) disc(x+10,y-rand()*20*(1-q),size*.42,'#fffee8');
      }
    }
    shape('#ffffeb',[302,4,346,-7,369,-19,362,-9,397,-13,383,-4,395,1,368,6]);
  }

  function grain() {
    const noise = document.createElement('canvas');
    noise.width = noise.height = 200;
    ctx = noise.getContext('2d');
    const pixels = ctx.createImageData(200,200);
    for (let i=0; i<pixels.data.length; i+=4) {
      const light = rand() < .5 ? 255 : 0;
      pixels.data[i] = pixels.data[i+1] = pixels.data[i+2] = light;
      pixels.data[i+3] = rand()*23;
    }
    ctx.putImageData(pixels,0,0);
    poster.style.setProperty('--grain','url(' + noise.toDataURL() + ')');
  }

  function paint() {
    seed = 1837;
    w = paper.clientWidth;
    h = paper.clientHeight;
    if (!w || !h) return;
    const ratio = Math.min(2,window.devicePixelRatio);
    for (const layer of [paper, ripple]) {
      layer.width = w*ratio;
      layer.height = h*ratio;
      layer.getContext('2d').scale(ratio,ratio);
    }
    unit = Math.min(h/500, w/950);
    horizon = h * (w<601 ? .69 : .642);
    sun = w * (w<601 ? .55 : .544);
    ctx = paper.getContext('2d');
    sky();
    coast();
    sea();
    birds = [[.52,.191,17],[.549,.158,12],[.566,.222,10],[.89,.448,10],[.914,.418,8],[.873,.409,6]];
    animate(0, true);
  }

  let prev = -Infinity;
  function animate(now, still) {
    if (!w || !h || (!still && now-prev < 30)) return;
    prev = now;
    const t = still ? 0 : now/1000;
    ctx = ripple.getContext('2d');
    ctx.clearRect(0,0,w,h);
    for (const [x,y,width,phase] of glints) {
      const a = Math.sin(phase+t*1.65);
      if (a > 0) rect(x+a*7*unit, y, width*a, 1.6*unit, '#fffde8ba');
    }
    if (w>600) {
      for (const [px,py,size] of birds) {
        const a = size*unit;
        const x = w*px+a*2*Math.sin(t*.23+py), y = h*py+a*.48*Math.sin(t*.65+size);
        const rise = a*(.45+.25*Math.sin(t*2.75+size));
        ctx.beginPath();
        ctx.moveTo(x-a,y-rise);
        ctx.quadraticCurveTo(x-a*.38,y-rise-.5,x,y-a*.23);
        ctx.quadraticCurveTo(x+a*.47,y-rise-3,x+a,y-rise+1);
        ctx.quadraticCurveTo(x+a*.37,y-rise-1,x,y+a*.1);
        ctx.quadraticCurveTo(x-a*.36,y-rise+1,x-a,y-rise);
        ctx.fillStyle='#103145';
        ctx.fill();
      }
    }
    for (let i=0; i<boats.length; i++) {
      const angle = Math.sin(t*(1.85+i*.43)+i*3);
      const bob = Math.cos(t*(1.62+i*.42)+i*2);
      boats[i].firstElementChild.style.transform = 'translateY('+bob*.52+'%) rotate('+angle*.95+'deg)';
      boats[i].lastElementChild.style.transform = 'translateX('+angle*.6+'%) scaleY('+(1+ .09*bob)+')';
    }
  }

  seed = 27;
  boats.forEach(wake);
  grain();
  new ResizeObserver(paint).observe(paper);
  return {animate};
})();
