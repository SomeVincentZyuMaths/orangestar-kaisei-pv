import * as THREE from 'three';
import {weather} from './direction.js';
import {clamp,floorAt,landmarks,landmark,nearShot,townPier,towerPier,ferryPosition,localHill} from './paths.js';

export const skies=[
  {name:'檐雨',time:50,grade:2,color:'#a0bdcf'},
  {name:'放晴',time:114,grade:0,color:'#74caff'},
  {name:'薄荷海',time:149,grade:1,color:'#7be0c1'},
  {name:'暮色',time:191,grade:3,color:'#c4a2ea'},
  {name:'夕照',time:257,grade:2,color:'#ffb36c'},
];
const skyAt=t=>t<101.174?0:t<129.155?1:t<177.125?2:t<232.92?3:4;
const smooth=x=>x*x*(3-2*x);
const distance=(p,a)=>Math.hypot(p.x-a[0],p.z-a[2]);
const controls=['KeyW','KeyS','KeyA','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','ShiftLeft','ShiftRight'];

export function walker(stage,joystick){
  const position=new THREE.Vector3();
  const view={position,yaw:0,pitch:0,fov:61,time:0,weather:{},blend:1,voyage:0};
  let active=false,origin,sky,elapsed=0,travel=null,nearest;
  const keys=new Set(),stick=new THREE.Vector2();
  let drag=null,thumb=null,dx=0,dy=0;
  function releaseStick(){
    stick.set(0,0);
    thumb=null;
    joystick.style.setProperty('--x','0px');
    joystick.style.setProperty('--y','0px');
  }
  function release(){
    keys.clear();
    drag=null;
    releaseStick();
  }
  addEventListener('blur',release);
  document.addEventListener('visibilitychange',release);
  document.addEventListener('keydown',event=>{
    if(!active||event.ctrlKey||event.metaKey||event.altKey||!controls.includes(event.code))return;
    if(event.target.tagName==='INPUT'&&event.code.startsWith('Arrow'))return;
    event.preventDefault();
    keys.add(event.code);
  });
  document.addEventListener('keyup',event=>keys.delete(event.code));
  stage.addEventListener('pointerdown',event=>{
    if(!active||drag!==null||event.button!==0)return;
    stage.setPointerCapture(event.pointerId);
    drag=event.pointerId;
    dx=event.clientX;dy=event.clientY;
  });
  stage.addEventListener('pointermove',event=>{
    if(drag!==event.pointerId||!active)return;
    const sensitivity=2.15/Math.min(840,innerHeight);
    view.yaw-=(event.clientX-dx)*sensitivity;
    view.pitch=clamp(view.pitch+(event.clientY-dy)*sensitivity,-1.25,1.34);
    dx=event.clientX;dy=event.clientY;
  });
  stage.addEventListener('lostpointercapture',event=>{
    if(event.pointerId===drag)drag=null;
  });
  stage.addEventListener('wheel',event=>{
    if(!active)return;
    event.preventDefault();
    view.fov=clamp(view.fov+event.deltaY*.036,31,82);
  },{passive:false});
  joystick.onpointerdown=event=>{
    if(!active||thumb!==null)return;
    joystick.setPointerCapture(event.pointerId);
    thumb=event.pointerId;
    moveStick(event);
  };
  function moveStick(event){
    if(thumb!==event.pointerId)return;
    const rect=joystick.getBoundingClientRect(),r=rect.width*.34;
    stick.set((event.clientX-rect.left-rect.width*.5)/r,(event.clientY-rect.top-rect.height*.5)/r);
    stick.clampLength(0,1);
    joystick.style.setProperty('--x',stick.x*r+'px');
    joystick.style.setProperty('--y',stick.y*r+'px');
  }
  joystick.onpointermove=moveStick;
  joystick.onlostpointercapture=releaseStick;

  function move(x,z){
    const y=floorAt(x,z);
    if(y===null||Math.abs(position.y-1.59-y)>.49)return false;
    position.set(x,position.y+(y+1.59-position.y)*.42,z);
    return true;
  }
  function advance(dt){
    const down=code=>Number(keys.has(code));
    const right=down('KeyD')-down('KeyA')+stick.x;
    const forward=down('KeyW')-down('KeyS')+down('ArrowUp')-down('ArrowDown')-stick.y;
    if(!dt||Math.hypot(right,forward)<=.02)return;
    const speed=keys.has('ShiftLeft')||keys.has('ShiftRight')?5.6:2.28;
    const delta=speed*dt/Math.max(1,Math.hypot(right,forward));
    const steps=Math.ceil(delta/.07);
    const cos=Math.cos(view.yaw),sin=Math.sin(view.yaw);
    const x=(cos*right+sin*forward)*delta/steps;
    const z=(sin*right-cos*forward)*delta/steps;
    for(let i=0;i<steps;i++){
      if(!move(position.x+x,position.z+z)){
        if(!move(position.x+x,position.z))move(position.x,position.z+z);
      }
    }
  }
  function place(point){
    release();
    travel=null;
    nearest=point;
    view.voyage=point.at[2]<-80?1:0;
    position.fromArray(point.at);
    position.y=(floorAt(position.x,position.z)??position.y)+1.59;
    view.yaw=point.yaw;
    view.pitch=point.pitch;
    view.fov=point.id==='chime'?34:61;
  }
  function setSky(index,instant=false){
    origin=instant?index:sky;
    sky=index;
    elapsed=instant?2:0;
    view.from=skies[origin].grade;
    view.to=skies[sky].grade;
  }
  function enter(t){
    place(nearShot(t));
    setSky(skyAt(t),true);
    view.time=t;
    active=true;
  }
  function ferry(){
    if(travel){
      place(landmark(travel.to?'light':'pier'));
      return;
    }
    if(!canBoard())return;
    release();
    const to=distance(position,townPier)<3?1:0;
    travel={to,progress:0};
    view.yaw=to?.28:-2.85;
    view.pitch=.02;
    view.fov=68;
  }
  function canBoard(){
    return Math.min(distance(position,townPier),distance(position,towerPier))<2.7;
  }
  function animate(dt){
    view.time+=dt;
    elapsed+=dt;
    view.blend=smooth(Math.min(1,elapsed/1.65));
    const a=weather(skies[origin].time),b=weather(skies[sky].time);
    for(const k of Object.keys(a))view.weather[k]=THREE.MathUtils.lerp(a[k],b[k],view.blend);
    if(active)view.yaw+=1.57*dt*(Number(keys.has('ArrowRight'))-Number(keys.has('ArrowLeft')));
    if(travel){
      travel.progress=Math.min(1,travel.progress+dt/16);
      const u=smooth(travel.progress);
      view.voyage=travel.to?u:1-u;
      ferryPosition(view.time,view.voyage,position);
      position.y+=1.89;
      if(travel.progress===1)place(landmark(travel.to?'light':'pier'));
    }else if(active)advance(dt);
    const [u,v]=localHill(position.x,position.z);
    view.porch=Math.abs(u)<13&&v> -24&&v<13;
    view.water=!view.porch&&position.z< -4.6;
    nearest=landmarks.reduce((a,b)=>distance(position,b.at)<distance(position,a.at)?b:a);
    return view;
  }
  return {view,enter,place,animate,setSky,ferry,canBoard,
    get sky(){return sky;},get cruising(){return Boolean(travel);},get nearest(){return nearest;},
    enable(value){active=value;release();},
  };
}
