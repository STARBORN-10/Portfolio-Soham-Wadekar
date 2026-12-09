/**
 * SOHAM WADEKAR — PORTFOLIO
 * FX toggle · intro · HUD · header · demo player with chapters ·
 * filters · case-study modals (deep-linkable) · Ctrl/Cmd+K palette.
 * The 3D cosmos lives in cosmos.js and talks to this file via window events
 * ('fx', 'signal', 'projectfilter') and window.openProjectModal.
 * Honors prefers-reduced-motion; keyboard and screen-reader friendly.
 */
document.addEventListener('DOMContentLoaded', () => {
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
  const body = document.body;
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
  const behavior = () => (reduceMotion.matches ? 'auto' : 'smooth');

  const root = document.documentElement;

  /* ---------- 1. SPACE EFFECTS toggle (remembered; off by default with reduced motion) ---------- */
  const FX_KEY = 'soham_portfolio_fx_v3';
  const fxToggle = $('#fxToggle');
  const storedFx = localStorage.getItem(FX_KEY);
  let fxOn = storedFx ? storedFx === 'on' : !reduceMotion.matches;
  function applyFx(announce) {
    root.classList.toggle('fx-off', !fxOn);
    fxToggle?.setAttribute('aria-pressed', String(fxOn));
    window.dispatchEvent(new CustomEvent('fx', { detail: { on: fxOn } }));
    if (announce) showToast(fxOn ? 'Space effects on' : 'Space effects off');
  }
  const toggleFx = () => { fxOn = !fxOn; localStorage.setItem(FX_KEY, fxOn ? 'on' : 'off'); applyFx(true); };
  window.__fxOn = () => fxOn;
  fxToggle?.addEventListener('click', toggleFx);
  applyFx(false);

  /* ---------- 1b. INTRO flicker (once per session), HUD clock, skyline, reticle ---------- */
  const intro = $('.intro');
  if (intro && (sessionStorage.getItem('soham_intro') || reduceMotion.matches)) intro.classList.add('skip');
  sessionStorage.setItem('soham_intro', '1');
  setTimeout(() => intro?.remove(), 2200);

  const clock = $('#hudClock');
  if (clock) {
    const f = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false, timeZone: 'Asia/Kolkata' });
    const tick = () => { clock.textContent = f.format(new Date()); };
    tick(); setInterval(() => { if (!document.hidden) tick(); }, 1000);
  }

  // reticle follows the pointer on fine pointers
  const reticle = $('#reticle');
  if (reticle && finePointer.matches) {
    let rx = 0, ry = 0, rq = false;
    document.addEventListener('pointermove', e => {
      rx = e.clientX; ry = e.clientY;
      reticle.classList.add('on');
      reticle.classList.toggle('hot', !!e.target.closest?.('a, button, .work-card, .g-label, input, textarea, .chapter'));
      if (!rq) { rq = true; requestAnimationFrame(() => { rq = false; reticle.style.transform = `translate(${rx}px, ${ry}px)`; }); }
    }, { passive: true });
    document.addEventListener('pointerleave', () => reticle.classList.remove('on'));
  }

  // "Light the signal": the beam flares, then the message form opens
  $('#signalBtn')?.addEventListener('click', () => {
    root.classList.add('signal-on');
    window.dispatchEvent(new CustomEvent('signal'));
    showToast('Signal lit. Transmission open.');
    setTimeout(() => openContactModal(), reduceMotion.matches ? 0 : 900);
    setTimeout(() => root.classList.remove('signal-on'), 2600);
  });

  /* ---------- 2. HEADER, MOBILE MENU, PROGRESS ---------- */
  const header = $('#siteHeader');
  const progress = $('#scrollProgress');
  let ticking = false;
  function onScroll() {
    header.classList.toggle('scrolled', window.scrollY > 8);
    const max = document.documentElement.scrollHeight - window.innerHeight;
    const pct = max > 0 ? Math.min(window.scrollY / max, 1) : 0;
    progress.style.transform = `scaleX(${pct})`;
    if (railFill) { railFill.style.transform = `scaleY(${pct})`; railPct.textContent = String(Math.round(pct * 100)).padStart(3, '0'); }
    ticking = false;
  }
  const railFill = $('#railFill'), railPct = $('#railPct'), railLabel = $('#railLabel');
  window.addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
  onScroll();

  const menuBtn = $('#menuBtn');
  const mobileMenu = $('#mobileMenu');
  function setMenu(open) {
    mobileMenu.classList.toggle('open', open);
    mobileMenu.setAttribute('aria-hidden', String(!open));
    menuBtn.setAttribute('aria-expanded', String(open));
    menuBtn.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    body.style.overflow = open ? 'hidden' : '';
  }
  menuBtn?.addEventListener('click', () => setMenu(!mobileMenu.classList.contains('open')));
  $$('a', mobileMenu).forEach(a => a.addEventListener('click', () => setMenu(false)));
  window.addEventListener('resize', () => { if (window.innerWidth > 980) setMenu(false); });

  /* ---------- 3. NAV SCROLL-SPY ---------- */
  const navLinks = $$('.nav-link');
  const spyMap = { certifications: 'honors' };
  const RAIL_NAMES = { top: 'Signal', autopilot: 'Case file', work: 'Star map', toolkit: 'Arsenal', experience: 'Record', honors: 'Trophies', certifications: 'Training', contact: 'Contact' };
  if ('IntersectionObserver' in window) {
    const spy = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        const id = spyMap[entry.target.id] || entry.target.id;
        if (railLabel) railLabel.textContent = RAIL_NAMES[entry.target.id] || 'Signal';
        navLinks.forEach(l => {
          const on = l.dataset.section === id;
          l.classList.toggle('active', on);
          on ? l.setAttribute('aria-current', 'true') : l.removeAttribute('aria-current');
        });
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    $$('main section[id]').forEach(s => spy.observe(s));
  }

  /* ---------- 4. HERO PARALLAX ---------- */
  // hero: the name and the portrait drift in opposite directions
  const heroEl = $('#top'), heroName = $('.hero-name'), heroImg = $('.portrait-img');
  if (heroEl && heroName && heroImg && finePointer.matches && !reduceMotion.matches) {
    heroEl.addEventListener('pointermove', e => {
      const r = heroEl.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
      heroName.style.transform = `translate(${x * -26}px, ${y * -12}px)`;
      heroImg.style.transform = `translate(${x * 16}px, ${y * 7}px)`;
    }, { passive: true });
    heroEl.addEventListener('pointerleave', () => { heroName.style.transform = ''; heroImg.style.transform = ''; });
  }

  /* ---------- 5. REVEAL ON SCROLL + COUNTERS ---------- */
  if ('IntersectionObserver' in window && !reduceMotion.matches) {
    const items = $$('.section-head, .reveal');
    items.forEach(el => el.classList.add('reveal'));
    const io = new IntersectionObserver(entries => {
      let i = 0;
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        entry.target.style.setProperty('--d', `${Math.min(i++, 6) * 70}ms`);
        entry.target.classList.add('in-view');
        io.unobserve(entry.target);
      });
    }, { threshold: 0.08, rootMargin: '0px 0px -40px 0px' });
    items.forEach(el => io.observe(el));
    window.addEventListener('beforeprint', () => items.forEach(el => el.classList.add('in-view')));
  }

  /* ---------- 5b. AUTOPILOT FLOW: spine fills as you scroll, stations light up ---------- */
  const flow = $('#pipeline');
  if (flow) {
    const stations = $$('.st', flow);
    const update = () => {
      const r = flow.getBoundingClientRect(), mid = innerHeight * 0.62;
      flow.style.setProperty('--p', `${Math.max(0, Math.min(r.height, mid - r.top))}px`);
      stations.forEach(s => { const n = $('.st-node', s).getBoundingClientRect(); if (n.top + n.height / 2 < innerHeight * 0.78) s.classList.add('on'); });
    };
    if (reduceMotion.matches) { stations.forEach(s => s.classList.add('on')); flow.style.setProperty('--p', '100%'); }
    else { let t = false; addEventListener('scroll', () => { if (!t) { t = true; requestAnimationFrame(() => { t = false; update(); }); } }, { passive: true }); addEventListener('resize', update); update(); }
    addEventListener('beforeprint', () => { stations.forEach(s => s.classList.add('on')); flow.style.setProperty('--p', '100%'); });
  }

  function countUp(el) {
    const target = parseFloat(el.dataset.count), dec = parseInt(el.dataset.decimals || '0', 10), suf = el.dataset.suffix || '';
    const fmt = v => (dec ? v.toFixed(dec) : Math.floor(v)) + suf;
    if (reduceMotion.matches) { el.textContent = fmt(target); return; }
    let t0 = null;
    const step = ts => {
      t0 ??= ts;
      const p = Math.min((ts - t0) / 1400, 1);
      el.textContent = fmt(target * (1 - Math.pow(1 - p, 3)));
      p < 1 ? requestAnimationFrame(step) : (el.textContent = fmt(target));
    };
    requestAnimationFrame(step);
  }
  if ('IntersectionObserver' in window) {
    const cio = new IntersectionObserver((entries, o) => entries.forEach(en => { if (en.isIntersecting) { countUp(en.target); o.unobserve(en.target); } }), { threshold: 0.6 });
    $$('.count').forEach(c => cio.observe(c));
  }

  /* ---------- 6. HERO "LIVE RUN" STATUS (numbers are from the demo run) ---------- */
  const liveStatus = $('#liveStatus'), liveBar = $('#liveBar');
  const liveSteps = [
    ['Fetching 6 sources in parallel…', 18],
    ['302 listings fetched → 196 unique', 42],
    ['Hard filters, then an explainable score', 66],
    ['Cover letter drafted from résumé facts', 84],
    ['Awaiting your approval ✓', 100]
  ];
  if (liveStatus && liveBar) {
    let li = reduceMotion.matches ? liveSteps.length - 1 : 0;
    const paintLive = () => { liveStatus.textContent = liveSteps[li][0]; liveBar.style.width = `${liveSteps[li][1]}%`; };
    paintLive();
    if (!reduceMotion.matches) setInterval(() => { if (!document.hidden) { li = (li + 1) % liveSteps.length; paintLive(); } }, 2600);
  }

  /* ---------- 7. DEMO VIDEO PLAYER + CHAPTERS ---------- */
  const player = $('#player'), video = $('#demoVideo'), cta = $('#playerCta');
  const pbPlay = $('#pbPlay'), pbMute = $('#pbMute'), pbFull = $('#pbFull');
  const pbRange = $('#pbRange'), pbFill = $('#pbFill'), pbTime = $('#pbTime'), pbTicks = $('#pbTicks');
  const chapterList = $('#chapters');
  const chapters = $$('.chapter').map(el => ({ t: parseFloat(el.dataset.t), el }));
  let duration = 160.6, activeChapter = -1;
  const fmt = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

  function buildTicks() {
    pbTicks.replaceChildren();
    chapters.slice(1).forEach(c => { const i = document.createElement('i'); i.style.left = `${(c.t / duration) * 100}%`; pbTicks.appendChild(i); });
  }
  function setActiveChapter(idx) {
    if (idx === activeChapter) return;
    activeChapter = idx;
    chapters.forEach((c, i) => { c.el.classList.toggle('active', i === idx); i === idx ? c.el.setAttribute('aria-current', 'true') : c.el.removeAttribute('aria-current'); });
    const el = chapters[idx]?.el;
    if (el && chapterList) {
      const r = el.getBoundingClientRect(), c = chapterList.getBoundingClientRect();
      chapterList.scrollTo({ top: chapterList.scrollTop + (r.top - c.top) - 8, left: chapterList.scrollLeft + (r.left - c.left) - 8, behavior: behavior() });
    }
  }
  function paintPlayer() {
    const t = video.currentTime || 0;
    pbRange.value = String(Math.round((t / duration) * 1000));
    pbFill.style.transform = `scaleX(${Math.min(t / duration, 1)})`;
    pbTime.textContent = `${fmt(t)} / ${fmt(duration)}`;
    let idx = 0;
    chapters.forEach((c, i) => { if (t >= c.t - 0.2) idx = i; });
    setActiveChapter(idx);
  }
  function playAt(t) {
    player.classList.add('started');
    const go = () => { if (typeof t === 'number') video.currentTime = t; video.play().catch(() => {}); };
    if (video.readyState >= 1) go();
    else { video.addEventListener('loadedmetadata', go, { once: true }); video.preload = 'auto'; video.load(); }
  }
  const togglePlay = () => (video.paused ? playAt() : video.pause());

  if (video && player) {
    buildTicks();
    video.addEventListener('loadedmetadata', () => { duration = video.duration || duration; buildTicks(); paintPlayer(); });
    video.addEventListener('timeupdate', paintPlayer);
    video.addEventListener('play', () => { player.classList.add('started', 'playing'); pbPlay.setAttribute('aria-label', 'Pause'); });
    video.addEventListener('pause', () => { player.classList.remove('playing'); pbPlay.setAttribute('aria-label', 'Play'); });
    video.addEventListener('ended', () => player.classList.remove('playing'));
    cta.addEventListener('click', () => playAt());
    pbPlay.addEventListener('click', togglePlay);
    video.addEventListener('click', togglePlay);
    pbRange.addEventListener('input', () => { video.currentTime = (pbRange.value / 1000) * duration; paintPlayer(); });
    pbMute.addEventListener('click', () => { video.muted = !video.muted; player.classList.toggle('muted', video.muted); pbMute.setAttribute('aria-label', video.muted ? 'Unmute' : 'Mute'); });
    pbFull.addEventListener('click', () => {
      if (document.fullscreenElement) document.exitFullscreen();
      else (player.requestFullscreen || player.webkitRequestFullscreen)?.call(player);
    });
    chapters.forEach(c => c.el.addEventListener('click', () => {
      if (!player.classList.contains('started')) player.scrollIntoView({ block: 'center', behavior: behavior() });
      playAt(c.t);
    }));
    paintPlayer();
  }
  // Mini player: once the demo has started, it follows you down the page.
  const slot = $('.player-slot');
  if (slot && player && video && 'IntersectionObserver' in window) {
    let dismissed = false;
    new IntersectionObserver(([en]) => {
      const away = !en.isIntersecting;
      if (!away) dismissed = false;
      player.classList.toggle('mini', away && player.classList.contains('started') && !video.ended && !dismissed);
    }, { threshold: 0.15 }).observe(slot);
    $('#miniExpand')?.addEventListener('click', () => slot.scrollIntoView({ block: 'center', behavior: behavior() }));
    $('#miniClose')?.addEventListener('click', () => { video.pause(); dismissed = true; player.classList.remove('mini'); });
  }
  window.watchDemo = () => {
    closeProjectModal();
    player?.scrollIntoView({ block: 'center', behavior: behavior() });
    playAt(0);
  };
  $('#heroPlay')?.addEventListener('click', window.watchDemo);

  /* ---------- 8. FILTERS (projects + honors) ---------- */
  const timers = new WeakMap();
  function setShown(el, show) {
    clearTimeout(timers.get(el));
    if (show) {
      el.hidden = false;
      requestAnimationFrame(() => el.classList.remove('out'));
    } else {
      el.classList.add('out');
      timers.set(el, setTimeout(() => { el.hidden = true; }, reduceMotion.matches ? 0 : 240));
    }
  }
  function bindFilter(group, attr, items, itemAttr) {
    const buttons = $$('.filter', group);
    buttons.forEach(btn => btn.addEventListener('click', () => {
      buttons.forEach(b => { b.classList.toggle('active', b === btn); b.setAttribute('aria-pressed', String(b === btn)); });
      const v = btn.getAttribute(attr);
      items.forEach(it => setShown(it, v === 'all' || it.getAttribute(itemAttr) === v));
      if (attr === 'data-filter') window.dispatchEvent(new CustomEvent('projectfilter', { detail: { filter: v } }));
    }));
  }
  bindFilter($('#projectFilters'), 'data-filter', $$('.work-card'), 'data-category');
  bindFilter($('#awardFilters'), 'data-award-filter', $$('.l-row'), 'data-year');

  /* ---------- 9. DIALOGS: focus trap, Esc, focus restore ---------- */
  const returnFocus = new WeakMap();
  const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';
  function openDialog(el, focusTarget) {
    if (!el) return;
    returnFocus.set(el, document.activeElement);
    el.classList.add('open');
    el.setAttribute('aria-hidden', 'false');
    body.style.overflow = 'hidden';
    (focusTarget || $(FOCUSABLE, el) || el).focus({ preventScroll: true });  // focus() forces style recalc, so no rAF needed
  }
  function closeDialog(el) {
    if (!el || !el.classList.contains('open')) return;
    el.classList.remove('open');
    el.setAttribute('aria-hidden', 'true');
    if (!$('.overlay.open') && !mobileMenu.classList.contains('open')) body.style.overflow = '';
    const back = returnFocus.get(el);
    if (back && typeof back.focus === 'function') back.focus({ preventScroll: true });
  }
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && mobileMenu.classList.contains('open')) { setMenu(false); return; }
    const dlg = $('.overlay.open');
    if (!dlg) return;
    if (e.key === 'Escape') { e.preventDefault(); dlg.id === 'projectModal' ? closeProjectModal() : closeDialog(dlg); return; }
    if (e.key !== 'Tab') return;
    const items = $$(FOCUSABLE, dlg).filter(n => n.offsetParent !== null);
    if (!items.length) return;
    const first = items[0], last = items[items.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  });

  /* ---------- 9b. PHOTO BELT LIGHTBOX (the belt itself is drawn in cosmos.js) ---------- */
  const lightbox = $('#lightbox');
  const photos = $$('.belt-list button');
  let lbIndex = 0;
  function showPhoto(i) {
    lbIndex = (i + photos.length) % photos.length;
    const b = photos[lbIndex];
    $('#lightboxImg').src = b.dataset.lg;
    $('#lightboxImg').alt = `${b.dataset.cap} — ${b.dataset.sub}`;
    $('#lightboxTitle').textContent = b.dataset.cap;
    $('#lightboxSub').textContent = b.dataset.sub;
    $('#lightboxCount').textContent = `${lbIndex + 1} / ${photos.length}`;
  }
  const openPhoto = i => { showPhoto(i); openDialog(lightbox, $('#lightboxClose')); };
  window.openAchievement = n => { const i = photos.findIndex(b => +b.dataset.i === n); if (i >= 0) openPhoto(i); };
  photos.forEach((b, i) => b.addEventListener('click', () => openPhoto(i)));
  $('#lightboxClose')?.addEventListener('click', () => closeDialog(lightbox));
  $('#lightboxPrev')?.addEventListener('click', () => showPhoto(lbIndex - 1));
  $('#lightboxNext')?.addEventListener('click', () => showPhoto(lbIndex + 1));
  lightbox?.addEventListener('click', e => { if (e.target === lightbox) closeDialog(lightbox); });
  document.addEventListener('keydown', e => {
    if (!lightbox?.classList.contains('open')) return;
    if (e.key === 'ArrowLeft') showPhoto(lbIndex - 1);
    else if (e.key === 'ArrowRight') showPhoto(lbIndex + 1);
  });

  /* ---------- 10. CASE STUDIES (deep link: #project-<id>) ---------- */
  const projectDatabase = {
    autopilot: {
      num: "01",
      name: "Job Application Autopilot",
      subtitle: "From a Make.com prototype to a full-stack job-search agent",
      award: "⭐ Flagship project · 2:40 narrated demo",
      overview: "Placement-season job hunting is mostly copy work: searching the same portals every morning, reading long descriptions only to find “5+ years required”, and rewriting the same cover letter. Version 1 was a Make.com workflow (job portals → Gemini scoring and cover letter → Google Sheets, with Telegram alerts and a FastAPI + SQLite + React tracking dashboard). It worked, until one run burned 36 operations and 171 credits, runs started failing, and the AI scored almost every job between 8.5 and 9. Version 2 was rebuilt with a teammate on our own Python + FastAPI backend, with a score you can actually explain.",
      stack: ["Python", "FastAPI", "SQLAlchemy", "React", "Vite", "SQLite", "Google Gemini", "Groq", "OpenRouter", "Telegram Bot API", "REST", "Webhooks", "Make.com (v1)"],
      features: [
        "Six sources fetched in parallel (JSearch, Adzuna, Jooble, company career boards, Amazon Jobs India, Internshala) with duplicates merged: in the demo run 302 listings became 196 unique jobs in about two minutes, using zero workflow credits.",
        "Hard filters run before any AI is used, followed by a keyword pre-score. The AI then only extracts facts from the top postings.",
        "Explainable score computed in code with visible weights: skills 40%, role fit 20%, experience 15%, location and job type 15%, freshness 10%. Approve and skip decisions tune the weights over time.",
        "Cover letters are written only from facts in the résumé. Below a score of 9 the résumé is reworded too, without inventing a single skill.",
        "Human in the loop: dry-run first, and nothing is applied without approval, from the dashboard or a Telegram bot (Approve · Skip · Cover letter).",
        "Tracker and analytics from To Apply to Offer. Gemini prompts drive scoring and letters, with fallback across Groq and OpenRouter. v1 was scaled to v2 through GitHub pull requests, with 1000+ automated tests behind it."
      ],
      github: "https://github.com/STARBORN-10/Job-Application-Autopilot"
    },
    medisense: {
      num: "02",
      name: "MediSense",
      subtitle: "AI Medical Report Analyzer & Clinical OCR Pipeline",
      award: "🥈 2nd Prize Award — ICAHTE-2026 International Conference",
      overview: "MediSense is an end-to-end intelligent healthcare data pipeline designed to democratize medical report interpretation for patients while relieving clinician workloads. It parses unstructured, high-variance scanned PDF/image clinical reports, cleans and aligns diagnostic values, and generates clear, jargon-free health summaries with localized guidance.",
      stack: ["React.js", "FastAPI (Python)", "EasyOCR", "OpenCV", "Ollama", "LLaMA 3", "NLP Tokenization", "REST APIs"],
      features: [
        "Robust document pre-processing using OpenCV (binarization, skew correction, noise elimination) to handle uneven lighting and smartphone captures.",
        "Precision OCR extraction of vital blood panels, lipid profiles, and metabolic assays with tabular structure preservation.",
        "Local private LLM inference via Ollama running LLaMA 3, safeguarding patient clinical data with zero third-party cloud leakage.",
        "Interactive React frontend with visual danger/normal metric range gauges and downloadable patient-friendly health briefs.",
        "Peer-reviewed academic methodology honored with the 2nd Prize at the ICAHTE-2026 International Conference."
      ],
      github: "https://github.com/STARBORN-10/medical_report_analyzer"
    },
    invoice: {
      num: "03",
      name: "Invoice Intelligence System",
      subtitle: "SQL-Backed ETL Pipeline & Statistical Anomaly Detection",
      award: "Enterprise Grade Solution",
      overview: "An automated invoice auditing and freight cost estimation pipeline developed to eliminate financial leakages and streamline vendor settlements. Built with an automated Python/SQL ETL foundation, the system flags suspicious billing discrepancies and predicts fair shipping freight expenditures.",
      stack: ["Python", "SQL / SQLite", "Scikit-learn", "Streamlit", "Pandas", "NumPy", "Feature Engineering"],
      features: [
        "Modular SQL-backed ETL architecture automating ingestion, validation, duplicate detection, and relational schema mapping.",
        "Statistical anomaly detection flagging irregular unit charges, phantom fees, and statistical outliers before accounting sign-off.",
        "Machine learning regression model trained on historical logistics data predicting freight expenditures with >92% accuracy.",
        "Interactive executive Streamlit dashboard with risk heatmaps, vendor dispute queues, and audit trail exports."
      ],
      github: "https://github.com/STARBORN-10/-Invoice-Intelligence-System"
    },
    techplusai: {
      num: "04",
      name: "TechPlus AI",
      subtitle: "Autonomous News Aggregation & LLM Synthesis Engine",
      award: "Autonomous AI Automation Pipeline",
      overview: "A continuous, zero-maintenance content workflow orchestrated using n8n and Make.com. The automation polls multi-source technical RSS feeds, applies deduplication logic, extracts core tech breakthroughs, generates structured editorial summaries using Groq API (LLaMA 3), and logs publication-ready briefings.",
      stack: ["n8n", "Make.com", "Groq API", "LLaMA 3", "Google Sheets API", "RSS Feeds", "Webhooks", "JSON"],
      features: [
        "Multi-branch event-driven workflow operating 24/7 on scheduled cron triggers with automatic failover.",
        "Contextual prompt engineering filtering clickbait and producing high-density bullet summaries for technical readers.",
        "Automated delivery pipeline writing structured schemas (Date, Topic, Score, Summary, Source URL) into Google Sheets and webhook endpoints.",
        "Significantly reduces manual tech news research time by over 90%."
      ],
      github: "https://github.com/STARBORN-10/TechPlusAI---Daily-Tech-News-Automation",
      secondaryGithub: { name: "TOI News Pipeline", url: "https://github.com/STARBORN-10/TOI-News-Automation" }
    },
    retail: {
      num: "05",
      name: "Retail Sales & Inventory Pipeline",
      subtitle: "100,000+ Multi-Category Transaction Analytics Engine",
      award: "Production Project @ Renu Sharma Foundation",
      overview: "A comprehensive data analysis and business intelligence initiative analyzing 100,000+ retail transactions across 8 product categories. Surfaced $39.3M+ in gross revenue and a 19.34% average margin through multi-tier SQL scripts and executive KPI dashboards.",
      stack: ["SQL (CTEs & Window Functions)", "Python (Pandas & NumPy)", "Power BI", "Excel", "Data Modeling"],
      features: [
        "Audited and cleaned dirty real-world datasets, reconciling null attributes, customer duplicates, and currency inconsistencies.",
        "Wrote complex SQL queries evaluating customer lifetime value (LTV), cohort retention, and peak hourly order distributions.",
        "Engineered executive KPI dashboards visualizing regional profit margins, category velocities, and sales rep performance.",
        "Conducted deep telecom customer churn analysis isolating critical behavioral risk factors."
      ],
      github: "https://github.com/yogeshsince2023/UrbanNest-Lifestyle-Store"
    },
    loandefault: {
      num: "06",
      name: "Loan Default Risk Predictor",
      subtitle: "Credit Risk Classification & Supervised ML Pipeline",
      award: "Machine Learning Pipeline",
      overview: "A production-oriented credit risk assessment framework designed to predict loan default probabilities for prospective borrowers. Incorporates complete end-to-end data preparation, outlier treatment, class imbalance mitigation, and model benchmarking.",
      stack: ["Python", "Scikit-learn", "Pandas", "NumPy", "Matplotlib", "Seaborn", "Cross-Validation"],
      features: [
        "Comprehensive Exploratory Data Analysis (EDA) evaluating correlation matrices, debt-to-income distributions, and delinquency history.",
        "Addressed high credit class skewness through SMOTE / stratified rebalancing techniques.",
        "Trained and evaluated Logistic Regression, Random Forest, and Gradient Boosting classifiers, achieving an 89.4% ROC-AUC.",
        "Implemented feature importance extraction explaining top predictive risk drivers to ensure financial transparency."
      ],
      github: "https://github.com/STARBORN-10/Loan-Default-Risk-Predictor"
    },
    thirstcheck: {
      num: "07",
      name: "ThirstCheck Pro",
      subtitle: "IoT Real-Time Hydration Telemetry & Web Dashboard",
      award: "IoT Engineering Project",
      overview: "A wearable embedded telemetry device that continuously measures dermal conductivity via Galvanic Skin Response (GSR) to monitor dehydration levels in active environments. Synchronizes sensor telemetry directly to Google Firebase Realtime Database for responsive browser monitoring.",
      stack: ["ESP32 / ESP8266", "GSR Sensor", "C++", "Firebase Realtime DB", "JavaScript", "HTML5 / CSS3"],
      features: [
        "Hardware circuit design interfacing analog skin conductance sensors with microcontrollers over WiFi.",
        "Low-latency telemetry streaming sensor packets directly into Firebase cloud collections.",
        "Responsive web dashboard presenting live hydration gauge visualizations and automated threshold warning alarms.",
        "Tested across various physical exercise conditions with high reliability."
      ],
      github: "https://github.com/STARBORN-10"
    },
    pizzahut: {
      num: "08",
      name: "Pizza Hut Sales Analytics",
      subtitle: "Relational SQL Data Modeling & Peak Order Profiling",
      award: "SQL Query Mastery",
      overview: "An in-depth enterprise database exploration analyzing pizza order distributions, inventory requirements, and customer purchasing patterns across high-volume sales datasets using MySQL.",
      stack: ["SQL", "MySQL Workbench", "CTEs", "Window Functions", "Aggregations", "Database Normalization"],
      features: [
        "Structured query architecture divided into Basic, Intermediate, and Advanced tiers demonstrating progressive optimization.",
        "Pinpointed top revenue-generating menu items, regional preference variances, and peak rush operating hours.",
        "Utilized cumulative percentage distributions and window ranking functions to assist inventory planning and margin optimization."
      ],
      github: "https://github.com/STARBORN-10/pizza-sales---sql"
    }
  };

  const projectModal = $('#projectModal');
  const projectModalBody = $('#projectModalBody');
  const GH_ICON = '<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true"><path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0 0 24 12c0-6.63-5.37-12-12-12z"/></svg>';

  window.openProjectModal = (projectId, { updateHash = true } = {}) => {
    const d = projectDatabase[projectId];
    if (!d || !projectModal) return;
    projectModal.setAttribute('aria-label', `${d.name} — case study`);
    const isAutopilot = projectId === 'autopilot';
    projectModalBody.innerHTML = `
      <div class="m-head"><span class="m-num">${d.num}</span><h3 class="m-title">${d.name}</h3></div>
      <p class="m-sub">${d.subtitle}</p>
      ${d.award ? `<span class="m-tag">${d.award}</span>` : ''}
      <p class="m-text">${d.overview}</p>
      <h4 class="m-h">Engineering highlights</h4>
      <ul class="m-list">${d.features.map(f => `<li>${f}</li>`).join('')}</ul>
      <h4 class="m-h">Technologies &amp; architecture</h4>
      <ul class="m-stack">${d.stack.map(s => `<li>${s}</li>`).join('')}</ul>
      <div class="m-actions">
        ${isAutopilot ? '<button class="btn btn-primary" type="button" onclick="watchDemo()">▶ Watch the demo</button>' : ''}
        <a class="btn ${isAutopilot ? 'btn-ghost' : 'btn-primary'}" href="${d.github}" target="_blank" rel="noopener noreferrer">${GH_ICON} View source on GitHub</a>
        ${d.secondaryGithub ? `<a class="btn btn-ghost" href="${d.secondaryGithub.url}" target="_blank" rel="noopener noreferrer">${d.secondaryGithub.name} ↗</a>` : ''}
        <button class="btn btn-ghost" type="button" onclick="closeProjectModal()">Close</button>
      </div>`;
    openDialog(projectModal, $('.modal', projectModal));
    $('.modal', projectModal).scrollTop = 0;
    if (updateHash) history.replaceState(null, '', `#project-${projectId}`);
  };
  window.closeProjectModal = () => {
    if (!projectModal?.classList.contains('open')) return;
    closeDialog(projectModal);
    if (location.hash.startsWith('#project-')) history.replaceState(null, '', location.pathname + location.search);
  };
  $('#modalCloseBtn')?.addEventListener('click', closeProjectModal);
  projectModal?.addEventListener('click', e => { if (e.target === projectModal) closeProjectModal(); });

  // Skill cards link to the project that proves them
  $$('.proof').forEach(b => b.addEventListener('click', () => openProjectModal(b.dataset.project)));

  // Whole work card is clickable (links and the button keep their own behavior)
  $$('.work-card').forEach(card => card.addEventListener('click', e => {
    if (e.target.closest('a, button')) return;
    openProjectModal(card.dataset.id);
  }));

  const openFromHash = () => {
    const m = location.hash.match(/^#project-(\w+)$/);
    if (m && projectDatabase[m[1]]) openProjectModal(m[1], { updateHash: false });
  };
  openFromHash();
  window.addEventListener('hashchange', openFromHash);

  /* ---------- 11. CONTACT, COPY, TOASTS ---------- */
  const contactModal = $('#contactModal');
  window.openContactModal = () => openDialog(contactModal, $('#senderName'));
  window.closeContactModal = () => closeDialog(contactModal);
  $('#contactModalCloseBtn')?.addEventListener('click', closeContactModal);
  contactModal?.addEventListener('click', e => { if (e.target === contactModal) closeContactModal(); });

  window.handleContactSubmit = event => {
    event.preventDefault();
    const f = event.target;
    const subject = encodeURIComponent(f.subject.value);
    const message = encodeURIComponent(`From: ${f.name.value} (${f.email.value})\n\n${f.message.value}`);
    window.location.href = `mailto:shwadekar10@gmail.com?subject=${subject}&body=${message}`;
    showToast('Opening your email client…');
    closeContactModal();
    f.reset();
  };
  window.copyContact = (text, ok) => {
    (navigator.clipboard?.writeText(text) || Promise.reject()).then(() => showToast(ok), () => showToast(`Copy failed. Select it manually: ${text}`));
  };

  function showToast(message) {
    const box = $('#toastContainer');
    if (!box) return;
    const toast = document.createElement('div');
    toast.className = 'toast-msg';
    toast.innerHTML = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true"><polyline points="20 6 9 17 4 12"></polyline></svg><span></span>';
    toast.lastChild.textContent = message;
    box.appendChild(toast);
    setTimeout(() => { toast.style.animation = 'toastOut 0.3s forwards'; setTimeout(() => toast.remove(), 300); }, 3000);
  }

  /* ---------- 12. QUICK-JUMP PALETTE (Ctrl/Cmd+K or "/") ---------- */
  const palette = $('#palette'), paletteInput = $('#paletteInput'), paletteList = $('#paletteList');
  const RESUME = 'https://drive.google.com/file/d/1HkItkV9fam0VU-RiAfXGUH90CFWFBnGW/view?usp=drive_link';
  const go = id => () => $(`#${id}`)?.scrollIntoView({ behavior: behavior() });
  const paletteItems = [
    { group: 'Go to', label: 'Home', run: go('top') },
    { group: 'Go to', label: 'Autopilot demo & case study', run: go('autopilot') },
    { group: 'Go to', label: 'Selected work', run: go('work') },
    { group: 'Go to', label: 'Toolkit', run: go('toolkit') },
    { group: 'Go to', label: 'Experience & education', run: go('experience') },
    { group: 'Go to', label: 'Honors', run: go('honors') },
    { group: 'Go to', label: 'Certifications', run: go('certifications') },
    { group: 'Go to', label: 'Contact', run: go('contact') },
    { group: 'Action', label: 'Watch the Autopilot demo', hint: '2:40', run: () => watchDemo() },
    ...Object.entries(projectDatabase).map(([id, p]) => ({ group: 'Project', label: p.name, hint: p.subtitle, run: () => openProjectModal(id) })),
    { group: 'Action', label: 'Open résumé', hint: 'Google Drive', run: () => window.open(RESUME, '_blank', 'noopener') },
    { group: 'Action', label: 'Copy email address', hint: 'shwadekar10@gmail.com', run: () => copyContact('shwadekar10@gmail.com', 'Email address copied!') },
    { group: 'Action', label: 'Send a message', run: () => openContactModal() },
    { group: 'Action', label: 'Toggle space effects', hint: 'stars · planets', run: toggleFx },
    { group: 'Action', label: 'Light the signal', run: () => { go('contact')(); setTimeout(() => $('#signalBtn')?.click(), reduceMotion.matches ? 0 : 700); } },
    { group: 'Link', label: 'GitHub profile', hint: 'STARBORN-10', run: () => window.open('https://github.com/STARBORN-10', '_blank', 'noopener') },
    { group: 'Link', label: 'LinkedIn profile', run: () => window.open('https://www.linkedin.com/in/soham-wadekar-76bb3a286', '_blank', 'noopener') }
  ];
  let visible = [], activeIdx = 0;

  function renderPalette(query = '') {
    const q = query.trim().toLowerCase();
    visible = paletteItems.filter(it => !q || `${it.group} ${it.label} ${it.hint || ''}`.toLowerCase().includes(q));
    activeIdx = 0;
    paletteList.replaceChildren();
    if (!visible.length) {
      const li = document.createElement('li');
      li.className = 'palette-empty';
      li.textContent = 'No matches. Try “demo”, “resume” or “signal”.';
      paletteList.appendChild(li);
      return;
    }
    visible.forEach((it, i) => {
      const li = document.createElement('li');
      li.className = 'palette-item' + (i === 0 ? ' active' : '');
      li.id = `palette-opt-${i}`;
      li.setAttribute('role', 'option');
      li.setAttribute('aria-selected', String(i === 0));
      const g = document.createElement('span'); g.className = 'palette-group'; g.textContent = it.group;
      const l = document.createElement('span'); l.className = 'palette-label'; l.textContent = it.label;
      li.append(g, l);
      if (it.hint) { const h = document.createElement('span'); h.className = 'palette-hint'; h.textContent = it.hint; li.appendChild(h); }
      li.addEventListener('mousemove', () => setActive(i));
      li.addEventListener('click', () => runItem(i));
      paletteList.appendChild(li);
    });
    paletteInput.setAttribute('aria-activedescendant', 'palette-opt-0');
  }
  function setActive(i) {
    $$('.palette-item', paletteList).forEach((el, n) => { el.classList.toggle('active', n === i); el.setAttribute('aria-selected', String(n === i)); });
    activeIdx = i;
    paletteInput.setAttribute('aria-activedescendant', `palette-opt-${i}`);
    $(`#palette-opt-${i}`)?.scrollIntoView({ block: 'nearest' });
  }
  function runItem(i) {
    const it = visible[i];
    if (!it) return;
    closeDialog(palette);
    setTimeout(it.run, 30);
  }
  function openPalette() {
    if (!palette || $('.overlay.open:not(#palette)')) return;
    paletteInput.value = '';
    renderPalette();
    openDialog(palette, paletteInput);
  }
  paletteInput?.addEventListener('input', () => renderPalette(paletteInput.value));
  paletteInput?.addEventListener('keydown', e => {
    if (!visible.length) return;
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive((activeIdx + 1) % visible.length); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((activeIdx - 1 + visible.length) % visible.length); }
    else if (e.key === 'Enter') { e.preventDefault(); runItem(activeIdx); }
  });
  palette?.addEventListener('click', e => { if (e.target === palette) closeDialog(palette); });
  $('#paletteTrigger')?.addEventListener('click', openPalette);
  document.addEventListener('keydown', e => {
    const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName || '');
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); openPalette(); }
    else if (e.key === '/' && !typing && !e.ctrlKey && !e.metaKey) { e.preventDefault(); openPalette(); }
  });
});

