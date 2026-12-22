import { createType } from './art/draw';

const get = <T extends HTMLElement = HTMLElement>(s:string) => document.querySelector<T>(s)!;
const root = document.documentElement;
const canvas = get<HTMLCanvasElement>('canvas');
const heading = get('h1');
const avatar = get('.portrait');
const dock = get('nav');
const link = get('nav a');
const marker = get('.indicator');
const pause = get<HTMLButtonElement>('.motion');
const reduce = matchMedia('(prefers-reduced-motion:reduce)');
const rows = [...document.querySelectorAll<HTMLElement>('.word')].map(element => ({
  element, text: element.textContent!.trim(), baseline: 0, em: 0, starts: [] as number[]
}));

let type: ReturnType<typeof createType> = null;
let moving = !reduce.matches;
try { moving &&= localStorage.getItem('df-motion') !== 'off' } catch { /* Storage is optional. */ }
let x=0, y=0, aimX=0, aimY=0, held=false, touched=-1e5;
let time=0, pressure=0, presence=0, prev=0, frameId=0, first=0, ripple=-1e5;
let left=0, top=0, origin=0;
let selected = link;

function wake() {
  if (type && !frameId && !document.hidden) frameId = requestAnimationFrame(frame);
}

function slide(item:HTMLElement, instant=false) {
  if (selected===item && !instant) return;
  selected=item;
  const rect=marker.getBoundingClientRect();
  const start=rect.left-dock.getBoundingClientRect().left;
  const x=item.offsetLeft, w=item.offsetWidth;
  marker.getAnimations().forEach(a=>a.cancel());
  const pos='translateX('+x+'px)';
  marker.style.width=w+'px';
  marker.style.transform=pos;
  if (instant || !moving || !rect.width || x===start) return;
  const stretch=Math.max(w,rect.width)+Math.abs(start-x)*.43;
  const middle=(start+x)/2+(rect.width+w)*.25-stretch*.5;
  marker.animate([
    {transform:'translateX('+start+'px) scaleX('+rect.width/w+')',transformOrigin:'left'},
    {transform:'translateX('+middle+'px) scale('+stretch/w+',.84)',transformOrigin:'left',offset:.32},
    {transform:'translateX('+(x+Math.sign(x-start)*3)+'px) scale(.94,1.07)',transformOrigin:'left',offset:.71},
    {transform:pos,transformOrigin:'left'}
  ],{duration:445,easing:'cubic-bezier(.24,.6,.29,1)'});
}
for (const item of [link,pause]) {
  item.onpointerenter=item.onfocus=()=>slide(item);
}
dock.onpointerleave=()=>slide(document.activeElement===pause ? pause : link);
dock.addEventListener('focusout',()=>slide(link));
function clearLight(el:HTMLElement) {
  for (const key of ['--sx','--sy','--rx','--ry']) el.style.removeProperty(key);
}
for (const panel of [avatar,dock]) {
  const highlight=(e:PointerEvent)=>{
    if (!moving) return;
    const rect=panel.getBoundingClientRect();
    const u=(e.clientX-rect.left)/rect.width,v=(e.clientY-rect.top)/rect.height;
    panel.style.setProperty('--sx',100*u+'%');
    panel.style.setProperty('--sy',100*v+'%');
    if (panel===avatar) {
      panel.style.setProperty('--rx',(0.5-v)*23+'deg');
      panel.style.setProperty('--ry',(u-0.5)*28+'deg');
    }
  };
  panel.onpointerdown=panel.onpointermove=highlight;
  panel.addEventListener('pointerleave',()=>clearLight(panel));
}

function setMotion(on:boolean) {
  moving=on;
  root.classList.toggle('still',!on);
  pause.title=on?'Pause motion':'Play motion';
  pause.setAttribute('aria-label',pause.title);
  if (!on) {
    presence=pressure=0;
    touched=ripple=-1e5;
    marker.getAnimations().forEach(a=>a.cancel());
    clearLight(avatar);
    clearLight(dock);
  }
  wake();
}
pause.hidden=false;
pause.onclick=()=>{
  setMotion(!moving);
  try { localStorage.setItem('df-motion',moving?'on':'off') } catch { /* Optional. */ }
};
reduce.onchange=()=>setMotion(!reduce.matches);
setMotion(moving);

