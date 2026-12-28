const $ = (selector) => document.querySelector(selector);
const arrow =
  '<svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12h16m-7-7 7 7-7 7"/></svg>';
document.querySelectorAll('[data-arrow]').forEach((i) => (i.innerHTML = arrow));
const menu = $('.menu');
function toggleMenu(open) {
  menu.setAttribute('aria-expanded', open);
  $('#links').classList.toggle('open', open);
}
menu.onclick = () => {
  const open = menu.getAttribute('aria-expanded') === 'false';
  toggleMenu(open);
  if (open) $('#links button').focus({ preventScroll: true });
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
setupJourney();

function setupJourney() {
  const stage = $('.stage'), journey = $('.journey');
  const hero = $('.hero'), money = $('.money'), audio = $('.audio'), tire = $('.tire'), road = $('.highway');
  const lead = $('.lead'), scene = $('.scene'), controls = $('.controls');
  const phone = $('.phone-shell'), atmosphere = $('#studio'), colorName = $('.swatches b'), light = $('.finance-atmosphere'), graph = $('.graph');
  const financeStory = $('.money .story'), soundStory = $('.audio .story');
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

  let range = 1, top = 0, portrait, y = 0, frame = 0, last = 0, swatch = -1;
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
    if (preheated < 2 && t > .201) {
      preheated=2;
      idle(()=>window.wheelScene?.prepare());
    }
    if (preheated < 3 && t > .345) {
      preheated=3;
      idle(()=>window.autobahn?.prepare());
    }
  }
  let previousT = -1, manual = 0, resized = true;
  // One short wheel gesture advances to a composed shot. Touch keeps native
  // momentum and settles only after the finger and the browser have stopped.
  const shots = [0, .158, .366, .655, .883, 1];
  let travel, settled = 0, lastWheel = 0, wheelDirection = 0, pending = 0;
  let finger = null, touchStart = 0, settleTimer;
  const nearest = t => shots.reduce((best, x, i) =>
    Math.abs(t-x) < Math.abs(t-shots[best]) ? i : best, 0);
  function seek(t) {
    const start = scrollY;
    const end = Math.round(top + range*t);
    const long = t === .883 || (t === .655 && start > end);
    const duration = Math.max(260, Math.min(1, Math.abs(end-start)/(range*.12)) *
      (long ? 1480 : t===.655 || t===1 ? 1080 : 810));
    travel = {start, end, duration, since: performance.now()};
    settled = nearest(t);
    schedule();
  }
  function advance(dir) {
    const from = travel ? settled : nearest((scrollY-top)/range);
    const next = Math.max(0, Math.min(shots.length-1,from + dir));
    if (from !== next) seek(shots[next]);
  }
  addEventListener('wheel', e=>{
    if (simple.matches || e.ctrlKey || e.metaKey || Math.abs(e.deltaX)>Math.abs(e.deltaY) ||
      !e.deltaY || e.target.closest('input') || !e.cancelable) return;
    const dir = Math.sign(e.deltaY);
    const pos = (scrollY-top)/range;
    if (pos > 1.001 || (pos>=.999 && dir>0) || (pos<=0 && dir<0)) return;
    e.preventDefault();
    const now=performance.now();
    const fresh=now-lastWheel>150 || wheelDirection!==dir;
    lastWheel=now;
    if (fresh) pending=0;
    if (travel && dir===wheelDirection && now-travel.since<travel.duration*.73) return;
    if (!fresh && pending===Infinity) return;
    wheelDirection=dir;
    pending+=Math.abs(e.deltaY)*(e.deltaMode ? 30 : 1);
    if(pending>=7) {
      pending=Infinity;
      advance(dir);
    }
  },{passive:false});
  addEventListener('touchstart', e=>{
    travel=null;
    clearTimeout(settleTimer);
    touchStart=scrollY;
    finishTouch=false;
    finger=e.touches.length===1 && !simple.matches && scrollY<=top+range+1 ? e.touches[0].clientY : null;
  },{passive:true});
  let finishTouch=false;
  function settle() {
    clearTimeout(settleTimer);
    if (!finishTouch || travel || simple.matches) return;
    settleTimer=setTimeout(()=>{
      finishTouch=false;
      if (scrollY>top+range+1 || travel) return;
      const dir = Math.sign(scrollY-touchStart);
      const origin=nearest((touchStart-top)/range);
      let destination=nearest((scrollY-top)/range);
      if (destination===origin && Math.abs(scrollY-touchStart)>14)
        destination=Math.max(0,Math.min(shots.length-1,origin+dir));
      seek(shots[destination]);
    },95);
  }
  addEventListener('touchend', e=>{
    finishTouch=finger!==null && Math.abs(finger-e.changedTouches[0].clientY)>12;
    finger=null;
    settle();
  },{passive:true});
  addEventListener('touchcancel',()=>{finger=null;finishTouch=false});
  addEventListener('scroll',settle,{passive:true});
  addEventListener('keydown', e=>{
    if (simple.matches || e.target.closest('button,input,summary,a') || e.altKey || e.metaKey || e.ctrlKey) return;
    const dir = ['PageDown','ArrowDown',' '].includes(e.key) ? 1 :
      ['PageUp','ArrowUp'].includes(e.key) ? -1 : 0;
    if (!dir || scrollY>top+range+1 || (dir>0 && scrollY>=top+range-1)) return;
    e.preventDefault();
    if (!e.repeat) advance(dir);
  });
  document.querySelectorAll('[data-go]').forEach(button=>button.onclick=()=>{
    travel=null;
    finishTouch=false;
    const id=button.dataset.go;
    if (id==='featured' && !simple.matches) return seek(shots[1]);
    const section=document.getElementById(id);
    section.scrollIntoView({behavior:'instant',block:'start'});
    if (id!=='top') {
      section.tabIndex=-1;
      section.focus({preventScroll:true});
    }
  });
  colors.forEach((b,i)=> b.onclick=()=>{
    if (simple.matches) { manual=i; previousT=-1; schedule(); }
    else seek([.366,.441,.509][i]);
  });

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
    const rubber = still?0:ease(t,.55,.611);
    const wheelT = still ? .34 : map(t,.566,.784);
    const roadT = still ? .41 : map(t,.78,1);
    const asphalt = still?0:ease(t,.780,.784);
    const fade = still?0:ease(roadT,.852,1);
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
    }
    show(road,still?1:asphalt*(1-fade),still || (asphalt>.5&&fade<.8));
    if (still || (asphalt>0&&fade<1)) window.autobahn?.render(roadT,time);
    atmosphere.style.opacity=still ? 1 : ease(roadT,.83,.998);
  }
  function tick(time) {
    frame=0;
    const moving = !!travel;
    if (travel) {
      const {start,end,since,duration}=travel;
      const phase=clamp((time-since)/duration);
      scrollTo({top:start+(end-start)*(.5-.5*Math.cos(Math.PI*phase)),behavior:'instant'});
      if (phase>=1) travel=null;
    }
    const target=Math.max(0,scrollY);
    const dt=last?Math.min(80,time-last):16;
    last=time;
    if (resized) {
      range=Math.max(1,journey.offsetHeight-stage.offsetHeight);
      top=journey.getBoundingClientRect().top+scrollY;
      portrait=matchMedia('(max-aspect-ratio:9/10)').matches;
      vw=stage.clientWidth/100;
      vh=stage.clientHeight/100;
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
    // Dampen native scrolling only. Programmatic shots already have easing.
    const delta=target-y;
    if (moving || simple.matches || Math.abs(delta)<.3 || Math.abs(delta)>range*.245) y=target;
    else y+=delta*(1-Math.exp(-dt/78));
    render(simple.matches ? 0 : clamp((y-top)/range),time);
    window.finale?.render(y,time);
    if(y!==target || travel) schedule();
    else last=0;
  }
  function schedule() {
    if(!frame&&!document.hidden) frame=requestAnimationFrame(tick);
  }
  function resize() {resized=true; schedule()}
  new ResizeObserver(resize).observe(journey);
  new ResizeObserver(()=>{footerDirty=true; schedule()}).observe(document.body);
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
  if (location.hash==='#featured' && !simple.matches) seek(shots[1]);
}
