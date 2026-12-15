import * as THREE from 'three';
import {Drawing, seeded} from './geometry.js';
import {skin, rope} from './surfaces.js';
import {boulder,cutter} from './coast.js';
import {ease} from './direction.js';

const tau = 2 * Math.PI;
const ivory = 0xfff0cf, slate = 0x31576a, copper = 0xc06647;
const roofs = [0xc85937, 0xe18253, 0x447d91, 0xcd6a46];
const walls = [ivory, 0xffdda1, 0xc9e6de, 0xf5e7cf];

// The gables run across the ridge. Windows face both the incoming paper plane
// and the reverse angle as it climbs back above the town.
function cottage(g, x, y, z, width, height, style) {
  const half = width / 2, depth = width * .36, eave = y + height;
  const tile = roofs[style % roofs.length], plaster = walls[style % walls.length];
  const crest = eave + width * .24;
  g.box(x, y-.42, z, width+.25, 1.02, depth*2+.25, 0x91836c, 39);
  g.box(x, y+height/2, z, width, height, depth*2, plaster, 49);
  for (const side of [-1, 1]) {
    const end = x + half * side;
    g.tri([end,eave,z-depth],[end,eave,z+depth],[end,crest,z],plaster,49,[side,0,0]);
    const lip = z + (depth+.23)*side;
    g.quad([x-half-.2,eave-.04,lip],[x+half+.2,eave-.04,lip],
      [x+half+.2,crest,z],[x-half-.2,crest,z],tile,3,[0,1,side]);
    g.box(x,eave-.10,lip,width+.42,.15,.10,0x754335,36);
    g.box(x,eave-.22,z+side*depth,width+.15,.10,.13,ivory,49);
    const sill = y+.53*height, pane = z+side*(depth+.045);
    for (const offset of [-.29,0,.29]) {
      const cx = x+offset*width, door = offset===0;
      const w = width*(door ? .15 : .125), h = height*(door ? .69 : .35);
      const cy = door ? y+h/2 : sill;
      g.box(cx,cy,pane,w+.105,h+.13,.11,0xfff4d2,49);
      g.box(cx,cy,pane+.062*side,w,h,.045,door ? 0x205966 : slate,door?36:51);
      if (!door) {
        for (const sign of [-1,1]) g.box(cx+sign*w*.81,cy,pane+.085*side,w*.38,h+.15,.074,0x397f86,36);
        g.box(cx,cy,pane+.094*side,.044,h,.045,ivory,49);
        g.box(cx,cy-h/2-.1,pane+.102*side,w+.24,.085,.24,ivory,49);
      }
    }
    g.box(end+.045*side,sill,z,.11,height*.40,width*.17,slate,51);
    g.box(end+.11*side,sill,z,.046,height*.40,.055,ivory,49);
    g.box(end+.085*side,eave+.13,z,.08,.14,.41,slate,51);
  }
  g.stem([x-half-.24,crest,z],[x+half+.24,crest,z],.084,.084,copper,8,36);
  const chimney = x+.27*width;
  g.box(chimney,crest-.03,z-.38,.34,1.15,.38,plaster,49);
  g.box(chimney,crest+.53,z-.38,.47,.16,.51,0x93563d,36);
}

function pine(g, x, y, z, h, rand) {
  const lean = h*(rand()-.65)*.35;
  g.stem([x,y-.4,z],[x+lean,y+h*.83,z],.055*h,.02*h,0x594d39,7,36);
  const leaves = [0x1d6453,0x237263,0x47814c,0x729445];
  for (let j=0; j<5; j++) {
    const angle = j*2.4, reach = h*(.36-j*.07);
    const px = x+lean+reach*Math.cos(angle), pz = z+reach*Math.sin(angle);
    const py = y+h*(.45+.105*j);
    const radius = h*(.22+.10*rand());
    g.stem([x+lean*.7,py-h*.21,z],[px,py,pz],.028*h,.013*h,0x5f5341,6,36);
    skin(g,9,5,(u,v)=>{
      const a = u*tau, l = Math.PI*(v-.5);
      const r = radius*Math.cos(l)*(1+.12*Math.cos(3*a+j));
      return [px+r*Math.cos(a),py+radius*.60*Math.sin(l),pz+r*.86*Math.sin(a)];
    },(u,v)=>[Math.cos(u*tau),v-.5,Math.sin(u*tau)],leaves[Math.floor(rand()*4)],46);
  }
}

