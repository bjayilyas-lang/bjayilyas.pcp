/* Shared portfolio interactions: reading progress, reveal, return-to-top */
(()=>{'use strict';
const ready=fn=>document.readyState==='loading'?document.addEventListener('DOMContentLoaded',fn,{once:true}):fn();
ready(()=>{
 const reduce=window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches;
 const bar=document.createElement('div');bar.id='portfolio-progress';bar.setAttribute('role','progressbar');bar.setAttribute('aria-label','Progression de lecture');bar.setAttribute('aria-valuemin','0');bar.setAttribute('aria-valuemax','100');const fill=document.createElement('span');bar.appendChild(fill);document.body.appendChild(bar);
 const top=document.createElement('button');top.id='portfolio-top';top.type='button';top.setAttribute('aria-label','Retour en haut de page');top.title='Retour en haut';top.textContent='↑';document.body.appendChild(top);
 let ticking=false;
 const update=()=>{const max=document.documentElement.scrollHeight-window.innerHeight;const value=max>0?Math.min(100,Math.max(0,window.scrollY/max*100)):0;fill.style.width=value+'%';bar.setAttribute('aria-valuenow',String(Math.round(value)));top.classList.toggle('is-visible',window.scrollY>420);document.body.classList.toggle('has-scrolled',window.scrollY>12);ticking=false};
 window.addEventListener('scroll',()=>{if(!ticking){window.requestAnimationFrame(update);ticking=true}},{passive:true});window.addEventListener('resize',update,{passive:true});update();
 top.addEventListener('click',()=>window.scrollTo({top:0,behavior:reduce?'auto':'smooth'}));
 const candidates=[...document.querySelectorAll('.reveal,.project-link-card,.project-card,.skill-card,.timeline .item,[data-xp-reveal]')].filter(el=>!el.closest('footer'));
 candidates.forEach((el,i)=>{if(!el.hasAttribute('data-xp-reveal'))el.setAttribute('data-xp-reveal','');if(i%4)el.classList.add('xp-delay-'+(i%4))});
 if('IntersectionObserver'in window&&!reduce){const io=new IntersectionObserver(entries=>entries.forEach(entry=>{if(entry.isIntersecting){entry.target.classList.add('xp-visible');io.unobserve(entry.target)}}),{threshold:.12,rootMargin:'0px 0px -35px 0px'});candidates.forEach(el=>io.observe(el))}else candidates.forEach(el=>el.classList.add('xp-visible'));
 const currentPath=location.pathname.split('/').pop()||'index.html';
 if(currentPath!=='cv.html'&&!document.querySelector('.portfolio-cv-link')){
  const cv=document.createElement('a');cv.className='portfolio-cv-link';cv.href='cv.html';cv.innerHTML='<span aria-hidden="true">↗</span> MON CV';cv.setAttribute('aria-label','Consulter et télécharger mon CV');document.body.appendChild(cv);
 }
 const path=location.pathname.split('/').pop()||'index.html';
 document.querySelectorAll('nav a[href]').forEach(link=>{const href=link.getAttribute('href')||'';const target=href.split('#')[0];if(target&&target===path){link.classList.add('xp-current');if(!link.hasAttribute('aria-current'))link.setAttribute('aria-current','page')}});
 const sectionLinks=[...document.querySelectorAll('nav a[href^="#"]')];const sections=sectionLinks.map(a=>document.querySelector(a.getAttribute('href'))).filter(Boolean);
 if(sections.length&&'IntersectionObserver'in window){const navIO=new IntersectionObserver(entries=>entries.forEach(e=>{if(e.isIntersecting){sectionLinks.forEach(a=>a.classList.toggle('xp-current',a.getAttribute('href')==='#'+e.target.id))}}),{rootMargin:'-25% 0px -60% 0px'});sections.forEach(s=>navIO.observe(s))}
});
})();