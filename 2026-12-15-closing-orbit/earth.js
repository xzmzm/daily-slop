// A decorative, sunlit globe. Longitude zero faces the viewer.
{
  const ctx = document.querySelector('canvas').getContext('2d');
  const size = ctx.canvas.width;
  const map = document.createElement('canvas');
  map.width = map.height = 720;
  const pen = map.getContext('2d');
  pen.setTransform(4,0,0,-4,360,360);
  const land = [
    'M-17 16L-12 25 -9 29 0 35 10 37 12 33 23 32 33 31 35 24 43 12 51 11 48 4 42 -2 40 -13 35 -18 35 -24 27 -33 19 -35 14 -25 11 -16 13 -8 9 1 10 5 3 6 -3 5 -9 5 -16 11Z',
    'M-9 36L-9 43 -1 44 -5 49 3 49 9 55 16 55 24 59 28 60 11 57 5 59 10 65 26 71 42 69 39 65 58 70 70 73 97 72 94 5 85 19 77 8 72 20 60 25 51 27 57 22 44 13 39 22 35 32 27 36 19 41 14 45 16 38 12 39 7 44 2 42 -1 37Z',
    'M-6 50L-4 54 -6 58 -3 59 1 53 0 51ZM-10 51L-9 55 -6 55 -6 52Z',
    'M-74 12L-61 9 -51 4 -49 0 -35 -6 -38 -18 -45 -24 -52 -32 -62 -41 -68 -54 -74 -51 -71 -31 -74 -17 -81 -6 -79 6Z',
    'M-92 14L-81 22 -82 29 -75 35 -69 44 -57 47 -63 51 -56 56 -64 60 -80 54 -89 66Z',
    'M-63 78L-44 82 -21 80 -17 73 -28 70 -44 59 -51 63ZM44 -17L50 -13 47 -24 44 -25Z',
    'M-90 -76L-69 -70 -60 -65 -66 -73 -51 -80 -18 -74 0 -70 26 -71 39 -69 69 -67 90 -72 90 -90 -90 -90Z'
  ];
  for(const path of land) pen.fill(new Path2D(path));
  const mask=pen.getImageData(0,0,720,720).data;
  let seed=1965;
  const random=()=> (seed=seed*16807%2147483647)/2147483647;
  const grid=Float32Array.from({length:65536},random);
  const at=(x,y)=>grid[(x&255)+((y&255)<<8)];
  const mix=(a,b,t)=>a+(b-a)*t;
  function noise(x,y) {
    const i=Math.floor(x), j=Math.floor(y);
    return mix(mix(at(i,j),at(i+1,j),x-i),mix(at(i,j+1),at(i+1,j+1),x-i),y-j);
  }
  const scene=ctx.createImageData(size,size);
  for(let j=0;j<size;j++) for(let i=0;i<size;i++){
    const x=i*2/size-1, y=j*2/size-1, z=Math.sqrt(1-x*x-y*y);
    if(!Number.isFinite(z)) continue;
    const lat=Math.asin(-y)*180/Math.PI, lon=Math.atan2(x,z)*180/Math.PI;
    const n=noise(lon*.37,lat*.37)+.6*noise(lon,lat)-.8;
    const u=Math.floor(360+4*lon+n*15), v=Math.floor(360-4*lat+n*11);
    const ground=mask[4*(v*720+u)+3]>100;
    const c=ground?[71,158,182]:[17,68,132];
    const clouds=Math.max(0,noise(lon*.07,lat*.15+Math.sin(lon*.12)+n*.6)+n*.4-.60);
    const light=Math.max(0,.37-x*.63-y*.69+z*.23);
    const haze=clouds*175+(random()-.5)*18+n*24;
    const rim=105*(1-z)**3;
    const lines=Math.abs(lon%15)<.32||Math.abs(lat%15)<.32?18:0;
    for(let k=0;k<3;k++) scene.data[4*(j*size+i)+k]=
      (c[k]+haze)*(.1+light*.84)+rim*(.4+k*.38)+lines+5*k;
    scene.data[4*(j*size+i)+3]=255;
  }
  ctx.putImageData(scene,0,0);
  document.getElementById('stars').innerHTML=Array.from({length:275},()=>{
    const s=.7+random()*1.75;
    return `<i style="left:${100*random()}%;top:${100*random()}%;width:${s}px;height:${s}px;opacity:${random()*.65}"></i>`;
  }).join('');
}
