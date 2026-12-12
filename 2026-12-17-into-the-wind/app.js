const $ = id => document.getElementById(id);
const repeat = (n,f)=>Array.from({length:n},(_,i)=>f(i)).join('');
const scale=1.32, start=260, airspeed=45;
let time=6, wind=35, withAir=false, frame=null, last;

$('struts').setAttribute('d',[-68,-32,10,47,79].map(x=>`M${x} -74V-12`).join(''));
$('wires').setAttribute('d',[-68,-32,10,47].map((x,i)=>{
  const right=[-32,10,47,79][i];
  return `M${x} -74L${right} -12M${right} -74L${x} -12`;
}).join(''));
$('flags').innerHTML=repeat(13,i=>{
  const x=start+(i-6)*120*scale;
  return `<g transform="translate(${x} 281)"><path d="M0 0v-44" stroke="#71432a" stroke-width="3"/>
    <path d="M0-45l-30 6 30 9Z" fill="${i===6?'#c23e1f':'#fcf6d8'}"/></g>`;
});
$('scale').innerHTML=repeat(44,i=>{
  const feet=(i-9)*20;
  const x=start+feet*scale;
  return `<path d="M${x} 321v${feet%60?12:22}" stroke="#f7edcf" stroke-width="2"/>
    ${feet%60?'':`<text x="${x}" y="371">${feet}</text>`}`;
});
$('breeze').innerHTML=repeat(18,i=>{
  const x=i*107%1090, y=17+i*41%155;
  return `<path opacity=".65" d="M${x} ${y}h${29+(i*31%100)}"/>`;
});

const number = d => String(+d.toFixed(1));
function draw(){
  const ground=(airspeed-wind)*time, air=airspeed*time;
  const shift=withAir ? wind*time : 0;
  const x=start+(ground+shift)*scale;
  const height=Math.sin(Math.PI*time/12);
  $('plane').setAttribute('transform',`translate(${x} ${270-126*height}) rotate(${-3*Math.sin(time*Math.PI/6)})`);
  $('shadow').setAttribute('cx',x);
  $('shadow').setAttribute('rx',124-height*39);
  $('sand').setAttribute('transform',`translate(${shift*scale} 0)`);
  $('sock').setAttribute('transform',wind?'':'rotate(-80 132 -57)');
  $('breeze').setAttribute('opacity',wind/50);
  for (const [i,line] of [...$('breeze').children].entries()) {
    const dx=withAir?0:wind*time*scale;
    const original=i*107%1090;
    const moved=(original-dx+1600)%1400-200;
    line.setAttribute('transform',`translate(${moved-original} 0)`);
  }
  $('measure').setAttribute('d',`M${start} 351H${x}`);
  $('tip').setAttribute('d',`M${x} 321v36`);
  $('ground').textContent=number(ground);
  $('air').textContent=number(air);
  $('time').value=time;
  $('clock').textContent=time.toFixed(1)+' s';
  $('play').textContent=frame!==null?'Pause':time>=12?'Replay':'Play';
}

function settings(){
  $('speed').textContent=wind+' ft/s';
  $('wind').value=wind;
  document.querySelectorAll('[data-speed]').forEach(button=>button.setAttribute('aria-pressed',wind===+button.dataset.speed));
  $('airView').setAttribute('aria-pressed',withAir);
  $('sandView').setAttribute('aria-pressed',!withAir);
  $('groundMeter').classList.toggle('active',!withAir);
  $('airMeter').classList.toggle('active',withAir);
  $('why').textContent=withAir?
    `The Flyer moves at 45 ft/s through the air. The sand moves forward at ${wind} ft/s in this view.`:
    wind===45?'The headwind cancels the airspeed. The Flyer stays over the red flag.':
    wind>45?`The wind pushes the Flyer backwards at ${wind-45} ft/s over the sand.`:
    `45 − ${wind} = ${airspeed-wind} ft/s over the sand. Each white flag marks another 120 feet.`;
  draw();
}

function stop(){
  cancelAnimationFrame(frame);
  frame=null;
  last=null;
}
function step(now){
  if(last!==null) time=Math.min(12,time+Math.min(100,now-last)/1000);
  last=now;
  if(time>=12) stop();
  else frame=requestAnimationFrame(step);
  draw();
}
$('time').oninput=e=>{ stop(); time=+e.target.value; draw(); };
$('end').onclick=()=>{ stop(); time=12; draw(); };
$('play').onclick=()=>{
  if(frame!==null) stop();
  else {
    if(time>=12) time=0;
    last=null;
    frame=requestAnimationFrame(step);
  }
  draw();
};
$('wind').oninput=e=>{ wind=+e.target.value; settings(); };
document.querySelectorAll('[data-speed]').forEach(button=>button.onclick=()=>{
  wind=+button.dataset.speed;
  settings();
});
$('airView').onclick=()=>{ withAir=true; settings(); };
$('sandView').onclick=()=>{ withAir=false; settings(); };
settings();
