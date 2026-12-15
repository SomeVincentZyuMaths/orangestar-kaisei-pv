import {Drawing,seeded} from './geometry.js';
import {streetX} from './street-layout.js';
import {rope} from './surfaces.js';

const deck=3.4,tau=2*Math.PI;
const cedar=0x804e3b,timber=0x593e38,brass=0xc19359,slate=0x46576c;
const shades=[0x704834,0x885035,0x633d36,0x785141];
const papers=[0xffc474,0xffdaa3,0xe59a58];
const curtain=[0x296779,0x9c5344,0x40597c,0x518171];

export function facade(side,width,height,id){
  const g=new Drawing(),rng=seeded(609+id);
  const shop=id===9,style=shop?0:id%4;
  const setback=[3.52,3.39,3.78,3.62][style];
  const depth=4.88,top=deck+height,half=width/2;
  const wall=[0xffeed5,0xeecc9e,0xe8d4c0,0xd0dcd1][style];
  const roof=[0x394f60,0x646b85,0x455d71,0x56596d][style];
  // Positive projection is towards the street. The lit backing sits inside the
  // structural posts, so the ceramics shift against the lattice as you walk.
  const p=(d,h,z)=>[side*(setback-d),deck+h,z];
  const block=(d,h,z,w,b,l,color,kind=14)=>g.box(...p(d,h,z),w,b,l,color,kind);
  const post=(a,b,r,color,kind=14)=>g.stem(p(...a),p(...b),r,r,color,6,kind);
  block(-(depth+.43)/2,height/2,0,depth-.43,height,width,wall,13);
  block(-depth/2,.19,0,depth,.38,width+.07,0x968c85,16);
  block(.15,.063,0,1.02,.126,width+.08,0x9d928a,16);
  for(const end of [-1,1]){
    block(-.15,height/2,end*(half-.09),.71,height,.19,wall,13);
    block(.055,height/2,end*(half-.158),.246,height,.18,timber);
    for(let i=0;i<3;i++){
      const z=end*(half+.02);
      block(-1.05-1.29*i,1.64,z,.84,1.17,.076,0x445467,11);
      for(const dx of [-.39,0,.39])block(-1.05-1.29*i+dx,1.64,z+.046*end,.06,1.25,.08,cedar);
      block(-1.05-1.29*i,1.01,z,.99,.086,.35,timber);
    }
  }

  const bays=[3,4,2,3][style],span=(width-.34)/bays;
  for(let j=0;j<bays;j++){
    const mid=-half+.17+span*(j+.5),door=shop?j===2:j===id%bays;
    const sill=door?.15:style===2?.49:.85;
    const warm=shop||door||(id+j)%3===0;
    const tint=warm?papers[(id+j)%3]:0x6d8692;
    block(-.12,1.40,mid-span*.5,.45,2.8,.145,cedar);
    block(-.39,1.27,mid,.075,2.2,span-.055,tint,warm?24:11);
    block(.035,sill,mid,.43,.112,span-.065,door?0xb0a395:timber,door?16:14);
    if(!door){
      for(let n=0;n<Math.floor(span/.108);n++)
        block(-.034,.48*sill,mid-span/2+.062+.108*n,.081,sill-.03,.102,shades[(n+id)%4]);
      for(const shelf of [sill+.08,sill+.60]){
        block(-.14,shelf,mid,.414,.041,span-.14,timber);
        for(let k=0;k<4;k++){
          const z=mid+span*(k-1.5)*.19,h=.142+.143*rng(),r=.064+rng()*.04;
          const clay=[0xc96b45,0x2e5b67,0xfad19b,0x6b997d][(k+j+id)%4];
          const a=p(-.13,shelf+.019,z),b=p(-.13,shelf+h,z);
          g.stem(a,b,r*.75,r,clay,8);
          g.stem(b,p(-.13,shelf+h+.048,z),r,r*.4,clay,8);
          g.stem(p(-.13,shelf+h+.048,z),p(-.13,shelf+h+.096,z),r*.41,r*.47,clay,8);
        }
      }
    }
    const bars=Math.max(4,Math.round(span/(style===1?.13:.253)));
    for(let n=0;n<=bars;n++){
      const z=mid+(n/bars-.5)*(span-.13);
      block(.068,(sill+2.38)/2,z,.08,2.38-sill,n%3?.027:.054,timber);
    }
    for(const h of [sill+.086,1.48,2.07,2.36])block(.079,h,mid,.092,.052,span-.09,cedar);
    block(-.05,2.59,mid,.3,.38,span,wall,13);
    if(door){
      block(.125,1.06,mid+.14,.048,.228,.037,brass);
      const fabric=curtain[style];
      post([.49,2.46,mid-span*.55],[.49,2.46,mid+span*.55],.031,timber);
      for(const s of [-1,1])post([0,2.44,mid+s*span*.48],[.54,2.44,mid+s*span*.48],.036,cedar);
      for(let k=0;k<5;k++){
        const at=(u,v)=>p(.49+.072*v+.026*Math.sin(u*6.28),2.463-v*(.537+.041*Math.sin(k+u)),mid+span*((k+.94*u)/5-.5));
        for(let n=0;n<6;n++)g.quad(at(n/6,0),at((n+1)/6,0),at((n+1)/6,1),at(n/6,1),fabric,25,[-side,0,0]);
        if(k%2===0)rope(g,t=>p(.60,2.2+.088*Math.sin(t*tau),mid+span*((k+.47)/5-.5)+.085*Math.cos(t*tau)),18,.009,0xf4d9a8);
      }
    }
    if(style===2&&!door){
      const a=mid-.5*span,b=mid+.5*span;
      for(let k=0;k<10;k++){
        const z=a+(b-a)*k/10,n=z+span/10,col=k%2?0xf6dbac:0x5b8993;
        g.quad(p(0,2.62,z),p(0,2.62,n),p(.99,2.24,n),p(.99,2.24,z),col,25,[0,1,0]);
        g.quad(p(.99,2.24,z),p(.99,2.24,n),p(.99,2.1,n),p(.99,2.1,z),col,25);
      }
      for(const z of [a,b])post([0,1.94,z],[.99,2.24,z],.026,slate);
    }
  }
  block(0,2.78,0,.42,.19,width+.012,cedar);
  const overhang=style===1?.29:.09;
  block(overhang-.31,(height+2.84)/2,0,.74,height-2.84,width,wall,13);
  const upper=height>4.22;
  for(let j=0;j<bays;j++){
    const z=-half+.17+span*(j+.5),hh=upper?1.14:.51,wy=height-.29-hh/2;
    block(overhang+.08,wy,z,.14,hh,span*.79,timber);
    block(overhang+.157,wy,z,.034,hh-.083,span*.74,0x76929b,11);
    for(let k=-4;k<=4;k++)block(overhang+.185,wy,z+k*span*.089,.05,hh,.035,cedar);
    block(overhang+.31,wy-hh/2,z,.58,.093,span*.9,slate);
    if(upper){
      for(let k=-4;k<=4;k++)block(.55+overhang,wy-.345,z+k*span*.103,.035,.42,.036,timber);
      block(.55+overhang,wy-.136,z,.076,.061,span*.9,cedar);
    }
  }
  const ridge=style===1?-1.34:-2.32;
  for(const edge of [.91,-depth-.42]){
    const base=height+.064,peak=base+(style===2?.92:1.48);
    g.quad(p(edge,base,-half-.12),p(edge,base,half+.12),p(ridge,peak,half+.12),p(ridge,peak,-half-.12),roof,3,[0,1,0]);
    block(edge,base-.07,0,.152,.168,width+.36,slate);
    for(let k=0;k<=30;k++){
      const z=(k/30-.5)*(width+.18);
      post([edge,base+.032,z],[ridge,peak+.025,z],.048,roof,3);
      if(edge>0&&k%2===0)block(.409,base-.139,z,.93,.137,.11,cedar);
    }
    for(const end of [-half,half])g.tri(p(edge,base,end),p(ridge,peak,end),p(ridge,base,end),wall,13,[0,0,Math.sign(end)]);
    if(edge>0)post([ridge,peak,-half-.18],[ridge,peak,half+.18],.119,slate,3);
  }
  post([.99,height-.108,-half],[.99,height-.108,half],.074,0x667578);
  for(let j=-3;j<=3;j++)post([.60,height-.21,j],[1,height-.16,j],.026,timber);
  const drain=half-.24;
  post([.99,height-.12,drain],[.29,height-.51,drain],.062,0x6b787f);
  post([.29,height-.51,drain],[.29,.21,drain],.064,0x78868c);
  post([.29,.21,drain],[.705,.114,drain],.067,0x586974);
  for(let h=.44;h<height-.51;h+=.81)block(.23,h,drain,.28,.042,.16,0x9e9a91);
  if(height>4.5){
    // A row of translucent transoms set back under the tiled drip edge.
    const lintel=height-1.68,low=2.9,h=lintel-low;
    for(let j=0;j<bays;j++){
      const mid=(j-(bays-1)*.5)*span;
      block(.22,low+h/2,mid,.13,h,span-.11,timber);
      block(.30,low+h/2,mid,.053,h-.118,span-.216,shop&&j>0?0xda8337:0x698596,shop&&j>0?24:11);
      for(let k=-5;k<=5;k++)block(.345,low+h*.5,mid+k*span*.078,.061,h,.034,cedar);
      block(.347,low+h*.49,mid,.055,.029,span-.19,cedar);
    }
    block(.29,low-.04,0,.49,.105,width,cedar);
    for(let i=-9;i<=9;i++)block(.39,lintel+.062,i*width/19,.81,.085,.095,timber);
    block(.66,lintel+.09,0,.17,.115,width+.13,slate);
  }
  const lamp=shop?1.04:-half+.73;
  block(.41,2.776,lamp,.85,.094,.112,timber);
  post([.76,2.78,lamp],[.76,2.545,lamp],.016,brass);
  for(let i=0;i<11;i++){
    const rad=u=>.098+.097*Math.sin(Math.PI*u);
    const at=u=>p(.76,2.556-u*.516,lamp);
    g.stem(at(i/11),at((i+1)/11),rad(i/11),rad((i+1)/11),i===0||i===10?slate:0xffad53,12,i===0||i===10?0:24);
    g.stem(at(i/11),at((i+.16)/11),rad(i/11)+.006,rad(i/11)+.006,0x875441,12);
  }
  block(.10,1.023,-half+.256,.23,.37,.36,id%2?0x9b473a:0x356678);
  block(.224,1.113,-half+.256,.044,.035,.245,0x3d3d40);
  return g.geometry();
}

