// The camera samples three short, independently decodable shots. Keep at most
// one seek in flight per decoder. More scroll events only update the target.
(() => {
  const box=document.querySelector('.wheel-film');
  const full=box.querySelector('.wheel-still');
  const track=box.querySelector('.tread-track');
  const word=track.querySelector('.tread-word');
  const horizon=box.querySelector('.horizon-still');
  const phone=matchMedia('(max-aspect-ratio:7/6)');
  const reduced=matchMedia('(prefers-reduced-motion:reduce)');
  const cache=new Map();
  const lengths={reveal:60, detail:78, roll:80};
  const clamp=x=>Math.max(0,Math.min(1,x));
  const map=(v,a,b)=>clamp((v-a)/(b-a));
  let active, parked=false, lampTimer;
  let lastPose=0, skip=false;

  function update(item) {
    if(!item || active!==item || item.failed) return;
    const {video,frame}=item;
    if(video.readyState<2 || video.seeking) return;
    const distance=Math.abs(video.currentTime*60-frame);
    // Present the first nearby decoded frame even if the user's finger
    // has already advanced. Never wait for scrolling to stop to show motion.
    if(distance<8) video.classList.add('playing');
    if(distance>.55) {
      // Seek just inside the intended frame, including on WebKit timescales.
      video.currentTime=(frame+.12)/60;
    }
  }

  function prepare(name) {
    if(window.lightMode || reduced.matches) return;
    if(cache.has(name)) return cache.get(name);
    const video=document.createElement('video');
    if(!video.canPlayType('video/mp4')) return;
    const format=phone.matches?'phone':'desktop';
    const file='assets/'+name+'-'+format+'.mp4?v=11';
    const controller=new AbortController();
    const item={video,controller,frame:0};
    cache.set(name,item);
    video.dataset.shot=name;
    video.playsInline=true;
    video.defaultMuted=video.muted=true;
    video.preload='auto';
    video.disablePictureInPicture=true;
    video.setAttribute('aria-hidden','true');
    video.onseeked=video.onloadeddata=video.oncanplay=()=>update(item);
    function failed(){
      if(cache.get(name)!==item || item.failed) return;
      item.failed=true;
      const visible=item===active;
      if(visible) select(null);
      dispose(item);
    }
    function retry(){
      clearTimeout(item.timer);
      // Some WebKit versions reject a blob-backed video before metadata
      // is available. Retry once using native HTTP media loading.
      if(item.url && !item.direct) {
        item.direct=true;
        video.src=file;
        video.load();
        return;
      }
      failed();
    }
    video.onerror=retry;
    // Loading the entire short shot makes reverse scrubbing independent of
    // HTTP range support. Keep the posters visible until the first frame.
    fetch(file,{signal:controller.signal}).then(response=>{
      if(!response.ok) throw Error(response.status);
      return response.blob();
    }).then(blob=>{
      if(controller.signal.aborted) return;
      item.url=URL.createObjectURL(blob);
      box.append(video);
      // WebKit can also stall without an error before parsing a local
      // blob. Start the timeout only after the full download has arrived.
      item.timer=setTimeout(()=>{
        if(!video.readyState && !controller.signal.aborted) retry();
      },3000);
      video.src=item.url;
      video.load();
    }).catch(failed);
    return item;
  }

  function select(item, progress=0) {
    const changed=active!==item;
    if(changed) {
      active?.video.classList.remove('playing');
      active=item;
    }
    if(!item || item.failed) return;
    const frame=Math.round(progress*lengths[item.video.dataset.shot]);
    // Decoder events handle pending requests. Repeated samples of the
    // same frame need no further media queries or class mutations.
    if(!changed && frame===item.frame) return;
    item.frame=frame;
    update(item);
  }
  function dispose({video,url,controller,timer}){
    clearTimeout(timer);
    controller.abort();
    video.onerror=video.oncanplay=video.onseeked=video.onloadeddata=null;
    video.removeAttribute('src');
    video.load();
    video.remove();
    if(url) URL.revokeObjectURL(url);
  }
  function lighting(enabled) {
    if(enabled===parked) return;
    parked=enabled;
    clearTimeout(lampTimer);
    // On touchscreens keep the same SDR decoder at rest. Only a pointer
    // can steer the live light, so avoid a video-to-canvas handoff there.
    if(enabled && matchMedia('(hover:hover) and (pointer:fine)').matches) lampTimer=setTimeout(()=>window.wheelLights?.show(),100);
    else window.wheelLights?.hide();
  }
  function render(t,still,navigating) {
    lastPose=t;
    skip=navigating;
    // Hold the decoded SDR frame through the rest, including reverse scroll.
    if(!still && t===.655 && active?.video.classList.contains('playing') && active.video.dataset.shot!=='roll'){
      select(active,active.video.dataset.shot==='reveal'?1:0);
      return;
    }
    if(still || t<=.566 || t===.655) {
      select(null);
      full.style.transform='none';
      track.style.opacity=0;
      horizon.style.opacity=0;
      return;
    }
    const reveal=map(t,.566,.655);
    const detail=map(t,.655,.746);
    const roll=map(t,.746,.846);
    const name=t<.655?'reveal':t<.746?'detail':'roll';
    const progress=name==='reveal'?reveal:name==='detail'?detail:roll;
    const stop=roll>=.9999;
    select(navigating || stop ? null : prepare(name),progress);

    // Low-data mode, a blocked codec or an unfinished download still has a
    // continuous transition. The lettering and rubber share one transform.
    if(active?.video.classList.contains('playing')) return;
    // When the decoder is still preparing its opening macro shot,
    // start on the tread instead of briefly flashing the full wheel.
    const blend=1-map(reveal,.04,.32)+map(detail,.32,.78);
    // Zoom toward the lower tread so the word travels up without
    // exposing the seam of a repeated photograph.
    const dive=map(roll,.32,.99);
    const zoom=1.5*dive*dive*(3-2*dive);
    full.style.transform='scale('+(1+3*(1-reveal)**2+blend*.75)+')';
    track.style.opacity=blend;
    track.style.transform='scale('+(1+(1-blend)*.27+zoom)+')';
    word.style.opacity=map(roll,0,.12)*(1-map(roll,.34,.53));
    word.style.backgroundPosition=(100-100*map(roll,.06,.47))+'% center';
    horizon.style.opacity=map(roll,.77,.97);
  }
  function reset(){
    lighting(false);
    select(null);
    for(const item of cache.values()) dispose(item);
    cache.clear();
    render(lastPose,reduced.matches,skip);
  }
  for(const query of [phone,reduced]) query.addEventListener('change',reset);
  window.wheelFilm={prepare,render,lighting};
})();
