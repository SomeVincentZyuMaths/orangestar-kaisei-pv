import {seeded} from './geometry.js';
import {rope,turned,skin} from './surfaces.js';
import {curveX,curveY} from './paths.js';

const tau=2*Math.PI;
const iron=0x374855,brass=0xc58b54,wood=0x996044;
const leaf=[0x29605b,0x48845a,0x6a9141,0x417653,0x608d68];
const bloom=[0xd85374,0xfb8395,0xb53165,0xf56d8e];

function shelf(g,side){
  for(const z of [2.24,2.72]){
    const p=(x,y)=>[side*x,y,z];
    g.box(3.17*side,3.04,z+.12,.34,.73,.36,iron);
    g.box(3.2*side,3.08,2.748,.31,.69,.046,iron);
    g.stem(p(3.16,3.25),p(1.31,3.25),.044,.036,iron,8);
    g.stem(p(3.17,2.76),p(1.69,3.26),.038,.029,iron,8);
    rope(g,t=>p(2.64+.26*Math.cos(t*tau),3.09+.116*Math.sin(t*tau)),16,.013,brass);
    for(const h of [2.81,3.21])g.stem(p(3.01,h),p(2.962,h),.056,.044,brass,6);
  }
  // Through-bolts tie both brackets back into the arch reveal at z=2.75.
  for(const z of [2.19,2.48,2.77]){
    g.box(side*2.18,3.34,z,1.92,.095,.278,wood,4);
    for(const x of [1.36,2.91])g.stem([side*x,3.38,z],[side*x,3.397,z],.019,.017,brass,8);
  }
  for(const z of [2.08,2.89])g.box(side*2.2,3.418,z,1.95,.13,.038,0x704336,4);
}

function vessel(g,x,r,h,rectangular){
  const y=3.391,z=2.49;
  if(rectangular){
    g.box(x,y+.038,z,2*r,.076,.60,0x9c5641);
    for(const side of [-1,1]){
      g.box(x,y+h/2,z+side*.278,2*r,h,.059,0xc8714f);
      g.box(x+side*(r-.031),y+h/2,z,.065,h,.54,0xc57858);
      g.box(x,y+h-.027,z+side*.29,2*r+.025,.07,.077,0xf1ab73);
      g.box(x+side*r,y+h-.027,z,.067,.07,.61,0xe28b64);
    }
    g.box(x,y+h-.085,z,2*r-.08,.045,.51,0x523d33);
    for(let j=-4;j<=4;j++)g.box(x+.145*j,y+.145,z+.312,.024,.14,.019,0xe49f77);
  }else{
    for(const [lo,hi,a,b,color] of [[0,.1,.63,.65,0x743d37],[.1,.17,.69,.69,0xb05d42],
      [.17,.82,.67,.92,0xd4784f],[.82,.91,.94,1,0xb5543a],[.91,1,1,.97,0xeb9163],
      [1,1,.97,.83,0xf4a972],[.85,1,.79,.83,0x9c4e37]]){
      turned(g,x,z,y+lo*h,y+hi*h,r*a,r*b,color,0,32);
    }
    g.stem([x,y+h-.09,z],[x,y+h-.05,z],r*.82,r*.82,0x49372d,22);
    turned(g,x,z,y+.58*h,y+.63*h,r*.835,r*.858,0xf9be87,0,32);
  }
  return y+h-.067;
}

