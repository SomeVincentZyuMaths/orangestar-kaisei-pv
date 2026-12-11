// Local coordinates retain the direction of the trowel and the tiled roofs
// when the entire hill is rotated to face the bay.
uniform float overlookYaw;
vec3 porchPoint(vec3 p){
  vec3 d=p-overlookCentre;
  float c=cos(overlookYaw),s=sin(overlookYaw);
  return vec3(c*d.x-s*d.z,d.y,s*d.x+c*d.z);
}
void porchSurface(vec3 p,vec3 n,inout vec3 base,inout float rough,inout float film,inout float relief){
  bool floorTile=abs(materialKind-33.)<.4;
  bool arch=abs(materialKind-32.)<.4;
  if(floorTile){
    float grains=wash(p.xz*3.1), bedding=wash(p.xz*vec2(.83,.59)+1.8);
    float stipple=(noise2(p.xz*43.)-.5)*(1.-smoothstep(.14,.73,length(fwidth(p.xz*43.))));
    float cover=smoothstep(.29,.70,bedding+.15*(grains-.5))*(1.-smoothstep(2.15,6.1,p.z));
    film=wetness()*(.06+.56*cover);
    base=mosaic(p.xz);
    base=mix(base,vec3(.965,.954,.903),.12+.08*grains);
    base*=.97+.067*grains+.032*stipple;
    relief=.0085*(grains-.5)+.0015*stipple;
    rough=mix(.72,.18,film);
  }else if(abs(materialKind-35.)<.4||(abs(materialKind-2.)<.4&&n.y>.7&&p.z< -3.4)){
    vec2 slabs=vec2(p.x*1.3,p.z*1.75);
    slabs.x+=.48*mod(floor(slabs.y),2.);
    float joints=max(lineAtJoint(slabs.x),lineAtJoint(slabs.y));
    float salt=wash(p.xz*2.3);
    base=mix(ink,vec3(.72,.77,.72),.16+.11*salt);
    base*=.93+.095*hash21(floor(slabs))-.135*joints;
    relief=.006*(salt-.5)-.003*joints;
  }else if(arch){
    vec2 uv=vec2(p.x+.71*p.z,p.y);
    float cloud=wash(uv*vec2(1.12,.64)),run=wash(uv*vec2(4.8,.39)+2.0);
    float fine=(noise2(uv*36.)-.5)*(1.-smoothstep(.2,1.2,length(fwidth(uv*36.))));
    float edge=smoothstep(.56,.80,run+.22*cloud);
    base=mix(base,vec3(.29,.51,.59),.22+.14*cloud);
    base*=.81+.29*cloud+.11*run+.032*fine;
    base=mix(base,vec3(.44,.61,.63),edge*.19);
    relief=.014*(cloud-.5)+.003*(run-.5)+.0010*fine;
    rough=.74-.15*run;
  }else if(abs(materialKind-44.)<.4){
    float glaze=wash(p.xz*2.9+p.y*.38);
    float joint=lineAtJoint(p.y*7.9);
    base*=.875+.20*glaze-.055*joint;
    relief=.0031*(glaze-.5)-.0018*joint;
    rough=.38+.12*glaze;
  }else if(abs(materialKind-3.)<.4){
    // Clay tiles have shallow overlapping lips. Filter the ribs towards town.
    vec2 uv=vec2(p.z*3.45,p.x*2.46);
    float rib=cos(uv.x*6.2832),resolved=1.-smoothstep(.12,.55,fwidth(uv.x));
    float seam=lineAtJoint(uv.y),kiln=noise2(floor(uv)+19.);
    base=mix(ink,vec3(.95,.61,.40),.20);
    base*=1.+(.038*rib+.092*(kiln-.5))*resolved-.060*seam;
    relief=.008*resolved*rib-.0035*seam;
    rough=.63;
  }else if(materialKind<.45&&base.r>.68){
    vec2 uv=n.y>.7?p.xz:vec2(p.x+.74*p.z,p.y);
    float lime=wash(uv*vec2(1.37,.94)),salt=wash(uv*vec2(5.7,.51)+5.2);
    base=mix(base,vec3(.93,.93,.875),.09+.12*lime);
    base*=.955+.066*lime+.041*(salt-.5);
    relief+=.005*(lime-.5);
  }
}
vec3 porchBounce(vec3 shaded,vec3 albedo,vec3 n,vec3 view,vec3 p,float sun,float clear){
  float skylit=.43+.57*clamp(n.y*.5+.5,0.,1.);
  float daylight=mix(.24,1.,clear);
  if(abs(materialKind-32.)<.4){
    // Blue walls in shade receive cool open-water light and a warm reflection
    // from the cream deck. The roof's soffit remains the darkest surface.
    float fromBay=.44+.56*(1.-smoothstep(2.9,7.1,p.z));
    float floorBounce=.47+.53*(1.-smoothstep(.5,5.1,p.y));
    shaded+=albedo*(vec3(.14,.36,.54)*fromBay+vec3(.27,.19,.12)*floorBounce)*daylight;
    vec3 fromLamp=p-vec3(-2.20,4.67,2.29);
    shaded+=vec3(.105,.047,.012)*exp(-1.24*dot(fromLamp,fromLamp))*(.70-.36*clear);
  }else if(abs(materialKind-8.)<.4){
    float rim=pow(1.-abs(dot(view,n)),1.8);
    shaded+=albedo*vec3(.65,.88,.37)*(.13+.29*rim)*daylight;
  }else{
    float reflection=.42+.58*(1.-sun);
    vec3 bounce=mix(vec3(.21,.17,.14),vec3(.18,.26,.34),skylit);
    shaded+=albedo*bounce*daylight*reflection;
  }
  if(clockTime>=169.01&&clockTime<185.24){
    float evening=smoothstep(170.,184.,clockTime);
    float lightSide=max(0.,dot(n,normalize(vec3(-.66,.39,.68))));
    shaded+=albedo*(vec3(.31,.16,.093)*lightSide+vec3(.050,.082,.13)*skylit)*(.41+.59*evening);
    if(abs(materialKind-44.)<.4){
      float edge=pow(1.-abs(dot(view,n)),2.7);
      shaded+=albedo*vec3(.050,.12,.19)+vec3(.058,.094,.12)*edge;
    }
    if(abs(materialKind-11.)<.4&&p.z<-3.&&p.y<3.6){
      float room=hash21(floor(vec2(p.x*.56,p.z*.33)));
      shaded+=vec3(.42,.218,.078)*smoothstep(.61,.81,room)*(.30+.70*evening);
    }
    if(abs(materialKind-45.)<.4)shaded+=albedo*vec3(.41,.18,.22);
  }
#ifdef KAISEI_40
  float alongTown=smoothstep(3.5,32.,-p.z);
  float nearLight=musicColour.x*(1.-alongTown)*(.25+.75*max(0.,dot(n,normalize(vec3(-.71,.37,.60)))));
  float farLight=musicColour.y*(.24+.76*alongTown)*skylit;
  shaded+=albedo*(vec3(.17,.095,.035)*nearLight+vec3(.10,.15,.19)*farLight);
#endif
  return shaded;
}
