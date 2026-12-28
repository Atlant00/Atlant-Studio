/* APEX Drive • one procedural wheel. Dimensions in outer radii.
 * The axle is X. Angle zero faces +Z, angle pi/2 is the crown.
 * Geometry is static; only the view, wheel angle and light rig change on scroll.
 */
(() => {
  const panel = document.querySelector('.world.tire');
  const canvas = panel?.querySelector('canvas');
  if (!canvas) return;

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
          const f=halfWidth*t;
          const p=[x+depth,r*Math.cos(a)-f*Math.sin(a),r*Math.sin(a)+f*Math.cos(a)];
          pts.push([p,[r,t],BRUSH,ao]);
        }
      }
      mesh.strip(profile.length,segments.length,pts,true,true);
    }
    mesh.lathe([[.282,.040,.43],[.289,.036,.83],[.289,.032,.7],
      [.287,.029,.2],[.287,.001,.12]],DARK,32,.135);
    mesh.lathe([[.287,.022,.49],[.295,.023,.8],[.301,.022],[.306,.018],
      [.306,.015,.7],[.306,.001,.55]],BRUSH,6,.135);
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
    uniform float spin, fill, morph, roll, closeup;
    uniform sampler2D grain, lettering, asphalt, workshop;
    in vec3 P,N;
    in vec4 surface;
    out vec4 color;
    const vec3 cool=vec3(.82,.89,1.);
    const vec3 flame=vec3(1.,.47,.16);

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
      tint+=vec3(.94,.97,1.)*(strip(side+.89,.022,.03)*.9+strip(r.y+.64,.027,.063)*.6);
      tint+=flame*(.24*strip(r.z+.57,.17,.22)+1.4*strip(r.z+.72,.021,.063))
               *smoothstep(-.2,.7,r.x);
      tint+=cool*.15*smoothstep(.71,1.,-r.y);
      return max(tint,vec3(.007));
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
      vec3 c=texture(workshop,.5+st).rgb*vec3(.85,.90,.98);
      if(ray.y<-.001) {
        vec2 ground=camera.xz+(-1.-camera.y)/ray.y*ray.xz;
        vec2 g=ground*vec2(1.7,3.8);
        float contact=exp(-dot(g,g));
        vec2 b=ground*vec2(.73,1.16);
        float occlusion=exp(-dot(b,b));
        float grit=texture(grain,ground*1.7).r;
        c*= (.94+.12*grit)*(1.-.94*contact)*(1.-.61*occlusion);
      }
      return c*(1.-.32*dot(q,q));
    }

    vec3 rubber(vec3 n,vec3 V,float ao,bool wall) {
      vec3 tangent=normalize(vec3(0.,P.z,-P.y));
      vec3 width=cross(tangent,n);
      vec2 uv=surface.xy;
      vec2 st=wall ? vec2(uv.x,uv.y*5.) : vec2(P.x,uv.y*.098175);
      vec3 grit=texture(grain,st*3.).xyz-.5;
      vec3 dust=texture(grain,st*11.).xyz-.5;
      float value=1.+grit.z*.14+dust.z*.12;
      if(wall) {
        vec2 label=vec2(uv.y, (.878-uv.x)/.137);
        vec2 offset=vec2(1./4096.,1./192.);
        float emboss=texture(lettering,label).r;
        vec2 slope=vec2(texture(lettering,label+offset*vec2(1.,0.)).r,
                        texture(lettering,label+offset*vec2(0.,1.)).r)-emboss;
        n=normalize(n-tangent*slope.x*.50+width*slope.y*.52);
        value*=.87+emboss*.31;
      } else {
        // Fine sipes run partway across the shoulder blocks.
        float dx=abs(st.x);
        float mark=uv.y-.44-.73*(dx-.19);
        float f=max(fwidth(mark),.001);
        float section=smoothstep(.100,.119,dx)*(1.-smoothstep(.277,.284,dx));
        float slot=strip(mark,.004,max(.011,f)) * section;
        n=normalize(n+tangent*sign(mark)*slot*.34);
        value*=1.-.66*slot*min(1.,.025/f);
      }
      n=normalize(n+tangent*(grit.x*.093+dust.x*.127)+width*(grit.y*.105+dust.y*.13));
      vec3 R=reflect(-V,n);
      float rim=pow(1.-sat(dot(V,n)),3.);
      float diffuse=.044+.089*max(0.,dot(n,normalize(vec3(-.48,.76,.53))));
      vec3 lit=diffuse*cool;
      lit+=cool*(.28*lobe(R,vec3(-.55,.75,.37),5.)+
                 .46*lobe(R,vec3(-.72,.37,-.43),13.));
      lit+=vec3(.94,.97,1.)*.37*lobe(R,vec3(-.34,.9,.13),37.);
      lit+=vec3(.76,.83,.94)*.16*lobe(R,vec3(.58,.8,-.52),16.);
      lit+=flame*(.37*lobe(R,vec3(.56,.31,-.81),12.)+
                 .32*lobe(R,vec3(.1,-.38,-.88),21.));
      lit+=rim*(cool*.28+flame*.65*smoothstep(.19,.35,P.x));
      return lit*value*ao;
    }

    vec3 metal(vec3 n,vec3 V,float ao,float kind) {
      vec3 R=reflect(-V,n);
      float rim=pow(1.-sat(dot(V,n)),3.);
      float r=length(P.yz);
      float key=.5+.5*dot(n,normalize(vec3(.29,.92,.3)));
      // Filter the narrow studio lights when the highlight spans a subpixel.
      float cone=length(fwidth(R));
      vec3 spec=mix(studio(R),vec3(.39,.42,.46),smoothstep(.15,.95,cone));
      vec3 reflectance=spec*(.72+.75*rim);
      reflectance+=vec3(.98,.99,1.)*strip(R.y-.19,.018,.03)*.74;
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
        base*=.41+face*.9;
        base+=vec3(.024)*sin(r*1190.)*(1.-smoothstep(.001,.0035,fwidth(r)));
        reflectance+=vec3(.81,.87,.96)*strip(abs(surface.y)-.67,.019,.049)*face;
        reflectance*=.31+face*.85;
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
          vec2 p=uv.yx/vec2(.028,.026);
          vec2 l=vec2(abs(p.x)-1.,abs(p.y));
          float d=l.x<-.5 ? abs(l.y-(1.+l.x)*1.732)*.60 : abs(length(l)-1.);
          float edge=max(.025,fwidth(d)*.52);
          float symbol=1.-smoothstep(.15-edge,.15+edge,d);
          return mix(vec3(.035,.05,.07)+reflectance*.25,vec3(1.,1.,1.),symbol);
        }
      } else if(kind<6.5) {
        float tracks=(.022*sin(r*617.)+.013*sin(r*991.))
                      *(1.-smoothstep(.001,.004,fwidth(r)));
        float angle=surface.y*25.+r*5.;
        vec2 holes=vec2((fract(angle)-.5)*.11,(fract(r*20.)-.5)*.05);
        float cut=1.-smoothstep(.006,.011,length(holes));
        base=.55*base+vec3(tracks);
        reflectance*=.25;
        ao*=1.-.93*cut;
      } else {
        reflectance*=.65;
      }
      return (base+reflectance)*ao;
    }

    void main() {
      vec2 screen=gl_FragCoord.xy*invSize;
      if(surface.z<-.5) {
        color=vec4(backdrop(screen),1.);
        return;
      }
      vec3 n=normalize(N), V=normalize(camera-P);
      float ao=surface.w*(.14+.86*smoothstep(-1.,-.51,P.y));
      vec3 rgb=surface.z<1.5 ? rubber(n,V,ao,surface.z>.5) : metal(n,V,ao,surface.z);
      rgb*=fill;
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
      if(morph>0.) {
        vec2 uv=(screen-.5)*vec2(invSize.y/invSize.x,1.)*.3355+.5;
        float grainValue=texture(asphalt,vec2(uv.x,1.-uv.y+roll)).r;
        vec3 road=grainValue*vec3(.54,.55,.60);
        float amount=smoothstep(0.,1.,morph+(grainValue-.29)*.7*morph*(1.-morph));
        rgb=mix(rgb,road,amount);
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
    for (const [build,instances,limit] of [[buildTread,pitchCount,768],[buildCarcass,1,18000],[buildSpokes,5,640]]) {
      const geometry=batch(limit);
      build(geometry);
      parts.push(geometry.upload(gl,instances));
    }
    if(!gl.getProgramParameter(program,gl.LINK_STATUS)) {
      throw new Error(gl.getShaderInfoLog(vs)+' '+gl.getShaderInfoLog(fs)+' '+gl.getProgramInfoLog(program));
    }
    gl.useProgram(program);
    const u={};
    for(const name of ['spin','spacing','projection','centre','view','camera','invSize','fill','morph','roll','closeup']){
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
    const workshop=texture('workshop',3);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([48,48,48,255]));
    const floor=new Image();
    floor.onload=()=>{
      if(gl.isContextLost() || !gl.isTexture(workshop))return;
      gl.activeTexture(gl.TEXTURE3);
      gl.bindTexture(gl.TEXTURE_2D,workshop);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,floor);
      gl.generateMipmap(gl.TEXTURE_2D);
      if(lastT>=0 && lastT<.82)paint(lastT,aspect);
      if(panel.inert && table.getBoundingClientRect().top<innerHeight)update();
    };
    floor.src='assets/garage.webp';
    const asphalt=texture('asphalt',2);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.R8,1,1,0,gl.RED,gl.UNSIGNED_BYTE,new Uint8Array([75]));
    const image=new Image();
    image.onload=()=>{
      if(gl.isContextLost() || !gl.isTexture(asphalt)) return;
      gl.activeTexture(gl.TEXTURE2);
      gl.bindTexture(gl.TEXTURE_2D,asphalt);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.R8,gl.RED,gl.UNSIGNED_BYTE,image);
      gl.generateMipmap(gl.TEXTURE_2D);
      if(lastT>.80) paint(lastT,aspect);
    };
    image.src='assets/road-asphalt.webp';
    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.CULL_FACE);
    const matrix=new Float32Array(9);
    return (t,aspect,warm=false)=>{
      const w=warm?32:canvas.width, h=warm?32:canvas.height;
      gl.viewport(0,0,w,h);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      const vertical=aspect<=.9;
      const frame=Math.min(.655,.82*aspect);
      const lens=2.75;
      const approach=ease(.01,.29,t);
      const leave=ease(.43,.88,t);

      const orbit=ease(.07,.37,t)*(1-ease(.39,.73,t));
      const yaw=orbit*1.12;
      const rise=.13*approach+1.45*ease(.50,.89,t);
      const tilt=.44*ease(.55,.75,t)*(1-ease(.75,.95,t));
      const cos=Math.cos(yaw), sin=Math.sin(yaw);
      const cy=Math.cos(rise), sy=Math.sin(rise);
      const d0=.136;
      const d1=Math.sqrt(1+(lens/frame)**2)-1;
      const d2=Math.min(.162,.24/aspect);
      const d=1+Math.exp(mix(mix(Math.log(d0),Math.log(d1),approach),Math.log(d2),leave));
      const nz=cos*cy, ny=cos*sy;
      const ca=Math.cos(tilt), sa=Math.sin(tilt);
      matrix[0]=cos; matrix[1]=-sin*sy; matrix[2]=-sin*cy;
      matrix[3]=sin*sa; matrix[4]=cy*ca+ny*sa; matrix[5]=-sy*ca+nz*sa;
      matrix[6]=sin*ca; matrix[7]=ny*ca-cy*sa; matrix[8]=nz*ca+sy*sa;
      gl.uniformMatrix3fv(u.view,false,matrix);
      gl.uniform3f(u.camera,sin*d,ny*d,nz*d);
      gl.uniform2f(u.projection,lens/aspect,lens);
      gl.uniform2f(u.centre,0,(vertical?-.048:0)*approach*(1-leave));
      gl.uniform2f(u.invSize,1/w,1/h);
      gl.uniform1f(u.spin,.45*(1-ease(.01,.37,t))-2.22*ease(.43,1.12,t)+manualSpin);
      gl.uniform1f(u.fill,.41+.59*ease(.05,.24,t));
      gl.uniform1f(u.closeup,1-ease(.025,.185,t));
      gl.uniform1f(u.morph,ease(.819,.982,t));
      // The next camera travels at ten metres per unit of road progress.
      // Match the exact 2 m asphalt repeat over the 2% overlap of both scenes.
      gl.uniform1f(u.roll,(.98165-t)*5*.218/.22);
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
    const w=panel.clientWidth, h=panel.clientHeight;
    if(!w || !h) return;
    if(width===w && height===h && !dirty) return;
    width=w; height=h; aspect=w/h;
    scale=Math.min(Math.max(1.35,devicePixelRatio||1),2.1,Math.sqrt(2450000/(w*h)));
    size();
  }
  function initialize() {
    if(attempted) return;
    attempted=true;
    const gl=canvas.getContext('webgl2',{alpha:false,antialias:true,powerPreference:'default'});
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
    // app.js calls this at idle. A 32px offscreen pass with one instance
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
  // The small viewer uses the same scene without reserving another WebGL context.
  const table=document.querySelector('.turntable');
  const knob=document.querySelector('#spin');
  const preview=table.querySelector('canvas');
  const ctx=preview.getContext('2d');
  let drag, requested;
  function refreshPreview(){
    requested=0;
    initialize();
    if(!paint) {
      knob.parentElement.hidden=true;
      table.style.cursor='default';
      return;
    }
    if(!panel.inert && !window.lightMode) return;
    if(!width) resize();
    const w=preview.width=Math.min(1200,Math.round(table.clientWidth*2));
    const h=preview.height=Math.round(w*table.clientHeight/table.clientWidth);
    manualSpin=Number(knob.value)*TAU/360;
    paint(.39,w/h);
    ctx.drawImage(canvas,0,0,w,h);
    manualSpin=0;
    if(!panel.inert && lastT>=0)paint(lastT,aspect);
    dirty=true;
  }
  function update(){
    if(!requested) requested=requestAnimationFrame(refreshPreview);
  }
  new IntersectionObserver(([entry])=>{if(entry.isIntersecting) update()}).observe(table);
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
  window.wheelScene={prepare,render,resize};
})();
