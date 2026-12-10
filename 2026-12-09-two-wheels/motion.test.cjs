const test = require('node:test');
const assert = require('node:assert/strict');
const {guides,start,move,route} = require('./motion.js');
test('a disconnected wheel misses travel, including after reconnection',()=>{
  let s = move(start([20,30]),[17,-6],[true,false]);
  assert.deepEqual(s,{hand:[37,24],tip:[37,30],travel:[17,0]});
  s = move(s,[-4,2],[true,true]);
  assert.deepEqual(s.tip,[33,32]);
  assert.deepEqual(s.travel,[13,2]);
});
test('the house collapses to one line with only one wheel',()=>{
  for (const off of [0,1]) {
    let s = start(guides.House[0]);
    for (const p of guides.House.slice(1)) {
      s = move(s,p.map((v,i)=>v-s.hand[i]),[off!==0,off!==1]);
      assert.equal(s.tip[off],guides.House[0][off]);
      assert.equal(s.tip[1-off],p[1-off]);
    }
  }
});
test('bounds, frozen cursor, and guide distances',()=>{
  assert.deepEqual(move(start([25,45]),[700,-60],[false,false]),{hand:[500,0],tip:[25,45],travel:[0,0]});
  assert.deepEqual(route([[0,0],[3,4],[3,2]]).map(p=>p.d),[0,5,7]);
  for (const points of Object.values(guides)) {
    const track = route(points);
    assert.ok(track.every((p,i)=>p.x>=0 && p.x<=500 && p.y>=0 && p.y<=320 && (!i || p.d>track[i-1].d)));
  }
});
