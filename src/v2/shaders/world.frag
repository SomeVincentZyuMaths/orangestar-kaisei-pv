#version 330
#include "common.glsl"
uniform sampler2D signs;
in vec3 wp,vn,tint;
in vec2 uv;
flat in int mat;
out vec4 frag;
float groove(float p,float wid){return 1.-smoothstep(wid,wid+fwidth(p)*1.25,abs(fract(p+.5)-.5));}
void main(){
    vec3 n=normalize(vn);
    if(dot(n,uEye-wp)<0.)n=-n;
    vec3 view=normalize(uEye-wp);
    vec3 sun=normalize(vec3(-.42,.80,.39));
    float direct=dot(n,sun),light=smoothstep(-.11,.14,direct);
    vec3 albedo=tint;
    vec2 coord=abs(n.y)>.70?wp.xz:(abs(n.x)>.65?wp.zy:wp.xy);
    float fine=noise2(coord*8.1), broad=noise2(coord*1.8);
    if(mat==1){
        float board=groove(coord.x*4.5,.024);
        albedo*=.80+.20*broad+.065*sin(coord.x*126.+noise2(coord*3.1)*8.)-.38*board;
    }else if(mat==2){
        albedo*=.89+.15*broad+.05*fine;
        albedo*=1.-.19*(1.-smoothstep(0.,1.4,wp.y-(2.55-.022*wp.z)))*noise2(wp.xz*4.);
        albedo*=1.-.065*groove(coord.x*.92+floor(coord.y*1.1)*.36,.012)*groove(coord.y*1.1,.12);
    }else if(mat==3){
        float tile=.5+.5*cos(wp.z*18.);
        albedo*=.82+.16*tile-.19*groove(wp.x*3.2,.03)+.12*broad;
    }else if(mat==7){
        vec3 ref=skyColour(reflect(-view,n));
        albedo=mix(albedo,ref,.44)+.025*sin(coord.x*1.8+coord.y*2.9);
    }else if(mat==9){albedo*=.77+.36*broad+.06*fine;}
    else if(mat==5){albedo=texture(signs,uv).rgb;}
    else if(mat==6){albedo*=.88+.12*sin(uTime*1.7+uv.x*7.);}
    vec3 shadow=mix(vec3(.51,.62,.77),vec3(.34,.44,.62),uDay);
    vec3 sunny=vec3(1.10,1.045,.91);
    vec3 c=albedo*mix(shadow,sunny,(.26+.74*uDay)*light);
    if(mat==4 || mat==8){
        float shore=step(-9.,wp.z);
        float wallShadow=smoothstep(-.12,.16,wp.x-(-.96+.94*sin(wp.z*.33)+.33*sin(wp.z*.91)));
        float cracks=noise2(wp.xz*3.7);
        float wet=smoothstep(.29,.68,noise2(wp.xz*vec2(1.0,.43))+.12*cracks);
        vec3 asphalt=albedo*(.42+.22*broad+.12*fine);
        vec3 reflection=skyColour(reflect(-view,normalize(vec3(.015*sin(21.*wp.z+uTime),1.,.027*cos(wp.x*16.+uTime*2.)))));
        float ring=sin(58.*length(fract(wp.xz*2.3)-.5)-uTime*13.);
        c=mix(asphalt, reflection*vec3(.66,.77,.84),wet*(.28+.48*uRain));
        c*=mix(vec3(.52,.65,.79),vec3(1.16,1.12,.96),max(shore*.36,wallShadow)*(.50+.50*uDay));
        c+=.03*wet*uRain*max(ring,0.)*fine;
        if(mat==8)c=mix(c,vec3(.75,.72,.56),.65);
    }
    if(n.y<-.4)c*=.76;
    if(mat==10)c=mix(vec3(.9,.80,.55),vec3(1.,.71,.22),uNight);
    c=mix(c,c*vec3(.51,.60,.82)+vec3(.01,.015,.045),uNight*.91*(mat==10?.14:1.0));
    c+=vec3(.045,.018,0)*uWarm*light;
    float haze=smoothstep(28.,190.,distance(wp,uEye))*.38;
    c=mix(c,skyColour(normalize(vec3(.1,.05,1.))),haze);
    frag=vec4(c,1.);
}
