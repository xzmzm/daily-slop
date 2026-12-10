// Heights are integer metres. Dry cells share an edge, never just a corner.
const Terrain = (() => {
  const w=481,h=321;
  const summits=[
    {name:'Alder',x:209,y:99,height:1840},
    {name:'Flint',x:357,y:177,height:1480},
    {name:'Pike',x:149,y:239,height:1260},
    {name:'Crown',x:115,y:124,height:2100}
  ];
  function surface() {
    const z=new Int16Array(w*h);
    // Warp the flanks while keeping the four measured spot heights fixed.
    for (let y=0;y<h;y++) for(let x=0;x<w;x++) {
      const u=x+10*Math.sin(y/19+x/47)+5*Math.sin((x-y)/9)+2*Math.cos(y/4+x/3);
      const v=y+8*Math.sin(x/17-y/38)+4*Math.cos(y/8+x/13)+2*Math.sin(x/3-y/5);
      let height=-500;
      for(const p of summits) {
        const d=Math.hypot(x-p.x,y-p.y);
        const warp=Math.min(1,d/52);
        const a=x-p.x+(u-x)*warp, b=y-p.y+(v-y)*warp;
        const ridge=Math.sin(Math.atan2(b,a)*5+.03*d)*.09+Math.cos(Math.atan2(b,a)*3)*.11;
        const slope=p.name==='Pike'?14:p.name==='Flint'?10:11;
        const r=Math.hypot(a+.24*b,b*1.22);
        height=Math.max(height,p.height-slope*r*(1+ridge*warp));
      }
      // Taper the outer flanks into the sea without clipping a straight coast.
      const west=Math.max(0,87-x+(u-x)*.65);
      const east=Math.max(0,x-401+(u-x)*.65);
      const north=Math.max(0,78-y+(v-y)*.7);
      const south=Math.max(0,y-264+(v-y)*.7);
      z[y*w+x]=Math.round(height-.27*(west*west+east*east+north*north+south*south));
    }
    return z;
  }
  // Flood fill the dry component. A parent pointer also gives a witness path
  // to higher ground, from which we can pick a cell on the limiting saddle.
  function reach(z,width,start,level,early=false) {
    const parent=new Int32Array(z.length).fill(-1), queue=new Int32Array(z.length);
    let end=0, higher=-1;
    if(z[start]>=level) {queue[end++]=start;parent[start]=start;}
    function add(i,from) {
      if(parent[i]===-1 && z[i]>=level) {parent[i]=from;queue[end++]=i;}
    }
    for(let k=0;k<end;k++) {
      const i=queue[k];
      if(z[i]>z[start] && higher<0) {
        higher=i;
        if(early) break;
      }
      if(i%width) add(i-1,i);
      if(i%width<width-1) add(i+1,i);
      if(i>=width) add(i-width,i);
      if(i+width<z.length) add(i+width,i);
    }
    return {parent,higher};
  }
  function saddle(z,width,start) {
    let lo=0,hi=z[start];
    if(reach(z,width,start,0,true).higher<0) return null;
    while(lo<hi) {
      const mid=Math.ceil((lo+hi)/2);
      if(reach(z,width,start,mid,true).higher>=0) lo=mid;
      else hi=mid-1;
    }
    const {parent,higher}=reach(z,width,start,lo,true);
    let pass=higher;
    while(z[pass]>lo) pass=parent[pass];
    return {col:lo,pass,prominence:z[start]-lo};
  }
  return {w,h,summits,surface,reach,saddle};
})();
if(typeof module!=='undefined') module.exports=Terrain;
