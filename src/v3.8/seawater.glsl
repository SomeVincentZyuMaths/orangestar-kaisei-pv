uniform sampler2D reflectionMap;
uniform mat4 reflectionVP;
uniform float hasReflection;

vec3 bayWater(vec3 ray,float dist){
  #ifdef KAISEI_TOWN
  float t=motionTime;
  #else
  float t=clockTime;
  #endif
  vec2 p=eye.xz+ray.xz*min(dist,2400.);
  float px=max(length(dFdx(p)),length(dFdy(p)));
  vec2 eddy=vec2(wash(p*.086+vec2(t*.018,1.6)),wash(p*.063-vec2(.7,t*.021)))-.5;
  vec2 q=p+4.1*eddy;
  vec2 slope=waveSlope(q,vec2(.77,.638),.26,.075,.39*t,px)
    +waveSlope(p-2.1*eddy,vec2(-.85,.527),.40,.066,-.49*t,px)
    +waveSlope(q,vec2(.37,.929),.94,.072,.77*t,px)
    +waveSlope(p+eddy,vec2(.94,-.341),1.93,.045,-.95*t,px)
    +waveSlope(q,vec2(-.56,.829),4.37,.026,1.48*t,px);
  vec2 chop=q+1.8*vec2(noise2(p*.96+vec2(.21*t,0.)),noise2(p*.77+vec2(3.,-.18*t)));
  slope+=waveSlope(chop,vec2(.71,.704),2.72,.077,-1.18*t,px)
        +waveSlope(chop,vec2(-.38,.925),5.76,.054,1.35*t,px);
  float micro=(1.-smoothstep(.055,.22,px))*(.43+.44*noise2(q*.73));
  slope+=micro*(.038*vec2(.76,.65)*cos(dot(chop,vec2(7.9,6.72))-1.83*t)+
                .022*vec2(-.43,.90)*cos(dot(chop,vec2(-8.,16.7))+2.02*t));
#ifdef KAISEI_40
  bool atWall=t>200.;
  vec2 tangent=atWall?vec2(.92,-.392):vec2(.969,.247);
  vec2 musicPoint=scoreSeaPoint(p,atWall?vec2(10.3,-92.5):vec2(-6.4,-53.4),atWall?1.93:1.30,tangent);
  // The broad swell crosses the foreground; the plucked crests sit farther
  // out, beside the hull or the lighthouse, above the expanded score.
  vec2 upperWater=scoreSeaPoint(p,atWall?vec2(8.,-100.2):vec2(-13.1,-60.7),atWall?1.75:1.37,tangent);
  slope+=vec2(atWall?.392:-.247,atWall?.92:.969)*bassSlope(musicPoint);
#endif
  #ifdef KAISEI_42
  slope+=crossingRipples(p,px);
  #endif
  vec3 n=normalize(vec3(-slope.x,1.,-slope.y)),R=reflect(ray,n);
  float fres=pow(1.-clamp(dot(-ray,n),0.,1.),3.5);
  vec2 fromJet=p-vec2(14.,-100.),axis=normalize(vec2(.92,-.392));
  float along=dot(fromJet,axis),shore=length(fromJet-axis*clamp(along,.18,74.));
  float bed=wash(p*.10+eddy*1.3),nearBank=1.-smoothstep(3.8,15.2,shore);
  float distant=smoothstep(30.,195.,dist);
  vec3 body=linearRGB(mix(vec3(.090,.525,.565),vec3(.070,.395,.535),distant));
  body=mix(body,linearRGB(mix(vec3(.14,.58,.56),vec3(.28,.70,.66),bed)),nearBank*.87);
  vec3 env=skyBase(R);
  float sunlane=pow(max(0.,dot(ray.xz/max(.001,length(ray.xz)),normalize(sunDir.xz))),18.);
  #ifdef KAISEI_42
  vec3 col=seaOptics(body*(.86+.28*bed),env,p,ray,n,px,clearing());
  #else
  vec3 col=mix(body*(.88+.23*bed),env,.105+.42*fres);
  #endif
  if(hasReflection>.5&&mirrorPass<.5){
    vec4 projected=reflectionVP*vec4(p.x,0.,p.y,1.);
    vec2 uv=projected.xy/max(.001,projected.w)*.5+.5;
    vec2 drift=vec2(slope.x*.074,slope.y*.099)*(1.-.32*distant);
    vec4 sampleA=texture2D(reflectionMap,clamp(uv+drift,.001,.999));
    vec4 sampleB=texture2D(reflectionMap,clamp(uv+drift*.61+vec2(.0013,-.0010),.001,.999));
    vec4 seen=.63*sampleA+.37*sampleB;
    float edge=min(min(uv.x,uv.y),min(1.-uv.x,1.-uv.y));
    col=mix(col,seen.rgb,seen.a*(.25+.26*fres)*(.69+.31*noise2(q*2.13+vec2(0.,t*.31)))*smoothstep(.0,.035,edge));
  }
  float ripple=noise2(p*vec2(2.16,2.89)+t*vec2(.24,-.18));
  #ifndef KAISEI_42
  float sheen=pow(max(dot(R,sunDir),0.),mix(330.,105.,distant));
  col+=sunColour()*(2.10*sheen+.095*sunlane*fres*(.78+.22*ripple));
  float tiny=smoothstep(.11,.23,slope.x+.48*slope.y)*(.12+.88*sunlane)*(1.-.78*distant);
  col+=vec3(.19,.24,.19)*tiny;
  #endif
  // A weak contact shadow follows the moored hull. No propulsion wake.
  #ifdef SUMMER_BAY
  vec2 h=(p-vec2(-23.5,-64.))/.86;
  #else
  vec2 h=p-vec2(-10.,-59.);
  #endif
  vec2 local=vec2(dot(h,vec2(.969,.247)),dot(h,vec2(-.247,.969)));
  float footprint=length((local-vec2(.12,.05))*vec2(.30,1.10));
  col*=1.-.29*(1.-smoothstep(.66,1.73,footprint));
  float bow=exp(-8.*abs(footprint-1.-.055*sin(1.42*t+local.x*1.8)));
  col+=vec3(.16,.20,.16)*bow*smoothstep(.39,.67,ripple);
  // Long swells break first on the outer stones. The backwash dissolves into
  // separate threads as it moves away from the toe of the wall.
  float s=along+.76*eddy.x,phase=.75*t+s*.36+1.2*sin(s*.46);
  float irregular=1.42*(wash(vec2(s*.68,.7))-.5)+.52*(bed-.5);
  float toe=shore-4.48-irregular,crest=.52+.47*sin(phase);
  float foamNoise=wash(p*vec2(1.12,.80)+vec2(-.14*t,.24*t));
  float mainLine=exp(-3.7*abs(toe-crest-.78*(foamNoise-.5)));
  float recede=exp(-4.2*abs(toe-1.62-crest*.60-1.11*(foamNoise-.5)));
  float froth=(.74*mainLine+.34*recede)*smoothstep(.28,.65,foamNoise+.12*sin(phase));
  froth+=.34*exp(-.91*abs(toe+.28))*smoothstep(.50,.69,foamNoise);
#ifdef KAISEI_40
  if(atWall)froth+=shoreAccent(toe,along,foamNoise)*smoothstep(-3.,1.,along);
  col=scoredSea(col,upperWater);
#endif
  col=mix(col,linearRGB(vec3(.84,.92,.87)),clamp(froth,0.,.83));
  #ifdef SUMMER_BAY
  col=channelWater(col,p,ray,n,slope,px,dist,shore,bed);
  #endif
  return mix(col,skyBase(vec3(ray.x,.012,ray.z)),smoothstep(175.,1250.,dist)*.26);
}
