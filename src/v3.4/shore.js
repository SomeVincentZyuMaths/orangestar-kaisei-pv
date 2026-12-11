import {Drawing,seeded} from './geometry.js';
import {boat} from './harbor.js';

const tau=Math.PI*2, floor=3.40;
const cedar=0x795d49, sill=0x555254, slate=0x566779, clay=0xc1a58a;
const snow=0xebe6d8, iron=0x53616a, red=0xc15041, moss=0x86967b;

function cable(g,a,b,sag,r,color=iron){
  const at=u=>[a[0]+(b[0]-a[0])*u,a[1]+(b[1]-a[1])*u-4*sag*u*(1-u),a[2]+(b[2]-a[2])*u];
  let last=a;
  for(let j=1;j<=14;j++){
    const next=at(j/14); g.stem(last,next,r,r,color,5);last=next;
  }
}
function townHouse(g,side,wall,z,long,height,paint,seed) {
  const rnd=seeded(seed), back=wall+side*4.7, ridge=(back+wall)/2, top=floor+height;
  const face=wall-side*.04, close=z+long/2, far=z-long/2;
  g.box(ridge,floor+height/2,z,4.7,height,long,paint,13);
  g.box(wall-side*.014,floor+.37,z,.13,.74,long+.025,0x88908b,16);
  g.box(ridge,top-.12,z,4.84,.21,long+.1,cedar,14);
  const ridgeY=top+1.42, eave=wall-side*.62, outer=back+side*.48;
  for(const edge of [eave,outer]){
    const y=top-.13;
    g.quad([edge,y,far-.29],[edge,y,close+.29],[ridge,ridgeY,close+.29],[ridge,ridgeY,far-.29],
      slate,3,[0,1,0]);
    g.box(edge,y-.048,z,.13,.14,long+.76,0x4e6674);
    for(let zz=far-.23;zz<=close+.29;zz+=.276){
      const lip=0x718392;
      g.stem([edge,y+.005,zz],[ridge,ridgeY+.025,zz],.066,.045,lip,6);
    }
  }
  g.stem([ridge,ridgeY+.04,far-.38],[ridge,ridgeY+.04,close+.38],.125,.125,slate,12);
  for(const zz of [close+.015,far-.015]){
    g.tri([wall,top-.13,zz],[back,top-.13,zz],[ridge,ridgeY,zz],paint,13,[0,0,zz>z?1:-1]);
    g.box(ridge,top+.035,zz,4.74,.16,.07,cedar,14);
  }
  // Street elevation, including recessed glass doors, louvres, transoms,
  // weatherboards and the worn threshold below each entrance.
  const bays=Math.max(2,Math.floor(long/2.25)),cell=(long-.45)/bays;
  const timberStore=side<0&&seed===38, limeStore=seed===37;
  if(timberStore||limeStore){
    const fx=face-side*.085, low=floor+.13, high=top-.17;
    g.quad([fx,low,close],[fx,low,far],[fx,high,far],[fx,high,close],paint,timberStore?22:23,[-side,0,0]);
    for(let j=0;j<=bays;j++){
      const zz=far+.10+j*(long-.20)/bays;
      if(timberStore ||j===0||j===bays)g.box(fx-side*.056,(high+low)*.5,zz,.10,high-low,.082,timberStore?0x56626a:cedar,14);
    }
    g.box(fx-side*.07,low+.03,z,.22,.11,long,0x898e85,16);
    g.box(fx-side*.06,high-.09,z,.17,.13,long+.08,timberStore?0x636c70:cedar,14);
  }
  const windowBays=timberStore||limeStore?0:bays;
  for(let j=0;j<windowBays;j++){
    const mid=far+.22+(j+.5)*cell, door=j===bays-1, wide=cell*.87;
    const bottom=floor+(door?.12:.76), h=door?2.13:1.5;
    g.box(face-side*.065,bottom+h*.5,mid,.13,h+.10,wide+.12,cedar,14);
    g.box(face-side*.143,bottom+h*.51,mid,.043,h-.13,wide-.11,0x68818a,11);
    for(let k=0;k<=6;k++){
      const zz=mid-wide*.47+k*wide*.94/6;
      g.box(face-side*.186,bottom+h*.5,zz,.058,h,k%3===0?.063:.028,sill,14);
    }
    for(const f of [.05,.43,.89])
      g.box(face-side*.18,bottom+h*f,mid,.061,.041,wide,sill,14);
    g.box(face-side*.22,bottom-.045,mid,.39,.095,wide+.16,door?0xa1aaa2:cedar,door?16:14);
    if(!door){
      for(let k=0;k<6;k++)g.box(face-side*.04,floor+.18+k*.105,mid,.12,.081,wide+.10,cedar,14);
    }
    if(height>4.3){
      const yy=floor+3.47;
      g.box(face-side*.07,yy,mid,.1,1.03,wide*.91,sill,14);
      g.box(face-side*.13,yy+.015,mid,.048,.88,wide*.81,0x869492,11);
      for(let k=-2;k<=2;k++)g.box(face-side*.17,yy,mid+wide*k*.15,.035,.96,.038,cedar,14);
    }
  }
  const gutter=eave-side*.075, pipe=face-side*.22, zz=close-.44;
  g.stem([gutter,top-.22,far-.29],[gutter,top-.22,close+.26],.086,.086,0x72777b,10);
  g.stem([gutter,top-.24,zz],[pipe,top-.58,zz],.081,.081,0x79797b,10);
  g.stem([pipe,top-.58,zz],[pipe,floor+.26,zz],.081,.081,0x787574,10);
  for(let y=floor+.4;y<top-.5;y+=1.05)g.box(pipe,y,zz,.19,.048,.19,0x989897);
  for(let k=0;k<2;k++) {
    const h=floor+height*.66+rnd()*.31, zz=far+.38+k*.35;
    g.box(face-side*.14,h,zz,.21,.30,.24,0xa8ac9e,16);
  }
  if(seed%2===0&&!timberStore){
    // A split indigo noren hangs ahead of the glass and casts its own shadow.
    const mid=far+.22+(bays-.5)*cell;
    g.stem([face-side*.34,floor+2.38,mid-cell*.52],[face-side*.34,floor+2.38,mid+cell*.52],.040,.040,cedar,8);
    for(let j=0;j<5;j++){
      const l=mid-cell*.48+j*cell*.193, width=cell*.177;
      const top=floor+2.33, low=top-.56-.04*Math.cos(j);
      const col=j%2?0x567581:0x516b7a;
      for(let k=0;k<4;k++){
        const z0=l+k*width/4,z1=z0+width/4;
        const hem=z=>face-side*(.36+.065*Math.sin((z-l)/width*7.+j));
        g.quad([face-side*.34,top,z0],[face-side*.34,top,z1],[hem(z1),low,z1],[hem(z0),low,z0],col,0,[-side,0,0]);
      }
    }
  }
  if(seed%2===1&&!limeStore){
    const mid=far+cell*.58, y=floor+2.65;
    for(let j=0;j<18;j++)g.stem([face-side*.23,y-.047*j,mid-cell*.41],[face-side*.23,y-.047*j,mid+cell*.41],.022,.022,0xb9a177,6);
    for(const v of [-.29,.29])g.stem([face-side*.25,y+.04,mid+cell*v],[face-side*.25,y-.87,mid+cell*v],.012,.012,cedar,5);
  }
}

