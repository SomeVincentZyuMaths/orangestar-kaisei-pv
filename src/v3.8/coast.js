import * as THREE from 'three';
import {Drawing,seeded} from './geometry.js';
import {skin,turned,rope} from './surfaces.js';

const tau=2*Math.PI;
const cream=0xf4e6cc,teak=0xa77350,bronze=0x817765,rigging=0x667370;
const up=()=>[0,1,0];

export function cutter(summer,jib=0xd59577){
  const g=new Drawing();
  // Each station shares its sheer, boot stripe and gunwale with the deck.
  // The fuller stern and fine bow meet the water below the lowest visible plank.
  const station=u=>{
    const x=-2.93+6.32*u;
    const width=(.32*(1-u)+.99*Math.sin(Math.PI*u)**.81)*(1-.14*u)+.013;
    const deck=.65+.16*(1-u)**2+.43*u**3;
    return [x,width,deck];
  };
  const section=(u,h,side)=>{
    const [x,w,top]=station(u),v=Math.max(0,(h+.43)/(top+.43));
    return [x-(1-v)*(.08+.37*u*u),h,side*w*(.13+.87*Math.sin(Math.min(1,v)*1.38)**.73)];
  };
  const levels=[u=>-.44,u=>.075,u=>.14,u=>station(u)[2]-.17,u=>station(u)[2]-.115,u=>station(u)[2]];
  for(const side of [-1,1]){
    for(let k=0;k<levels.length-1;k++){
      skin(g,40,4,(u,v)=>section(u,levels[k](u)*(1-v)+levels[k+1](u)*v,side),
        ()=>[0,0,side],[0x365458,0xc6a073,0x234858,0xc59555,0x375762][k],36);
    }
    rope(g,u=>section(u,station(u)[2]+.012,side),26,.034,teak,36);
    for(let b=0;b<5;b++){
      const u=.13+b*.17,[x,w,h]=station(u);
      if(b%2===0)g.stem([x,h+.02,side*w*.94],[x+.018,h+.42,side*w*.92],.016,.015,bronze);
    }
    rope(g,u=>{const [x,w,h]=station(.13+.68*u);return [x,h+.40-.048*Math.sin(Math.PI*u*2)**2,side*w*.92];},18,.0095,rigging);
  }
  skin(g,42,4,(u,v)=>{const [x,w,h]=station(u);return [x,h+.022*(1-(2*v-1)**2),w*(v*2-1)*Math.sin(1.38)**.73];},up,0xc39c71,40);
  const flat=(x,y,z,w,h,d,c)=>g.box(x,y,z,w,h,d,c,36);
  const stern=station(0);
  g.quad(section(0,-.23,-1),section(0,-.23,1),section(0,stern[2],1),section(0,stern[2],-1),0x765540,36,[-1,0,0]);
  // Raised cabin trunk, low companionway, and coachroof with a cambered crown.
  for(const side of [-1,1]){
    const z=.56*side;
    g.quad([-.61,.69,z],[1.03,.74,z],[.85,1.11,z*.84],[-.55,1.11,z*.9],cream,36,[0,0,side]);
    for(const x of [-.29,.19,.64]){
      for(const [r,d,c] of [[.113,.014,0xb5985d],[.079,.026,0x355463]]){
        g.stem([x,.934,z*.942],[x,.934,z*.942+side*d],r,r,c,18,36);
      }
    }
  }
  flat(-.57,.89,0,.11,.43,1.06,teak);flat(.94,.90,0,.13,.39,.94,cream);
  skin(g,8,16,(u,v)=>[-.67+1.70*u,1.105+.097*(1-(2*v-1)**2),.60*(2*v-1)],up,cream,36);
  flat(-1.45,.755,0,1.42,.09,.91,0x604b41);
  for(const side of [-1,1])flat(-1.42,.83,side*.43,1.59,.125,.115,teak);
  flat(-2.18,.83,0,.10,.12,.93,teak);flat(-.20,1.21,0,.58,.078,.51,teak);
  for(let i=0;i<4;i++)flat(-.42+.14*i,1.256,0,.032,.022,.45,0xd1ac7f);
  g.stem([.13,.82,0],[.13,6.74,0],.069,.037,0xb39874,12,36);
  if(summer){
    g.tri([.13,6.78,0],[1.27,6.66,.18],[.13,6.49,0],0xd73125,37,[0,0,1]);
    for (const side of [-1,1]) {
      for (const px of [-1.73,-.82,.46]) {
        const [x,w,h]=station((px+2.93)/6.32);
        const z=side*(w+.04);
        g.stem([x,h+.38,side*w*.94],[x,h-.03,z],.011,.011,teak,6,36);
        for (const [offset,radius,color] of [[0,.09,0x344957],[.082,.11,cream],[.35,.085,0x344957]])
          g.stem([x,h-offset,z],[x,h-offset-.084,z],radius,radius,color,10,36);
        g.stem([x,h-.16,z],[x,h-.36,z],.11,.09,cream,10,36);
      }
    }
  }
  g.stem([.13,1.43,0],[-2.63,1.67,.18],.052,.039,teak,12,36);
  const line=(a,b,r,c=rigging,sag=0)=>rope(g,u=>a.map((v,i)=>v+(b[i]-v)*u-(i===1?4*sag*u*(1-u):0)),sag?12:1,r,c);
  line([.13,6.63,0],[3.29,1.04,0],.015);
  line([.13,6.67,0],[-2.81,.85,0],.011);
  for(const side of [-1,1]){
    line([.13,6.60,0],[.00,4.04,.55*side],.011);
    line([.00,4.04,.55*side],[-.47,.71,.97*side],.013);
    line([.13,3.99,0],[.00,4.04,.55*side],.023,bronze);
  }
  for(const main of [true,false]){
    const cloth=(u,v)=>{
      const a=main?[-.035,1.59,0]:[2.96,1.21,-.025];
      const b=main?[-2.58,1.74,.21]:[.48,1.83,-.19];
      const peak=main?[.105,6.43,.01]:[.20,6.03,-.012];
      const width=1-.987*v,belly=Math.sin(Math.PI*u)**.82*width*.61*(.72+.28*Math.sin(Math.PI*v));
      return [a[0]+(peak[0]-a[0])*v+(b[0]-a[0])*u*width-.12*Math.sin(Math.PI*v)*u,
        a[1]+(peak[1]-a[1])*v+(b[1]-a[1])*u*width-.12*Math.sin(Math.PI*u)*width,
        a[2]+(peak[2]-a[2])*v+(b[2]-a[2])*u*width+(main?1:-.77)*belly];
    };
    skin(g,20,24,cloth,()=>[0,0,1],main?0xffeed1:jib,37);
    if(summer && main){
      for(const [a,b,tone] of [[.105,.15,0x195a76],[.171,.188,0xe66838],[.74,.768,0x195a76]])
        skin(g,20,3,(u,v)=>{
          const p=cloth(u,a+(b-a)*v);
          p[2]+=.008;
          return p;
        },()=>[0,0,1],tone,37);
    }
    for(const u of [0,1])rope(g,v=>cloth(u,v),20,.013,main?0xc9b697:0xb27c65,37);
    rope(g,u=>cloth(u,0),18,.017,0xbca383,37);
    for(let k=1;k<7;k++){
      const seam=k/7.4;
      rope(g,u=>{const p=cloth(u,seam+.025*Math.sin(Math.PI*u));p[2]+=.007;return p;},13,.0065,main?0xd1bfa5:0xba876d,37);
    }
    const clew=cloth(1,0);
    line(clew,main?[-1.83,.81,.70]:[-.29,.84,-.90],.012,0x92765c,.038);
    const tell=cloth(.76,.47);
    line(tell,[tell[0]-.20,tell[1]-.09,tell[2]+.07],.011,0x9a493d,.021);
  }
  return g.geometry();
}

