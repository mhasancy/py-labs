// Run it, the award-level cut: smooth scroll (Lenis), scroll scenes and transitions (GSAP ScrollTrigger, SplitText,
// Flip), a three.js glyph sea in the hero, and real Python in the page (Pyodide in a disposable worker).
// Every effect has a resting state: with prefers-reduced-motion, or after "Pause motion", nothing moves on its own,
// nothing is pinned or scrubbed, and all content is already in place.
const { gsap, ScrollTrigger, SplitText, Flip } = window;
const root = document.documentElement;
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const reducedQuery = matchMedia('(prefers-reduced-motion: reduce)');
const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
const motionOff = () => reducedQuery.matches || root.classList.contains('motion-off');
try { if (localStorage.getItem('r1-motion') === 'off') root.classList.add('motion-off'); } catch {}

// ---------- motion toggle (footer) ----------
for (const b of $$('[data-motion-toggle]')) {
  const sync = () => { b.setAttribute('aria-pressed', String(root.classList.contains('motion-off'))); b.textContent = root.classList.contains('motion-off') ? 'Play motion' : 'Pause motion'; };
  sync();
  b.addEventListener('click', () => { root.classList.toggle('motion-off'); try { localStorage.setItem('r1-motion', root.classList.contains('motion-off') ? 'off' : 'on'); } catch {} location.reload(); });
}

const still = motionOff();
if (gsap) gsap.registerPlugin(ScrollTrigger, SplitText, Flip);

// ---------- smooth scroll ----------
let lenis = null;
if (!still && window.Lenis) {
  lenis = new window.Lenis({ duration: 1.15, easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)), smoothWheel: true });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((t) => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
}
for (const a of $$('a[href^="#"]')) {
  a.addEventListener('click', (e) => {
    const id = a.getAttribute('href'); const t = id.length > 1 && document.querySelector(id);
    if (!t) return;
    e.preventDefault();
    if (lenis) lenis.scrollTo(t, { offset: -72 }); else t.scrollIntoView();
    history.replaceState(null, '', id);
    t.setAttribute('tabindex', '-1'); t.focus({ preventScroll: true });
  });
}

// ---------- nav and progress ----------
const nav = $('[data-nav]'), bar = $('.progress i');
const onScroll = () => {
  const y = scrollY, h = document.documentElement.scrollHeight - innerHeight;
  nav.classList.toggle('is-solid', y > 24);
  bar.style.setProperty('--p', h > 0 ? (y / h).toFixed(4) : 0);
};
addEventListener('scroll', onScroll, { passive: true }); onScroll();

// ---------- magnetic buttons and pointer light ----------
if (fine && !still) {
  for (const b of $$('[data-magnetic]')) {
    const xTo = gsap.quickTo(b, 'x', { duration: 0.5, ease: 'power3' }), yTo = gsap.quickTo(b, 'y', { duration: 0.5, ease: 'power3' });
    b.addEventListener('pointermove', (e) => { const r = b.getBoundingClientRect(); xTo((e.clientX - r.left - r.width / 2) * 0.25); yTo((e.clientY - r.top - r.height / 2) * 0.35); });
    b.addEventListener('pointerleave', () => { xTo(0); yTo(0); });
  }
}
for (const el of $$('.course, .cert')) {
  el.addEventListener('pointermove', (e) => { const r = el.getBoundingClientRect(); el.style.setProperty('--mx', `${e.clientX - r.left}px`); el.style.setProperty('--my', `${e.clientY - r.top}px`); });
}

