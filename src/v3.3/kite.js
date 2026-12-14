import * as THREE from 'three';

// The RGB atlas stores independent coverages for the main ink, keyline and
// reading. Keeping it unlit lets a single print take on rain or sunlight.
const em = 248, margin = 21;
function print(words, reading, coastal, sungKana) {
  const english = !reading;
  const canvas = document.createElement('canvas'), ctx = canvas.getContext('2d');
  const text = words.join(''), main = english ? 'italic 238px Georgia, serif' : '700 248px FilmMincho';
  const ruby = 'italic '+(sungKana?94:65)+'px Georgia, serif';
  function style(font,spacing) {
    ctx.font = font;
    ctx.letterSpacing = spacing+'px';
    ctx.lineJoin = 'round';
    ctx.textBaseline = 'alphabetic';
    ctx.textAlign = 'left';
  }
  style(main,english?1.5:5);
  const measure = ctx.measureText(text);
  const ascent = measure.actualBoundingBoxAscent, descent = measure.actualBoundingBoxDescent;
  const mainWidth = Math.max(measure.width,measure.actualBoundingBoxRight) + Math.max(0,measure.actualBoundingBoxLeft);
  style(ruby,4);
  const rubyWidth = reading ? ctx.measureText(reading).width : 0;
  canvas.width = Math.ceil(Math.max(mainWidth,rubyWidth+10)+2*margin);
  const baseline = margin+ascent;
  const rubyBaseline = baseline + descent + (sungKana?94:73);
  canvas.height = Math.ceil(reading ? rubyBaseline+(sungKana?32:24) : baseline+descent+margin);
  ctx.fillStyle = 'black'; ctx.fillRect(0,0,canvas.width,canvas.height);
  ctx.globalCompositeOperation = 'lighter';
  style(main,english?1.5:5);
  const x = (canvas.width-measure.width)/2;
  function drawInk(s,px,py,width,fill) {
    ctx.strokeStyle = '#00ff00'; ctx.fillStyle = '#00ff00'; ctx.lineWidth = width;
    ctx.strokeText(s,px,py); ctx.fillText(s,px,py);
    ctx.fillStyle = fill; ctx.fillText(s,px,py);
  }
  drawInk(text,x,baseline,coastal?6.4:4.0,'#ff0000');
  let prefix = '';
  const spans = words.map(word => {
    const start = (x+ctx.measureText(prefix).width)/canvas.width;
    prefix += word;
    return [start,(x+ctx.measureText(prefix).width)/canvas.width];
  });
  // Enter between two glyphs at the optical height of the main lettering.
  const middle = [...text].slice(0,Math.max(1,Math.floor([...text].length/2))).join('');
  const gap = new THREE.Vector2((x+ctx.measureText(middle).width)/canvas.width,
    1-(baseline-.43*ascent)/canvas.height);
  if (reading) {
    style(ruby,4);
    drawInk(reading,(canvas.width-rubyWidth)/2,rubyBaseline,coastal?5.4:3.6,'#0000ff');
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.NoColorSpace;
  map.anisotropy = 8;
  return {map,width:canvas.width/em,height:canvas.height/em,gap,spans};
}

const vertex = `
  varying vec2 page;
  varying float depth, bend;
  uniform float time, phase, flex;
  void main(){
    page = uv;
    vec3 p = position;
    bend = (.26 + .74*uv.x)*sin(uv.x*4.3 + time*2.1 + phase + uv.y*.55);
    p.z += flex*bend;
    #ifdef PASS_LENS
    p.y += .24*flex*bend;
    #else
    p.y += .012*bend;
    #endif
    vec4 eye = modelViewMatrix*vec4(p,1.);
    depth = -eye.z;
    gl_Position = projectionMatrix*eye;
  }`;
const fragment = `
  uniform sampler2D atlas;
  uniform float alpha, sun, accent, coastal;
  uniform vec2 sung;
  #ifdef PASS_LENS
  uniform float shutter;
  uniform vec2 viewport;
  #endif
  varying vec2 page;
  varying float depth, bend;
  void main(){
    vec3 m = texture2D(atlas,page).rgb;
    #ifdef PASS_LENS
    vec2 fromAxis=gl_FragCoord.xy-viewport*.5;
    #ifdef SOFT_SIDES
    float edge=smoothstep(.08,.54,abs(fromAxis.x)*2./viewport.x);
    float radius=edge*(2.15+.9*shutter)*viewport.y/1080.;
    vec2 ex=radius*dFdx(page),ey=radius*dFdy(page);
    m=.20*m+.12*(texture2D(atlas,page+ex).rgb+texture2D(atlas,page-ex).rgb
                 +texture2D(atlas,page+ey).rgb+texture2D(atlas,page-ey).rgb)
        +.08*(texture2D(atlas,page+.81*(ex+ey)).rgb+texture2D(atlas,page-.81*(ex+ey)).rgb
             +texture2D(atlas,page+.81*(ex-ey)).rgb+texture2D(atlas,page-.81*(ex-ey)).rgb);
    #endif
    vec2 pixels=fromAxis*min(.075,17.*viewport.y/1080./max(length(fromAxis),1.))*shutter;
    vec2 slip=dFdx(page)*pixels.x+dFdy(page)*pixels.y;
    if(shutter>.015){
      m=.55*m+.23*texture2D(atlas,page+.33*slip).rgb+
        .145*texture2D(atlas,page+.66*slip).rgb+.075*texture2D(atlas,page+slip).rgb;
    }
    #endif
    #ifdef SUMMER_INK
    // A hairline of warm umber stays visible against cream clouds and sails.
    vec2 dx = .95*dFdx(page), dy = .95*dFdy(page);
    float rim = max(max(texture2D(atlas,page+dx).g,texture2D(atlas,page-dx).g),
                    max(texture2D(atlas,page+dy).g,texture2D(atlas,page-dy).g));
    m.g = max(m.g,.87*rim);
    #endif
    float cover = max(m.g,max(m.r,m.b));
    if(cover < .008) discard;
    float highlight = accent*smoothstep(sung.x-.012,sung.x+.008,page.x)*
                   (1.-smoothstep(sung.y-.008,sung.y+.012,page.x));
    vec3 outline = mix(vec3(.024,.080,.103),vec3(.96,.83,.58),sun);
    vec3 face = mix(vec3(.99,.91,.73),vec3(.017,.098,.143),sun);
    vec3 sungFace = mix(vec3(1.,.74,.35),vec3(.067,.215,.244),sun);
    vec3 roman = mix(vec3(.73,.89,.91),vec3(.049,.155,.18),sun);
    #ifdef PASS_LENS
    outline=mix(vec3(.012,.043,.070),vec3(.99,.92,.76),sun);
    face=mix(vec3(1.,.95,.82),vec3(.012,.054,.086),sun);
    roman=mix(vec3(.86,.955,.98),vec3(.023,.084,.102),sun);
    #endif
    roman = mix(roman,mix(vec3(1.,.74,.41),vec3(.22,.113,.057),sun),.78*highlight);
    sungFace=mix(sungFace,mix(vec3(1.,.72,.26),vec3(.36,.095,.049),sun),coastal);
    #ifdef RED_AIR_INK
    outline=mix(vec3(.105,.010,.016),vec3(.98,.77,.68),sun);
    face=mix(vec3(.99,.24,.21),vec3(.48,.025,.043),sun);
    sungFace=mix(vec3(1.,.34,.29),vec3(.62,.037,.045),sun);
    roman=face;
    #endif
    #ifdef APRICOT_AIR_INK
    float fold=smoothstep(.29,.85,page.y);
    outline=mix(vec3(.18,.069,.031),vec3(.29,.11,.048),sun);
    face=mix(vec3(.98,.43,.15),vec3(1.,.966,.78),fold);
    sungFace=mix(vec3(.98,.28,.13),vec3(1.,.97,.84),fold);
    roman=mix(vec3(1.,.78,.52),vec3(.60,.255,.115),sun);
    #ifdef SUMMER_INK
    outline=vec3(.048,.021,.028);
    roman=mix(vec3(1.,.81,.55),vec3(.91,.38,.145),sun);
    #endif
    #endif
    vec3 ink = mix(outline,mix(face,sungFace,(.65+.35*coastal)*highlight),m.r/cover);
    ink = mix(ink,roman,m.b/cover);
    ink *= 1.+.055*bend;
    #ifdef PASS_LENS
    gl_FragColor = vec4(ink,alpha*cover*smoothstep(.045,.083,depth));
    #else
    gl_FragColor = vec4(ink,alpha*cover*smoothstep(.095,.55,depth));
    #endif
  }`;

// A split paper tail follows a few of the larger prints. Its root is tied
// beside the reading and the two cut ends bend independently in the breeze.
function streamer(root, width, height, size, side, phase) {
  const count = 18, pieces = [];
  for (const [tail,color] of [[0,0xd8a595],[1,0x89babb]]) {
    const geo = new THREE.BufferGeometry(), pos = new Float32Array((count+1)*6), indices = [];
    for (let j=0;j<count;j++) {
      const a=j*2; indices.push(a,a+1,a+2,a+2,a+1,a+3);
    }
    geo.setIndex(indices);
    geo.setAttribute('position',new THREE.BufferAttribute(pos,3).setUsage(THREE.DynamicDrawUsage));
    const material = new THREE.MeshBasicMaterial({color,transparent:true,depthWrite:false,side:THREE.DoubleSide});
    const mesh = new THREE.Mesh(geo,material);
    mesh.frustumCulled=false; root.add(mesh);
    pieces.push({tail,geo,pos,material});
  }
  return (t,opacity) => {
    for (const {tail,geo,pos,material} of pieces) {
      material.opacity=opacity*(tail?.61:.77);
      for (let j=0;j<=count;j++) {
        const u=j/count, wave=Math.sin(phase+t*2.25-u*7.0+tail*.48);
        const x=side*(.43*width+size*(.15+(tail?.64:.86)*u));
        const y=-.17*height+size*(.05-.24*u+.11*Math.sin(4.8*u)+.13*u*wave-tail*.10*u);
        const z=size*u*(.14+.11*wave);
        const edge=size*(.013+.009*Math.sin(Math.PI*u))*(1-u*.93);
        pos.set([x,y-edge,z,x,y+edge,z+.005*size],j*6);
      }
      geo.attributes.position.needsUpdate=true;
    }
  };
}

export function makeKite(words,reading,emSize,side,tail,phase,coastal=false,sungKana=false,viewport=null,softSides=false) {
  const page=print(words,reading,coastal,sungKana);
  const width=page.width*emSize, height=page.height*emSize;
  const uniforms={atlas:{value:page.map}, time:{value:0}, phase:{value:phase}, flex:{value:emSize*.066},
    alpha:{value:1}, sun:{value:0}, accent:{value:0}, coastal:{value:coastal?1:0}, sung:{value:new THREE.Vector2(0,1)}};
  const mat=new THREE.ShaderMaterial({uniforms,vertexShader:vertex,fragmentShader:fragment,
    transparent:true,depthTest:true,depthWrite:false,side:THREE.DoubleSide});
  if(viewport){
    mat.defines={PASS_LENS:1,...(softSides?{SOFT_SIDES:1}:{})};
    uniforms.shutter={value:0};uniforms.viewport={value:viewport};
  }
  if(coastal){
    // The finish pass uses destination alpha to keep printed ink in focus.
    mat.blending=THREE.CustomBlending;
    mat.blendSrc=THREE.SrcAlphaFactor;mat.blendDst=THREE.OneMinusSrcAlphaFactor;
    mat.blendSrcAlpha=THREE.ZeroFactor;mat.blendDstAlpha=THREE.OneMinusSrcAlphaFactor;
  }
  mat.forceSinglePass=true;
  const face=new THREE.Mesh(new THREE.PlaneGeometry(width,height,20,5),mat);
  const root=new THREE.Group(); root.visible=false; root.add(face);
  const tailFrame=tail?streamer(root,width,height,emSize,side,phase):null;
  const eyeGap=new THREE.Vector3((page.gap.x-.5)*width,(page.gap.y-.5)*height,0);
  return {root,eyeGap,width,height,dispose(){
    page.map.dispose();root.traverse(child=>{
      if(child.isMesh){child.geometry.dispose();child.material.dispose();}
    });
  },update(t,sun,opacity,index,shutter=0) {
    if(viewport)uniforms.shutter.value=shutter;
    uniforms.time.value=t; uniforms.sun.value=sun; uniforms.alpha.value=opacity;
    uniforms.accent.value=index>=0?1:0;
    if(index>=0)uniforms.sung.value.fromArray(page.spans[index]);
    tailFrame?.(t,opacity);
  }};
}
