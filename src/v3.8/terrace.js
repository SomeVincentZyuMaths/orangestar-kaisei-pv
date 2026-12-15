import * as THREE from 'three';
import {seeded} from './geometry.js';
import {overlookAt,overlookYaw} from './overlook.js';
import {skin,turned,rope} from './surfaces.js';

const tau=2*Math.PI, plaster=0xf8efe3, shade=0xc4bed0, brass=0x937957;
const blueTiles=[0x518fa6,0x729cb5,0x81a9c2,0x7688ba,0x9d91ae];

export function tiledDome(g,x,y,z,r,colour){
  const band=(lo,hi,a,b,c)=>turned(g,x,z,y+lo*r,y+hi*r,r*a,r*b,c,0,40);
  band(-.04,.025,1.055,1.055,0xacb6b4);band(.025,.062,1.055,1.035,plaster);
  band(.062,.115,1.028,1.018,0x83a4ab);
  band(.115,.125,1.018,1.0,plaster);
  skin(g,52,18,(u,v)=>{
    const a=tau*u,h=v*Math.PI*.4999,rad=r*Math.cos(h);
    return [x+rad*Math.cos(a),y+r*(.124+.80*Math.sin(h)),z+rad*Math.sin(a)];
  },(u,v)=>[Math.cos(tau*u),v*1.2,Math.sin(tau*u)],colour,44);
  for(let i=0;i<12;i++){
    const a=tau*i/12;
    rope(g,t=>{
      const h=(t*.93+.018)*Math.PI/2,rad=r*(1.001*Math.cos(h));
      return [x+rad*Math.cos(a),y+r*(.126+.8*Math.sin(h)),z+rad*Math.sin(a)];
    },12,.009*r,0x88afba,44);
  }
  band(.918,.960,.081,.055,0xbbab85);band(.960,1.05,.046,.004,brass);
}

export function railing(g,front){
  const patina=0x718785,cap=0x97856e;
  for(const side of [-1,1]){
    const inner=side<0?1.43:2.62,len=7.76-inner;
    const postX=i=>side*(inner+len*i/4);
    const at=(x,y)=>[x,y,front(x)+.16];
    for(let i=0;i<=4;i++){
      const x=postX(i),z=front(x)+.16;
      g.box(x,.047,z,.16,.094,.16,0xa6a49b);
      g.stem(at(x,.065),at(x,.88),.031,.026,patina,9);
      for(const h of [.11,.78,.87])g.stem(at(x,h),at(x,h+.038),.049,.045,cap,10);
      if(i===4)continue;
      const nx=postX(i+1),span=nx-x;
      for(const [h,r,c] of [[.875,.034,cap],[.185,.018,patina]]){
        rope(g,u=>at(x+span*u,h),5,r,c);
      }
      for(const s of [-1,1]){
        rope(g,u=>at(x+span*(.5+s*(.23-.17*Math.sin(Math.PI*u))),.19+.64*u),9,.015,patina);
      }
    }
  }
}

