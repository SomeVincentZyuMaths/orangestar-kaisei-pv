import * as THREE from 'three';
import {chart} from './tracks.js';

const width=chart.right-chart.left, speed=width/chart.span, cursor=chart.left+width*chart.play;
const jpFont='700 23px FilmMincho, serif',romanFont='italic 18px Georgia, serif';
const above=32,below=25,stampHeight=above+below,scale=2,atlasWidth=2048;
function onsetPitch(perf,start,end){
  const first=Math.max(0,Math.ceil(start*perf.hz));
  const last=Math.min(perf.frames-1,Math.floor(Math.min(end,start+.32)*perf.hz));
  for(let i=first;i<=last;i++)if(perf.pitch(i)&&perf.confidence(i)>.32)return perf.pitch(i);
  return null;
}
export function vocalWords(group,lines,perf,pitchLocal){
  const canvas=document.createElement('canvas'),g=canvas.getContext('2d');
  const words=lines.flatMap(l=>l.starts.map((start,k)=>{
    const ja=l.rows[0][k].text.trim(),reading=l.rows[2][k].text.trim();
    const end=l.starts[k+1]??l.t1,latin=ja===reading&&/^[a-z]+$/i.test(ja);
    g.font=latin?'italic 24px Georgia, serif':jpFont;const topWidth=g.measureText(ja).width;
    g.font=romanFont;const natural=Math.ceil(Math.max(topWidth,latin?0:g.measureText(reading).width))+8;
    return {start,end,ja,reading,latin,natural,pitch:onsetPitch(perf,start,end)};
  }));
  let packX=2,packY=2;
  words.forEach((w,i)=>{
    // Neighbouring onsets own disjoint pieces of the scroll. Move a long
    // word into the available rest before its onset before squeezing the type.
    const left=i?(words[i-1].start-w.start)*speed/2+3:-200;
    const right=i+1<words.length?(words[i+1].start-w.start)*speed/2-3:200;
    w.width=Math.min(w.natural,right-left);w.left=Math.max(left,Math.min(-w.width*.35,right-w.width));
    const pixels=Math.ceil(w.width*scale);
    if(packX+pixels+2>atlasWidth){packX=2;packY+=stampHeight*scale+4;}
    w.x=packX;w.y=packY;w.pixels=pixels;packX+=pixels+4;
  });
  canvas.width=atlasWidth;canvas.height=packY+stampHeight*scale+2;
  const positions=[],uv=[],times=[],vertical=[],indices=[];
  words.forEach((w,i)=>{
    g.save();g.translate(w.x,w.y);g.scale(scale,scale);g.fillStyle='white';
    g.textAlign='center';g.textBaseline='alphabetic';
    const maxInk=Math.max(1,w.width-5);
    g.font=w.latin?'italic 24px Georgia, serif':jpFont;
    g.fillText(w.ja,w.width/2,above-8,maxInk);
    if(!w.latin){g.font=romanFont;g.fillText(w.reading,w.width/2,above+20,maxInk);}
    if(w.pitch){
      const witness=Math.max(2,Math.min(w.width-2,-w.left));
      g.globalAlpha=.65;g.fillRect(witness-.55,above-5,1.1,5);
    }
    g.restore();
    const x=w.start*speed+w.left, y=Math.max(28,Math.min(104,pitchLocal(w.pitch??70)));
    const u=w.x/canvas.width,v=1-w.y/canvas.height,du=w.pixels/canvas.width,dv=stampHeight*scale/canvas.height;
    positions.push(x,-y+above,0, x+w.width,-y+above,0, x+w.width,-y-below,0, x,-y-below,0);
    uv.push(u,v,u+du,v,u+du,v-dv,u,v-dv);
    vertical.push(-above,-above,below,below);
    for(let j=0;j<4;j++)times.push(w.start,w.end);
    const n=i*4;indices.push(n,n+2,n+1,n,n+3,n+2);
  });
  const geo=new THREE.BufferGeometry();
  for(const [name,data,size] of [['position',positions,3],['uv',uv,2],['syllable',times,2],['level',vertical,1]])
    geo.setAttribute(name,new THREE.Float32BufferAttribute(data,size));
  geo.setIndex(indices);
  const atlas=new THREE.CanvasTexture(canvas);atlas.minFilter=THREE.LinearFilter;atlas.generateMipmaps=false;
  const uniforms={atlas:{value:atlas},time:{value:0},ink:{value:1}};
  const material=new THREE.ShaderMaterial({uniforms,transparent:true,depthTest:false,depthWrite:false,toneMapped:false,
    vertexShader:`attribute vec2 syllable;attribute float level;uniform float time;varying vec2 stamp,when;varying float x,h;
      void main(){stamp=uv;when=syllable;h=level;x=${cursor.toFixed(6)}+position.x-time*${speed.toFixed(8)};
        gl_Position=projectionMatrix*modelViewMatrix*vec4(x-960.,position.yz,1.);}`,
    fragmentShader:`uniform sampler2D atlas;uniform float time,ink;varying vec2 stamp,when;varying float x,h;
      void main(){
        float edge=smoothstep(${chart.left.toFixed(1)},${(chart.left+66).toFixed(1)},x)
             *(1.-smoothstep(${(chart.right-78).toFixed(1)},${chart.right.toFixed(1)},x));
        float a=texture2D(atlas,stamp).a*edge*ink;if(a<.002)discard;
        float sung=smoothstep(when.x-.012,when.x+.018,time);
        float accent=sung*(1.-smoothstep(when.y-.012,when.y+.061,time));
        vec3 jp=mix(vec3(.72,.86,.82),vec3(.93,.96,.88),sung);
        vec3 ro=mix(vec3(.64,.80,.78),vec3(.74,.89,.86),sung);
        vec3 color=mix(jp,ro,step(3.,h));
        color=mix(color,mix(vec3(1.,.85,.60),vec3(.98,.83,.65),step(3.,h)),accent);
        gl_FragColor=vec4(color,a*(.83+.13*sung+.04*accent));
      }`});
  const mesh=new THREE.Mesh(geo,material);mesh.renderOrder=5;mesh.frustumCulled=false;group.add(mesh);
  return (t,ink)=>{uniforms.time.value=t;uniforms.ink.value=ink;};
}
