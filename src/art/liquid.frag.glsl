#version 300 es
precision highp float;
in vec2 uv;
out vec4 color;

uniform sampler2D uInk;
uniform vec2 uSize;
uniform vec4 uPointer;
uniform vec3 uPrevious; // previous pointer position and elapsed seconds
uniform vec3 uWave;
uniform vec2 uMode;
uniform float uTime;

float pool(vec2 d) {return exp2(-dot(d,d));}

// The flow map extends a quarter of a screen past each edge. This lets the
// outer flutes look beyond the viewport without dragging out the edge texel.
void main() {
  float dt=uPrevious.z;
  float t=uTime*.49;
  vec2 ratio=uSize/min(uSize.x,uSize.y);
  vec2 p=(uv-.5)*1.5;
  vec2 q=p*ratio;
  vec2 cursor=(uPointer.xy/uSize-.5)*ratio;
  vec2 stepXY=(uPointer.xy-uPrevious.xy)/uSize*ratio;
  vec2 delta=q-cursor;
  float pressure=uPointer.w;
  float radius=.074+.032*pressure;
  float strength=uPointer.z;
  vec2 tap=(uWave.xy/uSize-.5)*ratio;
  vec2 d=q-tap;
  float age=uWave.z;

  // Carry the previous stroke along a slowly curling flow. Backtrace through
  // the pointer movement before depositing a new continuous segment.
  vec2 stream=vec2(sin(q.y*9.+t)+.53*cos(q.y*23.-t*1.3),
                   cos(q.x*8.-t*.93)+.39*sin(q.x*19.+t*1.65));
  vec2 drift=dt*(.061*stream+vec2(.015,-.027));
  drift+=stepXY*strength*.43*pool(delta/.20);
  drift+=dt*d*pool(d/.29)*2.4*max(0.,1.-age*1.5);
  vec2 from=uv-drift/(ratio*1.5);
  vec2 trail=texture(uInk,vec2(from.x,1.-from.y)).ba;
  trail=max(vec2(0.),trail*exp2(-dt*1.86)-dt*.097);
  float along=clamp(-dot(delta,stepXY)/max(.000001,dot(stepXY,stepXY)),0.,1.);
  float stroke=pool((delta+along*stepXY)/radius);
  float direction=dot(stepXY,vec2(.76,-.65))/max(.00001,length(stepXY));
  vec2 pigment=mix(vec2(.98,.04),vec2(.36,.67),.5+.5*direction);
  float amount=clamp(dt*(.72+pressure*19.)+length(stepXY)*19.,0.,1.);
  trail=mix(trail,pigment,stroke*strength*amount);
  float flick=pool(d/.104)*max(0.,1.-age*3.);
  trail=max(trail,vec2(.22,.8)*flick);

  // Keep a flowing source of light under the glass when the input is idle.
  // Its trajectory moves through the open space between the profile and deck.
  float portrait=smoothstep(.95,1.55,ratio.y/ratio.x);
  vec2 path=vec2(.075+.22*sin(.87*t+.08)+.066*sin(1.76*t),
                 .067+.196*sin(1.17*t-.53)+.06*sin(t*1.91));
  path.y+=portrait*(.085+.058*cos(.74*t));
  path+=vec2(-.085,.19)*uMode.x+vec2(.195,-.10)*uMode.y;
  vec2 s=(p-path)*ratio+.032*stream;
  s.y-=s.x*(.25+.41*sin(t*1.28));
  s.x+=.063*sin(7.7*s.y-t);
  float body=pool(s/vec2(.198,.112));
  float core=pool((s+vec2(.045,-.017))/vec2(.129,.049));
  float halo=pool(s/vec2(.312,.21));
  vec2 source=vec2(.68,.15)*body+vec2(.47,.09)*core+vec2(.095,.045)*halo;
  vec2 blue=p-vec2(-.275+.12*sin(.94*t),.29+.07*portrait+.096*sin(t+.4));
  vec2 red=p-vec2(.39+.098*cos(t*1.09+.96),-.115+.194*sin(t*.74-.19));
  blue.y+=.34*blue.x;
  red.y-=.41*red.x;
  source+=vec2(.64,.008)*pool((blue*ratio+.019*stream)/vec2(.198,.067));
  source+=vec2(.017,.73)*pool((red*ratio-.023*stream)/vec2(.165,.079));
  source*=1.-.74*max(trail.x,trail.y);

  // R and G carry cool and warm densities to the flutes. B and A store
  // only the visitor's stroke, so the moving lights never feed themselves.
  color=vec4(min(vec2(1.),source+trail),trail);
}
