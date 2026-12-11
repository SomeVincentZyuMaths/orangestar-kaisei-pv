import * as THREE from 'three';
import {frameCamera,positionAt,ease,memoryAt,openSky} from './direction.js';
import {makeKite} from './kite.js';
import {goodbyeKites} from './crossing-type.js';
import {buildAirType as previousAccents} from './previous-airtype.js';

// Each tuple gives the number of consecutive sung groups on a sheet, its
// reading position in the frame and its type size in the 1080p composition.
// A centred sheet marked with 0 opens a gap for the camera between its glyphs.
const score = new Map([
  [67.28,[[2,-.29,.31,76],[2,.30,.24,100]]],
  [69.97,[[3,-.25,.37,78],[2,.27,.24,96]]],
  [72.79,[[2,-.30,.27,84],[2,.15,.40,97]]],
  [75.50,[[1,-.46,.31,111],[1,-.13,.48,106],[2,-.26,.23,81]]],
  [80.55,[[2,-.28,.32,82],[1,.23,.46,88]]],
  [84.61,[[2,-.37,.34,83],[1,-.13,.48,109]]],
  [88.27,[[2,-.28,.29,80]]],
  [90.32,[[2,.30,.35,82]]],
  [93.26,[[2,.24,.29,90]]],
  [95.99,[[2,.31,.35,86],[2,-.18,.42,91]]],
  [100.19,[[1,.10,.46,159],[3,-.19,.33,106]]],
  [103.41,[[1,-.35,.36,101],[1,.29,.27,110]]],
  [105.73,[[2,-.23,.34,88],[1,.28,.46,97]]],
  [108.88,[[2,-.26,.31,88],[1,.33,.43,93]]],
  [111.55,[[2,0,.31,100]]],
  [114.86,[[1,-.43,.28,110],[1,.22,.48,108],[2,-.19,.30,88]]],
  [117.89,[[2,-.31,.30,85],[1,.24,.42,106]]],
  [121.13,[[2,-.29,.31,88],[1,0,.38,118]]],
]);
const V=(...x)=>new THREE.Vector3(...x);
const rad=THREE.MathUtils.degToRad;

