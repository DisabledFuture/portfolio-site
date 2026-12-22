// React Bits via Jimo. The bento, profile and navigation share spring updates
// and one pointer sample. No global animation library is needed by the page.
import {startRenderer, type Renderer} from './renderer';

const clamp=(t:number)=>Math.min(1,Math.max(0,t));
class Spring {
  pos=0;
  speed=0;
  step(target:number,dt:number,k=170,drag=20) {
    const steps=Math.max(1,Math.ceil(dt*240)), h=dt/steps;
    for (let i=0;i<steps;i++) {
      this.speed+=(k*(target-this.pos)-drag*this.speed)*h;
      this.pos+=this.speed*h;
    }
    if (Math.abs(target-this.pos)<.0005 && Math.abs(this.speed)<.004) {
      this.pos=target;
      this.speed=0;
    }
    return this.pos;
  }
  set(value:number) {this.pos=value;this.speed=0}
}

// Pill Nav. Advancing and trailing edges chase their targets independently.
export function pillNav(nav:HTMLElement, moving:()=>boolean) {
  const marker=nav.querySelector<HTMLElement>('.indicator')!;
  const items=Array.from(nav.querySelectorAll('a'));
  let selected=items[0], active=selected, raf=0, last=0, to0=0,to1=0;
  const left=new Spring(),right=new Spring();
  function slide(dt:number) {
    const dir=Math.sign(to0+to1-left.pos-right.pos);
    const k0=dir<0?520:275,k1=dir>0?520:275;
    const a=left.step(to0,dt,k0,1.58*Math.sqrt(k0));
    const b=right.step(to1,dt,k1,1.58*Math.sqrt(k1));
    marker.style.width=Math.max(0,b-a)+'px';
    marker.style.transform='translateX('+a+'px) scaleY('+(1-Math.min(.17,Math.abs(b-a-to1+to0)*.003))+')';
  }
  function draw(now:number) {
    raf=0;
    if (!moving()) { left.set(to0); right.set(to1) }
    slide(Math.min(.05,(now-last)/1000));
    last=now;
    if (left.pos!==to0 || right.pos!==to1) raf=requestAnimationFrame(draw);
  }
  function target(item:HTMLAnchorElement,instant=false) {
    active=item;
    to0=item.offsetLeft; to1=to0+item.offsetWidth;
    if (instant||!moving()) {
      left.set(to0); right.set(to1);
      slide(0);
    } else if (!raf) {
      last=performance.now();
      raf=requestAnimationFrame(draw);
    }
  }
  for(const item of items) {
    item.onpointerenter=()=>target(item);
    item.onfocus=()=>target(item);
  }
  nav.onpointerleave=()=>target(selected);
  nav.addEventListener('focusout',()=>target(selected));
  new ResizeObserver(()=>target(active,true)).observe(nav);
  target(active,true);
  return (id:string)=>{
    selected=items.find(a=>a.dataset.view===id)||items[0];
    for(const item of items) {
      if (item===selected) item.setAttribute('aria-current','page');
      else item.removeAttribute('aria-current');
    }
    target(selected);
  };
}

// Specular Button maps the pointer onto a rounded rectangle's perimeter.
// Convert back to a rim highlight so corners keep constant travel speed.
function rim(x:number,y:number,w:number,h:number) {
  const r=h, inner=w-r, arc=Math.PI*.5*r, quarter=inner+arc;
  const ax=Math.abs(x), ay=Math.abs(y);
  let s=ax>inner ? Math.atan2(ay,ax-inner)*r : arc+inner-ax;
  if(x<0) s=y>=0 ? 2*quarter-s : 2*quarter+s;
  else if(y<0) s=4*quarter-s;
  const part=Math.floor(s/quarter)%4;
  const u=part%2 ? quarter-s%quarter : s%quarter;
  return [(part===0||part===3?1:-1)*(u>arc?inner-u+arc:inner+r*Math.cos(u/r))+w,
    (part<2?1:-1)*(u>arc?r:r*Math.sin(u/r))+h];
}

