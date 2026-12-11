uniform sampler2D spectrumMap,scoreAtlas,scoreLabels;
uniform float reading,twilight,filmFade,clearSky;
uniform float scoreRows,ensembleTime,ensembleSpace,ensembleVisible;
uniform vec4 stringVoice,bassVoice,drumVoice;

vec4 scoreInk(float t,float row){
  if(t<0.||t>=264.31||row<0.||row>1.)return vec4(0.);
  float page=floor(t/8.);
  vec2 at=vec2(mod(page,2.)*1542.+3.+fract(t/8.)*1536.,floor(page*.5)*142.+3.+row*136.);
  return texture2D(scoreAtlas,at/vec2(3084.,scoreRows*142.));
}
vec3 waterSpectrum(vec3 image,vec2 uv){
  vec2 p=uv*vec2(1920.,1080.);
  float h=mix(90.,207.,ensembleSpace),bottom=mix(12.,22.,ensembleSpace),top=bottom+h;
  if(p.y>top+45.)return image;
  float veil=(1.-smoothstep(bottom,top+43.,p.y))*ensembleVisible;
  image=mix(image,vec3(.047,.111,.145),veil*mix(.63,.74,ensembleSpace));
  // The original 160-band mix remains as a narrow continuous waterline.
  float lane=(p.x-78.)/11.025;
  if(lane>=0.&&lane<160.){
    float a=texture2D(spectrumMap,vec2((floor(lane)+.5)/160.,.5)).r;
    float bh=1.2+pow(a,1.28)*mix(9.,18.,ensembleSpace);
    float face=(1.-smoothstep(3.7,4.7,abs(fract(lane)-.5)*11.025))*
      (1.-smoothstep(bh-.65,bh+.65,p.y-3.))*smoothstep(2.,3.,p.y);
    image=mix(image,mix(vec3(.40,.68,.72),vec3(.83,.89,.80),a),face*(.31+.24*a)*(.18+.82*ensembleVisible));
  }
  float row=(top-p.y)/h;
  if(row<0.||row>1.||ensembleVisible<.001)return image;
  float graphStart=224.,graphEnd=1829.,play=892.;
  float inGraph=smoothstep(graphStart-1.,graphStart+8.,p.x)*(1.-smoothstep(graphEnd-20.,graphEnd,p.x));
  float opacity=ensembleVisible*mix(.93,1.,ensembleSpace);
  if(p.x>=75.&&p.x<graphStart){
    float centre=row<.37?27.:row<.69?74.:115.;
    float scale=mix(.76,.99,ensembleSpace);
    float dy=(row-centre/136.)*h/scale;
    if(abs(dy)<20.){
      vec2 at=vec2((p.x-77.)/(202.*scale),(centre+dy)/136.);
      vec4 label=texture2D(scoreLabels,clamp(at,vec2(0.),vec2(1.)));
      image=mix(image,label.rgb,label.a*opacity);
    }
  }
  if(inGraph<=0.)return image;
  float span=mix(5.4,6.8,ensembleSpace),secondsPerPixel=span/(graphEnd-graphStart);
  float songTime=ensembleTime+(p.x-play)*secondsPerPixel;
  float rowPx=row*136.;
  float rule=min(min(abs(rowPx-30.),abs(rowPx-74.)),abs(rowPx-121.));
  float thin=1.-smoothstep(.0,max(.55,70./h),rule);
  image=mix(image,vec3(.68,.79,.78),thin*.24*inGraph*opacity);
  // A small pair of ticks per quarter note makes syncopations visible against the pulse.
  float beat=(songTime-.01)*172./60.;
  float tickX=abs(fract(beat+.5)-.5)/(secondsPerPixel*172./60.);
  float tickY=min(abs(rowPx-8.),abs(rowPx-132.))*h/136.;
  float ticks=(1.-smoothstep(.25,1.20,tickX))*(1.-smoothstep(1.,3.1,tickY));
  image=mix(image,vec3(.70,.81,.81),.38*ticks*inGraph*opacity*ensembleSpace);
  float ageLight=1.-smoothstep(play-20.,play+120.,p.x);
  float visibleInk=mix(.71,.99,ageLight);
  vec4 ink=scoreInk(songTime,row);
  vec4 shadow=scoreInk(songTime-secondsPerPixel,row-1.0/h);
  image=mix(image,vec3(.086,.131,.152),shadow.a*.6*opacity*inGraph);
  image=mix(image,ink.rgb,ink.a*visibleInk*inGraph*opacity);
  // One fine timing line relates chords, bass changes and the three drum articulations.
  float cursor=abs(p.x-play);
  float vertical=(1.-smoothstep(.28,1.28,cursor))*smoothstep(.0,.07,row)*(1.-smoothstep(.92,1.,row));
  image=mix(image,vec3(.95,.90,.75),vertical*.51*opacity);
  float gY=30.-(stringVoice.x-.46)*52.,bY=74.-(bassVoice.x-.385)*53.;
  float dg=length(vec2(p.x-play,(rowPx-gY)*h/136.)),db=length(vec2(p.x-play,(rowPx-bY)*h/136.));
  float radius=mix(2.05,3.85,ensembleSpace);
  image=mix(image,vec3(1.,.84,.57),(1.-smoothstep(radius-.5,radius+.75,dg))*opacity*smoothstep(.15,.38,stringVoice.y));
  image=mix(image,vec3(.73,.99,.89),(1.-smoothstep(radius-.5,radius+.75,db))*opacity*smoothstep(.15,.38,bassVoice.y));
  vec3 drumY=vec3(121.,112.,104.);
  vec3 dy=(rowPx-drumY)*h/136.;
  vec3 dist=sqrt(vec3(cursor*cursor)+dy*dy);
  vec3 hit=(1.-smoothstep(vec3(.85),vec3(2.)+3.3*drumVoice.xyz,dist))*drumVoice.xyz;
  return mix(image,vec3(1.,.96,.86),max(max(hit.x,hit.y),hit.z)*opacity);
}
