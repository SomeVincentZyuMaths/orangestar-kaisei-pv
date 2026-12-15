import {Drawing, seeded} from './geometry.js';

let rand=seeded(190817);
const pick=a=>a[Math.floor(rand()*a.length)], TAU=Math.PI*2;
const chalk=0xf9f1dd, milk=0xfff7e6, stone=0xe5ded0, blue=0x638b9b, ink=0x365768;
const lime=[0xfff8eb,0xf5ecdc,0xffefd9,0xeae8ee,0xf5eadc,0xfff4df];
const terracotta=[0xee9a74,0xfaac81,0xea926f,0xd08372,0xf4af8c];
const shutter=[0x689ba2,0x7badb4,0x80a8b9,0x9a9bb2,0x6ea5a2];
const leaf=[0x548c85,0x629c8d,0x82ad8c,0x447e79,0x75a694];

function arch(g,x,y,z,r,spring,width,thick,front,trim,roof) {
  const top=spring+r+.62, mid=y+spring, n=z+thick/2, f=z-thick/2;
  const pier=(width-2*r)/2;
  for (const sign of [-1,1]) {
    const px=x+sign*(r+pier/2);
    g.box(px,y+spring/2,z,pier,spring,thick,front);
    g.box(px,y+.16,z,pier+.21,.32,thick+.2,trim);
    g.box(px,mid-.1,z,pier+.18,.19,thick+.18,trim);
    g.box(px,mid-.28,z,pier+.10,.065,thick+.1,trim);
  }
  const p=(a,rr,zz)=>[x+rr*Math.cos(a),mid+rr*Math.sin(a),zz];
  const segments=32;
  for (let i=0;i<segments;i++) {
    const a=i*Math.PI/segments,b=(i+1)*Math.PI/segments;
    for (const [zz,norm] of [[n,1],[f,-1]]) {
      const A=p(a,r,zz),B=p(b,r,zz);
      g.quad(A,B,[B[0],y+top,zz],[A[0],y+top,zz],front,0,[0,0,norm]);
      const arc=zz+norm*.038;
      g.quad(p(a,r,arc),p(b,r,arc),p(b,r+.22,arc),p(a,r+.22,arc),trim,0,[0,0,norm]);
      if(i%3===1) {
        const seam=.011;
        g.quad(p(a,r,arc+norm*.006),p(a+seam,r,arc+norm*.006),p(a+seam,r+.22,arc+norm*.006),p(a,r+.22,arc+norm*.006),front);
      }
    }
    g.quad(p(a,r,n),p(b,r,n),p(b,r,f),p(a,r,f),front,0,[-Math.cos(a),-Math.sin(a),0]);
  }
  for (const sign of [-1,1]) g.box(x+sign*(r+pier/2),mid+(top-spring)/2,z,pier,top-spring,thick,front);
  if(roof) {
    g.box(x,y+top+.095,z,width+.035,.19,thick+.26,trim);
    g.box(x,y+top+.22,z,width+.05,.10,thick+.34,front);
  }
}

function window(g,x,y,z,w,h,face,wood,withShutters=true) {
  const [nx,nz]=face, p=(u,v,d)=>[x+u*nz+d*nx,y+v,z-u*nx+d*nz];
  const glass=g.detailedSurfaces?11:0;
  const panel=(l,b,r,t,depth,col,kind=0)=>g.quad(p(l,b,depth),p(r,b,depth),p(r,t,depth),p(l,t,depth),col,kind,[nx,0,nz]);
  panel(-w*.60,-.10,w*.60,h+.13,.014,stone);
  panel(-w*.52,-.01,w*.52,h+.04,.028,ink);
  panel(-w*.46,.055,w*.46,h-.045,.036,0x79a3ae,glass);
  panel(-w*.43,.09,-w*.035,h*.54,.043,0x8ab9c4,glass);
  panel(w*.025,h*.57,w*.44,h*.93,.043,0xb9d1ca,glass);
  g.quad(p(-w*.43,h*.65,.047),p(w*.40,h*.81,.047),p(w*.40,h*.85,.047),p(-w*.43,h*.69,.047),0xc4d7d2,glass,[nx,0,nz]);
  panel(-.027,.03,.027,h,.052,chalk);panel(-w*.49,h*.55,w*.49,h*.55+.05,.054,chalk);
  panel(-w*.63,-.115,w*.63,-.02,.07,milk);
  g.quad(p(-w*.64,-.03,.015),p(w*.64,-.03,.015),p(w*.64,-.03,.19),p(-w*.64,-.03,.19),milk,0,[0,1,0]);
  g.quad(p(-w*.64,-.10,.19),p(w*.64,-.10,.19),p(w*.64,-.03,.19),p(-w*.64,-.03,.19),stone,0,[nx,0,nz]);
  if(!withShutters)return;
  for (const s of [-1,1]) {
    const c=s*w*.81, half=w*.226;
    panel(c-half,.025,c+half,h-.025,.05,wood);
    for(let v=.16;v<h-.07;v+=.185) panel(c-half+.032,v,c+half-.032,v+.034,.066,0x608492);
    panel(c-half+.035,h-.12,c+half-.04,h-.067,.066,0xb9cbc3);
  }
}

