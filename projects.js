const motionSetting=matchMedia('(prefers-reduced-motion: reduce)');
function updateLightMode(){
  window.lightMode=!!navigator.connection?.saveData || navigator.deviceMemory<=2 || motionSetting.matches;
}
updateLightMode();
motionSetting.addEventListener('change',updateLightMode);

document.addEventListener('DOMContentLoaded', () => {
  const q = s => document.querySelector(s);
  function tabs(id, render) {
    const buttons = [...q(id).querySelectorAll('button')];
    buttons.forEach((b, i) => b.onclick = () => {
      buttons.forEach(other => other.setAttribute('aria-pressed', other === b));
      render(i, b.textContent);
    });
    buttons[0].click();
  }
  const incomes = [15000,0,0,12500,0,23050,0,0,38400,0,0,0,27000,0];
  const expenses = [0,3850,2150,0,6400,0,4500,0,0,3680,0,1340,0,0];
  const transfers = [0,0,0,0,0,0,0,6000,0,0,12000,0,0,16000];
  tabs('#money-tabs', (i, label) => {
    let balance = i === 0 ? 48400 : 0;
    const series = incomes.map((income, day) => {
      const out = expenses[day];
      balance += [income-out-transfers[day],income,out][i];
      return balance;
    });
    const low = Math.min(...series), spread = Math.max(...series)-low;
    const points = series.map((n,j) => (j*340/(series.length-1)) + ' ' + (103-92*(n-low)/spread)).join(' L');
    q('#curve').setAttribute('d','M'+points);
    q('#area').setAttribute('d','M'+points+' V115 H0 Z');
    q('#metric').textContent = balance.toLocaleString('ru-RU')+' ₽';
    q('.finance-demo small').textContent = label+' · 14 дней';
  });
  tabs('#finishes', i=>{
    const img=q('.headphones img');
    img.src='assets/'+['soniq1','soniq2','SONIQ'][i]+'.webp';
    img.alt=['Белые','Синие','Чёрные'][i]+' наушники';
    q('.headphones').classList.toggle('ice-color', !i);
  });
  const boxes = [...document.querySelectorAll('.tasks input')];
  function updateTasks() {
    const count=boxes.filter(b=>b.checked).length;
    q('.tasks progress').value=count;
    q('.tasks output').textContent=count+' из '+boxes.length;
  }
  boxes.forEach(b=>b.onchange=updateTasks);
  updateTasks();
  tabs('#periods', i=>{
    const data=[[7,5,8,6,9,13,11],[19,31,24,46],[42,48,31,54,76,55,83,70,94,105,98,120]][i];
    q('.crm strong').textContent=data.reduce((total,x)=>total+x);
    q('.bars').replaceChildren(...data.map((v,j)=>{
      const bar=document.createElement('span');
      bar.style.setProperty('--value',v/Math.max(...data));
      bar.style.animationDelay=j*22+'ms';
      bar.title=String(v);
      return bar;
    }));
  });
  tabs('#drinks', (i,name)=>{
    q('.coffee strong').textContent=name;
    q('.coffee p').textContent=[
      'Эспрессо и молоко с плотной пеной. Во вкусе — молочный шоколад и жареный фундук.',
      'Двойной эспрессо, немного молока и тонкая пенка. Выраженный вкус кофе с карамельным послевкусием.',
      'Чёрный кофе с лёгким телом. Ноты спелых ягод и цитрусовая кислинка.'
    ][i];
  });

  const number=q('#quantity');
  const limit=document.querySelectorAll('#offer .service-list li').length;
  number.max=limit;
  q('.discount label span').textContent='от 1 до '+limit;
  const [less,more]=document.querySelectorAll('.discount button');
  function discount(n) {
    n=Math.max(1,Math.min(limit,Math.trunc(n)||1));
    number.value=n;
    less.disabled=n===1;
    more.disabled=n===limit;
    q('.discount output').textContent=(n<3 ? 0 : 5+(n-3)*2.5).toLocaleString('ru-RU')+'%';
  }
  number.onkeydown=e=>{
    if(['e','E','-','+','.',','].includes(e.key))e.preventDefault();
  };
  number.oninput=()=>{
    if(number.value==='') q('.discount output').textContent='—';
    else discount(number.valueAsNumber);
  };
  number.onblur=()=>discount(number.valueAsNumber);
  less.onclick=()=>discount(number.valueAsNumber-1);
  more.onclick=()=>discount(number.valueAsNumber+1);
  discount(number.valueAsNumber);

  const process=q('#process');
  const observer=new IntersectionObserver(([entry])=>{
    if(entry.isIntersecting) process.classList.add('running');
  },{threshold:.18});
  observer.observe(process);

  const maxButton=q('#max-contact');
  const maxInfo=q('#max-info');
  const displayPhone=maxInfo.textContent;
  maxButton.onclick=async()=>{
    const phone=q('a[href^="tel:"]').getAttribute('href').slice(4);
    try {
      await navigator.clipboard.writeText(phone);
      maxInfo.textContent='Номер скопирован. Вставьте его в поиск MAX.';
    } catch {
      const number=document.createElement('span');
      number.textContent=displayPhone;
      number.style.whiteSpace='nowrap';
      number.style.userSelect='all';
      maxInfo.replaceChildren('Найдите нас в MAX по номеру ',number);
    }
  };
});
