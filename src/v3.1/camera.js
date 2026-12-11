import * as THREE from 'three';
import {frameCamera as frameV3, weather as harbourWeather, openSky, ease} from './base-direction.js';
export {fly, foldPlane, openSky, goodbye, ease, positionAt, length} from './base-direction.js';

export function weather(t) {
  const state = harbourWeather(t);
  if (t < openSky) {
    const squall = ease(95.99,99.55,t);
    state.day *= 1-.54*squall;
    state.shower = Math.max(state.shower, .83*squall*(1-ease(100.84,openSky,t)));
  }
  return state;
}

// Song time, world position, heading, pitch, bank and vertical field of view.
// The portico openings are centred at x=0 and z=29.7 / 20; the flag wire is at y=9.2.
const runs = [
  [
    [14.58, -10.5, 5.25, 25.6, 65, 4, -3, 50],
    [17.82, -6.6, 5.38, 24.2, 51, 4, 2, 53],
    [21.89, -1.9, 5.58, 22.8, 25, 6, 1, 55],
  ], [
    [49.86, .85, 5.15, 35.2, -7, 4, 2, 49],
    [52.38, -.55, 5.0, 30.5, -2, 6, 4, 53],
    [54.34, -1.35, 5.18, 25.4, 7, 7, -3, 57],
    [56.15, -.35, 5.49, 21.7, 5, 5, -2, 54],
  ], [
    [67.28, -.87, 5.26, 27.7, -3, 3, 3, 54],
    [68.58, -1.39, 5.15, 21.8, 4, 2, 3.5, 59],
    [69.97, .40, 5.37, 13.5, 8, 2, -6, 63],
    [71.35, 1.55, 5.04, 4.7, -4, 2, -1, 65],
    [72.79, .55, 4.83, -3.8, -7, 4, 5, 60],
  ], [
    [98.80, .90, 4.62, 36.4, -5, 4, -2, 49],
    [99.56, -.12, 4.52, 32.9, -6, 3, 4, 53],
    [100.19, -1.05, 4.66, 28.6, 2, 4, 6.5, 58],
    [100.81, -.18, 5.03, 22.5, 8, 7, -6, 66],
    [101.174, .58, 5.90, 18.9, 5.5, 13, -9, 72],
    [101.90, 1.44, 9.22, 12.4, 2, 16, -6.5, 75],
    [102.85, 2.12, 12.72, 3.0, -2, 5, -3, 69],
    [104.23, 1.62, 14.50, -8.9, -5, -9, 2, 62],
    [106.55, -1.65, 10.35, -26.0, -8, -7, 7, 61],
    [108.88, -3.70, 4.50, -40.0, -2, -2, .5, 56],
  ], [
    [126.70, -2.5, 1.35, -42.0, -20, 1, 1, 56],
    [130.65, -5.7, 1.17, -51.5, -18, 3, 4, 63],
    [133.35, -7.5, 1.94, -57.3, -36, 5, 8, 65],
    [135.60, -8.6, 4.23, -63.7, -64, -2, 4, 59],
    [137.86, -11.3, 6.74, -68.6, -88, -5, -2, 55],
  ], [
    [151.77, -1.0, 5.28, 11.3, 1, 4, 2, 53],
    [153.89, .55, 4.94, .50, 5, 2, -5.5, 62],
    [155.14, 1.32, 4.61, -7.25, -2, 1, -2, 65],
    [157.63, -.75, 2.7, -21.4, -7, 6, 5.8, 58],
  ], [
    [196.43, -6.7, 2.55, -48.4, 15, 2, 4, 51],
    [198.24, -4.4, 1.71, -56.6, 18, 2, -3, 59],
    [200.01, -1.35, 1.56, -64, 10, 5, -6, 65],
    [201.81, .75, 3.24, -72.4, -8, 7, 2, 62],
    [203.82, -.55, 6.18, -80.1, -20, 13, 7.5, 59],
    [205.53, -3.58, 9.85, -85.7, -16, 19, 4, 72],
    [206.85, -5.35, 12.38, -89.8, -7, 13, -3, 66],
    [208.75, -6.0, 13.6, -96.6, 3, 2, -4, 59],
    [210.75, -4.88, 12.35, -104.2, 9, -4, -1, 55],
  ],
];
const aim = new THREE.Vector3();
const rad = THREE.MathUtils.degToRad;

// Time-scaled Hermite tangents keep the reveal continuous through the four notes.
function sample(keys, t, key) {
  const j = keys.findIndex(row => row[0] > t);
  const a = keys[j-1], b = keys[j], pre = keys[Math.max(0, j-2)], post = keys[Math.min(keys.length-1, j+1)];
  const dt = b[0] - a[0], u = (t - a[0]) / dt, k = u*u;
  const va = (b[key] - pre[key]) * dt / (b[0] - pre[0]);
  const vb = (post[key] - a[key]) * dt / (post[0] - a[0]);
  return (2*u*k - 3*k + 1)*a[key] + (u*k - 2*k + u)*va + (-2*u*k + 3*k)*b[key] + (u*k - k)*vb;
}

export function frameCamera(camera, t, plane) {
  const path = runs.find(keys => t >= keys[0][0] && t < keys.at(-1)[0]);
  if (!path) return frameV3(camera, t, plane);
  const at = key => sample(path, t, key);
  camera.position.set(at(1), at(2), at(3));
  const heading = rad(at(4)), pitch = rad(at(5));
  aim.set(Math.sin(heading)*Math.cos(pitch), Math.sin(pitch), -Math.cos(heading)*Math.cos(pitch)).add(camera.position);
  camera.up.set(0, 1, 0);
  camera.lookAt(aim);
  camera.rotateZ(rad(at(6)));
  camera.fov = at(7);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
}
