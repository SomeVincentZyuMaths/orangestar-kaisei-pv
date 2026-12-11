import * as THREE from 'three';
import {readArrangement} from './score-scene.js';

export const chart = {left:266,right:1840,top:679,height:305,span:6.65,play:.385};
const pageSeconds=8, pageWidth=1888, pad=8;
const tempo=172, beatLength=60/tempo;
// Kick, snare and guitar transients share this clock. Beat one of the first
// complete bar follows the opening pickup; the first chorus lands on 101.187 s.
const firstDownbeat=.024+2*beatLength;
export const pitchY=m=>85-(m-54)*2.52;
const guitarY=p=>143-p*41, bassY=p=>192-p*41;
const drums=[215,246,277];
export const hues=['#98edcf','#f0bf84','#a3c5f2','#eaa186','#efd58d','#accfd9'];
const clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v));

export function canvasTexture(canvas){
  const map=new THREE.CanvasTexture(canvas);
  map.colorSpace=THREE.SRGBColorSpace;
  map.generateMipmaps=false;
  map.minFilter=map.magFilter=THREE.LinearFilter;
  return map;
}
export function makePlane(scene,material,x,y,width,height,order){
  const mesh=new THREE.Mesh(new THREE.PlaneGeometry(width,height),material);
  mesh.position.set(x+width/2-960,540-y-height/2,0);
  mesh.renderOrder=order;mesh.frustumCulled=false;scene.add(mesh);
  return mesh;
}
function canvasOf(w,h){const c=document.createElement('canvas');c.width=w;c.height=h;return c;}

async function performanceData(){
  const response=await fetch('/performance.bin');
  if(!response.ok)throw Error('Missing album vocal and drum analysis');
  const buffer=await response.arrayBuffer(),d=new DataView(buffer);
  if(buffer.byteLength<12||d.getUint32(0)!==0x4b504631||d.getUint16(4,true)!==100||d.getUint16(6,true)!==6)
    throw Error('Invalid performance score');
  const frames=d.getUint32(8,true);
  if(frames*6+12!==buffer.byteLength||frames<26400)throw Error('Truncated performance score');
  const data=new Uint8Array(buffer,12);
  return {frames,hz:100,pitch:i=>(data[i*6]+256*data[i*6+1])/256,
    confidence:i=>data[i*6+2]/255,hit:(i,k)=>data[i*6+3+k]/255};
}

