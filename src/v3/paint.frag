uniform sampler2D shadowDepth;
uniform float day;
uniform float night;
uniform float shower;
uniform float clockTime;
uniform vec3 eye;
uniform vec3 sunDir;
uniform vec3 planeAt;
varying vec3 P;
varying vec3 N;
varying vec3 ink;
varying float materialKind;
varying vec4 sunCoord;
#include <weather_noise>

float sunshine(vec3 normal){
  vec3 q=sunCoord.xyz/sunCoord.w*.5+.5;
  if(q.x<=0.||q.x>=1.||q.y<=0.||q.y>=1.||q.z>=1.)return 1.;
  float bias=.00044+.00073*(1.-max(dot(normal,sunDir),0.)), s=0.;
  for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)
    s+=step(q.z-bias,texture2D(shadowDepth,q.xy+vec2(float(x),float(y))*.00048).r);
  return s/9.;
}
float seam(float coord){
  float edge=abs(fract(coord+.5)-.5),w=max(fwidth(coord),.0001);
  return (1.-smoothstep(.006,.018+w*.54,edge))*clamp(.19/w,0.,1.);
}
void main() {
  vec3 n=normalize(N);
  vec2 paper=P.xz*.8+vec2(P.y*.42,P.y*.86);
  float brush=wash(paper*.48)-.5;
  vec3 col=ink;
  if(materialKind>1.5 && materialKind<2.5 && n.y>.8){
    vec2 uv=vec2(P.x*.77+P.z*.17, P.z*.91-P.x*.14);
    uv+=.032*vec2(noise2(P.xz*3.17),noise2(P.zx*2.21));
    vec2 cellId=floor(uv),f=fract(uv);
    float d1=8.,d2=8.,tile=0.;
    for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
      vec2 o=vec2(float(i),float(j)),id=cellId+o;
      vec2 pos=o+.5+.72*(vec2(hash21(id),hash21(id+17.45))-.5);
      float d=dot(pos-f,pos-f);
      if(d<d1){d2=d1;d1=d;tile=hash21(id+33.27);}else d2=min(d2,d);
    }
    float delta=d2-d1;
    float joint=(1.-smoothstep(.003,.018+min(fwidth(delta)*.75,.14),delta))*clamp(.15/max(.001,fwidth(uv.y)),0.,1.);
    col+=vec3(.080,.054,.040)*(tile-.5);
    col=mix(col,vec3(.58,.63,.64),joint*.53);
    float wet=(.5+.5*wash(P.xz*.85))*shower;
    col=mix(col,vec3(.58,.77,.79),wet*.37);
    vec2 pool=P.xz*1.40;
    vec2 cell=floor(pool), r=fract(pool)-.5;
    r+=(vec2(hash21(cell),hash21(cell+28.))-.5)*.55;
    float age=fract(clockTime*.68+hash21(cell+8.));
    float radial=length(r);
    float ring=1.-smoothstep(.006,.016+fwidth(radial),abs(radial-age*.44));
    col+=vec3(.075,.092,.085)*ring*shower*(1.-age)*smoothstep(.05,.2,age)*smoothstep(.48,.73,noise2(P.xz*.2));
    // Rain collects in a shallow depression. The reflected arcade uses its real dimensions.
    vec2 puddle=(P.xz-vec2(1.42,12.90))*vec2(.67,1.15);
    float poolEdge=dot(puddle,puddle)+.35*(noise2(P.xz*2.21)-.5);
    float film=(1.-smoothstep(.70,1.,poolEdge))*shower;
    if(film>.001){
      vec3 ray=reflect(normalize(P-eye),vec3(0,1,0));
      ray.x+=.034*ring*(1.-age)*sin(radial*18.-clockTime);
      vec3 reflected=mix(vec3(.74,.84,.86),vec3(.40,.62,.75),smoothstep(.03,.68,ray.y));
      if(ray.z>.02){
        vec3 hit=P+ray*(20.-P.z)/ray.z;
        float wx=abs(mod(hit.x+3.70,7.40)-3.70);
        float curve=length(vec2(wx,max(0.,hit.y-6.58)))-2.88;
        float masonry=smoothstep(-.07,.09,curve)*(1.-smoothstep(10.16,10.39,hit.y));
        reflected=mix(reflected,vec3(.29,.45,.54),masonry);
      }
      col=mix(col,reflected,.72*film);
      col+=vec3(.19,.23,.23)*ring*film*(1.-age);
    }
  }
  if(materialKind>2.5 && materialKind<3.5){
    float along=P.x*3.65;
    float row=floor(P.z*2.8),tile=seam(P.z*2.8);
    col+=(.023*cos(along*6.283)+.043*(hash21(vec2(floor(along),row))-.5))*
          clamp(.32/max(.001,fwidth(along)),0.,1.);
    col-=tile*vec3(.065,.050,.039);
  }
  if(materialKind>3.5&&materialKind<4.5){
    float fibers=wash(vec2(P.x*1.32,P.z*20.+.65*sin(P.x*2.)));
    col+=vec3(.12,.093,.064)*(fibers-.5);
    col-=vec3(.026,.020,.013)*smoothstep(.71,.77,fibers);
  }
  if(materialKind>8.5 && materialKind<9.5){
    float plaster=wash(P.xy*.87+P.zy*.49);
    col+=vec3(.076,.057,.045)*(plaster-.49);
    col=mix(col,vec3(.82,.79,.70),smoothstep(.62,.76,plaster)*.18);
  }
  float nd=dot(n,sunDir), shade=sunshine(n);
  float direct=smoothstep(-.11,.67,nd)*shade;
  vec3 shaded=col*vec3(.67,.72,.82)+vec3(.028,.055,.077);
  vec3 lit=col*vec3(1.022,1.012,.997)+vec3(.012,.007,.001);
  vec3 sunny=mix(shaded,lit,.10+.90*direct);
  vec3 rainy=col*vec3(.67,.74,.83)+vec3(.046,.067,.092);
  rainy*=.84+.14*max(n.y,0.)+.12*smoothstep(-.3,.8,nd)*shade;
  col=mix(rainy,sunny,day);
  if(n.y>.7 && materialKind<5.){
    vec2 projected=planeAt.xz-sunDir.xz*(planeAt.y-P.y)/sunDir.y;
    vec2 delta=(P.xz-projected)*vec2(1.1,1.45);
    float contact=exp(-dot(delta,delta)*2.)*step(.025,planeAt.y-P.y)*exp(-.16*max(0.,planeAt.y-P.y));
    col=mix(col,col*vec3(.70,.77,.84),contact*(.36+.51*day));
  }
  col+=brush*vec3(.066,.060,.055);
  col+=(noise2(paper*8.72)-.5)*.014;
  col=mix(col,col*vec3(.54,.58,.78)+vec3(.065,.048,.12),night*.88);
  float distanceToEye=distance(P,eye);
  vec3 air=mix(vec3(.68,.79,.84),vec3(.77,.90,.89),day);
  air=mix(air,vec3(.49,.55,.69),night);
  col=mix(col,air,(1.-exp(-distanceToEye*.0041))*.82);
  gl_FragColor=vec4(col,1.);
}
