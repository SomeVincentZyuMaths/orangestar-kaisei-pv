// Both sets use the same world-space wind and optical response. Colours in
// the water and harbour functions are linear, including reflected skylight.
vec2 crossingRipples(vec2 p,float footprint){
  vec2 wind=normalize(vec2(.79,.61)),crosswind=vec2(-wind.y,wind.x);
  vec2 q=vec2(dot(p,wind),dot(p,crosswind));
  float front=wash(p*.077+vec2(.013*clockTime,-.009*clockTime));
  float phase=q.x*.68+4.8*wash(q*vec2(.14,.20)+front)+1.5*sin(q.y*.25)-.95*clockTime;
  float swell=.023*sin(phase)+.014*sin(1.73*phase+.53*q.y);
  float fine=1.-smoothstep(.025,.19,footprint);
  float chop=.027*sin(q.y*7.2+.7*sin(phase)+clockTime*1.6);
  return wind*swell*(1.-smoothstep(.21,1.46,footprint))+crosswind*chop*fine*(.44+.67*front);
}
vec3 seaOptics(vec3 body,vec3 sky,vec2 p,vec3 ray,vec3 normal,float footprint,float daylight){
  vec3 v=-ray,h=normalize(v+sunDir);
  float nv=clamp(dot(normal,v),.012,1.),nh=max(.04,dot(normal,h));
  float unresolved=smoothstep(.025,.8,footprint);
  float viewAngle=mix(sqrt(nv*nv+.105*.105),sqrt(ray.y*ray.y+.19*.19),.84*unresolved);
  float f=.0204+.9796*pow(clamp(1.-viewAngle,0.,1.),5.);
  vec3 tangent=normalize(vec3(.80,0.,.60)-normal*dot(normal,vec3(.80,0.,.60)));
  vec3 bitangent=cross(normal,tangent);
  vec2 slope=vec2(dot(h,tangent),dot(h,bitangent))/nh;
  float fetchWind=wash(p*.085+vec2(clockTime*.023,-clockTime*.014));
  vec2 rough=mix(vec2(.062,.038),vec2(.137,.094),fetchWind)+vec2(.050,.043)*unresolved;
  vec2 delta=slope/rough;
  float density=exp(-dot(delta,delta))/(3.14159*rough.x*rough.y*pow(nh,4.));
  float fh=.0204+.9796*pow(1.-max(0.,dot(v,h)),5.);
  float glint=density*fh/(4.*nv+.42);
  // Roughness only redistributes the sky and solar reflections. The broad
  // surface between glints retains the blue-green light from inside the water.
  float front=dot(normal,normalize(vec3(-.45,.61,-.63)));
  vec3 water=body*(.79+.25*front+.13*fetchWind);
  vec3 color=mix(water,sky,clamp(f*(.73+.12*unresolved),.016,.79));
  float light=(1.-exp(-.45*glint))*(.105+.48*(1.-unresolved))*(.46+.77*fetchWind);
  return color+vec3(1.,.88,.70)*light*(.06+.94*daylight);
}
vec3 returnAir(vec3 color,vec3 direction){
  float evening=smoothstep(232.,251.,clockTime);
  float horizon=exp(-6.8*abs(direction.y-.075));
  float facing=max(0.,dot(direction,sunDir));
  color*=mix(vec3(1.),vec3(.95,.98,1.045),evening*smoothstep(.12,.74,direction.y));
  return color+vec3(.13,.069,.027)*evening*horizon*(.14+.86*pow(facing,5.));
}
vec3 limewash(vec3 color,vec3 pos,vec3 n,float sun,float day){
  vec2 wall=abs(n.x)>abs(n.z)?pos.zy:pos.xy;
  if(n.y>.66)wall=pos.xz;
  float mineral=wash(wall*vec2(1.25,1.7))-.5;
  float runoff=wash(wall*vec2(7.1,1.02)+.77*mineral)-.5;
  float pore=noise2(wall*41.)-.5;
  float nearDetail=1.-smoothstep(.14,.70,max(fwidth(wall.x),fwidth(wall.y))*13.);
  color*=1.+.12*mineral+.095*runoff+.049*pore*nearDetail;
  float shade=1.-sun*max(0.,dot(n,sunDir));
  color*=mix(vec3(1.025,1.012,.99),vec3(.84,.925,1.035),shade*(.56+.23*day));
  float upward=clamp(.50-.50*n.y,0.,1.);
  return color+vec3(.023,.033,.036)*upward*shade*(.34+.66*day);
}
vec3 paperLight(vec3 color,vec3 base,vec3 obj,vec3 n,vec3 v,float exposure){
  float arrival=smoothstep(235.,248.,clockTime),width=max(.018,(obj.z+1.24)*.509);
  float panel=abs(obj.x)/width;
  float fold=exp(-abs(panel-.148)*27.),rim=exp(-abs(panel-.925)*47.);
  float through=clamp(.5-.5*dot(v,sunDir),0.,1.),top=clamp(.5+.5*n.y,0.,1.);
  float side=smoothstep(-.12,.82,dot(n,normalize(vec3(-.78,.32,-.52))));
  vec3 lit=base*(vec3(.38,.47,.59)*(.66+.32*top)+vec3(.87,.58,.30)*side*exposure)
          +base*vec3(.28,.206,.124)*through*(.45+.55*top);
  float fibre=wash(obj.xz*vec2(42.,17.))-.5;
  float hem=exp(-abs(panel-.775)*62.);
  lit*=1.+.057*fibre-.24*fold-.065*hem;
  lit+=vec3(.20,.139,.066)*rim*(.23+.77*side);
  return mix(color,lit,.24+.55*arrival);
}
