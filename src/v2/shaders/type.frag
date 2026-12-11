#version 330
uniform sampler2D lettering;
uniform float alpha;
in vec2 texCoord;
out vec4 frag;
void main(){vec4 c=texture(lettering,texCoord);frag=vec4(c.rgb,c.a*alpha);}
