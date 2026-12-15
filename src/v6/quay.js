import * as THREE from 'three';
import {Drawing,seeded} from './geometry.js';
import {rope} from './surfaces.js';
import {climb,promenade,segments,jet,jetEntry,ferryPier,towerPier,ferryPosition} from './paths.js';

const tau=Math.PI*2;
const stone=0xd8c8ac,cap=0xf9efd9,blue=0x406879,iron=0x375361,oak=0xae7552;
export function ground(x,row,e,slope,hill){
  const cut=Math.max(0,Math.min(1,(Math.abs(x+26)-35)/15));
  // Keep the land behind the seawall and under the street and west stair.
  const edge=Math.max(-26-Math.max(0,x-34)*1.2,e);
  return [[x,-.38,edge-2.8],[x,.16,edge-.25],[x,.18+1.1*slope,edge+3.22],
    [x,.2+1.62*slope,edge+10],[x,2.38,6],[x,2.78,31],
    [x,3.07+cut*(1.11+hill*1.4),46],[x,3.1+cut*(4.9+hill*2.85),63],
    [x,3.16+cut*(2.84+hill*1.75),103]][row];
}
function shutters(g,x,y,z,w,h,nx,nz){
  const at=(a,b,d)=>[x+nz*a+nx*d,y+b,z-nx*a+nz*d];
  const box=(a,b,d,l,t,p,col,kind=0)=>g.box(...at(a,b,d),nx?p:l,t,nx?l:p,col,kind);
  for(const s of [-1,1]){
    box(s*w*.54,h*.50,.066,.079,h+.115,.122,cap);
    const center=s*w*.81;
    for(let i=0;i<9;i++){
      const b=.095+(h-.18)*i/9;
      g.quad(at(center-.19*w,b,.074),at(center+.19*w,b,.074),at(center+.19*w,b+.058,.102),
        at(center-.19*w,b+.058,.102),i%3?0x6094a1:0x77a9af,0,[nx,.44,nz]);
    }
    for(const b of [.18,h-.18]){
      box(center,b,.115,.31*w,.028,.027,iron);
      g.stem(at(s*w*.588,b-.051,.122),at(s*w*.588,b+.056,.122),.017,.017,iron,6);
    }
  }
  box(0,h+.066,.085,w*1.24,.083,.154,cap);
  box(0,-.08,.102,w*1.28,.117,.21,0xe1d2bc);
}
export function front(g,x,y,z,w,h,d){
  // Carry each house to its own footing even where the square steps down.
  if(y>3.2)g.box(x,y-.59,z,w-.018,1.18,d-.022,0xbfaf98,13);
  const levels=h>4.4?2:1,cols=Math.min(4,Math.max(2,Math.floor(w/2.08)));
  for(let j=0;j<levels;j++){
    const sill=y+.62+j*(h-.55)/levels;
    for(const side of [-1,1]){
      for(let i=0;i<2;i++)shutters(g,x+side*w/2,sill,z+(i-.5)*d*.49,.72,1.32,side,0);
      for(let i=0;i<cols;i++){
        if(j===0&&i===0&&side>0)continue;
        const a=x+((i+.5)/cols-.5)*w;
        shutters(g,a,sill,z+side*d/2,side>0?.86:.70,side>0?1.50:1.41,0,side);
      }
    }
  }
  for(const side of [-1,1]){
    const end=z+side*(d*.5+.264);
    const top=y+h;
    g.stem([x-w/2-.16,top-.114,end],[x+w/2+.16,top-.114,end],.046,.047,0x966956,8);
    for(let i=-5;i<=5;i++)g.box(x+i*w*.096,top-.156,end-side*.168,.067,.097,.44,0xa98269,4);
    const px=x+side*(w/2-.16);
    g.stem([px,top-.116,end],[px,top-.38,end-side*.158],.047,.05,blue,7);
    g.stem([px,top-.38,end-side*.158],[px,y+.143,end-side*.158],.051,.048,blue,7);
    for(let k=0;k<4;k++)g.box(px,y+.42+k*(h-.87)/4,end-side*.185,.132,.041,.164,iron);
    if(levels===2){
      const floor=y+.59+(h-.55)/levels;
      const center=x-.24*w;
      g.box(center,floor,end,1.54,.1,.55,cap);
      for(const q of [-1,1]){
        const cx=center+q*.625;
        g.stem([cx,floor-.48,end-side*.27],[cx,floor-.055,end+side*.165],.033,.034,iron,6);
        g.stem([cx,floor,end-side*.23],[cx,floor+.63,end-side*.23],.025,.025,iron,6);
        g.box(cx,floor+.63,end,.052,.052,.515,iron);
      }
      for(let n=-4;n<=4;n++)g.box(center+.156*n,floor+.32,end+side*.23,.031,.64,.031,iron);
      g.box(center,floor+.63,end+side*.23,1.32,.055,.061,iron);
    }
  }
}
function featherPalm(g,x,y,z,h,lean,seed){
  const rng=seeded(seed);
  const trunk=t=>[x+lean*t*t+.155*Math.sin(Math.PI*t),y+h*t,z+.23*Math.sin(t*3.9)];
  for(let j=0;j<32;j++){
    const a=j/32,b=(j+1)/32,r=.265-.124*a;
    g.stem(trunk(a),trunk(b),r,r-.018,j%2?0x906753:0xa47c5b,9,4);
    g.stem(trunk(a),trunk(a+.006),r+.014,r+.012,0x634f40,9,4);
  }
  const [cx,cy,cz]=trunk(1);
  for(let j=0;j<18;j++){
    const a=j*2.39996,dx=Math.cos(a),dz=Math.sin(a);
    const len=(2.59+1.17*rng())*(j<4?.68:1),lift=j<4?2.24:1.53+.56*rng(),droop=.22+j*.109;
    const at=u=>[cx+dx*len*u,cy+lift*Math.sin(2.38*u)-droop*u*u,cz+dz*len*u];
    g.stem(trunk(.92),at(.127),.125,.08,j>13?0x897147:0x597350,7,4);
    rope(g,at,10,.026,0x668043,4);
    for(const sign of [-1,1])for(let k=0;k<21;k++){
      const u=(k+1)/23,base=at(u);
      const spread=(.20+.53*Math.sin(u*Math.PI))*(.75+rng()*.36);
      const reach=.27+u*.13;
      const p=(v,w)=>[base[0]+dx*(reach*v+w)-sign*dz*spread*v,
        base[1]+.104*Math.sin(v*Math.PI)-v*v*(.31+.39*u)-Math.abs(w)*.38,
        base[2]+dz*(reach*v+w)+sign*dx*spread*v];
      const shade=[0x29745e,0x478450,0x65a65e,0x3d7e56,0x78a352][(j+k)%5];
      for(const s of [-1,1]){
        g.tri(base,p(.46,.087*s),p(.51,0),shade,8,[0,1,0]);
        g.tri(p(.51,0),p(.46,.087*s),p(1,0),shade,8,[0,1,0]);
      }
    }
  }
  for(let j=0;j<11;j++){
    const a=j*2.4;
    const p=[cx+.25*Math.cos(a),cy-.25-rng()*.32,cz+.25*Math.sin(a)];
    g.stem(trunk(.987),p,.034,.08,0x98703c,6);
    g.stem(p,[p[0],p[1]-.137,p[2]],.097,.054,0xb68b4d,7);
  }
}
function bed(g,x,y,z){
  for(const [low,hi,r,color] of [[-.09,.21,.635,stone],[.21,.284,.68,cap],[.284,.293,.532,0x624635]]){
    g.stem([x,y+low,z],[x,y+hi,z],r,r,color,16);
  }
  for(let i=0;i<26;i++){
    const a=i*2.4,dx=Math.cos(a),dz=Math.sin(a),p=(r,h,w)=>[x+dx*r-dz*w,y+h,z+dz*r+dx*w];
    g.quad(p(.16,.29,0),p(.37,.48,.087),p(.54,.41+.16*Math.sin(i),0),p(.34,.42,-.075),i%2?0x6c8d3b:0x487846,8,[0,1,0]);
  }
}
export function palm(g,x,y,z,h,lean,seed){
  if(z===-28){y=.63;h+=1.99;}
  if(z===-9.8)x=8.16;
  if(z===-24)x=-21.85;
  bed(g,x,y,z);
  featherPalm(g,x,y+.24,z,h-.24,lean,seed);
}
export function hillPalm(g,x,y,z,h,lean,seed){
  g.stem([x,-15.18,z],[x,y,z],1.06,.81,0xbdaf98,9);
  bed(g,x,y,z);
  featherPalm(g,x,y+.24,z,h-.24,lean,seed);
}

