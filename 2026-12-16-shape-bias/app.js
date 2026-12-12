const $ = id => document.getElementById(id);
const names = ['Triangle','Square','Circle'];
const inks = ['Yellow','Red','Blue'];
const colours = ['#fac520','#d94226','#164997'];
const black = '#191916', paper = '#f6efdf';
const original = [0,1,2];
let mine = [1,2,0], comparing = false, layout = 0;

// Every motif fits a box of side s, rotated about its own centre.
function motif(id, x, y, s, angle, fill){
  const r=s/2;
  const path=[
    `<path d="M0 ${-r}L${r} ${r}H${-r}Z"/>`,
    `<rect x="${-r}" y="${-r}" width="${s}" height="${s}"/>`,
    `<circle r="${r}"/>`
  ];
  return `<g transform="translate(${x} ${y}) rotate(${angle})" fill="${fill}">${path[id]}</g>`;
}
const repeat = (n,f)=>Array.from({length:n},(_,i)=>f(i)).join('');
function poster(palette) {
  const swatch = (id,...args)=>motif(id,...args,colours[palette[id]]);
  const disc = (x,y,r,fill=black)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`;
  const line = (x,y,w,h,angle=0)=>`<rect width="${w}" height="${h}" transform="translate(${x} ${y}) rotate(${angle})"/>`;
  const drawings = [
    () => swatch(2,448,272,510,0) +
      repeat(9,i=>line(66,115+15*i,275,4)) +
      swatch(1,214,461,295,-15) +
      line(74,639,720,12,-43) + line(102,658,690,3,-43) +
      swatch(0,478,519,364,15) +
      disc(472,487,53) + disc(472,487,24,paper) +
      repeat(5,i=>disc(90+39*i,705,11)) +
      line(650,319,4,410) + line(604,700,92,4) +
      swatch(0,104,277,59,-90),
    () => swatch(1,470,300,454,0) +
      repeat(7,i=>disc(388,404,264-21*i,i%2?paper:black)) +
      swatch(0,420,404,374,90) + swatch(2,212,575,329,0) +
      line(117,133,13,610,0) + line(140,133,3,610) +
      repeat(7,i=>swatch(2,230+i*70,701,33,0)) +
      disc(424,405,49) + line(158,403,530,5),
    () => repeat(6,i=>swatch(0,90+114*i,155,104,180)) +
      swatch(2,366,455,501,0) +
      line(725,644,774,42,-153) + line(735,610,775,6,-153) +
      swatch(1,346,405,316,45) + swatch(0,347,417,200,0) +
      repeat(6,i=>line(79+14*i,495,4,253)) +
      repeat(4,i=>disc(643,277+i*68,23)) + disc(347,421,33)
  ];
  const number=String(layout+1).padStart(2,'0');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 760 950" width="760" height="950" style="height:auto" role="img">
    <title>${names.map((name,i)=>inks[palette[i]]+' '+name.toLowerCase()).join(', ')}</title>
    <defs><clipPath id="field"><rect x="42" y="86" width="676" height="676"/></clipPath></defs>
    <rect width="760" height="950" fill="${paper}"/>
    <g fill="${black}" font-family="Helvetica,Arial,sans-serif" font-weight="700">
      <text x="42" y="56" font-size="22" letter-spacing="3">FORM + FARBE</text>
      <text x="718" y="56" font-size="22" text-anchor="end">Nº ${number}</text>
      <g clip-path="url(#field)">${drawings[layout]()}</g>
      ${line(42,788,676,5)}
      <text x="36" y="894" font-size="105" letter-spacing="-7">Weimar</text>
      <text x="718" y="842" font-size="27" text-anchor="end">16.12.26</text>
      <text x="718" y="891" font-size="27" text-anchor="end">Studie ${number}</text>
    </g>
  </svg>`;
}
function show() {
  const palette=comparing?original:mine;
  $('sheet').innerHTML=poster(palette);
  $('edition').textContent=`0${layout+1} / 03`;
  $('compare').textContent=comparing?'Back to my colours':'See Kandinsky’s choices';
  $('compare').setAttribute('aria-pressed',comparing);
  const matches=mine.filter((ink,i)=>ink===i).length;
  $('note').textContent=comparing?
    `You share ${matches} of 3 pairings. Kandinsky proposed a yellow triangle, a red square and a blue circle. These were his preferences.`:
    'For Kandinsky’s birthday, 16 December. This exercise takes its three shapes from his Bauhaus questionnaire.';
  document.querySelectorAll('.choice button').forEach(button=>{
    button.disabled=comparing;
    button.setAttribute('aria-pressed',palette[button.dataset.shape]===+button.dataset.ink);
  });
}
names.forEach((name,id)=>{
  const row=document.createElement('div');
  row.className='choice';
  row.innerHTML=`<span><svg viewBox="-2 -2 34 34" aria-hidden="true">${motif(id,15,15,28,0,black)}</svg>${name}</span>`;
  inks.forEach((ink,i)=>{
    const button=document.createElement('button');
    button.dataset.ink=i;
    button.dataset.shape=id;
    button.setAttribute('aria-label',name+' in '+ink.toLowerCase());
    button.style.setProperty('--ink',colours[i]);
    button.title=ink;
    button.onclick=()=>{
      const other=mine.indexOf(i);
      [mine[id],mine[other]]=[mine[other],mine[id]];
      show();
    };
    row.append(button);
  });
  $('palette').append(row);
});
$('compare').onclick=()=>{comparing=!comparing;show();};
$('next').onclick=()=>{layout=(layout+1)%3;show();};
$('prev').onclick=()=>{layout=(layout+2)%3;show();};
$('save').onclick=()=>{
  const link=document.createElement('a');
  link.download=`shape-bias-0${layout+1}.svg`;
  link.href='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(poster(comparing?original:mine));
  link.click();
};
show();