export function frontage(g,x,y,z,w,h,d,side,style){
  const front=z+d/2+.082,inside=x-side*(w/2+.016),wood=[0x62848e,0x708a82,0x8b8799][style];
  for(const offset of [-.27,0,.27]){
    const wx=x+w*offset,wy=y+h*.51;
    for(const sign of [-1,1]){
      const sx=wx+w*.099*sign;
      g.box(sx,wy,front,w*.055,h*.33,.081,wood);
      for(let j=0;j<5;j++)g.box(sx,wy+h*(j-2)*.046,front+.045,w*.050,.025,.018,0xa1aa9c);
    }
    g.box(wx,wy-h*.15,front+.056,w*.19,.075,.18,0xe3d6c2);
  }
  // Stair-facing elevation: framed blue door, a real projecting awning, and
  // a sill lantern. Most of these are seen in profile as the lens goes past.
  const zDoor=z+d*.12,wy=y+h*.42;
  g.box(inside,wy,zDoor,.092,h*.82,w*.31,0xb6aca2);
  g.box(inside-side*.057,wy,zDoor,.057,h*.77,w*.258,wood);
  for(let i=0;i<3;i++)g.box(inside-side*.091,wy+h*(i-1)*.235,zDoor,.033,.032,w*.23,0xa6aaa2);
  const anchor=inside-side*.08;
  for(let j=0;j<9;j++){
    const z0=zDoor+(j/9-.5)*1.54,z1=z0+1.54/9;
    const point=(u,zz)=>[anchor-side*(.95*u),y+h*.89-.22*u-.10*Math.sin(u*Math.PI),zz];
    const c=j%3===0?0xe9d9be:[0x92a3a4,0xc59982,0x98a497][style];
    g.quad(point(0,z0),point(1,z0),point(1,z1),point(0,z1),c,0,[0,1,0]);
    const a=point(1,z0),b=point(1,z1);
    g.quad(a,b,[b[0],b[1]-.091,z1],[a[0],a[1]-.091,z0],c,0,[-side,0,0]);
  }
  for(const sign of [-1,1])g.stem([anchor,y+h*.67,zDoor+sign*.70],
    [anchor-side*.90,y+h*.89-.24,zDoor+sign*.70],.027,.024,brass,7);
  const lz=zDoor-.91,ly=y+h*.76,lx=inside-side*.18;
  g.stem([inside,ly+.22,lz],[lx,ly+.22,lz],.025,.025,brass,7);
  g.stem([lx,ly+.09,lz],[lx,ly+.21,lz],.13,.044,brass,8);
  g.stem([lx,ly-.09,lz],[lx,ly+.09,lz],.082,.115,0xe6b77e,8,34);
  g.stem([lx,ly-.15,lz],[lx,ly-.09,lz],.039,.088,brass,8);
}

export function innerFronds(g,x,y,z,rand){
  for(let j=0;j<11;j++){
    const a=j*2.39996+.37*rand(),dx=Math.cos(a),dz=Math.sin(a);
    const length=1.12+1.0*rand(),lift=.94+.64*rand(),drop=.40+.57*rand();
    const p=(t,w=0,h=0)=>[x+dx*length*t-dz*w,y+lift*Math.sin(t*2.47)-drop*t*t+h,z+dz*length*t+dx*w];
    for(let k=0;k<14;k++){
      const t=k/14,b=(k+1)/14;
      const width=.45*(.25+.75*Math.sin(Math.PI*b))*(1-.48*t);
      g.stem(p(t),p(b),.031-.016*t,.031-.016*b,0x8f9a71,5);
      for(const side of [-1,1]){
        const root=p(t),shoulder=p(b,side*width*.50,.033);
        const tip=p(b+.074,side*width,-.095-.12*t);
        g.tri(root,shoulder,tip,side<0?0x617f65:0x749076,8,[0,1,0]);
        g.tri(root,tip,p(t+.027,side*width*.36,-.048),side<0?0x4e756c:0x67866d,8,[0,1,0]);
      }
    }
  }
}