// ---------- hero intro ----------
const h1 = $('[data-split]');
if (!still) {
  const split = new SplitText(h1, { type: 'words,chars', wordsClass: 'w' });
  const intro = $$('[data-intro]'), win = $('[data-intro-win]');
  gsap.set([...intro, win], { autoAlpha: 0 });
  const tl = gsap.timeline({ defaults: { ease: 'expo.out' }, delay: 0.15 });
  tl.from(split.chars, { yPercent: 110, rotate: 6, duration: 1.1, stagger: 0.018 })
    .to(intro[0], { autoAlpha: 1, duration: 0.8 }, 0)
    .fromTo(intro.slice(1), { autoAlpha: 0, y: 24 }, { autoAlpha: 1, y: 0, duration: 1, stagger: 0.08 }, 0.45)
    .fromTo(win, { autoAlpha: 0, y: 60, rotateX: 18, transformPerspective: 1200, scale: 0.94 }, { autoAlpha: 1, y: 0, rotateX: 0, scale: 1, duration: 1.4 }, 0.35);
  // the window leans back as the hero scrolls away
  gsap.to(win, { yPercent: -10, rotateX: -8, scale: 0.96, transformPerspective: 1200, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });
  gsap.to('.hero__copy', { yPercent: -18, autoAlpha: 0.2, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });
}

// ---------- hero window: the Fix it task solves itself ----------
function fixTimeline(scope, opts = {}) {
  const line = $(opts.line, scope), digit = $(opts.digit, scope), out = $(opts.out, scope), status = $(opts.status, scope);
  const tests = $$(opts.tests + ' li', scope), btn = $(opts.run, scope), chip = opts.chip ? $(opts.chip, scope) : null;
  const tl = gsap.timeline({ paused: true });
  tl.addLabel('s0')
    .call(() => { line.classList.add('is-mark'); }, null, 's0+=.2')
    .addLabel('s1', 's0+=.8');
  if (opts.flip) {
    tl.to($(opts.flip.old, scope), { yPercent: -100, duration: 0.45, ease: 'power3.inOut' }, 's1')
      .to($(opts.flip.next, scope), { yPercent: -100, duration: 0.45, ease: 'power3.inOut' }, 's1');
  } else {
    tl.call(() => { digit.textContent = '0'; }, null, 's1')
      .fromTo(digit, { yPercent: -60, autoAlpha: 0 }, { yPercent: 0, autoAlpha: 1, duration: 0.35, ease: 'back.out(2)' }, 's1');
  }
  tl.call(() => { line.classList.remove('is-mark'); line.classList.add('is-fixed'); }, null, 's1+=.45')
    .addLabel('s2', '+=.5')
    .call(() => { btn.classList.add('is-press'); const r = document.createElement('span'); r.className = 'ripple'; btn.append(r); gsap.fromTo(r, { scale: 0, opacity: 1 }, { scale: 14, opacity: 0, duration: 0.7, ease: 'power2.out', onComplete: () => r.remove() }); status.textContent = 'Running, CPython 3.14'; }, null, 's2')
    .call(() => btn.classList.remove('is-press'), null, 's2+=.15')
    .fromTo(out, { autoAlpha: 0, y: 6 }, { autoAlpha: 1, y: 0, duration: 0.3, onStart: () => { out.textContent = '30'; } }, 's2+=.5')
    .call(() => { status.textContent = 'Finished in 41 ms'; }, null, 's2+=.55');
  tests.forEach((t, i) => tl.call(() => t.classList.add('is-pass'), null, `s2+=${0.8 + i * 0.22}`));
  if (chip) tl.call(() => { chip.textContent = 'Practice saved'; chip.classList.add('is-pass'); }, null, 's2+=1.5');
  tl.addLabel('s3', 's2+=1.6');
  tl.reset = () => { tl.pause(0); line.classList.remove('is-mark', 'is-fixed'); out.textContent = '15'; status.textContent = 'Ready'; tests.forEach((t) => t.classList.remove('is-pass')); if (chip) { chip.textContent = opts.chipText || ''; chip.classList.remove('is-pass'); } if (!opts.flip) digit.textContent = '1'; else { gsap.set([$(opts.flip.old, scope), $(opts.flip.next, scope)], { yPercent: 0 }); } };
  return tl;
}
const heroWin = $('.hero__win');
const heroTl = fixTimeline(heroWin, { line: '[data-demo-line]', digit: '[data-demo-digit]', out: '[data-demo-out]', status: '[data-demo-status]', tests: '[data-demo-tests]', run: '.win__btn' });
if (still) heroTl.progress(1);
else {
  let rounds = 0;
  const loop = () => { heroTl.reset(); heroTl.play(0); rounds++; heroTl.eventCallback('onComplete', () => { if (rounds < 3) gsap.delayedCall(3.2, loop); }); };
  gsap.delayedCall(1.6, loop);
  heroWin.addEventListener('pointerenter', () => { if (!heroTl.isActive()) { rounds = 2; loop(); } });
}

