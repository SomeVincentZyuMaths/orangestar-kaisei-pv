import * as THREE from 'three';
import {frameCamera, positionAt, ease} from './direction.js';

// Each accent starts on its sung group. Screen positions only compose the path's
// control points; playback moves an actual, depth-tested mesh through the harbour.
const accents = [
  // line, group, lettering, lifetime, initial x/y in NDC, em in 1080p pixels, passing side
  [4, 2, '路地', 1.02, -.43, .24, 77, -1],
  [5, 3, '虹', .91, .39, .30, 100, 1],
  [14, 0, 'さ', .77, -.43, .19, 120, -1],
  [14, 1, 'よ', .84, -.16, .35, 127, -1],
  [14, 2, 'な', .90, .20, .33, 137, 1],
  [14, 3, 'ら', 1.37, -.13, .48, 190, -1],
  [24, 1, '笑い', 1.58, -.38, .32, 94, -1],
  [31, 3, '晴れる', 1.55, .38, .36, 99, 1],
  [33, 3, '星', 1.46, -.36, .45, 117, -1],
  [35, 3, 'sky', 1.65, -.31, .37, 124, -1],
  [38, 0, '空は', 1.06, -.40, .29, 110, -1],
  [38, 1, '青い', 1.30, .25, .43, 139, 1],
];

function brush(text, dark, english, linearScene) {
  const c = document.createElement('canvas'), ctx = c.getContext('2d');
  const em = 248, font = english ? 'italic ' + em + 'px Georgia, serif' : '700 ' + em + 'px FilmMincho';
  ctx.font = font;
  const m = ctx.measureText(text), pad = 22;
  const left = Math.max(0, m.actualBoundingBoxLeft), right = Math.max(1, m.actualBoundingBoxRight);
  const ascent = m.actualBoundingBoxAscent, descent = m.actualBoundingBoxDescent;
  c.width = Math.ceil(left + right + 2*pad);
  c.height = Math.ceil(ascent + descent + 2*pad);
  ctx.font = font;
  ctx.lineJoin = 'round';
  const x = pad + left, y = pad + ascent;
  ctx.fillStyle = dark ? '#aecfcb' : '#597e8c';
  ctx.fillText(text, x+4, y+7);
  ctx.fillStyle = dark ? '#e5a3a3' : '#e9b6b1';
  ctx.fillText(text, x-3, y+3);
  ctx.lineWidth = dark ? 3.1 : 3.7;
  ctx.strokeStyle = dark ? '#fff4dc' : '#425b70';
  ctx.strokeText(text, x, y);
  ctx.fillStyle = dark ? '#24516a' : '#fff4d8';
  ctx.fillText(text, x, y);
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = linearScene ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  map.anisotropy = 4;
  return {map, width: c.width/em, height: c.height/em};
}

export function buildAirType(scene, lines, aspect, linearScene) {
  const camera = new THREE.PerspectiveCamera(50, aspect, .075, 430), plane = new THREE.Object3D();
  const setPose = time => {
    positionAt(time, plane.position);
    frameCamera(camera, time, plane);
  };
  function composedPoint(time, x, y, distance) {
    setPose(time);
    const half = Math.tan(THREE.MathUtils.degToRad(camera.fov/2))*distance;
    return camera.localToWorld(new THREE.Vector3(x*half*aspect, y*half, -distance));
  }
  const sheet = new THREE.PlaneGeometry(1, 1);
  const passes = accents.map(([line, group, word, duration, x, y, size, side]) => {
    const start = lines[line].starts[group], end = start + duration;
    const dark = start >= 101.174 && !(start >= 174 && start < 201);
    const ink = brush(word, dark, word === 'sky', linearScene);
    const mesh = new THREE.Mesh(sheet, new THREE.MeshBasicMaterial({
      map: ink.map, transparent: true, depthTest: true, depthWrite: false, toneMapped: false,
    }));
    mesh.visible = false;
    mesh.renderOrder = 2;
    scene.add(mesh);
    const d = line === 14 ? 6.3 : 8.0;
    const a = composedPoint(start, x, y, d);
    const orientation = camera.quaternion.clone();
    const em = 2*d*Math.tan(THREE.MathUtils.degToRad(camera.fov/2))*size/1080;
    mesh.scale.set(ink.width*em, ink.height*em, 1);
    const b = composedPoint(start+.32*duration, x+.036*side, y+.027, d*.94);
    const c = composedPoint(start+.77*duration, x+.19*side, y+.10, d*.60);
    setPose(end);
    // Positive camera-local Z is behind the lens. The lateral offset leaves an
    // open centre as the near edge of the word passes the spectator.
    const back = camera.localToWorld(new THREE.Vector3(side*1.95, 1.18, 2.1));
    const nextNote = line === 14 && group < 3 ? lines[line].starts[group+1] : end;
    return {mesh, path: new THREE.CubicBezierCurve3(a,b,c,back), orientation, side, start, end, nextNote};
  });
  return t => {
    for (const {mesh, path, orientation, side, start, end, nextNote} of passes) {
      mesh.visible = t >= start && t <= end;
      if (!mesh.visible) continue;
      const u = (t-start)/(end-start);
      path.getPoint(u, mesh.position);
      mesh.quaternion.copy(orientation);
      mesh.rotateY(side*(.13-.31*u));
      mesh.rotateZ(side*(.035-.12*u));
      const echo = 1-.58*ease(nextNote,nextNote+.26,t);
      mesh.material.opacity = .98 * echo * (.52 + .48*ease(start, start+.09, t));
    }
  };
}
