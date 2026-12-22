import { createFilm, type Layout } from './glass';

export type Command =
  | { kind:'init', canvas:OffscreenCanvas }
  | { kind:'resize', layout:Layout }
  | { kind:'draw', time:number, light:Float32Array, wave:Float32Array };

let film: Awaited<ReturnType<typeof createFilm>>;
async function init(canvas:OffscreenCanvas) {
  try {
    film=await createFilm(canvas);
    self.postMessage(film?'ready':'unavailable');
  } catch {
    self.postMessage('unavailable');
  }
}
self.onmessage=(e:MessageEvent<Command>)=>{
  const cmd=e.data;
  switch(cmd.kind) {
    case 'init':
      cmd.canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();film=undefined;self.postMessage('lost')});
      cmd.canvas.addEventListener('webglcontextrestored',()=>init(cmd.canvas));
      void init(cmd.canvas);
      break;
    case 'resize': film?.resize(cmd.layout);break;
    case 'draw':
      film?.paint(cmd.time,cmd.light,cmd.wave);
      self.postMessage('drawn');
      break;
  }
};
