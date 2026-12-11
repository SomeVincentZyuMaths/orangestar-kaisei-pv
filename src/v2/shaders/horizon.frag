#version 330
#include "common.glsl"
in vec2 st;
out vec4 frag;
void main(){
    vec3 d=rayFor(st),colour=skyColour(d);
    float phi=atan(d.x,d.z);
    float terrain=.037+.011*sin(phi*12.)+.013*sin(phi*27.+1.)+.004*sin(phi*47.);
    terrain*=smoothstep(-.04,.84,phi);
    terrain+= .035*(1.-smoothstep(-1.8,-.61,phi));
    if(d.y<terrain && d.y>=0.){
        float ridge=smoothstep(0.,.024,terrain-d.y);
        vec3 coast=mix(vec3(.42,.59,.66),vec3(.24,.44,.45),ridge);
        coast+=.045*noise2(vec2(phi*148.,d.y*240.));
        colour=mix(coast,vec3(.12,.18,.28),max(uNight,.14*(1.-uDay)));
    }
    if(d.y<0.){
        float k=(.012-uEye.y)/d.y, dist=length(k*d.xz);
        vec2 p=uEye.xz+k*d.xz;
        vec2 slope=waveGradient(p,uTime);
        float details=1.-smoothstep(72.,310.,dist);
        vec3 n=normalize(vec3(slope.x*details,1.,slope.y*details));
        float fres=pow(1.-clamp(dot(n,-d),0.,1.),3.);
        vec3 deep=mix(vec3(.10,.23,.29),vec3(.025,.30,.58),uDay);
        vec3 shallow=mix(vec3(.22,.35,.37),vec3(.055,.57,.63),uDay);
        float bands=.5+.5*sin(p.y*.43+sin(p.x*.19+uTime*.23)+uTime*.58);
        colour=mix(shallow,deep,smoothstep(1.,85.,dist)*.74+bands*.12);
        vec3 reflection=skyColour(reflect(d,n));
        colour=mix(colour,reflection,.08+.18*fres);
        vec3 halfLight=normalize(normalize(vec3(-.38,.44,.85))-d);
        float sparkle=pow(max(dot(halfLight,n),0.),mix(110.,255.,details));
        float foam=1.-smoothstep(.027,.095,abs(sin(p.y*4.4+1.7*sin(p.x*.68+uTime)-uTime*1.0)));
        float crest=smoothstep(.64,1.,noise2(vec2(p.x*2.1,p.y*1.6+uTime*.63)));
        colour+=vec3(.96,.92,.70)*(sparkle*.95+details*foam*crest*.53)*(.24+.76*uDay);
        colour=mix(colour,vec3(.08,.16,.28)+vec3(.75,.35,.10)*sparkle,uNight*.85);
        colour=mix(colour,mix(vec3(.49,.68,.76),vec3(.27,.30,.42),uNight),smoothstep(160.,1900.,dist)*.66);
    }
    frag=vec4(colour,1.);
}
