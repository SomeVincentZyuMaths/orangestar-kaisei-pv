import * as THREE from 'three';
import {fonts} from './lyric-fonts.js';
import {buildAirType} from './airtype.js';
import {createTracks,makePlane} from './tracks.js';
import {createVoices} from './voices.js';
import {ease} from './direction.js';

export function backdrop(scene){
  const u={presence:{value:0},columns:{value:0},daylight:{value:0},reveal:{value:0},fade:{value:0},layoutOffset:{value:0}};
  const mat=new THREE.ShaderMaterial({uniforms:u,transparent:true,depthWrite:false,depthTest:false,
    vertexShader:'varying vec2 p;void main(){p=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`varying vec2 p;uniform float presence,columns,daylight,reveal,fade,layoutOffset;
      void main(){
        vec2 q=vec2(p.x*1920.,(1.-p.y)*1080.-layoutOffset);
        float score=smoothstep(630.,676.,q.y);
        float paper=smoothstep(mix(548.,370.,presence),mix(663.,537.,presence),q.y);
        float a=mix(paper*mix(.74,.83,presence),1.,score);
        float outside=abs(p.x-.54);
        vec3 top=mix(vec3(.069,.139,.179),vec3(.075,.191,.214),daylight);
        vec3 bottom=mix(vec3(.042,.094,.128),vec3(.043,.124,.150),daylight);
        vec3 c=mix(top,bottom,smoothstep(655.,1062.,q.y));
        c+=vec3(.012,.019,.022)*(1.-smoothstep(.00,.75,outside));
        c+=vec3(.008,.010,.010)*exp(-abs(q.x-858.)/370.)*(1.-smoothstep(745.,1000.,q.y));
        float within=smoothstep(74.,82.,q.x)*(1.-smoothstep(1838.,1846.,q.x));
        float divider=(1.-smoothstep(.28,1.10,abs(q.y-665.)))*within;
        float col=(1.-smoothstep(.3,1.13,abs(q.x-1160.)))*smoothstep(466.,490.,q.y)*(1.-smoothstep(590.,618.,q.y))*columns;
        float base=(1.-smoothstep(.2,1.0,abs(q.y+layoutOffset-1061.)))*step(266.,q.x)*step(q.x,1840.);
        c=mix(c,vec3(.63,.73,.70),.26*divider+.26*col+.25*base);
        a*=1.-reveal*.27*(1.-score);
        gl_FragColor=vec4(c*fade,a);
      }`});
  makePlane(scene,mat,0,0,1920,1080,0);
  return (state,uniforms,hero,day,layoutOffset=0)=>{
    u.presence.value=state.presence;u.columns.value=state.columns;u.daylight.value=day;
    u.reveal.value=hero;u.fade.value=uniforms.filmFade.value;u.layoutOffset.value=layoutOffset;
  };
}
const overlays=new WeakMap();
let typefaces;
async function buildOverlay(renderer,lines){
  const scene=new THREE.Scene(),camera=new THREE.OrthographicCamera(-960,960,540,-540,.1,10);
  camera.position.z=3;
  const updateVoices=createVoices(scene,lines),updateTracks=await createTracks(scene),shade=backdrop(scene);
  return (t,uniforms)=>{
    const hero=ease(98.8,100.16,t)*(1-ease(103.2,105.0,t));
    const state=updateVoices(t),day=ease(100.5,101.8,t)*(1-.75*ease(175,184,t)*(1-ease(195,200,t)));
    state.presence=Math.max(state.presence,uniforms.reading.value);
    shade(state,uniforms,hero,day);updateTracks(t,uniforms);
    renderer.clearDepth();renderer.render(scene,camera);
  };
}

export async function lettering(renderer,lines,aspect,harbour,linearScene){
  await (typefaces??=fonts(true));
  if(!overlays.has(renderer))overlays.set(renderer,buildOverlay(renderer,lines));
  const overlay=await overlays.get(renderer),air=buildAirType(harbour,lines,aspect,linearScene);
  let width=renderer.domElement.width,height=renderer.domElement.height;
  function frame(t,uniforms){
    renderer.setViewport(0,0,width,height);
    overlay(t,uniforms);
  }
  frame.beforeScene=air;
  frame.frameWorld=(t,w,h)=>{
    width=w;height=h;
    const hero=ease(96.6,99.95,t)*(1-ease(103.2,106.2,t));
    const boat=ease(131.5,132.28,t)*(1-ease(146.60,147.8,t));
    const lighthouse=ease(224.6,225.45,t)*(1-ease(240.39,241.4,t));
    // Optical reframe of the original picture. Keep the high flying type and
    // its vanishing point in shot; leave headroom above the mast and lantern.
    const shift=.205-.075*hero-.09*boat-.105*lighthouse;
    renderer.setViewport(0,Math.round(h*shift),w,h);
  };
  return frame;
}