// Narrow rocky points under the plane. The same contour is used for the
// shallow-water gradient and breaker lines in channel.glsl.
export function headlands(g) {
  const rand = seeded(31570);
  for (const side of [-1,1]) {
    const coast = (u,v) => {
      const a = tau*u;
      const r = v*(1+.043*Math.sin(a*7)+.018*Math.cos(a*19));
      const along = 45*r*Math.cos(a);
      const x = side*(65+along), z = -57-.18*along+9.7*r*Math.sin(a);
      const undulation = .5*Math.cos(x*.51)+.33*Math.sin(z*.9+x*.37);
      const top = (3.25+undulation+1.95*Math.sin(x*.135))*(1-v**5);
      return [x,top-.47+.19*Math.sin(18*a)*v,z];
    };
    skin(g,144,23,coast,()=>[0,1,0],0x50896a,43);
    for (let j=0; j<207; j++) {
      const a = (j+rand())/207;
      const [x,y,z] = coast(a,.94+rand()*.084);
      const w = .45+1.37*rand();
      boulder(g,x,y-.09,z,1.29*w,w*(.42+.39*rand()),w,a*tau,rand);
    }
    for (let j=0; j<11; j++) {
      const v = .82-.153*j;
      const [x,y,z] = coast((v<0 ? 1 : .5)+.044*(rand()-.5),Math.abs(v));
      cottage(g,x,y-.27,z,3.7+1.45*rand(),2.08+rand()*1.72,j);
    }
    for (let j=0; j<54; j++) {
      const [x,y,z] = coast(rand(),.48+rand()*.40);
      if (y>.2 && Math.abs(z+57+.18*(Math.abs(x)-65))>2.4) pine(g,x,y-.13,z,1.6+rand()*3.4,rand);
    }
  }
}