function pole(g,x,z,height,next) {
  const y=floor+height;
  g.stem([x,floor-.1,z],[x,y+.21,z],.143,.094,0x747879,15);
  g.box(x,y-.31,z,1.94,.095,.12,iron);
  for(let i=-1;i<=1;i++){
    const xx=x+i*.79;
    for(let j=0;j<3;j++)g.stem([xx,y-.26+j*.07,z],[xx,y-.19+j*.07,z],.10,.063,0xb4bcb9,10);
    if(next)cable(g,[xx,y-.025,z],[next[0]+i*.79,next[1],next[2]],.44,.015);
  }
  for(let j=0;j<8;j++)g.box(x+(j%2?.13:-.13),floor+1.5+j*.39,z,.20,.037,.038,iron);
}

function beacon(g,x,z) {
  const base=1.87, lathe=(lo,hi,a,b,c,kind=21)=>
    g.stem([x,base+lo,z],[x,base+hi,z],a,b,c,42,kind);
  for(const [a,b,ra,rb,c] of [[0,.22,1.78,1.78,0xb0aaa0],[.22,.45,1.60,1.5,snow],
    [.45,4,1.4,1.14,snow],[4,5.46,1.14,1.03,red],[5.46,7.4,1.03,.91,0xfbefe0],
    [7.4,7.58,.92,1.31,snow],[7.58,7.70,1.39,1.39,0x797f7c]])lathe(a,b,ra,rb,c);
  for(let k=0;k<24;k++){
    const a=k*tau/24,b=(k+1)*tau/24;
    const at=(a,r,y)=>[x+r*Math.cos(a),base+y,z+r*Math.sin(a)];
    for(const y of [7.94,8.26])g.stem(at(a,1.26,y),at(b,1.26,y),.023,.023,snow,5);
    if(k%2===0)g.stem(at(a,1.26,7.63),at(a,1.26,8.30),.034,.030,snow,7);
    if(k%3===0)g.stem(at(a,.74,7.73),at(a,.74,8.95),.047,.043,iron,7);
  }
  lathe(7.72,7.91,.81,.77,red);lathe(7.91,8.86,.72,.72,0x66949b,11);
  lathe(8.86,9.04,.82,.85,red);lathe(9.04,9.58,.90,.18,red);
  lathe(9.57,9.81,.12,.026,iron);
  g.box(x,base+1.38,z+1.33,.93,1.96,.10,0xb3aca0,16);
  g.box(x,base+1.36,z+1.395,.75,1.79,.052,0x596b6a,14);
  g.box(x+.25,base+1.33,z+1.437,.038,.16,.048,0xb1a37c);
  for(const h of [3.05,6.42]){
    const radius=h>5?.97:1.20;
    g.stem([x,base+h,z+radius-.045],[x,base+h,z+radius+.034],.195,.195,0x687779,20);
    g.stem([x,base+h,z+radius+.034],[x,base+h,z+radius+.042],.147,.147,0x8ba5a4,20,11);
  }
  for(const zz of [-.21,.21])
    g.stem([x-1.52,base+.36,z+zz],[x-1.19,base+7.65,z+zz],.027,.027,iron,8);
  for(let j=0;j<24;j++){
    const u=j/24;
    g.stem([x-1.52+.33*u,base+.48+u*7.10,z-.23],[x-1.52+.33*u,base+.48+u*7.10,z+.23],.023,.023,iron,7);
  }
}

