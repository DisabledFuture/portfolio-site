import liquid from './liquid.frag.glsl?raw';
import slats from './slats.frag.glsl?raw';
import lens from './lens.frag.glsl?raw';

const vertex=`#version 300 es
out vec2 uv;
uniform vec2 uSize;
uniform vec4 uRect;
uniform vec4 uPane;
void main() {
  uv=vec2(gl_VertexID & 1, gl_VertexID >> 1);
  if(uPane.z>0.) uv+=(uv-.5)*(3./uRect.zw);
  float a=uPane.y;
  vec2 pos=uRect.xy+mat2(cos(a),sin(a),-sin(a),cos(a))*((uv-.5)*uRect.zw);
  gl_Position=vec4((2.*pos/uSize-1.)*vec2(1.,-1.),0.,1.);
}`;

// One frame contains the same geometry used to position the live HTML.
// Each lens is [centerX, centerY, width, height, radius, angle, layer, lift].
export interface Layout {width:number; height:number; density:number; quality:number; controls:Float32Array}
export interface Frame {
  time:number; light:Float32Array; wave:Float32Array; mode:Float32Array; stack:Float32Array;
}

function compile(gl:WebGL2RenderingContext,source:string) {
  const program=gl.createProgram()!;
  for(const [kind,code] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,source]] as const) {
    const shader=gl.createShader(kind)!;
    gl.shaderSource(shader,code);
    gl.compileShader(shader);
    gl.attachShader(program,shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  return program;
}

function surface(gl:WebGL2RenderingContext) {
  const target=gl.createFramebuffer(), texture=gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D,texture);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  gl.bindFramebuffer(gl.FRAMEBUFFER,target);
  gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,texture,0);
  return {target,texture,resize(w:number,h:number) {
    gl.bindTexture(gl.TEXTURE_2D,texture);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
  }};
}

