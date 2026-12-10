const $=id=>document.getElementById(id);
let state=Street.create(), dark=true, previous=null, frame=null;
function put(id,text) {
  if ($(id).textContent!==text) $(id).textContent=text;
}
function refresh() {
  const s=state, stop=s.signal==='stop';
  paint(s,dark);
  for (const [id,active] of Object.entries({stop,caution:!stop,night:dark,day:!dark})) {
    if ($(id).getAttribute('aria-pressed')!==String(active)) $(id).setAttribute('aria-pressed',active);
  }
  $('pause').disabled=['ready','done'].includes(s.mode);
  $('stop').disabled=$('caution').disabled=['paused','done'].includes(s.mode);
  put('pause',s.mode==='paused'?'Resume':'Pause');
  for(const id of ['people','cabs']) put(id,s[id].filter(p=>p.done).length+' / '+s[id].length);
  put('worst',s.worst.toFixed(1)+' s');
  const people=s.people.filter(p=>Street.waiting(s,p)).length;
  const cabs=s.cabs.filter(c=>c.at<=s.time && !c.entered).length;
  put('queue',people+' walkers waiting  ·  '+cabs+' cabs waiting');
  let msg;
  if (s.mode==='ready') msg='Choose Stop or Caution to begin your shift.';
  else if (s.mode==='paused') msg='Shift paused. Resume when you’re ready.';
  else if (s.mode==='done') msg='All 13 across. Your longest wait was '+s.worst.toFixed(1)+' seconds. Restart to try again.';
  else if (stop && Street.driving(s)) msg='Stop called. The last cab is clearing the crossing.';
  else if (!stop && Street.walking(s)) msg='Caution called. The last walkers are still crossing.';
  else if (stop) msg='Stop. Cabs wait while people cross.';
  else msg='Caution. Cabs may pass while walkers wait.';
  put('message',msg);
  if (s.mode==='running' && frame===null) frame=requestAnimationFrame(tick);
}
function tick(now) {
  frame=null;
  let remaining=previous===null?0:Math.min(.15,(now-previous)/1000);
  previous=now;
  while (remaining>0) {
    const dt=Math.min(1/60,remaining);
    Street.step(state,dt);
    remaining-=dt;
  }
  refresh();
}
for(const id of ['stop','caution']) $(id).onclick=()=>{Street.set(state,id);refresh();};
for(const id of ['day','night']) $(id).onclick=()=>{dark=id==='night';refresh();};
$('pause').onclick=()=>{
  state.mode=state.mode==='paused'?'running':'paused';
  previous=null;
  refresh();
};
$('reset').onclick=()=>{state=Street.create();previous=null;refresh();};
refresh();