function roof(g,x,y,z,w,d,height,color) {
  const l=x-w/2-.21,r=x+w/2+.21,f=z-d/2-.24,n=z+d/2+.24;
  g.tri([l,y,z],[l,y,f],[l,y+height,z],milk,0,[-1,0,0]);
  g.tri([l,y,n],[l,y+height,z],[l,y,z],milk,0,[-1,0,0]);
  g.tri([r,y,f],[r,y,n],[r,y+height,z],chalk,0,[1,0,0]);
  g.quad([l,y,n],[r,y,n],[r,y+height,z],[l,y+height,z],color,3,[0,1,1]);
  g.quad([r,y,f],[l,y,f],[l,y+height,z],[r,y+height,z],color,3,[0,1,-1]);
  g.stem([l,y+height+.018,z],[r,y+height+.018,z],.105,.105,color,8);
  g.box(x,y-.04,n,w+.53,.15,.16,0xcc8f7b);
  for(let xx=l+.06;xx<r;xx+=.31){
    const py=y+.026;
    const warm=terracotta[Math.floor(rand()*terracotta.length)];
    g.stem([xx,py,n+.035],[xx,py+height,z],.056,.058,warm,5);
    g.stem([xx,py,f-.035],[xx,py+height,z],.056,.057,warm,5);
  }
}

function doorway(g,x,y,z,w,h,wood) {
  const spring=y+h-w*.5,r=w*.5;
  g.box(x,y+(spring-y)*.5,z+.05,w,spring-y,.10,wood);
  for(let j=0;j<18;j++){
    const a=j*Math.PI/18,b=(j+1)*Math.PI/18;
    const p=(theta,rad,offset)=>[x+Math.cos(theta)*rad,spring+Math.sin(theta)*rad,z+offset];
    g.tri([x,spring,z+.102],p(a,r,.102),p(b,r,.102),wood,0,[0,0,1]);
    g.quad(p(a,r,.115),p(b,r,.115),p(b,r+.12,.115),p(a,r+.12,.115),j%3?stone:chalk,0,[0,0,1]);
  }
  for(const s of [-1,1])g.box(x+s*(r+.055),(y+spring)/2,z+.072,.11,spring-y,.14,stone);
  g.box(x,y+.49,z+.117,w*.75,.67,.035,0x6a969a);
  g.box(x,spring-.22,z+.118,w*.72,.52,.033,0x84acb0);
  g.stem([x+w*.27,y+.86,z+.14],[x+w*.27,y+.86,z+.21],.038,.042,0xb49a67,8);
  g.box(x,y+.062,z+.36,w+.35,.12,.71,stone);
}

function awning(g,x,y,z,w,depth,color){
  const stripes=Math.max(7,Math.round(w/.29)),strip=w/stripes;
  for(let i=0;i<stripes;i++){
    const l=x-w/2+i*strip,r=l+strip,front=z+depth,c=i%2===0?color:0xfaecd4;
    g.quad([l,y,z],[r,y,z],[r,y-.43,front],[l,y-.43,front],c,0,[0,1,.3]);
    for(let j=0;j<5;j++){
      const a=j/5,b=(j+1)/5;
      const p=q=>[l+q*strip,y-.54-.080*Math.sin(Math.PI*q),front];
      g.quad([l+a*strip,y-.43,front],[l+b*strip,y-.43,front],p(b),p(a),c,0,[0,0,1]);
    }
  }
  for(const s of [-1,1])g.stem([x+s*w*.475,y-.98,z],[x+s*w*.475,y-.45,z+depth],.026,.022,0x71878a,6);
}

function flowers(g,x,y,z,seed){
  const rng=seeded(seed);
  for(let j=0;j<9;j++){
    const a=j*2.4,px=x+Math.cos(a)*rng()*.30,pz=z+Math.sin(a)*.18,py=y+.06+rng()*.26;
    const c=j%3?0xd994ae:0xf0b5c0;
    g.tri([px-.10,py-.04,pz],[px,py+.19,pz+.08],[px+.06,py+.06,pz],0x7f9c85,0,[0,1,1]);
    for(let i=0;i<4;i++){
      const q=a+i*Math.PI/2;
      g.quad([px,py,pz],[px+Math.cos(q+.65)*.070,py+.073,pz+Math.sin(q+.65)*.070],
        [px+Math.cos(q)*.102,py+.08,pz+Math.sin(q)*.102],[px+Math.cos(q-.65)*.065,py+.03,pz+Math.sin(q-.65)*.065],c,0,[0,1,1]);
    }
  }
}

