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
 host.innerHTML='<div class="product"><button class="zoom" aria-label="Увеличить наушники"><img src="assets/soniq1.webp" alt="PULSE X"></button><div></div></div>'
 q('.product .zoom').onclick=e=>e.currentTarget.classList.toggle('big')
 ;['Лёд','Синий','Обсидиан'].forEach((name,i)=>{
 const b=document.createElement('button');b.textContent=name;b.setAttribute('aria-pressed',i===0)
 b.onclick=()=>{q('.product img').src='assets/'+['soniq1','soniq2','SONIQ'][i]+'.webp';for(const el of b.parentNode.children)el.setAttribute('aria-pressed',el===b)}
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
const form = q('#services')
const configure = q('[data-configure]')
const discuss = q('[data-discuss]')
const telegram = q('[data-send]')
const baseLink = telegram.href
const options = []

function addOption(container, name, type, value, item, checked = false) {
  const label = document.createElement('label')
  const input = document.createElement('input')
  const span = document.createElement('span')
  input.type = type
  input.name = name
  input.value = span.textContent = value
  input.checked = checked
  label.append(input, span)
  container.append(label)
  if (item) {
    const button = document.createElement('button')
    button.type = 'button'
    button.textContent = value
    button.onclick = () => {
      input.checked = !input.checked
      update()
    }
    item.replaceChildren(button)
    options.push({ button, input })
  }
}

// The landing page's static service names are also the options in its dialog.
const types = q('.service-types'), extras = q('.add-ons')
if (q('.service-list')) {
  for (const list of document.querySelectorAll('.service-list')) {
    const extra = list.hasAttribute('data-extra')
    for (const item of list.children) {
      addOption(extra ? extras : types, extra ? 'task' : 'product', 'checkbox', item.textContent, item)
    }
  }
} else {
  // The standalone portfolio keeps its compact single-project picker.
  const products = ['Лендинг', 'Сайт компании', 'Интернет-магазин', 'Веб-приложение', 'Telegram Mini App', 'CRM-система', 'Доработка сайта']
  const tasks = ['UI/UX-дизайн', '3D и анимация', 'Личный кабинет', 'Интеграция API', 'Автоматизация', 'Оптимизация']
  products.forEach((value, i) => addOption(types, 'product', 'radio', value, null, !i))
  tasks.forEach(value => addOption(extras, 'task', 'checkbox', value))
}
function update() {
  const data = new FormData(form)
  const products = data.getAll('product')
  const tasks = data.getAll('task')
  const total = products.length + tasks.length
  const lines = []
  if (products.length) lines.push('Проект — ' + products.join(', ') + '.')
  if (tasks.length) lines.push('Задачи — ' + tasks.join(', ') + '.')
  const msg = lines.join(' ') || 'Хочу обсудить проект со студией.'
  q('#brief-text').textContent = msg
  telegram.href = baseLink + '?text=' + encodeURIComponent('Здравствуйте! ' + msg)
  if (discuss) discuss.href = total ? telegram.href : baseLink
  q('.brief-status').textContent = ''
  for (const { button, input } of options) {
    button.setAttribute('aria-pressed', input.checked)
  }
  if (options.length) {
    configure.querySelector('span').textContent = total ? 'Составить задачу (' + total + ')' : 'Подобрать услуги'
  }
}
form.onchange = update
update()
configure.hidden = false
configure.onclick = () => {
  may.showModal()
  may.scrollTop = 0
}
q('[data-copy]').onclick = async () => {
  const text = q('#brief-text')
  try {
    await navigator.clipboard.writeText(text.textContent)
    q('.brief-status').textContent = 'Задача скопирована'
  } catch {
    const range = document.createRange()
    range.selectNodeContents(text)
    getSelection().removeAllRanges()
    getSelection().addRange(range)
    q('.brief-status').textContent = 'Скопируйте выделенный текст'
  }
}
})()
