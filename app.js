const $ = (selector) => document.querySelector(selector);
const arrow =
  '<svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12h16m-7-7 7 7-7 7"/></svg>';
document.querySelectorAll('[data-arrow]').forEach((i) => (i.innerHTML = arrow));
const catalog = $('.catalog');
$('#links').children[catalog ? 1 : 0].setAttribute('aria-current', 'page');
const menu = $('.menu');
function toggleMenu(open) {
  menu.setAttribute('aria-expanded', open);
  $('#links').classList.toggle('open', open);
}
menu.onclick = () => {
  const open = menu.getAttribute('aria-expanded') === 'false';
  toggleMenu(open);
  if (open) $('#links a').focus({ preventScroll: true });
};
document.addEventListener('click', (e) => {
  if (!menu.contains(e.target)) toggleMenu(false);
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && $('#links').classList.contains('open')) {
    toggleMenu(false);
    menu.focus();
  }
});
$('.copy').onclick = async () => {
  try {
    await navigator.clipboard.writeText($('.phone').href.slice(4));
    $('.feedback').textContent = 'Номер скопирован. Вставьте его в поиск MAX.';
  } catch {
    const range = document.createRange();
    range.selectNodeContents($('.phone'));
    getSelection().removeAllRanges();
    getSelection().addRange(range);
    $('.feedback').textContent = 'Скопируйте выделенный номер для поиска в MAX.';
  }
};
const dialog = $('dialog');
const types = { Игры: 'Игра', Сайты: 'Сайт', Приложения: 'Приложение' };
function render(items) {
  $('.cards').replaceChildren(
    ...items.map((p) => {
      const id = p.url.split('/').pop();
      const card = document.createElement('button');
      card.className = 'card';
      const custom = p.category === 'Приложения' && /^atlant-/i.test(id);

      const src = custom ? 'assets/' + id.slice(7).toLowerCase() + '.svg' : 'assets/' + id + '.webp';
      card.innerHTML =
        '<span class="visual ' +
        id +
        '"><img loading="lazy" src="' +
        src +
        '" alt=""></span><span class="caption"><strong>' +
        p.name +
        '</strong><small>' +
        types[p.category] +
        '</small></span><i>' +
        arrow +
        '</i>';
      card.onclick = () => {
        const next = new URL(location.href);
        next.searchParams.set('project', id);
        if (location.protocol !== 'file:') history.replaceState(null, '', next);
        showProject(p, id);
      };
      return card;
    }),
  );
}
function showProject(p, id = p.url.split('/').pop()) {
  const fullSize = 'large/' + id + '.webp';
  $('.enlarge').href = fullSize;
  $('dialog img').srcset = 'screens/' + id + '.webp 1440w, ' + fullSize + ' 4320w';
  $('dialog img').sizes = '(max-width: 700px) 94vw, 680px';
  $('dialog img').src = 'screens/' + id + '.webp';
  dialog.dataset.project = id;
  $('dialog img').alt = 'Интерфейс ' + p.name;
  $('dialog article').innerHTML =
    '<small>' +
    types[p.category] +
    ' / ' +
    p.language +
    '</small><h2 id="name">' +
    p.name +
    '</h2><p>' +
    p.description +
    '</p><div><a class="pill primary" target="_blank" rel="noopener" href="https://atlant00.github.io/' +
    id +
    '/">Открыть демо <i>' +
    arrow +
    '</i></a><a class="pill" target="_blank" rel="noopener" href="' +
    p.url +
    '">GitHub <i>' +
    arrow +
    '</i></a></div>';
  const intro =
    'Здравствуйте! Мне понравился проект «' +
    p.name +
    '» на сайте Atlant Studio. Хочу обсудить похожую идею.';
  $('.similar').href = 'https://t.me/aatlant?text=' + encodeURIComponent(intro);
  dialog.showModal();
  dialog.scrollTop = 0;
}
$('.close').onclick = () => dialog.close();
dialog.onclick = (e) => {
  if (e.target === dialog) dialog.close();
};
if (catalog) {
  const current = new URL(location.href);
  const chosen = current.searchParams.get('project');
  const match = projects.find((p) => p.url.split('/').pop() === chosen);
  if (match) showProject(match);
  dialog.addEventListener('close', () => {
    const clean = new URL(location.href);
    clean.searchParams.delete('project');
    if (location.protocol !== 'file:') history.replaceState(null, '', clean);
  });
  $('sup').textContent = projects.length;
  ['Все', ...new Set(projects.map((p) => p.category))].forEach((label, i) => {
    const b = document.createElement('button');
    b.textContent = label;
    b.className = 'pill';
    b.onclick = () => {
      for (const other of $('.filters').children) other.setAttribute('aria-pressed', other === b);
      render(i ? projects.filter((p) => p.category === label) : projects);
    };
    $('.filters').append(b);
    if (!i) b.click();
  });
  document.querySelectorAll('.modes button').forEach(
    (b, i) =>
      (b.onclick = () => {
        $('.cards').classList.toggle('list', !!i);
        for (const other of $('.modes').children) other.setAttribute('aria-pressed', other === b);
      }),
  );
} else {
  const selected = ['SONIQ', 'FORMA-Game', 'ATLANT-Finance'].map((id) =>
    projects.find((p) => p.url.endsWith('/' + id)),
  );
  document.querySelectorAll('.details').forEach((btn, i) => (btn.onclick = () => showProject(selected[i])));
  setupJourney();
  const scenes = ['Аметист', 'Космонавт', 'Планета'];
  let slide = 0;
  function change(delta) {
    slide = (slide + delta + scenes.length) % scenes.length;
    $('.scene').className = 'scene slide' + slide;
    $('.counter').innerHTML = '0' + (slide + 1) + '<span class="sr"> ' + scenes[slide] + '</span>';
    $('.meter').style.setProperty('--pos', slide);
  }
  $('.prev').onclick = () => change(-1);
  $('.next').onclick = () => change(1);
  let start;
  $('.hero').addEventListener('touchstart', (e) => (start = e.touches[0]), { passive: true });
  $('.hero').addEventListener('touchend', (e) => {
    if (!start) return;
    const dx = start.clientX - e.changedTouches[0].clientX;
    if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(start.clientY - e.changedTouches[0].clientY))
      change(Math.sign(dx));
  });
  const canvas = $('.scene > canvas'),
    ctx = canvas.getContext('2d');
  function stars() {
    const d = Math.min(2, devicePixelRatio);
    const w = (canvas.width = canvas.clientWidth * d),
      h = (canvas.height = canvas.clientHeight * d);
    for (let n = 0; n < (w * h) / (1900 * d * d); n++) {
      ctx.fillStyle = 'rgba(200,206,255,' + Math.random() * 0.65 + ')';
      ctx.beginPath();
      ctx.arc(Math.random() * w, Math.random() * h, (0.25 + Math.random() ** 5) * d, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  new ResizeObserver(stars).observe(canvas);
}

function setupJourney() {
  const journey = $('.journey'),
    stage = $('.stage');
  const scenes = [...document.querySelectorAll('.world')];
  const stops = [...document.querySelectorAll('.stops button')];
  const simple = matchMedia('(prefers-reduced-motion: reduce), (max-height: 510px)');
  const clamp = (x) => Math.min(1, Math.max(0, x));
  const ease = (x) => x * x * (3 - 2 * x);
  // The three scenes share a single scroll timeline. No wheel or touch interception.
  const variants = [...document.querySelectorAll('.swatches button')];
  variants.forEach(
    (button, index) =>
      (button.onclick = () => {
        variants.forEach((other, i) => {
          other.setAttribute('aria-pressed', i === index);
          $('.audio .art').children[i].style.opacity = Number(i === index);
        });
        $('.swatches b').textContent = button.getAttribute('aria-label');
      }),
  );
  const targets = [0.12, 0.51, 0.91];
  stops.forEach(
    (button, i) =>
      (button.onclick = () => {
        const rect = journey.getBoundingClientRect();
        scrollTo({
          top: scrollY + rect.top + (rect.height - stage.offsetHeight) * targets[i],
          behavior: 'smooth',
        });
      }),
  );
  function paint() {
    const rect = journey.getBoundingClientRect();
    if (simple.matches) {
      delete stage.dataset.index;
      scenes.forEach((world) => (world.inert = false));
      return;
    }
    const height = stage.offsetHeight;
    const t = clamp(-rect.top / (rect.height - height));
    const a = clamp((t - 0.18) / 0.21),
      b = clamp((t - 0.57) / 0.21);
    const active = b > 0.54 ? 2 : a > 0.54 ? 1 : 0;
    if (stage.dataset.index !== String(active))
      scenes.forEach((world, i) => {
        world.inert = i !== active;
        stops[i].setAttribute('aria-pressed', i === active);
      });
    stage.dataset.index = active;
    stage.style.setProperty('--pos', t);
    stage.style.setProperty('--enter', ease(clamp(rect.top / height)));
    stage.style.setProperty('--a', ease(a));
    stage.style.setProperty('--b', ease(b));
    stage.style.setProperty('--drive', clamp((t - 0.34) / 0.36));
    stage.style.setProperty('--money', ease(clamp((t - 0.65) / 0.25)));
    stage.style.setProperty('--chart', clamp((t - 0.72) / 0.25));
  }
  let pending = false;
  function schedule() {
    if (!pending) {
      pending = true;
      requestAnimationFrame(() => {
        pending = false;
        paint();
      });
    }
  }
  addEventListener('scroll', schedule, { passive: true });
  addEventListener('resize', schedule);
  simple.addEventListener('change', schedule);
  paint();
}
