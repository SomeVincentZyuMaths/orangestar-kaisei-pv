import * as THREE from 'three';
import {Drawing} from './geometry.js';
import {bellAt} from './street-layout.js';
import {rope} from './surfaces.js';

const centre=new THREE.Vector3(...bellAt),radius=.080;
export function chimeCamera(camera,t){
  if((t>=28.93&&t<41.91)||(t>=80.55&&t<87.9)){
    // Similar triangles keep the original composition at the new physical size.
    camera.position.sub(centre).multiplyScalar(radius/.262).add(centre);
    camera.updateMatrixWorld();
  }
}

function glass(paint){
  const profile=[];
  for(let j=0;j<=36;j++){
    const a=.075+2.22*j/36;
    profile.push(new THREE.Vector2(radius*Math.sin(a),.076*Math.cos(a)));
  }
  // Roll the lip back inside the bowl. The fish are enamelled on the outer face.
  const geometry=new THREE.LatheGeometry(profile,96);
  const material=new THREE.ShaderMaterial({
    uniforms:paint.uniforms,transparent:true,depthWrite:true,side:THREE.DoubleSide,
    vertexShader:`
      varying vec3 point,unitNormal;
      varying vec2 st;
      void main(){
        vec4 p=modelMatrix*vec4(position,1.);
        point=p.xyz;
        unitNormal=normalize(mat3(modelMatrix)*normal);
        st=uv;
        gl_Position=projectionMatrix*viewMatrix*p;
      }`,
    fragmentShader:`
      varying vec3 point,unitNormal;
      varying vec2 st;
      uniform vec4 bellPhrase;
      float oval(vec2 p,vec2 r){return 1.-smoothstep(.89,1.,length(p/r));}
      void main(){
        vec3 v=normalize(cameraPosition-point),n=normalize(unitNormal);
        vec3 ray=reflect(-v,n);
        float rim=pow(1.-abs(dot(n,v)),2.4);
        float edge=smoothstep(.963,.998,st.y)+1.-smoothstep(.0,.045,st.y);
        float sky=smoothstep(-.04,.47,ray.y);
        vec2 grid=vec2(atan(ray.x,ray.z)*3.8,ray.y*8.);
        float lattice=smoothstep(.05,.13,min(abs(fract(grid.x)-.5),abs(fract(grid.y)-.5)));
        float windows=lattice*(1.-smoothstep(.05,.62,abs(ray.y+.10)))*smoothstep(-.5,.9,ray.x);
        float light=pow(max(0.,dot(ray,normalize(vec3(-.56,.62,.46)))),58.);
        light+=.4*pow(max(0.,dot(ray,normalize(vec3(.7,.33,-.5)))),85.);
        float glint=pow(max(0.,dot(ray,normalize(vec3(-.72+clamp(bellPhrase.x*2.,0.,1.),.45,.7)))),42.);
        light+=glint*bellPhrase.w;
        vec2 p=vec2(fract(st.x*3.+.13)-.5,st.y-.603);
        p.y+=.082*sin(5.8*p.x+.29);
        float fish=oval(p,vec2(.116,.063));
        vec2 tail=p+vec2(.105,0.);
        float fin=oval(vec2(tail.x+.053,tail.y-.47*tail.x),vec2(.079,.025));
        fin+=oval(vec2(tail.x+.064,tail.y+.52*tail.x),vec2(.089,.027));
        fin+=oval(vec2(p.x+.01,p.y+.065-.33*p.x),vec2(.052,.024));
        float eye=oval(p-vec2(.069,-.018),vec2(.014,.016));
        float white=oval(p-vec2(.072,-.023),vec2(.005,.006));
        float bubbles=oval(p-vec2(.155,-.07),vec2(.013,.017))+oval(p-vec2(.19,-.102),vec2(.007,.011));
        float wave=1.-smoothstep(.003,.012,abs(st.y-.866-.026*sin(st.x*37.7)));
        vec3 col=mix(vec3(.086,.38,.48),vec3(.8,.96,.99),sky+.3*rim);
        col=mix(col,vec3(.012,.17,.36),wave);
        col=mix(col,vec3(.85,.089,.024),min(1.,fish+fin));
        col=mix(col,vec3(.063,.019,.012),eye)+white+bubbles*.67;
        float enamel=gl_FrontFacing?.36:1.;
        col+=vec3(.94,.56,.25)*windows*.34+light*.89+.47*rim;
        float alpha=.061+.12*sky+.6*rim+.58*edge+.28*windows+.78*light+.92*fish+.72*fin+.49*wave+.5*bubbles;
        gl_FragColor=vec4(col,clamp(enamel*alpha,.04,.96));
      }`,
  });
  const shell=new THREE.Mesh(geometry,material);
  shell.renderOrder=3;
  return shell;
}

