// Each ring is a true bevel, so the nosing and the recessed drip below it
// take different light even in a close-up. Top and keel still meet at 4.28 m.
export function carveBench(g,x,z){
  function stone(cx,w,d,r,levels){
    const ring=([y,inset])=>{
      const points=[];
      for(let corner=0;corner<4;corner++){
        const mid=(corner+.5)*Math.PI*.5;
        const ox=Math.sign(Math.cos(mid))*(w/2-r),oz=Math.sign(Math.sin(mid))*(d/2-r);
        for(let j=0;j<=5;j++){
          const a=(corner+j/5)*Math.PI*.5,rad=Math.max(.006,r-inset);
          points.push([cx+ox+rad*Math.cos(a),y,z+oz+rad*Math.sin(a)]);
        }
      }
      return points;
    };
    const rings=levels.map(ring),top=rings.at(-1);
    for(let j=0;j<top.length;j++){
      const k=(j+1)%top.length;
      for(let i=1;i<rings.length;i++){
        const a=rings[i-1],b=rings[i];
        g.quad(a[j],a[k],b[k],b[j],levels[i][2],50,[(a[j][0]+a[k][0])/2-cx,0,(a[j][2]+a[k][2])/2-z]);
      }
      g.tri([cx,top[j][1],z],top[j],top[k],levels.at(-1)[2],50,[0,1,0]);
    }
  }
  for(const dx of [-1.04,1.04]){
    stone(x+dx,.50,.73,.095,[[3.40,.010,0xabaa9b],[3.44,0,0xb2ae9e],[3.49,.012,0xb7b1a2],
      [3.51,.061,0xa39c8c],[3.91,.064,0xc1b8a4],[4.02,.041,0xb8ae9b],[4.06,.009,0xc7bdab],[4.106,0,0xc4b8a4]]);
  }
  stone(x,3.10,.93,.13,[[4.099,.055,0xbab09c],[4.117,.035,0xb4a995],[4.133,.037,0xb6ac97],
    [4.147,.015,0xe0d0b6],[4.167,.002,0xe3d5bf],[4.229,0,0xdeceb4],[4.257,.007,0xe5d6c0],
    [4.275,.021,0xe8dbc7],[4.28,.038,0xede0cd]]);
}
