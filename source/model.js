import {
  WebGLRenderer,
  Scene,
  PerspectiveCamera,
  ShaderMaterial,
  TubeGeometry,
  Mesh,
  OctahedronGeometry,
  Curve,
  Vector3,
  DoubleSide,
} from 'three';
class InfinityCurve extends Curve {
  getPoint(t, out = new Vector3()) {
    const u = t * 2 * Math.PI;
    return out.set(1.58 * Math.sin(u), 0.68 * Math.sin(2 * u), 0.36 * Math.cos(u));
  }
}
// Studio strips reflected in a smoked crystal surface.
const vertexShader = `
varying vec3 vNormal,vView;
varying vec2 vUV;
void main(){
  vec4 p=modelViewMatrix*vec4(position,1.);
  vNormal=normalMatrix*normal;
  vView=-p.xyz;
  vUV=uv;
  gl_Position=projectionMatrix*p;
}`;
const fragmentShader = `
varying vec3 vNormal,vView;
varying vec2 vUV;
uniform float shard;
vec3 studio(vec3 r){
  float key=dot(r,normalize(vec3(.32,1.,-.24)));
  float band=1.-smoothstep(.025,.055,abs(key-.44));
  float silver=pow(abs(dot(r,normalize(vec3(.9,.2,.3)))),10.);
  float strip=1.-smoothstep(.01,.027,abs(dot(r,normalize(vec3(.85,-.35,.2)))+.35));
  vec3 c=vec3(.034,.024,.06)+vec3(.24,.17,.34)*pow(max(0.,r.y),2.);
  c+=vec3(.9,.91,1.)*(band*.88+silver*.75+strip*.85);
  c+=vec3(.34,.17,.72)*pow(max(0.,-r.y),6.);
  return c;
}
void main(){
  vec3 V=normalize(vView);
  vec3 N=normalize(vNormal);
  vec3 tangent=normalize(dFdx(vView));
  vec3 bitan=normalize(dFdy(vView));
  vec2 grid=vUV*vec2(80.,12.);
  float x=fract(grid.x+grid.y)-.5;
  float y=fract(grid.x-grid.y)-.5;
  float cut=smoothstep(.15,.55,abs(sin(vUV.y*6.28318)))*(1.-shard);
  vec3 carved=normalize(N+.115*cut*(sign(x)*tangent+sign(y)*bitan));
  vec3 R=reflect(-V,carved);
  vec3 T=refract(-V,carved,.64);
  float edge=pow(1.-abs(dot(N,V)),2.);
  vec3 color=studio(R)*.62+studio(reflect(T,-N))*.29;
  color+=vec3(.22,.15,.36)*pow(1.-abs(dot(N,V)),1.6);
  color+=vec3(.75,.77,.94)*pow(edge,3.);
  color+=cut*.15*pow(1.-min(abs(x),abs(y))*2.,8.);
  gl_FragColor=vec4(color,1.);
}`;
function mount(node, shards) {
  const renderer = new WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
  const scene = new Scene(),
    camera = new PerspectiveCamera(38, 1, 0.1, 30);
  const material = new ShaderMaterial({
    vertexShader,
    fragmentShader,
    uniforms: { shard: { value: shards ? 1 : 0 } },
    side: DoubleSide,
  });
  const meshes = [];
  if (shards) {
    const geometry = new OctahedronGeometry(1);
    for (const [x, y, size] of [
      [-0.36, 0.28, 0.085],
      [-0.27, 0.39, 0.036],
      [0.36, -0.18, 0.098],
      [0.3, -0.3, 0.041],
      [-0.04, -0.34, 0.056],
      [0.02, 0.37, 0.056],
      [-0.39, -0.06, 0.029],
    ]) {
      const gem = new Mesh(geometry, material);
      gem.scale.set(size * 0.64, size * 1.35, size * 0.84);
      gem.userData = { x, y };
      meshes.push(gem);
      scene.add(gem);
    }
  } else {
    const ribbon = new Mesh(new TubeGeometry(new InfinityCurve(), 320, 0.285, 48, true), material);
    meshes.push(ribbon);
    scene.add(ribbon);
  }
  node.appendChild(renderer.domElement);
  node.classList.add('loaded');
  let visible = false,
    last = 0,
    frame = 0;
  function paint(time) {
    if (!visible) return;
    frame = requestAnimationFrame(paint);
    if (time - last < 32) return;
    last = time;
    const t = time * 0.001;
    if (shards && !node.parentElement.matches('.slide1,.slide2')) {
      meshes.forEach((g, i) => {
        const { x, y } = g.userData;
        g.position.set(x * 4.4, ((y + Math.sin(t * 0.42 + i) * 0.017) * 4.4) / camera.aspect, 0);
        g.rotation.set(t * 0.34 + i, t * 0.61 + i * 7, t * 0.18 + i);
      });
    } else if (shards) return;
    else meshes[0].rotation.set(0.23 * Math.cos(t * 0.53), t * 0.32, -0.24 + 0.12 * Math.sin(t * 0.5));
    renderer.render(scene, camera);
  }
  function resize() {
    const w = node.clientWidth,
      h = node.clientHeight;
    if (!w || !h) return;
    camera.aspect = w / h;
    camera.position.z = (shards ? 6.39 : 6.8) / Math.min(camera.aspect, shards ? 5 : 1.55);
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.65));
    renderer.setSize(w, h, false);
  }
  resize();
  new ResizeObserver(resize).observe(node);
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let inView = false;
  function refresh() {
    visible = inView && !motion.matches && !document.hidden;
    node.classList.toggle('loaded', !motion.matches);
    renderer.domElement.hidden = motion.matches;
    cancelAnimationFrame(frame);
    if (visible) frame = requestAnimationFrame(paint);
  }
  document.addEventListener('visibilitychange', refresh);
  motion.addEventListener('change', refresh);
  new IntersectionObserver(([entry]) => {
    inView = entry.isIntersecting;
    refresh();
  }).observe(node);
  renderer.domElement.addEventListener('webglcontextlost', () => node.classList.remove('loaded'));
}
if (
  !matchMedia('(prefers-reduced-motion: reduce)').matches &&
  document.createElement('canvas').getContext('webgl2')
) {
  for (const name of ['shards', 'sculpture']) {
    try {
      mount(document.getElementById(name), name === 'shards');
    } catch (e) {
      console.warn('3D unavailable', e);
    }
  }
}
