import * as THREE from 'three';
import * as full from './long-direction.js';
import * as harbour from './fold-direction.js';
import {overlookAt,overlookYaw} from './overlook.js';

export {ease,weather,openSky,length,streetX,flowerAt,bellAt} from './long-direction.js';
export {foldPlane} from './fold-direction.js';

export const arcadeCut=87.90;
export const terraceIntro=[46.8,56.15];
const flightCut=132.28;
export const cuts=[...full.cuts,terraceIntro[0],arcadeCut].sort((a,b)=>a-b);
export const shotAt=t=>THREE.MathUtils.clamp(cuts.findLastIndex(cut=>cut<=t),0,cuts.length-2);
export function readingDistance(t){
  if(t>=arcadeCut&&t<90.32)return 3.15;
  if(t>=146.80&&t<185.24)return 2.45;
  return full.readingDistance(t);
}

const longPosition=new THREE.Vector3(),longPose=new THREE.Object3D();
// Stay on the original bank round the sailboat until the water-level cut.
// Rejoin the long route during the following wide shot; the final flight and
// landing then approach the same bench on which the paper took off.
export function positionAt(t,out){
  if(t<flightCut)return harbour.positionAt(t,out);
  if(t>=155)return full.positionAt(t,out);
  return harbour.positionAt(t,out).lerp(full.positionAt(t,longPosition),full.ease(flightCut,155,t));
}
export function fly(mesh,t){
  if(t>=155){full.fly(mesh,t);return;}
  harbour.fly(mesh,t,positionAt);
  mesh.scale.multiplyScalar(1+.19*full.ease(96.8,101.17,t)*(1-full.ease(121.2,132.28,t)));
  if(t>150){
    full.fly(longPose,t);
    mesh.quaternion.slerp(longPose.quaternion,full.ease(150,155,t));
  }
}
const target=new THREE.Vector3(),up=new THREE.Vector3(0,1,0);
const [ox,oy,oz]=overlookAt;
const cos=Math.cos(overlookYaw),sin=Math.sin(overlookYaw);
export function overlook(camera,ex,ey,ez,tx,ty,tz,fov,roll=0){
  camera.position.set(ox+cos*ex+sin*ez,oy+ey,oz-sin*ex+cos*ez);camera.up.copy(up);
  camera.lookAt(target.set(ox+cos*tx+sin*tz,oy+ty,oz-sin*tx+cos*tz));
  camera.rotateZ(THREE.MathUtils.degToRad(roll));camera.fov=fov;
  camera.updateProjectionMatrix();camera.updateMatrixWorld();
}
export function frameCamera(camera,t,plane){
  if(t>=terraceIntro[0]&&t<terraceIntro[1]){
    const u=full.ease(...terraceIntro,t);
    return overlook(camera,-.78+.23*u,1.12+.66*u,5.52+.19*u,-.31+.28*u,.36+1.20*u,-.89-4.15*u,47.5,1.05-.71*u);
  }
  if(t>=arcadeCut&&t<flightCut)return harbour.frameCamera(camera,t,plane);
  if(t>=146.80&&t<169.01){
    const u=full.ease(146.80,169.01,t);
    return overlook(camera,-.27+.59*u,2.39+.24*u,7.29-1.18*u,-.13+.40*u,2.11+.34*u,-8.6,51.7+1.1*u,-.74+1.33*u);
  }
  if(t>=169.01&&t<185.24){
    const u=full.ease(169.01,185.24,t);
    return overlook(camera,.47-.42*u,1.30+.66*u,4.76+.15*u,-.30+.29*u,.14+1.22*u,-1.03-3.37*u,47.7-.94*u,.81-.94*u);
  }
  if(t>=185.24&&t<196.43){
    const u=full.ease(185.24,196.43,t);
    return overlook(camera,-.2+.21*u,2.32+.19*u,-.52-.26*u,-.80-.56*u,7.21+.95*u,-19.5,48.3,-.10-.47*u);
  }
  if(t>=240.39&&t<255.55){
    const u=full.ease(240.39,255.55,t);
    return overlook(camera,.09-.15*u,2.5+.05*u,6.99+.55*u,.03-.14*u,2.23+.06*u,-11.7,51.7-.58*u,.19-.28*u);
  }
  return full.frameCamera(camera,t,plane);
}
