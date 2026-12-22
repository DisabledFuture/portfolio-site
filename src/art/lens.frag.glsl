#version 300 es
precision highp float;
in vec2 uv;
out vec4 color;
uniform vec4 uView;     // position, size in CSS pixels
uniform vec2 uShape;    // roundover radius, material
uniform vec4 uPointer;  // position, presence, pressure
uniform vec3 uWave;     // origin and age
uniform float uTime;

float bell(float x) {return exp2(-x*x);}
float pool(vec2 v) {return exp2(-dot(v,v));}

void main() {
  vec2 size=uView.zw, point=uv*size, world=uView.xy+point;
  vec2 p=point-size*.5;
  float radius=uShape.x, ruby=uShape.y;
  vec2 box=abs(p)-size*.5+radius;
  vec2 corner=max(box,0.);
  float d=radius-length(corner)-min(max(box.x,box.y),0.);
  float aa=max(fwidth(d),.45);
  if(d<-.5*aa) discard;
  // Solve for a rounded contour through this point. Its radius stays
  // constant inside the glass so that the inside corners stay round too.
  float gap=abs(box.x-box.y);
  float offset=gap>=radius ? radius-max(box.x,box.y)
      : .5*(sqrt(max(0.,2.*radius*radius-gap*gap))-box.x-box.y);
  vec2 rim=sign(p)*max(box+offset,0.)/radius;

  // A curved face flows into a rounded edge. Surface slopes change with the
  // visitor's viewpoint and the expanding wave from a press.
  float edge=min(radius*.68,min(size.x,size.y)*.104);
  float depth=max(offset,0.)/edge;
  vec2 xy=2.*uv-1.;
  float t=uTime*.6+ruby*1.6;
  vec2 drift=vec2(sin(t),cos(.77*t+1.));
  vec2 field=xy+drift*.18;
  float flow=sin(4.*field.x+2.*field.y+t)*cos(6.*field.y-1.1*field.x)
      +.3*sin(9.*field.x+14.*field.y-t)+.16*cos(28.*field.x-22.*field.y+.6*t);
  depth*=1.+.09*flow;
  float roundover=pow(max(1.-depth*.935,0.),1.45);
  vec2 cursor=(uPointer.xy-uView.xy)/size-.5;
  vec2 delta=world-uPointer.xy;
  float near=uPointer.z*pool(delta/vec2(235.,200.));
  vec2 tilt=clamp(cursor,-.7,.7)*uPointer.z;
  vec2 dr=world-uWave.xy;
  float dist=length(dr), front=dist-uWave.z*570.;
  float wave=bell(front/54.)*sin(front*.085)*max(1.-uWave.z*.77,0.);
  vec2 bow=xy*(.105+.074*xy*xy)+.022*drift-.074*tilt;
  bow+=.018*sin(4.*xy.yx+1.4*xy+drift)+.019*flow*rim*bell((depth-.36)/.61);
  bow+=.115*wave*dr/max(1.,dist)+near*(.09+.24*uPointer.w)*delta/180.;
  vec3 N=normalize(vec3(rim*roundover+bow*(1.-roundover),sqrt(max(0.,1.-roundover*roundover))));
  vec3 eye=normalize(vec3(xy*.18-.095*tilt,-1.));
  vec3 ray=refract(eye,N,1./1.49);
  vec3 mirror=reflect(eye,N);
  float grazing=1.-clamp(-dot(eye,N),0.,1.);
  float fresnel=.045+.955*pow(grazing,5.);

  // Look through the lens into a dark studio. Broad reflected softboxes bend
  // across the shoulders, with different focal depths for R, G and B.
  vec2 q=xy+1.37*ray.xy+.225*tilt;
  float lum=sin(2.3*q.y+.7*t);
  float band=q.x+.086*q.y+.038*lum-.115*drift.x;
  float spectrum=smoothstep(-.78,.52,band+.21*q.y);
  vec3 blue=vec3(.048,.29,1.), violet=vec3(.392,.076,1.), red=vec3(1.,.024,.086);
  vec3 tint=mix(blue,violet,spectrum);
  tint=mix(tint,mix(vec3(.35,.019,1.),red,smoothstep(-1.94,-.72,band+.132*q.y)),ruby);
  vec3 light=mix(tint,vec3(.9,.93,1.),.26);
  float soft=pool(vec2((band+.86)/.4,(q.y-.44)/1.1));
  float key=pool(vec2((band-.93)/.20,(q.y-.28)/1.11));
  float floorLight=pool((q+vec2(.11*drift.x,1.3))/vec2(.87,.39));
  float ceiling=pool((q-vec2(-.14,1.52))/vec2(.93,.49));
  float body=.029+.258*soft+.225*key+.327*floorLight+.14*ceiling;
  vec3 c=vec3(.028,.03,.049)+tint*body;
  c+=light*(.13*soft+.091*key+.068*ceiling);
  // Tall, diffuse light seen through the back wall.
  float window=pool(vec2((band+.58)/.245,(q.y-.42)/.82));
  float strip=pool(vec2((band-.36)/.081,(q.y-.93)/.71));
  c+=light*(window*.17+strip*.36);
  c+=.22*tint*pool(vec2((band-.39)/.153,(q.y-.51)/.87));
  c+=vec3(.097,.108,.15)*pool((mirror.xy-vec2(-.21,.57))/vec2(.83,.31));
  c+=.175*near*light+.145*near*tint*uPointer.w+.24*wave*light;
  c+=.18*light*pool((delta+sin(t)*6.)/vec2(70.,96.))*uPointer.z;

  // Light returning from the rear wall is focused into a caustic. Its
  // width and height vary as the liquid moves around each corner.
  if (depth < 2.4) {
    float side=abs(rim.x);
    float sweep=dot(rim,vec2(xy.y,xy.x));
    float shimmer=sin(sweep*17.+t*.6)*cos(24.*sweep-1.4*t)
        +.35*sin(38.*field.y+44.*field.x+.7*t)+.28*cos(62.*field.y-68.*field.x-t);
    float base=.061+.09*side+.26*max(0.,-rim.y)+.053*flow;
    float foot=bell((depth-.43-.077*flow)/.41);
    float lip=bell((depth-.087)/.078);
    float focus=.34+.088*flow+.061*side-.14*rim.y+.13*wave+.026*shimmer;
    vec3 spread=(vec3(depth-focus)+vec3(-.042,0,.039))/.089;
    vec3 caustic=exp2(-spread*spread);
    float cornerLight=abs(rim.x*rim.y)*2.;
    vec3 bounce=mix(light,mix(blue,red,ruby),.39);
    c+=tint*(base*foot+.23*lip+.085*cornerLight*bell((depth-.61)/.65));
    c+=bounce*caustic*(.051+.16*cornerLight+.152*max(-rim.y,0.)+.15*near);
    c+=tint*(.088+.076*flow)*bell((depth-1.)/.46);
    c*=1.-(.38+.09*shimmer)*bell((depth-.173-.04*flow)/.083);
    float floorHit=pool(vec2((xy.x+.38-.4*drift.x)/.49,(depth-.34+.16*flow)/.31))*max(-rim.y,0.);
    c+=mix(light,vec3(1.),.33)*floorHit*.34;
    float innerLine=bell((depth-.70-.14*flow-.041*shimmer)/.039);
    c+=vec3(.51,.56,.71)*(.15+.074*flow)*innerLine*(cornerLight+floorHit);
    // The narrow reflection of the far edge splits as it rounds the base.
    float back=depth-.245-.024*flow-.014*shimmer;
    float wall=bell((back-.055)/.038)+.6*bell((back+.052)/.024);
    float gleam=max(0.,-(rim.y+.46*rim.x))*(.54+.43*cos(xy.x*8.+1.9*t));
    c+=mix(light,vec3(1.),.35)*wall*(.085+.28*gleam+.08*near);
    c+=tint*bell(back/.12)*(.1+.12*cornerLight);
    c+=mix(light,vec3(1.),.56)*bell((depth-.055)/.032)*(.045+.21*cornerLight+.18*gleam);

    // Long white highlights in the polished face, then a crisp catchlight
    // following only the parts of the silhouette facing each light source.
    vec2 reflected=mirror.xy+.12*tilt-.052*drift;
    float right=pool((reflected-vec2(.833,.18))/vec2(.184,.47))*bell((xy.y-.32-.19*drift.x)/.58);
    float left=pool((reflected-vec2(-.89,.17))/vec2(.177,.47))*bell((xy.y-.04-.33*drift.y)/.71);
    float top=pool((reflected-vec2(-.36,.911))/vec2(.47,.094))*bell((xy.x+.57+.19*drift.x)/.3);
    float shine=smoothstep(.072,.72,right)*.81+left*.31+top*.35;
    c+=mix(light,vec3(1.),.81)*shine*smoothstep(-.17,.23,mirror.z);
    float glint=pool((xy-vec2(-.77+.2*drift.x,1.))/vec2(.29,.32))
        +pool((xy-vec2(.94,.53+.22*drift.y))/vec2(.21,.54))
        +pool((xy-vec2(.55+.21*drift.y,-1.))/vec2(.58,.33));
    c+=vec3(.89,.92,1.)*(.002+glint*.57+near*.47)*bell((d-.83)/.73);
    c+=vec3(.88,.9,1.)*glint*.35*bell((depth-.13)/.044);
    c+=.082*light*glint*foot;
    c+=.046*light*shimmer*foot;
    c*=1.-.20*cornerLight*foot;
    float sparkle=bell((depth-.16-.115*flow)/.051)*smoothstep(.74,1.28,shimmer);
    c+=vec3(.8,.86,1.)*sparkle*(.14+.12*cornerLight+.25*near);
  }
  c+=light*fresnel*.65;
  // A little subpixel dither keeps deep colors smooth on 8-bit displays.
  c+=(fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))))-.5)/255.;
  float alpha=smoothstep(-.5*aa,.5*aa,d);
  color=vec4(clamp(c,0.,1.)*alpha,alpha);
}
