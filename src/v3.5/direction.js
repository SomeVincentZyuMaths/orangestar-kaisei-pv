import * as THREE from 'three';
import {frameCamera as harbourCamera, positionAt as harbourPath} from './coast-camera.js';
import {fly as foldAlong, ease} from './fold-direction.js';
export {foldPlane,ease,openSky,weather} from './fold-direction.js';

import {streetX,flowerAt,bellAt} from './street-layout.js';
export {streetX,flowerAt,bellAt};
export const cuts=[67,75.50,80.55,84.61,90.32,127.7];
export const shotAt=t=>Math.max(0,cuts.slice(1).findIndex(end=>t<end));
const rad=THREE.MathUtils.degToRad, mix=THREE.MathUtils.lerp;
const eye=new THREE.Vector3(),target=new THREE.Vector3();
function track(keys){
  const size=keys[0].length-1;
  return new THREE.CubicInterpolant(keys.map(k=>k[0]),keys.flatMap(k=>k.slice(1)),size,new Float64Array(size));
}
const offshore=track([
  [108.88,-5.68,5.90,-42.72],[111.55,-7.23,3.08,-54.52],[114.86,-3.9,3.49,-71.8],
  [117.89,4.2,5.43,-89.4],[119.92,8.05,7.37,-102.2],[121.13,8.36,8.50,-110.1],
  [123.85,5.28,11.29,-127.6],[127,-1.8,14.42,-148.1],[129,-6,15.2,-161]
]);
const chase=track([
  [108.88,-2.35,8.95,-35.94,-.20,.055,4.7,57],[111.55,-5.46,4.36,-46.51,-.22,.075,2.2,55],
  [114.86,-7.16,2.34,-63.4,-.14,.13,-4.3,61],[117.89,.20,3.85,-81.8,-.12,.14,-5.8,57],
  [119.92,5.60,5.70,-93.65,-.09,.12,-2.3,56],[121.13,7.72,7.06,-100.4,-.13,.11,1.4,56],
  [123.85,8.3,9.68,-116.0,.01,.08,3.5,54],[127,3.72,11.90,-136,.18,.12,1.8,51],
  [129,.02,13.42,-149,.20,.13,1.2,50]
]);
export function positionAt(t,out){
  if(t<=110.5)return harbourPath(t,out);
  out.fromArray(offshore.evaluate(t));
  if(t<111.55)out.lerp(harbourPath(t,eye),1-ease(110.5,111.55,t));
  return out;
}
export const fly=(mesh,t)=>foldAlong(mesh,t,positionAt);

function aim(camera,fov,roll){
  camera.up.set(0,1,0); camera.lookAt(target); camera.rotateZ(rad(roll));
  camera.fov=fov; camera.updateProjectionMatrix(); camera.updateMatrixWorld();
}
export function frameCamera(camera,t,paper){
  if(t>=90.32 && t<=110.5){harbourCamera(camera,t,paper);return;}
  if(t>110.5){
    const [x,y,z,placeX,placeY,bank,fov]=chase.evaluate(t);
    camera.position.set(x,y,z);
    positionAt(t+.09,target); camera.up.set(0,1,0); camera.lookAt(target);
    const half=Math.tan(rad(fov/2));
    camera.rotateY(Math.atan(placeX*camera.aspect*half)); camera.rotateX(-Math.atan(placeY*half));
    camera.rotateZ(rad(bank));camera.fov=fov;camera.updateProjectionMatrix();camera.updateMatrixWorld();return;
  }
  const shot=shotAt(t),u=THREE.MathUtils.clamp((t-cuts[shot])/(cuts[shot+1]-cuts[shot]),0,1);
  if(shot===0){
    const z=mix(88.8,65,.76*u+.24*u*u), y=4.75+.55*Math.sin(u*2.3);
    camera.position.set(streetX(z)+.62*Math.cos(u*4.1),y,z);
    target.set(streetX(z-7.8)+.26, y+.36+.44*Math.sin(u*2.5),z-7.8);
    aim(camera,54+4*Math.sin(Math.PI*u),-3.4*Math.cos(u*4.6));return;
  }
  if(shot===1){
    const z=mix(68.9,58.1,u), y=3.83+.30*u;
    camera.position.set(streetX(z)-1.0+.30*Math.sin(u*2.8),y,z);
    target.set(streetX(z-6.1)+.69,y-.16+.70*u,z-6.1);
    aim(camera,58-3*u,2.7-5.4*u);return;
  }
  if(shot===2){
    const [x,y,z]=flowerAt, angle=mix(-.86,-.24,u), dist=mix(3.36,1.92,u);
    camera.position.set(x+dist*Math.sin(angle),y+.07+.33*u,z+dist*Math.cos(angle));
    target.set(x-.87+.48*u,y+.11,z-.17);
    aim(camera,47-4*u,-2.2+3*u);return;
  }
  const [x,y,z]=bellAt,angle=mix(-1.03,-.18,u),d=mix(2.88,2.04,u);
  camera.position.set(x+d*Math.sin(angle),y-.78+.62*u,z+d*Math.cos(angle));
  target.set(x-.72+.31*u,y-.27,z-.28);
  aim(camera,48-3*u,2.45-3.75*u);
}