const jetX=14,jetZ=-100,dx=.92,dz=-.392;
function jet(s,y,w){return [jetX+s*dx-w*dz,y,jetZ+s*dz+w*dx];}
const wetStone=[0x787a71,0x908b7f,0xa09885,0x79878a,0x9d9c8e,0x7d8783,0xa39485];
export function boulder(g,x,y,z,rx,ry,rz,angle,rand,kind=38){
  const first=g.normal.length;
  const sides=6+Math.floor(rand()*3),shift=rand()*.62,slant=rand()*.22;
  const lower=[],middle=[],upper=[],radii=Array.from({length:sides},()=>.75+.34*rand());
  const topScale=.51+.23*rand(),col=wetStone[Math.floor(rand()*wetStone.length)];
  for(let k=0;k<sides;k++){
    const a=tau*(k+.12*(rand()-.5))/sides+shift;
    for(const [ring,r,h,turn] of [[lower,.85,-.78,.08],[middle,1,.04+.18*rand(),0],[upper,topScale,.75+.22*rand(),.15]]){
      const lx=Math.cos(a+turn)*radii[k]*rx*r+h*rx*slant,lz=Math.sin(a+turn)*radii[k]*rz*r;
      ring.push([x+lx*Math.cos(angle)-lz*Math.sin(angle),y+h*ry,z+lx*Math.sin(angle)+lz*Math.cos(angle)]);
    }
  }
  const top=[x+rx*slant*.53,y+ry*1.02,z+.06*rz];
  for(let k=0;k<sides;k++){
    const n=(k+1)%sides,out=[middle[k][0]-x,.11,middle[k][2]-z];
    g.quad(lower[k],lower[n],middle[n],middle[k],col,kind,out);
    g.quad(middle[k],middle[n],upper[n],upper[k],col,kind,out);
    g.tri(upper[k],upper[n],top,col,kind,[0,1,0]);
  }
  // Round the weathered arrises while keeping the broad fracture planes.
  for(let i=first;i<g.normal.length;i+=3){
    const a=(g.position[i]-x)/(rx*rx),b=(g.position[i+1]-y)/(ry*ry),c=(g.position[i+2]-z)/(rz*rz);
    const f=.38/Math.max(.001,Math.hypot(a,b,c));
    const nx=.70*g.normal[i]+f*a,ny=.70*g.normal[i+1]+f*b,nz=.70*g.normal[i+2]+f*c;
    const len=Math.hypot(nx,ny,nz)||1;
    g.normal[i]=nx/len;g.normal[i+1]=ny/len;g.normal[i+2]=nz/len;
  }
}