function station(g, jetEntry) {
  // A light keeper's cottage on a wider landing, with a low stone return
  // behind the lantern so its red band is readable throughout the bank.
  cottage(g,29.7,1.88,-106.7,5.8,2.85,0);
  g.box(29.7,.77,-106.7,7.42,2.14,6.1,0xb0a496,39);
  g.box(29.7,1.81,-106.7,7.65,.14,6.36,ivory,39);
  // Timber edging, dormer shutters and a shaded porch on the seaward face.
  for (const side of [-1,1]) {
    const end = 29.7+side*3.04;
    for (const offset of [-1,1]) {
      const z = -106.7+offset*2.26;
      g.stem([end,1.9,z],[end,4.7,z],.055,.055,slate,8,36);
      g.box(end,3.38,-106.7+offset*.82,.08,1.19,.44,0x34786b,36);
      for(let j=0;j<7;j++)
        g.box(end+.05*side,2.88+j*.16,-106.7+offset*.82,.06,.042,.41,0x80ab93,36);
      g.stem([end,4.67,z],[end,6.02,-106.7],.067,.067,ivory,8,49);
    }
    g.box(end,2.76,-106.7,.38,.10,1.3,ivory,49);
    g.box(end,4.02,-106.7,.22,.10,1.3,ivory,49);
  }
  for(const dx of [-.92,.92]) {
    const x = 29.7+dx;
    g.stem([x,1.91,-103.62],[x,4.11,-103.62],.046,.046,slate,8,36);
    g.stem([x,3.61,-103.62],[x,4.20,-104.24],.03,.03,slate,8,36);
  }
  for(let j=0;j<7;j++) {
    const x = 28.58+.32*j;
    const fabric = j%2 ? 0x25797e : ivory;
    g.quad([x,4.01,-103.41],[x+.32,4.01,-103.41],[x+.32,4.34,-104.65],
      [x,4.34,-104.65],fabric,37,[0,1,0]);
    g.box(x+.16,3.95,-103.41,.32,.13,.03,fabric,37);
  }
  // The red weather vane and curved ribs catch the last light on the tower.
  const cap = [14,12.08,-100];
  g.stem(cap,[14,12.89,-100],.026,.019,copper,8,36);
  g.tri([14,12.78,-100],[15.21,12.5,-99.89],[14,12.45,-100],0xd24425,37,[0,0,1]);
  for (let j=0;j<12;j++) {
    const a = tau*j/12;
    const point = (rad,h)=>[14+Math.cos(a)*rad,h,-100+Math.sin(a)*rad];
    g.stem(point(1.04,9.25),point(1.36,9.47),.043,.05,0x607671,7,36);
  }
  for (const x of [26.4,33]) {
    g.stem([x,1.87,-103.86],[x,5.1,-103.86],.045,.033,slate,8);
  }
  rope(g,u=>[26.4+6.6*u,5.07-1.9*u*(1-u),-103.86],16,.016,slate);
  for (let i=1; i<11; i++) {
    const u = i/11, x = 26.4+6.6*u, y = 5.06-1.9*u*(1-u);
    g.tri([x-.19,y,-103.86],[x+.19,y,-103.86],[x-.14,y-.45,-103.71],
      [ivory,0xd1482d,0x32748a][i%3],37,[0,0,1]);
  }
  // Iron mooring rings, orange lifebuoys and short maintenance ladders.
  for (const s of [3.4,9.6,24,38]) {
    const at = (along,up,width)=>[14+.92*(s+along)+.392*width,up,-100-.392*(s+along)+.92*width];
    for (const dx of [-.27,.27])
      rope(g,t=>at(dx,1.12+1.22*t,2.69-.62*t*t),8,.032,slate,36);
    for (let i=0;i<5;i++) {
      const t = .215*i;
      g.stem(at(-.27,1.12+1.22*t,2.69-.62*t*t),at(.27,1.12+1.22*t,2.69-.62*t*t),.027,.027,0xc49a67,6,36);
    }
    g.stem(at(.93,1.84,1.91),at(.93,2.91,1.91),.046,.046,slate,8);
    const ring = a=>at(.93+.32*Math.cos(a),2.48+.32*Math.sin(a),2.0);
    for(let j=0;j<24;j++) g.stem(ring(tau*j/24),ring(tau*(j+1)/24),.074,.074,j%6<2?ivory:0xff5526,7,37);
  }
  for (let s=1.7;s<53;s+=1.95) {
    if (jetEntry && Math.abs(s-jetEntry)<.95) continue;
    if (s>11 && s<23) continue;
    const post=(at,h)=>[14+.92*at+.784,h,-100-.392*at+1.84];
    g.stem(post(s,1.86),post(s,2.61),.032,.032,slate,8,36);
    if(s+1.95>11 && s<12) continue;
    if(jetEntry && Math.abs(s+1.95-jetEntry)<.95) continue;
    for (const h of [2.19,2.57])
      rope(g,u=>post(s+1.95*u,h-.30*u*(1-u)),8,.014,slate,36);
  }
}

function shoreGroves(g,rand) {
  // An irregular second rim of rock breaks up the outline of the revetment.
  for(let i=0;i<95;i++) {
    const s=rand()*52, spread=4.62+1.3*rand(), r=.17+.51*rand();
    boulder(g,14+.92*s+.392*spread,-.11,-100-.392*s+.92*spread,
      1.45*r,.79*r,r,rand()*tau,rand);
  }
  for (let i=0;i<33;i++) {
    const a=tau*(i+.3*rand())/33, d=4.65+rand()*1.52;
    if(Math.cos(a)>.4) continue;
    const r=.21+.55*rand();
    boulder(g,14+d*Math.cos(a),-.16,-100+d*Math.sin(a),1.4*r,r*.9,r,a,rand);
  }
  for(let i=0;i<48;i++){
    const x=73+rand()*56, z=-128-9*rand()-Math.abs(x-111)*.29;
    pine(g,x,-.66,z,2.9+4.5*rand(),rand);
    boulder(g,x,.23,z+1,2.6,1.62,2.65,rand()*tau,rand);
  }
}

