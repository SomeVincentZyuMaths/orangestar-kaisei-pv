import * as THREE from 'three';
import {scoreScene as baseScore} from './original-score.js';
import {bellAt,streetX} from './direction.js';

const clamp=x=>Math.min(1,Math.max(0,x));
function ease(a,b,t){const x=clamp((t-a)/(b-a));return x*x*(3-2*x);}
function windowAt(t,a,b,c,d){return ease(a,b,t)*(1-ease(c,d,t));}
const cellWidth=1542,cellHeight=142,margin=3,pageSeconds=8,inkWidth=1536,inkHeight=136;
const colours=['#ffd098','#a6eee0','#efeee6'];

function inkMap(canvas){
  const map=new THREE.CanvasTexture(canvas);
  map.flipY=false;map.generateMipmaps=false;map.minFilter=map.magFilter=THREE.LinearFilter;
  return map;
}
function legend(){
  const canvas=document.createElement('canvas');canvas.width=202;canvas.height=136;
  const c=canvas.getContext('2d');
  const labels=['Guitar','Bass','Drums'];
  for(let i=0;i<3;i++){
    const y=[27,74,115][i];
    c.fillStyle=colours[i];c.strokeStyle=colours[i];c.lineWidth=2.3;
    c.beginPath();c.moveTo(6,y+1);c.lineTo(21,y+1);c.stroke();
    c.font='italic 27px Georgia, serif';c.textBaseline='middle';c.fillText(labels[i],32,y);
  }
  return inkMap(canvas);
}
function engrave(data,frames,hz){
  const pages=Math.ceil(frames/hz/pageSeconds),rows=Math.ceil(pages/2);
  const atlas=document.createElement('canvas');atlas.width=cellWidth*2;atlas.height=cellHeight*rows;
  const c=atlas.getContext('2d'),step=inkWidth/pageSeconds/hz;
  const value=(i,channel)=>data[12*i+channel]/255;
  for(let page=0;page<pages;page++){
    const begin=page*pageSeconds*hz,from=Math.max(0,begin-8),to=Math.min(frames-1,begin+pageSeconds*hz+8);
    c.save();c.translate((page%2)*cellWidth,Math.floor(page/2)*cellHeight);
    c.beginPath();c.rect(0,0,cellWidth,cellHeight);c.clip();c.translate(margin,margin);
    for(let lane=0;lane<2;lane++){
      const channel=lane*4,centre=lane?74:30,span=lane?53:52,mid=lane?.385:.46;
      const voiced=i=>clamp((value(i,channel+1)-.14)/.69);
      const height=i=>centre-(value(i,channel)-mid)*span;
      c.strokeStyle=c.fillStyle=colours[lane];c.lineCap='round';
      // The edge follows pitch. The transparent band beneath it carries sustain.
      c.beginPath();
      for(let i=from;i<=to;i++){
        const x=(i-begin)*step,y=height(i);
        if(i===from)c.moveTo(x,y);else c.lineTo(x,y);
      }
      for(let i=to;i>=from;i--){
        const body=voiced(i)*(lane?2.+7.*value(i,7):1.+4.*value(i,3));
        c.lineTo((i-begin)*step,height(i)+body);
      }
      c.closePath();c.globalAlpha=lane?.20:.13;c.fill();
      for(let i=from+1;i<=to;i++){
        const strength=voiced(i),prior=voiced(i-1);
        if(strength<.018||prior<.018)continue;
        const x=(i-begin)*step,y=height(i),yp=height(i-1);
        const leap=Math.abs(y-yp);
        c.globalAlpha=(.35+.63*strength)*(leap>4?.53:1);
        c.lineWidth=lane?1.25+2.7*strength:1.15+1.85*strength;
        c.beginPath();c.moveTo(x-step,yp);c.lineTo(x,y);c.stroke();
        const attack=value(i,channel+2);
        if(attack>.21&&attack>value(i-1,channel+2)+.064){
          c.globalAlpha=.57+.43*attack;c.beginPath();
          c.ellipse(x,y,1.3+2.3*attack,1.3+2.0*attack,-.32,0,Math.PI*2);c.fill();
          if(lane===0&&attack>.42){
            c.lineWidth=.85;c.beginPath();c.moveTo(x+1.5,y-.6);c.quadraticCurveTo(x+2.8,y-4,x+4.7,y-5.7);c.stroke();
          }
        }
      }
    }
    for(let i=Math.max(1,from);i<=to;i++){
      const x=(i-begin)*step;
      for(let k=0;k<3;k++){
        const a=value(i,8+k);if(a<.14||a<value(i-1,8+k)+.055)continue;
        c.strokeStyle=c.fillStyle=colours[2];c.globalAlpha=.40+.60*a;
        if(k===0){
          c.beginPath();c.ellipse(x,121,1.35+2.95*a,1.15+2.35*a,-.25,0,Math.PI*2);c.fill();
        }else if(k===1){
          const h=1.45+2.5*a;c.lineWidth=1.1+.65*a;c.beginPath();
          c.moveTo(x-h,112);c.lineTo(x,112-h);c.lineTo(x+h,112);c.lineTo(x,112+h);c.closePath();c.stroke();
        }else{
          c.lineWidth=.85+.75*a;c.beginPath();c.moveTo(x-1.5,106);c.lineTo(x+1.6,101.8-1.4*a);c.stroke();
        }
      }
    }
    c.restore();
  }
  return {atlas:inkMap(atlas),rows};
}

