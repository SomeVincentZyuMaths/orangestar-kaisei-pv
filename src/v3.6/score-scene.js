import * as THREE from 'three';
import {bellAt,flowerAt,streetX,weather,ease} from './direction.js';

// Beads hang at the gutter or leaf tip, detach under gravity and leave a
// widening ring at the same world position when they reach the paving.
function roofDrops(scene,hasChime){
  const [fx,fy,fz]=flowerAt,[bx,by,bz]=bellAt;
  const sources=[[fx-.23,fy+.24,fz+.18,2.6],[fx+.31,fy+.065,fz-.12,3.37],
    [bx+.41,by+.77,bz+.06,2.84],[bx-.095,by-.154,bz+.15,4.12],
    [streetX(64.6)-1.17,6.37,64.6,2.23],[streetX(64.0)+1.08,6.14,64,1.89],
    [streetX(62.9)-.32,6.53,62.9,3.05],[streetX(77.6)-1.65,6.12,77.6,2.7]];
  // The miniature bell now owns its own bead. Keep the other drip phases.
  if(hasChime)sources[3]=[bx+.54,by+.77,bz-.29,4.12];
  const mat=new THREE.ShaderMaterial({transparent:true,depthWrite:false,
    vertexShader:`varying vec3 n,v;void main(){vec4 world=modelMatrix*instanceMatrix*vec4(position,1.);
      n=normalize(mat3(modelMatrix)*mat3(instanceMatrix)*normal);v=normalize(cameraPosition-world.xyz);
      gl_Position=projectionMatrix*viewMatrix*world;}`,
    fragmentShader:`varying vec3 n,v;void main(){vec3 N=normalize(n),V=normalize(v);
      float rim=pow(1.-abs(dot(N,V)),1.7),glint=pow(max(0.,dot(reflect(-V,N),normalize(vec3(-.46,.69,.38)))),12.);
      gl_FragColor=vec4(mix(vec3(.19,.37,.48),vec3(.84,.95,.99),rim)+glint*.68,.33+.46*rim+.19*glint);}`});
  const drops=new THREE.InstancedMesh(new THREE.SphereGeometry(1,10,9),mat,sources.length);
  drops.frustumCulled=false;drops.instanceMatrix.setUsage(THREE.DynamicDrawUsage);scene.add(drops);
  const rings=sources.map(()=>{
    const glass=new THREE.MeshBasicMaterial({color:0xadc7cb,transparent:true,depthWrite:false,side:THREE.DoubleSide});
    const mesh=new THREE.Mesh(new THREE.RingGeometry(.963,1,54),glass);
    mesh.rotation.x=-Math.PI/2;scene.add(mesh);return mesh;
  });
  const pose=new THREE.Object3D();
  return (t,rain)=>{
    drops.visible=rain>.01;
    for(let i=0;i<sources.length;i++){
      const [x,y,z,period]=sources[i],age=(t+i*.77)%period,ground=3.426;
      const flight=Math.sqrt(2*(y-ground)/9.81),fall=age-period*.29,dt=Math.max(0,fall);
      const ring=rings[i],splash=fall-flight;
      ring.visible=rain>.01&&splash>=0&&splash<.70;
      if(ring.visible){
        ring.position.set(x+.031*flight,ground+.004,z);ring.scale.setScalar(.048+.42*splash);
        ring.material.opacity=.30*rain*(1-splash/.70)**2;
      }
      if(!drops.visible)continue;
      const r=fall>=flight?0:(.007+.014*ease(0,period*.29,age))*rain;
      pose.position.set(x+.031*dt,Math.max(ground,y-4.905*dt*dt),z);
      pose.scale.set(r,r*(1.22+.85*dt),r);pose.updateMatrix();drops.setMatrixAt(i,pose.matrix);
    }
    if(drops.visible)drops.instanceMatrix.needsUpdate=true;
  };
}

export async function scoreScene(scene,lines,expectedBands=80,hasChime=false){
  const response=await fetch('./spectrum.bin');
  if(!response.ok)throw Error('Missing audio spectrum');
  const bytes=await response.arrayBuffer(),view=new DataView(bytes);
  if(bytes.byteLength<12 || view.getUint32(0)!==0x4b535031)throw Error('Invalid spectrum header');
  const bands=view.getUint16(4,true),rate=view.getUint16(6,true),frames=view.getUint32(8,true);
  if(bands!==expectedBands||!rate||frames<2||bytes.byteLength!==12+frames*bands)throw Error('Incomplete spectrum');
  const data=new Uint8Array(bytes,12),levels=new Uint8Array(bands);
  const map=new THREE.DataTexture(levels,bands,1,THREE.RedFormat);
  map.minFilter=map.magFilter=THREE.NearestFilter;map.generateMipmaps=false;map.needsUpdate=true;
  const uniforms={spectrumMap:{value:map},reading:{value:0},twilight:{value:0},filmFade:{value:1}};
  const drops=scene?roofDrops(scene,hasChime):null,focus=new THREE.Vector3();
  const lyricRuns=[];
  for(const line of lines){
    const prev=lyricRuns.at(-1);
    if(prev&&line.t0-prev[1]<2)prev[1]=line.t1;else lyricRuns.push([line.t0,line.t1]);
  }
  return {uniforms,frame(t,u){
    const w=weather(t);
    u.clearSky.value=w.day;u.shower.value=w.shower;u.wind.value=w.wind;u.twilight.value=w.night;
    u.filmFade.value=ease(-.08,1.35,t)*(1-ease(262.63,264.285,t));
    const label=lyricRuns.find(([a,b])=>t>=a-1.1&&t<=b+1.17);
    u.reading.value=label?ease(label[0]-1.08,label[0]-.13,t)*(1-ease(label[1]+.3,label[1]+1.16,t)):0;
    const sample=Math.max(0,Math.min(frames-1,t*rate)),i=Math.floor(sample),next=Math.min(frames-1,i+1),frac=sample-i;
    for(let b=0;b<bands;b++)levels[b]=Math.round(data[i*bands+b]+frac*(data[next*bands+b]-data[i*bands+b]));
    map.needsUpdate=true;
    if(!drops)return;
    drops(t,w.shower);
    if(t<16.76){
      const drift=ease(2.0,8.6,t);focus.set(streetX(83)-.55,3.68+drift*1.55,83.6-13.9*drift);
      return {focus,strength:.52-.21*drift};
    }
    if(t<28.93){
      focus.fromArray(flowerAt);focus.z+=.44-.66*ease(18.6,25.1,t);
      return {focus,strength:.89};
    }
    if(t<41.91||(t>=80.55&&t<90.32)){focus.fromArray(bellAt);focus.y-=.12;return {focus,strength:.76};}
    if(t<56.15){focus.set(streetX(64),3.43,64);return {focus,strength:.43};}
    return {focus:null,strength:.64*ease(90.32,91.4,t)*(1-ease(95.8,99.2,t))+
      .45*ease(257.5,261.8,t)};
  }};
}
