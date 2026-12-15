import * as THREE from 'three';
import {buildHarbor,buildPennants,pennantDrop} from './harbor.js';
import {seeded} from './geometry.js';
import {fly,foldPlane,frameCamera,weather,openSky,ease,positionAt} from './direction.js';
import {lettering} from './lettering.js';

const q=new URLSearchParams(location.search), token=q.get('key')||'';
const endpoint=(path)=>path+(path.includes('?')?'&':'?')+'key='+encodeURIComponent(token);
async function post(path,body){
  for(let attempt=0;;attempt++){
    let response;
    try {response=await fetch(endpoint(path),{method:'POST',body});}
    catch(error){
      if(attempt>=5)throw error;
      await new Promise(resolve=>setTimeout(resolve,150*2**attempt));continue;
    }
    if(!response.ok)throw Error(await response.text());
    return response;
  }
}
const fail=e=>{const message=String(e?.stack||e?.message||e);console.error(message);document.title='Render error';if(token)fetch(endpoint('/failure'),{method:'POST',body:message});};
addEventListener('error',e=>fail(e.error||e.message));
addEventListener('unhandledrejection',e=>fail(e.reason));

async function harbourFilm(w,h,timings,sharedRenderer,includeBay=true) {
  const renderer=sharedRenderer??new THREE.WebGLRenderer({antialias:true,alpha:false,powerPreference:'high-performance',preserveDrawingBuffer:false});
  renderer.setPixelRatio(1);renderer.setSize(w,h,false);renderer.autoClear=false;
  renderer.outputColorSpace=THREE.SRGBColorSpace;
  document.querySelector('#screen').append(renderer.domElement);
  const gl=renderer.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info');
  const gpu=ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER);
  renderer.domElement.addEventListener('webglcontextlost',()=>fail('WebGL context lost'));
  renderer.debug.onShaderError=(gl,program,vs,fs)=>{throw Error([gl.getProgramInfoLog(program),gl.getShaderInfoLog(vs),gl.getShaderInfoLog(fs)].filter(Boolean).join('\n'));};
  const annotated=timings.version==='4.2',vocalScore=timings.version==='4.1'||annotated,ensemble=timings.version==='4.0'||vocalScore,terrace=timings.version==='3.8'||ensemble,reprise=timings.version==='3.7'||terrace,coastal=timings.version==='3.4', crossing=timings.version==='3.3'||coastal||reprise;
  const lighting=(crossing||timings.version.startsWith('3.2'))?
    (await import('./lighting.js')).createLighting(crossing?'3.2b2':timings.version,w,h):null;
  if(crossing)lighting.defines.KAISEI_33=1;
  if(coastal)lighting.defines.KAISEI_34=1;
  if(reprise)lighting.defines.KAISEI_37=1;
  if(terrace)lighting.defines.KAISEI_38=1;
  if(ensemble)lighting.defines.KAISEI_40=1;
  if(annotated)lighting.defines.KAISEI_42=1;
  const summer=timings.summerBay?await import('./channel.js'):null;
  if(summer)lighting.defines.SUMMER_BAY=1;
  const town=timings.town?await import('./town.js'):null;
  if(town)lighting.defines.KAISEI_TOWN=1;
  if(timings.rainTerrace)lighting.defines.RAIN_TERRACE=1;
  const files=['noise.glsl','paint.vert','paint.frag','sky.frag','finish.frag'];
  if(lighting)files.push('light.glsl');
  if(coastal)files.push('coastal-sky.glsl');
  const [noise,vert,frag,skyFrag,finishFrag,lightSource,coastalSky]=await Promise.all(files.map(async f=>{
    const prefix=reprise&&['paint.frag','sky.frag','finish.frag','light.glsl'].includes(f)?'./harbour33-':'./';
    const r=await fetch(prefix+f);if(!r.ok)throw Error(f);return r.text();
  }));
  let meter='';
  if(reprise){
    const response=await fetch('./spectrum.glsl');if(!response.ok)throw Error('Missing spectrum shader');
    meter=await response.text();
  }
  let terraceSource='',coastSource='',seaSource='',worldSource='',materials='';
  if(terrace){
    const modules=['terrace.glsl','coast.glsl','seawater.glsl'];
    if(ensemble)modules.push('world.glsl');
    if(annotated)modules.push('materials.glsl');
    [terraceSource,coastSource,seaSource,worldSource='',materials='']=await Promise.all(modules.map(async name=>{
      const r=await fetch('./'+name);if(!r.ok)throw Error('Missing '+name);return r.text();
    }));
  }
  if(summer){
    const response=await fetch('./channel.glsl');
    if(!response.ok)throw Error('Missing channel lighting');
    seaSource=(await response.text())+'\n'+seaSource;
  }
  if(timings.rainTerrace){
    const weather=await fetch('./squall.glsl');
    if(!weather.ok)throw Error('Missing terrace lighting');
    materials+='\n'+await weather.text();
  }
  const shader=s=>s.replace('#include <weather_noise>',noise).replace('#include <harbour_light>',(lightSource??'')+'\n'+materials)
    .replace('#include <water_spectrum>',meter).replace('#include <terrace_materials>',terraceSource)
    .replace('#include <coast_materials>',coastSource).replace('#include <bay_water>',seaSource)
    .replace('#include <ensemble_world>',worldSource);
  const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(50,w/h,.075,430);
  const span=lighting?63:47,shadowCamera=new THREE.OrthographicCamera(-span,span,span,-span,1,lighting?191:155);
  const sunDir=lighting?.sunDir??new THREE.Vector3(-.60,.83,.52).normalize(),subject=new THREE.Vector3(0,2,-4);
  shadowCamera.position.copy(subject).addScaledVector(sunDir,lighting?96:82);shadowCamera.lookAt(subject);shadowCamera.updateMatrixWorld();
  const sunMatrix=new THREE.Matrix4().multiplyMatrices(shadowCamera.projectionMatrix,shadowCamera.matrixWorldInverse);
  const depth=new THREE.WebGLRenderTarget(2048,2048);
  depth.depthTexture=new THREE.DepthTexture(2048,2048,THREE.UnsignedIntType);
  const painting=new THREE.WebGLRenderTarget(w,h,{samples:4,depthBuffer:true,type:lighting?THREE.HalfFloatType:THREE.UnsignedByteType});
  if(lighting?.defines.CEL===0)painting.depthTexture=new THREE.DepthTexture(w,h,THREE.UnsignedIntType);
  const u={clockTime:{value:0},day:{value:0},night:{value:0},shower:{value:1},wind:{value:0},eye:{value:camera.position},
    sunDir:{value:sunDir},sunMatrix:{value:sunMatrix},shadowDepth:{value:depth.depthTexture},aspectRatio:{value:w/h},
    tanFov:{value:1},cameraBasis:{value:new THREE.Matrix3()},openLight:{value:0},fade:{value:0},resolution:{value:new THREE.Vector2(w,h)},
    planeAt:{value:new THREE.Vector3()},sceneColor:{value:painting.texture},sceneDepth:{value:painting.depthTexture},...lighting?.uniforms};
  const paint=new THREE.ShaderMaterial({uniforms:u,defines:lighting?.defines??{},vertexShader:vert,fragmentShader:shader(frag),side:THREE.DoubleSide});
  const loader=new THREE.TextureLoader();
  let memories;
  if(coastal){
    const [clouds,materials,elevations,stage]=await Promise.all([loader.loadAsync('/cloudbank.webp'),
      loader.loadAsync('/surfaces.webp'),loader.loadAsync('/elevations.webp'),import('./memory.js')]);
    clouds.anisotropy=8; materials.anisotropy=8; elevations.anisotropy=8;
    u.paintedClouds={value:clouds};u.materialSamples={value:materials};u.elevations={value:elevations};
    memories=await stage.buildMemories(scene,loader);
  }
  const bench=annotated?(await import('./bench.js')).carveBench:null;
  const terrain=town?town.harbour():coastal?(await import('./shore.js')).buildWaterfront():buildHarbor(Boolean(lighting),crossing,bench,summer?.headlands);
  const harbor=new THREE.Mesh(terrain,paint);scene.add(harbor);
  const animateTown=town?.dress(scene,paint);
  if(town)Object.assign(u,{walking:{value:0},motionTime:{value:0}});
  let arrangement,offshore,overlook,porchLight,bay,bayLight;
  const terraceArt=terrace?await import('./terrace.js'):null;
  const edition=terrace?await import('./direction.js'):null;
  if(reprise){
    const {buildOverlook,overlookAt,overlookYaw}=await import('./overlook.js');
    offshore=summer?new THREE.Group():new THREE.Mesh((await import('./shore.js')).buildOffshore(),paint);
    overlook=new THREE.Mesh(buildOverlook(terraceArt?.detailOverlook,terraceArt?.innerFronds,terraceArt,town),paint);
    for(const mesh of [offshore,overlook]){mesh.layers.enable(1);scene.add(mesh);}
    arrangement=await (await import('./score-scene.js')).scoreScene(null,timings.lines,160,!vocalScore);
    Object.assign(u,arrangement.uniforms,{clearSky:{value:0},overlookCentre:{value:new THREE.Vector3(...overlookAt)},overlookYaw:{value:overlookYaw}});
    if(terrace){u.terraceView={value:0};u.waterView={value:0};}
  }
  const shadowMat=new THREE.MeshBasicMaterial({side:THREE.DoubleSide});
  scene.overrideMaterial=shadowMat;renderer.setRenderTarget(depth);renderer.clear();renderer.render(scene,shadowCamera);
  if(terrace)porchLight=terraceArt.terraceShadow(renderer,scene);
  if(terrace&&(includeBay||summer)){
    bay=(await import('./coast.js')).createBay(paint,Boolean(summer));
    if(summer)summer.fitOut(bay,paint,town?.jetEntry);
    scene.add(bay.group);harbor.visible=offshore.visible=overlook.visible=false;
    const sun=new THREE.Vector3(-.25,.267,-.94).normalize(),focus=new THREE.Vector3(11,3,-99);
    const extent=summer?80:45, pixels=summer && h>500 ? 4096 : 2048;
    if(summer){
      focus.set(0,4,-66);
      harbor.visible=true;
    }
    const lens=new THREE.OrthographicCamera(-extent,extent,extent,-extent,1,summer?284:193);
    lens.position.copy(focus).addScaledVector(sun,summer?142:93);lens.lookAt(focus);lens.updateMatrixWorld();
    const target=new THREE.WebGLRenderTarget(pixels,pixels);
    target.depthTexture=new THREE.DepthTexture(pixels,pixels,THREE.UnsignedIntType);
    renderer.setRenderTarget(target);renderer.clear();renderer.render(scene,lens);
    bayLight={sun,matrix:new THREE.Matrix4().multiplyMatrices(lens.projectionMatrix,lens.matrixWorldInverse),depth:target.depthTexture};
    bay.group.visible=false;harbor.visible=offshore.visible=overlook.visible=true;
  }
  renderer.setRenderTarget(null);scene.overrideMaterial=null;shadowMat.dispose();
  const plane=new THREE.Mesh(foldPlane(),paint),flags=new THREE.Mesh(buildPennants(),paint);scene.add(plane,flags);
  // Displace the whole mesh after the vertex shader has animated local fabric.
  flags.position.y=-pennantDrop(town);
  if(annotated)u.sheetInverse={value:new THREE.Matrix4()};
  const garden=coastal?await (await import('./garden.js')).buildGarden(scene,loader,u.clockTime):null;
  if(lighting)for(const mesh of [harbor,plane,flags])mesh.layers.enable(1);
  u.planeAt.value=plane.position;
  const passVert='varying vec2 screenPoint;void main(){screenPoint=position.xy;gl_Position=vec4(position.xy,0.,1.);}';
  const screenGeometry=new THREE.PlaneGeometry(2,2),screenCam=new THREE.Camera();
  function screen(fragment,transparent,defines={}) {
    const s=new THREE.Scene(),m=new THREE.ShaderMaterial({vertexShader:passVert,fragmentShader:shader(fragment),uniforms:u,depthTest:false,depthWrite:false,transparent,defines});
    const quad=new THREE.Mesh(screenGeometry,m);quad.frustumCulled=false;s.add(quad);return s;
  }
  const skySource=coastal?skyFrag.replace('#include <harbour_light>','#include <harbour_light>\n'+coastalSky):skyFrag;
  const sky=screen(skySource,false,lighting?.defines),finish=screen(finishFrag,false,lighting?.defines??(timings.version==='3.1'?{FLIGHT_EDITION:1}:{}));
  const letters=new THREE.Group();
  scene.add(letters);
  const inkLayer=await lettering(renderer,timings.lines,w/h,letters,Boolean(lighting),coastal||reprise,reprise,terrace,ensemble,timings.visualCredit,Boolean(summer));
  const tracePoint=new THREE.Vector3(),tracePose=crossing?new THREE.Object3D():null,segments=36;
  const strokes=[[-1,0xf2aeb9],[1,0xf9db97]].map(([side,tint])=>{
    const geo=new THREE.BufferGeometry(),points=new Float32Array((segments+1)*6),idx=[];
    for(let i=0;i<segments;i++){const j=i*2;idx.push(j,j+1,j+2,j+1,j+3,j+2);}
    geo.setIndex(idx);geo.setAttribute('position',new THREE.BufferAttribute(points,3).setUsage(THREE.DynamicDrawUsage));
    const mat=new THREE.MeshBasicMaterial({color:tint,side:THREE.DoubleSide,transparent:true,opacity:0,depthWrite:false});
    const mesh=new THREE.Mesh(geo,mat);mesh.frustumCulled=false;scene.add(mesh);
    return {mesh,points,side};
  });
  function updateTraces(t){
    const amount=ease(101.16,101.52,t)*(1-ease(104.9,106.2,t))+
      .74*ease(205.52,206.1,t)*(1-ease(209.8,211.,t));
    for(const {mesh,points,side} of strokes){
      mesh.visible=amount>.003;if(!mesh.visible)continue;
      mesh.material.opacity=amount*(crossing?.29:.78);
      for(let i=0;i<=segments;i++){
        const q=i/segments;
        if(crossing){
          fly(tracePose,t-q*.34);
          tracePoint.set(side*1.025,.205,.81).multiplyScalar(tracePose.scale.x).applyQuaternion(tracePose.quaternion).add(tracePose.position);
          tracePoint.y+=q*.075;
        }else{
          positionAt(t-.10-q*.86,tracePoint);
          tracePoint.x+=side*(.65+.09*Math.sin(q*5+t));
          tracePoint.y+=.075+.14*q;
        }
        const {x,y,z}=tracePoint;
        const width=(crossing?.024:.052)*Math.sin(Math.PI*q)**.73;
        points.set([x-width,y-width*.48,z,x+width,y+width*.48,z],i*6);
      }
      mesh.geometry.attributes.position.needsUpdate=true;
    }
  }
  // Rain occupies the open court in world space. The arcade ceiling shelters the camera.
  const random=seeded(318),drops=620,positions=new Float32Array(drops*6),seeds=[];
  for(let i=0;i<drops;i++)seeds.push([random()*44-22,random()*17,random()*55-37,random()]);
  const rainGeo=new THREE.BufferGeometry();
  rainGeo.setAttribute('position',new THREE.BufferAttribute(positions,3).setUsage(THREE.DynamicDrawUsage));
  const rainMat=new THREE.LineBasicMaterial({color:0xd2e1e6,transparent:true,opacity:.31,depthWrite:false});
  const rain=new THREE.LineSegments(rainGeo,rainMat);rain.frustumCulled=false;scene.add(rain);
  function drawHarbour(view,target) {
    u.eye.value=view.position;u.cameraBasis.value.setFromMatrix4(view.matrixWorld);
    renderer.setRenderTarget(target);renderer.clear();
    renderer.render(sky,screenCam);renderer.render(scene,view);
  }
  function draw(t,output=null,view=null){
    const state=view?.weather??weather(t);
    const motion=view?.time??t;
    animateTown?.(motion,view);
    if(town){
      u.walking.value=view?1:0;
      u.motionTime.value=motion;
    }
    letters.visible=!view;
    fly(plane,view?261.9:t);
    if(view){
      camera.position.copy(view.position);
      camera.rotation.set(view.pitch,-view.yaw,0,'YXZ');
      camera.fov=view.fov;
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
    }else{
      frameCamera(camera,t,plane);
      town?.clearBunting(camera,plane,t);
      if(summer&&(!timings.cleanScene||town))summer.frameFlight(camera,plane,t);
    }
    updateTraces(view?0:t);
    if(annotated){plane.updateMatrixWorld();u.sheetInverse.value.copy(plane.matrixWorld).invert();}
    const porch=view?view.porch:edition?.terraceShot(t),closeup=!view&&edition?.waterShot(t);
    const water=view?view.water:closeup||(summer&&!porch&&t>=101.17&&t<240.39);
    if(terrace){
      const light=porch?porchLight:water?bayLight:null;
      u.terraceView.value=porch?1:0;u.waterView.value=water?1:0;
      u.sunDir.value=light?.sun??sunDir;
      u.sunMatrix.value=light?.matrix??sunMatrix;
      u.shadowDepth.value=light?.depth??depth.depthTexture;
      harbor.visible=flags.visible=offshore.visible=Boolean(view)||(!porch&&!closeup);
      overlook.visible=!closeup;
      if(bay){
        bay.group.visible=Boolean(view)||water;
        if(bay.group.visible){
          bay.afloat(motion);
          if(view)for(const bird of bay.birds)bird.visible=false;
        }
      }
    }
    const memory=memories?.(t);
    if(coastal)harbor.visible=plane.visible=flags.visible=garden.visible=!memory;
    if(!view)inkLayer.beforeScene?.(t,camera,summer?.typeLift(t));
    arrangement?.frame(t,u);
    for(const k of ['day','night','shower','wind'])u[k].value=state[k];
    if(view){
      u.clearSky.value=state.day;
      u.twilight.value=state.night;
      u.filmFade.value=1;
    }
    u.clockTime.value=t;
    u.tanFov.value=Math.tan(THREE.MathUtils.degToRad(camera.fov*.5));
    u.openLight.value=ease(openSky-.13,openSky+.04,t)*(1-ease(openSky+.04,openSky+.65,t));
    u.fade.value=1-ease(0,1.35,t)+ease(262.15,264.27,t);
    rain.visible=state.shower>.006 && memory!=='wet' && memory!=='bell';
    if(rain.visible){
      if(view){
        rain.position.copy(camera.position);
        rain.position.y-=3.7;
      }else if(porch||(reprise && t<56.15)){
        rain.position.copy(u.overlookCentre.value);rain.position.y-=2.5;
      }else rain.position.set(0,0,0);
      if(terrace)rain.rotation.y=porch?u.overlookYaw.value:0;
      rainMat.opacity=(memory ? .17 : .38)*state.shower;
      if(porch && timings.rainTerrace)rainMat.opacity*=.72;
      for(let i=0;i<drops;i++){
        const [x0,y0,z,v]=seeds[i],height=((y0-motion*(9+v*3))%17+17)%17;
        const x=x0+height*.13,y=height+1.3;
        const rainZ=porch?-.45-(z+37)*.72:z;
        const a=i*6;positions[a]=x;positions[a+1]=y;positions[a+2]=rainZ;
        positions[a+3]=x+.035;positions[a+4]=y+.23+.09*v;positions[a+5]=rainZ;
      }
      rainGeo.attributes.position.needsUpdate=true;
    }
    if(!memory)lighting?.reflect(camera,drawHarbour,water?0:porch&&t<140?u.overlookCentre.value.y:undefined);
    drawHarbour(camera,painting);
    renderer.setRenderTarget(output);renderer.clear();
    if(!view)inkLayer.frameWorld?.(t,w,h);
    renderer.render(finish,screenCam);
    if(!view)inkLayer(t,arrangement?.uniforms);
  }
  return {draw,canvas:renderer.domElement,gpu};
}

