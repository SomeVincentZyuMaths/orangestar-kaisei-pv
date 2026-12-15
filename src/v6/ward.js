// Street elevations seen when turning back from the sea, and the ridge above
// the old town. The far slope is lower behind the main release camera.
import * as THREE from 'three';
import {Drawing,seeded} from './geometry.js';
import {skin,rope} from './surfaces.js';
import {overlookAt,overlookYaw} from './overlook.js';

const ivory=0xefe1c5,cedar=0x8b5844,blue=0x477786,iron=0x405460,tau=Math.PI*2;

function pine(g,x,y,z,h,rng){
  const bark=0x78513b,lean=(rng()-.6)*.5,axis=t=>[x+h*lean*t*t,y+h*t,z+.19*t];
  for(let k=0;k<5;k++)g.stem(axis(k*.19),axis((k+1)*.19),h*(.044-.006*k),h*(.038-.006*k),bark,7,4);
  for(let i=0;i<9;i++){
    const a=i*2.4+.42*rng(),u=.36+i*.069;
    const cp=axis(u),r=h*(.13+.09*rng());
    const px=cp[0]+h*(1-u)*.52*Math.cos(a),pz=cp[2]+h*(1-u)*.52*Math.sin(a),py=cp[1]+.27;
    g.stem(axis(u-.112),[px,py,pz],.031*h,.008*h,bark,6,4);
    const ink=[0x2e6052,0x347254,0x4d815c,0x6f8d50][i%4];
    skin(g,14,6,(s,t)=>{
      const theta=s*tau,height=(t-.5)*Math.PI;
      const reach=r*Math.cos(height)*(.83+.17*Math.sin(theta*4+i)+.1*Math.cos(7*theta+height*6));
      return [px+Math.cos(theta)*reach,py+.54*r*Math.sin(height),pz+Math.sin(theta)*reach];
    },(s,t)=>[Math.cos(s*tau),t-.5,Math.sin(s*tau)],ink,8);
    for(let k=0;k<21;k++){
      const theta=k*2.4+i,dx=Math.cos(theta),dz=Math.sin(theta);
      const h0=.27*Math.cos(theta*3.2),reach=.87+.23*Math.sin(theta*5.);
      const p=(t,w,b)=>[px+r*(dx*t-dz*w),py+r*(b+t*h0),pz+r*(dz*t+dx*w)];
      const start=p(.31,0,-.08),tip=p(reach,0,.04);
      g.tri(start,p(.74,.22,.08),tip,ink,8,[dx*.6,1,dz*.6]);
      g.tri(start,p(.74,-.22,.08),tip,ink,8,[dx*.6,1,dz*.6]);
      for(let j=-2;j<=2;j++){
        const hue=[0x33684e,0x50814a,0x6b975c][(i+j+3)%3];
        const w=.113*j,length=reach+.12*Math.cos(k+j);
        g.tri(p(.52,w*.35,.01),p(.83,w-.09,.14),p(length,w,.18+.12*Math.sin(j+i)),hue,8,[dx*.4,1,dz*.4]);
      }
    }
  }
}
function cottage(g,x,y,z,style){
  const paint=[0xf2ddbe,0xf0bf99,0xe6ede1,0xeacb8c][style%4];
  const tile=[0xb25544,0x487988,0xc56b46][style%3];
  const height=3.23+(style%2)*1.93,top=y+height;
  g.box(x,y-2.65,z,5.63,5.3,5.71,0xa9a18d,13);
  g.box(x,y+height/2,z,5.54,height,5.37,paint,13);
  for(const sign of [-1,1]){
    const end=x+sign*2.77,eave=z+sign*2.93;
    g.tri([end,top,z-2.69],[end,top,z+2.69],[end,top+1.22,z],paint,13,[sign,0,0]);
    g.quad([x-3.02,top,eave],[x+3.02,top,eave],[x+3.02,top+1.29,z],[x-3.02,top+1.29,z],tile,3,[0,1,sign]);
    g.box(x,top-.06,eave,6.11,.16,.14,cedar,4);
    for(let j=-10;j<=10;j++){
      const cx=x+j*.294;
      g.stem([cx,top+.01,eave],[cx,top+1.31,z],.044,.048,tile,5,3);
    }
    for(const level of height>4?[1.39,3.87]:[1.54]){
      for(let i=-1;i<=1;i++){
        const cx=x+i*1.68,fy=y+level,front=z+sign*2.713;
        const door=!i&&level<2;
        const h=door?2.17:1.23,mid=door?y+1.13:fy;
        g.box(cx,mid,front,.94,h,.14,door?blue:0x55798a,door?4:11);
        g.box(cx,mid,front+sign*.087,.045,h,.041,ivory);
        g.box(cx,mid+.22,front+sign*.087,.96,.044,.045,ivory);
        for(const side of [-1,1]){
          g.box(cx+side*.614,mid,front,.214,h+.08,.12,blue);
          for(let k=0;k<8;k++)g.box(cx+side*.614,mid+h*(k-3.5)/8,front+sign*.082,.212,.034,.04,0x819e92);
        }
        g.box(cx,mid-h*.5,front,1.56,.094,.4,ivory);
      }
      for(const offset of [-1.27,.99]){
        g.box(end,y+level,z+offset,.134,1.31,.91,blue,11);
        g.box(end,y+level-.68,z+offset,.33,.097,1.08,ivory);
        for(const dz of [-.45,0,.45])g.box(end+sign*.07,y+level,z+offset+dz,.078,1.32,.062,ivory);
      }
    }
  }
  g.stem([x-3.14,top+1.31,z],[x+3.14,top+1.31,z],.108,.108,cedar,9,3);
  g.box(x+1.45,top+.97,z+.46,.49,1.88,.53,paint,13);
  g.box(x+1.45,top+1.93,z+.46,.62,.16,.72,ivory);
}

