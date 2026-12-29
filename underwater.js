// The product photo supplies the material detail. Use the same coordinates
// as its SVG silhouette to approximate the cup normals and ray-test the
// two housings between the light and the sloped rock.
(() => {
  const vertex=`#version 300 es
    out vec2 uv;
    void main() {
      vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
      uv=vec2(p.x,1.-p.y);
      gl_Position=vec4(p*2.-1.,0.,1.);
    }`;
  const fragment=`#version 300 es
    precision highp float;
    uniform sampler2D finish;
    uniform vec2 source;
    in vec2 uv;
    out vec4 pixel;

    // Rotate from the vertical image axes to the tilt of each cup.
    const mat2 front=mat2(.866,-.5,.5,.866);
    const mat2 rear=mat2(.974,-.225,.225,.974);
    const vec3 outer=vec3(769.,326.,17.);
    const vec3 inner=vec3(570.,351.,-39.);

    float occlusion(vec3 p,vec3 l,vec3 center,vec3 radii,mat2 basis) {
      vec3 v=p-center;
      vec3 o=vec3(basis*v.xy,v.z)/radii;
      vec3 d=vec3(basis*l.xy,l.z)/radii;
      float t=max(0.,-dot(o,d)/dot(d,d));
      // Increase the penumbra as the receiver recedes from the cushion.
      float k=.045+t*.0015;
      return 1.-smoothstep(1.-k,1.+k,length(o+t*d));
    }

    void main() {
      vec3 base=texture(finish,uv).rgb;
      vec2 p=uv*vec2(1003.,564.);
      vec3 l=normalize(vec3(source-p,65.));
      vec3 halfVector=normalize(l+vec3(0.,0.,1.));
      vec2 f=front*(p-outer.xy)/vec2(125.,171.);
      vec2 b=rear*(p-inner.xy)/vec2(105.,134.);
      float fr=length(f), br=length(b);
      // The ridge rises to the right, with a shallower shelf below the cups.
      float ridge=466.-max(p.x-763.,0.)*.405;
      float rock=smoothstep(-9.,6.,p.y-ridge);
      vec3 point=vec3(p,(p.y-ridge)*.97+3.);
      float shade=max(occlusion(point,l,outer,vec3(122.,168.,86.),front),
                      occlusion(point,l,inner,vec3(104.,134.,68.),rear));
      float contact=exp(-abs(p.y-ridge)*.066)*(1.-smoothstep(110.,199.,abs(p.x-690.)));
      // Small changes in the blue channel follow the ridges of the stone.
      // Modulate the diffuse response without smoothing out that detail.
      vec2 relief=clamp(vec2(dFdx(base.b),dFdy(base.b))*1.6,vec2(-.3),vec2(.3));
      vec3 normal=normalize(vec3(vec2(-.25,-1.)-relief,.6));
      float sunlight=max(dot(normal,l),0.);
      vec3 stone=base*(.41+.90*sunlight*(1.-shade))*(1.-.55*contact);

      // Rounded outer shells, recessed driver and raised leather cushion.
      vec2 shape=fr<br ? transpose(front)*f : transpose(rear)*b;
      float r=min(fr,br);
      float cushion=fr<br ? 1. : smoothstep(.47,.79,br);
      vec3 n=normalize(vec3(shape,max(.13,sqrt(max(0.,1.-r*r)))));
      vec2 band=(p-vec2(838.,271.))/vec2(288.,258.);
      float strap=1.-smoothstep(0.,.12,1.-r);
      n=normalize(mix(n,normalize(vec3(band,.42)),strap));
      float lit=max(0.,dot(n,l));
      float gloss=pow(max(0.,dot(n,halfVector)),27.);
      float grazing=pow(1.-max(0.,n.z),3.)*lit;
      float fabric=smoothstep(.04,.33,max(base.r,base.b));
      vec3 shell=base*(.70+.48*lit*cushion);
      shell+=vec3(.50,.83,1.)*fabric*(.27*gloss+.22*grazing);
      // Leave the original fine weave and engraved logo intact.
      pixel=vec4(mix(shell,stone,rock),1.);
    }`;

  function make(image) {
    const canvas=document.createElement('canvas');
    // Keep the photo, rays and particles on software renderers. Doing
    // per-pixel lighting on the CPU competes with the scroll compositor.
    const gl=canvas.getContext('webgl2',{
      alpha:false,antialias:false,depth:false,failIfMajorPerformanceCaveat:true
    });
    if(!gl) return null;
    const program=gl.createProgram();
    function attach(type,code) {
      const shader=gl.createShader(type);
      gl.shaderSource(shader,code);
      gl.compileShader(shader);
      gl.attachShader(program,shader);
      gl.deleteShader(shader);
    }
    attach(gl.VERTEX_SHADER,vertex);
    attach(gl.FRAGMENT_SHADER,fragment);
    gl.linkProgram(program);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS)) {
      console.warn('SONIQ light',gl.getProgramInfoLog(program));
      return null;
    }
    gl.useProgram(program);
    const source=gl.getUniformLocation(program,'source');
    gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    canvas.addEventListener('webglcontextlost',()=>canvas.remove());
    // The full-size scene and the small preview are never visible together.
    let lastX,lastY;
    return (holder,x,y,width)=>{
      if(gl.isContextLost()) return;
      if(canvas.parentElement===holder && canvas.width===width &&
         Math.abs(x-lastX)<1.5 && Math.abs(y-lastY)<1.5) return;
      lastX=x;lastY=y;
      if(canvas.parentElement!==holder) holder.append(canvas);
      if(canvas.width!==width) {
        canvas.width=width;
        canvas.height=Math.round(width*941/1672);
        gl.viewport(0,0,width,canvas.height);
      }
      gl.uniform2f(source,x,y);
      gl.drawArrays(gl.TRIANGLES,0,3);
    };
  }
  let paint;
  window.soniqLight=(holder,x,y,width)=>{
    if(window.lightMode) return;
    if(paint===undefined) {
      const img=holder.querySelector('img');
      if(!img.naturalWidth) return;
      try {paint=make(img)} catch {paint=null}
    }
    paint?.(holder,x,y,width);
  };
})();