/* ---------- 3D SHW logo (contact): stacked SVG layers, tilts toward the pointer ---------- */
(() => {
  const box = document.querySelector('.shw3d'); if (!box) return;
  const body = box.querySelector('.shw-body'), tilt = box.querySelector('.shw-tilt');
  const DEPTH = 10;
  for (let i = 0; i < DEPTH; i++) {
    const color = i === DEPTH - 1 ? '#f4f7ff' : `hsl(199 90% ${18 + i * 3}%)`;
    body.insertAdjacentHTML('beforeend', `<svg class="shw-layer" viewBox="0 0 400 400" style="stroke:${color};transform:translateZ(${i * 3}px)"><use href="#shw-letters"/></svg>`);
  }
  const sec = box.closest('.contact'); let on = false, rq = false, px = 0, py = 0;
  new IntersectionObserver(([en]) => { on = en.isIntersecting; }).observe(sec);
  const apply = () => { rq = false; const r = box.getBoundingClientRect(); const x = Math.max(-1, Math.min(1, (px - r.left) / r.width - 0.5)), y = Math.max(-1, Math.min(1, (py - r.top) / r.height - 0.5)); tilt.style.transform = `rotateY(${x * 30}deg) rotateX(${-y * 30}deg)`; };
  addEventListener('pointermove', e => { if (!on || e.pointerType === 'touch') return; px = e.clientX; py = e.clientY; if (!rq) { rq = true; requestAnimationFrame(apply); } }, { passive: true });
})();