function walkway(g,path,width,rails){
  const spans=segments(path);
  for(const [index,span] of spans.entries()){
    const {a,b,length,ux,uz,at}=span;
    // Meet both handrails on the angle bisector at a turn. Squared ends
    // would run across the inner corner and leave a gap on the outside.
    const miter=other=>other?(other.ux*uz-other.uz*ux)/(1+ux*other.ux+uz*other.uz):0;
    const start=miter(spans[index-1]),end=miter(spans[index+1]);
    function rail(t,w,h){
      const along=w*((1-t)*start+t*end);
      const [x,y,z]=at(t,w,h);
      return [x+along*ux,y,z+along*uz];
    }
    const steps=Math.max(1,Math.ceil(Math.abs(a[1]-b[1])/.165));
    const posts=Math.ceil(length/1.35);
    for(let j=0;j<steps;j++){
      const left=j/steps,right=(j+1)/steps;
      const y=Math.max(at(left)[1],at(right)[1]);
      const point=(t,w,h)=>{const p=at(t,w);p[1]=h;return p;};
      g.quad(point(left,-width,y),point(left,width,y),point(right,width,y),point(right,-width,y),j%4?cap:0xe7d7be,2,[0,1,0]);
      for(const side of [-1,1]){
        const w=side*width;
        g.quad(point(left,w,y),point(right,w,y),point(right,w,-.22),point(left,w,-.22),stone,13);
        const u=side<0?left:right;
        g.quad(point(u,-width,y),point(u,width,y),point(u,width,-.22),point(u,-width,-.22),0xc8b497);
      }
    }
    for(const side of rails){
      const w=side*(width-.082);
      // Fill each half of the outer landing right up to the mitred post.
      for(const t of [0,1]){
        const edge=side*width;
        if((t?end:-start)*edge<=0)continue;
        const inner=at(t,0),corner=at(t,edge),outer=rail(t,edge,0);
        g.tri(inner,corner,outer,cap,2,[0,1,0]);
        g.quad(corner,outer,[outer[0],-.22,outer[2]],[corner[0],-.22,corner[2]],stone,13);
      }
      for(let i=0;i<=posts;i++){
        const t=i/posts;
        if(index&&i===0)continue;
        g.stem(rail(t,w,-.22),rail(t,w,.87),.044,.038,iron,7);
        g.stem(rail(t,w,.846),rail(t,w,.899),.055,.052,0xb8814e,8);
      }
      for(const h of [.31,.83])g.stem(rail(0,w,h),rail(1,w,h),.034,.034,iron,7);
    }
  }
  for(const [x,y,z] of path.slice(1,-1))g.stem([x,-.16,z],[x,y+.008,z],width*.76,width*.76,stone,16);
}