function headland(g,cx,cz,radius,span,top,seed) {
  const rnd=seeded(seed), rings=37, steps=124;
  const phases=Array.from({length:7},()=>rnd()*tau);
  const ridge=a=>1+.13*Math.sin(3*a+phases[0])+.09*Math.sin(7*a+phases[1])+.04*Math.cos(11*a+phases[2]);
  const terrain=(a,r)=>{
    const edge=ridge(a);
    const x=cx+radius*r*edge*Math.cos(a), z=cz+span*r*edge*Math.sin(a);
    const hump=Math.pow(Math.max(0,1-r*r),1.1);
    const fold=.71+.20*Math.sin(x*.09+z*.053+phases[3])+.09*Math.sin(z*.118+phases[4]);
    const cuts=Math.sin(x*.34+1.4*Math.sin(z*.074))*Math.cos(.29*z+phases[1])*.72
      +.36*Math.sin(.74*x-.40*z+phases[2]);
    return [x,Math.max(-.69,top*hump*fold+cuts*Math.sin(Math.PI*r)+.73*Math.sin(a*17+phases[5])*r*r-.48),z];
  };
  const vertex=(i,j)=>terrain(i%steps*tau/steps,j/rings);
  for(let j=0;j<rings;j++)for(let i=0;i<steps;i++){
    const a=vertex(i,j),b=vertex(i+1,j),c=vertex(i+1,j+1),d=vertex(i,j+1);
    g.quad(a,b,c,d,0x678777,19,[0,1,0]);
  }
  const foliage=[0x436b5c,0x567d64,0x73916a,0x5b7964,0x4a7468];
  for(let j=0;j<Math.round(radius*15);j++){
    const a=rnd()*tau,r=.23+.74*Math.sqrt(rnd());
    const [x,y,z]=terrain(a,r);
    if(y<1.05)continue;
    const h=.65+rnd()*1.70,w=.70+rnd()*1.31,c=foliage[Math.floor(rnd()*foliage.length)];
    const tip=[x+.16*w,y+h,z-.17*w], twist=rnd()*tau;
    for(let k=0;k<7;k++){
      const a=twist+k*tau/7,b=a+tau/7;
      const at=(ang,rad,alt)=>[x+w*rad*Math.cos(ang),y+alt*h,z+w*.87*rad*Math.sin(ang)];
      g.quad(at(a,.72,-.25),at(b,.72,-.25),at(b,1,.37),at(a,1,.37),c,20,[Math.cos(a),.28,Math.sin(a)]);
      g.tri(at(a,1,.37),at(b,1,.37),tip,c,20,[Math.cos(a),.85,Math.sin(a)]);
    }
  }
}

