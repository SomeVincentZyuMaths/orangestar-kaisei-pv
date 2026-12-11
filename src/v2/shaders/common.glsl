const float PI=3.14159265;
uniform float uTime,uDay,uRain,uNight,uWarm,uAspect,uFocal,uRoll;
uniform vec3 uEye,uRight,uUp,uFront;
uniform sampler2D sunSky,rainSky;
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float noise2(vec2 p){
    vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
    return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1)),f.x),f.y);
}
vec3 rayFor(vec2 st){vec2 q=st*2.-1.;return normalize(uFront+uRight*q.x*uAspect*uFocal+uUp*q.y*uFocal);}
vec3 skyColour(vec3 dir){
    float elevation=clamp(dir.y,0.,.9999);
    vec2 uv=vec2(.565 + atan(dir.x,dir.z)/(2.*PI)+.00018*uTime,1.-asin(elevation)*2./PI);
    vec3 raw=texture(sunSky,uv).rgb;
    float cloud=smoothstep(.013,.19,raw.r-raw.b*.77+.04);
    vec3 air=mix(vec3(.47,.77,.91),vec3(.034,.28,.65),smoothstep(.015,.83,elevation));
    vec3 cumulus=mix(vec3(.61,.75,.84),vec3(1.,.993,.92),smoothstep(.38,.9,raw.r));
    vec3 clear=mix(air,cumulus,cloud);
    clear=mix(clear,raw,.21);
    vec3 grey=texture(rainSky,vec2(uv.x-.13,uv.y)).rgb;
    float lum=dot(grey,vec3(.299,.587,.114));
    vec3 rain=mix(vec3(.115,.19,.30),vec3(.64,.76,.81),smoothstep(.16,.73,lum));
    vec3 c=mix(rain,clear,uDay);
    c=mix(c,c*vec3(1.10,1.005,.85)+vec3(.035,.012,0),uWarm*.70);
    vec3 dark=mix(vec3(.58,.43,.47),vec3(.054,.105,.25),smoothstep(-.015,.48,elevation));
    dark += (raw.r-.52)*.085;
    c=mix(c,dark,uNight);
    return c;
}
vec2 waveGradient(vec2 p,float t){
    float a=sin(dot(p,vec2(.81,2.0))+t*1.62+sin(p.x*.31-t*.28));
    float b=sin(dot(p,vec2(-1.09,3.41))-t*1.72);
    float c=sin(dot(p,vec2(.53,7.6))+t*2.41+.75*a);
    return vec2(a*.050-b*.045+c*.019,a*.139+b*.089+c*.051);
}
float grain(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
