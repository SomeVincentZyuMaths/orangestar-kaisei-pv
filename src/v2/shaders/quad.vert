#version 330
in vec2 vertex;
out vec2 st;
void main(){st=.5*(vertex+1.);gl_Position=vec4(vertex,0,1);}
