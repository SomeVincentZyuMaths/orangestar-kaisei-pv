uniform sampler2D sceneColor,sceneDepth;
uniform vec2 resolution;
uniform float focusDistance,focusStrength,clockTime;
varying vec2 screenPoint;
#include <weather_noise>
#ifdef KAISEI_36
#include <water_spectrum>
#endif
float depthAt(vec2 p){
  float z=texture2D(sceneDepth,p).r;
  return .045*430./max(.045,430.-z*(430.-.045));
}
vec3 srgb(vec3 c){c=max(c,0.);return mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c));}
void main(){
  vec2 uv=screenPoint*.5+.5,px=1./resolution;
  vec4 src=texture2D(sceneColor,uv);vec3 col=src.rgb;
  float z=depthAt(uv);
  float coc=focusStrength*clamp(abs(z-focusDistance)/max(.25,z)*6.2,0.,5.5)*resolution.y/1080.;
  // Airborne type punches the scene alpha so the focus pull belongs to the lens and scenery.
  if(coc>.35 && src.a>.94){
    vec3 sum=col;float weights=1.;
    for(int i=0;i<9;i++){
      float k=float(i)+.5,a=k*2.39996;
      vec2 p=clamp(uv+px*coc*sqrt(k/9.)*vec2(cos(a),sin(a)),.0001,.9999);
      float weight=smoothstep(-.50,-.025,depthAt(p)-z)+.07;
      sum+=weight*texture2D(sceneColor,p).rgb;weights+=weight;
    }
    col=sum/weights;
  }
  if(src.a>.88&&z<100.){
    float occ=0.,radius=clamp(245./z,2.5,17.)*resolution.y/1080.;
    for(int i=0;i<6;i++){
      float a=float(i)*1.0472+.31;vec2 o=vec2(cos(a),sin(a))*radius*px;
      float gap=z-depthAt(clamp(uv+o,.0001,.9999));
      occ+=smoothstep(.055,.34,gap)*(1.-smoothstep(.53,1.9,gap));
    }
    col*=1.-.025*occ;
  }
  vec3 display=srgb(col);
  float vignette=smoothstep(.26,1.35,dot(screenPoint*vec2(.83,.90),screenPoint*vec2(.83,.90)));
  display*=1.-.060*vignette;
  float release=smoothstep(101.12,101.37,clockTime)*(1.-smoothstep(101.38,101.97,clockTime));
  display+=vec3(.053,.043,.027)*release;
  display+=(hash21(floor(uv*resolution))-.5)*.004;
  #ifdef KAISEI_36
  display=mix(display,display*vec3(.70,.75,.90)+vec3(.034,.025,.045),twilight*.76);
  display=waterSpectrum(display,uv)*filmFade;
  #endif
  gl_FragColor=vec4(display,1.);
}
