import {
  WebGLRenderer, Scene, PerspectiveCamera, ShaderMaterial, Mesh,
  BufferGeometry, Float32BufferAttribute, Vector3, Curve,
} from 'three';

const TAU = Math.PI * 2;
class Loop extends Curve {
  getPoint(t, p = new Vector3()) {
    // Mirror one smooth quarter of the silhouette across the crossing.
    const a = TAU * t, q = Math.abs(((t * 4 + 1) % 2) - 1);
    const top = q < .54;
    const u = top ? q / .54 : (q - .54) / .46;
    const v = 1 - u;
    const cubic = (a,b,c,d) => a*v*v*v + 3*b*u*v*v + 3*c*u*u*v + d*u*u*u;
    const x = top ? cubic(0, .39, .648, .988) : cubic(.988, 1.321, 1.59, 1.59);
    const y = top ? cubic(0, .309, .594, .594) : cubic(.594, .594, .324, 0);
    return p.set(Math.sign(Math.sin(a)) * x, Math.sign(Math.sin(2*a)) * y, .344 * Math.cos(a));
  }
}

// Sweep a gently twisting oval around the loop. Parallel rings are evenly
// spaced by arc length, keeping the polished channels continuous at the join.
function makeLoop() {
  const path = new Loop(), geometry = new BufferGeometry();
  const rings = 340, sides = 48;
  const vertices = [], normals = [], tangents = [], uv = [], faces = [];
  path.arcLengthDivisions = 1400;
  for (let i = 0; i <= rings; i++) {
    const t = i / rings, a = TAU * t;
    const center = path.getPointAt(t);
    const tangent = path.getPointAt((t + .0002) % 1).sub(path.getPointAt((t + .9998) % 1)).normalize();
    const across = new Vector3(-tangent.y, tangent.x, 0).normalize();
    const front = new Vector3().crossVectors(tangent, across);
    const twist = .39 * Math.sin(2 * a + .2) + .25 * Math.sin(a - .14);
    across.applyAxisAngle(tangent, twist);
    front.applyAxisAngle(tangent, twist);
    const width = .285 + .024 * Math.cos(2 * a), depth = .29;
    for (let j = 0; j <= sides; j++) {
      const v = j / sides, c = Math.cos(TAU * v), s = Math.sin(TAU * v);
      const p = center.clone().addScaledVector(front, c * depth).addScaledVector(across, s * width);
      const n = new Vector3().addScaledVector(front, c / depth).addScaledVector(across, s / width).normalize();
      vertices.push(...p.toArray());
      normals.push(...n.toArray());
      tangents.push(...tangent.toArray());
      uv.push(t,v);
      if (i < rings && j < sides) {
        const k = i * (sides + 1) + j, next = k + sides + 1;
        faces.push(k, next, k + 1, k + 1, next, next + 1);
      }
    }
  }
  geometry.setIndex(faces);
  for (const [name, data, n] of [['position', vertices, 3], ['normal', normals, 3], ['axis', tangents, 3], ['uv', uv, 2]]) {
    geometry.setAttribute(name, new Float32BufferAttribute(data, n));
  }
  return geometry;
}

const vertexShader = `
attribute vec3 axis;
varying vec3 vNormal, vView, vAxis, vPosition;
varying vec2 vUV;
void main(){
  vec4 p=modelViewMatrix*vec4(position,1.);
  vNormal=normalMatrix*normal;
  vAxis=normalMatrix*axis;
  vView=-p.xyz;
  vPosition=position;
  vUV=uv;
  gl_Position=projectionMatrix*p;
}`;