export function fitOut(bay, paint, jetEntry) {
  const g = new Drawing();
  station(g,jetEntry);
  const rand = seeded(13044);
  shoreGroves(g,seeded(3214));
  // A stepped fishing village on the opposite shore breaks up the skyline.
  for (let i=0;i<16;i++) {
    const x = -107+i*4.3, z = -178+6*Math.cos(i*.57)+rand()*2.3;
    const level = 1.21+1.36*rand();
    g.box(x,level/2-.4,z,4.42,level+.8,7,0xa29883,39);
    if (i%4===1 || i===8) {
      for (let k=0;k<3;k++) pine(g,x+1.63*(k-1),level-.36,z+rand()*3,3+rand()*3.7,rand);
    } else {
      cottage(g,x,level,z,2.52+rand()*1.05,1.75+rand()*1.91,i);
      if(i%3===0) pine(g,x+1.8,level-.12,z-2.45,4.6,rand);
    }
    for (let j=0;j<4;j++) boulder(g,x-1.8+j,0,z+3.6,1.2,.71,1,rand()*tau,rand);
  }
  const town = new THREE.Mesh(g.geometry(),paint);
  town.layers.enable(1);
  bay.group.add(town);
  // The smaller boat has a turquoise jib and a warm ivory mainsail.
  const second = new THREE.Mesh(cutter(true,0x25889d),paint);
  second.layers.enable(1);
  second.scale.setScalar(.70);
  bay.boat.scale.setScalar(.86);
  bay.group.add(second);
  const sail = bay.afloat;
  bay.afloat = t=>{
    sail(t);
    bay.boat.position.x -= 13.5;
    bay.boat.position.z -= 5;
    second.position.set(2.3,.045*Math.sin(t*.93),-81.8);
    second.rotation.set(.02*Math.sin(t),.46,.017*Math.cos(t*.76));
    if(t>=105 && t<118) {
      bay.birds.forEach((bird,i)=>{
        const u = (t-105)/13;
        bird.visible = true;
        bird.position.set(-59+103*u+4*i,9.15+1.83*Math.sin(4*u+i)-1.2*i,-85-17*u-6*i);
        bird.rotation.set(.34+.10*Math.sin(9*u+i),-.72,.32*Math.cos(7*u+i));
      });
    }
  };
  bay.afloat(0);
}

// Leave space for the glider when the next line banks into the shot.
export function typeLift(t) {
  // Keep all four kana inside the frame on their downbeats. Their flight
  // already moves them up as they accelerate past the camera.
  const farewell = ease(99.24,99.84,t)*(1-ease(101.51,102.62,t));
  return -.197*farewell + .18*ease(110.2,111.7,t)*(1-ease(113.9,115.1,t))
       + .235*ease(217.34,218.35,t)*(1-ease(221.5,222.7,t));
}

// Dolly down to keep the paper just above the lyric panel. Only the remainder
// is a lens tilt, so the islands stay on the horizon as the camera clears town.
const local = new THREE.Vector3();
export function frameFlight(camera,plane,t) {
  if (t>=132.28 && t<146.8) {
    const u = ease(132.28,146.8,t);
    camera.position.set(-6.7+6*u,6.3+u,-31.6-3.2*u);
    camera.lookAt(local.set(-9.7-.25*u,-2.14+.84*u,-64));
    camera.rotateZ(.012*(u-.5));
    camera.updateMatrixWorld();
    return;
  }
  if (t>=225.45 && t<240.39) {
    const u = ease(225.45,240.39,t);
    camera.position.addScaledVector(local.set(-9,2.92,11.7),1-.59*u);
    camera.lookAt(local.set(17,1.32+2.88*u,-101.6));
    camera.rotateZ(.012*(.5-u));
    camera.updateMatrixWorld();
    return;
  }
  if (t>=132.28 && t<196.43) return;
  const flight = t<132.28 ? ease(94.42,97.6,t)*(1-ease(129,132.28,t)) : 1-ease(222.5,225.45,t);
  if (!flight) return;
  local.copy(plane.position).applyMatrix4(camera.matrixWorldInverse);
  const half = Math.tan(camera.fov*Math.PI/360);
  // At the release let the plane pass between the four kana and the fixed lyrics.
  const desired = .325+.152*ease(102.3,106.4,t)+.023*Math.sin((t-108)*.72)
      -.066*ease(110,112,t)*(1-ease(113.5,115,t))-.05*ease(217,218.3,t)*(1-ease(221,222.7,t));
  const shift = (-local.z*half*desired-local.y)*flight;
  camera.position.y -= Math.min(camera.position.y-1.82,shift*.72*ease(100.9,105.4,t));
  camera.updateMatrixWorld();
  local.copy(plane.position).applyMatrix4(camera.matrixWorldInverse);
  const tilt = Math.atan2(local.y,-local.z)-Math.atan(half*desired);
  camera.rotateX(flight*tilt);
  camera.updateMatrixWorld();
}
