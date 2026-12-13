// The dim bay is viewed from under cover. A thin break below the storm lights
// the far water while the nearest ironwork is lit by the hanging lantern.
float cloudGap(float az){
  float drift=.084+.068*smoothstep(46.8,56.15,clockTime);
  float d=az-drift;
  return exp(-15.*d*d);
}

vec3 rainHorizon(vec3 colour,vec3 ray){
  float az=atan(ray.x,-ray.z)-.22;
  float h=ray.y, gap=cloudGap(az);
  vec2 skyUV=vec2(az,h);
  float wind=clockTime-46.8;
  float cloud=wash(skyUV*vec2(3.1,9.2)+vec2(-.013*wind,3.15));
  float mist=wash(skyUV*vec2(11.3,29.)+vec2(-.024*wind,14.2));
  float wisps=wash(skyUV*vec2(27.,65.)+vec2(-.035*wind,7.9));
  float ceiling=h-.22*cloud-.079*mist-.052*wisps;
  float opening=1.-smoothstep(-.144,.015,ceiling);
  float dawn=gap*opening*exp(-9.*abs(h-.042));
  vec3 silver=vec3(.36,.52,.63)+vec3(.38,.12,-.05)*gap;
  vec3 grey=vec3(.023,.043,.099)+vec3(.09,.14,.182)*cloud;
  vec3 cloudbank=mix(grey,silver,opening);
  cloudbank*=.58+.48*mist+.23*wisps;
  cloudbank+=vec3(1.,.72,.35)*dawn*.64;
  vec3 sky=mix(colour*vec3(.30,.45,.64),cloudbank,.88);

  // Two distant ridges in rain. Use bearing so they also match the reflected sky.
  for(int i=0;i<2;i++){
    float layer=float(i);
    float edge=abs(az-.087+.11*layer);
    float relief=.06*noise2(vec2(az*9.,5.+layer))+.021*wash(vec2(az*36.,layer));
    float ridge=(.03+relief+.004*noise2(vec2(az*260.,layer)))*smoothstep(.05,.57,edge)-.004-.016*layer;
    vec3 land=mix(vec3(.15,.276,.344),vec3(.058,.15,.20),layer);
    land+=vec3(.28,.21,.13)*gap+.094*(1.-smoothstep(0.,.026,h));
    sky=mix(sky,land,(.61+.22*layer)*(1.-smoothstep(ridge-.002,ridge+.002,h)));
  }
  float distanceFog=exp(64.*min(0.,h));
  vec2 waves=vec2(az*51.,h*285.);
  float chop=wash(waves+vec2(.13*wind,1.01*wind));
  float chop2=noise2(waves*vec2(2.7,1.85)+vec2(-.27*wind,1.37*wind));
  float sparkle=smoothstep(.56,.84,.52*chop+.48*chop2);
  vec3 sea=mix(colour*vec3(.44,.69,.79),vec3(.028,.136,.181),.47);
  sea*=.68+.58*chop+.11*chop2;
  sea+=vec3(.66,.53,.34)*pow(gap,3.)*(.16+sparkle*.58)*exp(min(0.,h)*9.);
  sea=mix(sea,vec3(.24,.40,.49)+vec3(.42,.27,.09)*gap,.75*distanceFog);
  return mix(sea,sky,smoothstep(-.0013,.0013,h));
}

vec3 rainSurface(vec3 colour,vec3 p,vec3 n,vec3 v,vec3 ink,float kind,float visibility){
  vec3 lamp=vec3(-1.98,2.19,2.40);
  vec3 delta=lamp-p;
  float lampFalloff=1./(.13+dot(delta,delta));
  float rim=pow(1.-clamp(abs(dot(v,n)),0.,1.),3.);
  vec3 honey=vec3(1.,.485,.154);
  if(abs(kind-47.)<.3){
    float glass=.68+.32*wash(p.xy*26.);
    float height=exp(-58.*delta.y*delta.y-50.*delta.x*delta.x);
    float falloff=pow(max(0.,dot(n,v)),1.8);
    return glass*(vec3(.64,.19,.031)*(.45+.55*falloff)+vec3(2.10,1.52,.72)*height)+vec3(.26,.30,.34)*rim;
  }
  float upward=clamp(.5+.5*n.y,0.,1.);
  float rake=max(0.,dot(n,normalize(vec3(-.47,.57,-.69))));
  float side=smoothstep(-.42,.92,n.x*.72+n.z*.52);
  float edge=smoothstep(.32,.98,upward);
  float stone=wash(vec2(p.x+p.z*.5,p.y)*vec2(1.94,1.16));
  float rain=wash(vec2(11.4*(p.x+p.z*.83),p.y*.83)+stone);
  vec3 pigment=linearRGB(ink);
  vec3 light=colour*mix(vec3(.31,.45,.69),vec3(.76,.91,1.07),upward);
  light*=.39+.32*side+.22*stone;
  light+=pigment*(vec3(.37,.29,.21)*rake+.047*upward)*(.28+.72*visibility);
  light+=vec3(.12,.19,.22)*edge*rim*(.33+.67*rain);
  light*=.85+.14*stone+.16*rain;
  if(abs(kind-11.)<.4 || (length(p.xz-vec2(7.78,-11.5))<1.50 && p.y>.48 && p.y<1.36 && ink.b>ink.r+.06)){
    float glow=smoothstep(.26,.88,noise2(floor(p.xz*2.35)));
    light+=honey*(.057+.60*glow)*(.42+.58*rain);
  }
  if(abs(kind-46.)<.35){
    light=pigment*(.095+.17*edge)+vec3(.18,.24,.29)*rim*edge;
    light+=honey*(.064+.28*rim)*max(0.,dot(n,normalize(delta)));
  }
  if(abs(kind-8.)<.4 || abs(kind-45.)<.4){
    light+=pigment*(vec3(.31,.52,.22)*rim+.064)+vec3(.086,.19,.21)*pow(rim,2.)*rain;
  }
  light+=honey*lampFalloff*min(vec3(.41),pigment+.018)*(.067+.33*max(0.,dot(n,normalize(delta))));
  float fog=1.-exp(-max(0.,-p.z-5.)*.018);
  float leak=cloudGap(atan(p.x-.23,5.9-p.z));
  vec3 air=vec3(.144,.267,.363)+leak*vec3(.36,.236,.086);
  return mix(light,air,fog*.64);
}

vec3 rainLens(vec3 col,sampler2D source,vec2 uv,vec2 ratio,float depth){
  // Small highlight spread and a broad, low-energy halo through humid air.
  vec3 bloom=vec3(0.),focus=col;
  float radius=.00054+.00148*(1.-smoothstep(3.3,4.44,depth))+.00048*smoothstep(9.,26.,depth);
  for(int i=0;i<20;i++){
    float f=(float(i)+.5)/20.,a=float(i)*2.39996;
    vec2 jitter=vec2(cos(a),sin(a))*(.002+.062*f*f)/ratio;
    vec3 sampleColor=texture2D(source,clamp(uv+jitter,.001,.999)).rgb;
    bloom+=max(vec3(0.),sampleColor-.66)*(.93-.48*f);
    focus+=texture2D(source,clamp(uv+vec2(cos(a),sin(a))*sqrt(f)*radius/ratio,.001,.999)).rgb;
  }
  vec2 r=(uv-.5)*vec2(1.11,.91);
  float vignette=1.-.63*dot(r,r);
  return max(vec3(0.),(mix(col,focus/21.,.83)+.035*bloom)*vignette-vec3(.006,.005,.003));
}
