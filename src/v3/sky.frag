uniform mat3 cameraBasis;
uniform vec3 eye;
uniform float aspectRatio;
uniform float tanFov;
uniform float clockTime;
uniform float day;
uniform float night;
uniform float shower;
varying vec2 screenPoint;
#include <weather_noise>

vec3 atmosphere(vec3 dir) {
  float h=max(dir.y,0.),height=clamp(h*1.65,0.,1.);
  float az=atan(dir.x,-dir.z);
  vec2 angular=vec2(az,asin(clamp(dir.y,-1.,1.)));
  vec3 low=vec3(.884,.945,.902), cyan=vec3(.274,.819,.890), high=vec3(.098,.618,.865);
  vec3 clear=mix(low,cyan,smoothstep(0.,.43,height));
  clear=mix(clear,high,smoothstep(.38,1.,height));
  vec3 over=mix(vec3(.79,.845,.854),vec3(.427,.57,.68),smoothstep(0.,.78,height));
  vec2 air=vec2(az*2.4-clockTime*.005,h*7.8);
  float layers=wash(air+vec2(0.,noise2(air*.58)));
  over=mix(over,vec3(.61,.69,.75),smoothstep(.40,.76,layers)*.68);
  over+=(layers-.5)*.045;
  vec3 col=mix(over,clear,day);
  // Sparse, horizontal high clouds leave open turquoise sky around the lettering.
  vec2 w=vec2(az*2.9+clockTime*.0025,h*30.);
  float cirrus=wash(w+vec2(0.,1.3*noise2(w*.34)));
  col=mix(col,vec3(.95,.969,.931),day*.16*smoothstep(.57,.76,cirrus)*smoothstep(.012,.19,h)*(1.-smoothstep(.33,.70,h)));
  float ray=dot(dir,normalize(vec3(-.56,.59,-.70)));
  col+=vec3(.075,.045,.002)*pow(max(0.,ray),12.)*(.3+.7*day);
  float phase=smoothstep(98.,113.,clockTime)*(1.-smoothstep(178.,193.,clockTime))+.85*smoothstep(204.,213.,clockTime);
  float cY=.19+.105*(az+.26)+.017*cos(az*1.6);
  float segment=smoothstep(-.97,-.7,az)*(1.-smoothstep(.44,.63,az));
  float contrail=exp(-abs(angular.y-cY)/(.0017+.0022*smoothstep(-.7,.6,az)));
  col=mix(col,vec3(1.,.976,.901),segment*contrail*.86*phase*day);
  vec3 dusk=mix(vec3(.91,.77,.75),vec3(.296,.326,.53),smoothstep(0.,.46,h));
  dusk=mix(dusk,vec3(.24,.29,.47),smoothstep(.44,1.,h));
  vec2 stars=angular*vec2(127.,127.); vec2 cell=floor(stars);
  float st=hash21(cell);
  vec2 d=fract(stars)-vec2(.2+.6*hash21(cell+12.),.2+.6*hash21(cell+41.));
  float star=(1.-smoothstep(.015,.041+fwidth(stars.y)*.4,length(d)))*step(.958,st)*smoothstep(.12,.46,h);
  col=mix(col,dusk,night*.96)+star*night*.77;
  return col;
}
vec3 water(vec3 dir,float dist) {
  vec2 p=eye.xz+dist*dir.xz;
  float fade=exp(-dist*.0067);
  vec3 far=mix(vec3(.493,.623,.70),vec3(.207,.555,.720),day);
  vec3 near=mix(vec3(.402,.591,.645),vec3(.226,.720,.735),day);
  vec3 col=mix(far,near,fade);
  float t=clockTime;
  float body=wash(vec2(p.x*.052+t*.028,p.y*.19-t*.057));
  col+=vec3(-.021,.059,.064)*(body-.5)*2.*fade;
  vec2 q=vec2(p.x*.25+.40*sin(p.y*.39+t*.37),p.y*1.57+t*.34);
  float ridge=wash(q);
  float aa=max(fwidth(q.y),fwidth(q.x)),mask=1.-smoothstep(.44,3.,aa);
  float strokes=smoothstep(.65,.76,ridge)*mask;
  float glint=smoothstep(.757,.84,ridge)*mask;
  float sunpath=exp(-pow((dir.x+.38)*2.65,2.));
  col+=strokes*vec3(.11,.13,.125)*(.38+.62*fade);
  col=mix(col,vec3(.96,.952,.832),glint*(.16+.72*sunpath)*(.35+.65*day));
  col=mix(col,vec3(.38,.446,.595)+strokes*.083,night*.89);
  return col;
}
void main(){
  vec3 dir=normalize(cameraBasis*vec3(screenPoint.x*aspectRatio*tanFov,screenPoint.y*tanFov,-1.));
  vec3 col=atmosphere(dir);
  if(dir.y<-.00001){
    float distanceToSea=eye.y/(-dir.y);
    vec3 sea=water(dir,min(distanceToSea,1800.));
    float edge=smoothstep(0.,fwidth(dir.y)*1.8+.0003,-dir.y);
    col=mix(col,sea,edge);
  }
  gl_FragColor=vec4(col,1.);
}
