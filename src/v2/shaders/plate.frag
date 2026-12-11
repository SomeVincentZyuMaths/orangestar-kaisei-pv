#version 330
#include "common.glsl"
uniform sampler2D painting;
uniform int plateID;
uniform vec3 framing;
uniform vec2 drift;
uniform float phase;
in vec2 st;out vec4 frag;
float rings(vec2 p){
    vec2 tile=floor(p),local=fract(p);
    float result=0.;
    for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){
        vec2 offset=vec2(i,j),id=tile+offset;
        float t=fract(uTime*.51+hash(id+2.4));
        vec2 center=offset+vec2(.22+.55*hash(id),.22+.55*hash(id+4.6));
        float dist=length(local-center);
        float ring=exp(-abs(dist-t*.66)*81.)+.39*exp(-abs(dist-t*.66+.095)*94.);
        result+=ring*smoothstep(.02,.25,t)*(1.-smoothstep(.45,.98,t));
    }
    return result;
}
void main(){
    vec2 q=vec2(st.x,1.-st.y);
    vec2 uv=framing.xy+(q-.5)*framing.z;
    // Deposits of parallax are local to the foreground; the horizon stays level.
    float depth=smoothstep(.48,1.,uv.y);
    if(plateID==0)depth=max(depth,.85*smoothstep(.43,.88,uv.x));
    if(plateID==1 || plateID==5 || plateID==8)depth=max(depth,.75*pow(abs(uv.x-.53)*1.7,2.));
    if(plateID==2)depth=smoothstep(.52,.89,uv.x);
    uv+=drift*depth;
    float water=0.;
    if(plateID==3 || plateID==4){
        float horizon=plateID==3?.745:.597;
        water=smoothstep(horizon+.008,horizon+.12,uv.y)*(1.-smoothstep(plateID==3?.74:.42,.94,uv.x));
        uv.x+=water*(.0007*sin(uv.y*174.+uTime*1.45)+.0005*sin(uv.y*281.-uTime*1.9));
        uv.y+=water*.0007*sin(uv.x*117.+uv.y*127.-uTime*1.82);
    }
    if(plateID==0 || plateID==1){
        water=smoothstep(.66,1.,uv.y)*(plateID==0?1.-smoothstep(.23,.48,uv.x):1.);
        uv.x+=water*.0008*sin(uv.y*132.+uTime*1.8);
    }
    if(plateID==2){
        float streamer=smoothstep(.57,.71,uv.x)*(1.-smoothstep(.86,.96,uv.x))*smoothstep(.48,.90,uv.y);
        uv.x+=streamer*.010*sin(2.55*uTime-4.8*uv.y);
        uv.y+=streamer*.0028*cos(2.1*uTime-4.5*uv.y);
    }
    if(plateID==5){
        float cloth=smoothstep(.67,.90,uv.x)*(1.-smoothstep(.24,.68,uv.y));
        uv.x+=.0022*cloth*sin(uTime*2.3+uv.y*8.);
    }
    if(plateID==9){
        water=smoothstep(.36,.64,uv.y);
        vec2 flow=vec2(sin(83.*uv.y+1.6*uTime+sin(uv.x*19.)),cos(68.*uv.x+uv.y*91.-uTime*1.4));
        uv+=water*flow*vec2(.0025,.0016);
    }
    if(plateID==6 || plateID==11){
        water=plateID==6 ? 1.-smoothstep(.34,.62,uv.x+.32*(uv.y-.5)) : smoothstep(.15,.37,uv.y);
        uv.x+=water*.0015*sin(uv.y*106.+uTime*1.9);
        uv.y+=water*.0008*sin(uv.x*83.-uTime*1.45);
    }
    if(plateID==10){
        float lever=smoothstep(.26,.90,uv.x);
        float above=1.-smoothstep(.48,.66,uv.y);
        uv.y+=above*lever*.016*(sin(uv.x*9.8-uTime*3.0)+.29*sin(uv.x*16.-uTime*3.9));
        uv.x+=above*lever*.0049*sin(uv.x*9.-uTime*2.7);
    }
    vec3 col=texture(painting,clamp(uv,.001,.999)).rgb;
    if(plateID==8 && uTime>100.72 && uTime<101.174){
        float whip=smoothstep(100.72,101.174,uTime)*.019;
        col=col*.46+.32*texture(painting,uv+vec2(whip,0)).rgb+.22*texture(painting,uv+vec2(2.*whip,0)).rgb;
    }
    if(plateID==6 || plateID==11){
        float drops=rings(uv*vec2(8.8,3.1));
        col+=water*vec3(.073,.100,.123)*drops*(.40+.60*uRain);
    }
    float lum=dot(col,vec3(.27,.59,.14));
    if(uTime<101.174){
        float cool=(plateID==0?.59:.73)*(1.-.25*uDay);
        col=mix(col,vec3(lum*.41+.013,lum*.60+.027,lum*.84+.052),cool);
        col*=plateID==0?.88:.78;
        if(plateID==11)col.b+=.035;
    }
    float glint=smoothstep(.59,.91,lum)*water;
    col+=glint*.077*sin(uv.y*263.+uTime*2.4+sin(uv.x*31.));
    if(plateID==4){
        float gleam=sin(1.46*uTime)*.5+.5;
        col+=vec3(.077,.040,.009)*gleam*smoothstep(.68,.92,lum);
    }
    frag=vec4(col,1.);
}