export function windBell(scene,paint){
  const group=new THREE.Group();
  group.position.copy(centre);
  scene.add(group);
  const copper=0xa75d44,cord=0x8b3733;
  const fixture=new Drawing();
  fixture.stem([0,.791,0],[0,.761,0],.034,.017,copper,12);
  fixture.stem([0,.764,0],[0,.078,0],.0025,.002,cord,6);
  for(let j=0;j<5;j++)fixture.stem([0,.076+j*.003,0],[0,.079+j*.003,0],.006,.005,cord,10);
  group.add(new THREE.Mesh(fixture.geometry(),paint));
  const pivot=new THREE.Group(),body=new THREE.Group();
  pivot.position.y=.076;
  body.position.y=-.076;
  group.add(pivot);
  pivot.add(body);
  body.add(glass(paint));
  const rim=new Drawing();
  for(const r of [.0603,.0587])rope(rim,t=>[r*Math.cos(t*6.2832),-.0504,r*Math.sin(t*6.2832)],64,.00095,0xacd5da,11);
  const lip=new THREE.Object3D();
  lip.name='chime-lip';
  lip.position.set(-.042,-.0504,.042);
  body.add(lip);
  rim.stem([0,.071,0],[0,.079,0],.008,.006,copper,14);
  body.add(new THREE.Mesh(rim.geometry(),paint));
  const tongue=new THREE.Group(),tube=new Drawing();
  pivot.add(tongue);
  tube.stem([0,0,0],[0,-.152,0],.0014,.0014,cord,6);
  tube.stem([0,-.117,0],[0,-.143,0],.012,.009,0x607c82,18);
  for(const y of [-.12,-.142])tube.stem([0,y,0],[0,y+.002,0],.012,.012,0xe3b269,16);
  tongue.add(new THREE.Mesh(tube.geometry(),paint));
  const tag=new THREE.Group(),slip=new Drawing();
  tag.position.y=-.15;
  tongue.add(tag);
  const p=(v,w,d=0)=>[.022*w+.005*v*v,-.029-.18*v,.016*Math.sin(2.9*v)+.003*w*v+d];
  slip.stem([0,0,0],p(.035,0),.0016,.0012,cord,6);
  for(let j=0;j<30;j++){
    const a=j/30,b=(j+1)/30;
    const color=j<2||j>26?0xa73c31:0xffe3b0;
    slip.quad(p(a,-1),p(a,1),p(b,1),p(b,-1),color,31,[0,0,1]);
    for(const s of [-1,1]){
      slip.quad(p(a,.72*s,.0003),p(a,.78*s,.0003),p(b,.78*s,.0003),p(b,.72*s,.0003),0xe8855a,4);
    }
  }
  for(const v of [.25,.47,.69])rope(slip,t=>p(v+.045*Math.sin(t*6.28),.37*Math.cos(t*6.28),.0005),15,.00085,0x377082);
  tag.add(new THREE.Mesh(slip.geometry(),paint));
  return t=>{
    const gust=u=>.57*Math.sin(2.14*u+.75)+.28*Math.sin(3.58*u)+.15*Math.sin(.79*u);
    pivot.rotation.set(.095*gust(t),.16+.21*Math.sin(t*.78),.116*gust(t+.24));
    tongue.rotation.set(-.19*gust(t-.14),0,.14*gust(t-.25));
    tag.rotation.set(.15+.32*gust(t-.38),-.36+.43*Math.sin(1.72*t),.08+.48*gust(t-.58));
  };
}
