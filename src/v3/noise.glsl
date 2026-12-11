float hash21(vec2 p) {
  vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
  q+=dot(q,q.yzx+33.33);
  return fract((q.x+q.y)*q.z);
}
float noise2(vec2 p) {
  vec2 a=floor(p),u=fract(p);u=u*u*(3.-2.*u);
  return mix(mix(hash21(a),hash21(a+vec2(1,0)),u.x),mix(hash21(a+vec2(0,1)),hash21(a+1.),u.x),u.y);
}
float wash(vec2 p) {
  mat2 m=mat2(1.84,.77,-.77,1.84);
  return .56*noise2(p)+.28*noise2(m*p+4.1)+.16*noise2(m*m*p+19.2);
}
