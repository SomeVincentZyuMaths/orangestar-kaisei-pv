uniform float openLight;
uniform float fade;
uniform float night;
#ifdef FLIGHT_EDITION
uniform float clockTime;
#endif
uniform vec2 resolution;
uniform sampler2D sceneColor;
varying vec2 screenPoint;
#include <weather_noise>
void main(){
  vec2 uv=screenPoint*.5+.5;
  vec2 dx=vec2(max(1.,resolution.y/850.)/resolution.x,0.);
  vec2 dy=vec2(0.,max(1.,resolution.y/850.)/resolution.y);
  vec3 c=texture2D(sceneColor,uv).rgb;
  vec3 x0=texture2D(sceneColor,uv-dx).rgb,x1=texture2D(sceneColor,uv+dx).rgb;
  vec3 y0=texture2D(sceneColor,uv-dy).rgb,y1=texture2D(sceneColor,uv+dy).rgb;
  vec3 lum=vec3(.25,.59,.16);
  float light=dot(c,lum),hi=max(max(dot(x0,lum),dot(x1,lum)),max(dot(y0,lum),dot(y1,lum)));
  float outline=smoothstep(.026,.24,hi-light);
  float fiber=hash21(floor(uv*resolution));
  c=mix(c,(x0+x1+y0+y1)*.25,.035);
  c=mix(c,c*vec3(.64,.70,.76)+vec3(.014,.023,.035),outline*(.38+.24*fiber));
#ifdef FLIGHT_EDITION
  float rush=smoothstep(99.35,100.98,clockTime)*(1.-smoothstep(101.67,103.12,clockTime))
            +.56*smoothstep(203.90,205.53,clockTime)*(1.-smoothstep(205.92,207.4,clockTime));
  float rim=smoothstep(.21,.69,length((uv-vec2(.5,.54))*vec2(1.18,1.)));
  if(rush*rim>.002){
    vec2 drift=(uv-vec2(.5,.54))*rim*rush*.015;
    vec3 streak=(texture2D(sceneColor,uv-drift*.44).rgb+texture2D(sceneColor,uv-drift).rgb)*.5;
    c=mix(c,streak,.42*rim*rush);
  }
  float cloud=smoothstep(95.99,99.50,clockTime)*(1.-step(101.174,clockTime));
  c=mix(c,c*vec3(.79,.86,.95)+vec3(.003,.007,.014),cloud*(.66+.28*rim));
#endif
  c+=(fiber-.5)*.009+(noise2(uv*vec2(480.,287.))-.5)*.006;
  float edge=smoothstep(.39,1.18,length(screenPoint*vec2(.82,.87)));
  float shade=.040*edge;
  float sun=openLight*.24*(.35+.65*smoothstep(.16,1.0,uv.y-.24*uv.x));
  c=mix(c,vec3(.16,.24,.31),shade);
  c=mix(c,vec3(1.,.94,.79),sun);
  gl_FragColor=vec4(mix(c,vec3(.096,.18,.21),fade),1.);
}
