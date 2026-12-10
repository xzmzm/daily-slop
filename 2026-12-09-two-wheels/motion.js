// One small grid square is one unit. Positive y runs down the screen.
const Motion = (() => {
  const guides = {
    House: [[140,260],[140,140],[250,50],[360,140],[360,260],[280,260],[280,190],[220,190],[220,260],[140,260]],
    Star: Array.from({length:11}, (_,i) => {
      const a = i*Math.PI/5, r = i%2 ? 57 : 130;
      return [250+r*Math.sin(a),160-r*Math.cos(a)];
    }),
    Spiral: Array.from({length:241}, (_,i) => {
      const a = i*Math.PI/40, r = i*.56;
      return [250+r*Math.cos(a),160+r*Math.sin(a)];
    }),
    Freehand: [[250,160]]
  };
  const clamp = (n,hi) => Math.min(hi,Math.max(0,n));
  function start(point) {
    return {hand:point, tip:point, travel:[0,0]};
  }
  function move(s,delta,enabled) {
    const hand = [], tip = [], travel = [];
    [500,320].forEach((limit,i) => {
      hand[i] = clamp(s.hand[i]+delta[i],limit);
      const step = enabled[i] ? hand[i]-s.hand[i] : 0;
      travel[i] = s.travel[i]+step;
      tip[i] = clamp(s.tip[i]+step,limit);
    });
    return {hand,tip,travel};
  }
  // Distance along the polyline keeps speed constant through short segments.
  function route(points) {
    let total = 0;
    return points.map(([x,y],i) => {
      if (i) total += Math.hypot(x-points[i-1][0],y-points[i-1][1]);
      return {x,y,d:total};
    });
  }
  return {guides,start,move,route};
})();
if (typeof module !== 'undefined') module.exports = Motion;