function selectNotes(data,frames,hz,channel,minimum,gap){
  // Keep the clearest attacks, leaving a full breath between physical waves.
  const notes=[];
  for(let i=1;i<frames;i++){
    const a=data[i*12+channel]/255;
    if(a<minimum||data[i*12+channel]-data[(i-1)*12+channel]<17)continue;
    const t=i/hz,prior=notes.at(-1);
    if(prior&&t-prior.t<gap)continue;
    notes.push({t,a,p:data[i*12+(channel===6?4:0)]/255});
  }
  return notes;
}
let loading;
async function readScore(){
  const response=await fetch('./arrangement.bin');
  if(!response.ok)throw Error('Missing V4 instrumental score');
  const buffer=await response.arrayBuffer(),v=new DataView(buffer);
  if(buffer.byteLength<12||v.getUint32(0)!==0x4b534134||v.getUint16(6,true)!==12)throw Error('Invalid V4 score');
  const hz=v.getUint16(4,true),frames=v.getUint32(8,true),data=new Uint8Array(buffer,12);
  if(hz!==50||frames*12!==data.length||frames/hz<264)throw Error('Incomplete V4 score');
  return {data,frames,hz,
    strings:selectNotes(data,frames,hz,2,.35,.39),low:selectNotes(data,frames,hz,6,.29,.63),
    backbeat:selectNotes(data,frames,hz,9,.49,.48)};
}
export function readArrangement(){return loading??=readScore();}
function previous(notes,t){
  let a=0,b=notes.length;
  while(a<b){const i=(a+b)>>>1;if(notes[i].t<=t)a=i+1;else b=i;}
  return a-1;
}
function eventVector(out,notes,i,t){
  const e=notes[i];
  if(e)out.set(t-e.t,e.a,e.p,(i*.61803399)%1);else out.set(9,0,.5,0);
}
function bellDrop(scene){
  // The village uses shader lighting, so the bead carries the reflected sky in its shader.
  const glass=new THREE.ShaderMaterial({transparent:true,depthWrite:false,
    vertexShader:'varying vec3 n,v; void main(){vec4 p=modelMatrix*vec4(position,1.);n=normalize(mat3(modelMatrix)*normal);v=cameraPosition-p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}',
    fragmentShader:'varying vec3 n,v;void main(){vec3 N=normalize(n),V=normalize(v);float f=pow(1.-abs(dot(V,N)),1.45);float g=pow(max(0.,dot(reflect(-V,N),normalize(vec3(-.42,.64,.61)))),14.);gl_FragColor=vec4(mix(vec3(.18,.43,.56),vec3(.85,.96,1.),f)+.9*g,.34+.56*f+.1*g);}'});
  const drop=new THREE.Mesh(new THREE.SphereGeometry(1,16,14),glass);
  drop.renderOrder=3;scene.add(drop);return drop;
}
const dripSites=[
  [[-.88,80.8],[.86,76.8],[-.25,78.5],[1.28,73.9]],
  [[-.76,64.9],[.84,62.1],[-.20,60.8],[1.1,63.3]],
  [[-.75,82.5],[.81,80.3],[.21,79.4],[-1.1,76.4]]
];
const v4=x=>({value:x}),vec=()=>v4(new THREE.Vector4());
// The same three bass/chord attacks occur a whole tone higher at the breakwater.
const bellTimes=[31.36,32.24,32.60],shoreTimes=[228.16,228.96,229.32];

