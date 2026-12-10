// Distances are stage coordinates. A cab is located by the horse's nose.
// Once anyone enters the crossing they finish, even if the signal changes.
const Street = (() => {
  const line = 475, clear = 725, length = 238, gap = 268, speed = 145;
  const walkTime = 3.2, spacing = .8;
  function create() {
    return {
      time:0, mode:'ready', signal:'stop', angle:0, worst:0, nextWalk:0,
      cabs:[0,0,5,12,19].map((at,i)=>({at, x:at===0?line-i*gap:null, entered:false, done:false, moving:false})),
      people:[0,0,0,4,8,12,16,21].map(at=>({at, start:null, done:false})),
    };
  }
  function set(s,signal) {
    if (s.mode==='done') return;
    s.signal=signal;
    if (s.mode==='ready') s.mode='running';
  }
  const waiting = (s,p) => p.at<=s.time && p.start===null;
  const walking = s => s.people.some(p=>p.start!==null && !p.done);
  const driving = s => s.cabs.some(c=>c.entered && !c.done);
  function step(s,dt) {
    if (s.mode!=='running') return;
    s.time+=dt;
    const turn=(s.signal==='stop'?0:1)-s.angle;
    s.angle+=Math.sign(turn)*Math.min(dt*3,Math.abs(turn));
    for (const p of s.people) {
      if (waiting(s,p)) {
        s.worst=Math.max(s.worst,s.time-p.at);
        if (s.signal==='stop' && !driving(s) && s.time>=s.nextWalk) {
          p.start=s.time;
          s.nextWalk=s.time+spacing;
        }
      }
      if (p.start!==null && s.time-p.start>=walkTime) p.done=true;
    }
    let limit=Infinity;
    for (const c of s.cabs) {
      if (c.at>s.time) break;
      // A new arrival joins the visible road or the back of a longer queue.
      if (c.x===null) c.x=Math.min(0,limit);
      if (!c.entered) s.worst=Math.max(s.worst,s.time-c.at);
      const blocked=!c.entered && (s.signal==='stop' || walking(s));
      const x=Math.min(c.x+speed*dt,limit,blocked?line:Infinity);
      c.moving=x>c.x;
      c.x=x;
      if (x>line) c.entered=true;
      if (x>clear+length) c.done=true;
      limit=x-gap;
    }
    if (s.people.every(p=>p.done) && s.cabs.every(c=>c.done)) s.mode='done';
  }
  return {create,set,step,waiting,walking,driving,walkTime};
})();
if (typeof module!=='undefined') module.exports=Street;
