import * as THREE from 'three';
import {canvasTexture,makePlane} from './tracks.js';

const W=1920, H=250, top=414, margin=80, gutter=66;
const split=(W-2*margin-gutter)*.618, right=W-2*margin-gutter-split, rx=margin+split+gutter;
const paper='#f5f1e6', activeInk='#ffd087', cool='#d5e4e0', dim='#acc8c7';
const ease=(a,b,t)=>{const k=Math.max(0,Math.min(1,(t-a)/(b-a)));return k*k*(3-2*k);};

const opening=[
  {a:.48,b:11.48,left:['','快晴','Kaisei'],right:['作詞・作曲','Orangestar',''],title:true},
  {a:11.48,b:22.48,left:['歌唱','初音ミク','Hatsune Miku'],right:['收录专辑','Re:Start','初音未来十周年纪念专辑  ·  Disc 1, Track 07']},
  {a:22.48,b:33.64,left:['主旋律参考  /  UST','ままま、いろあい','《快晴》UTAU 翻唱  ·  sm31860823'],right:['人声音高','初音专辑录音','Demucs 分离人声，结合 Praat 与谐波分析测量基频']},
  {a:33.64,b:44.80,left:['吉他扒谱','財前瑞樹','三把吉他 TAB 与分轨演奏'],right:['贝斯与鼓谱参考','はぎ  /  Daichi Drums','五弦贝斯 TAB  ·  全曲鼓谱演奏']},
  {a:44.80,b:55.83,left:['视觉制作','gpt-6.2-astra max in codex','Three.js'],right:['编曲可视化','来自本曲录音','吉他与贝斯分轨  ·  底鼓、军鼓与镲片起音检测']},
];
const instrumental=[
  {a:126.37,b:133.4,left:['間奏','Guitar solo','']},
  {a:222.75,b:230.45,left:['間奏','Guitar solo','']},
  {a:251.45,b:262.9,left:['','快晴','Orangestar feat. 初音ミク'],title:true},
];

function text(g,s,x,y,font,ink=paper,maxWidth=Infinity){
  g.font=font;g.fillStyle=ink;
  const width=g.measureText(s).width;
  g.save();g.translate(x,y);
  if(width>maxWidth)g.scale(maxWidth/width,1);
  g.fillText(s,0,0);g.restore();
}
function cardText(g,card){
  for(const [col,x,max,k] of [[card.left,margin,split,0],[card.right,rx,right,1]]){
    if(!col)continue;
    const [label,main,sub]=col;
    const latin=/^[\x20-\x7e]+$/.test(main),mixed=main.includes('Daichi');
    if(label)text(g,label,x,50,'500 24px FilmSong, serif',dim,max);
    const large=card.title&&!k?113:!k?73:54;
    const font=latin?'400 '+large+'px Georgia, serif':(k&&!mixed?'520 ':'600 ')+large+'px '+(k?'FilmSong, FilmMincho':'FilmMincho, FilmSong')+', serif';
    text(g,main,x,card.title&&!k?160:143,font,paper,max-10);
    const roman=/^[\x20-\x7e]+$/.test(sub);
    if(sub)text(g,sub,x+2,207,(roman?'italic 29px Georgia':'400 25px FilmSong, FilmMincho')+', serif',cool,max-12);
  }
}
function oneLine(g,parts,x,y,font,width){
  g.font=font;
  const raw=parts.map(p=>({...p,width:g.measureText(p.text).width,inset:g.measureText(p.text.match(/^\s*/u)[0]).width}));
  const natural=raw.reduce((v,r)=>v+r.width,0),scale=Math.min(1,(width-4)/Math.max(1,natural));
  let cursor=x;
  return raw.map(r=>{
    const run={...r,x:cursor,y,font,scale};
    cursor+=r.width*scale;return run;
  });
}
function englishLines(g,parts){
  const size=35,font='italic '+size+'px Georgia, serif';
  g.font=font;
  const words=parts.flatMap(part=>part.text.trim().split(/\s+/).map(text=>({text,groups:part.groups})));
  function runs(chunk){return chunk.map((p,i)=>({...p,text:(i?' ':'')+p.text}));}
  const width=chunk=>g.measureText(chunk.map(w=>w.text).join(' ')).width;
  if(width(words)<right-8)return oneLine(g,runs(words),rx,183,font,right);
  let cut=1,lowest=Infinity;
  for(let i=1;i<words.length;i++){
    const a=width(words.slice(0,i)),b=width(words.slice(i));
    // Keep semantic phrases together when the columns can accommodate them.
    const same=words[i].groups===words[i-1].groups;
    const cost=Math.max(0,Math.max(a,b)-right)*10+Math.abs(a-b)*.40+(same?95:0)+(b>a?30:0);
    if(cost<lowest){lowest=cost;cut=i;}
  }
  return [...oneLine(g,runs(words.slice(0,cut)),rx,166,font,right),
    ...oneLine(g,runs(words.slice(cut)),rx,208,font,right)];
}
function lyricType(g,line){
  return [
    oneLine(g,line.rows[0],margin,128,'700 66px FilmMincho, serif',split),
    oneLine(g,line.rows[1],rx,115,'580 49px FilmSong, serif',right),
    oneLine(g,line.rows[2],margin+2,197,'italic 37px Georgia, serif',split),
    englishLines(g,line.rows[3]),
  ];
}
function printLyrics(g,rows,active){
  const colours=[paper,paper,cool,cool];
  rows.forEach((row,k)=>row.forEach(r=>{
    const lit=r.groups.includes(active);
    g.save();g.translate(r.x,r.y);g.scale(r.scale,r.scale);g.font=r.font;
    g.fillStyle=lit?activeInk:colours[k];
    g.fillText(r.text,0,0);g.restore();
  }));
}