function spray(g,x,soil,span,side,index,rng){
  const phase=rng()*tau;
  const startX=x+span*(rng()-.5),startZ=2.48+.18*(rng()-.5);
  const endX=startX+.17*Math.cos(phase);
  const endZ=(index%3?2.934:2.053)+.15*rng()*(index%3?1:-1);
  const fall=.62+1.10*rng()**1.5+.18*Math.cos(index*2.4);
  const at=t=>{
    const u=Math.min(1,t*3.1),v=Math.max(0,(t-.32258)/.67742);
    return [startX+(endX-startX)*u+v*(.175*Math.sin(phase+v*6)-side*.13),
      soil-.025+.11*u+(.11+.066*Math.sin(phase))*Math.sin(u*Math.PI)-fall*v,
      startZ+(endZ-startZ)*u+.075*v*Math.cos(v*4+phase)];
  };
  let root=at(0);
  for(let n=1;n<=16;n++){
    const t=n/16,base=at(t);
    g.stem(root,base,.011-.006*t,.010-.006*t,0x62543c,4,60);
    root=base;
    const angle=phase+n*2.39996,dx=Math.cos(angle),dz=Math.sin(angle);
    const tip=[base[0]+.052*dx,base[1]+.038,base[2]+.052*dz];
    g.stem(base,tip,.004,.003,0x5c743d,4,60);
    const flower=n>4 && (n+index)%5<=1;
    for(let k=0;k<(flower?3:1);k++){
      const a=angle+k*tau/3,l=flower?.082:.113+.079*rng(),w=l*.36;
      const px=Math.cos(a),pz=Math.sin(a),v=flower?.72:-.25+.54*rng();
      const p=(f,q)=>[tip[0]+px*f*l-pz*q*w,tip[1]+v*f*l+.032*Math.sin(f*Math.PI)-.017*Math.abs(q),tip[2]+pz*f*l+px*q*w];
      const color=flower?bloom[(n+k+index)%4]:leaf[(n+index)%5];
      for(const sign of [-1,1]){
        g.tri(tip,p(.44,sign),p(.5,0),color,flower?59:58,[0,1,.5]);
        g.quad(p(.5,0),p(.44,sign),p(.75,sign*.58),p(1,0),color,flower?59:58,[0,1,.5]);
      }
    }
    if(flower)g.stem(tip,[tip[0],tip[1]+.043,tip[2]],.009,.012,0xffdc93,4,60);
  }
}
export function planters(g,lamp){
  const rng=seeded(4260);
  for(const side of [-1,1])shelf(g,side);
  for(const [x,r,h,count] of [[-1.69,.303,.44,12],[-2.49,.34,.54,15],[2.12,.78,.31,26]]){
    const soil=vessel(g,x,r,h,x>0);
    for(let j=0;j<32;j++){
      const px=x+(rng()-.5)*r*1.28,pz=2.49+.23*(rng()-.5);
      g.stem([px,soil,pz],[px,soil+.03,pz],.021,.013,j%2?0x9a6744:0x754636,5);
    }
    for(let j=0;j<count;j++)spray(g,x,soil,x>0?1.37:r,Math.sign(x),j,rng);
  }
  g.box(-2.20,5.44,2.5,.23,.14,.72,iron);
  g.stem([-2.2,4.88,2.29],[-2.2,5.42,2.29],.043,.046,iron,12);
  g.stem([-1.98,3.255,2.4],[-1.98,3.31,2.4],.076,.081,brass,12);
  const start=g.surface.length;
  lamp(g,-1.98,2.19,2.4,1.092);
  for(let i=start;i<g.surface.length;i++)g.surface[i]+=10;
}

export function smallDome(g,x,y,z,r,color){
  turned(g,x,z,y-.09,y+.10,r*1.06,r*1.02,0xe6dccc,0,24);
  skin(g,24,9,(u,v)=>{
    const a=u*tau,b=v*1.569;
    return [x+Math.cos(a)*r*Math.cos(b),y+.1+.81*r*Math.sin(b),z+Math.sin(a)*r*Math.cos(b)];
  },(u,v)=>[Math.cos(tau*u),v,Math.sin(tau*u)],color,44);
  g.stem([x,y+.8*r,z],[x,y+.81*r+.19,z],.062,.016,brass,7);
}
export function potSupport(g,x,y,z,size){
  if(y>0)g.box(x,.017,z,.66*size,.046,.66*size,0xb59072);
  else g.box(x,y-1.25,z,.63*size,2.38,.6*size,0xe2d7c0,0);
}
export function hill(g){
  // A solid rear wall, soffits and a shaded path out through the back.
  g.box(0,-7.78,3.95,15.54,15.55,11.13,0xe2d8c5,13);
  for(const side of [-1,1]){
    g.box(side*4.24,2.71,5.07,1.38,5.42,4.32,0x456f85,32);
    for(let i=0;i<4;i++){
      const z=3.55+i*.98;
      g.box(side*3.54,2.64,z,.32,5.31,.24,0x437891,32);
      g.box(side*3.54,.15,z,.54,.3,.49,0xe3d9c6);
      g.box(side*3.54,5.09,z,.59,.29,.48,0x6a9baa,32);
    }
    g.box(side*5.66,.39,9.36,4.11,.79,.28,0xe9dec2);
    g.box(side*5.66,.82,9.36,4.14,.10,.35,0xfff2d6);
  }
  for(let j=0;j<9;j++)g.box(0,5.3,3.03+.445*j,7.46,.19,.154,0x30556a,32);
  for(const side of [-1,1]){
    for(let i=0;i<67;i++){
      const z=-16.55-i*.6;
      const at=v=>[curveX(v)+side*(1.82-.005*i),curveY(v),v];
      const [x,y]=at(z);
      g.box(x,y+.131,z-.30,.18,.48,.67,0xe4d5bf);
      g.box(x,y+.39,z-.30,.21,.055,.67,0xffedda);
      if(i%4===0)g.stem([x,y+.36,z],[x,y+.91,z],.036,.028,iron,6);
      const next=at(z-.6);
      g.stem([x,y+.9,z],[next[0],next[1]+.9,z-.6],.03,.03,iron,6);
    }
  }
  // Extend the stone flight under the deck lip, including the two corner gaps.
  g.box(.53,-.24,-3.53,3.79,.10,.64,0xe0d9c7,2);
  g.box(.53,-4.53,-16.48,3.72,.31,.53,0xd9ceb7,2);
}
