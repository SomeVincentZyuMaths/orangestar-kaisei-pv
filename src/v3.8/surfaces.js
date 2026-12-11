import {rgb} from './geometry.js';

const tau=Math.PI*2;

// The original Drawing deliberately lights each triangle separately. Cloth,
// turned metal and moulded clay need a continuous normal across their panels.
export function skin(g,across,up,point,outward,colour,kind){
  const rows=[];
  for(let j=0;j<=up;j++){
    const v=j/up,row=[];
    for(let i=0;i<=across;i++){
      const u=i/across,p=point(u,v),eps=.00025;
      const a=point(Math.max(0,u-eps),v),b=point(Math.min(1,u+eps),v);
      const c=point(u,Math.max(0,v-eps)),d=point(u,Math.min(1,v+eps));
      const x=b[0]-a[0],y=b[1]-a[1],z=b[2]-a[2],xx=d[0]-c[0],yy=d[1]-c[1],zz=d[2]-c[2];
      const hint=outward(u,v);
      let nx=y*zz-z*yy,ny=z*xx-x*zz,nz=x*yy-y*xx;
      let len=Math.hypot(nx,ny,nz);
      if(len<1e-12){[nx,ny,nz]=hint;len=Math.hypot(nx,ny,nz)||1;}
      const scale=(nx*hint[0]+ny*hint[1]+nz*hint[2]<0?-1:1)/len;
      row.push([p,[nx*scale,ny*scale,nz*scale]]);
    }
    rows.push(row);
  }
  const pigment=rgb(colour);
  for(let j=0;j<up;j++)for(let i=0;i<across;i++){
    const a=rows[j][i],b=rows[j][i+1],c=rows[j+1][i+1],d=rows[j+1][i];
    for(const [p,n] of [a,b,d,b,c,d]){
      g.position.push(...p);g.normal.push(...n);g.pigment.push(...pigment);g.surface.push(kind);
    }
  }
}

export function turned(g,x,z,lo,hi,ra,rb,colour,kind,sides=48){
  skin(g,sides,1,(u,v)=>{
    const angle=tau*u,r=ra+(rb-ra)*v;
    return [x+r*Math.cos(angle),lo+(hi-lo)*v,z+r*Math.sin(angle)];
  },u=>[Math.cos(tau*u),0,Math.sin(tau*u)],colour,kind);
}

export function rope(g,point,count,radius,colour,kind=0){
  let a=point(0);
  for(let i=1;i<=count;i++){
    const b=point(i/count);
    g.stem(a,b,radius,radius,colour,6,kind);
    a=b;
  }
}
