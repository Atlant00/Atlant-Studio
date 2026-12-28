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
  const hero = $('.hero'), money = $('.money'), audio = $('.audio'), tire = $('.tire');
  const lead = $('.lead'), scene = $('.scene'), controls = $('.controls');
  const phone = $('.phone-shell'), colorName = $('.swatches b'), light = $('.finance-atmosphere'), graph = $('.graph');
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

  let range=1, portrait, frame=0, swatch=-1, phoneX, phoneY, vh, vw;
  let resized=true, footerDirty=true, previousT=-1, manual=0;
  // The document owns wheel, touch and keyboard scrolling. These positions
  // are camera keyframes, not scroll stops. Flat segments keep the copy readable.
  const path=[
    [0,0],[.77,.158],[1.27,.158],[2.01,.366],[2.42,.366],
    [2.98,.566],[3.84,.655],[4.32,.655],[5.28,.746],
    [5.50,.763],[5.97,.763],[7.20,.846]
  ];
  const end=path.at(-1)[0];
  const film=window.wheelFilm;
  const finance=window.mountFinance($('[data-finance]'));
  let position, lastTime=0, financeActive, hueOverride=null, hueStart=0, hueFrom=0;
  let navigating=false, navTimer;

  // The wheel and the fingertip select one shot. Their velocity never
  // changes playback speed and no extra steps are queued during a move.
  const stops=[0,1,2.2,4.05,5.72,end];
  const durations=[0,900,1100,1650,1450,1550];
  let move=null, lastWheel=-500, wheelSign=0;
  function canMove(dir) {
    if(simple.matches || navigating || scrollY>range+1 || scrollY<0) return false;
    return !!move || (dir>0 ? scrollY<range-1 : scrollY>1);
  }
  function advance(dir) {
    if(move) return;
    const x=end*clamp(scrollY/range);
    const i=stops.reduce((best,v,j)=>Math.abs(v-x)<Math.abs(stops[best]-x)?j:best,0);
    const next=Math.min(stops.length-1,Math.max(0,i+dir));
    const top=Math.round(range*stops[next]/end);
    // Trim the flat parts of the scrub track at the start of each shot.
    const edge=dir>0 ? [0,1.27,2.42,4.32,5.97,end] : [0,.77,2.01,3.84,5.50,end];
    const from=Math.abs(position-stops[i])<.03 ? edge[i] : position;
    move={from,to:stops[next],top,elapsed:0,duration:durations[Math.max(i,next)]||700};
    scrollTo({top,behavior:'instant'});
    lastTime=performance.now();
    schedule();
  }
  let wheelSum=0;
  addEventListener('wheel',e=>{
    if(e.ctrlKey || e.metaKey || e.shiftKey || !e.cancelable ||
      Math.abs(e.deltaX)>Math.abs(e.deltaY) || !e.deltaY || e.target.closest?.('input')) return;
    const dir=Math.sign(e.deltaY);
    const now=performance.now();
    const fresh=now-lastWheel>185 || dir!==wheelSign;
    lastWheel=now;
    wheelSign=dir;
    if(fresh) wheelSum=0;
    if(!canMove(dir)) {
      if(!simple.matches && scrollY<=range+1 && !fresh && wheelSum===Infinity) e.preventDefault();
      return;
    }
    e.preventDefault();
    if(wheelSum===Infinity) return;
    wheelSum+=Math.abs(e.deltaY)*(e.deltaMode ? 30 : 1);
    if(wheelSum>=26) {
      wheelSum=Infinity;
      advance(dir);
    }
  },{passive:false});

  // A short vertical swipe starts exactly one shot. There is no second
  // correction after native inertia, and pinching/edge navigation remain native.
  let finger=null;
  stage.addEventListener('touchstart',e=>{
    finger=null;
    if(simple.matches || e.touches.length!==1 || scrollY>range+1) return;
    const {clientX:x,clientY:y}=e.touches[0];
    if(x>20 && x<innerWidth-20) finger={x,y,used:false};
  },{passive:true});
  stage.addEventListener('touchmove',e=>{
    if(!finger || e.touches.length!==1 || !e.cancelable) return;
    const dy=finger.y-e.touches[0].clientY;
    if(!finger.used && (Math.abs(dy)<Math.abs(finger.x-e.touches[0].clientX) ||
        !canMove(Math.sign(dy)))) {finger=null;return}
    e.preventDefault();
    if(!finger.used && Math.abs(dy)>=32) {
      finger.used=true;
      advance(Math.sign(dy));
    }
  },{passive:false});
  stage.addEventListener('touchend',()=>{finger=null},{passive:true});
  stage.addEventListener('touchcancel',()=>{finger=null},{passive:true});

  function camera(x) {
    for(let i=1;i<path.length;i++){
      const [to,b]=path[i];
      if(x>to) continue;
      const [from,a]=path[i-1];
      const u=map(x,from,to);
      // The footage already contains eased camera motion.
      const progress=b<=.566 ? u*u*(3-2*u) : u;
      return a+(b-a)*progress;
    }
    return path.at(-1)[1];
  }

  function endNavigation(){
    clearTimeout(navTimer);
    if(navigating) previousT=-1;
    navigating=false;
    schedule();
  }
  document.querySelectorAll('[data-go]').forEach(button=>button.onclick=()=>{
    const id=button.dataset.go;
    const section=document.getElementById(id);
    const behavior=simple.matches ? 'instant' : 'smooth';
    if(id==='featured' && !simple.matches){
      advance(1);
      return;
    }
    // Jump links can traverse the whole showcase. Skip video downloads
    // while navigating directly to services, work or contact details.
    move=null;
    navigating=!simple.matches;
    clearTimeout(navTimer);
    navTimer=setTimeout(endNavigation,1500);
    section.scrollIntoView({behavior,block:'start'});
    if(id!=='top'){
      section.tabIndex=-1;
      section.focus({preventScroll:true});
    } else {
      $('.brand').focus({preventScroll:true});
    }
    schedule();
  });
  addEventListener('scrollend',endNavigation,{passive:true});
  colors.forEach((b,i)=> b.onclick=()=>{
    manual=i;
    hueFrom=Math.max(swatch,0);
    hueOverride=i;
    hueStart=performance.now();
    previousT=-1;
    schedule();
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
  function render(t,time) {
    const still = simple.matches;
    const changing=hueOverride!==null && !still && time-hueStart<350;
    if(changing) schedule();
    if (previousT===t && !changing) return;
    previousT=changing ? -1 : t;
    const inFinance=still || (t>.077&&t<.249);
    if(inFinance!==financeActive) {
      financeActive=inFinance;
      if(inFinance) finance.resume();
      else finance.pause();
    }
    if(!still && (t<.29 || t>.527)) hueOverride=null;
    const exitHero = still?0:ease(t,0,.105);
    const enter = still?1:ease(t,.014,.134);
    const exit = still?0:ease(t,.196,.329);
    const swap = still?0:ease(t,.248,.322);
    const zoom = still?0:ease(t,.518,.611);
    const rubber = still?0:ease(t,.566,.586);
    if(!navigating && !still && t>.095 && t<.69) film.prepare('reveal');
    if(!navigating && !still && t>.34 && t<.78) film.prepare('detail');
    if(!navigating && !still && t>.59 && t<.846) film.prepare('roll');
    show(hero,1-exitHero,exitHero<.62);
    window.chromeLoop?.progress(exitHero>0?1:0);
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
      const sweep=ease(t,.387,.431)+ease(t,.456,.501);
      const selected=hueFrom+(manual-hueFrom)*ease(time,hueStart,hueStart+350);
      const weight=hueOverride===null?0:ease(t,.295,.355)*(1-ease(t,.435,.521));
      const hue=still?manual:sweep+(selected-sweep)*weight;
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

    show(tire,still?1:rubber,false);
    film.render(t,still,navigating);
  }

  function tick(time) {
    frame=0;
    if(resized) {
      const previousRange=range;
      range=Math.max(1,journey.offsetHeight-stage.offsetHeight);
      if(!simple.matches && previousRange>1 && range!==previousRange && scrollY<previousRange) {
        scrollTo({top:scrollY*range/previousRange,behavior:'instant'});
      }
      portrait=matchMedia('(max-aspect-ratio:9/10)').matches;
      vw=stage.clientWidth/100;
      vh=stage.clientHeight/100;
      phoneX=stage.clientWidth*.5-phone.offsetLeft;
      phoneY=money.clientHeight*.47-phone.offsetTop;
      window.soniqScene.resize();
      previousT=-1;
      resized=false;
    }
    if(footerDirty) {
      window.finale.resize();
      footerDirty=false;
    }
    const y=Math.max(0,scrollY);
    const target=simple.matches ? 0 : end*clamp(y/range);
    const dt=Math.max(0,Math.min(64,time-lastTime));
    lastTime=time;
    // A scrollbar drag or keyboard navigation takes control immediately.
    if(move && (simple.matches || Math.abs(y-move.top)>2)) move=null;
    if(move) {
      move.elapsed+=dt;
      const u=clamp(move.elapsed/move.duration);
      const progress=u*.48+.52*ease(u,0,1);
      position=move.from+(move.to-move.from)*progress;
      if(u===1) {position=target;move=null;}
    } else if(position===undefined || simple.matches || y>range+vh*50 || navigating) {
      position=target;
    } else {
      const delta=target-position;
      position+=delta*(1-Math.exp(-dt/71));
      if(Math.abs(target-position)<.001) position=target;
    }
    const pose=camera(position);
    const shot=pose<.09?0:pose<.292?1:pose<.57?2:pose<.725?3:4;
    if(stage.dataset.scene!==String(shot)) stage.dataset.scene=shot;
    render(pose,time);
    if(window.finale.render(y,time) || move || position!==target) schedule();
  }
  function schedule(){
    if(!frame && !document.hidden) frame=requestAnimationFrame(tick);
  }
  function resize(){resized=true;footerDirty=true;schedule()}
  new ResizeObserver(resize).observe(journey);
  new ResizeObserver(resize).observe(stage);
  new ResizeObserver(()=>{footerDirty=true;schedule()}).observe(document.body);
  addEventListener('scroll',schedule,{passive:true});
  addEventListener('resize',()=>{footerDirty=true;schedule()},{passive:true});
  addEventListener('pageshow',resize);
  document.addEventListener('visibilitychange',()=>{
    lastTime=0;
    schedule();
  });
  simple.addEventListener('change',resize);
  document.fonts.ready.then(resize);
  tick(performance.now());
  if(location.hash==='#featured' && !simple.matches) scrollTo({top:range/end,behavior:'smooth'});
}
