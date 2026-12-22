#version 300 es
precision highp float;
in vec2 uv;
out vec4 color;

uniform vec2 uSize;
uniform float uTime;
uniform vec4 uPointer; // CSS pixels, strength, pressure
uniform vec3 uWave;    // origin and age since last press
uniform vec2 uMode;    // project spread, links spread

const vec3 blue=vec3(.032,.195,1.);
const vec3 violet=vec3(.33,.058,.96);
const vec3 red=vec3(.99,.019,.054);
const vec3 pearl=vec3(.86,.9,1.);
float gauss(float x) {return exp2(-x*x);}
float lobe(vec2 v) {return exp2(-dot(v,v));}

// A cross section through a curved edge. A broad transmission region and
// tighter internal reflections share the same moving surface coordinate.
vec3 fold(float z, float depth, vec3 hue, vec3 reverseHue, float key, float detail) {
  float aa=max(.00024,fwidth(z)*.6);
  float inside=smoothstep(-aa,aa,z);
  float h=z/max(depth,.012);
  float f=clamp(key,0.,1.);
  float base=gauss((h-.48)/.33);
  float line=gauss((h-.085)/.096);
  float secondary=gauss((h-.67)/.23);
  float glint=gauss(z/(aa+.00089));
  float fringe=gauss((h-.96)/(.024+detail*.06));
  vec3 body=hue*(base*.45+line*.32)+reverseHue*secondary*.26;
  body+=pearl*gauss((h-.125)/.05)*(.024+f*f*.61);
  body+=reverseHue*(fringe*.36+gauss((h-.79)/.058)*.11);
  // Internal reflection behind the polished face. Offset each wavelength
  // at the exit point, where the projected angle changes fastest.
  float focus=.39+.14*key+.043*detail;
  vec3 d=(h-focus+vec3(-.019,0.,.022))/.05;
  vec3 caustic=exp2(-d*d);
  body+=mix(hue,pearl,.73)*caustic*(.055+.76*f*f);
  body+=hue*.18*gauss((h-focus-.161)/.145);
  body+=mix(hue,pearl,.6)*gauss((h-.867-.092*key)/.022)*f*.39;
  body*=1.-.94*gauss((h-.274)/.126);
  body*=1.-.64*gauss((h-.035)/.026);
  vec3 result=inside*body*(.11+.91*key);
  result+=hue*(.05+.25*f)*gauss(z/.012);
  result+=mix(hue,pearl,.62)*glint*(.15+.82*f);
  return result;
}