// Read positions only on layout changes. The canvas covers just the name.
function layout() {
  slide(selected,true);
  if (!type) return;
  prev=0;
  const rect=canvas.getBoundingClientRect();
  left=rect.left;
  top=rect.top;
  const range=document.createRange();
  for (const row of rows) {
    const { element,text }=row;
    row.baseline=element.querySelector('i')!.getBoundingClientRect().top-top;
    row.em=parseFloat(getComputedStyle(element).fontSize);
    row.starts=Array.from(text,(_,i)=>{
      range.setStart(element.firstChild!,i);
      range.setEnd(element.firstChild!,i+1);
      return range.getBoundingClientRect().left-left;
    });
  }
  type.resize(rect.width,rect.height);
  wake();
}

function frame(now:number) {
  frameId=0;
  if (!type) return;
  // Maintain full input responsiveness, and spend fewer frames on ambient light.
  if (moving && !held && now-touched>2100 && now-first>1800 && now-prev<30) {
    wake();
    return;
  }
  const dt=Math.max(0,Math.min(.05,(now-prev)/1000));
  prev=now;
  const chase=moving ? 1-Math.exp(-16*dt) : 1;
  x+=(aimX-x)*chase;
  y+=(aimY-y)*chase;
  presence+=((moving&&(held||now-touched<1400)?1:0)-presence)*chase*.46;
  pressure+=(Number(held&&moving)-pressure)*chase;
  if (moving) time+=dt;
  let count=0;
  const data=type.instances;
  for (let j=0;j<rows.length;j++) {
    const {baseline,em,text,starts}=rows[j];
    for (let i=0;i<text.length;i++) {
      const glyph=type.glyphs.get(text[i])!;
      const index=count++*12;
      const cx=starts[i]+glyph.advance*em*.5;
      const dx=(x-cx)/em,dy=(y-baseline)/em+.36;
      const pull=presence*Math.exp(-dx*dx*2.12-dy*dy*2.9);
      const delay=Math.abs(origin-cx)/em*85+j*42;
      const play=moving ? Math.max(0,Math.min(1,(now-ripple-delay)/850)) : 0;
      const wave=Math.sin(play*Math.PI)*Math.sin(play*7.2);
      const entrance=moving ? Math.max(0,Math.min(1,(now-first-i*28-j*90)/815)) : 1;
      const lift=.115*(1-entrance)**2*Math.cos(entrance*8.4);
      data[index]=starts[i]; data[index+1]=baseline; data[index+2]=em; data[index+3]=j;
      data[index+4]=glyph.u; data[index+5]=glyph.v; data[index+6]=glyph.advance;
      data[index+8]=dx*pull*(.038+pressure*.064);
      data[index+9]=dy*pull*.12-.044*pull-.085*wave+lift;
      data[index+10]=dx*pull*.11-.078*wave;
      data[index+11]=play;
    }
  }
  type.draw(count,time,x,y,presence,pressure);
  if (moving) wake();
}

function react(e:PointerEvent) {
  if (!moving) return;
  aimX=e.clientX-left;
  aimY=e.clientY-top;
  if (performance.now()-touched>1800) { x=aimX; y=aimY }
  touched=performance.now();
}
window.addEventListener('pointermove',react,{passive:true});
heading.addEventListener('pointerdown',e=>{
  if (!moving) return;
  held=true;
  react(e);
  origin=aimX;
  ripple=performance.now();
  if (!type) heading.animate([{transform:'none'},{transform:'scale(1.05,.94)'},{transform:'none'}],{duration:460});
});
function release() { held=false }
window.addEventListener('pointerup',release);
window.addEventListener('pointercancel',release);
window.addEventListener('blur',release);
window.addEventListener('resize',layout);
document.addEventListener('visibilitychange',()=>{
  if (document.hidden) { cancelAnimationFrame(frameId); frameId=0 }
  else wake();
});

function initialize() {
  try {
    type=createType(canvas,rows.map(r=>r.text),770);
    layout();
    if (type) {
      cancelAnimationFrame(frameId);
      first=performance.now();
      frame(first);
      root.classList.add('ready');
    }
  } catch (e) {
    root.classList.remove('ready');
    type=null;
    console.warn('Using text rendering',e);
  }
}
canvas.addEventListener('webglcontextlost',event=>{
  event.preventDefault();
  type=null;
  root.classList.remove('ready');
});
canvas.addEventListener('webglcontextrestored',initialize);
layout();
document.fonts.load('770 64px Manrope').then(initialize,layout);
