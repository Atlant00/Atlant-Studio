(() => {
  const studio = document.querySelector('.studio-intro');
  const footer = document.querySelector('.idea');
  if (!studio || !footer) return;

  const signature = studio.querySelector('.studio-signature');
  const loop = signature.querySelector('path');
  const heading = studio.querySelector('h2');
  const caption = studio.querySelector('span');
  const description = studio.querySelector('p');
  const lamp = footer.querySelector('.idea-lamp');
  const warm = lamp.querySelector('.idea-lit');
  const coil = lamp.querySelector('.idea-coil');
  const spill = footer.querySelector('.idea-spill');
  const title = footer.querySelector('h2');
  const link = footer.querySelector('[data-discuss]');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const pointer = matchMedia('(hover: hover) and (pointer: fine)');
  const smooth = (v, from, to) => {
    const t = Math.min(1, Math.max(0, (v - from) / (to - from)));
    return t * t * (3 - 2 * t);
  };

  let lightY, startY, endY, vh, lastIntro, lastLight, energy, previous=0, lastArrival;
  function resize() {
    vh = window.innerHeight;
    lightY = footer.getBoundingClientRect().top + window.scrollY;
    const glass = lamp.getBoundingClientRect();
    const filamentY = glass.top + window.scrollY + glass.height * 688 / 960;
    // Wait until the unlit filament is actually on screen. Safari can expose
    // extra height after its toolbar collapses, so use the real scroll limit.
    endY = Math.min(lightY, document.documentElement.scrollHeight - vh) - 4;
    startY = Math.min(filamentY - .86 * vh, endY - .34 * vh);
    lastIntro = lastLight = lastArrival = -1;
  }

  function rise(el, t, distance) {
    el.style.opacity = t;
    el.style.transform = t === 1 ? 'none' : 'translateY(' + ((1 - t) * distance).toFixed(2) + 'px)';
  }

  function render(scrollY, time, intro) {
    if (intro !== lastIntro) {
      lastIntro = intro;
      // Share the camera clock so the mark untraces on reverse scroll.
      signature.style.opacity = smooth(intro, 0, .32);
      signature.style.setProperty('--spread', smooth(intro, .15, .95));
      loop.style.strokeDashoffset = 1-smooth(intro, 0, .86);
      rise(caption, smooth(intro, .06, .62), 14);
      rise(heading, smooth(intro, .04, .84), 28);
      rise(description, smooth(intro, .21, 1), 22);
    }

    const goal = reduced.matches ? 1 : Math.max(0, Math.min(1, (scrollY-startY)/(endY-startY)));
    const dt = Math.max(0,Math.min(50,time-previous));
    previous=time;
    if (reduced.matches || energy===undefined) energy=goal;
    else energy+=(goal-energy)*(1-Math.exp(-dt/70));
    if (Math.abs(goal-energy)<.001) energy=goal;
    const arriving = reduced.matches ? 1 : smooth(scrollY, lightY - vh*.54, endY);
    if (lastLight!==energy) {
      lastLight=energy;
      const heat = smooth(energy, .13, 1);
      coil.style.strokeDashoffset = 1-smooth(energy, 0, .66);
      coil.style.opacity = smooth(energy,0,.24)*(1-heat);
      warm.style.opacity = heat;
      lamp.style.setProperty('--glow', heat*heat);
      spill.style.opacity = heat;
      spill.style.transform = 'scale(' + (.52+.48*heat).toFixed(4) + ')';
    }
    if (lastArrival!==arriving) {
      lastArrival=arriving;
      rise(title, smooth(arriving,0,.65), 35);
      rise(link, smooth(arriving,.15,.87), 15);
    }
    return energy!==goal;
  }

  for (const card of document.querySelectorAll('.service-glass')) {
    // Animate only the highlight and illustration. Text and targets stay put.
    let rect;
    card.addEventListener('pointerenter', () => {
      if (pointer.matches && !reduced.matches) rect = card.getBoundingClientRect();
    });
    card.addEventListener('pointermove', (event) => {
      if (!rect || reduced.matches) return;
      const x = (event.clientX - rect.left) / rect.width - .5;
      const y = (event.clientY - rect.top) / rect.height - .5;
      const style = card.style;
      style.setProperty('--glint-x', (x * 100).toFixed(2) + '%');
      style.setProperty('--glint-y', (y * 100).toFixed(2) + '%');
      style.setProperty('--tilt-x', (-y * 13).toFixed(2) + 'deg');
      style.setProperty('--tilt-y', (x * 16).toFixed(2) + 'deg');
      style.setProperty('--lift-x', (x * 18).toFixed(1) + 'px');
      style.setProperty('--lift-y', (y * 16 - 4).toFixed(1) + 'px');
    });
    card.addEventListener('pointerleave', () => { rect = null; });
  }

  window.finale = { resize, render };
})();

(() => {
  const q = s => document.querySelector(s);
  const canvas = q('#stars');
  const ctx=canvas.getContext('2d');
  function stars() {
    const w=canvas.width=innerWidth*1.5,h=canvas.height=innerHeight*1.5;
    let seed=444;
    const rand=()=>((seed=Math.imul(seed,16807)>>>0)/4294967296);
    ctx.fillStyle='#e2efff';
    for(let i=0;i<w*h/3600;i++){
      const radius=.35+rand()**5*1.6;
      ctx.globalAlpha=.16+rand()*.78;
      ctx.shadowBlur=radius>1.3?7:0;
      ctx.shadowColor='#9cc6ff';
      ctx.beginPath();ctx.arc(w*rand(),h*rand(),radius,0,Math.PI*2);ctx.fill();
    }
  }
  new ResizeObserver(stars).observe(canvas);
})();