function northernRidge(){
  const g=new Drawing(),rng=seeded(45187);
  for(let layer=0;layer<3;layer++){
    const edge=(i,t)=>{
      const x=i*7,z=114+layer*27+t*31+5*Math.cos(x*.043+layer);
      const h=9+layer*7+4*Math.sin(x*.14+layer)+5*Math.sin(x*.06)+2.1*Math.cos(i*1.78);
      return [x,-.1+t*h,z];
    };
    for(let i=-25;i<25;i++)for(let j=0;j<6;j++){
      const u=j/6,v=(j+1)/6;
      g.quad(edge(i,u),edge(i+1,u),edge(i+1,v),edge(i,v),[0x627f70,0x557b66,0x4b6b77][layer],19,[0,1,-1]);
    }
  }
  for(let i=0;i<11;i++){
    const x=-87+6.52*i,y=4.9+(i%4)*.42+Math.max(0,9-i)*.74,z=65.5+4*Math.sin(x*.37);
    g.box(x,y/2-.45,z,6.75,y+.9,8.25,0xb4a48e,13);
    cottage(g,x,y,z,i);
    pine(g,x+3.21,y-.12,z-2.9,3.65+rng()*3.61,rng);
  }
  for(const [x,y,z,id] of [[-11,3.4,32.55,1],[7.39,3.4,33.87,2],[14.6,3.4,34.6,0],
    [-22.7,3.35,30.2,3],[-23.2,3.07,22.43,0],[-29.61,3.42,24.9,2],[-36,4.2,27.63,0],
    [-42,5.4,32.7,1],[-62,8.64,47.81,3],[-66.97,8.31,38.86,2],[-56.07,10.8,53.38,1]]){
    g.box(x,y/2-.21,z,6.28,y+.42,6.64,0xb1a693,13);
    cottage(g,x,y,z,id);
    pine(g,x+3.02,y-.18,z+(x===-11?-.55:2),4.12+rng()*2.61,rng);
  }
  for(const [x,z] of [[-19.7,18],[-16,33],[-26,32],[-34,33],[-41,38],[-47,39.5],
    [-60,39],[-63,44],[-70,35],[-10.85,98],[2.65,94.87],[9,39],[18.67,36.9]]){
    pine(g,x,2.65,z,5.7+3.57*rng(),rng);
  }
  return g.geometry();
}
function belvedere(){
  const g=new Drawing(),rng=seeded(978);
  // Rear colonnade. Two corner bays enclose the small court but leave the
  // centre clear from the mountain stair to the opening above the water.
  for(const side of [-1,1]){
    const end=side*4.32;
    g.box(end,-7.52,11.25,4.74,15.02,5.42,0xe1c9a6,13);
    g.box(end,.121,11.25,4.77,.23,5.43,ivory);
    g.box(side*6.58,1.73,11.36,.31,3.46,5.38,ivory);
    for(const z of [8.97,11.25,13.6]){
      const x=side*2.35;
      g.box(x,1.76,z,.28,3.33,.28,blue,32);
      g.box(x,.25,z,.46,.41,.46,ivory);
      g.box(x,3.25,z,.51,.29,.5,blue,32);
      g.stem([x,2.47,z],[x+.83*side,3.33,z],.068,.055,cedar,7,4);
    }
    g.box(end,3.41,11.31,5.09,.28,5.61,0x396576,32);
    for(let j=0;j<17;j++){
      const z=8.58+j*.34;
      g.stem([side*1.76,3.49,z],[side*6.94,3.79,z],.134,.14,j%3===0?0x477b8e:blue,7,3);
    }
    for(const z of [9.9,12.58]){
      g.box(side*6.38,1.6,z,.17,2.12,1.3,cedar,4);
      g.box(side*6.26,1.6,z,.071,1.93,1.12,0x65828a,11);
      g.box(side*6.14,.58,z,.45,.12,1.43,ivory);
      for(let k=-2;k<=2;k++)g.box(side*6.19,1.6,z+.24*k,.088,2,.037,cedar,14);
      g.box(side*3.61,.56,z,.48,.092,1.47,side>0?0xad7953:0xa26845,4);
      for(const k of [-1,1])g.box(side*3.61,.34,z+k*.57,.27,.45,.16,blue);
    }
    pine(g,side*7.23,-.46,6.61,5.32,rng);
    g.box(side*7.05,-6.77,6.14,1.46,13.63,6.49,0xcdb893);
  }
  for(let n=0;n<10;n++)g.box(0,5.81,2.81+n*.45,10.71,.22,.32,0x406a7d,32);
  for(const side of [-1,1]){
    const at=t=>[side*(1.8+.86*t),2.85-.22*Math.sin(t*Math.PI),9.54];
    rope(g,at,10,.021,iron);
    g.stem([1.8*side,3.46,9.54],at(0),.018,.018,iron,6);
    g.stem([2.66*side,3.46,9.54],at(1),.018,.018,iron,6);
    const [x,,z]=at(.5);
    g.stem([x,2.63,z],[x,2.51,z],.019,.14,iron,9);
    g.stem([x,2.51,z],[x,2.21,z],.131,.105,0xffae66,9,24);
    g.stem([x,2.21,z],[x,2.13,z],.113,.036,iron,9);
  }
  const geo=g.geometry();
  geo.rotateY(overlookYaw);
  geo.translate(...overlookAt);
  return geo;
}


