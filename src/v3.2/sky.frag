uniform mat3 cameraBasis;
uniform float aspectRatio, tanFov;
varying vec2 screenPoint;
#include <weather_noise>
#include <harbour_light>
#include <ensemble_world>

uniform highp sampler3D volumeNoise;
#ifdef KAISEI_37
uniform float overlookYaw;
#endif

// A shallow cumulus layer in kilometre-scale coordinates. Sampling the density
// along the sun as well as the viewing ray gives the cloud base its own shadow.
float cloudDensity(vec3 p,float cover) {
  float h=(p.y-1.25)/1.60;
  float profile=smoothstep(-.02,.16,h)*(1.-smoothstep(.32,1.,h));
  #ifdef KAISEI_TOWN
  float drift=motionTime;
  #else
  float drift=clockTime;
  #endif
  vec3 q=p*vec3(.095,.142,.096)+vec3(.19-drift*.00055,.34,.71+drift*.00019);
  vec3 shape=texture(volumeNoise,q).rgb;
  float erosion=texture(volumeNoise,q*2.81+vec3(.21,.57,.38)).g;
  float edge=shape.r-.16*(1.-shape.g)-.095*(1.-erosion)+.12*profile;
#ifdef KAISEI_33
  edge+=.076*(texture(volumeNoise,q*5.26+vec3(.39,.24,.56)).g-.5);
#endif
  return clamp((edge-cover)*5.8,0.,1.)*profile;
}
float cloudThreshold() {
  float split=.35*smoothstep(100.48,101.15,clockTime)+.65*smoothstep(101.15,101.72,clockTime);
  #ifdef KAISEI_TOWN
  if(walking>.5)split=day;
  #endif
  return mix(.346,.535,split*(1.-.78*night));
}
vec3 skyColour(vec3 dir) {
  float clear=clearing(), facing=max(0.,dot(dir,sunDir)), h=max(.001,dir.y);
  vec3 base=skyBase(dir);
  float opening=smoothstep(.77,.98,dot(dir,normalize(vec3(-.04,.31,-1.))));
  float threshold=cloudThreshold()+(.012+.164*clear)*opening;
#ifdef KAISEI_38
  threshold+=terraceView*clear*(.082+.095*opening);
#endif
  float entrance=1.25/h, exitT=min(2.85/h,33.);
  float opacity=0., sunlight=0.;
  if(entrance<exitT && dir.y>.025){
#ifdef KAISEI_33
    const int layers=24;
#else
    const int layers=16;
#endif
    float ds=(exitT-entrance)/float(layers);
    for(int i=0;i<layers;i++){
      vec3 p=dir*(entrance+(float(i)+.5)*ds);
      float d=cloudDensity(p,threshold);
      if(d>.003){
        float blocker=.64*cloudDensity(p+sunDir*.30,threshold)+.36*cloudDensity(p+sunDir*.77,threshold);
        float transmission=exp(-3.2*blocker);
        float weight=(1.-opacity)*(1.-exp(-d*ds*2.9));
        sunlight+=weight*transmission;
        opacity+=weight;
        if(opacity>.986)break;
      }
    }
  }
  float lit=clamp(sunlight/max(.002,opacity),0.,1.);
  opacity*=smoothstep(.028,.112,h)*(1.-.58*smoothstep(7.,26.,entrance));
#ifdef KAISEI_33
  opacity*=mix(.08,1.,smoothstep(.075,.30,h));
  // Distant banks have a broad, nearly level base. Defining them on the
  // sphere avoids stretching the last samples of the overhead cloud layer.
  float azimuth=atan(dir.x,-dir.z);
  vec2 bearing=vec2(sin(azimuth),cos(azimuth));
  #ifdef KAISEI_TOWN
  float drift=motionTime;
  #else
  float drift=clockTime;
  #endif
  float distant=wash(bearing*3.15+vec2(drift*.0031,1.8));
  float scallop=wash(bearing*15.6+vec2(4.6,drift*.004));
  float top=.055+.165*smoothstep(.35,.72,distant)+.036*(scallop-.5);
  #ifdef KAISEI_38
  if(terraceView>.5)top=.049+.23*top+.016*(noise2(bearing*47.+1.9)-.5);
  if(waterView>.5)top=.04+.48*top+.012*(scallop-.5);
  #endif
  float bank=smoothstep(.025,.063,h)*(1.-smoothstep(top-.008,top+.011,h));
  bank*=smoothstep(.38,.62,distant)*(.65+.35*scallop)*clear;
  #ifdef KAISEI_38
  bank*=1.-.48*terraceView;
  bank*=1.-.42*waterView;
  #endif
  vec3 lowCloud=mix(vec3(.53,.68,.75),vec3(.99,.90,.77),smoothstep(.055,top+.015,h));
  base=mix(base,lowCloud,bank*.72);
#endif
#if CEL
  float mid=smoothstep(.38,.46,lit),top=smoothstep(.72,.78,lit);
  vec3 under=mix(vec3(.47,.58,.71),vec3(.61,.77,.87),clear);
  vec3 middle=mix(vec3(.63,.72,.81),vec3(.85,.91,.94),clear);
  vec3 bright=mix(vec3(.79,.84,.86),vec3(1.,.978,.88),clear);
  vec3 clouds=linearRGB(mix(mix(under,middle,mid),bright,top));
  float cover=mix(opacity,smoothstep(.055,.68,opacity),.55);
#else
  vec3 ambient=mix(vec3(.16,.21,.27),vec3(.29,.38,.49),clear);
  vec3 clouds=ambient+sunColour()*mix(.38,.85,clear)*(.17+.83*lit);
#ifdef KAISEI_33
  float lace=smoothstep(.10,.62,opacity)*(1.-smoothstep(.59,.98,opacity));
  clouds+=vec3(.24,.255,.24)*clear*lace*(.45+.55*lit);
#endif
  float cover=opacity;
#endif
  clouds=mix(clouds,base,.24*(1.-smoothstep(.04,.20,h)));
  vec3 col=mix(base,clouds,cover);
#ifdef KAISEI_40
  float rimLight=exp(-8.*abs(dir.y-.085))*(.52+.48*max(0.,dot(dir,sunDir)));
  col+=rimLight*(musicColour.y*vec3(.042,.058,.068)+musicColour.z*vec3(.095,.058,.026));
#endif
  float disc=smoothstep(.99974,.99995,facing), haze=pow(facing,24.)*.18+pow(facing,280.)*.43;
#if CEL
  col+=sunColour()*(haze*.35+disc*.72)*(1.-opacity)*clear;
#else
  col+=sunColour()*(haze+2.95*disc)*(1.-opacity)*clear;
#endif
#ifdef KAISEI_33
  float openingLight=smoothstep(100.82,101.20,clockTime)*(1.-smoothstep(101.25,102.14,clockTime));
  col+=sunColour()*openingLight*(.15*pow(facing,9.)+.14*pow(facing,65.));
#endif
  float az=atan(dir.x,-dir.z);
  float trailY=.21+.105*(az+.26)+.017*cos(az*1.6);
  float trail=exp(-abs(asin(clamp(dir.y,-1.,1.))-trailY)/(.0013+.0013*smoothstep(-.7,.60,az)));
  col=mix(col,linearRGB(vec3(.99,.97,.88)),.65*clear*trail*(1.-.85*opacity)*smoothstep(-.98,-.7,az)*(1.-smoothstep(.44,.65,az)));
  vec2 stars=vec2(az,asin(clamp(dir.y,-1.,1.)))*126.;
  #ifdef KAISEI_37
  float twin=smoothstep(183.6,186.4,clockTime)*(1.-smoothstep(195.0,199.1,clockTime));
  if(twin>.001){
    float elevation=asin(clamp(dir.y,-1.,1.));
    vec3 blue=linearRGB(mix(vec3(.67,.79,.84),vec3(.20,.42,.63),smoothstep(.025,.72,h)));
    col=mix(col,blue,twin*(.37+.32*smoothstep(.045,.21,h)));
    for(int i=0;i<2;i++){
      float lane=float(i),tip=.66-(clockTime-184.1)*.174+.34*lane;
      float bearing=az+overlookYaw,behind=bearing-tip,alt=.405-.31*bearing-.178*lane;
      float rough=.63*noise2(vec2(az*94.,9.3+lane))+.37*noise2(vec2(az*185.,clockTime*.15));
      float width=(.0023+.0059*smoothstep(0.,.66,behind))*(.70+.82*rough)*(1.-.27*lane);
      float dy=elevation-alt-.0027*(rough-.5)*smoothstep(0.,.34,behind);
      float smoke=exp(-dy*dy/(width*width))*smoothstep(-.006,.007,behind)*(1.-smoothstep(.95,1.48,behind));
      vec2 d=vec2(behind,dy)*vec2(1.,1.15);
      float head=exp(-dot(d,d)*22000.)+.56*exp(-dot(d,d)*3900.);
      col=mix(col,vec3(.96,.91,.84),smoke*twin*(.84-.21*lane));
      col+=vec3(1.,.78,.61)*head*twin;
    }
  }
  #endif
  float star=1.-smoothstep(.014,.042+fwidth(stars.y)*.4,length(fract(stars)-vec2(.22+.56*hash21(floor(stars)))));
  return col+vec3(.7,.8,1.)*star*step(.96,hash21(floor(stars)+7.))*night*smoothstep(.12,.45,h);
}

