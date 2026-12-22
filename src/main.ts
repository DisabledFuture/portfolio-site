import {lighting,pillNav} from './art/motion';
import './panels.css';

const get=<T extends HTMLElement=HTMLElement>(s:string)=>document.querySelector<T>(s)!;
const root=document.documentElement;
const reduce=matchMedia('(prefers-reduced-motion: reduce)');
const pause=get<HTMLButtonElement>('.motion');
const deck=get('.deck');
const spread=get('.spread');
const title=get('h2');
const cover=get('.cover');
const share=get<HTMLDialogElement>('#share');
let paused=false;
try {paused=localStorage.getItem('df-motion')==='off'} catch {}
let moving=!reduce.matches && !paused;
const select=pillNav(get('nav'),()=>moving);
pause.hidden=false;
const effects=lighting(moving);

function setMotion(on:boolean) {
  moving=on;
  root.classList.toggle('still',!on);
  root.classList.toggle('animated',on);
  pause.title=on?'Pause motion':'Play motion';
  pause.setAttribute('aria-label',pause.title);
  effects.motion(on);
}
setMotion(moving);
if(moving) {
  root.classList.add('arriving');
  setTimeout(()=>root.classList.remove('arriving'),1250);
}
pause.onclick=()=>{
  paused=moving;
  setMotion(!moving);
  try {localStorage.setItem('df-motion',moving?'on':'off')} catch {}
};
reduce.onchange=()=>setMotion(!reduce.matches && !paused);

let view='home';
let focusFrom:HTMLElement=cover;
function show(id:string,trigger?:HTMLElement) {
  if(id!=='projects'&&id!=='links') id='home';
  if(view===id) return;
  const open=id!=='home';
  if(trigger && view==='home') focusFrom=trigger;
  const restore=deck.contains(document.activeElement);
  view=id;
  deck.dataset.view=id;
  cover.inert=open;
  spread.inert=!open;
  get('#projects').inert=id!=='projects';
  get('#links').inert=id!=='links';
  title.textContent=id==='links'?'Links':'Projects';
  select(id);
  effects.view(id);
  if(open) {
    if(trigger===cover || restore) title.focus({preventScroll:true});
    if(trigger && deck.getBoundingClientRect().bottom>innerHeight-10)
      deck.scrollIntoView({block:'center',behavior:moving?'smooth':'instant'});
  } else if(restore) focusFrom.focus({preventScroll:true});
}
function navigate(id:string,trigger?:HTMLElement) {
  if(id===view) return;
  if(id==='home' && history.state?.deck) {
    history.back();
    return;
  }
  if(id==='home') history.replaceState(null,'',location.pathname+location.search);
  else if(view==='home') history.pushState({deck:true},'','#'+id);
  else history.replaceState(history.state,'','#'+id);
  show(id,trigger);
}
// A sideways pull scrubs the transition on touch and desktop. Vertical
// movement stays available to the browser on short screens.
let drag:{id:number; x:number; distance:number; startView:string}|undefined;
let suppressClick=false;
deck.addEventListener('dragstart',e=>e.preventDefault());
deck.addEventListener('pointerdown',e=>{
  suppressClick=false;
  if(!moving||!e.isPrimary||e.button!==0||e.ctrlKey||e.metaKey||
      (e.target as Element).closest('.close'))return;
  drag={id:e.pointerId,x:e.clientX,distance:0,startView:view};
});
deck.addEventListener('pointermove',e=>{
  if(e.pointerId!==drag?.id)return;
  const dx=Math.abs(e.clientX-drag.x);
  if(dx<9 && !suppressClick) return;
  if(!suppressClick){
    suppressClick=true;
    deck.setPointerCapture(e.pointerId);
    deck.classList.add('pulling');
  }
  drag.distance=Math.min(1,dx/(deck.clientWidth*.44));
  effects.pull(drag.distance);
});
function finishPull(e:PointerEvent) {
  if(e.pointerId!==drag?.id)return;
  const {distance,startView}=drag;
  drag=undefined;
  deck.classList.remove('pulling');
  if(!suppressClick)return;
  effects.pull(0);
  if(distance>.42 && view===startView && e.type==='pointerup')
    navigate(view==='home'?'projects':'home',cover);
}
window.addEventListener('pointerup',finishPull);
window.addEventListener('pointercancel',finishPull);
// Touch begins with implicit capture on the child. Ignore its loss when
// the deck takes over the horizontal gesture.
deck.addEventListener('lostpointercapture',e=>{
  if(e.target===deck)finishPull(e);
});
deck.addEventListener('click',e=>{
  if(suppressClick && e.detail) {
    e.preventDefault();
    e.stopImmediatePropagation();
    suppressClick=false;
  }
},true);
deck.addEventListener('click',e=>{
  if(!e.defaultPrevented && view==='home' && e.target===deck) navigate('projects',cover);
});
for(const item of document.querySelectorAll<HTMLElement>('[data-view]')){
  item.onclick=e=>{
    if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey) return;
    e.preventDefault();
    const id=item.dataset.view!;
    navigate(id,item);
    if(id==='home') window.scrollTo({top:0,behavior:moving?'smooth':'instant'});
  };
}
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&!share.open) navigate('home');
});
const syncPanel=()=>show(location.hash.slice(1));
window.addEventListener('popstate',syncPanel);
window.addEventListener('hashchange',syncPanel);
syncPanel();

const toast=get('#toast');
let timer=0;
for(const button of document.querySelectorAll<HTMLButtonElement>('[data-copy]')) {
  button.hidden=false;
  button.onclick=async()=>{
    const url=location.protocol==='file:'?'https://disabledfuture.pages.dev/':new URL(location.pathname,location.origin).href;
    try {
      await navigator.clipboard.writeText(url);
      clearTimeout(timer);
      toast.textContent='Site link copied';
      toast.classList.add('show');
      root.classList.add('copied');
      timer=window.setTimeout(()=>{
        toast.classList.remove('show');
        root.classList.remove('copied');
      },1750);
    } catch {
      const field=get<HTMLInputElement>('#address');
      field.value=url;
      share.showModal();
      field.focus();field.select();
    }
  };
}
share.onclick=e=>{if(e.target===share)share.close()};
effects.measure();