// ---------- three.js: a sea of Python glyphs ----------
void (async () => {
  const canvas = $('[data-gl]'); if (!canvas) return;
  let THREE;
  try { THREE = await import('../vendor/three/three.module.min.js'); } catch { return; }
  try { await document.fonts.load('44px "DM Mono"'); } catch {}
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: true, powerPreference: 'high-performance' });
  const dpr = Math.min(devicePixelRatio || 1, 1.75);
  renderer.setPixelRatio(dpr);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(55, 1, 0.1, 200);
  const chars = 'defforinifelsewhileprintrangelenreturnyieldwithclassimport()[]{}:=+-*/%<>.,#"_0123456789'.split('');
  const atlas = document.createElement('canvas'); atlas.width = atlas.height = 512;
  const ctx = atlas.getContext('2d'); ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = '500 44px "DM Mono", monospace';
  for (let i = 0; i < 64; i++) ctx.fillText(chars[i % chars.length], (i % 8) * 64 + 32, Math.floor(i / 8) * 64 + 34);
  const tex = new THREE.CanvasTexture(atlas); tex.minFilter = THREE.LinearFilter;
  const small = innerWidth < 760;
  const cols = small ? 64 : 150, rows = small ? 48 : 72, gap = small ? 0.75 : 0.56;
  const n = cols * rows, pos = new Float32Array(n * 3), glyph = new Float32Array(n), size = new Float32Array(n);
  for (let r = 0, k = 0; r < rows; r++) for (let c = 0; c < cols; c++, k++) {
    pos[k * 3] = (c - cols / 2) * gap + (Math.random() - 0.5) * 0.12; pos[k * 3 + 1] = 0; pos[k * 3 + 2] = -r * gap * 1.1 + 6;
    glyph[k] = Math.floor(Math.random() * 64); size[k] = 0.7 + Math.random() * 0.6;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aGlyph', new THREE.BufferAttribute(glyph, 1));
  geo.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
  const css = getComputedStyle(root);
  const uniforms = { uTime: { value: 0 }, uMouse: { value: new THREE.Vector2(0, -6) }, uAtlas: { value: tex }, uA: { value: new THREE.Color(css.getPropertyValue('--accent').trim()) }, uB: { value: new THREE.Color(css.getPropertyValue('--muted').trim()) }, uPix: { value: dpr }, uDim: { value: root.dataset.theme === 'light' ? 0.55 : 1 } };
  const mat = new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, blending: root.dataset.theme === 'light' ? THREE.NormalBlending : THREE.AdditiveBlending,
    vertexShader: `
      attribute float aGlyph; attribute float aSize; uniform float uTime; uniform vec2 uMouse; uniform float uPix;
      varying float vG; varying float vHot; varying float vDepth;
      void main() {
        vec3 p = position;
        float w = sin(p.x * .16 + uTime * .55) * .9 + cos(p.z * .2 + uTime * .38) * .8 + sin((p.x + p.z) * .07 + uTime * .2) * 1.4;
        float d = distance(p.xz, uMouse);
        float rip = exp(-d * .22) * sin(d * 1.15 - uTime * 3.6) * 1.5;
        p.y += w + rip;
        vec4 mv = modelViewMatrix * vec4(p, 1.);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = min(aSize * 340. / -mv.z, 26.) * uPix;
        vG = aGlyph; vDepth = -mv.z; vHot = clamp(exp(-d * .16) * 1.2 + max(rip, 0.) * .35, 0., 1.);
      }`,
    fragmentShader: `
      uniform sampler2D uAtlas; uniform vec3 uA; uniform vec3 uB; uniform float uDim;
      varying float vG; varying float vHot; varying float vDepth;
      void main() {
        vec2 pc = gl_PointCoord;
        vec2 cell = vec2(mod(vG, 8.), floor(vG / 8.));
        vec2 uv = vec2((cell.x + pc.x) / 8., 1. - (cell.y + pc.y) / 8.);
        float a = texture2D(uAtlas, uv).a;
        float fog = smoothstep(60., 6., vDepth) * smoothstep(1., 4., vDepth);
        vec3 col = mix(uB, uA, vHot);
        float alpha = a * fog * (.42 + .58 * vHot) * uDim;
        if (alpha < .015) discard;
        gl_FragColor = vec4(col, alpha);
      }`,
  });
  const pts = new THREE.Points(geo, mat); scene.add(pts);
  const base = { y: 4.6, z: 15, look: -9 };
  const cam = { ...base };
  const resize = () => { const w = canvas.clientWidth, h = canvas.clientHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); };
  resize(); addEventListener('resize', resize);
  // the pointer stirs the sea where it points
  const ray = new THREE.Raycaster(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hit = new THREE.Vector3(), target = new THREE.Vector2(0, -6), ndc = new THREE.Vector2();
  addEventListener('pointermove', (e) => { ndc.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1); ray.setFromCamera(ndc, camera); if (ray.ray.intersectPlane(plane, hit)) target.set(hit.x, hit.z); }, { passive: true });
  new MutationObserver(() => { const c = getComputedStyle(root); uniforms.uA.value.set(c.getPropertyValue('--accent').trim()); uniforms.uB.value.set(c.getPropertyValue('--muted').trim()); const light = root.dataset.theme === 'light'; mat.blending = light ? THREE.NormalBlending : THREE.AdditiveBlending; uniforms.uDim.value = light ? 0.55 : 1; mat.needsUpdate = true; if (still) draw(); }).observe(root, { attributes: true, attributeFilter: ['data-theme'] });
  let visible = true, running = false, t0 = performance.now();
  const draw = () => { camera.position.set(Math.sin(uniforms.uTime.value * .05) * 1.2, cam.y, cam.z); camera.lookAt(0, 0, cam.look); renderer.render(scene, camera); };
  const frame = (now) => {
    if (!running) return;
    uniforms.uTime.value = (now - t0) / 1000;
    uniforms.uMouse.value.lerp(target, 0.06);
    draw(); requestAnimationFrame(frame);
  };
  const start = () => { if (!running && visible && !document.hidden && !still) { running = true; requestAnimationFrame(frame); } };
  const stop = () => { running = false; };
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; visible ? start() : stop(); }).observe(canvas);
  document.addEventListener('visibilitychange', () => (document.hidden ? stop() : start()));
  if (still) { uniforms.uTime.value = 4; draw(); }
  else {
    gsap.to(cam, { y: 2.5, z: 6, look: -30, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });
    gsap.fromTo(canvas, { autoAlpha: 0 }, { autoAlpha: 1, duration: 2, ease: 'power2.out' });
    start();
  }
  canvas.dataset.ready = 'true';
})();

