import * as THREE from 'three';
import {frameCamera as harbourCamera, positionAt as oldPath, fly as foldAlong, ease} from './fold-direction.js';
export {foldPlane, weather, ease, goodbye, openSky, length} from './fold-direction.js';

export const memories = [
  {name:'alley', start:67, end:75.50},
  {name:'rain', start:75.50, end:80.55},
  {name:'wet', start:80.55, end:84.61},
  {name:'bell', start:84.61, end:90.32},
];
export const memoryAt = t => memories.find(s => t>=s.start && t<s.end);
export const referenceHeight = 6, referenceFov = 54;
const rad=THREE.MathUtils.degToRad, up=new THREE.Vector3(0,1,0);
const focus=new THREE.Vector3(), old=new THREE.Vector3(), otherCamera=new THREE.PerspectiveCamera();
function curve(keys) {
  const n=keys[0].length-1;
  return new THREE.CubicInterpolant(keys.map(k=>k[0]),keys.flatMap(k=>k.slice(1)),n,new Float64Array(n));
}

// The breakwater light stands at (14,-100). The paper dips under the sail
// first, passes the light on its seaward side and keeps heading offshore.
const glide=curve([
  [104.64,-1.31,12.77,-20.4],[106.88,-3.04,10.23,-32.78],[108.88,-5.68,5.90,-42.72],
  [111.55,-7.23,3.08,-54.52],[114.86,-5.60,3.50,-73.3],[117.89,-.8,6.55,-90.8],
  [121.13,4.7,9.0,-110.4],[123.3,6.5,11.35,-125],[127,4.3,13.1,-150.2],
  [130.8,-.5,14,-168],[134,-4.5,15,-180],
]);
export function positionAt(t,out) {
  if(t<=108.88||t>=145)return oldPath(t,out);
  out.fromArray(glide.evaluate(t));
  if(t<111.55)out.lerp(oldPath(t,old),1-ease(108.88,111.55,t));
  if(t>130.8)out.lerp(oldPath(t,old),ease(130.8,145,t));
  return out;
}
export const fly=(mesh,t)=>foldAlong(mesh,t,positionAt);

const tracking=curve([
  [106.88,-1.0,11.75,-24.8,-.08,.105,2.4,58],
  [108.88,-2.35,8.95,-35.94,-.20,.055,4.7,57],
  [111.55,-5.46,4.36,-46.51,-.22,.075,2.2,55],
  [114.86,-8.55,2.78,-64.73,-.20,.14,-2.8,57],
  [117.89,-3.18,4.93,-81.9,-.16,.11,-4.1,57],
  [121.13,1.20,7.95,-100.3,-.14,.06,-1.5,56],
  [123.3,4.70,10.78,-113.0,.035,.075,1.6,54],
  [127,7.36,12.18,-136.3,.21,.105,2.1,52],
  [134,1.8,14.6,-159,.14,.12,0,52],
]);
function lens(camera,fov) {
  camera.fov=fov; camera.updateProjectionMatrix(); camera.updateMatrixWorld();
}
function memoryCamera(camera,shot,t) {
  const v=THREE.MathUtils.clamp((t-shot.start)/(shot.end-shot.start),0,1);
  const k=.64*v+.36*v*v*(3-2*v);
  let x,y,z,yaw,pitch,bank,fov;
  switch(shot.name){
    case 'alley':
      x=-.18+.66*k; y=.005+.105*k; z=.02-1.58*k;
      yaw=.035+.092*k; pitch=-.027+.044*k; bank=-.72+1.12*k; fov=49+1.8*k; break;
    case 'rain':
      x=.08-.17*k; y=-.014+.034*k; z=.045-.13*k;
      yaw=.015+.033*k; pitch=-.012+.026*k; bank=.52-.85*k; fov=50-.9*k; break;
    case 'wet':
      x=-.078+.16*k; y=.028-.035*k; z=.018-.19*k;
      yaw=-.022+.035*k; pitch=-.021+.032*k; bank=-1.05+1.48*k; fov=50+1.1*k; break;
    case 'bell':
      x=-.065+.142*k; y=-.004+.037*k; z=.04-.14*k;
      yaw=.008+.024*k; pitch=-.014+.028*k; bank=.42-.82*k; fov=49.6-1.2*k; break;
  }
  camera.position.set(x,referenceHeight+y,z);
  camera.up.copy(up);
  camera.lookAt(focus.set(x+yaw,referenceHeight+y+pitch,z-1));
  camera.rotateZ(rad(bank)); lens(camera,fov);
}
export function frameCamera(camera,t,plane) {
  const shot=memoryAt(t);
  if(shot){memoryCamera(camera,shot,t);return;}
  if(t<=108.88||t>=134){harbourCamera(camera,t,plane);return;}
  const [x,y,z,fx,fy,bank,fov]=tracking.evaluate(t);
  camera.position.set(x,y,z); camera.up.copy(up);
  camera.lookAt(positionAt(t+.09,focus));
  const half=Math.tan(rad(fov*.5));
  camera.rotateY(Math.atan(fx*camera.aspect*half));
  camera.rotateX(-Math.atan(fy*half));
  camera.rotateZ(rad(bank));
  if(t<110.65 || t>130.8){
    otherCamera.aspect=camera.aspect;
    harbourCamera(otherCamera,t,plane);
    const mix=t<110.65?1-ease(108.88,110.65,t):ease(130.8,134,t);
    camera.position.lerp(otherCamera.position,mix);
    camera.quaternion.slerp(otherCamera.quaternion,mix);
    lens(camera,THREE.MathUtils.lerp(fov,otherCamera.fov,mix));return;
  }
  lens(camera,fov);
}
