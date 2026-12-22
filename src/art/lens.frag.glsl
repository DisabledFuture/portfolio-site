#version 300 es
// Shared Glass Surface, Gradient Blinds and Specular Button pass (React Bits via Jimo).
precision highp float;
in vec2 uv;
out vec4 outColor;
uniform sampler2D uBackdrop;
uniform vec2 uView;
uniform float uTime;
uniform vec4 uPointer;
uniform vec3 uWave;
uniform float uRadius;
uniform float uIntensity;

float hash(vec2 p) {
  vec3 q = fract(vec3(p.xyx)*.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
vec3 bend(vec2 p, vec2 shift) {
  float red = texture(uBackdrop,p+shift*1.09).r;
  float green = texture(uBackdrop,p+shift).g;
  float blue = texture(uBackdrop,p+shift*.91).b;
  return vec3(red,green,blue);
}
void main() {
  vec2 pt = (uv-.5)*uView;
  vec2 q = abs(pt) - .5*uView + uRadius;
  float d = uRadius - (length(max(q,0.)) + min(max(q.x,q.y),0.));
  vec2 normal = q.x>0. && q.y>0. ? normalize(q)*sign(pt) :
    (q.x > q.y ? vec2(sign(pt.x),0.) : vec2(0.,sign(pt.y)));
  float bevel = pow(clamp(1.-d/13.,0.,1.),2.2);
  vec2 delta = (uv-uPointer.xy)*uView;
  float nearLight = exp(-dot(delta,delta)/(165.*165.))*uPointer.z;
  float count = ceil(uView.x/21.);
  float phase = uv.x*count;
  float slat = floor(phase);
  float edge = fract(phase);
  float aa = min(.20,fwidth(phase)*.85);
  float edgeBlend = 1.-smoothstep(0.,aa,min(edge,1.-edge));
  float across = mix(edge,.5,edgeBlend);
  float tilt = .33*sin(uTime*.9+slat*.55)*(.6+.4*sin(uTime*.37+slat*.21));
  tilt += nearLight*(.88 + uPointer.w*.42);
  float radius = length((uv-uWave.xy)*uView/uView.y);
  float front = (radius-uWave.z);
  float ripple = exp(-front*front*44.)*max(0.,1.-uWave.z*.6);
  float ramp = pow(clamp(across,0.,1.),exp(tilt*.9+ripple));
  float flutes = smoothstep(.36,.92,uv.x);
  vec2 shift = vec2((.5-ramp)*.047+.013*tilt, (.5-ramp)*(.038+.05*tilt))*flutes;
  shift -= normal*bevel*29./uView;
  vec3 color = bend(uv,shift);
  float crease = .32*smoothstep(.62,1.,ramp);
  float sheen = exp(-pow(abs((edge-.055)/.092),2.))*(.45+.7*nearLight)*(1.-edgeBlend);
  color = color*(1.-flutes*(.34*ramp+crease)) + flutes*sheen*(.14+.28*color);
  color += (nearLight*.105+ripple*.09)*vec3(.78,.75,.99);
  float reveal = smoothstep(.03,1.,uv.x);
  float exposure = mix(.125,1.24,reveal) * (.3+.92*uIntensity);
  vec3 base = vec3(.048,.052,.097)+.045*vec3(.60,.51,1.)*uv.y;
  color = base + color*exposure;
  float rim = .5+.5*dot(normal,normalize(vec2(-.6,.9)+.55*uPointer.z*(uPointer.xy-.5)));
  color += (bevel*.07+exp(-max(d,0.)*1.5)*.32)*rim;
  color += (hash(gl_FragCoord.xy)-.5)*.03;
  outColor = vec4(color,1.);
}