function seaWall(){
  const g=new Drawing();
  for(const side of [-1,1]){
    for(let n=0;n<10;n++){
      const x=side*(6.87+n*2.64);
      g.box(x,.183,-33.13,2.616,.69,.281,0xa2927a,13);
      g.box(x,.59,-33.14,2.623,.14,.344,0xf5dfb8);
      for(const sign of [-1,1])g.box(x+1.12*sign,.41,-33.245,.095,.38,.15,iron);
      g.stem([x,.19,-33.29],[x,.38,-33.29],.052,.053,iron,8);
      rope(g,t=>[x+.13*Math.cos(t*tau),.22+.13*Math.sin(t*tau),-33.3],16,.025,iron);
    }
    for(let i=0;i<3;i++){
      const x=side*(11.34+i*6.65);
      g.stem([x,.58,-31.78],[x,3.54,-31.78],.072,.049,blue,9);
      g.stem([x,3.54,-31.78],[x,3.54,-32.46],.044,.044,blue,8);
      g.stem([x,3.55,-32.45],[x,3.38,-32.45],.059,.208,blue,10);
      g.stem([x,3.38,-32.45],[x,3.26,-32.45],.139,.112,0xffcf89,10,24);
      g.stem([x,.59,-31.78],[x,.85,-31.78],.129,.094,iron,9);
    }
    // Buttresses, shuttered storage bays and a drip edge below the clock.
    for(let j=0;j<9;j++){
      const x=side*(8.99+j*2.21);
      g.box(x,1.64,-26.82,2.17,2.06,.17,0xbcada1,13);
      g.box(x,2.62,-26.86,2.18,.135,.32,ivory);
      g.box(x-1.035,1.54,-26.916,.16,1.84,.34,0xb7ac96);
      if(j%3===1)continue;
      g.box(x,1.37,-26.941,1.14,1.48,.13,iron,4);
      for(let i=-4;i<=4;i++)g.box(x+i*.117,1.37,-27.02,.107,1.44,.041,blue,4);
      g.box(x,1.37,-27.05,.062,1.44,.042,cedar,4);
      g.box(x,2.17,-27.05,1.33,.11,.33,ivory);
    }
  }
  return g.geometry();
}

export function backstreets(scene,paint){
  const blocks=[northernRidge(),belvedere(),seaWall()].map(geo=>{
    const mesh=new THREE.Mesh(geo,paint);
    mesh.layers.enable(1);
    scene.add(mesh);
    return mesh;
  });
  return visible=>{for(const mesh of blocks)mesh.visible=visible;};
}
