import * as THREE from 'three';
import {chart,canvasTexture,engravings,hues,makePlane,metronome,pitchY,spectrum,trackData} from './tracks.js';
import {vocalWords} from './vocal-words.js';

const rows=[
  {name:'初音ミク',from:0,to:98,height:133,pad:16,plot:99,label:49},
  {name:'Guitar',from:98,to:149,height:48},
  {name:'Bass',from:149,to:201,height:48},
  {name:'Kick',from:201,to:231,height:31},
  {name:'Snare',from:231,to:261,height:31},
  {name:'Hi-hat / Cym.',from:261,to:305,height:37}
];
const lineCentres=[41,122,172,215,246,277];
const spectralHeight=82, chartBottom=1060-spectralHeight-8;
const pitchLocal=m=>rows[0].pad+pitchY(m)*rows[0].plot/(rows[0].to-rows[0].from);
const smooth=t=>{const u=Math.min(1,Math.max(0,t));return u*u*(3-2*u);};
const rise=(a,b,t)=>smooth((t-a)/(b-a));
export const codaExit=t=>rise(238.72,246.0,t);

// Use the same recorded events as the engraver. A short rest inside a phrase
// stays open. Across a full instrumental break the visible note tails can
// clear both edges before the lane closes.
function soundingRuns(rate,frames,present){
  const spans=[];let start=-1;
  for(let i=0;i<=frames;i++){
    if(i<frames&&present(i)){if(start<0)start=i;}
    else if(start>=0){spans.push([start/rate,(i-1)/rate]);start=-1;}
  }
  return spans;
}
function activity(spans,vocal){
  const merged=[];
  for(const [a,b] of spans.sort((x,y)=>x[0]-y[0])){
    const last=merged.at(-1);
    if(last&&a-last[1]<(vocal?10.0:4.0))last[1]=Math.max(last[1],b);
    else merged.push([a,b]);
  }
  const lead=chart.span*(1-chart.play)+(vocal?.62:.08);
  const history=chart.span*chart.play+(vocal?.68:.10);
  const windows=merged.map(([a,b],i)=>{
    const before=a-(merged[i-1]?.[1]??-99),after=(merged[i+1]?.[0]??999)-b;
    const open=a-(vocal?lead:Math.min(lead,.30*before));
    const close=b+(vocal?history:Math.min(history,.20*after));
    return [open-.74,open,close,close+.74];
  });
  return t=>{
    for(const [a,b,c,d] of windows){
      if(t<a)break;
      if(t<d)return rise(a,b,t)*(1-rise(c,d,t));
    }
    return 0;
  };
}
function textPlane(parent,width,height,x,y,draw){
  const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
  const g=canvas.getContext('2d');g.textBaseline='middle';draw(g);
  const material=new THREE.MeshBasicMaterial({map:canvasTexture(canvas),transparent:true,
    depthWrite:false,depthTest:false,toneMapped:false});
  const mesh=makePlane(parent,material,x,540+y,width,height,4);
  return {g,material,mesh};
}
function laneLabel(group,r,k){
  const y=r.label??(lineCentres[k]-r.from)/(r.to-r.from)*r.height;
  return textPlane(group,262,r.height,0,0,g=>{
    g.fillStyle=hues[k];g.fillRect(80,y-1.25,15,2.5);
    g.font=k===0?'600 27px FilmMincho':k<3?'italic 28px Georgia, serif':'21px Georgia, serif';
    g.fillText(r.name,107,y);
    if(k===0){
      g.textAlign='right';g.font='14px Consolas, monospace';g.fillStyle='#abc8c7';
      for(const [m,n] of [[60,'C4'],[72,'C5'],[84,'C6']])g.fillText(n,253,pitchLocal(m));
    }
  }).material;
}
export async function adaptiveScore(root,header,lines){
  const [music,perf]=await trackData();
  const lanes=rows.map((r,k)=>{
    const group=new THREE.Group();root.add(group);
    const spans=k===1||k===2
      ?soundingRuns(music.hz,music.frames,i=>music.data[i*12+(k===1?1:5)]>35)
      :soundingRuns(perf.hz,perf.frames,i=>k===0?perf.pitch(i)>0&&perf.confidence(i)>.32:perf.hit(i,k-3)>0);
    if(k===0)for(const l of lines)spans.push([l.t0,l.t1]);
    return {group,label:laneLabel(group,r,k),activity:activity(spans,k===0),ink:null};
  });
  const renderChart=engravings(root,music,perf,material=>{
    rows.forEach((r,k)=>{
      const ink={value:1},m=material.clone();m.uniforms={...material.uniforms,ink};lanes[k].ink=ink;
      const mesh=makePlane(lanes[k].group,m,chart.left,540+(r.pad??0),chart.right-chart.left,r.plot??r.height,2);
      const uv=mesh.geometry.attributes.uv;
      for(let j=0;j<uv.count;j++)uv.setY(j,1-(r.to-uv.getY(j)*(r.to-r.from))/chart.height);
    });
  });
  const updateWords=vocalWords(lanes[0].group,lines,perf,pitchLocal);
  const note=textPlane(lanes[0].group,114,32,106,67,()=>{});
  const names=['C','C♯','D','E♭','E','F','F♯','G','A♭','A','B♭','B'];
  const spectralLabel=textPlane(root,170,36,77,1036-540-18,g=>{
    g.fillStyle='#96c9ca';g.fillRect(3,17,15,2);
    g.fillStyle='#c7d9d8';g.font='italic 20px Georgia, serif';g.fillText('Spectrum',30,18);
  }).material;
  const bars=spectrum(root,spectralHeight),tick=metronome(header);
  let lastNote;
  function place(t){
    let top=chartBottom;
    for(let i=rows.length-1;i>=0;i--){
      const lane=lanes[i],amount=lane.activity(t)*(1-rise(238.38+.12*i,241.40+.12*i,t));
      top-=rows[i].height*amount;
      lane.group.position.y=540-top;lane.group.scale.y=amount;
      lane.group.visible=amount>.002;lane.opacity=rise(.08,.88,amount);
    }
    return top-chart.top;
  }
  function update(t,u){
    const fade=u.filmFade.value,m=renderChart(t,u);
    for(const lane of lanes)lane.ink.value=lane.label.opacity=fade*lane.opacity;
    if(m!==lastNote){
      lastNote=m;const g=note.g;g.clearRect(0,0,114,32);
      if(m!==null){
        g.fillStyle=hues[0];g.font='19px Consolas, monospace';
        g.fillText(names[m%12]+(Math.floor(m/12)-1),1,16);
      }
      note.material.map.needsUpdate=true;
    }
    note.material.opacity=fade*lanes[0].opacity;
    updateWords(t,note.material.opacity);
    tick(t+1/30,fade);bars(u);spectralLabel.opacity=fade*.88;
  }
  return {place,update};
}