// ---------- numbers ----------
const grid = $('[data-lessons]');
grid.innerHTML = Array.from({ length: 55 }, (_, i) => `<i data-c="${i < 24 ? 1 : i < 40 ? 2 : 3}"></i>`).join('');
if (!still) {
  new SplitText('#numbers-h', { type: 'words', wordsClass: 'w' });
  gsap.from('#numbers-h .w', { yPercent: 60, autoAlpha: 0, duration: 1, stagger: 0.06, ease: 'expo.out', scrollTrigger: { trigger: '#numbers', start: 'top 75%' } });
  for (const el of $$('[data-count]')) {
    const end = +el.dataset.count, o = { v: 0 };
    el.textContent = '0';
    gsap.to(o, { v: end, duration: 1.8, ease: 'expo.out', onUpdate: () => { el.textContent = Math.round(o.v); }, scrollTrigger: { trigger: el, start: 'top 85%' } });
  }
  gsap.from('[data-lessons] i', { x: () => gsap.utils.random(-260, 260), y: () => gsap.utils.random(-220, 120), rotate: () => gsap.utils.random(-90, 90), scale: 0, autoAlpha: 0, ease: 'none', stagger: { each: 0.012, from: 'random' }, scrollTrigger: { trigger: '.lessons', start: 'top 95%', end: 'top 45%', scrub: 0.8 } });
}

