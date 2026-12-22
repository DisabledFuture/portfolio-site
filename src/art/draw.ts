import vertex from './type.vert.glsl?raw';
import fragment from './type.frag.glsl?raw';
import { makeAlphabet } from './type';

export function createType(canvas:HTMLCanvasElement,words:string[],weight:number){
  const gl=canvas.getContext('webgl2',{alpha:true,premultipliedAlpha:true,antialias:false,depth:false,stencil:false,powerPreference:'low-power'});
  if (!gl) return null;
  const program=gl.createProgram()!;
  for(const [kind,source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]] as const){
    const shader=gl.createShader(kind)!;
    gl.shaderSource(shader,source);
    gl.compileShader(shader);
    gl.attachShader(program,shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  const {glyphs,atlas,width,height}=makeAlphabet(words.join(''),weight);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program)||'Shader compile failed');
  gl.useProgram(program);
  const texture=gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D,texture);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,width,height,0,gl.RGBA,gl.UNSIGNED_BYTE,atlas);
  const uniforms=Object.fromEntries(['texel','view','pointer','clock','touch','pressure','detail'].map(name=>[name,gl.getUniformLocation(program,name)]));
  gl.uniform2f(uniforms.texel,1/width,1/height);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
  const instances=new Float32Array(words.join('').length*12);
  gl.bufferData(gl.ARRAY_BUFFER,instances.byteLength,gl.DYNAMIC_DRAW);
  for(let i=0;i<3;i++){
    gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(i,4,gl.FLOAT,false,48,i*16);
    gl.vertexAttribDivisor(i,1);
  }
  return {
    glyphs,instances,
    resize(w:number,h:number){
      const ratio=Math.min(2,devicePixelRatio,Math.sqrt(2700000/(w*h)));
      canvas.width=Math.round(w*ratio);
      canvas.height=Math.round(h*ratio);
      gl.viewport(0,0,canvas.width,canvas.height);
      gl.uniform2f(uniforms.view,w,h);
      gl.uniform1f(uniforms.detail,ratio);
    },
    draw(count:number,seconds:number,x:number,y:number,touch:number,pressure:number){
      gl.clear(gl.COLOR_BUFFER_BIT);
      if(!count)return;
      gl.uniform2f(uniforms.pointer,x,y);
      gl.uniform1f(uniforms.clock,seconds);
      gl.uniform1f(uniforms.touch,touch);
      gl.uniform1f(uniforms.pressure,pressure);
      gl.bufferSubData(gl.ARRAY_BUFFER,0,instances,0,count*12);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,count);
    }
  };
}
