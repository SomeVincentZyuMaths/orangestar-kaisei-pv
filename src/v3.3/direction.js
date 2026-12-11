import * as THREE from 'three';
import {Drawing} from './geometry.js';
import {frameCamera as previousCamera, positionAt as previousPosition, ease} from './previous-camera.js';
export {weather, ease, goodbye, openSky, length} from './previous-camera.js';

const rad = THREE.MathUtils.degToRad;
function track(keys) {
  const width = keys[0].length - 1;
  return new THREE.CubicInterpolant(keys.map(k => k[0]), keys.flatMap(k => k.slice(1)), width, new Float64Array(width));
}

// The fold rests on the 4.28 m bench. Its keel, folded-back edges and wing
// panels have separate faces, so they catch different amounts of grazing light.
export function foldPlane() {
  const paper = new Drawing();
  const stations = [0, .22, .49, .73, .88, 1];
  const folds = [0, .14, .20, .77, .925, 1];
  const back = [-.177, .072, .086, .166, .181, .205];
  for (const side of [-1, 1]) {
    const top = [0xa0c4cc, 0xe0dac6, 0xfff4dc, 0xf5e8cd, side < 0 ? 0xeaa9ae : 0xf2d597];
    const underside = [0x8097a5, 0xb0c6c7, 0xdce6df, 0xcecec6, side < 0 ? 0xe1b7b5 : 0xe5d3aa];
    const panel = (u, index, lower) => [
      side * folds[index] * 1.025 * u,
      .085 + (back[index] - .085) * u + .019 * Math.sin(Math.PI*u) * folds[index] - (lower ? .018*u : 0),
      -1.24 + u * (1.92 + folds[index]*.13),
    ];
    for (let j = 0; j < stations.length-1; j++) {
      const a = stations[j], b = stations[j+1];
      for (let k = 0; k < folds.length-1; k++) {
        for (const lower of [false, true]) {
          const color = (lower ? underside : top)[k];
          const inside = panel(a,k,lower), outside = panel(a,k+1,lower);
          const rearOuter = panel(b,k+1,lower), rearInner = panel(b,k,lower);
          const normal = [0, lower ? -1 : 1, 0];
          paper.tri(inside,rearOuter,rearInner,color,6,normal);
          if (a > 0) paper.tri(inside,outside,rearOuter,color,6,normal);
        }
      }
    }
    for (let k = 0; k < folds.length-1; k++) {
      paper.quad(panel(1,k,false),panel(1,k+1,false),panel(1,k+1,true),panel(1,k,true),0xd9c6a7,6,[0,0,1]);
    }
  }
  return paper.geometry();
}

// The nose already points along the wind on the bench. Launch speed grows
// from zero, through the stairwell, then down toward the sail in the harbour.
const flight = track([
  [94.52,-3.74,4.429,16.00], [95.25,-3.73,4.441,15.975],
  [95.99,-3.65,4.54,15.79], [97.13,-3.20,4.90,14.87], [98.40,-2.09,5.45,12.86],
  [99.56,-.65,6.06,9.81], [100.19,.02,6.50,7.35], [100.81,.48,7.24,4.43],
  [101.55,.78,9.28,-.42], [102.36,.62,10.97,-6.24], [104.64,-1.31,12.77,-20.40],
  [106.88,-3.04,10.23,-32.78], [108.88,-5.68,5.90,-42.72], [111.55,-7.23,3.08,-54.52],
  [114.86,-3.95,3.23,-65.70], [117.89,4.00,6.04,-72.20], [121.13,13.12,8.44,-70.10],
  [123.30,17.05,10.15,-64.77], [126.70,17.50,11.28,-57.00],
  [130.65,12.06,11.94,-50.51], [134.5,4.0,12.05,-51.30], [139.0,-.7,11.7,-61.0],
]);
flight.settings = {endingStart: THREE.ZeroSlopeEnding, endingEnd: THREE.ZeroCurvatureEnding};
const oldPosition = new THREE.Vector3();
export function positionAt(t, out) {
  if (t >= 139) return previousPosition(t,out);
  out.fromArray(flight.evaluate(t));
  if (t > 129) out.lerp(previousPosition(t,oldPosition),ease(129,139,t));
  return out;
}

