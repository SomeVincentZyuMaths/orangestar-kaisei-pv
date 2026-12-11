import * as THREE from 'three';
import {frameCamera,positionAt,ease,openSky} from './direction.js';
import {buildAirType as previousAirType} from './previous-airtype.js';
import {makeKite} from './kite.js';

// Score line (song seconds), sung group, pass, seconds from onset to the eye
// plane, reading position (NDC), em in 1080p, split ribbon, groups on one sheet.
const cues = [
  [95.99,2,'drift',1.60,.44,.29,108,true],
  [100.19,0,'fixed',.77,-.44,.20,140,false],
  [100.19,1,'fixed',.84,-.20,.35,136,false],
  [100.19,2,'fixed',.88,.31,.29,146,false],
  [100.19,3,'drift',1.19,.10,.49,180,true],
  [100.19,4,'drift',1.86,.11,.40,104,false,3,-1],
  [103.41,1,'fixed',1.28,-.34,.26,115,true],
  [105.73,0,'drift',1.55,.32,.25,98,false],
  [108.88,0,'fixed',1.62,-.37,.25,118,false],
  [111.55,0,'centre',2.35,.04,.22,98,true],
  [114.86,0,'fixed',1.23,-.40,.27,125,false],
  [114.86,1,'drift',1.45,.35,.31,123,true],
  [117.89,2,'fixed',1.33,.30,.24,117,false],
  [121.13,0,'drift',1.13,-.42,.23,110,false],
  [121.13,1,'fixed',1.56,.33,.32,104,true],
  [121.13,2,'centre',2.56,.02,.28,119,false],
];
const vec = (x=0,y=0,z=0) => new THREE.Vector3(x,y,z);
const xAxis = vec(1,0,0), yAxis=vec(0,1,0);

export function goodbyeKites(scene,lines,aspect,linearScene,count=4) {
  return buildAirType(scene,lines,aspect,linearScene,cues.filter(c=>c[0]===100.19&&c[1]<count),false);
}
export function buildAirType(scene,lines,aspect,linearScene,selection=cues,fallback=true) {
  const otherSections=fallback?previousAirType(scene,lines,aspect,linearScene):null;
  const byTime=new Map(lines.map(line=>[line.t0,line]));
  const camera=new THREE.PerspectiveCamera(55,aspect,.075,430), plane=new THREE.Object3D();
  function pose(t) {
    positionAt(t,plane.position);
    frameCamera(camera,t,plane);
  }
  const passes=selection.map(([stamp,group,mode,travel,x,y,pixels,tail,count=1,exitSide],i)=>{
    const line=byTime.get(stamp), start=line.starts[group], cross=start+travel;
    const words=line.rows[0].slice(group,group+count).map(r=>r.text);
    words[0]=words[0].trimStart();
    const reading=count===1?line.rows[2][group].text.trim():'';
    const wordStarts=line.starts.slice(group,group+count);
    const wordEnd=line.starts[group+count]??line.t1;
    pose(start);
    const origin=camera.position.clone(), startFacing=camera.quaternion.clone();
    const half=Math.tan(THREE.MathUtils.degToRad(camera.fov/2));
    const ray=vec(x*half*aspect,y*half,-1).applyQuaternion(startFacing);
    pose(cross);
    const eye=camera.position.clone(), forward=camera.getWorldDirection(vec());
    const right=xAxis.clone().applyQuaternion(camera.quaternion), up=yAxis.clone().applyQuaternion(camera.quaternion);
    const side=exitSide??(Math.sign(x)||1), phase=(fallback?i:cues.indexOf(selection[i]))*2.39996;
    // Intersection of the composed sightline with the future camera plane.
    // For stationary prints this is their permanent position in the harbour.
    const rayDepth=eye.clone().sub(origin).dot(forward)/ray.dot(forward);
    const fixed=mode==='fixed', centred=mode==='centre';
    const depth=fixed?rayDepth:Math.max(4.5,rayDepth+(centred?.5:2.6));
    if(!(depth>.35))throw Error('Invalid flight cue at '+start);
    const initial=origin.clone().addScaledVector(ray,depth);
    const size=2*depth*half*pixels/1080;
    const kite=makeKite(words,reading,size,side,tail,phase);
    scene.add(kite.root);
    const target=eye.clone();
    if(!centred)target.addScaledVector(right,side*Math.max(.78,.85*size)).addScaledVector(up,.46*size);
    const velocity=fixed?vec():target.sub(initial).divideScalar(travel);
    const facing=startFacing.slerp(camera.quaternion,centred?.76:.31);
    return {kite,start,cross,travel,centred,fixed,side,phase,initial,velocity,facing,right,up,size,
      lead:stamp===100.19&&group<4?.17:.40,wordStarts,wordEnd};
  });
  const displacement=vec();
  return t=>{
    const inTake=t>=90.32&&t<132.28;
    otherSections?.(inTake?-10:t);
    const sun=ease(openSky-.035,openSky+.12,t);
    for(const pass of passes) {
      const {kite,start,cross,travel,centred,fixed,side,phase,initial,velocity,facing,right,up,size,lead,wordStarts,wordEnd}=pass;
      const root=kite.root, age=t-start;
      root.visible=inTake&&age>=-lead&&t<=cross+.51;
      if(!root.visible)continue;
      root.quaternion.copy(facing);
      root.rotateY(side*(centred?.035:.10)+.042*Math.sin(age*1.74+phase));
      root.rotateZ(side*.035+.036*Math.sin(phase+age*2.12));
      root.position.copy(initial).addScaledVector(velocity,age);
      // Gust displacement stays in the crossing plane. A fixed print has
      // only fabric flex, so its enlargement comes entirely from camera travel.
      if(!fixed){
        const gust=Math.sin(Math.PI*age/travel)*size;
        root.position.addScaledVector(right,gust*.085*Math.cos(phase));
        root.position.addScaledVector(up,gust*.10*Math.sin(phase+.65));
      }
      if(centred)root.position.sub(displacement.copy(kite.eyeGap).applyQuaternion(root.quaternion));
      const opacity=.98*ease(start-lead,start-.015,t);
      const active=t<wordEnd?wordStarts.findLastIndex(onset=>onset<=t):-1;
      kite.update(t,sun,opacity,active);
    }
  };
}