// ---------- courses: pinned horizontal track on wide screens ----------
const mm = gsap.matchMedia();
if (!still) {
  mm.add('(min-width: 1024px)', () => {
    const sec = $('#courses'), pin = $('[data-courses-pin]'), track = $('[data-courses-track]');
    sec.classList.add('is-pinned');
    const dist = () => track.scrollWidth - innerWidth;
    const tween = gsap.to(track, { x: () => -dist(), ease: 'none', scrollTrigger: { trigger: pin, start: 'top top', end: () => `+=${dist()}`, pin: true, scrub: 0.6, invalidateOnRefresh: true, anticipatePin: 1 } });
    gsap.fromTo('[data-courses-rail]', { scaleX: 0.02 }, { scaleX: 1, ease: 'none', scrollTrigger: { trigger: pin, start: 'top top', end: () => `+=${dist()}`, scrub: true, invalidateOnRefresh: true } });
    $$('.course', track).forEach((c) => gsap.from(c.querySelector('.win'), { y: 60, rotate: 3, ease: 'none', scrollTrigger: { trigger: c, containerAnimation: tween, start: 'left right', end: 'center center', scrub: true } }));
    return () => { sec.classList.remove('is-pinned'); };
  });
}

// ---------- statement: the lime ground opens and the words light up ----------
if (!still) {
  const st = new SplitText('[data-scrub-words]', { type: 'words', wordsClass: 'w' });
  gsap.fromTo('.statement', { clipPath: 'inset(8% 6% round 64px)', scale: 0.96 }, { clipPath: 'inset(0% 0% round 40px)', scale: 1, ease: 'none', scrollTrigger: { trigger: '.statement', start: 'top bottom', end: 'top 25%', scrub: true } });
  gsap.fromTo(st.words, { '--o': 0.5 }, { '--o': 1, stagger: 0.1, ease: 'none', scrollTrigger: { trigger: '.statement', start: 'top 70%', end: 'bottom 75%', scrub: true } });
  gsap.from('.three li', { y: 40, autoAlpha: 0, stagger: 0.1, duration: 0.9, ease: 'expo.out', scrollTrigger: { trigger: '.three', start: 'top 85%' } });
}

// ---------- the Lab story ----------
const storyWin = $('[data-story-win]');
const storyTl = fixTimeline(storyWin, { line: '[data-story-line]', out: '[data-story-out]', status: '[data-story-status]', tests: '[data-story-tests]', run: '[data-story-run]', chip: '[data-story-chip]', chipText: 'Not run yet', flip: { old: '[data-story-old]', next: '[data-story-new]' } });
const steps = $$('[data-step]');
if (still) { storyTl.progress(1); steps.forEach((s) => s.classList.add('is-on')); }
else {
  $('#lab').classList.add('is-story');
  const labels = ['s0', 's1', 's2', 's3'];
  const go = (i) => { steps.forEach((s, k) => s.classList.toggle('is-on', k <= i)); if (i === 0) { storyTl.reset(); } else storyTl.tweenTo(labels[i], { duration: 0.9, ease: 'power2.inOut' }); };
  steps.forEach((s, i) => ScrollTrigger.create({ trigger: s, start: 'top 60%', end: 'bottom 60%', onEnter: () => go(i), onEnterBack: () => go(i) }));
  gsap.from(storyWin, { y: 80, rotateY: -14, rotateX: 6, transformPerspective: 1400, autoAlpha: 0, duration: 1.2, ease: 'expo.out', scrollTrigger: { trigger: '#lab', start: 'top 70%' } });
}

