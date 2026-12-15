import {detailOverlook as village,innerFronds as crown} from './original-terrace.js';
import {seeded} from './geometry.js';
export * from './original-terrace.js';

const tau=2*Math.PI;
const brass=0x987965, bronze=0x534841;
export const palms=[
  [-11.8,-4.50,-12.5,9.18,-1.05,615],
  [8.2,-4.07,-17.45,9.58,-1.23,716],
  [-14.7,-4.8,-20.,7.03,.95,89],
  [13.8,-7.2,-28.,8.18,-.80,51]
];

function harbourLamp(g,x,y,z,rod=1.95){
  const turn=(low,high,base,top,ink,kind=46,sides=16)=>
    g.stem([x,y+low,z],[x,y+high,z],base,top,ink,sides,kind);
  turn(.47,rod,.012,.012,bronze);
  turn(.42,.49,.046,.021,brass);
  turn(.34,.43,.095,.069,bronze);
  turn(.312,.35,.128,.117,brass);
  turn(.245,.319,.244,.10,bronze);
  turn(.225,.246,.245,.246,brass);
  turn(.208,.225,.22,.24,bronze);
  turn(-.156,.207,.133,.190,0xffca78,47,8);
  turn(-.180,-.147,.162,.158,brass);
  turn(-.255,-.18,.052,.163,bronze);
  turn(-.277,-.25,.04,.058,brass);
  for(let i=0;i<8;i++){
    const a=tau*i/8;
    const p=(r,h)=>[x+r*Math.cos(a),y+h,z+r*Math.sin(a)];
    g.stem(p(.158,-.16),p(.207,.21),.012,.012,bronze,7,46);
    g.stem(p(.246,.245),p(.108,.315),.007,.006,brass,6,46);
    g.stem(p(.160,-.177),p(.053,-.254),.008,.006,brass,6,46);
  }
}

// A climbing vine at the edge of the arch, lit from the open sea.
function creeper(g,side,rand){
  const leaf=[0x285458,0x3d6b5b,0x546e4b,0x487865,0x6d914d];
  const flower=[0x954967,0xcf678a,0xb23f69,0xe98196];
  for(let j=0;j<52;j++){
    const x=side*(1.24+rand()*1.81),z=2.12+rand()*.67;
    const reach=.35+Math.pow(rand(),2)*.87+.18*Math.abs(x-1.2)*Number(side>0);
    const phase=rand()*tau;
    const at=u=>[x+.13*Math.sin(u*4+phase),3.54-reach*u+.08*Math.cos(7*u+phase),z-.06*u];
    for(let k=0;k<14;k++){
      const t=k/14,root=at(t),[rx,ry,rz]=root;
      g.stem(root,at(t+1/14),.006,.005,0x6f5a49,5);
      const petals=t>.59&&j%3===0;
      for(let p=0;p<(petals?3:1);p++){
        const angle=phase+k*2.4+p*tau/3;
        const size=(.057+.068*rand())*(petals?.56:1);
        const dx=size*Math.cos(angle),dy=size*Math.sin(angle),dz=(.5-rand())*size;
        const palette=petals?flower:leaf;
        const ink=palette[Math.floor(rand()*palette.length)];
        const atLeaf=(u,s)=>{
          const w=Math.sin(Math.PI*u)*(.34-.08*u)*s;
          return [rx+dx*u-dy*w,ry+dy*u+dx*w-.034*u*u,rz+dz*u+.014*Math.sin(Math.PI*u)-.032*Math.abs(w)];
        };
        for(const s of [-1,1])for(let i=0;i<4;i++){
          const u=i/4,v=(i+1)/4;
          g.quad(atLeaf(u,0),atLeaf(u,s),atLeaf(v,s),atLeaf(v,0),ink,petals?45:8,[0,.33,1]);
        }
      }
    }
  }
}

export function innerFronds(g,x,y,z,rand){
  crown(g,x,y,z,rand);
  // Shorter split leaves fill out the bases of the long palm fronds.
  for(let j=0;j<27;j++){
    const a=2.4*j,dx=Math.cos(a),dz=Math.sin(a),r=.66+.53*Math.sin(5.4*j);
    const leaf=(t,s)=>[x+dx*r*t-dz*s,y+.81*Math.sin(t*2.67)-.68*t*t-.10*j/27,z+dz*r*t+dx*s];
    for(let k=0;k<8;k++){
      const u=k/8,v=(k+1)/8;
      const width=.12*Math.sin(Math.PI*(v-.04));
      for(const s of [-1,1])g.quad(leaf(u,0),leaf(v,0),leaf(v+.055,s*width),
        leaf(u+.027,s*width*.73),j%2?0x49695b:0x426956,8,[0,1,0]);
    }
  }
}

export function detailOverlook(g,town){
  village(g,town);
  if(town)town.planters(g,harbourLamp);
  else harbourLamp(g,-1.98,2.19,2.40);
  // Shuttered windows under the eaves facing the terrace.
  for(const z of [-4.58,-6.46]){
    g.box(-6.15,.79,z,.09,1.60,1.03,0xabb6b2);
    g.box(-6.09,.81,z,.047,1.40,.83,0x65869b,11);
    g.box(-6.05,.81,z,.06,1.40,.032,0x755f55);
    g.box(-6.04,1.13,z,.06,.036,.87,0x755f55);
    for(const side of [-1,1]){
      g.box(-6.08,.81,z+side*.67,.09,1.56,.32,0x355975);
      for(let k=0;k<16;k++)g.box(-6.02,.17+.086*k,z+side*.67,.038,.026,.28,0x638599);
    }
  }
  g.stem([-6.07,1.87,-3.54],[-6.07,-.7,-3.54],.054,.052,0x667579,10);
  for(let k=0;k<13;k++)g.box(-6.09,1.88,-3.7-k*.32,.33,.14,.105,0x846858);
  if(town)return;
  const rand=seeded(410);
  for(const side of [-1,1])creeper(g,side,rand);
}
