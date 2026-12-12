const $ = id => document.getElementById(id);
const species = [
  {name:'Cardinal', back:'#c0291d', breast:'#e74323', tail:'#83281f', wing:'#b32921',
    detail:`<path d="M22 36Q21 17 52 6L46 18 57 14 54 35Z" fill="#d93820"/>
      <path d="M22 31Q33 27 45 38L35 47 32 58Q20 53 22 31" fill="#30272a"/>
      <path d="M23 33L8 40L23 46 29 39Z" fill="#f98727" stroke="#ba4825"/>`},
  {name:'Blue Jay', back:'#4275a7', breast:'#fff8e6',tail:'#204365', wing:'#3974ac',
    detail:`<path d="M21 33Q18 21 60 11L49 20 65 20 48 34Z" fill="#447daf"/>
      <path d="M20 32Q28 25 43 31L49 47 30 54 21 46" fill="#faf4df"/>
      <path d="M21 39L40 34M46 28Q40 50 26 54M30 58Q45 56 51 43" fill="none" stroke="#162e40" stroke-width="4"/>
      <path d="M57 47l11 9m-2-11 12 13m-3-9 9 11" stroke="#162e40" stroke-width="4"/>
      <path d="M53 49q14 18 33 13M80 71l6-7" stroke="#f7f5ed" stroke-width="4" fill="none"/>`},
  {name:'Chickadee',back:'#737f80', breast:'#f6dcaf', tail:'#334149',wing:'#46535a',
    detail:`<path d="M19 35Q19 16 39 18Q52 17 57 35L42 40Z" fill="#192728"/>
      <path d="M20 35L35 37 52 33Q47 45 29 51L20 42Z" fill="#fffef6"/>
      <path d="M20 40Q33 46 45 43L32 56Q23 51 20 40Z" fill="#1c2326"/>
      <path d="M53 50Q62 60 85 63M59 47L74 54" fill="none" stroke="#e6e9dd" stroke-width="3"/>`}
];
function picture(id,flip=false) {
  const bird=species[id];
  return `<svg viewBox="0 0 132 100" aria-hidden="true">
    <g transform="${flip?'translate(132 0) scale(-1 1)':''}">
    <path d="M50 70l7 14-9 1m15-14 8 13-7 1" stroke="#49332b" stroke-linecap="round" stroke-width="3" fill="none"/>
    <path d="M75 54L126 78 116 86 69 67Z" fill="${bird.tail}"/>
    <path d="M84 61l32 17" stroke="#ffffff70" stroke-width="2"/>
    <path d="M20 36C24 13 42 14 54 31Q79 31 99 64C75 78 50 85 31 67Q22 57 20 36" fill="${bird.back}"/>
    <path d="M22 37Q43 32 60 53L87 68Q68 84 40 74Q20 66 22 37" fill="${bird.breast}"/>
    <path d="M45 44Q66 29 101 66C69 69 51 68 45 44" fill="${bird.wing}"/>
    <path d="M54 48Q69 60 91 63M58 44L82 55" fill="none" stroke="#ffffff55" stroke-width="2"/>
    <path d="M23 35L4 41 24 43Z" fill="#252828"/>
    ${bird.detail}
    <circle cx="32" cy="33" r="4" fill="#152224" stroke="#c8b3a2" stroke-width=".8"/>
    <circle cx="31" cy="32" r="1.35" fill="white"/>
    </g></svg>`;
}

// Keep the trees, seed and snow in place while the flock changes.
let seed=14;
const random = () => (seed=seed*16807%2147483647)/2147483647;
const repeat = (n, make) => Array.from({length:n},make).join('');
$('forest').innerHTML=['#96b4bb','#6b9597','#376a6a'].map((fill,i)=>
  repeat(18,(_,j)=>`<use href="#pine" fill="${fill}" transform="translate(${j*48+random()*22} ${290+i*63+random()*20}) scale(${.2+random()*.52+i*.06})"/>`)
).join('');
$('flakes').innerHTML=repeat(240,()=>`<circle cx="${random()*760}" cy="${random()*510}" r="${.6+random()*2.6}" opacity="${.4+random()*.6}"/>`);
$('seed').innerHTML=repeat(90,()=>`<ellipse cx="${300+random()*172}" cy="${330+random()*8}" rx="3" ry="2" fill="${random()<.5?'#f2ca7c':'#4a3627'}"/>`);

const perches = [[138,225],[391,132],[675,321],[278,337],[491,336]];
const visits = [[0,2,1,2,0],[1,0,2,1],[2,1,2,0,2]];
const tabs = [...document.querySelectorAll('nav button')];
let visit=0;
const marked=visits.map(()=>new Set());
function show(index) {
  visit=index;
  $('birds').innerHTML=visits[visit].map((id,i)=>{
    const [x,y]=perches[i];
    const style=`left:${100*x/760}%;top:${100*y/510}%;width:${id===2?14:18}%`;
    return `<button id="bird${i}" class="bird" aria-label="${species[id].name}, perch ${i+1}" style="${style}">
      ${picture(id,x<385)}</button>`;
  }).join('');
  visits[visit].forEach((id,i)=>{
    $('bird'+i).onclick=()=>{
      const seen=marked[visit];
      if (seen.has(i)) seen.delete(i);
      else seen.add(i);
      tally();
    };
  });
  tally();
}

function complete(i) { return marked[i].size===visits[i].length; }
function tally(){
  visits[visit].forEach((id,i)=>$('bird'+i).setAttribute('aria-pressed',marked[visit].has(i)));
  tabs.forEach((button,i)=>{
    button.setAttribute('aria-pressed',i===visit);
    button.dataset.done=complete(i);
  });
  $('visit').textContent=`Visit ${visit+1} of 3`;
  let total=0;
  $('list').innerHTML=species.map(({name},id)=>{
    const counts=visits.map((flock,i)=>flock.filter((bird,k)=>bird===id && marked[i].has(k)).length);
    const peak=Math.max(...counts);
    total+=peak;
    return `<div class="row"><span>${picture(id,true)}${name}</span><span>${counts[visit]}</span><span class="peak">${peak}</span></div>`;
  }).join('');
  const next=visits.findIndex((_,i)=>!complete(i));
  const left=visits[visit].length-marked[visit].size;
  $('message').textContent=next<0 ? `${visits.flat().length} sightings, ${total} birds to report. A bird can visit the feeder more than once.` :
    left ? `${left} ${left===1?'bird':'birds'} left to mark. Tap a marked bird again to undo.` :
    'All birds marked. Only a higher count can change a peak.';
  $('next').disabled=!!left;
  $('next').textContent=next<0?'Start again':left?'Mark every bird to continue':'Next visit →';
  $('next').onclick=()=>{
    if (next<0) { marked.forEach(set=>set.clear()); show(0); }
    else show(next);
  };
}
tabs.forEach((button,i)=>button.onclick=()=>show(i));
show(0);