function breakwater(g){
  const len=74,half=2.19;
  // A rounded seaward end with a battered wall and an overhanging coping.
  const outline=[];
  for(let k=0;k<=20;k++)outline.push([.18-half*Math.sin(Math.PI*k/20),half*Math.cos(Math.PI*k/20)]);
  outline.push([len,-half],[len,half]);
  for(let i=0;i<outline.length;i++){
    const a=outline[i],b=outline[(i+1)%outline.length];
    const vertex=(q,h,expand)=>jet(q[0]<.18?.18+(q[0]-.18)*expand:q[0],h,q[1]*expand);
    const wallHint=[(a[1]+b[1])*.5*-dz,(i<20?.3:0),(a[1]+b[1])*.5*dx];
    for(const [lo,hi,rl,rh,c] of [[-.25,1.42,1.33,1.01,0xa19e90],[1.42,1.51,1.01,1.065,0xaba591],
      [1.51,1.78,1.065,1.065,0xc9bea6],[1.78,1.86,1.065,1.025,0xd9cdb1]]){
      const a0=vertex(a,lo,rl),b0=vertex(b,lo,rl),a1=vertex(a,hi,rh),b1=vertex(b,hi,rh);
      const hint=i<20?[((a0[0]+b0[0])*.5-jetX),.15,((a0[2]+b0[2])*.5-jetZ)]:wallHint;
      g.quad(a0,b0,b1,a1,c,39,hint);
    }
    g.tri(jet(2,1.86,0),vertex(a,1.86,1.025),vertex(b,1.86,1.025),0xd1c6ae,39,[0,1,0]);
  }
  const rand=seeded(947162);
  for(const side of [-1,1]){
    for(let tier=0;tier<3;tier++){
      let s=-.28+rand();
      while(s<len){
        const radius=.60+.63*rand(),spread=2.42+tier*.96+.28*(rand()-.5);
        const [x,y,z]=jet(s,.91-.41*tier+.30*(rand()-.5),side*spread);
        boulder(g,x,y,z,radius*(1.02+.44*rand()),radius*(.61+.30*rand()),radius*(.75+.40*rand()),rand()*tau,rand);
        s+=radius*(1.09+.45*rand());
      }
    }
  }
  for(let tier=0;tier<3;tier++){
    const radius=2.47+tier*.94;
    for(let k=0;k<Math.ceil(Math.PI*radius/1.15);k++){
      const a=(k+.35*rand())*1.15/radius,r=radius+.19*(rand()-.5);
      const [x,y,z]=jet(.18-r*Math.sin(a),.96-.43*tier+.17*(rand()-.5),r*Math.cos(a));
      const w=.72+.51*rand();boulder(g,x,y,z,w,.66*w,.91*w,rand()*tau,rand);
    }
  }
  for(let i=0;i<98;i++){
    const s=rand()*len,side=rand()>.34?1:-1,r=.24+.29*rand();
    const [x,y,z]=jet(s,.03+rand()*.29,side*(4.44+.54*rand()));
    boulder(g,x,y,z,r*(1+.54*rand()),r*.69,r,rand()*tau,rand);
  }
  const steel=0x687776;
  for(let s=2.4;s<len-2;s+=3.36){
    const a=jet(s,1.87,-1.95),b=jet(s,2.68,-1.95);
    g.stem(a,b,.043,.039,steel,8);
    for(const h of [2.24,2.66])g.stem(jet(s,h,-1.95),jet(s+3.36,h,-1.95),.025,.025,steel,7);
  }
  for(let s=4.83;s<len-2;s+=9.87){
    for(const w of [-.22,.22]){
      g.stem(jet(s,1.86,1.41+w),jet(s,2.13,1.41+w),.087,.10,0x586365,10);
      g.stem(jet(s,2.12,1.41+w),jet(s,2.17,1.41+w),.13,.118,steel,10);
    }
  }
}

