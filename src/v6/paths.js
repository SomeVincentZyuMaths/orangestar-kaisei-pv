// The same centre lines locate the masonry, railings, walking surfaces and map.
import {streetX,flowerAt} from './street-layout.js';
import {overlookAt,overlookYaw} from './overlook.js';

export const clamp=(x,lo,hi)=>Math.max(lo,Math.min(x,hi));
const c=Math.cos(overlookYaw),s=Math.sin(overlookYaw);
export function terrace(x,y,z){
  return [overlookAt[0]+c*x+s*z,overlookAt[1]+y,overlookAt[2]-s*x+c*z];
}
export function localHill(x,z){
  x-=overlookAt[0];
  z-=overlookAt[2];
  return [c*x-s*z,s*x+c*z];
}
export const climb=[
  [-5.1,3.4,36.7],[-15.6,3.4,36.7],[-22.5,5.35,40.4],[-29.7,7.3,40.4],
  [-36.5,9.25,45.4],[-43.6,11.2,45.4],[-50.9,13.15,48.5],
  terrace(0,0,14.7),terrace(0,0,9.45),
];
export const curveX=z=>.53+1.65*(1-Math.cos((z+16.55)*.14));
export const curveY=z=>-.19*23+(z+16.55)*.237-.026*Math.abs(curveX(z));
const toe=terrace(curveX(-56.75),curveY(-56.75),-56.75);
export const promenade=[toe,[-39,.63,-30.6],[-31,.63,-30.6],[-6.1,.63,-29.6],[4.2,.455,-29.6],[5.22,.59,-31.43],[6.49,.63,-31.85]];
export const jet=(d,w=0,y=1.86)=>[14+.92*d+.392*w,y,-100-.392*d+.92*w];
export const jetEntry=7.6;
export const ferryPier=[jet(jetEntry,1.52),jet(jetEntry,5.65),jet(jetEntry,8.8,.58)];
export const townPier=[4.2,.455,-43];
export const towerPier=ferryPier.at(-1);
export const keeperWalk=[jet(11.1,1.2),[32.82,1.86,-102.86]];
export function ferryPosition(time,fraction,out){
  const x=townPier[0]+2.22+(towerPier[0]-townPier[0]-4.43)*fraction;
  const z=townPier[2]+(towerPier[2]-townPier[2])*fraction;
  return out.set(x,.034*Math.sin(time*1.63),z);
}
export const lane=z=>z>=40?streetX(z):streetX(40)*clamp((z-30)/10,0,1);

function line(a,b){
  const dx=b[0]-a[0],dz=b[2]-a[2],length=Math.hypot(dx,dz);
  const ux=dx/length,uz=dz/length;
  const at=(t,w=0,dy=0)=>[a[0]+dx*t-uz*w,a[1]+(b[1]-a[1])*t+dy,a[2]+dz*t+ux*w];
  return {a,b,length,ux,uz,at};
}
export const segments=path=>path.slice(1).map((b,i)=>line(path[i],b));
const walks=[
  ...segments(climb).map(section=>({...section,width:section.a[0] < -42 ? .76 : 1.05})),
  ...segments(promenade).map(section=>({...section,width:1.15})),
  ...segments(ferryPier).map(section=>({...section,width:.78})),
  {...line(jet(2.45),jet(12.1)),width:1.52,squareStart:true},
  {...line(...keeperWalk),width:.46},
];
const bollards=[[-3.74,16,1.95,.84],[-3.73,18.32,1.05,.76],[3.72,17.5,1.1,1.05],
  [-4.96,12.2,1.05,1],[4.9,22,.54,.54],[10.4,-21,2.16,2.16],[17,-28,.89,.89],
  [3.16,-28.5,.37,.37],[26.4,-103.86,.31,.31],
  [8.16,-9.8,.82,.82],[29.7,-106.7,3.3,2.55],[flowerAt[0],flowerAt[2],1.08,1.68]];
for(const side of [-1,1]){
  for(let i=0;i<3;i++)bollards.push([side*(11.34+i*6.65),-31.78,.36,.36]);
  for(let i=0;i<6;i++)bollards.push([side*(7.1+i*4.22),-32.12,.38,.38]);
}
for(const [z,side] of [[86,-1],[81,1],[72,-1],[65,1],[60,-1],[47,1],[48,-1],[66,1]])
  bollards.push([streetX(z)+side*2.59,z,.84,.71]);
for(const [x,z] of [[streetX(77.6)-2.36,77.6],[streetX(60.8)+2.54,60.8]])
  bollards.push([x,z,.52,1.24]);