export function createVoices(scene,lines,credit=opening[4].left[1]){
  const openingCards=opening.map((card,i)=>i===4?{...card,left:[card.left[0],credit,card.left[2]]}:card);
  const canvas=document.createElement('canvas');canvas.width=W;canvas.height=H;
  const g=canvas.getContext('2d');g.textBaseline='alphabetic';
  const map=canvasTexture(canvas),material=new THREE.MeshBasicMaterial({map,transparent:true,depthTest:false,depthWrite:false,toneMapped:false});
  const mesh=makePlane(scene,material,0,top,W,H,5);
  const strokeMat=new THREE.MeshBasicMaterial({color:activeInk,transparent:true,depthTest:false,depthWrite:false,toneMapped:false});
  const stroke=makePlane(scene,strokeMat,0,0,1,2.5,6);
  let state=null,oldGroup=-3,rows=null;
  return t=>{
    let i=lines.findLastIndex(l=>l.t0<=t);
    const next=lines[i+1];
    if(next&&t>=next.t0-.17&&(!lines[i]||next.t0-lines[i].t1>.48))i++;
    const line=lines[i],end=line?Math.min(line.t1+.32,lines[i+1]?.t0??Infinity):-1;
    const sung=!!line&&t<end;
    const card=sung?null:openingCards.find(c=>t>=c.a&&t<c.b)??instrumental.find(c=>t>=c.a&&t<c.b);
    const current=sung?line:card,group=sung&&t<line.t1?line.starts.findLastIndex(s=>s<=t):-1;
    mesh.visible=!!current;stroke.visible=false;
    if(!current){state=null;return {presence:0,columns:0};}
    if(current!==state||group!==oldGroup){
      g.clearRect(0,0,W,H);
      if(sung){
        if(current!==state)rows=lyricType(g,line);
        printLyrics(g,rows,group);
      }else cardText(g,card);
      map.needsUpdate=true;state=current;oldGroup=group;
    }
    const entered=sung?ease(line.t0-.17,line.t0+.22,t):ease(card.a,card.a+.70,t);
    const lead=sung&&(i===0||line.t0-lines[i-1].t1>.48);
    const exit=sung?(end-line.t1>.18?ease(line.t1+.05,end,t):0):ease(card.b-.65,card.b,t);
    const opacity=sung?(lead?ease(line.t0-.17,line.t0+.015,t):1)*(1-exit):entered*(1-exit);
    mesh.material.opacity=opacity;
    const dy=(1-entered)*(sung?5:10)+exit*(sung?-3:-5);
    mesh.position.y=540-top-H/2-dy;
    if(sung&&group>=0){
      const r=rows[0][group],start=line.starts[group],stop=line.starts[group+1]??line.t1;
      const width=Math.max(2,(r.width-r.inset)*r.scale);
      const length=width*(.10+.90*ease(start,stop,t));
      stroke.visible=true;strokeMat.opacity=opacity*.89;
      stroke.position.set(r.x+r.inset*r.scale+length/2-960,540-(top+r.y+12+dy),0);
      stroke.scale.x=length;
    }
    return {presence:opacity,columns:sung||card?.right?opacity:0};
  };
}
