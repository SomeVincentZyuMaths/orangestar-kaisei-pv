uniform float clockTime, day, night, shower, mirrorPass;
uniform vec3 sunDir, eye;
#ifdef KAISEI_TOWN
uniform float walking, motionTime;
#endif
uniform mat4 sunMatrix;
uniform sampler2D shadowDepth;
#ifdef KAISEI_38
uniform float terraceView,mirrorHeight,waterView;
#endif

vec3 linearRGB(vec3 s) {
  s = max(s,0.);
  return mix(s/12.92, pow((s+.055)/1.055,vec3(2.4)), step(vec3(.04045),s));
}
vec3 displayRGB(vec3 x) {
  x = max(x,0.);
  return mix(12.92*x,1.055*pow(x,vec3(1./2.4))-.055,step(vec3(.0031308),x));
}
float luma(vec3 c) { return dot(c,vec3(.2126,.7152,.0722)); }

// The four vocal onsets are 100.190 / 100.492 / 100.813 / 101.174 seconds.
float release() {
  #ifdef KAISEI_TOWN
  if(walking>.5)return day;
  #endif
  return smoothstep(101.153,101.195,clockTime);
}
float clearing() { return mix(.16*day,1.,release())*(1.-.91*night); }
float wetness() {
  #ifdef KAISEI_TOWN
  if(walking>.5)return .93*shower;
  #endif
  return max(.80*shower, .97*(1.-smoothstep(102.,142.,clockTime)));
}
float directAt(vec3 p) {
#ifdef KAISEI_TOWN
  if(walking>.5)return day*(1.-.90*night);
#endif
#ifdef KAISEI_38
  if(terraceView>.5){
    // A first sliver travels inland from the rail before the final syllable.
    float breath=.26*smoothstep(100.15,100.47,clockTime)+.34*smoothstep(100.48,100.79,clockTime)+.4*smoothstep(100.81,101.17,clockTime);
    float front=mix(20.,32.7,breath);
    float pool=1.-smoothstep(front-.9,front+1.2,p.z+.23*(p.x+54.));
    return mix(.035+.51*pool*breath,1.,release())*(1.-.94*night);
  }
#endif
  float expand = .55*smoothstep(100.45,100.81,clockTime)+.45*smoothstep(100.80,101.16,clockTime);
  float head = mix(16.,-16.,expand);
  float axis = p.x+.14*(p.z-16.)+.65;
  float width = mix(.7,6.3,expand);
  float stripe = (1.-smoothstep(width,width+1.5,abs(axis))) *
                 smoothstep(head-1.4,head+.8,p.z)*(1.-smoothstep(17.,20.,p.z));
  float pool = stripe*(1.-smoothstep(4.4,7.,p.y))*smoothstep(100.16,100.24,clockTime);
  return mix(max(.11*day,.96*pool),1.,release())*(1.-.96*night);
}
float shelter(vec3 p) {
  return (1.-smoothstep(17.5,19.2,abs(p.x)))*smoothstep(18.1,21.7,p.z)*
         (1.-smoothstep(28.2,32.2,p.z))*(1.-smoothstep(9.85,10.63,p.y));
}
float shadowTap(vec3 q, vec2 offset, float bias) {
  return step(q.z-bias,texture2D(shadowDepth,q.xy+offset).r);
}
float shadowAt(vec3 p,vec3 n) {
  vec3 q=(sunMatrix*vec4(p,1.)).xyz*.5+.5;
  if(min(min(q.x,q.y),min(1.-q.x,1.-q.y))<=.001||q.z>=1.) return 1.;
  float bias=.00046+.00078*(1.-max(0.,dot(n,sunDir)));
  vec3 ds=dFdx(q),dt=dFdy(q);
  float det=ds.x*dt.y-ds.y*dt.x;
  if(abs(det)>1.e-15){
    vec2 slope=vec2(ds.z*dt.y-dt.z*ds.y,ds.x*dt.z-dt.x*ds.z)/det;
    bias+=min(.006,.00064*(abs(slope.x)+abs(slope.y)));
  }
  vec2 delta=vec2(.00049,0.);
  return .25*shadowTap(q,vec2(0),bias)+.1875*(shadowTap(q,delta,bias)+
    shadowTap(q,-delta,bias)+shadowTap(q,delta.yx,bias)+shadowTap(q,-delta.yx,bias));
}

