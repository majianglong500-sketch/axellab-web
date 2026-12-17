'use strict';
const $=s=>document.querySelector(s),all=s=>Array.from(document.querySelectorAll(s)),en=document.documentElement.lang==='en';
function menu(open){
 $('.toggle').setAttribute('aria-expanded',open);
 document.body.classList.toggle('menu',open)
}
$('.toggle').onclick=()=>menu(!document.body.classList.contains('menu'));
$('main').addEventListener('click',()=>menu(false));
window.addEventListener('keydown',e=>{if(e.key==='Escape')menu(false)});
function syncLanguage(){
 const a=$('[data-lang]');a.href=a.getAttribute('href').split(/[?#]/)[0]+location.search+location.hash;
}
syncLanguage();window.addEventListener('hashchange',syncLanguage);
function followFormerCollectionLink(){
 if(!document.body.classList.contains('p-ar-walls'))return;
 const id=location.hash.slice(1);
 if(id==='ar-youyi'||id==='cr-history-corridor')location.replace((en?'en-':'')+id+'.html');
}
followFormerCollectionLink();window.addEventListener('hashchange',followFormerCollectionLink);
if(['#axel-download','#keying-download'].includes(location.hash)&&$('.hero'))location.replace((en?'en-':'')+'software.html'+location.hash);
if($('.toolbar')){
 const input=$('.search input'),cards=all('.catalog .card');
 let filter='all',view='grid';
 function apply(save=true){
  const q=input.value.trim().toLowerCase().split(/\s+/);
  let n=0;
  cards.forEach(c=>{
   const match=filter==='all'||c.dataset.cat.split(' ').includes(filter)||(filter==='archive'&&c.dataset.arc==='true');
   c.hidden=!(match&&q.every(word=>c.dataset.search.toLowerCase().includes(word)));
   if(!c.hidden)n++;
   if(c.dataset.groups){
    const groups=Object.entries(JSON.parse(c.dataset.groups));
    const hit=!q.every(word=>c.querySelector("h3").textContent.toLowerCase().includes(word))&&groups.find(([key,t])=>q.some(Boolean)&&q.every(word=>t.toLowerCase().includes(word)));
    c.setAttribute('href',c.getAttribute('href').split('#')[0]+(hit?'#'+hit[0]:''))
   }
  });
  $('#results').textContent=n;$('.empty').hidden=n>0;
  $('.catalog').classList.toggle('listed',view==='list');
  all('[data-filter]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.filter===filter));
  all('[data-view]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.view===view));
  if(save){
   let u=new URL(location.href);for(const [k,v] of [['category',filter==='all'?'':filter],['q',input.value],['view',view==='grid'?'':view]])v?u.searchParams.set(k,v):u.searchParams.delete(k);
   try{history.replaceState(null,'',u);syncLanguage()}catch{}
  }
 }
 function restore(){
  const a=new URLSearchParams(location.search);
  input.value=a.get('q')||'';
  filter=all('[data-filter]').some(b=>b.dataset.filter===a.get('category'))?a.get('category'):'all';
  view=a.get('view')==='list'?'list':'grid';apply(false)
 }
 input.oninput=()=>apply();
 all('[data-filter]').forEach(b=>b.onclick=()=>{filter=b.dataset.filter;apply()});
 all('[data-view]').forEach(b=>b.onclick=()=>{view=b.dataset.view;apply()});
 $('[data-clear]').onclick=()=>{filter='all';input.value='';apply();input.focus()};
 restore();window.addEventListener('popstate',restore)
}
const modal=$('#viewer'),screenEl=$('.screen'),entries=all('button.media');
let current=0,originX=0,originY=0;
function show(i){
 current=(i+entries.length)%entries.length;
 const {full,movie,title}=entries[current].dataset;
 screenEl.replaceChildren();
 let media;
 if(movie){
  media=document.createElement('video');media.controls=true;media.autoplay=true;media.playsInline=true;media.poster=full;media.src=movie;media.setAttribute('aria-label',title)
 }else{
  media=new Image();media.src=full;media.alt=title;media.onclick=()=>{screenEl.classList.toggle('zoom')}
 }
 screenEl.classList.remove('zoom');screenEl.append(media);
 if(!modal.open)modal.showModal();
 document.documentElement.classList.add('lock');
 $('#count').textContent=String(current+1).padStart(2,'0')+'   /   '+String(entries.length).padStart(2,'0');
 $('.lightfoot p').textContent=title;
 all('[data-move]').forEach(b=>b.disabled=entries.length<2)
}
entries.forEach((b,i)=>b.onclick=()=>show(i));
$('.close').onclick=()=>modal.close();
modal.onclose=()=>{document.documentElement.classList.remove('lock');screenEl.replaceChildren()};
modal.onclick=e=>{if(e.target===screenEl||e.target===modal)modal.close()};
modal.onkeydown=e=>{if(e.target.tagName==='VIDEO')return;if(e.key==='ArrowRight')show(current+1);if(e.key==='ArrowLeft')show(current-1)};
all('[data-move]').forEach(b=>b.onclick=()=>show(current+Number(b.dataset.move)));
screenEl.ontouchstart=e=>{originX=e.touches[0].clientX;originY=e.touches[0].clientY};
screenEl.ontouchend=e=>{const dx=e.changedTouches[0].clientX-originX,dy=e.changedTouches[0].clientY-originY;if(!screenEl.classList.contains('zoom')&&e.target.tagName!=='VIDEO'&&Math.abs(dx)>60&&Math.abs(dx)>Math.abs(dy)*1.6)show(current+(dx>0?-1:1))};
if($('#studies')&&window.mountStudies)window.mountStudies($('#studies'),en);
if($('.download')&&location.protocol!=='file:'){
 fetch('axel/latest.json',{cache:'no-store'}).then(r=>r.ok?r.json():Promise.reject()).then(d=>{
 if(!d.version)return;
 $('#version').textContent='V'+d.version;
 $('#pan').textContent=d.panCode||'AXEL';
 all('[data-download]').forEach(a=>{let s=d[a.dataset.download];a.hidden=!/^https:\/\//i.test(s);if(!a.hidden)a.href=s})
 }).catch(()=>{})
}


all('.reveal input').forEach(el=>{el.oninput=()=>{el.parentElement.style.setProperty('--position',el.value+'%');el.parentElement.querySelector('.firsttag').hidden=el.value<22;el.parentElement.querySelector('.lasttag').hidden=el.value>78}});
all('[data-case]').forEach(b=>b.onclick=()=>{
 all('[data-case]').forEach(t=>t.setAttribute('aria-pressed',t===b));
 all('[data-pair]').forEach(p=>p.hidden=p.dataset.pair!==b.dataset.case)
});


if($('#keying-link') && window.keyingRelease){
 const {url,version}=window.keyingRelease, button=$('#keying-link'),status=$('#keying-status');
 try{
  const target=new URL(url);
  if(target.protocol==='https:'&&!target.username&&!target.password){
    button.href=target.href;
    button.target='_blank';button.rel='noopener';
    button.removeAttribute('aria-disabled');
    status.textContent=version?String(version):(en?'Available now':'已开放下载');
  }
 }catch{}
}
