const $ = id => document.getElementById(id);
const canvas = $('bun'), ctx = canvas.getContext('2d');
const tau = 2 * Math.PI;
const sample = (n, point) => Array.from({length:n+1}, (_,i) => point(i/n));
const rotate = ([x,y], a) => [x*Math.cos(a)-y*Math.sin(a), x*Math.sin(a)+y*Math.cos(a)];
const curl = sample(95, t => {
  const a = (t-1)*tau*1.08, r = 5 + t*83;
  return [r*Math.sin(a), -88+r*Math.cos(a)];
});
const shapes = {
  Lucia: curl.concat(curl.slice(0,-1).reverse().map(([x,y])=>[-x,-y])).map(p=>rotate(p,.38)),
  Heart: sample(160, t => {
    const a = (t-.5)*5.13;
    return [134*Math.sin(a)**3, -9*(13*Math.cos(a)-5*Math.cos(2*a)-2*Math.cos(3*a)-Math.cos(4*a))-14];
  }),
  Coil: sample(180, t => rotate([10+143*t,0],t*tau*2.23)),
  Wave: sample(120, t => rotate([117*Math.sin(t*3*Math.PI),190*t-95],.12))
};
let shape, points, drawing = false, radius = +$('width').value;
const tray = [];
$('rim').innerHTML = Array.from({length:12},(_,i)=>`<use href="#sprig" transform="rotate(${30*i} 250 250) translate(250 0)"/>`).join('');
for (const [name,path] of Object.entries(shapes)) {
  const button = document.createElement('button');
  button.id = name;
  button.innerHTML = `<svg viewBox="-200 -200 400 400" aria-hidden="true"><polyline points="${path.join(' ')}"/></svg>${name}`;
  button.onclick = () => { shape = name; points = path; fresh(); };
  document.querySelector('.shapes').append(button);
}

function raisin(x,y) {
  ctx.save();
  ctx.translate(x,y);
  ctx.rotate(x*.08);
  const fill = ctx.createRadialGradient(-3,-5,0,0,0,14);
  fill.addColorStop(0,'#a8623a');
  fill.addColorStop(.5,'#55281f');
  fill.addColorStop(1,'#250f0b');
  ctx.fillStyle = fill;
  ctx.shadowColor = '#6f320b';
  ctx.shadowBlur = 12;
  ctx.beginPath();
  ctx.ellipse(0,0,9,12,0,0,tau);
  ctx.fill();
  ctx.strokeStyle='#33151099';
  ctx.stroke(new Path2D('M-5 -7q6 7 0 11M4 -8q-5 6 0 15M0 -3l-2 10'));
  ctx.restore();
}

// Build one height field for the whole strand so the seams brown naturally.
function paint(baked) {
  const n = canvas.width, scale = n/400, r = scale*radius*(baked ? 1.17 : 1);
  const dist = new Float32Array(n*n).fill(Infinity);
  let previous = points[0];
  for (const p of points) {
    const steps = Math.max(1,Math.ceil(Math.hypot(p[0]-previous[0],p[1]-previous[1])/2));
    for (let k=1;k<=steps;k++) {
      const cx = (200+previous[0]+(p[0]-previous[0])*k/steps)*scale;
      const cy = (200+previous[1]+(p[1]-previous[1])*k/steps)*scale;
      for (let y=Math.max(0,Math.floor(cy-r));y<Math.min(n,cy+r+1);y++) {
        const dy = (y-cy)**2;
        for (let x=Math.max(0,Math.floor(cx-r));x<Math.min(n,cx+r+1);x++) {
          const d = dy + (x-cx)**2;
          if (d<dist[y*n+x]) dist[y*n+x] = d;
        }
      }
    }
    previous = p;
  }
  const image = ctx.createImageData(n,n), pixels = image.data;
  const height = d => Math.sqrt(Math.max(0,1-d/(r*r)));
  let seed=13;
  for (let i=0;i<dist.length;i++) {
    if (dist[i] > r*r) continue;
    const x=i%n, y=Math.floor(i/n);
    const z=height(dist[i]);
    const tilt = ((height(dist[i+1])-height(dist[i-1]))*.58+
                  (height(dist[i+n])-height(dist[i-n]))*.82)*r/2;
    const light = Math.max(0, (z+.65*tilt)/Math.sqrt(1+tilt*tilt)/1.193);
    seed = (Math.imul(seed,1664525)+1013904223)>>>0;
    const grain = (seed/4294967296-.5)*(baked?22:12);
    const toast = Math.sin(x*.075+y*.02)*Math.sin(y*.061)+.45*Math.sin(x*.25-y*.11);
    const shine = 48*light**18 + grain + (baked?9:3)*toast;
    const v = .43*z+.57*light;
    pixels.set(baked ? [126+120*v+shine,48+93*v+shine,9+22*v+shine,255]
                     : [172+95*v+shine,92+112*v+shine,20+60*v+shine,255],i*4);
  }
  ctx.putImageData(image,0,0);
  ctx.save();
  ctx.setTransform(scale,0,0,scale,n/2,n/2);
  raisin(...points[0]);
  raisin(...points[points.length-1]);
  ctx.restore();
  canvas.style.filter = baked ? 'drop-shadow(2px 7px 5px #65260666)' : 'drop-shadow(1px 5px 4px #692b0955)';
}

