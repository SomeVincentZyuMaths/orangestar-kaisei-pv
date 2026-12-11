import * as THREE from 'three';
import * as previous from './reprise-direction.js';

export {arcadeCut,terraceIntro,cuts,shotAt,readingDistance,ease,weather,openSky,length,streetX,flowerAt,bellAt,foldPlane,positionAt,fly} from './reprise-direction.js';

export function terraceShot(t){
  return (t>=previous.terraceIntro[0]&&t<previous.terraceIntro[1])||
    (t>=146.80&&t<196.43)||(t>=240.39&&t<255.55);
}
export function waterShot(t){
  return (t>=132.28&&t<146.80)||(t>=225.45&&t<240.39);
}
const gaze=new THREE.Vector3();
function bayCamera(camera,x,y,z,tx,ty,tz,fov,roll){
  camera.position.set(x,y,z);camera.up.set(0,1,0);camera.lookAt(gaze.set(tx,ty,tz));
  camera.rotateZ(THREE.MathUtils.degToRad(roll));camera.fov=fov;
  camera.updateProjectionMatrix();camera.updateMatrixWorld();
}
// A slight constant drift through each cut keeps the horizon moving even
// while the dolly eases in and out.
function drift(t,a,b){return .29*(t-a)/(b-a)+.71*previous.ease(a,b,t);}
export function frameCamera(camera,t,plane){
  if(t>=132.28&&t<146.80){
    const u=drift(t,132.28,146.80);
    return bayCamera(camera,-4.9+5.0*u,3.63+.78*u,-41.2-3.3*u,
      -6.49-.74*u,2.38+.16*u,-59.65-.64*u,42.7+1.3*u,-.36+.66*u);
  }
  if(t>=169.01&&t<185.24){
    const u=drift(t,169.01,185.24);
    return previous.overlook(camera,-.87+1.24*u,2.85+.33*u,1.68-2.60*u,
      .30+.48*u,.40+.09*u,-13.6-3.8*u,49.3+1.5*u,.43-.67*u);
  }
  if(t>=225.45&&t<240.39){
    const u=drift(t,225.45,240.39);
    return bayCamera(camera,-.4+7.9*u,5.06+2.04*u,-77.6-3.4*u,
      16.34+1.04*u,4.97+.20*u,-100.8-1.23*u,43.9+.65*u,.40-.65*u);
  }
  return previous.frameCamera(camera,t,plane);
}