export function pole(g,x,z,h){
  const y=deck+h,concrete=0x727475,metal=0x4e606a;
  g.stem([x,deck-.03,z],[x,y,z],.153,.088,concrete,16,16);
  g.stem([x,deck,z],[x,deck+.37,z],.225,.18,0x949293,12,16);
  g.box(x,y-.41,z,1.86,.095,.15,metal);
  for(const dx of [-.71,0,.71]){
    if(dx)g.stem([x,y-1.095,z],[x+dx,y-.45,z],.023,.024,metal,6);
    for(let j=0;j<4;j++){
      const p=[x+dx,y-.369+j*.055,z];
      g.stem(p,[p[0],p[1]+.056,z],.068,.037,0xced9d8,10,11);
    }
    g.stem([x+dx,y-.172,z],[x+dx,y-.118,z],.032,.025,brass,8);
  }
  for(const level of [.86,1.15,1.73,2.26,3.28,4.55]){
    const p=y-level,r=.116+.007*level;
    g.stem([x,p,z],[x,p+.066,z],r,r,metal,12);
    g.box(x+.12,p,z,.11,.067,.092,0x9e9990);
  }
  g.box(x+.211,y-1.97,z,.262,.592,.383,0x80909b);
  for(let i=0;i<6;i++)g.box(x+.346,y-2.04-i*.028,z,.027,.013,.247,slate);
  g.stem([x,y-1.69,z+.13],[x,deck+.048,z+.17],.022,.022,slate,6);
  for(let i=0;i<8;i++)g.box(x,deck+.55+i*.129,z,.306,.087,.185,i%2?slate:0xf7b952);
  const dx=streetX(z)+3.53-x;
  if(z<94)rope(g,u=>[x+.16+dx*u,y-1.81-(h-4.44)*u-.52*Math.sin(u*Math.PI),z+.11*u],16,.013,0x393b47);
}