// The upper street is at eye level with each successive terrace garden.
// Carry the soil and the outer brickwork down to the course below the stair.
function hedge(g,x,y,z,seed){
  const rng=seeded(670+seed);
  const greens=[0x23544d,0x387154,0x578442,0x86a04d];
  const petals=[0xffe2ad,0xff9771,0xe26e68];
  g.box(x,y+.081,z,6.79,.17,.68,0x64463a);
  for(let n=0;n<9;n++){
    const cx=x+.756*(n-4),height=.25+.12*rng();
    for(let row=0;row<4;row++){
      const left=Math.max(-3.42,cx-x-.38+(row%2?-.21:0));
      g.box(x+left+.372,y+.136-.22*row,z-.295,.747,.213,.19,row%2?0xbc825e:0xd18b67,13);
    }
    g.box(cx,y+.277,z-.286,.75,.086,.256,cap);
    const root=[cx,y+.14,z];
    const crown=[cx+.12*(rng()-.5),y+.24+height,z];
    g.stem(root,crown,.048,.029,0x654936,6,4);
    for(let branch=0;branch<7;branch++){
      const a=branch*2.4+seed,reach=.24+.14*rng();
      const tip=[crown[0]+reach*Math.cos(a),crown[1]+rng()*.32,crown[2]+reach*Math.sin(a)];
      g.stem(crown,tip,.017,.006,0x74663a,4,4);
      for(let tier=0;tier<3;tier++){
        const b=(tier+1)/3;
        const base=crown.map((v,i)=>v+b*(tip[i]-v));
        for(let j=0;j<7;j++){
          const theta=a+2.39996*j+.82*tier;
          const dx=Math.cos(theta),dz=Math.sin(theta),length=.122+.11*rng();
          const slope=.13+.89*rng()-(tier===0 ? .5 : 0);
          const point=(u,w)=>[base[0]+length*(u*dx-w*dz),base[1]+length*(u*slope-.18*Math.abs(w)),
            base[2]+length*(u*dz+w*dx)];
          const leaf=greens[Math.min(3,tier+(j%3===0?1:0))];
          for(const sign of [-1,1])g.tri(base,point(.53,sign*.34),point(1,0),leaf,8,[dx*.4,1,dz*.4]);
        }
      }
      if(rng()>.29)continue;
      const flower=[tip[0],tip[1]+.128,tip[2]];
      g.stem(tip,flower,.006,.004,0x619253,4,4);
      for(let j=0;j<5;j++){
        const t=j*tau/5;
        const p=(u,v)=>[flower[0]+.072*(u*Math.cos(t)-v*Math.sin(t)),flower[1]+.058*u,flower[2]+.072*(u*Math.sin(t)+v*Math.cos(t))];
        g.quad(flower,p(.72,.45),p(1,0),p(.72,-.45),petals[(seed+n)%3],8,[0,1,-.5]);
      }
    }
  }
}

