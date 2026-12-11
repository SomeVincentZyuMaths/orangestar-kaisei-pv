import * as THREE from 'three';
export {foldPlane} from './fold-direction.js';
export {streetX,flowerAt,bellAt} from './street-layout.js';
import {streetX,flowerAt,bellAt} from './street-layout.js';

export const openSky=101.174, length=264.308027;
const clamp=THREE.MathUtils.clamp, mix=THREE.MathUtils.lerp, rad=THREE.MathUtils.degToRad;
const V=(...v)=>new THREE.Vector3(...v);
const unit=x=>clamp(x,0,1);
const smoother=x=>x*x*x*(x*(x*6-15)+10);
export const ease=(a,b,t)=>smoother(unit((t-a)/(b-a)));
const windowAt=(a,b,c,d,t)=>ease(a,b,t)*(1-ease(c,d,t));
export function weather(t){
  const memory=windowAt(79,84,87.4,92,t);
  const night=windowAt(171,188,197.1,205.9,t);
  const day=.11*memory+.16*ease(99.96,100.84,t)+.84*ease(101.10,101.55,t);
  return {day,night,shower:(.71+.13*Math.cos(t*.17)+.09*Math.sin(t*.073))*(1-.38*memory)*(1-ease(99.88,101.3,t)),
    wind:.35+.48*ease(91,101.9,t)+.15*windowAt(194,205,218,242,t)};
}

// Durations belong to musical phrases. A shot has one continuous camera rig.
export const cuts=[0,16.76,28.93,41.91,56.15,80.55,90.32,132.28,146.80,169.01,185.24,
  196.43,225.45,240.39,255.55,length];
export const shotAt=t=>clamp(cuts.findLastIndex(a=>a<=t),0,cuts.length-2);
const distances=[2.6,1.03,1.12,1.32,2.32,1.30,5.5,6,2.8,5.0,6.8,6.1,5.8,4.5,2.9];
export const readingDistance=t=>t>=90.32&&t<100?mix(2.2,4.8,ease(94,100,t)):distances[shotAt(t)];

// Sample a time-aware Hermite spline through a short symmetric shutter. This
// rounds changes of acceleration at knots while retaining authored eyelines.
function rail(keys,radius){
  const dimensions=keys[0].length-1;
  const curve=new THREE.CubicInterpolant(keys.map(k=>k[0]),keys.flatMap(k=>k.slice(1)),dimensions,new Float64Array(dimensions));
  curve.settings={endingStart:THREE.ZeroSlopeEnding,endingEnd:THREE.ZeroSlopeEnding};
  const result=new Float64Array(dimensions);
  return t=>{
    result.fill(0);
    for(let j=-2;j<=2;j++){
      const value=curve.evaluate(t+j*radius/2),weight=[1,4,6,4,1][j+2]/16;
      for(let k=0;k<dimensions;k++)result[k]+=value[k]*weight;
    }
    return result;
  };
}
const route=rail([
  [93.0,-3.74,4.429,16],[94.64,-3.74,4.429,16],[95.60,-3.71,4.48,15.94],
  [97.18,-3.27,4.91,15.01],[98.57,-2.01,5.47,12.60],[100.19,.03,6.60,7.15],
  [101.18,.74,8.31,2.12],[102.68,.55,11.68,-8.5],[104.85,-1.52,12.65,-21.7],
  [108.88,-5.68,5.90,-42.72],[111.55,-7.23,3.08,-54.52],[114.86,-3.9,3.49,-71.8],
  [117.89,4.0,5.43,-89.3],[120.4,8.1,7.6,-103.6],[124,5.5,11.3,-122],
  [129,-5,14,-141],[136,-21,15,-153],[146.8,-36,13,-144],[158,-42,14,-124],
  [169,-31,15,-99],[179,-18,14,-80],[190,-5,9.2,-51],[195.55,.8,5.0,-43.2],
  [198.0,4.5,3.5,-44.6],[201,7.2,3.6,-53.8],[205.53,7.1,10.8,-72.5],
  [210.75,2.5,15.5,-90],[217.9,-7,16,-109],[226,-13.2,12.8,-121.0],
  [231.5,-10.8,10.6,-120],[237,-5.8,8.2,-102],[244,-1.4,5.6,-64],
  [250,-.98,5.56,-30],[255,-.78,6.32,-3.6],[257.5,-1.39,5.72,6.0],
  [260,-2.77,4.75,14.0],[261.9,-3.69,4.44,15.90],[262.6,-3.74,4.429,16.0],[265,-3.74,4.429,16.0]
],.38);
export function positionAt(t,out){return out.fromArray(route(t));}
const front=V(),back=V(),heading=V(),pre=V(),post=V(),normal=V(0,1,0),origin=V();
const poised=V(.34,.025,-1).normalize(),land=V(-.43,.008,1).normalize(),basis=new THREE.Matrix4();
function tangent(t,out){positionAt(t+.28,front);positionAt(t-.28,back);return out.subVectors(front,back).normalize();}
export function fly(mesh,t){
  positionAt(t,mesh.position);
  const takeoff=ease(95.05,97.6,t),landed=ease(260,262.35,t),aloft=takeoff*(1-landed);
  tangent(t,heading);heading.lerp(poised,1-takeoff).lerp(land,landed).normalize();
  tangent(t-.41,pre);tangent(t+.41,post);
  const yaw=Math.atan2(pre.x*post.z-pre.z*post.x,pre.x*post.x+pre.z*post.z);
  const breath=windowAt(93.7,95.6,96.5,98.1,t);
  basis.lookAt(origin,heading,normal);mesh.quaternion.setFromRotationMatrix(basis);
  mesh.rotateX(.042*breath+.016*aloft);
  mesh.rotateZ(aloft*(clamp(-yaw*.96,-.32,.32)+.037*Math.sin(.91*t))+.043*breath*Math.sin(2.17*t));
  mesh.scale.setScalar(.84);
}