const fragmentShader = `
varying vec3 vNormal, vView, vAxis, vPosition;
varying vec2 vUV;
uniform vec3 lighting;
uniform float crystal;
uniform float graphite;

float stripe(float x, float width, float feather) {
  return 1. - smoothstep(width, width + feather, abs(x));
}

// Directional HDR studio with a tall diffuser, two narrow strip boxes,
// a white floor bounce and a slowly swinging overhead reflector.
float studio(vec3 r) {
  r.xz = mat2(lighting.x,lighting.y,-lighting.y,lighting.x)*r.xz;
  float overhead = dot(r,vec3(.18,.962,-.204)) - lighting.z;
  float side = dot(r,vec3(.905,-.298,.301));
  float floorLight = dot(r,vec3(-.14,-.96,.21));
  float z = smoothstep(-.85,.82,r.z);
  float c = .0015 + .013*max(0.,r.y);
  c += 1.1 * smoothstep(.63,.97,overhead) * (.26+.74*z);
  c += 4.7 * stripe(overhead-.57,.057,.032) * (.16+.84*z);
  c += 1.8 * stripe(overhead-.71,.009,.014) * z;
  c += 1.6 * stripe(side+.66,.105,.15) * smoothstep(-.66,.25,r.y);
  c += 6. * stripe(side+.84,.012,.014) * smoothstep(-.48,.21,r.y);
  c += .44 * stripe(side-.84,.04,.16) * (.26+.74*z);
  c += 3.8 * stripe(side-.71,.012,.016) * (.15+.85*z);
  c += .32 * smoothstep(.75,1.,floorLight);
  c += 2.45 * stripe(floorLight-.52,.03,.044) * (1.-.84*z);
  c += .25 * stripe(r.z+.36,.015,.045) * (1.-smoothstep(-.6,.06,r.x));
  return c;
}

void main(){
  vec3 V=normalize(vView);
  vec3 N=normalize(vNormal);
  float eye=clamp(dot(N,V),.0,1.);
  float edge=pow(1.-eye,3.);
  float light=0.;
  float alpha=1.;
    vec3 T=normalize(vAxis);
    vec3 B=normalize(cross(N,T));
    float arc=6.2831853*vUV.y;
    float band=abs(sin(arc));
    // Broad hand-cut crystal inset, bordered by a pair of rolled metal lips.
    float width=.29+.18*sin(vUV.x*12.566+.33)+.72*crystal;
    float cut=1.-smoothstep(width-.025,width+.01,band);
    float lip=band-width;
    float roll=stripe(lip-.033,.016,.018)-stripe(lip-.084,.015,.022);
    vec2 grid=vec2(37.*vUV.x, 7.*vUV.y);
    vec2 diamond=fract(vec2(grid.x+grid.y,grid.x-grid.y))-.5;
    float fillet=min(.5-abs(diamond.x),.5-abs(diamond.y));
    vec2 slopes=sign(diamond)*smoothstep(vec2(.0),vec2(.035),abs(diamond));
    slopes*=.76+.47*abs(diamond.yx);
    vec2 facet=vec2(slopes.x+slopes.y,slopes.x-slopes.y);
    float braid=fract(89.*vUV.x+11.*vUV.y)-.5;
    float ridges=stripe(lip-.214,.051,.035)*braid*.1;
    vec3 bevel=normalize(N+B*(.11*roll+.025*sin(6.*arc+.8*sin(12.566*vUV.x))) + cut*(.105*T*facet.x+.126*B*facet.y)*(.24+.76*crystal) + (.084*T+.108*B)*ridges);
    vec3 R=reflect(-V,bevel);
    float mirror=studio(R);
    // Refract to the far wall of the local tube, then sample the exit ray
    // and its internal reflection. Axial components do not affect the chord.
    vec3 ray=refract(-V,bevel,.64);
    vec3 radial=ray-T*dot(ray,T);
    vec3 back=normalize(N-2.*dot(N,radial)*radial/max(dot(radial,radial),.001));
    vec3 exitRay=refract(ray,-back,1.5625);
    vec3 bounce=reflect(ray,back);
    float transmission=studio(exitRay);
    float through=transmission*.22+studio(bounce)*.34;
    float glass=mirror*(.25+.54*edge)+through*.56+.086*studio(reflect(bounce,bevel));
    float seam=stripe(lip-.008,.005,.014)+stripe(lip-.105,.004,.013);
    float join=1.-smoothstep(.0,.048,fillet);
    // Polished metal wraps around a refractive, twisted silica channel.
    float softbox=smoothstep(-.86,.94,R.y)*(.22+.16*R.x);
    light=mix(.94*mirror+.045*through+softbox,glass+.085,cut);
    light*=1.+.45*crystal-.63*graphite;
    light+=seam*(.35+.44*mirror)+cut*join*(.012+.085*crystal+.05*mirror);
    light+=.61*edge*edge+.001;
    float under=1.-smoothstep(.03,.64,length(vPosition.xy));
    light*=1.-.83*under*(1.-smoothstep(-.23,.1,vPosition.z));
    alpha=mix(1.,.75+.25*min(1.,light+edge),cut);
  float color=pow(1.-exp(-light*1.19),.66);
  vec3 prism=vec3(0.);
  if(crystal>.001) {
    prism=vec3(studio(normalize(exitRay+.023*B)),transmission,studio(normalize(exitRay-.023*B)));
  }
  vec3 ice=vec3(.68,.84,1.)*color+vec3(.2,.15,.1)*color*color;
  ice+=.16*prism+.16*join*cut*edge+.24*pow(edge,3.);
  gl_FragColor=vec4(mix(vec3(color)*vec3(.97,.984,1.),ice,crystal),alpha*(1.-crystal*.3*(1.-color)));
}`;