export async function createFilm(canvas:HTMLCanvasElement|OffscreenCanvas) {
  const gl=canvas.getContext('webgl2',{alpha:false,antialias:false,depth:false,stencil:false,powerPreference:'low-power'});
  if (!gl) return;
  const parallel=gl.getExtension('KHR_parallel_shader_compile');
  const programs=[compile(gl,liquid),compile(gl,slats),compile(gl,lens)];
  if(parallel) {
    while (programs.some(p=>!gl.getProgramParameter(p,parallel.COMPLETION_STATUS_KHR))) {
      if(gl.isContextLost()) return;
      await new Promise<void>(resolve=>setTimeout(resolve,12));
    }
  }
  const [flow,back,glass]=programs.map(program=>{
    if(!gl.getProgramParameter(program,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program)||'Shader link failed');
    const u=(key:string)=>gl.getUniformLocation(program,key);
    return {program,size:u('uSize'),rect:u('uRect'),pane:u('uPane'),time:u('uTime'),
      pointer:u('uPointer'),ripple:u('uWave'),mode:u('uMode'),previous:u('uPrevious')};
  });
  const scene=surface(gl);
  let ink=surface(gl),nextInk=surface(gl);
  gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
  let layout:Layout;
  let scale=1, w=0,h=0;
  let fw=0,fh=0,previousTime=0,previousX=0,previousY=0,tracking=false;

  // Copy only the occupied rectangle of each rear sheet. The front sheet
  // can then refract the previous sheet's edges as well as the moving light.
  function drawLayer(ctx:WebGL2RenderingContext,data:Float32Array,i:number,copy:boolean) {
    ctx.uniform4fv(glass.rect,data,i,4);
    ctx.uniform4fv(glass.pane,data,i+4,4);
    ctx.drawArrays(ctx.TRIANGLE_STRIP,0,4);
    if(!copy) return;
    const a=data[i+5],c=Math.abs(Math.cos(a)),s=Math.abs(Math.sin(a));
    const dx=(c*data[i+2]+s*data[i+3])*.5+2,dy=(s*data[i+2]+c*data[i+3])*.5+2;
    const left=Math.max(0,Math.floor((data[i]-dx)*scale));
    const right=Math.min(w,Math.ceil((data[i]+dx)*scale));
    const bottom=Math.max(0,h-Math.ceil((data[i+1]+dy)*scale));
    const top=Math.min(h,h-Math.floor((data[i+1]-dy)*scale));
    if(right>left && top>bottom) ctx.copyTexSubImage2D(ctx.TEXTURE_2D,0,left,bottom,left,bottom,right-left,top-bottom);
  }

  return {
    resize(next:Layout) {
      layout=next;
      const {width,height,density}=layout;
      scale=Math.min(density,Math.sqrt(1480000/(width*height)))*layout.quality;
      const nw=Math.max(1,Math.round(width*scale)), nh=Math.max(1,Math.round(height*scale));
      if(w!==nw || h!==nh){
        canvas.width=w=nw;
        canvas.height=h=nh;
        scene.resize(w,h);
        // Only the soft liquid needs history. The glass edges stay at
        // display resolution, independent of the size of the flow map.
        const ratio=Math.min(.5,432/Math.max(w,h));
        fw=Math.max(1,Math.round(w*ratio));
        fh=Math.max(1,Math.round(h*ratio));
        ink.resize(fw,fh);
        nextInk.resize(fw,fh);
        tracking=false;
      }
      for(const pass of [flow,back,glass]) {
        gl.useProgram(pass.program);
        gl.uniform2f(pass.size,width,height);
        if(pass!==glass)gl.uniform4f(pass.rect,width/2,height/2,width,height);
      }
    },
    paint(frame:Frame) {
      if(!layout) return;
      const {time,light,wave,mode,stack}=frame;
      const open=Math.max(mode[0],mode[1]);
      gl.disable(gl.BLEND);
      const dt=Math.max(0,Math.min(.09,time-previousTime));
      gl.bindFramebuffer(gl.FRAMEBUFFER,nextInk.target);
      gl.bindTexture(gl.TEXTURE_2D,ink.texture);
      gl.viewport(0,0,fw,fh);
      gl.useProgram(flow.program);
      gl.uniform1f(flow.time,time);
      gl.uniform4fv(flow.pointer,light);
      gl.uniform3fv(flow.ripple,wave);
      gl.uniform2fv(flow.mode,mode);
      gl.uniform3f(flow.previous,tracking?previousX:light[0],tracking?previousY:light[1],dt);
      gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
      previousX=light[0];previousY=light[1];previousTime=time;
      tracking=light[2]>.025;
      [ink,nextInk]=[nextInk,ink];

      gl.bindFramebuffer(gl.FRAMEBUFFER,scene.target);
      gl.bindTexture(gl.TEXTURE_2D,ink.texture);
      gl.viewport(0,0,w,h);
      gl.useProgram(back.program);
      gl.uniform1f(back.time,time);
      gl.uniform4fv(back.pointer,light);
      gl.uniform3fv(back.ripple,wave);
      gl.uniform2fv(back.mode,mode);
      gl.drawArrays(gl.TRIANGLE_STRIP,0,4);

      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,null);
      gl.blitFramebuffer(0,0,w,h,0,0,w,h,gl.COLOR_BUFFER_BIT,gl.NEAREST);
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER,null);
      gl.bindTexture(gl.TEXTURE_2D,scene.texture);
      gl.enable(gl.BLEND);
      gl.useProgram(glass.program);
      gl.uniform1f(glass.time,time);
      gl.uniform4fv(glass.pointer,light);
      gl.uniform2fv(glass.mode,mode);
      for(let i=0;i<layout.controls.length;i+=8) drawLayer(gl,layout.controls,i,false);
      for(let i=0;i<stack.length;i+=8) drawLayer(gl,stack,i,i<16 && open<.985);
    }
  };
}
