// Decode short camera moves independently of wheel and touch event rates.
// A frame from the same model remains underneath during buffering and at rest.
(() => {
  const box = document.querySelector('.wheel-film');
  const macro = box.querySelector('.tread-still');
  const full = box.querySelector('.wheel-still');
  const phone = matchMedia('(max-aspect-ratio:9/10)');
  const reduced = matchMedia('(prefers-reduced-motion:reduce)');
  const cache = new Map();
  let active, poster = 3;

  function prepare(name) {
    if (window.lightMode || reduced.matches) return;
    if (cache.has(name)) return cache.get(name);
    const video = document.createElement('video');
    if (!video.canPlayType('video/mp4')) return;
    video.playsInline = true;
    video.defaultMuted = video.muted = true;
    video.preload = 'auto';
    video.disablePictureInPicture = true;
    const [shot, back] = name.split('-');
    const format = 'desktop';
    const hdr = matchMedia('(dynamic-range: high)').matches && video.canPlayType('video/mp4; codecs="hvc1.2.4.L123.B0"');
    video.src = 'assets/'+shot+'-'+format+(back ? '-back' : '')+(hdr?'-hdr':'')+'.mp4';
    video.onplaying = () => {
      if (active===video) video.classList.add('playing');
    };
    video.onerror = () => {if (active===video) stop()};
    video.onended = () => {if (active===video) stop()};
    cache.set(name,video);
    video.load();
    return video;
  }
  function stop() {
    if (!active) return;
    const video=active;
    active=null;
    video.pause();
    video.classList.remove('playing');
    video.remove();
  }
  function play(name) {
    stop();
    const video=prepare(name);
    if (!video || video.error) return;
    active=video;
    if (video.currentTime) video.currentTime=0;
    box.append(video);
    video.play().catch(()=>{if(active===video)stop()});
  }
  function pose(t) {
    const mix=Math.min(1,Math.max(0,(t-.51)/.28));
    macro.style.opacity=mix;
    // In low-power mode or while a clip buffers, interpolate the two stills.
    if (!active || active.paused || !active.classList.contains('playing')) {
      const zoom=Math.max(0,1-t/.31);
      full.style.transform='scale('+(1+zoom*zoom*3+mix*.72)+')';
      macro.style.transform='scale('+(1+(1-mix)*.35)+')';
    } else {
      full.style.transform=macro.style.transform='none';
    }
  }
  function rest(index) {
    poster=index;
    stop();
    pose(index===4?.825:.37);
    if(index===1 && scrollY>0) prepare('reveal');
    if(index===2) {prepare('reveal');prepare('detail')}
    if(index===3) {prepare('detail');prepare('reveal-back')}
    if(index===4 && box.getBoundingClientRect().bottom>=0) prepare('detail-back');
  }
  phone.addEventListener('change',()=>{
    stop();
    for(const video of cache.values()){
      video.removeAttribute('src');
      video.load();
    }
    cache.clear();
    rest(poster);
  });
  window.wheelFilm={prepare,play,pose,rest,stop};
})();
