const $ = id => document.getElementById(id);
const pad = $('screen'), enabled = [true,true];
let state, ink, run, drag;
const path = pts => 'M'+pts.join('L');
function draw() {
  $('ink').setAttribute('d',ink);
  $('cursor').setAttribute('transform','translate('+state.tip+')');
  $('hand').setAttribute('cx',state.hand[0]);
  $('hand').setAttribute('cy',state.hand[1]);
  $('hand').style.display = Math.hypot(...state.hand.map((v,i)=>v-state.tip[i]))<3 ? 'none' : '';
  ['X','Y'].forEach((axis,i)=>{
    const d = state.travel[i];
    $('d'+axis.toLowerCase()).textContent = (d/20).toFixed(1);
    $('mark'+axis).setAttribute('transform','rotate('+d*1.8+')');
    $('wheel'+axis).style.opacity = enabled[i] ? 1 : .36;
  });
}
function status() {
  $('play').textContent = run ? '■  Stop trace' : '▶  Trace guide';
  $('status').textContent = ['Both wheels off','X only','Y only','Both wheels on'][+enabled[0]+2*enabled[1]];
}
function stop() {
  if (run) cancelAnimationFrame(run.frame);
  run = null;
  status();
}
function clearPad() {
  stop();
  const pts = Motion.guides[$('guide').value];
  $('target').setAttribute('d',path(pts));
  $('play').disabled = pts.length<2;
  state = Motion.start(pts[0]);
  ink = path([state.tip]);
  draw();
}
function move(dx,dy) {
  state = Motion.move(state,[dx,dy],enabled);
  ink += 'L'+state.tip;
}
function trace(time) {
  if (run.start == null) run.start = time;
  const d = (time-run.start)*.175, points = run.points;
  const go = (x,y) => move(x-state.hand[0],y-state.hand[1]);
  // Visit missed corners even when the browser drops a frame.
  while (run.next<points.length && points[run.next].d<=d) {
    const p = points[run.next++];
    go(p.x,p.y);
  }
  if (run.next===points.length) stop();
  else {
    const a = points[run.next-1], b = points[run.next], t = (d-a.d)/(b.d-a.d);
    go(a.x+(b.x-a.x)*t,a.y+(b.y-a.y)*t);
    run.frame = requestAnimationFrame(trace);
  }
  draw();
}
$('play').onclick = () => {
  if (run) return stop();
  clearPad();
  run = {points:Motion.route(Motion.guides[$('guide').value]),next:1,frame:requestAnimationFrame(trace)};
  status();
};
$('reset').onclick = clearPad;
$('guide').onchange = clearPad;
['x','y'].forEach((id,i)=>{
  $(id).onclick = () => {
    enabled[i] = !enabled[i];
    $(id).setAttribute('aria-pressed',enabled[i]);
    status();
    draw();
  };
});
function point(e) {
  return new DOMPoint(e.clientX,e.clientY).matrixTransform(pad.getScreenCTM().inverse());
}
pad.onpointerdown = e => {
  if (!e.isPrimary || e.button!==0) return;
  stop();
  pad.setPointerCapture(e.pointerId);
  drag = point(e);
};
pad.onlostpointercapture = () => { drag = null; };
pad.onpointermove = e => {
  if (!drag || !pad.hasPointerCapture(e.pointerId)) return;
  const p = point(e);
  move(p.x-drag.x,p.y-drag.y);
  drag = p;
  draw();
};
pad.onkeydown = e => {
  const dir = {ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];
  if (!dir) return;
  e.preventDefault();
  stop();
  move(...dir.map(n=>n*(e.shiftKey?20:5)));
  draw();
};
clearPad();