// ---------- real Python in the page ----------
(() => {
  const box = $('[data-try]'), ta = $('[data-try-src]', box), hl = $('[data-try-hl]', box), out = $('[data-try-out]', box), status = $('[data-try-status]', box), run = $('[data-try-run]', box);
  const KW = new Set('False None True and as assert break class continue def del elif else except finally for from if import in is lambda not or pass raise return try while with yield'.split(' '));
  const BI = new Set('print range len input int str float list dict set tuple sum min max sorted enumerate zip'.split(' '));
  const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const paint = () => {
    hl.innerHTML = ta.value.replace(/(#[^\n]*)|(f?"(?:[^"\\\n]|\\.)*"?|f?'(?:[^'\\\n]|\\.)*'?)|(\b\d+\b)|([A-Za-z_]\w*)|([^\sA-Za-z0-9_])|(\s+)/g, (m, c, s, n, w, o) =>
      c ? `<span class="syn-c">${esc(m)}</span>` : s ? `<span class="syn-s">${esc(m)}</span>` : n ? `<span class="syn-n">${m}</span>` : w ? (KW.has(w) ? `<span class="syn-k">${w}</span>` : BI.has(w) ? `<span class="syn-b">${w}</span>` : w) : o ? `<span class="syn-o">${esc(m)}</span>` : m) + '\n';
  };
  ta.addEventListener('input', paint); paint();
  ta.addEventListener('scroll', () => { hl.parentElement.scrollTop = ta.scrollTop; hl.parentElement.scrollLeft = ta.scrollLeft; });
  ta.addEventListener('keydown', (e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); go(); } else if (e.key === 'Tab' && !e.shiftKey) { e.preventDefault(); document.execCommand('insertText', false, '    '); } else if (e.key === 'Escape') { run.focus(); } });
  let busy = false;
  const go = () => {
    if (busy) return; busy = true; run.disabled = true;
    out.textContent = ''; status.textContent = 'Starting Python. The first run downloads it once.';
    const w = new Worker(new URL('py-worker.js', import.meta.url), { type: 'module' });
    let any = false;
    const done = (msg) => { clearTimeout(dog); w.terminate(); busy = false; run.disabled = false; status.textContent = msg; };
    const dog = setTimeout(() => done('Stopped: the program ran longer than the limit.'), 45000);
    w.onmessage = (e) => {
      const m = e.data;
      if (m.type === 'ready') status.textContent = 'Running.';
      if (m.type === 'load-error') done('Python could not load. This page needs a network connection to fetch it.');
      if (m.type === 'out') { any = true; const s = document.createElement('span'); s.className = 'line' + (m.stream === 'err' ? ' err' : ''); s.textContent = m.text; out.append(s); if (!still) gsap.from(s, { autoAlpha: 0, x: -8, duration: 0.35, ease: 'power2.out' }); }
      if (m.type === 'done') { if (!m.ok) { const s = document.createElement('span'); s.className = 'line err'; s.textContent = m.error; out.append(s); } if (!any && m.ok) out.textContent = 'The program printed nothing.'; done(m.ok ? `Finished in ${m.ms} ms.` : 'The program stopped with an error.'); }
    };
    w.postMessage({ code: ta.value });
  };
  run.addEventListener('click', go);
})();