function engravePage(page,music,perf){
  const c=canvasOf(pageWidth+2*pad,chart.height),g=c.getContext('2d');
  const start=page*pageSeconds, px=pageWidth/pageSeconds;
  const x=t=>pad+(t-start)*px;
  g.lineCap='round';g.lineJoin='round';
  const bounds=(hz,frames)=>[Math.max(0,Math.floor((start-.1)*hz)),Math.min(frames-1,Math.ceil((start+pageSeconds+.1)*hz))];
  const [v0,v1]=bounds(perf.hz,perf.frames);
  // Never join consonants across a rest; give genuine octave changes a pen lift.
  for(const [lineWidth,colour] of [[7,'rgba(117,235,196,.16)'],[2.9,hues[0]]]){
    g.beginPath();let previous=0;
    for(let i=v0;i<=v1;i++){
      const m=perf.pitch(i);
      if(m&&perf.confidence(i)>.32){
        const xx=x(i/perf.hz),yy=pitchY(m);
        if(previous&&Math.abs(previous-m)<5.5)g.lineTo(xx,yy);else g.moveTo(xx,yy);
      }
      previous=m;
    }
    g.strokeStyle=colour;g.lineWidth=lineWidth;g.stroke();
  }

  const [i0,i1]=bounds(music.hz,music.frames);
  const get=(i,k)=>music.data[i*12+k]/255;
  for(const [channel,colour,position] of [[0,hues[1],guitarY],[4,hues[2],bassY]]){
    for(let i=i0+1;i<=i1;i++){
      const strength=clamp((get(i,channel+1)-.12)/.73);
      if(strength<.04||get(i-1,channel+1)<.13)continue;
      const xx=x(i/music.hz),y=position(get(i,channel)),priorY=position(get(i-1,channel)),oldX=xx-px/music.hz;
      g.strokeStyle=g.fillStyle=colour;
      g.globalAlpha=.11*strength;
      g.beginPath();g.moveTo(oldX,priorY);g.lineTo(xx,y);g.lineTo(xx,y+2+5*strength);
      g.lineTo(oldX,priorY+2+5*strength);g.fill();
      g.globalAlpha=(.50+.47*strength)*(Math.abs(y-priorY)>4?.65:1);
      g.lineWidth=1.4+1.55*strength;
      g.beginPath();g.moveTo(oldX,priorY);g.lineTo(xx,y);g.stroke();
      const attack=get(i,channel+2);
      if(attack>.20&&attack-get(i-1,channel+2)>.07){
        g.globalAlpha=.88;g.beginPath();g.ellipse(xx,y,1.6+2.0*attack,1.4+1.7*attack,-.25,0,Math.PI*2);g.fill();
      }
    }
  }
  for(let i=v0;i<=v1;i++){
    const xx=x(i/perf.hz);
    for(let k=0;k<3;k++){
      const a=perf.hit(i,k);if(!a)continue;
      const y=drums[k],r=2.25+2.8*a;
      g.strokeStyle=g.fillStyle=hues[3+k];g.lineWidth=1.4+.8*a;
      g.globalAlpha=.21+.20*a;
      g.beginPath();g.moveTo(xx,y);g.lineTo(xx+3+9*a,y);g.stroke();
      g.globalAlpha=.55+.44*a;
      g.beginPath();
      if(k===0){g.ellipse(xx,y,r+.6,r*.83,-.20,0,Math.PI*2);g.fill();}
      else if(k===1){g.moveTo(xx-r,y);g.lineTo(xx,y-r);g.lineTo(xx+r,y);g.lineTo(xx,y+r);g.closePath();g.stroke();}
      else{g.moveTo(xx-r*.82,y-r*.72);g.lineTo(xx+r*.82,y+r*.72);
        g.moveTo(xx-r*.82,y+r*.72);g.lineTo(xx+r*.82,y-r*.72);g.stroke();}
    }
  }
  return canvasTexture(c);
}

