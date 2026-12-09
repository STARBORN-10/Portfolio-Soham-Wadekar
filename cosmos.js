/**
 * COSMOS — the 3D layer of the portfolio (three.js, vendored in assets/vendor).
 *
 *  1. Background scene (fixed, full-page): a star field with its own shader,
 *     nebula clouds and a spiral galaxy of ~26k stars. Scrolling flies the
 *     camera through it.
 *  2. Constellation (the #galaxy block): every case study and repository is a
 *     node in a force-laid-out network linked by shared technology. Hover to
 *     trace connections, click to open, drag to rotate.
 *  3. Hero portrait that dissolves into particles; 4. the achievements belt.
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

  /* ---- canvas textures ---- */
  function glowTexture(stops) {
    const c = document.createElement('canvas'); c.width = c.height = 256;
    const g = c.getContext('2d'), gr = g.createRadialGradient(128, 128, 0, 128, 128, 128);
    stops.forEach(([o, col]) => gr.addColorStop(o, col));
    g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  }
  /* ======================= 1. BACKGROUND SCENE ======================= */
  const bg = (() => {
    const renderer = new THREE.WebGLRenderer({ canvas: bgCanvas, antialias: false, alpha: false, powerPreference: 'high-performance' });
    renderer.setPixelRatio(DPR);
    renderer.setClearColor(0x04050a, 1);
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 1800);
    const DEPTH = 800;

    // stars
    const N = mobile ? 1400 : 3200;
    const pos = new Float32Array(N * 3), col = new Float32Array(N * 3), size = new Float32Array(N), phase = new Float32Array(N);
    const tints = [new THREE.Color('#ffffff'), new THREE.Color('#cfe0ff'), new THREE.Color('#c8ffe6'), new THREE.Color('#4cc9ff')];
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
      { z: -80, x: 60, y: 30, s: 460, c: 'rgba(20,60,190,', o: 0.34 },
      { z: -190, x: -120, y: -40, s: 640, c: 'rgba(40,110,255,', o: 0.16 },
      { z: -320, x: 90, y: 70, s: 760, c: 'rgba(40,120,220,', o: 0.26 },
      { z: -460, x: -70, y: -20, s: 700, c: 'rgba(90,70,230,', o: 0.22 },
      { z: -560, x: 80, y: -60, s: 800, c: 'rgba(30,170,235,', o: 0.14 },
      { z: -760, x: -60, y: 20, s: 900, c: 'rgba(110,70,255,', o: 0.2 }
    ];
    nebs.forEach(n => {
      const tex = glowTexture([[0, n.c + '0.9)'], [0.4, n.c + '0.3)'], [1, n.c + '0)']]);
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, opacity: n.o, depthWrite: false, blending: THREE.AdditiveBlending }));
      sp.position.set(n.x, n.y, n.z); sp.scale.set(n.s, n.s * 0.7, 1); scene.add(sp);
    });

    // a spiral galaxy: tens of thousands of stars on logarithmic arms, a bright core
    const GP = new THREE.Vector3(150, -34, -380), GR = 150;
    const GN = mobile ? 9000 : 26000;
    const gpos = new Float32Array(GN * 3), gcol = new Float32Array(GN * 3), gsz = new Float32Array(GN);
    const cCore = new THREE.Color('#fff3dc'), cMid = new THREE.Color('#8fd8ff'), cArm = new THREE.Color('#2f7dff'), cVio = new THREE.Color('#8a6bff');
    const tmp = new THREE.Color(), gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) / 1.5;
    for (let i = 0; i < GN; i++) {
      const bulge = Math.random() < 0.18;
      const r = bulge ? Math.pow(Math.random(), 2.2) * GR * 0.28 : (0.06 + Math.pow(Math.random(), 0.72) * 0.94) * GR;
      const arm = Math.floor(Math.random() * 3), ang = (arm / 3) * Math.PI * 2 + (bulge ? Math.random() * 6.28 : Math.log(1 + r / 14) * 3.1);
      const spread = (bulge ? 0.5 : 0.1 + (r / GR) * 0.16) * r * 0.55 + 1.5;
      const x = Math.cos(ang) * r + gauss() * spread, z = Math.sin(ang) * r + gauss() * spread, y = gauss() * (bulge ? r * 0.35 : 3 + r * 0.03);
      gpos.set([x, y, z], i * 3);
      const k = r / GR;
      tmp.copy(cCore).lerp(cMid, clamp(k * 2.4, 0, 1)).lerp(Math.random() < 0.22 ? cVio : cArm, clamp((k - 0.25) * 1.5, 0, 1)).multiplyScalar(0.55 + Math.random() * 0.7);
      gcol.set([tmp.r, tmp.g, tmp.b], i * 3);
      gsz[i] = Math.random() < 0.04 ? rand(3, 5.5) : rand(1, 2.4);
    }
    const ggeo = new THREE.BufferGeometry();
    ggeo.setAttribute('position', new THREE.BufferAttribute(gpos, 3)); ggeo.setAttribute('aColor', new THREE.BufferAttribute(gcol, 3)); ggeo.setAttribute('aSize', new THREE.BufferAttribute(gsz, 1));
    const gal = new THREE.Points(ggeo, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uPx: { value: DPR }, uFade: { value: 0 } },
      vertexShader: /* glsl */`
        attribute vec3 aColor; attribute float aSize; uniform float uPx; varying vec3 vC; varying float vD;
        void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.); float d = max(-mv.z, 1.);
          gl_PointSize = clamp(aSize * uPx * (260. / d), 1., 9. * uPx); vC = aColor; vD = d; gl_Position = projectionMatrix * mv; }`,
      fragmentShader: /* glsl */`
        uniform float uFade; varying vec3 vC; varying float vD;
        void main(){ float r = length(gl_PointCoord - .5); float a = smoothstep(.5, 0., r); a *= a;
          gl_FragColor = vec4(vC, a * .75 * uFade * smoothstep(30., 140., vD)); }`
    }));
    gal.position.copy(GP); gal.rotation.set(0.95, 0, -0.35); scene.add(gal);
    const core = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture([[0, 'rgba(255,244,226,.95)'], [0.18, 'rgba(160,215,255,.45)'], [0.5, 'rgba(60,130,255,.12)'], [1, 'rgba(40,100,255,0)']]), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.8 }));
    core.position.copy(GP); core.scale.setScalar(90); scene.add(core);

    // beyond the galaxy: a pulsar. Far away at first, it swells as you scroll toward the end of the page.
    const BHS = 230;
    const bh = new THREE.Group(); bh.position.set(40, 44, -900); scene.add(bh);
    const bhMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, premultipliedAlpha: true,
      uniforms: { uTime: { value: 0 }, uFade: { value: 0 }, uFlare: { value: 0 } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: /* glsl */`precision highp float; uniform float uTime, uFade, uFlare; varying vec2 vUv;
        ${NOISE}
        void main(){
          vec2 p = (vUv - .5) * 2.;
          float r = length(p); if (r > 1.) discard;
          float sw = -.55 + sin(uTime * .22) * .22;                                  // the beams sweep slowly, like a lighthouse
          float cs = cos(sw), sn = sin(sw); vec2 q = mat2(cs, -sn, sn, cs) * p;       // q.x along the beams, q.y across them
          float along = abs(q.x), across = abs(q.y);
          float flick = .65 + .6 * noise(vec3(along * 9. - uTime * 2.4, q.y * 4., uTime * .3));
          float beam = exp(-pow(across / (.012 + .05 * along), 2.)) * exp(-along * 2.1) * flick;
          float wide = exp(-pow(across / (.06 + .22 * along), 2.)) * exp(-along * 3.) * .35;
          // shock rings drifting outward, broken up by noise so they read as gas, not geometry
          float rings = 0.;
          for (int i = 0; i < 4; i++) {
            float ph = fract(uTime * .07 + float(i) * .25);
            float rr = ph * .95;
            rings += exp(-pow((r - rr) * 14., 2.)) * (1. - ph) * (1. - ph);
          }
          float gas = fbm(vec3(p * 3.2, uTime * .05));
          rings *= .25 + 1.3 * gas;
          float haze = exp(-r * 2.6) * (.35 + .9 * gas);
          float core = exp(-pow(r * 22., 2.)) * 3.2 + exp(-r * 14.) * .8;
          vec3 white = vec3(1., .98, .95), cy = vec3(.3, .8, 1.), vi = vec3(.42, .32, 1.);
          vec3 o = white * core + mix(cy, white, .2) * (beam * 1.6 + wide) + cy * rings * .9 + mix(cy, vi, smoothstep(.1, .8, r)) * haze * .6;
          o *= (1. + uFlare * .8) * (1. - smoothstep(.8, 1., r));
          o = (1. - exp(-o * 3.2)) * uFade;                                           // soft shoulder instead of a hard clip
          gl_FragColor = vec4(o, 1.);
        }`
    });
    bh.add(new THREE.Mesh(new THREE.PlaneGeometry(BHS, BHS), bhMat));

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
      const gf = clamp((pct - 0.02) / 0.12, 0, 1); gal.material.uniforms.uFade.value = gf; core.material.opacity = gf * 0.8 + sw.flare * 0.7; core.scale.setScalar(90 * (1 + sw.flare * 0.5));
      starMat.uniforms.uTime.value = t;
      if (anim) gal.rotation.y += dt * 0.012;
      bh.quaternion.copy(camera.quaternion); bhMat.uniforms.uTime.value = t; const bf = clamp((pct - 0.4) / 0.4, 0, 1) * (1 - 0.2 * clamp((pct - 0.86) / 0.14, 0, 1)); bhMat.uniforms.uFade.value = bf; bhMat.uniforms.uFlare.value = sw.flare; bh.visible = pct > 0.38;
      renderer.render(scene, camera);
      return Math.abs(sw.cz - targetZ) > 0.05 && anim;
    });
    return { renderer };
  })();

  /* ======================= 2. CONSTELLATION: projects as a linked network ======================= */
  const box = document.getElementById('galaxy');
  const gCanvas = box?.querySelector('.galaxy-canvas');
  if (box && gCanvas) {
    let gr = null;
    try { gr = new THREE.WebGLRenderer({ canvas: gCanvas, antialias: true, alpha: true }); } catch { gr = null; }
    if (!gr) box.hidden = true; else initConstellation(gr);
  }

  function initConstellation(gr) {
    gr.setPixelRatio(DPR); gr.setClearColor(0x000000, 0);
    const labelsEl = box.querySelector('.galaxy-labels');
    const panel = box.querySelector('#constPanel');
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 100);
    const world = new THREE.Group(); scene.add(world);
    const COL = { ai: '#4cc9ff', data: '#a78bfa', iot: '#ffb84d', other: '#9fb0c8' };
    const CAT_NAME = { ai: 'AI & automation', data: 'Data & SQL', iot: 'IoT & hardware', other: 'Tools & learning' };

    /* ---- data: case-study cards + the extra repositories ---- */
    const TAGMAP = [[/fastapi/, 'fastapi'], [/react/, 'react'], [/sql/, 'sql'], [/opencv|easyocr|ocr/, 'cv'], [/llama|ollama|groq|gemini|llm|rag|langchain/, 'llm'],
      [/n8n|make\.com/, 'automation'], [/scikit|classification/, 'ml'], [/pandas|numpy/, 'pandas'], [/power bi|kpi|\bbi\b|excel/, 'bi'], [/esp32|esp8266|gsr|firebase|c\+\+/, 'iot'], [/streamlit/, 'streamlit']];
    const tagsFrom = text => [...new Set(TAGMAP.filter(([re]) => re.test(text.toLowerCase())).map(([, k]) => k))];
    const nodes = [{ key: 'autopilot', name: 'Job Application Autopilot', cat: 'ai', tags: ['fastapi', 'react', 'llm', 'automation', 'sql'], kind: 'case', id: 'autopilot', size: 1.15,
      sub: 'Flagship · 2:40 demo', desc: 'Placement-season job hunting, automated: six sources in parallel, an explainable score computed in code, and nothing applied without approval.', lang: 'Python · FastAPI · React' }];
    document.querySelectorAll('#workGrid .work-card').forEach(card => {
      const stack = [...card.querySelectorAll('.wc-stack li')].map(li => li.textContent);
      nodes.push({ key: card.dataset.id, name: card.querySelector('.wc-title')?.textContent.trim() || card.dataset.id, cat: card.dataset.category, tags: tagsFrom(stack.join(' ')), kind: 'case', id: card.dataset.id,
        size: 0.78, sub: card.querySelector('.wc-sub')?.textContent.trim() || '', desc: card.querySelector('.wc-desc')?.textContent.trim() || '', lang: stack.slice(0, 3).join(' · ') });
    });
    document.querySelectorAll('#repoList li').forEach((li, i) => nodes.push({ key: 'repo' + i, name: li.dataset.name, cat: li.dataset.cat, tags: li.dataset.tags.split(','), kind: 'repo', url: li.dataset.url,
      size: 0.34, sub: li.dataset.lang, desc: li.querySelector('p')?.textContent.trim() || '', lang: li.dataset.lang }));
    const N = nodes.length;
    nodes[0].tags.forEach(() => {});

    /* ---- edges: shared technology (python is too common to mean anything) ---- */
    const cand = [];
    for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) {
      const sh = nodes[i].tags.filter(t => nodes[j].tags.includes(t));
      if (sh.length) cand.push({ a: i, b: j, w: sh.length + (nodes[i].cat === nodes[j].cat ? 0.5 : 0), sh });
    }
    cand.sort((x, y) => y.w - x.w);
    const deg = new Array(N).fill(0), edges = [];
    cand.forEach(c => { const cap = k => (k === 0 ? 7 : 3); if (deg[c.a] < cap(c.a) && deg[c.b] < cap(c.b)) { edges.push(c); deg[c.a]++; deg[c.b]++; } });
    nodes.forEach((n, i) => {                                   // nobody floats alone
      if (deg[i]) return;
      let best = 0; for (let j = 0; j < N; j++) if (j !== i && nodes[j].kind === 'case' && nodes[j].cat === n.cat) { best = j; break; }
      edges.push({ a: i, b: best, w: 0.4, sh: [] }); deg[i]++; deg[best]++;
    });
    const nbr = nodes.map(() => new Set());
    edges.forEach(e => { nbr[e.a].add(e.b); nbr[e.b].add(e.a); });

    /* ---- structure: an armillary globe. The flagship is the core, the case studies sit on an inner
            lattice and the repositories on an outer one, banded by category. ---- */
    let seed = 11; const rng = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
    const CATS = ['ai', 'data', 'iot', 'other'];
    const R_IN = 3.5, R_OUT = 6.3;
    const lattice = (list, radius, twist) => {
      list.sort((x, y) => CATS.indexOf(x.cat) - CATS.indexOf(y.cat));
      list.forEach((nd, k) => { const y = 1 - ((k + 0.5) / list.length) * 2, rr = Math.sqrt(1 - y * y), th = k * 2.399963 + twist; nd.p = new THREE.Vector3(Math.cos(th) * rr * radius, y * radius, Math.sin(th) * rr * radius); });
    };
    nodes[0].p = new THREE.Vector3();
    lattice(nodes.filter(n => n.kind === 'case' && n !== nodes[0]), R_IN, 0.4);
    lattice(nodes.filter(n => n.kind === 'repo'), R_OUT, 1.9);
    nodes.forEach(n => { n.v = new THREE.Vector3(); });

    /* ---- visuals ---- */
    const crystal = col => new THREE.ShaderMaterial({
      uniforms: { uC: { value: new THREE.Color(col) }, uDim: { value: 1 }, uHot: { value: 0 } },
      vertexShader: 'varying vec3 vP; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.); vP = mv.xyz; gl_Position = projectionMatrix * mv; }',
      fragmentShader: /* glsl */`precision highp float; uniform vec3 uC; uniform float uDim, uHot; varying vec3 vP;
        void main(){
          vec3 n = normalize(cross(dFdx(vP), dFdy(vP))); vec3 v = normalize(-vP);
          float f = pow(1. - abs(dot(n, v)), 2.0);
          float l = max(dot(n, normalize(vec3(.35, .75, .55))), 0.);
          vec3 c = uC * (.22 + .85 * l) + vec3(.75, .9, 1.) * f * .5 + uC * uHot * .8;
          c = linearToOutputTexel(vec4(c * uDim, 1.)).rgb;
          gl_FragColor = vec4(c, 1.);
        }`
    });
    const glowTex = glowTexture([[0, 'rgba(255,255,255,.95)'], [0.3, 'rgba(255,255,255,.3)'], [1, 'rgba(255,255,255,0)']]);
    const hitMat = new THREE.MeshBasicMaterial({ visible: false });
    const geoCase = new THREE.IcosahedronGeometry(1, 0), geoRepo = new THREE.OctahedronGeometry(1, 0), geoHit = new THREE.SphereGeometry(1, 8, 6);
    const hits = [];
    nodes.forEach((n, i) => {
      const col = COL[n.cat];
      n.mesh = new THREE.Mesh(n.kind === 'case' ? geoCase : geoRepo, crystal(col)); n.mesh.scale.setScalar(n.size);
      const wire = new THREE.LineSegments(new THREE.EdgesGeometry(n.mesh.geometry), new THREE.LineBasicMaterial({ color: 0xdff3ff, transparent: true, opacity: 0.55 })); n.mesh.add(wire); n.wire = wire;
      n.halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: col, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: n.kind === 'case' ? 0.6 : 0.4 }));
      n.halo.scale.setScalar(n.size * (n.kind === 'case' ? 6.5 : 7)); n.halo.userData.base = n.halo.material.opacity;
      const hit = new THREE.Mesh(geoHit, hitMat); hit.scale.setScalar(n.size * (n.kind === 'case' ? 1.6 : 2.8)); hit.userData.i = i; hits.push(hit);
      n.hit = hit; n.ph = rng() * 6.28; n.dim = 1; n.dimT = 1; n.hot = 0;
      world.add(n.mesh, n.halo, hit);
    });
    // the armillary: two faceted shells, three tilted rings
    const shellMat = op => new THREE.LineBasicMaterial({ color: 0x7fd0ff, transparent: true, opacity: op, depthWrite: false, blending: THREE.AdditiveBlending });
    world.add(new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.IcosahedronGeometry(R_IN, 1)), shellMat(0.1)));
    world.add(new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.IcosahedronGeometry(R_OUT, 1)), shellMat(0.06)));
    const ringGeo = new THREE.BufferGeometry().setFromPoints(Array.from({ length: 129 }, (_, i) => new THREE.Vector3(Math.cos(i / 128 * 6.2832), 0, Math.sin(i / 128 * 6.2832))));
    const armRings = [[R_OUT * 1.12, 0.35, 0, 0.18], [R_OUT * 1.04, -0.5, 0.9, 0.12], [R_IN * 1.08, 1.1, 0.4, 0.2]].map(([rad, rx, rz, op]) => {
      const l = new THREE.LineLoop(ringGeo, shellMat(op)); l.scale.setScalar(rad); l.rotation.set(rx, 0, rz); world.add(l); return l;
    });
    // cluster glows
    CATS.forEach(cat => {
      const m = nodes.filter(n => n.cat === cat); if (!m.length) return;
      const c = m.reduce((a, n) => a.add(n.p), new THREE.Vector3()).multiplyScalar(1 / m.length);
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: COL[cat], transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.1 }));
      sp.position.copy(c); sp.scale.setScalar(10); world.add(sp);
    });
    // edges + travelling pulses
    const ev = new Float32Array(edges.length * 6), ec = new Float32Array(edges.length * 6);
    const eg = new THREE.BufferGeometry(); eg.setAttribute('position', new THREE.BufferAttribute(ev, 3)); eg.setAttribute('color', new THREE.BufferAttribute(ec, 3));
    const lines = new THREE.LineSegments(eg, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); world.add(lines);
    edges.forEach(e => { e.val = 0.3; e.t = rng(); e.ca = new THREE.Color(COL[nodes[e.a].cat]); e.cb = new THREE.Color(COL[nodes[e.b].cat]); });
    const pg = new THREE.BufferGeometry(); const pp = new Float32Array(edges.length * 3), pcol = new Float32Array(edges.length * 3);
    pg.setAttribute('position', new THREE.BufferAttribute(pp, 3)); pg.setAttribute('color', new THREE.BufferAttribute(pcol, 3));
    const pulses = new THREE.Points(pg, new THREE.PointsMaterial({ size: 0.13, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, map: glowTex })); world.add(pulses);

    /* ---- labels + panel ---- */
    const action = i => { const n = nodes[i]; if (n.kind === 'case') window.openProjectModal?.(n.id); else window.open(n.url, '_blank', 'noopener'); };
    nodes.forEach((n, i) => {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'g-label' + (n.kind === 'case' ? '' : ' minor'); b.dataset.cat = n.cat; b.textContent = n.name;
      if (n.kind === 'case') b.setAttribute('aria-label', `Open ${n.name} case study`); else { b.tabIndex = -1; b.setAttribute('aria-hidden', 'true'); }
      b.addEventListener('click', () => action(i)); b.addEventListener('pointerenter', () => setHover(i)); b.addEventListener('pointerleave', () => setHover(-1));
      b.addEventListener('focus', () => setHover(i)); b.addEventListener('blur', () => setHover(-1));
      labelsEl.appendChild(b); n.label = b;
    });
    const pCat = panel.querySelector('.cp-cat'), pName = panel.querySelector('.cp-name'), pDesc = panel.querySelector('.cp-desc'), pTags = panel.querySelector('.cp-tags'), pGo = panel.querySelector('.cp-go');
    const idle = { cat: 'Network', name: `${N} builds, linked`, desc: 'Hover or tap a node to see what it is and what it shares with its neighbours.', tags: [], go: '' };
    let shownPanel = -2;
    function paintPanel(i) {
      if (i === shownPanel) return; shownPanel = i;
      const n = i >= 0 ? nodes[i] : null;
      pCat.style.setProperty('--c', n ? COL[n.cat] : '#4cc9ff'); pCat.querySelector('span').textContent = n ? `${CAT_NAME[n.cat]} · ${n.kind === 'case' ? 'case study' : 'repository'}` : idle.cat;
      pName.textContent = n ? n.name : idle.name; pDesc.textContent = n ? n.desc || n.sub : idle.desc;
      pTags.replaceChildren(); (n ? [...new Set([n.lang, ...n.tags.filter(t => t)].filter(Boolean))].slice(0, 5) : []).forEach(t => { const li = document.createElement('li'); li.textContent = t; pTags.appendChild(li); });
      pGo.hidden = !n; if (n) pGo.textContent = n.kind === 'case' ? 'Open case study →' : 'View on GitHub ↗';
    }
    pGo.addEventListener('click', () => { if (sel >= 0) action(sel); });

    /* ---- sizing ---- */
    let W = 1, H = 1, dist = 18, xs = 1;
    const size = () => {
      W = box.clientWidth; H = box.clientHeight; gr.setSize(W, H, false); camera.aspect = W / H;
      const tan = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
      const wide = camera.aspect > 1.55; xs = 1;
      dist = clamp(Math.max((7.4 * xs + (wide ? 1.8 : 0.4)) / (camera.aspect * tan), 8.0 / tan * (camera.aspect < 1 ? 0.8 : 0.98)), 14, 44);
      camera.position.set(0, 0.9, dist); camera.lookAt(0, 0, 0); camera.updateProjectionMatrix();
      xs = 1; world.position.y = wide ? 0.35 : 1.0; world.position.x = wide ? 2.3 : 0;
    };
    size(); new ResizeObserver(() => { size(); render(); }).observe(box);

    /* ---- interaction ---- */
    const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
    let hover = -1, sel = -1, drag = null, moved = 0, yaw = 0.35, yawV = 0, pitch = 0.18, visible = false, filter = 'all';
    const pick = e => {
      const r = box.getBoundingClientRect(); ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(ndc, camera); world.updateMatrixWorld(true);
      const h = ray.intersectObjects(hits, false)[0]; return h ? h.object.userData.i : -1;
    };
    function setHover(h) { if (h === hover) return; hover = h; box.style.cursor = h >= 0 ? 'pointer' : ''; render(); }
    box.addEventListener('pointermove', e => {
      if (e.target.closest('.g-label, .const-panel')) return;
      if (drag) { const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY; moved += Math.abs(dx) + Math.abs(dy); yaw += dx * 0.006; yawV = dx * 0.006; pitch = clamp(pitch + dy * 0.004, -0.6, 0.9); render(); }
      else if (e.pointerType === 'mouse') setHover(pick(e));
    });
    box.addEventListener('pointerdown', e => { if (e.target.closest('.g-label, .const-panel')) return; drag = { x: e.clientX, y: e.clientY }; moved = 0; box.classList.add('drag'); try { box.setPointerCapture(e.pointerId); } catch {} });
    const endDrag = e => {
      if (!drag) return; drag = null; box.classList.remove('drag');
      if (e.type === 'pointerup' && moved < 6) {
        const h = pick(e);
        if (e.pointerType === 'touch') { sel = h; setHover(h); }
        else if (h >= 0 && nodes[h].dim > 0.5) action(h);
      }
      render();
    };
    box.addEventListener('pointerup', endDrag); box.addEventListener('pointercancel', endDrag);
    box.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse' && !drag) setHover(-1); });
    addEventListener('projectfilter', e => {
      filter = e.detail.filter;
      nodes.forEach(n => { n.dimT = filter === 'all' || n.cat === filter ? 1 : 0.14; n.label.classList.toggle('dim', n.dimT < 1); if (n.kind === 'case') n.label.tabIndex = n.dimT < 1 ? -1 : 0; });
      render();
    });
    if (matchMedia('(hover: none)').matches) { const sp = box.querySelectorAll('.galaxy-hint span'); if (sp.length === 3) { sp[0].textContent = 'Drag to rotate'; sp[1].textContent = 'Tap a node'; sp[2].textContent = 'Then open it'; } }
    new IntersectionObserver(([en]) => { visible = en.isIntersecting; if (visible) render(); }, { rootMargin: '80px' }).observe(box);

    const v = new THREE.Vector3(), wp = new THREE.Vector3(), colA = new THREE.Color();
    hooks.push((dt, t, anim) => {
      if (!visible) return false;
      let busy = false;
      if (anim && !drag) { yaw += yawV + dt * 0.07; yawV *= Math.pow(0.05, dt); }
      world.rotation.y = yaw; world.rotation.x = pitch;
      if (anim) armRings.forEach((l, i) => { l.rotation.y += dt * (i % 2 ? -0.12 : 0.09); });
      const act = hover >= 0 ? hover : sel;
      paintPanel(act);
      const placed = [];
      nodes.forEach((n, i) => {
        const near = act < 0 || i === act || nbr[act].has(i);
        const target = (near ? 1 : 0.3) * n.dimT, hv = i === act ? 1 : 0;
        n.dim = anim ? lerp(n.dim, target, 1 - Math.pow(0.002, dt)) : target; n.hot = anim ? lerp(n.hot, hv, 1 - Math.pow(0.001, dt)) : hv;
        if (Math.abs(n.dim - target) > 0.01 || Math.abs(n.hot - hv) > 0.01) busy = true;
        const f = anim ? 0.12 : 0;
        n.cur = n.cur || new THREE.Vector3();
        n.cur.set(n.p.x * xs + Math.sin(t * 0.4 + n.ph) * f, n.p.y + Math.cos(t * 0.35 + n.ph * 1.3) * f, n.p.z + Math.sin(t * 0.3 + n.ph * 0.7) * f);
        n.mesh.position.copy(n.cur); n.halo.position.copy(n.cur); n.hit.position.copy(n.cur);
        if (anim) { n.mesh.rotation.y += dt * (0.3 + (i % 3) * 0.1); n.mesh.rotation.x += dt * 0.15; }
        n.mesh.scale.setScalar(n.size * (1 + n.hot * 0.4));
        n.mesh.getWorldPosition(wp); const dz = camera.position.distanceTo(wp);
        const depth = clamp(1.3 - (dz - (dist - 7)) / 16, 0.4, 1);
        const u = n.mesh.material.uniforms; u.uDim.value = n.dim * depth; u.uHot.value = n.hot;
        n.halo.material.opacity = n.halo.userData.base * n.dim * depth * (1 + n.hot * 0.8); n.wire.material.opacity = 0.55 * n.dim;
        // label
        wp.project(camera); const px = (wp.x * 0.5 + 0.5) * W, py = (-wp.y * 0.5 + 0.5) * H, rad = (n.size * 1.6 * H) / (2 * dz * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
        const lw = n.name.length * 8.6 + 26, ly = py + rad + 8, lx = clamp(px, lw / 2 + 4, W - lw / 2 - 4);
        n.label.style.transform = `translate(${lx.toFixed(1)}px, ${ly.toFixed(1)}px) translate(-50%, 0)`;
        n.label.classList.toggle('on', i === act); n.label.style.zIndex = i === act ? 5 : 1;
        n.box = { x0: lx - lw / 2, x1: lx + lw / 2, y0: ly, y1: ly + 26, pr: i === act ? 3 : n.kind === 'case' && n.dimT >= 1 ? 2 - dz / 100 : -1 };
      });
      nodes.filter(n => n.box.pr > -1).sort((a, b) => b.box.pr - a.box.pr).forEach(n => {
        const b = n.box, clash = placed.some(q => b.x0 < q.x1 + 4 && b.x1 > q.x0 - 4 && b.y0 < q.y1 + 2 && b.y1 > q.y0 - 2);
        n.label.classList.toggle('hide', clash && b.pr < 3); if (!clash || b.pr >= 3) placed.push(b);
      });
      // edges
      edges.forEach((e, k) => {
        const hot = act >= 0 && (e.a === act || e.b === act), tgt = (act < 0 ? 0.3 : hot ? 1 : 0.05) * Math.min(nodes[e.a].dimT, nodes[e.b].dimT) * (e.w < 1 ? 0.6 : 1);
        e.val = anim ? lerp(e.val, tgt, 1 - Math.pow(0.003, dt)) : tgt; if (Math.abs(e.val - tgt) > 0.01) busy = true;
        const A = nodes[e.a].cur, B = nodes[e.b].cur;
        ev.set([A.x, A.y, A.z, B.x, B.y, B.z], k * 6);
        ec.set([e.ca.r * e.val, e.ca.g * e.val, e.ca.b * e.val, e.cb.r * e.val, e.cb.g * e.val, e.cb.b * e.val], k * 6);
        e.t = (e.t + dt * (hot ? 0.5 : 0.16)) % 1; const q = anim ? e.t : 0.5;
        pp.set([A.x + (B.x - A.x) * q, A.y + (B.y - A.y) * q, A.z + (B.z - A.z) * q], k * 3);
        colA.copy(e.ca).lerp(e.cb, q); pcol.set([colA.r * e.val * 2.2, colA.g * e.val * 2.2, colA.b * e.val * 2.2], k * 3);
      });
      eg.attributes.position.needsUpdate = true; eg.attributes.color.needsUpdate = true; pg.attributes.position.needsUpdate = true; pg.attributes.color.needsUpdate = true;
      pulses.visible = anim;
      gr.render(scene, camera);
      return busy || Math.abs(yawV) > 0.0005;
    });
  }

  /* ======================= 3. HERO PORTRAIT: dissolving into particles ======================= */
  const stage = document.getElementById('portraitStage');
  const pgl = stage?.querySelector('.portrait-gl');
  if (stage && pgl) {
    const DIS = /* glsl */`${NOISE}
      float field(vec2 uv, float t){ float n = fbm(vec3(uv * vec2(4.5, 5.5), t * 0.05)); return uv.x * 0.85 + (1.0 - uv.y) * 0.15 + (n - 0.5) * 0.55; }`;
    new THREE.TextureLoader().load(stage.querySelector('img').dataset.gl, tex => {
      try { initHero(tex); } catch (e) { console.warn('portrait gl failed', e); }
    }, undefined, () => {});

    function initHero(tex) {
      tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
      const im = tex.image, H = im.height / im.width;
      const r = new THREE.WebGLRenderer({ canvas: pgl, alpha: true, antialias: true });
      r.setPixelRatio(DPR); r.setClearColor(0x000000, 0);
      const scene = new THREE.Scene();
      const fw = 1.7, fh = H * 1.16, cy = 0.04 * H;
      const camera = new THREE.PerspectiveCamera(30, fw / fh, 0.1, 20);
      const dist = (fh / 2) / Math.tan(THREE.MathUtils.degToRad(15));
      camera.position.set(0, cy, dist); camera.lookAt(0, cy, 0);
      const group = new THREE.Group(); scene.add(group);

      // the solid portrait: pixels past the dissolve front are discarded, the front glows
      const planeMat = new THREE.ShaderMaterial({
        transparent: true, premultipliedAlpha: true,
        uniforms: { uMap: { value: tex }, uThr: { value: 0.62 }, uTime: { value: 0 } },
        vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
        fragmentShader: /* glsl */`precision highp float; uniform sampler2D uMap; uniform float uThr, uTime; varying vec2 vUv; ${DIS}
          void main(){
            vec4 t = texture2D(uMap, vUv); t.a = smoothstep(0.3, 0.9, t.a);
            float d = field(vUv, uTime) - uThr;
            if (d > 0.0 || t.a < 0.01) discard;
            vec3 g = vec3(0.30, 0.79, 1.0);
            float edge = smoothstep(-0.05, 0.0, d);
            vec3 col = mix(t.rgb, g * 1.7, edge * 0.92);
            col += g * 0.07 * smoothstep(-0.3, 0.0, d);
            col = linearToOutputTexel(vec4(col, 1.)).rgb;
            gl_FragColor = vec4(col * t.a, t.a);
          }`
      });
      group.add(new THREE.Mesh(new THREE.PlaneGeometry(1, H), planeMat));

      // particles sampled from the portrait's own pixels
      const sw = mobile ? 110 : 170, sh = Math.round(sw * H);
      const cv = document.createElement('canvas'); cv.width = sw; cv.height = sh;
      const cx = cv.getContext('2d', { willReadFrequently: true }); cx.drawImage(im, 0, 0, sw, sh);
      const px = cx.getImageData(0, 0, sw, sh).data;
      const P = [], UV = [], R = [], C = [];
      for (let j = 0; j < sh; j++) for (let i = 0; i < sw; i++) {
        const k = (j * sw + i) * 4; if (px[k + 3] < 200 || Math.random() > 0.9) continue;
        const jx = Math.random(), jy = Math.random(), u = (i + jx) / sw, v = 1 - (j + jy) / sh;
        P.push(u - 0.5, (v - 0.5) * H, 0); UV.push(u, v); R.push(Math.random(), Math.random(), Math.random());
        C.push(px[k] / 255, px[k + 1] / 255, px[k + 2] / 255);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aUv', new THREE.Float32BufferAttribute(UV, 2));
      g.setAttribute('aR', new THREE.Float32BufferAttribute(R, 3)); g.setAttribute('aC', new THREE.Float32BufferAttribute(C, 3));
      const pMat = new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
        uniforms: { uThr: planeMat.uniforms.uThr, uTime: planeMat.uniforms.uTime, uPx: { value: DPR } },
        vertexShader: /* glsl */`attribute vec2 aUv; attribute vec3 aR; attribute vec3 aC; uniform float uThr, uTime, uPx; varying vec3 vC; varying float vA; ${DIS}
          void main(){
            float d = field(aUv, uTime) - uThr;
            if (d < -0.03) { vC = vec3(0.); vA = 0.; gl_PointSize = 0.; gl_Position = vec4(2., 2., 2., 1.); return; }
            float p = clamp(d * 3.2, 0., 2.);
            vec3 pos = position;
            vec3 drift = vec3((aR.x - 0.25) * 1.1, aR.y * 0.8 + 0.1, (aR.z - 0.3) * 0.8) * p * p * 0.55;
            drift.x += sin(uTime * (0.5 + aR.z) + aUv.y * 9.) * 0.03 * p;
            drift.y += cos(uTime * 0.7 + aUv.x * 8.) * 0.02 * p;
            pos += drift;
            vC = mix(aC, vec3(0.30, 0.79, 1.0) * 1.5, smoothstep(0., 0.6, p));
            vA = (1. - smoothstep(1.0, 1.9, p)) * (0.4 + 0.6 * smoothstep(-0.03, 0.15, d));
            gl_PointSize = (1.0 + aR.x * 2.6) * uPx;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.);
          }`,
        fragmentShader: 'varying vec3 vC; varying float vA; void main(){ float a = smoothstep(.5, .05, length(gl_PointCoord - .5)); gl_FragColor = vec4(vC, vA * a); }'
      });
      group.add(new THREE.Points(g, pMat));

      // floating glass shapes + halo rings
      const shapes = [];
      const mkShape = (geo, x, y, z, s) => {
        const m = new THREE.Group();
        m.add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0x4cc9ff, transparent: true, opacity: 0.1, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending })));
        m.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo), new THREE.LineBasicMaterial({ color: 0xa8e0ff, transparent: true, opacity: 0.85 })));
        m.position.set(x, y, z); m.scale.setScalar(s); m.userData = { y, ph: Math.random() * 6, sp: rand(0.2, 0.5) };
        group.add(m); shapes.push(m);
      };
      mkShape(new THREE.IcosahedronGeometry(1, 0), -0.6, 0.66, 0.25, 0.09);
      mkShape(new THREE.OctahedronGeometry(1, 0), 0.66, 0.5, 0.3, 0.085);
      mkShape(new THREE.TetrahedronGeometry(1, 0), -0.58, -0.1, 0.2, 0.07);
      mkShape(new THREE.IcosahedronGeometry(1, 1), 0.64, -0.3, 0.35, 0.065);
      mkShape(new THREE.OctahedronGeometry(1, 0), 0.12, 0.98, -0.05, 0.055);
      const rings = [0.64, 0.8].map((rad, i) => {
        const m = new THREE.Mesh(new THREE.TorusGeometry(rad, 0.0025, 6, 160), new THREE.MeshBasicMaterial({ color: 0x4cc9ff, transparent: true, opacity: 0.5 - i * 0.2 }));
        m.position.set(0, 0.34 * H, -0.06); m.rotation.set(1.15 + i * 0.25, 0, i ? 0.5 : -0.4); group.add(m); return m;
      });

      const size = () => { const w = pgl.clientWidth, h = pgl.clientHeight; if (!w || !h) return; r.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); };
      size(); new ResizeObserver(() => { size(); render(); }).observe(pgl);
      let mx = 0.5, my = 0.5, thr = 0.62, shown = false, visible = true;
      addEventListener('pointermove', e => { mx = e.clientX / innerWidth; my = e.clientY / innerHeight; }, { passive: true });
      new IntersectionObserver(([en]) => { visible = en.isIntersecting; if (visible) render(); }).observe(stage);
      hooks.push((dt, t, anim) => {
        if (!visible) return false;
        const target = anim ? 0.62 + (mx - 0.5) * 0.34 + Math.sin(t * 0.5) * 0.02 : 0.62;
        thr = anim ? lerp(thr, target, 1 - Math.pow(0.02, dt)) : target;
        planeMat.uniforms.uThr.value = thr; planeMat.uniforms.uTime.value = t;
        group.rotation.y = anim ? lerp(group.rotation.y, (mx - 0.5) * 0.3, 0.06) : 0;
        group.rotation.x = anim ? lerp(group.rotation.x, (my - 0.5) * 0.12, 0.06) : 0;
        shapes.forEach(m => { const u = m.userData; if (anim) { m.rotation.x += dt * u.sp; m.rotation.y += dt * u.sp * 1.3; } m.position.y = u.y + (anim ? Math.sin(t * u.sp * 2 + u.ph) * 0.03 : 0); });
        rings.forEach((m, i) => { if (anim) m.rotation.z += dt * (i ? -0.12 : 0.18); });
        r.render(scene, camera);
        if (!shown) { shown = true; stage.classList.add('gl'); }
        return false;
      });
      render();
    }
  }

  /* ======================= 4. PHOTO RIVER: achievements streaming through space ======================= */
  const belt = document.getElementById('belt');
  const bCanvas = belt?.querySelector('.belt-canvas');
  if (belt && bCanvas) {
    let br = null;
    try { br = new THREE.WebGLRenderer({ canvas: bCanvas, antialias: true, alpha: true }); } catch { br = null; }
    if (br) {
      br.setPixelRatio(DPR); br.setClearColor(0x000000, 0);
      const scene = new THREE.Scene();
      const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, -10, 10); camera.position.z = 5;   // world units = CSS pixels
      const btns = [...belt.querySelectorAll('.belt-list button')], N = btns.length;
      const cap = document.getElementById('beltCap');
      const loader = new THREE.TextureLoader();
      const blank = new THREE.DataTexture(new Uint8Array([8, 18, 30, 255]), 1, 1); blank.needsUpdate = true;
      const cardVert = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }';
      const cardFrag = /* glsl */`precision highp float; uniform sampler2D uMap; uniform float uBlur, uAlpha, uGlow, uAsp, uTime, uSeed; varying vec2 vUv;
        void main(){
          vec3 c = texture2D(uMap, vUv, uBlur).rgb;
          c = mix(c, c * vec3(0.7, 0.88, 1.0), clamp(uBlur * 0.16, 0., 0.5));
          vec2 e = min(vUv, 1. - vUv);
          float edge = min(e.x * uAsp, e.y);
          float line = 1. - smoothstep(0.012, 0.02, edge);
          float inner = smoothstep(0.02, 0.028, edge) * (1. - smoothstep(0.034, 0.042, edge));
          float sweep = exp(-pow((fract(vUv.x * 0.45 + vUv.y * 0.35 - uTime * 0.06 + uSeed) - 0.5) * 6., 2.)) * (1. - clamp(uBlur * 0.3, 0., 1.));
          c += vec3(0.7, 0.9, 1.) * sweep * 0.1;
          c = mix(c, c * 0.45, inner * 0.6);
          c = mix(c, vec3(0.82, 0.94, 1.0), line * (0.55 + 0.45 * uGlow));
          c += vec3(0.1, 0.3, 0.6) * uGlow * 0.25;
          c = linearToOutputTexel(vec4(c, 1.)).rgb;
          gl_FragColor = vec4(c * uAlpha, uAlpha);
        }`;
      // two streams at different depths: a big fast one in front, a smaller, softer, slower one behind
      const LANES = [{ speed: 125, hf: 0.47, cy: -0.205, blur: 0, alpha: 1, z: 0 }, { speed: 82, hf: 0.37, cy: 0.265, blur: 1.5, alpha: 0.82, z: -1 }].map(l => ({ ...l, pos: 0, pend: 0, items: [], tot: 1 }));
      const cards = btns.map((b, i) => {
        const im = b.querySelector('img'), asp = (+im.getAttribute('width')) / (+im.getAttribute('height'));
        const lane = LANES[i % 2];
        const mat = new THREE.ShaderMaterial({ transparent: true, premultipliedAlpha: true, vertexShader: cardVert, fragmentShader: cardFrag,
          uniforms: { uMap: { value: blank }, uBlur: { value: 0 }, uAlpha: { value: 1 }, uGlow: { value: 0 }, uAsp: { value: asp }, uTime: { value: 0 }, uSeed: { value: Math.random() } } });
        const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat); scene.add(mesh);
        const c = { mesh, mat, i, asp, lane, hover: 0, ph: Math.random() * 6.28, k: 0.9 + 0.18 * Math.abs(Math.sin(i * 3.1)), tilt: Math.sin(i * 2.3) * 0.045, dy: Math.sin(i * 1.7), w: 1, h: 1, off: 0, x: 0 };
        lane.items.push(c); return c;
      });
      let loaded = false;
      const loadAll = () => { if (loaded) return; loaded = true; cards.forEach((c, i) => loader.load(btns[i].querySelector('img').src, t => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; c.mat.uniforms.uMap.value = t; render(); })); };

      let W = 1, H = 1;
      const size = () => {
        W = bCanvas.clientWidth; H = bCanvas.clientHeight; br.setSize(W, H, false);
        camera.left = -W / 2; camera.right = W / 2; camera.top = H / 2; camera.bottom = -H / 2; camera.updateProjectionMatrix();
        const usable = H - 26;
        LANES.forEach(l => {
          const lh = usable * l.hf; let sum = 0, mw = 0;
          l.items.forEach(c => { c.h = lh * c.k; c.w = c.h * c.asp; sum += c.w; mw = Math.max(mw, c.w); });
          const gap = Math.max(26, (W + mw * 2 - sum) / l.items.length);
          let x = 0; l.items.forEach(c => { c.off = x + c.w / 2; x += c.w + gap; }); l.tot = x;
          l.y = l.cy * usable - 13;
        });
      };
      size(); new ResizeObserver(() => { size(); render(); }).observe(belt);

      let vel = 0, slow = 1, hover = -1, drag = null, moved = 0, shown = false, visible = false;
      const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
      const wrapX = (l, o) => { const h = l.tot / 2; return ((o + l.pos + h) % l.tot + l.tot) % l.tot - h; };
      const pick = e => {
        const r = bCanvas.getBoundingClientRect();
        ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
        ray.setFromCamera(ndc, camera);
        const hit = ray.intersectObjects(cards.map(c => c.mesh), false)[0];
        return hit ? cards.findIndex(c => c.mesh === hit.object) : -1;
      };
      function setHover(h) {
        if (h === hover) return; hover = h;
        if (h >= 0) { cap.querySelector('b').textContent = btns[h].dataset.cap; cap.querySelector('span').textContent = btns[h].dataset.sub; }
        cap.classList.toggle('on', h >= 0); belt.style.cursor = h >= 0 ? 'pointer' : ''; render();
      }
      belt.addEventListener('pointermove', e => {
        if (drag) { const dx = e.clientX - drag.x; drag.x = e.clientX; moved += Math.abs(dx); LANES.forEach(l => { l.pos += dx * (l.speed / 125); }); vel = dx * 30; render(); }
        else if (e.pointerType === 'mouse') setHover(pick(e));
      });
      belt.addEventListener('pointerleave', () => { if (!drag) setHover(-1); });
      belt.addEventListener('pointerdown', e => { drag = { x: e.clientX }; moved = 0; belt.classList.add('drag'); try { belt.setPointerCapture(e.pointerId); } catch {} });
      const end = e => {
        if (!drag) return; drag = null; belt.classList.remove('drag');
        if (e.type === 'pointerup' && moved < 6) { const h = pick(e); setHover(h); if (h >= 0) window.openAchievement?.(+btns[h].dataset.i); }
        render();
      };
      belt.addEventListener('pointerup', end); belt.addEventListener('pointercancel', end);
      btns.forEach((b, i) => {
        b.addEventListener('focus', () => { setHover(i); const c = cards[i]; c.lane.pend = -wrapX(c.lane, c.off); render(); });
        b.addEventListener('blur', () => setHover(-1));
      });
      new IntersectionObserver(([en]) => { visible = en.isIntersecting; if (visible) { loadAll(); render(); } }, { rootMargin: '300px' }).observe(belt);

      hooks.push((dt, t, anim) => {
        if (!visible) return false;
        const target = hover >= 0 || drag ? 0.1 : 1;
        slow = anim ? lerp(slow, target, 1 - Math.pow(0.02, dt)) : target;
        if (anim && !drag) { LANES.forEach(l => { l.pos -= (l.speed * slow + vel * (l.speed / 125)) * dt; }); vel *= Math.pow(0.05, dt); }
        else if (!drag) vel *= Math.pow(0.02, dt);
        LANES.forEach(l => { if (Math.abs(l.pend) > 0.5) { const st = l.pend * (1 - Math.pow(0.002, dt)); l.pos += st; l.pend -= st; } });
        cards.forEach(c => {
          const l = c.lane, x = wrapX(l, c.off), hv = hover === c.i ? 1 : 0;
          c.hover = anim ? lerp(c.hover, hv, 1 - Math.pow(0.001, dt)) : hv;
          const m = c.mesh, s = 1 + c.hover * 0.14;
          m.scale.set(c.w * s, c.h * s, 1);
          m.position.set(x, l.y + c.dy * c.h * 0.1 + (anim ? Math.sin(t * 0.6 + c.ph) * 4 : 0), l.z + c.hover * 3);
          m.rotation.z = c.tilt * (1 - c.hover);
          const u = c.mat.uniforms;
          u.uBlur.value = l.blur * (1 - c.hover); u.uAlpha.value = l.alpha + (1 - l.alpha) * c.hover; u.uGlow.value = c.hover; u.uTime.value = t;
          m.visible = Math.abs(x) < W / 2 + c.w;
        });
        br.render(scene, camera);
        if (!shown) { shown = true; belt.classList.add('gl'); }
        return anim || Math.abs(vel) > 0.01 || LANES.some(l => Math.abs(l.pend) > 0.5) || cards.some(c => Math.abs(c.hover - (hover === c.i ? 1 : 0)) > 0.01);
      });
    }
  }

  function smooth(a, b, x) { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }


  render();
}

boot();
