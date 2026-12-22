#version 300 es
// Silk, adapted from the free React Bits component in Jimo. See public/react-bits-license.txt.
precision highp float;
in vec2 uv;
out vec4 outColor;
uniform vec2 uView;
uniform float uTime;
uniform vec4 uPointer;
uniform vec3 uWave;
uniform vec3 uBlue;
uniform vec3 uPurple;
uniform vec3 uRed;

vec2 bend(vec2 p) {
  vec2 aspect = vec2(uView.x/uView.y, 1.);
  vec2 offset = (p - uPointer.xy) * aspect;
  float touch = uPointer.z * exp(-dot(offset,offset)*4.);
  p -= (p - uPointer.xy + vec2(.06, -.1)) * touch * (.45 + .23*uPointer.w);
  vec2 q = (p - uWave.xy) * aspect;
  float dist = length(q);
  float front = dist - uWave.z;
  float ring = exp(-front * front * 60.) * max(0.,1.-uWave.z*.7);
  return p + q / max(dist, .0001) / aspect * ring * .066 * sin(front * 34.);
}

float silk(vec2 tex) {
  tex.y += .045 * sin(8. * tex.x - uTime);
  float fold = tex.x + tex.y + cos(3.*tex.x + 5.*tex.y) + .02 * uTime;
  return .6 + .4 * sin(5.*fold + .18*sin(20.*(tex.x + tex.y - .1*uTime)));
}

float stripe(float x, float spread) {
  return exp(-abs(x) / spread);
}
void main() {
  vec2 p = bend(uv);
  float t = uTime;
  float a = .64 + .23*sin(t*.4);
  vec2 q = mat2(cos(a),-sin(a),sin(a),cos(a)) * (p - vec2(.74,.43));
  float n = silk(q*.72 + vec2(.51,.6+.14*sin(t*.55)));
  float w = p.x - .84 + .25*(p.y-.5) + .085*sin(4.8*p.y - .6*t);
  float edge = w + .108*(n-.6) + .095*sin(p.y*2.1+t*.72);
  float crest = pow(n,5.);
  float d = edge + .135;
  float e = edge - .154 + .076*sin(t*.55 + p.y*4.);
  vec3 violet = mix(uBlue,uPurple,.5+.5*cos(p.y*4.+t*.49));
  vec3 color = vec3(.011,.012,.03) + uPurple*.07;
  color += (violet*.52 + uBlue*.11) * (crest*.46 + .21*n + .045);
  color += mix(uBlue,uPurple,.46) * stripe(d,.12)*1.07;
  color += mix(uPurple,uRed,.35+.30*sin(t*.5+p.y*4.)) * stripe(e,.082)*1.2;
  color += violet * (.4*stripe(edge,.21)+.45*stripe(edge,.039));
  color *= .72+.38*crest;
  color += vec3(.58,.70,.98)*stripe(d,.012)*(.45+.63*n);
  color += vec3(.77,.64,.98)*stripe(e,.008)*(.20+.82*crest);
  color += uBlue*.5*stripe(d+.065,.023);
  color += mix(uRed,uPurple,.19)*stripe(e-.064,.027)*.78;
  color += vec3(.75,.73,.95)*stripe(edge-.01,.006)*.67;
  outColor = vec4(color,1.);
}