// ---------- the order-the-lines question ----------
(() => {
  const list = $('[data-qlines]'), res = $('[data-qres]');
  const order = () => $$('.qline', list).map((l) => l.dataset.id).join('');
  const say = (t, cls) => { res.textContent = t; res.className = 'qcard__res ' + (cls || ''); };
  const move = (li, dir) => {
    const state = Flip.getState($$('.qline', list));
    if (dir < 0 && li.previousElementSibling) list.insertBefore(li, li.previousElementSibling);
    else if (dir > 0 && li.nextElementSibling) list.insertBefore(li.nextElementSibling, li);
    else return;
    $$('.qline', list).forEach((l) => l.classList.remove('is-right', 'is-wrong'));
    if (!still) Flip.from(state, { duration: 0.45, ease: 'power3.out' });
    const idx = $$('.qline', list).indexOf(li) + 1;
    say(`Moved to position ${idx} of 4.`);
  };
  list.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; const li = b.closest('.qline'); move(li, b.hasAttribute('data-up') ? -1 : 1); b.focus(); });
  list.addEventListener('keydown', (e) => { const li = e.target.closest('.qline'); if (!li || e.target !== li) return; if (e.key === 'ArrowUp') { e.preventDefault(); move(li, -1); li.focus(); } if (e.key === 'ArrowDown') { e.preventDefault(); move(li, 1); li.focus(); } });
  // pointer drag with the other lines making room
  let drag = null;
  list.addEventListener('pointerdown', (e) => {
    const li = e.target.closest('.qline'); if (!li || e.target.closest('button')) return;
    li.setPointerCapture(e.pointerId); drag = { li, y0: e.clientY }; li.classList.add('is-drag');
  });
  list.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const dy = e.clientY - drag.y0; drag.li.style.transform = `translateY(${dy}px) scale(1.02)`;
    const sib = dy < 0 ? drag.li.previousElementSibling : drag.li.nextElementSibling;
    if (sib && Math.abs(dy) > sib.offsetHeight * 0.6) { const before = drag.li.getBoundingClientRect().top; move(drag.li, dy < 0 ? -1 : 1); drag.y0 += drag.li.getBoundingClientRect().top - before; drag.li.style.transform = `translateY(${e.clientY - drag.y0}px) scale(1.02)`; }
  });
  const end = () => { if (!drag) return; const li = drag.li; drag = null; li.classList.remove('is-drag'); if (still) li.style.transform = ''; else gsap.to(li, { y: 0, clearProps: 'transform', duration: 0.35, ease: 'power3.out' }); li.style.transform = ''; };
  list.addEventListener('pointerup', end); list.addEventListener('pointercancel', end);
  $('[data-check]').addEventListener('click', () => {
    const ok = order() === 'abcd';
    $$('.qline', list).forEach((l, i) => { l.classList.toggle('is-right', ok); l.classList.toggle('is-wrong', !ok && l.dataset.id !== 'abcd'[i]); });
    if (ok) { say('Correct: it prints 6. In a real quiz the server marks this answer.', 'is-ok'); if (!still) gsap.fromTo('.qline', { scale: 1 }, { scale: 1.03, yoyo: true, repeat: 1, duration: 0.18, stagger: 0.06, ease: 'power2.out' }); }
    else { say('Not yet: the lines outlined in red are in the wrong place.', 'is-no'); if (!still) gsap.fromTo(list, { x: 0 }, { x: 8, duration: 0.07, repeat: 5, yoyo: true, clearProps: 'x' }); }
  });
  $('[data-shuffle]').addEventListener('click', () => {
    const state = Flip.getState($$('.qline', list));
    const items = $$('.qline', list); do { items.sort(() => Math.random() - 0.5); } while (items.map((l) => l.dataset.id).join('') === 'abcd');
    items.forEach((l) => { l.classList.remove('is-right', 'is-wrong'); list.append(l); });
    if (!still) Flip.from(state, { duration: 0.6, ease: 'power3.inOut', stagger: 0.03 });
    say('Shuffled. Put the lines back in order.');
  });
})();

