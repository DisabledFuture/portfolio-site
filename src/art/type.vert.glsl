#version 300 es
layout(location=0) in vec4 plane;  // glyph origin in CSS pixels, em, style
layout(location=1) in vec4 atlas;  // texture start, advance, phase
layout(location=2) in vec4 pose;   // local translation, shear, play progress
uniform vec2 view;
out vec2 local;
out vec2 screen;
flat out vec4 g;
flat out vec3 info;
void main(){
  vec2 quad=vec2((gl_VertexID==1||gl_VertexID==3)?1.:0.,gl_VertexID>=2?1.:0.);
  local=mix(vec2(-.09375,-.91),vec2(atlas.z+.09375,.105),quad);
  vec2 q=local+pose.xy;
  q.x+=pose.z*(q.y+.34);
  vec2 xy=plane.xy+q*plane.z;
  screen=xy/view;
  g=atlas;
  info=vec3(plane.w,plane.z,pose.w);
  gl_Position=vec4(screen*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);
}
