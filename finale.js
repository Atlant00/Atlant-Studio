(() => {
  const q = s => document.querySelector(s);
  const telegram = q('[data-discuss]');
  const choices = [...document.querySelectorAll('.pick')];
  const rub = n => n.toLocaleString('ru-RU') + ' ₽';
  function select(text) {
    q('.selection').textContent = text;
    telegram.href = 'https://t.me/aatlant?text=' + encodeURIComponent('Здравствуйте! ' + (text || 'Хочу обсудить проект.'));
  }
  function quote() {
    const selected = choices.filter(b => b.getAttribute('aria-pressed') === 'true');
    const sum = selected.reduce((n, b) => n + Number(b.dataset.price), 0);
    const count = selected.length;
    const discount = count < 2 ? 0 : count * 2.5;
    const saving = sum * discount / 100;
    const text = count ? rub(sum) + ' − ' + discount.toLocaleString('ru-RU') + '% (' + rub(saving) + ') = от ' + rub(sum - saving) : 'Стоимость по выбранным услугам';
    q('output').textContent = text;
    select(count ? selected.map(b => b.querySelector('strong').textContent).join(', ') + '. ' + text : '');
  }
  for (const b of choices) b.onclick = () => {
    b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') !== 'true');
    quote();
  };
  q('#quote').onclick = quote;
  for (const a of document.querySelectorAll('[data-plan]')) a.onclick = () => select('Интересует ' + a.dataset.plan);
  new IntersectionObserver(([entry])=>q('.summit').classList.toggle('rising',entry.isIntersecting)).observe(q('.summit'));
  const canvas = q('#stars');
  const ctx=canvas.getContext('2d');
  function stars() {
    const w=canvas.width=innerWidth*1.5,h=canvas.height=innerHeight*1.5;
    let seed=444;
    const rand=()=>((seed=Math.imul(seed,16807)>>>0)/4294967296);
    ctx.fillStyle='#e2efff';
    for(let i=0;i<w*h/3600;i++){
      const radius=.35+rand()**5*1.6;
      ctx.globalAlpha=.16+rand()*.78;
      ctx.shadowBlur=radius>1.3?7:0;
      ctx.shadowColor='#9cc6ff';
      ctx.beginPath();ctx.arc(w*rand(),h*rand(),radius,0,Math.PI*2);ctx.fill();
    }
  }
  new ResizeObserver(stars).observe(canvas);
})();