const vertex='varying vec2 p;void main(){p=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
function shader(fragment,uniforms){
  return new THREE.ShaderMaterial({vertexShader:vertex,fragmentShader:fragment,uniforms,
    transparent:true,depthTest:false,depthWrite:false,toneMapped:false});
}
const param=value=>({value});
export function engravings(scene,music,perf,mount){
  const u={first:param(null),second:param(null),offset:param(0),t:param(0),ink:param(1),
    beatLength:param(beatLength),firstDownbeat:param(firstDownbeat),
    vocal:param(new THREE.Vector2()),strings:param(new THREE.Vector4()),hits:param(new THREE.Vector3())};
  const fragment=`varying vec2 p;
    uniform sampler2D first,second;uniform float offset,t,ink,beatLength,firstDownbeat;uniform vec2 vocal;uniform vec4 strings;uniform vec3 hits;
    float rule(float d,float radius){return 1.-smoothstep(radius-.45,radius+.65,abs(d));}
    float lamp(vec2 q,vec2 at,float size){return 1.-smoothstep(size-.6,size+.7,distance(q,at));}
    void main(){
      vec2 q=vec2(p.x*1574.,(1.-p.y)*305.);
      float song=t+(p.x-.385)*6.65;
      float beat=(song-firstDownbeat)/beatLength,beatPx=1574./6.65*beatLength;
      float stepD=abs(fract(beat+.5)-.5)*beatPx,barD=abs(fract(beat*.25+.5)-.5)*4.*beatPx;
      float clipEdges=smoothstep(0.,13.,q.x)*(1.-smoothstep(1554.,1574.,q.x));
      float grid=rule(stepD,.59)*.070+rule(barD,.77)*.080;
      // The three octave references and separate bases for each instrumental lane.
      float oct=min(min(abs(q.y-69.88),abs(q.y-39.64)),abs(q.y-9.40));
      grid+=rule(oct,.60)*.11;
      float lines=min(min(abs(q.y-122.),abs(q.y-172.)),min(abs(q.y-215.),min(abs(q.y-246.),abs(q.y-277.))));
      grid+=rule(lines,.59)*.16;
      float pos=offset+p.x*6.65;
      float xx=(8.+fract(pos/8.)*1888.)/1904.;
      vec4 mark=pos<8.?texture2D(first,vec2(xx,p.y)):texture2D(second,vec2(xx,p.y));
      // Canvas textures use sRGB storage; sample back to display values for the overlay.
      mark.rgb=mix(mark.rgb*12.92,1.055*pow(max(mark.rgb,vec3(0.)),vec3(1./2.4))-.055,step(vec3(.0031308),mark.rgb));
      float before=1.-smoothstep(.38,.425,p.x);
      float alpha=grid;
      vec3 premul=vec3(.62,.75,.76)*grid;
      float a=mark.a*(.64+.35*before);
      premul=premul*(1.-a)+mark.rgb*a;alpha=alpha*(1.-a)+a;
      float cursorX=.385*1574.,dx=abs(q.x-cursorX);
      float stem=rule(dx,.8)*.50+.055*exp(-dx/8.);
      premul=premul*(1.-stem)+vec3(.93,.87,.68)*stem;alpha=alpha*(1.-stem)+stem;
      float den=0.;vec3 colour=vec3(0.);
      float m=lamp(q,vec2(cursorX,vocal.x),4.5)*vocal.y;
      den+=m;colour+=m*vec3(.75,1.,.88);
      m=lamp(q,vec2(cursorX,strings.x),3.4)*strings.y;den+=m;colour+=m*vec3(1.,.80,.53);
      m=lamp(q,vec2(cursorX,strings.z),3.4)*strings.w;den+=m;colour+=m*vec3(.72,.85,1.);
      for(int i=0;i<3;i++){
        float h=hits[i],y=215.+float(i)*31.;
        m=lamp(q,vec2(cursorX,y),2.+4.4*h)*h;den+=m;colour+=m*vec3(1.,.93,.81);
      }
      float bright=min(den,1.);
      premul=premul*(1.-bright)+colour/max(den,.0001)*bright;alpha=alpha*(1.-bright)+bright;
      gl_FragColor=vec4(premul/max(.001,alpha),clamp(alpha,0.,1.)*clipEdges*ink);
    }`;
  const material=shader(fragment,u);
  if(mount)mount(material);
  else makePlane(scene,material,chart.left,chart.top,chart.right-chart.left,chart.height,2);
  const blank=canvasTexture(canvasOf(2,2)),cache=new Map();
  function pageAt(n){
    if(n<0||n*pageSeconds>=perf.frames/perf.hz)return blank;
    if(!cache.has(n))cache.set(n,engravePage(n,music,perf));
    return cache.get(n);
  }
  return (t,uniforms)=>{
    const start=t-chart.play*chart.span,n=Math.floor(start/pageSeconds);
    for(const [key,map] of cache)if(Math.abs(key-n)>2){map.dispose();cache.delete(key);}
    u.first.value=pageAt(n);u.second.value=pageAt(n+1);u.offset.value=start-n*pageSeconds;
    u.t.value=t;u.ink.value=uniforms.filmFade.value;
    const i=Math.max(0,Math.min(Math.floor(t*perf.hz),perf.frames-1)),next=Math.min(i+1,perf.frames-1),a=t*perf.hz-i;
    const p=perf.pitch(i),q=perf.pitch(next);
    u.vocal.value.set(pitchY(p&&q&&Math.abs(p-q)<5.5?p+(q-p)*a:p),p?1:0);
    const g=uniforms.stringVoice.value,b=uniforms.bassVoice.value;
    u.strings.value.set(guitarY(g.x),clamp((g.y-.13)*2.8),bassY(b.x),clamp((b.y-.13)*2.8));
    for(let k=0;k<3;k++){
      let pulse=0;
      for(let j=i;j>=Math.max(0,i-18);j--){
        const hit=perf.hit(j,k);
        if(hit){pulse=hit*Math.exp(-(t-j/perf.hz)/.063);break;}
      }
      u.hits.value.setComponent(k,pulse);
    }
    return p?Math.round(p):null;
  };
}

