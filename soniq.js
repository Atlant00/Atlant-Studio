// The three plates use exactly the same camera. Sample them at the same UV,
// including the sky and ground, so a change of finish cannot leave a seam.
(() => {
  const box=document.querySelector('.soundscape');
  if(!box) return;
  const canvas=box.querySelector('canvas');
  const plates=[...box.querySelectorAll('.finish')];
  const images=plates.map(x=>x.querySelector('img'));
  const fragment=`#version 300 es
    precision highp float;
    uniform sampler2D ice,blue,obsidian;
    uniform vec2 size;
    uniform float finish,zoom,arrival;
    out vec4 pixel;
    void main() {
      vec2 p=vec2(gl_FragCoord.x,size.y-gl_FragCoord.y);
      bool phone=size.x/size.y<=.9;
      float scale=phone?min(size.x/870.,size.y/1610.):min(size.x/1490.,size.y/923.);
      vec2 center=phone?vec2(.5,.263):vec2(.716,.455);
      vec2 cup=vec2(865.,585.);
      vec2 base=vec2(1164.,418.);
      vec2 anchor=mix(center*size+(cup-base)*scale,.5*size,smoothstep(0.,.75,zoom));
      float a=zoom*.26;
      vec2 q=mat2(cos(a),sin(a),-sin(a),cos(a))*(p-anchor);
      float mag=exp(zoom*log(19.))*(.84+.16*arrival);
      vec2 uv=(cup+q/(scale*mag))/vec2(1672.,941.);
      vec2 tex=vec2(1.-abs(mod(uv.x,2.)-1.),clamp(uv.y,.002,.996));
      vec3 white=texture(ice,tex).rgb;
      vec3 cobalt=texture(blue,tex).rgb;
      vec3 black=texture(obsidian,tex).rgb;
      float luma=dot(black,vec3(.2126,.7152,.0722));
      float amber=smoothstep(.04,.4,black.r-black.b);
      black=mix(vec3(luma)*vec3(.93,.975,1.04),black,.10)*(1.-.56*amber);
      vec3 color=mix(mix(white,cobalt,min(1.,finish)),black,max(0.,finish-1.));
      vec3 floorColor=mix(mix(vec3(.83,.86,.90),vec3(.026,.12,.245),min(1.,finish)),vec3(.056,.065,.074),max(0.,finish-1.));
      if(phone) color=mix(color,floorColor,smoothstep(.808,1.0,uv.y));
      else color=mix(color,floorColor,smoothstep(.88,1.0,uv.y)*smoothstep(.0,.28,size.y/size.x-.57));
      float grain=fract(52.982*fract(dot(p,vec2(.06711,.005837))))-.5;
      float detail=smoothstep(.38,1.,zoom);
      color=mix(color,vec3(luma*.66),detail);
      color+=grain*(.006+.087*detail);
      color*=1.-.22*dot(p/size-.5,p/size-.5);
      pixel=vec4(color,1.);
    }`;
  let gl,program,locations,attempted=false,previous;
  function prepare() {
    if(attempted||!images.every(img=>img.naturalWidth)) return;
    attempted=true;
    try {
      gl=canvas.getContext('webgl2',{alpha:false,antialias:false,depth:false});
      if(!gl) return;
      const pipeline=gl.createProgram();
      for(const [kind,source] of [[gl.VERTEX_SHADER,`#version 300 es
        void main(){gl_Position=vec4(vec2((gl_VertexID<<1)&2,gl_VertexID&2)*2.-1.,0.,1.);}`],[gl.FRAGMENT_SHADER,fragment]]) {
        const shader=gl.createShader(kind);
        gl.shaderSource(shader,source);
        gl.compileShader(shader);
        gl.attachShader(pipeline,shader);
        gl.deleteShader(shader);
      }
      gl.linkProgram(pipeline);
      if(!gl.getProgramParameter(pipeline,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(pipeline));
      gl.useProgram(pipeline);
      locations=['size','finish','zoom','arrival'].map(name=>gl.getUniformLocation(pipeline,name));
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
      resize();
    } catch (e) {console.warn('SONIQ',e);program=null}
  }
  function resize() {
    if(!program) return;
    const w=box.clientWidth,h=box.clientHeight;
    const d=Math.min(devicePixelRatio,2,Math.sqrt(2350000/(w*h)));
    canvas.width=w*d; canvas.height=h*d;
    gl.viewport(0,0,canvas.width,canvas.height);
  }
  function render(hue,zoom,arrival) {
    previous=[hue,zoom,arrival];
    prepare();
    const inverse=hue>1.3 || (hue>.61 && box.clientWidth/box.clientHeight<=.9);
    box.parentElement.style.color=inverse?'white':'#0a111c';
    if(program) {
      gl.uniform2f(locations[0],canvas.width,canvas.height);
      gl.uniform1f(locations[1],hue);
      gl.uniform1f(locations[2],zoom);
      gl.uniform1f(locations[3],arrival);
      gl.drawArrays(gl.TRIANGLES,0,3);
      box.classList.add('ready');
    } else {
      plates[1].style.opacity=Math.min(hue,1);
      plates[2].style.opacity=Math.max(hue-1,0);
      for (const plate of plates) plate.style.transform='scale('+Math.exp(zoom*2.7)+')';
    }
  }
  for(const image of images) image.addEventListener('load',()=>{if(previous)render(...previous)});
  canvas.addEventListener('webglcontextlost',event=>{
    event.preventDefault();program=null;box.classList.remove('ready');
    if(previous)render(...previous);
  });
  canvas.addEventListener('webglcontextrestored',()=>{attempted=false;if(previous)render(...previous)});
  window.soniqScene={render,resize};
})();