export function quayside(g){
  walkway(g,climb,1.51,[-1,1]);
  walkway(g,promenade.slice(0,3),1.76,[-1]);
  walkway(g,promenade.slice(3),1.62,[]);
  // The clock tower stairs run along the quay, clear of the central slipway.
  for(let j=0;j<13;j++){
    const y=.63+(j+1)*1.995/13,z=-31.56+(j+.5)*4.76/13;
    g.box(6.64,y-.18,z,1.94,.36,.372,0xe5d7be,2);
    g.box(6.64,y-.024,z-.158,1.96,.054,.063,cap);
  }
  for(let i=0;i<86;i++){
    const z=-24.91-i*.224;
    g.box(4.2,.467,z,2.19,.036,.216,i%4?0xd3a172:0xb08262,4);
    for(const s of [-1,1])g.stem([4.2+s*.84,.482,z],[4.2+s*.84,.49,z],.017,.017,iron,6);
  }
  for(const x of [3.45,4.95])g.box(x,.123,-34.3,.165,.24,19.58,0x775942,4);
  for(let j=0;j<5;j++){
    const z=-28.5-j*3.44;
    for(const sign of [-1,1]){
      if(sign>0&&j<2)continue;
      const x=4.2+sign*1.04;
      g.stem([x,-.46,z],[x,.98,z],.112,.092,0x7f614c,9,4);
      for(let n=0;n<4;n++)g.stem([x,.68+n*.044,z],[x,.723+n*.044,z],.117,.116,0xc1a576,8);
    }
  }
  for(const side of [-1,1]){
    const face=-21+side*1.78;
    const dial=2.63+(6.1-.97)*1.13;
    rope(g,t=>[10.4+.721*Math.cos(t*tau),dial+.721*Math.sin(t*tau),face+.117*side],48,.026,0xb6824b);
    for(let n=0;n<60;n++){
      const p=r=>[10.4+r*Math.sin(n*tau/60),dial+r*Math.cos(n*tau/60),face+.148*side];
      g.stem(p(.564),p(.602),.008,.008,iron,4);
    }
  }
  for(const [j,[x,y,z]] of climb.entries()){
    if(j<2||j>=climb.length-2)continue;
    const base=x+1.79,back=z+5.22;
    g.box(base,y/2-.15,back,6.87,y+.3,6.51,0xaaa18d,13);
    g.box(base,y+1.72,back,5.37,3.45,4.56,0xffe8c3,13);
    for(const side of [-1,1]){
      const t=back+side*2.5;
      const end=base+2.685*side;
      g.tri([end,y+3.44,back-2.28],[end,y+3.44,back+2.28],[end,y+4.64,back],cap,13,[side,0,0]);
      g.box(end,y+1.89,back,.14,1.45,.93,blue,11);
      shutters(g,end,y+1.16,back,.88,1.45,side,0);
      for(let k=0;k<=18;k++){
        const tx=base-2.87+5.74*k/18;
        g.stem([tx,y+3.43,t],[tx,y+4.66,back],.053,.048,0xcd754f,6,3);
      }
      g.box(base,y+3.34,t,5.9,.15,.14,0x99563c,4);
      g.quad([base-2.92,y+3.41,t],[base+2.92,y+3.41,t],[base+2.92,y+4.64,back],[base-2.92,y+4.64,back],0xb56042,3,[0,1,side]);
    }
    for(let i=-1;i<=1;i++){
      g.box(base+i*1.56,y+1.56,back-2.30,.86,1.56,.12,0x39627a,11);
      shutters(g,base+i*1.56,y+.79,back-2.3,.74,1.54,0,-1);
    }
    hedge(g,base,y,back-2.665,j);
  }
}