function balcony(g,x,y,z,w) {
  g.box(x,y-.10,z+.31,w+.23,.19,.92,stone);
  g.box(x,y+.65,z+.77,w,.047,.046,ink);
  g.box(x,y+.21,z+.77,w,.033,.045,blue);
  for(let i=0;i<=Math.ceil(w/.21);i++){
    const xx=x-w*.5+w*i/Math.ceil(w/.21);
    g.stem([xx,y,z+.77],[xx,y+.65,z+.77],.016,.016,blue,5);
  }
  for(const s of [-1,1]) {
    g.stem([x+s*w/2,y+.65,z],[x+s*w/2,y+.65,z+.77],.024,.024,ink,6);
    g.box(x+s*w*.29,y-.22,z+.22,.16,.35,.49,chalk);
  }
  g.box(x-w*.17,y+.15,z+.49,w*.42,.22,.32,0xc6917c);
  for(let i=0;i<3;i++)flowers(g,x-w*.34+i*.26,y+.21,z+.54,36+i);
}

function house(g,x,y,z,w,h,d,detail=true) {
  const facade=pick(lime),wood=pick(shutter),top=y+h;
  g.box(x,y+h/2,z,w,h,d,facade,9);
  g.box(x,top-.09,z,w+.14,.17,d+.17,milk);
  if(detail)g.box(x,y+.23,z,w+.06,.45,d+.06,0xc4c1bb);
  if(rand()<.80)roof(g,x,top,z,w,d,Math.min(d*.31,2.35),pick(terracotta));
  else {
    g.box(x,top+.13,z,w+.18,.27,d+.2,stone);
    g.box(x,top+.32,z-d*.47,w,.33,.17,milk);
  }
  const rows=h>4.4?2:1, count=detail?Math.min(4,Math.max(2,Math.floor(w/2.08))):2;
  for(let j=0;j<rows;j++){
    const sill=y+.62+j*((h-.55)/rows);
    for(let i=0;i<count;i++){
      const wx=x+((i+.5)/count-.5)*w;
      window(g,wx,sill,z+d/2,.71+(detail?.15:0),Math.min(1.5,h/rows-.86),[0,1],wood,detail);
    }
    if(detail)for(const s of [-1,1])for(let i=0;i<2;i++)window(g,x+s*w/2,sill,z+(i-.5)*d*.49,.72,1.32,[s,0],wood,true);
    if(g.seaward){
      const rear=z-d/2, tall=Math.min(1.41,h/rows-.78);
      for(let i=0;i<count;i++){
        const xx=x+((i+.5)/count-.5)*w;
        window(g,xx,sill,rear,detail?.70:.56,tall,[0,-1],wood,detail||i===0);
        if(detail && j===rows-1 && i===0){
          g.box(xx,sill-.05,rear-.15,1.09,.16,.33,0xb38e78);
          for(let sprig=0;sprig<3;sprig++)flowers(g,xx-.35+.30*sprig,sill+.035,rear-.17,95+sprig);
        }
      }
      if(!detail)window(g,x-w/2,sill,z,.57,tall,[ -1,0 ],wood,false);
      if(j===0)g.box(x,top-.085,rear-.065,w+.13,.13,.19,stone);
    }
  }
  if(detail && rand()>.39) {
    const cx=x+w*.28,cz=z-.24;
    g.box(cx,top+.97,cz,.5,1.88,.56,facade);g.box(cx,top+1.92,cz,.66,.19,.71,stone);
  }
  if(detail){
    const front=z+d/2;
    doorway(g,x-w*.23,y+.03,front+.085,1.01,1.94,wood);
    if(rows===2&&rand()>.30)balcony(g,x+w*.20,y+.63+(h-.55)/rows,front,2.06);
    if(rand()>.38)awning(g,x-w*.19,y+2.32,front+.13,w*.59,.98,pick([0xc99c94,0x90b8b9,0xd8b191]));
    if(rand()>.32){
      const xx=x+w*.43;g.stem([xx,y+.20,front+.064],[xx,top-.22,front+.064],.036,.037,0xa5ada5,7);
      for(let j=0;j<4;j++)flowers(g,xx+Math.sin(j*2.3)*.24,y+j*.40+.13,front+.19,264+j);
    }
  }
}

