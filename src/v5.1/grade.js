import * as THREE from 'three';
import {ease} from './header.js';

async function read(name) {
  const response = await fetch('./' + name);
  if (!response.ok) throw Error('Missing colour data ' + name);
  if (name.endsWith('.glsl')) return response.text();
  if (name.endsWith('.json')) return response.json();
  return new Float32Array(await response.arrayBuffer());
}

export async function makeGrade(world, harbourHeight = world.canvas.height) {
  const {renderer, canvas} = world;
  const [source, presets, samples, palette] = await Promise.all(
    ['grade.glsl','grades.json','curves.bin','palette.bin'].map(read));
  const curves = new THREE.DataTexture(samples, 4096, presets.length, THREE.RGBAFormat, THREE.FloatType);
  curves.needsUpdate = true;
  const plate = new THREE.WebGLRenderTarget(canvas.width, canvas.height, {depthBuffer: false});
  // Render the lens contact pass on the depth buffer's own pixel grid. A
  // larger target duplicates depth samples and creates dark stripes on walls.
  const harbourPlate = harbourHeight === canvas.height ? plate :
    new THREE.WebGLRenderTarget(Math.round(harbourHeight*16/9), harbourHeight, {depthBuffer: false});
  const field = new THREE.WebGLRenderTarget(canvas.width/4, canvas.height/4, {
    depthBuffer: false, type: THREE.HalfFloatType,
  });
  const scratch = field.clone();
  const camera = new THREE.Camera();
  const geometry = new THREE.PlaneGeometry(2, 2);
  const uniforms = {
    plate: {value: null}, axis: {value: new THREE.Vector2()},
    curves: {value: curves}, lightField: {value: field.texture},
    a: {value: null}, b: {value: null}, blend: {value: 0}, fade: {value: 1},
  };
  function pass(defines) {
    const material = new THREE.ShaderMaterial({
      uniforms, defines, depthTest: false, depthWrite: false,
      vertexShader: 'varying vec2 st; void main(){ st=uv; gl_Position=vec4(position.xy,0.,1.); }',
      fragmentShader: source,
    });
    const quad = new THREE.Mesh(geometry, material);
    quad.frustumCulled = false;
    return (from, to) => {
      uniforms.plate.value = from.texture;
      renderer.setRenderTarget(to);
      renderer.render(quad, camera);
    };
  }
  const mask = pass({MASK: 1}), blur = pass({BLUR: 1}), grade = pass({});
  return (t, target, view) => {
    const scene = view || world.isHarbour(t) ? harbourPlate : plate;
    world.draw(t, scene, view);
    mask(scene, field);
    uniforms.axis.value.set(1/field.width, 0);
    blur(field, scratch);
    uniforms.axis.value.set(0, 1/field.height);
    blur(scratch, field);
    // Both looks sample the same instant. There is no temporal frame blend.
    const i = Math.min(Math.round(t*60)*3, palette.length-3);
    uniforms.a.value = presets[palette[i]];
    uniforms.b.value = presets[palette[i+1]];
    uniforms.blend.value = palette[i+2];
    // The original film already fades. Suppress the lifted black at either end.
    uniforms.fade.value = ease(0,.64,t)*(1-ease(263.45,264.28,t));
    if(view){
      uniforms.a.value=presets[view.from];
      uniforms.b.value=presets[view.to];
      uniforms.blend.value=view.blend;
      uniforms.fade.value=1;
    }
    grade(scene, target);
  };
}