export async function film(w,h,timings,job){
  if(timings.version==='3.5'||timings.version==='3.6')return (await import('./film.js')).makeFilm(w,h,timings);
  if(!['3.7','3.8','4.0','4.1','4.2'].includes(timings.version))return harbourFilm(w,h,timings);
  const {arcadeCut,terraceIntro}=await import('./direction.js');
  // A reel wholly inside one set allocates only that set. At the cut both
  // rigs render to the same canvas. Interactive seeking uses both sets.
  const first=job.stills?Math.min(...job.stills):job.first/job.fps;
  const last=job.stills?Math.max(...job.stills):(job.first+job.count-1)/job.fps;
  const renderer=new THREE.WebGLRenderer({antialias:true,alpha:false,powerPreference:'high-performance'});
  const [terraceIn,terraceOut]=terraceIntro;
  const needVillage=first<terraceIn||(first<arcadeCut&&last>=terraceOut);
  const needHarbour=last>=arcadeCut||(last>=terraceIn&&first<terraceOut);
  const village=needVillage||!token?await (await import('./film.js')).makeFilm(w,h,timings,renderer):null;
  const includeBay=!token||(first<146.8&&last>=132.28)||(first<240.39&&last>=225.45);
  // Reflection-heavy shots can render at their own resolution in the web player.
  const harbourHeight=job.harbourHeight??h;
  const harbour=needHarbour||!token?await harbourFilm(Math.round(w*harbourHeight/h),harbourHeight,timings,renderer,includeBay):null;
  if(harbourHeight!==h)renderer.setSize(w,h,false);
  const isHarbour=t=>t>=arcadeCut||(t>=terraceIn&&t<terraceOut);
  return {renderer,canvas:renderer.domElement,gpu:(village??harbour).gpu,isHarbour,
    draw(t,output,view){(view||isHarbour(t)?harbour:village).draw(t,output,view);}};
}

