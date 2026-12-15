attribute vec3 pigment;
attribute float surface;
#ifdef KAISEI_TOWN
uniform float motionTime;
#define clockTime motionTime
#else
uniform float clockTime;
#endif
uniform float wind;
uniform mat4 sunMatrix;
varying vec3 P;
varying vec3 N;
varying vec3 ink;
varying float materialKind;
varying vec4 sunCoord;
#ifdef CEL
varying vec3 objectPoint;
#endif
void main() {
  vec3 p=position;
#ifdef KAISEI_TOWN
  // Moving fittings and vines have dedicated IDs. Only their pigments are
  // shared with the static rocks and shrubs of the headland.
  if(surface>55.5 && surface<57.5){
    float swing=sin(clockTime*1.68)+.26*sin(clockTime*2.86);
    p.x+=.021*max(0.,18.38-p.y)*swing;
  }
  if(surface>57.5 && surface<60.5){
    float tip=smoothstep(0.,1.85,18.51-p.y);
    p.x+=.061*tip*sin(clockTime*1.63+p.z*.77+p.y*.65);
    p.z+=.033*tip*cos(clockTime*1.42+p.x*.4);
  }
#elif defined(RAIN_TERRACE)
  if(surface>45.5 && surface<47.5){
    float swing=sin(clockTime*1.68)+.26*sin(clockTime*2.86);
    p.x+=.021*max(0.,19.24-p.y)*swing;
  }
#endif
#ifdef KAISEI_35
  if(surface>26.5 && surface<28.5){
    float sway=sin(p.z*1.17+clockTime*1.77)+.42*sin(.78*p.x+clockTime*2.57);
    float height=smoothstep(3.85,4.78,p.y);
    p.x+=.021*height*sway; p.y+=.005*height*sway; p.z+=.012*height*cos(p.z+clockTime*1.5);
  }
#endif
#ifdef CEL
  objectPoint=p;
#endif
#ifdef KAISEI_33
  if(abs(surface-6.)<.4){
    float wing=abs(p.x), chord=clamp((p.z+1.24)/2.05,0.,1.);
    float freeWing=smoothstep(93.7,96.0,clockTime)*(1.-smoothstep(249.,252.,clockTime));
    #if defined(KAISEI_36) || defined(KAISEI_37)
    freeWing=smoothstep(93.7,96.0,clockTime)*(1.-smoothstep(260.0,262.45,clockTime));
    #endif
    p.y+=freeWing*wing*chord*(.024*sin(clockTime*5.2+2.6*chord+p.x*1.2)+.014*sin(clockTime*3.1-p.x*3.));
  }
#endif
  if(surface>9.5 && surface<10.5){
    float bob=clockTime*1.16+p.x*.09+p.z*.065;
    p.y+=.072*sin(bob);
    p.x+=max(0.,p.y)*.034*sin(bob*.83+.29);
  }
  if(surface>7.5 && surface<8.5){
    #ifdef KAISEI_TOWN
    float weight=.013;
    #else
    float weight=.052;
    #endif
    p.x+=weight*sin(clockTime*1.65+p.y*.81+p.z*.27)*(.5+wind);
    p.z+=weight*.6923*cos(clockTime*1.5+p.x*.77+p.y*.35)*(.5+wind);
  }
  if(surface>4.5 && surface<5.5){
    float hang=clamp((9.18+.025*p.x*p.x-p.y)*1.43,0.,1.);
    p.z+=hang*(.22+wind*.25+.22*sin(clockTime*3.7+p.x*1.36));
    p.x+=hang*.105*sin(clockTime*3.0+p.x*1.6);
    p.y+=hang*.065*sin(clockTime*3.7+p.x);
  }
  vec4 world=modelMatrix*vec4(p,1.);
  P=world.xyz; N=normalize(mat3(modelMatrix)*normal);
  ink=pigment; materialKind=surface; sunCoord=sunMatrix*world;
  #ifdef KAISEI_TOWN
  if(surface>55.5 && surface<57.5)materialKind-=10.;
  if(surface>57.5 && surface<60.5)materialKind=surface<58.5?8.:(surface<59.5?45.:0.);
  #endif
  gl_Position=projectionMatrix*viewMatrix*world;
}
