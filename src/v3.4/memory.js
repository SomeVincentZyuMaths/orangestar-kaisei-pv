import * as THREE from 'three';
import {memoryAt, referenceFov, referenceHeight} from './direction.js';

const projection=Math.tan(THREE.MathUtils.degToRad(referenceFov/2));
const ratio=16/9;
const vertex=`
  attribute float sourceDepth;
  varying vec3 coords;
  uniform float time, motion;
  void main(){
    vec3 p=position;
    vec2 pic=vec2(uv.x,1.-uv.y);
    if(motion==1.){
      float flex=.009*sin(1.88*time+4.*pic.x)+.003*sin(3.02*time+5.*pic.y);
      p.x+=flex*(.20+.80*pic.y);
      p.y+=.004*cos(1.77*time+6.*pic.y);
    }else if(motion==2.){
      float swing=.016*sin((time-84.6)*1.95+.3)+.006*sin(3.2*time);
      p.x+=swing*pic.y+smoothstep(.5,.93,pic.y)*.032*sin(2.77*time+pic.y*4.);
      p.z+=.010*pic.y*sin(2.2*time+pic.y*6.);
      p.y+=.004*pic.y*cos(2.1*time);
    }
    coords=vec3(uv*sourceDepth,sourceDepth);
    gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
  }`;
const fragment=`
  uniform sampler2D art;
  uniform float time, shot, motion;
  varying vec3 coords;
  vec3 linearize(vec3 c){return mix(c/12.92,pow((c+.055)/1.055,vec3(2.4)),step(.04045,c));}
  float ring(vec2 p,vec2 c,float phase,float speed,out vec2 bend) {
    float age=fract(time*speed+phase), r=age*.075;
    vec2 d=(p-c)*vec2(1.,2.0);
    float l=length(d);
    float shoulder=exp(-200.*abs(l-r))*(1.-age)*smoothstep(.0,.11,age);
    bend+=normalize(d+.00001)*shoulder*sin((l-r)*390.)*.0042;
    return shoulder;
  }
  void main(){
    vec2 uv=coords.xy/coords.z, p=vec2(uv.x,1.-uv.y),warp=vec2(0.);
    float shine=0.;
    if(shot==2.){
      shine+=ring(p,vec2(.57,.83),.09,.46,warp);
      shine+=ring(p,vec2(.32,.66),.63,.58,warp);
      shine+=ring(p,vec2(.71,.14),.32,.55,warp);
      shine+=ring(p,vec2(.79,.91),.52,.69,warp);
      float water=smoothstep(.05,.31,p.x)*(1.-smoothstep(.88,.99,p.y));
      warp+=water*.0012*vec2(sin(43.*p.y+time*1.35),sin(59.*p.x-1.15*time));
    }else if(shot==0.){
      shine+=ring(p,vec2(.304,.806),.32,1.19,warp);
      shine+=ring(p,vec2(.136,.951),.11,.74,warp);
      shine+=ring(p,vec2(.746,.784),.82,.65,warp);
      warp.x+=smoothstep(.68,.95,p.y)*.0009*sin(p.y*73.+1.7*time);
    }else if(shot==1. && motion==0.){
      shine+=ring(p,vec2(.133,.93),.39,.90,warp);
      shine+=ring(p,vec2(.12,.797),.81,.71,warp);
    }
    if(motion>0. && (min(uv.x,uv.y)<0.||max(uv.x,uv.y)>1.))discard;
    vec2 guarded=1.-abs(mod(uv+vec2(warp.x,-warp.y),2.)-1.);
    vec4 sampleArt=texture2D(art,guarded);
    if(sampleArt.a<.44)discard;
    vec3 col=linearize(sampleArt.rgb);
    if(shot<2.) col=col*vec3(.86,.94,1.045)+vec3(.004,.008,.012);
    if(shot==2.) col=col*vec3(.86,.96,1.)+vec3(.005,.008,.013);
    if(shot==3.) col=col*vec3(.92,.92,.85)+vec3(.008,.012,.023);
    col+=vec3(.21,.33,.41)*shine*.31;
    if(motion==2.){
      vec2 spot=(p-vec2(.733+.016*sin(time*1.8),.176))*vec2(1.,.64);
      col+=vec3(1.,.77,.47)*.36*exp(-180.*length(spot));
    }
    gl_FragColor=vec4(col,1.);
  }`;

// In the reference camera each UV lies on the same ray at every depth.
// Floor and walls meet at their perspective intersections, so moving the
// camera reveals the alley's side-to-side and near-to-far parallax.
function depthAt(name,u,v,foreground) {
  if(name==='alley') {
    const street=1.46/Math.max(.020,(v-.578)*2*projection);
    const left=1.46/Math.max(.022,(.864-u)*.315);
    const right=1.46/Math.max(.022,(u-.853)*2.53);
    return Math.min(64,street,left,right);
  }
  if(name==='wet')return 2.7/(.65+v*.82);
  if(name==='rain'){
    if(foreground)return 1.65+(.74-v)*.31+(1-u)*.18;
    return Math.min(31,1.9/Math.max(.055,v-.36),2.4/Math.max(.07,u-.23));
  }
  if(foreground)return 1.84+.06*(.72-u);
  const ground=2.1/Math.max(.04,v-.49),left=1.95/Math.max(.03,.55-u);
  const right=2.5/Math.max(.04,(u-.727)*5.4);
  const eave=3.0/Math.max(.015,(.37-v)*3.4);
  return Math.min(46,ground,left,right,eave);
}
function relief(name,foreground) {
  const nx=128,ny=74,geo=new THREE.PlaneGeometry(1,1,nx,ny);
  const pos=geo.attributes.position,uv=geo.attributes.uv,depth=new Float32Array(pos.count);
  for(let i=0;i<pos.count;i++){
    const margin=foreground?0:.14;
    const u=uv.getX(i)*(1+2*margin)-margin, v=(1-uv.getY(i))*(1+2*margin)-margin;
    const d=depthAt(name,THREE.MathUtils.clamp(u,0,1),THREE.MathUtils.clamp(v,0,1),foreground);
    uv.setXY(i,u,1-v);
    pos.setXYZ(i,(u*2-1)*d*projection*ratio,referenceHeight+(1-2*v)*d*projection,-d);
    depth[i]=d;
  }
  geo.setAttribute('sourceDepth',new THREE.BufferAttribute(depth,1));
  geo.computeBoundingSphere();return geo;
}

export async function buildMemories(scene,loader) {
  const definitions=[
    ['alley','/alley.png',0],['rain','/rain-ground.webp',0],['rain','/rain-bloom.webp',1],
    ['wet','/wet.png',0],['bell','/bell-ground.webp',0],['bell','/bell-glass.webp',2],
  ];
  const names=['alley','rain','wet','bell'];
  const sheets=await Promise.all(definitions.map(async ([name,url,motion])=>{
    const art=await loader.loadAsync(url);art.anisotropy=6;
    const uniforms={art:{value:art},time:{value:0},motion:{value:motion},shot:{value:names.indexOf(name)}};
    const material=new THREE.ShaderMaterial({uniforms,vertexShader:vertex,fragmentShader:fragment,side:THREE.DoubleSide});
    const mesh=new THREE.Mesh(relief(name,motion>0),material);
    mesh.visible=false;scene.add(mesh);return {name,mesh,uniforms};
  }));
  return t=>{
    const name=memoryAt(t)?.name;
    for(const s of sheets){s.mesh.visible=name===s.name;s.uniforms.time.value=t;}
    return name;
  };
}
