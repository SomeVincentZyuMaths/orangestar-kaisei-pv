#version 330
#include "common.glsl"
uniform sampler2D shot;
uniform float uFade,uReveal,uClosing;
in vec2 st;out vec4 frag;
float drops(vec2 uv, float count,float speed,float scale,float offset){
    vec2 p=vec2(uv.x+.105*uv.y,uv.y)*vec2(count,scale);
    float col=floor(p.x),rnd=hash(vec2(col,offset));
    p.y+=uTime*speed*(.82+.41*rnd)+rnd*35.;
    vec2 cell=floor(p);
    float sel=hash(cell+offset);float gate=smoothstep(.60,1.,sel);
    float dx=abs(fract(p.x)-(.15+.67*hash(vec2(cell.x,cell.y+7.))));
    float dy=fract(p.y);
    return gate*(1.-smoothstep(.016,.087,dx))*smoothstep(.08,.30,dy)*(1.-smoothstep(.32,.74,dy));
}
void main(){
    vec3 c=texture(shot,st).rgb;
    if(uRain>.001){
        float rain=(drops(st,113.,5.0,16.,2.)*.15+drops(st,76.,7.2,10.,5.)*.21+drops(st,158.,6.3,22.,9.)*.09)*uRain;
        c=mix(c,vec3(.76,.86,.92),rain);
    }
    float vignette=pow(clamp(16.*st.x*st.y*(1.-st.x)*(1.-st.y),0.,1.),.30);
    c*=.86+.14*vignette;
    // A warm exposure edge sweeps to the right, leaving the blue perceptible.
    c+=vec3(.17,.105,.048)*uReveal*(.35+.65*smoothstep(.18,1.,st.x));
    c+=vec3((grain(gl_FragCoord.xy+vec2(floor(uTime*15.)*.413,0.))-.5)*.012);
    c=mix(vec3(.035,.075,.125),c,uFade);
    c=mix(c,vec3(.928,.946,.916),uClosing*.81);
    frag=vec4(c,1.);
}
