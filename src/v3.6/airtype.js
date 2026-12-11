import * as THREE from 'three';
import {makeKite} from './kite.js';
import {cuts,ease,frameCamera,readingDistance,shotAt} from './direction.js';

// An entry specifies consecutive vocal groups. Positions are in normalized
// screen space during reading. A zero side leaves a gap between ink strokes.
const composed=new Map([
  [56.15,[[2,-.32,.26,77],[2,.33,.32,85]]],
  [61.71,[[2,.35,.28,81],[2,-.29,.40,84]]],
  [75.50,[[1,-.49,.21,100],[1,.40,.34,102],[2,-.035,.09,88,'through']]],
  [84.61,[[2,-.38,.27,83],[1,.26,.36,108]]],
  [95.99,[[2,.27,.36,81],[2,-.29,.32,91]]],
  [100.19,[[1,-.54,.20,137],[1,-.255,.40,130],[1,.43,.22,143],[1,.17,.46,150],[3,.32,.21,98]]],
  [103.41,[[2,-.30,.30,89]]],
  [111.55,[[2,.015,.12,96,'through']]],
  [121.13,[[2,.29,.31,86],[1,-.26,.40,109]]],
  [169.01,[[3,.035,.145,87,'through']]],
  [179.47,[[2,.31,.34,88],[1,-.23,.29,91]]],
  [185.24,[[2,-.34,.31,88],[3,.24,.36,90]]],
  [196.43,[[2,-.40,.28,94],[2,.33,.39,95],[2,-.17,.20,107]]],
  [205.53,[[2,-.33,.22,103],[1,.33,.38,112]]],
  [217.90,[[3,-.04,.14,102,'through']]]
]);
const clamp=THREE.MathUtils.clamp;
function arrangement(line,index){
  if(composed.has(line.t0))return composed.get(line.t0);
  const words=line.rows[0].map(w=>w.text),n=words.length,side=(index%2?1:-1);
  if(line.ja.length<=10 || n<=2)return [[n,side*.27,.25+.045*(index%3),89]];
  // Find a breath that balances both written length and actual singing time.
  let best=1,score=Infinity;
  for(let i=1;i<n;i++){
    const a=(line.starts[i]-line.t0)/(line.t1-line.t0),b=words.slice(0,i).join('').length/line.ja.length;
    const cost=Math.abs(a-.50)+.65*Math.abs(b-.5);
    if(cost<score){score=cost;best=i;}
  }
  return [[best,side*.34,.23+.035*(index%3),83],[n-best,-side*.30,.38-.023*(index%3),88]];
}
export function buildAirType(scene,lines,aspect,linearScene,entrance,softSides=false){
  const lens=new THREE.PerspectiveCamera(50,aspect,.045,430);
  const canvas=document.querySelector('#screen canvas'),port=new THREE.Vector2(canvas.width,canvas.height);
  const passes=[];
  lines.forEach((line,index)=>{
    let first=0;
    for(const [count,x,y,pixels,mode] of arrangement(line,index)){
      const start=line.starts[first],end=line.starts[first+count]??line.t1;
      const starts=line.starts.slice(first,first+count),shot=shotAt(start),hero=line.t0===100.19&&first<4;
      const side=Math.sign(x)||1,lead=entrance?entrance.lead(hero):(hero?.18:.27);
      const enter=Math.max(cuts[shot],start-lead);
      let finish=Math.min(cuts[shot+1],hero?start+[.92,.96,1.03,1.16][first]:
        Math.max(end+.32,start+.88));
      let release=hero?start+.19:Math.max(start+Math.min(.44,(end-start)*.39),
        Math.min(end-.15,finish-Math.min(1.10,.77+.10*(end-start))));
      // Some final pickups last only three frames. Give their ink the last
      // accent while it is still readable, then spend the overlap in flight.
      const last=starts.at(-1);
      if(!hero&&count>1&&end-last<.30){
        release=Math.max(release,last-.17);
        finish=Math.min(cuts[shot+1],Math.max(finish,release+.81));
      }
      const words=line.rows[0].slice(first,first+count).map(w=>w.text);
      words[0]=words[0].trimStart();
      const reading=words.every(w=>/^[ A-Za-z]+$/.test(w))?'':line.rows[2].slice(first,first+count).map(w=>w.text.trim()).join(' ');
      frameCamera(lens,start);
      const depth=readingDistance(start),half=depth*Math.tan(THREE.MathUtils.degToRad(lens.fov/2));
      passes.push({start,starts,end,enter,lead,release,finish,x,y,hero,side,words,reading,depth,half,mode,
        em:2*half*pixels/1080,phase:passes.length*2.399963,facing:lens.quaternion.clone(),
        tail:mode==='through'||(hero&&first===3)||(!hero&&index%7===4&&first===0)});
      first+=count;
    }
    if(first!==line.starts.length)throw Error('Missing airborne lyric at '+line.t0);
  });
  // Only the few prints around the current time need GPU atlases. Seeking and
  // rendering separate reels produces the same printed positions and colours.
  function open(p){
    const page=makeKite(p.words,p.reading,p.em,p.side,p.tail,p.phase,true,p.hero,port,softSides&&Math.abs(p.x)>.10);
    const safeWidth=2*p.half*aspect*(.92-Math.abs(p.x));
    const fit=Math.min(1,safeWidth/page.width);
    page.root.scale.setScalar(fit);scene.add(page.root);p.fit=fit;p.page=page;
  }
  return (t,camera)=>{
    // Switch ink stock at the blue-hour cut. Mixing light and dark stock for
    // the whole dusk would turn both the face and its keyline middle grey.
    const sunlight=t>=185.24&&t<196.43?0:ease(101.20,101.40,t);
    for(const p of passes){
      if(t<p.enter||t>=p.finish){
        if(p.page){scene.remove(p.page.root);p.page.dispose();p.page=null;}
        continue;
      }
      if(!p.page)open(p);
      const {root,eyeGap}=p.page;root.visible=true;
      const held=ease(p.enter,p.release,t),fly=Math.max(0,(t-p.release)/(p.finish-p.release));
      const entry=entrance?.sample(p,t);
      // The tail accelerates through the near plane, including on a seek.
      const travel=.99*fly*fly+.11*fly**4,depth=p.depth*((entry?.depth??1)-.026*held-travel);
      const free=1-held,breath=Math.sin((t-p.start)*1.17+p.phase);
      let x=p.half*aspect*(p.x+free*.006*breath),y=p.half*(p.y+free*.009*Math.sin(.92*t+p.phase));
      if(p.mode==='through'){
        x=THREE.MathUtils.lerp(x,-eyeGap.x*p.fit,held);
        y=THREE.MathUtils.lerp(y,-eyeGap.y*p.fit,held);
      }
      root.position.set(x,y,-depth).applyMatrix4(camera.matrixWorld);
      root.quaternion.copy(camera.quaternion).slerp(p.facing,.12*free);
      root.rotateY(p.side*(.038+.013*breath)*free);root.rotateZ(.016*breath*free);
      const ingress=entry?.opacity??(p.enter===p.start?.76+.24*ease(p.start,p.start+.16,t):ease(p.enter,p.start+.009,t));
      const active=p.starts.findLastIndex(s=>s<=t);
      p.page.update(t,sunlight,clamp(ingress,0,1),active,Math.min(1,fly*fly*1.17));
    }
  };
}