function labels(scene){
  const canvas=canvasOf(1920,385),g=canvas.getContext('2d');
  g.textBaseline='middle';
  for(const [i,name,y] of [[0,'初音ミク',41],[1,'Guitar',122],[2,'Bass',172],[3,'Kick',215],[4,'Snare',246],[5,'Hi-hat / Cym.',277]]){
    g.fillStyle=hues[i];g.globalAlpha=.90;
    g.fillRect(80,y-1.2,15,2.4);
    g.font=i===0?'600 27px FilmMincho':i<3?'italic 28px Georgia, serif':'21px Georgia, serif';
    g.fillText(name,107,y);
  }
  g.textAlign='right';g.font='14px Consolas, monospace';g.fillStyle='#abc8c7';g.globalAlpha=.86;
  for(const [m,name] of [[60,'C4'],[72,'C5'],[84,'C6']])g.fillText(name,253,pitchY(m));
  g.textAlign='left';g.globalAlpha=.84;g.fillStyle='#c7d9d8';g.font='italic 20px Georgia, serif';
  g.fillText('Spectrum',107,360);g.fillStyle='#96c9ca';g.fillRect(80,359,15,2);
  const material=new THREE.MeshBasicMaterial({map:canvasTexture(canvas),transparent:true,depthTest:false,depthWrite:false,toneMapped:false});
  makePlane(scene,material,0,chart.top,1920,385,4);
  const note=canvasOf(114,38),c=note.getContext('2d');
  const noteMaterial=new THREE.MeshBasicMaterial({map:canvasTexture(note),transparent:true,depthWrite:false,depthTest:false,toneMapped:false});
  makePlane(scene,noteMaterial,106,chart.top+54,114,38,4);
  let last;
  return (m,fade)=>{
    material.opacity=noteMaterial.opacity=fade;
    if(last===m)return;
    last=m;c.clearRect(0,0,114,38);
    if(m!==null){
      c.fillStyle='#97e8d0';c.font='19px Consolas, monospace';c.textBaseline='middle';
      c.fillText(['C','C♯','D','E♭','E','F','F♯','G','A♭','A','B♭','B'][m%12]+String(Math.floor(m/12)-1),1,19);
    }
    noteMaterial.map.needsUpdate=true;
  };
}

export function spectrum(scene,height=61){
  const u={map:param(null),ink:param(1)};
  const fg=`varying vec2 p;uniform sampler2D map;uniform float ink;
    void main(){
      float lane=p.x*160.,a=texture2D(map,vec2((floor(lane)+.5)/160.,.5)).r;
      float y=p.y*61.,bh=1.65+pow(a,1.19)*49.6;
      float x=abs(fract(lane)-.5)*9.84;
      float shape=(1.-smoothstep(4.04,4.72,x))*(1.-smoothstep(bh-.6,bh+.7,y));
      float cap=smoothstep(bh-3.3,bh-.35,y);
      vec3 body=mix(vec3(.21,.49,.54),vec3(.48,.77,.76),a*.74+.23*p.y);
      vec3 tip=mix(vec3(.60,.79,.76),vec3(.94,.88,.66),p.x*.56+cap*.28);
      gl_FragColor=vec4(mix(body,tip,.18+cap*.70),shape*(.70+.22*a)*ink);
    }`;
  makePlane(scene,shader(fg,u),chart.left,1060-height,chart.right-chart.left,height,3);
  return uniforms=>{u.map.value=uniforms.spectrumMap.value;u.ink.value=uniforms.filmFade.value;};
}

