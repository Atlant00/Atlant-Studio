// The three original product photographs are registered to the same pixel grid.
// The camera aims at the leather seam (865,585) before the rubber takes over.
(() => {
  const box = document.querySelector('.soundscape');
  if (!box) return;
  const canvas = box.querySelector('canvas');
  const plates = [...box.querySelectorAll('.finish')];
  const images = plates.map(plate => plate.querySelector('img'));

  // Project once at the vertices. Only colour blending and microtexture vary
  // per fragment. Clamp the outer edge so ultrawide screens never get a twin.
  const vertex = `#version 300 es
    uniform vec2 size;
    uniform float zoom, arrival, glide;
    out vec2 uv, screen;
    void main() {
      vec2 xy=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
      gl_Position=vec4(xy*2.-1.,0.,1.);
      screen=vec2(xy.x,1.-xy.y);
      bool phone=size.x/size.y<=.9;
      float scale=phone?min(size.x/870.,size.y/1610.):min(size.x/1490.,size.y/923.);
      vec2 center=phone?vec2(.5,.263):vec2(.716,.455);
      vec2 cup=vec2(865.,585.);
      vec2 base=vec2(1164.,418.);
      vec2 anchor=mix(center*size+(cup-base)*scale,.5*size,smoothstep(0.,.75,zoom));
      float wave=sin(glide*6.283);
      anchor+=size*vec2((phone?0.:-.216)*(1.-arrival)+wave*.017,(1.-arrival)*.13-.016*wave)*(1.-zoom);
      float a=zoom*.26+.32*(1.-arrival)+.052*wave;
      vec2 q=mat2(cos(a),sin(a),-sin(a),cos(a))*(screen*size-anchor);
      float mag=exp(zoom*log(19.))*(.84+.16*arrival);
      uv=(cup+q/(scale*mag))/vec2(1672.,941.);
    }`;
  const fragment = `#version 300 es
    precision highp float;
    uniform sampler2D ice,blue,obsidian;
    uniform vec2 size;
    uniform float finish,zoom,arrival;
    in vec2 uv,screen;
    out vec4 pixel;
    vec3 graphite(vec3 source) {
      float luma=dot(source,vec3(.2126,.7152,.0722));
      float amber=smoothstep(.04,.4,source.r-source.b);
      return mix(vec3(luma)*vec3(.93,.975,1.04),source,.10)*(1.-.56*amber);
    }
    void main() {
      vec2 tex=vec2(clamp(uv.x,0.,1.),clamp(uv.y,.002,.996));
      // Avoid stretching the top row of pixels into vertical streaks on tall screens.
      tex.x=mix(.69,tex.x,smoothstep(-.095,.0,uv.y));
      vec3 color;
      if(finish<=0.) color=texture(ice,tex).rgb;
      else if(finish<1.) color=mix(texture(ice,tex).rgb,texture(blue,tex).rgb,finish);
      else if(finish==1.) color=texture(blue,tex).rgb;
      else if(finish<2.) color=mix(texture(blue,tex).rgb,graphite(texture(obsidian,tex).rgb),finish-1.);
      else color=graphite(texture(obsidian,tex).rgb);
      vec3 floorColor=mix(mix(vec3(.83,.86,.90),vec3(.026,.12,.245),min(1.,finish)),vec3(.056,.065,.074),max(0.,finish-1.));
      if(size.x/size.y<=.9) color=mix(color,floorColor,smoothstep(.808,1.,uv.y));
      else {
        float side=smoothstep(.948,1.06,uv.x);
        float bottom=smoothstep(.89,1.,uv.y);
        color=mix(color,floorColor,max(side,bottom));
      }
      vec2 point=screen-.5;
      float detail=smoothstep(.42,.99,zoom);
      float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))))-.5;
      // Preserve the grazing light on the left as the leather pulls into focus.
      color*=1.-.22*dot(point,point);
      color*=1.-detail*(.19+.44*point.x);
      color+=grain*(.005+.071*detail);
      pixel=vec4(color,1.);
    }`;

  let gl, program, locations, attempted=false, previous, dirty=true;
  let width=0, height=0, portrait=false, settle=0;
  // WebKit can present the penultimate buffer when a layer stops changing.
  // Repeat only the settled frame, keeping the scroll path at one draw per tick.
  function presentLastFrame() {
    settle=0;
    if (program && !document.hidden && !box.parentElement.inert) {
      gl.drawArrays(gl.TRIANGLES,0,3);
      gl.flush();
    }
  }
  function prepare() {
    if (window.lightMode || attempted || !images.every(img=>img.complete && img.naturalWidth)) return;
    attempted=true;
    try {
      // A transparent drawing buffer leaves the matching photo visible until
      // the GPU presents its first frame, and during context restoration.
      gl=canvas.getContext('webgl2',{alpha:true,antialias:false,depth:false,stencil:false});
      if (!gl) return;
      const pipeline=gl.createProgram();
      for (const [kind,source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]) {
        const shader=gl.createShader(kind);
        gl.shaderSource(shader,source);
        gl.compileShader(shader);
        gl.attachShader(pipeline,shader);
        gl.deleteShader(shader);
      }
      gl.linkProgram(pipeline);
      if (!gl.getProgramParameter(pipeline,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(pipeline));
      gl.useProgram(pipeline);
      locations=['size','finish','zoom','arrival','glide'].map(name=>gl.getUniformLocation(pipeline,name));
      images.forEach((img,i)=>{
        gl.activeTexture(gl.TEXTURE0+i);
        gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
        gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img);
        gl.uniform1i(gl.getUniformLocation(pipeline,['ice','blue','obsidian'][i]),i);
      });
      program=pipeline;
      dirty=true;
      resize();
    } catch (e) {
      console.warn('SONIQ',e);
      program=null;
    }
  }

  function resize() {
    const w=box.clientWidth, h=box.clientHeight;
    if (!w || !h) return;
    if (w!==width || h!==height) {
      width=w; height=h; portrait=w/h<=.9;
      const scale=portrait?Math.min(w/870,h/1610):Math.min(w/1490,h/923);
      const x=w*(portrait ? .5 : .716)-1164*scale;
      const y=h*(portrait ? .263 : .455)-418*scale;
      for (const img of images) {
        img.style.width=1672*scale+'px';
        img.style.height=941*scale+'px';
        img.style.left=x+'px';
        img.style.top=y+'px';
      }
      dirty=true;
    }
    if (!program) return;
    const d=Math.min(devicePixelRatio,2,Math.sqrt((portrait?1250000:2500000)/(w*h)));
    const bw=Math.round(w*d), bh=Math.round(h*d);
    if (canvas.width!==bw || canvas.height!==bh) {
      canvas.width=bw;
      canvas.height=bh;
      dirty=true;
    }
    gl.viewport(0,0,bw,bh);
  }
  function render(hue,zoom,arrival,glide=0) {
    prepare();
    if (!dirty && previous && previous[0]===hue && previous[1]===zoom && previous[2]===arrival && previous[3]===glide) return;
    const inverse=hue>(portrait ? .61 : 1.28);
    box.parentElement.style.color=inverse?'white':'#0a111c';
    if (dirty || previous?.[0]!==hue) {
      plates[1].style.opacity=Math.min(hue,1);
      plates[2].style.opacity=Math.max(hue-1,0);
    }
    previous=[hue,zoom,arrival,glide];
    dirty=false;
    if (program) {
      gl.uniform2f(locations[0],canvas.width,canvas.height);
      gl.uniform1f(locations[1],hue);
      gl.uniform1f(locations[2],zoom);
      gl.uniform1f(locations[4],glide);
      gl.uniform1f(locations[3],arrival);
      gl.drawArrays(gl.TRIANGLES,0,3);
      clearTimeout(settle);
      settle=setTimeout(presentLastFrame,90);
    } else {
      const mag=Math.exp(zoom*2.7)*(.84+.16*arrival);
      for(const plate of plates) plate.style.transform='translateY('+(-2*Math.sin(glide*6.283))+'%) scale('+mag+') rotate('+(-zoom*14-12*(1-arrival))+'deg)';
    }
  }
  for(const image of images) image.addEventListener('load',()=>{
    if(previous){dirty=true;render(...previous)}
  });
  canvas.addEventListener('webglcontextlost',event=>{
    event.preventDefault();
    program=null;
    dirty=true;
    canvas.hidden=true;
    if(previous)render(...previous);
  });
  canvas.addEventListener('webglcontextrestored',()=>{
    attempted=false;
    canvas.hidden=false;
    if(previous)render(...previous);
  });
  window.soniqScene={prepare,render,resize};
})();
