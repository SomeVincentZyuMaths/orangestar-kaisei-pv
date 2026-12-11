import * as THREE from 'three';
import {seeded} from './geometry.js';

// Curved leaf blades and separate flower heads sampled from the rainy flower
// painting. They grow from a common root and overlap at different depths.
export async function buildGarden(scene,loader,time) {
  const picture=await loader.loadAsync('/botany.webp');picture.anisotropy=8;
  const pos=[],uv=[],tint=[],indices=[],phase=[],rng=seeded(7781),tau=2*Math.PI;
  function card(centre,axis,up,bend,leaf,shade,wind){
    const start=pos.length/3,n=5,m=4;
    for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
      const u=i/n,v=j/m, hump=Math.sin(Math.PI*u)*Math.sin(Math.PI*v);
      for(let k=0;k<3;k++)pos.push(centre[k]+(u-.5)*axis[k]+(v-.5)*up[k]+hump*bend[k]);
      uv.push(((leaf?1:0)+u)*.5,v);
      tint.push(...shade);phase.push(wind);
      if(i<n&&j<m){
        const a=start+j*(n+1)+i;
        indices.push(a,a+1,a+n+1,a+n+1,a+1,a+n+2);
      }
    }
  }
  for(const [x,z] of [[-4.99,17.55],[-5.14,12.3],[5.22,9.88]]){
    for(let j=0;j<52;j++){
      const a=j*2.39996,r=.12+.57*Math.sqrt(rng()),dx=Math.cos(a),dz=Math.sin(a);
      const width=.34+rng()*.24,h=.29+rng()*.21;
      card([x+dx*r,4.06+.39*(1-r)+rng()*.21,z+dz*r],
        [-dz*width,.06,dx*width],[dx*h,-.25-.10*rng(),dz*h],
        [dx*.024,.077,dz*.024],true,[.64+rng()*.15,.85+rng()*.14,.76+rng()*.11],a);
    }
    for(let j=0;j<14;j++){
      const a=j*2.39996,r=.12+.46*Math.sqrt(rng()),x0=x+r*Math.cos(a),z0=z+r*Math.sin(a);
      const h=4.41+.28*(1-r)+rng()*.17,w=.27+rng()*.20,turn=.30*Math.sin(a);
      for(const b of [turn,turn+1.35]){
        card([x0,h,z0],[w*Math.cos(b),.037*Math.sin(a),w*Math.sin(b)],[0,w*.86,0],
          [-.057*Math.sin(b),.039,.057*Math.cos(b)],false,
          [.81+.20*rng(),.89+.11*rng(),.98+.10*rng()],a+tau);
      }
    }
  }
  const geo=new THREE.BufferGeometry();
  for(const [name,array,n] of [['position',pos,3],['uv',uv,2],['tint',tint,3],['phase',phase,1]])
    geo.setAttribute(name,new THREE.Float32BufferAttribute(array,n));
  geo.setIndex(indices);
  const material=new THREE.ShaderMaterial({
    uniforms:{picture:{value:picture},time},side:THREE.DoubleSide,
    vertexShader:`attribute vec3 tint;attribute float phase;uniform float time;varying vec2 page;varying vec3 colour;
      void main(){vec3 p=position;p.x+=.013*sin(time*2.15+phase+uv.y);p.z+=.007*cos(time*1.79+phase);
        page=uv;colour=tint;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
    fragmentShader:`uniform sampler2D picture;varying vec2 page;varying vec3 colour;
      void main(){vec4 p=texture2D(picture,page);if(p.a<.50)discard;
        gl_FragColor=vec4(pow(p.rgb,vec3(2.2))*colour*vec3(.88,.99,1.02),1.);}`,
  });
  const flowers=new THREE.Mesh(geo,material);flowers.layers.enable(1);scene.add(flowers);
  return flowers;
}
