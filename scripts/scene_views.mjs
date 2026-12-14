// Render orthographic depth and pigment passes from the film's Three.js meshes.
// Usage: node scripts/scene_views.mjs WORK (Node 24). Label via plans_v51.py.
import {execFileSync} from 'node:child_process';
import {copyFileSync, existsSync, mkdirSync, writeFileSync} from 'node:fs';
import {registerHooks} from 'node:module';
import path from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const work = path.resolve(process.argv[2]);
const stage = path.join(work, 'modules');
const renderer = ['src/v3/render.mjs', '--version', '4.2', '--web-dir', stage,
  '--summer-bay', '--rain-terrace', '--coda-world-plate'];
const local = path.join(root, 'output/V5/V5.0/local/three');
if (existsSync(path.join(local, 'LICENSE.txt'))) {
  const build = path.join(work, 'three/build');
  mkdirSync(build, {recursive: true});
  for (const name of ['three.core.js', 'three.module.js']) {
    copyFileSync(path.join(local, name), path.join(build, name));
  }
  copyFileSync(path.join(local, 'LICENSE.txt'), path.join(work, 'three/LICENSE'));
  renderer.push('--three-dir', build);
}
execFileSync(process.execPath, renderer, {cwd: root, stdio: 'inherit'});
const moduleURL = file => pathToFileURL(path.join(stage, file)).href;
registerHooks({
  resolve(name, context, next) {
    if (name === 'three') return {url: moduleURL('three/three.module.js'), shortCircuit: true};
    return next(name, context);
  },
});
const [THREE, overlook, terrace, coast, channel, direction, harbor, bench] = await Promise.all(
  ['three/three.module', 'overlook', 'terrace', 'coast', 'channel', 'direction', 'harbor', 'bench']
    .map(name => import(moduleURL(name + '.js'))));

const camera = new THREE.PerspectiveCamera(50, 16/9, .075, 430);
const paper = new THREE.Object3D();
const origin = new THREE.Vector3(...overlook.overlookAt);
const up = new THREE.Vector3(0, 1, 0);
function sample(t) {
  direction.fly(paper, t);
  direction.frameCamera(camera, t, paper);
  channel.frameFlight(camera, paper, t);
  const eye = camera.position.clone();
  const gaze = camera.getWorldDirection(new THREE.Vector3());
  if (direction.terraceShot(t)) {
    eye.sub(origin).applyAxisAngle(up, -overlook.overlookYaw);
    gaze.applyAxisAngle(up, -overlook.overlookYaw);
  }
  return {t, eye: eye.toArray(), gaze: gaze.toArray(), fov: camera.fov, paper: paper.position.toArray()};
}
const firstFrame = 94.5*60;
const cutFrame = Math.ceil(132.28*60);
const tracks = {
  terrace: sample(50),
  flight: Array.from({length: cutFrame-firstFrame}, (_, i) => sample((firstFrame+i)/60)),
};
writeFileSync(path.join(work, 'tracks.json'), JSON.stringify(tracks));

// Local coordinates are in model units. Higher depth wins. The fourth pass
// uses -Z to the right, so the camera travels from the town towards the sea.
const plan = [1, -3, 2], front = [1, 2, 3], left = [3, 2, -1], course = [-3, -1, 2];
const manifest = {};
function view(name, meshes, axes, bounds, scale, near, far) {
  const [x0, y0, x1, y1] = bounds;
  const w = Math.round((x1-x0)*scale), h = Math.round((y1-y0)*scale);
  const data = new Float32Array(w*h*4);
  const project = (v, at, axis) => v[at + Math.abs(axis)-1]*Math.sign(axis);
  for (const mesh of meshes) {
    const {position, pigment, normal} = mesh.attributes;
    const p = position.array;
    const screen = new Float32Array(p.length);
    for (let i=0; i<p.length; i+=3) {
      screen[i] = (project(p, i, axes[0])-x0)*scale;
      screen[i+1] = (y1-project(p, i, axes[1]))*scale;
      screen[i+2] = project(p, i, axes[2]);
    }
    for (let i=0; i<screen.length; i+=9) {
      const ax=screen[i], ay=screen[i+1], az=screen[i+2];
      const bx=screen[i+3], by=screen[i+4], bz=screen[i+5];
      const cx=screen[i+6], cy=screen[i+7], cz=screen[i+8];
      if (Math.min(az,bz,cz)>near || Math.max(az,bz,cz)<far) continue;
      const l=Math.max(0, Math.floor(Math.min(ax,bx,cx))), r=Math.min(w, Math.ceil(Math.max(ax,bx,cx)));
      const top=Math.max(0, Math.floor(Math.min(ay,by,cy))), bottom=Math.min(h, Math.ceil(Math.max(ay,by,cy)));
      if (l>=r || top>=bottom) continue;
      const area=(bx-ax)*(cy-ay)-(by-ay)*(cx-ax);
      if (Math.abs(area)<.0001) continue;
      const light = .84+.16*Math.abs(.36*normal.array[i]-.8*normal.array[i+1]-.48*normal.array[i+2]);
      for (let y=top; y<bottom; y++) {
        for (let x=l; x<r; x++) {
          const u=((x+.5-ax)*(cy-ay)-(y+.5-ay)*(cx-ax))/area;
          const v=((bx-ax)*(y+.5-ay)-(by-ay)*(x+.5-ax))/area;
          if (u<0 || v<0 || u+v>1) continue;
          const depth=az+u*(bz-az)+v*(cz-az);
          const k=(y*w+x)*4;
          // Reserve zero for the air around the model.
          const z=1+depth-far;
          if (depth>near || depth<far || z<data[k]) continue;
          data[k]=z;
          for (let j=0; j<3; j++) data[k+j+1]=light*pigment.array[i+j];
        }
      }
    }
  }
  manifest[name]={w,h,scale,x0,y1};
  writeFileSync(path.join(work, name+'.bin'), data);
}

const deck = overlook.buildOverlook(terrace.detailOverlook, terrace.innerFronds, terrace);
deck.translate(-origin.x,-origin.y,-origin.z).rotateY(-overlook.overlookYaw);
view('porch-plan', [deck], plan, [-8.2,-9.8,8.2,5.5], 160, 2.55, -1);
view('porch-front', [deck], front, [-8.2,-.75,8.2,6.5], 160, 9.55, -3.9);
view('porch-side', [deck], left, [-5.5,-.75,9.8,6.5], 160, 7.81, -7.81);

const paint = new THREE.MeshBasicMaterial();
const bay = coast.createBay(paint, true);
channel.fitOut(bay, paint);
bay.afloat(110);
bay.group.updateMatrixWorld();
const water = [];
bay.group.traverseVisible(obj => {
  if (obj.isMesh) water.push(obj.geometry.clone().applyMatrix4(obj.matrixWorld));
});
const town = harbor.buildHarbor(true, true, bench.carveBench, channel.headlands);
view('route', [town, ...water], course, [-24,-42,111,42], 36, 40, .025);
// Align the longitudinal view with the breakwater and use the lamp axis as zero.
for (const geo of water) geo.translate(-14,0,100).rotateY(Math.atan2(-.392,.92));
view('jetty-plan', water, plan, [-7,-7,26,7], 120, 14, 0);
view('jetty-front', water, front, [-7,0,26,14], 120, 7, -7);
view('jetty-side', water, left, [-7,0,7,14], 120, 7, -26);
writeFileSync(path.join(work, 'views.json'), JSON.stringify(manifest));