function palm(g,x,y,z,h,lean,seed) {
  const rng=seeded(seed),dir=rng()*TAU;
  const at=t=>[x+Math.cos(dir)*lean*t*t,y+h*t,z+Math.sin(dir)*lean*t*t];
  for(let k=0;k<15;k++){
    const a=k/15,b=(k+1)/15,r=.28-.12*a;
    g.stem(at(a),at(b),r,r*.94,k%3===0?0x948675:0xa3967c,9,7);
    if(k%2===0)g.stem(at(a),at(a+.012),r*1.12,r*1.05,0x8c8275,9);
  }
  const [cx,cy,cz]=at(1);
  for(let j=0;j<15;j++){
    const angle=j*2.39996+rng()*.26,dx=Math.cos(angle),dz=Math.sin(angle);
    const len=(2.40+rng()*1.95)*h/9, lift=.80+rng()*1.54, drop=.79+rng()*1.76;
    const blade=(t,side=0,down=0)=>[cx+dx*len*t-dz*side,cy+Math.sin(Math.PI*t*.87)*lift-drop*t*t-down,cz+dz*len*t+dx*side];
    for(let i=0;i<14;i++){
      const t=i/14,tip=(i+1)/14, a=blade(t),b=blade(tip);
      g.stem(a,b,.041*(1-t)+.006,.035*(1-tip)+.005,0x8eaa77,4);
      for(const s of [-1,1]){
        const width=(.57+.20*rng())*Math.pow(Math.sin(Math.PI*(.06+t)*.92),.70)*(h/9);
        const base=blade(t+.032,s*.023), middle=blade(t+.07,s*width*.52,.14+t*.10);
        const end=blade(Math.min(1.075,t+.12+rng()*.065),s*width,.25+width*.73+rng()*.14);
        const col=leaf[(i+Math.floor(j/2))%leaf.length];
        const fan=blade(t+.052,s*width*.48,.09+.15*t);
        g.quad(a,b,blade(tip,s*width*.38,.085+.08*t),fan,col,8,[0,1,0]);
        g.tri(base,blade(t+.085,s*.018),middle,col,8,[0,1,0]);
        g.tri(middle,blade(t+.085,s*.018),end,col,8,[0,1,0]);
      }
    }
  }
}

export function hydrangeas(g,x,y,z,seed) {
  const rng=seeded(seed);
  g.stem([x,y,z],[x,y+.74,z],.39,.56,0xb98773,15);
  g.stem([x,y+.63,z],[x,y+.76,z],.58,.59,0xd5a48d,15);
  for(let k=0;k<15;k++){
    const a=rng()*TAU,r=rng()*.59,px=x+Math.cos(a)*r,pz=z+Math.sin(a)*r,py=y+1.06+rng()*.40;
    g.stem([x,y+.68,z],[px,py,pz],.027,.014,0x779280,5);
    for(let side of [-1,1]){
      const b=a+side*.8,tip=[px+Math.cos(b)*.49,py-.2,pz+Math.sin(b)*.49],mid=[(px+tip[0])/2,py-.05,(pz+tip[2])/2];
      for(let v of [-1,1])g.tri([px,py-.08,pz],[mid[0]+Math.sin(b)*.16*v,mid[1],mid[2]-Math.cos(b)*.16*v],tip,leaf[(k+Math.max(v,0))%5],0,[0,1,0]);
    }
    const pink=k%5===0;
    for(let j=0;j<28;j++){
      const th=j*2.40,q=(j+.5)/28,rad=.205*Math.sqrt(1-q*q);
      const fx=px+rad*Math.cos(th),fy=py+q*.22,fz=pz+rad*Math.sin(th);
      const petals=pink?[0xdcaccb,0xe7bacd,0xe5b7c3]:[0xb8b8db,0xbbc8e3,0x9caecd,0xd3cddd];
      for(let s=0;s<4;s++){
        const b=(s+.12)*Math.PI/2+th,dx=Math.cos(b)*.067,dz=Math.sin(b)*.067;
        g.quad([fx,fy,fz],[fx+dx*.52-dz*.33,fy+.028,fz+dz*.52+dx*.33],[fx+dx,fy+.041,fz+dz],[fx+dx*.52+dz*.35,fy+.024,fz+dz*.52-dx*.35],petals[(k+j+s)%petals.length],0,[0,1,.2]);
      }
    }
  }
}

