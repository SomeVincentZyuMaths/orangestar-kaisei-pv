import * as THREE from 'three';
import {fonts} from './lyric-fonts.js';
import {buildAirType} from './airtype.js';
import {backdrop} from './score-layout.js';
import {createVoices} from './voices.js';
import {adaptiveScore,codaExit} from './adaptive-score.js';
import {ease} from './direction.js';

let typefaces;
const overlays=new WeakMap();
async function score(renderer,lines){
  const scene=new THREE.Scene(),camera=new THREE.OrthographicCamera(-960,960,540,-540,.1,10);
  camera.position.z=3;
  const root=new THREE.Group(),header=new THREE.Group();scene.add(root);root.add(header);
  const voices=createVoices(header,lines,'GPT-6.2-Astra in Codex'),shade=backdrop(root);
  const tracks=await adaptiveScore(root,header,lines);
  let offset=0;
  return {
    frameWorld(t,w,h){
      offset=tracks.place(t);header.position.y=-offset;
      const out=codaExit(t);root.visible=out<1;root.position.y=-718*out;
      const hero=ease(96.6,99.95,t)*(1-ease(103.2,106.2,t));
      const boat=ease(131.5,132.28,t)*(1-ease(146.60,147.8,t));
      const lighthouse=ease(224.6,225.45,t)*(1-ease(240.39,241.4,t));
      const crop=Math.max(0,.205-.075*hero-.09*boat-.105*lighthouse-offset/1700);
      renderer.setViewport(0,Math.round(h*crop*(1-out)*(1-out)),w,h);
    },
    draw(t,u){
      if(!root.visible)return;
      const state=voices(t);
      state.presence=Math.max(state.presence,u.reading.value);
      const hero=ease(98.8,100.16,t)*(1-ease(103.2,105.,t));
      const day=ease(100.5,101.8,t)*(1-.75*ease(175,184,t)*(1-ease(195,200,t)));
      shade(state,u,hero,day,offset);tracks.update(t,u);
      renderer.clearDepth();renderer.render(scene,camera);
    }
  };
}
export async function lettering(renderer,lines,aspect,harbour,linearScene){
  await (typefaces??=fonts(true));
  if(!overlays.has(renderer))overlays.set(renderer,score(renderer,lines));
  const overlay=await overlays.get(renderer),air=buildAirType(harbour,lines,aspect,linearScene,true);
  let width=renderer.domElement.width,height=renderer.domElement.height;
  const frame=(t,u)=>{renderer.setViewport(0,0,width,height);overlay.draw(t,u);};
  frame.beforeScene=air;
  frame.frameWorld=(t,w,h)=>{width=w;height=h;overlay.frameWorld(t,w,h);};
  return frame;
}
