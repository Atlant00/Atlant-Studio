window.lightMode = navigator.connection?.saveData || navigator.deviceMemory <= 2 || matchMedia('(prefers-reduced-motion: reduce)').matches;
window.projects = [
  {name:'Тёплый круг',id:'coffee',category:'Сайты',language:'CSS',description:'Концепт кофейни. Меню с выбором напитков и описанием вкуса.'},
  {
    name: 'SONIQ',
    id: 'SONIQ',
    description: 'Концепт магазина наушников PULSE X. Сравните три варианта отделки и рассмотрите детали крупным планом.',
    category: 'Сайты',
    language: 'CSS',
  },
  {
    name: 'APEX Drive',
    id: 'APEX-Drive',
    description: 'Сайт шинного центра с интерактивной 3D-моделью колеса и калькулятором стоимости работ.',
    category: 'Сайты',
    language: 'JavaScript',
  },
  {
    name: 'FORMA',
    id: 'FORMA-Game',
    description:
      'Гонка по орбитальным трассам четырёх миров. В ролике — фрагмент полёта на первой трассе.',
    category: 'Игры',
    language: 'HTML',
  },
  {
    name: 'ÉLIA Dental',
    id: 'ELIA-Dental',
    description: 'Концепт сайта стоматологии с конструктором улыбки, панорамами 360° и расчётом стоимости.',
    category: 'Сайты',
    language: 'JavaScript',
  },
  {
    name: 'ATLANT Finance',
    id: 'ATLANT-Finance',
    description: 'Личный бюджет в рублях. Отслеживайте расходы по категориям и ставьте цели на месяц.',
    category: 'Приложения',
    language: 'JavaScript',
  },
  {
    name: 'ATLANT Workout',
    id: 'ATLANT-Workout',
    description: 'Дневник тренировок с расписанием, журналом подходов и статистикой занятий.',
    category: 'Приложения',
    language: 'JavaScript',
  },
  {
    name: 'ATLANT Tasks',
    id: 'ATLANT-Tasks',
    description: 'Планировщик с календарём, повторяющимися задачами и статистикой по дням.',
    category: 'Приложения',
    language: 'JavaScript',
  },
  {
    name: 'ATLANT CRM',
    id: 'ATLANT-CRM',
    description: 'Система учёта клиентов и сделок. В одном окне видны этапы переговоров, оплаты и выручка.',
    category: 'Приложения',
    language: 'JavaScript',
  },
  {
    name: 'ATLANT ID',
    id: 'Atlant-ID',
    description: 'Единый профиль и персональный номер для всех приложений ATLANT.',
    category: 'Приложения',
    language: 'JavaScript',
  },
  {
    name: 'Forma Dental',
    id: 'Forma-dental',
    description: 'Концепт сайта клиники с фототуром, каталогом услуг и выбором времени приёма.',
    category: 'Сайты',
    language: 'CSS',
  },
  {
    name: 'С.А.М.-ДЕНТ',
    id: 'sam-dental',
    description:
      'Сайт стоматологии в Обнинске. В серверной версии сотрудники могут обрабатывать заявки на звонок.',
    category: 'Сайты',
    language: 'HTML',
  },
];

for (const project of window.projects) {
  project.url = project.id === 'coffee' ? 'coffee.html' : 'https://atlant00.github.io/' + project.id + '/';
}
