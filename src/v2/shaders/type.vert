#version 330
in vec2 vertex;
uniform vec4 rect;
out vec2 texCoord;
void main(){
    vec2 k=(vertex+1.)*.5;
    vec2 topPos=rect.xy+vec2(k.x,1.-k.y)*rect.zw;
    gl_Position=vec4(topPos.x*2.-1.,1.-2.*topPos.y,0.,1.);
    texCoord=vec2(k.x,1.-k.y);
}