function archTrim(g){
  // The blue plaster turns towards the courtyard on a narrow, rounded reveal.
  const contour=[[3.40,-.07],[3.15,2.30],[2.98,3.82],[2.86,4.37],[2.69,4.73],
    [2.38,5.00],[2.02,5.14],[1.38,5.22],[0,5.25]];
  for(const side of [-1,1]){
    for(let i=0;i<contour.length-1;i++){
      const [x,y]=contour[i],[nx,ny]=contour[i+1];
      const dx=(ny-y),dy=x-nx,mag=Math.hypot(dx,dy);
      const point=(a,b,out,z)=>[side*(a+dx/mag*out),b+dy/mag*out,z];
      for(const [a,b,z1,z2,ink] of [[0,.065,3.58,3.643,0x497f96],[.065,.17,3.643,3.638,0x447891],[.17,.198,3.638,3.586,0x81a7af]]){
        g.quad(point(x,y,a,z1),point(nx,ny,a,z1),point(nx,ny,b,z2),point(x,y,b,z2),ink,32,[0,0,1]);
      }
    }
    for(let j=0;j<5;j++){
      const x=side*(3.45+j*.158),y=3.77+.082*Math.abs(2-j);
      g.stem([x,y+.039,3.659],[x,y-.036,3.662],.016,.030,0x9fbdc4,9,11);
      g.stem([x,y-.036,3.662],[x,y-.062,3.661],.030,.004,0xc8d9d7,9,11);
    }
  }
  // Two metal collars and a warm core break up the facets of the hanging lamp.
  for(const [h,rad] of [[4.53,.174],[4.90,.232],[4.957,.156]]){
    g.stem([-2.20,h-.014,2.29],[-2.20,h+.014,2.29],rad,rad,brass,12);
  }
}

