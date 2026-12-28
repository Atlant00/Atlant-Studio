const $ = (selector) => document.querySelector(selector);
const arrow =
  '<svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12h16m-7-7 7 7-7 7"/></svg>';
document.querySelectorAll('[data-arrow]').forEach((i) => (i.innerHTML = arrow));
const catalog = $('.catalog');
if (catalog) document.querySelector('#links a').setAttribute('aria-current', 'page');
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
const dialog = $('#showcase');
const types = { Игры: 'Игра', Сайты: 'Сайт', Приложения: 'Приложение' };
function render(items) {
  $('.cards').replaceChildren(
    ...items.map((p) => {
      const id = p.id;
      const card = document.createElement('article');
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
        types[p.category] + (p.id === 'coffee' ? ' · HTML / CSS' : ' · HTML / CSS / JavaScript') +
        '</small></span><i>' +
        arrow +
        '</i>';
      const button = document.createElement('button');
      button.className = 'open-work';
      button.append(...card.childNodes);
      button.onclick = () => showProject(p);
      const description = document.createElement('p');
      description.textContent = p.description;
      const link = document.createElement('a');
      link.href = p.url;
      link.target = '_blank';
      link.rel = 'noopener';
      link.textContent = 'Открыть проект ↗';
      card.append(button, description, link);
      return card;
    }),
  );
}
if (catalog) {
  const current = new URL(location.href);
  const chosen = current.searchParams.get('project');
  const match = projects.find((p) => p.id === chosen);
  if (match) queueMicrotask(()=>showProject(match));
  $('sup').textContent = projects.length;
  ['Все', ...new Set(projects.map((p) => p.category))].forEach((label, i) => {
    const b = document.createElement('button');
    b.textContent = label;
    b.className = 'pill';
    b.onclick = () => {
      for (const other of $('.filters').children) other.setAttribute('aria-pressed', other === b);
      window.visibleWorks=i ? projects.filter((p) => p.category===label) : projects;
      render(window.visibleWorks);
      $('sup').textContent=window.visibleWorks.length;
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
  document.querySelectorAll('.details').forEach(button => {
    button.onclick = () => showProject(projects.find(p => p.id === button.dataset.project));
  });
  render(['ATLANT-Finance','SONIQ','APEX-Drive','ELIA-Dental','ATLANT-Tasks','ATLANT-Workout','ATLANT-CRM','coffee'].map(id=>projects.find(p=>p.id===id)));
  setupJourney();
}

function setupJourney() {
  const stage = $('.stage'), journey = $('.journey');
  const hero = $('.hero'), money = $('.money'), audio = $('.audio'), tire = $('.tire'), road = $('.highway');
  const rail = $('.rail'), lead = $('.lead'), scene = $('.scene'), controls = $('.controls');
  const phone = $('.phone-shell'), atmosphere = $('#studio'), colorName = $('.swatches b'), light = $('.finance-atmosphere'), graph = $('.graph');
  const financeStory = $('.money .story'), soundStory = $('.audio .story'), tireStory = $('.tire .story');
  const stops = [...document.querySelectorAll('.stops button')];
  const colors = [...document.querySelectorAll('.swatches button')];
  const simple = matchMedia('(prefers-reduced-motion: reduce)');
  const clamp = x => Math.min(1, Math.max(0, x));
  const map = (v, a, b) => clamp((v - a) / (b - a));
  const ease = (v, a, b) => {
    const x = map(v,a,b);
    return x*x*(3-2*x);
  };
  const views = ['Белый кристалл','Жидкий хром','Чёрный хром'];
  let look = 0;
  function change(delta) {
    look = (look + delta + 3) % 3;
    $('#shards').dataset.look = look;
    $('.counter').innerHTML = '0'+(look+1)+'<span class="sr"> '+views[look]+'</span>';
    $('.meter').style.setProperty('--pos',look);
    window.chromeLoop?.change(look);
  }
  $('.prev').onclick = () => change(-1);
  $('.next').onclick = () => change(1);

  let range = 1, top = 0, portrait, y = 0, frame = 0, last = 0, active = -1, swatch = -1;
  let phoneX, phoneY, vh, vw, footerDirty=true;
  const idle = fn => {
    if (window.requestIdleCallback) requestIdleCallback(fn, {timeout: 600});
    else requestAnimationFrame(fn);
  };
  let preheated = 0;
  // Stagger the three GPU uploads. A direct jump can always render on demand.
  function warm(t) {
    if (preheated < 1 && t > .035) {
      preheated=1;
      idle(()=>window.soniqScene?.prepare());
    }
    if (preheated < 2 && t > .29) {
      preheated=2;
      idle(()=>window.wheelScene?.prepare());
    }
    if (preheated < 3 && t > .48) {
      preheated=3;
      idle(()=>window.autobahn?.prepare());
    }
  }
  let previousT = -1, manual = 0, resized = true;
  const targets = [.158,.361,.652];
  const tones = [.361,.441,.514];
  function seek(t) {
    window.scrollTo({top:top+range*t, behavior:simple.matches?'instant':'smooth'});
  }
  stops.forEach((b,i)=> b.onclick=()=>seek(targets[i]));
  colors.forEach((b,i)=> b.onclick=()=>{
    if (simple.matches) { manual=i; previousT=-1; schedule(); }
    else seek(tones[i]);
  });
  for (const a of document.querySelectorAll('a[href="#featured"]')) a.onclick=e=>{
    if (simple.matches || e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault();
    seek(targets[0]);
  };

  function show(node, alpha, enabled) {
    const visible = alpha > 0;
    const visibility = visible ? 'visible' : 'hidden';
    if(node.style.visibility !== visibility) node.style.visibility = visibility;
    if (visible) node.style.opacity = alpha;
    if (node.inert !== !enabled) node.inert = !enabled;
  }
  function story(node, opacity, shift) {
    node.style.opacity = opacity;
    node.style.transform = 'translate3d(0,'+shift+'svh,0)';
    if (node.inert !== (opacity < .3)) node.inert = opacity < .3;
  }
  function render(t, time) {
    const still = simple.matches;
    if (previousT===t) return;
    previousT=t;
    if (!still && t < 1) warm(t);
    const exitHero = still?0:ease(t,0,.105);
    const enter = still?1:ease(t,.014,.134);
    const exit = still?0:ease(t,.196,.329);
    const swap = still?0:ease(t,.248,.322);
    const zoom = still?0:ease(t,.518,.611);
    const rubber = still?0:ease(t,.58,.612);
    const wheelT = still ? .34 : map(t,.584,.784);
    const roadT = still ? .41 : map(t,.78,1);
    const asphalt = still?0:ease(t,.780,.784);
    const fade = still?0:ease(roadT,.852,1);
    const index = t<.307 ? 0 : t<.59 ? 1 : 2;
    if (index!==active) {
      stage.dataset.index = active = index;
      stops.forEach((b,i)=>b.setAttribute('aria-pressed', i===index));
    }
    show(hero,1-exitHero,exitHero<.62);
    window.chromeLoop?.progress(exitHero);
    if(exitHero<1) {
      lead.style.transform = 'translate3d(0,'+(-16*exitHero)+'svh,0)';
      scene.style.transform = 'scale('+(1+.48*exitHero)+') translateX('+(-12*exitHero)+'%)';
      controls.style.opacity=1-ease(exitHero,0,.4);
    }
    show(money,still?1:ease(t,.012,.09)*(1-ease(t,.308,.342)), still || (t>.077&&t<.249));
    if(still || t<.345) {
      light.style.opacity=1-swap;
      graph.style.opacity=(1-swap)*.62;
      graph.style.strokeDashoffset=1-ease(still ? .21 : t,.044,.21);
      const arc=Math.sin(exit*Math.PI);
      const x=(portrait?88:106)*(1-Math.cos(exit*Math.PI*.5));
      const turn=54*exit;
      const z=arc*14-18*(1-enter)-exit*18;
      const lift=(1-enter)*48-arc*13+exit*5;
      // WebKit can flatten the live screen into a mirrored layer during a turn.
      // Test the plane normal against the perspective eye, including the lateral arc.
      const yaw=(turn-32*(1-enter))*Math.PI/180;
      const roll=(-16*(1-enter)+8*arc)*Math.PI/180;
      const pitch=(12*(1-enter)-10*arc)*Math.PI/180;
      const nx=Math.cos(roll)*Math.sin(yaw)*Math.cos(pitch)+Math.sin(roll)*Math.sin(pitch);
      const ny=Math.sin(roll)*Math.sin(yaw)*Math.cos(pitch)-Math.cos(roll)*Math.sin(pitch);
      const nz=Math.cos(yaw)*Math.cos(pitch);
      const facing=nx*(phoneX-x*vw)+ny*(phoneY-lift*vh)+nz*(145-z)*vh;
      phone.classList.toggle('rear',facing<0);
      phone.style.transform='translate3d(calc(-50% + '+x+'vw),calc(-50% + '+lift+'svh),'+z+'svh) rotateZ('+(-16*(1-enter)+8*arc)+'deg) rotateY('+(turn-32*(1-enter))+'deg) rotateX('+(12*(1-enter)-10*arc)+'deg)';
      const textIn=still?1:ease(t,.068,.122), textOut=still?0:ease(t,.197,.26);
      story(financeStory,textIn*(1-textOut),9*(1-textIn)-7*textOut);
      financeStory.querySelector('.word').style.transform='translate3d('+textOut*16+'vw,0,0) rotate('+textOut*6+'deg) scale('+(1-.16*textOut)+')';
    }

    show(audio,still?1:(t>.248&&t<.613?swap:0), still || (t>.307&&t<.546));
    if (still || (t>.22&&t<.62)) {
      const hue=still?manual:ease(t,.387,.431)+ease(t,.456,.501);
      const color=Math.round(hue);
      if (color!==swatch) {
        swatch=color;
        colors.forEach((b,i)=>b.setAttribute('aria-pressed',color===i));
        colorName.textContent=['White / Ice','Blue','Black / Obsidian'][color];
      }
      window.soniqScene.render(hue,zoom,still?1:swap,still?0:map(t,.248,.53));
      soundStory.querySelector('linearGradient').setAttribute('gradientTransform','translate('+(-.8+1.6*ease(hue,0,2))+' 0)');
      const textIn=still?1:ease(t,.302,.35), textOut=still?0:ease(t,.519,.562);
      story(soundStory,textIn*(1-textOut),7*(1-textIn)-12*textOut);
    }

    show(tire,still?1:(asphalt<1?rubber:0),still || (wheelT>.14 && wheelT<.56));
    if (still || (rubber>0&&asphalt<1)) {
      window.wheelScene?.render(wheelT,time);
      const textIn=ease(wheelT,.115,.239), textOut=ease(wheelT,.415,.576);
      story(tireStory,textIn*(1-textOut),6*(1-textIn)-7*textOut);
    }
    show(road,still?1:asphalt*(1-fade),still || (asphalt>.5&&fade<.8));
    if (still || (asphalt>0&&fade<1)) window.autobahn?.render(roadT,time);
    const railOpacity = ease(t,.084,.127) * (1-ease(t,.523,.56)) +
      ease(wheelT,.16,.245)*(1-ease(wheelT,.413,.55));
    show(rail,still?0:railOpacity,!still && railOpacity>.4);
    atmosphere.style.opacity=still ? 1 : ease(roadT,.83,.998);
  }
  function tick(time) {
    frame=0;
    const target=Math.max(0,scrollY);
    const dt=last?Math.min(80,time-last):16;
    last=time;
    if (resized) {
      range=Math.max(1,journey.offsetHeight-stage.offsetHeight);
      top=journey.getBoundingClientRect().top+scrollY;
      portrait=matchMedia('(max-aspect-ratio:9/10)').matches;
      vw=stage.clientWidth/100;
      vh=range/650;
      phoneX=stage.clientWidth*.5-phone.offsetLeft;
      phoneY=money.clientHeight*.47-phone.offsetTop;
      window.soniqScene?.resize();
      window.wheelScene?.resize();
      window.autobahn?.resize();
      footerDirty=true;
      previousT=-1;
      resized=false;
      y=target;
    }
    if (footerDirty) {
      window.finale?.resize();
      footerDirty=false;
    }
    // Time-based damping, independent of display refresh. No wheel/touch interception.
    const delta=target-y;
    if (simple.matches || Math.abs(delta)<.3 || Math.abs(delta)>range*.245) y=target;
    else y+=delta*(1-Math.exp(-dt/46));
    render(simple.matches ? 0 : clamp((y-top)/range),time);
    window.finale?.render(y,time);
    if(y!==target) schedule();
    else last=0;
  }
  function schedule() {
    if(!frame&&!document.hidden) frame=requestAnimationFrame(tick);
  }
  function resize() {resized=true; schedule()}
  new ResizeObserver(resize).observe(journey);
  new ResizeObserver(resize).observe(document.body);
  addEventListener('scroll',schedule,{passive:true});
  // Expanding Safari toolbars fire resize without changing the stable stage.
  // Leave the WebGL buffers intact unless the actual scene dimensions change.
  new ResizeObserver(resize).observe(stage);
  addEventListener('resize',()=>{footerDirty=true; schedule()},{passive:true});
  addEventListener('pageshow',resize);
  document.addEventListener('visibilitychange',resize);
  simple.addEventListener('change',resize);
  document.fonts.ready.then(resize);
  tick(performance.now());
  if (location.hash==='#featured' && !simple.matches) seek(targets[0]);
}