function mount(node) {
  const canvas = document.createElement('canvas');
  // Spend spare GPU time on finer facet highlights as well as edges.
  // Multisampling alone only smooths the triangle boundaries.
  const context = canvas.getContext('webgl2', { alpha: true, antialias: false, premultipliedAlpha: false });
  if (!context) return;
  const renderer = new WebGLRenderer({ canvas, context, alpha: true, antialias: false, premultipliedAlpha: false });
  const scene = new Scene(), camera = new PerspectiveCamera(31, 1, .1, 40);
  let time = 0;
  const lighting = { value: new Vector3() };
  const crystal = {value:1}, graphite = {value:0};
  const loop = new Mesh(makeLoop(), new ShaderMaterial({
    vertexShader, fragmentShader, transparent:true, uniforms:{crystal, graphite, lighting}
  }));
  scene.add(loop);
  let look=Number(node.dataset.look || 0), progress=0;
  node.appendChild(canvas);
  const motion = matchMedia('(prefers-reduced-motion: reduce)');

  let inView = false, lost = false, last = 0, frame = 0;
  let width = 0, height = 0, distance = 0, dpr = 1, maximum = 0;
  let sum = 0, samples = 0;
  function size() {
    renderer.setDrawingBufferSize(width, height, dpr);
  }
  function draw() {
    const t = time;
    const a = .56*Math.sin(t*.43)+.26;
    lighting.value.set(Math.cos(a),Math.sin(a),.13*Math.sin(t*.48));
    camera.position.set(.13 * Math.sin(.37*t), .11 * Math.sin(.53*t), distance + .066*Math.sin(.63*t));
    camera.lookAt(0,0,0);
    loop.rotation.set(.16 * Math.cos(t*.56)+progress*.65, .46 * Math.sin(t*.54)-.11+graphite.value*.52+progress, .25 + .09 * Math.sin(t*.41)+crystal.value*.04+graphite.value*.08, 'ZXY');
    renderer.render(scene,camera);
    node.classList.add('loaded');
  }
  function paint(now) {
    const delta = last ? Math.min(120, now - last) : 0;
    last = now;
    time += delta / 1250;
    const k=1-Math.exp(-delta/235);
    crystal.value+=(Number(look===0)-crystal.value)*k;
    graphite.value+=(Number(look===2)-graphite.value)*k;
    // Keep a native-rate animation. Adjust pixel cost instead of dropping frames.
    if (delta > 0) {
      sum += delta;
      // Back off promptly on a slow GPU. Require a longer stable
      // window before raising resolution so quality doesn't oscillate.
      samples++;
      if ((samples === 8 && sum > 8*35) || samples === 36) {
        const mean = sum / samples;
        const floor = Math.min(.78, maximum);
        const next = mean > 23 ? Math.max(floor, dpr * Math.max(.68, Math.sqrt(19/mean)))
          : mean < 17.5 ? Math.min(maximum, dpr * 1.07) : dpr;
        if (next !== dpr) { dpr = next; size(); }
        sum = samples = 0;
      }
    }
    draw();
    frame = requestAnimationFrame(paint);
  }
  function refresh() {
    cancelAnimationFrame(frame);
    last = 0;
    sum = samples = 0;
    if (!inView || lost || document.hidden || !width || !height || progress >= 1 || document.querySelector('dialog[open]')) return;
    if (motion.matches) draw();
    else frame = requestAnimationFrame(paint);
  }
  function resize() {
    width = node.clientWidth;
    height = node.clientHeight;
    if (!width || !height) return;
    camera.aspect = width / height;
    distance = Math.max(4.02/camera.aspect, 2.88) / (2 * Math.tan(camera.fov * Math.PI / 360));
    camera.updateProjectionMatrix();
    const limit = Math.min(Math.max(window.devicePixelRatio || 1, 1.25), 2, Math.sqrt(1800000/(width*height)));
    dpr = maximum ? Math.min(limit,dpr * limit/maximum) : limit;
    maximum = limit;
    size();
    refresh();
  }
  canvas.addEventListener('webglcontextlost', (event) => {
    event.preventDefault();
    lost = true;
    node.classList.remove('loaded');
    refresh();
  });
  canvas.addEventListener('webglcontextrestored', () => { lost = false; resize(); });
  new IntersectionObserver(([entry]) => { inView = entry.isIntersecting; refresh(); }).observe(node);
  new ResizeObserver(resize).observe(node);
  for(const dialog of document.querySelectorAll('dialog')) {
    new MutationObserver(refresh).observe(dialog,{attributes:true,attributeFilter:['open']});
  }
  window.chromeLoop={
    change(index){
      look=index;
      if(motion.matches) {
        crystal.value=Number(index===0);
        graphite.value=Number(index===2);
        refresh();
      }
    },
    progress(t) {
      const wasVisible=progress<1;
      progress=t;
      if(wasVisible!==(t<1))refresh();
    }
  };
  motion.addEventListener('change', refresh);
  document.addEventListener('visibilitychange', refresh);
  resize();
}

const hero = document.getElementById('shards');
if (hero && !window.lightMode) {
  try { mount(hero); }
  catch (error) { console.warn('3D unavailable', error); }
}