async function record(canvas,draw,job) {
  const {first,count,fps}=job;
  let parts=[];
  // Video time follows the score's frame number, independently of browser/encoder load.
  await post('/begin');
  for(let i=0;i<count;i++){
    draw((first+i)/fps);
    const blob=await new Promise(r=>canvas.toBlob(r,'image/jpeg',.96));
    if(!blob)throw Error('Frame capture failed');
    parts.push(new Uint8Array(await blob.arrayBuffer()));
    if(parts.length===12||i+1===count){
      const batch=new Uint8Array(parts.reduce((n,p)=>n+p.byteLength,0));
      let offset=0;for(const part of parts){batch.set(part,offset);offset+=part.byteLength;}
      await post('/packet?from='+(i+1-parts.length)+'&frames='+(i+1),batch);
      parts=[];
    }
  }
  await post('/complete');
}

async function main(){
  const [job,timing]=await Promise.all([fetch(endpoint('/job')).then(r=>r.json()),fetch('/timing.json').then(r=>r.json())]);
  if(job.printScore)document.body.id='v5';
  const world=await film(job.width,job.height,timing,job);
  const {canvas,gpu}=world;
  const print=job.printScore?await import('./print.js'):null;
  const draw=print?await print.composite(world,timing):world.draw;
  if(!token){
    document.documentElement.dataset.edition=timing.version;
    const audio=document.querySelector('audio');audio.src='/audio.mp3';audio.hidden=false;
    if(['3.4','3.5','3.6','3.7','3.8','4.0','4.1','4.2'].includes(timing.version)){
      audio.addEventListener('loadedmetadata',()=>{audio.currentTime=job.first/job.fps;});
      audio.addEventListener('timeupdate',()=>{if(audio.currentTime>=(job.first+job.count)/job.fps)audio.currentTime=job.first/job.fps;});
    }
    const loop=()=>{draw(!audio.readyState && ['3.5','3.6','3.7','3.8','4.0','4.1','4.2'].includes(timing.version) ? job.first/job.fps : audio.currentTime);requestAnimationFrame(loop);};loop();return;
  }
  await post('/ready',gpu);
  if(job.stills){
    for(let i=0;i<job.stills.length;i++){
      draw(job.stills[i]);const png=await new Promise(r=>canvas.toBlob(r,'image/png'));
      if(!png)throw Error('Still capture failed');await post('/still?i='+i,png);
    }
    await post('/complete');return;
  }
  if(print)await print.recordFrames(world.renderer,draw,job,post);
  else await record(canvas,draw,job);
}
if(!document.querySelector('#v5'))main().catch(fail);
