/**
 * COSMOS — the 3D layer of the portfolio (three.js, vendored in assets/vendor).
 *
 *  1. Background scene (fixed, full-page): a star field with its own shader,
 *     nebula clouds, a procedural ringed planet with an atmosphere, an asteroid
 *     belt, a distant Bat-signal moon. Scrolling flies the camera through it.
 *  2. Star map (the #galaxy block): every project is a planet orbiting the
 *     Bat-signal. Hover to inspect, click to open the case file, drag to tilt.
 *
 * Fallbacks: no WebGL / failed import → `.no-webgl` on <html> (CSS sky, the
 * HTML project list stays). `fx-off` or prefers-reduced-motion → one static
 * frame, re-rendered on interaction only.
 */
const root = document.documentElement;
const reduce = matchMedia('(prefers-reduced-motion: reduce)');

function hasWebGL() {
  try {
    const c = document.createElement('canvas');
    return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')));
  } catch { return false; }
}

async function boot() {
  const bgCanvas = document.getElementById('cosmos');
  if (!bgCanvas || !hasWebGL()) { root.classList.add('no-webgl'); return; }
  let THREE;
  try { THREE = await import('./assets/vendor/three.module.min.js'); }
  catch (e) { console.warn('cosmos: three.js failed to load', e); root.classList.add('no-webgl'); return; }

  const mobile = matchMedia('(max-width: 780px)').matches;
  const DPR = Math.min(window.devicePixelRatio || 1, mobile ? 1.25 : 1.6);
  const rand = (a, b) => a + Math.random() * (b - a);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;

  let animated = window.__fxOn ? window.__fxOn() : !reduce.matches;
  let time = 0, last = performance.now(), raf = 0, dirty = true;
  const hooks = [];                         // per-frame callbacks: (dt, time, animated)
  function schedule() { if (!raf) raf = requestAnimationFrame(tick); }
  function tick(now) {
    raf = 0;
    const dt = Math.min((now - last) / 1000, 0.05); last = now;
    if (document.hidden) return;
    if (animated) time += dt;
    let again = false;
    for (const h of hooks) if (h(dt, time, animated)) again = true;
    dirty = false;
    if (animated || again) schedule();
  }
  const render = () => { dirty = true; schedule(); };
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { last = performance.now(); render(); } });
  addEventListener('fx', e => { animated = e.detail.on; last = performance.now(); render(); });

  /* ======================= shared shaders ======================= */
  const NOISE = /* glsl */`
    float hash(vec3 p){ p = fract(p * 0.3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
    float noise(vec3 x){
      vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f);
      return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
                 mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
    }
    float fbm(vec3 p){ float a = .5, s = 0.; for (int i = 0; i < 4; i++) { s += a * noise(p); p *= 2.03; a *= .5; } return s; }`;

  const planetVert = /* glsl */`
    varying vec3 vP; varying vec3 vN; varying vec3 vV;
    void main(){
      vP = normalize(position);
      vN = normalize(normalMatrix * normal);
      vec4 mv = modelViewMatrix * vec4(position, 1.);
      vV = normalize(-mv.xyz);
      gl_Position = projectionMatrix * mv;
    }`;
  const planetFrag = /* glsl */`
    precision highp float;
    uniform vec3 uA, uB, uC, uRim, uLight;
    uniform float uSeed, uBand, uTime, uDim;
    varying vec3 vP; varying vec3 vN; varying vec3 vV;
    ${NOISE}
    void main(){
      vec3 p = vP * 1.6 + uSeed;
      float warp = fbm(p * 1.5 + uTime * 0.01);
      float bands = sin(vP.y * uBand + warp * 5.) * .5 + .5;
      float storm = fbm(p * 3.2 + vec3(0., 0., uTime * .02));
      vec3 col = mix(uA, uB, bands);
      col = mix(col, uC, smoothstep(.58, .85, storm) * .8);
      vec3 n = normalize(vN);
      float diff = max(dot(n, normalize(uLight)), 0.);
      float fres = pow(1. - max(dot(n, normalize(vV)), 0.), 3.);
      col *= .1 + 1.05 * diff;
      col += uRim * fres * (.25 + .9 * diff);
      gl_FragColor = vec4(col * uDim, 1.);
    }`;
  const atmoFrag = /* glsl */`
    precision highp float;
    uniform vec3 uRim; uniform float uPower, uGain;
    varying vec3 vP; varying vec3 vN; varying vec3 vV;
    void main(){
      float f = pow(1. - abs(dot(normalize(vN), normalize(vV))), uPower);
      gl_FragColor = vec4(uRim * f * uGain, f);
    }`;
  const mkPlanetMat = (o) => new THREE.ShaderMaterial({
    vertexShader: planetVert, fragmentShader: planetFrag,
    uniforms: {
      uA: { value: new THREE.Color(o.a) }, uB: { value: new THREE.Color(o.b) }, uC: { value: new THREE.Color(o.c) },
      uRim: { value: new THREE.Color(o.rim) }, uLight: { value: new THREE.Vector3(...(o.light || [0.55, 0.5, 0.75])) },
      uSeed: { value: o.seed || 0 }, uBand: { value: o.band || 9 }, uTime: { value: 0 }, uDim: { value: 1 }
    }
  });
  const mkAtmoMat = (rim, power = 2.6, gain = 1.2) => new THREE.ShaderMaterial({
    vertexShader: planetVert, fragmentShader: atmoFrag, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uRim: { value: new THREE.Color(rim) }, uPower: { value: power }, uGain: { value: gain } }
  });

  /* ---- canvas textures ---- */
  function glowTexture(stops) {
    const c = document.createElement('canvas'); c.width = c.height = 256;
    const g = c.getContext('2d'), gr = g.createRadialGradient(128, 128, 0, 128, 128, 128);
    stops.forEach(([o, col]) => gr.addColorStop(o, col));
    g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  }
  // the bat, drawn with the same path as the SVG emblem (original artwork)
  const BAT = 'M100 30 L107 4 L113 23 Q128 22 146 16 Q176 6 198 30 Q192 44 184 55 Q178 49 170 60 Q162 52 152 68 Q142 58 130 76 Q121 64 112 62 Q108 72 100 90 Z';
  function signalTexture() {
    const S = 512, c = document.createElement('canvas'); c.width = c.height = S;
    const g = c.getContext('2d');
    const halo = g.createRadialGradient(S / 2, S / 2, S * 0.18, S / 2, S / 2, S / 2);
    halo.addColorStop(0, 'rgba(255,214,10,.55)'); halo.addColorStop(1, 'rgba(255,214,10,0)');
    g.fillStyle = halo; g.fillRect(0, 0, S, S);
    const d = g.createRadialGradient(S / 2, S * 0.46, 10, S / 2, S / 2, S * 0.3);
    d.addColorStop(0, '#fffbd0'); d.addColorStop(0.5, '#ffe14a'); d.addColorStop(1, '#e7a900');
    g.fillStyle = d; g.beginPath(); g.ellipse(S / 2, S / 2, S * 0.3, S * 0.2, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#05060b';
    const p = new Path2D(BAT), k = (S * 0.3 * 1.5) / 98;
    g.save(); g.translate(S / 2, S / 2); g.scale(k, k); g.translate(-100, -55); g.fill(p); g.restore();
    g.save(); g.translate(S / 2, S / 2); g.scale(-k, k); g.translate(-100, -55); g.fill(p); g.restore();
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  }

  /* ======================= 1. BACKGROUND SCENE ======================= */
  const bg = (() => {
    const renderer = new THREE.WebGLRenderer({ canvas: bgCanvas, antialias: false, alpha: false, powerPreference: 'high-performance' });
    renderer.setPixelRatio(DPR);
    renderer.setClearColor(0x04050a, 1);
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 1800);
    const DEPTH = 620;

    // stars
    const N = mobile ? 1400 : 3200;
    const pos = new Float32Array(N * 3), col = new Float32Array(N * 3), size = new Float32Array(N), phase = new Float32Array(N);
    const tints = [new THREE.Color('#ffffff'), new THREE.Color('#cfe0ff'), new THREE.Color('#ffe9a8'), new THREE.Color('#ffd60a')];
    for (let i = 0; i < N; i++) {
      const r = Math.sqrt(Math.random()) * 330 + 4, a = Math.random() * Math.PI * 2;
      pos.set([Math.cos(a) * r, Math.sin(a) * r * 0.75, 30 - Math.random() * (DEPTH + 120)], i * 3);
      const t = tints[Math.random() < 0.08 ? 3 : Math.random() < 0.3 ? 2 : Math.random() < 0.6 ? 1 : 0];
      col.set([t.r, t.g, t.b], i * 3);
      size[i] = Math.random() < 0.06 ? rand(2.2, 4) : rand(0.6, 1.8);
      phase[i] = Math.random() * 6.28;
    }
    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    sg.setAttribute('aColor', new THREE.BufferAttribute(col, 3));
    sg.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
    sg.setAttribute('aPhase', new THREE.BufferAttribute(phase, 1));
    const starMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uTime: { value: 0 }, uPx: { value: DPR } },
      vertexShader: /* glsl */`
        attribute vec3 aColor; attribute float aSize, aPhase;
        uniform float uTime, uPx; varying vec3 vC; varying float vA;
        void main(){
          vec4 mv = modelViewMatrix * vec4(position, 1.);
          float d = max(-mv.z, 1.);
          gl_PointSize = clamp(aSize * uPx * (90. / d + .7), 1., 7. * uPx);
          vC = aColor;
          vA = (.65 + .35 * sin(uTime * 1.6 + aPhase)) * smoothstep(1., 16., d) * smoothstep(900., 400., d);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */`
        varying vec3 vC; varying float vA;
        void main(){
          float r = length(gl_PointCoord - .5);
          float a = smoothstep(.5, 0., r); a *= a;
          gl_FragColor = vec4(vC, a * vA);
        }`
    });
    scene.add(new THREE.Points(sg, starMat));

    // nebula clouds
    const nebs = [
      { z: -80, x: 60, y: 30, s: 460, c: 'rgba(70,60,190,', o: 0.34 },
      { z: -190, x: -120, y: -40, s: 640, c: 'rgba(255,170,10,', o: 0.16 },
      { z: -320, x: 90, y: 70, s: 760, c: 'rgba(40,120,220,', o: 0.26 },
      { z: -460, x: -70, y: -20, s: 700, c: 'rgba(150,50,200,', o: 0.22 },
      { z: -560, x: 80, y: -60, s: 800, c: 'rgba(255,140,40,', o: 0.14 }
    ];
    nebs.forEach(n => {
      const tex = glowTexture([[0, n.c + '0.9)'], [0.4, n.c + '0.3)'], [1, n.c + '0)']]);
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, opacity: n.o, depthWrite: false, blending: THREE.AdditiveBlending }));
      sp.position.set(n.x, n.y, n.z); sp.scale.set(n.s, n.s * 0.7, 1); scene.add(sp);
    });

    // the big ringed planet
    const bigPos = new THREE.Vector3(118, -30, -290);
    const big = new THREE.Mesh(new THREE.SphereGeometry(40, 64, 48), mkPlanetMat({ a: '#101d38', b: '#3b6aa8', c: '#d6e4ff', rim: '#7da4d6', seed: 3.1, band: 11 }));
    big.position.copy(bigPos); big.rotation.z = 0.3; scene.add(big);
    const atmo = new THREE.Mesh(new THREE.SphereGeometry(44, 48, 32), mkAtmoMat('#8fb6ee', 2.4, 1.3)); atmo.position.copy(bigPos); scene.add(atmo);
    const ringTex = (() => {
      const c = document.createElement('canvas'); c.width = 512; c.height = 4; const g = c.getContext('2d');
      const gr = g.createLinearGradient(0, 0, 512, 0);
      [[0, 'rgba(255,214,10,0)'], [0.08, 'rgba(255,214,10,.55)'], [0.2, 'rgba(255,230,150,.15)'], [0.3, 'rgba(255,214,10,.6)'], [0.5, 'rgba(255,214,10,.2)'],
       [0.62, 'rgba(255,230,150,.55)'], [0.8, 'rgba(255,214,10,.12)'], [0.9, 'rgba(255,214,10,.4)'], [1, 'rgba(255,214,10,0)']].forEach(([o, s]) => gr.addColorStop(o, s));
      g.fillStyle = gr; g.fillRect(0, 0, 512, 4); return new THREE.CanvasTexture(c);
    })();
    const ringGeo = new THREE.RingGeometry(56, 92, 128, 1);
    { const p = ringGeo.attributes.position, uv = ringGeo.attributes.uv, v = new THREE.Vector3();
      for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); uv.setXY(i, (v.length() - 56) / 36, 0.5); } }
    const ring = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ map: ringTex, transparent: true, side: THREE.DoubleSide, depthWrite: false, opacity: 0.85 }));
    ring.position.copy(bigPos); ring.rotation.set(Math.PI / 2 - 0.42, 0.1, 0.3); scene.add(ring);

    // a warm second planet
    const warmPos = new THREE.Vector3(150, -64, -470);
    const warm = new THREE.Mesh(new THREE.SphereGeometry(24, 48, 32), mkPlanetMat({ a: '#3b0f08', b: '#c05a2c', c: '#ffd9a0', rim: '#ff8a4d', seed: 9.4, band: 7, light: [-0.5, 0.4, 0.8] }));
    warm.position.copy(warmPos); scene.add(warm);
    const atmo2 = new THREE.Mesh(new THREE.SphereGeometry(26.6, 40, 28), mkAtmoMat('#ff8a4d', 2.8, 1.1)); atmo2.position.copy(warmPos); scene.add(atmo2);

    // asteroid belt around the big planet
    scene.add(new THREE.AmbientLight(0x6070a0, 0.55));
    const sun = new THREE.DirectionalLight(0xfff0c8, 2.2); sun.position.set(-1, 0.8, 1); scene.add(sun);
    const AST = mobile ? 90 : 220;
    const rocks = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ color: 0x77809a, roughness: 0.95, flatShading: true }), AST);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), ps = new THREE.Vector3(), eu = new THREE.Euler();
    for (let i = 0; i < AST; i++) {
      const a = Math.random() * Math.PI * 2, r = rand(104, 138);
      ps.set(Math.cos(a) * r, rand(-6, 6), Math.sin(a) * r * 0.9);
      q.setFromEuler(eu.set(rand(0, 6), rand(0, 6), rand(0, 6)));
      sc.setScalar(Math.random() < 0.1 ? rand(2.2, 3.6) : rand(0.5, 1.7));
      rocks.setMatrixAt(i, m4.compose(ps, q, sc));
    }
    rocks.position.copy(bigPos); rocks.rotation.x = 0.15; scene.add(rocks);

    // distant Bat-signal moon
    const sigMat = new THREE.SpriteMaterial({ map: signalTexture(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.9 });
    const sig = new THREE.Sprite(sigMat); sig.position.set(-210, 46, -330); sig.scale.set(150, 150, 1); scene.add(sig);

    // camera rig
    const sw = { cz: 0, vz: 0, fov: 60, px: 0, py: 0, tx: 0, ty: 0, flare: 0 };
    addEventListener('pointermove', e => { sw.tx = (e.clientX / innerWidth - 0.5); sw.ty = (e.clientY / innerHeight - 0.5); }, { passive: true });
    addEventListener('scroll', () => { if (!animated) render(); }, { passive: true });
    addEventListener('signal', () => { sw.flare = 1; render(); });

    function resize() {
      renderer.setSize(innerWidth, innerHeight, false);
      camera.aspect = innerWidth / innerHeight;
      camera.updateProjectionMatrix();
    }
    resize();
    addEventListener('resize', () => { resize(); render(); });

    hooks.push((dt, t, anim) => {
      const max = Math.max(1, document.documentElement.scrollHeight - innerHeight);
      const pct = clamp(scrollY / max, 0, 1);
      const targetZ = -pct * (DEPTH - 40);
      const prev = sw.cz;
      sw.cz = anim ? lerp(sw.cz, targetZ, 1 - Math.pow(0.001, dt)) : targetZ;
      sw.vz = anim ? lerp(sw.vz, Math.abs(sw.cz - prev) / Math.max(dt, 0.001), 0.1) : 0;
      sw.px = anim ? lerp(sw.px, sw.tx, 1 - Math.pow(0.02, dt)) : 0;
      sw.py = anim ? lerp(sw.py, sw.ty, 1 - Math.pow(0.02, dt)) : 0;
      camera.position.set(sw.px * 9, -sw.py * 6 + pct * 6, sw.cz);
      camera.rotation.set(0.02 - sw.py * 0.03, -pct * 0.16 - sw.px * 0.05, 0);
      const fov = 60 + clamp(sw.vz * 0.06, 0, 16) + (sw.flare * 4);
      if (Math.abs(fov - camera.fov) > 0.02) { camera.fov = fov; camera.updateProjectionMatrix(); }
      sw.flare = Math.max(0, sw.flare - dt * 0.7);
      sigMat.opacity = clamp((pct - 0.03) / 0.1, 0, 1) * 0.9 + sw.flare * 0.6; sig.scale.setScalar(150 * (1 + sw.flare * 0.25));
      starMat.uniforms.uTime.value = t;
      big.material.uniforms.uTime.value = t; warm.material.uniforms.uTime.value = t;
      if (anim) { big.rotation.y += dt * 0.035; warm.rotation.y -= dt * 0.05; rocks.rotation.y += dt * 0.012; ring.rotation.z += dt * 0.002; }
      renderer.render(scene, camera);
      return Math.abs(sw.cz - targetZ) > 0.05 && anim;
    });
    return { renderer };
  })();

  /* ======================= 2. STAR MAP: projects as planets ======================= */
  const box = document.getElementById('galaxy');
  const gCanvas = box?.querySelector('.galaxy-canvas');
  if (box && gCanvas) {
    let gr;
    try { gr = new THREE.WebGLRenderer({ canvas: gCanvas, antialias: true, alpha: true }); } catch { gr = null; }
    if (!gr) { box.hidden = true; } else {
      gr.setPixelRatio(DPR); gr.setClearColor(0x000000, 0);
      const labelsEl = box.querySelector('.galaxy-labels');
      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 100);
      const orbit = new THREE.Group(); scene.add(orbit);

      // little star dust behind
      { const n = 260, a = new Float32Array(n * 3);
        for (let i = 0; i < n; i++) { const r = rand(14, 30), th = Math.random() * 6.28, ph = Math.acos(rand(-1, 1)); a.set([r * Math.sin(ph) * Math.cos(th), r * Math.cos(ph) * 0.7, -Math.abs(r * Math.sin(ph) * Math.sin(th)) - 4], i * 3); }
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(a, 3));
        scene.add(new THREE.Points(g, new THREE.PointsMaterial({ color: 0xcfd6ff, size: 0.07, transparent: true, opacity: 0.75, depthWrite: false }))); }

      // the core: signal disc + extruded bat + glow
      const core = new THREE.Group(); scene.add(core);
      const disc = new THREE.Mesh(new THREE.CircleGeometry(1.25, 64), new THREE.MeshBasicMaterial({ color: 0xffd60a }));
      core.add(disc);
      const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture([[0, 'rgba(255,214,10,.6)'], [0.35, 'rgba(255,214,10,.2)'], [1, 'rgba(255,214,10,0)']]), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
      halo.scale.set(7, 7, 1); halo.position.z = -0.1; core.add(halo);
      const K = 0.86 / 98, X = v => (v - 100) * K, Y = v => (55 - v) * K;
      const sh = new THREE.Shape();
      sh.moveTo(X(100), Y(30)); sh.lineTo(X(107), Y(4)); sh.lineTo(X(113), Y(23));
      sh.quadraticCurveTo(X(128), Y(22), X(146), Y(16)); sh.quadraticCurveTo(X(176), Y(6), X(198), Y(30));
      sh.quadraticCurveTo(X(192), Y(44), X(184), Y(55)); sh.quadraticCurveTo(X(178), Y(49), X(170), Y(60));
      sh.quadraticCurveTo(X(162), Y(52), X(152), Y(68)); sh.quadraticCurveTo(X(142), Y(58), X(130), Y(76));
      sh.quadraticCurveTo(X(121), Y(64), X(112), Y(62)); sh.quadraticCurveTo(X(108), Y(72), X(100), Y(90)); sh.closePath();
      const batGeo = new THREE.ExtrudeGeometry(sh, { depth: 0.16, bevelEnabled: false, curveSegments: 14 });
      const batMat = new THREE.MeshBasicMaterial({ color: 0x07080c, side: THREE.DoubleSide });
      const batR = new THREE.Mesh(batGeo, batMat), batL = new THREE.Mesh(batGeo, batMat);
      batL.scale.x = -1; batR.position.z = batL.position.z = 0.04; core.add(batR, batL);

      // planets
      const cards = [...document.querySelectorAll('#workGrid .work-card')];
      const PAL = {
        ai:   { a: '#3a2d05', b: '#ffd60a', c: '#fff3b0', rim: '#ffd60a' },
        data: { a: '#0b2147', b: '#4b8fe0', c: '#d6e8ff', rim: '#6fb6ff' },
        iot:  { a: '#3a0f08', b: '#ff6a4d', c: '#ffd9c2', rim: '#ff6a4d' }
      };
      const SHAPES = [ // [orbit radius, size, speed, phase, tilt y]
        [2.9, 0.50, 0.30, 0.2, 0.15], [3.7, 0.42, 0.24, 2.4, -0.2], [4.5, 0.58, 0.20, 4.4, 0.25], [5.3, 0.38, 0.17, 1.2, -0.1],
        [6.0, 0.52, 0.14, 3.5, 0.2], [6.7, 0.36, 0.12, 5.4, -0.25], [7.4, 0.46, 0.10, 0.9, 0.1]
      ];
      const planets = cards.map((card, i) => {
        const cat = card.dataset.category, id = card.dataset.id, title = card.querySelector('.wc-title')?.textContent.trim() || id;
        const [R, S0, V, P, Ty] = SHAPES[i % SHAPES.length], S = S0 * 1.4;
        const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 28), mkPlanetMat({ ...PAL[cat], seed: i * 4.7 + 1, band: 6 + (i % 4) * 3, light: [0.4, 0.55, 0.8] }));
        mesh.scale.setScalar(S);
        const at = new THREE.Mesh(new THREE.SphereGeometry(1.2, 28, 20), mkAtmoMat(PAL[cat].rim, 2.6, 1.0)); mesh.add(at);
        orbit.add(mesh);
        const pts = []; for (let k = 0; k < 160; k++) { const a = (k / 160) * Math.PI * 2; pts.push(new THREE.Vector3(Math.cos(a) * R, Math.sin(a) * Ty * 0.5, Math.sin(a) * R)); }
        const ringLine = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.1 }));
        orbit.add(ringLine);
        const label = document.createElement('button');
        label.type = 'button'; label.className = 'g-label'; label.dataset.cat = cat; label.textContent = title;
        label.setAttribute('aria-label', `Open ${title} case study`);
        label.addEventListener('click', () => window.openProjectModal?.(id));
        labelsEl.appendChild(label);
        return { id, cat, mesh, R, S, V, P, Ty, label, hover: 0, dim: 1, dimT: 1, line: ringLine };
      });
      const coreLabel = document.createElement('button');
      coreLabel.type = 'button'; coreLabel.className = 'g-label core'; coreLabel.dataset.cat = 'ai'; coreLabel.textContent = 'Job Application Autopilot';
      coreLabel.setAttribute('aria-label', 'Open Job Application Autopilot case study');
      coreLabel.addEventListener('click', () => window.openProjectModal?.('autopilot'));
      labelsEl.appendChild(coreLabel);

      // sizing
      let rscale = 1, W = 1, H = 1, dist = 12;
      function size() {
        W = box.clientWidth; H = box.clientHeight;
        gr.setSize(W, H, false); camera.aspect = W / H;
        const tan = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
        const narrow = camera.aspect < 1;
        rscale = narrow ? 0.6 : 1;                           // tighter orbits on portrait screens (planets keep their size)
        planets.forEach(p => p.line.scale.set(rscale, 1, rscale));
        const need = (7.4 * rscale + 0.5) / (camera.aspect * tan);          // fit orbit width
        const needV = 5.0 / tan;                                       // fit orbit depth
        dist = clamp(Math.max(need, needV * (narrow ? 0.55 : 0.9), 12), 12, 40);
        camera.position.set(0, dist * (narrow ? 0.62 : 0.22), dist); camera.lookAt(0, 0, 0);
        camera.updateProjectionMatrix();
      }
      size();
      new ResizeObserver(() => { size(); render(); }).observe(box);

      // interaction
      const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
      let hover = -2;                                        // -2 none, -1 core, 0..n planets
      let drag = null, yawV = 0, yaw = 0, pitch = 0, pitchT = 0, moved = 0;
      const meshes = () => [disc, ...planets.map(p => p.mesh)];
      function pick(e) {
        const r = box.getBoundingClientRect();
        ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
        ray.setFromCamera(ndc, camera);
        const h = ray.intersectObjects(meshes(), false)[0];
        if (!h) return -2;
        return h.object === disc ? -1 : planets.findIndex(p => p.mesh === h.object);
      }
      function setHover(h) {
        if (h === hover) return;
        hover = h;
        planets.forEach((p, i) => p.label.classList.toggle('on', i === h));
        coreLabel.classList.toggle('on', h === -1);
        box.style.cursor = h !== -2 ? 'pointer' : '';
        render();
      }
      planets.forEach((p, i) => {
        p.label.addEventListener('pointerenter', () => setHover(i)); p.label.addEventListener('pointerleave', () => setHover(-2));
        p.label.addEventListener('focus', () => setHover(i)); p.label.addEventListener('blur', () => setHover(-2));
      });
      coreLabel.addEventListener('pointerenter', () => setHover(-1)); coreLabel.addEventListener('pointerleave', () => setHover(-2));
      coreLabel.addEventListener('focus', () => setHover(-1)); coreLabel.addEventListener('blur', () => setHover(-2));

      box.addEventListener('pointermove', e => {
        if (e.target.closest('.g-label')) return;
        if (drag) {
          const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY;
          moved += Math.abs(dx) + Math.abs(dy);
          yaw += dx * 0.006; yawV = dx * 0.006; pitchT = clamp(pitchT + dy * 0.004, -0.15, 0.7);
          render();
        } else if (e.pointerType === 'mouse') setHover(pick(e));
      });
      box.addEventListener('pointerdown', e => {
        if (e.target.closest('.g-label')) return;
        drag = { x: e.clientX, y: e.clientY }; moved = 0; box.classList.add('drag');
        try { box.setPointerCapture(e.pointerId); } catch {}
      });
      const endDrag = e => {
        if (!drag) return;
        drag = null; box.classList.remove('drag');
        if (e.type === 'pointerup' && moved < 6) {
          const prev = hover, h = pick(e); setHover(h);
          const twoTap = e.pointerType === 'touch' && h !== -2 && h !== prev;   // touch: first tap names it, second opens
          if (twoTap) { /* label is now showing */ }
          else if (h === -1) window.openProjectModal?.('autopilot');
          else if (h >= 0 && planets[h].dim > 0.5) window.openProjectModal?.(planets[h].id);
        }
        render();
      };
      box.addEventListener('pointerup', endDrag); box.addEventListener('pointercancel', endDrag);
      box.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse' && !drag) setHover(-2); });

      addEventListener('projectfilter', e => {
        const f = e.detail.filter;
        planets.forEach(p => {
          p.dimT = f === 'all' || p.cat === f ? 1 : 0.16;
          p.label.classList.toggle('dim', p.dimT < 1);
          p.label.tabIndex = p.dimT < 1 ? -1 : 0;
          p.line.material.opacity = p.dimT < 1 ? 0.03 : 0.1;
        });
        render();
      });

      if (matchMedia('(hover: none)').matches) {
        const spans = box.querySelectorAll('.galaxy-hint span');
        if (spans.length === 3) { spans[0].textContent = 'Drag to tilt'; spans[1].textContent = 'Tap a planet'; spans[2].textContent = 'Tap again to open'; }
      }
      let visible = false;
      new IntersectionObserver(([en]) => { visible = en.isIntersecting; if (visible) render(); }, { rootMargin: '80px' }).observe(box);

      const v = new THREE.Vector3(), wp = new THREE.Vector3();
      hooks.push((dt, t, anim) => {
        if (!visible) return false;
        let busy = false;
        yaw += anim && !drag ? yawV : 0;
        yawV *= anim ? Math.pow(0.04, dt) : 0;
        pitch = anim ? lerp(pitch, pitchT, 1 - Math.pow(0.005, dt)) : pitchT;
        orbit.rotation.y = yaw; orbit.rotation.x = pitch;
        if (anim && !drag && Math.abs(pitchT) > 0.0001) pitchT *= Math.pow(0.35, dt); // settles back
        const tanH = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
        v.set(0, 0, 0).project(camera);
        const cx0 = (v.x * 0.5 + 0.5) * W, cy0 = (-v.y * 0.5 + 0.5) * H, coreRad = (1.25 * H) / (2 * dist * tanH);
        planets.forEach((p, i) => {
          const a = p.P + t * p.V * (hover === i ? 0.15 : 1);
          p.mesh.position.set(Math.cos(a) * p.R * rscale, Math.sin(a) * p.Ty * 0.5, Math.sin(a) * p.R * rscale);
          p.mesh.rotation.y += anim ? dt * 0.3 : 0;
          const hv = hover === i ? 1 : 0;
          p.hover = anim ? lerp(p.hover, hv, 1 - Math.pow(0.001, dt)) : hv;
          p.mesh.scale.setScalar(p.S * (1 + p.hover * 0.3));
          p.dim = anim ? lerp(p.dim, p.dimT, 1 - Math.pow(0.003, dt)) : p.dimT;
          if (Math.abs(p.dim - p.dimT) > 0.01 || Math.abs(p.hover - hv) > 0.01) busy = true;
          const u = p.mesh.material.uniforms; u.uDim.value = p.dim; u.uTime.value = t;
          p.mesh.children[0].visible = p.dim > 0.5;
          // label follows the planet
          p.mesh.getWorldPosition(v); const dz = camera.position.distanceTo(v);
          v.project(camera);
          const px = (v.x * 0.5 + 0.5) * W, py = (-v.y * 0.5 + 0.5) * H, rad = (p.S * (1 + p.hover * 0.3) * H) / (2 * dz * tanH);
          p.label.style.transform = `translate(${px.toFixed(1)}px, ${(py + rad + 6).toFixed(1)}px) translate(-50%, 0)`;
          // a planet passing behind the signal disc hides its label until it re-emerges
          const behind = p.mesh.getWorldPosition(wp).dot(camera.position) < 0 && Math.hypot(px - cx0, py - cy0) < coreRad + rad;
          p.label.style.visibility = behind ? 'hidden' : '';
        });
        core.lookAt(camera.position);
        const pulse = 1 + (anim ? Math.sin(t * 1.4) * 0.025 : 0) + (hover === -1 ? 0.06 : 0);
        core.scale.setScalar(pulse);
        v.set(0, -1.9, 0); v.project(camera);
        coreLabel.style.transform = `translate(${((v.x * 0.5 + 0.5) * W).toFixed(1)}px, ${((-v.y * 0.5 + 0.5) * H).toFixed(1)}px) translate(-50%, 0)`;
        gr.render(scene, camera);
        return busy || Math.abs(yawV) > 0.0005 || Math.abs(pitch - pitchT) > 0.002;
      });
    }
  }

  render();
}

boot();
