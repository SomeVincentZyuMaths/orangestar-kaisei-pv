uniform float clockTime,clearSky,shower,mirrorPass,mirrorHeight,hasReflection;
uniform vec3 eye,sunDir;
uniform mat4 sunMatrix,coastMatrix,reflectionVP;
uniform sampler2D shadowDepth,coastDepth,reflectionMap;
uniform mat4 ambientMatrix,sideMatrix;
uniform sampler2D ambientDepth,sideDepth;
vec3 linearRGB(vec3 c){c=max(c,0.);return mix(c/12.92,pow((c+.055)/1.055,vec3(2.4)),step(.04045,c));}
vec3 displayRGB(vec3 c){c=max(c,0.);return mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c));}
float luma(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}
vec3 airColour(vec3 rd){
  float h=max(rd.y,0.),along=max(dot(rd,sunDir),0.);
  vec3 rainy=mix(vec3(.71,.79,.82),vec3(.38,.55,.68),smoothstep(.005,.45,h));
  rainy=mix(rainy,vec3(.255,.39,.56),smoothstep(.40,.94,h));
  vec3 summer=mix(vec3(.86,.946,.94),vec3(.265,.834,.898),smoothstep(.001,.29,h));
  summer=mix(summer,vec3(.058,.53,.79),smoothstep(.21,.85,h));
  summer+=vec3(.070,.044,.013)*pow(along,9.);
  return mix(rainy,summer,clearSky);
}
float depthLight(sampler2D map,vec3 sc,vec2 pixel,float bias){
  return .24*step(sc.z-bias,texture2D(map,sc.xy).r)
    +.19*(step(sc.z-bias,texture2D(map,sc.xy+pixel*vec2(.9,.43)).r)
    +step(sc.z-bias,texture2D(map,sc.xy+pixel*vec2(-.8,-.59)).r)
    +step(sc.z-bias,texture2D(map,sc.xy+pixel*vec2(-.59,.90)).r)
    +step(sc.z-bias,texture2D(map,sc.xy+pixel*vec2(.63,-.86)).r));
}
float shadowAt(vec3 p,vec3 n){
  float bias=.00043+.00068*(1.-max(0.,dot(n,sunDir)));
  vec3 a=(sunMatrix*vec4(p,1.)).xyz*.5+.5;
  if(all(greaterThan(a,vec3(.007)))&&all(lessThan(a,vec3(.993))))
    return depthLight(shadowDepth,a,vec2(.00060),bias);
  a=(coastMatrix*vec4(p,1.)).xyz*.5+.5;
  if(all(greaterThan(a,vec3(.007)))&&all(lessThan(a,vec3(.993))))
    return depthLight(coastDepth,a,vec2(.00076),bias);
  return 1.;
}
float openness(sampler2D map,mat4 transform,vec3 p){
  vec3 a=(transform*vec4(p,1.)).xyz*.5+.5;
  if(any(lessThan(a,vec3(.01)))||any(greaterThan(a,vec3(.99))))return 1.;
  return depthLight(map,a,vec2(.0011),.00082);
}
vec4 mirrorColour(vec3 world,vec2 drift){
  vec4 clip=reflectionVP*vec4(world,1.);
  vec2 uv=clip.xy/max(.001,clip.w)*.5+.5;
  vec2 edge=min(uv,1.-uv);
  float weight=step(.001,clip.w)*smoothstep(.0,.045,min(edge.x,edge.y));
  return vec4(displayRGB(texture2D(reflectionMap,clamp(uv+drift,.001,.999)).rgb),weight);
}
