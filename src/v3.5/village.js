import * as THREE from 'three';
import {Drawing,seeded} from './geometry.js';
import {streetX,bellAt} from './direction.js';

const deck=3.40,tau=Math.PI*2,wood=0x865f53,indigo=0x46556b,stone=0x9b99a2;
const lime=[0xf1e5cc,0xdacac0,0xe8d8bd,0xe3d9cc], roof=[0x54637e,0x68758a,0x5d6c84];
const terra=[0xd97e62,0xefac79,0xc77266,0xe79169];
function sag(g,a,b,drop,r,col){
  let prev=a;
  for(let j=1;j<=14;j++){
    const u=j/14,p=a.map((n,k)=>n+(b[k]-n)*u-(k===1?4*drop*u*(1-u):0));
    g.stem(prev,p,r,r,col,5);prev=p;
  }
}
function lantern(g,x,y,z,scale){
  const s=scale,at=(a,b)=>[x,y+a*s,z+b*s];
  g.stem(at(.35,0),at(.75,0),.018*s,.016*s,indigo,6);
  g.stem(at(-.28,0),at(-.20,0),.17*s,.24*s,indigo,8);
  g.stem(at(-.20,0),at(.22,0),.235*s,.20*s,0xffcb82,12,24);
  g.stem(at(.22,0),at(.31,0),.24*s,.16*s,indigo,8);
  for(let j=0;j<8;j++){
    const a=j*tau/8;
    g.stem([x+.237*s*Math.cos(a),y-.22*s,z+.237*s*Math.sin(a)],[x+.206*s*Math.cos(a),y+.23*s,z+.206*s*Math.sin(a)],.015*s,.013*s,wood,5);
  }
}
function awning(g,x,y,z,s,w,colour){
  for(let i=0;i<8;i++){
    const a=z-w/2+w*i/8,b=a+w/8,c=i%2?0xe5d6c5:colour;
    g.quad([x,y,a],[x,y,b],[x-s*.80,y-.29,b],[x-s*.80,y-.29,a],c,25,[0,1,0]);
    g.quad([x-s*.80,y-.29,a],[x-s*.80,y-.29,b],[x-s*.80,y-.43,b],[x-s*.80,y-.45,a],c,25,[-s,0,0]);
  }
}
function facade(s,w,h,i){
  const g=new Drawing(),rnd=seeded(1049+i*73+(s+1)*19);
  const x=s*(3.35+rnd()*.52),d=4.8,mid=x+s*d*.5,front=x-s*.04,top=deck+h,clay=roof[i%3];
  g.box(mid,deck+h*.5,0,d,h,w,lime[i%4],13);
  g.box(mid,deck+.31,0,d+.035,.62,w+.06,stone,16);
  const ridge=mid,ey=top-.11,ry=top+1.38;
  for(const edge of [x-s*.65,x+s*(d+.46)]){
    g.quad([edge,ey,-w*.5-.30],[edge,ey,w*.5+.30],[ridge,ry,w*.5+.30],[ridge,ry,-w*.5-.30],clay,3,[0,1,0]);
    g.box(edge,ey-.10,0,.17,.17,w+.76,indigo,14);
    for(let zz=-w*.5-.29;zz<w*.5+.3;zz+=.255)
      g.stem([edge,ey+.015,zz],[ridge,ry+.032,zz],.058,.040,clay,6,3);
  }
  g.stem([mid,ry+.035,-w/2-.44],[mid,ry+.035,w/2+.44],.105,.105,indigo,10,3);
  for(const z of [-w*.5,w*.5]){
    g.tri([x,top-.12,z],[x+s*d,top-.12,z],[mid,ry,z],lime[i%4],13,[0,0,Math.sign(z)]);
    g.box(mid,top+.02,z,d+.02,.17,.11,wood,14);
  }
  const bays=3,bw=(w-.50)/bays;
  for(let j=0;j<bays;j++){
    const z=-w/2+.25+(j+.5)*bw,door=(j+i)%3===1,bottom=deck+(door?.13:.91),height=door?2.08:1.35;
    g.box(front-s*.035,bottom+height/2,z,.15,height+.19,bw-.07,0x574853,14);
    g.box(front-s*.14,bottom+height/2,z,.05,height-.04,bw-.20,(i+j)%4===0?0xecbd8a:0x81949d,(i+j)%4===0?24:11);
    if((i+j)%4===0)for(let n=0;n<3;n++)
      g.box(front-s*.17,bottom+.10,z+.26*(n-1),.035,.22+.16*rnd(),.16,0x86645e,14);
    for(let n=0;n<=6;n++)g.box(front-s*.18,bottom+height/2,z+(n/6-.50)*(bw-.15),.064,height+.05,n%3===0?.060:.031,wood,14);
    for(const f of [.05,.48,.92])g.box(front-s*.19,bottom+height*f,z,.072,.046,bw-.10,wood,14);
    g.box(front-s*.20,bottom-.06,z,door?.56:.31,door?.12:.082,bw+.01,door?stone:wood,door?16:14);
    if(!door){
      for(let row=0;row<6;row++)g.box(front-s*.046,deck+.13+row*.123,z,.15,.106,bw-.03,wood,14);
    }else if(i%2===0){
      g.stem([front-s*.33,deck+2.40,z-bw*.53],[front-s*.33,deck+2.40,z+bw*.53],.035,.035,wood,7);
      for(let k=0;k<4;k++){
        const a=z-bw*.48+k*bw*.24,b=a+bw*.222,y=deck+2.36;
        g.quad([front-s*.33,y,a],[front-s*.33,y,b],[front-s*.40,y-.51-.037*k,b],[front-s*.37,y-.52,a],i%4?0x45637d:0xac7577,25,[-s,0,0]);
      }
    }
    if(h>4.2){
      const wy=deck+h-.91;
      g.box(front-s*.07,wy,z,.15,1.24,bw*.83,wood,14);
      g.box(front-s*.162,wy,z,.05,1.06,bw*.74,0x8d9ba9,11);
      for(const k of [-1,0,1])g.box(front-s*.21,wy,z+k*bw*.24,.07,1.15,.057,wood,14);
      g.box(front-s*.35,wy-.62,z,.61,.13,bw*.96,indigo,14);
      for(const y of [wy-.41,wy-.17])g.box(front-s*.56,y,z,.04,.045,bw*.9,indigo);
      for(const k of [-1,0,1])g.box(front-s*.56,wy-.38,z+k*bw*.42,.036,.48,.037,indigo);
    }
  }
  for(const k of [-1,1])g.box(front-s*.12,deck+h*.5,k*(w/2-.13),.24,h,.15,wood,14);
  g.box(front-s*.08,deck+2.78,0,.23,.16,w+.05,wood,14);
  if(i%3!==1){
    const timberTop=h>4.2?deck+3.10:top-.21;
    for(let y=deck+2.91;y<timberTop;y+=.14)g.box(front-s*.035,y,0,.14,.115,w-.22,i%2?0x857369:0xa29082,14);
  }
  if(i%3===1){
    for(let k=0;k<13;k++){
      const zz=-w/2+.22+k*(w-.44)/12;
      g.box(front-s*.23,deck+(h>4.2?3.1:h-.32),zz,.56,.11,.077,0x5b5561,14);
    }
  }
  for(let k=0;k<13;k++)g.box(front-s*.24,top-.18,-w/2+.21+k*(w-.42)/12,.76,.14,.096,0x615663,14);
  // Electrical service, mail slots and slatted exterior condenser cabinets.
  const utilityZ=-w/2+.52, faceX=front-s*.25;
  g.box(faceX,deck+1.31,utilityZ,.24,.47,.32,0xa2a19d,16);
  g.box(faceX-s*.14,deck+1.39,utilityZ,.045,.19,.22,0x454f5c,11);
  for(const offset of [-.089,.085])
    g.stem([faceX,deck+1.11,utilityZ+offset],[faceX,deck+.30,utilityZ+offset],.020,.020,0x807e7e,6);
  if(i%2){
    g.box(front-s*.27,deck+1.14,w*.36,.31,.34,.37,i%3?0xa75550:0x668387,14);
    g.box(front-s*.445,deck+1.21,w*.36,.04,.039,.26,0x474c58);
  }else{
    const z=-w*.33,x=front-s*.39;
    g.box(x,deck+.46,z,.49,.64,.94,0xb5b0a4,16);
    g.stem([x-s*.249,deck+.47,z-.16],[x-s*.265,deck+.47,z-.16],.231,.231,0x6e767a,20);
    for(let k=-3;k<=3;k++)g.box(x-s*.278,deck+.47+k*.063,z-.16,.022,.018,.42-.031*Math.abs(k),0xb0aba2);
    for(let k=0;k<5;k++)g.box(x-s*.257,deck+.29+k*.083,z+.30,.025,.019,.15,0x737b7e);
  }
  if(i%4===1||i%4===3){
    const z=-w*.22,xc=front-s*.45,y=deck+2.84;
    for(const off of [-.25,.25])g.stem([xc,y+.25,z+off],[xc,y-.025,z+off],.013,.013,indigo,6);
    g.box(xc,y-.19,z,.12,.37,.87,i%3?0x485d70:0xa66c62,14);
    for(let k=0;k<4;k++){
      const zz=z-.31+k*.19;
      g.box(xc-s*.073,y-.16,zz,.015,.12,.024,0xddcdb3);
      g.box(xc-s*.073,y-.14,zz+.036,.015,.016,.078,0xddcdb3);
    }
  }
  const pz=w*.5-.31,px=x-s*.25;
  sag(g,[x-s*.68,top-.13,pz],[px,top-.53,pz],.01,.070,0x687580);
  g.stem([px,top-.55,pz],[px,deck+.22,pz],.067,.067,0x6c7a86,9);
  for(let y=deck+.44;y<top-.55;y+=.86)g.box(px,y,pz,.16,.045,.16,0xa09ba1);
  g.box(front-s*.27,deck+2.68,-w*.26,.65,.079,.072,indigo);
  lantern(g,front-s*.51,deck+2.28,-w*.26,.54);
  if(i%3===1)awning(g,front-s*.03,deck+2.55,w*.19,s,bw*1.14,i%2?0x8bafaf:0xc27e74);
  g.box(front-s*.22,deck+.049,0,.73,.098,w+.13,stone,16);
  return g.geometry();
}
function pole(g,x,z,h){
  g.stem([x,deck,z],[x,deck+h,z],.131,.087,0x78767a,12,14);
  g.box(x,deck+h-.41,z,1.86,.10,.14,indigo);
  for(const dx of [-.71,0,.71])for(let i=0;i<3;i++)
    g.stem([x+dx,deck+h-.36+i*.066,z],[x+dx,deck+h-.30+i*.066,z],.08,.06,0xb6bdc0,8);
}
function bicycle(g,x,z,paint){
  const y=deck+.355;
  function wheel(cz){
    for(let i=0;i<32;i++){
      const a=i*tau/32,b=(i+1)*tau/32;
      const p=(ang,r)=>[x,y+Math.sin(ang)*r,cz+Math.cos(ang)*r];
      g.stem(p(a,.344),p(b,.344),.027,.027,0x404959,6);
      g.stem(p(a,.316),p(b,.316),.012,.012,0xafb4b0,5);
      if(i%2===0)g.stem([x+(i%4?.026:-.026),y,cz],p(a,.313),.006,.006,0x9aabae,4);
    }
  }
  wheel(z-.55);wheel(z+.55);
  const back=[x,y,z-.55],crank=[x,y-.023,z-.09],seat=[x,y+.38,z-.23],head=[x,y+.49,z+.31],front=[x,y,z+.55];
  for(const [a,b] of [[back,crank],[back,seat],[crank,seat],[crank,head],[head,front]])
    g.stem(a,b,.023,.026,paint,7,14);
  g.stem(seat,[x,y+.16,z+.01],.025,.025,paint,7);
  g.stem([x,y+.16,z+.01],head,.025,.025,paint,7);
  g.box(x,y+.433,z-.24,.17,.085,.27,0x695459,14);
  g.stem(head,[x,y+.62,z+.26],.020,.020,0x9aaba9,7);
  g.stem([x-.22,y+.61,z+.20],[x+.22,y+.64,z+.27],.017,.017,0x9aaba9,7);
  const cz=z+.51;g.box(x,y+.43,cz,.40,.033,.32,0x76818b);
  for(const dx of [-.20,.20]){
    for(let j=0;j<6;j++)g.stem([x+dx*.81,y+.44,cz-.14+j*.056],[x+dx,y+.69,cz-.17+j*.066],.008,.008,0x84929c,4);
    g.stem([x+dx,y+.69,cz-.18],[x+dx,y+.69,cz+.18],.012,.012,0x8d9ca2,6);
  }
  for(const dz of [-.18,.18])g.stem([x-.20,y+.69,cz+dz],[x+.20,y+.69,cz+dz],.012,.012,0x8d9ca2,6);
}
function arch(g,x,z,y,r,rim,depth,col){
  const point=(a,rr,zz)=>[x+Math.cos(a)*rr,y+Math.sin(a)*rr,zz];
  for(let i=0;i<38;i++){
    const a=Math.PI*i/38,b=Math.PI*(i+1)/38;
    for(const zz of [z-depth*.5,z+depth*.5])g.quad(point(a,r,zz),point(b,r,zz),point(b,r+rim,zz),point(a,r+rim,zz),col,13,[0,0,Math.sign(zz-z)]);
    g.quad(point(a,r,z-depth*.5),point(b,r,z-depth*.5),point(b,r,z+depth*.5),point(a,r,z+depth*.5),col,13,[0,-1,0]);
    g.quad(point(a,r+rim,z-depth*.5),point(b,r+rim,z-depth*.5),point(b,r+rim,z+depth*.5),point(a,r+rim,z+depth*.5),col,13,[0,1,0]);
  }
}
function palm(g,x,z,base,height,seed){
  const rnd=seeded(seed),s=height/8,lean=(rnd()-.5)*2.8*s,phi=rnd()*tau;
  const point=u=>[x+lean*u*u,base+height*u,z+.65*s*Math.sin(u*1.8+phi)*u];
  for(let i=0;i<16;i++)g.stem(point(i/16),point((i+1)/16),(.23-.11*i/16)*s,(.22-.11*i/16)*s,i%3===0?0x958479:0x827871,9,14);
  const [cx,cy,cz]=point(1),greens=[0x367571,0x447e74,0x69947b,0x518677];
  for(let j=0;j<13;j++){
    const angle=j*2.39996+phi,dx=Math.cos(angle),dz=Math.sin(angle),L=s*(2.15+1.4*rnd()),lift=s*(.72+1.65*rnd());
    const rib=u=>[cx+dx*L*u,cy+lift*Math.sin(u*2.65)-s*1.05*u*u,cz+dz*L*u];
    for(let k=0;k<8;k++)g.stem(rib(k/8),rib((k+1)/8),s*.050*(1-k/9),s*.035*(1-k/9),greens[j%4],5,8);
    for(let k=1;k<17;k++)for(const side of [-1,1]){
      const u=(k-.25)/18,p=rib(u),len=s*(.19+.67*Math.sin(Math.PI*u))*(.84+.25*rnd());
      const tip=[p[0]+len*(dx*.58-dz*side),p[1]-len*(.68+.45*u),p[2]+len*(dz*.58+dx*side)];
      const w=s*.073,mid=[(p[0]+tip[0])*.5,(p[1]+tip[1])*.5+.12*s,(p[2]+tip[2])*.5];
      g.quad(p,[mid[0]-dx*w,mid[1],mid[2]-dz*w],tip,[mid[0]+dx*w,mid[1]+.021*s,mid[2]+dz*w],greens[(j+k%2)%4],8,[0,1,0]);
    }
  }
}
function coastHouse(g,x,z,y,w,d,h,i){
  const tint=[0xffead5,0xe5dfd9,0xf6e8d8,0xefe2d7,0xe6e0cd][i%5],top=y+h,sz=z+d*.5,side=x+w*.5;
  g.box(x,y+h/2,z,w,h,d,tint,13);
  g.box(x,top-.08,z,w+.20,.19,d+.23,0xead9c8,16);
  const flat=i%5===3,ridge=top+(flat?.10:h*(i%2?.33:.46)),c=flat?0xe1d8c8:terra[i%4];
  for(const xx of [x-w*.55,x+w*.55]){
    g.quad([xx,top,sz+.17],[xx,top,z-d*.5-.17],[x,ridge,z-d*.5-.17],[x,ridge,sz+.17],c,3,[0,1,0]);
    if(!flat)for(let zz=z-d/2;zz<=sz;zz+=.38)g.stem([xx,top+.014,zz],[x,ridge+.023,zz],.040,.036,c,6,3);
  }
  for(const zz of [sz,z-d*.5])g.tri([x-w/2,top,zz],[x+w/2,top,zz],[x,ridge,zz],tint,13,[0,0,Math.sign(zz-z)]);
  for(const k of [-.27,.03,.32]){
    const xx=x+w*k,wy=y+h*.55;
    g.box(xx,wy,sz+.023,.18*w,h*.45,.085,0x8794ab,13);
    g.box(xx,wy,sz+.072,.13*w,h*.34,.025,0x4e7598,11);
    g.box(xx,wy,sz+.106,.042,h*.35,.021,0xd6cebc);
    g.box(xx,wy-h*.22,sz+.075,.21*w,.11,.23,0xc4bfbb,16);
    if(i%3!==0){
      const blue=i%2?0x77969b:0x8397af;
      for(const sg of [-1,1])g.box(xx+sg*.107*w,wy,sz+.081,.055*w,h*.37,.064,blue,14);
      g.quad([xx-.115*w,wy+h*.26,sz+.035],[xx+.115*w,wy+h*.26,sz+.035],
        [xx+.115*w,wy+h*.19,sz+.43],[xx-.115*w,wy+h*.19,sz+.43],i%2?0xb88476:0x789299,25,[0,1,0]);
    }
  }
  if(flat){
    for(const xx of [x-w*.49,x+w*.49])g.box(xx,top+.23,z,.11,.42,d,0xf0e0cb,13);
    g.box(x,top+.23,z-d*.49,w,.42,.12,0xf0e0cb,13);
    for(const k of [-.44,-.22,0,.22,.44])g.box(x+k*w,top+.39,sz,.11,.72,.12,0x8d91a1);
    g.box(x,top+.68,sz,.95*w,.071,.084,0x838799);
    g.box(x-w*.16,top+.40,z-.11*w,.67,.73,.56,0xe8d0b8,13);
  }else if(i%2===1){
    const xx=x+w*.21,zz=z-d*.19;
    g.box(xx,ridge-.09,zz,.34,.90,.47,0xd4bfae,13);g.box(xx,ridge+.37,zz,.48,.095,.59,0xb98b77,3);
  }
  for(const k of [-.24,.24]){
    g.box(side+.033,y+h*.53,z+k*d,.085,h*.43,.20*d,0x6e879d,11);
    g.box(side+.075,y+h*.53,z+k*d,.036,h*.44,.055,0xe0d4bd);
  }
}
function harbourQuarter(g){
  const rnd=seeded(9431);
  // Two crescent terraces give the waterfront a built-up side and an open horizon.
  for(const s of [-1,1]){
    for(let i=0;i<11;i++){
      const z=-9-i*6.6+(s>0?-8:0),inside=s*(21.5+i*.15+3.1*Math.sin(i*.59)+(s>0?16:0));
      const yy=2+.43*Math.cos(i*.72);
      g.box(inside+s*10,yy*.5-.3,z,20,yy+.62,6.67,0xbcb0a4,16);
      g.box(inside+s*10,yy+.03,z,20.1,.16,6.70,0xf0dac1,16);
      for(let row=0;row<2;row++){
        const xx=inside+s*(3.1+row*7.2),base=yy+.15+row*2.2;
        if(row)g.box(xx,yy+1.12,z,7.1,2.23,6.60,0xb1a8a2,16);
        if((i+row)%5===2)continue;
        coastHouse(g,xx,z+.43*(rnd()-.5),base,4.0+rnd()*1.7,3.86+rnd()*1.52,2.5+rnd()*1.85,i+row*7);
      }
      for(const k of [-2.2,0,2.2])g.box(inside+s*.13,yy+.52,z+k,.20,.94,.23,0xe1d6c7,16);
      g.box(inside+s*.16,yy+.91,z,.12,.095,6.65,0xd5c5bd);
      if(i%3===0){
        for(let j=0;j<6;j++)
          g.box(inside-s*(.32+j*.32),yy-.23*j-.12,z+.80,.41,Math.max(.27,yy-.23*j+.23),1.68,0xbeb9b0,16);
        for(const off of [-1.78,-1.14])g.stem([inside-s*.17,yy+.21,z+off],[inside-s*.17,.04,z+off],.022,.022,indigo,7);
        for(let k=0;k<6;k++)g.stem([inside-s*.17,.18+k*.28,z-1.78],[inside-s*.17,.18+k*.28,z-1.14],.021,.021,indigo,7);
      }
      if(i%3===1)palm(g,inside+s*.97,z-.6,yy+.13,6.3+rnd()*2.8,i+921+s);
    }
  }
  // A white octagonal belvedere with open balustrade and a tiled lantern roof.
  const x=-23.4,z=-40.2,b=2.51,stem=(a,h,r1,r2,c,k=13)=>g.stem([x,b+a,z],[x,b+h,z],r1,r2,c,8,k);
  stem(0,5.2,1.92,1.65,0xf5e5d3);stem(5.18,5.50,1.7,2.02,0xd9c9c1);stem(5.49,5.61,2.05,2.03,0xfce8d3);
  for(let j=0;j<8;j++){
    const a=j*tau/8,xx=x+1.53*Math.cos(a),zz=z+1.53*Math.sin(a);
    g.stem([xx,b+5.58,zz],[xx,b+7.61,zz],.153,.119,0xfce9d4,10,13);
  }
  stem(7.58,7.77,2.02,1.98,0xf9e2c9);stem(7.75,9.35,2.08,.19,0xe48c6f,3);stem(9.33,9.94,.13,.025,0x947c70);
}
function terracePortal(g){
  const z=1.6,r=5.25,y=8.31,c=0x536b83;
  arch(g,0,z,y,r,.45,.71,c);
  for(const side of [-1,1]){
    const x=side*(r+.225);
    g.box(x,(deck+y)*.5,z,.45,y-deck,.71,c,13);
    g.box(x,deck+.32,z,.69,.65,.94,0x687d90,16);
    g.box(x,y-.13,z,.71,.32,.94,0x78919d,13);
    g.box(x,y+.32,z,.63,.19,.86,0x728b95,13);
    lantern(g,x-side*.74,y-.39,z+.23,.87);
    g.stem([x,y+.32,z+.24],[x-side*.80,y+.22,z+.24],.050,.042,indigo,8);
    palm(g,side*(8.7+1.1*side),-3+.7*side,3.02,side>0?9.4:7.9,401+side);
  }
}
export function village(art){
  const sections=[];
  for(let i=0;i<8;i++){
    const z=42.7+i*7.36,angle=Math.atan(2.8*.138*Math.cos((z-45)*.138));
    for(const s of [-1,1]){
      const geo=(art?.facade??facade)(s,7.07,[4.85,4.10,5.22,4.64,3.79][(i+(s>0?2:0))%5],i+(s>0?9:0));
      geo.rotateY(angle);geo.translate(streetX(z),0,z);sections.push(geo);
    }
  }
  const street=new Drawing();
  if(art)street.box(-2.50,deck-1.82,70.05,27,3.64,69.9,0x898797,15);
  else street.box(-2.50,deck-1.005,68.55,27,2.01,52,0x898797,15);
  for(let z=44;z<96;z+=.52){
    for(const s of [-1,1]){
      const x=streetX(z)+s*2.82;
      street.box(x,deck+.013,z,.265,.023,.46,0x575f71,16);
      for(const off of [-.13,0,.13])street.box(x,deck+.026,z+off,.235,.012,.024,0xa1a0a2);
    }
  }
  let prev;
  bicycle(street,streetX(77.6)-2.36,77.6,0x996866);
  bicycle(street,streetX(60.8)+2.54,60.8,0x557d81);
  for(const z of [44.7,59.0,73.0,88.1,102.6]){
    const x=streetX(z)-2.91,h=6.74+.49*Math.sin(z);
    (art?.pole??pole)(street,x,z,h);
    if(prev)for(const dx of [-.70,0,.70])sag(street,[x+dx,deck+h-.14,z],[prev.x+dx,deck+prev.h-.14,prev.z],.58,.014,0x495568);
    if(prev&&!art)sag(street,[x,deck+h-.92,z],[streetX(z-5)+3.5,deck+5.4,z-5],.43,.012,0x556071);
    prev={x,z,h};
  }
  // The chime hangs from a projecting timber bracket beneath the last eave.
  const [bx,by,bz]=bellAt;
  street.box(bx+1.24,by+.84,bz,2.65,.105,.125,wood,14);
  street.stem([bx+2.06,by+.26,bz],[bx+1.02,by+.80,bz],.057,.050,wood,7,14);
  if(art){
    art.alley(street);
    sections.push(street.geometry());
    return sections;
  }
  // Glazed joinery in the two street elevations beside the paper.
  for(const [x,z,s] of [[-6.58,17.55,-1],[-6.2,8.50,-1],[6.2,7.90,1]]){
    for(const off of [-2.62,-.63,1.65]){
      const fx=x-s*.22,zz=z+off;
      street.box(fx,deck+1.56,zz,.12,1.82,1.54,0x755c59,14);
      street.box(fx-s*.09,deck+1.56,zz,.067,1.61,1.36,off<0?0xb19c8b:0x91a1ac,off<0?24:11);
      for(let k=-2;k<=2;k++)street.box(fx-s*.143,deck+1.56,zz+k*.263,.055,1.68,.042,wood,14);
      for(const h of [1.03,1.63,2.29])street.box(fx-s*.15,deck+h,zz,.055,.040,1.40,wood,14);
    }
  }
  sections.push(street.geometry());
  const coast=new Drawing();harbourQuarter(coast);terracePortal(coast);sections.push(coast.geometry());
  return sections;
}
