uniform vec3 planeAt;
varying vec3 P,N,ink,objectPoint;
varying float materialKind;
#include <weather_noise>
#include <harbour_light>
#include <ensemble_world>
bool kind(float k){return abs(k-materialKind)<.4;}
float joint(float x,float w){
  float f=fwidth(x);
  return (1.-smoothstep(w,w+max(.005,f*.75),abs(fract(x+.5)-.5)))*(1.-smoothstep(.22,.56,f));
}
vec3 reliefNormal(vec3 n,float h){
  vec3 dx=dFdx(P),dy=dFdy(P),a=cross(dy,n),b=cross(n,dx);
  float det=dot(dx,a);
  vec3 bent=abs(det)*n-sign(det)*(dFdx(h)*a+dFdy(h)*b);
  return dot(bent,bent)>1.e-15?normalize(bent):n;
}
// Distance to the edge between nearby fieldstones, measured in the plane of the paving.
vec2 fieldstone(vec2 p){
  vec2 lattice=floor(p),f=fract(p);
  float a=8.,b=8.,id=0.;
  for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
    vec2 k=vec2(float(i),float(j)),cell=lattice+k;
    vec2 seed=.20+.60*vec2(hash21(cell+12.8),hash21(cell+47.6));
    vec2 v=k+seed-f;float d=dot(v,v);
    if(d<a){b=a;a=d;id=hash21(cell+4.);}else if(d<b){b=d;}
  }
  return vec2(sqrt(b)-sqrt(a),id);
}
void main(){
  if(P.y<-.025||(mirrorPass>.5&&P.y<mirrorHeight+.024))discard;
  vec3 geom=normalize(N),view=normalize(eye-P),n=geom;
  vec2 wall=vec2(abs(geom.x)>.58?P.z:P.x,P.y);
  float clear=clearSky,wet=0.,relief=0.,rough=.73;
  vec3 pigment=ink;
  float macro=wash(wall*vec2(.91,.70)+.47),fine=noise2(wall*18.3);
  bool street=kind(15.)&&geom.y>.76, stone=kind(16.),wood=kind(4.)||kind(14.)||kind(22.);
  float wetLine=0.;
#ifdef KAISEI_40
  float musicRing=0.;
#endif
  if(street){
    vec2 uv=P.xz*vec2(2.28,2.52);
    uv+=vec2(.19*uv.y,-.13*uv.x)+.115*vec2(noise2(P.xz*2.85),noise2(P.xz*3.12+.67));
    vec2 rock=fieldstone(uv);
    float seam=1.-smoothstep(.021,.074+min(.12,fwidth(rock.x)),rock.x);
    float aggregate=wash(P.xz*6.4),basin=wash(P.xz*vec2(.53,.29)+vec2(2.2,9.8));
    pigment=mix(vec3(.367,.399,.463),vec3(.642,.612,.642),rock.y*.72+.18*aggregate);
    pigment=mix(pigment,vec3(.32,.378,.405),seam*.78);
    float gutter=abs(abs(P.x-(-2.4+2.8*sin((P.z-45.)*.138)))-2.55);
    wet=(.76+.24*shower)*max(smoothstep(.34,.63,basin),.66*exp(-gutter*2.2))*mix(1.,.46,clear);
    vec2 cell=P.xz*2.05,idx=floor(cell),rr=fract(cell)-.5;
    rr-=.46*(vec2(hash21(idx+1.1),hash21(idx+6.8))-.5);
    float age=fract(clockTime*(.68+.24*hash21(idx+17.))+hash21(idx+31.));
    float radius=length(rr);
    wetLine=exp(-80.*abs(radius-age*.49))*(1.-age)*shower;
    relief=.017*(aggregate-.5)*(1.-.65*wet)-.008*seam+.013*wetLine;
#ifdef KAISEI_40
    musicRing=musicRain(P.xz)*shower;
    wet=max(wet,.72*musicRing);
    relief+=.021*musicRing;
#endif
    rough=mix(.82,.17,wet);
  }else if(wood){
    vec2 uv=abs(geom.y)>.6?P.xz:wall;
    if(!kind(4.))uv=uv.yx;
    float fibres=wash(uv*vec2(1.22,22.)+vec2(0.,2.0*noise2(uv*1.25)));
    float boards=kind(22.)?joint(wall.x*4.4,.023):0.;
    pigment*=.80+.35*fibres-.21*boards;
    vec2 fibreUV=uv*vec2(1.97,41.);
    float scars=noise2(fibreUV+3.5*noise2(uv*2.2));
    pigment=mix(pigment,pigment*vec3(.56,.62,.69),.32*smoothstep(.55,.77,scars)*(1.-smoothstep(.12,.59,fwidth(fibreUV.y))));
    pigment=mix(pigment,vec3(.41,.47,.46),.19*(1.-smoothstep(0.,.88,P.y-3.4))*macro);
    relief=.006*(fibres-.5)-.005*boards;rough=.58;
  }else if(kind(3.)){
    vec2 uv=vec2(P.z*3.92,P.x*2.32+P.y*.69);
    float groove=cos(uv.x*6.283)*(1.-smoothstep(.17,.48,fwidth(uv.x))),seam=joint(uv.y,.023);
    pigment*=.97+.049*groove-.115*seam+.095*(noise2(floor(uv))-.5);
    relief=.013*groove-.004*seam;rough=.42;
  }else if(kind(13.)||kind(21.)||kind(23.)||stone){
    vec2 uv=geom.y>.60?P.xz:wall;
    float wash1=wash(uv*vec2(.78,.96)),wash2=wash(uv*vec2(8.6,1.08)+4.);
    float weathering=.64*wash1+.36*wash2;
    pigment*=.81+.31*weathering+.043*(fine-.45);
    float tide=abs(wash1-.48)+.10*wash2;
    pigment=mix(pigment,pigment*vec3(.85,.86,.91),.48*(1.-smoothstep(.018,.095,tide)));
    float foot=1.-smoothstep(.02,.76,min(abs(P.y-3.4),abs(P.y-1.88)));
    pigment=mix(pigment,vec3(.43,.49,.49),.30*foot*wash2*(1.-max(0.,geom.y)));
    if(stone){
      vec2 grid=uv*vec2(.79,1.95);grid.x+=.50*mod(floor(grid.y),2.);
      float edge=max(joint(grid.x,.019),joint(grid.y,.017));
      pigment*=1.-edge*.18+.075*(hash21(floor(grid))-.5);
      relief=.012*(wash1-.5)-edge*.005;
    }else relief=.0046*(wash1-.5)+.0013*(fine-.5);
  }else if(kind(6.)){
    float fib=noise2(objectPoint.xz*vec2(119.,178.))-.5;
    float span=max(.025,(objectPoint.z+1.24)*.53),fold=abs(objectPoint.x)/span;
    pigment*=1.+.035*fib-.073*exp(-abs(fold-.153)*25.);rough=.78;
  }else if(kind(8.)||kind(27.)||kind(28.)){
    pigment*=.976+.075*noise2(P.xz*11.+P.y*3.4);
    rough=kind(28.)?.66:.35;
  }else if(kind(19.)||kind(20.)){
    float ravine=wash(P.xz*vec2(.13,.22)+P.y*.025);
    pigment=mix(pigment,vec3(.35,.51,.57),.16+.25*(1.-ravine));
    pigment*=.86+.29*ravine;
  }else if(kind(25.)||kind(31.)){
    float weave=noise2(P.xy*180.)*(1.-smoothstep(.16,1.,fwidth(P.y*180.)));
    pigment*=.974+.045*weave;
    if(kind(31.)){
      vec2 q=vec2(objectPoint.x*12.,objectPoint.y*11.);
      float stalk=1.-smoothstep(.028,.074,abs(q.x-.16*sin(q.y*1.87)));
      vec2 leaf=vec2(q.x-.12*sin(q.y*1.87),fract(q.y*.65)-.47);
      leaf.y+=leaf.x*.70;
      float petal=1.-smoothstep(.80,1.,length(leaf/vec2(.20,.064)));
      pigment=mix(pigment,vec3(.39,.55,.59),.78*max(stalk,petal)*smoothstep(.17,.27,-objectPoint.y));
    }
  }
  n=reliefNormal(geom,relief);
  float nl=max(0.,dot(n,sunDir)),vis=shadowAt(P,geom);
  float ambient=1.;
  if(P.z>-13.&&P.z<101.)ambient=.63*openness(ambientDepth,ambientMatrix,P)+.37*openness(sideDepth,sideMatrix,P);
  float bounce=.5+.5*n.y,side=.5+.5*dot(n,normalize(vec3(-.77,.16,-.62)));
  float sky=clamp(.38+.37*bounce+.23*side,0.,1.);
  vec3 rainFactor=mix(vec3(.49,.55,.65),vec3(.86,.92,.99),sky);
  vec3 rainy=pigment*rainFactor*mix(vec3(.55,.64,.78),vec3(.92,.97,1.02),ambient)+vec3(.003,.016,.030);
  rainy+=vec3(.096,.071,.046)*nl*(.12+.88*vis)*(.6+.4*ambient);
  vec3 shade=pigment*mix(vec3(.54,.60,.75),vec3(.79,.85,.95),sky)+vec3(.011,.019,.035);
  vec3 lit=pigment*vec3(1.045,1.017,.965)+vec3(.042,.031,.014);
  float facing=smoothstep(-.12,.74,dot(n,sunDir));
  vec3 sunny=mix(shade,lit,vis*(.11+.89*facing))*mix(vec3(.79,.85,.91),vec3(1.),ambient);
  vec3 col=mix(rainy,sunny,clear);
  if(kind(24.)){
    float k=wash(wall*vec2(2.1,3.1)),height=P.y-3.4;
    vec2 inside=wall+vec2(dot(view.xz,abs(geom.x)>.58?vec2(0,1):vec2(1,0)),view.y)*.53;
    float curtain=wash(inside*vec2(3.16,.68))+.14*sin(inside.x*11.);
    float bottleTop=.22+.25*noise2(floor(inside.x*6.)+vec2(3.2));
    float bottles=1.-smoothstep(bottleTop-.021,bottleTop+.021,height*.30-.10);
    float shelf=joint(inside.y*1.34,.027);
    vec3 litWindow=mix(vec3(.585,.388,.332),vec3(1.,.826,.60),smoothstep(.17,.71,curtain+.11*k));
    litWindow*=1.-.34*max(shelf,bottles*.72);
    col=mix(col,litWindow,.82-.26*clear);
  }
  if(kind(11.)){
    vec3 R=reflect(-view,n);
    float rim=pow(1.-abs(dot(n,view)),2.8);
    vec2 pane=wall+vec2(dot(view.xz,abs(geom.x)>.58?vec2(0,1):vec2(1,0)),view.y)*.48;
    float drape=wash(pane*vec2(5.5,.69))+.10*sin(pane.x*14.+.26*pane.y);
    float oppositeRoof=.095+.23*noise2(vec2(floor((wall.x+R.x*2.5+R.z*2.)*.28),.49));
    vec3 glass=mix(vec3(.209,.304,.371),airColour(R),smoothstep(oppositeRoof-.09,oppositeRoof+.05,R.y));
    glass=mix(glass,mix(vec3(.30,.34,.39),vec3(.61,.56,.495),smoothstep(.27,.66,drape)),.33);
    col=mix(col,glass,.48+.36*rim);
  }
  if(street && mirrorPass<.5){
    vec3 R=reflect(-view,n),env=airColour(R);
    float grazing=pow(1.-max(0.,dot(view,n)),2.35);
    if(hasReflection>.5&&mirrorHeight>3.){
      vec4 seen=mirrorColour(P,vec2(n.x,-n.z)*(.013+.013*wet));
      env=mix(env,seen.rgb,seen.a);
    }
    col*=1.-.095*wet;
    #ifdef KAISEI_42
    // A thin layer of water darkens the stone below it. Uneven coverage
    // leaves dry crowns, while the broad reflected window keeps its shape.
    float film=smoothstep(.16,.85,wet);
    col*=mix(vec3(.93,.96,.99),vec3(.69,.76,.83),film);
    vec3 reflected=mix(env,env*vec3(.99,1.01,1.035),shower);
    col=mix(col,reflected,film*(.21+.71*grazing));
    float lip=wetLine*film*(.36+.64*grazing);
    col+=vec3(.094,.123,.132)*lip;
    #else
    col=mix(col,env,wet*(.25+.64*grazing));
    col+=vec3(.15,.18,.20)*wetLine*wet;
    #endif
#ifdef KAISEI_40
    col+=mix(vec3(.27,.33,.36),vec3(.46,.36,.27),smoothstep(.3,.65,env.r))*musicRing*(.45+.55*wet);
#endif
  }
  if(kind(6.))col=mix(col,col*vec3(1.055,1.035,1.)+.085,.46+.48*clear);
  if(kind(28.))col=mix(col,pigment*vec3(1.015,.99,1.03),.23);
  if(kind(27.)||kind(28.)||kind(8.)){
    float drop=pow(max(0.,dot(n,normalize(vec3(-.28,.85,.41)+view))),24.);
    col+=vec3(.10,.16,.16)*drop*(1.-.54*clear);
  }
  if(P.z>5.&&P.z<26.&&P.y<planeAt.y){
    vec2 q=P.xz-planeAt.xz+sunDir.xz*(planeAt.y-P.y)/sunDir.y;
    col*=1.-.27*exp(-2.1*dot(q*vec2(1.13,.84),q*vec2(1.13,.84)))*exp(-.82*(planeAt.y-P.y));
  }
  float distanceToEye=length(P-eye);
  #ifdef KAISEI_42
  if(stone||kind(13.)||kind(21.)||kind(23.))
    col=displayRGB(limewash(linearRGB(col),P,n,vis,clear));
  if(wood)col*=mix(vec3(.88,.90,.94),vec3(1.025,1.008,.975),ambient);
  if(kind(27.)||kind(28.)||kind(8.)){
    float back=max(0.,-dot(n,sunDir))*(.34+.66*ambient);
    col+=pigment*vec3(.067,.093,.061)*back;
  }
  #endif
  float haze=1.-exp(-distanceToEye*mix(.0055,.0037,clear));
  vec3 hazeCol=mix(vec3(.63,.72,.77),vec3(.70,.85,.89),clear);
  col=mix(col,hazeCol,haze*.76);
  gl_FragColor=vec4(linearRGB(col),1.);
}