function tower(g,x,base,z,scale=1) {
  const dim=3.15*scale,b=base, h=6.1*scale;
  g.box(x,b+h/2,z,dim,h,dim,0xf8efdb);
  for(const side of [-1,1]) {
    g.box(x+side*(dim/2-.14),b+h/2,z,.24*scale,h,dim+.13,0xe2d9cd);
    window(g,x,b+1.2*scale,z+dim/2,1.0*scale,2.2*scale,[0,1],0x7998a3,false);
  }
  for(const [dh,w,t] of [[0,.36,.16],[.24,.60,.16],[2.64,.52,.17],[2.85,.70,.17]])g.box(x,b+h+dh*scale,z,dim+w*scale,t*scale,dim+w*scale,milk);
  const ly=b+h+.30*scale;
  for(const sx of [-1,1])for(const sz of [-1,1])g.box(x+sx*dim*.405,ly+1.11*scale,z+sz*dim*.405,.40*scale,2.22*scale,.41*scale,0xf8eedc);
  for(const sz of [-1,1])arch(g,x,ly,z+sz*dim*.407,.83*scale,1.08*scale,dim*.92,.29*scale,stone,milk,false);
  const brass=[0x9b8868,0xb39a72,0x9c8c6e,0xbbaa84];
  const bellShape=[[.26,.64],[.31,.68],[.39,.63],[.53,.51],[.86,.38],[1.17,.33],[1.30,.27],[1.35,.14]];
  for(let i=0;i<bellShape.length-1;i++){
    const [a,ra]=bellShape[i],[b2,rb]=bellShape[i+1];
    g.stem([x,ly+a*scale,z],[x,ly+b2*scale,z],ra*scale,rb*scale,brass[i%4],24);
  }
  g.stem([x,ly+.10*scale,z],[x,ly+.38*scale,z],.12*scale,.085*scale,0x786f61,10);
  g.stem([x,ly+1.33*scale,z],[x,ly+1.67*scale,z],.064,.066,ink,8);
  g.box(x,ly+1.73*scale,z,dim*.87,.16*scale,.20*scale,0x948575);
  const dialY=b+h-.97*scale,front=z+dim/2;
  for(const side of g.seaward?[1,-1]:[1]){
    const face=z+side*(front-z), at=d=>face+side*d;
    g.stem([x,dialY,at(.008)],[x,dialY,at(.104)],.63*scale,.64*scale,blue,32);
    g.stem([x,dialY,at(.101)],[x,dialY,at(.118)],.55*scale,.55*scale,0xf4e8c8,32);
    for(let i=0;i<12;i++){
      const a=i*TAU/12,pt=r=>[x+r*scale*Math.sin(a),dialY+r*scale*Math.cos(a),at(.128)];
      g.stem(pt(.44),pt(.51),.013,.013,ink,5);
    }
    g.stem([x,dialY,at(.13)],[x-side*.26*scale,dialY-.16*scale,at(.13)],.026,.019,ink,6);
    g.stem([x,dialY,at(.14)],[x+side*.18*scale,dialY+.20*scale,at(.14)],.028,.018,ink,6);
    if(side<0){
      window(g,x,b+1.2*scale,face,.88*scale,2.04*scale,[0,-1],0x7998a3,false);
      g.box(x,b+3.98*scale,face-.045,dim+.14,.14,.15,stone);
    }
  }
  const cap=b+h+2.98*scale, r=dim*.69;
  for(let j=0;j<8;j++){
    const a=TAU*j/8+Math.PI/8,aa=a+TAU/8;
    const P=t=>[x+r*Math.cos(t),cap,z+r*Math.sin(t)];
    g.tri(P(a),P(aa),[x,cap+2.24*scale,z],terracotta[j%5],3,[Math.cos(a),.8,Math.sin(a)]);
    g.stem(P(a),[x,cap+2.23*scale,z],.053*scale,.025*scale,0xf9bb8c,6);
  }
  g.stem([x,cap+2.12*scale,z],[x,cap+2.94*scale,z],.045,.034,ink,8);
  g.quad([x,cap+2.85*scale,z],[x+.66*scale,cap+2.76*scale,z],[x+.42*scale,cap+2.65*scale,z],[x,cap+2.64*scale,z],0xd88e87);
}

function compass(g,x,y,z) {
  const ring=(r,width,color,n=120)=>{for(let i=0;i<n;i++){
    const p=(a,d)=>[x+Math.sin(a)*d,y,z+Math.cos(a)*d],a=i*TAU/n,b=(i+1)*TAU/n;
    g.quad(p(a,r-width),p(b,r-width),p(b,r),p(a,r),color,1,[0,1,0]);
  }};
  ring(4.38,.092,0x9faeaa);ring(4.16,.040,0xabaaa8);ring(3.78,.044,0xbfaa9d);ring(1.12,.046,0xaaacaa);
  for(let i=0;i<64;i++){
    const a=i*TAU/64,p=(d,off)=>[x+Math.sin(a)*d+Math.cos(a)*off,y+.002,z+Math.cos(a)*d-Math.sin(a)*off];
    g.quad(p(3.90,-.024),p(4.07,-.024),p(4.07,.024),p(3.90,.024),i%4?0xa3b6b3:0xbe978c,1,[0,1,0]);
    if(i%8)continue;
    const d=i%16===0?3.53:2.52;
    g.tri(p(.37,0),p(.99,-.41),p(d,0),0x9eb9b7,1,[0,1,0]);
    g.tri(p(.37,0),p(d,0),p(.99,.41),0xcdae9b,1,[0,1,0]);
  }
}

function balustrade(g,x1,z1,x2,z2,y,count){
  const p=(u,h)=>[x1+(x2-x1)*u,y+h,z1+(z2-z1)*u];
  g.stem(p(0,.12),p(1,.12),.14,.14,stone,6);
  g.stem(p(0,1.04),p(1,1.04),.115,.115,milk,8);
  for(let i=0;i<=count;i++){
    const at=i/count,main=i%6===0;
    if(main){
      const [x,,z]=p(at,0);g.box(x,y+.53,z,.47,1.06,.47,stone);
      g.box(x,y+1.09,z,.58,.14,.58,milk);
    }else{
      g.stem(p(at,.08),p(at,.32),.14,.095,stone,6);
      g.stem(p(at,.32),p(at,.61),.105,.14,chalk,6);
      g.stem(p(at,.61),p(at,.97),.14,.078,chalk,6);
    }
  }
}

