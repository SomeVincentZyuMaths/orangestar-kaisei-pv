import * as THREE from 'three';

// Draw the graded scene into a mipmapped texture. Only this layer is diffused.
// The high resolution score lives on its own transparent canvas.
export function makeGlass(world, harbourHeight) {
  const {renderer, canvas} = world;
  const target = height => new THREE.WebGLRenderTarget(height * 16 / 9, height, {
    depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter,
  });
  const village = target(canvas.height), harbour = target(harbourHeight);
  const uniforms = {
    image: {value: null}, firstRow: {value: 0}, amount: {value: 0},
    lyric: {value: 0}, strength: {value: 0},
  };
  const camera = new THREE.Camera();
  const pass = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms, depthTest: false, depthWrite: false,
    vertexShader: `
      varying vec2 st;
      void main() {
        st = uv;
        gl_Position = vec4(position.xy, 0., 1.);
      }`,
    fragmentShader: `
      varying vec2 st;
      uniform sampler2D image;
      uniform float firstRow, amount, lyric, strength;
      void main() {
        vec2 size = vec2(1920., 1080.);
        vec2 p = vec2(st.x, 1. - st.y) * size;
        float sides = smoothstep(0., 104., min(p.x, 1920. - p.x));
        float veil = sides * amount * smoothstep(firstRow-108., firstRow+52., p.y)
                     * (1.-smoothstep(912., 1072., p.y));
        float title = lyric * smoothstep(firstRow-215., firstRow-90., p.y)
                      * (1.-smoothstep(firstRow-50., firstRow+70., p.y));
        float foot = smoothstep(913., 1030., p.y);
        vec3 sharp = textureLod(image, st, 0.).rgb;
        vec3 soft = vec3(0.);
        for(int y = -1; y <= 1; ++y) {
          for(int x = -1; x <= 1; ++x) {
            float weight = (x == 0 ? 2. : 1.) * (y == 0 ? 2. : 1.);
            soft += textureLod(image, st + vec2(float(x),float(y))*9./size, 2.).rgb * weight;
          }
        }
        soft *= .0625;
        float luma = dot(textureLod(image, st, 5.).rgb, vec3(.2126,.7152,.0722));
        float tint = mix(.25,.47,smoothstep(.14,.83,luma));
        float shade = max(veil*tint, sides*strength*(title*.29 + foot*.24));
        vec3 color = mix(sharp, soft, .89*veil);
        gl_FragColor = vec4(mix(color, vec3(.039,.111,.15), shade), 1.);
      }`,
  }));
  pass.frustumCulled = false;
  return (time, {top, header, staff, level}) => {
    const plate = world.isHarbour(time) ? harbour : village;
    uniforms.image.value = plate.texture;
    uniforms.firstRow.value = top;
    uniforms.lyric.value = header;
    uniforms.amount.value = staff;
    uniforms.strength.value = level;
    world.draw(time, plate);
    renderer.setRenderTarget(null);
    renderer.render(pass, camera);
  };
}
