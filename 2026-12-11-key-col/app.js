const $=id=>document.getElementById(id);
const {w,h,summits,surface,reach,saddle}=Terrain;
const z=surface(), ctx=document.querySelector('canvas').getContext('2d');
const image=ctx.createImageData(w*2,h*2);
const format=n=>n.toLocaleString('en-US')+' m';
const picks=[...document.querySelectorAll('[data-peak]')];
const at=p=>p.y*w+p.x;
let selected=summits[1],level=780;

function place(node,x,y) {
  node.style.left=(x+.5)/w*100+'%';
  node.style.top=(y+.5)/h*100+'%';
  $('markers').append(node);
}
summits.forEach((p,i)=>{
  Object.assign(p,saddle(z,w,at(p)));
  const pin=document.createElement('span');
  pin.className='pin';
  pin.innerHTML='<b>'+p.name+'<small>'+format(p.height)+'</small></b>';
  if(p.col!==undefined) {
    pin.classList.add('selectable');
    pin.onclick=()=>choose(i);
    pin.title='Select '+p.name;
  }
  place(pin,p.x,p.y);
});
const pass=document.createElement('span');
pass.className='pass';

// Interpolate heights for the ink contours only. Connectivity always uses
// the same four-neighbour integer grid as the saddle calculation.
const count=image.data.length/4;
const height=new Float32Array(count), shade=new Float32Array(count);
const slope=new Float32Array(count), cell=new Int32Array(count);
for(let y=0,k=0;y<2*h;y++) for(let x=0;x<2*w;x++,k++) {
  const i=(y>>1)*w+(x>>1), right=x>=2*w-2?0:1, down=y>=2*h-2?0:w;
  const dx=z[i+right]-z[i],dy=z[i+down]-z[i];
  const a=(x&1)*.5,b=(y&1)*.5;
  height[k]=(1-b)*(z[i]+dx*a)+b*((1-a)*z[i+down]+a*z[i+down+right]);
  slope[k]=Math.max(1,Math.hypot(dx,dy));
  shade[k]=Math.max(-29,Math.min(29,(dx+dy)*.8))+((k*137.13%17)-8)*.65;
  cell[k]=i;
}
const green=[[45,94,76],[96,143,101],[165,179,113],[204,197,141],[204,169,121],[248,240,208]];
const gold=[[177,98,39],[208,130,43],[240,167,51],[251,192,74],[255,211,112],[255,242,190]];
function renderMap(parent) {
  const data=image.data;
  for(let k=0;k<count;k++) {
    const i=cell[k],alt=height[k],depth=level-alt,offset=k*4;
    if(z[i]<level) {
      const d=Math.max(0,depth), coast=Math.exp(-d/180);
      const ripple=(d%100<slope[k]*.46?10:0)+shade[k]*.15;
      data[offset]=88+90*coast+ripple;
      data[offset+1]=158+59*coast+ripple;
      data[offset+2]=184+42*coast+ripple;
    } else {
      const palette=parent[i]>=0?gold:green;
      const band=Math.max(0,Math.min(4.999,alt/420)),j=Math.floor(band),t=band-j;
      const dist=Math.abs(((alt+50)%100)-50)/slope[k];
      const contour=Math.max(0,1-dist*(Math.round(alt/100)%5===0?1.65:2.9));
      const edge=Math.abs(depth)<slope[k]*.65;
      for(let c=0;c<3;c++) {
        const paper=palette[j][c]*(1-t)+palette[j+1][c]*t+shade[k];
        data[offset+c]=edge?245:paper*(1-.48*contour);
      }
    }
    data[offset+3]=255;
  }
  ctx.putImageData(image,0,0);
}
function update(n) {
  level=n;
  $('water').value=n;
  $('water').setAttribute('aria-valuetext',format(n));
  $('metres').textContent=format(n);
  const {parent,higher}=reach(z,w,at(selected),n);
  renderMap(parent);
  const name=selected.name;
  $('status').textContent=n>selected.height?name+' is under water. Lower the water to expose its summit.':
    n===selected.height?'Only the summit of '+name+' is dry. Lower the water to uncover its slopes.':
    n===selected.col?'The pass is just dry. '+name+' can still reach higher ground. Raise the water one metre to cut the link.':
    higher>=0?'The gold area reaches higher ground. Raise the water to find the last dry connection.':
    name+' is the highest point on its island. Lower the water to reconnect it to higher ground.';
}
function choose(i,initial=false) {
  selected=summits[i];
  picks.forEach(b=>b.setAttribute('aria-pressed',Number(b.dataset.peak)===i));
  document.querySelectorAll('.pin').forEach((p,j)=>p.classList.toggle('active',j===i));
  place(pass,selected.pass%w,Math.floor(selected.pass/w));
  $('metric').textContent=selected.name+' prominence';
  $('rise').textContent=format(selected.prominence);
  $('math').textContent=format(selected.height)+' summit − '+format(selected.col)+' pass';
  update(initial?level:selected.col+1);
}
picks.forEach(b=>b.onclick=()=>choose(Number(b.dataset.peak)));
$('water').oninput=e=>update(Number(e.target.value));
$('join').onclick=()=>update(selected.col);
$('above').onclick=()=>update(selected.col+1);
$('summit').onclick=()=>update(selected.height);
choose(1,true);
