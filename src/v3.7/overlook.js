import {Drawing,seeded} from './geometry.js';

// Local origin is the centre of the shell mosaic. Build the overlook into the
// hillside west of the old arcade, above the descending whitewashed town.
export const overlookAt=[-54,15.1,29];
export const overlookYaw=-.22;
const tau=Math.PI*2,blue=0x36657d,chalk=0xf6e5cd,iron=0x424f63;
function porch(g){
  const z=2.75,thick=.83;
  for(const s of [-1,1]){
    const edge=[[3.40,-.08],[3.15,2.3],[2.98,3.82],[2.86,4.37],[2.69,4.73],
      [2.38,5.00],[2.02,5.14],[1.38,5.22],[0,5.25]];
    for(let i=0;i<edge.length-1;i++){
      const [a,h]=edge[i],[b,j]=edge[i+1],outside=i===0?4.60:5.85;
      const front=(x,y)=>[s*x,y,z+thick],back=(x,y)=>[s*x,y,z];
      if(i<2){
        g.quad(front(a,h),front(b,j),front(outside,j),front(outside,h),i?blue:0x315e75,32,[0,0,1]);
        g.quad(back(a,h),back(b,j),back(outside,j),back(outside,h),blue,32,[0,0,-1]);
      }else{
        g.quad(front(a,h),front(b,j),front(b,5.98),front(a,5.98),blue,32,[0,0,1]);
        g.quad(back(a,h),back(b,j),back(b,5.98),back(a,5.98),blue,32,[0,0,-1]);
      }
      g.quad(front(a,h),back(a,h),back(b,j),front(b,j),0x274758,32,[-s,-.3,0]);
      g.stem(front(a,h),front(b,j),.036,.036,0x477487,6);
    }
    g.box(s*4.15,4.9,z+.38,2.33,2.2,thick,blue,32);
    for(let i=0;i<5;i++){
      const x=s*(3.43+i*.16);
      g.stem([x,3.50+.10*Math.abs(2-i),z+.86],[x,4.49,z+.86],.029,.027,iron,8);
      g.stem([x,4.13,z+.85],[x,4.13,z+.91],.054,.051,0xc1b8a8,12);
    }
    g.box(s*3.82,3.98,z+.86,1.12,.072,.10,iron);
  }
  g.box(0,5.66,4.65,10.7,.60,4.35,0x315b70,32);
  const x=-2.20,cz=2.29;
  g.stem([x,5.38,cz],[x,4.99,cz],.025,.033,iron);
  g.stem([x,4.96,cz],[x,4.91,cz],.19,.25,iron,6);
  g.stem([x,4.87,cz],[x,4.53,cz],.21,.15,0xffbe70,6,34);
  g.stem([x,4.53,cz],[x,4.42,cz],.15,.047,0xdc8e4a,6,34);
  for(let i=0;i<6;i++){
    const a=i*tau/6,at=(r,y)=>[x+r*Math.cos(a),y,cz+r*Math.sin(a)];
    g.stem(at(.245,4.92),at(.173,4.51),.018,.021,iron,7);
    g.stem(at(.173,4.51),at(.045,4.42),.021,.018,iron,7);
  }
}
function deck(g,railing){
  const front=x=>-3.65+.029*x*x;
  for(let i=-12;i<12;i++){
    const x=i*.65,q=x+.65,a=front(x),b=front(q);
    g.quad([x,0,a],[q,0,b],[q,0,9.5],[x,0,9.5],0xf6e9d7,33,[0,1,0]);
    g.quad([x,-8.9,a],[q,-8.9,b],[q,0,b],[x,0,a],0xdcd6ba,13,[0,0,-1]);
  }
  if(railing)railing(g,front);
  else for(const side of [-1,1]){
    const inner=side<0?1.35:2.60;
    for(let i=0;i<9;i++){
      const x=side*(inner+i*.74),z=front(x)+.12;
      const colour=i<3?(side<0?0x834d74:0xc3a8bf):i%4===0?chalk:0x94849e;
      const p=(h)=>[x+.025*Math.sin(4*i)*h,h,z];
      g.stem(p(.012),p(1.32),.079,.067,colour,8);
      g.stem(p(1.32),p(1.43),.067,.024,colour,8);
      if(i===8)continue;
      const nx=x+side*.74,nz=front(nx)+.12;
      for(const h of [.17,1.18])g.stem(p(h),[nx,h+.023*Math.sin(i),nz],.058,.054,colour,7);
    }
  }
  for(let i=0;i<23;i++){
    const z=-3.76-i*.56,y=-.19*(i+1);
    g.box(.53,y-.21,z,3.76,.42,.59,0xe8dfcd,2);
    g.box(.53,y-.017,z+.26,3.78,.037,.055,chalk);
  }
}
function house(g,x,y,z,w,h,d,dome,shutters=false,domeBuilder){
  const yr=y+h,trim=0xb1bbcb,window=0x5b8199,r=Math.min(w,d)*.46;
  g.box(x,y+h/2,z,w,h,d,0xf4eee1);
  g.box(x,yr-.045,z,w+.19,.17,d+.19,trim);
  g.box(x,yr+.075,z,w+.16,.12,d+.16,chalk);
  for(let i=0;i<3;i++){
    const wx=x+(i-1)*w*.27,wz=z+d/2+.014,wy=y+h*(shutters?.68:.51);
    g.box(wx,wy,wz,w*.155,h*.34,.072,trim);
    g.box(wx,wy+.01*h,wz+.043,w*.108,h*.26,.035,window,11);
    g.box(wx,wy-.14*h,wz+.05,w*.18,.065,.12,chalk);
    if(shutters)for(const side of [-1,1]){
      g.box(wx+side*w*.098,wy,wz,w*.041,h*.35,.067,0x729ab0);
      g.stem([wx-w*.053,wy-side*h*.119,wz+.067],[wx+w*.053,wy+side*h*.119,wz+.067],.022,.023,chalk,6);
    }
  }
  if(dome&&domeBuilder){
    domeBuilder(g,x,yr+.14,z,r,dome);
  }else if(dome){
    for(let k=0;k<8;k++){
      const a=k*Math.PI/16,b=(k+1)*Math.PI/16;
      g.stem([x,yr+.14+r*.83*Math.sin(a),z],[x,yr+.14+r*.83*Math.sin(b),z],
        r*Math.cos(a),r*Math.cos(b),dome,28);
    }
    g.stem([x,yr+.15+.83*r,z],[x,yr+.36+.83*r,z],.034,.015,iron);
  }else{
    for(const s of [-1,1]){
      const a=[x-s*w*.56,yr+.11,z-d*.55],b=[x-s*w*.56,yr+.11,z+d*.55];
      g.quad(a,b,[x,yr+.25+w*.26,z+d*.55],[x,yr+.25+w*.26,z-d*.55],s>0?0xd99970:0xeead77,3,[s,.8,0]);
      const face=z+s*d*.502;
      g.tri([x-w*.50,yr+.07,face],[x+w*.50,yr+.07,face],[x,yr+.20+w*.26,face],0xf0e6d6,0,[0,0,s]);
    }
  }
}
// The original skyline has a low white belvedere to the right of the orange
// cupola: three projecting circular decks with open blue shadows between them.
function belvedere(g,x,y,z){
  const white=0xfcf0e1,reveal=0xb7c8d0,blueGlass=0x698ca6;
  const drum=(a,b,ra,rb,col,kind=0)=>g.stem([x,y+a,z],[x,y+b,z],ra,rb,col,36,kind);
  drum(0,2.41,1.76,1.69,white);
  for(const [base,top,r] of [[2.38,3.67,1.94],[3.67,4.73,1.48],[4.73,5.66,.94]]){
    drum(base-.085,base+.02,r+.16,r+.18,reveal);
    drum(base+.02,base+.16,r+.18,r+.19,white);
    drum(base+.16,top-.09,r*.62,r*.62,blueGlass,11);
    for(let i=0;i<16;i++){
      const a=i*tau/16,px=x+r*.86*Math.cos(a),pz=z+r*.86*Math.sin(a);
      g.stem([px,y+base+.14,pz],[px,y+top-.09,pz],.053,.047,white,8);
    }
    drum(top-.12,top+.035,r+.14,r+.18,white);
  }
  drum(5.71,5.94,.59,.43,0xd6dbd4);drum(5.94,6.09,.43,.09,white);
}
function cupola(g,x,y,z){
  const plaster=0xf4ede4,trim=0xb0bacf;
  g.stem([x,y,z],[x,y+4.65,z],1.30,1.23,plaster,24);
  for(const h of [.38,2.78,4.44])g.stem([x,y+h,z],[x,y+h+.16,z],1.36,1.36,trim,24);
  for(let k=0;k<8;k++){
    const a=k*tau/8,v=[Math.sin(a),Math.cos(a)],p=(h,r)=>[x+v[0]*r,y+h,z+v[1]*r];
    g.stem(p(3.24,1.18),p(4.06,1.18),.204,.204,0x5e8196,10);
    const b=(k+1)*tau/8,q=[x+1.37*Math.sin(b),y+4.62,z+1.37*Math.cos(b)],top=[x,y+6.10,z];
    g.tri(p(4.62,1.37),q,top,k%2?0xe59461:0xe8754f,3,[v[0],.8,v[1]]);
    g.stem(p(4.62,1.37),top,.055,.024,0xffc693,7);
  }
  g.stem([x,y+6.09,z],[x,y+6.45,z],.031,.014,iron);
}
function palmCrown(g,x,y,z,height,lean,seed,innerFronds){
  const rand=seeded(seed),trunk=t=>[x+lean*t*t,y+height*t,z+.37*t*t];
  for(let j=0;j<21;j++){
    const a=j/21,b=(j+1)/21,r=.20-.081*a;
    g.stem(trunk(a),trunk(b),r,r-.004,j%3===0?0x8e817d:0xb29a85,10);
    g.stem(trunk(a),trunk(a+.007),r+.019,r+.006,0x96817a,9);
  }
  const [cx,cy,cz]=trunk(1);
  innerFronds?.(g,cx,cy,cz,rand);
  for(let j=0;j<20;j++){
    const a=j*2.39996+rand()*.22,dx=Math.cos(a),dz=Math.sin(a),len=1.04+rand()*1.29;
    const lift=.59+.81*rand(),fall=.60+1.15*rand();
    const frond=(v,s=0,drop=0)=>[cx+dx*len*v-dz*s,cy+lift*Math.sin(v*2.75)-fall*v*v-drop,cz+dz*len*v+dx*s];
    const greens=[0x4d7969,0x648876,0x597f74,0x7c947d];
    for(let k=0;k<20;k++){
      const u=k/20,n=(k+1)/20,width=.26*(.36+.64*Math.sin(Math.PI*n))*(1.09-.47*u);
      g.stem(frond(u),frond(n),.023-.014*u,.023-.014*n,0x939270,5);
      for(const side of [-1,1]){
        const root=frond(u),ridge=frond(u+.046,side*width*.51,.032);
        const tip=frond(Math.min(1.08,n+.094),side*width,.10+.13*u);
        g.tri(root,frond(n),ridge,greens[(j+k)%4],8,[0,1,0]);
        g.tri(ridge,frond(n),tip,greens[(j+k+1)%4],8,[0,1,0]);
      }
    }
  }
}
export function buildOverlook(detail,innerFronds,architecture,town){
  const g=new Drawing(),rand=seeded(37251);
  porch(g);deck(g,architecture?.railing);
  // Sloped streets on both sides keep the water visible down the centre.
  for(const side of [-1,1]){
    for(let row=0;row<3;row++)for(let i=0;i<4;i++){
      const x=side*(5.7+i*4.48+row*1.79+rand()*.54),z=-9.8-row*7.1+rand()*2.3;
      const y=-3.02-row*.84+.36*Math.sin(x*.43),w=3.25+rand()*.74,h=2.30+rand()*1.02;
      g.box(x,y-3.08,z,5.9,6.14,8.4,0xd8cebb);
      const d=3.17+rand()*.78;
      house(g,x,y,z,w,h,d,(row+i)%3===0?0x4e9dbb:(row+i)%4===0?0x939ac6:0,false,architecture?.tiledDome);
      if(i<2)architecture?.frontage(g,x,y,z,w,h,d,side,(row+i)%3);
    }
  }
  house(g,-8.4,-2.91,-5.65,4.45,4.94,4,0,true);
  cupola(g,7.78,-2.73,-11.5);
  belvedere(g,12.3,-2.02,-14.0);
  const palms=architecture?.palms ?? [[-9.9,-4.50,-12.5,10.07,1.79,615],[8.2,-4.07,-17.45,9.17,-1.23,716],[-14.7,-4.8,-20.,7.03,.95,89],[6.72,-7.2,-29.,7.25,-.80,51]];
  for(const [x,y,z,h,lean,seed] of palms){
    (town?.hillPalm??palmCrown)(g,x,y,z,h,lean,seed,innerFronds);
  }
  detail?.(g,town);
  town?.hill(g);
  const geo=g.geometry();geo.rotateY(overlookYaw);geo.translate(...overlookAt);return geo;
}
