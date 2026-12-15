import * as THREE from 'three';
import {buildWaterfront} from './shore.js';
import {buildPennants,pennantDrop} from './harbor.js';
import {village} from './village.js';
import {garden} from './garden.js';
import {cloudVolume} from './lighting.js';
import {seeded} from './geometry.js';
import {foldPlane,frameCamera,fly,ease,flowerAt,bellAt} from './direction.js';
import {lettering} from './lettering.js';

const fullVertex='varying vec2 screenPoint;void main(){screenPoint=position.xy;gl_Position=vec4(position.xy,0.,1.);}';
const V=(...v)=>new THREE.Vector3(...v);
function rainField(scene,u){
  const random=seeded(3508),pos=[],ends=[];
  for(let i=0;i<3100;i++){
    const a=[random()*24,random()*12,random()*28];
    pos.push(...a,...a);ends.push(0,.10+.11*random());
  }
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  g.setAttribute('streak',new THREE.Float32BufferAttribute(ends,1));
  const m=new THREE.ShaderMaterial({uniforms:u,transparent:true,depthWrite:false,
    vertexShader:`attribute float streak;uniform float clockTime,shower;uniform vec3 eye;varying float strength;
      void main(){
        float seed=fract(position.y*.619+position.z*.123);
        float y=mod(position.y-clockTime*(8.4+seed*1.7),12.);
        vec2 cell=vec2(24.,28.);
        vec2 p=mod(position.xz- eye.xz +vec2(.11,-.043)*y+cell*.5,cell)-cell*.5+eye.xz;
        vec3 world=vec3(p.x+.058*streak,3.41+y+streak,p.y-.044*streak);
        vec4 mv=viewMatrix*vec4(world,1.);
        strength=(.34+.54*seed)*smoothstep(.28,2.4,-mv.z)*(1.-smoothstep(8.,17.,-mv.z))*shower;
        gl_Position=projectionMatrix*mv;
      }`,fragmentShader:`varying float strength;void main(){gl_FragColor=vec4(.63,.79,.92,strength*.37);}`});
  const rain=new THREE.LineSegments(g,m);rain.frustumCulled=false;scene.add(rain);return rain;
}
function wingTraces(scene,full){
  const random=seeded(3517),pose=new THREE.Object3D(),tip=V(),n=36;
  const strokes=[-1,1].map(side=>{
    const positions=new Float32Array((n+1)*6),idx=[];
    for(let i=0;i<n;i++){const k=i*2;idx.push(k,k+1,k+2,k+1,k+3,k+2);}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(positions,3).setUsage(THREE.DynamicDrawUsage));g.setIndex(idx);
    const m=new THREE.MeshBasicMaterial({color:side<0?0xf2c3c5:0xf3e3bd,transparent:true,depthWrite:false,side:THREE.DoubleSide});
    m.forceSinglePass=true;
    const mesh=new THREE.Mesh(g,m);mesh.frustumCulled=false;scene.add(mesh);return {mesh,side,positions};
  });
  const birds=[];
  for(let i=0;i<10;i++){
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(18,3));
    const mesh=new THREE.Mesh(g,new THREE.MeshBasicMaterial({color:i%2?0x7b91a0:0x8ba0a8,side:THREE.DoubleSide}));
    scene.add(mesh);birds.push({mesh,x:-38+i*2.67+random()*2,y:13+random()*3.8,z:-152-random()*12,phase:random()*6.28});
  }
  return t=>{
    const wind=ease(101.09,101.59,t)*(1-ease(105.29,107.1,t))+.22*ease(113,115,t)*(1-ease(120,123.7,t))+
      (full?.70*ease(204.88,205.97,t)*(1-ease(210.42,213.15,t)):0);
    for(const {mesh,side,positions} of strokes){
      mesh.visible=wind>.005;if(!mesh.visible)continue;mesh.material.opacity=.50*wind;
      for(let i=0;i<=n;i++){
        const k=i/n;fly(pose,t-k*.48);tip.set(side*1.02,.205,.81).multiplyScalar(.84).applyQuaternion(pose.quaternion).add(pose.position);
        const w=.031*Math.sin(Math.PI*k)**.72;
        positions.set([tip.x-w,tip.y-w*.5,tip.z,tip.x+w,tip.y+w*.5,tip.z],i*6);
      }
      mesh.geometry.attributes.position.needsUpdate=true;
    }
    for(const {mesh,x,y,z,phase} of birds){
      mesh.visible=t>104;if(!mesh.visible)continue;
      mesh.position.set(x+(t-114)*.65,y+.50*Math.sin(t*.47+phase),z-(t-114)*.67);
      const bend=.13*Math.sin(t*4.4+phase),p=mesh.geometry.attributes.position;
      p.array.set([0,0,-.11,-.19,.055,.01,-.57,bend,.13,0,0,-.11,.57,bend,.13,.19,.055,.01]);p.needsUpdate=true;
    }
  };
}
export async function makeFilm(w,h,timings,sharedRenderer){
  const annotated=timings.version==='4.2',vocalScore=timings.version==='4.1'||annotated,ensemble=timings.version==='4.0'||vocalScore,split=timings.version==='3.8'||ensemble,reprise=timings.version==='3.7'||split,full=timings.version==='3.6'||reprise;
  const renderer=sharedRenderer??new THREE.WebGLRenderer({alpha:false,antialias:true,powerPreference:'high-performance'});
  renderer.setPixelRatio(1);renderer.setSize(w,h,false);renderer.autoClear=false;
  renderer.outputColorSpace=THREE.SRGBColorSpace;document.querySelector('#screen').append(renderer.domElement);
  const gl=renderer.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info');
  const gpu=gl.getParameter(ext?ext.UNMASKED_RENDERER_WEBGL:gl.RENDERER);
  renderer.domElement.addEventListener('webglcontextlost',()=>{throw Error('V'+timings.version+' WebGL context lost');});
  renderer.debug.onShaderError=(gl,pg,vs,fs)=>{throw Error([gl.getProgramInfoLog(pg),gl.getShaderInfoLog(vs),gl.getShaderInfoLog(fs)].filter(Boolean).join('\n'));};
  const files=['noise.glsl','light.glsl','paint.vert','paint.frag','sky.frag','finish.frag'];
  if(full)files.push('spectrum.glsl');
  if(ensemble)files.push('world.glsl');
  if(annotated)files.push('materials.glsl');
  const [noise,light,vert,frag,atmos,grade,meter,world,materials='']=await Promise.all(files.map(async f=>{
    const r=await fetch('./'+f);if(!r.ok)throw Error(f+' '+r.status);return r.text();
  }));
  const include=s=>s.replace('#include <weather_noise>',noise).replace('#include <harbour_light>',light+'\n'+materials)
    .replace('#include <water_spectrum>',meter??'').replace('#include <ensemble_world>',world??'');
  const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(52,w/h,.045,430);
  const sunDir=V(-.52,.68,-.61).normalize(),plane=new THREE.Mesh(),matrix=()=>new THREE.Matrix4();
  const target=(scale,depth=false,samples=0)=>new THREE.WebGLRenderTarget(Math.ceil(w*scale),Math.ceil(h*scale),{
    type:THREE.HalfFloatType,depthBuffer:depth,samples,minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter});
  const painting=target(1,true,2),background=target(.74),reflected=target(.45,true);
  painting.depthTexture=new THREE.DepthTexture(w,h,THREE.UnsignedIntType);
  const u={clockTime:{value:67},clearSky:{value:0},shower:{value:1},wind:{value:.5},
    sunMatrix:{value:matrix()},coastMatrix:{value:matrix()},shadowDepth:{value:null},coastDepth:{value:null},
    ambientMatrix:{value:matrix()},sideMatrix:{value:matrix()},ambientDepth:{value:null},sideDepth:{value:null},
    reflectionMap:{value:null},reflectionVP:{value:matrix()},mirrorPass:{value:0},mirrorHeight:{value:3.4},hasReflection:{value:0},
    sunDir:{value:sunDir},eye:{value:camera.position},cameraBasis:{value:new THREE.Matrix3()},aspectRatio:{value:w/h},tanFov:{value:1},
    resolution:{value:new THREE.Vector2(w,h)},volumeNoise:{value:cloudVolume()},planeAt:{value:plane.position},
    backdrop:{value:background.texture},sceneColor:{value:painting.texture},sceneDepth:{value:painting.depthTexture},
    focusDistance:{value:1},focusStrength:{value:0}};
  if(timings.town)u.motionTime=u.clockTime;
  const paint=new THREE.ShaderMaterial({uniforms:u,vertexShader:vert,fragmentShader:include(frag),
    defines:{CEL:0,KAISEI_33:1,KAISEI_35:1,...(full?{KAISEI_36:1}:{}),...(ensemble?{KAISEI_40:1}:{}),...(annotated?{KAISEI_42:1}:{})},side:THREE.DoubleSide});
  const town=timings.town?await import('./town.js'):null;
  if(town)paint.defines.KAISEI_TOWN=1;
  for(const geo of town?town.streetBlocks():[buildWaterfront(),...village()]){
    const mesh=new THREE.Mesh(geo,paint);mesh.layers.enable(1);scene.add(mesh);
  }
  const plants=garden(scene,paint,town);
  const arrangement=full?await (await import('./score-scene.js')).scoreScene(scene,timings.lines,reprise?160:80,!vocalScore):null;
  if(arrangement)Object.assign(u,arrangement.uniforms);
  const shadowMaterial=new THREE.MeshBasicMaterial({side:THREE.DoubleSide});
  scene.overrideMaterial=shadowMaterial;
  for(const [centre,span,size,matrixKey,depthKey,dir] of [[V(-1,5,58),49,2048,'sunMatrix','shadowDepth',sunDir],
    [V(0,6,-64),104,2048,'coastMatrix','coastDepth',sunDir],
    [V(-1,4,44),59,2048,'ambientMatrix','ambientDepth',V(.23,.96,-.18).normalize()],
    [V(-1,4,44),59,1536,'sideMatrix','sideDepth',V(.49,.55,.61).normalize()]]){
    const c=new THREE.OrthographicCamera(-span,span,span,-span,1,355);
    c.layers.set(1);c.position.copy(centre).addScaledVector(dir,163);c.lookAt(centre);c.updateMatrixWorld();
    u[matrixKey].value.multiplyMatrices(c.projectionMatrix,c.matrixWorldInverse);
    const shadow=new THREE.WebGLRenderTarget(size,size);
    shadow.depthTexture=new THREE.DepthTexture(size,size,THREE.UnsignedIntType);u[depthKey].value=shadow.depthTexture;
    renderer.setRenderTarget(shadow);renderer.clear();renderer.render(scene,c);
  }
  renderer.setRenderTarget(null);scene.overrideMaterial=null;shadowMaterial.dispose();
  plane.geometry=foldPlane();plane.material=paint;plane.layers.enable(1);scene.add(plane);
  const pennants=new THREE.Mesh(buildPennants(),paint);pennants.layers.enable(1);scene.add(pennants);
  pennants.position.y=-pennantDrop(town);
  const rain=rainField(scene,u),flights=wingTraces(scene,full);
  const screenCamera=new THREE.Camera(),quad=new THREE.PlaneGeometry(2,2);
  function pass(fragment){
    const s=new THREE.Scene(),m=new THREE.ShaderMaterial({uniforms:u,defines:{...(full?{KAISEI_36:1}:{}),...(annotated?{KAISEI_42:1}:{})},vertexShader:fullVertex,fragmentShader:include(fragment),depthTest:false,depthWrite:false});
    const mesh=new THREE.Mesh(quad,m);mesh.frustumCulled=false;s.add(mesh);return s;
  }
  const sky=pass(atmos),plate=pass('uniform sampler2D backdrop;varying vec2 screenPoint;void main(){gl_FragColor=texture2D(backdrop,screenPoint*.5+.5);}'),finish=pass(grade);
  const titles=await lettering(renderer,timings.lines,w/h,scene,true,true,reprise,split,ensemble);
  const mirror=new THREE.PerspectiveCamera(),forward=V(),aim=V();
  mirror.layers.set(1);
  function view(c){u.eye.value=c.position;u.cameraBasis.value.setFromMatrix4(c.matrixWorld);}
  function captureReflection(y){
    const p=camera.position;mirror.position.set(p.x,2*y-p.y,p.z);
    camera.getWorldDirection(forward);forward.y*=-1;
    mirror.up.set(0,1,0).applyQuaternion(camera.quaternion);mirror.up.y*=-1;
    mirror.lookAt(aim.copy(mirror.position).add(forward));mirror.projectionMatrix.copy(camera.projectionMatrix);mirror.updateMatrixWorld();
    u.reflectionVP.value.multiplyMatrices(mirror.projectionMatrix,mirror.matrixWorldInverse);
    u.mirrorHeight.value=y;u.mirrorPass.value=1;u.hasReflection.value=0;u.reflectionMap.value=null;
    view(mirror);renderer.setRenderTarget(reflected);renderer.clear();renderer.render(sky,screenCamera);renderer.render(scene,mirror);
    u.mirrorPass.value=0;u.hasReflection.value=1;u.reflectionMap.value=reflected.texture;
  }
  const flowers=V(...flowerAt),bell=V(...bellAt);
  function draw(t,output=null){
    fly(plane,t);frameCamera(camera,t,plane);
    if(town)town.chimeCamera(camera,t);
    flights(t);plants.bell(t);titles.beforeScene(t,camera);
    u.clockTime.value=t;
    const cues=arrangement?.frame(t,u);
    if(!cues){
      const brightMemory=.20*ease(83.8,85.7,t)*(1-ease(88.7,90.32,t));
      u.clearSky.value=brightMemory+.16*ease(100.18,100.81,t)+.84*ease(101.10,101.48,t);
      u.shower.value=(.78+.15*Math.cos((t-68)*.23))*(1-.57*brightMemory)*(1-ease(99.8,101.24,t));
      u.wind.value=.49+.48*ease(95.8,101.6,t);
    }
    rain.visible=u.shower.value>.007;
    u.tanFov.value=Math.tan(THREE.MathUtils.degToRad(camera.fov/2));
    const macro=t>=80.55&&t<90.32;
    const focus=cues?(cues.focus??plane.position):macro?(t<84.61?flowers:bell):plane.position;
    const macroBell=town&&((t>=28.93&&t<41.91)||t>=80.55);
    if(macroBell&&cues?.focus)focus.copy(bell);
    u.focusDistance.value=aim.copy(focus).sub(camera.position).dot(camera.getWorldDirection(forward));
    u.focusStrength.value=cues?cues.strength:macro?.95:.72*ease(90.32,90.9,t)*(1-ease(95.9,98.,t));
    if(macroBell)u.focusStrength.value=1.23;
    if(annotated&&t<16.76){u.focusDistance.value=3.55+.5*ease(1.2,15.,t);u.focusStrength.value=.36;}
    captureReflection(camera.position.z>1.8?3.4:.01);
    view(camera);renderer.setRenderTarget(background);renderer.clear();renderer.render(sky,screenCamera);
    renderer.setRenderTarget(painting);renderer.clear();renderer.render(plate,screenCamera);renderer.render(scene,camera);
    renderer.setRenderTarget(output);renderer.clear();
    titles.frameWorld?.(t,w,h);
    renderer.render(finish,screenCamera);titles(t,arrangement?.uniforms);
  }
  return {draw,canvas:renderer.domElement,gpu};
}
