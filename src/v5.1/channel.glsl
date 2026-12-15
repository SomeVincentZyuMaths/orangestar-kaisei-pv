// Keep the cobalt sky dense away from the sun and warm the light on
// the cloud shoulders. Work in scene linear before the film transform.
vec3 channelSky(vec3 col,vec3 ray){
  float clear=clearing();
  float light=pow(max(0.,dot(ray,sunDir)),9.);
  float blue=smoothstep(.055,.40,col.b-col.r)*smoothstep(.01,.45,ray.y);
  col*=mix(vec3(1.),vec3(.80,.955,1.075),blue*clear);
  return col+clear*light*vec3(.097,.047,.014)*smoothstep(.19,.75,luma(col));
}

vec3 channelWater(vec3 col,vec2 p,vec3 ray,vec3 n,vec2 slope,float px,float dist,float shore,float bed){
  #ifdef KAISEI_TOWN
  float t=motionTime;
  #else
  float t=clockTime;
  #endif
  float along=abs(p.x)-65.;
  vec2 bank=vec2(along/45.,(p.y+57.+.18*along)/9.7);
  float a=atan(bank.y,bank.x);
  float radius=1.+.043*sin(7.*a)+.018*cos(19.*a);
  float margin=(length(bank)-radius)*mix(10.,24.,pow(abs(cos(a)),8.));
  float toe=min(margin,shore-4.);
  float near=1.-smoothstep(-1.,9.,toe+bed*2.);
  vec2 shifted=p+.63*slope+.16*(bed-.5);
  float direct=shadowAt(vec3(shifted.x,0.,shifted.y),vec3(0.,1.,0.));
  float water=smoothstep(.014,.12,-ray.y);
  float detail=1.-smoothstep(.15,1.45,px);
  float reef=wash(p*.43+vec2(.036*t,bed*3.));
  vec3 sand=mix(vec3(.013,.22,.24),vec3(.056,.59,.45),smoothstep(.23,.81,reef));
  col=mix(col*vec3(.83,1.035,1.20),sand,near*.54*water);
  col*=mix(vec3(.58,.73,.81),vec3(1.),direct);
  float foam=wash(p*vec2(1.8,2.7)+vec2(-.21,.24)*t);
  float crest=margin-1.4-1.16*sin(t*1.33+bed*5.)-1.72*(foam-.5);
  float lace=exp(-abs(crest)*1.73)+.42*exp(-abs(crest-2.3)*3.4);
  col=mix(col,vec3(.71,.91,.88),detail*lace*smoothstep(.24,.74,foam+.13*bed));
  // Backwash curls around the curved toe of the lighthouse. Vary the width
  // along the breakwater rather than tracing the same white stripe twice.
  float runup=shore-5.22-1.52*(reef-.44)-.46*sin(1.8*t+12.*bed);
  float streak=abs(runup+1.17*(foam-.5));
  float line=1.-smoothstep(.02,.27+px,streak);
  float drops=noise2(p*10.+slope*2.);
  float spray=smoothstep(.43,.71,foam+.35*(drops-.4))*exp(-.93*streak);
  float froth=clamp(.64*line+.78*spray+.28*exp(-abs(runup-1.1)*4.)*foam,0.,.94);
  col=mix(col,vec3(.72,.94,.93),froth*detail);
  // Keep surface structure where the reflected sky becomes a solid colour.
  float textureBand=wash(p*vec2(1.5,3.9)+2.*slope+vec2(.22*t,.37*t));
  float filaments=wash(p*vec2(4.6,11.1)+slope*3.+vec2(.39*t,-.47*t));
  float grain=mix(textureBand,filaments,.45*(1.-smoothstep(.032,.11,px)));
  float crestLight=smoothstep(.50,.79,grain+.58*slope.y);
  col*=1.+detail*(.39*(grain-.51)+.18*(bed-.51));
  col+=detail*vec3(.039,.094,.088)*crestLight;
  // The reflected sun splits into short streaks along each moving wave.
  // Broaden them with distance so subpixel crests don't blink on and off.
  float sun=max(0.,dot(reflect(ray,n),sunDir));
  float lane=pow(sun,mix(95.,560.,detail));
  float spark=pow(sun,mix(370.,2200.,detail));
  float tips=smoothstep(.085,.20,slope.x*.63-slope.y)*smoothstep(.43,.73,grain);
  float flicker=smoothstep(.53,.75,filaments+.62*slope.x)*smoothstep(.87,.998,sun);
  float laneWidth=dot(normalize(ray.xz),normalize(sunDir.xz));
  float path=.12+.88*smoothstep(.93,.995,laneWidth);
  float resolved=1.-smoothstep(.11,.41,px);
  col+=direct*resolved*path*flicker*flicker*vec3(1.02,.91,.64);
  col+=direct*water*(vec3(1.,.86,.57)*(.28*lane+1.37*spark)*(.16+.84*detail)
       +vec3(.16,.30,.36)*tips*detail);
  return mix(col,col*vec3(.80,.91,1.03),smoothstep(48.,175.,dist)*water);
}