vec3 sunColour() {
#ifdef KAISEI_33
  return vec3(1.,.80,.54);
#elif BACKLIGHT
  return vec3(1.,.745,.45);
#else
  return vec3(1.,.948,.84);
#endif
}
vec3 skyBase(vec3 dir) {
  float h=clamp(dir.y,0.,1.);
  float high=smoothstep(.02,.74,h), low=smoothstep(0.,.28,h);
  float facing=max(0.,dot(dir,sunDir));
#if CEL
  vec3 clear=mix(vec3(.88,.967,.91),vec3(.26,.82,.89),low);
  clear=mix(clear,vec3(.075,.54,.82),high);
  vec3 rain=mix(vec3(.74,.84,.88),vec3(.34,.52,.66),smoothstep(0.,.55,h));
#else
  vec3 clear=mix(vec3(.83,.91,.94),vec3(.40,.70,.86),low);
  clear=mix(clear,vec3(.17,.44,.70),high);
  vec3 rain=mix(vec3(.73,.80,.81),vec3(.39,.51,.62),smoothstep(0.,.72,h));
#endif
#if BACKLIGHT
  clear=mix(clear,vec3(.99,.82,.65),(.20+.63*pow(facing,6.))*exp(-2.9*h));
  rain=mix(rain,vec3(.72,.69,.69),.30*pow(facing,5.));
#endif
#ifdef KAISEI_33
  // The warm band stays close to the low sun. Turning away across the bay
  // reveals the turquoise daylight and pale blue horizon of the original PV.
  float blueSide=.35+.65*(1.-pow(facing,9.));
  clear=mix(clear,mix(vec3(.78,.923,.95),vec3(.095,.675,.805),smoothstep(.015,.49,h)),
            blueSide*(.39+.23*smoothstep(.05,.42,h)));
  rain=mix(rain,vec3(.43,.57,.63),.16*smoothstep(.0,.50,h));
#endif
  vec3 base=mix(linearRGB(rain),linearRGB(clear),clearing());
#ifdef KAISEI_38
  if(terraceView>.5){
    vec3 lagoon=mix(vec3(.93,.971,.964),vec3(.25,.861,.918),smoothstep(-.012,.24,h));
    lagoon=mix(lagoon,vec3(.058,.508,.798),smoothstep(.14,.52,h));
    lagoon=mix(lagoon,vec3(.97,.91,.75),.48*pow(facing,15.));
    base=mix(base,linearRGB(lagoon),.86*clearing());
  }
  if(waterView>.5){
    vec3 bay=mix(vec3(.78,.88,.89),vec3(.25,.71,.83),smoothstep(-.015,.29,h));
    bay=mix(bay,vec3(.096,.48,.71),smoothstep(.22,.79,h));
    bay=mix(bay,vec3(.99,.84,.66),.57*pow(facing,14.));
    base=mix(base,linearRGB(bay),.54);
  }
#endif
  vec3 dusk=linearRGB(mix(vec3(.80,.69,.72),vec3(.24,.28,.46),smoothstep(.0,.48,h)));
  return mix(base,dusk,night*.91);
}

// Soft visibility through the 2.88 m portals. Feathering their projection in
// world space keeps shaft edges continuous during the fast move under the roof.
#if BACKLIGHT
float portalBeam(vec3 p,float z) {
  float t=(z-p.z)/sunDir.z;
  if(t<=0.)return 1.;
  vec3 hit=p+t*sunDir;
  float x=abs(mod(hit.x+3.70,7.40)-3.70);
  float arch=length(vec2(x,max(0.,hit.y-6.58)));
  float opening=1.-smoothstep(2.57,3.15,arch);
  float wall=(1.-smoothstep(10.13,10.63,hit.y))*(1.-smoothstep(18.,18.72,abs(hit.x)));
  return mix(1.,opening,wall);
}
#endif
vec3 arcadeMist(vec3 colour,vec3 dir,float surfaceDistance) {
#if BACKLIGHT
  if(mirrorPass>.5 || eye.z<4. || eye.z>41.)return colour;
  vec3 safeDir=mix(vec3(-1.),vec3(1.),step(vec3(0),dir))*max(abs(dir),vec3(.0001));
  vec3 a=(vec3(-18.6,3.38,13.6)-eye)/safeDir, b=(vec3(18.6,10.42,31.1)-eye)/safeDir;
  vec3 lo=min(a,b), hi=max(a,b);
  float nearT=max(0.,max(lo.x,max(lo.y,lo.z))), farT=min(surfaceDistance,min(hi.x,min(hi.y,hi.z)));
  float len=farT-nearT;
  if(len<=.005)return colour;
  float stepSize=len/20., sum=0.;
  for(int i=0;i<20;i++){
    vec3 point=eye+dir*(nearT+(float(i)+.5)*stepSize);
    float visible=portalBeam(point,20.)*portalBeam(point,29.7);
    vec3 roofHit=point+sunDir*((10.32-point.y)/sunDir.y);
    float roofCover=smoothstep(18.8,20.0,roofHit.z)*(1.-smoothstep(29.6,31.0,roofHit.z))*(1.-smoothstep(17.8,19.1,abs(roofHit.x)));
    visible*=1.-roofCover;
    float depthFade=smoothstep(13.6,18.3,point.z)*(1.-smoothstep(28.7,31.1,point.z));
    sum+=visible*depthFade*(.72+.28*noise2(point.xz*.25+point.y*.13));
  }
  float alignment=.28+.72*pow(max(0.,dot(sunDir,dir)),3.);
  float punch=.08+.47*smoothstep(99.8,100.81,clockTime)+.45*release();
  float fog=(1.-exp(-sum*stepSize*.061))*alignment*punch*(1.-night);
  colour=mix(colour,vec3(.96,.67,.39),fog*.89);
#endif
  return colour;
}
