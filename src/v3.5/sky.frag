uniform mat3 cameraBasis;
uniform float aspectRatio,tanFov;
uniform highp sampler3D volumeNoise;
varying vec2 screenPoint;
#ifdef KAISEI_36
uniform float twilight;
#endif
#include <weather_noise>
#include <harbour_light>

float density(vec3 p,vec3 local){
  vec3 q=p*vec3(.0026,.0035,.0029)+vec3(clockTime*.00052,.48,.15);
  vec3 a=texture(volumeNoise,q).rgb,b=texture(volumeNoise,q*2.69+.24).rgb;
  float broad=.69*a.r+.22*a.g+.09*b.g;
  float shape=.82-dot(local,local)*.68+2.25*(broad-.49)+.21*(b.b-.5);
  float base=smoothstep(29.,66.,p.y+18.*(a.g-.50));
  return max(0.,shape-.40)*base;
}
void bank(inout vec3 sky,vec3 rd,vec3 ro,vec3 centre,vec3 radii){
  vec3 q=(ro-centre)/radii,v=rd/radii;
  float A=dot(v,v),B=dot(v,q),C=dot(q,q)-1.35,D=B*B-A*C;
  if(D<=0.||B>=0.)return;
  float a=max(0.,(-B-sqrt(D))/A),b=(-B+sqrt(D))/A,ds=(b-a)/26.;
  float opacity=0.;vec3 colour=vec3(0.);
  for(int i=0;i<26;i++){
    vec3 p=ro+rd*(a+(float(i)+.5)*ds),local=(p-centre)/radii;
    float d=density(p,local);
    if(d<.009)continue;
    float shadow=.69*density(p+sunDir*43.,local+sunDir*43./radii)+.31*density(p+sunDir*104.,local+sunDir*104./radii);
    float lit=clamp(exp(-3.25*shadow)*.81+.19*smoothstep(48.,192.,p.y),0.,1.);
    vec3 c=mix(vec3(.60,.715,.803),vec3(1.,.989,.934),lit);
    float w=(1.-opacity)*(1.-exp(-d*ds*.074));
    colour+=w*c;opacity+=w;
    if(opacity>.993)break;
  }
  sky=mix(sky,mix(sky,colour/max(.001,opacity),opacity),clearSky);
}
vec3 sky(vec3 rd){
  vec3 air=airColour(rd);
  float h=max(.015,rd.y),sun=max(0.,dot(rd,sunDir));
  if(rd.y<.006)return air;
  vec3 ro=eye*.24;
  vec3 rainP=ro+rd*clamp((185.-ro.y)/h,205.,2800.);
  vec3 broad=texture(volumeNoise,rainP*.0017+vec3(clockTime*.00036,.11,.7)).rgb;
  vec3 fine=texture(volumeNoise,rainP*.0053+.23).rgb;
  float cover=smoothstep(.30,.72,broad.r+.20*(fine.g-.5));
  vec3 rain=mix(vec3(.79,.825,.842),vec3(.405,.527,.653),cover);
  rain+=.112*pow(sun,4.)+.057*(fine.g-.52);
  air=mix(air,rain,(1.-clearSky)*smoothstep(.015,.175,h)*.85);
  if(clearSky>.005){
    if(rd.y<.39){
      bank(air,rd,ro,vec3(-798,123.,-1580.),vec3(552,182,417));
      bank(air,rd,ro,vec3(770,113.,-1690.),vec3(597,159,365));
    }
    float mist=texture(volumeNoise,rd*vec3(3.,9.,2.)+vec3(.2,.3,clockTime*.0004)).r;
    air+=.033*smoothstep(.48,.71,mist)*smoothstep(.32,.60,h)*clearSky;
    float az=atan(rd.x,-rd.z),line=.34-.13*az+.022*sin(az*1.4);
    float trail=exp(-abs(asin(rd.y)-line)/(.0010+.0008*smoothstep(-.3,.7,az)));
    float lengthMask=smoothstep(-.40,-.26,az)*(1.-smoothstep(.29,.82,az))*.66;
    air=mix(air,vec3(.978,.979,.939),trail*lengthMask*clearSky);
  }
  air+=vec3(.19,.155,.103)*(pow(sun,25.)*.48+pow(sun,160.)*.7+smoothstep(.99967,.99994,sun))*clearSky;
  #ifdef KAISEI_36
  float evening=smoothstep(.023,.43,h)*twilight;
  air=mix(air,mix(vec3(.62,.67,.77),vec3(.16,.285,.49),smoothstep(.06,.65,h)),evening*.86);
  if(evening>.01){
    vec2 uv=vec2(atan(rd.x,-rd.z),asin(rd.y))*128.;
    vec2 cell=floor(uv);vec2 point=fract(uv)-.2-.6*vec2(hash21(cell),hash21(cell+6.14));
    float seed=hash21(cell+33.3),star=exp(-dot(point,point)*100.);
    air+=vec3(.88,.91,.98)*star*smoothstep(.976,.998,seed)*evening*(.74+.12*sin(.76*clockTime+seed*70.));
  }
  #endif
  return air;
}
vec2 bandSlope(vec2 p,vec2 wind,float scale,float strength,float phase,float footprint){
  vec2 across=vec2(-wind.y,wind.x);
  vec2 q=vec2(dot(p,wind)*scale+phase,dot(p,across)*scale*.33),k=floor(q),f=fract(q),u=f*f*(3.-2.*f);
  float a=hash21(k),b=hash21(k+vec2(1.,0.)),c=hash21(k+vec2(0.,1.)),d=hash21(k+1.);
  vec2 grad=6.*f*(1.-f)*vec2(mix(b-a,d-c,u.y),mix(c-a,d-b,u.x));
  return strength*(wind*grad.x+.33*across*grad.y)*(1.-smoothstep(.19,.85,scale*footprint));
}
vec3 ocean(vec3 rd){
  float d=(.01-eye.y)/rd.y;
  vec2 p=eye.xz+rd.xz*min(d,3200.);
  float f=max(length(dFdx(p)),length(dFdy(p))),t=clockTime;
  float wind=wash(p*vec2(.043,.069)+vec2(t*.014,-t*.018));
  vec2 warp=vec2(noise2(p*.093+vec2(.012*t,.19)),noise2(p*.071+vec2(.47,-.021*t)))*2.75;
  vec2 slope=bandSlope(p+warp,vec2(.42,.908),.12,.058,.14*t,f)
    +bandSlope(p+warp,vec2(.32,.947),.52,.11,.49*t,f)
    +bandSlope(p-warp,vec2(-.58,.815),1.13,.074,-.62*t,f)
    +bandSlope(p+warp,vec2(.23,.974),2.74,.056,1.03*t,f)
    +bandSlope(p-warp,vec2(.87,-.493),5.73,.031,-1.34*t,f);
  vec3 n=normalize(vec3(-slope.x,1.,-slope.y)),refl=reflect(rd,n);
  vec3 rainy=mix(vec3(.23,.38,.48),vec3(.43,.55,.61),wind);
  vec3 jade=mix(vec3(.067,.446,.572),vec3(.155,.704,.721),wind);
  vec3 deep=mix(vec3(.075,.376,.580),vec3(.177,.57,.72),wind);
  vec3 sea=mix(rainy,mix(jade,deep,smoothstep(38.,270.,d)),clearSky);
  float fres=pow(1.-max(.015,dot(n,-rd)),3.8);
  sea=mix(sea,airColour(refl),.045+.22*fres);
  if(hasReflection>.5&&mirrorHeight<.5&&mirrorPass<.5){
    vec4 seen=mirrorColour(vec3(p.x,.01,p.y),slope*(.021+.011*fres));
    sea=mix(sea,seen.rgb,seen.a*(.11+.33*fres));
  }
  float ripple=slope.y+.22*slope.x;
  float broken=smoothstep(.047,.139,ripple)*smoothstep(.30,.66,wind);
  float lane=pow(max(0.,dot(normalize(rd.xz),normalize(sunDir.xz))),13.);
  sea+=vec3(.31,.30,.247)*broken*(.37+.72*lane)*(.44+.56*clearSky)*(1.-smoothstep(130.,650.,d));
  sea+=vec3(.016,.029,.032)*smoothstep(-.055,.085,ripple);
  vec2 sparkUV=p*vec2(.94,3.3)+vec2(.16*sin(t*.74+p.y*.18),t*.13);
  vec2 cell=floor(sparkUV),spot=fract(sparkUV)-.5;
  spot-=.49*(vec2(hash21(cell),hash21(cell+2.71))-.5);
  float spark=1.-smoothstep(.45,1.,length(spot/vec2(.239,.10)));
  float blink=smoothstep(.57,.94,.5+.5*sin(t*1.78+hash21(cell+11.7)*6.283));
  sea+=vec3(.37,.38,.31)*spark*blink*smoothstep(.45,.68,wind+.92*slope.y)*(.34+.66*lane)
     *clearSky*(1.-smoothstep(.050,.22,f));
  sea+=vec3(.89,.82,.67)*pow(max(0.,dot(refl,sunDir)),142.)*clearSky;
  vec2 axis=normalize(vec2(.92,-.392)),delta=p-vec2(14.,-100.);
  float wall=length(delta-axis*clamp(dot(delta,axis),-2.75,71.));
  float foam=exp(-1.75*abs(wall-3.62-.39*sin(t+dot(delta,axis)*.63)-wind*.8));
  sea=mix(sea,vec3(.86,.92,.85),foam*(.29+.64*wind));
  float haze=.42*smoothstep(205.,1700.,d)+.48*(1.-smoothstep(.0,.025,-rd.y));
  return mix(sea,airColour(vec3(rd.x,.008,rd.z)),haze);
}
void main(){
  vec3 rd=normalize(cameraBasis*vec3(screenPoint.x*aspectRatio*tanFov,screenPoint.y*tanFov,-1.));
  vec3 col=(rd.y<-.00004&&eye.y>.03)?ocean(rd):sky(rd);
  gl_FragColor=vec4(linearRGB(col),0.);
}
