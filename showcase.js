(()=>{
const q=s=>document.querySelector(s),box=q('#showcase'),may=q('#configure'),host=q('.preview-content')
let current,clean
for(const d of [box,may].filter(Boolean)){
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
function product() {
  const finishes = [
    ['Лёд', 'soniq1'],
    ['Синий', 'soniq2'],
    ['Обсидиан', 'SONIQ']
  ]
  host.innerHTML = `<div class="product">
    <button class="zoom" aria-label="Увеличить наушники PULSE X" aria-pressed="false"></button>
    <div role="group" aria-label="Цвет наушников"></div>
  </div>`
  const zoom = host.querySelector('.zoom')
  const controls = host.querySelector('[role=group]')
  let requested = 0
  zoom.onclick = () => {
    const enlarged = zoom.classList.toggle('big')
    zoom.setAttribute('aria-pressed', enlarged)
  }

  // Keep the previous exposure visible until the chosen finish is ready.
  finishes.forEach(([label, file], index) => {
    const image = new Image(1672, 941)
    image.alt = ''
    image.src = 'assets/' + file + '.webp'
    image.classList.toggle('current', index === 0)
    zoom.append(image)
    const button = document.createElement('button')
    button.textContent = label
    button.setAttribute('aria-pressed', index === 0)
    button.onclick = () => {
      requested = index
      const show = () => {
        if (requested !== index) return
        for (const layer of zoom.children) layer.classList.toggle('current', layer === image)
        for (const item of controls.children) item.setAttribute('aria-pressed', item === button)
      }
      if (image.complete && image.naturalWidth) show()
      else image.onload = show
    }
    controls.append(button)
  })
}

function zoomCapture(event) {
  const button = event.currentTarget
  const image = button.firstElementChild
  const rect = image.getBoundingClientRect()
  if (!rect.width || !rect.height) return
  const x = event.detail ? (event.clientX - rect.left) / rect.width : .5
  const y = event.detail ? (event.clientY - rect.top) / rect.height : .5
  const enlarged = button.classList.toggle('big')
  button.setAttribute('aria-pressed', enlarged)
  // Place the point the visitor pressed at the centre of the scrollable image.
  button.scrollLeft = enlarged ? x * image.offsetWidth - button.clientWidth / 2 : 0
  button.scrollTop = enlarged ? y * image.offsetHeight - button.clientHeight / 2 : 0
}

function draw(view){
 destroy()
 const id=current.id
 for(const b of document.querySelectorAll('[data-view]'))b.setAttribute('aria-pressed',b.dataset.view===view)
 host.className='preview-content'
 q('.view-switch').hidden=id==='coffee'
 if(id==='coffee'){
   host.innerHTML='<iframe title="Концепт кофейни" src="coffee.html" style="border:0;width:100%;height:50svh"></iframe>'
 }else if(view==='capture'){
 host.innerHTML='<button class="zoom" aria-label="Изменить масштаб" aria-pressed="false"><img src="large/'+id+'.webp" alt="'+current.name+'"></button>'
 host.firstChild.onclick=zoomCapture
 }else if(id==='ATLANT-Finance'&&window.mountFinance){
 host.innerHTML='<div class="finance-box"></div>';clean=window.mountFinance(host.firstChild)
 }else if(id==='FORMA-Game'){
 host.innerHTML='<video controls muted playsinline loop poster="assets/track.webp" src="media/forma.mp4"></video>'
 const v=host.firstChild;v.muted=true;if(!matchMedia('(prefers-reduced-motion: reduce)').matches)v.play().catch(()=>{})
 clean=()=>v.pause()
 }else if(id==='SONIQ'){
 product()
 }else if(window.mountDemo)clean=window.mountDemo(host,id)
 else draw('capture')
}
window.showProject=p=>{
 current=p;box.dataset.project=p.id;q('#name').textContent=p.name;q('.project-copy').textContent=p.description
 let link=box.querySelector('.visit')
 if(!link){link=document.createElement('a'); link.className='visit pill';link.target='_blank';link.rel='noopener';q('.project-copy').after(link)}
 link.href=p.url;link.textContent='Открыть проект ↗'
 if(!box.open)box.showModal()
 address(p.id);draw('demo');box.scrollTop=0
 const short=window.visibleWorks?.length===1
 q('.project-actions').hidden=!!short
}
for (const b of document.querySelectorAll('[data-view]')) {
  b.onclick = () => {
    if (b.getAttribute('aria-pressed') !== 'true') draw(b.dataset.view)
  }
}
function shift(n){const all=window.visibleWorks||projects;showProject(all[(all.indexOf(current)+all.length+n)%all.length])}
q('[data-next]').onclick=()=>shift(1);q('[data-previous]').onclick=()=>shift(-1)
if (!may) return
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