void main(){
  float t=uTime*.54;
  vec2 ratio=uSize/max(1.,min(uSize.x,uSize.y));
  float portrait=smoothstep(.92,1.55,uSize.y/uSize.x);
  vec2 cursor=uPointer.xy/uSize;
  vec2 focus=(uv-cursor)*ratio;
  vec2 delta=(uv-uWave.xy/uSize)*ratio;
  float r=length(delta);
  float front=r-uWave.z*.64;
  float pulse=gauss(front/.082)*sin(41.*front)*max(1.-uWave.z*.61,0.);
  float pull=lobe(focus/.32)*uPointer.z;
  vec2 motion=(cursor-.5)*uPointer.z;
  vec2 p=uv+.055*motion+.011*vec2(sin(t),cos(t*.91));
  p+=(focus*pull*(.39+.46*uPointer.w)+.062*pulse*delta/max(.002,r))/ratio;
  p+=vec2(.008,-.052)*uMode.x+vec2(-.12,.067)*uMode.y;
  // The tallest part of the glass moves to the right of the portrait on narrow displays.
  p.y+=portrait*(p.y-.50)*.31;
  p.x+=portrait*.09*(1.-p.y);
  float x=p.x, y=p.y;
  // The virtual surface rolls slightly around the viewer as it settles.
  float skew=.073*sin(p.y*4.4+t*.49)*sin(p.x*4.1-.43*t);
  x+=skew*.72;
  y+=.033*cos(p.x*5.1+.45*t)*sin(p.y*5.4-.68*t);
  float drift=sin(.63*t), roll=cos(.83*t+.42), run=sin(1.5*t);
  float lens=smoothstep(.08,.97,x);
  vec3 tint=mix(blue,violet,smoothstep(.32,.83,x+.10*roll));
  vec3 glow=mix(violet,red,smoothstep(.68,.91,x-.075*drift));
  float bend=.142*sin(5.48*x-1.54+.64*drift)+.058*cos(6.83*x+.52*roll);
  float slope=.863-.478*x+bend+.053*roll;
  float crest=slope-.58*smoothstep(.41+.096*drift,1.32,x);
  float thickness=.132+.188*(.5+.5*sin(x*7.+t));
  float z=y-crest;
  float a=.96*gauss((x-.62-.103*roll)/.151)+.86*gauss((x-.052-.118*drift)/.149);
  float b=gauss((x-.925-.05*run)/.155);
  vec3 c=vec3(.012,.013,.024);
  c+=vec3(.016,.016,.035)*lobe((p-vec2(.5,.5))/vec2(.7,.58));
  c+=tint*.048*gauss((z-.04)/.34)*(.36+.64*a);
  c+=glow*.071*gauss((z-.13)/.25)*lens;
  c+=tint*.063*gauss((z+.15)/.095);
  float upper=y+.45-.71*gauss((x+.48-.085*drift)/.71)+x*.21;
  c+=blue*.12*gauss((upper-.008)/.205);
  c+=fold(-upper,.23,blue,violet,.14,.8)*.28;

  // Rear face and a return reflection traveling in the opposing direction.
  float back=crest-.28+.43*x+.104*sin(5.75*x+1.+roll)+.06*drift;
  float backZ=y-back;
  c+=fold(backZ,.08+.12*lens,glow,tint,.055+.74*b,.68)*(.23+.72*lens);
  c+=glow*.18*gauss((backZ-.078)/.13)*b;
  c+=tint*.08*gauss((backZ-.28)/.11)*a;

  // A single continuous, inverting curve across the viewport.
  c*=1.-.57*smoothstep(-.001,.025,z)*gauss(z/.19);
  c+=fold(z,thickness,tint,glow,.048+.94*a,.21);
  // White highlights travel along the cusp, and catch it again from below.
  float highlight=gauss((x-.51-.22*cos(t*.88))/.114);
  float cut=z-.031-.061*sin(t*.68-4.*x);
  c+=mix(tint,pearl,.59)*gauss(cut/.018)*highlight*.38;
  c+=mix(tint,pearl,.73)*gauss(cut/.004)*highlight*.42;
  float below=z-thickness*(1.08-.46*sin(t*.78+4.6*x));
  c+=mix(blue,violet,lens)*gauss(below/.046)*(.075+.27*highlight);
  c*=1.-.45*gauss((below-.061)/.047);
  c+=tint*gauss((z-.156-.094*drift)/.115)*.23*gauss((x-.26-.18*roll)/.34);
  c+=blue*.15*gauss((z+.085-.06*roll)/.14)*gauss((x-.04+.11*roll)/.22);
  float reverse=crest+(.135+.098*cos(5.*x+.75*roll))+.054*drift;
  float w=y-reverse;
  float caustic=gauss((x-.45-.18*drift)/.118);
  vec3 transmitted=mix(tint,glow,smoothstep(.36,.91,x));
  c+=fold(-w,.064+.103*lens,transmitted,tint,.055+.68*caustic+.57*b,.38)*.72;
  c+=transmitted*.134*gauss((w-.026)/.154)*(.19+caustic);
  c*=1.-.4*gauss((w-.067)/.054);

  // The curved cut disappears off the edge of the screen.
  float edge=1.067-.29*y+.078*sin(y*5.+roll)+.052*drift;
  float wall=x-edge;
  float beam=gauss((y-.34-.19*drift)/.32);
  c*=1.-.52*smoothstep(-.02,.014,wall);
  c+=fold(wall,.216+.058*roll,glow,red,.057+.91*beam,.68);
  c+=red*gauss((wall-.074)/.081)*(.067+.41*beam);
  c+=glow*.067*gauss((wall+.06)/.18);
  c*=1.-.68*gauss((wall+.021)/.036)*beam;
  c+=red*.18*gauss((wall-.17)/.058)*beam;

  float veil=lobe((uv-vec2(mix(.245,.5,portrait),mix(.46,.32,portrait)))/vec2(.295,.19));
  c*=1.-.52*veil;
  c*=1.-.45*smoothstep(.82,1.04,uv.y);
  c+=mix(tint,glow,.34)*(.102*pull+.119*pulse);
  c+=pearl*(.038*pull+.064*pulse);
  c+=mix(pearl,tint,.6)*gauss((front-.028)/.014)*max(0.,1.-uWave.z*1.16)*.13;
  c=1.-exp(-max(c,0.)*1.48);
  c+=(fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))))-.5)/255.;
  color=vec4(c,1.);
}