export function maple(x,z,side,seed){
  const g=new Drawing(),rng=seeded(seed);
  const stone=0x8e8580;
  g.stem([x,3.39,z],[x,3.59,z],.47,.465,stone,10,16);
  g.stem([x,3.586,z],[x,3.6,z],.409,.403,0x554736,12);
  for(let i=0;i<7;i++)g.stem([x,3.82,z],[x+.39*Math.cos(i*.9),3.58,z+.39*Math.sin(i*.9)],.09,.044,0x6c5041,6,14);
  const trunk=[[x,3.55,z],[x-.11*side,4.49,z+.088],[x-.29*side,5.37,z-.054],[x-.35*side,6.13,z+.151]];
  for(let i=0;i<3;i++)g.stem(trunk[i],trunk[i+1],.173-.024*i,.156-.024*i,0x695043,10,14);
  const colors=[0x41705b,0x578c5b,0x629769,0x856e45,0x86ac61,0x739459];
  for(let j=0;j<14;j++){
    const a=j*2.39996,l=1.02+rng()*1.4,start=trunk[2+j%2];
    const tip=[start[0]+l*(Math.cos(a)-side*.53),start[1]+.73+.66*rng()+j*.082,start[2]+l*Math.sin(a)];
    const bend=[.62*start[0]+.38*tip[0],start[1]+.51,.62*start[2]+.38*tip[2]];
    g.stem(start,bend,.068,.041,0x795a43,7,14);
    g.stem(bend,tip,.041,.018,0x805d40,6,14);
    for(let k=0;k<8;k++){
      const theta=k*2.4+a,r=.34+.63*rng();
      const twig=[tip[0]+r*Math.cos(theta),tip[1]+rng()*.59-.23,tip[2]+r*Math.sin(theta)];
      g.stem(tip,twig,.016,.005,0x796041,4,14);
      for(let n=0;n<8;n++){
        const f=n/8,angle=theta+2.4*n;
        const base=twig.map((val,i)=>val*(.52+.48*f)+tip[i]*(.48-.48*f));
        const end=[base[0]+.13*Math.cos(angle),base[1]+.063,base[2]+.13*Math.sin(angle)];
        g.stem(base,end,.004,.002,0x897034,3,14);
        for(let b=-2;b<=2;b++){
          const az=angle+b*.53,len=(.14+.105*rng())*(1-.145*Math.abs(b));
          const at=(v,w)=>[end[0]+len*(v*Math.cos(az)-w*Math.sin(az)),end[1]+len*(.21*Math.sin(v*Math.PI)-.22*v),end[2]+len*(v*Math.sin(az)+w*Math.cos(az))];
          g.quad(end,at(.51,.17),at(1,0),at(.48,-.17),colors[(j+n+k)%6],8,[0,1,0]);
        }
      }
    }
  }
  return g.geometry();
}

