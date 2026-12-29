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
  // The phone and headphones already ease each transform. Giving them a
  // second ease here would leave a dead zone followed by a burst of motion.
  // Position, film time and slope. Short shoulders ease into and out
  // of the parked wheel without slowing the rest of the camera path.
  const path=[
    [0,0,.171],[2.25,.385,.171],[2.65,.443,.132],
    [3.22,.513,.1035],[3.78,.566,.1035],
    [4.54,.64465,.1035],[4.70,.655,0],[5.06,.655,0],
    [5.22,.66448,.0948],[5.82,.72135,.0948],[6.08,.746,.079],
    [6.32,.760,.039],[6.77,.776,.042],[8,.846,.045]
  ];
  const end=path.at(-1)[0];
  const film=window.wheelFilm;
  const finance=window.mountFinance($('[data-finance]'));
  let position, filtered, lastTime=0, lastY=0, financeActive;
  let hueOverride=null, hueStart=0, hueFrom=0, visibleHue=0;
  let navigating=false, navTimer;

  // The tour uses the existing camera and video readers. No second
  // animation loop, synthetic wheel events or interception of native input.
  const tour=$('.tour-controls'), toggle=tour.querySelector('button');
  const ring=tour.querySelector('.tour-progress');
  let playing=false, playhead=0, tourTime=0;
  function setPlaying(value){
    playing=value;
    tourTime=0;
    tour.classList.toggle('paused',!value);
    toggle.setAttribute('aria-label',value?'Пауза':'Продолжить показ');
    schedule();
  }
  function stopTour(){
    if(tour.hidden) return;
    playing=false;
    tour.hidden=true;
    stage.classList.remove('touring');
  }
  $('.tour-start').onclick=()=>{
    if(simple.matches) return;
    endNavigation();
    playhead=clamp(scrollY/range)*end;
    tour.hidden=false;
    stage.classList.add('touring');
    setPlaying(true);
    toggle.focus({preventScroll:true});
  };
  toggle.onclick=()=>setPlaying(!playing);
  // Pause/resume clicks and their keyboard equivalents belong to the
  // player. Direct interaction with the page hands control straight back.
  addEventListener('pointerdown',event=>{
    if(!tour.contains(event.target)) stopTour();
  },{passive:true,capture:true});
  addEventListener('wheel',stopTour,{passive:true});
  addEventListener('keydown',event=>{
    if(event.target===toggle && (event.key===' ' || event.key==='Enter')) return;
    if(!event.repeat) stopTour();
  });
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden && playing) setPlaying(false);
  });
  simple.addEventListener('change',stopTour);

  function camera(x) {
    for(let i=1;i<path.length;i++){
      const [to,b,outgoing]=path[i];
      if(x>to) continue;
      const [from,a,incoming]=path[i-1];
      const u=map(x,from,to);
      // Cubic Hermite interpolation with matching speed at each join.
      const tangent=(1-u)*incoming-u*outgoing;
      return a+(b-a)*u*u*(3-2*u)+(to-from)*u*(1-u)*tangent;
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
    stopTour();
    const id=button.dataset.go;
    const section=document.getElementById(id);
    const behavior=simple.matches ? 'instant' : 'smooth';
    if(id==='featured' && !simple.matches){
      scrollTo({top:range/end,behavior});
      return;
    }
    // Jump links can traverse the whole showcase. Skip video downloads
    // while navigating directly to services, work or contact details.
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
    hueFrom=visibleHue;
    hueOverride=camera(position);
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
    const changing=hueOverride!==null && !still && time-hueStart<740;
    if(changing) schedule();
    if (previousT===t && !changing) return;
    previousT=changing ? -1 : t;
    const inFinance=still || (t>.077&&t<.249);
    if(inFinance!==financeActive) {
      financeActive=inFinance;
      if(inFinance) finance.resume();
      else finance.pause();
    }
    if(!still && (t<.29 || t>.565)) hueOverride=null;
    const exitHero = still?0:ease(t,0,.105);
    const enter = still?1:ease(t,.014,.134);
    const exit = still?0:ease(t,.196,.329);
    const swap = still?0:ease(t,.248,.322);
    const zoom = still?0:ease(t,.501,.582);
    const rubber = still?0:ease(t,.566,.582);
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
      const approach=still?1:ease(t,.086,.211);
      const z=arc*14-18*(1-enter)-exit*18-4*(1-approach);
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

    const audioVisible=still || (t>.248 && rubber<1);
    show(audio,still?1:audioVisible?swap:0, still || (t>.307&&t<.524));
    if (!audioVisible) window.soniqScene.pause();
    if (audioVisible) {
      const sweep=ease(t,.387,.431)+ease(t,.444,.496);
      const selected=hueFrom+(manual-hueFrom)*ease(time,hueStart,hueStart+740);
      const weight=hueOverride===null?0:(1-ease(Math.abs(t-hueOverride),.018,.068))*(1-ease(t,.524,.556));
      const hue=still?manual:sweep+(selected-sweep)*weight;
      visibleHue=hue;
      const color=Math.round(hue);
      if (color!==swatch) {
        swatch=color;
        colors.forEach((b,i)=>b.setAttribute('aria-pressed',color===i));
        colorName.textContent=['White / Ice','Blue','Black / Obsidian'][color];
      }
      window.soniqScene.render(hue,zoom);
      soundStory.querySelector('linearGradient').setAttribute('gradientTransform','translate('+(-.8+1.6*ease(hue,0,2))+' 0)');
      const textIn=still?1:ease(t,.302,.35), textOut=still?0:ease(t,.506,.540);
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
      // Rotation can clamp scrollY to the shorter document before resize.
      // Preserve the last position sampled in the original viewport.
      if(!simple.matches && previousRange>1 && range!==previousRange && lastY<=previousRange) {
        scrollTo({top:lastY*range/previousRange,behavior:'instant'});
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
    if(playing) {
      // Bound stalls without skipping whole shots and keep subpixel
      // camera precision even when the browser rounds scroll positions.
      const dt=tourTime ? Math.max(0,Math.min(time-tourTime,80)) : 0;
      tourTime=time;
      playhead=Math.min(end,playhead+dt/2200);
      scrollTo({top:playhead*range/end,behavior:'instant'});
      ring.style.strokeDashoffset=1-playhead/end;
      if(playhead===end) {
        stopTour();
        const studio=$('#studio');
        studio.tabIndex=-1;
        studio.focus({preventScroll:true});
      } else schedule();
    }
    const y=Math.max(0,scrollY);
    lastY=y;
    const target=simple.matches ? 0 : playing ? playhead : end*clamp(y/range);
    // Two low-pass stages give both acceleration and braking a soft edge.
    // Bound the first step after idle and never catch up in a single frame.
    const dt=lastTime ? Math.max(0,Math.min(50,time-lastTime)) : 16;
    lastTime=time;
    if(position===undefined || simple.matches || y>=range || navigating || playing) {
      position=filtered=target;
    } else {
      const gain=1-Math.exp(-dt/60);
      filtered+=(target-filtered)*gain;
      // Keep short wheel steps soft, but let a long swipe catch up
      // without replaying several seconds of scenes after release.
      const limit=dt*(.003+.007*Math.max(0,Math.abs(target-position)-.4));
      position+=Math.max(-limit,Math.min(limit,(filtered-position)*gain));
      if(Math.abs(target-position)<.0002 && Math.abs(target-filtered)<.0002)
        position=filtered=target;
    }
    const pose=camera(position);
    // A small lens move keeps the framing continuous during the two
    // readable stills. Only run the live light pass once scrolling settles.
    const settled=position===target && filtered===target;
    film.lighting(!playing && settled && pose===.655 && !navigating && !simple.matches);
    if(pose>.56 || tire.style.transform) {
      const garage=ease(position,3.86,4.70)*(1-ease(position,4.70,5.18));
      const tread=ease(position,6.12,6.83);
      const zoom=.044*garage+.038*tread;
      tire.style.transform=zoom ? 'scale('+(1+zoom)+')' : '';
    }
    // Follow the damped camera for small steps. On a fling, shrink
    // the allowed lag to zero at both edges of the sticky overlap.
    const overlap=.6;
    const scroll=map(target,end-overlap,end);
    const lag=scroll*(1-scroll);
    const lens=map(position,end-overlap,end);
    const progress=Math.max(scroll-lag,Math.min(scroll+lag,lens));
    const intro=simple.matches ? 1 : ease(progress,0,1);
    stage.style.opacity=!simple.matches && intro ? 1-intro : '';
    const shot=pose<.09?0:pose<.292?1:pose<.57?2:pose<.725?3:4;
    if(stage.dataset.scene!==String(shot)) stage.dataset.scene=shot;
    render(pose,time);
    if(window.finale.render(y,time,intro) || !settled) schedule();
    // Only reset after an idle frame. A slow device can take more
    // than 90 ms between consecutive frames during active scrolling.
    if(!frame) lastTime=0;
  }
  function schedule(){
    if(!frame && !document.hidden) frame=requestAnimationFrame(tick);
  }
  function resize(){resized=true;footerDirty=true;schedule()}
  new ResizeObserver(resize).observe(journey);
  new ResizeObserver(resize).observe(stage);
  new ResizeObserver(()=>{footerDirty=true;schedule()}).observe(document.body);
  addEventListener('scroll',()=>{
    // Keep the fallback timer alive for the entire native smooth scroll.
    // A long menu jump can outlast its initial timeout on a busy device.
    if(navigating) {
      clearTimeout(navTimer);
      navTimer=setTimeout(endNavigation,500);
    }
    schedule();
  },{passive:true});
  addEventListener('resize',resize,{passive:true});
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
