import lens from './lens.frag.glsl?raw';

const vertex = `#version 300 es
out vec2 uv;
void main() {
  uv = vec2(gl_VertexID & 1, gl_VertexID >> 1);
  gl_Position = vec4(uv * 2. - 1., 0., 1.);
}`;

// Both pieces of glass share a transparent surface. Each viewport is measured
// in CSS pixels from the bottom left, the same coordinates as the shader.
export interface Pane { x:number; y:number; width:number; height:number; radius:number }
export interface Layout { width:number; height:number; density:number; panes:Pane[] }

export async function createFilm(canvas:HTMLCanvasElement|OffscreenCanvas) {
  const gl=canvas.getContext('webgl2',{alpha:true,antialias:false,depth:false,stencil:false,powerPreference:'low-power'});
  if (!gl) return;
  const parallel=gl.getExtension('KHR_parallel_shader_compile');
  const program=gl.createProgram()!;
  for(const [kind,source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,lens]] as const) {
    const shader=gl.createShader(kind)!;
    gl.shaderSource(shader,source);
    gl.compileShader(shader);
    gl.attachShader(program,shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if(parallel) {
    while (!gl.getProgramParameter(program,parallel.COMPLETION_STATUS_KHR)) {
      if(gl.isContextLost()) return;
      await new Promise<void>(resolve=>setTimeout(resolve,12));
    }
  }
  if(!gl.getProgramParameter(program,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program)||'Glass shader failed');
  gl.useProgram(program);
  const u=(key:string)=>gl.getUniformLocation(program,key);
  const view=u('uView'), shape=u('uShape'), clock=u('uTime'), pointer=u('uPointer'), ripple=u('uWave');
  let panes:Pane[]=[], scale=1;
  return {
    resize(layout:Layout) {
      const {width,height,density}=layout;
      scale=Math.min(density,1.8,Math.sqrt(720000/(width*height)));
      panes=layout.panes;
      const w=Math.round(width*scale), h=Math.round(height*scale);
      if(canvas.width!==w||canvas.height!==h) {canvas.width=w;canvas.height=h}
    },
    paint(time:number,light:Float32Array,wave:Float32Array) {
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform1f(clock,time);
      gl.uniform4fv(pointer,light);
      gl.uniform3fv(ripple,wave);
      for (const [i,p] of panes.entries()) {
        const x=Math.round(p.x*scale),y=Math.round(p.y*scale);
        gl.viewport(x,y,Math.round((p.x+p.width)*scale)-x,Math.round((p.y+p.height)*scale)-y);
        gl.uniform4f(view,p.x,p.y,p.width,p.height);
        gl.uniform2f(shape,p.radius,i);
        gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
      }
    }
  };
}