const front = new THREE.Vector3(), back = new THREE.Vector3(), heading = new THREE.Vector3();
const rest = new THREE.Vector3(.34,.02,-1).normalize(), parked = new THREE.Vector3(-.2,.025,1).normalize();
const before = new THREE.Vector3(), after = new THREE.Vector3();
const up = new THREE.Vector3(0,1,0), zero = new THREE.Vector3(), basis = new THREE.Matrix4();
function tangent(t, out, path) {
  path(t-.23,back);
  return out.subVectors(path(t+.23,front),back).normalize();
}
export function fly(mesh,t,path=positionAt) {
  path(t,mesh.position);
  tangent(t,heading,path);
  const away = ease(94.95,97.30,t), landed = ease(249,252.7,t);
  heading.lerp(rest,1-away).lerp(parked,landed).normalize();
  tangent(t-.38,before,path); tangent(t+.38,after,path);
  const turn = Math.atan2(before.x*after.z-before.z*after.x, before.x*after.x+before.z*after.z);
  const gust = ease(93.65,95.85,t)*(1-ease(96.17,98.25,t));
  const soaring = away*(1-landed);
  const liftBank = ease(95.75,97.76,t)*(1-ease(98.0,100.15,t));
  const roll = THREE.MathUtils.clamp(-turn*1.18,-.42,.42)*soaring - .145*liftBank +
    .060*Math.sin(t*1.57+.30)*soaring + gust*.070*Math.sin((t-93.6)*2.72);
  basis.lookAt(zero,heading,up);
  mesh.quaternion.setFromRotationMatrix(basis);
  mesh.rotateX(gust*.072 + soaring*.018);
  mesh.rotateZ(roll);
  mesh.scale.setScalar(.84);
}

// Camera XYZ, paper's horizontal/vertical place in the frame, roll, lens.
// A slight pullback keeps the bench in sight until the wing clears it. The
// camera clears the flag line, skims past the boat and turns back to land.
const take = track([
  [90.32,-1.01,5.42,19.72,-.19,.01,-1.5,45], [93.26,-1.50,5.20,19.20,-.23,.03,.5,43],
  [95.48,-1.52,5.14,19.40,-.20,.015,1,44], [97.13,-.61,5.22,20.78,-.23,-.015,-1.8,49],
  [98.80,.32,5.31,21.80,-.21,-.07,-2.4,52], [100.19,.16,5.46,19.73,-.14,-.065,3.5,57],
  [100.81,-.18,5.76,17.05,.00,-.03,2.4,62], [101.60,-.60,6.85,12.10,.16,.03,-3.5,68],
  [102.94,-.46,9.80,2.35,.17,.16,-4.1,65], [104.64,-.52,11.82,-10.47,.12,.13,-1.1,58],
  [106.68,-.87,11.90,-23.72,-.06,.11,2.1,58], [108.88,-2.35,8.95,-35.94,-.20,.055,4.7,57],
  [111.55,-4.85,4.56,-48.40,-.23,.045,2.5,57], [114.86,-7.83,3.20,-60.08,-.04,.17,-5.8,61],
  [117.89,-4.57,4.23,-68.90,.20,.16,-6.3,58], [121.13,5.66,6.49,-72.58,.19,.075,-5.3,55],
  [123.30,11.61,8.34,-71.60,.05,.055,-3.3,55], [126.70,17.17,10.22,-64.95,-.16,.20,2.4,54],
  [130.65,16.55,12.09,-54.55,-.23,.15,3.1,53], [132.28,13.14,12.40,-51.36,-.18,.12,.9,53],
]);
const focus = new THREE.Vector3();
export function frameCamera(camera,t,plane) {
  if(t>=87.90 && t<90.32){
    const u=(t-87.90)/(90.32-87.90);
    camera.position.set(.69-.95*u,4.81+.20*u,33.28-3.11*u);
    camera.up.copy(up);
    camera.lookAt(focus.set(-1.15-.44*u,5.92,12.65-1.14*u));
    camera.rotateZ(rad(-1.25+1.60*u));
    camera.fov=49+2*u;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    return;
  }
  if (t < 90.32 || t >= 132.28) return previousCamera(camera,t,plane);
  const [x,y,z,frameX,frameY,bank,fov] = take.evaluate(t);
  camera.position.set(x,y,z);
  camera.up.copy(up);
  positionAt(t+.09,focus);
  camera.lookAt(focus);
  const half = Math.tan(rad(fov/2));
  camera.rotateY(Math.atan(frameX*camera.aspect*half));
  camera.rotateX(-Math.atan(frameY*half));
  camera.rotateZ(rad(bank));
  camera.fov = fov;
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
}
