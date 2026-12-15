import * as THREE from 'three';
import {Drawing,seeded} from './geometry.js';
import {streetX,flowerAt,bellAt} from './direction.js';

const tau=2*Math.PI,V=(x,y,z)=>new THREE.Vector3(x,y,z);
const green=[0x47756a,0x528875,0x6a9679,0x56816c,0x7c9c84];
const flowers=[[0x9198ce,0xb9b4de,0x9b9ed4],[0x8eaada,0xa6c4e0,0x839bc9],
  [0xb68ebd,0xd3a4c5,0xc39abe],[0xa99ecb,0xd0bfdb,0xb0a6d5]];
const shade=(hex,f)=>[16,8,0].map(k=>((hex>>k)&255)*f/255);
function leaf(g,start,theta,L,w,rnd){
  const dx=Math.cos(theta),dz=Math.sin(theta),tint=green[Math.floor(rnd()*green.length)],v=rnd()*.14;
  function at(u,side){
    const span=Math.sin(Math.PI*u)**.85*w*side*(1-.10*(Math.round(12*u)%2));
    return [start[0]+dx*L*u-dz*span,start[1]+L*((.32+v)*Math.sin(2.85*u)-.19*u)-.30*Math.abs(span),
      start[2]+dz*L*u+dx*span];
  }
  for(let i=0;i<10;i++){
    const a=i/10,b=(i+1)/10;
    for(const side of [-1,1])g.quad(at(a,0),at(a,side),at(b,side),at(b,0),shade(tint,(side>0?.91:1.04)*(.90+.11*b)),27,[0,1,0]);
  }
  for(let j=0;j<4;j++)g.stem(at(j/4,0),at((j+1)/4,0),.005,.003,0x96ab89,4,27);
  for(const side of [-1,1])for(let k=1;k<=4;k++)g.stem(at(.13*k,0),at(.13*k+.18,side*.78),.0025,.0009,0x839e80,4,27);
}
function floret(g,centre,n,r,tint,phase){
  const u=V(1,0,0).cross(n).normalize(),v=V(0,0,0).crossVectors(n,u);
  const at=(a,b,h)=>[centre.x+u.x*a+v.x*b+n.x*h,centre.y+u.y*a+v.y*b+n.y*h,centre.z+u.z*a+v.z*b+n.z*h];
  const base=at(0,0,0),normal=n.toArray();
  for(let i=0;i<4;i++){
    const ang=phase+i*tau/4,dx=Math.cos(ang),dy=Math.sin(ang);
    const p=(along,across,h)=>at(r*(along*dx-across*dy),r*(along*dy+across*dx),r*h);
    const a=p(.62,-.31,.12),b=p(.97,-.24,.23),c=p(1.04,.05,.27),d=p(.76,.34,.13),mid=p(.66,0,.24);
    g.quad(base,a,b,mid,shade(tint,.86+.06*Math.sin(ang)),28,normal);
    g.quad(mid,b,c,d,shade(tint,1.036),28,normal);g.tri(base,mid,d,tint,28,normal);
  }
  const r0=r*.14;
  g.tri(at(-r0,-r0,r0),at(r0,-r0,r0),at(0,r0*1.25,r0*1.4),0xf0dbb3,28,normal);
}
function shrub(g,x,y,z,scale,seed,detailed){
  const rnd=seeded(seed),heads=detailed?12:6;
  for(let j=0;j<heads;j++){
    const a=j*2.39996+rnd()*.31,rad=scale*.52*Math.sqrt(j/heads),h=scale*(.68+.23*rnd()-.15*j/heads);
    const top=V(x+rad*Math.cos(a),y+h,z+rad*Math.sin(a));
    g.stem([x,y,z],top.toArray(),.016*scale,.009*scale,green[0],6,27);
    for(let k=0;k<(detailed?6:4);k++){
      const u=.25+.62*rnd(),st=[x+(top.x-x)*u,y+h*u,z+(top.z-z)*u];
      leaf(g,st,a+k*1.80+rnd()*.5,scale*(.27+.26*rnd()),scale*(.095+.06*rnd()),rnd);
    }
    const R=scale*(.134+.058*rnd()),n=detailed?38:24,pal=flowers[(j+seed)%4];
    for(let k=0;k<n;k++){
      const yy=1-1.42*(k+.36)/n, ang=k*2.399963+a,s=Math.sqrt(1-yy*yy);
      const normal=V(s*Math.cos(ang),yy,s*Math.sin(ang));
      const centre=top.clone().addScaledVector(normal,R*(.94+.08*rnd()));
      floret(g,centre,normal,R*(detailed?.29:.38)*(1+.18*rnd()),pal[Math.floor(rnd()*3)],rnd()*tau);
    }
  }
}
function etchedGlass(paint){
  const points=[];
  for(let j=0;j<=26;j++){
    const a=.09+(2.28-.09)*j/26;
    points.push(new THREE.Vector2(.262*Math.sin(a),.245*Math.cos(a)));
  }
  const geo=new THREE.LatheGeometry(points,76);
  const mat=new THREE.ShaderMaterial({side:THREE.DoubleSide,transparent:true,depthWrite:false,
    uniforms:paint.uniforms,defines:paint.defines.KAISEI_40?{KAISEI_40:1}:{},
    vertexShader:`varying vec3 world,n; varying vec2 st;
      void main(){vec4 p=modelMatrix*vec4(position,1.);world=p.xyz;n=normalize(mat3(modelMatrix)*normal);st=uv;
      gl_Position=projectionMatrix*viewMatrix*p;}`,
    fragmentShader:`varying vec3 world,n;varying vec2 st;
      #ifdef KAISEI_40
      uniform vec4 bellPhrase;
      float pane(vec3 R,float age,float delay){
        float travel=clamp(age/.51,0.,1.);
        vec3 light=normalize(vec3(-.65+1.04*travel,.53+.10*delay,.68));
        float hit=dot(R,light);
        return smoothstep(.910,.995,hit)*smoothstep(-.018,.065,age)*(1.-smoothstep(.20,.56,age));
      }
      #endif
      float disk(vec2 p,vec2 radius){return 1.-smoothstep(.84,1.,length(p/radius));}
      void main(){
        vec3 N=normalize(n),V=normalize(cameraPosition-world);
        float fres=pow(1.-abs(dot(N,V)),2.35);
        float gleam=pow(max(0.,dot(reflect(-V,N),normalize(vec3(-.48,.54,-.61)))),32.);
        float rim=1.-smoothstep(.015,.046,min(st.y,1.-st.y));
        vec2 p=vec2(fract(st.x*3.+.14)-.5,st.y-.52);p.y+=p.x*.30;
        float fish=disk(p,vec2(.101,.040));
        float tail=(1.-smoothstep(.01,.025,abs(p.y)-(-p.x-.087)*.40))*smoothstep(.082,.115,-p.x)*(1.-smoothstep(.18,.215,-p.x));
        float bubbles=disk(p-vec2(.14,.071),vec2(.012,.018))+disk(p-vec2(.17,.112),vec2(.007,.013));
        float dye=clamp(fish+tail+bubbles,0.,1.);
        float arc=1.-smoothstep(.01,.055,abs(st.y-.87-.027*sin(st.x*34.)));
        vec3 col=mix(vec3(.48,.77,.80),vec3(.90,.98,1.),fres+.20*rim);
        col=mix(col,vec3(.078,.31,.45),.75*arc);col=mix(col,vec3(.78,.17,.12),dye);
        #ifdef KAISEI_40
        vec3 R=reflect(-V,N);
        float sweep=(pane(R,bellPhrase.x,0.)+.88*pane(R,bellPhrase.y,1.))*bellPhrase.w;
        col+=vec3(.42,.34,.23)*sweep;
        gleam+=.66*sweep;
        #endif
        gl_FragColor=vec4(col+gleam*.7,clamp(.075+.55*fres+.39*rim+.87*dye+.42*gleam+.37*arc,0.,.96));
      }`});
  mat.forceSinglePass=true;
  const mesh=new THREE.Mesh(geo,mat);mesh.renderOrder=2;return mesh;
}
function windBell(scene,paint){
  const anchor=new THREE.Group();anchor.position.fromArray(bellAt);scene.add(anchor);
  const suspension=new Drawing();
  suspension.stem([0,.82,0],[0,.26,0],.009,.006,0x964e55,7);
  suspension.stem([0,.28,0],[0,.235,0],.036,.026,0xb2906c,10);
  const mount=new THREE.Mesh(suspension.geometry(),paint);anchor.add(mount);
  const body=new THREE.Group();anchor.add(body);body.add(etchedGlass(paint));
  const inner=new Drawing();
  for(let j=0;j<50;j++){
    const a=j*tau/50,b=(j+1)*tau/50,r=.262*Math.sin(2.28),h=.245*Math.cos(2.28);
    inner.stem([r*Math.cos(a),h,r*Math.sin(a)],[r*Math.cos(b),h,r*Math.sin(b)],.0037,.0037,0xa6c6c8,5);
  }
  inner.stem([0,.237,0],[0,.264,0],.022,.016,0xab6968,10);
  inner.stem([0,.245,0],[0,-.245,0],.005,.005,0xba7767,6);
  inner.stem([0,-.145,0],[0,-.223,0],.040,.033,0x737b8c,12);
  const clapper=new THREE.Mesh(inner.geometry(),paint);body.add(clapper);
  const paperPivot=new THREE.Group();paperPivot.position.y=-.22;body.add(paperPivot);
  const slip=new Drawing();
  slip.stem([0,0,0],[0,-.11,0],.006,.006,0xa96565,6);
  const p=(u,s)=>[s*(.070-.010*u)+.027*u*u,-.11-u*.56,.047*Math.sin(u*2.6)+.013*s*u];
  for(let i=0;i<14;i++)slip.quad(p(i/14,-1),p(i/14,1),p((i+1)/14,1),p((i+1)/14,-1),0xf0ccbd,31,[0,0,1]);
  paperPivot.add(new THREE.Mesh(slip.geometry(),paint));
  return t=>{
    const gust=.55*Math.sin(2.14*t+.75)+.29*Math.sin(3.58*t)+.16*Math.sin(.79*t);
    body.rotation.set(.077*gust,.32+.15*Math.sin(t*.77),.096*Math.sin(t*2.14+.40));
    paperPivot.rotation.set(.12+.34*Math.sin(2.14*t-.43),.34+.44*Math.sin(1.72*t),.065+.32*Math.sin(2.14*t-.87));
  };
}
function maple(x,z,side,seed){
  const rnd=seeded(seed),g=new Drawing(),root=[x,3.42,z],top=[x-side*.45,6.52,z+.33];
  g.stem(root,top,.15,.087,0x71685e,10,14);
  for(let j=0;j<15;j++){
    const a=j*2.39996,L=.94+rnd()*1.48;
    const end=[top[0]-side*(.61+.61*Math.cos(a))*L,top[1]+.43+.96*rnd(),top[2]+Math.sin(a)*L];
    const mid=[(top[0]+end[0])*.5,top[1]+.14,(top[2]+end[2])*.5];
    g.stem(top,mid,.061,.035,0x776d61,8,14);g.stem(mid,end,.04,.010,0x807567,6,14);
    for(let n=0;n<28;n++){
      const theta=rnd()*tau,p=[end[0]+(rnd()-.5)*1.5,end[1]+(rnd()-.5)*.67,end[2]+(rnd()-.5)*1.27];
      const sz=.115+rnd()*.103,c=green[(n+seed)%green.length];
      for(let k=-2;k<=2;k++){
        const ang=theta+k*.52,dx=Math.cos(ang),dz=Math.sin(ang),l=sz*(1-.13*Math.abs(k));
        g.quad(p,[p[0]+dx*l*.50-dz*l*.18,p[1]+l*.15,p[2]+dz*l*.5+dx*l*.18],
          [p[0]+dx*l,p[1]-.035,p[2]+dz*l],[p[0]+dx*l*.45+dz*l*.17,p[1]+l*.12,p[2]+dz*l*.45-dx*l*.17],c,8,[0,1,0]);
      }
    }
  }
  return g.geometry();
}
export function garden(scene,paint,art){
  const plant=(x,y,z,s,seed,hero)=>{
    const g=new Drawing();
    if(art && y>3.85)g.box(x,(3.4+y-.45)/2,z,.76,y-3.4-.45,.76,0x90857c,16);
    g.stem([x,y-.45,z],[x,y-.085,z],s*.245,s*.34,0xad8b7d,20,16);
    g.stem([x,y-.12,z],[x,y-.043,z],s*.365,s*.36,0xc39a87,20,16);
    g.stem([x,y-.04,z],[x,y-.033,z],s*.323,s*.323,0x5b585c,18);
    shrub(g,x,y-.033,z,s,seed,hero);
    const mesh=new THREE.Mesh(g.geometry(),paint);mesh.layers.enable(1);scene.add(mesh);return mesh;
  };
  const [x,y,z]=flowerAt;
  const plants=[plant(x,y-.64,z,.99,22,true),plant(x+.28,y-.65,z-.89,.81,43,false),
    plant(x-.10,y-.68,z+.90,.65,31,false)];
  for(const [z,s,seed] of [[86,-1,32],[81,1,14],[72,-1,99],[65,1,27],[60,-1,65],[47,1,24]])
    plants.push(plant(streetX(z)+s*2.59,3.85,z,.73+(seed%4)*.08,seed,false));
  if(!art)for(const [x,z,s,seed] of [[-4.99,17.55,.90,88],[-5.14,12.3,1.11,31],[5.22,9.88,1.,61]])
    plants.push(plant(x,3.98,z,s,seed,false));
  for(const [z,s,seed] of [[86,-1,47],[66,1,69],[48,-1,23],[22,1,58]]){
    const x=z<42?4.90:streetX(z)+s*2.75;
    const mesh=new THREE.Mesh((art?.maple??maple)(x,z,s,seed),paint);
    mesh.layers.enable(1);scene.add(mesh);plants.push(mesh);
  }
  return {plants,bell:(art?.windBell??windBell)(scene,paint)};
}