export function lighting(initialMotion:boolean) {
  const canvas=document.querySelector('canvas')!;
  const tiles=Array.from(document.querySelectorAll<HTMLElement>('.tile')).map(el=>({
    el, x:new Spring(), y:new Spring(), press:new Spring(), active:false,
    bounds:{left:0,top:0,width:1,height:1}
  }));
  const light=new Float32Array([.75,.52,0,0]),wave=new Float32Array([0,0,9]);
  let film:Renderer|undefined;
  let moving=initialMotion, frame=0, prev=0, lastFilm=0, time=0, until=0;
  let mx=-500,my=-500,lx=mx,ly=my, held=false, pointer=false, quality=1, slow=0;
  let visible=true;
  const profile=tiles[0];
  let stage=canvas.getBoundingClientRect();
  const observer=new IntersectionObserver(entries=>{
    visible=entries[0].isIntersecting;
    if (visible) {lastFilm=0;wake()}
  });
  observer.observe(canvas);
  canvas.parentElement!.addEventListener('animationend',e=>{
    if(e.animationName==='arrive') measure(false);
  });

  function wake(duration=0) {
    until=Math.max(until,performance.now()+duration);
    if(!frame && !document.hidden) frame=requestAnimationFrame(draw);
  }
  function measure(resize=true) {
    stage=canvas.getBoundingClientRect();
    for(const tile of tiles) tile.bounds=tile.el.getBoundingClientRect();
    if (resize && film && stage.width && stage.height) {
      const panes=tiles.map(({el,bounds:r})=>({
        x:r.left-stage.left, y:stage.bottom-r.top-r.height, width:r.width,height:r.height,
        radius:parseFloat(getComputedStyle(el).borderTopLeftRadius)
      }));
      film.resize({width:stage.width,height:stage.height,density:Math.min(devicePixelRatio,1.8)*quality,panes});
    }
    if (!resize && !moving) return;
    lastFilm=0;
    wake(100);
  }

  function draw(now:number) {
    frame=0;
    const ms=now-prev,dt=Math.max(0,Math.min(.05,ms/1000));
    prev=now;
    const busy=moving && now<until;
    if (busy) {
      const follow=1-Math.exp(-dt/.05);
      lx+=(mx-lx)*follow; ly+=(my-ly)*follow;
      for(const tile of tiles) {
        const {el,bounds:r}=tile;
        const dx=lx-r.left,dy=ly-r.top;
        const outside=Math.hypot(Math.max(-dx,dx-r.width,0),Math.max(-dy,dy-r.height,0));
        const near=pointer?1-clamp(outside/235):0;
        const inside=near===1;
        if (near>0 || tile.active) {
          const u=tile.x.step(inside?2*clamp(dx/r.width)-1:0,dt);
          const v=tile.y.step(inside?2*clamp(dy/r.height)-1:0,dt);
          const press=tile.press.step(inside&&held?1:0,dt,420,28);
          const angle=tile===profile?2.1:4;
          const style=el.style;
          style.setProperty('--x',dx.toFixed(1)+'px');
          style.setProperty('--y',dy.toFixed(1)+'px');
          style.setProperty('--near',near.toFixed(3));
          style.setProperty('--ry',(u*angle).toFixed(3)+'deg');
          style.setProperty('--rx',(-v*angle).toFixed(3)+'deg');
          style.setProperty('--ax',(u*8).toFixed(2)+'px');
          style.setProperty('--ay',(v*7).toFixed(2)+'px');
          style.setProperty('--press',(1-.018*press).toFixed(4));
          tile.active=!!(near||u||v||press);
        }
      }
    }
    if (film && visible) {
      if (busy && ms>26 && ms<160) slow++;
      else if (ms<20) slow=Math.max(0,slow-1);
      if (slow>16 && quality===1) {
        quality=.72;
        measure();
      }
      if (!lastFilm||busy||now-lastFilm>=32) {
        const step=lastFilm?Math.min(.08,(now-lastFilm)/1000):0;
        if (moving) time+=step;
        light[0]=lx-stage.left;
        light[1]=stage.bottom-ly;
        light[2]+=((pointer?1:0)-light[2])*(1-Math.exp(-step*10));
        light[3]+=((held?1:0)-light[3])*(1-Math.exp(-step*14));
        if (moving) wave[2]=Math.min(9,wave[2]+step*1.32);
        film.paint(time,light,wave);
        lastFilm=now;
      }
    }
    if (moving && (busy||film&&visible)) frame=requestAnimationFrame(draw);
  }

  function point(e:PointerEvent) {
    if (!moving || (e.target instanceof Element && e.target.closest('dialog'))) return;
    if (!pointer) { lx=e.clientX;ly=e.clientY }
    mx=e.clientX; my=e.clientY;
    pointer=true;
    wake(820);
  }
  function leave() {
    if (!moving) return;
    pointer=held=false;
    wake(870);
  }
  window.addEventListener('pointermove',point,{passive:true});
  window.addEventListener('pointerdown',e=>{
    if (!moving || (e.target as Element).closest('dialog,.motion')) return;
    point(e);held=true;
    wave[0]=mx-stage.left;
    wave[1]=stage.bottom-my;
    wave[2]=0;
    for(const {el,bounds} of tiles){
      const x=mx-bounds.left,y=my-bounds.top;
      const distance=Math.hypot(Math.max(-x,x-bounds.width,0),Math.max(-y,y-bounds.height,0));
      if(distance>420) continue;
      const ring=document.createElement('span');
      ring.className='touchwave';
      ring.style.left=x+'px';ring.style.top=y+'px';
      el.append(ring);
      const reach=Math.hypot(Math.max(x,bounds.width-x),Math.max(y,bounds.height-y));
      const anim=ring.animate([{transform:'scale(.02)',opacity:.6},{transform:'scale(1)',opacity:0}],
        {duration:880,easing:'cubic-bezier(.16,.58,.35,1)'});
      ring.style.width=ring.style.height=2*reach+'px';
      anim.onfinish=anim.oncancel=()=>ring.remove();
    }
  },{passive:true});
  window.addEventListener('pointerup',e=>{
    if (!moving) return;
    held=false;
    if (e.pointerType!=='mouse') pointer=false;
    wake(900);
  });
  document.documentElement.addEventListener('pointerleave',leave);
  window.addEventListener('pointercancel',leave);
  window.addEventListener('blur',leave);
  document.addEventListener('visibilitychange',()=>{
    if (document.hidden) { cancelAnimationFrame(frame);frame=0;pointer=held=false }
    else {lastFilm=0;wake(800)}
  });
  for(const el of document.querySelectorAll<HTMLElement>('.specular,nav,.caption .circle')){
    el.onpointermove=e=>{
      if(!moving)return;
      const {left,top,width,height}=el.getBoundingClientRect();
      const [x,y]=rim(e.clientX-left-width/2,e.clientY-top-height/2,width/2,height/2);
      el.style.setProperty('--x',x+'px');el.style.setProperty('--y',y+'px');
    };
    el.onpointerleave=()=>{el.style.removeProperty('--x');el.style.removeProperty('--y')};
  }
  document.addEventListener('scroll',()=>measure(false),{passive:true});
  window.addEventListener('resize',()=>measure());
  new ResizeObserver(()=>measure()).observe(document.querySelector('main')!);
  // Wait for the native layout to paint before requesting a GPU context.
  requestAnimationFrame(()=>setTimeout(()=>startRenderer(canvas,renderer=>{
    film=renderer;
    if(film)measure();
  }),160));
  return {
    measure,
    motion(on:boolean) {
      moving=on;
      if (!on) {
        pointer=held=false;
        for (const tile of tiles) {
          tile.x.set(0);tile.y.set(0);tile.press.set(0);
          for(const key of ['--near','--rx','--ry','--ax','--ay','--press','--x','--y']) tile.el.style.removeProperty(key);
        }
        for(const ring of document.querySelectorAll('.touchwave'))ring.remove();
        light[2]=light[3]=0; wave[2]=9;
      }
      lastFilm=0;
      wake();
    }
  };
}
