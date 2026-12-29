// Fixed product photography with separate animated atmospheres.
// Only visible layers have a running clock. Scroll never resets a particle.
(() => {
  const box=document.querySelector('.audio .soundscape');
  const card=document.querySelector('.headphones .soundscape');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const plates=[...box.children];
  card.append(...plates.map(node=>node.cloneNode(true)));
  const previews=[...card.children];
  const tau=Math.PI*2;
  const wrap=x=>x-Math.floor(x);

  // Small reusable sprites avoid per-particle gradients, filters and blurs.
  function sprite(kind) {
    const canvas=document.createElement('canvas');
    canvas.width=canvas.height=64;
    const c=canvas.getContext('2d');
    const g=c.createRadialGradient(32,32,0,32,32,32);
    const stops=[
      [[0,'#fff'],[.41,'#fff'],[.65,'#ffffff99'],[1,'#638aba00']],
      [[0,'#fff0'],[.53,'#79daff10'],[.74,'#0071ac55'],[.81,'#e1ffffc9'],[.85,'#589edd55'],[1,'#68bdff00']],
      [[0,'#fff'],[.09,'#f8ffff'],[.18,'#cae5ffbd'],[.33,'#79beff4c'],[1,'#458fff00']]
    ];
    for(const [offset,color] of stops[kind]) g.addColorStop(offset,color);
    c.fillStyle=g;
    c.fillRect(0,0,64,64);
    if(kind===1) {
      c.lineCap='round';
      c.strokeStyle='#fff';
      c.lineWidth=4;
      c.beginPath();c.arc(32,32,21,3.8,4.52);c.stroke();
      c.fillStyle='#beffffdc';
      c.beginPath();c.ellipse(42,49,6,2,-.55,0,tau);c.fill();
    }
    return canvas;
  }
  const sprites=[0,1,2].map(sprite);
  function atmosphere(root,plates,mini) {
    const layers=[];
    let w,h,frame=0,last=0,time=0,visible=false;
    const opacity=[0,0,0];

    function layer(kind) {
      const canvas=document.createElement('canvas');
      const ctx=canvas.getContext('2d');
      plates[kind].append(canvas);
      const particles=[];
      const count=Math.floor(Math.max(mini?80:150,Math.min(600,w*h/1800))*[1,.39,1.75][kind]);
      for(let i=0;i<count;i++){
        const depth=Math.random()**2;
        particles.push({x:Math.random(),y:Math.random(),depth,phase:Math.random()*tau});
      }
      return {ctx,particles};
    }
    function rays(c) {
      // Fan out from a light source just above the water surface.
      c.save();
      c.translate(.38*w,-.19*h);
      const fade=c.createLinearGradient(0,.19*h,0,.98*h);
      fade.addColorStop(0,'#edffffbd');
      fade.addColorStop(1,'#85efff00');
      c.fillStyle=fade;
      for(let i=0;i<42;i++){
        const slope=(i/41-.5)*3.1+.043*Math.sin(i+time*.27);
        c.globalAlpha=.026+.085*(.5+.5*Math.sin(i*84+time*.71));
        c.beginPath();
        c.moveTo(0,0);
        c.lineTo(slope*w,h);
        c.lineTo((slope+.01+.09*Math.sin(i*91)**2)*w,h);
        c.fill();
      }
      c.restore();
    }
    function draw(kind) {
      const {ctx:c,particles}=layers[kind] ||= layer(kind);
      const dpr=Math.min(devicePixelRatio,1.75,Math.sqrt(1500000/(w*h)));
      const width=Math.round(w*dpr),height=Math.round(h*dpr);
      if(c.canvas.width!==width || c.canvas.height!==height) {
        c.canvas.width=width;c.canvas.height=height;
        c.setTransform(width/w,0,0,height/h,0,0);
      }
      c.clearRect(0,0,w,h);
      if(kind===1) rays(c);
      c.fillStyle='#fff';
      const size=mini?.66:Math.min(1.25,Math.max(.78,w/1050));
      for(const {x,y,depth:d,phase:p} of particles) {
        let px,py,r;
        if(kind===0) {
          px=wrap(x+((10+23*d)*time+Math.sin(time*.85+p)*(9+21*d))/w)*(w+36)-18;
          py=wrap(y+time*(26+85*d)/h)*(h+36)-18;
          r=size*(1.6+3*d+9*d**9);
          c.globalAlpha=.58+.35*Math.sin(p+time*.8)**2-.48*d**8;
        } else if(kind===1) {
          px=x*w+Math.sin(p+time*.92)*(3+12*d);
          py=wrap(y-time*(16+59*d)/h)*(h+36)-18;
          r=size*(1.5+3*d+10*d**5);
          c.globalAlpha=.36+.44*d;
        } else {
          px=wrap(x+time*(1+3*d)/w)*w;
          py=y*h;
          r=size*(1.4+3*d+10*d**16);
          c.globalAlpha=(.46+.47*d)*(.76+.24*Math.sin(time*(.8+d)+p));
          if(d>.974) {
            c.fillRect(px-.45,py-r*.64,.9,r*1.28);
            c.fillRect(px-r*.52,py-.4,r*1.04,.8);
          }
        }
        c.drawImage(sprites[kind],px-r,py-r,2*r,2*r);
      }
      c.globalAlpha=1;
    }
    function animate(now) {
      frame=0;
      if(!visible || document.hidden || !w || !h) return;
      const still=reduced.matches;
      const interval=window.lightMode || mini ? 40 : 1000/60;
      if(!last || now-last>=interval-1 || still) {
        if(last && !still) time+=Math.min(.075,(now-last)/1000);
        last=now;
        opacity.forEach((value,i)=>{if(value>0)draw(i)});
      }
      if(!still) frame=requestAnimationFrame(animate);
    }
    function refresh(){
      if(visible && !frame && !document.hidden) frame=requestAnimationFrame(animate);
    }
    function resize(){
      w=root.clientWidth;h=root.clientHeight;
      if(!w || !h) return;
      const portrait=w/h<=.9;
      const ratio=mini?Math.min(w/922,h/1140):portrait?Math.min(w/870,h/1610):Math.min(w/1490,h/923);
      const x=w*(mini?.58:portrait?.5:.716)-1164*ratio;
      const y=h*(!mini&&portrait?.263:.455)-418*ratio;
      for(const plate of plates) {
        Object.assign(plate.querySelector('img').style,{
          width:1672*ratio+'px',height:941*ratio+'px',left:x+'px',top:y+'px'
        });
      }
      refresh();
    }
    function update(hue){
      // Composite each new finish over the previous opaque one.
      const values=[hue<1?1:0,hue<2?Math.min(1,hue):0,Math.max(0,hue-1)];
      values.forEach((v,i)=>{
        if(v!==opacity[i]) {
          opacity[i]=v;
          plates[i].style.opacity=v;
        }
      });
      refresh();
    }
    function show(value){
      if(value===visible) return;
      visible=value;
      last=0;
      if(value) refresh();
      else {cancelAnimationFrame(frame);frame=0}
    }
    reduced.addEventListener('change',refresh);
    document.addEventListener('visibilitychange',refresh);
    return {resize,update,show};
  }
  const main=atmosphere(box,plates,false);
  const demo=atmosphere(card,previews,true);
  new ResizeObserver(demo.resize).observe(card);
  new IntersectionObserver(([entry])=>demo.show(entry.isIntersecting)).observe(card);
  const observer=new IntersectionObserver(([entry])=>main.show(entry.isIntersecting));
  function mode(){
    observer.disconnect();
    if(reduced.matches) observer.observe(box);
  }
  reduced.addEventListener('change',mode);
  mode();
  window.soniqScene={
    resize:main.resize,
    pause:()=>main.show(false),
    render(hue,zoom){
      if(!reduced.matches) main.show(true);
      main.update(hue);
      box.parentElement.style.color=hue>.7?'white':'#0a111c';
      box.style.opacity=1-zoom;
    },
    preview(i){
      demo.update(i);
      card.setAttribute('aria-label',['Белые','Синие','Чёрные'][i]+' наушники');
    }
  };
})();
