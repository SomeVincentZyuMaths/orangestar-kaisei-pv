import * as THREE from 'three';
import {fonts} from './lyric-fonts.js';
import {buildAirType} from './airtype.js';

let typefaces;
export async function lettering(renderer,lines,aspect,scene,linearScene,redInk=false,summer=false){
  await (typefaces??=fonts(true));
  const kites=new THREE.Group();
  scene.add(kites);
  const fly=buildAirType(kites,lines,aspect,linearScene,true);
  const up=new THREE.Vector3(),eye=new THREE.Vector3();
  const frame=()=>{};
  frame.beforeScene=(t,camera,lift=0)=>{
    fly(t,camera);
    up.set(0,1,0).applyQuaternion(camera.quaternion);
    for(const kite of kites.children){
      if(!kite.visible)continue;
      if(redInk && !kite.userData.redInk){
        kite.traverse(({material})=>{
          if(!material?.isShaderMaterial)return;
          material.defines[redInk==='apricot'?'APRICOT_AIR_INK':'RED_AIR_INK']=1;
          if(summer)material.defines.SUMMER_INK=1;
        });
        kite.userData.redInk=true;
      }
      eye.copy(kite.position).applyMatrix4(camera.matrixWorldInverse);
      const depth=Math.max(0,-eye.z);
      kite.position.addScaledVector(up,depth*Math.tan(camera.fov*Math.PI/360)*(.49+lift));
    }
  };
  return frame;
}