export function metronome(scene){
  const x=77,y=619,canvas=canvasOf(203,58),g=canvas.getContext('2d');
  const cx=32,cy=48,r=36,limit=.54;
  g.lineCap='round';
  g.strokeStyle='#a6aaa0';g.lineWidth=1.2;
  g.beginPath();g.arc(cx,cy,r,-Math.PI/2-limit,-Math.PI/2+limit);g.stroke();
  for(let i=0;i<7;i++){
    const a=-limit+i*limit/3,edge=i===0||i===6,len=edge?5:2.7;
    g.strokeStyle=edge?'#e5c68e':'#bccac5';
    g.beginPath();g.moveTo(cx+Math.sin(a)*(r+1),cy-Math.cos(a)*(r+1));
    g.lineTo(cx+Math.sin(a)*(r-len),cy-Math.cos(a)*(r-len));g.stroke();
  }
  g.fillStyle='#efe8d8';g.font='30px Georgia, serif';g.fillText(String(tempo),62,35);
  g.fillStyle='#b9cbc8';g.font='15px Georgia, serif';g.fillText('BPM',114,35);
  const face=new THREE.MeshBasicMaterial({map:canvasTexture(canvas),transparent:true,depthWrite:false,depthTest:false,toneMapped:false});
  makePlane(scene,face,x,y,203,58,4);
  const brass=new THREE.MeshBasicMaterial({color:'#e5b780',transparent:true,depthTest:false,depthWrite:false,toneMapped:false});
  const pearl=new THREE.MeshBasicMaterial({color:'#fff0bd',transparent:true,depthTest:false,depthWrite:false,toneMapped:false});
  const arm=new THREE.Group();arm.position.set(x+cx-960,540-y-cy,0);scene.add(arm);
  for(const [shape,material,height] of [[new THREE.PlaneGeometry(2.6,34),brass,17],
      [new THREE.CircleGeometry(3.8,4),pearl,24],[new THREE.CircleGeometry(3.2,16),brass,0]]){
    const m=new THREE.Mesh(shape,material);m.position.y=height;m.renderOrder=5;arm.add(m);
  }
  const lamps=Array.from({length:4},(_,i)=>{
    const mat=new THREE.MeshBasicMaterial({color:i===0?'#ffe1a0':'#acdaca',transparent:true,depthTest:false,depthWrite:false,toneMapped:false});
    makePlane(scene,mat,x+64+18*i,y+43,12,3.1,5);return mat;
  });
  return (t,fade)=>{
    const beats=(t-firstDownbeat)/beatLength,beat=Math.floor(beats+1e-8),phase=beats-beat;
    const count=((beat%4)+4)%4,pulse=Math.exp(-Math.max(0,phase)*5.1);
    arm.rotation.z=limit*Math.cos(Math.PI*beats);
    face.opacity=brass.opacity=fade;pearl.opacity=fade*(.69+.31*pulse);
    lamps.forEach((m,i)=>{m.opacity=fade*(i===count?.69+.31*pulse:.24);});
  };
}

let instruments;
export function trackData(){return instruments??=Promise.all([readArrangement(),performanceData()]);}
export async function createTracks(scene){
  const [music,perf]=await trackData();
  const updateChart=engravings(scene,music,perf),updateLabels=labels(scene),updateSpectrum=spectrum(scene),tick=metronome(scene);
  return (t,uniforms)=>{
    const note=updateChart(t,uniforms);
    updateLabels(note,uniforms.filmFade.value);updateSpectrum(uniforms);tick(t,uniforms.filmFade.value);
  };
}