// Surface slope of an irregular wind wave packet. Each band is attenuated
// over its pixel footprint, so no unresolved ripples survive at the horizon.
vec2 waveSlope(vec2 p,vec2 wind,float scale,float strength,float travel,float footprint) {
  vec2 across=vec2(-wind.y,wind.x);
  vec2 q=vec2(dot(p,wind)*scale+travel,dot(p,across)*scale*.31);
  vec2 i=floor(q),f=fract(q),u=f*f*(3.-2.*f);
  float a=hash21(i),b=hash21(i+vec2(1,0)),c=hash21(i+vec2(0,1)),d=hash21(i+1.);
  vec2 grad=6.*f*(1.-f)*vec2(mix(b-a,d-c,u.y),mix(c-a,d-b,u.x));
  return strength*(wind*grad.x+across*.31*grad.y)*(1.-smoothstep(.24,1.0,scale*footprint));
}
#ifdef KAISEI_38
#include <bay_water>
#endif
vec3 seaColour(vec3 dir,float dist) {
  #ifdef KAISEI_38
  if(waterView>.5)return bayWater(dir,dist);
  #endif
  vec2 p=eye.xz+dir.xz*min(dist,3200.);
  float clear=clearing(),t=clockTime;
  #ifdef KAISEI_TOWN
  t=motionTime;
  #endif
  float footprint=max(length(dFdx(p)),length(dFdy(p)));
  vec2 warp=vec2(noise2(p*.062+vec2(.018*t,1.)),noise2(p*.085+vec2(3.,-.022*t)))*2.7;
  vec2 g=waveSlope(p+warp,vec2(.42,.908),.092,.041,.17*t,footprint)
        +waveSlope(p+warp,vec2(.25,.968),.37,.097,.41*t,footprint)
        +waveSlope(p-warp,vec2(-.62,.785),.79,.058,-.61*t,footprint)
        +waveSlope(p+2.3*warp,vec2(.13,.992),1.91,.041,.97*t,footprint)
        +waveSlope(p-warp,vec2(-.52,.854),4.58,.024,-1.38*t,footprint);
#ifdef KAISEI_33
  // A cross-swell and short capillary waves break the sun path into flecks.
  g+=waveSlope(p+.6*warp,vec2(.93,.367),1.59,.052,-.72*t,footprint)
    +waveSlope(p-warp,vec2(.85,-.527),3.41,.030,1.13*t,footprint);
  float shortWaves=(1.-smoothstep(.032,.17,footprint))*(.55+.45*noise2(p*.64+3.2));
  g+=shortWaves*(.043*vec2(.78,.625)*cos(dot(p,vec2(8.3,6.65))-2.36*t+1.2*warp.x)
                +.028*vec2(-.57,.82)*cos(dot(p,vec2(-12.4,17.8))+3.02*t+.95*warp.y));
#endif
#ifdef KAISEI_40
  // Fixed points on the water retain parallax as the lens banks around the plane.
  vec2 openAnchor=mix(vec2(-5.,-67.),vec2(23.,-49.),smoothstep(116.,124.,t));
  if(t>185.)openAnchor=mix(vec2(6.,-63.),vec2(-12.,-134.),smoothstep(201.,223.,t));
  vec2 scorePoint=scoreSeaPoint(p,openAnchor,2.75,vec2(.96,.28));
  float onSea=smoothstep(102.,106.,t)*(1.-smoothstep(160.,360.,dist));
  g+=vec2(-.28,.96)*bassSlope(scorePoint)*onSea;
#endif
  #ifdef KAISEI_42
  g+=crossingRipples(p,footprint);
  #endif
  vec3 n=normalize(vec3(-g.x,1.,-g.y)),reflected=reflect(dir,n);
  float fres=pow(1.-clamp(dot(-dir,n),0.,1.),4.);
  float along=max(0.,dot(normalize(dir.xz),normalize(sunDir.xz)));
  float lane=pow(along,30.);
  float broad=wash(p*vec2(.037,.059)+vec2(.014*t,-.026*t));
  float cap=smoothstep(.052,.132,g.y+.25*g.x)*smoothstep(.35,.58,broad);
  float farHaze=smoothstep(125.,1450.,dist);
  float mainCoast=-27.-4.*(1.-exp(-p.x*p.x/220.))-max(0.,abs(p.x)-26.)*.62+1.2*sin(p.x*.15);
  float k=clamp((abs(p.x)-23.5)/3.7,0.,25.);
  float coastDist=abs(p.y-mainCoast);
  if(abs(p.x)>23.5 && abs(p.x)<113.)coastDist=min(coastDist,abs(p.y-(-45.5-k*.85+4.6*sin(k*.42)+1.3*sin(k*.92))));
  float surge=.52+.45*sin(t*1.3+p.x*.53+1.4*broad);
  float foam=(1.-smoothstep(.1,.86,abs(coastDist-surge)))*smoothstep(.35,.57,broad+.36*cap);
#if CEL
  vec3 deep=mix(vec3(.28,.45,.56),vec3(.057,.58,.71),clear);
  vec3 jade=mix(vec3(.42,.60,.65),vec3(.17,.78,.80),clear);
  vec3 base=mix(deep,jade,.24+.69*smoothstep(.43,.56,broad));
#if BACKLIGHT
  base=mix(base,vec3(.37,.53,.64),.53*clear);
#endif
  vec3 col=linearRGB(base);
  col=mix(col,skyBase(reflected),fres*.16);
  vec3 glitter=linearRGB(mix(vec3(.94,1.,.94),vec3(1.,.86,.58),float(BACKLIGHT)));
  col=mix(col,glitter,cap*(.15+.68*lane)*(.24+.76*clear));
  col+=sunColour()*.11*lane*fres*clear;
#else
  vec3 body=mix(vec3(.024,.079,.095),mix(vec3(.010,.203,.198),vec3(.008,.098,.16),smoothstep(18.,200.,dist)),clear);
#if BACKLIGHT
  body=mix(body,vec3(.018,.087,.114),.61*clear);
#endif
#ifdef KAISEI_33
  float coastal=(.35+.65*(1.-lane))*(1.-smoothstep(38.,195.,dist));
  body=mix(body,mix(vec3(.010,.188,.218),vec3(.013,.313,.303),broad),coastal*.76*clear);
#endif
  vec3 env=skyBase(reflected);
  if(reflected.y>.09){
    float cloud=cloudDensity(reflected*(1.7/reflected.y),cloudThreshold());
    env=mix(env,vec3(.53,.59,.63),.61*cloud);
  }
  #ifdef KAISEI_42
  vec3 col=seaOptics(body*(.76+.49*broad),env,p,dir,n,footprint,clear);
  #else
  vec3 col=mix(body*(.76+.48*broad),env,.115+.39*fres);
  float shine=pow(max(0.,dot(reflected,sunDir)),mix(520.,110.,farHaze));
#ifdef KAISEI_33
  float breakup=mix(.63+.45*noise2(p*vec2(2.9,2.2)+vec2(.32*t,-.19*t)),1.,smoothstep(.035,.23,footprint));
  shine*=breakup;
#endif
  col+=sunColour()*(shine*2.30+cap*lane*.44+pow(along,80.)*fres*.085)*(.075+.925*clear);
  col+=vec3(.058,.091,.085)*cap*.59;
  #endif
#endif
  col=mix(col,linearRGB(vec3(.86,.93,.88)),foam*.71);
#ifdef KAISEI_34
  vec2 jet=normalize(vec2(.92,-.392)),fromLight=p-vec2(14.,-100.);
  float wall=length(fromLight-jet*clamp(dot(fromLight,jet),-2.7,71.));
  float runup=.45+.34*sin(1.42*t+dot(fromLight,jet)*.55)+.32*broad;
  float washLine=exp(-2.4*abs(wall-3.22-runup))*(.20+.80*smoothstep(.35,.68,broad+g.y));
  col=mix(col,linearRGB(vec3(.82,.91,.86)),.72*washLine*clear);
#endif
  col=mix(col,skyBase(vec3(normalize(dir.xz).x,.015,normalize(dir.xz).y)),farHaze*.26);
#ifdef KAISEI_38
  if(terraceView>.5){
    float deep=smoothstep(50.,670.,dist);
    vec3 bay=linearRGB(mix(vec3(.14,.76,.78),vec3(.075,.505,.69),deep));
    bay*=.92+.16*broad;
    vec2 swell=vec2(dot(p,vec2(.87,.49))*.145,dot(p,vec2(-.49,.87))*.74);
    float swellScale=max(length(dFdx(swell)),length(dFdy(swell)));
    float shoal=wash(p*vec2(.046,.022)+.56*warp);
    float broken=noise2(swell+vec2(.19*t,-.35*t)+warp*.52);
    float crest=smoothstep(.53,.85,broken)*(1.-smoothstep(.27,1.1,swellScale));
    bay*=.88+.22*shoal;
    bay+=vec3(.067,.130,.125)*crest*(.38+.62*shoal)+vec3(.035,.058,.053)*cap*(1.-.7*deep);
    #ifdef KAISEI_42
    vec3 shelf=seaOptics(bay*.86,skyBase(reflected),p,dir,n,footprint,clear);
    col=mix(col,shelf,.61*clear);
    #else
    col=mix(col,bay,.80*clear);
    #endif
  }
#endif
#ifdef KAISEI_40
  col=mix(col,scoredSea(col,scorePoint),onSea);
#endif
  return mix(col,vec3(.063,.091,.149)+cap*.035,night*.83);
}
void main(){
  vec3 dir=normalize(cameraBasis*vec3(screenPoint.x*aspectRatio*tanFov,screenPoint.y*tanFov,-1.));
  vec3 col;
  if(dir.y<-.00001 && eye.y>0.){
    float distanceToSea=eye.y/-dir.y;
    col=seaColour(dir,distanceToSea);
#ifdef KAISEI_33
    float aerial=(1.-smoothstep(.001,.052,-dir.y))*.57;
#ifdef KAISEI_38
    if(terraceView>.5)aerial=(1.-smoothstep(.001,.013,-dir.y))*.27;
#endif
    col=mix(col,skyBase(vec3(dir.x,.012,dir.z)),aerial);
#endif
    float horizon=smoothstep(.0001,max(.0016,fwidth(dir.y)*2.4),-dir.y);
    col=mix(skyBase(dir),col,horizon);
#ifdef KAISEI_34
    float seaAir=exp(58.*dir.y)*smoothstep(100.80,101.64,clockTime)*(1.-night);
    vec3 rim=linearRGB(mix(vec3(.70,.837,.855),vec3(.88,.86,.75),.44*pow(max(0.,dot(dir,sunDir)),10.)));
    col=mix(col,rim,seaAir);
#endif
  }else {
    col=skyColour(dir);
#ifdef KAISEI_34
    col=summerBank(col,dir);
#endif
  }
  #ifdef KAISEI_42
  col=returnAir(col,dir);
  #endif
  #ifdef SUMMER_BAY
  if(dir.y>0.)col=channelSky(col,dir);
  #endif
  #ifdef RAIN_TERRACE
  #ifdef KAISEI_TOWN
  if(terraceView>.5&&shower>.001)col=mix(col,rainHorizon(col,dir),smoothstep(0.,.44,shower));
  #else
  if(terraceView>.5)col=rainHorizon(col,dir);
  #endif
  #endif
  gl_FragColor=vec4(arcadeMist(col,dir,240.),0.);
}
