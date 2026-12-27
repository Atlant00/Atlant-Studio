(()=>{
const q=s=>document.querySelector(s),box=q('#showcase'),may=q('#configure'),host=q('.preview-content')
let current,clean
for(const d of [box,may]){
 d.querySelector('.close').onclick=()=>d.close()
 d.onclick=e=>{if(e.target===d)d.close()}
}
function address(id){
 if(!q('.catalog')||location.protocol==='file:')return
 const u=new URL(location.href)
 if(id)u.searchParams.set('project',id);else u.searchParams.delete('project')
 history.replaceState(null,'',u)
}
function destroy(){if(typeof clean==='function')clean();clean=null;host.replaceChildren()}
box.onclose=()=>{destroy();address()}
function draw(view){
 destroy()
 const id=current.id
 for(const b of document.querySelectorAll('[data-view]'))b.setAttribute('aria-pressed',b.dataset.view===view)
 host.className='preview-content'
 if(view==='capture'){
 host.innerHTML='<button class="zoom" aria-label="Изменить масштаб"><img src="large/'+id+'.webp" alt="'+current.name+'"></button>'
 host.firstChild.onclick=e=>e.currentTarget.classList.toggle('big')
 }else if(id==='ATLANT-Finance'&&window.mountFinance){
 host.innerHTML='<div class="finance-box"></div>';clean=window.mountFinance(host.firstChild)
 }else if(id==='FORMA-Game'){
 host.innerHTML='<video controls muted playsinline loop poster="assets/track.webp" src="media/forma.mp4"></video>'
 const v=host.firstChild;v.muted=true;if(!matchMedia('(prefers-reduced-motion: reduce)').matches)v.play().catch(()=>{})
 clean=()=>v.pause()
 }else if(id==='SONIQ'){
 host.innerHTML='<div class="product"><button class="zoom" aria-label="Увеличить наушники"><img src="assets/SONIQ.webp" alt="PULSE X"></button><div></div></div>'
 q('.product .zoom').onclick=e=>e.currentTarget.classList.toggle('big')
 ;['Обсидиан','Лёд','Кобальт'].forEach((name,i)=>{
 const b=document.createElement('button');b.textContent=name;b.setAttribute('aria-pressed',i===0)
 b.onclick=()=>{q('.product img').src='assets/'+['SONIQ','soniq1','soniq2'][i]+'.webp';for(const el of b.parentNode.children)el.setAttribute('aria-pressed',el===b)}
 q('.product div').append(b)
 })
 }else if(window.mountDemo)clean=window.mountDemo(host,id)
 else draw('capture')
}
window.showProject=p=>{
 current=p;box.dataset.project=p.id;q('#name').textContent=p.name;q('.project-copy').textContent=p.description
 if(!box.open)box.showModal()
 address(p.id);draw('demo');box.scrollTop=0
 const short=window.visibleWorks?.length===1
 q('.project-actions').hidden=!!short
}
for(const b of document.querySelectorAll('[data-view]'))b.onclick=()=>draw(b.dataset.view)
function shift(n){const all=window.visibleWorks||projects;showProject(all[(all.indexOf(current)+all.length+n)%all.length])}
q('[data-next]').onclick=()=>shift(1);q('[data-previous]').onclick=()=>shift(-1)
const form=q('#services')
function fill(sel,type,items){q(sel).innerHTML=items.map((s,i)=>'<label><input type="'+type+'" name="'+type+'" value="'+s+'" '+(type==='radio'&&!i?'checked':'')+'><span>'+s+'</span></label>').join('')}
fill('.service-types','radio',['Лендинг','Сайт компании','Интернет-магазин','Веб-приложение','Telegram Mini App','CRM-система','Доработка сайта'])
fill('.add-ons','checkbox',['UI/UX-дизайн','3D и анимация','Личный кабинет','Интеграция API','Автоматизация','Оптимизация'])
function update(){
 const d=new FormData(form),extra=d.getAll('checkbox')
 const msg='Проект — '+d.get('radio')+'.'+(extra.length?' Задачи — '+extra.join(', ')+'.':'')
 q('#brief-text').textContent=msg;q('[data-send]').href='https://t.me/aatlant?text='+encodeURIComponent('Здравствуйте! '+msg+' Хотелось бы обсудить реализацию.')
 q('.brief-status').textContent=''
}
form.onchange=update;update()
q('[data-configure]').onclick=()=>may.showModal()
q('[data-copy]').onclick=async()=>{try{await navigator.clipboard.writeText(q('#brief-text').textContent);q('.brief-status').textContent='Задача скопирована'}catch{const r=document.createRange();r.selectNodeContents(q('#brief-text'));getSelection().removeAllRanges();getSelection().addRange(r);q('.brief-status').textContent='Скопируйте выделенный текст'}}
})()
