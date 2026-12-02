'use strict';
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const nav=$('#main-nav'),toggle=$('.mobile-toggle'),trigger=$('.nav-trigger'),menu=$('#health-menu');
const closeMenu=()=>{menu.hidden=true;trigger.setAttribute('aria-expanded','false')};
trigger.addEventListener('click',()=>{const isOpen=trigger.getAttribute('aria-expanded')==='true';trigger.setAttribute('aria-expanded',String(!isOpen));menu.hidden=isOpen});
toggle.addEventListener('click',()=>{const open=toggle.getAttribute('aria-expanded')==='true';toggle.setAttribute('aria-expanded',String(!open));toggle.setAttribute('aria-label',open?'Abrir menú':'Cerrar menú');nav.classList.toggle('open',!open)});
document.addEventListener('click',e=>{if(!e.target.closest('.nav-drop'))closeMenu()});
document.addEventListener('keydown',e=>{if(e.key==='Escape'){closeMenu();nav.classList.remove('open');toggle.setAttribute('aria-expanded','false');toggle.setAttribute('aria-label','Abrir menú')}});
let searchIndex=[];const normalize=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
function showResults(){const q=normalize($('#site-search').value.trim()),results=$('#search-results');const matches=searchIndex.filter(p=>!q||normalize(p.title+' '+p.description).includes(q)).slice(0,q?12:6);results.replaceChildren();if(!matches.length){const p=document.createElement('p');p.className='search-empty';p.textContent='No encontramos ese tema. Prueba con “salud” o “bienestar”.';results.append(p);return}for(const item of matches){const a=document.createElement('a');a.className='search-result';a.href=item.url;const title=document.createElement('strong');title.textContent=item.title+' ↗';const desc=document.createElement('p');desc.textContent=item.description;a.append(title,desc);results.append(a)}}
$('.search-open').addEventListener('click',async()=>{$('#search-dialog').showModal();$('#site-search').focus();if(!searchIndex.length){try{const response=await fetch('/search-index.json');if(!response.ok)throw new Error();searchIndex=await response.json()}catch{$('#search-results').textContent='La búsqueda no está disponible en este momento. Puedes explorar los temas desde el menú principal.';return}}showResults()});
$('#site-search').addEventListener('input',showResults);
$$('dialog').forEach(d=>d.addEventListener('click',e=>{if(e.target===d){const r=d.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)d.close()}}));
$$('.cookies-open').forEach(b=>b.addEventListener('click',()=>$('#cookie-dialog').showModal()));
$('#save-preferences').addEventListener('click',()=>{try{localStorage.setItem('unmute-preferences',JSON.stringify({essential:true,updated:new Date().toISOString()}))}catch{}$('#cookie-dialog').close()});
$$('[data-filter]').forEach(button=>button.addEventListener('click',()=>{$$('[data-filter]').forEach(b=>{const selected=b===button;b.classList.toggle('active',selected);b.setAttribute('aria-pressed',String(selected))});$$('[data-tag]').forEach(card=>{card.hidden=button.dataset.filter!=='all'&&card.dataset.tag!==button.dataset.filter})}));
$('#faq-search')?.addEventListener('input',e=>{const q=normalize(e.target.value);let visible=0;$$('.faq-list details').forEach(d=>{d.hidden=!normalize(d.textContent).includes(q);if(!d.hidden)visible++});$('#faq-empty').hidden=visible>0});
const path=location.pathname;$$('nav>a').forEach(a=>{if(path.startsWith(a.getAttribute('href')))a.setAttribute('aria-current','page')});

;(()=>{const nav=document.getElementById('main-nav');if(!nav||nav.querySelector('a[href="/its/"]'))return;const link=document.createElement('a');link.href='/its/';link.textContent='ITS';const target=nav.querySelector('a[href="/como-funciona/"]');if(target)target.before(link);else nav.append(link);})();
