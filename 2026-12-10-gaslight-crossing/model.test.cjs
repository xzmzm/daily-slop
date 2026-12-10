const test=require('node:test');
const assert=require('node:assert/strict');
const S=require('./model.js');
function advance(s,seconds) {
  for(let i=0;i<seconds*60;i++) {
    S.step(s,1/60);
    assert.ok(!(S.walking(s)&&S.driving(s)),'crossing must clear before changing traffic');
    for(let j=1;j<s.cabs.length && s.cabs[j].x!==null;j++) assert.ok(s.cabs[j-1].x-s.cabs[j].x>=267.99);
  }
}
test('ready and paused shifts do not advance',()=>{
  const s=S.create();advance(s,2);assert.equal(s.time,0);
  S.set(s,'stop');advance(s,1);s.mode='paused';
  const saved=JSON.stringify(s);advance(s,5);assert.equal(JSON.stringify(s),saved);
});
test('a cab in the crossing finishes after Stop',()=>{
  const s=S.create();S.set(s,'caution');advance(s,1);S.set(s,'stop');advance(s,1);
  assert.ok(S.driving(s));assert.equal(s.people[0].start,null);
  advance(s,2);assert.ok(S.walking(s));assert.ok(s.cabs[0].done);
});
test('switching early lets committed walkers finish',()=>{
  const s=S.create();S.set(s,'stop');advance(s,.5);S.set(s,'caution');advance(s,2);
  assert.equal(s.people[1].start,null);assert.equal(s.cabs[0].entered,false);
  advance(s,1);assert.ok(s.cabs[0].entered);
});
test('repeatable arrivals, longest wait and completion',()=>{
  const s=S.create();S.set(s,'stop');advance(s,10);
  assert.ok(Math.abs(s.worst-10)<.001);
  S.set(s,'caution');advance(s,16);S.set(s,'stop');advance(s,12);
  assert.equal(s.mode,'done');assert.ok(s.worst>=10);
  const t=s.time;advance(s,1);assert.equal(s.time,t);
});
test('rapid reversals never admit both groups together',()=>{
  const s=S.create();
  for(let i=0;i<180;i++) {S.set(s,i%2?'stop':'caution');advance(s,.25);}
});
