// Every move has a forward and a reverse encode. No scroll-time video seeks.
(() => {
  const box = document.querySelector('.wheel-film');
  const macro = box.querySelector('.tread-still');
  const full = box.querySelector('.wheel-still');
  const phone = matchMedia('(max-aspect-ratio:9/10)');
  const reduced = matchMedia('(prefers-reduced-motion:reduce)');
  const high = matchMedia('(dynamic-range:high)');
  const cache = new Map();
  let active, poster = 0, rejectHDR = false, startedAt = 0;

  function prepare(name) {
    if (window.lightMode || reduced.matches) return;
    if (cache.has(name)) return cache.get(name);
    const video = document.createElement('video');
    if (!video.canPlayType('video/mp4')) return;
    video.playsInline = true;
    video.defaultMuted = video.muted = true;
    video.preload = 'auto';
    video.disablePictureInPicture = true;
    video.setAttribute('aria-hidden','true');
    const [shot, back] = name.split('-');
    const format = phone.matches ? 'phone' : 'desktop';
    const hdr = high.matches && !rejectHDR && video.canPlayType('video/mp4; codecs="hvc1.2.4.L123.B0"');
    const file = 'assets/'+shot+'-'+format+(back ? '-back' : '')+(hdr?'-hdr':'')+'.mp4';
    const controller = new AbortController();
    const item = {video, controller};
    video.dataset.hdr = hdr ? 'true' : 'false';
    cache.set(name, item);
    // Buffer the whole short clip before using it. A slow connection cannot
    // interrupt a move or suddenly replace it with a much earlier frame.
    function failed() {
      if (cache.get(name)!==item) return;
      if (active===video) stop();
      dispose(item);
      cache.delete(name);
      if (hdr) {
        rejectHDR = true;
        prepare(name);
      }
    }
    video.onerror = failed;
    video.onplaying = () => {
      if (active!==video) return;
      if (performance.now()-startedAt > 180 && video.currentTime < .05) return stop();
      video.classList.add('playing');
    };
    fetch(file,{signal:controller.signal}).then(response => {
      if (!response.ok) throw Error(response.status);
      return response.blob();
    }).then(blob => {
      if (controller.signal.aborted) return;
      item.url = URL.createObjectURL(blob);
      video.src = item.url;
      video.load();
    }).catch(failed);
    return item;
  }

  function dispose({video,url,controller}) {
    controller.abort();
    video.onerror = null;
    video.removeAttribute('src');
    video.load();
    if (url) URL.revokeObjectURL(url);
  }
  function stop() {
    window.wheelLights?.hide();
    if (!active) return;
    const video = active;
    active = null;
    video.pause();
    video.classList.remove('playing');
    video.remove();
    if (video.readyState && video.currentTime) video.currentTime = 0;
  }
  function play(name) {
    stop();
    const item = prepare(name);
    if (!item?.url || item.video.error) return;
    const {video} = item;
    active = video;
    startedAt = performance.now();
    box.append(video);
    video.play().catch(()=>{if(active===video)stop()});
  }
  function pose(t) {
    const mix = Math.min(1,Math.max(0,(t-.51)/.28));
    macro.style.opacity = mix;
    if (!active || !active.classList.contains('playing')) {
      const zoom = Math.max(0,1-t/.31);
      full.style.transform = 'scale('+(1+zoom*zoom*3+mix*.72)+')';
      macro.style.transform = 'scale('+(1+(1-mix)*.35)+')';
    } else {
      full.style.transform = macro.style.transform = 'none';
    }
  }
  function rest(index, completed=false) {
    poster = index;
    // Keep the last decoded frame, including its HDR highlights, while parked.
    if (!completed || index<3 || !active?.ended || active.dataset.hdr!=='true') stop();
    if (index===3) window.wheelLights?.show();
    pose(index===4 ? .825 : .37);
    if (index===1 || index===2) prepare('reveal');
    if (index===2 || index===3) prepare('detail');
    if (index===3) prepare('reveal-back');
    if (index===4 && box.getBoundingClientRect().bottom>=0) prepare('detail-back');
  }
  function reset() {
    stop();
    for (const item of cache.values()) dispose(item);
    cache.clear();
    rejectHDR = false;
    rest(poster);
  }
  for(const query of [phone, high, reduced]) query.addEventListener('change',reset);
  document.addEventListener('visibilitychange',()=>{
    if (!active || active.ended) return;
    if (document.hidden) active.pause();
    else {
      startedAt = performance.now();
      active.play().catch(stop);
    }
  });
  // A slow decoder gets a short grace period. Use the matching stills
  // if it stalls, instead of holding the visitor on a frozen video.
  function sync(elapsed) {
    if (!active || active.ended) return elapsed;
    const played=active.currentTime*1000;
    if (performance.now()-startedAt > played+260) {
      stop();
      return elapsed;
    }
    return Math.min(elapsed,played+32);
  }
  window.wheelFilm = {prepare,play,pose,rest,stop,sync};
})();