export function boat(g,x,z,scale,slant) {
  const y=.12,s=scale;
  const bow=[x+s*1.6,y+.15*s,z],stern=[x-s*1.2,y+.13*s,z];
  for(let sign of [-1,1]){
    const side=[x-.25*s,y+.18*s,z+sign*.5*s],bottom=[x-.18*s,y-.14*s,z];
    g.tri(bow,side,bottom,0x537c88,10);g.tri(side,stern,bottom,0x597d88,10);g.tri(stern,side,bow,stone,10);
    g.stem(stern,side,.031*s,.038*s,0xcba791,6,10);g.stem(side,bow,.038*s,.022*s,chalk,6,10);
  }
  g.stem([x,y,z],[x,y+3.25*s,z],.027*s,.017*s,ink,5,10);
  for(const sign of [-1,1]){
    const lx=x+(sign<0?-.11*s:0),height=(sign<0?1.87:2.65)*s,w=(sign<0?.83:1.34)*s;
    const p=(v,u)=>[lx+sign*slant*w*(1-v)*u,y+.51*s+height*v,
      z+sign*s*((1-v)*u*.18+.28*Math.sin(Math.PI*u)*(1-v))];
    for(let j=0;j<4;j++)for(let k=0;k<3;k++){
      const a=j/4,b=(j+1)/4,c=k/3,d=(k+1)/3;
      const colors=sign<0?[0xf2c5ad,0xf1c7ac,0xf6d2b6]:[0xfff4dc,0xf9efd6,0xf2e7ce];
      g.quad(p(a,c),p(a,d),p(b,d),p(b,c),colors[k],10,[0,0,1]);
      if(j>0)g.stem(p(a,c),p(a,d),.008*s,.008*s,0xd5c6af,4,10);
    }
    g.stem([lx,y+height+.51*s,z],[x+sign*w*1.04,y+.28*s,z],.008*s,.008*s,0x9b9c93,5,10);
  }
}

function coast(g,town){
  const edge=x=>-26-4*(1-Math.exp(-x*x/220))-Math.max(0,Math.abs(x)-26)*.62+1.2*Math.sin(x*.15);
  const height=(x,row)=>{
    const e=edge(x);
    const slope=1-Math.exp(-x*x/72);
    const farHill=Math.sin(x*.076)+.40*Math.sin(x*.157);
    if(town)return town.ground(x,row,e,slope,farHill);
    return [[x,-.38,e-2.8],[x,.16,e-.25],[x,.18+1.10*slope,e+3.22],[x,.2+1.62*slope,e+10],
      [x,2.38,6],[x,2.78,31],[x,4.18+farHill*1.4,46],[x,8.+farHill*2.85,63],[x,6.+farHill*1.75,88]][row];
  };
  const colors=[0xeed8b2,0xdfcba7,0xb8b799,0xb7b49b,0xc7c7b0,0xc2c1a5,0xb1b69b,0xa3b2a1];
  for(let k=-26;k<26;k++)for(let j=0;j<8;j++){
    const x=k*4.2,n=x+4.2;
    g.quad(height(x,j),height(n,j),height(n,j+1),height(x,j+1),colors[j],g.detailedSurfaces&&j<2?12:0,[0,1,0]);
  }
  for(let i=-5;i<=5;i++){
    const x=i*8.1+Math.sin(i*3.2)*2.3;
    if(town && x<13)continue;
    house(g,x,3.2+Math.sin(x*.076)*.85,42+Math.cos(i*2.61)*2.9,4.6+rand()*2.2,3.4+rand()*2.5,4.8,false);
  }
}

function cypress(g,x,y,z,height,seed) {
  const rng=seeded(seed), lean=(rng()-.5)*.10*height;
  g.stem([x,y-.16,z],[x+lean*.2,y+height*.42,z],height*.060,height*.033,0x8b8172,6);
  const rings=[[.13,.045],[.24,.142],[.48,.156],[.71,.115],[.85,.075],[1,.006]];
  const facets=9, variation=Array.from({length:facets},()=>.87+.22*rng());
  const evergreen=[0x58887d,0x69978b,0x729887,0x547e74];
  for(let j=0;j<facets;j++){
    function tip(i,k){
      const [h,r]=rings[k], a=i/facets*TAU;
      return [x+h*h*lean+Math.cos(a)*r*height*variation[i%facets],y+h*height,z+Math.sin(a)*r*height*.82];
    }
    for(let k=0;k<rings.length-1;k++)
      g.quad(tip(j,k),tip(j+1,k),tip(j+1,k+1),tip(j,k+1),evergreen[(j+Math.floor(k/2))%4],0,
        [Math.cos((j+.5)*TAU/facets),.22,Math.sin((j+.5)*TAU/facets)]);
  }
}

