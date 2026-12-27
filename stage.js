// Draws a printed part as a line drawing above a cut height and as solid plastic below it. Plain WebGL2, no libraries.
//   const s = PartStage(canvas); s.set({ id: "10318", H: 0..1 printed, tilt: 0 on the printer .. 1 on the wall, yaw, pitch, ... })
(() => {
  const VS = `#version 300 es
  in vec3 p, n, s, o; in float t; uniform mat3 R, M; uniform vec3 C, L; uniform float Q, S, D; uniform vec2 K, T; centroid out vec3 V, N, P; centroid out float Z; out float tint; invariant gl_Position;      // s, o, t: size, place and shade of each copy, for pieces repeated many times
  void main(){ P=p*Q*s+o; tint=t; vec3 m=M*P+L; Z=m.z; N=R*(M*(n/s)); vec3 q=R*(m-C)*S; V=q; float d=D-q.z;
    gl_Position=vec4(q.x*D*K.x+T.x*d, q.y*D*K.y+T.y*d, (41.*d-80.)/39., d); }`;
  // First pass: every pixel's surface direction and piece number, so the next pass can look at its neighbours.
  const FG = `#version 300 es
  precision highp float; centroid in vec3 N; centroid in float Z; uniform float H, O; out vec4 o; void main(){ if(Z>H) discard; o=gl_FrontFacing?vec4(normalize(N)*.5+.5,O):vec4(.5,.5,1.,0.); }`;
  const FS = `#version 300 es
  precision highp float; precision highp sampler2DShadow; centroid in vec3 V, N, P; centroid in float Z; in float tint; uniform vec4 cell; uniform vec3 A, G, E, F; uniform float H, W, O, S, D, X, U; uniform vec2 K, T, J0; uniform mat3 R, B, M;
  uniform sampler2DShadow Y; uniform highp sampler2D I, J; out vec4 o;
  vec3 seen(ivec2 q, vec2 s){ float d=80./(41.-39.*(texelFetch(J,q,0).r*2.-1.)); vec2 c=(vec2(q)+.5)/s*2.-1.; return vec3((c-T)*d/(D*K),D-d); }
  float ign(){ return fract(52.9829189*fract(dot(floor(gl_FragCoord.xy)+J0,vec2(.06711056,.00583715)))); }
  float hash(vec3 q){ q=fract(q*.3183099+.1); q*=17.; return fract(q.x*q.y*q.z*(q.x+q.y+q.z)); }
  float noise(vec3 q){ vec3 i=floor(q), f=fract(q); f*=f*(3.-2.*f); vec2 u=vec2(0,1);
    return mix(mix(mix(hash(i),hash(i+u.yxx),f.x),mix(hash(i+u.xyx),hash(i+u.yyx),f.x),f.y),mix(mix(hash(i+u.xxy),hash(i+u.yxy),f.x),mix(hash(i+u.xyy),hash(i+u.yyy),f.x),f.y),f.z); }
  // a softbox seen in the surface; k = how blurred
  float box(vec3 r, vec3 c, vec2 s, float k){ vec3 z=normalize(c), x=normalize(cross(vec3(0,1,0),z)), y=cross(z,x); float d=dot(r,z); if(d<=.02) return 0.;
    vec2 p=abs(vec2(dot(r,x),dot(r,y))/d)-s, q=smoothstep(k,-k,p); return q.x*q.y; }
  vec3 studio(vec3 r, float k, float s, float g){ vec3 c=mix(vec3(.030,.028,.028),vec3(.17,.18,.20),smoothstep(-.7,1.,r.y));
    c+=vec3(1.,.985,.96)*box(r,vec3(-.62,.78,.5),vec2(.62,.34),.10+k)*3.8*mix(.25,1.,s);
    c+=vec3(.90,.95,1.)*box(r,vec3(-1.,.12,.22),vec2(.13,1.1),.06+k)*1.9;
    c+=vec3(.95,.97,1.)*box(r,vec3(.25,.35,1.),vec2(.10,.75),.10+k)*.35;
    return c+E*box(r,vec3(1.,.22,-.18),vec2(.42,1.25),.12+k)*3.4*g; }
  float lit(vec3 n, float a){ vec3 q=B*(V+n*.022)*.36+.5; q.z=min(q.z-.0024,.9999); float t=0.; for(int i=0;i<16;i++){ float b=float(i)*2.39996+a, l=sqrt(float(i)+.5)*.0034; t+=texture(Y,vec3(q.xy+vec2(cos(b),sin(b))*l,q.z)); } return t/16.; }
  void main(){ if(Z>H) discard;
    float glow=W*exp(-max(H-Z,0.)*.55);
    if(!gl_FrontFacing){ o=vec4(mix(A*1.2+.04,G,W*.55),1.)*U; return; }                                                   // looking into the cut: the fresh layer
    vec3 n0=normalize(N), e=normalize(vec3(-V.xy,D-V.z)); vec2 s2=vec2(textureSize(I,0)); ivec2 hi=ivec2(s2)-1; float px=D/(D-V.z)*K.y*s2.y*.5, ang=ign()*6.2832;
    // Rounded edges: near a sharp edge, share the direction of the face around the corner.
    float rr=X, w0=1.; vec3 n=n0;
    for(int i=0;i<28;i++){ float b=float(i)*2.39996+J0.x, l=sqrt((float(i)+.5)/28.); ivec2 q=clamp(ivec2(gl_FragCoord.xy+vec2(cos(b),sin(b))*l*rr*px),ivec2(0),hi); vec4 g=texelFetch(I,q,0);
      if(abs(g.a-O)>.002) continue; vec3 u=seen(q,s2)-V, m=normalize(g.rgb*2.-1.); float w=smoothstep(1.35*rr,.35*rr,length(u))*mix(.35,1.,smoothstep(-.02,.02,dot(m-n0,u)/rr+.02)); n+=m*w; w0+=w; }
    n=normalize(n/w0); if(dot(n,e)<.02) n=normalize(n+e*(.02-dot(n,e)));
    // Soft darkening in corners and where pieces meet
    float oc=0.; for(int i=0;i<18;i++){ float b=float(i)*2.39996+ang, l=(float(i)+.6)/18.; ivec2 q=clamp(ivec2(gl_FragCoord.xy+vec2(cos(b),sin(b))*l*.20*px),ivec2(0),hi); if(texelFetch(I,q,0).a<.002) continue;
      vec3 u=seen(q,s2)-V; float d=length(u)+1e-4; oc+=max(dot(n,u)/d-.12,0.)*smoothstep(.34,.05,d); }
    float ao=pow(clamp(1.-oc/18.*2.5,0.,1.),1.35);
    // Surface: fine grain and very faint layers, only as large as the screen can show
    float metal=F.x, plain=F.z>0.?0.:1., mm=S*px; vec3 al=A*tint;
    if(F.z>1.5&&F.z<2.5){ float g=noise(vec3(P.x*.011,P.y*.05,P.z*.05)), h=noise(vec3(P.x*.02+4.,P.y*.42+g*5.,P.z*.42)), j=noise(vec3(P.x*.09,P.y*1.7,P.z*1.7)); al*=mix(.72,1.12,smoothstep(.15,.85,h*.62+j*.22+g*.2)); }       /* wood grain along x */
    if(F.z>2.5){                                                                                                        // toy bricks: seams between pieces, each piece a hair off level and off shade
      vec3 a=normalize(cross(dFdx(P),dFdy(P))), b=P; if(cell.w>1.5){ b=P.zxy; a=a.zxy; } a=abs(a); vec2 g=b.xy, c=cell.xy;      // cell: piece length, width, height; w = 0 long in x, 1 round a tube, 2 long in z and facing y
      if(cell.w==1.){ g=vec2(b.x,(atan(b.z-24.,b.y)+3.1416)*20.); } else if(a.y>a.z&&a.y>=a.x){ g=b.xz; c.y=cell.z; } else if(a.x>a.z){ g=b.yz; c=vec2(cell.y*2.,cell.z); }
      float w=floor(g.y/c.y), l=c.x*(hash(vec3(w,3.,cell.x))>.55?1.:.5); g.x+=floor(hash(vec3(w,9.,1.))*8.)*8.; vec2 i=vec2(floor(g.x/l),w), f=vec2(fract(g.x/l)*l,fract(g.y/c.y)*c.y); f=min(f,vec2(l,c.y)-f);
      float pm=1./mm, d=min(f.x,f.y), gap=min(1.,.30/pm)*(1.-smoothstep(.10,.10+max(.14,pm),d)); vec3 h=vec3(hash(vec3(i,1.)),hash(vec3(i,2.)),hash(vec3(i,5.)))-.5; al*=(1.+h.x*.055)*(1.-.62*gap); n=normalize(n+h*.030); }
    vec3 up=R*M*vec3(0,0,1); float sd=1.-abs(dot(n0,up));
    float f1=smoothstep(1.2,3.,mm*.20)*(1.-metal)*plain, f2=smoothstep(1.1,2.6,mm*.13)*(1.-metal)*plain;
    if(f2>0.){ vec3 q=P*7.7; float c0=noise(q); vec3 g=vec3(noise(q+vec3(.35,0,0)),noise(q+vec3(0,.35,0)),noise(q+vec3(0,0,.35)))-c0; n=normalize(n-R*(M*g)*.034*f2); }
    n=normalize(n+up*sd*f1*.020*sin(31.4159*P.z));
    float k=F.y+(f2>0.?(noise(P*1.1)-.5)*.10*f2:0.), nv=max(dot(n,e),0.), sh=lit(n,ang); vec3 r=reflect(-e,n), l1=normalize(vec3(-.55,.85,.7)), q=vec3(1.45,.62,-.25)-V;
    vec3 kp=vec3(-1.5,1.75,1.75)-V; float d1=max((dot(n,normalize(kp))+.10)/1.10,0.)*sh*min(8.4/dot(kp,kp),2.), d2=pow(max(dot(n,normalize(q)),0.),1.25)/(.6+dot(q,q));
    vec3 dif=mix(vec3(.040,.036,.034),vec3(.235,.245,.265),n.y*.5+.5)*ao+d1*vec3(1.02,.995,.95)*mix(ao,1.,.6)+vec3(.055)*max(n.z,0.)*ao+E*d2*2.3*mix(ao,1.,.4);
    vec3 f0=mix(vec3(.045),al,metal), fr=f0+(max(vec3(1.-k*.8),f0)-f0)*pow(1.-nv,5.);
    float so=clamp(pow(nv+ao,1.4)-1.+ao,0.,1.);
    vec3 c=al*dif*(1.-metal)+fr*mix(studio(r,k,mix(sh,1.,metal),1.-.6*metal),vec3(.30),metal*.35)*mix(so,1.,.15+.35*metal);
    if(F.z>.4&&F.z<1.5){ float fc=.05+.95*pow(1.-nv,5.); vec3 sky=studio(r,.012,mix(sh,1.,.35),.7)+vec3(.42,.43,.45)*smoothstep(-.03,.05,r.y)*smoothstep(.75,.12,r.y); c=c*(1.-fc)+sky*fc*mix(so,1.,.2); }                 // clear coat over paint and glass
    c=mix(c*1.12,G*G*1.4,glow*.8); c=c*(2.51*c+.03)/(c*(2.43*c+.59)+.14);
    c=pow(clamp(c,0.,1.),vec3(1./2.2)); o=vec4(c+(ign()-.5)/255.,1.)*U; }`;
  const VQ = `#version 300 es
  in vec3 p, s, o; uniform mat3 R, M, B; uniform vec3 C, L; uniform float Q, S, H; void main(){ vec3 m=M*(p*Q*s+o)+L; m.z=min(m.z,H); vec3 q=B*(R*(m-C)*S)*.36; gl_Position=vec4(q*2.,1.); }`;
  const FQ = `#version 300 es
  precision mediump float; void main(){}`;
  const VL = `#version 300 es
  in vec3 a, b; uniform mat3 R, M; uniform vec3 C, L; uniform float Q, S, D, B; uniform vec2 K, T, X; out float Z;
  vec3 w(vec3 p){ return M*(p*Q)+L; }
  vec4 P(vec3 p){ vec3 q=R*(w(p)-C)*S; float d=D-q.z; return vec4(q.x*D*K.x+T.x*d,q.y*D*K.y+T.y*d,(13.*d-24.)/11.,d); }
  void main(){ vec4 u=P(a), v=P(b); float t=float(gl_VertexID&1), s=float(gl_VertexID>>1)*2.-1.; vec4 g=mix(u,v,t); Z=mix(w(a).z,w(b).z,t);
    vec2 r=(v.xy/v.w-u.xy/u.w)*X; r=normalize(length(r)<1e-5?vec2(1,0):r); g.xy+=vec2(-r.y,r.x)*s*B/X*g.w; g.z-=.0022*g.w; gl_Position=g; }`;
  const FL = `#version 300 es
  precision highp float; in float Z; uniform float H; uniform vec4 I; out vec4 o; void main(){ if(Z<=H) discard; o=vec4(I.rgb*I.a,I.a); }`;
  const FD = `#version 300 es
  precision highp float; centroid in float Z; uniform float H; out vec4 o; void main(){ if(Z<=H) discard; o=vec4(0); }`;
  const VA = `#version 300 es
  void main(){ gl_Position=vec4(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.,0.,1.); }`;
  const FA = `#version 300 es
  precision highp float; uniform highp sampler2D I; uniform float X; out vec4 o; void main(){ o=texelFetch(I,ivec2(gl_FragCoord.xy),0)*X; }`;
  const bytes = s => typeof s !== "string" ? s : Uint8Array.from(atob(s), c => c.charCodeAt(0)).buffer;
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255), lin = h => rgb(h).map(x => Math.pow(x, 2.2));

  // Shared by every stage: worked-out corner directions
  // Also shared: when anything last moved (a picture or the page), and whose turn it is to be finished. Finishing is 24 drawings, so it waits for a quiet page and goes one picture at a time.
  let moved = -1e9, turn = null; addEventListener("scroll", () => moved = performance.now(), { passive: true });
  const geo = {}, touch = matchMedia("(pointer: coarse)").matches, STILL = 24, halton = (i, b) => { let f = 1, r = 0; for (; i; i = Math.floor(i / b)) r += (f /= b) * (i % b); return r; };
  window.PartStage = canvas => {
    const gl = canvas.getContext("webgl2", { antialias: true, alpha: true, premultipliedAlpha: true, failIfMajorPerformanceCaveat: true });     // no 3D rather than 3D drawn by the processor, which stutters
    if (!gl) return null;
    const prog = (v, f, at) => { const p = gl.createProgram();
      for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h);
        if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(h)); gl.attachShader(p, h); }
      at.forEach((n, i) => gl.bindAttribLocation(p, i, n)); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error("3D program: " + gl.getProgramInfoLog(p));
      const u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(p, i).name; u[n] = gl.getUniformLocation(p, n); }
      return { p, u }; };
    const AT = ["p", "n", "s", "o", "t"], solid = prog(VS, FS, AT), depth = prog(VS, FD, AT), look = prog(VS, FG, AT), line = prog(VL, FL, ["a", "b"]), shade = prog(VQ, FQ, AT), cache = {}, SZ = touch ? 1024 : 2048, blend = gl.getExtension("EXT_color_buffer_float") && prog(VA, FA, []);
    const tex = gl.createTexture(), fbo = gl.createFramebuffer(); gl.bindTexture(gl.TEXTURE_2D, tex); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, SZ, SZ);
    for (const [k, x] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL]]) gl.texParameteri(gl.TEXTURE_2D, k, x);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, tex, 0); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.vertexAttrib3f(2, 1, 1, 1); gl.vertexAttrib3f(3, 0, 0, 0); gl.vertexAttrib1f(4, 1);       // one copy, as it is, unless a shape brings its own list
    gl.useProgram(solid.p); gl.uniform1i(solid.u.Y, 0); gl.uniform1i(solid.u.I, 1); gl.uniform1i(solid.u.J, 2);
    let gb = null, sum = null; const gbuf = (w, h) => { if (gb && gb.w === w && gb.h === h) return gb.f; if (gb) { gb.t.forEach(t => gl.deleteTexture(t)); gl.deleteFramebuffer(gb.f); }
      gb = { w, h, f: gl.createFramebuffer(), t: [] }; gl.bindFramebuffer(gl.FRAMEBUFFER, gb.f);
      [[gl.RGBA8, gl.COLOR_ATTACHMENT0], [gl.DEPTH_COMPONENT24, gl.DEPTH_ATTACHMENT]].forEach(([fmt, at], i) => { const t = gl.createTexture(); gb.t.push(t); gl.activeTexture(gl.TEXTURE1 + i); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, fmt, w, h);
        for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST); gl.framebufferTexture2D(gl.FRAMEBUFFER, at, gl.TEXTURE_2D, t, 0); });
      gl.activeTexture(gl.TEXTURE0); return gb.f; };
    // Two sheets for blending still pictures: one holds the latest, the other the running total. Thrown away once done.
    const drop = () => { if (sum) { sum.t.forEach(t => gl.deleteTexture(t)); gl.deleteFramebuffer(sum.f); sum = null; } };
    const sheets = (w, h) => { drop(); sum = { f: gl.createFramebuffer(), t: [gl.RGBA8, gl.RGBA16F].map(fmt => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, fmt, w, h);
        for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST); return t; }) };
      gl.bindFramebuffer(gl.FRAMEBUFFER, sum.f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, sum.t[1], 0); const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE; if (ok) { gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.activeTexture(gl.TEXTURE0); return ok; };
    // Corner directions: faces that meet at under 38 degrees blend into one curve, the rest stay separate.
    const curves = d => { const p = new Int16Array(bytes(d.p)), ix = new Uint16Array(bytes(d.i)), nc = ix.length, nv = p.length / 3, o = new Float32Array(nc * 6), fn = new Float64Array(nc), ang = new Float64Array(nc);
      const ids = new Map(), at = new Uint32Array(nv); for (let i = 0; i < nv; i++) { const k = ((p[i * 3] + 32768) * 65536 + p[i * 3 + 1] + 32768) * 65536 + p[i * 3 + 2] + 32768; let q = ids.get(k); if (q === undefined) ids.set(k, q = ids.size); at[i] = q; }
      const first = new Uint32Array(ids.size + 1); for (let i = 0; i < nc; i++) first[at[ix[i]] + 1]++; for (let i = 0; i < ids.size; i++) first[i + 1] += first[i];
      const fill = first.slice(), list = new Uint32Array(nc); for (let i = 0; i < nc; i++) list[fill[at[ix[i]]]++] = i;          // which corners meet at each point
      for (let f = 0; f < nc; f += 3) { const a = ix[f] * 3, b = ix[f + 1] * 3, c = ix[f + 2] * 3, ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], wx = p[c] - p[a], wy = p[c + 1] - p[a + 1], wz = p[c + 2] - p[a + 2];
        const x = uy * wz - uz * wy, y = uz * wx - ux * wz, z = ux * wy - uy * wx, l = Math.sqrt(x * x + y * y + z * z) || 1; fn[f] = x / l; fn[f + 1] = y / l; fn[f + 2] = z / l;
        for (let k = 0; k < 3; k++) { const m = ix[f + k] * 3, r = ix[f + (k + 1) % 3] * 3, q = ix[f + (k + 2) % 3] * 3, ax = p[r] - p[m], ay = p[r + 1] - p[m + 1], az = p[r + 2] - p[m + 2], bx = p[q] - p[m], by = p[q + 1] - p[m + 1], bz = p[q + 2] - p[m + 2];
          ang[f + k] = Math.acos(Math.max(-1, Math.min(1, (ax * bx + ay * by + az * bz) / (Math.sqrt(ax * ax + ay * ay + az * az) * Math.sqrt(bx * bx + by * by + bz * bz) || 1)))); } }
      for (let i = 0; i < nc; i++) { const f = i - i % 3, X = fn[f], Y = fn[f + 1], Z = fn[f + 2], v = at[ix[i]]; let x = 0, y = 0, z = 0;
        for (let e = first[v]; e < first[v + 1]; e++) { const c = list[e], g = c - c % 3; if (X * fn[g] + Y * fn[g + 1] + Z * fn[g + 2] > .788) { x += fn[g] * ang[c]; y += fn[g + 1] * ang[c]; z += fn[g + 2] * ang[c]; } }
        const l = Math.sqrt(x * x + y * y + z * z) || 1, m = ix[i] * 3; o[i * 6] = p[m] / 32767; o[i * 6 + 1] = p[m + 1] / 32767; o[i * 6 + 2] = p[m + 2] / 32767; o[i * 6 + 3] = x / l; o[i * 6 + 4] = y / l; o[i * 6 + 5] = z / l; }
      return o; };
    const unit = a => { const l = Math.hypot(...a); return a.map(x => x / l); }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    const lz = unit([-.55, .85, .7]), lx = unit(cross([0, 1, 0], lz)), LB = [...lx, ...cross(lz, lx), ...lz.map(x => -x)];          // key light's own view
    const mesh = id => { if (cache[id]) return cache[id]; const d = PARTS[id], m = cache[id] = Object.assign({}, d);
      const buf = (t, b) => { gl.bindBuffer(t, gl.createBuffer()); gl.bufferData(t, b, gl.STATIC_DRAW); };
      m.tri = gl.createVertexArray(); gl.bindVertexArray(m.tri); const f = geo[id] = geo[id] || curves(d); buf(gl.ARRAY_BUFFER, f); m.n = f.length / 6; for (const i of [0, 1]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 24, i * 12); }
      if (d.at) { const a = Float32Array.from(new Int16Array(bytes(d.at)), x => x / 20); m.many = a.length / 7; buf(gl.ARRAY_BUFFER, a); [[2, 3, 12], [3, 3, 0], [4, 1, 24]].forEach(([i, n, at]) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 28, at); gl.vertexAttribDivisor(i, 1); }); }
      m.lin = gl.createVertexArray(); gl.bindVertexArray(m.lin); const e = bytes(d.e); buf(gl.ARRAY_BUFFER, e); m.en = e.byteLength / 12;
      for (const i of [0, 1]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 3, gl.SHORT, true, 12, i * 6); gl.vertexAttribDivisor(i, 1); }
      gl.bindVertexArray(null); return m; };
    const v = { id: "10318", H: 1, tilt: 1, yaw: -.5, pitch: .25, turn: 0, zoom: 1, focus: null, x: 0, y: 0, off: [0, 0], size: .4, color: "#23262b", ink: "#181c22", glow: "#e8701a", rim: "#000000", round: .017, thick: 1.2, items: null, c: null, r: 0 };
    let R, C, S, K, W = 1, Hh = 1, dpr = 1, raf = 0, last = -1e9, busy = false, rest = 0, fine = 0, gone = 0, seen = true, stale = false, jig = [0, 0, 0], cap = 9, slow = []; const D = 6.5;
    const mul = (a, b) => { const o = []; for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) o.push(a[r * 3] * b[c] + a[r * 3 + 1] * b[c + 3] + a[r * 3 + 2] * b[c + 6]); return o; };
    const rx = t => { const c = Math.cos(t), s = Math.sin(t); return [1, 0, 0, 0, c, -s, 0, s, c]; };
    const ry = t => { const c = Math.cos(t), s = Math.sin(t); return [c, 0, s, 0, 1, 0, -s, 0, c]; };
    const rz = t => { const c = Math.cos(t), s = Math.sin(t); return [c, -s, 0, s, c, 0, 0, 0, 1]; };
    // items: [{ id, color, ang (turn about X), L: [x, y, z] }]; without items the part `id` is drawn alone.
    const scene = () => { const it = v.items || [{ id: v.id }], m = mesh(it[0].id); return { it, c: v.c || m.c, r: v.r || m.r, h: v.h || m.h, z0: v.z0 || 0, up: v.items ? 1 : m.up }; };
    // Sharpness, in dots per CSS pixel. A small picture gets half again more than the screen has, because its card tilts; a wall-sized window stops at 9 million dots.
    const small = () => Math.max(W, Hh) < 560, native = () => devicePixelRatio || 1;
    const full = () => touch ? Math.min(small() ? 3 : 2, native()) : Math.min(Math.max(2, native() * (small() ? 1.5 : 1)), 4, Math.sqrt((small() ? 3e6 : 9e6) / (W * Hh)));
    const least = () => Math.min(full(), small() ? native() : Math.max(1, native() * .6));     // moving never looks softer than this
    const layout = q => { W = canvas.clientWidth || 1; Hh = canvas.clientHeight || 1; dpr = busy ? small() ? least() : Math.max(least(), Math.min(full(), cap, Math.sqrt(6e6 / (W * Hh)))) : full();     // moving stops at 6 million dots; a small picture moves at the screen's own sharpness
      const w = Math.round(W * dpr), h = Math.round(Hh * dpr); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      R = mul(mul(rx(v.pitch), ry(v.yaw)), mul(rx(-(1 - v.tilt) * Math.PI / 2), rz(v.turn + (q.up < 0 ? Math.PI : 0))));
      C = q.c; S = v.zoom / q.r; const px = v.size * Math.min(W, Hh); K = [px / (W / 2), px / (Hh / 2)]; };
    const draw = t => { raf = 0; stale = false; const now = moved = performance.now(); busy = now - last < 250; last = now; clearTimeout(rest); cancelAnimationFrame(fine); drop(); pass(); jig = [0, 0, 0]; paint();
      rest = setTimeout(still, 220);                     // once it stops: full sharpness, then a finer picture
      // Fewer dots while moving, but only if most of the last 12 frames were late. One hiccup while the page loads doesn't count.
      if (t && busy) requestAnimationFrame(u => { const ms = u - t; if (ms > 250) return; slow.push(ms > 26); if (slow.length > 12) slow.shift(); if (slow.length === 12 && slow.filter(x => x).length > 8) { cap = Math.max(least(), Math.min(cap, full()) - .25); slow = []; } }); };
    const pass = () => { if (turn === canvas) turn = null; };
    // Standing still: the same picture drawn 24 times, each a fraction of a dot apart, and blended. Edges, shadows and grain come out finer than the screen itself.
    const still = () => { if (!seen) { stale = true; return; } if (performance.now() - moved < 200 || (turn && turn !== canvas)) { rest = setTimeout(still, 120); return; } turn = canvas; busy = false; cap = Math.min(9, cap + .25); let k = 0;
      const step = () => { if (!k) { layout(scene()); if (!blend || v.H <= 0 || !sheets(canvas.width, canvas.height)) { drop(); pass(); return paint(); } } const w = canvas.width, h = canvas.height; k++; jig = [(halton(k, 2) - .5) * 2 / w, (halton(k, 3) - .5) * 2 / h, k * 5.588238]; paint(); gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.useProgram(blend.p); gl.uniform1i(blend.u.I, 3); gl.bindVertexArray(null); gl.activeTexture(gl.TEXTURE3);
        gl.bindTexture(gl.TEXTURE_2D, sum.t[0]); gl.copyTexSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 0, 0, w, h); gl.bindFramebuffer(gl.FRAMEBUFFER, sum.f); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.uniform1f(blend.u.X, 1); gl.drawArrays(gl.TRIANGLES, 0, 3);
        gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.disable(gl.BLEND); gl.bindTexture(gl.TEXTURE_2D, sum.t[1]); gl.uniform1f(blend.u.X, 1 / k); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.bindTexture(gl.TEXTURE_2D, null); gl.activeTexture(gl.TEXTURE0);
        jig = [0, 0, 0]; if (k < STILL) fine = requestAnimationFrame(step); else { drop(); pass(); } };
      fine = requestAnimationFrame(step); };
    // `view`: a piece placed by where it shows on screen [across, up, behind] instead of in the model; its middle goes there
    const spot = (t, m) => { const [x, y, z] = t.view, k = (D - z) / D / S, a = x * k, b = y * k, c = z / S, M = t.M; return [0, 1, 2].map(i => C[i] + R[i] * a + R[3 + i] * b + R[6 + i] * c - (M[i * 3] * m.c[0] + M[i * 3 + 1] * m.c[1] + M[i * 3 + 2] * m.c[2])); };
    const paint = () => {
      const q = scene(); layout(q); const cut = v.H >= 1 ? 1e4 : v.H <= 0 ? -1e4 : q.z0 + v.H * (q.h - q.z0);
      const base = (g, t) => { const M = mesh(t.id); gl.useProgram(g.p); gl.uniformMatrix3fv(g.u.R, true, R); gl.uniformMatrix3fv(g.u.M, true, t.M || rx(t.ang || 0)); gl.uniform3fv(g.u.C, C); gl.uniform3fv(g.u.L, t.view ? spot(t, M) : t.L || [0, 0, 0]);
        gl.uniform1f(g.u.Q, M.q); gl.uniform1f(g.u.S, S); if (g.u.B && g !== line) gl.uniformMatrix3fv(g.u.B, true, LB); if (g !== shade) { gl.uniform1f(g.u.D, D); gl.uniform2fv(g.u.K, K); gl.uniform2f(g.u.T, v.x + v.off[0] * Math.min(1, Hh / W) + jig[0], v.y + v.off[1] * Math.min(1, W / Hh) + jig[1]); } gl.uniform1f(g.u.H, cut); return M; };
      const fill = M => { gl.bindVertexArray(M.tri); M.many ? gl.drawArraysInstanced(gl.TRIANGLES, 0, M.n, M.many) : gl.drawArrays(gl.TRIANGLES, 0, M.n); };
      const tri = (g, t, i = 0) => { const M = base(g, t); if (g === solid || g === look) gl.uniform1f(g.u.O, (i % 250 + 1) / 255);
        if (g === solid) { gl.uniform2f(g.u.J0, jig[2], 0); gl.uniform3fv(g.u.A, lin(t.color || v.color)); gl.uniform3fv(g.u.G, rgb(v.glow)); gl.uniform3fv(g.u.E, lin(v.rim)); gl.uniform3f(g.u.F, t.metal ? 1 : 0, t.gloss || (t.metal ? .24 : .30), t.coat ? 1 : t.glass ? .5 : t.wood ? 2 : t.brick ? 3 : t.plain ? .2 : 0); gl.uniform4fv(g.u.cell, t.brick || [1, 1, 1, 0]); gl.uniform1f(g.u.X, t.fine ? Math.min(v.round, t.fine * S) : v.round); gl.uniform1f(g.u.U, t.a || 1); gl.uniform1f(g.u.W, v.H > 0 && v.H < 1 ? 1 : 0); }
        fill(M); };
      if (v.H > 0) { gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.viewport(0, 0, SZ, SZ); gl.depthMask(true); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.disable(gl.BLEND); gl.clear(gl.DEPTH_BUFFER_BIT);
        for (const t of q.it) { if (t.far || (t.a && !(t.whole && t.a > .5))) continue; fill(base(shade, t)); }
        gl.bindFramebuffer(gl.FRAMEBUFFER, gbuf(canvas.width, canvas.height)); gl.viewport(0, 0, canvas.width, canvas.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); q.it.forEach((t, i) => t.a && !(t.whole && t.a > .5) || tri(look, t, i)); gl.bindFramebuffer(gl.FRAMEBUFFER, null); }
      gl.viewport(0, 0, canvas.width, canvas.height); gl.clearColor(0, 0, 0, 0); gl.depthMask(true); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.disable(gl.BLEND);
      if (v.H > 0) q.it.forEach((t, i) => t.a || tri(solid, t, i));
      const clear = q.it.filter(t => t.a), whole = clear.filter(t => t.whole);           // see-through pieces (a = 0..1): drawn last, with their edges
      if (clear.length) { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.enable(gl.CULL_FACE);
        if (whole.length) { gl.colorMask(false, false, false, false); gl.depthMask(true); whole.forEach(t => tri(look, t, 248)); gl.colorMask(true, true, true, true); gl.depthMask(false); } for (const t of clear) tri(solid, t, t.whole ? q.it.indexOf(t) : 249); gl.disable(gl.CULL_FACE);     // whole: these fade together as one solid, so its own far sides never show through
        for (const t of clear) { const M = base(line, t); if (!M.en) continue; gl.uniform1f(line.u.H, -1e4); gl.uniform2f(line.u.X, canvas.width / 2, canvas.height / 2); gl.uniform1f(line.u.B, v.thick * dpr / 2); gl.bindVertexArray(M.lin); gl.uniform4fv(line.u.I, [...rgb(v.ink), Math.min(1, t.a * 2)]); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, M.en); }
        gl.depthMask(true); gl.disable(gl.BLEND); }
      if (v.H < 1) { gl.colorMask(false, false, false, false); q.it.forEach(t => tri(depth, t)); gl.colorMask(true, true, true, true);
        gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
        for (const [fn, a] of [[gl.GREATER, .13], [gl.LEQUAL, .95]]) { gl.depthFunc(fn); for (const t of q.it) { const M = base(line, t); if (!M.en) continue;
          gl.uniform2f(line.u.X, canvas.width / 2, canvas.height / 2); gl.uniform1f(line.u.B, v.thick * dpr / 2); gl.bindVertexArray(M.lin); gl.uniform4fv(line.u.I, [...rgb(v.ink), a]); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, M.en); } } } };
    // off screen it only remembers that it needs a redraw
    const go = () => { if (!seen) { stale = true; return; } raf = raf || requestAnimationFrame(draw); };
    // well off screen for a while: give its memory back, and draw again on the way in
    const away = () => { if (seen) return; stale = true; clearTimeout(rest); cancelAnimationFrame(fine); drop(); pass(); if (gb) { gb.t.forEach(t => gl.deleteTexture(t)); gl.deleteFramebuffer(gb.f); gb = null; } canvas.width = canvas.height = 1; };
    new ResizeObserver(go).observe(canvas);
    new IntersectionObserver(es => { seen = es[es.length - 1].isIntersecting; clearTimeout(gone); if (!seen) gone = setTimeout(away, 1500); else if (stale) go(); }, { rootMargin: "35%" }).observe(canvas);
    return { v, set(o) { Object.assign(v, o); go(); }, draw: () => draw(), warm: id => { mesh(id); } };
  };
})();