function backstreets(g,town){
  // The steep town opens onto water down the centre. Small parapets, cisterns
  // and stairs give the white roofs a readable scale against the horizon.
  const rand=seeded(3819);
  // The deck stairs feed a winding stair street, then a shared limestone
  // promontory. The houses sit on the same land all the way down to the sea.
  const landY=(z,x)=>-.19*23+(z+16.55)*.237-.026*Math.abs(x);
  const shore=(x)=>-60.8+Math.abs(x)*.28+2.4*Math.sin(.35*x)+1.2*Math.sin(.72*x+.63);
  for(let j=0;j<12;j++){
    const x0=-28+j*4.75,x1=x0+4.75;
    for(let k=0;k<9;k++){
      const point=(x,n)=>{
        const z=-14+(shore(x)+14)*n/9;
        return [x,landY(z,x)-.28,z];
      };
      const tint=[0xd7d1be,0xd4ccbc,0xcdd0bd,0xd9cdbb][(j+2*k)%4];
      g.quad(point(x0,k),point(x1,k),point(x1,k+1),point(x0,k+1),tint,0,[0,1,0]);
    }
    const a=shore(x0),b=shore(x1);
    g.quad([x0,landY(a,x0)-.28,a],[x1,landY(b,x1)-.28,b],[x1,-15.22,b-1.7],[x0,-15.22,a-1.8],0xc0b9aa,13,[0,0,-1]);
  }
  const pathX=z=>.53+1.65*(1-Math.cos((z+16.55)*.14));
  for(let i=0;i<67;i++){
    const z=-16.55-i*.60,nz=z-.60,x=pathX(z),nx=pathX(nz),y=landY(z,x),ny=landY(nz,nx);
    const width=1.83-.005*i;
    g.quad([x-width,y,z],[x+width,y,z],[nx+width,y,nz],[nx-width,y,nz],i%5?plaster:0xe3dbca,35,[0,1,0]);
    g.quad([nx-width,ny,nz],[nx+width,ny,nz],[nx+width,y,nz],[nx-width,y,nz],shade,0,[0,0,-1]);
  }
  for(const side of [-1,1]){
    for(let row=0;row<4;row++){
      for(let i=0;i<5;i++){
        const z=-29.5-row*6.7+rand()*1.9;
        const centre=4.25+.035*(-z-28);
        const x=pathX(z)+side*(centre+i*3.86+rand()*1.15);
        const y=landY(z,x)+.28+.31*Math.sin(x*.46),w=2.72+rand()*1.05,d=3.1+.54*rand(),h=1.73+.88*rand();
        g.box(x,(y-15.16)/2,z,w+.25,y+15.16,d+.52,0xd3cbbd);
        g.box(x,y+h*.5,z,w,h,d,plaster);
        g.box(x,y+h-.08,z,w+.15,.12,d+.14,shade);
        const roof=y+h+.06;
        if((row+i)%3===1){
          const r=.30*w;
          (town?.smallDome??tiledDome)(g,x,roof,z,r,blueTiles[(row+i)%blueTiles.length]);
        }else{
          for(const sign of [-1,1]){
            g.box(x+sign*(w/2-.07),roof+.08,z,.12,.24,d,plaster);
            g.box(x,roof+.08,z+sign*(d/2-.06),w,.24,.12,plaster);
          }
          if(i%2)g.box(x-.25*w,roof+.34,z+.35,.51,.69,.50,0xd8c9b9);
        }
        for(const sx of [-.25,.25]){
          g.box(x+w*sx,y+h*.53,z+d/2+.035,.46,.72,.09,0x708b9c,11);
          g.box(x+w*sx,y+h*.53-.38,z+d/2+.055,.61,.085,.18,plaster);
        }
        if((row+i)%2===0){
          const front=z+d/2+.055,wy=y+h*.55;
          for(const dx of [-.35,.35])g.box(x+.25*w+dx,wy,front,.16,.80,.095,0x728e9c);
          const ex=x-.25*w;
          g.quad([ex-.59,wy+.55,front],[ex+.59,wy+.55,front],[ex+.64,wy+.35,front+.58],[ex-.64,wy+.35,front+.58],
            i%2?0xc1978a:0x9eacb1,0,[0,1,0]);
        }
      }
    }
  }
  // Whitewashed cheek walls step down in short sections beside the central stairs.
  for(const side of [-1,1])for(let i=0;i<22;i++){
    const z=-4.05-i*.56,y=-.19*(i+1),x=.53+side*1.91;
    g.box(x,y+.22,z,.24,.64,.61,i%4===0?0xdcd2c8:plaster);
    g.box(x,y+.56,z,.30,.082,.62,shade);
  }
}
function balcony(g,x,y,z,w){
  g.box(x,y,z,w,.11,.56,plaster);
  for(const side of [-1,1]){
    g.stem([x+side*w*.48,y-.42,z-.22],[x+side*w*.48,y-.05,z+.19],.036,.034,brass,7);
  }
  for(let j=0;j<=8;j++){
    const px=x+w*(j/8-.5);
    g.stem([px,y+.04,z+.22],[px,y+.65,z+.22],.022,.018,0x727884,7);
  }
  g.stem([x-w/2,y+.65,z+.22],[x+w/2,y+.65,z+.22],.034,.034,brass,8);
}
function towerDetails(g){
  const x=7.78,z=-11.5,y=-2.73;
  for(let j=0;j<8;j++){
    const angle=tau*j/8,dx=Math.sin(angle),dz=Math.cos(angle);
    const p=(side,h,rad)=>[x+dx*rad+dz*side,y+h,z+dz*rad-dx*side];
    for(const side of [-1,1])g.stem(p(side*.228,3.14,1.263),p(side*.228,3.92,1.263),.051,.048,plaster,8);
    for(let k=0;k<8;k++){
      const a=k*Math.PI/8,b=(k+1)*Math.PI/8;
      g.stem(p(.229*Math.cos(a),3.92+.242*Math.sin(a),1.264),
        p(.229*Math.cos(b),3.92+.242*Math.sin(b),1.264),.052,.050,plaster,7);
    }
  }
  for(const [yp,r,ink] of [[4.57,1.41,0xcfaa94],[4.63,1.45,plaster],[4.69,1.35,0xcb805b]]){
    g.stem([x,y+yp,z],[x,y+yp+.042,z],r,r-.015,ink,32);
  }
  balcony(g,-8.4,-.88,-3.42,3.97);
}
function terraceGarden(g,town){
  const rand=seeded(2119),leaf=[0x5b8175,0x6e977a,0x839e72],bloom=[0xa45475,0xc06c8d,0xcd8795,0xa45e86];
  // Bougainvillea follows the outer cheek of the stair, trailing over its
  // plaster. Clusters are denser at the free ends of the woody shoots.
  for(const [ox,oy,oz,size] of [[-2.55,.04,-3.12,.76],[4.21,.04,-2.83,1.00],
    [-4.2,-2.05,-10.2,1.14],[5.84,-3.08,-13.85,.82],[-5.62,-4.6,-17.4,.72]]){
    if(town)town.potSupport(g,ox,oy,oz,size);
    const rad=.32*size;
    if(oy<0){
      g.box(ox,oy-.07,oz,.74*size,.14,.68*size,0xbcb7a7);
      for(const side of [-1,1])g.stem([ox+side*rad*.74,oy-.47,oz-.28*size],
        [ox+side*rad*.74,oy-.09,oz+.22*size],.037,.039,brass,8);
    }
    turned(g,ox,oz,oy,oy+.11*size,rad*.67,rad*.69,0xb48269,0,28);
    turned(g,ox,oz,oy+.10*size,oy+.53*size,rad*.69,rad,0xc58d70,0,28);
    turned(g,ox,oz,oy+.52*size,oy+.60*size,rad*1.08,rad*1.04,0xd1a485,0,28);
    g.stem([ox,oy+.55*size,oz],[ox,oy+.555*size,oz],rad*.94,rad*.94,0x5d5b4f,24);
    for(let j=0;j<17;j++){
      const a=2.39996*j+.48*rand(),reach=(.46+.89*rand())*size,h=(.38+.51*rand())*size,fall=(.21+.61*rand())*size;
      const shoot=u=>[ox+Math.cos(a)*reach*u,oy+.56*size+h*Math.sin(u*2.25)-fall*u*u,oz+Math.sin(a)*reach*u];
      rope(g,shoot,6,.012*size,0x888574);
      for(let k=0;k<12;k++){
        const t=(k+.3)/12,[x,y,z]=shoot(t),angle=a+k*2.39996,dx=Math.cos(angle),dz=Math.sin(angle);
        const w=(.048+.040*rand())*size,l=w*(1.65+.59*rand());
        g.quad([x,y,z],[x+dx*l*.53-dz*w*.54,y+.029,z+dz*l*.53+dx*w*.54],
          [x+dx*l,y-.018,z+dz*l],[x+dx*l*.49+dz*w*.52,y+.02,z+dz*l*.49-dx*w*.52],leaf[k%3],8,[0,1,0]);
        if(t>.43&&rand()>.36){
          for(let b=0;b<3;b++){
            const ba=angle+b*tau/3,ex=Math.cos(ba)*w*.72,ez=Math.sin(ba)*w*.72;
            g.quad([x,y+.025,z],[x+ex*.61-ez*.45,y+w*.73,z+ez*.61+ex*.45],
              [x+ex,y+w*.98,z+ez],[x+ex*.61+ez*.45,y+w*.62,z+ez*.61-ex*.45],
              bloom[(j+k+b)%4],45,[dx,.8,dz]);
          }
        }
      }
    }
  }
}
export function detailOverlook(g,town){archTrim(g);backstreets(g,town);towerDetails(g);terraceGarden(g,town);}

export function terraceShadow(renderer,scene){
  const focus=new THREE.Vector3(overlookAt[0]+1,overlookAt[1]-.65,overlookAt[2]-5);
  const sun=new THREE.Vector3(-.63,.70,-.48).applyAxisAngle(new THREE.Vector3(0,1,0),overlookYaw).normalize();
  const lens=new THREE.OrthographicCamera(-25,25,25,-25,1,111);
  lens.position.copy(focus).addScaledVector(sun,54);lens.lookAt(focus);lens.updateMatrixWorld();
  const target=new THREE.WebGLRenderTarget(2048,2048);
  target.depthTexture=new THREE.DepthTexture(2048,2048,THREE.UnsignedIntType);
  renderer.setRenderTarget(target);renderer.clear();renderer.render(scene,lens);
  return {sun,matrix:new THREE.Matrix4().multiplyMatrices(lens.projectionMatrix,lens.matrixWorldInverse),depth:target.depthTexture};
}
