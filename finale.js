(() => {
  const studio = document.querySelector('.studio-intro');
  const footer = document.querySelector('.idea');
  if (!studio || !footer) return;

  const heading = studio.querySelector('h2');
  const caption = studio.querySelector('span');
  const description = studio.querySelector('p');
  const lamp = footer.querySelector('.idea-lamp');
  const warm = lamp.querySelector('.idea-lit');
  const spill = footer.querySelector('.idea-spill');
  const title = footer.querySelector('h2');
  const link = footer.querySelector('[data-discuss]');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const pointer = matchMedia('(hover: hover) and (pointer: fine)');
  const smooth = (v, from, to) => {
    const t = Math.min(1, Math.max(0, (v - from) / (to - from)));
    return t * t * (3 - 2 * t);
  };

  let studioY, lightY, endY, vh, lastIntro, lastLight;
  function resize() {
    vh = window.innerHeight;
    studioY = studio.getBoundingClientRect().top + window.scrollY;
    lightY = footer.getBoundingClientRect().top + window.scrollY;
    // Safari can expose more than 100svh after collapsing its address bar.
    endY = Math.min(lightY, document.documentElement.scrollHeight - vh) - 25;
    lastIntro = lastLight = -1;
  }

  function rise(el, t, distance) {
    el.style.opacity = t;
    el.style.transform = t === 1 ? 'none' : 'translateY(' + ((1 - t) * distance).toFixed(2) + 'px)';
  }

  function render(scrollY) {
    const intro = reduced.matches ? 1 : smooth(scrollY, studioY - vh, studioY - vh * .45);
    if (intro !== lastIntro) {
      lastIntro = intro;
      rise(caption, smooth(intro, 0, .62), 14);
      rise(heading, smooth(intro, .04, .84), 28);
      rise(description, smooth(intro, .21, 1), 22);
    }

    const light = reduced.matches ? 1 : smooth(scrollY, lightY - vh * .78, endY);
    if (light === lastLight) return;
    lastLight = light;
    const power = smooth(light, .09, .85);
    warm.style.opacity = power;
    lamp.style.setProperty('--glow', power * power);
    spill.style.opacity = light;
    spill.style.transform = 'scale(' + (.55 + .45 * light).toFixed(4) + ')';
    rise(title, smooth(light, .37, .88), 65);
    const button = smooth(light, .65, .96);
    rise(link, button, 20);
    link.style.pointerEvents = button > 0 ? 'auto' : 'none';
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
  resize();
  render(window.scrollY);
})();