function lighthouse(g){
  const x=jetX,z=jetZ,ivory=0xf4e9d0,red=0xb95143,metal=0x526465,copper=0x956449;
  const ring=(lo,hi,a,b,c,kind=41)=>turned(g,x,z,1.86+lo,1.86+hi,a,b,c,kind,64);
  const at=(a,r,h)=>[x+r*Math.cos(a),1.86+h,z+r*Math.sin(a)];
  for(const [lo,hi,ra,rb,c] of [
    [0,.15,1.80,1.80,0xa09a88],[.15,.24,1.80,1.71,0xd4c5a8],[.24,.43,1.66,1.61,0xb9af98],
    [.43,.51,1.63,1.47,ivory],[.51,1.02,1.47,1.38,0xe5d7bc],[1.02,4.20,1.38,1.09,ivory],
    [4.20,5.69,1.09,1.002,red],[5.69,7.30,1.002,.912,ivory],[7.30,7.39,.92,.97,0xcdc5ad],
    [7.39,7.62,.97,1.32,ivory],[7.62,7.70,1.32,1.42,metal],[7.70,7.79,1.42,1.42,copper],
    [7.79,7.83,1.42,1.33,0xd1b88c],[7.82,7.85,1.33,.77,0x6e7570],
    [7.84,8.02,.79,.77,metal],[8.02,8.08,.81,.78,copper]
  ])ring(lo,hi,ra,rb,c);
  for(let i=0;i<28;i++){
    const a=tau*i/28,b=tau*(i+1)/28;
    if(i%2===0){
      g.stem(at(a,1.30,7.8),at(a,1.30,8.52),.028,.026,metal,8);
      g.stem(at(a,.94,7.26),at(a,1.23,7.64),.059,.085,0xb6ad99,8);
    }
    for(const h of [8.15,8.48])g.stem(at(a,1.30,h),at(b,1.30,h),.022,.022,h>8.3?copper:metal,8);
  }
  const window=0x789798;
  for(let i=0;i<12;i++){
    const a=tau*i/12,b=tau*(i+1)/12,mid=(a+b)/2;
    g.quad(at(a,.76,8.08),at(b,.76,8.08),at(b,.76,9.10),at(a,.76,9.10),window,42,[Math.cos(mid),0,Math.sin(mid)]);
    g.stem(at(a,.775,8.055),at(a,.775,9.12),.032,.031,metal,8);
    g.stem(at(a,.774,8.26),at(b,.774,8.26),.014,.014,copper,6);
    g.stem(at(a,.777,8.30),at(b,.777,9.06),.008,.008,metal,6);
  }
  for(const [lo,hi,a,b,c] of [[9.10,9.18,.80,.89,metal],[9.18,9.24,.89,.99,copper],[9.24,9.29,.99,.96,red],
    [9.29,9.43,.96,.76,red],[9.43,9.68,.76,.50,red],[9.68,9.82,.50,.22,red],[9.82,9.88,.22,.12,copper],
    [9.88,10.02,.085,.085,metal],[10.02,10.11,.11,.046,copper],[10.11,10.30,.04,.002,metal]])ring(lo,hi,a,b,c);
  for(let i=0;i<12;i++)rope(g,v=>at(tau*i/12,.965*(1-v)+.19*v-.047*Math.sin(Math.PI*v),9.29+.54*v),6,.011,copper,41);
  // The jambs, shadow gap and lintel project sufficiently to take side light.
  const theta=2.07,fac=(u,h,r)=>[x+Math.cos(theta)*r-Math.sin(theta)*u,1.86+h,z+Math.sin(theta)*r+Math.cos(theta)*u];
  const entry=(u,h,r)=>fac(u,h,r+.134-.090*(h-.46));
  const face=(w,low,h,r,c,k)=>g.quad(entry(-w,low,r),entry(w,low,r),entry(w,h,r),entry(-w,h,r),c,k,[Math.cos(theta),0,Math.sin(theta)]);
  face(.45,.46,2.22,1.376,0x8e8c7c,41);face(.328,.48,2.10,1.398,0x365456,36);
  for(const side of [-1,1])g.stem(entry(side*.426,.45,1.40),entry(side*.426,2.14,1.40),.079,.079,ivory,8);
  rope(g,u=>entry(.425*Math.cos(Math.PI*u),2.14+.28*Math.sin(Math.PI*u),1.40),16,.077,ivory,41);
  for(let j=0;j<3;j++)g.stem(entry(-.30,.85+j*.45,1.420),entry(.30,.85+j*.45,1.420),.017,.017,0x798376,6);
  g.stem(entry(.22,1.33,1.418),entry(.22,1.44,1.45),.023,.022,0xd2aa6a,8);
  for(const [h,r] of [[3.23,1.182],[6.60,.955]]){
    g.stem(fac(0,h,r-.035),fac(0,h,r+.060),.192,.205,0xb79f79,28);
    g.stem(fac(0,h,r+.062),fac(0,h,r+.068),.151,.15,0x65878c,28,11);
    g.stem(fac(-.142,h,r+.073),fac(.142,h,r+.073),.015,.015,metal,7);
  }
  for(const side of [-1,1])
    g.stem(at(2.97+side*.125,1.61,.53),at(2.97+side*.20,1.14,7.78),.022,.022,metal,8);
  for(let i=0;i<25;i++){
    const u=i/25,r=1.61-.47*u,a=.125+.075*u;
    g.stem(at(2.97-a,r,.55+7.22*u),at(2.97+a,r,.55+7.22*u),.018,.018,metal,7);
  }
}

