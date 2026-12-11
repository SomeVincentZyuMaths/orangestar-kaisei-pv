uniform sampler2D paintedClouds;

// A distant cloud bank has angular coordinates, independent of the flying
// camera's position. The water, cape, boat and lighthouse remain in world space.
vec3 summerBank(vec3 source,vec3 dir) {
  float light=smoothstep(100.80,101.64,clockTime)*(1.-night);
  if(light<=0. || dir.y<0.)return source;
  float az=atan(dir.x,-dir.z), elevation=asin(clamp(dir.y,-1.,1.));
  vec2 page=vec2(.44+az/2.02+(clockTime-104.)*.00072,elevation/.86);
  vec4 art=texture2D(paintedClouds,vec2(1.-abs(mod(page.x,2.)-1.),clamp(page.y,.001,.999)));
  float edge=1.-smoothstep(.9,1.18,page.y);
  vec3 pigment=art.rgb;
  vec3 sky=mix(pigment,vec3(pigment.r*.82+.035,pigment.g*.94+.082,pigment.b*.89+.082),.71);
  vec3 daylight=linearRGB(sky);
  float sun=max(0.,dot(dir,sunDir));
  daylight+=sunColour()*(.15*pow(sun,28.)+.35*pow(sun,200.)+2.5*smoothstep(.99968,.99996,sun));
  vec3 coastAir=linearRGB(mix(vec3(.70,.837,.855),vec3(.88,.86,.75),.44*pow(sun,10.)));
  daylight=mix(coastAir,daylight,smoothstep(0.,.114,dir.y));
  return mix(source,daylight,light*edge);
}
