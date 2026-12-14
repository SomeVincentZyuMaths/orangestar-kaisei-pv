import * as THREE from 'three';
import {lettering as plate} from './plate-base.js';
import {makeKite} from './kite.js';

// The coda places the credits above the score and moves them through the camera.
const credits=(visualCredit)=>[
  [238.6,243.8,'快晴','KAISEI',-.48],
  [243.5,248.7,'Orangestar','Music & Lyrics',.41],
  [248.4,253.5,'初音ミク','Vocal',-.43],
  [253.2,258.3,'財前瑞樹','Three-Guitar TAB',.42],
  [258.0,263.3,visualCredit || 'GPT-6.2-Astra in Codex','Visual Production',visualCredit ? -.19 : -.32],
];
export async function lettering(renderer,lines,aspect,scene,linearScene,coastal,reprise,terrace,ensemble,visualCredit,summer=false){
  const frame=await plate(renderer,lines,aspect,scene,linearScene,'apricot',summer);
  const air=frame.beforeScene;
  const viewport=renderer.getDrawingBufferSize(new THREE.Vector2());
  const pages=credits(visualCredit).map(([start,end,title,reading,x],i)=>{
    const p=makeKite([title],reading,1,Math.sign(x),false,i*2.4,true,false,viewport);
    p.root.traverse(o=>{
      if(!o.material?.isShaderMaterial)return;
      o.material.defines.APRICOT_AIR_INK=1;
      if(summer)o.material.defines.SUMMER_INK=1;
      o.material.depthTest=false;
      o.renderOrder=100;
    });
    scene.add(p.root);
    return {start,end,x,p};
  });
  frame.beforeScene=(t,camera,lift)=>{
    air(t,camera,lift);
    for(const {start,end,x,p} of pages){
      const u=(t-start)/(end-start);
      p.root.visible=u>=0&&u<1;
      if(!p.root.visible)continue;
      const travel=THREE.MathUtils.smoothstep(u,.57,1);
      const z=6*(1-.115*u-1.03*travel);
      const half=6*Math.tan(THREE.MathUtils.degToRad(camera.fov/2));
      const width=visualCredit && start===258 ? 1.32 : .89;
      const scale=Math.min(.16*half,half*aspect*width/p.width);
      p.root.scale.setScalar(scale);
      p.root.position.set(half*aspect*(x+.018*Math.sin(u*3)),half*(.65+.021*u),-z)
        .applyMatrix4(camera.matrixWorld);
      p.root.quaternion.copy(camera.quaternion);
      p.root.rotateY(Math.sign(x)*.12*(1-travel));
      p.root.rotateZ(.012*Math.sin(u*3));
      p.update(t,1,THREE.MathUtils.smoothstep(u,0,.13),-1,travel*.5);
    }
  };
  return frame;
}