// Lower the bunting below the paper silhouette through the sung farewell.
export const pennantDrop=town=>town ? 2.64 : 0;
export function buildHarbor(detailedSurfaces=false,seaward=false,carveBench=null,headlands=null,town=null) {
  if(town)rand=seeded(190817);
  const g=new Drawing(), floor=3.4;
  g.detailedSurfaces=detailedSurfaces; g.seaward=seaward;
  coast(g,town);
  const home=(...args)=>{
    house(...args);
    town?.front(...args);
  };
  // A shaded arcade above a salt-white stairway and the sea.
  g.box(0,1.55,15.1,41,3.70,40,0xdbd5c7,2);
  for(const z of [20,29.7])for(const x of [-14.8,-7.4,0,7.4,14.8])
    arch(g,x,floor,z,2.88,3.18,7.40,1.09,0x81aeb4,0xb9ccca,true);
  g.box(0,10.62,24.85,37.1,.60,11.2,0x88a8ac);
  for(const z of [22.1,25.1,28.2])g.box(0,10.20,z,36.8,.28,.25,0x77959c);
  for(const z of [21.4,28.45]){
    const x=z>25?-3.72:3.7;
    g.stem([x,10.34,z],[x,9.34,z],.028,.026,ink);
    g.stem([x,9.34,z],[x,9.12,z],.16,.32,ink);
    g.stem([x,9.12,z],[x,8.65,z],.29,.16,0xf5c38d,8);
    for(let i=0;i<4;i++){const a=i*TAU/4;g.stem([x+.27*Math.cos(a),9.12,z+.27*Math.sin(a)],[x+.16*Math.cos(a),8.65,z+.16*Math.sin(a)],.021,.018,ink,5);}
  }
  compass(g,0,3.407,6.4);
  for (let i=0;i<24;i++) {
    const z=-5.1-i*.83,y=floor-(i+1)*.132;
    g.box(0,y-1.05,z,10.5,2.1,.85,0xe4ddcd,2);
    g.box(0,y-.025,z+.365,10.54,.058,.10,0xf7ebd7);
  }
  for(const s of [-1,1]){
    balustrade(g,s*5.34,14,s*5.34,-4.7,floor,24);
    for(let i=0;i<4;i++)balustrade(g,s*5.34,-5.1-i*4.98,s*5.34,-9.99-i*4.98,floor-.132*(6*i+3),6);
    balustrade(g,s*5.4,-4.65,s*20,-4.65,floor,15);
    g.box(s*17,1.30,-15.8,23.5,2.65,22,stone,2);
    g.box(s*19,.22,-29.5,27,.82,7.1,chalk,2);
    for(let row=0;row<3;row++)for(let k=0;k<3;k++){
      const x=s*(9.5+k*7.55+rand()*1.2),z= -3.6-row*9+rand()*1.9;
      if(s===1 && k===0 && row===2)continue;
      const low=s===1 && k===0 && row===0;
      const streetX=town && k===0 ? s*Math.max(10.35,Math.abs(x)) : x;
      home(g,streetX,row===0?3.40:2.63,z,4.4+rand()*1.5,low?2.94:3.5+rand()*3.0,3.7+rand()*1.6);
    }
  }
  tower(g,10.4,2.63,-21,1.13);
  for(let i=0;i<2;i++)home(g,-15+i*7,3.4,12,5.7,4.1+i,5.5);
  home(g,13.8,3.4,13,5.6,4.2,4.8);
  const bench=[-3.74,16.0];
  if(carveBench)carveBench(g,...bench);
  else{
    for(const offset of [-1.04,1.04])g.box(bench[0]+offset,3.77,bench[1],.39,.74,.65,stone);
    g.box(bench[0],4.19,bench[1],3.07,.18,.90,0xf0dfc7);
  }
  for(const [x,z,h,lean,seed] of [[-7,-1.7,9.7,1.5,62],[7.3,-9.8,7.65,1.25,53],[-16,-18,7.1,.95,87],[20,4,8.6,1.3,80],[-24,-24,7.6,.95,22],[17,-28,6.0,.7,4]])
    (town?.palm??palm)(g,x,z> -5?3.4:2.62,z,h,lean,seed);
  hydrangeas(g,-3.73,3.40,18.32,5);hydrangeas(g,3.72,3.40,17.5,32);
  hydrangeas(g,-4.96,3.40,12.2,20);
  // A string between two real posts above the steps.
  const top=9.94-pennantDrop(town);
  for(const s of [-1,1]){
    const foot=y=>[s*5.28,y,-2.1];
    g.stem(foot(3.22),foot(top),.060,.040,0x879799,9);
    if(town){
      g.stem(foot(top-.17),foot(top+.01),.059,.064,0x4f6c70,9);
      g.stem(foot(top),foot(top+.108),.074,.026,0xd89a52,9);
      g.stem(foot(4.15),foot(4.43),.108,.078,0x355064,9);
    }
  }
  const rope=x=>9.18-pennantDrop(town)+.025*x*x;
  for(let i=0;i<32;i++){const x=-5.28+i*10.56/32,n=x+10.56/32;g.stem([x,rope(x),-2.1],[n,rope(n),-2.1],.020,.020,ink,5);}
  if(headlands)headlands(g);
  else simpleHeadlands(g,seaward);
  if(seaward){
    const rng=seeded(343);
    for(let k=0;k<64;k++){
      const x=(rng()-.5)*161,z=47+rng()*18;
      if(town && x>-61 && x<11)continue;
      const ground=4.12+(z-47)*.20+Math.sin(x*.076)*1.3;
      cypress(g,x,ground-1.0,z,2.2+rng()*3.6,330+k);
    }
    for(const side of [-1,1])for(let j=0;j<6;j++){
      const x=side*(7.1+j*4.22);
      g.stem([x,.61,-32.12],[x,.99,-32.12],.115,.091,ink,8);
      g.stem([x,.95,-32.12],[x,1.06,-32.12],.14,.135,blue,8);
    }
  }
  for(let i=0;i<8;i++) {
    const z=-32-i*1.65;g.box(4.2,.31,z,2.17,.29,1.61,0xcda98c,4);
    for(let s of [-1,1])g.stem([4.2+s*.88,.453,z],[4.2+s*.88,.460,z],.033,.033,0x797d79,8);
    if(i%2===0)for(const dx of [-.93,.93]){
      if(town&&i===0&&dx>0)continue;
      g.stem([4.2+dx,-.45,z],[4.2+dx,.88,z],.085,.076,0x9b9785,7);
    }
  }
  for(let i=0;i<4;i++){const z=-25.44-i*1.64;g.box(4.2,.31,z,2.17,.29,1.61,0xcda98c,4);}
  town?.quayside(g);
  return g.geometry();
}

