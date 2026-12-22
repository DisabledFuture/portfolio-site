import silk from './silk.frag.glsl?raw';
import lens from './lens.frag.glsl?raw';

const vertex = `#version 300 es
out vec2 uv;
void main() {
  uv = vec2(gl_VertexID==1?2.:0., gl_VertexID==2?2.:0.);
  gl_Position=vec4(uv*2.-1.,0.,1.);
}`;

// The profile uses one context. Its first pass replaces a backdrop snapshot
// with live light, rendered smaller than the high-resolution glass on top.
export interface Palette {
  Blue:number[]; Purple:number[]; Red:number[]; intensity:number;
}
export async function createFilm(canvas:HTMLCanvasElement|OffscreenCanvas) {
  const gl=canvas.getContext('webgl2',{alpha:false,antialias:false,depth:false,stencil:false,powerPreference:'low-power'});
  if (!gl) return;
  function makeProgram(ctx: WebGL2RenderingContext, fragment:string) {
    const program=ctx.createProgram()!;
    for (const [kind,source] of [[ctx.VERTEX_SHADER,vertex],[ctx.FRAGMENT_SHADER,fragment]] as const) {
      const shader=ctx.createShader(kind)!;
      ctx.shaderSource(shader,source);
      ctx.compileShader(shader);
      ctx.attachShader(program,shader);
      ctx.deleteShader(shader);
    }
    ctx.linkProgram(program);
    const uniforms:Record<string,WebGLUniformLocation|null>={};
    return {program,uniforms,fragment};
  }
  const parallel=gl.getExtension('KHR_parallel_shader_compile');
  const cloth=makeProgram(gl,silk), glass=makeProgram(gl,lens);
  const passes=[cloth,glass];
  if (parallel) {
    while (passes.some(p=>!gl.getProgramParameter(p.program,parallel.COMPLETION_STATUS_KHR))) {
      if (gl.isContextLost()) return;
      await new Promise<void>(resolve=>setTimeout(resolve,12));
    }
  }
  for(const {program,uniforms,fragment} of passes){
    if(!gl.getProgramParameter(program,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program)||'Shader compile failed');
    for(const m of fragment.matchAll(/uniform \w+ (\w+);/g)) uniforms[m[1]]=gl.getUniformLocation(program,m[1]);
  }
  const backdrop=gl.createTexture(), buffer=gl.createFramebuffer();
  gl.bindTexture(gl.TEXTURE_2D,backdrop);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  let w=0,h=0,tw=0,th=0;

  return {
    resize(width:number,height:number,quality:number,density:number,radius:number) {
      w=width; h=height;
      const dpr=Math.min(density,1.65,Math.sqrt(580000/(w*h)))*quality;
      canvas.width=Math.round(w*dpr); canvas.height=Math.round(h*dpr);
      tw=Math.max(1,Math.ceil(canvas.width*.58)); th=Math.max(1,Math.ceil(canvas.height*.58));
      gl.bindTexture(gl.TEXTURE_2D,backdrop);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,tw,th,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
      gl.bindFramebuffer(gl.FRAMEBUFFER,buffer);
      gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,backdrop,0);
      if (gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE) throw Error('Glass buffer unavailable');
      gl.bindFramebuffer(gl.FRAMEBUFFER,null);
      gl.useProgram(glass.program);
      gl.uniform1f(glass.uniforms.uRadius,radius);
      gl.uniform1i(glass.uniforms.uBackdrop,0);
    },
    tint(colors:Palette) {
      gl.useProgram(cloth.program);
      for(const name of ['Blue','Purple','Red'] as const) {
        gl.uniform3fv(cloth.uniforms['u'+name],colors[name]);
      }
      gl.useProgram(glass.program);
      gl.uniform1f(glass.uniforms.uIntensity,colors.intensity);
    },
    paint(time:number,pointer:Float32Array,wave:Float32Array) {
      for (const pass of passes) {
        const first=pass===cloth;
        gl.bindFramebuffer(gl.FRAMEBUFFER,first?buffer:null);
        gl.viewport(0,0,first?tw:canvas.width,first?th:canvas.height);
        gl.useProgram(pass.program);
        const u=pass.uniforms;
        gl.uniform2f(u.uView,w,h);
        gl.uniform1f(u.uTime,time*.63);
        gl.uniform4fv(u.uPointer,pointer);
        gl.uniform3fv(u.uWave,wave);
        gl.drawArrays(gl.TRIANGLES,0,3);
      }
    }
  };
}
