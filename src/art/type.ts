// Encode the distance to real glyph outlines once, after the web font loads.
// Pack distance and both components of the surface normal into a single texture.
export const EM = 160;
export const CELL = 196;
export const PAD = 17;
export const BASE = 154;
const COLUMNS = 7;
const SQRT2 = Math.SQRT2;
export interface Glyph {
  u:number; v:number; advance:number;
}
function distance(pixels:Uint8ClampedArray,side:number){
  const size=side*side;
  const field=new Float32Array(size);
  for(let i=0;i<size;i++){
    const coverage=pixels[i*4+3];
    field[i]=coverage===0 ? -48 : coverage===255 ? 48 : coverage/255-.5;
  }
  for(const d of [1,-1]){
    const row=d*side;
    let i=d===1?side+1:size-side-2;
    const end=d===1?size-side-1:side;
    for(;i!==end;i+=d){
      const v=field[i];
      if(Math.abs(v)<.5) continue;
      const sign=v<0?-1:1;
      const straight=Math.min(sign*field[i-d], sign*field[i-row]);
      const diagonal=Math.min(sign*field[i-row-d],sign*field[i-row+d]);
      field[i]=sign*Math.min(sign*v,Math.max(.5,straight+1),Math.max(.707,diagonal+SQRT2));
    }
  }
  // Smooth only the normals. Keep the original field for the sharp silhouette.
  const smooth=new Float32Array(size);
  const out=new Uint8ClampedArray(size*4);
  for(let i=side;i<size-side;i++){
    out[4*i]=128+5*(field[i]*4+field[i-1]+field[i+1]+field[i-side]+field[i+side])/8;
    smooth[i]=(field[i-2]+field[i+2]+2*(field[i-1]+field[i+1])+3*field[i])/9;
  }
  for(let i=2*side;i<size-2*side;i++){
    field[i]=(smooth[i-2*side]+smooth[i+2*side]+2*(smooth[i-side]+smooth[i+side])+3*smooth[i])/9;
  }
  for(let i=4*side;i<size-4*side;i++){
    out[i*4+1]=128+(field[i-2]-field[i+2])*31.75;
    out[i*4+2]=128+(field[i-2*side]-field[i+2*side])*31.75;
    out[i*4+3]=255;
  }
  return new Uint8Array(out.buffer);
}

export function makeAlphabet(chars:string,weight:number){
  const tmp=document.createElement('canvas');
  tmp.width=tmp.height=CELL;
  const ctx=tmp.getContext('2d',{willReadFrequently:true})!;
  ctx.font=weight+' '+EM+'px Manrope, sans-serif';
  ctx.textBaseline='alphabetic';
  const glyphs=new Map<string,Glyph>();
  const unique=[...new Set(chars)];
  const width=COLUMNS*CELL,height=CELL*Math.ceil(unique.length/COLUMNS);
  const atlas=new Uint8Array(width*height*4);
  unique.forEach((ch,i)=>{
    ctx.clearRect(0,0,CELL,CELL);
    ctx.fillText(ch,PAD,BASE);
    const bits=distance(ctx.getImageData(0,0,CELL,CELL).data,CELL);
    const x=i%COLUMNS*CELL, y=Math.floor(i/COLUMNS)*CELL;
    for(let row=0;row<CELL;row++){
      atlas.set(bits.subarray(row*CELL*4,(row+1)*CELL*4),((y+row)*width+x)*4);
    }
    glyphs.set(ch,{u:x/width,v:y/height,advance:ctx.measureText(ch).width / EM});
  });
  return {glyphs,atlas,width,height};
}
