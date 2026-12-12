const $ = id => document.getElementById(id);
const tau = 2*Math.PI, earth = 6371, altitude = 600, radius = earth+altitude;
const period = h => tau*Math.sqrt((earth+(altitude+h)/2)**3/398600.4418);
const targetPeriod = period(altitude);
const missions = [[1,300],[2,800],[3,450]].map(([laps,h])=>({
  laps, lead:tau*laps*(1-period(h)/targetPeriod)
}));
const flights = [...document.querySelectorAll('nav button')];
const presets = [...document.querySelectorAll('[data-alt]')];
let flight, plan, elapsed, last, frame, trail;
$('ticks').innerHTML=Array.from({length:120},(_,i)=>
  `<path d="M0 -297v${i%5===0?11:4}" transform="rotate(${3*i})"/>`).join('');

function select(i){
  flight=missions[i];
  flights.forEach((button,k)=>button.setAttribute('aria-pressed',k===i));
  const {laps,lead}=flight;
  $('task').textContent=`Target starts ${(Math.abs(lead)*360/tau).toFixed(2)}° ${lead>0?'ahead':'behind'}. Return to the top together after ${laps} ${laps===1?'orbit':'orbits'}.`;
  prepare(altitude);
}
function prepare(h){
  cancelAnimationFrame(frame);
  frame=null;
  elapsed=0;
  trail='';
  const {lead,laps}=flight;
  const seconds=period(h)*laps;
  const angle=lead+tau*(seconds/targetPeriod-laps);
  const gap=2*radius*Math.abs(Math.sin(angle/2));
  // Expand just the altitude difference in the drawing.
  const offset=(h-altitude)*.09;
  const a=218+offset, b=Math.sqrt(a*a-offset*offset);
  plan={gap,seconds,angle,offset,a,b,e:(h-altitude)/(2*radius+h-altitude)};
  $('track').setAttribute('cy',offset);
  $('track').setAttribute('ry',a);
  $('track').setAttribute('rx',b);
  $('height').value=h;
  $('level').textContent=h+' km';
  $('down').disabled=h===200;
  $('up').disabled=h===1000;
  presets.forEach(el=>el.setAttribute('aria-pressed',+el.dataset.alt===h));
  $('time').textContent=(seconds/60).toFixed(1)+' min';
  $('miss').textContent=Math.round(gap).toLocaleString('en-US')+' km';
  $('fly').textContent='Fly '+laps+(laps===1?' orbit':' orbits')+'  →';
  $('status').dataset.match=gap<1;
  $('status').textContent=gap<1 ? 'Timing matches. Fly the plan to meet the target.' :
    h===altitude?'Same altitude, same pace. Change the far side of your orbit to adjust the timing.' :
    `${h<altitude?'Lower orbits take less time.':'Higher orbits take more time.'} You’ll finish ${angle>0?'behind':'ahead of'} the target.`;
  draw(0);
}
function draw(fraction){
  const {offset,a,b,e,seconds}=plan;
  const mean=fraction*flight.laps*tau;
  let E=mean;
  // Signed eccentricity puts the shared apsis at E = 0 for both directions.
  for(let k=0;k<4;k++) E-=(E-e*Math.sin(E)-mean)/(1-e*Math.cos(E));
  const x=b*Math.sin(E), y=offset-a*Math.cos(E);
  const bearing=Math.atan2(a*Math.sin(E),b*Math.cos(E))*360/tau;
  const target=flight.lead+fraction*seconds*tau/targetPeriod;
  $('target').setAttribute('transform',`translate(${218*Math.sin(target)} ${-218*Math.cos(target)})`);
  $('chaser').setAttribute('transform',`translate(${x} ${y}) rotate(${bearing})`);
  trail+=(trail?'L':'M')+x.toFixed(2)+' '+y.toFixed(2);
  $('flown').setAttribute('d',trail);
}
function tick(now){
  if(last!==null) elapsed+=Math.min(100,now-last);
  last=now;
  const fraction=Math.min(1,elapsed/(4200*flight.laps));
  draw(fraction);
  if(fraction<1) {
    frame=requestAnimationFrame(tick);
    return;
  }
  frame=null;
  $('fly').textContent='Replay  ↻';
  $('status').textContent=plan.gap<1 ? 'Rendezvous! Both reached the return point together.' :
    `Missed. Try a ${plan.angle>0?'lower':'higher'} opposite altitude to arrive ${plan.angle>0?'sooner':'later'}.`;
}
$('fly').onclick=()=>{
  if(frame!==null){
    cancelAnimationFrame(frame);
    frame=null;
    $('fly').textContent='Resume';
    return;
  }
  if(elapsed>=4200*flight.laps) prepare(+$('height').value);
  last=null;
  frame=requestAnimationFrame(tick);
  $('fly').textContent='Pause';
  $('status').textContent='In flight. Watch the gap at the return point.';
};
flights.forEach((button,i)=>button.onclick=()=>select(i));
presets.forEach(button=>button.onclick=()=>prepare(+button.dataset.alt));
$('height').oninput=e=>prepare(+e.target.value);
$('down').onclick=()=>prepare(+$('height').value-50);
$('up').onclick=()=>prepare(+$('height').value+50);
$('reset').onclick=()=>prepare(altitude);
select(0);
