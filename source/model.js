import {
  WebGLRenderer, Scene, PerspectiveCamera, ShaderMaterial, Mesh,
  OctahedronGeometry, BufferGeometry, Float32BufferAttribute, Vector3, Curve,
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
    const width = .245 + .008 * Math.cos(2 * a), depth = .246;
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
uniform float time;
uniform bool fleck;

float stripe(float x, float width, float feather) {
  return 1. - smoothstep(width, width + feather, abs(x));
}

// Directional HDR studio with a tall diffuser, two narrow strip boxes,
// a white floor bounce and a slowly swinging overhead reflector.
float studio(vec3 r) {
  float a = .56*sin(time*.43) + .26;
  r.xz = mat2(cos(a),sin(a),-sin(a),cos(a))*r.xz;
  float overhead = dot(r,vec3(.18,.962,-.204)) - .13*sin(time*.48);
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
  if (fleck) {
    light = studio(reflect(-V,N))*.62 + .18*studio(refract(-V,N,.64)) + .05;
    alpha = .78;
  } else {
    vec3 T=normalize(vAxis);
    vec3 B=normalize(cross(N,T));
    float arc=6.2831853*vUV.y;
    float band=abs(sin(arc));
    // Broad hand-cut crystal inset, bordered by a pair of rolled metal lips.
    float width=.531+.122*sin(vUV.x*12.566+.33);
    float cut=1.-smoothstep(width-.025,width+.01,band);
    float lip=band-width;
    float roll=stripe(lip-.033,.016,.018)-stripe(lip-.084,.015,.022);
    vec2 grid=vec2(66.*vUV.x, 10.*vUV.y);
    vec2 diamond=fract(vec2(grid.x+grid.y,grid.x-grid.y))-.5;
    float fillet=min(.5-abs(diamond.x),.5-abs(diamond.y));
    vec2 slopes=sign(diamond)*smoothstep(vec2(.0),vec2(.035),abs(diamond));
    slopes*=.76+.47*abs(diamond.yx);
    vec2 facet=vec2(slopes.x+slopes.y,slopes.x-slopes.y);
    float braid=fract(89.*vUV.x+11.*vUV.y)-.5;
    float ridges=stripe(lip-.214,.051,.035)*braid;
    vec3 bevel=normalize(N+B*(.27*roll+.058*sin(6.*arc)) + cut*(.067*T*facet.x+.083*B*facet.y) + (.084*T+.108*B)*ridges);
    vec3 R=reflect(-V,bevel);
    float mirror=studio(R);
    // Refract to the far wall of the local tube, then sample the exit ray
    // and its internal reflection. Axial components do not affect the chord.
    vec3 ray=refract(-V,bevel,.64);
    vec3 radial=ray-T*dot(ray,T);
    vec3 back=normalize(N-2.*dot(N,radial)*radial/max(dot(radial,radial),.001));
    vec3 exitRay=refract(ray,-back,1.5625);
    vec3 bounce=reflect(ray,back);
    float through=studio(exitRay)*.22+studio(bounce)*.34;
    float glass=mirror*(.25+.54*edge)+through*.56+.086*studio(reflect(bounce,bevel));
    float seam=stripe(lip-.008,.005,.014)+stripe(lip-.105,.004,.013);
    float join=1.-smoothstep(.0,.048,fillet);
    light=mix(.70*mirror+.017*through,glass,cut);
    light+=seam*(.35+.44*mirror)+cut*join*(.059+.16*mirror);
    light+=.61*edge*edge+.001;
    float under=1.-smoothstep(.03,.64,length(vPosition.xy));
    light*=1.-.83*under*(1.-smoothstep(-.23,.1,vPosition.z));
    alpha=mix(1.,.75+.25*min(1.,light+edge),cut);
  }
  float color=pow(1.-exp(-light*1.24),.605);
  gl_FragColor=vec4(vec3(color),alpha);
}`;

function mount(node) {
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('webgl2', { alpha: true, antialias: true, premultipliedAlpha: false });
  if (!context) return;
  const renderer = new WebGLRenderer({ canvas, context, alpha: true, antialias: true, premultipliedAlpha: false });
  const scene = new Scene(), camera = new PerspectiveCamera(31, 1, .1, 40);
  const time = { value: 0 };
  const shader = (fleck) => new ShaderMaterial({
    vertexShader, fragmentShader, transparent: true,
    uniforms: { fleck: { value: fleck }, time },
  });
  const loop = new Mesh(makeLoop(), shader(false));
  scene.add(loop);
  const chip = new OctahedronGeometry(1), frost = shader(true);
  chip.setAttribute('axis', chip.getAttribute('normal'));
  const flecks = [
    [-1.57, .81, .058], [-1.16, 1.13, .023], [-.33, 1.0, .035],
    [1.68, -.75, .058], [1.29, -1.11, .027], [.28, -1.13, .035],
    [-1.92, -.79, .019], [1.94, .64, .022],
  ].map(([x,y,r]) => {
    const mesh = new Mesh(chip, frost);
    mesh.scale.set(.73*r, 1.39*r, r);
    scene.add(mesh);
    return { mesh, x, y };
  });
  node.appendChild(canvas);
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const parent = node.parentElement;
  let inView = false, lost = false, last = 0, frame = 0;
  let width = 0, height = 0, distance = 0, dpr = 1, maximum = 1;
  let sum = 0, samples = 0;
  function size() {
    renderer.setPixelRatio(dpr);
    renderer.setSize(width, height, false);
  }
  function draw() {
    const t = time.value;
    camera.position.set(.13 * Math.sin(.37*t), .11 * Math.sin(.53*t), distance + .066*Math.sin(.63*t));
    camera.lookAt(0,0,0);
    loop.rotation.set(.16 * Math.cos(t*.56), .28 * Math.sin(t*.43), .265 + .065 * Math.sin(t*.41), 'ZXY');
    flecks.forEach(({mesh,x,y},i) => {
      mesh.position.set(x+.04*Math.cos(.41*t+i), y+.065*Math.sin(.51*t+i), .14*Math.sin(.4*t+i));
      mesh.rotation.set(.55*t+i, .77*t+i*3, .31*t+i);
    });
    renderer.render(scene,camera);
    node.classList.add('loaded');
  }
  function paint(now) {
    const delta = last ? Math.min(120, now - last) : 0;
    last = now;
    time.value += delta / 1000;
    // Keep a native-rate animation. Adjust pixel cost instead of dropping frames.
    if (delta > 0) {
      sum += delta;
      if (++samples === 45) {
        const mean = sum / samples;
        const next = mean > 23 ? Math.max(Math.min(.82, maximum), dpr * .84) : mean < 15 ? Math.min(maximum, dpr * 1.07) : dpr;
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
    if (!inView || lost || document.hidden || !width || !height || parent.matches('.slide1,.slide2')) return;
    if (motion.matches) draw();
    else frame = requestAnimationFrame(paint);
  }
  function resize() {
    width = node.clientWidth;
    height = node.clientHeight;
    if (!width || !height) return;
    camera.aspect = width / height;
    distance = Math.max(4.18/camera.aspect, 2.84) / (2 * Math.tan(camera.fov * Math.PI / 360));
    camera.updateProjectionMatrix();
    maximum = Math.min(Math.max(window.devicePixelRatio || 1, 1.25), 2.4, Math.sqrt(1900000/(width*height)));
    dpr = maximum;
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
  new MutationObserver(refresh).observe(parent, { attributes: true, attributeFilter: ['class'] });
  motion.addEventListener('change', refresh);
  document.addEventListener('visibilitychange', refresh);
  resize();
}

const hero = document.getElementById('shards');
if (hero) {
  try { mount(hero); }
  catch (error) { console.warn('3D unavailable', error); }
}
