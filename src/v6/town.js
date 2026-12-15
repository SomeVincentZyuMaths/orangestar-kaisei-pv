import * as THREE from 'three';
import {village} from './village.js';
import {garden} from './garden.js';
import {buildHarbor} from './harbor.js';
import {carveBench} from './bench.js';
import {headlands} from './channel.js';
import * as street from './street.js';
import * as quay from './quay.js';
import {backstreets} from './ward.js';
import {windBell} from './chime.js';
import {ease} from './direction.js';
export {chimeCamera,windBell} from './chime.js';
export {maple} from './street.js';
export {planters,hill,potSupport,smallDome} from './loggia.js';
export {hillPalm} from './quay.js';
export {jetEntry} from './paths.js';

let blocks,port;
export function harbour(){
  return port??=buildHarbor(true,true,carveBench,headlands,quay);
}
export function streetBlocks(){
  return blocks??=[...village(street),harbour()];
}

// On the return trip the nose reaches the string before the keel. Carry
// the lens through the same updraft to keep the wing centred across the cut.
export function clearBunting(camera,plane,t){
  if(t<250.5||t>259.8)return;
  const lift=u=>1.23*ease(250.5,255,u)*(1-ease(255.85,259.8,u));
  const height=lift(t);
  plane.position.y+=height;
  plane.rotateX(Math.atan2(lift(t+.05)-lift(t-.05),.44));
  camera.position.y+=height;
  camera.updateMatrixWorld();
}

export function dress(scene,paint){
  const houses=new THREE.Group();
  for(const geo of streetBlocks().slice(0,-1)){
    const mesh=new THREE.Mesh(geo,paint);
    mesh.layers.enable(1);
    houses.add(mesh);
  }
  const plants=garden(houses,paint,{...street,windBell});
  scene.add(houses);
  const boat=quay.landing(scene,paint);
  const neighborhood=backstreets(scene,paint);
  return (time,view)=>{
    neighborhood(Boolean(view));
    plants.bell(time);
    quay.cruise(time,boat,view?.voyage);
  };
}
