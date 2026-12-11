#version 330
uniform mat4 uMVP;
uniform float uTime;
in vec3 vertex,normal,ink;
in float kind;
in vec2 mapUV;
out vec3 wp,vn,tint;
out vec2 uv;
flat out int mat;
void main(){
    mat=int(kind+.5);vec3 p=vertex;
    if(mat==6 || mat==11){
        float edge=mapUV.x*mapUV.x;
        float wind=1.7*uTime+3.8*mapUV.x+vertex.y*1.2+vertex.z;
        p.z+=edge*(.15*sin(wind)+.07*sin(wind*1.93));
        p.y+=edge*.081*cos(wind*1.05); p.x-=edge*.055*(1.+sin(wind*.78));
    }
    wp=p;vn=normal;tint=ink;uv=mapUV;
    gl_Position=uMVP*vec4(p,1);
}
