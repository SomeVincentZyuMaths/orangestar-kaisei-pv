// Work in the same display RGB space as the storyboard, before the score glass.
varying vec2 st;
uniform sampler2D plate;
const vec3 luma = vec3(.2126, .7152, .0722);

#ifdef MASK
void main() {
  // Threshold first so glints narrower than a downsampling cell still contribute.
  ivec2 base = ivec2(gl_FragCoord.xy) * 4;
  vec2 total = vec2(0.);
  for (int j=0; j<4; j++) {
    for (int i=0; i<4; i++) {
      float y = dot(texelFetch(plate, base+ivec2(i,j), 0).rgb, luma);
      float hot = smoothstep(.68,.975,y);
      total += vec2(hot*hot, y);
    }
  }
  gl_FragColor = vec4(total.xxy / 16., 1.);
}
#elif defined(BLUR)
uniform vec2 axis;
void main() {
  // Gaussian radii in quarter-resolution pixels. The original halo ran at 1/6.
  vec3 sigma = 1920. * vec3(1.5/1310., 1.5/246., 1./560.);
  vec3 sum = texture2D(plate, st).rgb;
  vec3 weight = vec3(1.);
  for (int i=1; i<=36; ++i) {
    vec2 offset = axis*float(i);
    vec3 w = exp(-.5*float(i*i)/(sigma*sigma));
    sum += w*(texture2D(plate, st-offset).rgb + texture2D(plate, st+offset).rgb);
    weight += 2.*w;
  }
  gl_FragColor = vec4(sum/weight, 1.);
}
#else
struct Grade {
  int index;
  vec3 cool, warm, glow;
  float chroma, contrast, vignette;
};
uniform Grade a, b;
uniform sampler2D curves, lightField;
uniform float blend, fade;

vec3 rolloff(vec3 x) {
  const float low = .057, high = .91;
  vec3 toe = min(vec3(0.),x-low);
  vec3 shoulder = max(vec3(0.),x-high);
  return clamp(x,low,high) + toe/(1.-toe/low) + shoulder/(1.+shoulder/(1.-high));
}

vec3 grade(Grade preset, vec3 rgb, vec3 field) {
  float y = dot(rgb,luma);
  float cool = max(0., dot(rgb, vec3(-1.,.35,.65)));
  float warm = max(0., dot(rgb, vec3(1.,-.68,-.32)));
  float contrast = clamp(y-field.b,-.19,.19)*preset.contrast;
  float saturation = preset.chroma*(1.-.39*smoothstep(.75,.99,y));
  float warmLight = smoothstep(.014,.18,warm)*smoothstep(.52,.91,y);
  vec2 p = st*2.-1.;
  float stop = 1.-preset.vignette*pow(dot(p*p,vec2(.49,.51)),1.6);
  vec3 tone = texelFetch(curves, ivec2(int(y*4095.+.5),preset.index), 0).rgb;
  tone += contrast + (rgb-y)*saturation + cool*preset.cool + warm*preset.warm;
  tone += warmLight*vec3(.075,.039,-.015);
  tone += dot(field.rg,vec2(.18,.24))*preset.glow*(1.-clamp(tone,0.,1.));
  return rolloff(tone*stop);
}

void main() {
  vec3 rgb = texture2D(plate, st).rgb;
  vec3 field = texture2D(lightField, st).rgb;
  vec3 color = grade(a,rgb,field);
  if (blend > 0.) color = mix(color,grade(b,rgb,field),blend);
  gl_FragColor = vec4(color*fade, 1.);
}
#endif
