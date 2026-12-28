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
  // Position the native scrollbar once per shot, never once per frame. The
  // sticky stage has no moving layout while the compositor runs a transition.
  const shots=[0,.158,.366,.655,.746];
  const last=shots.length-1;
  let current=0, pose=0, travel=null, destination=0, lastWheel=-500, wheelSign=0;
  const film=window.wheelFilm;
  const finance=window.mountFinance($('[data-finance]'));
  const word=$('.tread-word');
  const stopY=i=>Math.round(i*range/last);
  function finish(index, completed=false) {
    current=index;
    pose=shots[index];
    travel=null;
    if(!completed) destination=index;
    stage.dataset.scene=index;
    stage.removeAttribute('data-moving');
    film.rest(index,completed);
    if(index===1) finance.resume();
    else finance.pause();
    render(pose);
  }
  function move(index) {
    if(index<0 || index>last || simple.matches) return;
    if(index===current && !travel) return;
    const origin=current;
    stage.dataset.moving=index;
    const pair=Math.max(origin,index);
    const duration=[0,850,1020,1680,1380][pair];
    current=index;
    travel={from:pose, to:shots[index], elapsed:0, duration, pair,
      reverse:origin>index, started:false, previous:0};
    finance.pause();
    if(index===1) film.prepare('reveal');
    if(index===2) film.prepare('detail');
    if(index===3) film.prepare('reveal-back');
    if(index===4) film.prepare('detail-back');
    scrollTo({top:stopY(index),behavior:'instant'});
    schedule();
  }
  function canMove(dir) {
    if(simple.matches || scrollY>range+1 || scrollY<0) return false;
    return !!travel || (dir>0 ? current<last : current>0);
  }
  function advance(dir) {
    // Count distinct gestures even while a clip plays. Reversing the
    // direction discards pending moves in the old direction.
    if(!travel || (destination-current)*dir<0) destination=current;
    destination=Math.max(0,Math.min(last,destination+dir));
    if(!travel) move(destination);
  }
  let wheelSum=0;
  addEventListener('wheel',e=>{
    if(e.ctrlKey || e.metaKey || e.shiftKey || !e.cancelable ||
      Math.abs(e.deltaX)>Math.abs(e.deltaY) || !e.deltaY || e.target.closest?.('input')) return;
    const dir=Math.sign(e.deltaY);
    const now=performance.now();
    const step=e.deltaMode===1 || (e.deltaMode===0 && Math.abs(e.deltaY)===100);
    const fresh=now-lastWheel>(step?65:145) || dir!==wheelSign;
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
    if(wheelSum>=7) {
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
    if(!finger.used && Math.abs(dy)>=13) {
      finger.used=true;
      advance(Math.sign(dy));
    }
  },{passive:false});
  stage.addEventListener('touchend',()=>{finger=null},{passive:true});
  stage.addEventListener('touchcancel',()=>{finger=null},{passive:true});
  addEventListener('keydown',e=>{
    if(e.target.closest('input,summary,a,textarea') || e.altKey || e.ctrlKey || e.metaKey ||
       (e.key===' ' && e.target.closest('button'))) return;
    const dir=['PageDown','ArrowDown',' '].includes(e.key) ? (e.shiftKey?-1:1) :
      ['PageUp','ArrowUp'].includes(e.key) ? -1 : 0;
    if(!dir || !canMove(dir)) return;
    e.preventDefault();
    if(!e.repeat)advance(dir);
  });
  document.querySelectorAll('[data-go]').forEach(button=>button.onclick=()=>{
    destination=current;
    const id=button.dataset.go;
    if(id==='featured' && !simple.matches) {
      destination=1;
      return move(1);
    }
    const section=document.getElementById(id);
    travel=null;
    previousT=-1;
    film.stop();
    section.scrollIntoView({behavior:'instant',block:'start'});
    if(id!=='top'){
      section.tabIndex=-1;
      section.focus({preventScroll:true});
    }
    schedule();
  });
  colors.forEach((b,i)=> b.onclick=()=>{
    if(travel) return;
    manual=i;
    if(simple.matches) {previousT=-1;render(0);return}
    const to=[.366,.441,.509][i];
    travel={from:pose,to,duration:420,elapsed:0,pair:0,previous:0};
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
  function render(t) {
    const still = simple.matches;
    if (previousT===t) return;
    previousT=t;
    const exitHero = still?0:ease(t,0,.105);
    const enter = still?1:ease(t,.014,.134);
    const exit = still?0:ease(t,.196,.329);
    const swap = still?0:ease(t,.248,.322);
    const zoom = still?0:ease(t,.518,.611);
    const rubber = still?0:ease(t,.566,.586);
    const wheelT = still ? .37 : t<=.655 ? .37*map(t,.566,.655) : .37+.455*map(t,.655,.746);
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

    show(tire,still?1:rubber,false);
    if(still || rubber>0) {
      film.pose(wheelT);
      const reveal=still?1:ease(t,.722,.746);
      word.style.opacity=reveal;
      word.style.transform='translate3d(0,'+((1-reveal)*5)+'svh,0)';
    }
  }

  function tick(time) {
    frame=0;
    if(resized) {
      const previousRange=range;
      range=Math.max(1,journey.offsetHeight-stage.offsetHeight);
      if(!simple.matches && previousRange>1 && range!==previousRange &&
         Math.abs(scrollY-Math.round(current*previousRange/last))<2) {
        scrollTo({top:stopY(current),behavior:'instant'});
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
    const index=Math.round(clamp(y/range)*last);
    if(simple.matches) {
      travel=null;
      destination=0;
      stage.removeAttribute('data-moving');
      film.stop();
      if(previousT!==0)finance.resume();
      render(0);
    } else if(!travel || y>range+2 || Math.abs(y-stopY(current))>range/last*.75) {
      if(current!==index || previousT<0 || travel) {
        finish(index);
      }
    } else {
      const job=travel;
      // Use animation time (not integer scrollY). Never jump across several
      // poses after a slow frame, initial decode or a background tab.
      const previousElapsed=job.elapsed;
      job.elapsed+=job.previous ? Math.min(96,time-job.previous) : 0;
      job.previous=time;
      if(job.started) {
        const offset=job.pair===3 && !job.reverse ? job.duration*.385 : 0;
        job.elapsed=Math.max(previousElapsed,offset+film.sync(job.elapsed-offset));
      }
      const phase=clamp(job.elapsed/job.duration);
      const progress=.5-.5*Math.cos(Math.PI*phase);
      pose=job.from+(job.to-job.from)*progress;
      if(job.pair===3) {
        const forward=job.reverse ? 1-phase : phase;
        const cut=.385;
        const start=job.reverse?job.to:job.from;
        pose=forward<cut ? start+(.566-start)*ease(forward,0,cut) :
          .566+.089*map(forward,cut,1);
        if(!job.started && (job.reverse || forward>=cut)){
          job.started=true;
          film.play(job.reverse?'reveal-back':'reveal');
        }
      } else if(job.pair===4 && !job.started) {
        job.started=true;
        film.play(job.reverse?'detail-back':'detail');
      }
      render(pose);
      if(phase===1){
        if(job.pair===0) travel=null;
        else finish(current,true);
        if(destination!==current) move(current+Math.sign(destination-current));
      }
    }
    window.finale.render(y,time);
    if(travel)schedule();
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
    if(travel)travel.previous=0;
    schedule();
  });
  simple.addEventListener('change',resize);
  document.fonts.ready.then(resize);
  tick(performance.now());
  if(location.hash==='#featured' && !simple.matches) {destination=1;move(1)}
}