export function alley(g){
  for(const [x,z] of [[streetX(77.6)-2.36,77.6],[streetX(60.8)+2.54,60.8]]){
    g.stem([x,3.75,z-.25],[x-.18,3.397,z-.35],.014,.013,slate,6);
    g.stem([x,3.96,z+.32],[x,3.79,z+.56],.018,.018,slate,6);
  }
  // A cedar lintel under the bell shop gable. Its tenon enters the corner post.
  for(const z of [44.21,44.72,45.23]){
    g.stem([1.92,6.99,z],[1.92,6.73,z],.013,.013,timber,6);
    g.stem([1.92,6.73,z],[1.92,6.36,z],.136,.124,0xffc56f,14,24);
    for(let i=0;i<=7;i++){
      const h=6.36+i*.052;
      const r=i===0||i===7?.145:.138;
      g.stem([1.92,h,z],[1.92,h+.011,z],r,r,timber,12);
    }
  }
  g.box(1.92,7.01,44.84,.128,.122,1.91,cedar,14);
  for(const z of [44.01,45.51])g.box(2.53,7.01,z,1.35,.122,.118,cedar,14);
  g.box(1.96,5.51,45.65,.145,3.88,.153,cedar,14);
  g.box(2.15,7.21,45.65,1.12,.137,.162,timber,14);
  g.box(1.96,3.53,45.65,.28,.26,.29,0x978c88,16);
  for(let i=0;i<4;i++)g.box(1.96,7.03+i*.046,45.65,.174,.027,.18,brass);
  const back=streetX(96);
  g.box(back,4.23,96.2,10,1.78,.33,0xb7aea3,16);
  g.box(back,5.16,96.2,10.1,.16,.43,slate);
  for(let i=-13;i<=13;i++)g.box(back+.33*i,5.56,96.2,.23,.95,.11,cedar,14);
  for(let i=0;i<5;i++)g.box(-10+4.88*i,4.81+i%3*.38,101.2,4.81,5.4+i%3*.88,6,0xbdb4a4,13);
}
