import * as THREE from 'three';
import * as previous from './terrace-direction.js';
export * from './terrace-direction.js';

const target=new THREE.Vector3(), paper=new THREE.Vector3(), up=new THREE.Vector3(0,1,0);
const returnCut=249.094, benchCut=255.55;
export function terraceShot(t){return t<returnCut&&previous.terraceShot(t);}

function finish(camera,fov,roll=0){
  camera.up.copy(up);camera.lookAt(target);camera.rotateZ(THREE.MathUtils.degToRad(roll));
  camera.fov=fov;camera.updateProjectionMatrix();camera.updateMatrixWorld();
}
export function frameCamera(camera,t,plane){
  if(t<16.76){
    const u=.19*t/16.76+.81*previous.ease(0,16.76,t),z=67.85-1.33*u;
    camera.position.set(previous.streetX(z)-.48+.17*u,4.04+.055*u,z);
    target.set(previous.streetX(z-3.55)+.48+.18*u,3.43+.12*u,z-3.61);
    return finish(camera,48.4+.8*u,-.48+.54*u);
  }
  if(t>=returnCut){
    previous.positionAt(t,paper);
    if(t<benchCut){
      const u=previous.ease(returnCut,benchCut,t);
      camera.position.copy(paper).add(target.set(2.28+.42*u,1.08+.44*u,-4.48+.36*u));
      target.copy(paper);target.x-=.34;target.y+=.16;target.z+=.46;
      return finish(camera,45.5-2.1*u,-.92+.73*u);
    }
    const u=previous.ease(benchCut,262.42,t),approach=previous.ease(258.35,262.42,t);
    camera.position.set(-.88-1.23*u,5.61+.11*u,20.16-1.72*u);
    target.copy(paper);target.x+=.25+.065*approach;target.y+=.11-.035*approach;
    return finish(camera,49.8-7.2*u,.36-.48*u);
  }
  return previous.frameCamera(camera,t,plane);
}