export async function scoreScene(scene,lines,bands,printScore=true){
  const lip=scene?.getObjectByName('chime-lip');
  const [base,music]=await Promise.all([baseScore(scene,lines,bands,Boolean(lip)),readArrangement()]);
  const engraved=printScore?(music.engraved??={...engrave(music.data,music.frames,music.hz),legend:legend()}):null;
  const u={...base.uniforms,scoreAtlas:v4(engraved?.atlas),scoreLabels:v4(engraved?.legend),scoreRows:v4(engraved?.rows??0),
    ensembleTime:v4(0),ensembleSpace:v4(0),ensembleVisible:v4(1),
    stringVoice:vec(),bassVoice:vec(),drumVoice:vec(),pluckA:vec(),pluckB:vec(),swellNote:vec(),breakNote:vec(),
    bellPhrase:vec(),shorePhrase:vec(),musicColour:vec(),
    rainNotes:v4(Array.from({length:4},()=>new THREE.Vector4()))};
  const bead=scene?bellDrop(scene):null;
  return {uniforms:u,frame(t,uniforms){
    const focus=base.frame(t,uniforms);
    const exact=Math.min(music.frames-1,Math.max(0,t*music.hz)),i=Math.floor(exact),next=Math.min(i+1,music.frames-1),k=exact-i;
    const read=c=>(music.data[i*12+c]*(1-k)+music.data[next*12+c]*k)/255;
    u.stringVoice.value.set(read(0),read(1),read(2),read(3));
    u.bassVoice.value.set(read(4),read(5),read(6),read(7));
    u.drumVoice.value.set(read(8),read(9),read(10),read(11));
    u.ensembleTime.value=t;
    u.ensembleSpace.value=(1-uniforms.reading.value)*(1-ease(257,261,t));
    u.ensembleVisible.value=(1-windowAt(t,97.9,99.75,101.95,104.5))*(1-ease(260.4,263.15,t));
    const p=previous(music.strings,t),b=previous(music.low,t),d=previous(music.backbeat,t);
    eventVector(u.pluckA.value,music.strings,p,t);eventVector(u.pluckB.value,music.strings,p-1,t);
    eventVector(u.swellNote.value,music.low,b,t);eventVector(u.breakNote.value,music.backbeat,d,t);
    const sites=dripSites[t<16.76?0:t<56.15?1:2];
    for(let j=0;j<4;j++){
      const delayed=j>=2,when=t-(delayed?60/172:0),jNote=previous(music.strings,when)-(j%2);
      const e=music.strings[jNote],site=sites[((jNote%2+2)%2)*2+(delayed?1:0)];
      u.rainNotes.value[j].set(streetX(site[1])+site[0],site[1],e?when-e.t:9,(e?.a??0)*(delayed?.71:1));
    }
    // The three chord accents return transposed in the coda. These times are
    // album-mix transients; in each shot the third attack releases the water.
    u.bellPhrase.value.set(t-bellTimes[0],t-bellTimes[1],t-bellTimes[2],windowAt(t,30.2,31.25,33.06,33.6));
    u.shorePhrase.value.set(t-shoreTimes[0],t-shoreTimes[1],t-shoreTimes[2],windowAt(t,227.4,228.15,230.25,231.3));
    u.musicColour.value.set(windowAt(t,173.8,176.3,192,197),windowAt(t,195.9,199.4,211,217),
      windowAt(t,201.8,205.54,219.9,223),u.ensembleVisible.value);
    if(bead){
      const age=t-bellTimes[2],amount=ease(bellTimes[0]-.74,bellTimes[2]-.04,t)*(1-ease(.40,.48,age));
      bead.visible=amount>.01;
      if(bead.visible){
        const fall=Math.max(0,age),r=(.018+.010*ease(bellTimes[0]-.1,bellTimes[2],t))*amount*(lip ? .18 : 1);
        if(lip){
          lip.getWorldPosition(bead.position);
          bead.position.y-=r+4.905*fall*fall;
        }else bead.position.set(bellAt[0]-.125+.035*fall,bellAt[1]-.158-4.905*fall*fall,bellAt[2]+.14);
        bead.scale.set(r,r*(1.30+fall*2),r);
      }
    }
    return focus;
  }};
}
