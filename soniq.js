// Registered finish photographs share one composited camera transform.
// No texture uploads or canvas resizes are needed during the transition.
(() => {
  const box=document.querySelector('.soundscape');
  const plates=[...box.querySelectorAll('.finish')];
  let width, height, portrait;
  function resize() {
    const w=box.clientWidth, h=box.clientHeight;
    if (!w || !h || (w===width && h===height)) return;
    width=w;
    height=h;
    portrait=w/h<=.9;
    const ratio=portrait ? Math.min(w/870,h/1610) : Math.min(w/1490,h/923);
    const x=w*(portrait?.5:.716)-1164*ratio;
    const y=h*(portrait?.263:.455)-418*ratio;
    for(const plate of plates) {
      const image=plate.firstElementChild;
      image.style.width=1672*ratio+'px';
      image.style.height=941*ratio+'px';
      image.style.left=x+'px';
      image.style.top=y+'px';
    }
    box.style.transformOrigin=(x+865*ratio)+'px '+(y+585*ratio)+'px';
  }
  function render(hue,zoom,arrival,glide) {
    const wave=Math.sin(glide*2*Math.PI);
    const x=((portrait?0:-.16)*(1-arrival)+wave*.015)*(1-zoom);
    const y=((1-arrival)*.08-wave*.019)*(1-zoom);
    const mag=(.93+.07*arrival)*(1+zoom*2.7);
    box.style.transform='translate3d('+x*100+'%,'+y*100+'%,0) rotate('+(-12*(1-arrival)-2.9*wave-13*zoom)+'deg) scale('+mag+')';
    box.parentElement.style.color=hue>(portrait?.68:1.28)?'white':'#0a111c';
    // A fully opaque finish covers the previous plate including its mask.
    plates[0].style.opacity=hue<1?1:0;
    plates[1].style.opacity=hue<2?Math.min(hue,1):0;
    plates[2].style.opacity=Math.max(hue-1,0);
  }
  window.soniqScene={render,resize};
})();
