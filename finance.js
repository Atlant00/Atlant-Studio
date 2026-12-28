(() => {
  'use strict';
  const mounted = new WeakMap();
  const rub = new Intl.NumberFormat('ru-RU');
  const money = (value) => rub.format(value) + ' ₽';
  const goal = 60000;
  const opening = { balance: 48400, income: 0, expense: 0, savings: 26000 };
  // One fictional entry per day. A transfer changes two accounts, never the monthly expenses.
  const entries = [
    ['income', 15000, 'Фриланс'],
    ['expense', 3850, 'Продукты'],
    ['expense', 2150, 'Кафе'],
    ['income', 12500, 'Премия'],
    ['expense', 6400, 'Электроника'],
    ['income', 23050, 'Фриланс'],
    ['expense', 4500, 'Спорт'],
    ['savings', 6000, 'На поездку'],
    ['income', 38400, 'Зарплата'],
    ['expense', 3680, 'Продукты'],
    ['savings', 12000, 'На поездку'],
    ['expense', 1340, 'Такси'],
    ['income', 27000, 'Фриланс'],
    ['savings', 16000, 'На поездку'],
  ];
  const initialDay = 8;
  const signs = { income: '+', expense: '−', savings: '→' };
  const names = { income: 'Доход', expense: 'Расход', savings: 'Перевод в накопления' };
  const paths = {
    logo: 'M2 21 11.6 2h.8L22 21m-17-5h14M8 21h8',
    pause: 'M9 5v14m6-14v14',
    play: 'M7 4v16l13-8z',
    restart: 'M3 9A9 9 0 1 1 3.6 16M3 3v6h6',
    income: 'M18 6 6 18M6 7v11h11',
    expense: 'M6 18 18 6M7 6h11v11',
    savings: 'M3 8h17l-5-5m6 13H4l5 5',
    plane: 'm3 13 3 1 5-5-8-4 2-2 10 2 3-3q3-2 4 0t-1 4l-3 3 2 10-2 2-4-8-5 5 1 3-2 1-3-4-4-3z',
  };
  const icon = (id) =>
    '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="' +
    paths[id] + '"/></svg>';
  const apply = (previous, type, amount) => ({
    ...previous,
    [type]: previous[type] + amount,
    balance: previous.balance + (type === 'income' ? amount : -amount),
  });
  const days = [opening];
  for (const [type, amount] of entries) days.push(apply(days.at(-1), type, amount));
  let serial = 0;

  window.mountFinance = (node) => {
    if (mounted.has(node)) return mounted.get(node);
    const gradient = 'af-gradient-' + ++serial;
    const screen = document.createElement('div');
    screen.className = 'af-screen';
    screen.setAttribute('role', 'group');
    screen.setAttribute('aria-label', 'ATLANT Finance. Демонстрационные данные за декабрь');
    screen.innerHTML = `
      <div class="statusbar" aria-label="4:44, сеть, Wi-Fi, полный заряд">4:44<b></b><svg viewBox="0 0 76 16" fill="white" aria-hidden="true"><path d="M1 14V9h3v5zm5 0V7h3v7zm5 0V4h3v10zm5 0V1h3v13zM24 5q9-8 18 0l-2 2q-7-6-14 0zm3 4q6-6 12 0l-2 2q-4-4-8 0zm3 3q3-3 6 0l-3 3z"/><rect x="47" y="2" width="25" height="12" rx="3" stroke="white" fill="none"/><rect x="49" y="4" width="21" height="8" rx="2"/><path d="M74 6q3 2 0 4Z"/></svg></div>
      <div class="af-panel">
        <div class="af-brand">
          ${icon('logo')} ATLANT <span>Finance</span>
          <small>Демо</small>
        </div>
        <div class="af-title">
          <div><span class="af-date"></span><strong>Главная</strong></div>
          <button type="button" class="af-reset" aria-label="Начать демо заново" title="Начать демо заново">${icon('restart')}</button>
          <button type="button" class="af-toggle"></button>
        </div>
        <div class="af-box af-summary">
          <span>Общий баланс · RUB</span>
          <strong class="af-balance"></strong>
          <svg class="af-chart" viewBox="0 0 300 88" preserveAspectRatio="none" aria-hidden="true">
            <defs>
              <linearGradient id="${gradient}" x2="0" y2="1">
                <stop stop-color="#fff" stop-opacity=".36"/>
                <stop offset="1" stop-color="#fff" stop-opacity="0"/>
              </linearGradient>
            </defs>
            <path d="M0 9h300M0 44h300M0 79h300" stroke="#fff" stroke-dasharray="2 5" opacity=".17"/>
            <path class="af-fill" fill="url(#${gradient})"/>
            <path class="af-line" fill="none" stroke="white" stroke-width="2.1" stroke-linejoin="round"/>
            <circle r="4.25" fill="white"/>
          </svg>
          <div class="af-totals">
            <span>Доходы <strong class="af-income"></strong></span>
            <span>Расходы <strong class="af-expense"></strong></span>
          </div>
        </div>
        <div class="af-box af-goal">
          <div class="af-goal-title">${icon('plane')} Накопления на поездку <strong></strong></div>
          <div class="af-track" role="progressbar" aria-label="Накопления на поездку" aria-valuemin="0" aria-valuemax="60000"><div></div></div>
          <div class="af-caption"><span></span><span>Учтены отдельно</span></div>
        </div>
        <div class="af-history">
          <strong>Последние операции</strong>
          <ol></ol>
        </div>
        <span class="af-sr" role="status"></span>
      </div>`;
    node.replaceChildren(screen);
    const get = (s) => screen.querySelector(s);
    const fields = Object.fromEntries(['balance', 'income', 'expense', 'date', 'line', 'fill', 'track', 'toggle', 'reset', 'sr']
      .map((key) => [key, get('.af-' + key)]));
    const progress = get('.af-track div');
    const saved = get('.af-caption span');
    const percent = get('.af-goal-title strong');
    const dot = get('circle');
    const list = get('ol');
    let day = initialDay;
    let advancing = false;
    let previousDay;
    let previousAmount;
    let rowAmount;

    function render(fraction) {
      const [type, amount, label] = entries[day - 1];
      const moved = Math.round(fraction * amount);
      if (previousDay === day && previousAmount === moved) return;
      if (previousDay !== day) {
        fields.date.textContent = day + ' декабря 2026';
        list.innerHTML = entries.slice(day - 3, day).reverse().map(([kind, value, title], i) =>
          `<li><span class="af-badge">${icon(kind)}</span>
            <span>${title}<small>${day - i} декабря</small></span>
            <span class="af-sr">${names[kind]}</span>
            <strong>${signs[kind]} ${money(value)}</strong></li>`).join('');
        rowAmount = list.querySelector('strong');
        previousDay = day;
      }
      previousAmount = moved;
      const state = apply(days[day - 1], type, moved);
      fields.balance.textContent = money(state.balance);
      fields.income.textContent = '+ ' + money(state.income);
      fields.expense.textContent = '− ' + money(state.expense);
      rowAmount.textContent = signs[type] + ' ' + money(moved);
      const ratio = state.savings / goal;
      saved.textContent = rub.format(state.savings) + ' из ' + money(goal);
      progress.style.transform = 'scaleX(' + ratio + ')';
      percent.textContent = Math.floor(ratio * 100) + '%';
      fields.track.setAttribute('aria-valuenow', state.savings);
      fields.track.setAttribute('aria-valuetext', saved.textContent);

      // Draw the same ledger as the counters. The newest segment grows as its amount posts.
      const values = days.slice(0, day).map((d) => d.balance);
      values.push(state.balance);
      const high = Math.max(...values);
      const low = Math.min(...values);
      const x = (n) => 1 + (n * 294) / (day - 1 + fraction);
      const y = (v) => 78 - ((v - low) * 67) / (high - low);
      let path = 'M1 ' + y(values[0]);
      for (let i = 1; i < values.length; i++) {
        const end = i === day ? 295 : x(i);
        const mid = (x(i - 1) + end) / 2;
        path += ` C${mid} ${y(values[i - 1])} ${mid} ${y(values[i])} ${end} ${y(values[i])}`;
      }
      dot.setAttribute('cx', 295);
      dot.setAttribute('cy', y(state.balance));
      fields.line.setAttribute('d', path);
      fields.fill.setAttribute('d', path + ' V88 H1 Z');
      if (moved === amount) {
        fields.sr.textContent = `${names[type]}, ${label}, ${money(amount)}. Баланс ${money(state.balance)}.`;
      }
    }

    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    let playing = !reduced.matches;
    let intersecting = false;
    let suspended = false;
    let disposed = false;
    let elapsed = 0;
    let started;
    let frame;
    let timer;
    function updateControl() {
      const label = playing ? 'Приостановить демо' : 'Запустить демо';
      fields.toggle.title = label;
      fields.toggle.setAttribute('aria-label', label);
      fields.toggle.innerHTML = icon(playing ? 'pause' : 'play');
      screen.classList.toggle('af-playing', playing);
    }

    // Sleep between operations and preserve the clock when the phone is hidden or paused.
    const delay = 1950;
    const duration = 800;
    function tick() {
      const now = performance.now();
      elapsed += now - started;
      started = now;
      if (elapsed < delay) {
        timer = setTimeout(tick, delay - elapsed);
        return;
      }
      if (!advancing) {
        day++;
        advancing = true;
      }
      const t = reduced.matches ? 1 : Math.min(1, (elapsed - delay) / duration);
      render(1 - (1 - t) ** 3);
      if (t === 1) {
        advancing = false;
        elapsed = 0;
        if (day === entries.length) {
          playing = false;
          started = undefined;
          updateControl();
          return;
        }
        timer = setTimeout(tick, delay);
      } else {
        frame = requestAnimationFrame(tick);
      }
    }
    function sync() {
      if (disposed) return;
      clearTimeout(timer);
      cancelAnimationFrame(frame);
      const now = performance.now();
      if (started !== undefined) elapsed += now - started;
      started = undefined;
      if (!playing || suspended || !intersecting || document.hidden ||
        node.closest('[inert], [hidden], dialog:not([open])')) return;
      started = now;
      tick();
    }
    function reset() {
      day = initialDay;
      advancing = false;
      started = undefined;
      elapsed = 0;
      render(1);
      playing = true;
      updateControl();
      sync();
    }
    fields.toggle.onclick = () => {
      if (!playing && day === entries.length && !advancing) return reset();
      playing = !playing;
      updateControl();
      sync();
    };
    fields.reset.onclick = reset;
    function motionChange() {
      if (reduced.matches) {
        playing = false;
        updateControl();
        sync();
      }
    }

    const visibility = new IntersectionObserver(([entry]) => {
      intersecting = entry.isIntersecting;
      sync();
    });
    const ancestors = new MutationObserver(sync);
    for (let el = node; el; el = el.parentElement) {
      ancestors.observe(el, { attributes: true, attributeFilter: ['inert', 'hidden', 'open'] });
    }
    visibility.observe(node);
    document.addEventListener('visibilitychange', sync);
    reduced.addEventListener('change', motionChange);
    render(1);
    updateControl();
    function dispose() {
      if (disposed) return;
      disposed = true;
      clearTimeout(timer);
      cancelAnimationFrame(frame);
      visibility.disconnect();
      ancestors.disconnect();
      document.removeEventListener('visibilitychange', sync);
      reduced.removeEventListener('change', motionChange);
      screen.remove();
      mounted.delete(node);
    }
    dispose.pause = () => { suspended = true; sync(); };
    dispose.resume = () => { suspended = false; sync(); };
    mounted.set(node, dispose);
    return dispose;
  };

  document.querySelectorAll('[data-finance]').forEach(window.mountFinance);
})();
