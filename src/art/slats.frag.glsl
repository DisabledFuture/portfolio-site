#version 300 es
precision highp float;
in vec2 uv;
out vec4 color;

uniform sampler2D uInk;
uniform vec2 uSize;
uniform float uTime;
uniform vec4 uPointer;
uniform vec3 uWave;
uniform vec2 uMode;

float bell(float d){return exp2(-d*d);}
float pool(vec2 d){return exp2(-dot(d,d));}
vec2 sampleInk(vec2 position) {
  return texture(uInk,.5+(position-.5)*vec2(1.,-1.)/1.5).rg;
}

// Prismatic Slats. The surface normal runs across the flutes, 28 degrees
// from horizontal. Work in physical screen proportions on tall displays.
void main() {
  float t=uTime*.49;
  float portrait=smoothstep(.95,1.55,uSize.y/uSize.x);
  float pitch=uSize.x/mix(8.,4.8,portrait);
  vec2 normal=vec2(.882948,.469472);
  vec2 tangent=vec2(-normal.y,normal.x);
  vec2 point=(uv-.5)*uSize;
  float along=dot(point,tangent)/max(uSize.y,.78*uSize.x);
  vec2 ratio=uSize/min(uSize.x,uSize.y);
  vec2 delta=(uv-uPointer.xy/uSize)*ratio;
  float pull=pool(delta/.235)*uPointer.z;
  vec2 radial=(uv-uWave.xy/uSize)*ratio;
  float r=length(radial);
  float front=r-uWave.z*.64;
  float ripple=bell(front/.078)*sin(44.*front)*max(0.,1.-.74*uWave.z);

  float phase=dot(point,normal)/pitch+.61;
  phase+=.037*sin(along*9.425+t*.76)+.008*cos(phase*2.-t);
  phase+=.085*pull+.053*ripple;
  float edge=fract(phase);
  float x=2.*edge-1.;
  float x2=x*x;
  float aa=max(.0008,fwidth(phase));
  // Snell displacement grows toward the sides of each curved flute. Split
  // the two pigments slightly more at the seams to create a prism fringe.
  float slope=x*mix(.44,1.06,x2)*inversesqrt(1.-.79*x2);
  vec2 stepXY=normal*pitch/uSize;
  vec2 field=uv+(.021*ripple*radial/max(.001,r)+delta*pull*(.29+.26*uPointer.w))/ratio;
  vec2 ray=field+stepXY*slope*.78;
  vec2 spread=stepXY*(.016+.097*x2);
  vec2 liquid=vec2(sampleInk(ray+spread).x,sampleInk(ray-spread).y);
  vec2 middle=sampleInk(ray);
  float power=max(middle.x,middle.y);
  vec3 blue=vec3(.041,.184,1.);
  vec3 purple=vec3(.338,.074,1.);
  vec3 red=vec3(1.,.026,.092);
  vec3 pearl=vec3(.89,.92,1.);
  float hue=smoothstep(.035,.265,middle.y+.06*sin(phase+t*.48));
  vec3 cool=mix(blue,purple,hue);
  float hot=smoothstep(.22,.64,middle.y-.18*middle.x);
  vec3 ink=cool*liquid.x+red*liquid.y*(.46+.67*hot);
  ink+=pearl*pow(power,3.)*(.16+.44*x2);
  ink+=mix(cool,red,hot)*power*bell((abs(x)-.77)/.21)*.29;
  ink+=sampleInk(field).x*cool*.044;

  // A shadow on one side and a polished line on the other give the dark
  // areas the same fluted silhouette when the light has moved away.
  float rim=bell((edge-.016)/(.022+aa));
  float gleam=bell((edge-.004)/(.004+aa));
  float under=bell((1.-edge)/.22);
  ink*=smoothstep(0.,max(.011,1.6*aa),min(edge,1.-edge));
  float shade=pool((uv-vec2(mix(.232,.5,portrait),mix(.52,.34,portrait)))/
                   mix(vec2(.247,.163),vec2(.47,.119),portrait));
  float open=max(uMode.x,uMode.y);
  float screen=1.-.77*shade;
  screen*=1.-.57*open*smoothstep(.41,.68,uv.x+.31*portrait);
  screen*=.48+.52*smoothstep(.01,.27,uv.y);
  vec3 base=vec3(.028,.028,.036)+vec3(.013,.013,.019)*bell((edge-.15)/.46);
  base*=1.-.55*under;
  base+=pearl*(.035*rim+.021*gleam);
  vec3 c=base+screen*ink*(.84+.17*pull+.15*abs(ripple));
  c+=pearl*(.072*pull+.065*ripple)*(.17+rim);
  c+=mix(blue,purple,edge)*max(0.,ripple)*.078;
  float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
  color=vec4(c+.012*(grain-.5),1.);
}