function updateTray() {
  $('tray').innerHTML = Array.from({length:4},(_,i)=>
    `<div class="slot">${tray[i]?`<img alt="Bun ${i+1}" src="${tray[i]}">`:''}</div>`).join('');
  $('count').textContent = tray.length+' / 4';
  $('save').disabled = $('undo').disabled = !tray.length;
  $('bake').disabled = tray.length===4;
  $('bake').textContent = tray.length===4 ? 'Tray full' : 'Bake & add to tray';
}
function fresh() {
  for (const el of document.querySelectorAll('.shapes button')) el.setAttribute('aria-pressed',el.id===shape);
  $('state').textContent='Fresh dough';
  $('size').textContent=radius<23?'Fine':radius<32?'Classic':'Plump';
  paint(false);
}
function addPoint(event) {
  const rect=canvas.getBoundingClientRect();
  let x=(event.clientX-rect.left)*400/rect.width-200;
  let y=(event.clientY-rect.top)*400/rect.height-200;
  const limit=Math.max(1,Math.hypot(x,y)/153);
  x/=limit; y/=limit;
  if (points.length) {
    const [a,b]=points[points.length-1];
    if (Math.hypot(x-a,y-b)<3) return;
    ctx.beginPath(); ctx.moveTo(400+2*a,400+2*b); ctx.lineTo(400+2*x,400+2*y); ctx.stroke();
  }
  points.push([x,y]);
}
canvas.onpointerdown = e => {
  if (drawing || !e.isPrimary || e.button!==0) return;
  drawing = true;
  canvas.setPointerCapture(e.pointerId);
  points=[]; shape=null;
  ctx.clearRect(0,0,800,800);
  ctx.lineWidth=radius*4; ctx.lineCap='round'; ctx.strokeStyle='#f7ba3f';
  addPoint(e);
};
canvas.onpointermove = e => { if (drawing && e.isPrimary) addPoint(e); };
canvas.onlostpointercapture = () => { drawing=false; fresh(); };
$('width').oninput = e => { radius=+e.target.value; fresh(); };
$('bake').onclick = () => {
  paint(true);
  tray.push(canvas.toDataURL());
  $('state').textContent='Golden brown';
  updateTray();
};
$('undo').onclick = () => { tray.pop(); updateTray(); fresh(); };
$('save').onclick = async () => {
  const sheet=document.createElement('canvas');
  sheet.width=sheet.height=1440;
  const pen=sheet.getContext('2d');
  pen.fillStyle='#fff7de'; pen.fillRect(0,0,1440,1440);
  pen.strokeStyle='#aa3020'; pen.lineWidth=5;
  pen.strokeRect(28,28,1384,1384); pen.strokeRect(44,44,1352,1352);
  pen.shadowColor='#6a2f174f'; pen.shadowBlur=18; pen.shadowOffsetY=16;
  const images=Array.from($('tray').querySelectorAll('img'));
  await Promise.all(images.map(img=>img.decode()));
  images.forEach((img,i)=>pen.drawImage(img,68+660*(i%2),68+660*Math.floor(i/2),644,644));
  const link=document.createElement('a');
  link.download='lucia-bakes.png'; link.href=sheet.toDataURL(); link.click();
};
updateTray();
$('Lucia').click();
