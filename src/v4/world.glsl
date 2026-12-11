uniform vec4 stringVoice,bassVoice,drumVoice;
uniform vec4 pluckA,pluckB,swellNote,breakNote,bellPhrase,shorePhrase,musicColour;
uniform vec4 rainNotes[4];

float growingRing(vec2 p,vec4 drop){
  if(drop.z<0.||drop.z>1.08)return 0.;
  float r=length((p-drop.xy)*vec2(1.,1.03));
  float age=drop.z,head=.025+.94*age,aa=min(.035,fwidth(r));
  float crest=1.-smoothstep(.010,.028+aa,abs(r-head));
  float tail=1.-smoothstep(.009,.033+aa,abs(r-head*.72));
  return (crest+.47*tail)*drop.w*smoothstep(0.,.055,age)*(1.-smoothstep(.23,1.08,age));
}
float musicRain(vec2 p){
  float ring=0.;
  for(int i=0;i<4;i++)ring+=growingRing(p,rainNotes[i]);
  return min(1.4,ring)*musicColour.w;
}
vec2 scoreSeaPoint(vec2 p,vec2 anchor,float scale,vec2 tangent){
  vec2 local=(p-anchor)/scale;
  return vec2(dot(local,tangent),dot(local,vec2(-tangent.y,tangent.x)));
}
float waveGate(float age,float lengthOfWave){
  return smoothstep(-.012,.11,age)*(1.-smoothstep(lengthOfWave*.35,lengthOfWave,age));
}
float bassSlope(vec2 q){
  float a=swellNote.x;
  float surface=q.y+.49*sin(q.x*.31)+.32*sin(q.x*.71+.52*q.y);
  float d=surface-(1.1+2.4*a+2.*(swellNote.w-.5));
  return (.60*cos(d*1.55)+.40*cos(d*2.38+.36))*exp(-.065*d*d-.004*q.x*q.x)*
    waveGate(a,1.55)*(.11+.17*swellNote.y)*(.45+.55*bassVoice.w)*musicColour.w;
}
float stringGlint(vec2 q,vec4 note){
  if(note.x<0.||note.x>1.24)return 0.;
  float a=note.x,offset=(note.z-.5)*5.+(note.w-.5)*3.;
  float crossWave=q.y-(offset-1.15+2.3*a)+.40*sin(q.x*.63+note.w*4.);
  crossWave+=.48*(noise2(q*vec2(.71,1.04))-.5);
  float centre=(note.w-.5)*7.-1.3+a*3.;
  float lengthwise=(q.x-centre)/(1.65+3.*a+1.9*note.y);
  float band=exp(-crossWave*crossWave/(.021+.047*a+.25*fwidth(crossWave)));
  float lace=smoothstep(.23,.69,noise2(q*vec2(2.8,3.5)+vec2(.22*clockTime,0.))+.11*sin(q.x*6.1));
  return band*exp(-lengthwise*lengthwise)*(.18+.82*lace)*waveGate(a,1.24)*note.y;
}
vec3 scoredSea(vec3 colour,vec2 q){
  float reflected=stringGlint(q,pluckA)+.77*stringGlint(q,pluckB);
  return colour+vec3(.88,.61,.27)*reflected*(.48+.52*stringVoice.y)*musicColour.w;
}
float shoreAccent(float toe,float along,float textureOfFoam){
  float elapsed=breakNote.x,centre=2.+21.*breakNote.w;
  vec4 d=along-vec4(centre,3.8,10.7,9.);
  vec4 reach=exp(-vec4(.011,.016,.012,.0031)*d*d);
  float drum=waveGate(elapsed,.92)*reach.x*breakNote.y;
  float first=waveGate(shorePhrase.x,1.1)*reach.y;
  float second=waveGate(shorePhrase.y,1.3)*reach.z;
  float release=waveGate(shorePhrase.z,1.8)*reach.w;
  float arrival=1.28+1.03*sin(along*.36+clockTime*1.2)+.79*(textureOfFoam-.5);
  float lip=exp(-1.35*abs(toe-arrival));
  float retreat=exp(-2.25*abs(toe-arrival-1.27));
  return (.74*drum+shorePhrase.w*(.69*first+.82*second+1.1*release))*
    (lip+.45*retreat)*smoothstep(.18,.65,textureOfFoam);
}
