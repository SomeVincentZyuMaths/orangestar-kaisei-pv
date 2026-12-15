uniform vec3 planeAt;
#ifdef KAISEI_42
uniform mat4 sheetInverse;
#endif
uniform sampler2D reflectionMap;
uniform mat4 reflectionVP;
uniform float hasReflection;
varying vec3 P, N, ink, objectPoint;
varying float materialKind;
#include <weather_noise>
#include <harbour_light>
#include <ensemble_world>
#ifdef KAISEI_37
uniform vec3 overlookCentre;
// Pale limestone tesserae and weathered shell scrolls laid into the terrace.
vec3 mosaic(vec2 p){
  vec2 q=p*1.94+.095*vec2(wash(p*2.3),wash(p*2.7+2.18));
  vec2 cell=floor(q),f=fract(q);
  float closest=8.,next=8.,seed=0.;
  for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
    vec2 k=vec2(float(i),float(j)),id=cell+k;
    vec2 delta=k+.19+.62*vec2(hash21(id),hash21(id+7.3))-f;
    float d=dot(delta,delta);
    if(d<closest){next=closest;closest=d;seed=hash21(id+5.7);}else next=min(next,d);
  }
  float joint=1.-smoothstep(.011,.051+fwidth(q.x)*.64,sqrt(next)-sqrt(closest));
  vec3 tile=mix(vec3(.83,.84,.78),vec3(.98,.93,.84),.29+.65*seed);
  tile=mix(tile,vec3(.48,.57,.56),joint*.65);
  vec2 v=p-vec2(-.04,.15);float r=length(v),a=atan(v.y,v.x);
  float border=min(abs(r-2.63),abs(r-2.51));
  float petals=abs(r-(2.15+.21*cos(8.*a)+.05*cos(16.*a)));
  float shell=abs(r-(.89+.18*cos(6.*a)));
  vec2 spiral=mat2(cos(.30),sin(.30),-sin(.30),cos(.30))*v;
  float fan=length(spiral-vec2(.16,-.04))-(.18+.53*(atan(spiral.y,spiral.x)+3.14159)/6.28318);
  float sector=mod(a+.39270,.78540)-.39270;
  vec2 coil=vec2(r*cos(sector)-1.54,r*sin(sector)-.13);
  float scroll=abs(length(coil)-(.062+.245*(atan(coil.y,coil.x)+3.14159)/6.28318));
  float fillet=min(min(border,petals),min(scroll,min(shell,abs(fan))));
  float wear=.27+.57*smoothstep(.23,.73,wash(p*6.2)+.22*(seed-.5));
  float line=(1.-smoothstep(.020,.047+fwidth(r),fillet))*wear;
  return mix(tile,mix(vec3(.58,.39,.45),vec3(.55,.66,.63),.62*smoothstep(1.95,2.57,r)),line);
}
#endif
#ifdef KAISEI_34
uniform sampler2D materialSamples, elevations;
vec3 grainPatch(vec2 uv,vec2 cell) {
  vec2 triangle=1.-abs(mod(uv,2.)-1.);
  return texture2D(materialSamples,cell*.5+.006+triangle*.488).rgb;
}
#endif

float lineAtJoint(float phase) {
  float width=max(.001,fwidth(phase));
  float edge=abs(fract(phase+.5)-.5);
  return (1.-smoothstep(.007,.018+width*.6,edge))*(1.-smoothstep(.12,.48,width));
}
float band(float value,float cut) {
  float edge=clamp(fwidth(value),.006,.045);
  return smoothstep(cut-edge,cut+edge,value);
}
vec3 bumpFromHeight(vec3 normal,float height) {
  vec3 dx=dFdx(P),dy=dFdy(P),across=cross(dy,normal),along=cross(normal,dx);
  float det=dot(dx,across);
  vec3 bent=abs(det)*normal-sign(det)*(dFdx(height)*across+dFdy(height)*along);
  return dot(bent,bent)>1.e-17?normalize(bent):normal;
}
#ifdef KAISEI_38
#include <terrace_materials>
#include <coast_materials>
#endif
vec3 floorReflection(vec3 n,vec3 view,float film) {
  vec3 reflected=reflect(-view,n);
  vec3 colour=skyBase(reflected);
  #ifdef KAISEI_38
  float floorY=mirrorHeight;
  #else
  float floorY=3.4;
  #endif
  if(hasReflection>.5 && abs(P.y-floorY)<.045 && mirrorPass<.5) {
    vec4 clip=reflectionVP*vec4(P,1.);
    vec2 uv=clip.xy/max(.001,clip.w)*.5+.5;
    float border=min(min(uv.x,uv.y),min(1.-uv.x,1.-uv.y));
    float valid=step(.001,clip.w)*smoothstep(.004,.035,border);
    vec2 drift=vec2(n.x,-n.z)*(.009+.014*film);
    colour=mix(colour,texture2D(reflectionMap,clamp(uv+drift,.002,.998)).rgb,valid);
  }
  return colour;
}