function hillsideHouse(g,x,y,z,w,h,rand){
  const d=w*(.78+.37*rand()),wall=[0xd1c4aa,0xe3d5b9,0xd7d5c2,0xc2c6b9][Math.floor(rand()*4)];
  g.box(x,y-.72,z,w*1.19,1.94,d*1.26,0x929a85,49);
  g.box(x,y+h*.13,z,w,h*1.72,d,wall,49);
  const eave=y+h*.99,ridge=eave+.29*w;
  const roof=[0xb97658,0xab8971,0xc08868,0x979795][Math.floor(rand()*4)];
  for(const side of [-1,1]){
    const a=x+side*w*.555;
    g.quad([a,eave,z+d*.55],[a,eave,z-d*.55],[x,ridge,z-d*.55],[x,ridge,z+d*.55],roof,49,[side,.8,0]);
    g.tri([x-w*.5,eave,z+side*d*.50],[x+w*.5,eave,z+side*d*.50],[x,ridge,z+side*d*.50],wall,49,[0,0,side]);
    g.box(x+side*w*.25,y+h*.63,z+d*.5+.013,w*.119,h*.34,.065,0x788b8c,49);
  }
  if(rand()>.55){
    g.box(x+w*.28,eave+.20*w,z-d*.20,w*.103,.45*w,w*.116,wall,49);
  }else{
    g.box(x-.53*w,y+h*.13,z+.19*d,w*.68,h*1.24,d*.70,wall,49);
    g.box(x-.53*w,y+.78*h,z+.19*d,w*.74,.11,d*.79,roof,49);
  }
}

