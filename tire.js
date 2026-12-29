/* APEX Drive • one procedural wheel. Dimensions in outer radii.
 * The axle is X. Angle zero faces +Z, angle pi/2 is the crown.
 * Geometry is static; only the view, wheel angle and light rig change on scroll.
 */
(() => {
  // Share the geometry and shadow pass between the parked wheel, the
  // draggable preview and the offline camera renderer.
  const table=document.querySelector('.turntable');
  const stage=document.querySelector('.tire > canvas');
  if(stage) setup(stage,stage.classList.contains('wheel-live'));
  if(table && (!stage || stage.classList.contains('wheel-live'))) setup(table.querySelector('canvas'),false);

  function setup(canvas, live) {
  if(!canvas) return;
  const panel=canvas.parentElement;
  let keyShift=0, garageReady=false;

  const TAU = Math.PI * 2;
  const pitchCount = 64;
  const pitch = TAU / pitchCount;
  const mix = (a, b, t) => a + (b - a) * t;
  const ease = (lo, hi, t) => {
    const x = Math.max(0, Math.min(1, (t - lo) / (hi - lo)));
    return x * x * (3 - 2 * x);
  };
  const normalize = ([x,y,z]) => {
    const k = 1 / (Math.hypot(x,y,z) || 1);
    return [x*k,y*k,z*k];
  };
  const cross = (a,b) => normalize([
    a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]
  ]);
  const delta = (a,b) => [a[0]-b[0], a[1]-b[1], a[2]-b[2]];

  // Materials: moulded tread, sidewall, graphite, milled face, satin alloy,
  // recess, drilled rotor and hub. Last vertex component is cavity light.
  const TREAD=0, WALL=1, GRAPHITE=2, EDGE=3, BRUSH=4, DARK=5, DISC=6, HUB=7;

  // Build three indexed geometry batches. One tread pitch is instanced 64
  // times and the twin spoke + lug group five times. No objects per block.
  function batch(limit) {
    const vertices=new Float32Array(limit*10);
    const indices=new Uint16Array(limit*6);
    let cursor=0, count=0;
    function quad(s,cols,flip) {
      const t=s+cols;
      indices[count++]=s;
      indices[count++]=flip?t:s+1;
      indices[count++]=flip?s+1:t;
      indices[count++]=flip?t:s+1;
      indices[count++]=t+1;
      indices[count++]=flip?s+1:t;
    }
    function strip(cols, rows, points, closed=false, flip=false) {
      const base=cursor/10;
      for(let j=0; j<rows; j++) for(let i=0; i<cols; i++) {
        const k=j*cols+i;
        const [p,uv,kind,ao]=points[k];
        const left=closed && i===0 ? k+cols-2 : k-(i>0?1:0);
        const right=closed && i===cols-1 ? k-cols+2 : k+(i<cols-1?1:0);
        const a=normalize(delta(p,points[left][0]));
        const b=normalize(delta(points[right][0],p));
        const u=[a[0]+b[0],a[1]+b[1],a[2]+b[2]];
        const v=delta(points[k+(j<rows-1?cols:0)][0],points[k-(j>0?cols:0)][0]);
        const n=flip ? cross(v,u) : cross(u,v);
        vertices.set(p,cursor);
        vertices.set(n,cursor+3);
        vertices.set(uv,cursor+6);
        vertices[cursor+8]=kind;
        vertices[cursor+9]=ao;
        cursor+=10;
        if(i+1<cols && j+1<rows) quad(base+k,cols,flip);
      }
    }

    function lathe(profile, material, sides=144, offset=0) {
      // Calculate normals only once for the axial profile, then revolve
      // them. Avoid constructing thousands of temporary point arrays.
      const cols=profile.length;
      const normals=profile.map(([x,r],i)=>{
        const [x0,r0]=profile[Math.max(0,i-1)];
        const [x1,r1]=profile[Math.min(cols-1,i+1)];
        const a=Math.hypot(x-x0,r-r0)||1, b=Math.hypot(x1-x,r1-r)||1;
        return normalize([(r0-r)/a+(r-r1)/b,(x-x0)/a+(x1-x)/b,0]);
      });
      for(let j=0; j<=sides; j++) {
        const angle=TAU*j/sides, s=Math.sin(angle), c=Math.cos(angle);
        for(let i=0;i<cols;i++) {
          const point=profile[i], n=normals[i], r=point[1];
          if(i+1<cols && j<sides) quad(cursor/10,cols,false);
          vertices[cursor++]=point[0];
          vertices[cursor++]=offset+r*s;
          vertices[cursor++]=r*c;
          vertices[cursor++]=n[0];
          vertices[cursor++]=n[1]*s;
          vertices[cursor++]=n[1]*c;
          vertices[cursor++]=r;
          vertices[cursor++]=j/sides;
          vertices[cursor++]=material;
          vertices[cursor++]=point[2]??1;
        }
      }
    }

    function upload(gl, instances) {
      if(cursor>vertices.length || count>indices.length) throw Error('Wheel geometry capacity');
      const vao=gl.createVertexArray();
      gl.bindVertexArray(vao);
      const data=gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER,data);
      gl.bufferData(gl.ARRAY_BUFFER,vertices.subarray(0,cursor),gl.STATIC_DRAW);
      for(const [loc,size,offset] of [[0,3,0],[1,3,3],[2,4,6]]) {
        gl.enableVertexAttribArray(loc);
        gl.vertexAttribPointer(loc,size,gl.FLOAT,false,40,offset*4);
      }
      const elements=gl.createBuffer();
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,elements);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,indices.subarray(0,count),gl.STATIC_DRAW);
      gl.bindVertexArray(null);
      return {vao,instances,count};
    }
    return {lathe,strip,upload};
  }

  function buildCarcass(mesh) {
    // Radial crown and deep longitudinal channels.
    const half=[.068,.14,.204,.259,.297,.316,.329,.338,.344];
    const profile=[...half.map(x=>-x).reverse(),0,...half];
    mesh.lathe(profile.map(x=>[x,radius(x)-.024,.17]),TREAD,128);
    const wall=[
      [.329,.920,.3],[.345,.913,.65],[.352,.902],[.358,.885],
      [.361,.877],[.361,.875,.75],[.360,.873,.66],[.362,.871,.92],
      [.366,.852],[.369,.828],[.370,.802],[.369,.775],[.366,.747],
      [.366,.744,.8],[.368,.741],[.368,.738,.75],[.365,.734,.7],
      [.362,.718,.87],[.362,.715,.7],[.365,.711],[.364,.707,.65],
      [.351,.690,.38],[.345,.668,.17],[.326,.655,.14]
    ];
    mesh.lathe(wall,WALL);
    mesh.lathe(wall.slice().reverse().map(([x,r,ao])=>[-x,r,ao]),WALL,96);

    // Rolled rim lip, painted inner barrel and diamond-cut rings.
    mesh.lathe([[-.341,.663,.33],[-.332,.693,.6],[-.303,.696,.3],
      [.337,.697,.3],[.353,.694,.72],[.360,.690],[.362,.686],
      [.362,.675],[.360,.670,.7],[.354,.665,.84],[.353,.662],
      [.351,.657],[.342,.649,.8],[.339,.642,.65],[.336,.638,.35],
      [.320,.636,.65],[.294,.628,.7],[.17,.617,.38],[.123,.617,.3],
      [.11,.636,.2],[-.312,.636,.6],[-.341,.649,.8],[-.341,.663,.33]],GRAPHITE);
    mesh.lathe([[.355,.695],[.360,.693],[.363,.688],[.363,.684],[.361,.681]],EDGE);
    mesh.lathe([[.353,.666],[.355,.663],[.354,.658],[.350,.655]],BRUSH);
    mesh.lathe([[.319,.638],[.316,.635],[.308,.634],[.307,.636]],EDGE);
    mesh.lathe([[.172,.51,.28],[.178,.548,.5],[.187,.550,.7],[.192,.544,.7],
      [.192,.526,.8],[.192,.26,.7],[.192,.24,.4],[.188,.235,.28]],DISC);
    mesh.lathe([[.172,.270,.42],[.204,.264,.67],[.208,.252,.58],
      [.201,.241,.56],[.210,.229,.35],[.210,.0001,.35]],DARK,88);

    // Turned grooves catch the strip lights at grazing angles.
    for(const rim of [.724,.731,.860,.866]){
      const x=rim>.8?.366:.365;
      mesh.lathe([[x-.001,rim+.003,.55],[x+.002,rim+.002],[x+.003,rim],
        [x+.002,rim-.001],[x-.001,rim-.002,.5]],WALL,160);
    }
    mesh.lathe([[.189,.509,.2],[.194,.509],[.195,.503],[.193,.499,.5]],BRUSH,120);
    mesh.lathe([[.191,.278,.5],[.194,.275],[.193,.266],[.191,.264,.4]],EDGE,120);
    // Recessed centre, centre cap and its polished retaining ring.
    mesh.lathe([[.202,.185,.3],[.265,.193,.65],[.275,.194,.76],[.283,.190],
      [.286,.179],[.286,.106],[.285,.094,.8],[.275,.09,.5],[.273,.001,.34]],HUB,88);
    mesh.lathe([[.276,.091,.66],[.289,.089],[.295,.086],[.296,.083],[.295,.080]],EDGE,64);
    mesh.lathe([[.294,.081,.68],[.298,.079],[.302,.069],[.304,.001]],DARK,64);
  }

  function radius(x) {
    const t=Math.abs(x)/.348;
    return 1-.028*t*t-.061*t**10;
  }

  function buildTread(mesh) {
    // Each island has rounded shoulders, a groove floor and staggered,
    // swept water channels. Depth is geometric, even at grazing angles.
    const U=[0,.024,.046,.078,.20,.36,.52,.68,.82,.922,.954,.976,1];
    const V=[0,.025,.048,.083,.31,.52,.74,.917,.952,.975,1];
    for(const [x1,x2,shift,side] of [
      [-.349,-.215,.1,-2],[-.194,-.078,.46,-1],[-.058,.058,.02,0],
      [.078,.194,.10,1],[.215,.349,.64,2]
    ]){
      const pts=[];
      for(const v of V) for(const u of U) {
        const x=mix(x1,x2,u);
        const a=Math.abs(side);
        const outer=side>0?u:1-u;
        const s=Math.min(u,1-u), t=Math.min(v,1-v);
        const shoulder=a===2;
        const edge=shoulder ? 1-ease(.74,1,outer)*.3 : 1;
        // Continue the diagonal folds of the SONIQ cushion into the centre rib.
        const curve=a===0 ? .81*u-.1*u*u-.58 :
          (shoulder ? -.82*outer+.65*outer*outer : -.56*outer+.12*outer*outer);
        const width=a===0 ? .010 : shoulder ? .093-.052*outer : .067-.058*ease(.24,.86,outer);
        const angle=(shift+curve+mix(width*.5,1-width*.5,v))*pitch;
        const slope=(d)=>.024*Math.max(0,1-d/.026)+.0032*(1-ease(.012,.065,d));
        const cut=Math.min(.026, slope(s)+slope(t));
        const r=radius(x)-cut;
        const ao=mix(.13,1,ease(.0,.053,Math.min(s,t)))*edge;
        pts.push([[x,r*Math.sin(angle),r*Math.cos(angle)],[x,v],TREAD,ao]);
      }
      mesh.strip(U.length,V.length,pts);
    }
  }

  function buildSpokes(mesh) {
    // A forged split Y spoke is swept along a shallow S-shaped centreline.
    // The local profile includes two bright milled facets and dark side cuts.
    const profile=[
      [-.055,-.78,.31],[-.052,-.96,.5],[-.042,-1,.78],[-.010,-1,.92],
      [-.006,-.96,1],[.000,-.78,1],[.001,-.73,.98],[.004,.22,.94],
      [.006,.56,1],[.005,.68,1],[.000,.91,1],[-.005,1,.92],[-.034,1,.7],
      [-.050,.79,.43],[-.055,.66,.28],[-.055,-.78,.31]
    ];
    const segments=[
      [.154,.244,.041,.028],[.183,.251,.044,.031],[.214,.272,.040,.053],
      [.266,.292,.034,.095],[.334,.311,.029,.144],[.437,.321,.025,.194],
      [.545,.319,.026,.239],[.599,.321,.031,.266],[.627,.328,.04,.281],
      [.642,.331,.049,.289],[.651,.332,.05,.290]
    ];
    for (const sign of [-1,1]) {
      const pts=[];
      for (const [r,x,halfWidth,fork] of segments) {
        const a=sign*fork+.074*(r-.17);
        for(const [depth,t,ao] of profile) {
          const f=halfWidth*t*1.19;
          const p=[x+depth,r*Math.cos(a)-f*Math.sin(a),r*Math.sin(a)+f*Math.cos(a)];
          pts.push([p,[r,t],BRUSH,ao]);
        }
      }
      mesh.strip(profile.length,segments.length,pts,true,true);
    }
    mesh.lathe([[.282,.040,.43],[.289,.036,.83],[.289,.032,.7],
      [.287,.029,.2],[.287,.001,.12]],DARK,32,.135);
    mesh.lathe([[.287,.022,.49],[.295,.024,.8],[.301,.023],[.307,.021],
      [.307,.014,.85],[.304,.013,.5],[.296,.012,.16],[.296,.001,.04]],BRUSH,6,.135);
    mesh.lathe([[.201,.014,.3],[.21,.014],[.213,.012],[.213,.009,.49],
      [.208,.008,.18],[.208,.001,.06]],EDGE,12,.237);
  }

  const vertex=`#version 300 es
    precision highp float;
    layout(location=0) in vec3 position;
    layout(location=1) in vec3 normal;
    layout(location=2) in vec4 detail;
    uniform mat3 view;
    uniform vec3 camera;
    uniform vec2 projection, centre;
    uniform float spin, spacing;
    out vec3 P, N;
    out vec4 surface;
    void main() {
      if(spacing < 0.) {
        vec2 xy=vec2((gl_VertexID<<1)&2,gl_VertexID&2)*2.-1.;
        gl_Position=vec4(xy, .99999, 1.);
        surface=vec4(0.,0.,-1.,1.);
        P=N=vec3(0.);
        return;
      }
      float angle=spin+float(gl_InstanceID)*spacing;
      mat2 orbit=mat2(cos(angle),-sin(angle),sin(angle),cos(angle));
      P=vec3(position.x,orbit*position.yz);
      N=vec3(normal.x,orbit*normal.yz);
      vec3 eye=(camera-P)*view;
      gl_Position=vec4(centre*eye.z-eye.xy*projection,eye.z-.024,eye.z);
      surface=detail;
    }`;

  const fragment=`#version 300 es
    precision highp float;
    uniform vec3 camera;
    uniform mat3 view;
    uniform vec2 projection, centre, invSize;
    uniform float spin, fill, closeup;
    uniform sampler2D grain, lettering, workshop, printMap;
    uniform vec4 imprint; // mould angle, lens width, progress and starting radius
    uniform highp sampler2DShadow shadows;
    uniform vec2 lamp;
    // Orthographic key light. Both passes use the same shear along Y.
    // Increase the filter radius away from the contact patch.
    float visibility(vec3 p,float radius,float bias) {
      vec3 uv=vec3(.5+.25*(p.xz-lamp*p.y),.5-.25*p.y-bias);
      if(max(abs(uv.x-.5),abs(uv.y-.5))>.48) return 1.;
      vec2 offset=vec2(radius,0.);
      float sum=0.;
      for(int i=0;i<12;i++){
        offset=mat2(-.73737,.67549,-.67549,-.73737)*offset;
        sum+=texture(shadows,uv+vec3(offset*sqrt((float(i)+.5)/12.),0.));
      }
      return sum/12.;
    }
    in vec3 P,N;
    in vec4 surface;
    out vec4 color;
    const vec3 cool=vec3(.82,.89,1.);
    const vec3 rimLight=vec3(.69,.82,1.);

    float sat(float x) { return clamp(x,0.,1.); }
    float strip(float v,float w,float blur) {
      return 1.-smoothstep(w,w+blur,abs(v));
    }
    float lobe(vec3 direction, vec3 axis, float power) {
      return pow(max(0.,dot(direction,normalize(axis))),power);
    }

    // The softboxes share world space with the wheel, so reflections travel
    // over the spokes and the compound curves as the camera rises.
    vec3 studio(vec3 r) {
      float overhead=dot(r,vec3(-.25,.945,.206));
      float side=dot(r,vec3(-.84,-.13,.527));
      vec3 tint=vec3(.014,.019,.027)+max(r.y,0.)*cool*.073;
      tint+=cool*(.59*smoothstep(.57,.97,overhead)+
              1.24*strip(overhead-.52,.044,.071)+.77*strip(overhead-.41,.009,.023));
      tint+=vec3(.8,.87,1.)*strip(side-.71,.037,.103)*(.43+.56*r.y);
      tint+=vec3(.89,.94,1.)*(strip(side+.89,.022,.03)*.9+strip(r.y+.64,.027,.063)*.6);
      tint+=rimLight*(.24*strip(r.z+.57,.17,.22)+1.4*strip(r.z+.72,.021,.063))
               *smoothstep(-.2,.7,r.x);
      tint+=cool*.15*smoothstep(.71,1.,-r.y);
      // The garage and strip lights are reflected in the clear coat.
      vec2 uv=vec2(.5+atan(r.x,r.z)*.15915,.5-asin(clamp(r.y,-1.,1.))*.31831);
      vec3 room=textureLod(workshop,uv,1.7).rgb;
      vec3 key=normalize(vec3(lamp.x,1.,lamp.y));
      float streak=strip(r.z-key.z,.034,.099)*smoothstep(.2,.82,r.y);
      return .63*tint+room*vec3(.81,.9,1.)*(.22+.33*max(0.,-r.y))
        +cool*(.53*streak+1.6*lobe(r,key,48.));
    }

    vec3 backdrop(vec2 uv) {
      vec2 q=(uv*2.-1.-centre)/projection;
      vec3 ray=view*vec3(q,-1.);
      float ratio=invSize.y/invSize.x;
      // The shutter is at the optical centre. Crop the garage to the lens
      // and project both contact and diffuse shadows on the ground plane.
      vec2 crop=min(vec2(1.),vec2(ratio/1.777,1.777/ratio));
      vec2 st=(uv-.5)*vec2(1.,-1.)*crop;
      float push=smoothstep(.57,1.28,length(camera)-1.);
      st*=.81+.19*push;
      vec3 c=texture(workshop,.5+st).rgb*vec3(.82,.90,1.);
      if(ray.y<-.001) {
        vec2 ground=camera.xz+(-1.-camera.y)/ray.y*ray.xz;
        // A strip light projects each horizontal section of the tyre onto
        // the concrete. Its apparent width grows with the casting height.
        float blocked=0.;
        for(int i=0;i<16;++i){
          float y=(float(i)+.5)/8.;
          vec2 offset=abs(ground+lamp*y)-vec2(.332,sqrt(y*(2.-y)));
          float penumbra=.055+.32*y;
          float d=length(max(offset,0.))+min(max(offset.x,offset.y),0.);
          blocked=max(blocked,1.-smoothstep(-penumbra,penumbra,d));
        }
        vec2 patchDistance=max(abs(ground)-vec2(.23,.042),0.);
        float contact=exp(-dot(patchDistance,patchDistance)*93.);
        vec2 b=ground*vec2(1.47,1.14);
        float occlusion=exp(-dot(b,b));
        float grit=texture(grain,ground*1.7).r;
        float spread=.001+.048*smoothstep(.04,1.55,length(ground));
        float sun=visibility(vec3(ground.x,-1.,ground.y),spread,.0004);
        float shadow=mix(blocked,1.-sun,.23*exp(-dot(ground,ground)*1.6));
        c*=(.95+.10*grit)*(1.-.94*contact)*(1.-.60*occlusion);
        c*=1.-.55*shadow;
      }
      return c*(1.-.32*dot(q,q));
    }

    vec3 rubber(vec3 n,vec3 V,float ao,bool wall) {
      vec3 tangent=normalize(vec3(0.,P.z,-P.y));
      vec3 width=cross(tangent,n);
      vec2 uv=surface.xy;
      // Object-space roughness follows the rotating mould across pitch seams.
      float angle=atan(P.y,P.z)-spin;
      vec2 st=wall ? vec2(uv.x,uv.y*5.) : vec2(P.x,angle*.95492966);
      vec3 grit=texture(grain,st*3.).xyz-.5;
      vec3 dust=texture(grain,st*11.).xyz-.5;
      vec3 pores=texture(grain,st*35.).rgb-.5;
      float mottling=texture(grain,st*vec2(1.7,.32)).r-.5;
      float value=1.+grit.z*.18+dust.z*.29+pores.z*.24+mottling*.12;
      if(wall) {
        vec2 label=vec2(uv.y, (.878-uv.x)/.137);
        vec2 offset=vec2(1./4096.,1./192.);
        float emboss=texture(lettering,label).r;
        vec2 slope=vec2(texture(lettering,label+offset*vec2(1.,0.)).r,
                        texture(lettering,label+offset*vec2(0.,1.)).r)-emboss;
        n=normalize(n-tangent*slope.x*.50+width*slope.y*.52);
        float ribs=sin(uv.y*6031.858)*strip(uv.x-.804,.055,.009);
        float fine=1.-smoothstep(.00024,.001,fwidth(uv.y));
        value*=.92+emboss*.48+ribs*.10*fine*(1.-emboss);
      } else {
        // Fine sipes run partway across the shoulder blocks.
        float dx=abs(st.x);
        float offset=dx<.065?.47:dx<.205?.39:.49;
        float mark=uv.y-offset-.98*(dx-.19)+.056*sin(dx*62.+1.8);
        float lead=uv.y-.16-.27*sin((dx-.062)*13.);
        float tail=uv.y-.71+.10*sin(dx*31.);
        float f=max(fwidth(mark),.001);
        float section=smoothstep(.083,.103,dx)*(1.-smoothstep(.280,.304,dx));
        float other=mix(lead,tail,step(.218,dx));
        float second=smoothstep(.147,.164,dx)*(1.-smoothstep(.284,.31,dx));
        float slot=strip(mark,.007,max(.012,f))*section;
        float detail=strip(other,.004,max(.008,f))*second;
        float lip=strip(abs(mark)-.022,.003,max(.009,f))*section;
        n=normalize(n+tangent*(sign(mark)*(slot*.52-lip*.31)+sign(other)*detail*.44));
        value*=1.-(.78*slot+.65*detail)*min(1.,.026/f);
        // Faint circumference seams, vent marks and directional surface polish.
        float seam=strip(dx-.143,.00042,max(fwidth(dx),.00032));
        vec2 dotUV=vec2(dx-.25,(uv.y-.235)*.099);
        float vent=length(dotUV);
        value+=.22*seam-.36*strip(vent,.0015,.0006)+.14*strip(vent-.002,.00027,.0004);
        value+=.04*sin(6031.*dx+1.9*grit.y)*(1.-smoothstep(.00035,.001,fwidth(dx)));
      }
      n=normalize(n+tangent*(grit.x*.068+dust.x*.102+pores.x*.15)+width*(grit.y*.076+dust.y*.10+pores.y*.14));
      vec3 R=reflect(-V,n);
      float rim=pow(1.-sat(dot(V,n)),3.);
      float diffuse=.052+.118*max(0.,dot(n,normalize(vec3(-.48,.76,.53))));
      vec3 lit=diffuse*cool;
      lit+=cool*(.28*lobe(R,vec3(-.55,.75,.37),5.)+
                 .46*lobe(R,vec3(-.72,.37,-.43),13.));
      lit+=vec3(.88,.94,1.)*.37*lobe(R,vec3(-.34,.9,.13),37.);
      lit+=vec3(.76,.83,.94)*.16*lobe(R,vec3(.58,.8,-.52),16.);
      lit+=rimLight*(.37*lobe(R,vec3(.56,.31,-.81),12.)+
                 .32*lobe(R,vec3(.1,-.38,-.88),21.));
      lit+=rim*(cool*.28+rimLight*.65*smoothstep(.19,.35,P.x));
      lit+=cool*.21*lobe(R,vec3(-.14,.28,.96),9.);
      lit+=cool*.205*lobe(R,vec3(.74,.67,.06),19.);
      vec3 key=normalize(vec3(lamp.x,1.,lamp.y));
      lit+=cool*(.32*lobe(R,key,23.)+.04*max(0.,dot(n,key)));
      return lit*value*ao*.89;
    }

    vec3 metal(vec3 n,vec3 V,float ao,float kind) {
      vec3 R=reflect(-V,n);
      float rim=pow(1.-sat(dot(V,n)),3.);
      float r=length(P.yz);
      float key=.5+.5*dot(n,normalize(vec3(.29,.92,.3)));
      // Filter the narrow studio lights when the highlight spans a subpixel.
      float cone=length(fwidth(R));
      vec3 spec=mix(studio(R),vec3(.39,.42,.46),smoothstep(.15,.95,cone));
      vec3 reflectance=spec*(.63+.62*rim);
      reflectance+=vec3(.91,.97,1.)*strip(R.y-.19,.018,.03)*.74;
      reflectance+=cool*strip(R.x+.22,.014,.018)*.69;
      vec3 base=vec3(.046,.052,.061)+cool*key*.14;
      if(kind<2.5) {
        base*=.62;
      } else if(kind<3.5) {
        base*=1.24;
        reflectance*=1.67;
      } else if(kind<4.5) {
        // Dark recesses, bright machined edges on the spoke faces.
        float face=smoothstep(.72,.93,n.x);
        base*=.28+face*.78;
        base+=vec3(.024)*sin(r*1190.)*(1.-smoothstep(.001,.0035,fwidth(r)));
        reflectance+=vec3(.81,.87,.96)*strip(abs(surface.y)-.67,.019,.049)*face;
        float hairline=texture(grain,vec2(surface.y*2.,r*.55)).r-.5;
        reflectance*=(.28+face*.85)*(1.+hairline*.15);
        if(r>.16 && r<.648) {
          float edge=smoothstep(.5,.85,abs(surface.y))*smoothstep(.18,.62,n.x);
          base*=1.+.22*edge;
          reflectance+=cool*(.14+.24*key)*edge;
        }
      } else if(kind<5.5) {
        base*=.27;
        reflectance*=.47;
        if(r<.068 && P.x>.296) {
          vec2 uv=mat2(cos(spin),sin(spin),-sin(spin),cos(spin))*P.yz;
          // Signed distance to a rounded lemniscate in hub coordinates.
          vec2 p=uv.yx/vec2(.028,.024);
          vec2 l=vec2(abs(p.x)-1.,abs(p.y));
          float d=l.x<-.6 ? abs(l.y-(1.+l.x)*2.)*.47 : abs(length(l)-1.);
          float edge=max(.025,fwidth(d)*.52);
          float symbol=1.-smoothstep(.15-edge,.15+edge,d);
          return mix(vec3(.035,.05,.07)+reflectance*.25,vec3(1.,1.,1.),symbol);
        }
      } else if(kind<6.5) {
        float tracks=(.026*sin(r*1117.)+.023*sin(r*891.))
                      *(1.-smoothstep(.001,.004,fwidth(r)));
        float angle=surface.y*25.+r*5.2;
        vec2 holes=vec2((fract(angle)-.5)*.11,(fract((r-.005)*20.)-.5)*.05);
        float width=length(holes);
        float cut=1.-smoothstep(.005,.009,width);
        float bevel=strip(width-.009,.0006,.002);
        float flare=pow(abs(dot(P.yz/r,vec2(.34,.94))),5.);
        float face=smoothstep(.269,.281,r)*(1.-smoothstep(.49,.504,r));
        base=vec3(.20,.208,.22)+vec3(tracks+.25*flare+.13*bevel);
        reflectance*=.16;
        ao*=(1.-.96*cut)*(.39+.61*face);
      } else {
        reflectance*=.65;
      }
      vec3 c=(base+reflectance)*ao;
      // Preserve highlights on the milled edges without clipping broad faces.
      vec3 excess=max(c-.69,vec3(0.));
      return min(c,.69)+excess/(1.+excess*3.1);
    }

    void main() {
      vec2 screen=gl_FragCoord.xy*invSize;
      if(surface.z<-.5) {
        color=vec4(imprint.z>0. ? vec3(.012,.017,.024) : backdrop(screen),1.);
        return;
      }
      vec3 n=normalize(N), V=normalize(camera-P);
      float ao=surface.w*(.14+.86*smoothstep(-1.,-.51,P.y));
      vec3 rgb=surface.z<1.5 ? rubber(n,V,ao,surface.z>.5) : metal(n,V,ao,surface.z);
      float facing=dot(n,normalize(vec3(lamp.x,1.,lamp.y)));
      float direct=visibility(P+n*.003,.0019,.00065);
      float strength=surface.z==6. ? .70 : (surface.z<1.5 ? .30 : .43);
      rgb*=fill*(1.-strength*(1.-direct)*smoothstep(-.1,.24,facing));
      if(closeup>0.) {
        // Carry the soft highlight and angled grain across the cut into rubber.
        // Coordinates rotate with the mould, keeping the texture fixed on the tread.
        vec2 st=vec2(P.x,P.y*cos(spin)-P.z*sin(spin));
        vec2 fold=mat2(.84,-.54,.54,.84)*st;
        float leather=texture(grain,fold*vec2(2.,16.)).x-.5;
        float dust=texture(grain,st*37.).y-.5;
        vec2 d=(screen-vec2(.35,.68))*vec2(3.9,1.9);
        float softbox=exp(-dot(d,d));
        vec3 light=vec3(.96,.98,1.)*(.041+.124*softbox+.067*leather+.05*dust);
        rgb+=closeup*light*ao;
      }
      if(imprint.z>0.){
        // The print is fixed to the rotating compound, not the camera.
        // Project the whole word across the crown with cylindrical UVs.
        float travel=imprint.z;
        float angle=atan(P.y,P.z)-spin-imprint.x;
        // Project once from the first camera in mould space. Even the
        // bottoms of the channels are registered at the first readable pose.
        float radius=length(P.yz);
        float depth=imprint.w*cos(.30078125)-radius*cos(angle);
        float up=radius*sin(angle)-imprint.w*sin(.30078125);
        vec2 uv=vec2(P.x,-up*4.)/(depth*imprint.y)+.5;
        float ink=texture(printMap,uv).r;
        vec2 dd=vec2(.0006,.0024);
        float bevel=texture(printMap,uv+dd).r-texture(printMap,uv-dd).r;
        // A strip light crosses the raised lettering in mould space.
        float strip=uv.x+.14*(uv.y-.5)-mix(-.38,1.42,smoothstep(.06,.47,travel));
        float rim=exp(-116.*strip*strip);
        float sheen=.5+.5*cos(strip*6.);
        float dark=smoothstep(.32,.57,travel);
        float body=(.78+.22*surface.w)*(.53+.37*sheen);
        vec3 silver=vec3(.86,.917,1.)*body+rim*vec3(.42,.43,.45)+rgb*.17;
        vec3 pigment=mix(silver,rgb*.33+vec3(.007,.009,.012),dark);
        float printed=smoothstep(.001,.12,travel);
        rgb=mix(rgb,pigment,ink*printed)+bevel*printed*.16*cool;
      }
      color=vec4(rgb,1.);
    }`;

  // Bake just the height of the raised tyre lettering. The shader lights it
  // from the same world-space sources as the surrounding sidewall.
  function mould() {
    const atlas=document.createElement('canvas');
    atlas.width=4096;
    atlas.height=192;
    const c=atlas.getContext('2d',{alpha:false});
    c.fillStyle='#000';
    c.fillRect(0,0,4096,192);
    c.textAlign='center';
    c.textBaseline='middle';
    c.fillStyle='#fff';
    const line=(x,y,text,height,width,skew=0)=>{
      c.save();
      c.font='900 '+height+'px Arial, sans-serif';
      c.translate(x,y);
      c.transform(width/c.measureText(text).width,0,skew,1,0,0);
      c.fillText(text,0,0);
      c.restore();
    };
    line(1024,94,'ATLANT',108,540,-.15);
    line(1450,91,'SPORT',62,212,-.17);
    line(3072,97,'265 / 35 ZR 19',83,720);
    line(500,78,'SPORT  01',44,271,-.15);
    line(500,119,'RADIAL  •  TUBELESS',26,270);
    line(2260,80,'TREADWEAR  280',27,201);
    line(2260,116,'TRACTION AA',24,164);
    line(2580,94,'XL',42,73);
    line(104,102,'M + S',40,100);
    line(1919,80,'OUTSIDE',36,192);
    line(1919,119,'98 Y     EXTRA LOAD',27,193);
    line(3808,88,'ROTATION    ▸',34,236);
    for(const x of [62,278,1640,2134,2260,2380,2500,3524,3984]) {
      for(let i=0;i<5;i++) {
        const xx=x+8*i;
        c.fillRect(xx,51+i*3,3,86-i*6);
      }
    }
    for(let i=0;i<512;i++) c.fillRect(8*i,3,2,i%8===0?19:8);
    c.fillRect(0,168,4096,3);
    return atlas;
  }

  function printAtlas() {
    const atlas=document.createElement('canvas');
    atlas.width=2048;
    atlas.height=512;
    const c=atlas.getContext('2d',{alpha:false});
    c.fillStyle='#fff';
    c.font='800 430px Manrope, sans-serif';
    const word='КАЖЕТСЯ.';
    const metrics=c.measureText(word);
    c.translate(1024,256);
    c.scale(1980/metrics.width,1);
    c.textAlign='center';
    c.fillText(word,0,(metrics.actualBoundingBoxAscent-metrics.actualBoundingBoxDescent)*.5);
    return atlas;
  }

  function renderer(gl) {
    const program=gl.createProgram();
    function attach(type,source) {
      const shader=gl.createShader(type);
      gl.shaderSource(shader,source);
      gl.compileShader(shader);
      gl.attachShader(program,shader);
      gl.deleteShader(shader);
      return shader;
    }
    const vs=attach(gl.VERTEX_SHADER,vertex);
    const fs=attach(gl.FRAGMENT_SHADER,fragment);
    gl.linkProgram(program);
    const parts=[];
    // Draw the raised tread first. Early depth testing can skip the rubber
    // backing and metal behind it during the full-screen macro shots.
    for (const [build,instances,limit] of [[buildTread,pitchCount,768],[buildCarcass,1,28000],[buildSpokes,5,850]]) {
      const geometry=batch(limit);
      build(geometry);
      parts.push(geometry.upload(gl,instances));
    }
    if(!gl.getProgramParameter(program,gl.LINK_STATUS)) {
      throw new Error(gl.getShaderInfoLog(vs)+' '+gl.getShaderInfoLog(fs)+' '+gl.getProgramInfoLog(program));
    }
    gl.useProgram(program);
    // A real depth pass reuses the tyre, split spokes and bolt instances.
    const depth=gl.createProgram();
    function depthShader(type,source) {
      const shader=gl.createShader(type);
      gl.shaderSource(shader,source);
      gl.compileShader(shader);
      gl.attachShader(depth,shader);
      gl.deleteShader(shader);
    }
    depthShader(gl.VERTEX_SHADER,`#version 300 es
      layout(location=0) in vec3 position;
      uniform float spacing, spin;
      uniform vec2 lamp;
      void main(){
        float a=spin+float(gl_InstanceID)*spacing;
        vec3 p=vec3(position.x,mat2(cos(a),-sin(a),sin(a),cos(a))*position.yz);
        gl_Position=vec4((p.xz-lamp*p.y)*.5,-p.y*.5,1.);
      }`);
    depthShader(gl.FRAGMENT_SHADER,`#version 300 es
      precision highp float;
      void main(){}`);
    gl.linkProgram(depth);
    if(!gl.getProgramParameter(depth,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(depth));
    const du={};
    for (const name of ['spin','spacing','lamp']) du[name]=gl.getUniformLocation(depth,name);
    const depthSize=live ? 1536 : 1024;
    const target=gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER,target);
    const depthMap=gl.createTexture();
    gl.activeTexture(gl.TEXTURE3);
    gl.bindTexture(gl.TEXTURE_2D,depthMap);
    gl.texStorage2D(gl.TEXTURE_2D,1,gl.DEPTH_COMPONENT24,depthSize,depthSize);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,depthMap,0);
    gl.drawBuffers([gl.NONE]);
    gl.readBuffer(gl.NONE);
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);
    gl.uniform1i(gl.getUniformLocation(program,'shadows'),3);
    const u={};
    for(const name of ['spin','spacing','projection','centre','view','camera','invSize','fill','closeup','lamp','imprint']){
      u[name]=gl.getUniformLocation(program,name);
    }
    function texture(name,unit) {
      const map=gl.createTexture();
      gl.activeTexture(gl.TEXTURE0+unit);
      gl.bindTexture(gl.TEXTURE_2D,map);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
      gl.uniform1i(gl.getUniformLocation(program,name),unit);
      return map;
    }

    // Repeatable surface grain. Mips suppress shimmer at oblique angles.
    texture('grain',0);
    const noise=new Uint8Array(128*128*3);
    let seed=127;
    for(let i=0;i<noise.length;i++) {
      seed=(Math.imul(seed,1664525)+1013904223)>>>0;
      noise[i]=seed>>>24;
    }
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,128,128,0,gl.RGB,gl.UNSIGNED_BYTE,noise);
    gl.generateMipmap(gl.TEXTURE_2D);
    texture('lettering',1);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.R8,gl.RED,gl.UNSIGNED_BYTE,mould());
    gl.generateMipmap(gl.TEXTURE_2D);
    texture('printMap',4);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    if(!live && panel!==table) gl.texImage2D(gl.TEXTURE_2D,0,gl.R8,gl.RED,gl.UNSIGNED_BYTE,printAtlas());
    else gl.texImage2D(gl.TEXTURE_2D,0,gl.R8,1,1,0,gl.RED,gl.UNSIGNED_BYTE,new Uint8Array([0]));
    gl.generateMipmap(gl.TEXTURE_2D);
    const workshop=texture('workshop',2);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([48,48,48,255]));
    const floor=new Image();
    floor.onload=()=>{
      if(gl.isContextLost() || !gl.isTexture(workshop))return;
      gl.activeTexture(gl.TEXTURE2);
      gl.bindTexture(gl.TEXTURE_2D,workshop);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,floor);
      gl.generateMipmap(gl.TEXTURE_2D);
      garageReady=true;
      if(lastT>=0 && lastT<.82)paint(lastT,aspect);
      if(live && panel.dataset.lit) canvas.classList.add('on');

    };
    floor.src='assets/garage.webp';
    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.CULL_FACE);
    const matrix=new Float32Array(9);
    return (t,aspect,warm=false)=>{
      const w=warm?32:canvas.width, h=warm?32:canvas.height;
      // Continue down to the moving surface after the orbit. Keep the
      // print in the coordinates of the first frame as the lens dives.
      const travel=Math.max(0,Math.min(1,(t-.825)/.175));
      t=Math.min(t,.825);
      const turn=.24*ease(.24,.81,travel)+.42*ease(.57,1,travel);
      const rotation=.31-.43*ease(.01,.48,t)-1.44*ease(.43,1.12,t)+manualSpin+turn;
      const lx=.74+.28*keyShift, lz=-.46+.64*keyShift;
      gl.useProgram(depth);
      gl.bindFramebuffer(gl.FRAMEBUFFER,target);
      gl.viewport(0,0,depthSize,depthSize);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.uniform2f(du.lamp,lx,lz);
      gl.uniform1f(du.spin,rotation);
      gl.disable(gl.CULL_FACE);
      for(const {vao,instances,count} of parts) {
        gl.bindVertexArray(vao);
        gl.uniform1f(du.spacing,TAU/instances);
        gl.drawElementsInstanced(gl.TRIANGLES,count,gl.UNSIGNED_SHORT,0,warm?1:instances);
      }
      gl.enable(gl.CULL_FACE);
      gl.bindFramebuffer(gl.FRAMEBUFFER,null);
      gl.useProgram(program);
      gl.uniform2f(u.lamp,lx,lz);
      gl.viewport(0,0,w,h);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      const vertical=aspect<=.9;
      const frame=vertical ? Math.min(.56,.854*aspect) : Math.min(.82,.62*aspect);
      const lens=2.75;
      const approach=ease(.01,.29,t);
      const leave=ease(.43,.81,t);
      const frameMix=approach*(1-leave);

      const orbit=ease(.07,.37,t)*(1-ease(.39,.73,t));
      const yaw=orbit*1.013;
      const rise=.115*approach+1.4558*ease(.45,.87,t);
      const initialTilt=.44*ease(.55,.75,t)*(1-ease(.75,.95,t));
      const cos=Math.cos(yaw), sin=Math.sin(yaw);
      const cy=Math.cos(rise), sy=Math.sin(rise);
      const d0=.136;
      const d1=Math.sqrt(1+(lens/frame)**2)-1;
      const d2=Math.min(.59,.704/aspect);
      const startD=1+Math.exp(mix(mix(Math.log(d0),Math.log(d1),approach),Math.log(d2),leave));
      const dive=ease(.37,.99,travel);
      const d=1+mix(startD-1,Math.min(.162,.24/aspect),dive);
      const tilt=initialTilt*(1-dive);
      const printAngle=rise-initialTilt-(rotation-turn);
      gl.uniform4f(u.imprint,printAngle,2*aspect*(vertical?.84:.68)/lens,travel,startD);
      const nz=cos*cy, ny=cos*sy;
      const ca=Math.cos(tilt), sa=Math.sin(tilt);
      matrix[0]=cos; matrix[1]=-sin*sy; matrix[2]=-sin*cy;
      matrix[3]=sin*sa; matrix[4]=cy*ca+ny*sa; matrix[5]=-sy*ca+nz*sa;
      matrix[6]=sin*ca; matrix[7]=ny*ca-cy*sa; matrix[8]=nz*ca+sy*sa;
      gl.uniformMatrix3fv(u.view,false,matrix);
      gl.uniform3f(u.camera,sin*d,ny*d,nz*d);
      gl.uniform2f(u.projection,lens/aspect,lens);
      gl.uniform2f(u.centre,vertical?0:.09*frameMix,(vertical?.084:.02)*frameMix);
      gl.uniform2f(u.invSize,1/w,1/h);
      gl.uniform1f(u.spin,rotation);
      gl.uniform1f(u.fill,.41+.59*ease(.05,.24,t));
      gl.uniform1f(u.closeup,1-ease(.025,.185,t));
      for(const {vao,instances,count} of parts) {
        gl.bindVertexArray(vao);
        gl.uniform1f(u.spacing,TAU/instances);
        gl.drawElementsInstanced(gl.TRIANGLES,count,gl.UNSIGNED_SHORT,0,warm?1:instances);
      }
      gl.bindVertexArray(null);
      gl.uniform1f(u.spacing,-1);
      gl.drawArrays(gl.TRIANGLES,0,3);
    };
  }

  let manualSpin=0;
  let paint=null, attempted=false, lastT=-1, aspect=1, dirty=true;
  let width=0, height=0, scale=1, samples=0, elapsed=0, lastTime=0;
  function size() {
    if(!paint || !width || !height) return;
    const w=Math.round(width*scale), h=Math.round(height*scale);
    if(canvas.width!==w) canvas.width=w;
    if(canvas.height!==h) canvas.height=h;
    dirty=true;
  }
  function resize() {
    const vertical=matchMedia('(max-aspect-ratio:7/6)').matches;
    const w=live ? (vertical ? 848 : 1920) : panel.clientWidth;
    const h=live ? (vertical ? 1792 : 1080) : panel.clientHeight;
    if(!w || !h) return;
    if(width===w && height===h && !dirty) return;
    width=w; height=h; aspect=w/h;
    scale=live
      ? Math.min(1,Math.max(panel.clientWidth/w,panel.clientHeight/h)*(devicePixelRatio||1))
      : Math.min(Math.max(1.35,devicePixelRatio||1),2.1,Math.sqrt(2450000/(w*h)));
    size();
  }
  function initialize() {
    if(attempted) return;
    attempted=true;
    const gl=canvas.getContext('webgl2',{
      alpha:false,antialias:true,powerPreference:'default',
      // Software rasterizers should keep the baked shadow pass in the
      // full-screen shot. The small interactive viewer still works.
      failIfMajorPerformanceCaveat:live
    });
    if(!gl) {
      panel.classList.add('wheel-fallback');
      return;
    }
    try {
      paint=renderer(gl);
      dirty=true;
      resize();
    } catch(error) {
      panel.classList.add('wheel-fallback');
      console.warn('APEX 3D',error);
    }
  }
  function prepare() {
    if(attempted) return;
    initialize();
    // A 32px offscreen pass with one instance
    // per batch warms WebKit's first-draw pipelines before the transition.
    if(paint && width && height) paint(0,aspect,true);
  }
  function render(t,time) {
    initialize();
    if(!dirty && t===lastT) return;
    lastT=t;
    dirty=false;
    if(!paint) {
      const zoom=1+3.1*(1-ease(0,.27,t))+3.8*ease(.47,1,t);
      panel.style.setProperty('--wheel-zoom',zoom.toFixed(3));
      return;
    }
    if(!width) resize();
    if(!width) return;
    const interval=time-lastTime;
    lastTime=time;
    if(interval>0 && interval<80) {
      elapsed+=interval;
      if(++samples===30) {
        if(elapsed>690 && scale>.8) {
          scale=Math.max(.8,scale*.83);
          size();
        }
        samples=elapsed=0;
      }
    }
    paint(t,aspect);
    panel.classList.remove('wheel-fallback');
  }
  canvas.addEventListener('webglcontextlost',(event)=>{
    event.preventDefault();
    panel.classList.add('wheel-fallback');
    paint=null;
    dirty=true;
  });
  canvas.addEventListener('webglcontextrestored',()=>{
    attempted=false;
    if(lastT>=0) render(lastT,performance.now());
  });
  if(live) {
    // Match the exact lens and aspect of the last video frame. Only the
    // lighting moves after the camera settles. Stop once the softbox rests.
    let frame=0, shown=false, start=0, aim=0;
    const reduced=matchMedia('(prefers-reduced-motion:reduce)');
    function relight(now) {
      frame=0;
      if(!shown || document.hidden) return;
      resize();
      const p=Math.min(1,(now-start)/1650);
      const target=p<1 ? -.27*Math.sin(Math.PI*p) : aim;
      keyShift+=(target-keyShift)*.32;
      dirty=true;
      render(.37,now);
      if(!paint) return;
      if(garageReady) canvas.classList.add('on');
      if(p<1 || Math.abs(target-keyShift)>.015) {
        frame=requestAnimationFrame(next=>{
          // Software WebGL can be several frames behind. Skip intermediate
          // lighting samples instead of queuing work ahead of the next swipe.
          if(next-now>105) {
            keyShift=aim;
            start=next-1650;
          }
          relight(next);
        });
      }
    }
    function hide() {
      shown=false;
      delete panel.dataset.lit;
      cancelAnimationFrame(frame);
      frame=0;
      canvas.classList.remove('on');
    }
    function show() {
      if(window.lightMode || reduced.matches || shown) return;
      shown=true;
      panel.dataset.lit='true';
      start=performance.now();
      keyShift=0;
      aim=0;
      frame=requestAnimationFrame(relight);
    }
    window.wheelLights={show,hide};
    addEventListener('pointermove',e=>{
      if(!shown || e.pointerType!=='mouse') return;
      aim=e.clientX/innerWidth*2-1;
      if(!frame) frame=requestAnimationFrame(relight);
    },{passive:true});
    return;
  }
  window.wheelScene={prepare,render,resize};
  if(panel!==table) return;
  const knob=document.querySelector('#spin');
  let drag, requested;
  function refreshPreview(){
    requested=0;
    initialize();
    if(!paint) {
      knob.parentElement.hidden=true;
      table.style.cursor='default';
      return;
    }
    resize();
    manualSpin=Number(knob.value)*TAU/360;
    keyShift=Math.sin(manualSpin)*.68;
    dirty=true;
    render(.37,performance.now());
  }
  function update(){
    if(!requested) requested=requestAnimationFrame(refreshPreview);
  }
  let visible=false;
  new IntersectionObserver(([entry])=>{
    visible=entry.isIntersecting;
    if(visible)update();
  }).observe(table);
  new ResizeObserver(()=>{if(visible)update()}).observe(table);
  knob.addEventListener('input',update);
  table.addEventListener('pointerdown',e=>{
    drag=[e.clientX,Number(knob.value)];
    table.setPointerCapture(e.pointerId);
  });
  table.addEventListener('pointermove',e=>{
    if(!drag) return;
    knob.value=(drag[1]+(e.clientX-drag[0])*1.3+3600)%360;
    update();
  });
  table.onlostpointercapture=()=>drag=null;
  }
})();