function jetty(g){
  const x0=14,z0=-100,length=71,dx=.92,dz=-.392;
  const p=(s,h,w)=>[x0+s*dx-w*dz,h,z0+s*dz+w*dx];
  const span=(s,t,w,y,col,kind)=>{
    g.quad(p(s,y,-w),p(t,y,-w),p(t,y,w),p(s,y,w),col,kind,[0,1,0]);
    for(const side of [-1,1])
      g.quad(p(s,-.16,side*(w+.80)),p(t,-.16,side*(w+.80)),p(t,y,side*w),p(s,y,side*w),col,kind,[-dz*side,.18,dx*side]);
  };
  span(-2.75,length,2.63,1.86,0xadb1a6,16);
  g.quad(p(-2.75,-.21,-3.42),p(-2.75,-.21,3.42),p(-2.75,1.86,2.63),p(-2.75,1.86,-2.63),0xabb2a7,16,[-dx,0,-dz]);
  const rnd=seeded(97103);
  for(let s=-1.7;s<length-.5;s+=1.44){
    const yy=1.03+rnd()*.32,ww=3.18+rnd()*.23;
    const a=p(s,.20,ww+.55),b=p(s+.72,yy,ww),c=p(s+1.29,.65,ww+.26),d=p(s+.67,.05,ww+.83);
    g.quad(a,b,c,d,[0x929a98,0xb2b4a8,0x939e99][Math.floor(rnd()*3)],16,[0,.5,1]);
    g.stem(p(s,1.88,-2.18),p(s,2.12,-2.18),.06,.056,0x879087,7);
  }
  for(let s=1.75;s<length-3;s+=3.4){
    for(const h of [2.25,2.62])g.stem(p(s,h,-2.18),p(s+3.4,h,-2.18),.032,.032,iron,6);
    g.stem(p(s,1.89,-2.18),p(s,2.65,-2.18),.047,.044,iron,8);
  }
  for(let s=6;s<length;s+=9){
    g.stem(p(s,1.85,1.9),p(s,2.27,1.9),.14,.12,sill,12);
    g.stem(p(s,2.25,1.9),p(s,2.33,1.9),.16,.16,iron,12);
  }
  beacon(g,x0,z0);
}

function offshore(g){
  jetty(g);
  headland(g,108,-178,67,37,23,520);
  headland(g,146,-228,79,42,35,921);
  headland(g,-150,-253,77,31,16,388);
  headland(g,65,-259,37,16,12,710);
}
export function buildOffshore(){
  const g=new Drawing();
  offshore(g);
  return g.geometry();
}
export function buildWaterfront() {
  const g=new Drawing();
  g.box(0,1.65,23,25,3.50,43,0x727e82,15);
  for(const side of [-1,1]){
    for(let j=0;j<4;j++){
      const zz=7.9+j*9.05+(side<0?.6:0);
      townHouse(g,side,side*(6.20+(j%2)*.38),zz,8.55,
        [4.62,4.05,5.03,4.14][(j+(side>0?1:0))%4],[0xd0c7ab,0xe1d4b5,0xc8c5ae,0xdcceaf][j],37+j);
    }
    g.box(side*5.7,3.44,20,.68,.08,36.6,0x979b92,16);
    for(let zz=4;zz<38;zz+=.68)
      g.box(side*5.27,3.413,zz,.27,.025,.55,0x565f61);
    pole(g,side*5.45,23.1,7.67,[side*5.24,10.51,2.4]);
    pole(g,side*5.24,2.4,7.13);
    g.stem([side*5.28,2,-2.1],[side*5.28,9.94,-2.1],.079,.054,iron,10);
  }
  cable(g,[-5.28,9.89,-2.1],[5.28,9.89,-2.1],.71,.021);
  for(let i=0;i<21;i++){
    const z=1.25-i*.65,y=floor-.143*(i+1);
    g.box(0,y-1.05,z,7.5,2.1,.67,0xb5b4a7,16);
    g.box(0,y-.022,z+.27,7.48,.052,.075,0xc9c7b8);
  }
  for(const side of [-1,1]){
    g.box(side*9.9,1.03,-6.2,12.5,2.15,16,0x9ba39b,16);
    for(let j=0;j<9;j++){
      const x=side*(4+j*.99);
      g.stem([x,2.12,-13.82],[x,2.72,-13.82],.052,.046,iron,8);
      if(j>0)g.stem([x-side*.99,2.69,-13.82],[x,2.69,-13.82],.031,.031,iron,7);
    }
  }
  // The folded paper sits at 4.429 m. Its keel just clears the seat at 4.28 m.
  for(const x of [-4.82,-2.69]){
    g.box(x,3.77,16,.23,.74,.67,0x647375,16);
    g.box(x,4.12,16,.33,.10,.91,iron);
  }
  for(let i=0;i<5;i++){
    const z=15.59+i*.205;
    g.box(-3.74,4.21,z,3.12,.14,.191,i%2?0xb49874:0xbca47f,4);
    for(const x of [-4.80,-2.69])g.stem([x,4.281,z],[x,4.290,z],.019,.018,iron,7);
  }
  for(const [x,z] of [[-4.99,17.55],[-5.14,12.3],[5.22,9.88]]){
    g.stem([x,floor,z],[x,floor+.53,z],.30,.44,clay,28);
    g.stem([x,floor+.48,z],[x,floor+.56,z],.46,.46,0xb49575,28);
    g.stem([x,floor+.55,z],[x,floor+.565,z],.405,.405,0x5c5949,23);
  }
  boat(g,-10,-59,1.14,1);boat(g,26,-75,.78,-1);boat(g,-31,-110,.86,1);
  offshore(g);
  return g.geometry();
}
