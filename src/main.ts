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
const motion=get<HTMLInputElement>('#animated');
const hourMode=get<HTMLInputElement>('#clock-mode');
const intensity=get<HTMLInputElement>('#intensity');
const level=get<HTMLOutputElement>('output');
const tint=Array.from(document.querySelectorAll<HTMLInputElement>('[name=tint]'));
const time=get<HTMLButtonElement>('.clock');
const dateText=get('.date');
const hands=['hour','minute','second'].map(n=>get('.'+n));
const digits=get('.digits');
const tune=get('.tune');
let moving=!reduce.matches && stored('motion')!=='off';
const select=pillNav(get('nav'),()=>moving);
const effects=lighting(moving);
function setMotion(on:boolean,remember=true) {
  moving=on;
  root.classList.toggle('still',!on);
  root.classList.toggle('animated',on);
  motion.checked=on;
  get('.motion-label').textContent=on?'Pause motion':'Play motion';
  effects.motion(on);
  if(remember)save('motion',on?'on':'off');
}
setMotion(moving,false);
if(moving) {
  root.classList.add('arriving');
  setTimeout(()=>root.classList.remove('arriving'),950);
}
pause.hidden=tune.hidden=false;
pause.onclick=()=>setMotion(!moving);
motion.onchange=()=>setMotion(motion.checked);
reduce.onchange=()=>setMotion(!reduce.matches && stored('motion')!=='off',false);

function palette(remember=true) {
  const value=tint.find(el=>el.checked)?.value||'0';
  root.dataset.tint=value;
  root.style.setProperty('--shine',String(Number(intensity.value)/100));
  level.value=intensity.value+'%';
  intensity.style.setProperty('--fill',(Number(intensity.value)-10)/.9+'%');
  effects.tint();
  if(remember) {
    save('tint',value);
    save('intensity',intensity.value);
  }
}
(tint.find(r=>r.value===stored('tint'))||tint[0]).checked=true;
intensity.value=stored('intensity')||'80';
palette(false);
tint.forEach(el=>el.onchange=()=>palette());
intensity.oninput=()=>palette();
// Elastic Slider's bounded overshoot. The native range keeps keyboard and touch behavior.
const rubber=(distance:number,limit:number)=>(2/(1+Math.exp(-distance/limit))-1)*limit;
intensity.onpointermove=e=>{
  if(!e.buttons || !moving) return;
  const r=intensity.getBoundingClientRect();
  const past=e.clientX<r.left?e.clientX-r.left:Math.max(0,e.clientX-r.right);
  intensity.style.transformOrigin=past<0?'right':'left';
  intensity.style.transform='scaleX('+(1+Math.abs(rubber(past,13))/r.width)+')';
};
intensity.onpointerup=intensity.onpointercancel=()=>intensity.style.removeProperty('transform');

// Jimo Counter's shortest route around a ten-digit wheel.
let previous='',timer=0;
function clock() {
  const date=new Date(), hr=date.getHours(),use24=hourMode.checked;
  const h=use24?String(hr).padStart(2,'0'):String(hr%12||12);
  const stamp=h+':'+String(date.getMinutes()).padStart(2,'0');
  const am=use24?'':hr<12?'AM':'PM';
  const sec=date.getSeconds(), min=date.getMinutes();
  hands[2].style.rotate=sec*6+'deg';
  if(stamp+am!==previous) {
    const today=date.toLocaleDateString('en-US',{weekday:'long',month:'long',day:'numeric'});
    dateText.textContent=today;
    time.setAttribute('aria-label',today+', local time '+stamp+' '+am+'. Change clock format');
    time.querySelector('small')!.textContent=am;
    hands[0].style.rotate=(hr*30+min*.5)+'deg';
    hands[1].style.rotate=min*6+'deg';
    digits.replaceChildren();
    Array.from(stamp).forEach((n,idx)=>{
      const old=previous.length===stamp.length+am.length ? previous[idx] : n;
      const wheel=document.createElement('i');
      digits.append(wheel);
      if(n===old||!moving||n===':'||old===':') {wheel.textContent=n;return}
      const up=(Number(n)-Number(old)+10)%10;
      const step=up>5?up-10:up;
      for(let i=0;i<=Math.abs(step);i++) {
        const face=document.createElement('b');
        face.textContent=String((Number(old)+i*Math.sign(step)+10)%10);
        if(step<0)wheel.prepend(face);else wheel.append(face);
      }
      const start=step<0?step*1.45:0,end=step>0?-step*1.45:0;
      wheel.animate([{translate:'0 '+start+'em'},{translate:'0 '+end+'em'}],{duration:490,easing:'cubic-bezier(.21,.85,.32,1)',fill:'forwards'});
    });
    previous=stamp+am;
  }
  clearTimeout(timer);
  const interval=moving?1000:60000;
  if(!document.hidden) timer=window.setTimeout(clock,interval+12-Date.now()%interval);
}
hourMode.checked=stored('clock')==='24';
time.onclick=()=>{hourMode.checked=!hourMode.checked;changeClock()};
function changeClock(){save('clock',hourMode.checked?'24':'12');clock()}
hourMode.onchange=changeClock;
document.addEventListener('visibilitychange',clock);
motion.addEventListener('change',clock);
pause.addEventListener('click',clock);
reduce.addEventListener('change',clock);
clock();

const panels=[...document.querySelectorAll('dialog')];
function openPanel(id:string,trigger?:HTMLElement) {
  const next=panels.find(d=>d.id===id);
  const old=panels.find(d=>d.open);
  if (old) old.close();
  if(!next) {select('home');return}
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
    if(location.hash==='#'+dialog.id)history.replaceState(null,'',location.pathname+location.search);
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
window.addEventListener('hashchange',()=>openPanel(location.hash.slice(1)));
if(location.hash) openPanel(location.hash.slice(1));

const note=get<HTMLTextAreaElement>('#scratch');
const clear=get<HTMLButtonElement>('#clear');
const status=get('#note-status');
let lastNote='';
function updateNote(persist=true) {
  const hasText=!!note.value.trim();
  get('#notes-count').textContent=hasText?'1 note':'0 notes';
  clear.disabled=!hasText&&!lastNote;
  clear.title=!hasText&&lastNote?'Undo clear':'Clear note';
  clear.setAttribute('aria-label',clear.title);
  if(persist) status.textContent=save('note',note.value)?(lastNote?'Note cleared. Tap again to undo.':'Saved only on this device'):'Only available until this page closes';
}
note.value=stored('note')||'';
updateNote(false);
note.oninput=()=>{lastNote='';updateNote()};
clear.onclick=()=>{
  [lastNote,note.value]=[note.value,lastNote];
  updateNote();
};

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
