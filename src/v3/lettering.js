import * as THREE from 'three';
import {ease,goodbye,openSky,length} from './direction.js';

// Typeset once, then animate the ink strips themselves in the orthographic Three.js pass.
export async function lettering(renderer,lines,aspect) {
  const face=new FontFace('KaiseiMincho','url(/font.ttf)');
  await face.load();document.fonts.add(face);
  const scene=new THREE.Scene(), cam=new THREE.OrthographicCamera(-960,960,960/aspect,-960/aspect,.1,10);
  cam.position.z=3;
  const sheets=new Map(),pool=[];
  function sheet(text,size,spacing,latin=false,dark=false){
    const key=[text,size,spacing,latin,dark].join('|');
    if(sheets.has(key))return sheets.get(key);
    const c=document.createElement('canvas'),ctx=c.getContext('2d');
    const font=(latin?'italic ':'')+size+'px '+(latin?'Georgia, serif':'KaiseiMincho, serif');
    ctx.font=font;
    const letters=Array.from(text),adv=letters.map(c=>ctx.measureText(c).width);
    c.width=Math.ceil(adv.reduce((a,b)=>a+b,0)+Math.max(0,letters.length-1)*spacing+56);c.height=Math.ceil(size*1.75+30);
    ctx.font=font;ctx.textBaseline='alphabetic';ctx.lineJoin='round';
    const base=c.height*.5+size*.34;
    ctx.fillStyle=dark?'#254d63':'#fffcf0';
    ctx.shadowColor=dark?'rgba(255,248,224,.72)':'rgba(20,50,68,.85)';
    ctx.shadowBlur=dark?3.0:5.0;ctx.shadowOffsetY=dark?1:2;
    ctx.strokeStyle=dark?'rgba(248,244,223,.30)':'rgba(24,49,65,.84)';ctx.lineWidth=dark?.75:2.45;
    let x=28;
    for(let i=0;i<letters.length;i++){ctx.strokeText(letters[i],x,base);ctx.fillText(letters[i],x,base);x+=adv[i]+spacing;}
    const tex=new THREE.CanvasTexture(c);tex.colorSpace=THREE.SRGBColorSpace;
    tex.minFilter=THREE.LinearFilter;tex.generateMipmaps=false;
    const item={tex,w:c.width,h:c.height};sheets.set(key,item);return item;
  }
  function put(i,text,x,y,size,spacing,alpha,scale=1,latin=false,dark=false,angle=0){
    if(alpha<=.002)return;
    let tile=pool[i];
    if(!tile){tile=new THREE.Sprite(new THREE.SpriteMaterial({transparent:true,depthTest:false,depthWrite:false,toneMapped:false}));tile.renderOrder=i;scene.add(tile);pool[i]=tile;}
    const s=sheet(text,size,spacing,latin,dark);
    tile.visible=true;tile.material.map=s.tex;tile.material.opacity=alpha;tile.material.rotation=angle;
    tile.scale.set(s.w*scale,s.h*scale,1);tile.position.set(x,y,0);
  }
  const hh=960/aspect;
  function timeLine(t){
    let i=lines.length-1;while(i>=0&&t<lines[i].t0)i--;
    if(i<0)return;
    const line=lines[i],end=Math.min(line.t1+.28,lines[i+1]?.t0??length);
    if(t>=end || Math.abs(line.t0-goodbye)<.02)return;
    const a=ease(line.t0-.01,line.t0+.17,t)*(1-ease(end-.18,end,t));
    put(0,line.ja,0,-hh*.735-5*(1-a),45,3.0,a,.98,false,false);
  }
  return t=>{
    for(const tile of pool)if(tile)tile.visible=false;
    if((t>=8.0&&t<20.7)||(t>=251.5&&t<263.2)){
      const opening=t<21,s=opening?8.0:251.5,e=opening?20.7:263.2;
      const a=ease(s,s+1.1,t)*(1-ease(e-1.15,e,t)),x=opening?500:495,y=opening?hh*.36:hh*.61;
      put(1,'快 晴',x,y+14*(1-a),112,9,a,1,false,opening===false);
      put(2,'Orangestar  feat. 初音ミク',x,y-85,24,2.8,a*.97,1,false,opening===false);
    }
    timeLine(t);
    if(t>=goodbye && t<103.40){
      const onsets=[goodbye,100.492,100.813,openSky],word=Array.from('さよなら');
      const out=1-ease(103.07,103.38,t),spread=ease(openSky,101.91,t);
      for(let i=0;i<4;i++){
        const a=ease(onsets[i]-.012,onsets[i]+.12,t)*out;
        const x=-34+(i-1.5)*(87+10*spread);
        const y=hh*.41+(i-1.5)*4+9*(1-a)+14*spread;
        put(3+i,word[i],x,y,83,0,a*(1-spread),.98+.055*spread,false,false);
        put(9+i,word[i],x,y,83,0,a*spread,.98+.055*spread,false,true);
      }
      const a=ease(101.97,102.43,t)*out;
      put(8,'I love you',-26,hh*.41-63,39,2.4,a,.98,true,true);
    }
    renderer.clearDepth();renderer.render(scene,cam);
  };
}
