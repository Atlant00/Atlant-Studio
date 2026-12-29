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
  function ease(t,a,b){
    const u=Math.max(0,Math.min(1,(t-a)/(b-a)));
    return u*u*(3-2*u);
  }

  // Small reusable sprites avoid per-particle gradients, filters and blurs.
  function sprite(kind) {
    const canvas=document.createElement('canvas');
    canvas.width=canvas.height=64;
    const c=canvas.getContext('2d');
    const g=c.createRadialGradient(32,32,0,32,32,32);
    const stops=[
      [[0,'#fff'],[.41,'#fff'],[.65,'#ffffff99'],[1,'#638aba00']],
      [[0,'#fff0'],[.53,'#79daff10'],[.74,'#0071ac55'],[.81,'#e1ffffc9'],[.85,'#589edd55'],[1,'#68bdff00']],
      [[0,'#fff'],[.28,'#f5faff'],[.6,'#c7ddff70'],[1,'#abcfff00']]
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
  // Beyond the photo's resolution the weave is drawn at display resolution.
  // Two perpendicular sets of twisted strands alternate over and under.
  function acousticMesh(){
    const tile=document.createElement('canvas');
    const pitch=48;
    tile.width=tile.height=8*pitch;
    const c=tile.getContext('2d');
    const cloth=c.createImageData(tile.width,tile.height);
    for(let y=0;y<tile.height;y++) for(let x=0;x<tile.width;x++){
      const u=x/pitch+.019*Math.sin(y*tau/(4*pitch));
      const v=y/pitch+.018*Math.sin(x*tau/(2*pitch));
      const i=Math.round(u),j=Math.round(v);
      const a=u-i,b=v-j;
      const over=(i+j)%2;
      const strand=(s,t,k)=>{
        const across=s*3.35+.034*Math.sin(t*5+k);
        if(Math.abs(across)>=1) return 0;
        const arc=Math.sqrt(1-across*across);
        const twist=across*29+t*17+k;
        const fiber=.82+.13*Math.cos(twist)+.05*Math.sin(twist*2.7);
        const shine=Math.pow(Math.max(0,arc*.89-across*.46),8);
        return (8+arc*16+shine*21)*fiber;
      };
      const warp=strand(a,b,i),weft=strand(b,a,j);
      const top=over?warp:weft,under=over?weft:warp;
      const h=over?b:a;
      const l=top?top*(.82+.18*Math.cos(h*Math.PI)):under*(.24+.48*Math.abs(h));
      const q=4*(y*tile.width+x);
      const value=3+l*(.73+.43*Math.random());
      cloth.data[q]=value*.88;
      cloth.data[q+1]=value*.95;
      cloth.data[q+2]=value+2;
      cloth.data[q+3]=255;
    }
    c.putImageData(cloth,0,0);
    // Rasterise the weave once per size. The compositor can zoom the
    // same texture on every scroll frame while the vignette stays still.
    const mesh=document.createElement('div');
    mesh.className='acoustic-mesh';
    mesh.setAttribute('aria-hidden','true');
    const canvas=document.createElement('canvas');
    mesh.append(canvas);
    box.after(mesh);
    const ctx=canvas.getContext('2d',{alpha:false});
    const pattern=ctx.createPattern(tile,'repeat');
    let width=0,height=0;
    return (w,h,progress)=>{
      mesh.style.opacity=ease(progress,.66,.91);
      if(progress<=.66 || !w || !h) return;
      const density=Math.min(Math.max(1.5,devicePixelRatio),2,Math.sqrt(2300000/(w*h)));
      const nextWidth=Math.round(w*density),nextHeight=Math.round(h*density);
      if(width!==nextWidth || height!==nextHeight) {
        canvas.width=width=nextWidth;
        canvas.height=height=nextHeight;
        const unit=Math.min(width,height)/pitch*.032;
        ctx.setTransform(unit,0,0,unit,width*.5,height*.5);
        ctx.rotate(-.53);
        ctx.scale(1,.79);
        ctx.fillStyle=pattern;
        const span=(width+height)/unit;
        ctx.fillRect(-span,-span,2*span,2*span);
      }
      canvas.style.transform='scale('+Math.exp(3.55*(progress-.66))+')';
    };
  }
  let macro;
  // Prepare the small weave tile off the scrolling path where supported.
  if(!reduced.matches) window.requestIdleCallback?.(()=>{
    if(!macro) macro=acousticMesh();
  });
  function atmosphere(root,plates,mini) {
    const layers=[];
    let w,h,frame=0,last=0,time=0,visible=false,previousZoom,previousHue;
    const opacity=[0,0,0];
    const blue=plates[1].querySelector('.product-shot');
    let earX,earY,ratio,x0,y0,lightWidth,night=0,lastSun=-Infinity;
    // Keep the source behind and above the left end of the headband.
    // Rays, highlights and the projected shadow all track this same point.
    function illuminate(c) {
      const sunX=w*(.27+.078*Math.sin(time*.56)-.11*night);
      const sunY=-h*.14;
      // The stone and headphones move much less than the bubbles.
      // Reuse the last lighting pass during fast colour changes.
      if(time-lastSun >= 1/15) {
        window.soniqLight(blue,(sunX-x0)/ratio,(sunY-y0)/ratio,lightWidth);
        lastSun=time;
      }
      c.save();
      c.translate(sunX,sunY);
      const halo=c.createRadialGradient(0,0,0,0,0,h*.53);
      halo.addColorStop(0,'#edffffcd');
      halo.addColorStop(1,'#8eeeff00');
      c.fillStyle=halo;
      c.fillRect(-sunX,-sunY,w,h);
      rays(c);
      c.restore();
    }

    function layer(kind) {
      const canvas=document.createElement('canvas');
      const ctx=canvas.getContext('2d');
      plates[kind].append(canvas);
      const particles=[];
      const count=Math.floor(Math.max(mini?80:150,Math.min(600,w*h/1800))*[1,.39,1.75][kind]);
      for(let i=0;i<count;i++){
        const depth=Math.random()**2;
        const radius=kind===0 ? 1.6+3*depth+9*depth**9
          : kind===1 ? 1.5+3*depth+10*depth**5 : .68+1.06*depth;
        const alpha=kind===0 ? .58-.48*depth**8 : kind===1 ? .36+.44*depth : .44+.53*depth;
        particles.push({x:Math.random(),y:Math.random(),depth,phase:Math.random()*tau,radius,alpha});
      }
      return {ctx,particles};
    }
    function rays(c) {
      // Fan out from a light source just above the water surface.
      const fade=c.createLinearGradient(0,.19*h,0,.98*h);
      fade.addColorStop(0,'#edffffbd');
      fade.addColorStop(1,'#85efff00');
      c.fillStyle=fade;
      for(let i=0;i<42;i++){
        const slope=(i/41-.5)*3.1+.043*Math.sin(i+time*.27);
        c.globalAlpha=.019+.057*(.5+.5*Math.sin(i*84+time*.71));
        c.beginPath();
        c.moveTo(0,0);
        c.lineTo(slope*w,h);
        c.lineTo((slope+.01+.09*Math.sin(i*91)**2)*w,h);
        c.fill();
      }
    }
    function draw(kind) {
      if(kind===1 && night===1) return;
      const {ctx:c,particles}=layers[kind] ||= layer(kind);
      // Diffuse rays and particles do not need the photo's resolution.
      const dpr=Math.min(devicePixelRatio,1.5,Math.sqrt((kind===1?520000:1000000)/(w*h)));
      const width=Math.round(w*dpr),height=Math.round(h*dpr);
      if(c.canvas.width!==width || c.canvas.height!==height) {
        c.canvas.width=width;c.canvas.height=height;
        c.setTransform(width/w,0,0,height/h,0,0);
      }
      c.clearRect(0,0,w,h);
      if(kind===1) illuminate(c);
      c.fillStyle='#fff';
      const size=mini?.66:Math.min(1.25,Math.max(.78,w/1050));
      for(const {x,y,depth:d,phase:p,radius,alpha} of particles) {
        let px,py,r;
        if(kind===0) {
          px=wrap(x+((10+23*d)*time+Math.sin(time*.85+p)*(9+21*d))/w)*(w+36)-18;
          py=wrap(y+time*(26+85*d)/h)*(h+36)-18;
          r=size*radius;
          c.globalAlpha=alpha+.35*Math.sin(p+time*.8)**2;
        } else if(kind===1) {
          px=x*w+Math.sin(p+time*.92)*(3+12*d);
          py=wrap(y-time*(16+59*d)/h)*(h+36)-18;
          r=size*radius;
          c.globalAlpha=alpha;
        } else {
          px=wrap(x+time*(.24+.52*d)/w)*w;
          py=y*h;
          r=(mini?.83:1)*radius;
          c.globalAlpha=alpha*(.8+.2*Math.sin(time*(.8+d)+p));
        }
        c.drawImage(sprites[kind],px-r,py-r,2*r,2*r);
      }
      c.globalAlpha=1;
    }
    function animate(now) {
      frame=0;
      if(!visible || document.hidden || !w || !h) return;
      const still=reduced.matches;
      // Keep scroll transforms at display rate. During a blend there
      // are two moving backgrounds, each with its own full-size canvas.
      const blending=opacity.some(value=>value>0 && value<1);
      const interval=window.lightMode || mini ? 40 : (blending || opacity[2]===1 ? 1000/30 : 1000/60);
      if(!last || now-last>=interval-1 || still) {
        if(last && !still) time+=Math.min(.075,(now-last)/1000);
        last=now;
        // While dissolving, let the more visible layer carry the motion.
        // Draw the other once as well so its first frame is never blank.
        const dominant=opacity[2]>=.5 ? 2 : opacity[1]>=.5 ? 1 : 0;
        opacity.forEach((value,i)=>{
          if(value>0 && (i===dominant || !layers[i] || still)) draw(i);
        });
      }
      if(!still) frame=requestAnimationFrame(animate);
    }
    function refresh(){
      if(visible && !frame && !document.hidden) frame=requestAnimationFrame(animate);
    }
    function resize(){
      w=root.clientWidth;h=root.clientHeight;
      previousZoom=undefined;
      lastSun=-Infinity;
      if(!w || !h) return;
      const portrait=w/h<=.9;
      ratio=mini?Math.min(w/922,h/1140):portrait?Math.min(w/870,h/1610):Math.min(w/1490,h/923);
      x0=w*(mini?.58:portrait?.5:.716)-1164*ratio;
      y0=h*(!mini&&portrait?.263:.455)-418*ratio;
      earX=x0+985*ratio;
      earY=y0+565*ratio;
      lightWidth=Math.min(1280,Math.round(1672*ratio*Math.min(devicePixelRatio,1.5)));
      root.style.setProperty('--ear-x',earX+'px');
      root.style.setProperty('--ear-y',earY+'px');
      for(const plate of plates) {
        Object.assign(plate.firstElementChild.style,{
          width:1672*ratio+'px',height:941*ratio+'px',left:x0+'px',top:y0+'px'
        });
      }
      refresh();
    }
    function dive(zoom){
      if(zoom===previousZoom) return;
      previousZoom=zoom;
      // Aim at the acoustic mesh inside the rear cushion. Exponential lens
      // travel keeps the rate of apparent growth even across screen sizes.
      const centre=ease(zoom,0,.64);
      const scale=Math.exp(Math.min(.88,zoom)*Math.log(Math.min(16,Math.max(12,w/(115*ratio)))));
      if(zoom>.36 && !macro) macro=acousticMesh();
      if(macro) macro(w,h,zoom);
      // Once the opaque weave covers the shot, skip compositing the
      // heavily magnified product layers underneath it.
      root.style.visibility=zoom>=.91 ? 'hidden' : '';
      root.style.transformOrigin=earX+'px '+earY+'px';
      root.style.transform=zoom?'translate3d('+((w/2-earX)*centre)+'px,'+
        ((h/2-earY)*centre)+'px,0) scale('+scale+')':'';
      root.style.setProperty('--dive',ease(zoom,.26,.88));
    }
    function update(hue){
      if(hue===previousHue) return;
      previousHue=hue;
      night=ease(hue,1,1.94);
      plates[1].style.setProperty('--daylight',1-night);
      // The product and the stars crossfade over a progressively darker sea.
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
      if(value) {lastSun=-Infinity;refresh()}
      else {cancelAnimationFrame(frame);frame=0}
    }
    reduced.addEventListener('change',refresh);
    document.addEventListener('visibilitychange',refresh);
    return {resize,update,show,dive};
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
  let previewFrame=0,previewHue=0;
  window.soniqScene={
    resize:main.resize,
    pause:()=>main.show(false),
    render(hue,zoom){
      if(!reduced.matches) main.show(zoom<.3);
      main.update(hue);
      box.parentElement.style.color=hue>.7?'white':'#0a111c';
      main.dive(zoom);
    },
    preview(i){
      cancelAnimationFrame(previewFrame);
      const from=previewHue,start=performance.now();
      function transition(now){
        const progress=reduced.matches || from===i?1:ease(now-start,0,740);
        previewHue=from+(i-from)*progress;
        demo.update(previewHue);
        if(progress<1) previewFrame=requestAnimationFrame(transition);
      }
      transition(start);
      card.setAttribute('aria-label',['Белые','Синие','Чёрные'][i]+' наушники');
    }
  };
})();