// XYZ, placement of paper in the frame, roll in degrees, vertical field of view.
const firstFlight=rail([
  [89.5,-1.00,5.36,19.97,-.21,.00,-.55,45],[93.26,-1.24,5.25,19.61,-.22,.00,-.10,44],
  [96.03,-1.30,5.24,19.65,-.21,.005,.15,45],[98.30,-.68,5.36,19.20,-.18,-.012,.62,49],
  [100.19,-.21,5.96,17.68,-.12,-.02,1.1,55.7],[101.18,-.27,6.95,14.5,-.025,.022,-.3,61.7],
  [102.8,-.71,9.77,3.22,.12,.10,-2.5,64],[104.85,-.74,11.78,-10.7,.10,.13,-1.5,59.5],
  [108.88,-2.45,8.87,-35.9,-.15,.08,2.35,56],[111.55,-5.42,4.45,-46.4,-.17,.095,1.4,55],
  [114.86,-6.9,2.53,-63.0,-.105,.12,-2.4,58],[117.89,.15,3.92,-81.2,-.08,.13,-3.35,57],
  [120.4,6.25,6.1,-94.1,-.085,.12,-.95,55.5],[124,7.92,9.50,-112.3,.005,.105,2.03,54],
  [129,1.0,12.6,-131,.105,.11,1.64,52],[133,-6.7,13.9,-142,.15,.12,.72,51],
  [136,-13.7,14.6,-148,.17,.13,.45,50]
],.76);
const lastFlight=rail([
  [194,-2.9,6.1,-33.8,-.15,.06,-.4,49],[196.43,-1.85,5.48,-35.6,-.18,.085,.05,50],
  [198.52,.70,4.00,-37.65,-.18,.11,1.32,53],[201,4.48,3.02,-44.8,-.15,.11,2.35,57],
  [203.8,6.36,5.25,-55.54,-.10,.05,1.2,61],[205.53,6.49,8.03,-62.25,-.04,.08,-1.30,65],
  [208.4,6.18,11.86,-72.3,.045,.14,-2.55,62],[211.2,5.46,13.51,-80.6,.12,.15,-2,57],
  [218,-1.75,14.36,-99,.16,.13,-.52,54],[225.45,-9.77,11.83,-111.25,.16,.105,1.1,51.5],
  [228,-11.2,11.27,-115.32,.15,.10,1.3,51]
],.85);
const look=V(),direction=V();
function finishLens(c,fov,roll){
  c.rotateZ(rad(roll));c.fov=fov;c.updateProjectionMatrix();c.updateMatrixWorld();
}
function chase(c,t,rail){
  const [x,y,z,sx,sy,bank,fov]=rail(t);
  c.position.set(x,y,z);c.up.copy(normal);
  positionAt(t+.23,look);
  c.lookAt(look);
  const half=Math.tan(rad(fov/2));
  c.rotateY(Math.atan(sx*c.aspect*half));c.rotateX(-Math.atan(sy*half));
  finishLens(c,fov,bank);
}
// Dolly position and attention point move separately. The little forward lead
// in the street lets the gaze find the exit before the lens rounds the bend.
export function frameCamera(c,t){
  const shot=shotAt(t),v=unit((t-cuts[shot])/(cuts[shot+1]-cuts[shot]));
  const u=.16*v+.84*smoother(v),s=Math.sin(Math.PI*u);
  if(shot===6||shot===11){chase(c,t,shot===6?firstFlight:lastFlight);return;}
  let fov=49,bank=0;
  switch(shot){
    case 0:{
      const z=86.85-1.25*u;
      c.position.set(streetX(z)+.58-.22*u,4.70+.13*u,z);
      look.set(streetX(76)+.75-.36*u,5.48+.25*u,76.8-.32*u);fov=47.5-1.3*u;break;
    }
    case 1:{
      const [x,y,z]=flowerAt;
      c.position.set(x-1.67+.24*u,y+.032+.15*u,z+1.86-.29*u);
      look.set(x-.30+.06*u,y+.09+.028*u,z-.12);fov=40.5-1.2*u;bank=-1+.48*u;break;
    }
    case 2:case 5:{
      const [x,y,z]=bellAt,close=shot===2;
      const angle=close?-.81+.18*u:-.98+.48*u,dist=close?1.87-.16*u:3.29-.67*u;
      c.position.set(x+dist*Math.sin(angle),y-(close?.32:.61)+.11*u,z+dist*Math.cos(angle));
      look.set(x-(close?.30:.53)+.12*u,y-(close?.17:.29)+.04*u,z-.12);
      fov=close?44.5:49.8-2.2*u;bank=-.75+.88*u;break;
    }
    case 3:{
      const z=67.4-.83*u;
      c.position.set(streetX(z)-.58+.11*u,3.83+.075*u,z);
      look.set(streetX(62.1)+.77-.16*u,3.63+.10*u,62.2);fov=48.5+.75*u;break;
    }
    case 4:{
      const z=88.1-27.3*(.20*v+.80*smoother(v)),y=4.82-.48*u+.11*s;
      c.position.set(streetX(z)+.25*Math.cos(3*u),y,z);
      look.set(streetX(z-7.5)+.21+.18*s,y+.41-.21*u,z-8.1);
      fov=50+2.2*s;bank=-1.20*Math.sin(4.7*u);break;
    }
    case 7:{
      c.position.set(-.78-2.6*u,2.33+.43*u,-47-3.7*u);
      look.set(-11.6+2.7*u,4.22+.20*u,-63-1.7*u);fov=48-2.1*u;bank=.55-.80*u;break;
    }
    case 8:{
      const z=34.4-27.8*u;
      c.position.set(.57-.86*Math.sin(3.58*u),5.05+.48*u,z);
      look.set(-.49+.62*u,5.52+.65*u,z-13.3);fov=49+3.6*s;bank=.88*Math.sin(4.46*u);break;
    }
    case 9:{
      c.position.set(3.6-8.0*u,5.76+1.75*u,-21.4-9.0*u);
      look.set(-19.55+.61*u,7.42+1.42*u,-46.6-3.15*u);fov=48-2*u;bank=-.31+.63*u;break;
    }
    case 10:{
      c.position.set(-2.1+1.8*u,5.24+.66*u,-10.2-1.48*u);
      look.set(-3.55+3.07*u,13.37+2.8*u,-32.5);fov=52+.82*u;bank=.32-.70*u;break;
    }
    case 12:{
      c.position.set(4.1+3.4*u,5.95+1.56*u,-80.0-5.30*u);
      look.set(13.34+.58*u,7.12+1.24*u,-101.8-2.40*u);fov=48-.93*u;bank=.64-.90*u;break;
    }
    case 13:{
      c.position.set(1.76-.36*u,5.33+.24*u,8.78+2.12*u);
      look.set(-.9-.52*u,5.92-.40*u,-11.5+10.0*u);fov=54-3.7*u;bank=-.34+.43*u;break;
    }
    default:{
      c.position.set(-.78+.46*u,5.39+.29*u,20.12+.72*u);
      positionAt(t,look);
      const follow=.66*(1-ease(259,262.5,t));
      direction.set(-3.54,4.59,15.60);look.lerp(direction,1-follow);
      fov=50-4.4*u;bank=.43-.58*u;
    }
  }
  c.up.copy(normal);c.lookAt(look);finishLens(c,fov,bank);
}
