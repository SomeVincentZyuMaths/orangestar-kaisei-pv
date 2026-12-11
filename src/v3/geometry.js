import * as THREE from 'three';

const swatches = new Map();
export function rgb(hex) {
  if (!swatches.has(hex)) swatches.set(hex, [16, 8, 0].map(s => ((hex >> s) & 255) / 255));
  return swatches.get(hex);
}
export function seeded(seed) {
  return () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
}

export class Drawing {
  constructor() {
    this.position = []; this.normal = []; this.pigment = []; this.surface = [];
  }
  tri(a, b, c, paint, kind = 0, hint) {
    const ux=b[0]-a[0], uy=b[1]-a[1], uz=b[2]-a[2];
    const vx=c[0]-a[0], vy=c[1]-a[1], vz=c[2]-a[2];
    let nx=uy*vz-uz*vy, ny=uz*vx-ux*vz, nz=ux*vy-uy*vx;
    const inv=1/(Math.hypot(nx,ny,nz)||1);
    nx*=inv; ny*=inv; nz*=inv;
    if (hint && nx*hint[0]+ny*hint[1]+nz*hint[2]<0) { nx=-nx; ny=-ny; nz=-nz; }
    const color=Array.isArray(paint)?paint:rgb(paint);
    this.position.push(...a,...b,...c);
    for (let i=0;i<3;i++) { this.normal.push(nx,ny,nz); this.pigment.push(...color); this.surface.push(kind); }
  }
  quad(a,b,c,d,paint,kind=0,hint) {
    this.tri(a,b,d,paint,kind,hint); this.tri(b,c,d,paint,kind,hint);
  }
  box(x,y,z,w,h,d,color,kind=0) {
    const l=x-w/2,r=x+w/2,b=y-h/2,t=y+h/2,n=z+d/2,f=z-d/2;
    this.quad([l,b,n],[r,b,n],[r,t,n],[l,t,n],color,kind,[0,0,1]);
    this.quad([r,b,f],[l,b,f],[l,t,f],[r,t,f],color,kind,[0,0,-1]);
    this.quad([r,b,n],[r,b,f],[r,t,f],[r,t,n],color,kind,[1,0,0]);
    this.quad([l,b,f],[l,b,n],[l,t,n],[l,t,f],color,kind,[-1,0,0]);
    this.quad([l,t,n],[r,t,n],[r,t,f],[l,t,f],color,kind,[0,1,0]);
    this.quad([l,b,f],[r,b,f],[r,b,n],[l,b,n],color,kind,[0,-1,0]);
  }
  stem(a,b,ra,rb,color,sides=8,kind=0) {
    const axis=new THREE.Vector3(b[0]-a[0],b[1]-a[1],b[2]-a[2]).normalize();
    const u=new THREE.Vector3().crossVectors(axis,Math.abs(axis.y)>.92?new THREE.Vector3(0,0,1):new THREE.Vector3(0,1,0)).normalize();
    const v=new THREE.Vector3().crossVectors(axis,u);
    const ends=(p,r,i)=>{const k=2*Math.PI*i/sides,c=Math.cos(k)*r,s=Math.sin(k)*r;return [p[0]+u.x*c+v.x*s,p[1]+u.y*c+v.y*s,p[2]+u.z*c+v.z*s];};
    for(let i=0;i<sides;i++) {
      const lo=ends(a,ra,i),hi=ends(b,rb,i),next=ends(b,rb,i+1);
      this.quad(lo,ends(a,ra,i+1),next,hi,color,kind,[lo[0]-a[0],lo[1]-a[1],lo[2]-a[2]]);
      if(rb>0) this.tri(b,hi,next,color,kind,[axis.x,axis.y,axis.z]);
      if(ra>0) this.tri(a,ends(a,ra,i+1),lo,color,kind,[-axis.x,-axis.y,-axis.z]);
    }
  }
  geometry() {
    const g=new THREE.BufferGeometry();
    for(const [name,array,size] of [['position',this.position,3],['normal',this.normal,3],['pigment',this.pigment,3],['surface',this.surface,1]]) {
      g.setAttribute(name,new THREE.Float32BufferAttribute(array,size));
    }
    g.computeBoundingSphere(); return g;
  }
}