function island(g,cx,cz,rx,rz,height,seed,settled=false){
  const rand=seeded(seed),phase=Array.from({length:6},()=>rand()*tau);
  const ground=(u,v)=>{
    const a=u*tau,r=Math.max(.001,v);
    const coast=1+.12*Math.sin(3*a+phase[0])+.065*Math.cos(5*a+phase[1])+.033*Math.sin(9*a+phase[2])+.017*Math.sin(17*a+phase[5]);
    const x=cx+rx*r*coast*Math.cos(a),z=cz+rz*r*coast*Math.sin(a);
    const shoulder=Math.max(0,1-r**2.6)**.88;
    const valleys=.61+.20*Math.cos((x-cx)*.066+phase[3]+.68*Math.sin((z-cz)*.095))+
      .12*Math.sin((z-cz)*.094+(x-cx)*.033+phase[4])+.067*Math.cos(x*.175-z*.109);
    const ledge=Math.exp(-((r-.88)**2)/.006)*(.95+.86*Math.sin(3*a+phase[2])**2);
    const folds=Math.sin(x*.26+z*.11+.8*Math.sin(z*.34))*Math.cos(z*.26+phase[3]);
    return [x,-1.31+height*shoulder*valleys+ledge+(1.06*folds+.34*Math.sin(x*.79+z*.52))*Math.sin(Math.PI*r),z];
  };
  skin(g,144,39,ground,up,0x78968d,43);
  // Wind-pruned evergreen groves follow the contour in clumps. Their joined
  // crowns and bare intervals preserve the shape of the ridge from across the bay.
  for(let i=0;i<Math.round(rx*3.7);i++){
    const u=rand(),v=.08+.83*Math.sqrt(rand()),[x,y,z]=ground(u,v);
    if(y<1.42)continue;
    if(settled&&u>.15&&u<.43&&v>.65)continue;
    const radius=.74+1.42*rand(),tone=[0x557767,0x607967,0x638877,0x758b70][Math.floor(4*rand())];
    for(let j=0;j<2+Math.floor(2*rand());j++){
      const a=.7+j*2.40+.44*rand(),r=radius*(.58+.5*rand());
      const [xx,groundY,zz]=ground(u+Math.cos(a)*r/(tau*rx*Math.max(.15,v)),v+Math.sin(a)*r/rz);
      const yy=groundY-.17+.10*rand(),h=r*(.65+.27*rand());
      skin(g,9,4,(s,t)=>{
        const th=s*tau,el=t*2.20-.63;
        const reach=r*Math.cos(el)*(1+.064*Math.sin(3*th+a));
        return [xx+reach*Math.cos(th),yy+h*Math.sin(el),zz+reach*Math.sin(th)*.87];
      },(s,t)=>[Math.cos(s*tau),t,Math.sin(s*tau)],tone,46);
    }
  }
  // A fractured shore shelf catches the light in front of the tree line.
  for(let i=0;i<Math.round(rx*.90);i++){
    const u=rand(),[x,y,z]=ground(u,.918+.06*rand()),r=.60+1.3*rand();
    boulder(g,x,y-.37*r,z,r*1.36,r*.54,r*.80,u*tau+.43,rand,47);
  }
  if(settled){
    for(let row=0;row<3;row++)for(let i=0;i<8-row;i++){
      const u=.188+i*.019+row*.010+(rand()-.5)*.014,v=.85-row*.072+.031*rand();
      const [x,y,z]=ground(u,v);
      hillsideHouse(g,x,y-.12,z,1.04+.88*rand(),.77+.61*rand(),rand);
    }
  }
}

