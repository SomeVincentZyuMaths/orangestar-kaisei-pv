import * as THREE from 'three';
import {makeKite} from './kite.js';
import {frameCamera,positionAt,ease,cuts,shotAt} from './direction.js';

// [consecutive vocal groups, reading x/y in frame, cap height at 1080p, pass].
// A moored sheet sways about a world position. A split pass meets the lens
// between glyphs. The other sheets lift from their reading place into a gust.
const layout=new Map([
  [67.28,[[2,-.32,.24,76],[2,.26,.37,91]]],
  [69.97,[[2,.28,.33,83],[1,-.37,.43,95],[2,-.14,.22,91]]],
  [72.79,[[2,.29,.28,78],[2,-.27,.43,92]]],
  [75.50,[[1,-.48,.22,102],[1,.31,.34,106],[2,-.18,.40,81]]],
  [80.55,[[2,-.43,.27,82],[1,-.22,.45,80]]],
  [84.61,[[2,-.38,.31,83],[1,.055,.45,104]]],
  [88.27,[[2,-.31,.26,79]]],
  [90.32,[[2,.29,.38,78]]],
  [93.26,[[2,.30,.33,82]]],
  [95.99,[[2,.22,.37,85],[2,-.26,.44,88]]],
  [100.19,[[1,-.45,.21,145,'moored'],[1,-.21,.38,138,'moored'],[1,.34,.28,148,'moored'],[1,.10,.48,162],[3,.39,.15,98]]],
  [103.41,[[1,-.39,.32,98],[1,.28,.28,107]]],
  [105.73,[[2,-.23,.35,85],[1,.33,.43,100]]],
  [108.88,[[2,-.30,.28,88],[1,.35,.42,93]]],
  [111.55,[[2,0,.34,95,'split']]],
  [114.86,[[1,-.43,.27,107],[1,.27,.47,105],[2,-.20,.30,89]]],
  [117.89,[[2,.35,.44,85],[1,-.27,.40,104]]],
  [121.13,[[2,.33,.21,89],[1,0,.50,115,'split']]]
]);
const V=(...args)=>new THREE.Vector3(...args),rad=THREE.MathUtils.degToRad;
export function buildAirType(scene,lines,aspect){
  const cam=new THREE.PerspectiveCamera(52,aspect,.045,430),plane=new THREE.Object3D();
  const pose=t=>{positionAt(t,plane.position);frameCamera(cam,t,plane);};
  function compose(t,x,y,depth){
    pose(t);
    const half=depth*Math.tan(rad(cam.fov/2));
    return cam.localToWorld(V(x*aspect*half,y*half,-depth));
  }
  const passes=[];
  for(const line of lines.filter(l=>l.t0>=67&&l.t0<127)){
    let first=0;
    for(const [count,x,y,px,mode] of layout.get(line.t0)){
      const start=line.starts[first],shot=shotAt(start),cut=cuts[shot+1];
      const starts=line.starts.slice(first,first+count),end=Math.min(line.starts[first+count]??line.t1,cut-.0001);
      const side=Math.sign(x)||(passes.length%2?-1:1),phase=passes.length*2.399963;
      const hero=line.t0===100.19&&first<4;
      const lead=hero?.17:Math.min(.29,(end-start)*.39),enter=Math.max(cuts[shot],start-lead);
      const cross=mode==='moored'?start+[.77,.84,.88][first]:end+(mode==='split'?.93:shot<4?.67:.80);
      const local=t=>Math.min(t,cut-.0001);
      pose(start);const facing=cam.quaternion.clone(),origin=cam.position.clone(),half=Math.tan(rad(cam.fov/2));
      pose(local(cross));
      const forward=cam.getWorldDirection(V()),right=V(1,0,0).applyQuaternion(cam.quaternion),up=V(0,1,0).applyQuaternion(cam.quaternion);
      const exitFacing=cam.quaternion.clone(),eye=cam.position.clone(), ray=V(x*aspect*half,y*half,-1).applyQuaternion(facing);
      const d=mode==='moored'?eye.clone().sub(origin).dot(forward)/ray.dot(forward):
        [2.70,2.02,1.10,1.19,start<98?2.60:6.40][shot];
      if(!(d>.15))throw Error('Unreachable lyric at '+start);
      const em=2*d*half*px/1080,words=line.rows[0].slice(first,first+count).map(w=>w.text);
      words[0]=words[0].trimStart();
      const reading=words.every(w=>/^[ A-Za-z]+$/.test(w))?'':line.rows[2].slice(first,first+count).map(w=>w.text.trim()).join(' ');
      const kite=makeKite(words,reading,em,side,first===3&&hero||mode==='split'||(shot===4&&passes.length%5===0),phase,true,hero);
      scene.add(kite.root);
      const mid=(start+end)*.5,begin=compose(start,x,y,d);
      const pre=compose(enter,x-side*.060,y-.033,d*1.14);
      const read=compose(mid,x+side*.014,y+.011,d*.99);
      const leave=compose(end,x+side*.034,y+.021,d*.92);
      const underLast=line.t0===121.13&&first===0;
      const control=compose(local((end+cross)*.5),x+side*(mode==='split'?.06:.19),y+(underLast?-.31:.061),d*.68);
      const pass=eye.clone();
      if(mode==='split')pass.sub(kite.eyeGap.clone().applyQuaternion(exitFacing));
      else pass.addScaledVector(right,side*d*.29).addScaledVector(up,d*(underLast?-.055:.075));
      const behind=pass.clone().addScaledVector(forward,-Math.max(.46,d*.33));
      passes.push({kite,side,phase,mode,hero,facing,exitFacing,em,starts,enter,start,mid,end,cross,
        finish:Math.min(cut,cross+.33),pre,begin,read,leave,control,pass,behind});
      first+=count;
    }
    if(first!==line.starts.length)throw Error('Incomplete flying lyric at '+line.t0);
  }
  return t=>{
    const sun=ease(101.13,101.44,t);
    for(const p of passes){
      const {kite,enter,start,mid,end,cross,mode,side,phase}=p,root=kite.root;
      root.visible=t>=enter&&t<p.finish;
      if(!root.visible)continue;
      const age=t-start,exit=ease(end,cross,t);
      root.quaternion.copy(p.facing).slerp(p.exitFacing,mode==='moored'?.13:ease(start,cross,t));
      root.rotateY(side*(.048+.041*Math.sin(age*1.7+phase))*(1-exit));
      root.rotateZ((side*.020+.025*Math.sin(age*2.1+phase))*(1-exit));
      if(mode==='moored')root.position.copy(p.begin);
      else if(t<start)root.position.lerpVectors(p.pre,p.begin,ease(enter-.001,start,t));
      else if(t<mid)root.position.lerpVectors(p.begin,p.read,(t-start)/(mid-start));
      else if(t<end)root.position.lerpVectors(p.read,p.leave,(t-mid)/(end-mid));
      else if(t<cross){
        const u=(t-end)/(cross-end);
        root.position.copy(p.leave).multiplyScalar((1-u)**2).addScaledVector(p.control,2*u*(1-u)).addScaledVector(p.pass,u*u);
      }else root.position.lerpVectors(p.pass,p.behind,(t-cross)/.33);
      if(mode!=='moored')root.translateY(.025*p.em*Math.sin(2.3*age+phase)*(1-exit));
      const release=p.hero?.27*exit:.27*ease(end,end+.18,t)+.35*exit;
      const opacity=(enter===start?1:ease(enter,start-.009,t))*(1-release);
      kite.update(t,sun,opacity,t<end?p.starts.findLastIndex(s=>s<=t):-1);
    }
  };
}