// Heights are continuous across each flight, including the short nosing at the foot.
export function floorAt(x,z){
  for(const [cx,cz,w,d] of bollards)if(Math.abs(x-cx)<w&&Math.abs(z-cz)<d)return null;
  const laneWidth=z>37.85&&z<40 ? 1.57 : 2.36;
  if(z>=30 && z<94.2 && Math.abs(x-lane(z))<laneWidth)return 3.4;
  if(z>=19.12&&z<30&&Math.abs(x)<18){
    if(z>29.4&&Math.abs(x)>2.5)return null;
    const arch=Math.abs(x-Math.round(x/7.4)*7.4);
    if(Math.abs(x)<16.2 && (arch<2.51 || (z>21.1&&z<28.6)))return 3.4;
    return null;
  }
  if(z>14.99 && z<19.12 && Math.abs(x)<(z<16.15?4.93:14.6))return 3.4;
  if(z>=-4.68&&z<=15&&Math.abs(x)<4.93)return 3.4;
  if(z>-24.85&&z< -4.68&&Math.abs(x)<4.92)return 3.4-3.168*(-4.68-z)/20.17;
  if(z>=-44&&z<=-24.62&&Math.abs(x-4.2)<.8)return .455;
  if(x>5.81&&x<7.34&&z>=-31.56&&z<=-26.8)return .63+1.995*clamp((z+31.56)/4.76,0,1);
  if(z>=-32.35&&z<=-27.42&&Math.abs(x)>5.47&&Math.abs(x)<32.1){
    if(z> -31.39&&x>5.47&&x<7.9)return null;
    return .63;
  }
  if(x>5.82&&x<7.36&&z>=-27.2&&z< -7.3)return 2.625;
  if(x>=7.36&&x<13.85&&z>=-26.5&&z< -17 && Math.abs(x-10.4)+Math.abs(z+21)<8)return 2.625;
  const [u,v]=localHill(x,z);
  const halfWidth=v<1.42?5.78:v<3.96?1.34:3.05;
  if(v>=-3.1&&v<=9.55&&Math.abs(u)<halfWidth){
    if(v>8.17&&Math.abs(u)>1.17)return null;
    if(v< -1.67&& (u< -1.38||u>3.06))return null;
    return 15.1;
  }
  if(v< -3.1 && v>=-16.55 && Math.abs(u-.53)<1.39)
    return 15.1-4.37*clamp((-v-3.28)/13.27,0,1);
  if(v< -16.55 && v>=-56.75 && Math.abs(u-curveX(v))<1.16)return 15.1+curveY(v);
  let floor=null,closest=Infinity;
  for(const {a,length,ux,uz,at,width,squareStart} of walks){
    const dx=x-a[0],dz=z-a[2],dist=dx*ux+dz*uz;
    if(squareStart&&dist<0)continue;
    if(dist< -width||dist>length+width||Math.abs(dx*uz-dz*ux)>width)continue;
    const t=clamp(dist/length,0,1);
    const p=at(t);
    const offset=Math.hypot(p[0]-x,p[2]-z);
    if(offset>=width||offset>=closest)continue;
    closest=offset;
    const rise=at(1)[1]-a[1];
    // The landings cut a short arc out of each sloped flight.
    const landing=Math.abs(rise)>.55 ? .6 : 0;
    const start=rise<0?landing:0;
    const fraction=clamp((dist-start)/(length-landing),0,1);
    floor=a[1]+rise*fraction;
  }
  return floor;
}

export const landmarks=[
  {id:'rain',name:'雨巷',at:[streetX(81),3.4,81],yaw:.14,pitch:-.09,time:63},
  {id:'chime',name:'风铃店',at:[-1.21,3.4,46.7],yaw:.69,pitch:.68,time:32},
  {id:'climb',name:'山道',at:climb[3],yaw:-2.2,pitch:.07,time:47},
  {id:'loggia',name:'花架露台',at:terrace(0,0,7.6),yaw:.22,pitch:.22,time:149},
  {id:'steps',name:'蓝顶长阶',at:terrace(.53,-1.6,-8.15),yaw:.22,pitch:-.16,time:174},
  {id:'arcade',name:'穿街拱廊',at:[0,3.4,27],yaw:0,pitch:.06,time:88.5},
  {id:'bench',name:'纸飞机长椅',at:[-1.65,3.4,18.2],yaw:-.74,pitch:-.22,time:261},
  {id:'square',name:'放晴广场',at:[0,3.4,11.2],yaw:.08,pitch:.15,time:101.2},
  {id:'clock',name:'海边钟楼',at:[6.55,2.625,-25.85],yaw:2.49,pitch:.59,time:104.5},
  {id:'pier',name:'木栈桥',at:townPier,yaw:-.29,pitch:.04,time:110},
  {id:'light',name:'灯塔堤头',at:towerPier,yaw:-.92,pitch:.36,time:227},
  {id:'keeper',name:'守塔屋',at:keeperWalk[0],yaw:1.17,pitch:.19,time:234},
];
export const landmark=id=>landmarks.find(point=>point.id===id);
export function nearShot(t){
  const cuts=[[28.93,'rain'],[41.91,'chime'],[46.8,'rain'],[56.15,'loggia'],[80.55,'rain'],
    [87.9,'chime'],[90.32,'arcade'],[97,'bench'],[104,'square'],[146.8,'pier'],
    [169.01,'loggia'],[185.24,'steps'],[196.43,'loggia'],[205.4,'square'],[225.45,'pier'],
    [240.39,'light'],[249.094,'loggia'],[Infinity,'bench']];
  return landmark(cuts.find(([end])=>t<end)[1]);
}