// Rough nonmetal surfaces with a wet film on stone. Specular and diffuse are
// evaluated before the final display transform, including planar reflections.
vec3 daylightBRDF(vec3 base,vec3 n,vec3 view,float rough,float sun) {
  float nl=max(0.,dot(n,sunDir)),nv=max(.025,dot(n,view));
  vec3 halfv=normalize(sunDir+view);
  float nh=max(0.,dot(n,halfv)),vh=max(0.,dot(view,halfv));
  float a2=pow(rough,4.), d=nh*nh*(a2-1.)+1.;
  float distribution=a2/max(.00008,3.14159*d*d);
  float k=(rough+1.)*(rough+1.)*.125;
  float visibility=.25/max(.006,(nv*(1.-k)+k)*(nl*(1.-k)+k));
  float fresnel=.036+.964*pow(1.-vh,5.);
  return (base*(1.-fresnel)+vec3(distribution*visibility*fresnel))*sunColour()*nl*sun;
}
void main(){
  #ifdef KAISEI_38
  if(mirrorPass>.5 && P.y<mirrorHeight+.025)discard;
  #else
  if(mirrorPass>.5 && P.y<3.425)discard;
  #endif
  if(P.y<-.012)discard;
  vec3 geom=normalize(N),n=geom,view=normalize(eye-P),base=ink;
  float roof=shelter(P), clear=clearing(), light=directAt(P);
  bool stone=abs(materialKind-2.)<.4 && geom.y>.72;
#ifdef KAISEI_34
  bool street=abs(materialKind-15.)<.4 && geom.y>.72;
  stone=stone||street;
#endif
  bool tile=abs(materialKind-3.)<.4;
  bool timber=abs(materialKind-4.)<.4;
  bool paper=abs(materialKind-6.)<.4;
  bool leaves=abs(materialKind-8.)<.4;
  bool glass=abs(materialKind-11.)<.4, beach=abs(materialKind-12.)<.4;
  vec2 wallUV=vec2(P.x+P.z*.71,P.y+.26*P.z);
  float mineral=wash(wallUV*1.05), porous=noise2(wallUV*17.);
  float film=0., rough=.77, relief=.004*(mineral-.5);
  #ifdef KAISEI_TOWN
  if(abs(materialKind-15.)<.35 && geom.y>.7){
    stone=true;
    base*=.81+.34*wash(P.xz*4.);
  }
  if(abs(materialKind-14.)<.35){
    vec2 grain=vec2(P.x+P.z,P.y)*vec2(39.,2.1);
    float stripe=wash(grain+2.*wash(grain*.15));
    base*=.75+.51*stripe;
    relief+=.005*(stripe-.5);
  }
  #endif
  #ifdef KAISEI_37
  if(abs(materialKind-33.)<.4){
    #ifdef KAISEI_38
    if(terraceView<.5)
    #endif
    base=mosaic(P.xz-overlookCentre.xz);
    relief=.006*(wash(P.xz*3.6)-.5);rough=.67;
  }
  #endif
  if(stone){
    vec2 grid=vec2(P.x*.75+P.z*.09,P.z*1.36-P.x*.12);
    grid.x+=.50*mod(floor(grid.y),2.);
    float joint=max(lineAtJoint(grid.x),lineAtJoint(grid.y));
    float slab=hash21(floor(grid)), grain=wash(P.xz*3.4);
    float basin=wash(P.xz*vec2(.48,.24)+vec2(.8,3.7));
    float longPool=1.-smoothstep(.46,1.22,length((P.xz-vec2(.9,14.7))*vec2(.36,.19)));
    film=wetness()*max(smoothstep(.39,.64,basin),.9*longPool)*(1.-.48*joint);
    vec2 cell=P.xz*1.12,ringXY=fract(cell)-.5;
    ringXY-=(vec2(hash21(floor(cell)),hash21(floor(cell)+5.2))-.5)*.48;
    #ifdef KAISEI_TOWN
    float age=fract(motionTime*.75+hash21(floor(cell)+18.));
    #else
    float age=fract(clockTime*.75+hash21(floor(cell)+18.));
    #endif
    float r=length(ringXY), ripple=exp(-95.*abs(r-age*.45))*(1.-age)*shower;
    base*=1.+(slab-.5)*.115+(grain-.5)*.068;
    base=mix(base,vec3(.42,.46,.46),joint*.31);
    relief=.009*(grain-.5)-.005*joint+.008*ripple;
    rough=mix(.82,.135,film);
  }else if(tile){
    vec2 uv=vec2(P.x*3.64,P.z*2.8+P.y*.24);
    float ridge=cos(uv.x*6.283+.1*sin(uv.y));
    float detail=1.-smoothstep(.16,.49,fwidth(uv.x));
    float seam=lineAtJoint(uv.y);
    relief=.025*ridge*detail-.012*seam;
    base*=1.+(.067*ridge+.062*(noise2(floor(uv))-.5))*detail-.12*seam;
    rough=.58;
  }else if(timber){
    float fibre=wash(vec2(P.x*1.6,P.z*19.+.45*sin(P.x*2.)));
    relief=.008*(fibre-.5);
    base*=.98+.16*(fibre-.5);
    rough=.67;
  }else if(paper){
    float span=max(.055,(objectPoint.z+1.19)*.54);
    float fold=abs(objectPoint.x)/span;
    float crease=exp(-abs(fold-.153)*20.);
    vec2 grainUV=vec2(objectPoint.x*156.+objectPoint.z*8.,objectPoint.z*79.);
    float fiber=(noise2(grainUV)-.5)*(1.-smoothstep(.4,1.2,fwidth(grainUV.x)));
    float tooth=wash(objectPoint.xz*vec2(22.,11.))-.5;
    base*=1.+.042*fiber+.043*tooth-.115*crease;
    rough=.68;relief=.005*crease+.00032*fiber;
  }else if(leaves){
    rough=.44;
  }else if(glass){
    rough=.105;
  }else if(beach){
    float tide=1.-smoothstep(.015,.43+.075*sin(P.x*.8+clockTime*.55),P.y);
    float sand=wash(P.xz*2.17);
    base*=1.-.31*tide+.11*(sand-.5);
    rough=mix(.9,.27,tide);
  }else{
    base*=1.+.071*(mineral-.5)+.026*(porous-.5);
    relief+=.0009*(porous-.5);
  }

#ifdef KAISEI_34
  vec2 side=vec2(abs(geom.x)>.55?P.z:P.x,P.y);
  if(materialKind>12.5 && materialKind<14.5){
    bool cedar=materialKind>13.5;
    vec3 sampleMat=grainPatch(side*(cedar?vec2(.64,.31):vec2(.36,.40)),vec2(cedar?0.:1.,1.));
    float grit=dot(sampleMat,vec3(.23,.66,.11));
    float salt=wash(side*vec2(1.2,.65)+vec2(.12,2.4));
    base*=cedar?.60+.90*grit:.71+.43*grit;
    base=mix(base,vec3(.39,.45,.40),.43*(1.-smoothstep(.1,.99,P.y-3.4))*(.36+.64*salt));
    relief+=.008*(grit-.45);
  }
  if(street){
    vec3 gravel=grainPatch(P.xz*vec2(.34,.26),vec2(0.,0.));
    base=ink*(.70+.75*dot(gravel,vec3(.23,.66,.11)));
    film=wetness()*(.32+.67*smoothstep(.31,.66,wash(P.xz*vec2(.58,.22))));
    rough=mix(.79,.12,film);
  }
  if(abs(materialKind-16.)<.45){
    vec2 faceUV=geom.y>.65?P.xz:side;
    float grit=dot(grainPatch(faceUV*.49,vec2(1.,0.)),vec3(.24,.63,.13));
    base*=.69+.57*grit;
    base=mix(base,base*vec3(.41,.56,.51),.75*(1.-smoothstep(.12,.78,P.y)));
    relief+=.019*(grit-.45);
  }
  if(abs(materialKind-19.)<.45)base*=.84+.36*wash(P.xz*.27);
  if(abs(materialKind-21.)<.45){
    float salt=wash(P.xz*.99+P.y*vec2(.03,.5))-.5;
    base*=1.+.11*salt+.031*(noise2(P.xy*38.)-.5);
    rough=.64;
  }
  if(materialKind>21.5&&materialKind<23.5){
    bool cedar=materialKind<22.5;
    float centre=cedar?17.55:(P.x<0.?8.5:7.9);
    float height=cedar||P.x>0.?4.05:4.62;
    vec2 uv=clamp(vec2(.5-(P.z-centre)/8.55,(P.y-3.53)/(height-.30)),.003,.997);
    vec3 painted=texture2D(elevations,vec2((uv.x+(cedar?0.:1.))*.5,uv.y)).rgb;
    base=mix(painted,vec3(dot(painted,vec3(.22,.68,.10))),.085);
    base*=cedar?1.46:1.07;
    relief+=.012*dot(painted,vec3(.22,.68,.10));
    rough=cedar?.62:.84;
  }
#endif
  #ifdef KAISEI_38
  if(terraceView>.5)porchSurface(porchPoint(P),geom,base,rough,film,relief);
  if(waterView>.5)coastSurface(geom,base,rough,relief);
  #endif
  float visibility=shadowAt(P,geom),sun=light*visibility;
  float nearBase=(1.-smoothstep(.02,.62,abs(P.y-3.4)))*(1.-smoothstep(.14,.74,geom.y));
  vec3 col;
#if CEL
  vec3 deep=base*vec3(.35,.47,.66)+vec3(.020,.041,.075);
  vec3 middle=base*vec3(.67,.77,.85)+vec3(.018,.028,.045);
  vec3 bright=base*vec3(1.12,1.07,.97)+vec3(.014,.012,.005);
#if BACKLIGHT
  deep=base*vec3(.39,.43,.58)+vec3(.038,.039,.086);
  middle*=vec3(1.04,.96,.92);
  bright=base*vec3(1.20,1.015,.79)+vec3(.055,.031,.011);
#endif
  float ambient=.54+.20*geom.y+.065*geom.x-.41*roof-.09*nearBase;
  float value=ambient+.58*sun*max(dot(geom,sunDir),0.);
  vec3 pigment=mix(deep,middle,band(value,.52));
  pigment=mix(pigment,bright,band(value,.78)*smoothstep(.08,.42,light));
  if(paper) pigment=mix(pigment,vec3(.996,.972,.861),.36*sun*band(dot(geom,sunDir),.28));
  col=linearRGB(pigment);
  if(stone && mirrorPass<.5){
    n=bumpFromHeight(geom,relief*.32);
    float grazing=pow(1.-max(.0,dot(view,n)),2.7);
    col=mix(col,floorReflection(n,view,film),film*(.095+.65*grazing));
    col+=sunColour()*.12*film*sun*band(dot(reflect(-view,n),sunDir),.90);
  }
#else
  n=bumpFromHeight(geom,relief);
  base=mix(vec3(dot(base,vec3(.22,.68,.10))),base,paper?1.:.88);
  vec3 albedo=linearRGB(base)*(1.-.32*film);
  float hemi=clamp(.53+.47*n.y,0.,1.);
  vec3 skyFill=mix(vec3(.35,.44,.55),vec3(.31,.47,.64),clear);
  vec3 bounce=mix(vec3(.20,.23,.25),vec3(.33,.29,.235),clear);
  vec3 ambient=mix(bounce,skyFill,hemi)*(1.-roof*.72)*(1.-.23*nearBase);
  ambient+=vec3(.048,.047,.040)*clear*(1.-roof);
#ifdef KAISEI_33
  #ifdef KAISEI_TOWN
  col=albedo*ambient+daylightBRDF(albedo,n,view,rough,sun*mix(2.18,1.36,walking));
  if(walking>.5 && (materialKind<.5||abs(materialKind-13.)<.4||abs(materialKind-9.)<.4)){
    vec2 side=vec2(abs(n.x)>.5?P.z:P.x,P.y);
    float salt=wash(side*vec2(1.6,.64)+wash(side*.36));
    float grit=noise2(side*32.);
    float tide=(1.-smoothstep(.04,1.25,P.y))*(.34+.66*salt);
    col*=1.+.17*(salt-.54)+.049*(grit-.5);
    col=mix(col,col*vec3(.63,.74,.75),tide);
  }
  #else
  col=albedo*ambient+daylightBRDF(albedo,n,view,rough,sun*2.18);
  #endif
#else
  col=albedo*ambient+daylightBRDF(albedo,n,view,rough,sun*2.55);
#endif
  if(glass){
    vec3 ray=reflect(-view,n);
    float grazing=pow(1.-max(0.,dot(n,view)),3.);
    vec3 panorama=mix(vec3(.047,.071,.077),skyBase(ray),smoothstep(-.13,.19,ray.y));
    col=mix(col*.46,panorama,.29+.54*grazing);
    col+=sunColour()*2.2*pow(max(0.,dot(ray,sunDir)),280.)*light;
  }
  if(paper) col+=albedo*sunColour()*.13*light*max(0.,-dot(n,sunDir));
#ifdef KAISEI_33
  if(paper){
    float through=max(0.,dot(view,-sunDir)*.5+.5);
    col+=albedo*vec3(.19,.19,.165)*(.33+.67*through)*(.68+.32*clear);
  }
  if(!paper && geom.y>.78 && P.y<planeAt.y && abs(P.y-4.28)<.025) {
    float above=max(0.,planeAt.y-P.y-.15);
    vec2 under=(P.xz-planeAt.xz)*vec2(1.43,1.12);
    col*=1.-.39*exp(-3.2*dot(under,under)-4.9*above);
  }
#endif
  if(leaves) col+=albedo*vec3(.58,.76,.36)*.24*light*max(0.,-dot(n,sunDir));
  if(stone && mirrorPass<.5){
    float fresnel=.035+.92*pow(1.-max(0.,dot(n,view)),4.);
    col=mix(col,floorReflection(n,view,film),film*(.09+.90*fresnel));
  }
  #ifdef KAISEI_38
  if(terraceView>.5){
    col=porchBounce(col,albedo,n,view,porchPoint(P),sun,clear);
    if(abs(materialKind-33.)<.4 && mirrorPass<.5 && film>.002){
      float fresnel=.045+.85*pow(1.-max(0.,dot(n,view)),3.6);
      col=mix(col,floorReflection(n,view,film),film*(.19+.79*fresnel));
    }
  }
  if(waterView>.5)col=coastLight(col,albedo,n,view,sun);
  #endif
#endif
  if(geom.y>.66 && P.y<planeAt.y && !paper){
    vec2 projected=planeAt.xz-sunDir.xz*(planeAt.y-P.y)/sunDir.y;
    vec2 offset=(P.xz-projected)*vec2(1.15,1.5);
    float contact=exp(-2.2*dot(offset,offset)-.13*(planeAt.y-P.y));
    col*=1.-contact*(.12+.43*sun);
  }
  float distanceToEye=distance(P,eye);
#if defined(KAISEI_34) || defined(KAISEI_37)
  if(materialKind>18.5&&materialKind<20.5){
    float foliage=wash(P.xz*.41+P.y*.21);
    float needles=noise2(P.xz*2.65+vec2(P.y*.67,0.));
    float summer=clearing();
    vec3 woodland=mix(vec3(.21,.40,.365),vec3(.44,.57,.365),smoothstep(.24,.75,foliage*.79+needles*.21));
    if(materialKind>19.5)woodland=mix(woodland,ink,.54);
    float coast=1.-smoothstep(.52,2.2+2.4*foliage,P.y);
    vec3 granite=mix(vec3(.40,.47,.46),vec3(.68,.67,.54),smoothstep(.32,.72,foliage));
    vec3 appearance=mix(woodland,granite,coast);
    float facet=.80+.21*max(0.,dot(n,normalize(vec3(-.51,.72,.40))))+.10*needles;
    vec3 lit=linearRGB(appearance*facet)*mix(vec3(.67,.78,.86),vec3(1.,1.,.97),summer);
    float air=.10+.14*smoothstep(40.,195.,distanceToEye);
    col=mix(lit,linearRGB(vec3(.55,.71,.74)),air);
  }
#endif
  float haze=(1.-exp(-max(0.,distanceToEye-6.)*.0026))*.71;
  #ifdef SUMMER_BAY
  haze*=.48;
  #endif
  #ifdef KAISEI_37
  if(abs(materialKind-34.)<.4)col+=linearRGB(vec3(.91,.55,.24))*(.43+.21*(1.-clear));
  #endif
#if defined(KAISEI_34) || defined(KAISEI_37)
  if(materialKind>18.5&&materialKind<20.5)haze*=.27;
#endif
#ifdef KAISEI_34
  if(materialKind>21.5&&materialKind<23.5)
    col+=linearRGB(base)*vec3(.075,.084,.10)*(1.-clear);
#endif
  col=mix(col,skyBase(vec3(0,.03,-1.)),haze);
  col=mix(col,col*vec3(.47,.51,.74)+vec3(.015,.013,.045),night*.90);
  #ifdef KAISEI_42
  if(paper)col=paperLight(col,linearRGB(base),objectPoint,n,view,.31+.69*sun);
  #ifdef SUMMER_BAY
  if(paper && waterView>.5){
    float fold=clamp(.5+.5*n.y,0.,1.);
    col*=mix(vec3(.68,.81,1.09),vec3(1.26,1.12,1.03),fold);
  }
  #endif
  if(materialKind<1.5||stone||abs(materialKind-32.)<.4||abs(materialKind-39.)<.4||abs(materialKind-41.)<.4)
    col=limewash(col,P,n,sun,clear);
  if(abs(materialKind-50.)<.4){
    vec2 stoneUV=abs(n.y)>.68?P.xz:vec2(P.x+.67*P.z,P.y);
    float grain=wash(stoneUV*vec2(3.1,12.))-.5;
    float shell=wash(stoneUV*vec2(2.5,41.)+grain)-.5;
    vec2 grit=stoneUV*vec2(46.,73.);
    float pore=smoothstep(.66,.83,noise2(grit))*(1.-smoothstep(.19,.85,max(fwidth(grit.x),fwidth(grit.y))));
    col*=1.+.24*grain+.13*shell-.18*pore;
    col+=linearRGB(base)*vec3(.040,.029,.017)*max(n.y,0.);
  }
  float late=smoothstep(233.,250.,clockTime);
  if(late>0.&&!paper){
    float rake=sun*max(0.,dot(n,sunDir));
    col*=mix(vec3(1.),mix(vec3(.82,.91,1.025),vec3(1.09,1.025,.92),rake),.63*late);
    // Project the moving triangular sheet into its own coordinate system.
    // The penumbra contracts onto the bench as the keel touches down.
    if(n.y>.62&&P.y<planeAt.y+.04&&distance(P,planeAt)<9.){
      vec3 local=(sheetInverse*vec4(P,1.)).xyz,ray=mat3(sheetInverse)*sunDir;
      float travel=(.095-local.y)/max(.035,ray.y);
      vec3 hit=local+travel*ray;
      float side=max(abs(hit.x)-.507*(hit.z+1.24),max(hit.z-.80,-1.24-hit.z));
      float pen=.025+.048*max(0.,travel);
      float paperShadow=(1.-smoothstep(-pen,pen,side))*step(0.,travel);
      col*=1.-paperShadow*late*(.23+.24*sun);
    }
  }
  #endif
  #ifdef RAIN_TERRACE
  #ifdef KAISEI_TOWN
  if(terraceView>.5 && shower>.001)col=mix(col,rainSurface(col,porchPoint(P),n,view,ink,materialKind,visibility),smoothstep(0.,.44,shower));
  if(abs(materialKind-24.)<.4)col+=linearRGB(ink)*(.44+.86*(1.-clear));
  if(abs(materialKind-47.)<.4 && distance(P,overlookCentre)<6.)col+=vec3(.54,.20,.04);
  #else
  if(terraceView>.5)col=rainSurface(col,porchPoint(P),n,view,ink,materialKind,visibility);
  #endif
  #endif
  float coverage=1.;
  #ifdef KAISEI_38
  if(waterView>.5&&mirrorPass>.5)coverage=mix(1.,.13,smoothstep(46.,111.,distanceToEye));
  #endif
  gl_FragColor=vec4(arcadeMist(col,-view,distanceToEye),coverage);
}