function gull(){
  const g=new Drawing();
  for(const side of [-1,1]){
    const a=[0,.01,-.18],b=[side*.38,.16,-.065],c=[side*.75,.11,.052],tip=[side*1.02,.015,.22];
    const root=[side*.04,-.015,.20],elbow=[side*.42,.13,.14],knuckle=[side*.74,.092,.17];
    g.quad(a,b,elbow,root,0xece5ce,48,[0,1,0]);
    g.quad(b,c,knuckle,elbow,0xd2d0bf,48,[0,1,0]);
    g.tri(c,tip,knuckle,0x677477,48,[0,1,0]);
    g.tri(a,root,[0,-.039,-.31],0xe8dec6,48,[side,0,0]);
    g.tri(root,[side*.105,-.015,.36],[0,-.03,.18],0xb6b6a9,48,[0,1,0]);
  }
  return g.geometry();
}
export function createBay(material,summer=false){
  const g=new Drawing();
  island(g,111,-162,56,42,16,151,true);
  island(g,123,-219,78,43,25,289);
  island(g,57,-267,53,30,14,504);
  island(g,-80,-190,48,21,8.7,372,true);
  island(g,-141,-262,82,39,20,917);
  breakwater(g);lighthouse(g);
  const coast=new THREE.Mesh(g.geometry(),material);
  const hull=cutter(summer),boat=new THREE.Mesh(hull,material),distant=new THREE.Mesh(hull,material);
  const group=new THREE.Group();
  for(const mesh of [coast,boat,distant]){mesh.layers.enable(1);group.add(mesh);}
  distant.scale.setScalar(.48);
  const wings=gull(),birds=[.78,.58].map(size=>{
    const bird=new THREE.Mesh(wings,material);bird.scale.setScalar(size);group.add(bird);return bird;
  });
  const afloat=t=>{
    boat.position.set(-10+.085*Math.sin(.46*t),.046*Math.sin(1.23*t)+.017*Math.cos(.73*t),-59+.047*Math.cos(t*.61));
    boat.rotation.set(.018*Math.sin(1.18*t),-.25+.013*Math.sin(.36*t),.014*Math.cos(.87*t));
    distant.position.set(-42,.04*Math.sin(.91*t+1),-143);
    distant.rotation.set(.018*Math.cos(1.21*t),.77,.011*Math.sin(.79*t));
    birds.forEach((bird,i)=>{
      bird.visible=t>=225.45;
      if(!bird.visible)return;
      const u=(t-225.45)/14.94;
      bird.position.set(43-29*u+3.7*i,13.1+1.2*Math.sin(3.7*u+.6*i)-.90*i,-135-7*u-3.8*i);
      bird.rotation.set(.036*Math.sin(4.6*u+i),1.27+.17*Math.cos(3.1*u+i),-.18+.27*Math.sin(5.1*u+.6*i));
    });
  };
  afloat(0);
  return {group,afloat,boat,birds};
}