function simpleHeadlands(g,seaward){
  for(const s of [-1,1]){
    const shore=(k,j)=>{
      const x=s*(23.5+k*3.7),z=-51-k*.85+Math.sin(k*.42)*4.6;
      const h=2.1+1.85*Math.sin(k*.39)+.48*Math.sin(k*1.21);
      if(j===0)return [x,-.33,z+5.92+1.33*Math.sin(k*.92)];
      if(j===1)return [x,.53+.16*Math.sin(k*1.37),z+4.13];
      if(j===2)return [x,h,z-.9];
      return [x,h*.54-1.0,z-9.4];
    };
    for(let k=0;k<25;k++){
      for(let j=0;j<3;j++)g.quad(shore(k,j),shore(k+1,j),shore(k+1,j+1),shore(k,j+1),
        j===0?0xe6d4b6:j===1?pick([0xaabc9f,0x9cab96,0xb1bc9d]):0xa6baaa,g.detailedSurfaces&&j===0?12:0,[0,1,0]);
      if(k%3===1){const [x,y,z]=shore(k,2);house(g,x,y-.24,z,3.2+rand(),2.04+rand()*1.6,3.1,false);}
      if(seaward){
        const beach=k=>{
          const [x,,z]=shore(k,3);
          return [x,-.31,z-4.6-.9*Math.sin(k*.92)];
        };
        g.quad(shore(k,3),shore(k+1,3),beach(k+1),beach(k),0xc2bba6,12,[0,1,0]);
        if(k%3!==1){
          const [x,y,z]=shore(k,2);
          cypress(g,x,y-.27,z,2.8+.85*Math.cos(k*2.48),1207+k);
          cypress(g,x+s*.90,y-.26,z-.85,1.75+.43*Math.sin(k*1.49),431+k);
        }
        if(k===0){
          const spit=[s*18.1,-.27,-51.8];
          const ring=[shore(0,0),shore(0,1),shore(0,2),shore(0,3),beach(0)];
          for(let j=0;j<ring.length-1;j++)g.tri(spit,ring[j],ring[j+1],j<1?0xe6d4b6:0xb0b9a4,j<1?12:0,[0,1,0]);
        }
      }
    }
  }
  boat(g,-10,-59,1.14,1);boat(g,14,-78,1.0,-1);boat(g,-26,-55,.73,-1);
}

export function buildPennants() {
  const g=new Drawing(),colors=[0xf1a2aa,0x8acbd2,0xf6d793,0xf1b5aa,0xf8f0df,0xa1bdcf];
  for(let i=0;i<15;i++){
    const x=-4.83+i*.69, y=9.18+.025*x*x, z=-2.10, width=.42;
    const a=[x-width/2,y-.012,z],b=[x+width/2,y-.012,z],tip=[x-.015,y-.72,z+.04];
    g.tri(a,b,tip,colors[i%colors.length],5,[0,0,1]);
  }
  return g.geometry();
}