// ---------- the season board ----------
(() => {
  const rows = $('[data-rows]'), me = $('[data-me]'), xpEl = $('[data-me-xp]'), level = $('[data-level]'), levelText = $('[data-level-text]'), msg = $('[data-board-msg]'), pass = $('[data-pass]');
  const fmt = (v) => Math.round(v).toLocaleString('en-US');
  const renumber = () => $$('.row', rows).forEach((r, i) => { r.querySelector('i').textContent = i + 1; });
  const sortRows = () => { const state = Flip.getState($$('.row', rows)); $$('.row', rows).sort((a, b) => b.dataset.xp - a.dataset.xp).forEach((r) => rows.append(r)); renumber(); if (!still) Flip.from(state, { duration: 0.9, ease: 'power3.inOut', zIndex: 2 }); };
  pass.addEventListener('click', () => {
    pass.disabled = true;
    const from = +me.dataset.xp, to = from + 120, o = { v: from };
    me.dataset.xp = to;
    const finish = () => { xpEl.textContent = fmt(to); sortRows(); const place = $$('.row', rows).indexOf(me) + 1; msg.textContent = `Plus 120 XP. You moved up to place ${place} this season.`; };
    if (still) { finish(); level.style.width = '74%'; levelText.textContent = '740 / 1,000'; return; }
    gsap.to(o, { v: to, duration: 1.2, ease: 'power2.out', onUpdate: () => { xpEl.textContent = fmt(o.v); }, onComplete: finish });
    gsap.to(level, { width: '74%', duration: 1.2, ease: 'power2.out' });
    gsap.to({ v: 620 }, { v: 740, duration: 1.2, ease: 'power2.out', onUpdate() { levelText.textContent = `${Math.round(this.targets()[0].v)} / 1,000`; } });
  });
  $('[data-reset-board]').addEventListener('click', () => { me.dataset.xp = 1875; xpEl.textContent = '1,875'; level.style.width = '62%'; levelText.textContent = '620 / 1,000'; sortRows(); msg.textContent = 'Board reset.'; pass.disabled = false; });
  // the certificate tilts toward the pointer and draws its seal when it comes into view
  const cert = $('[data-tilt]');
  new IntersectionObserver(([e]) => { if (e.isIntersecting) cert.classList.add('is-sealed'); }, { threshold: 0.5 }).observe(cert);
  if (fine && !still) {
    const rx = gsap.quickTo(cert, 'rotationX', { duration: 0.6, ease: 'power3' }), ry = gsap.quickTo(cert, 'rotationY', { duration: 0.6, ease: 'power3' });
    gsap.set(cert, { transformPerspective: 900 });
    cert.addEventListener('pointermove', (e) => { const r = cert.getBoundingClientRect(); ry(((e.clientX - r.left) / r.width - 0.5) * 12); rx(-((e.clientY - r.top) / r.height - 0.5) * 12); });
    cert.addEventListener('pointerleave', () => { rx(0); ry(0); });
  }
  if (!still) gsap.from('.board .row', { x: 40, autoAlpha: 0, stagger: 0.07, duration: 0.8, ease: 'expo.out', scrollTrigger: { trigger: '.board', start: 'top 80%' } });
})();

// ---------- close: the words fill with lime as you arrive ----------
if (!still) {
  gsap.fromTo('[data-fill]', { '--fill': '0%' }, { '--fill': '100%', ease: 'none', scrollTrigger: { trigger: '.close', start: 'top 80%', end: 'top 20%', scrub: true } });
}

// headings in the plain sections rise once (never the body text: it is readable at once)
if (!still) {
  for (const h of $$('#courses-h, #lab-h, #try-h, #quiz-h, #season-h')) {
    const s = new SplitText(h, { type: 'words', wordsClass: 'w' });
    gsap.from(s.words, { yPercent: 80, autoAlpha: 0, duration: 1, stagger: 0.05, ease: 'expo.out', scrollTrigger: { trigger: h, start: 'top 85%' } });
  }
}
addEventListener('load', () => ScrollTrigger.refresh());
