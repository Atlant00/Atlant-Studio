(() => {
  // Everything in these previews lives only until the dialog is dismissed.
  const demos = {
    'APEX-Drive': wheel, 'ELIA-Dental': tour, 'Forma-dental': dental, 'sam-dental': compare,
    'ATLANT-Workout': workout, 'ATLANT-Tasks': tasks, 'ATLANT-CRM': deals, 'Atlant-ID': profile
  };

  window.mountDemo = (node, id) => {
    const build = demos[id];
    if (!build) return () => {};
    const root = document.createElement('div');
    root.className = 'atd';
    node.replaceChildren(root);
    const get = selector => root.querySelector(selector);
    const cleanup = build(root, get);
    return () => {
      cleanup?.();
      root.remove();
    };
  };

  function options(target, labels, select, initial = 0) {
    const buttons = labels.map(label => {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = label;
      target.append(button);
      return button;
    });
    function choose(index) {
      buttons.forEach((b, n) => b.setAttribute('aria-pressed', n === index));
      select(index);
    }
    buttons.forEach((b, n) => b.onclick = () => choose(n));
    choose(initial);
    return choose;
  }

  function wheel(root, get) {
    root.innerHTML = `<div class="atd-wheel">
      <div class="atd-wheel-photo"><img alt=""></div>
      <div class="atd-wheel-panel">
        <b>APEX <em>Drive</em></b>
        <div class="atd-options"></div>
      </div>
    </div>`;
    options(get('.atd-options'), ['Колесо','Шина','Диск'], n => {
      get('img').src = ['assets/APEX-Drive.webp','media/tire.webp','media/rim.webp'][n];
      get('img').alt = ['Колесо в сборе','Шина','Диск'][n];
    });
  }

  function tour(root, get) {
    root.innerHTML = `<div class="atd-tour">
      <div class="atd-pan" role="slider" tabindex="0" aria-label="Повернуть панораму" aria-valuemin="0" aria-valuemax="359"></div>
      <span>ÉLIA &nbsp; / &nbsp; Панорама 360°</span>
      <div class="atd-tour-help">Потяните панораму в сторону</div>
      <div class="atd-options"></div>
    </div>`;
    const pan = get('.atd-pan');
    let angle = 0, start = 0, from = 0;
    function rotate(degrees) {
      angle = (degrees % 360 + 360) % 360;
      pan.style.backgroundPosition = 'calc(50% + ' + (angle / 360 * pan.clientHeight * 4.8) + 'px) center';
      pan.setAttribute('aria-valuenow', Math.floor(angle));
      pan.setAttribute('aria-valuetext', Math.floor(angle) + '°');
    }
    options(get('.atd-options'), ['Ресепшен','Гостиная','Кабинет'], n => {
      pan.style.backgroundImage = 'url(media/view' + n + '.webp)';
      rotate(0);
    });
    pan.onpointerdown = e => {
      pan.setPointerCapture(e.pointerId);
      start = e.clientX;
      from = angle;
    };
    pan.onpointermove = e => {
      if (pan.hasPointerCapture(e.pointerId)) rotate(from + (e.clientX - start) * 360 / (pan.clientHeight * 4.8));
    };
    pan.onkeydown = e => {
      const keys = {ArrowLeft:-12, ArrowRight:12, ArrowUp:12, ArrowDown:-12, Home:-angle, End:359-angle};
      if (!(e.key in keys)) return;
      e.preventDefault();
      rotate(angle + keys[e.key]);
    };
    const observer = new ResizeObserver(() => rotate(angle));
    observer.observe(pan);
    return () => observer.disconnect();
  }

  function dental(root, get) {
    root.innerHTML = `<div class="atd-dental">
      <div class="atd-tooth"><img alt=""></div>
      <div class="atd-dental-copy"><b>forma</b><strong aria-live="polite"></strong><div class="atd-options"></div></div>
    </div>`;
    const choices = [
      ['assets/Forma-dental.webp','Здоровая улыбка','Профилактика'],
      ['media/implant.webp','Восстановление зубов','Имплантация'],
      ['media/aligner.webp','Ровные зубы','Элайнеры']
    ];
    options(get('.atd-options'), choices.map(c => c[2]), n => {
      get('img').src = choices[n][0];
      get('img').alt = choices[n][2];
      get('strong').textContent = choices[n][1];
    });
  }

  function compare(root, get) {
    root.innerHTML = `<div class="atd-compare">
      <img src="media/tone.webp" alt="Демонстрация подбора оттенка улыбки">
      <div class="atd-lighter"><img src="media/tone.webp" alt=""></div>
      <div class="atd-split"></div>
      <span>Исходный</span><span>Светлее</span>
      <input type="range" min="0" max="100" value="50" aria-label="Сравнить оттенки улыбки">
    </div>`;
    const slider = get('input');
    slider.oninput = () => get('.atd-compare').style.setProperty('--pos',slider.value+'%');
  }

  function panel(root, name, content) {
    root.innerHTML = `<div class="atd-app"><div class="atd-glass">
      <div class="atd-brand">ATLANT <b>${name}</b><span>Демо</span></div>${content}
    </div></div>`;
  }

  function workout(root, get) {
    panel(root, 'Workout', `<div class="atd-head"><strong>Тренировка</strong><output></output></div>
      <div class="atd-bar"><div></div></div>
      <div class="atd-sub">Отметьте выполненные подходы</div>
      <div class="atd-sets"></div>`);
    const labels = ['Отжимания','Приседания','Планка'];
    const buttons = [];
    function paint() {
      const total = buttons.filter(b => b.getAttribute('aria-pressed') === 'true').length;
      get('output').textContent = total + ' / ' + buttons.length;
      get('.atd-bar div').style.width = (100 * total / buttons.length) + '%';
      get('.atd-sub').textContent = total === buttons.length ? 'Тренировка завершена' : 'Отметьте выполненные подходы';
    }
    labels.forEach((name, i) => {
      const row = document.createElement('div');
      row.innerHTML = '<span>' + name + '</span>';
      for(let j=1; j<=3; j++) {
        const button = document.createElement('button');
        button.type = 'button';
        button.setAttribute('aria-label', name + ', подход ' + j);
        button.setAttribute('aria-pressed', i === 0 && j < 3);
        button.onclick = () => {
          button.setAttribute('aria-pressed',button.getAttribute('aria-pressed') !== 'true');
          paint();
        };
        button.textContent = j;
        buttons.push(button);
        row.append(button);
      }
      get('.atd-sets').append(row);
    });
    paint();
  }

  function tasks(root, get) {
    panel(root, 'Tasks', `<div class="atd-head"><strong>План на день</strong><output></output></div>
      <div class="atd-bar"><div></div></div><div class="atd-checks"></div>
      <form class="atd-add"><input type="text" autocomplete="off" placeholder="Новая задача" aria-label="Новая задача" maxlength="60" required>
      <button type="submit" aria-label="Добавить задачу">+</button></form>`);
    const list = get('.atd-checks'), field = get('.atd-add input');
    function update() {
      const count = list.querySelectorAll(':checked').length;
      get('output').textContent = count + ' из ' + list.childElementCount;
      get('.atd-bar div').style.width = (count / list.childElementCount * 100) + '%';
    }
    function add(label, checked=false) {
      const row = document.createElement('label');
      const box = document.createElement('input');
      box.type = 'checkbox';
      box.checked = checked;
      box.onchange = update;
      row.append(box,document.createTextNode(label));
      list.append(row);
      update();
    }
    add('Собрать референсы',true);
    add('Нарисовать главную');
    add('Проверить мобильную версию');
    get('form').onsubmit = e => {
      e.preventDefault();
      if (!field.value.trim()) return;
      add(field.value.trim());
      field.value = '';
      list.scrollTop = list.scrollHeight;
      field.focus();
    };
  }

  function deals(root, get) {
    panel(root, 'CRM', `<div class="atd-head"><strong>Выручка</strong><output></output></div>
      <div class="atd-sub">Измените статус сделки</div><div class="atd-deals"></div>`);
    const entries = [['Лендинг',45000,2],['Каталог',62000,1],['Айдентика',35000,0]];
    const rub = amount => amount.toLocaleString('ru-RU') + ' ₽';
    function update() {
      const total = entries.reduce((sum, item) => sum + (item[2] === 2 ? item[1] : 0),0);
      get('output').textContent = rub(total);
    }
    entries.forEach(item => {
      const row = document.createElement('label');
      row.innerHTML = `<span>${item[0]}<small>${rub(item[1])}</small></span>
        <select aria-label="Статус сделки «${item[0]}»"><option>Переговоры</option><option>В работе</option><option>Оплачено</option></select>`;
      const select = row.querySelector('select');
      select.selectedIndex = item[2];
      select.onchange = () => {
        item[2] = select.selectedIndex;
        update();
      };
      get('.atd-deals').append(row);
    });
    update();
  }

  function profile(root, get) {
    panel(root, 'ID', `<div class="atd-id">
      <strong>Единый профиль</strong>
      <div class="atd-profile"><div class="atd-avatar">А</div><div>Алексей<small>ID:000001</small></div></div>
      <div class="atd-options"></div>
      <output></output></div>`);
    const info = ['Рабочий счёт · 48 000 ₽','Задачи на сегодня · 3','Тренировок за неделю · 2','Сделок в работе · 5'];
    options(get('.atd-options'),['Finance','Tasks','Workout','CRM'], n => {
      get('.atd-id output').textContent = info[n];
    });
  }
})();
