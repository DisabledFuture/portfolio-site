// React Bits via Jimo. The glass stack and navigation share spring updates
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
  const deck=document.querySelector<HTMLElement>('.deck')!;
  const cover=document.querySelector<HTMLElement>('.cover')!;
  const sheets=Array.from(deck.querySelectorAll<HTMLElement>('.sheet'));
  const slots=Array.from(deck.querySelectorAll<HTMLElement>('.slot'));
  const controls=Array.from(document.querySelectorAll<HTMLElement>('.optic'));
  const light=new Float32Array([0,0,0,0]),wave=new Float32Array([0,0,9]);
  const mode=new Float32Array(2),stack=new Float32Array(24);
  const spread=sheets.map(()=>new Spring());
  const name=document.querySelector('h1')!;
  const avatar=document.querySelector<HTMLElement>('.avatar img')!;
  let nameRect=name.getBoundingClientRect(),pull=0;
  const arrival=new Spring();
  if(!initialMotion) arrival.set(1);
  const hover=new Spring(),horizontal=new Spring(),vertical=new Spring(),links=new Spring();
  let view='home',over=false,held=false,pointer=false,moving=initialMotion;
  let film:Renderer|undefined;
  let width=0,height=0,quality=1,slow=0,animation=0,prev=0,lastDraw=0,until=0,time=0;
  let mx=0,my=0,lx=0,ly=0;
  let base=canvas.getBoundingClientRect(),bounds=deck.getBoundingClientRect();
  let rows=slots.map(el=>el.getBoundingClientRect());
  const approach=(v:number,target:number,speed:number)=>v+(target-v)*speed;

  function wake(duration=0) {
    until=Math.max(until,performance.now()+duration);
    if(!animation && !document.hidden) animation=requestAnimationFrame(draw);
  }
  function measure() {
    base=canvas.getBoundingClientRect();
    bounds=deck.getBoundingClientRect();
    rows=slots.map(el=>el.getBoundingClientRect());
    nameRect=name.getBoundingClientRect();
    width=base.width;height=base.height;
    if(!width||!height)return;
    const lenses=new Float32Array(controls.length*8);
    controls.forEach((el,i)=>{
      const r=el.getBoundingClientRect();
      lenses.set([r.left-base.left+r.width/2,r.top-base.top+r.height/2,r.width,r.height,r.height/2,0,0,0],i*8);
    });
    film?.resize({width,height,density:Math.min(devicePixelRatio,1.8),quality,controls:lenses});
    lastDraw=0;
    pose(0);
    wake(100);
  }

  // The front sheet carries the clickable cover. In the open position each
  // sheet lands exactly behind the corresponding accessible row.
  function pose(dt:number) {
    const open=view!=='home';
    const advance=(s:Spring,to:number,k=175)=>{
      if(!moving) s.set(to);
      return s.step(to,dt,k,1.65*Math.sqrt(k));
    };
    const fan=advance(arrival,1,64);
    const lift=advance(hover,over&&!open&&moving?1:0,135);
    const {width:w,height:h}=bounds;
    if(!w||!h)return;
    const cx=bounds.left+w*.5,cy=bounds.top+h*.5;
    const x=advance(horizontal,pointer&&moving?clamp((lx-cx)/w+.5)-.5:0,105);
    const y=advance(vertical,pointer&&moving?clamp((ly-cy)/h+.5)-.5:0,105);
    const target=open?1-pull:pull;
    const link=advance(links,view==='links'?target:0);
    // The light in the lettering follows the same spring as the cards.
    const strength=pointer&&moving?clamp(1-Math.abs(ly-nameRect.top-nameRect.height/2)/293):0;
    name.style.setProperty('--spot',(lx-nameRect.left).toFixed(1)+'px');
    name.style.setProperty('--energy',strength.toFixed(2));
    avatar.style.transform='perspective(390px) rotateY('+(x*16)+'deg) rotateX('+(-y*12)+'deg)';
    mode[1]=Math.max(0,link);
    for (let i=0;i<3;i++) {
      const row=rows[i],k=i-1;
      const s=advance(spread[i],target,pull?345:(open?240-48*i:135+50*i));
      const rest=1-s;
      const dx=(k*.036*fan+(k+1.5)*.023*x+lift*k*.024)*w;
      const dy=(.018+k*.113*fan+.029*k*y+lift*k*.057)*h;
      const angle=((-1+k)*.096*fan+(x*.055-y*.027)*(i===2?lift:1)+lift*(k*.058+.016))*rest;
      const px=approach(cx+dx,row.left+row.width/2,s);
      const py=approach(cy+dy,row.top+row.height/2,s);
      const rw=approach(w*(.876+.023*k+.018*lift),row.width,s);
      const rh=approach(h*(.678+.012*k+.012*lift),row.height,s);
      const radius=approach(Math.min(30,w*.065),Math.min(23,row.height*.31),s);
      const boost=lift*rest*(.28+i*.3);
      stack.set([px-base.left,py-base.top,rw,rh,radius,angle,i+1,boost],i*8);
      const style=sheets[i].style;
      style.width=rw+'px';style.height=rh+'px';style.borderRadius=radius+'px';
      style.transform='translate3d('+(px-cx)+'px,'+(py-cy)+'px,0) translate(-50%,-50%) rotate('+angle+'rad)';
      if(i===2) {
        mode[0]=Math.max(0,s);
        if(!open || s<.95) {
          cover.style.transform=style.transform;
          cover.style.width=rw+'px';cover.style.height=rh+'px';
        }
      }
    }
  }
  function draw(now:number) {
    animation=0;
    const ms=now-prev,dt=Math.max(0,Math.min(.05,ms/1000));
    const busy=moving&&(now<until||arrival.pos!==1);
    prev=now;
    if(busy){
      const speed=1-Math.exp(-dt*15);
      lx=approach(lx,mx,speed);ly=approach(ly,my,speed);
      pose(dt);
    }
    if(film) {
      if (busy && ms>26 && ms<135) slow++;
      else if(ms<21) slow=Math.max(0,slow-1);
      if(slow>18 && quality===1) {quality=.72;measure()}
      if(!lastDraw || (moving && now-lastDraw>=(busy?10:33)-.7)) {
        const step=lastDraw?Math.min(.09,(now-lastDraw)/1000):0;
        if(moving)time+=step;
        light[0]=lx-base.left;light[1]=ly-base.top;
        light[2]=approach(light[2],pointer?1:0,1-Math.exp(-step*8));
        light[3]=approach(light[3],held?1:0,1-Math.exp(-step*13));
        if(moving) wave[2]=Math.min(9,wave[2]+step);
        film.paint({time,light,wave,mode,stack});
        lastDraw=now;
      }
    }
    if(!animation && moving && (busy||film)) animation=requestAnimationFrame(draw);
  }

  function point(e:PointerEvent) {
    if(!moving)return;
    if(!pointer){lx=e.clientX;ly=e.clientY}
    mx=e.clientX;my=e.clientY;pointer=true;
    wake(860);
  }
  function leave() {
    if(!moving)return;
    pointer=held=over=false;wake(900);
  }
  window.addEventListener('pointermove',point,{passive:true});
  window.addEventListener('pointerdown',e=>{
    if(!moving || (e.target as Element).closest('.motion, dialog'))return;
    point(e);held=true;
    wave[0]=mx-base.left;wave[1]=my-base.top;wave[2]=0;
    wake(1300);
  },{passive:true});
  window.addEventListener('pointerup',e=>{
    if(!moving)return;
    held=false;
    if(e.pointerType!=='mouse')pointer=over=false;
    wake(950);
  });
  for(const el of controls){
    el.onpointermove=e=>{
      if(!moving)return;
      const {left,top,width,height}=el.getBoundingClientRect();
      const [x,y]=rim(e.clientX-left-width/2,e.clientY-top-height/2,width/2,height/2);
      el.style.setProperty('--x',x+'px');el.style.setProperty('--y',y+'px');
    };
    el.onpointerleave=()=>{el.style.removeProperty('--x');el.style.removeProperty('--y')};
  }
  deck.onpointerenter=()=>{over=true;wake(900)};
  cover.onfocus=()=>{if(cover.matches(':focus-visible')){over=true;wake(900)}};
  deck.onpointerleave=cover.onblur=()=>{over=false;wake(900)};
  document.documentElement.addEventListener('pointerleave',leave);
  window.addEventListener('pointercancel',leave);
  window.addEventListener('blur',leave);
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden){cancelAnimationFrame(animation);animation=0;pointer=held=over=false}
    else {lastDraw=0;wake(1100)}
  });
  document.addEventListener('scroll',()=>{
    base=canvas.getBoundingClientRect();
    bounds=deck.getBoundingClientRect();
    rows=slots.map(el=>el.getBoundingClientRect());
    nameRect=name.getBoundingClientRect();
    if(moving)wake(360);
  },{passive:true});
  window.addEventListener('resize',measure);
  const observer=new ResizeObserver(measure);
  for(const el of [canvas,deck,...controls])observer.observe(el);
  document.fonts.ready.then(measure);
  requestAnimationFrame(()=>startRenderer(canvas,renderer=>{
    film=renderer;
    measure();
  }));
  return {
    measure,
    pull(distance:number) {
      pull=distance;
      deck.style.setProperty('--pull',String(distance));
      wake(1000);
    },
    view(id:string) {
      view=id;
      if(id!=='home')over=false;
      lastDraw=0;
      pose(0);wake(1200);
    },
    motion(on:boolean) {
      moving=on;
      if(!on){
        pull=0;
        pointer=held=over=false;
        light[2]=light[3]=0;wave[2]=9;
      }
      lastDraw=0;
      measure();
    }
  };
}
