// A little paper theatre. Paint the architecture once per lighting change,
// then draw the semaphore, cabs and walkers in depth order on each frame.
const paint = (() => {
  const canvas=document.querySelector('canvas');
  const backdrop=document.createElement('canvas');
  backdrop.width=canvas.width;
  backdrop.height=canvas.height;
  let g, night, seed;
  const ink='#111923', brass='#dea258', cream='#ffe8a3';
  const rand=()=> (seed=seed*16807%2147483647)/2147483647;
  function rect(x,y,w,h,c) { g.fillStyle=c; g.fillRect(x,y,w,h); }
  function oval(x,y,w,h,c) {
    g.beginPath(); g.ellipse(x,y,w,h,0,0,2*Math.PI); g.fillStyle=c; g.fill();
  }
  function line(c,w,...p) {
    g.beginPath(); g.moveTo(p[0],p[1]);
    for(let i=2;i<p.length;i+=2) g.lineTo(p[i],p[i+1]);
    g.strokeStyle=c; g.lineWidth=w; g.stroke();
  }
  function poly(c,...p) {
    g.beginPath(); g.moveTo(p[0],p[1]);
    for(let i=2;i<p.length;i+=2) g.lineTo(p[i],p[i+1]);
    g.closePath(); g.fillStyle=c; g.fill();
  }
  function group(x,y,s,draw) {
    g.save(); g.translate(x,y); g.scale(s,s); draw(); g.restore();
  }
  function glow(x,y,r,c) {
    const a=g.createRadialGradient(x,y,0,x,y,r);
    a.addColorStop(0,c); a.addColorStop(1,c.slice(0,7)+'00');
    rect(x-r,y-r,r*2,r*2,a);
  }
  function gradient(y,h,...colors) {
    const a=g.createLinearGradient(0,y,0,y+h);
    colors.forEach((c,i)=>a.addColorStop(i/(colors.length-1),c));
    return a;
  }
  function spire(x,y,h,w,c) {
    poly(c,x-w,y,x-w*.38,y-h*.64,x,y-h,x+w*.38,y-h*.64,x+w,y);
    rect(x-.8,y-h-5,1.6,10,c);
  }
  function palace() {
    const wall=night?'#252a40':'#895b46', trim=night?'#574856':'#c58d5e';
    for(let x=-22;x<490;x+=35) {
      rect(x,196,35,70,wall);
      poly(wall,x,197,x+17,166,x+35,197);
      spire(x,208,51,6,wall);
      rect(x,190,3,73,trim);
      for(let y=204;y<256;y+=22) for(let k=0;k<3;k++) {
        const a=x+7+k*8;
        rect(a,y,4,15,night&&rand()>.32?'#e99e52':ink);
        poly(trim,a-1,y,a+2,y-6,a+5,y);
        rect(a,y+6,4,1,wall);
      }
    }
    group(210,0,1,()=>{
      rect(-35,86,70,178,wall);
      poly(wall,-37,89,-22,66,22,66,37,89);
      rect(-20,49,40,22,wall); spire(0,51,44,22,wall);
      for(let i=-16;i<=16;i+=8) rect(i,52,3,13,trim);
      for(const x of [-34,34]) spire(x,99,36,4,wall);
      for(const y of [72,86,90,153,159,224]) rect(-39,y,78,3,trim);
      for(let x=-30;x<34;x+=9) {
        rect(x,164,3,92,trim);
        rect(x+3,171,3,39,night?'#bc8552':'#513d36');
      }
      if(night) glow(0,121,55,'#ffbf4b55');
      oval(0,121,30,30,trim); oval(0,121,27,27,ink); oval(0,121,24,24,cream);
      for(let i=0;i<12;i++) {
        const a=i*Math.PI/6, x=Math.cos(a), y=Math.sin(a);
        line(ink,2,18*x,121+18*y,23*x,121+23*y);
      }
      line(ink,3,-13,113,0,121,11,105); oval(0,121,3,3,ink);
    });
  }
  function shops() {
    for(let i=0;i<6;i++) {
      const x=728+i*92,y=[167,138,110,127,91,124][i];
      const wall=(night?['#343044','#442e39','#233142']:['#af7354','#925647','#967359'])[i%3];
      rect(x,y,92,266-y,wall); rect(x,y,92,6,ink);
      poly(ink,x,y,x+16,y-31,x+77,y-31,x+92,y);
      rect(x+55,y-52,14,40,ink); rect(x+52,y-53,20,4,ink);
      for(let j=0;j<3;j++) for(let v=y+17;v+24<215;v+=37) {
        const u=x+11+j*26;
        rect(u-2,v-3,19,30,ink);
        rect(u,v,15,23,night&&rand()>.25?'#edb268':'#536172');
        rect(u+6,v,2,24,ink); rect(u,v+9,16,2,ink); rect(u-3,v+25,21,2,'#966649');
      }
      rect(x+4,214,84,52,ink); rect(x+6,215,80,1,brass);
      g.textAlign='center';g.font='bold 9px Georgia';g.fillStyle=cream;
      g.fillText(['BOOKS','THE BELL','TEA & CO.','DRAPERS','THE CROWN','POST'][i],x+46,226);
      for(let j=0;j<6;j++) rect(x+10+j*13,233,10,24,night?'#e8a454':'#53616a');
      rect(x+8,241,77,2,ink);
    }
  }
  function lamp(x,y,s) {
    group(x,y,s,()=>{
      rect(-3,-125,6,125,ink); rect(-7,-25,14,25,ink); rect(-10,-5,20,5,ink);
      if(night) glow(0,-138,64,'#ffc04477');
      poly(ink,-16,-155,0,-168,16,-155,9,-121,-9,-121);
      poly(night?cream:'#d0c7a2',-11,-151,11,-151,6,-127,-6,-127);
      rect(-1,-151,2,26,ink); oval(0,-168,3,5,ink);
      if(night) glow(0,-138,24,'#ffdc6577');
    });
  }
  function background(dark) {
    night=dark; seed=1868;
    g=backdrop.getContext('2d');g.setTransform(2,0,0,2,0,0);
    rect(0,0,1200,280,night?gradient(0,275,'#102040','#474d78','#e68e69'):gradient(0,275,'#82b8c4','#ffd99b','#ffe2aa'));
    if(night) for(let i=0;i<155;i++) oval(rand()*1200,rand()*176,rand()*.9+.25,.9,'#ffe9be');
    glow(790,62,100,night?'#ffe8a333':'#fff1b877'); oval(790,62,28,28,night?'#ffe6ab':'#fff2c2');
    for(let i=0;i<54;i++) {
      const x=rand()*1280,y=rand()*165+42,w=30+rand()*190;
      poly(night?'#b39cbe26':'#fff4de65',x-w,y,x-22,y-5,x+8,y-9,x+48,y-4,x+w,y);
    }
    for(let x=0;x<1200;x+=19) {
      const y=172+rand()*66, c=night?'#564659':'#b58a70';
      rect(x,y,22,260-y,c);rect(x+3,y-14,4,18,c);
      if(rand()>.78) spire(x+11,y,44,10,c);
    }
    palace(); shops();
    rect(0,259,1200,22,night?'#564652':'#b49a7b');
    for(let x=0;x<1200;x+=14) rect(x,244,2,17,ink);
    rect(0,247,1200,2,ink);
    rect(0,277,1200,153,night?gradient(277,130,'#34303c','#544454','#282a39'):gradient(277,130,'#b4997a','#c8af8c','#9c8265'));
    for(let i=0;i<1850;i++) {
      const y=280+rand()*119;
      rect(rand()*1200,y,4+rand()*25,1+rand()*2,rand()>.48?'#100e222b':'#ffdeb522');
    }
    for(const [x,s] of [[65,1.17],[392,.82],[866,.93],[1120,1.22]]) {
      lamp(x,275,s);
      if(night) for(let i=0;i<60;i++) rect(x+(rand()-.5)*74,280+rand()*100,rand()*22,2,'#fca94848');
    }
    rect(0,391,1200,39,night?'#252638':'#786b5e');
    rect(0,391,1200,4,night?'#ae8562':'#eed3a2');
    for(let x=0;x<1200;x+=94) line('#171a26',2,x,395,x-12,430);
    for(let i=0;i<34000;i++) rect(rand()*1200,rand()*430,1.3,1.3,rand()>.5?'#fff5cc0d':'#120d180d');
  }
  function signal(s) {
    const red=s.signal==='stop', colour=red?'#ff392b':'#25ed9a';
    group(600,0,1,()=>{
      rect(-11,85,22,189,ink);rect(-6,126,3,131,'#846646');
      rect(-19,243,38,35,ink);rect(-23,271,46,8,ink);
      for(const y of [136,224,242,265]) rect(-15,y,30,3,brass);
      for(const sign of [-1,1]) {
        g.save();g.translate(0,119);g.scale(sign,1);g.rotate(s.angle*Math.PI/4);
        rect(0,-12,122,24,ink);rect(0,-9,119,18,'#e4452e');rect(86,-9,17,18,'#fff0c9');
        rect(0,-9,118,2,'#ff9973');g.restore();
      }
      oval(0,119,16,16,ink);oval(0,119,10,10,brass);oval(0,119,5,5,ink);
      poly(ink,-29,101,-32,48,0,26,32,48,29,101,14,111,-14,111);
      oval(0,27,5,7,brass);rect(-35,47,70,4,brass);rect(-29,98,58,3,brass);
      if(night) glow(0,74,94,red?'#ff392b66':'#25ed9a66');
      oval(0,74,24,24,brass);oval(0,74,22,22,ink);
      oval(0,74,19,19,night?colour:red?'#782d26':'#1e654f');
      if(night) {glow(0,74,37,colour+'99');oval(-3,70,10,10,red?'#ff9672':'#acffce');}
      line(brass,4,10,218,31,red?201:234);
    });
    if(night) for(let i=0;i<42;i++) rect(574+(i*31%56),284+i*2.4,6+i%17,2,colour+'55');
  }
  function person(x,y,scale,id,phase,officer=false) {
    group(x,y,scale,()=>{
      const dress=!officer && id%2===0;
      const coat=officer?'#17385c':['#b84a3b','#bf873e','#437d78','#60466b','#bc6039','#346477'][id%6];
      oval(0,0,16,3,'#11152266');
      for(const k of [-1,1]) {
        const d=k*phase*9;
        line(ink,5,k*3,-24,d,-2,d+5,-2);
      }
      poly(ink,-6,-51,6,-51,dress?20:12,-9,dress?-20:-11,-9);
      poly(coat,-5,-50,5,-50,dress?17:10,-12,dress?-17:-9,-12);
      oval(0,-57,8,10,'#e6aa73');
      rect(-8,-65,6,13,ink);rect(-12,-64,24,3,ink);
      if(dress) {oval(-3,-64,10,6,coat);oval(-9,-66,3,3,cream);}
      else if(officer) {oval(0,-65,9,11,ink);rect(-7,-67,14,2,brass);}
      else rect(-8,-76,16,13,ink);
      line(ink,5,-3,-45,-6,-32,officer?-19:phase*7,-26);
      line(brass,2,-5,-50,6,-47);
      if(officer) for(let j=0;j<4;j++) oval(4,-43+j*6,1,1,brass);
    });
  }
  function wheel(x,y,r,turn) {
    group(x,y,1,()=>{
      g.rotate(turn);oval(0,0,r,r,ink);oval(0,0,r-3,r-3,brass);oval(0,0,r-5,r-5,'#34303b');
      for(let j=0;j<8;j++) {g.rotate(Math.PI/8);line('#c4864c',1.7,0,-r+4,0,r-4);}
      oval(0,0,5,5,ink);oval(0,0,2,2,cream);
    });
  }
  function cab(c,id) {
    group(c.x-238,354,1,()=>{
      const step=c.moving?Math.sin(c.x/11):0;
      const coat=['#9c352d','#22605b','#684569'][id%3], hide=id%2?'#a76942':'#82452f';
      oval(113,1,127,7,'#15111e66');
      // Far legs, near legs, fetlocks and hooves.
      for(const k of [-1,1]) for(const front of [false,true]) {
        const x=(front?192:138)+k*4, d=(front?1:-1)*k*(step+.18);
        const col=k<0?'#392724':hide;
        line(ink,10,x,-51,x+(front?5:-6)+d*9,-27,x+d*18,-4);
        line(col,6,x,-51,x+(front?5:-6)+d*9,-27,x+d*18,-6);
        line(ink,5,x+d*18-2,-3,x+d*18+5,-3);
      }
      poly(ink,131,-66,120,-60,108,-25,119,-31,129,-47);
      poly(ink,123,-59,134,-71,178,-68,199,-101,213,-108,216,-98,238,-79,233,-68,213,-74,201,-44,184,-38,138,-40,124,-48);
      poly(hide,126,-57,136,-68,181,-64,202,-98,212,-101,213,-94,235,-79,232,-72,211,-79,198,-47,182,-41,139,-43,126,-50);
      poly(ink,176,-65,185,-86,198,-99,207,-101,193,-87,189,-68);
      poly(ink,206,-98,203,-110,212,-100);oval(215,-90,2,2,cream);
      line(ink,3,207,-99,217,-80,230,-74);line(brass,2,225,-84,220,-75);
      line(ink,6,186,-71,195,-46);line(brass,2,186,-71,195,-46);
      line(ink,5,66,-41,193,-53);line(brass,1.6,66,-42,192,-54);
      line(ink,2,106,-86,159,-77,221,-80);
      // Driver, coach body, glazed door and coach lamp.
      rect(66,-65,38,17,ink);rect(84,-91,13,32,'#253848');
      oval(90,-98,7,9,'#dc9860');rect(82,-113,16,12,ink);rect(78,-103,24,3,ink);
      line(ink,5,90,-86,102,-76,108,-85);line(ink,6,90,-66,109,-55,110,-42);
      poly(ink,0,-111,79,-111,74,-32,10,-32);
      poly(coat,4,-105,75,-105,70,-38,13,-38);
      rect(-2,-114,83,6,ink);rect(2,-108,76,2,brass);
      for(const x of [10,43]) {
        rect(x,-99,26,32,ink);rect(x+3,-96,20,26,night?'#f3bd71':'#9cbbbc');
        poly('#fff1b34d',x+3,-96,x+20,-96,x+3,-74);
      }
      rect(38,-102,2,60,ink);rect(43,-61,7,2,brass);
      rect(77,-78,10,16,ink);rect(79,-75,6,10,cream);
      if(night) glow(82,-70,20,'#ffb22a88');
      wheel(21,-24,24,c.x/24);wheel(87,-19,19,c.x/19);
    });
  }
  return (s,dark)=>{
    if(night!==dark) background(dark);
    g=canvas.getContext('2d');g.setTransform(2,0,0,2,0,0);
    g.drawImage(backdrop,0,0,1200,430);
    signal(s);
    person(647,279,1,1,0,true);
    for(const [i,p] of s.people.entries()) {
      if(p.start===null) continue;
      const t=(s.time-p.start)/Street.walkTime;
      if(t>=1 && t<4) person(677+(t-1)*210,277,.82,i,Math.sin(t*27));
    }
    s.cabs.forEach((c,i)=>{if(c.at<=s.time && c.x>0 && c.x<1440) cab(c,i);});
    for(const [i,p] of s.people.entries()) {
      if(p.at>s.time || p.done) continue;
      const t=p.start===null?0:(s.time-p.start)/Street.walkTime;
      const x=552+i*39;
      person(x+(677-x)*Math.min(1,t*2.5),413-136*t,1.18-.36*t,i,t?Math.sin(t*27):0);
    }
  };
})();
