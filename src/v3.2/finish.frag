uniform sampler2D sceneColor;
uniform vec2 resolution;
uniform float fade;
varying vec2 screenPoint;
#include <weather_noise>
#include <harbour_light>
#ifdef KAISEI_37
#include <water_spectrum>
#endif

#if !CEL
uniform sampler2D sceneDepth;
uniform float aspectRatio,tanFov;
#ifdef KAISEI_33
uniform vec3 planeAt;
uniform mat3 cameraBasis;
#endif
vec3 viewPoint(vec2 uv){
  float depth=texture2D(sceneDepth,uv).r;
  float distanceToEye=.075*430./max(.075,430.-depth*(430.-.075));
  return vec3((uv*2.-1.)*vec2(aspectRatio,1.)*tanFov,-1.)*distanceToEye;
}
float ambientContact(vec2 uv,vec3 point,vec3 normal){
  float pixels=clamp(.47*resolution.y/(-2.*point.z*tanFov),2.,resolution.y*.022);
  float occlusion=0.;
  for(int i=0;i<8;i++){
    float theta=(float(i)+.4)*.785398;
    vec2 offset=vec2(cos(theta),sin(theta))*pixels*(.54+.46*mod(float(i),2.))/resolution;
    vec3 delta=viewPoint(clamp(uv+offset,.0005,.9995))-point;
    float gap=length(delta);
    occlusion+=max(0.,dot(normal,delta/max(gap,.0001))-.13)*(1.-smoothstep(.08,.91,gap));
  }
  return 1.-clamp(occlusion*.154,0.,.40);
}
#endif
void main(){
  vec2 uv=screenPoint*.5+.5;
  vec4 pixel=texture2D(sceneColor,uv);
  vec3 colour=max(vec3(0.),pixel.rgb);
#if CEL
  vec2 dx=vec2(max(1.,resolution.y/900.)/resolution.x,0.);
  vec2 dy=vec2(0.,max(1.,resolution.y/900.)/resolution.y);
  float bright=max(max(luma(texture2D(sceneColor,uv-dx).rgb),luma(texture2D(sceneColor,uv+dx).rgb)),
                   max(luma(texture2D(sceneColor,uv-dy).rgb),luma(texture2D(sceneColor,uv+dy).rgb)));
  float line=smoothstep(.045,.28,bright-luma(colour))*pixel.a;
  colour=mix(colour,colour*vec3(.42,.59,.76),.68*line);
#else
  vec3 point=viewPoint(uv);
#ifdef KAISEI_33
  float macro=smoothstep(90.32,90.75,clockTime)*(1.-smoothstep(97.12,98.95,clockTime));
  #ifdef KAISEI_42
  macro+=.53*smoothstep(257.65,261.8,clockTime);
  #endif
#ifdef KAISEI_34
  macro*=.69*smoothstep(.22,.80,pixel.a);
#endif
  #ifdef KAISEI_TOWN
  macro*=1.-walking;
  #endif
  if(macro>.001){
    float focusDistance=dot(planeAt-eye,-cameraBasis[2]);
    float distanceToLens=-point.z;
    float coc=macro*clamp(7.5*abs(distanceToLens-focusDistance)/max(.15,distanceToLens),0.,6.)*resolution.y/1080.;
    if(coc>.40){
      vec3 sum=colour; float weights=1.;
      for(int i=0;i<10;i++){
        float k=float(i)+.5,angle=k*2.39996323;
        vec2 offset=sqrt(k*.1)*vec2(cos(angle),sin(angle))*coc/resolution;
        vec2 sampleUV=clamp(uv+offset,.0001,.9999);
        float neighbour=-viewPoint(sampleUV).z;
        float weight=smoothstep(-1.5,-.05,neighbour-distanceToLens);
        sum+=weight*texture2D(sceneColor,sampleUV).rgb;
        weights+=weight;
      }
      colour=sum/weights;
    }
  }
#endif
  vec3 normal=cross(dFdx(point),dFdy(point));
  if(pixel.a>.8 && dot(normal,normal)>1.e-16 && point.z>-105.)
    colour*=ambientContact(uv,point,normalize(normal));
  #ifdef RAIN_TERRACE
  #ifdef KAISEI_TOWN
  if(terraceView>.5 && shower>.001)colour=mix(colour,rainLens(colour,sceneColor,uv,vec2(aspectRatio,1.),-point.z),smoothstep(0.,.44,shower));
  #else
  if(terraceView>.5)colour=rainLens(colour,sceneColor,uv,vec2(aspectRatio,1.),-point.z);
  #endif
  #endif
  // A soft shoulder retains the shape of white plaster and wet highlights.
  float peak=max(colour.r,max(colour.g,colour.b));
  if(peak>.72){
    float shoulder=peak-.72;
    float compressed=.72+shoulder/(1.+shoulder/.28);
    colour*=compressed/peak;
    colour=mix(colour,vec3(compressed),.13*(1.-exp(-shoulder)));
  }
#endif
  vec3 display=displayRGB(colour);
  float dither=hash21(floor(uv*resolution))-.5;
  display+=dither/300.;
  #ifdef KAISEI_37
  gl_FragColor=vec4(waterSpectrum(display,uv)*filmFade,1.);
  #else
  gl_FragColor=vec4(mix(display,vec3(.085,.15,.19),fade),1.);
  #endif
}
