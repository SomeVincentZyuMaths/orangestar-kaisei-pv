uniform sampler2D spectrumMap;
uniform float reading,twilight,filmFade,clearSky;

// 160 independently measured bands. Units are 1080p design pixels.
// Lower the centre under the three reading lines, leaving the sides free.
vec3 waterSpectrum(vec3 image,vec2 uv){
  const float n=160.,pitch=10.5,halfWidth=4.55;
  vec2 p=vec2((uv.x-.5)*1920.,uv.y*1080.);
  float lane=p.x/pitch+n*.5;
  if(lane<0.||lane>=n||p.y>175.)return image;
  float id=floor(lane),x=(fract(lane)-.5)*pitch;
  float amp=texture2D(spectrumMap,vec2((id+.5)/n,.5)).r;
  float outside=smoothstep(585.,775.,abs(p.x));
  float reach=mix(149.,mix(55.,96.,outside),reading);
  float h=2.4+pow(amp,.99)*reach,y=p.y-mix(19.,15.,reading);
  float aa=max(.50,1080./resolution.y*.57),r=min(1.35,.46*h);
  vec2 d=abs(vec2(x,y-.5*h))-vec2(halfWidth-r,.5*h-r);
  float sdf=length(max(d,0.))+min(max(d.x,d.y),0.)-r;
  float face=1.-smoothstep(-aa,aa,sdf),top=smoothstep(h-3.2,h-.65,y);
  float edge=smoothstep(0.,5.,min(id+.5,n-id-.5)),u=clamp(y/h,0.,1.);
  vec3 glass=mix(vec3(.42,.72,.79),vec3(.83,.94,.93),.21+.70*u);
  glass=mix(glass,mix(vec3(.87,.94,.92),vec3(1.,.86,.61),clearSky),top*.88);
  vec3 key=mix(vec3(.10,.23,.31),vec3(.19,.31,.36),clearSky);
  image=mix(image,key,(1.-smoothstep(0.,aa*1.75,sdf))*(.48+.12*edge));
  image=mix(image,glass,face*(.71+.18*u)*(.75+.25*edge));
  float reflection=exp(-abs(y+1.)*.29)*(1.-smoothstep(halfWidth-.8,halfWidth+.55,abs(x)))*step(y,-.8);
  return mix(image,vec3(.69,.83,.85),reflection*(.12+.10*amp));
}
