import * as THREE from 'three';
import {Drawing} from './geometry.js';

export const length=264.308027;
export const goodbye=100.190, openSky=101.174;
const smooth=t=>t*t*(3-2*t);
export function ease(a,b,t) { return smooth(THREE.MathUtils.clamp((t-a)/(b-a),0,1)); }
export function weather(t) {
  const sun=t<openSky?.08+.22*ease(46,75,t)+.08*ease(98,101,t):.96+.04*ease(openSky,106,t);
  const night=ease(175,191.5,t)*(1-ease(200.0,205.53,t));
  return { day:sun*(1-.53*night), night, shower:(1-.46*ease(52,75,t))*(1-ease(96.2,openSky,t)), wind:.35+.6*ease(96,102,t) };
}

export function foldPlane() {
  const g=new Drawing(),nose=[0,.12,-1.19],tail=[0,-.19,.64];
  for (const s of [-1,1]){
    const fold=[s*.15,.064,.75],wing=[s*1.06,.225,.80],inner=[s*.73,.17,.76];
    g.tri(nose,tail,fold,s<0?0x8ab2c7:0x9dcbd0,6,[s,0,0]);
    g.tri(nose,fold,inner,s<0?0xfff8df:0xf6efda,6,[0,1,0]);
    g.tri(nose,inner,wing,s<0?0xf0b0ae:0xf1d99c,6,[0,1,0]);
    const down=p=>[p[0],p[1]-.024,p[2]];
    g.tri(down(nose),down(fold),down(wing),s<0?0xa7d2d0:0x9cc3d2,6,[0,-1,0]);
    const A=[s*.06,.122,-.92],B=[s*.24,.096,.74],C=[s*.256,.100,.74];
    g.tri(A,B,C,0xc5b9a4,6,[0,1,0]);
  }
  return g.geometry();
}

const flightKeys=[
  [0,-3.74,4.47,16.0],[93.26,-3.74,4.47,16.0],[95.99,-3.74,4.49,16.0],
  [97.3,-3.46,4.90,16.38],[98.8,-2.69,5.48,17.53],[100.19,-1.62,6.02,18.40],
  [100.81,-1.32,7.90,15.28],[101.174,-1.08,10.56,9.35],[102.4,.65,12.71,-.20],
  [104.6,3.14,13.95,-13.32],[108.88,-4.5,12.06,-26.8],[114.86,-.38,9.72,-38],
  [121.13,6.2,11.33,-45.2],[130.6,15.4,11.1,-64.0],[145,26.5,11.7,-91],
  [161,12.8,13.4,-82],[174.28,-11.,15.,-75.],[185.24,-22.,14.3,-66.],
  [196.43,-15.4,12.8,-55],[205.53,-7.3,12.5,-41],[214.67,1.9,10.,-32.],
  [222.85,9.6,6.3,-40.5],[230.6,10.6,4.7,-48.2],[240,6.9,2.45,-48.4],
  [250.,4.15,.76,-42.92],[253.,4.19,.63,-42.8],[length,4.19,.63,-42.8]
];
const positions=flightKeys.map(k=>new THREE.Vector3(...k.slice(1)));
export function positionAt(t,out) {
  const i=THREE.MathUtils.clamp(flightKeys.findIndex(k=>k[0]>t)-1,0,flightKeys.length-2);
  if(t>=flightKeys.at(-1)[0])return out.copy(positions.at(-1));
  const a=flightKeys[i][0],b=flightKeys[i+1][0],u=THREE.MathUtils.clamp((t-a)/(b-a),0,1);
  if(t<95.99 || t>253)return out.lerpVectors(positions[i],positions[i+1],u);
  // Time-aware Hermite interpolation keeps velocity continuous at cut boundaries.
  const j=Math.max(0,i-1),l=Math.min(i+2,positions.length-1);
  const w=(b-a)/(flightKeys[i+1][0]-flightKeys[j][0]);
  const v=(b-a)/(flightKeys[l][0]-a),u2=u*u,u3=u2*u;
  out.copy(positions[i]).multiplyScalar(2*u3-3*u2+1).addScaledVector(positions[i+1],-2*u3+3*u2);
  const h1=u3-2*u2+u,h2=u3-u2;
  return out.addScaledVector(positions[i+1],h1*w).addScaledVector(positions[j],-h1*w)
    .addScaledVector(positions[l],h2*v).addScaledVector(positions[i],-h2*v);
}
const next=new THREE.Vector3(), direction=new THREE.Vector3(),zero=new THREE.Vector3(),up=new THREE.Vector3(0,1,0),basis=new THREE.Matrix4();
export function fly(mesh,t) {
  positionAt(t,mesh.position);
  positionAt(t+.05,next); direction.subVectors(next,mesh.position);
  if(t<96.4)direction.set(.3,.012,-1);
  if(t>249)direction.lerp(new THREE.Vector3(-.20,.025,1),ease(249,252,t));
  if(direction.lengthSq()<1e-8)direction.set(-.20,.025,1);
  basis.lookAt(zero,direction,up);mesh.quaternion.setFromRotationMatrix(basis);
  const flying=ease(95.7,98.4,t)*(1-ease(248,253,t));
  mesh.rotateZ(.11+flying*(.34*Math.sin(t*.79)+.17*Math.sin(t*1.52)));
  mesh.scale.setScalar(.84);
}

