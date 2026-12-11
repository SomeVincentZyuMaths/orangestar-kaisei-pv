uniform sampler2D spectrumMap;
uniform float reading,twilight,filmFade,clearSky;
// Geometry is laid out in 1080p design pixels, below the romanization baseline.
// The frosted faces acquire a warm meniscus and a short reflection in the rain.
vec3 waterSpectrum(vec3 image,vec2 uv){
  vec2 p=(uv-.5)*vec2(1920.,1080.);p.y+=540.;
  float stepX=14.2,n=80.,lane=p.x/stepX+n*.5;
  if(lane<=0.||lane>=n||p.y>124.)return image;
  float id=floor(lane),within=(fract(lane)-.5)*stepX;
  float a=texture2D(spectrumMap,vec2((id+.5)/n,.5)).r;
  float side=smoothstep(0.,6.,min(id+.5,n-id-.5));
  float height=1.9+pow(a,1.20)*mix(77.,22.,reading)*(.74+.26*side);
  float baseline=mix(18.5,13.5,reading),yy=p.y-baseline;
  float halfW=4.55,r=min(2.05,height*.46);
  vec2 d=abs(vec2(within,yy-height*.5))-vec2(halfW-r,height*.5-r);
  float dist=length(max(d,0.))+min(max(d.x,d.y),0.)-r;
  float aa=max(.55,1080./resolution.y*.65),body=1.-smoothstep(-aa,aa,dist);
  float lip=smoothstep(height-2.95,height-.43,yy);
  float inside=clamp(yy/max(1.,height),0.,1.);
  vec3 tint=mix(vec3(.45,.77,.84),vec3(.80,.91,.88),.20+.58*inside);
  tint=mix(tint,vec3(.99,.88,.66),lip*(.51+.35*clearSky));
  vec3 rim=mix(vec3(.14,.29,.35),vec3(.28,.39,.41),clearSky);
  float outline=1.-smoothstep(.0,aa*2.45,dist);
  image=mix(image,rim,outline*.48*(.56+.44*side));
  image=mix(image,tint,body*(.59+.27*inside)*(.66+.34*side));
  float refl=exp(-abs(yy+1.)*.34)*(1.-smoothstep(halfW-.9,halfW+.6,abs(within)))*step(yy,-.8);
  return mix(image,vec3(.68,.84,.86),refl*(.11+.11*a));
}
