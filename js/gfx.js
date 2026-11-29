/* Shmoove — everything drawn in 3D: the renderer, sky and cloud sea, hewn-stone geometry for the islands,
   the climbers and their animation, props, particles, and the card art rendered from the models. */
(function () {
  'use strict';
  var THREE = window.THREE, S = window.Sim;
  var G = { ready: false, progress: 0, thumbs: {}, rigs: {}, props: {}, clips: {}, K: 0.74 };
  window.Gfx = G;
  if (!THREE) return;

  function lin(hex) { return new THREE.Color(hex).convertSRGBToLinear(); }
  var renderer, mats = {}, tex = {};
  function rng(seed) { var a = seed >>> 0; return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  // each realm is the same ruin in different stone, under a differently tinted sky
  var THEMES = {
    dawn: { stone: [0xeadfc6, 0xdfd2b6, 0xf2e8d2, 0xd6c8aa], column: [0xe4dccb, 0xd4cbb8], dark: 0xb9a888, rock: 0xa48a6c, deep: 0x6f5c50, grass: 0x6fb04c, tuft: 0x8fcf5c, flowers: [0xffffff, 0xffe27a, 0xffb7d5, 0xa7e8ff], crystal: 0x8ff5e6, glow: 0x35d9c6, tint: [1, 1, 1], night: 0, tufts: 1.15, weather: { every: 9, y0: -1, color: 0xfff0b0, speed: 0.5, life: 3.2, size: 0.22, g: -0.25, up: 0.3 } },
    gilded: { stone: [0xedcf96, 0xe0bd7c, 0xf5dfae, 0xd3ab68], column: [0xf0dcae, 0xdcc48e], dark: 0xb58c4e, rock: 0xa06c48, deep: 0x643e34, grass: 0xb9ae4a, tuft: 0xdcc85a, flowers: [0xfff0c0, 0xff9a4a, 0xe8552f, 0xffffff], crystal: 0xffd27a, glow: 0xf0a020, tint: [1.07, 0.98, 0.86], night: 0, tufts: 0.9, weather: { every: 4, y0: 0, color: 0xffb060, speed: 1.6, life: 3.0, size: 0.3, g: 0.5, up: 0, vy: -0.4 } },
    frost: { stone: [0xdde7f2, 0xcbd8e8, 0xedf3fa, 0xbacadd], column: [0xe6eef8, 0xd0dcec], dark: 0x94a6c0, rock: 0x7c8aa2, deep: 0x47526c, grass: 0xf1f6fb, tuft: 0xf2f8ff, flowers: [0xffffff, 0xbfe6ff, 0x9fd0ff, 0xe8f6ff], crystal: 0xa8dcff, glow: 0x4aa8ff, tint: [0.9, 0.98, 1.08], night: 0, tufts: 0.35, weather: { every: 1, y0: 2, color: 0xffffff, speed: 0.6, life: 3.4, size: 0.3, g: 0.9, up: 0, vy: -1.6 } },
    storm: { stone: [0x8e93a8, 0x7e8499, 0x9ea3b8, 0x71768b], column: [0x9a9fb4, 0x868ba0], dark: 0x565a6e, rock: 0x4d4b5e, deep: 0x2c2a3a, grass: 0x4f8272, tuft: 0x6aa890, flowers: [0xc9b3ff, 0x8f7bff, 0xe0447c, 0xffffff], crystal: 0xc7a6ff, glow: 0x8a4cff, tint: [0.7, 0.72, 0.86], night: 0.15, tufts: 1.0, weather: { every: 1, y0: 4, color: 0x9fb4e8, speed: 0.4, life: 0.9, size: 0.2, g: 30, up: 0, vy: -14 } },
    hollow: { stone: [0x403f5a, 0x37364f, 0x4b4a66, 0x2f2e45], column: [0x4a4966, 0x3b3a54], dark: 0x24233a, rock: 0x28273e, deep: 0x141326, grass: 0x35407c, tuft: 0x5a6ac0, flowers: [0xffd774, 0xfff3c4, 0x6fe9d6, 0xc39bff], crystal: 0xffe08a, glow: 0xf0b030, tint: [0.62, 0.6, 0.9], night: 0.75, tufts: 0.8, weather: { every: 3, y0: -3, color: 0xffd774, speed: 0.3, life: 3.6, size: 0.26, g: -0.7, up: 0.4 } }
  };
  var PAL = { gold: lin(0xe9b949), teal: lin(0x63e6d2) }, theme = null;
  function setTheme(id) {
    theme = THEMES[id] || THEMES.dawn; G.theme = theme;
    PAL.stone = theme.stone.map(lin); PAL.column = theme.column.map(lin); PAL.stoneDark = lin(theme.dark); PAL.rock = lin(theme.rock); PAL.rockDeep = lin(theme.deep);
    PAL.grass = [lin(theme.grass), lin(theme.grass), lin(theme.grass)]; PAL.crystal = lin(theme.crystal);
    if (mats.crystal) { mats.crystal.color.copy(lin(theme.crystal)); mats.crystal.emissive.copy(lin(theme.glow)); }
  }
  setTheme('dawn');
  G.PAL = PAL; G.THEMES = THEMES;

  /* ---------------- geometry: bevelled blocks with flat faces ---------------- */
  // Typed buffers that grow, not plain arrays: a large map is several million numbers, and boxing each one cost
  // tens of megabytes of garbage per world built.
  function Builder() { this.cap = 9216; this.len = 0; this.p = new Float32Array(this.cap); this.n = new Float32Array(this.cap); this.c = new Float32Array(this.cap); }
  Builder.prototype.grow = function () { var cap = this.cap * 2, k = ['p', 'n', 'c']; for (var i = 0; i < 3; i++) { var a = new Float32Array(cap); a.set(this[k[i]]); this[k[i]] = a; } this.cap = cap; };
  Builder.prototype.tri = function (a, b, c, col, out) {
    var ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    var nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, l = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1; nx /= l; ny /= l; nz /= l;
    if (out && nx * out[0] + ny * out[1] + nz * out[2] < 0) { var t = b; b = c; c = t; nx = -nx; ny = -ny; nz = -nz; }
    if (this.len + 9 > this.cap) this.grow();
    var o = this.len, P = this.p, N = this.n, C = this.c; P[o] = a[0]; P[o + 1] = a[1]; P[o + 2] = a[2]; P[o + 3] = b[0]; P[o + 4] = b[1]; P[o + 5] = b[2]; P[o + 6] = c[0]; P[o + 7] = c[1]; P[o + 8] = c[2];
    for (var i = 0; i < 9; i += 3) { N[o + i] = nx; N[o + i + 1] = ny; N[o + i + 2] = nz; C[o + i] = col.r; C[o + i + 1] = col.g; C[o + i + 2] = col.b; }
    this.len = o + 9;
  };
  Builder.prototype.quad = function (a, b, c, d, col, out) { this.tri(a, b, c, col, out); this.tri(a, c, d, col, out); };
  var tc = new THREE.Color();
  function shade(col, k) { return tc.copy(col).multiplyScalar(k).clone(); }
  // a box with chamfered edges; top a touch lighter, chamfers lightest, underside darker
  Builder.prototype.box = function (x0, x1, y0, y1, z0, z1, col, bv, noBottom) {
    var b = Math.min(bv == null ? 0.07 : bv, (x1 - x0) * 0.3, (y1 - y0) * 0.3, (z1 - z0) * 0.3), X = [x0, x1], Y = [y0, y1], Z = [z0, z1], P = {}, i, j, k;
    for (i = 0; i < 2; i++) for (j = 0; j < 2; j++) for (k = 0; k < 2; k++) {
      var sx = i ? -1 : 1, sy = j ? -1 : 1, sz = k ? -1 : 1;
      P[i + '' + j + k] = { x: [X[i], Y[j] + sy * b, Z[k] + sz * b], y: [X[i] + sx * b, Y[j], Z[k] + sz * b], z: [X[i] + sx * b, Y[j] + sy * b, Z[k]] };
    }
    var top = shade(col, 1.06), side = col, bot = shade(col, 0.72), edge = shade(col, 1.13), eb = shade(col, 0.85);
    for (i = 0; i < 2; i++) {
      var o = i ? 1 : -1;
      this.quad(P[i + '00'].x, P[i + '10'].x, P[i + '11'].x, P[i + '01'].x, side, [o, 0, 0]);
      if (i || !noBottom) this.quad(P['0' + i + '0'].y, P['1' + i + '0'].y, P['1' + i + '1'].y, P['0' + i + '1'].y, i ? top : bot, [0, o, 0]);
      this.quad(P['00' + i].z, P['10' + i].z, P['11' + i].z, P['01' + i].z, side, [0, 0, o]);
    }
    if (b < 0.004) return;
    for (i = 0; i < 2; i++) for (j = 0; j < 2; j++) {
      var a = i ? 1 : -1, c = j ? 1 : -1;
      this.quad(P[i + '' + j + '0'].x, P[i + '' + j + '1'].x, P[i + '' + j + '1'].y, P[i + '' + j + '0'].y, j ? edge : eb, [a, c, 0]);
      this.quad(P[i + '0' + j].x, P[i + '1' + j].x, P[i + '1' + j].z, P[i + '0' + j].z, side, [a, 0, c]);
      this.quad(P['0' + i + j].y, P['1' + i + j].y, P['1' + i + j].z, P['0' + i + j].z, i ? edge : eb, [0, a, c]);
      for (k = 0; k < 2; k++) { var q = P[i + '' + j + k]; this.tri(q.x, q.y, q.z, j ? edge : eb, [a, c, k ? 1 : -1]); }
    }
  };
  // hewn masonry: courses of staggered blocks filling a box
  Builder.prototype.ashlar = function (x0, x1, y0, y1, z0, z1, R, pal, o) {
    o = o || {}; var H = y1 - y0, nc = Math.max(1, Math.round(H / (o.course || 1.05))), ch = H / nc, lx = x1 - x0, lz = z1 - z0;
    for (var c = 0; c < nc; c++) {
      var ya = y0 + c * ch, yb = ya + ch, nx = Math.max(1, Math.round(lx / (o.len || 2.1))), nz = Math.max(1, Math.round(lz / (o.len || 2.1))), stag = c & 1;
      var xs = cuts(x0, x1, nx, stag && nx > 1, R), zs = cuts(z0, z1, nz, stag && nz > 1 && nx === 1, R);
      for (var i = 0; i < xs.length - 1; i++) for (var j = 0; j < zs.length - 1; j++) {
        if (o.hollow && i > 0 && i < xs.length - 2 && j > 0 && j < zs.length - 2 && c < nc - 1) continue;
        var col = pal[Math.floor(R() * pal.length)], inset = R() < 0.25 ? 0.02 : 0;
        this.box(xs[i] + inset, xs[i + 1] - inset, ya, yb, zs[j] + inset, zs[j + 1] - inset, col, o.bevel == null ? 0.065 : o.bevel, c > 0 && !o.float);
      }
    }
  };
  function cuts(a, b, n, stagger, R) {
    var out = [a], w = (b - a) / n, i;
    if (stagger) { out.push(a + w * 0.5); for (i = 1; i < n; i++) out.push(a + w * (i + 0.5)); }
    else for (i = 1; i < n; i++) out.push(a + w * i + (R() - 0.5) * w * 0.12);
    out.push(b); return out;
  }
  // the rock that hangs under an island: rings shrinking to an off-centre tip
  Builder.prototype.hang = function (x0, x1, z0, z1, y, depth, R) {
    var cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, hw = (x1 - x0) / 2, hd = (z1 - z0) / 2, N = 14, rings = [], r, i;
    var tx = cx + (R() - 0.5) * hw * 0.6, tz = cz + (R() - 0.5) * hd * 0.6, levels = [[1, 0], [0.82, 0.22], [0.55, 0.55], [0.27, 0.82]];
    for (r = 0; r < levels.length; r++) {
      var ring = [], s = levels[r][0], yy = y - depth * levels[r][1];
      for (i = 0; i < N; i++) {
        var a = i / N * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a), m = 1 / Math.max(Math.abs(ca), Math.abs(sa)), rr = r === 0 ? 0.985 : s * (0.86 + R() * 0.28), k = 1 - s;
        ring.push([cx * (1 - k) + tx * k + ca * m * hw * rr * (r ? 0.9 : 1), yy - (r ? R() * depth * 0.08 : 0), cz * (1 - k) + tz * k + sa * m * hd * rr * (r ? 0.9 : 1)]);
      }
      rings.push(ring);
    }
    var tip = [tx, y - depth, tz];
    for (r = 0; r < rings.length; r++) for (i = 0; i < N; i++) {
      var A = rings[r][i], B = rings[r][(i + 1) % N], t = (r + 0.5 + R() * 0.5) / (rings.length + 0.5), col = tc.copy(PAL.rock).lerp(PAL.rockDeep, Math.min(1, t)).clone(), out = [A[0] - cx, -0.6 * hw, A[2] - cz];
      if (r < rings.length - 1) { var C = rings[r + 1][(i + 1) % N], D = rings[r + 1][i]; this.tri(A, B, C, col, out); this.tri(A, C, D, shade(col, 0.94), out); }
      else this.tri(A, B, tip, col, out);
    }
  };
  Builder.prototype.mesh = function (mat) {
    var g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.p.slice(0, this.len), 3)); g.setAttribute('normal', new THREE.BufferAttribute(this.n.slice(0, this.len), 3)); g.setAttribute('color', new THREE.BufferAttribute(this.c.slice(0, this.len), 3));
    var m = new THREE.Mesh(g, mat); m.castShadow = true; m.receiveShadow = true; return m;
  };
  G.Builder = Builder;

  /* ---------------- renderer ---------------- */
  G.init = function (canvas) {
    try { renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, powerPreference: 'high-performance' }); } catch (e) { return false; }
    G.renderer = renderer; G.pr = Math.min(window.devicePixelRatio || 1, 2); renderer.setPixelRatio(G.pr);
    renderer.outputEncoding = THREE.sRGBEncoding; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    mats.stone = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0 });
    mats.gold = new THREE.MeshStandardMaterial({ color: lin(0xf0c050), roughness: 0.35, metalness: 0.75, emissive: lin(0x5a3a08), emissiveIntensity: 0.5 });
    mats.crystal = new THREE.MeshStandardMaterial({ color: lin(0x8ff5e6), roughness: 0.2, metalness: 0, emissive: lin(0x35d9c6), emissiveIntensity: 0.9, flatShading: true });
    mats.grass = new THREE.MeshLambertMaterial({ vertexColors: true });
    mats.cloud = new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: 0x8d94ad });
    tex.soft = softTex(); tex.shadow = softTex(true);
    return true;
  };
  function softTex(dark) {
    var c = document.createElement('canvas'); c.width = c.height = 64; var x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    if (dark) { g.addColorStop(0, 'rgba(0,0,0,.55)'); g.addColorStop(0.6, 'rgba(0,0,0,.3)'); g.addColorStop(1, 'rgba(0,0,0,0)'); }
    else { g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.25, 'rgba(255,255,255,.65)'); g.addColorStop(0.6, 'rgba(255,255,255,.16)'); g.addColorStop(1, 'rgba(255,255,255,0)'); }
    x.fillStyle = g; x.fillRect(0, 0, 64, 64); var t = new THREE.CanvasTexture(c); return t;
  }
  G.resize = function (w, h) { if (renderer) renderer.setSize(w, h, false); };
  // Four steps of quality. 0 is everything; each step down gives back the costliest thing left.
  G.tier = 0;
  G.setTier = function (n, env) {
    G.tier = Math.max(0, Math.min(3, n)); var dpr = window.devicePixelRatio || 1;
    G.pr = Math.min(dpr, [2, 1.5, 1.5, 1.25][G.tier]); renderer.setPixelRatio(G.pr);
    if (env) { var sh = env.sun.shadow, size = G.tier >= 2 ? 1024 : 2048; if (sh.mapSize.x !== size) { sh.mapSize.set(size, size); if (sh.map) { sh.map.dispose(); sh.map = null; } }
      env.sun.castShadow = G.tier < 3; env.puffs.count = G.tier >= 2 ? 80 : 150; }
  };

  /* ---------------- sky, sea, light: one Env per scene ---------------- */
  var NOISE = 'float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);} float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);} float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*vn(p);p=p*2.03+vec2(17.,9.);a*=.5;}return s;}';
  var KEYS = [   // t, zenith, horizon, sun colour, sun strength, ambient sky, ambient ground, sun elevation (deg), cloud light, cloud shade
    [0.00, 0x2f7fe0, 0xbfe6f7, 0xfff6e0, 1.25, 0xcfe4ff, 0x9a9486, 56, 0xffffff, 0xa9c0e4],
    [0.40, 0x3a7fd2, 0xd9ecf2, 0xfff0d0, 1.25, 0xd4e2f5, 0x9c9282, 40, 0xffffff, 0xaebfdf],
    [0.66, 0x4a6cc0, 0xffd9a0, 0xffd9a0, 1.2, 0xd9cfe0, 0xa08a78, 22, 0xfff0d8, 0xb9a6c9],
    [0.84, 0x4d4a9c, 0xff9860, 0xff9a58, 1.05, 0xb9a3cf, 0x8f6f6c, 9, 0xffc79a, 0x8f79b3],
    [0.94, 0x231f55, 0xc7527c, 0xff6a5a, 0.5, 0x7f74b8, 0x4d4666, 2, 0xd97f9a, 0x4c4583],
    [1.00, 0x070a22, 0x27306c, 0x9fb6ff, 0.55, 0x5a66b0, 0x2c3050, -8, 0x6f7fc4, 0x1e2452]
  ];
  function Env(scene, opts) {
    opts = opts || {}; var E = this; E.scene = scene; E.t = -1; E.time = 0; E.az = 0.9; E.tint = [1, 1, 1]; E.nightMin = 0;
    E.hemi = new THREE.HemisphereLight(0xffffff, 0x888888, 0.85); scene.add(E.hemi);
    E.sun = new THREE.DirectionalLight(0xffffff, 1); scene.add(E.sun); scene.add(E.sun.target);
    if (!opts.noShadow) { E.sun.castShadow = true; var sh = E.sun.shadow; sh.mapSize.set(2048, 2048); sh.camera.left = sh.camera.bottom = -30; sh.camera.right = sh.camera.top = 30; sh.camera.near = 1; sh.camera.far = 160; sh.bias = -0.0006; sh.normalBias = 0.04; }
    scene.fog = new THREE.Fog(0xffffff, 70, 330);
    E.sky = new THREE.Mesh(new THREE.SphereGeometry(450, 32, 16), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { uZen: { value: new THREE.Color() }, uHor: { value: new THREE.Color() }, uSun: { value: new THREE.Color() }, uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uNight: { value: 0 }, uT: { value: 0 }, uCl: { value: new THREE.Color() }, uCs: { value: new THREE.Color() } },
      vertexShader: 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: 'precision highp float; uniform vec3 uZen,uHor,uSun,uSunDir,uCl,uCs; uniform float uNight,uT; varying vec3 vD;' + NOISE +
        'float h31(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}' +
        'void main(){ vec3 d=normalize(vD); float h=d.y; vec3 c=mix(uHor,uZen,pow(smoothstep(-0.02,0.95,h),0.6)); c=mix(c,uHor,smoothstep(0.02,-0.3,h)*0.9);' +
        'float sd=max(dot(d,uSunDir),0.); c+=uSun*(smoothstep(0.9992,0.9996,sd)*1.6+pow(sd,90.)*0.4+pow(sd,9.)*0.12);' +
        'vec3 q=d*190.; vec3 g=floor(q); float s=h31(g); vec3 f=fract(q)-.5; float st=step(0.985,s)*smoothstep(0.42,0.05,length(f))*(0.55+0.45*sin(uT*1.7+s*90.)); c+=vec3(1.,.96,.88)*st*uNight*smoothstep(-0.02,0.25,h)*1.4;' +
        'if(h>0.02){ vec2 uv=d.xz/(h+0.22)*1.15+vec2(uT*0.006,0.); float n=fbm(uv*1.4); float m=smoothstep(0.52,0.78,n)*smoothstep(0.02,0.22,h)*0.85; vec3 cc=mix(uCs,uCl,smoothstep(0.5,0.9,n)+pow(sd,6.)*0.5); c=mix(c,cc,m*(1.-uNight*0.6)); }' +
        'gl_FragColor=vec4(c,1.); }'
    }));
    E.sky.renderOrder = -10; E.sky.frustumCulled = false; scene.add(E.sky);
    E.sea = new THREE.Mesh(new THREE.PlaneGeometry(1400, 1400, 110, 110), new THREE.ShaderMaterial({
      fog: false, uniforms: { uT: { value: 0 }, uA: { value: new THREE.Color() }, uB: { value: new THREE.Color() }, uHor: { value: new THREE.Color() }, uSunDir: { value: new THREE.Vector3() }, uSun: { value: new THREE.Color() }, uCam: { value: new THREE.Vector3() } },
      vertexShader: 'uniform float uT; varying vec3 vW; varying float vH;' + NOISE + 'void main(){ vec4 w = modelMatrix * vec4(position,1.0); float n = fbm(w.xz*0.022+vec2(uT*0.012,uT*0.007)); float b = fbm(w.xz*0.07-vec2(uT*0.02,0.)); vH = n*0.75+b*0.25; w.y += (vH-0.45)*13.0; vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: 'precision highp float; uniform vec3 uA,uB,uHor,uSunDir,uSun,uCam; uniform float uT; varying vec3 vW; varying float vH;' + NOISE +
        'void main(){ float d=fbm(vW.xz*0.16+vec2(uT*0.03,0.)); float v=smoothstep(0.28,0.72,vH+(d-0.5)*0.22); vec3 c=mix(uB,uA,v); vec3 vd=normalize(vW-uCam); float sd=max(dot(vd,uSunDir),0.); c+=uSun*pow(sd,5.)*0.22*v;' +
        'float dist=length(vW.xz-uCam.xz); c=mix(c,uHor,smoothstep(120.,560.,dist)); gl_FragColor=vec4(c,1.); }'
    }));
    E.sea.rotation.x = -Math.PI / 2; E.sea.frustumCulled = false; scene.add(E.sea);
    // drifting cloud banks: clusters of faceted puffs
    var R = rng(opts.seed || 5), geo = new THREE.IcosahedronGeometry(1, 1), n = opts.puffs == null ? 150 : opts.puffs, im = new THREE.InstancedMesh(geo, mats.cloud, n), M = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), po = new THREE.Vector3(), k = 0;
    while (k < n) {
      var a = R() * 6.283, rad = 50 + R() * 250, cy = (opts.puffY || 0) + (R() < 0.7 ? -R() * 10 : 20 + R() * 55), cx = Math.cos(a) * rad, cz = Math.sin(a) * rad, big = 5 + R() * 9, cnt = 3 + Math.floor(R() * 4);
      for (var i = 0; i < cnt && k < n; i++, k++) { var s = big * (0.55 + R() * 0.6); po.set(cx + (i - cnt / 2) * big * 0.75 + R() * 3, cy + R() * big * 0.25, cz + (R() - 0.5) * big); sc.set(s * 1.25, s * 0.62, s); q.setFromEuler(new THREE.Euler(R(), R() * 6, R())); M.compose(po, q, sc); im.setMatrixAt(k, M); }
    }
    geo.computeVertexNormals(); im.frustumCulled = false; E.puffs = im; scene.add(im);
    E.sunDir = new THREE.Vector3(); E.fogCol = new THREE.Color();
  }
  var ca = new THREE.Color(), cb = new THREE.Color();
  function key(E, t, idx, out) { var i = 0; while (i < KEYS.length - 2 && t > KEYS[i + 1][0]) i++; var A = KEYS[i], B = KEYS[i + 1], k = Math.max(0, Math.min(1, (t - A[0]) / (B[0] - A[0]))); if (out) { ca.setHex(A[idx]); cb.setHex(B[idx]); return out.copy(ca).lerp(cb, k); } return A[idx] + (B[idx] - A[idx]) * k; }
  Env.prototype.setTime = function (t) {
    t = Math.max(0, Math.min(1, t)); if (Math.abs(t - this.t) < 0.0005 && this.az === this.azSet) return; this.t = t; this.azSet = this.az;
    var u = this.sky.material.uniforms, s = this.sea.material.uniforms;
    key(this, t, 1, u.uZen.value); key(this, t, 2, u.uHor.value); key(this, t, 3, u.uSun.value); key(this, t, 8, u.uCl.value); key(this, t, 9, u.uCs.value);
    var tn = this.tint; [u.uZen.value, u.uHor.value, u.uCl.value, u.uCs.value].forEach(function (c) { c.r = Math.min(1, c.r * tn[0]); c.g = Math.min(1, c.g * tn[1]); c.b = Math.min(1, c.b * tn[2]); });
    u.uNight.value = Math.max(this.nightMin, Math.min(1, (t - 0.8) / 0.18));
    var el = key(this, t, 7) * Math.PI / 180, az = this.az;
    this.sunDir.set(Math.cos(el) * Math.cos(az), Math.sin(el), Math.cos(el) * Math.sin(az)); u.uSunDir.value.copy(this.sunDir);
    this.fogCol.copy(u.uHor.value).lerp(u.uZen.value, 0.18); this.scene.fog.color.copy(this.fogCol).convertSRGBToLinear();
    key(this, t, 3, this.sun.color).convertSRGBToLinear(); this.sun.intensity = key(this, t, 4) * 0.58;
    key(this, t, 5, this.hemi.color).convertSRGBToLinear(); key(this, t, 6, this.hemi.groundColor).convertSRGBToLinear(); this.hemi.intensity = 0.52;
    s.uA.value.copy(u.uCl.value); s.uB.value.copy(u.uCs.value); s.uHor.value.copy(u.uHor.value).lerp(u.uCs.value, 0.25); s.uSun.value.copy(u.uSun.value); s.uSunDir.value.copy(this.sunDir);
    mats.cloud.emissive.copy(u.uCs.value).convertSRGBToLinear().multiplyScalar(0.55);
    // light comes from the sun, or from a high moon once it is down
    var m = Math.max(0, Math.min(1, (t - 0.9) / 0.08)), le = Math.max(el, 0.3) * (1 - m) + 0.95 * m, la = az + m * 2.2;
    this.lightDir = (this.lightDir || new THREE.Vector3()).set(Math.cos(le) * Math.cos(la), Math.sin(le), Math.cos(le) * Math.sin(la));
  };
  Env.prototype.setAz = function (a) { this.az = a; };
  Env.prototype.setGrade = function (th) { th = th || THEMES.dawn; this.tint = th.tint; this.nightMin = th.night; this.t = -1; };
  Env.prototype.update = function (dt, camera, focus, seaY) {
    this.time += dt; var u = this.sky.material.uniforms; u.uT.value = this.time;
    this.sky.position.copy(camera.position); this.sea.position.set(Math.round(camera.position.x / 12) * 12, seaY, Math.round(camera.position.z / 12) * 12);
    this.sea.material.uniforms.uT.value = this.time; this.sea.material.uniforms.uCam.value.copy(camera.position);
    this.puffs.rotation.y = this.time * 0.004; this.puffs.position.y = seaY + 8;
    if (focus) { var tx = Math.round(focus.x), ty = Math.round(focus.y), tz = Math.round(focus.z); this.sun.target.position.set(tx, ty, tz); this.sun.position.set(tx + this.lightDir.x * 70, ty + this.lightDir.y * 70, tz + this.lightDir.z * 70); }
  };
  G.Env = Env;

  /* ---------------- the world, from World.Isles ---------------- */
  var tuftGeo = null;
  function tufts() {
    if (tuftGeo) return tuftGeo; var p = [], c = [], n = [], dark = new THREE.Color(0.5, 0.5, 0.5), light = new THREE.Color(1, 1, 1);
    for (var i = 0; i < 3; i++) { var a = i * 2.1 + 0.3, dx = Math.cos(a), dz = Math.sin(a), lean = 0.08 + i * 0.03, h = 0.2 + (i % 2) * 0.1, w = 0.045;
      for (var f = 0; f < 2; f++) { var sg = f ? -1 : 1; p.push(dx * 0.05 - sg * dz * w, 0, dz * 0.05 + sg * dx * w, dx * 0.05 + sg * dz * w, 0, dz * 0.05 - sg * dx * w, dx * (0.05 + lean), h, dz * (0.05 + lean));
      c.push(dark.r, dark.g, dark.b, dark.r, dark.g, dark.b, light.r, light.g, light.b); n.push(0, 1, 0, 0, 1, 0, 0, 1, 0); } }
    tuftGeo = new THREE.BufferGeometry(); tuftGeo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); tuftGeo.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); tuftGeo.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
    return tuftGeo;
  }
  function prop(name, x, y, z, rot, scale) { var src = G.props[name]; if (!src) return null; var o = src.clone(); o.position.set(x, y, z); o.rotation.y = (rot || 0) * Math.PI / 2; o.scale.setScalar(scale || G.K); o.traverse(function (m) { m.userData.prop = true; if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } }); return o; }
  G.prop = prop;

  G.buildWorld = function (T, themeId) {
    setTheme(themeId);
    var root = new THREE.Group(), R = rng(T.seed ^ 0x9e3779b9), B = new Builder(), Gd = new Builder(), Cr = new Builder(), i, tuftCol = lin(theme.tuft);
    var W = { root: root, T: T, beacons: [], vaults: [], flames: [], springs: [], crumbles: [], movers: [], rings: [], drafts: [], wisps: [], memory: null };
    function inOther(s, x, z, m) { for (var k = 0; k < T.solids.length; k++) { var o = T.solids[k]; if (o === s || o.c !== 'isle' || o.isle !== s.isle) continue; if (x > o.x0 + m && x < o.x1 - m && z > o.z0 + m && z < o.z1 - m) return true; } return false; }
    // one mesh per island, so what is behind the camera or lost in the haze is not drawn
    var chunks = {};
    T.solids.forEach(function (s) {
      var x0 = s.x0, x1 = s.x1, z0 = s.z0, z1 = s.z1, y0 = s.y0, y1 = s.y1, c = s.c, ci = s.isle != null ? s.isle : T.isleAt((x0 + x1) / 2, (z0 + z1) / 2).i;
      B = chunks[ci] || (chunks[ci] = new Builder());
      if (c === 'isle' || c === 'islet') {
        if (c === 'islet' || !s.lobe) top(T.solids.filter(function (o) { return o === s || (c === 'isle' && o.c === 'isle' && o.isle === s.isle); }), y1);
        B.box(x0 + 0.25, x1 - 0.25, y0 - 0.2, y1 - 2.5, z0 + 0.25, z1 - 0.25, PAL.rock, 0.1);
        B.hang(x0 + 0.3, x1 - 0.3, z0 + 0.3, z1 - 0.3, y0 - 0.1, Math.min(x1 - x0, z1 - z0) * (0.75 + R() * 0.5), R);
        // crystals growing from the underside
        for (var k2 = 0, nk = c === 'islet' ? 1 : s.lobe ? 1 : 3; k2 < nk; k2++) { var kx = x0 + (x1 - x0) * (0.25 + R() * 0.5), kz = z0 + (z1 - z0) * (0.25 + R() * 0.5), kh = 1.2 + R() * 1.8, ky = y0 - (Math.min(x1 - x0, z1 - z0) * 0.25); spike(Cr, kx, ky, kz, 0.35 + R() * 0.3, -kh, R); }
      } else if (c === 'pad') {
        B.box(x0, x1, y1 - 0.32, y1, z0, z1, PAL.stone[2], 0.08);
        B.box(x0 + 0.18, x1 - 0.18, y0, y1 - 0.32, z0 + 0.18, z1 - 0.18, PAL.stone[3], 0.1);
        Gd.box(x0 + 0.5, x1 - 0.5, y1 - 0.02, y1 + 0.015, z0 + 0.5, z1 - 0.5, PAL.gold, 0.0, true); B.box(x0 + 0.62, x1 - 0.62, y1 - 0.02, y1 + 0.02, z0 + 0.62, z1 - 0.62, PAL.stone[0], 0.0, true);
        B.hang(x0 + 0.3, x1 - 0.3, z0 + 0.3, z1 - 0.3, y0 + 0.05, 1.2 + R() * 1.6, R);
      } else if (c === 'column') {
        var w = Math.min(x1 - x0, z1 - z0), ins = 0.28;
        B.box(x0, x1, y1 - 0.3, y1, z0, z1, PAL.stone[2], 0.07); B.box(x0 + 0.14, x1 - 0.14, y1 - 0.62, y1 - 0.3, z0 + 0.14, z1 - 0.14, PAL.stone[0], 0.07, true);
        for (var yy = y1 - 0.62, n2 = 0; yy > y1 - 30; n2++) { var hh = 2.3 + (n2 % 3) * 0.5; B.box(x0 + ins, x1 - ins, yy - hh, yy, z0 + ins, z1 - ins, PAL.column[n2 & 1], 0.09, true); yy -= hh; }
        Gd.box(x0 + 0.1, x1 - 0.1, y1 - 0.72, y1 - 0.62, z0 + 0.1, z1 - 0.1, PAL.gold, 0.02);
      } else if (c === 'pillar') {
        B.box(x0 - 0.06, x1 + 0.06, y0, y0 + 0.4, z0 - 0.06, z1 + 0.06, PAL.stone[1], 0.07, true);
        B.ashlar(x0 + 0.1, x1 - 0.1, y0 + 0.4, y1 - 0.3, z0 + 0.1, z1 - 0.1, R, PAL.column, { course: 1.3, len: 9, bevel: 0.08 });
        B.box(x0 - 0.05, x1 + 0.05, y1 - 0.3, y1, z0 - 0.05, z1 + 0.05, PAL.stone[2], 0.07);
      } else if (c === 'spring') {
        B.box(x0, x1, y0, y1 - 0.08, z0, z1, PAL.stone[1], 0.05, true); Gd.box(x0 + 0.1, x1 - 0.1, y1 - 0.08, y1 - 0.02, z0 + 0.1, z1 - 0.1, PAL.gold, 0.02, true);
        Cr.box(x0 + 0.3, x1 - 0.3, y1 - 0.06, y1, z0 + 0.3, z1 - 0.3, PAL.teal, 0.02, true); W.springs.push(s);
      } else if (c === 'dais') {
        B.ashlar(x0, x1, y0, y1, z0, z1, R, PAL.stone, { len: 1.6, bevel: 0.05 }); Gd.box(x0 + 0.5, x1 - 0.5, y1 - 0.01, y1 + 0.012, z0 + 0.5, z1 - 0.5, PAL.gold, 0, true); B.box(x0 + 0.62, x1 - 0.62, y1 - 0.01, y1 + 0.016, z0 + 0.62, z1 - 0.62, PAL.stone[2], 0, true);
      } else if (c === 'prop') { /* drawn by its model */ }
      else if (c === 'casket') {                              // the lid is its own mesh: it goes when the vault is stomped open
        B.ashlar(x0, x1, y0, y1 - 0.22, z0, z1, R, PAL.stone, { len: 1.3, course: 0.8 }); Gd.box(x0 - 0.02, x1 + 0.02, y0 + 0.3, y0 + 0.4, z0 - 0.02, z1 + 0.02, PAL.gold, 0.02);
        var lb = new Builder(), lg = new Builder(), lidG = new THREE.Group(); lb.box(x0 - 0.06, x1 + 0.06, y1 - 0.22, y1, z0 - 0.06, z1 + 0.06, PAL.stone[2], 0.07);
        lg.box(x0 + 0.35, x1 - 0.35, y1 - 0.01, y1 + 0.016, z0 + 0.35, z1 - 0.35, PAL.gold, 0, true); lg.box((x0 + x1) / 2 - 0.12, (x0 + x1) / 2 + 0.12, y1 - 0.01, y1 + 0.03, z0 + 0.1, z1 - 0.1, PAL.gold, 0, true); lg.box(x0 + 0.1, x1 - 0.1, y1 - 0.01, y1 + 0.03, (z0 + z1) / 2 - 0.12, (z0 + z1) / 2 + 0.12, PAL.gold, 0, true);
        lidG.add(lb.mesh(mats.stone)); lidG.add(lg.mesh(mats.gold)); root.add(lidG); s.lid = lidG;
      }
      else if (c === 'crumble') {                             // its own mesh, so it can shake and drop away
        var cb = new Builder(); cb.box(x0, x1, y1 - 0.26, y1, z0, z1, PAL.stone[3], 0.08); cb.box(x0 + 0.22, x1 - 0.22, y0 - 0.2, y1 - 0.26, z0 + 0.22, z1 - 0.22, PAL.stoneDark, 0.1);
        cb.box(x0 + 0.3, x0 + 0.42, y1 - 0.01, y1 + 0.012, z0 + 0.2, z1 - 0.5, PAL.stoneDark, 0, true); cb.box(x0 + 0.42, x1 - 0.5, y1 - 0.01, y1 + 0.012, z0 + 0.9, z0 + 1.0, PAL.stoneDark, 0, true); cb.box(x1 - 0.7, x1 - 0.6, y1 - 0.01, y1 + 0.012, z0 + 0.5, z1 - 0.2, PAL.stoneDark, 0, true);
        var cmesh = cb.mesh(mats.stone); root.add(cmesh); W.crumbles.push(cmesh);
      } else if (c === 'mover') {                             // a slab held up by a crystal; built round its own origin so it can travel
        var mw = (x1 - x0) / 2, mb = new Builder(), mg = new Builder(), mc = new Builder(), grp = new THREE.Group();
        mb.box(-mw, mw, -0.28, 0, -mw, mw, PAL.stone[2], 0.08); mb.box(-mw + 0.2, mw - 0.2, -0.62, -0.28, -mw + 0.2, mw - 0.2, PAL.stone[3], 0.1);
        mg.box(-mw + 0.35, mw - 0.35, -0.01, 0.014, -mw + 0.35, mw - 0.35, PAL.gold, 0, true); mb.box(-mw + 0.48, mw - 0.48, -0.01, 0.018, -mw + 0.48, mw - 0.48, PAL.stone[0], 0, true);
        spike(mc, 0, -0.6, 0, 0.5, -1.5, R); grp.add(mb.mesh(mats.stone)); grp.add(mg.mesh(mats.gold)); var mcm = mc.mesh(mats.crystal); mcm.castShadow = false; grp.add(mcm); root.add(grp); W.movers.push({ obj: grp, s: s });
      } else if (c === 'ramp') {
        var rp = s.ramp, alongX = rp.axis === 'x', hi = rp.dir > 0 ? 1 : 0, low = rp.low;
        var pt = function (u, y, v) { var a = alongX ? x0 + (x1 - x0) * u : z0 + (z1 - z0) * u, b = alongX ? z0 + (z1 - z0) * v : x0 + (x1 - x0) * v; return alongX ? [a, y, b] : [b, y, a]; };
        var A0 = pt(hi, y1, 0), A1 = pt(hi, y1, 1), L0 = pt(1 - hi, low, 0), L1 = pt(1 - hi, low, 1), C0 = pt(hi, y0, 0), C1 = pt(hi, y0, 1), D0 = pt(1 - hi, y0, 0), D1 = pt(1 - hi, y0, 1), sg = hi ? 1 : -1;
        B.quad(A0, A1, L1, L0, shade(PAL.stone[2], 1.05), [0, 1, 0]); B.quad(A0, A1, C1, C0, PAL.stone[1], alongX ? [sg, 0, 0] : [0, 0, sg]);
        B.quad(A0, L0, D0, C0, PAL.stone[3], alongX ? [0, 0, -1] : [-1, 0, 0]); B.quad(A1, L1, D1, C1, PAL.stone[3], alongX ? [0, 0, 1] : [1, 0, 0]);
        for (var rk = 1; rk < 5; rk++) { var ru = hi ? 1 - rk / 5 : rk / 5, ry = low + (y1 - low) * (1 - rk / 5), e0 = pt(ru, ry + 0.012, 0.08), e1 = pt(ru, ry + 0.012, 0.92), ru2 = ru + (hi ? -0.012 : 0.012), ry2 = low + (y1 - low) * (1 - rk / 5 - 0.012), f0 = pt(ru2, ry2 + 0.012, 0.08), f1 = pt(ru2, ry2 + 0.012, 0.92); Gd.quad(e0, e1, f1, f0, PAL.gold, [0, 1, 0]); }
      }
      else {
        var float = y0 > -1e3 && S.groundAt(T, (x0 + x1) / 2, (z0 + z1) / 2, y0 + 0.05).y < y0 - 0.5;
        B.ashlar(x0, x1, y0, y1, z0, z1, R, c === 'fin' ? PAL.column : PAL.stone, { hollow: true, float: float });
        if (c === 'tower' || c === 'lintel' || c === 'fin') Gd.box(x0 - 0.03, x1 + 0.03, y1 - 0.42, y1 - 0.3, z0 - 0.03, z1 + 0.03, PAL.gold, 0.02);
      }
    });
    // turf inside a rim of hewn blocks, over the union of an island's rectangles
    function top(rects, y) {
      var xs = [], zs = [], d = 0.62, i, j;
      rects.forEach(function (q) { [q.x0, q.x1].forEach(function (v) { if (xs.indexOf(v) < 0) xs.push(v); }); [q.z0, q.z1].forEach(function (v) { if (zs.indexOf(v) < 0) zs.push(v); }); });
      xs.sort(function (a, b) { return a - b; }); zs.sort(function (a, b) { return a - b; });
      function inside(i, j) { if (i < 0 || j < 0 || i >= xs.length - 1 || j >= zs.length - 1) return false; var x = (xs[i] + xs[i + 1]) / 2, z = (zs[j] + zs[j + 1]) / 2; for (var k = 0; k < rects.length; k++) if (x > rects[k].x0 && x < rects[k].x1 && z > rects[k].z0 && z < rects[k].z1) return true; return false; }
      function strip(a0, a1, b0, b1, alongX) {
        var L = a1 - a0; if (L < 0.05) return; var n = Math.max(1, Math.round(L / 2.2));
        for (var cc = 0; cc < 2; cc++) { var cs = [a0]; for (var k = 1; k < n + (cc ? 1 : 0); k++) cs.push(a0 + L * (k - (cc ? 0.5 : 0)) / n); cs.push(a1);
          for (k = 0; k < cs.length - 1; k++) { if (alongX) B.box(cs[k], cs[k + 1], y - 1.3 * (cc + 1), y - 1.3 * cc, b0, b1, PAL.stone[Math.floor(R() * 4)], 0.07, true); else B.box(b0, b1, y - 1.3 * (cc + 1), y - 1.3 * cc, cs[k], cs[k + 1], PAL.stone[Math.floor(R() * 4)], 0.07, true); } }
      }
      for (i = 0; i < xs.length - 1; i++) for (j = 0; j < zs.length - 1; j++) {
        if (!inside(i, j)) continue;
        var W_ = !inside(i - 1, j), E_ = !inside(i + 1, j), S_ = !inside(i, j - 1), N_ = !inside(i, j + 1), ax0 = xs[i], ax1 = xs[i + 1], az0 = zs[j], az1 = zs[j + 1];
        if (S_) strip(ax0, ax1, az0, az0 + d, true); if (N_) strip(ax0, ax1, az1 - d, az1, true);
        if (W_) strip(az0 + (S_ ? d : 0), az1 - (N_ ? d : 0), ax0, ax0 + d, false); if (E_) strip(az0 + (S_ ? d : 0), az1 - (N_ ? d : 0), ax1 - d, ax1, false);
        B.box(ax0 + (W_ ? d - 0.03 : 0), ax1 - (E_ ? d - 0.03 : 0), y - 0.5, y, az0 + (S_ ? d - 0.03 : 0), az1 - (N_ ? d - 0.03 : 0), PAL.grass[0], 0, true);
      }
    }
    function spike(b, x, y, z, r, h, RR) { var pts = [], n = 5, a0 = RR() * 6; for (var k = 0; k < n; k++) pts.push([x + Math.cos(a0 + k / n * 6.283) * r, y, z + Math.sin(a0 + k / n * 6.283) * r]); var tip = [x + (RR() - 0.5) * r, y + h, z + (RR() - 0.5) * r], top = [x, y - h * 0.18, z]; for (k = 0; k < n; k++) { b.tri(pts[k], pts[(k + 1) % n], tip, PAL.teal, [pts[k][0] - x, 0, pts[k][2] - z]); b.tri(pts[k], pts[(k + 1) % n], top, PAL.teal, [0, -h, 0]); } }
    W.spike = spike;
    Object.keys(chunks).forEach(function (k) { if (chunks[k].len) root.add(chunks[k].mesh(mats.stone)); }); var gm = Gd.mesh(mats.gold); root.add(gm); var cm = Cr.mesh(mats.crystal); cm.castShadow = false; root.add(cm);

    // turf: blades and small flowers on open ground
    var fl = [], M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), sc = new THREE.Vector3(), col = new THREE.Color();
    T.solids.forEach(function (s) {
      if (s.c !== 'isle' && s.c !== 'islet') return; var spots = [], area = (s.x1 - s.x0) * (s.z1 - s.z0), n = Math.round(area * theme.tufts);
      for (var k = 0; k < n; k++) { var x = s.x0 + 0.8 + R() * (s.x1 - s.x0 - 1.6), z = s.z0 + 0.8 + R() * (s.z1 - s.z0 - 1.6); if (S.groundAt(T, x, z, s.y1 + 9).y > s.y1 + 0.01) continue; spots.push([x - (s.x0 + s.x1) / 2, 0, z - (s.z0 + s.z1) / 2]); }
      if (!spots.length) return; var im = new THREE.InstancedMesh(tufts(), mats.grass, spots.length);
      spots.forEach(function (p, k) { e.set(0, R() * 6.283, 0); q.setFromEuler(e); var ss = 0.7 + R() * 0.9; sc.set(ss, ss * (0.7 + R() * 0.7), ss); v.set(p[0], p[1], p[2]); M.compose(v, q, sc); im.setMatrixAt(k, M); col.copy(tuftCol).multiplyScalar(0.8 + R() * 0.35); im.setColorAt(k, col); });
      im.position.set((s.x0 + s.x1) / 2, s.y1, (s.z0 + s.z1) / 2); im.geometry = tufts().clone(); im.geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, 0), Math.hypot(s.x1 - s.x0, s.z1 - s.z0) / 2 + 1); im.receiveShadow = true; root.add(im);
    });
    T.solids.forEach(function (s) { if (s.c !== 'isle' && s.c !== 'islet') return; var n = Math.round((s.x1 - s.x0) * (s.z1 - s.z0) * 0.05); for (var k = 0; k < n; k++) { var x = s.x0 + 0.8 + R() * (s.x1 - s.x0 - 1.6), z = s.z0 + 0.8 + R() * (s.z1 - s.z0 - 1.6); if (S.groundAt(T, x, z, s.y1 + 9).y > s.y1 + 0.01) continue; fl.push([x, s.y1, z]); } });
    var fgeo = new THREE.IcosahedronGeometry(0.075, 0), fmat = new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: 0x333333 }), fm = new THREE.InstancedMesh(fgeo, fmat, Math.max(1, fl.length)), fc = theme.flowers.map(lin);
    fl.forEach(function (p, k) { v.set(p[0], p[1] + 0.2 + R() * 0.14, p[2]); sc.setScalar(0.8 + R() * 0.7); M.compose(v, q, sc); fm.setMatrixAt(k, M); fm.setColorAt(k, fc[Math.floor(R() * fc.length)]); });
    fm.count = fl.length; fm.frustumCulled = false; root.add(fm);

    // dressing
    T.decor.forEach(function (d) { if (d.k !== 'grate') return; var gb = new Builder(), gc = new Builder(), w = 1.9, t = 0.22; gb.box(d.x - w, d.x + w, d.y, d.y + 0.07, d.z - w, d.z - w + t, PAL.gold, 0.01, true); gb.box(d.x - w, d.x + w, d.y, d.y + 0.07, d.z + w - t, d.z + w, PAL.gold, 0.01, true); gb.box(d.x - w, d.x - w + t, d.y, d.y + 0.07, d.z - w + t, d.z + w - t, PAL.gold, 0.01, true); gb.box(d.x + w - t, d.x + w, d.y, d.y + 0.07, d.z - w + t, d.z + w - t, PAL.gold, 0.01, true); gc.box(d.x - w + t, d.x + w - t, d.y, d.y + 0.03, d.z - w + t, d.z + w - t, PAL.teal, 0, true); root.add(gb.mesh(mats.gold)); var gm2 = gc.mesh(mats.crystal); gm2.castShadow = false; root.add(gm2); });
    var DEC = { banner: ['banner_patternA_blue', 1], rubble: ['coin_stack_medium', 1], urn: ['barrel_small', 1], crates: ['box_small', 1], candles: ['candle_triple', 1.3], tile: ['floor_tile_small_decorated', 0.8], tileBroken: ['floor_tile_small_broken_A', 0.8], weeds: ['floor_tile_small_weeds_A', 0.8] };
    T.decor.forEach(function (d) {
      if (d.k === 'brazier') { W.flames.push(brazier(root, d.x, d.y, d.z, true)); return; }
      var def = DEC[d.k]; if (!def) return; var name = def[0]; if (d.k === 'banner' && R() < 0.5) name = 'banner_patternB_blue';
      var o = prop(name, d.x, d.y + (d.k === 'tile' || d.k === 'tileBroken' || d.k === 'weeds' ? 0.06 : 0), d.z, d.rot, G.K * def[1]);
      if (o) { if (d.k === 'banner') o.position.y = d.y - 3.73 * G.K; root.add(o); }
    });

    // beacons, vaults, the gate
    T.beacons.forEach(function (b) { var f = brazier(root, b.x, b.y, b.z, false); f.beam = beam(root, b.x, b.y + 1, b.z, 0x9fd8ff, 0.16); W.beacons.push(f); W.flames.push(f); });
    T.vaults.forEach(function (vt) { var cache = vt.kind === 'cache', o = prop(cache ? 'chest' : 'chest_gold', vt.x, vt.y, vt.z, vt.rot, G.K * (cache ? 0.8 : 1.05)), lid = null; if (o) { o.traverse(function (m) { if (m.name === 'chest_gold_lid' || /lid/.test(m.name)) lid = m; }); root.add(o); } var bm = beam(root, vt.x, vt.y + 0.6, vt.z, cache ? 0xfff0d0 : 0xffd870, cache ? 0.07 : 0.12, cache ? 0.45 : 0.6, cache ? 16 : 26); if (vt.kind === 'sealed' && o) o.visible = false; W.vaults.push({ obj: o, lid: lid, beam: bm, open: 0, a0: cache ? 0.07 : 0.12, seal: vt.s ? vt.s.lid : null }); });
    if (T.gate) W.gate = portal(root, T.gate);
    // rings to fly through, thermals, wisps, the map's one memory
    var torus = new THREE.TorusGeometry(1.25, 0.1, 8, 30);
    T.rings.forEach(function (rg) { var g = new THREE.Group(), m = new THREE.Mesh(torus, mats.gold), h = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 4.4), new THREE.MeshBasicMaterial({ map: tex.soft, color: 0xffc860, transparent: true, opacity: 0.28, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); g.add(m); g.add(h); g.position.set(rg.x, rg.y, rg.z); if (rg.up) g.rotation.x = Math.PI / 2; else if (rg.axis === 'x') g.rotation.y = Math.PI / 2; root.add(g); W.rings.push({ obj: g, r: rg, k: 0 }); });
    T.drafts.forEach(function (d) { var h = d.y1 - d.y0, m = new THREE.Mesh(new THREE.CylinderGeometry(d.r, d.r * 0.85, h, 20, 1, true), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false, uniforms: { uT: { value: 0 }, uC: { value: new THREE.Color(0xcffff4) } }, vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }', fragmentShader: 'uniform vec3 uC; uniform float uT; varying vec2 vUv; void main(){ float s=fract(vUv.x*7.+sin(vUv.y*8.+uT)*0.12); float st=smoothstep(0.38,0.5,s)*smoothstep(0.62,0.5,s); float fl=fract(vUv.y*2.5-uT*0.8); float a=st*(0.2+0.8*fl*fl)*smoothstep(0.,0.08,vUv.y)*smoothstep(1.,0.6,vUv.y); gl_FragColor=vec4(uC*a*0.4,1.); }' })); m.position.set(d.x, d.y0 + h / 2, d.z); root.add(m); W.drafts.push(m); });
    var wcore = new THREE.OctahedronGeometry(0.55, 0), worb = new THREE.OctahedronGeometry(0.16, 0), weye = new THREE.IcosahedronGeometry(0.09, 0), wmat = new THREE.MeshStandardMaterial({ color: lin(0x3a2260), emissive: lin(0x7a35e0), emissiveIntensity: 0.75, roughness: 0.3, flatShading: true }), emat = new THREE.MeshBasicMaterial({ color: 0xfff2b0, fog: false });
    T.wisps.forEach(function (w) { var g = new THREE.Group(), c = new THREE.Mesh(wcore, wmat), orbs = [], k; c.castShadow = true; c.scale.set(1, 1.25, 1); g.add(c); for (k = 0; k < 3; k++) { var o = new THREE.Mesh(worb, wmat); g.add(o); orbs.push(o); } for (k = 0; k < 2; k++) { var ey = new THREE.Mesh(weye, emat); ey.position.set(k ? 0.17 : -0.17, 0.12, 0.3); c.add(ey); } var h = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 3.4), new THREE.MeshBasicMaterial({ map: tex.soft, color: 0x9a55ff, transparent: true, opacity: 0.4, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); g.add(h); g.position.set(w.x, w.y, w.z); root.add(g); W.wisps.push({ obj: g, core: c, orbs: orbs, halo: h, w: w }); });
    if (T.memory) { var mo = new THREE.Group(), bk = prop('spellbook_open', 0, 0, 0, 0, 1.5), mh = new THREE.Mesh(new THREE.PlaneGeometry(4, 4), new THREE.MeshBasicMaterial({ map: tex.soft, color: 0xffe9a0, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); if (bk) { bk.rotation.x = -0.5; mo.add(bk); } mo.position.set(T.memory.x, T.memory.y, T.memory.z); root.add(mo); mh.position.copy(mo.position); root.add(mh); W.memory = { obj: mo, halo: mh, beam: beam(root, T.memory.x, T.memory.y, T.memory.z, 0xffe9a0, 0.1, 0.22, 40) }; }
    return W;
  };
  G.disposeWorld = function (W) { if (!W) return; var keep = {}; for (var k in mats) keep[mats[k].uuid] = 1; W.root.traverse(function (o) { if (o.userData.prop) return; if (o.geometry) o.geometry.dispose(); if (o.material && !keep[o.material.uuid] && o.material.dispose) o.material.dispose(); }); if (W.root.parent) W.root.parent.remove(W.root); };

  /* ---------------- glowing things ---------------- */
  var FLAME_FS = 'precision highp float; uniform float uT,uLit; uniform vec3 uC; varying vec2 vUv;' + NOISE + 'void main(){ vec2 p=vUv; p.x=(p.x-.5)*2.; float n=fbm(vec2(p.x*2.2,p.y*2.6-uT*2.4)); float w=(1.-p.y)*(0.55+0.5*n); float f=smoothstep(w,w-0.35,abs(p.x)+p.y*0.25)*smoothstep(0.,0.12,p.y); f*=smoothstep(1.,0.55,p.y+n*0.25); vec3 c=mix(uC,vec3(1.,.97,.8),smoothstep(0.35,1.,f)*(1.-p.y)); gl_FragColor=vec4(c*f*(0.2+uLit*0.62),1.); }';
  function brazier(root, x, y, z, lit) {
    var b = new Builder(), g = new Builder();
    b.box(x - 0.42, x + 0.42, y, y + 0.22, z - 0.42, z + 0.42, PAL.stone[1], 0.05, true); b.box(x - 0.2, x + 0.2, y + 0.22, y + 0.72, z - 0.2, z + 0.2, PAL.stone[0], 0.05, true); b.box(x - 0.5, x + 0.5, y + 0.72, y + 0.98, z - 0.5, z + 0.5, PAL.stone[2], 0.09);
    g.box(x - 0.56, x + 0.56, y + 0.92, y + 1.04, z - 0.56, z + 0.56, PAL.gold, 0.03);
    root.add(b.mesh(mats.stone)); root.add(g.mesh(mats.gold));
    var fm = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 2.3), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, uniforms: { uT: { value: Math.random() * 9 }, uLit: { value: lit ? 1 : 0 }, uC: { value: new THREE.Color(lit ? 0xffa53a : 0x58c8ff) } }, vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }', fragmentShader: FLAME_FS }));
    fm.position.set(x, y + 2.05, z); root.add(fm);
    var light = new THREE.Mesh(new THREE.PlaneGeometry(5, 5), new THREE.MeshBasicMaterial({ map: tex.soft, color: lit ? 0xffa040 : 0x3aa0ff, transparent: true, opacity: lit ? 0.3 : 0.14, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); light.position.copy(fm.position); root.add(light);
    return { mesh: fm, halo: light, lit: lit ? 1 : 0, x: x, y: y, z: z };
  }
  function beam(root, x, y, z, hex, a, r, h) {
    h = h || 90; var m = new THREE.Mesh(new THREE.CylinderGeometry(r || 0.9, r || 0.9, h, 16, 1, true), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false, uniforms: { uC: { value: new THREE.Color(hex) }, uA: { value: a }, uT: { value: 0 } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }', fragmentShader: 'uniform vec3 uC; uniform float uA,uT; varying vec2 vUv; void main(){ float f=pow(1.-vUv.y,1.6)*smoothstep(0.,0.03,vUv.y); f*=0.8+0.2*sin(vUv.y*40.-uT*3.); gl_FragColor=vec4(uC*uA*f,1.); }' }));
    m.position.set(x, y + h / 2, z); root.add(m); return m;
  }
  function portal(root, gt) {
    var m = new THREE.Mesh(new THREE.PlaneGeometry(4.5, 4.7), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false, uniforms: { uT: { value: 0 }, uOn: { value: 0.55 } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
      fragmentShader: 'precision highp float; uniform float uT,uOn; varying vec2 vUv;' + NOISE + 'void main(){ vec2 p=(vUv-.5)*2.; float r=length(p), a=atan(p.y,p.x); float n=fbm(vec2(a*1.6+r*3.-uT*0.7, r*2.4-uT*0.5)); float n2=fbm(vec2(p.x*3.+uT*0.2,p.y*3.-uT*0.9)); float f=smoothstep(0.25,0.9,n*0.7+n2*0.5); vec3 c=mix(vec3(0.2,0.75,0.95),vec3(1.,0.86,0.45),n2); float edge=smoothstep(0.98,0.7,max(abs(p.x),abs(p.y))); gl_FragColor=vec4(c*(0.08+f*0.42)*edge*uOn,1.); }' }));
    m.position.set(gt.x, gt.y + 2.35, gt.z); m.rotation.y = gt.rot * Math.PI / 2; root.add(m);
    return { mesh: m };
  }
  G.fxUpdate = function (W, dt, camera, time) {
    if (!W) return; var i;
    for (i = 0; i < W.flames.length; i++) { var f = W.flames[i]; f.mesh.material.uniforms.uT.value += dt; f.mesh.quaternion.copy(camera.quaternion); f.halo.quaternion.copy(camera.quaternion); if (f.beam) f.beam.material.uniforms.uT.value = time; }
    for (i = 0; i < W.vaults.length; i++) { var v = W.vaults[i]; if (v.open > 0 && v.open < 1) { v.open = Math.min(1, v.open + dt * 2.2); if (v.lid) v.lid.rotation.x = -1.9 * (1 - Math.pow(1 - v.open, 3)); v.beam.material.uniforms.uA.value = v.a0 * (1 - v.open); } v.beam.material.uniforms.uT.value = time; }
    if (W.gate) W.gate.mesh.material.uniforms.uT.value = time;
    var T = W.T, k;
    for (i = 0; i < W.rings.length; i++) { var rg = W.rings[i]; if (rg.r.hit) { if (rg.obj.visible) { rg.k += dt * 5; rg.obj.scale.setScalar(1 + rg.k); if (rg.k > 1) rg.obj.visible = false; } continue; } var ps = 1 + Math.sin(time * 3 + i) * 0.05; rg.obj.children[0].scale.setScalar(ps); rg.obj.children[1].quaternion.copy(camera.quaternion); if (rg.obj.rotation.x || rg.obj.rotation.y) rg.obj.children[1].quaternion.premultiply(rg.obj.quaternion.clone().invert()); }
    for (i = 0; i < W.drafts.length; i++) W.drafts[i].material.uniforms.uT.value = time;
    for (i = 0; i < W.wisps.length; i++) { var ws = W.wisps[i], w = ws.w; ws.obj.visible = w.alive; if (!w.alive) continue; ws.obj.position.set(w.px == null ? w.x : w.px, (w.py == null ? w.y : w.py) + Math.sin(time * 2.4 + i) * 0.12, w.pz == null ? w.z : w.pz); ws.core.rotation.y = w.face == null ? time * 1.5 : w.face; for (k = 0; k < 3; k++) { var oa = time * 2.6 + k * 2.094 + i; ws.orbs[k].position.set(Math.cos(oa) * 0.95, Math.sin(oa * 1.3) * 0.3, Math.sin(oa) * 0.95); } ws.halo.quaternion.copy(camera.quaternion); }
    for (i = 0; i < W.movers.length; i++) { var mv = W.movers[i]; mv.obj.position.set((mv.s.x0 + mv.s.x1) / 2, mv.s.y1, (mv.s.z0 + mv.s.z1) / 2); }
    for (i = 0; i < W.crumbles.length; i++) { var cr = T.crumbles[i], cm = W.crumbles[i]; cm.visible = !cr.gone; if (cr.t > 0 && !cr.gone) cm.position.set((Math.random() - 0.5) * 0.06, -cr.t * 0.12, (Math.random() - 0.5) * 0.06); else cm.position.set(0, 0, 0); }
    if (W.memory) { var mt = T.memory.taken; W.memory.obj.visible = W.memory.halo.visible = W.memory.beam.visible = !mt; if (!mt) { W.memory.obj.rotation.y = time * 1.2; W.memory.obj.position.y = T.memory.y + Math.sin(time * 1.7) * 0.15; W.memory.halo.quaternion.copy(camera.quaternion); W.memory.beam.material.uniforms.uT.value = time; } }
  };
  G.lightBeacon = function (W, i) { var f = W.beacons[i]; if (!f) return; f.lit = 1; f.mesh.material.uniforms.uLit.value = 1.15; f.mesh.material.uniforms.uC.value.setHex(0xffa53a); f.halo.material.color.setHex(0xffa040); f.halo.material.opacity = 0.3; f.beam.material.uniforms.uC.value.setHex(0xffc860); f.beam.material.uniforms.uA.value = 0.2; };
  G.openVault = function (W, i) { var v = W.vaults[i]; if (v && !v.open) { v.open = 0.001; if (v.seal) { v.seal.visible = false; if (v.obj) v.obj.visible = true; } } };

  /* ---------------- star-glass ---------------- */
  G.makeShards = function (root, list) {
    var geo = new THREE.OctahedronGeometry(0.3, 0); geo.scale(0.72, 1.25, 0.72);
    var mat = new THREE.MeshStandardMaterial({ color: lin(0xcffdf5), emissive: lin(0x49e3cf), emissiveIntensity: 1.15, roughness: 0.15, metalness: 0.1, flatShading: true });
    var im = new THREE.InstancedMesh(geo, mat, list.length), pos = new Float32Array(list.length * 3);
    var pts = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(pos, 3)), new THREE.PointsMaterial({ map: tex.soft, color: 0x66f2e0, size: 2.3, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true, fog: false }));
    pts.frustumCulled = false; im.frustumCulled = false; root.add(im); root.add(pts);
    var M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), zero = new THREE.Vector3(0, 0, 0);
    return { update: function (t) {
      for (var i = 0; i < list.length; i++) { var s = list[i]; if (s.taken) { v.set(0, -9999, 0); M.compose(v, q, zero); pos[i * 3 + 1] = -9999; } else { var y = s.y + Math.sin(t * 2 + i) * 0.12; e.set(0, t * 1.6 + i, 0.2); q.setFromEuler(e); v.set(s.x, y, s.z); M.compose(v, q, one); pos[i * 3] = s.x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = s.z; } im.setMatrixAt(i, M); }
      im.instanceMatrix.needsUpdate = true; pts.geometry.attributes.position.needsUpdate = true;
    } };
  };

  /* ---------------- particles ---------------- */
  G.makeParticles = function (scene, n) {
    n = n || 260; var pos = new Float32Array(n * 3), col = new Float32Array(n * 3), size = new Float32Array(n), P = [], i;
    for (i = 0; i < n; i++) { P.push({ life: 0, max: 1, vx: 0, vy: 0, vz: 0, g: 0, s: 1, r: 1, gg: 1, b: 1 }); pos[i * 3 + 1] = -9999; }
    var geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.setAttribute('size', new THREE.BufferAttribute(size, 1));
    var mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, uniforms: { uMap: { value: tex.soft }, uPx: { value: 1 } },
      vertexShader: 'attribute float size; attribute vec3 color; varying vec3 vC; uniform float uPx; void main(){ vC=color; vec4 mv=modelViewMatrix*vec4(position,1.0); gl_PointSize=size*uPx/(-mv.z); gl_Position=projectionMatrix*mv; }',
      fragmentShader: 'uniform sampler2D uMap; varying vec3 vC; void main(){ gl_FragColor=vec4(vC*texture2D(uMap,gl_PointCoord).a,1.); }' });
    var pts = new THREE.Points(geo, mat); pts.frustumCulled = false; scene.add(pts); var next = 0, c = new THREE.Color();
    return {
      emit: function (k, x, y, z, o) { o = o || {}; c.setHex(o.color == null ? 0xffffff : o.color).convertSRGBToLinear(); var sp = o.speed == null ? 2 : o.speed;
        for (var j = 0; j < k; j++) { var p = P[next], a = Math.random() * 6.283, u = o.up == null ? 0.5 : o.up, el = (Math.random() - 0.5 + u) * 1.6; p.life = p.max = (o.life || 0.5) * (0.7 + Math.random() * 0.6); p.vx = Math.cos(a) * Math.cos(el) * sp * (0.5 + Math.random()) + (o.vx || 0); p.vz = Math.sin(a) * Math.cos(el) * sp * (0.5 + Math.random()) + (o.vz || 0); p.vy = Math.sin(el) * sp + (o.vy || 0); p.g = o.g == null ? 3 : o.g; p.s = (o.size || 0.5) * (0.6 + Math.random() * 0.8); p.r = c.r; p.gg = c.g; p.b = c.b;
          pos[next * 3] = x + (Math.random() - 0.5) * (o.spread || 0.3); pos[next * 3 + 1] = y + (Math.random() - 0.5) * (o.spread || 0.3); pos[next * 3 + 2] = z + (Math.random() - 0.5) * (o.spread || 0.3); next = (next + 1) % n; } },
      update: function (dt, h) { mat.uniforms.uPx.value = h * 1.1;
        for (var j = 0; j < n; j++) { var p = P[j]; if (p.life <= 0) continue; p.life -= dt; if (p.life <= 0) { pos[j * 3 + 1] = -9999; size[j] = 0; continue; } p.vy -= p.g * dt; pos[j * 3] += p.vx * dt; pos[j * 3 + 1] += p.vy * dt; pos[j * 3 + 2] += p.vz * dt; var f = p.life / p.max, a = Math.min(1, f * 2.2) * 0.85; col[j * 3] = p.r * a; col[j * 3 + 1] = p.gg * a; col[j * 3 + 2] = p.b * a; size[j] = p.s * (0.6 + 0.4 * f); }
        geo.attributes.position.needsUpdate = true; geo.attributes.color.needsUpdate = true; geo.attributes.size.needsUpdate = true; }
    };
  };
  G.blobShadow = function (scene) { var m = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.5), new THREE.MeshBasicMaterial({ map: tex.shadow, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, fog: false })); m.rotation.x = -Math.PI / 2; m.renderOrder = 2; scene.add(m); return m; };
  G.softTex = function () { return tex.soft; };

  /* ---------------- climbers ---------------- */
  var STATE_CLIP = { idle: 'Idle', run: 'Running_A', air: 'Jump_Idle', land: 'Jump_Land', hang: 'Cheer', climb: 'Cheer', mantle: 'Jump_Start', slide: 'Sit_Floor_Pose', belly: 'Jump_Idle', dive: 'Jump_Idle', glide: 'Jump_Idle', stomp: '2H_Melee_Attack_Spinning', wall: 'Jump_Idle', cheer: 'Cheer', interact: 'Interact', rest: 'Sit_Floor_Idle', cast: 'Spellcast_Raise' };
  function Rig(model) {
    var src = G.rigs[model]; this.model = model; this.root = new THREE.Group(); this.body = new THREE.Group(); this.root.add(this.body); this.body.add(src); this.src = src;
    src.scale.setScalar(G.K); this.mixer = new THREE.AnimationMixer(src); this.acts = {}; this.cur = null; this.name = '';
    this.sq = 1; this.sqV = 0; this.tilt = 0; this.roll = 0; this.spin = 0;
    // a sail of star-cloth for gliding
    var sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute([-1.5, 0, -0.35, 1.5, 0, -0.35, 0, 0.12, 0.9, -1.5, 0, -0.35, 0, 0.12, 0.9, 0, 0.3, -0.5, 1.5, 0, -0.35, 0, 0.3, -0.5, 0, 0.12, 0.9], 3)); sg.computeVertexNormals();
    this.sail = new THREE.Mesh(sg, new THREE.MeshStandardMaterial({ color: lin(0xfff0c0), emissive: lin(0xe9b949), emissiveIntensity: 0.55, side: THREE.DoubleSide, flatShading: true, transparent: true, opacity: 0.92, roughness: 0.6 })); this.sail.position.y = 2.0; this.sail.visible = false; this.sail.castShadow = true; this.body.add(this.sail);
    this.play('idle', 0);
  }
  Rig.prototype.play = function (name, fade, once) {
    if (this.name === name) return; var clip = G.clips[STATE_CLIP[name] || name]; if (!clip) return; this.name = name;
    var a = this.acts[clip.name] || (this.acts[clip.name] = this.mixer.clipAction(clip));
    a.reset(); a.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat, Infinity); a.clampWhenFinished = !!once; a.timeScale = 1;
    if (name === 'hang') { a.time = 0.55; a.timeScale = 0; } if (name === 'climb') { a.time = 0.4; a.timeScale = 0.6; }
    a.fadeIn(fade == null ? 0.12 : fade).play(); if (this.cur && this.cur !== a) this.cur.fadeOut(fade == null ? 0.12 : fade); this.cur = a;
  };
  // drive the rig from the controller's state
  Rig.prototype.fromSim = function (P, dt) {
    var sp = Math.sqrt(P.vx * P.vx + P.vz * P.vz), st = P.state, name = 'idle', tilt = 0;
    if (st === 'ground') { name = sp > 0.6 ? 'run' : 'idle'; tilt = Math.min(0.22, sp * 0.02); }
    else if (st === 'air') { name = 'air'; tilt = Math.max(-0.3, Math.min(0.35, -P.vy * 0.02)); }
    else if (st === 'slide') { name = P.slideKind === 'belly' ? 'belly' : 'slide'; tilt = P.slideKind === 'belly' ? 1.35 : -0.35; }
    else if (st === 'dive') { name = 'dive'; tilt = 1.25; } else if (st === 'glide') { name = 'glide'; tilt = 0.75; }
    else if (st === 'stomp') name = 'stomp'; else if (st === 'hang') name = 'hang'; else if (st === 'climb') name = 'climb'; else if (st === 'mantle') name = 'mantle'; else if (st === 'wall') { name = 'wall'; tilt = -0.25; }
    this.play(name, st === 'air' || st === 'dive' ? 0.08 : 0.12);
    if (name === 'run' && this.cur) this.cur.timeScale = Math.max(0.7, sp / 6.2);
    this.tilt += (tilt - this.tilt) * Math.min(1, 14 * dt);
    this.sqV += (1 - this.sq) * 260 * dt; this.sqV *= Math.pow(0.0008, dt); this.sq += this.sqV * dt; this.sq = Math.max(0.62, Math.min(1.4, this.sq));
    var w = 1 / Math.sqrt(this.sq); this.body.scale.set(w, this.sq, w); this.body.rotation.x = this.tilt; this.body.position.y = (st === 'slide' && P.slideKind !== 'belly') ? -0.05 : (name === 'belly' || name === 'dive' ? 0.55 : name === 'glide' ? 0.3 : 0);
    this.sail.visible = st === 'glide';
    this.root.position.set(P.x, P.y, P.z); this.root.rotation.y = P.yaw;
    this.mixer.update(dt);
  };
  Rig.prototype.idle = function (dt) { this.mixer.update(dt); };
  Rig.prototype.reset = function () { this.body.scale.set(1, 1, 1); this.body.rotation.set(0, 0, 0); this.body.position.set(0, 0, 0); this.sail.visible = false; this.sq = 1; this.sqV = 0; this.tilt = 0; this.root.rotation.set(0, 0, 0); this.root.position.set(0, 0, 0); };
  var rigCache = {};
  G.rig = function (model) { return rigCache[model] || (rigCache[model] = new Rig(model)); };

  /* ---------------- loading ---------------- */
  G.load = function (onProgress) {
    var L = new THREE.GLTFLoader(); if (window.MeshoptDecoder) L.setMeshoptDecoder(window.MeshoptDecoder);
    var models = window.Data.CLIMBERS.map(function (c) { return c.model; }), files = ['assets/anims.glb', 'assets/props.glb'].concat(models.map(function (m) { return 'assets/c_' + m + '.glb'; })), done = 0;
    function one(u) { return new Promise(function (ok, no) { L.load(u, function (g) { done++; G.progress = done / files.length; if (onProgress) onProgress(G.progress); ok(g); }, undefined, no); }); }
    return Promise.all(files.map(one)).then(function (r) {
      r[0].animations.forEach(function (a) { G.clips[a.name] = a; });
      r[1].scene.children.slice().forEach(function (o) { G.props[o.name] = o; });
      models.forEach(function (m, i) { var sc = r[i + 2].scene; sc.traverse(function (o) { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; if (o.material && o.material.name === 'Glow') { o.material.emissiveIntensity = 1.6; } else if (o.material) { o.material.roughness = 0.75; } } }); G.rigs[m] = sc; });
      G.ready = true;
    });
  };

  /* ---------------- card art: each climber and relic rendered once to an image ---------------- */
  var RAR = { 3: [0x3c5fa8, 0x8fb4e8], 4: [0x5b3aa6, 0xc59bff], 5: [0xa3641a, 0xffe08a] };
  G.makeThumbs = function () {
    var D = window.Data, w = 256, h = 320, sc = new THREE.Scene(), cam = new THREE.PerspectiveCamera(28, w / h, 0.1, 50);
    sc.add(new THREE.HemisphereLight(0xffffff, 0x8a7fa8, 0.95)); var dl = new THREE.DirectionalLight(0xfff2dc, 1.15); dl.position.set(2.5, 4, 5); sc.add(dl); var rim = new THREE.DirectionalLight(0x9fd0ff, 0.7); rim.position.set(-3, 2, -4); sc.add(rim);
    var bg = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { uA: { value: new THREE.Color() }, uB: { value: new THREE.Color() }, uR: { value: 1 } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.999,1.0); }',
      fragmentShader: 'uniform vec3 uA,uB; uniform float uR; varying vec2 vUv; void main(){ vec2 p=vUv-vec2(.5,.42); float r=length(p*vec2(1.,1.25)); float a=atan(p.y,p.x); float rays=0.5+0.5*sin(a*14.); vec3 c=mix(uB,uA,smoothstep(0.0,0.75,r)); c+=uB*rays*smoothstep(0.7,0.1,r)*0.16*uR; c*=1.-0.35*smoothstep(0.45,0.95,r); gl_FragColor=vec4(c,1.); }' }));
    bg.frustumCulled = false; bg.renderOrder = -5; sc.add(bg);
    var cv = document.createElement('canvas'); cv.width = w; cv.height = h; var cx = cv.getContext('2d'), size = new THREE.Vector2(); renderer.getSize(size);
    var old = renderer.getPixelRatio(); renderer.setPixelRatio(1); renderer.setSize(w, h, false); renderer.shadowMap.enabled = false;
    function snap(id, rarity) { bg.material.uniforms.uA.value.setHex(RAR[rarity][0]); bg.material.uniforms.uB.value.setHex(RAR[rarity][1]); renderer.render(sc, cam); cx.drawImage(renderer.domElement, 0, 0, w, h); G.thumbs[id] = cv.toDataURL('image/jpeg', 0.9); }
    D.CLIMBERS.forEach(function (c) { var rg = G.rig(c.model); rg.reset(); rg.play('idle', 0); rg.mixer.setTime(0.4); rg.root.rotation.y = 0.38; sc.add(rg.root); cam.position.set(0, 1.28, 5.4); cam.lookAt(0, 1.02, 0); snap(c.id, c.rarity); sc.remove(rg.root); rg.reset(); });
    D.RELICS.forEach(function (r) { var o = G.props[r.prop]; if (!o) return; o = o.clone(); var box = new THREE.Box3().setFromObject(o), ctr = box.getCenter(new THREE.Vector3()), sz = box.getSize(new THREE.Vector3()), s = 1.5 / Math.max(sz.x, sz.y, sz.z); var hold = new THREE.Group(); o.position.sub(ctr); hold.add(o); hold.scale.setScalar(s); hold.rotation.set(0.25, -0.6, sz.y > sz.x * 1.6 ? 0.5 : 0.12); sc.add(hold); cam.position.set(0, 0.25, 4.6); cam.lookAt(0, 0, 0); snap(r.id, r.rarity); sc.remove(hold); });
    renderer.setPixelRatio(old); renderer.setSize(size.x, size.y, false); renderer.shadowMap.enabled = true;
  };
})();
