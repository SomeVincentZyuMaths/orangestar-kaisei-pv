import * as THREE from 'three';

// Both drawing styles share the same two sun positions and the same wet courtyard.
const pavingHeight = 3.40;

// Periodic, band-limited density for a field of cumulus clouds. All four films
// see the same cloud shapes; the fragment shader lights them for each sun.
export function cloudVolume() {
  const size=64, data=new Uint8Array(size*size*size*4);
  let seed=0x636c6f75;
  const random=()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296;};
  function lattice(n) {
    const grid=Float32Array.from({length:n*n*n},random),mask=n-1;
    const sample=(x,y,z)=>grid[((z&mask)*n+(y&mask))*n+(x&mask)];
    const smooth=x=>x*x*(3-2*x), lerp=(a,b,t)=>a+(b-a)*t;
    return (u,v,w)=>{
      const x=u*n,y=v*n,z=w*n,i=Math.floor(x),j=Math.floor(y),k=Math.floor(z);
      const fx=smooth(x-i),fy=smooth(y-j),fz=smooth(z-k);
      const slice=zz=>lerp(lerp(sample(i,j,zz),sample(i+1,j,zz),fx),
                           lerp(sample(i,j+1,zz),sample(i+1,j+1,zz),fx),fy);
      return lerp(slice(k),slice(k+1),fz);
    };
  }
  const broad=lattice(4),mid=lattice(8),fine=lattice(16),grain=lattice(32);
  for(let z=0;z<size;z++)for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const u=(x+.5)/size,v=(y+.5)/size,w=(z+.5)/size;
    const a=broad(u,v,w),b=mid(u,v,w),c=fine(u,v,w),d=grain(u,v,w);
    const i=4*((z*size+y)*size+x);
    data[i]=Math.round(255*(.55*a+.27*b+.13*c+.05*d));
    data[i+1]=Math.round(255*(.49*b+.31*c+.20*d));
    data[i+2]=Math.round(255*(.64*c+.36*d));
    data[i+3]=255;
  }
  const texture=new THREE.Data3DTexture(data,size,size,size);
  texture.format=THREE.RGBAFormat;
  texture.wrapS=texture.wrapT=texture.wrapR=THREE.RepeatWrapping;
  texture.minFilter=texture.magFilter=THREE.LinearFilter;
  texture.needsUpdate=true;
  return texture;
}

export function createLighting(version, width, height) {
  const backlight = version.endsWith('2');
  const sunDir = (backlight ? new THREE.Vector3(-.28, .27, -.92) : new THREE.Vector3(-.38, .81, -.46)).normalize();
  const defines = {CEL: version.includes('a') ? 1 : 0, BACKLIGHT: backlight ? 1 : 0};
  const reflected = new THREE.WebGLRenderTarget(Math.ceil(width/2), Math.ceil(height/2), {
    type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter,
  });
  const mirror = new THREE.PerspectiveCamera();
  mirror.layers.set(1);
  const direction = new THREE.Vector3(), target = new THREE.Vector3();
  const uniforms = {
    volumeNoise: {value: cloudVolume()},
    reflectionMap: {value: null}, reflectionVP: {value: new THREE.Matrix4()},
    mirrorPass: {value: 0}, hasReflection: {value: 0},
    mirrorHeight: {value: pavingHeight},
  };

  function reflect(camera, draw, height=pavingHeight) {
    uniforms.hasReflection.value = 0;
    uniforms.reflectionMap.value = null;
    uniforms.mirrorHeight.value = height;
    const eye = camera.position;
    if (eye.y <= height + .035) return;
    if (height===pavingHeight && (eye.y > 19 || eye.z < -16 || Math.abs(eye.x) > 32)) return;
    mirror.position.copy(eye);
    mirror.position.y = 2*height - eye.y;
    camera.getWorldDirection(direction);
    direction.y *= -1;
    mirror.up.set(0,1,0).applyQuaternion(camera.quaternion);
    mirror.up.y *= -1;
    mirror.lookAt(target.copy(mirror.position).add(direction));
    mirror.projectionMatrix.copy(camera.projectionMatrix);
    mirror.updateMatrixWorld();
    uniforms.reflectionVP.value.multiplyMatrices(mirror.projectionMatrix, mirror.matrixWorldInverse);
    uniforms.mirrorPass.value = 1;
    draw(mirror, reflected);
    uniforms.mirrorPass.value = 0;
    uniforms.hasReflection.value = 1;
    uniforms.reflectionMap.value = reflected.texture;
  }

  return {defines, sunDir, uniforms, reflect};
}