// Each rig describes two positions and two points of interest, in world metres.
const rigs={
  portico:[[1.0,5.7,30.8],[-.45,5.92,27.1],[.1,6.35,-12],[-.65,6.9,-12],48,48,0,-.6],
  flower:[[-2.18,5.30,16.20],[-2.58,4.95,16.45],[-3.72,4.53,18.31],[-3.71,4.63,18.33],40,41,1,-.6],
  tile:[[1.65,4.51,9.1],[.41,4.29,7.26],[-.25,3.405,5.41],[-1.1,3.405,4.71],54,57,-3,0],
  puddle:[[.72,4.28,10.40],[1.04,4.01,11.16],[1.26,3.40,12.93],[1.49,3.40,12.92],43,45,-2.1,.4],
  roof:[[-3.5,8.4,13.8],[-1.30,8.9,12.4],[-12.1,8.6,-4.6],[-10.8,9.3,-6.4],39,42,0,.7],
  fold:[[-2.27,5.48,17.64],[-2.62,5.15,17.62],[-3.72,4.50,16.02],[-3.67,4.50,15.98],36,34,-2,1],
  lift:[[-1.95,5.42,13.82],[-.42,6.48,14.60],[-3.72,4.50,16.02],[-2.10,5.65,17.80],42,48,-1.7,1.1],
  palm:[[1.70,5.3,5.20],[.1,5.7,3.2],[-7.6,13.6,-2.8],[-7.6,14.6,-3.4],43,41,-3,-1],
  arcade:[[-10.2,5.14,25.26],[-6.31,5.42,24.97],[.6,5.71,20.26],[2.5,6.03,18.7],48,49,1,0],
  tower:[[1.8,6.33,5.6],[2.5,7.24,3.0],[10.40,10.4,-21],[10.45,12.58,-21],32,31,.6,-.7],
  stair:[[-1.5,4.53,.37],[.71,4.38,-4.8],[1.,4.57,-24],[2.2,4.53,-29],54,60,-1.2,1.1],
  flags:[[.8,6.81,2.54],[-1.19,7.30,2.23],[-1.70,9.31,-2.1],[-2.40,9.25,-2.1],53,53,-3.6,0],
  water:[[-2.3,1.17,-42.3],[.85,1.45,-46.2],[-10.2,1.38,-60.0],[-10.0,2.15,-59],38,43,-1,.5],
  passage:[[.92,5.38,33.5],[-.92,5.50,24.84],[.30,5.64,12.5],[-.72,5.98,10.8],50,54,0,-1.5],
  approach:[[3.63,5.90,24.77],[1.2,6.15,20.95],[-.30,6.35,16.15],[-1.6,6.62,10.4],39,48,-3.6,-.8],
  release:[[2.15,12.65,13.60],[1.72,15.22,5.9],[-.25,10.85,-20.7],[-.92,11.34,-33.3],66,57,-2.3,.20],
  panorama:[[-.9,12.65,15.2],[2.60,14.58,12.4],[1.0,4.63,-32.0],[-.6,4.53,-38],56,56,-.8,.7],
  sail:[[-1.7,3.15,-46],[.20,2.41,-49.71],[-10.,2.30,-59],[-10,2.01,-59],41,39,.3,-.6],
  pier:[[6.36,1.5,-34.5],[5.7,1.28,-39.11],[4.12,.66,-42.76],[4.15,.84,-44.3],46,46,-.5,.5],
  after:[[2.90,1.68,-41.04],[3.21,1.32,-41.55],[4.15,.63,-42.76],[4.17,.71,-42.78],39,42,-1.0,1.0],
  horizon:[[-1.51,5.45,-8.1],[.3,6.95,-12.3],[.5,5.95,-39.4],[.81,7.22,-47],54,58,0,.6],
  sky:[[-4.,9.6,9.5],[-2.2,11.0,6.4],[4.90,15.2,-19.5],[5.20,17.1,-26.7],53,53,-2,1],
  bell:[[7.75,10.47,-13.8],[8.85,11.28,-14.9],[10.42,10.69,-21],[10.33,11.18,-21],38,38,1,-.6],
  evening:[[-3.5,9.52,5.9],[-1.09,9.95,4.2],[3.90,8.86,-23.2],[7.5,9.27,-28],55,52,0,-.5],
  return:[[.4,5.55,-18.0],[1.1,6.5,-22.4],[.5,12.04,13.7],[.2,12.52,14.2],58,56,1.3,-1],
  closeFlight:[[2.32,1.62,2.55],[-2.40,1.52,3.10],[-.15,.1,-.4],[.24,.17,-.8],52,54,-3,2],
  farFlight:[[5.1,2.68,7.8],[6.7,3.26,8.82],[.26,.27,-1.9],[-.51,.34,-1.8],56,55,1,-1],
  underFlight:[[-1.60,-1.8,2.8],[2.52,-1.49,3.16],[.2,-.17,-.48],[.12,.11,-.43],52,48,-3.4,3.5],
};
const cuts=[
  [0,'portico'],[7.36,'flower'],[14.58,'arcade'],[21.89,'tile'],[28.93,'roof'],[35.92,'fold'],
  [42.96,'palm'],[49.86,'portico'],[56.15,'flower'],[61.71,'flags'],[67.28,'passage'],
  [69.97,'stair'],[72.79,'sky'],[75.50,'tower'],[80.55,'puddle'],[84.61,'fold'],[88.27,'arcade'],
  [93.26,'fold'],[95.99,'lift'],[99.149,'passage'],[goodbye,'approach'],[openSky,'release'],
  [108.88,'closeFlight'],[114.86,'underFlight'],[121.13,'panorama'],[126.7,'water'],[132.28,'flags'],
  [137.86,'sail'],[143.40,'tower'],[146.80,'arcade'],[151.77,'stair'],[157.63,'roof'],
  [162.98,'bell'],[169.01,'farFlight'],[174.28,'panorama'],[179.47,'flags'],[185.24,'sky'],
  [192.27,'evening'],[196.43,'underFlight'],[201.81,'evening'],[205.53,'panorama'],
  [210.75,'farFlight'],[214.67,'palm'],[217.9,'horizon'],[222.85,'closeFlight'],
  [230.60,'return'],[236.17,'sail'],[241.74,'farFlight'],[247.31,'pier'],[252.89,'after'],[258.46,'panorama']
];
const camPos=new THREE.Vector3(),target=new THREE.Vector3(),v0=new THREE.Vector3(),v1=new THREE.Vector3();
function blend(a,b,k,out){return out.lerpVectors(v0.fromArray(a),v1.fromArray(b),k);}
export function frameCamera(camera,t,plane) {
  let i=cuts.findIndex(c=>c[0]>t)-1;
  if(i<0)i=cuts.length-1;
  const [start,name]=cuts[i],end=cuts[i+1]?.[0]??length;
  const u=THREE.MathUtils.clamp((t-start)/(end-start),0,1),k=.61*u+.39*smooth(u),v=rigs[name];
  blend(v[0],v[1],k,camPos);blend(v[2],v[3],k,target);
  if(name.endsWith('Flight')){camPos.add(plane.position);target.add(plane.position);}
  if(name==='lift')target.copy(plane.position);
  camera.position.copy(camPos);camera.up.set(0,1,0);camera.lookAt(target);
  camera.rotateZ(THREE.MathUtils.degToRad(THREE.MathUtils.lerp(v[6],v[7],k)));
  camera.fov=THREE.MathUtils.lerp(v[4],v[5],k);
  camera.updateProjectionMatrix();camera.updateMatrixWorld();
  return name;
}
