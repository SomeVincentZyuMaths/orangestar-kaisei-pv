import * as THREE from 'three';
import {ease} from './direction.js';
import {buildAirType} from './airtype.js';

const artWidth = 1920, typeWidth = 1550, raster = 1.5;
const faces = [
  {font:'700 62px FilmMincho', tracking:2.0, height:108, baseline:75, lift:168, stroke:3.6, ink:'#fffaf0'},
  {font:'500 40px FilmChinese, "Microsoft YaHei", "PingFang SC", sans-serif', tracking:1.15, height:79, baseline:52, lift:109, stroke:2.5, ink:'#f4f4e9'},
  {font:'italic 36px Georgia, "Times New Roman", serif', tracking:.6, height:69, baseline:46, lift:63, stroke:2.2, ink:'#edf4f1'},
];

export async function fonts(chineseSerif) {
  const ext = document.querySelector('#v5') ? 'woff2' : 'ttf';
  for (const [file, weight] of [['./font.'+ext,'400'],['./bold.'+ext,'700']]) {
    const face = new FontFace('FilmMincho', 'url(' + file + ')', {weight});
    document.fonts.add(await face.load());
  }
  if (chineseSerif) {
    const face = await new FontFace('FilmSong', 'url(./chinese.'+ext+')', {weight:'200 900'}).load();
    document.fonts.add(face);
    return;
  }
  for (const name of ['Noto Sans SC Medium','Microsoft YaHei','PingFang SC','Noto Sans CJK SC','Source Han Sans SC']) {
    try {
      const face = new FontFace('FilmChinese', 'local("' + name + '")', {weight:'500'});
      document.fonts.add(await face.load());
      break;
    } catch { /* Use the next installed simplified Chinese face. */ }
  }
}

function texturePlane(canvas, width, height) {
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.generateMipmaps = false;
  map.minFilter = THREE.LinearFilter;
  const material = new THREE.MeshBasicMaterial({
    map, transparent:true, depthWrite:false, depthTest:false, toneMapped:false,
  });
  return new THREE.Mesh(new THREE.PlaneGeometry(width, height), material);
}

function lyricRow(style, lane, width=typeWidth, flushLeft=false) {
  const c = document.createElement('canvas');
  c.width = Math.ceil(width*raster);
  c.height = Math.ceil(style.height*raster);
  const ctx = c.getContext('2d');
  const mesh = texturePlane(c, width, style.height);
  mesh.renderOrder = 2+lane;
  const activeInk = '#ffd477', outline = 'rgba(22,46,64,.94)';
  let runs = [], fit = 1, origin = 0;
  function setType() {
    ctx.font = style.font;
    ctx.letterSpacing = style.tracking+'px';
    ctx.textBaseline = 'alphabetic';
    ctx.lineJoin = 'round';
  }
  function layout(row) {
    setType();
    let x = 0;
    runs = row.map(({text, groups}) => {
      const width = ctx.measureText(text).width;
      const inset = ctx.measureText(text.match(/^\s*/u)[0]).width;
      const visibleWidth = ctx.measureText(text.trim()).width;
      const run = {text, groups, x, width, inset, visibleWidth};
      x += width;
      return run;
    });
    const padding = flushLeft ? 12 : 24;
    fit = Math.min(1,(width-2*padding)/Math.max(1,x));
    origin = flushLeft ? padding : (width-x*fit)/2;
  }
  function paint(active) {
    ctx.setTransform(1,0,0,1,0,0);
    ctx.clearRect(0,0,c.width,c.height);
    ctx.scale(raster, raster);
    ctx.translate(origin, style.baseline);
    ctx.scale(fit,fit);
    setType();
    for (const r of runs) {
      const lit = r.groups.includes(active), y = lit ? -1.25 : 0;
      ctx.shadowColor = 'rgba(10,33,46,.86)';
      ctx.shadowBlur = 5*raster;
      ctx.shadowOffsetY = 1.6*raster;
      ctx.lineWidth = style.stroke;
      ctx.strokeStyle = outline;
      ctx.strokeText(r.text,r.x,y);
      ctx.shadowColor = 'transparent';
      ctx.fillStyle = lit ? activeInk : style.ink;
      ctx.fillText(r.text,r.x,y);
    }
    mesh.material.map.needsUpdate = true;
  }
  function wordBounds(index) {
    const run = runs[index];
    return {left:origin-width/2+(run.x+run.inset)*fit, width:Math.max(2,run.visibleWidth*fit),
      y:style.height/2-style.baseline-9*fit};
  }
  return {mesh, width, layout, paint, wordBounds};
}

