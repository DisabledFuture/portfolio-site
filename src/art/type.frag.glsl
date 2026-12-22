#version 300 es
precision highp float;
uniform highp sampler2D letters;
uniform vec2 texel;
uniform vec2 view;
uniform vec2 pointer;
uniform float clock;
uniform float touch;
uniform float pressure;
uniform float detail;
in vec2 local;
in vec2 screen;
flat in vec4 g;
flat in vec3 info;
out vec4 color;

float softbox(float v, float width) {
  float x=v/width;
  return 1./(1.+x*x);
}
void main(){
  vec2 delta=(screen-pointer)*view/info.y;
  float radius=length(delta);
  float near=touch*exp(-radius*radius*2.17);
  float play=info.z;
  float pulse=sin(play*3.14159);
  vec2 q=local;
  q-=delta*near*(.105+.095*pressure);
  q.y+=near*.016*sin(13.*radius-clock*3.);
  q.y+=.019*pulse*sin(8.*q.x-11.*play);

  vec2 st=g.xy+(q*160.+vec2(17.,154.))*texel;
  vec3 sampleAt=texture(letters,st).rgb*255.-128.;
  float d=sampleAt.x*.2;
  float aa=clamp(88./(info.y*detail),.24,2.5);
  if(d < -aa) discard;
  vec2 grad=sampleAt.yz/127.;
  float dist=max(d,0.);
  float bevel=exp(-dist*.245);
  vec2 n=grad*(.93*bevel+.062);
  float t=clock*.64;
  float x=screen.x, y=-q.y;
  float warp=.063*sin(x*7.2+t)+.03*cos(t*1.34-x*12.)+.04*near;
  n+=vec2(.042*sin(y*5.+x*4.+t),warp*.8) + delta*near*.51;
  vec3 normal=normalize(vec3(n,sqrt(max(.01,1.-dot(n,n)))));
  vec3 ray=refract(vec3(0.,0.,-1.),normal,.67);
  vec3 reflection=reflect(vec3(0.,0.,-1.),normal);
  float glass=reflection.y*.43+ray.x*.42;
  float h=y+glass+warp+reflection.x*.18;
  float sweep=x+.14*y+.27*reflection.x-.18*ray.y;
  float stripe=.5+.65*sin(t*.68-1.06);
  float soft=softbox(sweep-stripe,.23);
  float beam=softbox(sweep-stripe+.094,.034);
  float angle=dot(grad,normalize(vec2(-.63,-1.)+near*delta));
  float rim=exp(-dist*1.38);
  float dark=step(.5,info.x);
  dark*=1.-.5*pulse;

  // Two finishes on the same polished glass. All colored light is clipped by the glyph.
  float milk=.62+.24*smoothstep(.15,.74,h)+.15*cos(h*8.+x*3.-t);
  milk+=.25*softbox(h-.22,.09)+.21*soft;
  milk-=.27*softbox(h-.34,.052);
  float smoke=.06+.15*smoothstep(.1,.72,h)+.38*softbox(h-.66,.16)+.22*soft;
  smoke+=.14*softbox(h-.09,.037)-.075*softbox(h-.41,.054);
  vec3 base=vec3(.96,.963,1.)*mix(milk,smoke,dark);
  float light=sin(7.2*x-t+reflection.x*2.4+near);
  vec3 cool=mix(vec3(.09,.2,1.),vec3(.49,.18,1.),.5+.5*light);
  vec3 dye=mix(cool,vec3(1.,.022,.065),smoothstep(.76,.95,cos(x*7.+t*.76+reflection.y)));
  float spectral=softbox(h-.215,.087)+softbox(h-.575,.078)*.34;
  base+=dye*(.09+.62*dark+near*.19+pulse*.33)*spectral;
  base+=dye*(near*.45+beam*.22);
  base*=1.-bevel*.76;
  float edgeLight=softbox(reflection.x*.52-reflection.y-.39,.087);
  float second=softbox(h-.5,.028)+softbox(h-.75,.031);
  base+=vec3(.9,.94,1.)*(.36*beam+.83*edgeLight+.4*second)*(bevel+.26);
  base+=bevel*dye*(.28+.61*abs(angle)) + rim*(.5+.61*abs(angle));
  base+=pow(max(0.,angle),3.)*bevel*.68;
  base+=vec3(.94,.95,1.)*near*.24;
  float alpha=smoothstep(-aa,aa,d);
  color=vec4(clamp(base,0.,1.)*alpha,alpha);
}