export function buildAirType(scene,lines,aspect,linearScene) {
  const hero=goodbyeKites(scene,lines,aspect,linearScene,3);
  const remainder=previousAccents(scene,lines,aspect,linearScene);
  const cam=new THREE.PerspectiveCamera(50,aspect,.075,430), paper=new THREE.Object3D();
  function pose(t) {positionAt(t,paper.position);frameCamera(cam,t,paper);}
  function compose(t,x,y,d) {
    pose(t);
    const half=Math.tan(rad(cam.fov*.5))*d;
    return cam.localToWorld(V(x*half*aspect,y*half,-d));
  }
  const prints=[];
  for(const line of lines.filter(l=>l.t0>=67&&l.t0<127)){
    const marks=score.get(line.t0);
    if(!marks)throw Error('Missing airborne line at '+line.t0);
    let index=line.t0===100.19?3:0;
    for(const [count,x,y,pixels] of marks){
      const i=prints.length, side=Math.sign(x)||(i%2?-1:1), start=line.starts[index];
      const syllables=line.starts.slice(index,index+count), last=line.starts[index+count]??line.t1;
      const shot=memoryAt(start), begin=shot?.start??90.32, cut=shot?.end??Infinity;
      const clampShot=t=>Math.max(begin+.0001,Math.min(cut-.0001,t));
      const readEnd=Math.min(last,cut-.0001), mid=(start+readEnd)*.5;
      const quiet=Boolean(shot)||start<96, centre=x===0;
      const d=shot?({alley:2.55,rain:1.14,wet:1.09,bell:1.21}[shot.name]):start<99?2.75:7.5;
      const words=line.rows[0].slice(index,index+count).map(w=>w.text);
      words[0]=words[0].trimStart();
      const english=words.every(w=>/^[\sA-Za-z]+$/.test(w));
      const reading=english?'':line.rows[2].slice(index,index+count).map(w=>w.text.trim()).join(' ');
      pose(start);
      const em=2*d*Math.tan(rad(cam.fov*.5))*pixels/1080;
      const facing=cam.quaternion.clone(), phase=i*2.39996;
      const lastKana=line.t0===100.19&&index===3;
      const kite=makeKite(words,reading,em,side,lastKana||(!quiet&&i%4===1),phase,true);
      scene.add(kite.root);
      const lead=lastKana?.17:Math.min(.27,Math.max(.12,(readEnd-start)*.25));
      const arrive=Math.max(begin,start-lead);
      const travel=quiet?.67:centre?.96:.75;
      const cross=readEnd+travel;
      const first=compose(start,x,y,d), middle=compose(mid,x+.018*side,y+.012,d*.965);
      const final=compose(readEnd,x+.039*side,y+.025,d*.91);
      const pre=compose(clampShot(arrive),x-.06*side,y-.027,d*1.14);
      const close=compose(clampShot(readEnd+travel*.48),x+side*(centre?.07:.23),y+.065,d*.64);
      pose(clampShot(cross));
      const crossFacing=cam.quaternion.clone();
      const right=V(1,0,0).applyQuaternion(crossFacing),up=V(0,1,0).applyQuaternion(crossFacing);
      const past=cam.position.clone().addScaledVector(right,centre?0:side*d*.29)
        .addScaledVector(up,centre?0:d*.080);
      if(centre)past.sub(kite.eyeGap.clone().applyQuaternion(crossFacing));
      const behind=past.clone().addScaledVector(cam.getWorldDirection(V()),-Math.max(.48,d*.30));
      const finish=Math.min(cut,cross+.25);
      prints.push({start,arrive,readEnd,mid,cross,travel,finish,kite,syllables,first,middle,final,pre,close,past,behind,
        phase,side,centre,facing,crossFacing,em,stamp:line.t0});
      index+=count;
    }
    if(index!==line.starts.length)throw Error('Incomplete airborne groups at '+line.t0);
  }
  const wobble=V(),up=V(0,1,0);
  return t=>{
    hero(t);
    remainder(t>=67&&t<127.2?-10:t);
    const sun=ease(openSky-.035,openSky+.12,t);
    for(const p of prints){
      const {kite,start,arrive,mid,readEnd,travel,cross}=p;
      const root=kite.root;
      root.visible=t>=arrive-.0001&&t<p.finish;
      if(!root.visible)continue;
      const age=t-start,exit=ease(readEnd,cross,t);
      root.quaternion.copy(p.facing).slerp(p.crossFacing,ease(start,cross,t));
      root.rotateY(p.side*(.035+.035*Math.sin(age*1.55+p.phase))*(1-exit));
      root.rotateZ((p.side*.018+.021*Math.sin(age*2.04+p.phase))*(1-exit));
      if(t<start)root.position.lerpVectors(p.pre,p.first,ease(arrive-.0002,start,t));
      else if(t<mid)root.position.lerpVectors(p.first,p.middle,(t-start)/(mid-start));
      else if(t<readEnd)root.position.lerpVectors(p.middle,p.final,(t-mid)/(readEnd-mid));
      else if(t<cross){
        const u=(t-readEnd)/travel;
        root.position.copy(p.final).multiplyScalar((1-u)*(1-u))
          .addScaledVector(p.close,2*u*(1-u)).addScaledVector(p.past,u*u);
      }else root.position.lerpVectors(p.past,p.behind,(t-cross)/.25);
      wobble.copy(up).applyQuaternion(root.quaternion);
      root.position.addScaledVector(wobble,.034*p.em*Math.sin(age*2.15+p.phase)*(1-exit));
      const ingress=arrive===start?1:ease(arrive,start-.012,t);
      const opacity=.99*ingress*(1-(p.centre?.23:.54)*exit);
      const active=t<readEnd?p.syllables.findLastIndex(a=>a<=t):-1;
      // The wind-bell is a warm, sunlit memory. Dark ink reads against its
      // patch of open sky before the film returns to the rainy bench.
      const light=p.stamp===84.61||p.stamp===88.27?1:sun;
      kite.update(t,light,opacity,active);
    }
  };
}