function launch(){
  const g=new Drawing();
  const p=(t,w,h)=>[w*(.61+.38*Math.sin(Math.PI*t)),h+.19*(2*t-1)**4,2.78-5.56*t];
  for(let i=0;i<18;i++){
    const a=i/18,b=(i+1)/18;
    g.quad(p(a,-1,.48),p(a,1,.48),p(b,1,.48),p(b,-1,.48),i%3?oak:0xbe9464,4,[0,1,0]);
    for(const sign of [-1,1]){
      g.quad(p(a,sign,.48),p(a,sign,.73),p(b,sign,.73),p(b,sign,.48),cap);
      g.quad(p(a,sign,.48),p(b,sign,.48),p(b,.7*sign,-.23),p(a,.7*sign,-.23),blue);
      g.stem(p(a,sign,.735),p(b,sign,.735),.045,.045,oak,7,4);
    }
  }
  for(const t of [0,1])g.quad(p(t,-1,.73),p(t,1,.73),p(t,.7,-.17),p(t,-.7,-.17),blue);
  for(const sign of [-1,1]){
    g.box(sign*.71,.685,.32,.34,.089,2.59,oak,4);
    for(const z of [-.74,1.36])g.box(sign*.71,.56,z,.079,.24,.09,iron);
  }
  g.box(0,.822,-1.41,1.28,.63,.34,cap);
  g.stem([.29,1.08,-1.24],[.29,1.12,-1.041],.051,.059,iron,9);
  rope(g,t=>[.29+.17*Math.cos(t*tau),1.12+.17*Math.sin(t*tau),-1.04],19,.024,oak);
  for(const x of [-.52,.52])g.box(x,1.33,-1.5,.047,.54,.047,iron);
  g.box(0,1.56,-1.5,1.11,.045,.055,iron);
  return g.geometry();
}

export function landing(scene,paint){
  const g=new Drawing();
  walkway(g,ferryPier,1.06,[-1,1]);
  // Finish the stairs on a level landing. Join the ends of the old quay
  // ropes to its handrails, leaving the width of the stair open.
  const [x,y,z]=towerPier;
  g.box(x,y-.12,z,2.21,.24,2.25,stone,39);
  // The keeper's shaded porch has a short timber walk along the water.
  for(let i=0;i<39;i++){
    const px=24.8+.22*i;
    g.box(px,1.801,-103.16,.214,.118,1.98,i%3?0xb48b68:0xc6976d,4);
  }
  g.box(29,1.62,-102.31,8.59,.27,.16,oak,4);
  for(let i=0;i<7;i++){
    const px=24.78+1.4*i;
    g.stem([px,-.44,-102.34],[px,2.51,-102.34],.097,.078,oak,9,4);
    g.stem([px,2.45,-102.34],[px,2.54,-102.34],.091,.091,iron,8);
    if(i<6)rope(g,t=>[px+t*1.4,2.39-.18*Math.sin(Math.PI*t),-102.34],9,.022,0xceaf81);
  }
  for(const sign of [-1,1]){
    for(const end of [-1,1])g.stem([x+sign*.93,-.43,z+end*.93],[x+sign*.93,y-.09,z+end*.93],.088,.083,oak,8,4);
    const end=sign<0?5.6:9.5,head=jetEntry+sign*.978;
    g.stem(jet(head,2),jet(head,2,2.62),.032,.032,iron,8);
    for(const h of [2.19,2.57])rope(g,u=>jet(end+(head-end)*u,2,h-.16*u*(1-u)),8,.014,iron);
  }
  for(let i=0;i<16;i++){
    const a=jet(2.82+2.16*i,-1.99),b=jet(4.98+2.16*i,-1.99);
    g.stem(a,[a[0],2.59,a[2]],.041,.039,iron,8);
    rope(g,u=>[a[0]+(b[0]-a[0])*u,2.56-.25*Math.sin(u*Math.PI),a[2]+(b[2]-a[2])*u],10,.021,0x815f49);
  }
  for(let i=0;i<12;i++){
    const y=2.57+i*.307,x=14+1.54-.028*i;
    g.stem([x,y,-100.22],[x,y,-99.78],.018,.018,iron,6);
  }
  for(const side of [-1,1])g.stem([15.57,2.45,-100+.21*side],[15.19,6.24,-100+.21*side],.025,.025,iron,7);
  const quay=new THREE.Mesh(g.geometry(),paint),boat=new THREE.Mesh(launch(),paint);
  for(const mesh of [quay,boat]){mesh.layers.enable(1);scene.add(mesh);}
  boat.visible=false;
  return boat;
}

export function cruise(t,boat,u=0){
  boat.visible=true;
  ferryPosition(t,u,boat.position);
  boat.rotation.set(.014*Math.sin(t*1.24),-.35*Math.sin(Math.PI*u),.024*Math.cos(t*1.71));
}