function sungStroke() {
  const material = new THREE.ShaderMaterial({
    transparent:true, depthTest:false, depthWrite:false,
    uniforms:{progress:{value:0}, opacity:{value:1}},
    vertexShader:'varying vec2 p; void main(){p=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`varying vec2 p;
      uniform float progress, opacity;
      void main(){
        float edge=1.-smoothstep(.28,.50,abs(p.y-.50));
        float core=1.-smoothstep(.12,.32,abs(p.y-.56));
        float drawn=1.-smoothstep(progress-.012,progress+.008,p.x);
        vec3 ochre=mix(vec3(.73,.59,.37),vec3(1.,.87,.56),drawn);
        gl_FragColor=vec4(mix(vec3(.12,.22,.27),ochre,core),edge*(.65+.35*drawn)*opacity);
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1,1),material);
  mesh.renderOrder = 7;
  return mesh;
}

function titleCard(dark) {
  const canvas = document.createElement('canvas');
  canvas.width = 860; canvas.height = 290;
  const ctx = canvas.getContext('2d');
  ctx.textAlign = 'center';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = dark ? 'rgba(255,248,225,.65)' : 'rgba(26,54,68,.65)';
  ctx.fillStyle = dark ? '#284e61' : '#fff8e8';
  ctx.shadowColor = dark ? '#e6edda' : '#345361';
  ctx.shadowBlur = 5;
  for (const [s,font,spacing,y] of [
    ['快晴','400 156px FilmMincho',16,167], ['Orangestar  feat. 初音ミク','400 33px FilmMincho',2.7,241],
  ]) {
    ctx.font = font;
    ctx.letterSpacing = spacing+'px';
    ctx.lineWidth = 2.1;
    ctx.strokeText(s,430,y); ctx.fillText(s,430,y);
  }
  const mesh = texturePlane(canvas,650,219);
  mesh.renderOrder = 1;
  return mesh;
}

function lowerShade(split,ensemble) {
  const mat = new THREE.ShaderMaterial({
    transparent:true, depthTest:false, depthWrite:false,
    uniforms:{amount:{value:0}},defines:{...(split?{TWO_COLUMNS:1}:{}),...(ensemble?{ENSEMBLE:1}:{})},
    vertexShader:'varying vec2 p; void main(){p=uv; gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:`varying vec2 p;
      uniform float amount;
      void main(){
        float low=1.-smoothstep(.025,.33,p.y);
        float centre=1.-smoothstep(.12,.66,abs(p.x-.5));
        float bed=exp(-pow((p.y-.113)/.111,2.));
        #ifdef TWO_COLUMNS
        low=1.-smoothstep(.025,.31,p.y);
        centre=.64+.28*smoothstep(.15,.47,abs(p.x-.5));
        #endif
        float shade=(low*.38+bed*.19)*(.55+.45*centre)*amount;
        #ifdef ENSEMBLE
        shade*=smoothstep(.079,.125,p.y);
        #endif
        gl_FragColor=vec4(.049,.119,.165,shade);
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2,2),mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = -10;
  return mesh;
}

export async function lettering(renderer, lines, aspect, harbour, linearScene = false, chineseSerif = false, approaching = false, split = false, ensemble = false) {
  await fonts(chineseSerif);
  const airType = buildAirType(harbour, lines, aspect, linearScene);
  const scene = new THREE.Scene(), height = artWidth/aspect, distance = 1350;
  const camera = new THREE.PerspectiveCamera(THREE.MathUtils.radToDeg(2*Math.atan(height/(2*distance))),aspect,1,3000);
  camera.position.z = distance;
  const styles = faces.map((s,i) => chineseSerif && i===1
    ? {...s,font:'560 42px FilmSong',tracking:1.8,stroke:2.1} : s);
  const margin=98, gutter=62, available=artWidth-2*margin-gutter;
  const leftWidth=available*.618, rightWidth=available-leftWidth;
  const leftEdge=margin-artWidth/2,rightEdge=leftEdge+leftWidth+gutter;
  const lanes = styles.map((style,k)=>lyricRow(style,k,split?(k===1?rightWidth:leftWidth):typeWidth,split));
  const shade = lowerShade(split,ensemble);
  const stroke = sungStroke();
  lanes[0].mesh.add(stroke);
  const titles = [titleCard(false),titleCard(true)];
  scene.add(shade, ...lanes.map(row => row.mesh), ...titles);
  let previousLine = -1, previousActive = -2;

  function title(t, index) {
    const mesh = titles[index], opening = index === 0;
    const start = opening ? 8 : 251.5, end = opening ? 20.7 : 263.2;
    mesh.visible = t >= start && t < end;
    if (!mesh.visible) return;
    const a = ease(start,start+1.05,t)*(1-ease(end-1.12,end,t));
    const drift = (t-start)/(end-start);
    mesh.material.opacity = a;
    mesh.position.set(485+22*drift, height*(opening?.16:.29)+9*drift, -30+36*drift);
    mesh.rotation.z = .012*(1-drift);
  }

  function frame(t) {
    let i = lines.findLastIndex(line => line.t0 <= t);
    const next = lines[i+1];
    if (next && t >= next.t0-.14 && (i < 0 || next.t0-lines[i].t1 > .48)) i++;
    const line = lines[i];
    const end = line ? Math.min(line.t1+.29,lines[i+1]?.t0 ?? Infinity) : -Infinity;
    const visible = !!line && t < end;
    shade.visible = visible;
    for (const lane of lanes) lane.mesh.visible = visible;
    if (visible) {
      const active = t < line.t1 ? line.starts.findLastIndex(start => start <= t) : -1;
      if (previousLine !== i) lanes.forEach((lane,k) => lane.layout(line.rows[k]));
      if (previousLine !== i || previousActive !== active) lanes.forEach(lane => lane.paint(active));
      previousLine = i; previousActive = active;
      const lead = i === 0 || line.t0-lines[i-1].t1 > .48;
      const entered = ease(line.t0-(lead?.14:0),line.t0+.23,t);
      const release = end-line.t1 > .19 ? ease(line.t1+.035,end,t) : 0;
      const opacity = (lead ? .36+.64*ease(line.t0-.14,line.t0+.015,t) : 1)*(1-release);
      shade.material.uniforms.amount.value = opacity;
      stroke.visible = active >= 0;
      if (stroke.visible) {
        const word = lanes[0].wordBounds(active);
        const from = line.starts[active], to = line.starts[active+1] ?? line.t1;
        stroke.position.set(word.left+word.width/2,word.y,.1);
        stroke.scale.set(word.width,5,1);
        stroke.material.uniforms.progress.value = .13+.87*Math.min(1,(t-from)/(to-from));
        stroke.material.uniforms.opacity.value = opacity;
      }
      const side = (i < 14 || (i >= 22 && i < 35)) ? -1 : 1;
      lanes.forEach(({mesh,width}, k) => {
        // Small, staggered parallax in the reading plane preserves a stable baseline during a bank.
        const ingress = 1-ease(line.t0-.12+k*.028,line.t0+.24+k*.028,t);
        const lift = split ? [183,155,126][k] : faces[k].lift+(approaching?29:0);
        const baselineOffset = faces[k].baseline-faces[k].height/2;
        const depth = approaching ? -94*(1-ease(line.t0-.14+k*.02,line.t0+.36+k*.02,t)) + 16*release : -9*ingress + 16*release;
        const restY = -height/2+lift+baselineOffset;
        // In two-column mode anchor the reading edge through the tiny lens move.
        const x = split ? (k===1?rightEdge:leftEdge)*(1-depth/distance)+width/2 + side*5*ingress :
          side*(16+5*k)*ingress - side*14*release;
        mesh.position.set(x,
          restY*(approaching?1-depth/distance:1) - (1-entered)*(4+k) + release*(5+k), depth);
        mesh.rotation.y = side*(.018*ingress-.018*release);
        mesh.material.opacity = opacity;
      });
    }
    title(t,0); title(t,1);
    renderer.clearDepth();
    renderer.render(scene,camera);
  }
  frame.beforeScene = airType;
  return frame;
}
