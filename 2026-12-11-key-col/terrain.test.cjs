const test=require('node:test');
const assert=require('node:assert/strict');
const {w,h,summits,surface,reach,saddle}=require('./terrain.js');
const z=surface();
test('the higher of two possible passes wins even on a longer route',()=>{
  const r=saddle([8,2,10, 7,0,7, 7,6,7],3,0);
  assert.deepEqual(r,{col:6,pass:7,prominence:2});
});
test('no diagonal shortcuts, row wrapping or equal-height parent',()=>{
  assert.equal(saddle([8,2,2,10],2,0).col,2);
  assert.equal(saddle([2,8,10,2],2,1).col,2);
  assert.equal(saddle([8,8,8],3,0),null);
  assert.equal(reach([8,10],2,0,9).parent[0],-1);
});
test('every named pass connects at its height and fails one metre above',()=>{
  assert.equal(z.length,w*h);
  for(const p of summits) {
    const start=p.y*w+p.x;
    assert.equal(z[start],p.height);
    const r=saddle(z,w,start);
    if(p.name==='Crown') {assert.equal(r,null);continue;}
    assert.equal(z[r.pass],r.col);
    assert.ok(reach(z,w,start,r.col).higher>=0);
    assert.equal(reach(z,w,start,r.col+1).higher,-1);
    assert.equal(r.prominence,p.height-r.col);
  }
});
test('the narrated comparison matches the computed terrain',()=>{
  const values=summits.slice(0,3).map(p=>saddle(z,w,p.y*w+p.x).prominence);
  assert.deepEqual(values,[342,800,449]);
});
