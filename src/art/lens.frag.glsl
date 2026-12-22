#version 300 es
precision highp float;

in vec2 uv;
out vec4 color;
uniform sampler2D uScene;
uniform vec2 uSize;
uniform vec4 uPointer;
uniform vec4 uRect;   // center and dimensions, in CSS pixels
uniform vec4 uPane;   // radius, rotation, type, lift
uniform float uTime;
uniform vec2 uMode;

float bell(float x){return exp2(-x*x);}
vec3 sampleAt(vec2 pos){
  vec2 p=pos/uSize;
  return texture(uScene,vec2(p.x,1.-p.y)).rgb;
}

void main() {
  float radius=uPane.x, angle=uPane.y, kind=uPane.z, hover=uPane.w;
  float deck=step(.5,kind);
  float open=max(uMode.x,uMode.y);
  float front=smoothstep(2.,3.,kind);
  float t=uTime*.56+kind*.94;
  mat2 rotation=mat2(cos(angle),sin(angle),-sin(angle),cos(angle));
  vec2 size=uRect.zw;
  vec2 local=(uv-.5)*size;
  vec2 world=uRect.xy+rotation*local;
  vec2 box=abs(local)-.5*size+radius;
  vec2 corner=max(box,0.);
  float d=radius-length(corner)-min(max(box.x,box.y),0.);
  float aa=max(.42,fwidth(d));
  if (d<-.5*aa) discard;

  // A constant-radius fillet around the face. The surface bends back toward
  // the viewer near the silhouette and spreads the light into color bands.
  float gap=abs(box.x-box.y);
  float offset=gap>=radius ? radius-max(box.x,box.y) :
      .5*(sqrt(max(0.,2.*radius*radius-gap*gap))-box.x-box.y);
  vec2 rim=sign(local)*max(box+offset,0.)/radius;
  float bevel=min(radius*.54,mix(6.8,14.,deck));
  float slope=pow(clamp(1.-offset/bevel,0.,1.),1.45);
  vec2 delta=world-uPointer.xy;
  float near=uPointer.z*bell(length(delta)/155.);
  vec2 gaze=clamp((uPointer.xy-uRect.xy)/230.,-1.,1.)*uPointer.z;
  vec2 curve=rotation*(rim*slope+.059*(uv-.5))+.014*gaze;
  vec3 n=normalize(vec3(curve,sqrt(max(.001,1.-slope*slope))));
  vec3 ray=refract(vec3(0.,0.,-1.),n,.672);
  vec2 shift=ray.xy*mix(28.,78.,deck);
  vec2 field=world+rotation*((uv-.5)*size)*mix(-.11,-.102,deck)-gaze*(3.+10.*deck);
  field.x+=deck*(kind-1.6)*3.+(deck*.25*size.x*(uv.y-.5)*angle);
  field.y+=deck*(kind-1.8)*8.;
  field+=delta*near*(.078+uPointer.w*.13);
  vec2 q=field+shift;
  vec3 through=vec3(sampleAt(q+shift*.106).r,sampleAt(q).g,sampleAt(q-shift*.106).b);
  float blur=mix(2.3,mix(2.4,7.,open),deck)*(1.-.84*slope);
  vec3 spread=sampleAt(q+vec2(.87,-.41)*blur)+sampleAt(q+vec2(.41,.87)*blur)
      +sampleAt(q+vec2(-.87,.41)*blur)+sampleAt(q+vec2(-.41,-.87)*blur);
  through=mix(through,spread*.25,.58);
  vec3 ice=vec3(.68,.76,1.);
  vec3 violet=vec3(.59,.4,1.);
  vec3 red=vec3(1.,.135,.29);
  float tilt=uv.x+.28*uv.y+.17*gaze.x+.071*sin(t);
  vec3 echo=mix(ice,violet,smoothstep(.21,.87,tilt));
  echo=mix(echo,red,smoothstep(.76,1.34,tilt)*.65);
  float soften=deck*max(open,front);
  vec3 dark=vec3(.036,.038,.058);
  vec3 c=through*mix(.72,1.015,deck);
  c=mix(c,dark,mix(.22,.09,deck)+soften*(.14+.14*open));
  c+=vec3(.034,.036,.048)*(1.-.52*deck)+echo*(.019+.039*near);
  c+=vec3(.121,.13,.16)*bell((tilt-.16)/.195)*(1.-.45*deck);
  c+=vec3(.085,.076,.105)*bell((tilt-1.14)/.15)*(1.-.34*deck);
  c+=echo*bell((uv.y-.008)/.106)*.033;
  c+=vec3(.06,.065,.085)*hover;
  c*=1.-soften*.45*smoothstep(.31,.95,uv.y);
  c*=1.-.11*deck;

  // Thin, moving reflections seen on opposite faces of the rim.
  vec2 dir=normalize(vec2(-.67+.5*sin(t),-.7)+.32*gaze);
  float facing=dot(rotation*rim,dir);
  float f=facing*facing;
  float edge=bell((d-.42)/max(aa,.78));
  float caustic=bell((d-bevel*.30)/(bevel*.15));
  float inside=bell((d-bevel*.64)/(bevel*.36));
  float chamfer=bell((d-bevel*.52)/max(aa,.86));
  float glint=bell((tilt-.19-.53*cos(t*.96))/.29);
  float spark=pow(clamp(abs(facing),0.,1.),10.);
  float key=.042+f*.57+near*.44+glint*.28;
  c*=1.-.32*caustic;
  c+=echo*inside*(.034+.102*f);
  c+=vec3(.91,.94,1.)*edge*key;
  c+=mix(echo,vec3(1.),.48)*chamfer*(.025+.23*spark+.14*near);
  c+=echo*caustic*(.062+.19*spark+.19*glint*near);
  c+=ice*(.035+.32*near+.15*glint)*bell(d/2.4);
  c+=vec3(.7,.72,.81)*bell((tilt-.26-.60*sin(t))/.12)*(.02+.062*hover);
  float spot=bell((tilt-.68-.55*sin(t+.66*gaze.x))/.27);
  c+=mix(echo,ice,.76)*deck*(spot*.26+.047)*bell((d-2.3)/1.66);
  float alpha=smoothstep(-aa*.5,aa*.5,d);
  color=vec4(c*alpha,alpha);
}
