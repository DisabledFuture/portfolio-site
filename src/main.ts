import {lighting,pillNav} from './art/motion';
import './panels.css';

const get=<T extends HTMLElement=HTMLElement>(s:string)=>document.querySelector<T>(s)!;
const root=document.documentElement;
const reduce=matchMedia('(prefers-reduced-motion: reduce)');
const stored=(key:string)=>{try{return localStorage.getItem('df-'+key)}catch{return null}};
function save(key:string,value:string) {
  try {localStorage.setItem('df-'+key,value);return true} catch {return false}
}

const toast=get('#toast');
let toastTimer=0;
function message(text:string) {
  clearTimeout(toastTimer);
  const parent=document.querySelector('dialog[open]')||document.body;
  if(parent!==toast.parentElement) parent.append(toast);
  toast.textContent=text;
  toast.classList.add('show');
  toastTimer=window.setTimeout(()=>toast.classList.remove('show'),1900);
}

// Preferences are local to this visitor and never sent to the site owner.
const pause=get<HTMLButtonElement>('.motion');
let moving=!reduce.matches && stored('motion')!=='off';
const select=pillNav(get('nav'),()=>moving);
const effects=lighting(moving);
function setMotion(on:boolean,remember=true) {
  moving=on;
  root.classList.toggle('still',!on);
  root.classList.toggle('animated',on);
  pause.title=on?'Pause motion':'Play motion';
  pause.setAttribute('aria-label',pause.title);
  effects.motion(on);
  if(remember)save('motion',on?'on':'off');
}
setMotion(moving,false);
if(moving) {
  root.classList.add('arriving');
  setTimeout(()=>root.classList.remove('arriving'),950);
}
pause.hidden=false;
pause.onclick=()=>setMotion(!moving);
reduce.onchange=()=>setMotion(!reduce.matches && stored('motion')!=='off',false);

const panels=[...document.querySelectorAll('dialog')];
function openPanel(id:string,trigger?:HTMLElement) {
  const next=panels.find(d=>d.id===id);
  const old=panels.find(d=>d.open);
  if (old===next) return;
  if (old) old.close();
  if(!next) {select('home');return}
  if (trigger && location.hash!=='#'+id) history.pushState({panel:id},'','#'+id);
  select(id);
  next.showModal();
  if (moving) {
    const r=trigger?.getBoundingClientRect();
    const dx=r ? r.left+r.width/2-innerWidth/2 : 0;
    const dy=r ? r.top+r.height/2-innerHeight/2 : 35;
    next.animate([
      {opacity:0,transform:'translate('+dx*.19+'px,'+dy*.19+'px) scale(.82)'},
      {opacity:1,transform:'translate(0,0) scale(1)'}
    ],{duration:390,easing:'cubic-bezier(.2,1,.3,1.09)'});
  }
}
for(const dialog of panels) {
  dialog.addEventListener('click',e=>{
    if(e.target!==dialog)return;
    const r=dialog.getBoundingClientRect();
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();
  });
  dialog.onclose=()=>{
    if(!panels.some(d=>d.open)) select('home');
    if(toast.parentElement===dialog){toast.classList.remove('show');document.body.append(toast)}
    if(!dialog.open && location.hash==='#'+dialog.id) {
      if(history.state?.panel===dialog.id) history.back();
      else history.replaceState(null,'',location.pathname+location.search);
    }
  };
}
for(const item of document.querySelectorAll<HTMLElement>('[data-view]')){
  item.onclick=e=>{
    if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey) return;
    e.preventDefault();
    openPanel(item.dataset.view!,item);
    if(item.dataset.view==='home')window.scrollTo({top:0,behavior:moving?'smooth':'instant'});
  };
}
const syncPanel=()=>openPanel(location.hash.slice(1));
window.addEventListener('popstate',syncPanel);
window.addEventListener('hashchange',syncPanel);
syncPanel();

for(const button of document.querySelectorAll<HTMLButtonElement>('[data-copy]')) {
  button.hidden=false;
  button.onclick=async()=>{
    const url=location.protocol==='file:'?'https://disabledfuture.pages.dev/':new URL(location.pathname,location.origin).href;
    try {
      await navigator.clipboard.writeText(url);
      message('Site link copied');
    } catch {
      if(!get<HTMLDialogElement>('#links').open)openPanel('links',button);
      const field=get<HTMLInputElement>('#links input');
      field.value=url;field.hidden=false;field.focus();field.select();
    }
  };
}
effects.measure();
