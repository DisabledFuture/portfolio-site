import FilmWorker from './renderer.worker?worker&inline';
import type { Command } from './renderer.worker';
import { createFilm, type Layout } from './glass';

type Film=NonNullable<Awaited<ReturnType<typeof createFilm>>>;
export interface Renderer {
  resize:Film['resize'];
  paint:Film['paint'];
}

// Only the glass material moves to a worker. All controls remain native HTML.
export function startRenderer(canvas:HTMLCanvasElement, available:(renderer?:Renderer)=>void) {
  const mark=(ready:boolean)=>document.documentElement.classList.toggle('ready',ready);
  const lost=()=>{mark(false);available(undefined)};
  if (typeof Worker!=='undefined' && 'transferControlToOffscreen' in canvas && typeof OffscreenCanvas!=='undefined') {
    let worker:Worker|undefined;
    try {
      const engine=worker=new FilmWorker();
      const post=(command:Command)=>engine.postMessage(command);
      // Coalesce stale cursor samples if the GPU is slower than the display.
      let pending:Command|undefined, busy=false, shown=false;
      const port:Renderer={
        resize:(layout:Layout)=>post({kind:'resize',layout}),
        paint(time,light,wave){
          const command:Command={kind:'draw',time,light,wave};
          if(busy){pending=command;return}
          busy=true;
          post(command);
        }
      };
      engine.onmessage=({data})=>{
        if (data==='ready') available(port);
        else if (data==='drawn'){
          if(!shown){mark(true);shown=true}
          if(pending){post(pending);pending=undefined}
          else busy=false;
        }else{
          shown=busy=false;
          pending=undefined;
          lost();
          if (data==='unavailable') engine.terminate();
        }
      };
      engine.onerror=()=>{lost();engine.terminate()};
      const offscreen=canvas.transferControlToOffscreen();
      engine.postMessage({kind:'init',canvas:offscreen},[offscreen]);
      return;
    } catch { worker?.terminate() }
  }
  async function fallback() {
    try {
      const engine=await createFilm(canvas);
      if(!engine)return;
      available({...engine,paint(...args){engine.paint(...args);mark(true)}});
    } catch {lost()}
  }
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();lost()});
  canvas.addEventListener('webglcontextrestored',fallback);
  void fallback();
}
