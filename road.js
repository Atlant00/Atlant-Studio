/* A8 at golden hour. Metres, +Z down the road, Y up. One external scroll clock. */
(() => {
  'use strict';
  const stage = document.querySelector('.highway');
  if (!stage) return;
  const canvas = stage.querySelector('canvas');
  const clamp = t => Math.max(0, Math.min(1, t));
  const ease = (a, b, t) => {
    const x = clamp((t - a) / (b - a));
    return x * x * (3 - 2 * x);
  };
  const mix = (a, b, t) => a + (b - a) * t;
  const halfPi = Math.PI / 2;

  // Smooth changes in velocity without time-based state. Reverse scroll retraces every metre.
  const ramp = (a, b, t) => {
    const x = clamp((t - a) / (b - a));
    return (b - a) * x * x * x * (1 - 0.5 * x) + Math.max(0, t - b);
  };
  const distance = t => 10 * t + 180 * ramp(.06, .28, t)
    - 148 * ramp(.53, .73, t) - 42 * ramp(.83, 1, t);
  const marker = distance(.82) + 4.1;
  function camera(t, aspect) {
    const tilt = ease(.06, .265, t);
    const landing = ease(.56, .795, t);
    const x = mix(0, .34, ease(.14, .43, t)) + 1.365 * ease(.47, .77, t);
    const h = .55 + tilt * .36 - .14 * ease(.28, .53, t) + .35 * landing;
    const pitch = mix(halfPi, .075 + .115 * landing - .11 * ease(.83, 1, t), tilt);
    const z = distance(t);
    const lens = .61 + tilt * (.14 * clamp(1.45 - aspect) - .17 * clamp(aspect - 1.95));
    const s = Math.sin(pitch), c = Math.cos(pitch);
    const speed = (.15 + .85 * ease(.05, .26, t)) * (1 - .7 * ease(.53, .73, t)) * (1 - ease(.83, 1, t));
    const frame = {x, h, z, s, c, aspect, lens, speed, landing};
    if (t <= .23 || t >= .822) return frame;

    // One planar word, carried by the camera until its local axes coincide with the paint.
    const arrival = ease(.23, .326, t);
    const yaw = halfPi * ease(.597, .807, t);
    const bank = halfPi * ease(.555, .793, t);
    const turn = ease(.626, .804, t);
    const depth = mix(6.6, 1.86, arrival);
    const lift = (.245 * arrival - .012) * lens;
    const width = 2 * 1.86 * lens * aspect * (.86 - .16 * clamp(aspect - .68));
    const length = mix(Math.min(width, 3.78), 4.94, turn);
    // Keep the entire footprint inside the 20.8 cm stripe, including the rough edges.
    const height = mix(Math.min(width, 3.78) * .16, .132, turn);
    const near = mix(depth * (c - s * lift), 4.1, turn);
    const y = mix(-depth * (s + c * lift), -h, landing);
    frame.word = {
      center: [mix(0, 1.875 - x, ease(.665, .795, t)), y, near],
      axisU: [Math.cos(yaw), 0, Math.sin(yaw)],
      axisV: [-Math.sin(yaw) * Math.sin(bank), Math.cos(bank), Math.cos(yaw) * Math.sin(bank)],
      length: length * arrival, height: height * arrival
    };
    // Fit the near corner during the turn, on both portrait and ultrawide screens.
    // Project the plane extents onto the four inward-facing frustum normals.
    const word = frame.word;
    const fit = (nx, ny, nz) => {
      const dot = a => nx * a[0] + ny * a[1] + nz * a[2];
      const room = 2 * dot(word.center) - Math.abs(dot(word.axisV)) * word.height;
      const limit = room / (Math.abs(dot(word.axisU)) + .00001);
      word.length = Math.min(word.length, Math.max(.001, limit));
    };
    const edge = .93 * lens * aspect, vertical = .95 * lens;
    for (const sign of [-1, 1]) {
      fit(-sign, -edge * s, edge * c);
      fit(0, -vertical * s - sign * c, vertical * c - sign * s);
    }
    return frame;
  }

  const shared = `#version 300 es
    precision highp float;
    uniform vec3 eye;
    uniform vec4 lens; // aspect ratio, tan(FOV/2), sin(pitch), cos(pitch)
    uniform float speed;
    uniform sampler2D grove;
    const vec3 haze = vec3(.79, .745, .72);
    float sat(float x) { return clamp(x, 0., 1.); }
    // Sun on the far right, pale golden mist where road and foothills meet.
    vec3 air(vec3 color, vec3 ray, float dist) {
      float sun = sat(dot(ray, vec3(.575, .214, .789)));
      float mist = 1. - exp(-dist * .0065);
      vec3 scatter = haze + vec3(.33, .09, -.12) * pow(sun, 8.);
      color = mix(color, scatter, mist * .87);
      color += vec3(.26, .12, .046) * pow(sun, 18.) * smoothstep(0., .14, ray.y + .15);
      color += vec3(1., .63, .28) * .40 * pow(sun, 110.);
      return color;
    }
  `;
  const screen = `#version 300 es
    precision highp float;
    out vec2 ndc;
    void main() {
      ndc = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2) * 2. - 1.;
      gl_Position = vec4(ndc, 0., 1.);
    }
  `;
  const surface = shared + `
    uniform sampler2D alps, paving, glyphs;
    uniform vec3 wordOrigin, axisU, axisV;
    uniform vec2 wordSize;
    uniform float dash, join;
    in vec2 ndc;
    out vec4 pixel;

    float band(float dist, float width, float feather) {
      return 1. - smoothstep(width - feather, width + feather, abs(dist));
    }
    void main() {
      vec2 uv = ndc * vec2(lens.x, 1.) * lens.y;
      vec3 ray = normalize(vec3(uv.x, uv.y * lens.w - lens.z, lens.w + uv.y * lens.z));
      vec2 skyUV = vec2(.5 + .52 * atan(ray.x, ray.z), .918 - 1.265 * asin(ray.y));
      vec3 sky = texture(alps, skyUV).rgb;
      vec3 color = sky;
      vec3 paint = vec3(.96, .929, .88);
      if (ray.y < 0.) {
        float dist = min(800., -eye.y / ray.y);
        vec2 p = eye.xz + ray.xz * dist;
        float dx = min(.325, max(.0007, fwidth(p.x) * .57));
        float dz = min(1.8, max(.0007, fwidth(p.y) * .57));
        float angle = 1. + ray.y;
        float open = smoothstep(.55, .91, angle);
        // Detail perpendicular to travel stays sharp. Widen the footprint along the velocity.
        vec2 coords = vec2(.5 + p.x * .5, .5 - p.y * .5);
        vec2 ddx = dFdx(coords);
        vec2 ddy = dFdy(coords) * .52;
        ddy.y -= .006 * speed * smoothstep(.02, .86, angle);
        float grit = textureGrad(paving, coords, ddx, ddy).r;
        float macro = texture(paving, p * vec2(.22, .072), 1.4).r;
        float slick = texture(paving, p * vec2(.036, .01), 3.35).r;
        float variation = (macro - .31) * .17 + (slick - .31) * .18;
        vec3 base = vec3(.54, .55, .60) * grit;
        vec3 asphalt = base + variation * vec3(.78, .93, 1.13) * smoothstep(0., .3, angle);
        float lane = mod(p.x + 1.875, 3.75) - 1.875;
        float track = band(abs(lane) - .84, .19, .29);
        asphalt *= 1. - track * .18;
        // Fresnel sheen, streaks of damp aggregate and low sunlight between the trees.
        float spec = pow(angle, 3.) * (.45 + 1.45 * grit + variation);
        float sun = pow(sat(dot(normalize(vec2(ray.x + variation * .7, ray.z)), vec2(.586, .81))), 12.);
        asphalt += vec3(.18, .233, .29) * spec + vec3(.61,.317,.123) * spec * sun;
        asphalt += vec3(.044, .058, .078) * angle;
        float shadowZ = p.y + (18. - p.x) * 1.38;
        vec2 shadowUV = vec2(shadowZ / 32. + .17, 1. - (18. - p.x) * .32 / 10.);
        float shade = textureLod(grove, shadowUV, 4.6).a;
        asphalt *= 1. - .32 * shade * open;
        asphalt *= 1. - .27 * band(p.x - 7.65, .56, .34);
        asphalt *= 1. - .22 * band(p.x + 6.25, .48, .29);
        float edgeNoise = .022 * (grit - .31) + .015 * (macro - .31);
        float offset = abs(p.x) + edgeNoise;
        float sides = band(offset - 5.625, .128, dx);
        float stripe = band(offset - 1.875, .104, min(dx, .09));
        float segment = mod(p.y - dash + 9., 18.) - 9.;
        float line = stripe * band(segment + edgeNoise, 3., dz);
        float markings = max(sides, line);
        paint = (vec3(.895,.883,.855) + (grit - .31) * .42 + variation * .38)
          * (1. - .16 * shade * open);
        paint += spec * vec3(.08, .061, .041);
        color = mix(asphalt, paint, markings);
        if (p.x < -6.9 || p.x > 8.45) {
          vec3 verge = texture(grove, vec2(p.y * .06, .94 + .047 * sin(p.x * 2.))).rgb;
          color = verge * vec3(.84, .78, .79) + .018;
        }
        color = air(color, ray, dist);
        paint = air(paint, ray, dist);
        color = mix(color, sky, smoothstep(170., 480., dist));
      }

      // Intersect the actual camera ray with the rotating sign. No opacity animation:
      // finally both glyphs and stripe take precisely the same shaded sample of road paint.
      if (wordSize.x > .0001) {
        vec3 normal = cross(axisU, axisV);
        float depth = dot(normal, wordOrigin) / dot(normal, ray);
        vec3 delta = ray * depth - wordOrigin;
        vec2 q = vec2(dot(delta, axisU), -dot(delta, axisV)) / wordSize + .5;
        vec2 du = dFdx(q), dv = dFdy(q);
        if (depth > 0. && all(lessThan(abs(q - .5), vec2(.5)))) {
          float mask = textureGrad(glyphs, q, du, dv).a;
          vec3 enamel = vec3(1., .989, .967) - vec3(.083,.077,.064) * q.y;
          // A shallow contact shadow separates bright lettering from passing lane lines.
          // Its footprint is gone before touchdown, leaving a single paint sample.
          if (join < 1.) {
            float shadow = textureLod(glyphs, q - vec2(.001,.012), 3.35).a;
            color *= 1. - .34 * shadow * (1. - join);
          }
          color = mix(color, mix(enamel, paint, join), mask);
        }
      }
      float corners = dot(ndc, ndc);
      color *= 1. - .056 * corners * (1. - lens.z);
      pixel = vec4(color, 1.);
    }
  `;

  const vertex = shared + `
    layout(location=0) in vec3 position;
    layout(location=1) in vec2 uv;
    layout(location=2) in vec3 tint;
    layout(location=3) in float kind;
    out vec3 world;
    out vec2 st;
    out vec3 pigment;
    flat out float layer;
    void main() {
      world = position - eye;
      float z = world.z * lens.w - world.y * lens.z;
      float y = world.y * lens.w + world.z * lens.z;
      gl_Position = vec4(world.x / (lens.x * lens.y), y / lens.y, z * 1.0005 - .100025, z);
      st = uv;
      pigment = tint;
      layer = kind;
    }
  `;
  const roadside = shared + `
    uniform sampler2D signs;
    in vec3 world;
    in vec2 st;
    in vec3 pigment;
    flat in float layer;
    out vec4 pixel;
    void main() {
      vec3 ray = normalize(world);
      float dist = length(world);
      vec3 color = pigment;
      float alpha = 1.;
      if (layer < .5) {
        // The extra footprint in the longitudinal direction is the foliage motion blur.
        vec2 ddx = dFdx(st) + vec2(.0018 * speed, 0.);
        vec4 leaves = textureGrad(grove, st, ddx, dFdy(st));
        alpha = smoothstep(.1, .84, leaves.a);
        color *= leaves.rgb;
        color = color * vec3(.75, .83, 1.) + vec3(.015, .034, .065);
      } else if (layer < 1.5) {
        float wave = .5 + .5 * sin(st.x * 6.2831853);
        color += .023 * wave;
        color += vec3(.58,.39,.19) * pow(sat(ray.x * .58 + ray.z * .817), 15.) * pigment.b;
        // Fasteners, expansion joints and a polished upper lip.
        vec2 bolt = fract(st + .5) - .5;
        color *= 1. - .26 * (1. - smoothstep(.006, .015, abs(bolt.x)));
        color += .25 * (1. - smoothstep(.55, 1., length(bolt * vec2(116., 8.))));
      } else if (layer > 2.5) {
        vec4 sign = texture(signs, st);
        if (sign.a < .45) discard;
        color *= sign.rgb;
      }
      color = air(color, ray, dist);
      vec2 local = vec2(world.x / lens.x, world.y * lens.w + world.z * lens.z)
        / ((world.z * lens.w - world.y * lens.z) * lens.y);
      color *= 1. - .056 * dot(local, local) * (1. - lens.z);
      pixel = vec4(color, alpha);
    }
  `;

  function picture(width, height) {
    const bitmap = document.createElement('canvas');
    bitmap.width = width;
    bitmap.height = height;
    return bitmap.getContext('2d');
  }

  function lettering() {
    const ctx = picture(2048, 336);
    const word = 'КАЖЕТСЯ';
    ctx.fillStyle = '#fff';
    ctx.font = '800 320px Manrope, Arial, "DejaVu Sans", sans-serif';
    if ('letterSpacing' in ctx) ctx.letterSpacing = '-13px';
    const bounds = ctx.measureText(word);
    const up = bounds.actualBoundingBoxAscent, left = bounds.actualBoundingBoxLeft;
    const w = left + bounds.actualBoundingBoxRight;
    const h = up + bounds.actualBoundingBoxDescent;
    ctx.translate(8, 6);
    ctx.scale(2032 / w, 324 / h);
    ctx.fillText(word, left, up);
    return ctx.canvas;
  }

  // Common texture atlas for motorway signage. All labels remain embedded in the scene.
  function signAtlas() {
    const ctx = picture(1536, 1024);
    const blue = '#0854a2';
    function rect(x, y, w, h, color) {
      ctx.fillStyle = color;
      ctx.fillRect(x, y, w, h);
    }
    function label(str, x, y, size, maxWidth) {
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold ' + size + 'px Arial, sans-serif';
      ctx.fillText(str, x, y, maxWidth);
    }
    function panel(w, h) {
      rect(0, 0, w, h, blue);
      ctx.strokeStyle = '#f2f7ff';
      ctx.lineWidth = 6;
      ctx.strokeRect(10, 10, w - 20, h - 20);
    }
    function arrow(x, y, scale, angle) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);
      ctx.scale(scale, scale);
      ctx.fillStyle = 'white';
      ctx.fill(new Path2D('M0 -78 32 -29 30 -19 8 -34 8 67 -8 67 -8 -34 -30 -19 -32 -29Z'));
      ctx.restore();
    }
    function shield(x, y) {
      ctx.save();
      ctx.translate(x, y);
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 5;
      ctx.stroke(new Path2D('M2 14 67 0 132 14 132 76 67 90 2 76Z'));
      label('8', 45, 70, 72, 50);
      ctx.restore();
    }
    panel(768, 384);
    rect(46, 37, 159, 73, '#167647');
    label('E52', 61, 96, 65, 130);
    shield(252, 29);
    label('Salzburg', 43, 216, 104, 632);
    label('Rosenheim', 44, 315, 91, 549);
    arrow(675, 273, .97, 0);

    ctx.save();
    ctx.translate(768, 0);
    panel(768, 384);
    label('Holzkirchen', 43, 143, 111, 640);
    label('Bad Tölz', 43, 246, 94, 524);
    label('1000 m', 45, 345, 63, 260);
    arrow(646, 274, 1.05, Math.PI * .25);
    ctx.restore();

    ctx.save();
    ctx.translate(0, 384);
    panel(768, 384);
    shield(42, 48);
    label('Salzburg', 218, 132, 85, 397);
    label('Rosenheim', 218, 224, 73, 404);
    label('Irschenberg', 218, 319, 63, 396);
    label('102', 621, 128, 69, 122);
    label('37', 648, 224, 69, 94);
    label('21', 648, 319, 69, 94);
    ctx.restore();

    ctx.beginPath();
    ctx.arc(968, 594, 188, 0, 2 * Math.PI);
    ctx.fillStyle = '#f3f5f6';
    ctx.fill();
    ctx.clip();
    ctx.lineWidth = 17;
    ctx.strokeStyle = '#393b40';
    for (let i = -2; i < 3; i++) {
      ctx.beginPath();
      ctx.moveTo(768 + i * 44, 794);
      ctx.lineTo(1168 + i * 44, 394);
      ctx.stroke();
    }
    return ctx.canvas;
  }

  function scenery() {
    const vertices = [];
    function point(p, u, v, tint, layer) {
      vertices.push(...p, u, v, ...tint, layer);
    }
    function quad(a, b, c, d, tint, layer = 2, uv = [0, 0, 1, 1]) {
      const [x0, y0, x1, y1] = uv;
      point(a, x0, y0, tint, layer);
      point(b, x1, y0, tint, layer);
      point(c, x1, y1, tint, layer);
      point(c, x1, y1, tint, layer);
      point(d, x0, y1, tint, layer);
      point(a, x0, y0, tint, layer);
    }
    const dark = [.095, .116, .14], steel = [.32, .36, .395], light = [.68, .68, .67];
    // Back-to-front tree ribbons follow the changing edge of the forest.
    for (const [offset, height, period, shade] of [[40, 13, 47, .83], [18, 10, 32, .88], [11.5, 3.8, 18, .8]]) {
      for (const side of [-1, 1]) {
        const shift = side < 0 ? .8 : .17;
        const arc = z => Math.sin(z * .039 + side + period);
        const pointAt = (z, top) => {
          const x = offset + 1.88 * arc(z) + Math.cos(z * .115 + shift) * .68;
          const h = height * (1 + .21 * arc(z) + .09 * Math.cos(z * .211 + shift));
          return [side * x, top ? h : 0, z];
        };
        for (let z = 278; z > -4; z -= 4) {
          const amber = .84 + arc(z) * .11;
          quad(pointAt(z - 4, true), pointAt(z, true), pointAt(z, false), pointAt(z - 4, false),
            [amber, shade, shade], 0, [(z - 4) / period + shift, 0, z / period + shift, 1]);
        }
      }
    }
    const canopyCount = vertices.length / 9;
    function upright(x, z, w, h, base, face = steel, side = dark) {
      const dir = x > 0 ? -1 : 1;
      const l = x - w / 2, r = x + w / 2;
      quad([l, base, z], [r, base, z], [r, h, z], [l, h, z], face);
      const near = x + dir * w / 2;
      quad([near, base, z], [near, base, z + w], [near, h, z + w], [near, h, z], side);
    }
    // Rolled W-beam section with an upper return, posts, bolts and delineators.
    const profile = [
      [.405, 0, dark], [.482, .092, [.19,.225,.257]], [.555,.006, [.535,.565,.605]],
      [.633, .092, [.16,.192,.237]], [.706,.006, [.518,.559,.605]],
      [.732,.014, [.735,.755,.766]]
    ];
    for (const side of [-1, 1]) {
      const x = side < 0 ? -6.55 : 8.29;
      for (let i = 0; i < profile.length - 1; i++) {
        const [h0, inset0, shade] = profile[i];
        const [h1, inset1] = profile[i + 1];
        const a = x - side * inset0, b = x - side * inset1;
        quad([a,h0,-4], [a,h0,240], [b,h1,240], [b,h1,-4],
          shade, 1, [-1,i * .5 + .5,60,i * .5 + 1]);
      }
      for (let z = -2; z < 230; z += 2) {
        upright(x + side * .058, z, .135, .728, 0, steel, dark);
      }
      for (let z = 10; z < 230; z += 25) {
        upright(x + side * .192, z, .145, 1.195, 0, light, steel);
        upright(x + side * .192, z - .012, .15, 1.153, .857, dark, dark);
        upright(x + side * .192, z - .032, .063, 1.09, .914, [.979,.968,.834]);
      }
    }
    function panel(x, y, z, width, height, uv) {
      const l = x - width / 2, r = x + width / 2, top = y + height;
      if (uv[0] !== 768 || uv[1] !== 394) {
        quad([l-.022, top+.026, z+.01], [r+.022, top+.026, z+.01], [r+.022, y-.018, z+.01], [l-.022, y-.018, z+.01], dark);
        quad([l, y, z], [r, y, z], [r, y, z+.11], [l, y, z+.11], steel);
      }
      quad([l,top,z], [r,top,z], [r,y,z], [l,y,z], [.92,.92,.9], 3,
        [(uv[0]+1)/1536, (uv[1]+1)/1024, (uv[2]-1)/1536, (uv[3]-1)/1024]);
    }
    const bridge = distance(.332) + 32;
    for (const x of [-7, 8.8]) upright(x, bridge, .42, 6.72, 0);
    quad([-7.21,6.76,bridge], [9.01,6.76,bridge], [9.01,6.09,bridge], [-7.21,6.09,bridge], steel);
    quad([-7.21,6.09,bridge], [9.01,6.09,bridge], [9.01,6.09,bridge+.52], [-7.21,6.09,bridge+.52], dark);
    for (const y of [6.8, 6.11, 6.34]) {
      quad([-7.2,y,bridge-.02], [9,y,bridge-.02], [9,y-.053,bridge-.02], [-7.2,y-.053,bridge-.02], light);
    }
    for (let x = -6.8; x < 8.8; x += 1.2) upright(x, bridge - .046, .05, 6.82, 6.08);
    panel(-1.85, 5.2, bridge - .27, 5.4, 2.7, [0,0,768,384]);
    panel(3.96, 5.2, bridge - .27, 4.68, 2.34, [768,0,1536,384]);
    const kilometer = distance(.594) + 21;
    for (const x of [9.52,12.44]) upright(x, kilometer, .15, 3.23, 0);
    panel(11, 1.62, kilometer - .15, 5.05, 2.54, [0,384,768,768]);
    for (const x of [-7.03,8.985]) {
      for (const z of [distance(.256) + 12, distance(.722) + 14]) {
        upright(x, z, .072, 2.66, 0, light, steel);
        panel(x, 2.19, z - .09, .94, .94, [768,394,1168,794]);
      }
    }
    return {data: new Float32Array(vertices), canopyCount};
  }

  const materials = ['alps', 'asphalt', 'wood'];
  const images = [];
  const decoded = new Set();
  const waiting = new Set();
  let textureFrame = 0, repaint = 0;
  let gl, ground, structures, count, canopyCount, vao, textures;
  let initialized = false, lost = false, poster, title;
  let width = 0, height = 0, quality = 1, frames = 0, frameTime = 0;
  let previousT = -1, previousTime = 0, dirty = true;

  // Static, pre-rendered valley when a device denies WebGL. Use the same 3D projection
  // for the headline, ending on the stripe in the still, including in portrait view.
  function fallback() {
    if (poster) return;
    poster = document.createElement('div');
    poster.className = 'road-fallback';
    poster.setAttribute('aria-hidden', 'true');
    title = document.createElement('strong');
    title.textContent = 'КАЖЕТСЯ';
    poster.append(title);
    stage.append(poster);
  }
  function drawPoster(t, f) {
    poster.style.transform = 'scale(' + (1 + 1.2 * (1 - ease(.02, .26, t))) + ')';
    title.hidden = !f.word;
    if (!f.word) return;
    const {center, axisU, axisV, length, height: size} = f.word;
    const aspect = width / height;
    const k = Math.max(1, aspect / 2);
    const lens = mix(f.lens, .6015 / k, f.landing);
    const project = ([x, y, z]) => {
      const w = z * f.c - y * f.s;
      return [(w * width + x * height / lens) / 2,
        (w - (y * f.c + z * f.s) / lens) * height / 2, 0, w];
    };
    const unitX = length / title.offsetWidth;
    const unitY = size / title.offsetHeight;
    const du = project(axisU.map(q => q * unitX));
    const dv = project(axisV.map(q => -q * unitY));
    const start = project(center.map((q, i) => q - axisU[i] * length * .5 + axisV[i] * size * .5));
    // WebKit can cull transformed glyph layers unless the homogeneous origin has w=1.
    const projection = [...du, ...dv, 0,0,1,0, ...start].map(n => n / start[3]);
    title.style.transform = 'matrix3d(' + projection.join(',') + ')';
    title.style.textShadow = '0 4px 16px rgba(0,0,0,' + (.67 * (1 - f.landing)) + ')';
    title.style.mixBlendMode = f.landing > .98 ? 'lighten' : 'normal';
    title.style.color = 'rgb(' + [255,249,241].map(c => mix(c, 210, f.landing)).join(',') + ')';
  }

  function compile(vs, fs) {
    const program = gl.createProgram();
    function attach(type, code) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, code);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
      gl.deleteShader(shader);
    }
    attach(gl.VERTEX_SHADER, vs);
    attach(gl.FRAGMENT_SHADER, fs);
    gl.linkProgram(program);
    return program;
  }

  function uniforms(program) {
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      throw new Error(gl.getAttachedShaders(program).map(s => gl.getShaderInfoLog(s)).join(' ') + gl.getProgramInfoLog(program));
    }
    gl.useProgram(program);
    const locations = {};
    for (const name of ['lens','eye','speed','wordOrigin','axisU','axisV','wordSize','dash','join']) {
      locations[name] = gl.getUniformLocation(program, name);
    }
    ['alps','paving','grove','signs','glyphs'].forEach((name, i) => {
      const location = gl.getUniformLocation(program, name);
      if (location) gl.uniform1i(location, i);
    });
    return {program, ...locations};
  }

  function upload(slot, source) {
    gl.activeTexture(gl.TEXTURE0 + slot);
    const tex = textures[slot] ||= gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
    gl.generateMipmap(gl.TEXTURE_2D);
    const mode = slot === 1 ? gl.REPEAT : slot === 2 ? gl.MIRRORED_REPEAT : gl.CLAMP_TO_EDGE;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, mode);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, slot === 1 ? gl.REPEAT : gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  }

  // Synchronous low-resolution materials for a cold deep link, a slow decode or
  // an offline texture. They share the same UVs and lighting as the WebP maps.
  function preview(slot) {
    let seed = 891;
    const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    if (slot === 1) {
      const ctx = picture(512, 512);
      const pixels = ctx.createImageData(512, 512);
      const data = pixels.data;
      for (let i = 0; i < data.length; i += 4) {
        seed = (Math.imul(seed, 1664525) + 1013904223) | 0;
        const grit = 18 + (seed >>> 25);
        data[i] = data[i + 1] = data[i + 2] = grit;
        data[i + 3] = 255;
      }
      ctx.putImageData(pixels, 0, 0);
      return ctx.canvas;
    }
    const ctx = picture(480, 200);
    if (slot === 0) {
      const sky = ctx.createLinearGradient(0, 0, 0, 184);
      sky.addColorStop(0, '#234358');
      sky.addColorStop(.42, '#76868e');
      sky.addColorStop(.74, '#f2b38b');
      sky.addColorStop(1, '#ffdeaf');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, 480, 200);
      const sun = ctx.createRadialGradient(408, 117, 3, 408, 117, 93);
      sun.addColorStop(0, '#fffac2');
      sun.addColorStop(.14, '#ffbc68cc');
      sun.addColorStop(1, '#ff9d4800');
      ctx.fillStyle = sun;
      ctx.fillRect(0, 0, 480, 200);
    }
    const layers = slot === 0 ? ['#89817d', '#6a6e71', '#425055', '#2c3b42'] : ['#324334', '#1d301f'];
    layers.forEach((color, i) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(0, 200);
      for (let x = 0; x <= 480; x++) {
        const ridge = 145 + i * 11 - Math.abs(240 - x) * .12;
        const woodland = 150 - x * .25 + 34 * i;
        const profile = slot === 0 ? ridge + random() * 2 : woodland + random() * 35;
        ctx.lineTo(x, profile + Math.sin(x * .046 + i * 3) * 5 + Math.cos(x * .13) * 2);
      }
      ctx.lineTo(480, 200);
      ctx.fill();
    });
    return ctx.canvas;
  }

  // Space late GPU uploads over separate frames, skipping intermediate redraws
  // when several images arrive together. A stopped scroll still gets the final frame.
  function flush() {
    textureFrame = 0;
    if (lost || poster || !waiting.size) return;
    const slot = waiting.values().next().value;
    waiting.delete(slot);
    upload(slot, images[slot]);
    if (waiting.size) textureFrame = requestAnimationFrame(flush);
    else redraw();
  }

  function fetchMaterials() {
    if (images.length || poster) return;
    materials.forEach((name, slot) => {
      const image = images[slot] = new Image();
      image.decoding = 'async';
      image.fetchPriority = 'low';
      image.onload = async () => {
        try { await image.decode(); } catch { if (!image.naturalWidth) return; }
        decoded.add(slot);
        if (lost || !gl || poster) return;
        waiting.add(slot);
        if (!textureFrame) textureFrame = requestAnimationFrame(flush);
      };
      image.src = 'assets/road-' + name + '.webp';
    });
  }

  // Keep the original tracking shot for the tread-to-ground match cut.
  // Position the landing relative to the photographed lane, including portrait crops.
  const plate = new Image();
  const label = document.createElement('strong');
  plate.alt = '';
  plate.className = 'viaduct';
  label.className = 'lane-word';
  label.textContent = 'КАЖЕТСЯ.';
  label.setAttribute('aria-hidden','true');
  stage.append(plate,label);
  let pose = 0;
  function interchange(t) {
    pose = t;
    if (!plate.naturalWidth || !width || !height) return false;
    const alpha = ease(.085,.205,t);
    const lift = ease(.08,.38,t);
    const landing = ease(.55,.806,t);
    const scale = Math.max(width/1672,height/941)*(1+.11*ease(.32,1,t)+.7*(1-lift));
    const x = (width-1672*scale)*.405;
    const y = (height-941*scale)*(.92-.19*lift);
    plate.style.transform = 'translate3d('+x+'px,'+y+'px,0) scale('+scale+')';
    plate.style.opacity = alpha;
    const targetX=x+740*scale, targetY=y+852*scale;
    const size = Math.min(width*.78,height*1.1);
    const reach = mix(size,119*scale,landing);
    label.style.opacity = ease(.224,.33,t)*(1-ease(.785,.825,t));
    label.style.transform='translate3d('+mix(width*.5,targetX,landing)+'px,'+mix(height*.57,targetY,landing)+'px,0) translate(-50%,-50%) perspective(900px) rotateZ('+(-116*landing)+'deg) rotateX('+(34*Math.sin(landing*Math.PI))+'deg) scale('+reach/label.offsetWidth+')';
    return alpha===1;
  }
  plate.onload=()=>interchange(pose);
  function prepare() {
    if(!plate.src)plate.src='assets/autobahn.webp';
    if (initialized || lost) return;
    initialized = true;
    gl = window.lightMode ? null : canvas.getContext('webgl2', {alpha: false, antialias: devicePixelRatio < 1.25 && innerWidth < 2000, powerPreference: 'low-power'});
    if (!gl) {
      fallback();
      return;
    }
    try {
      fetchMaterials();
      const first = compile(screen, surface);
      const second = compile(vertex, roadside);
      const mesh = scenery();
      count = mesh.data.length / 9;
      canopyCount = mesh.canopyCount;
      vao = gl.createVertexArray();
      gl.bindVertexArray(vao);
      const buffer = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(gl.ARRAY_BUFFER, mesh.data, gl.STATIC_DRAW);
      let offset = 0;
      [3, 2, 3, 1].forEach((size, i) => {
        gl.enableVertexAttribArray(i);
        gl.vertexAttribPointer(i, size, gl.FLOAT, false, 36, offset);
        offset += size * 4;
      });
      gl.bindVertexArray(null);
      gl.deleteBuffer(buffer);
      textures = [];
      waiting.clear();
      for (let slot = 0; slot < materials.length; slot++) {
        upload(slot, decoded.has(slot) ? images[slot] : preview(slot));
      }
      upload(3, signAtlas());
      upload(4, lettering());
      if (document.fonts && (!document.fonts.check('800 32px Manrope', 'КАЖЕТСЯ') || document.fonts.status === 'loading')) {
        document.fonts.load('800 32px Manrope', 'КАЖЕТСЯ').then(() => {
          if (lost || !gl || poster) return;
          upload(4, lettering());
          redraw();
        }).catch(() => {});
      }
      ground = uniforms(first);
      structures = uniforms(second);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    } catch (error) {
      console.warn('Autobahn renderer unavailable', error);
      fallback();
    }
  }

  function sizeBuffer() {
    if (!gl || poster || !width || !height) return;
    const mobile = Math.min(width, height) < 730 || matchMedia('(pointer:coarse)').matches;
    const maxPixels = mobile ? 1140000 : 4160000;
    const scale = quality * Math.min(devicePixelRatio || 1, mobile ? 1.9 : 2,
      Math.sqrt(maxPixels / (width * height)), 4096 / Math.max(width, height));
    const w = Math.round(width * scale);
    const h = Math.round(height * scale);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
      gl.viewport(0, 0, w, h);
    }
  }

  function resize() {
    width = stage.clientWidth;
    height = stage.clientHeight;
    sizeBuffer();
    redraw();
  }

  function draw(t) {
    if (!width || !height) return;
    if(interchange(t)) return;
    const f = camera(t, width / height);
    if (poster) {
      drawPoster(t, f);
      return;
    }
    function bind(pass) {
      gl.useProgram(pass.program);
      gl.uniform3f(pass.eye, f.x, f.h, f.z);
      gl.uniform4f(pass.lens, f.aspect, f.lens, f.s, f.c);
      gl.uniform1f(pass.speed, f.speed);
    }
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
    bind(ground);
    gl.uniform1f(ground.dash, marker);
    gl.uniform1f(ground.join, ease(.595, .781, t));
    const w = f.word;
    if (w) {
      gl.uniform3fv(ground.wordOrigin, w.center);
      gl.uniform3fv(ground.axisU, w.axisU);
      gl.uniform3fv(ground.axisV, w.axisV);
      gl.uniform2f(ground.wordSize, w.length, w.height);
    } else {
      gl.uniform2f(ground.wordSize, 0, 0);
    }
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (t <= .115) return;
    bind(structures);
    gl.bindVertexArray(vao);
    gl.enable(gl.BLEND);
    gl.drawArrays(gl.TRIANGLES, 0, canopyCount);
    gl.disable(gl.BLEND);
    gl.enable(gl.DEPTH_TEST);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.drawArrays(gl.TRIANGLES, canopyCount, count - canopyCount);
    gl.bindVertexArray(null);
  }

  function redraw() {
    dirty = true;
    if (!initialized || previousT < 0 || lost || repaint) return;
    // Let the scroll clock draw first. If it has stopped, refresh the current pose once.
    repaint = requestAnimationFrame(() => {
      repaint = 0;
      if (!dirty || lost) return;
      dirty = false;
      draw(previousT);
    });
  }

  function render(t, time) {
    prepare();
    if (!width || !height || !previousTime) resize();
    t = clamp(t);
    if (!dirty && t === previousT) return;
    // Adapt only on consecutive active frames, never increase the workload mid-scroll.
    const delta = time - previousTime;
    if (quality > .66 && delta > 0 && delta < 120 && !poster && !lost) {
      frames++;
      frameTime += delta;
      if (frames === 18) {
        if (frameTime > frames * 23) {
          quality *= .81;
          sizeBuffer();
        }
        frames = frameTime = 0;
      }
    }
    previousTime = time;
    previousT = t;
    dirty = false;
    draw(t);
  }

  canvas.addEventListener('webglcontextlost', event => {
    event.preventDefault();
    lost = true;
    fallback();
    if (previousT >= 0) drawPoster(previousT, camera(previousT, width / height));
  });
  canvas.addEventListener('webglcontextrestored', () => {
    lost = initialized = false;
    poster?.remove();
    poster = null;
    prepare();
    resize();
  });
  window.autobahn = {prepare, resize, render};
})();
