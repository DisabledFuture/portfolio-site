import FilmWorker from './renderer.worker?worker&inline';
import type { Command } from './renderer.worker';
import { createFilm, type Palette } from './glass';

type Film=NonNullable<Awaited<ReturnType<typeof createFilm>>>;
export interface Renderer {
  resize:(width:number,height:number,quality:number)=>void;
  tint:(style:CSSStyleDeclaration)=>void;
  paint:Film['paint'];
}

// Only the profile is drawn off-thread. The rest is always native HTML.
export function startRenderer(canvas:HTMLCanvasElement, available:(renderer?:Renderer)=>void) {
  const mark=(ready:boolean)=>document.documentElement.classList.toggle('ready',ready);
  const wrap=(target:Film):Renderer=>({
    resize(w,h,quality){
      const radius=parseFloat(getComputedStyle(canvas.parentElement!).borderRadius);
      target.resize(w,h,quality,window.devicePixelRatio,radius);
    },
    tint(style){
      const read=(name:string)=>style.getPropertyValue('--'+name).trim().split(/\s+/).map(v=>Number(v)/255);
      const palette:Palette={Blue:read('blue'),Purple:read('violet'),Red:read('red'),intensity:Number(style.getPropertyValue('--shine'))};
      target.tint(palette);
    },
    paint:target.paint
  });
  const lost=()=>{mark(false);available(undefined)};
  if (typeof Worker!=='undefined' && 'transferControlToOffscreen' in canvas && typeof OffscreenCanvas!=='undefined') {
    let worker:Worker|undefined;
    try {
      const engine=worker=new FilmWorker();
      const post=(command:Command)=>engine.postMessage(command);
      // Coalesce stale cursor samples if the GPU is slower than the display.
      let pending:Command|undefined, busy=false, shown=false;
      const port=wrap({
        resize:(...size)=>post({kind:'resize',size}),
        tint:colors=>post({kind:'tint',colors}),
        paint(time,light,wave){
          const command:Command={kind:'draw',time,light,wave};
          if(busy){pending=command;return}
          busy=true;
          post(command);
        }
      });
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
      const wrapped=wrap(engine);
      available({...wrapped,paint(...args){engine!.paint(...args);mark(true)}});
    } catch {lost()}
  }
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();lost()});
  canvas.addEventListener('webglcontextrestored',fallback);
  void fallback();
}
