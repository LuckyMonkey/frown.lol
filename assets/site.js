// frown.lol (from the fridge's Beyond page): starfield that drifts with the scroll, screenshots that slide in from their side, chapters that light up.
(() => {
  const root = document.querySelector('[data-fr]');
  const canvas = root?.querySelector('[data-fr-stars]');
  if (!root || !canvas) return;
  const ctx = canvas.getContext('2d', { alpha: true });
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const narrow = matchMedia('(max-width: 820px)');
  const chapters = [...root.querySelectorAll('[data-fr-chapter]')];
  const livePeeks = new Set();
  const progress = root.querySelector('[data-fr-progress]');
  const stars = [];
  const pointer = { x: 0, y: 0 };
  let hidden = document.hidden, frame = 0, shot = null, lastShot = -Infinity, shotTimer = 0;

  let sized = { w: 0, h: 0 };
  const resize = () => {
    if (!ctx) return;
    // iPhone fires resize as its address bar slides in and out while you scroll: ignore those.
    if (canvas.clientWidth === sized.w && Math.abs(canvas.clientHeight - sized.h) < 160) return;
    sized = { w: canvas.clientWidth, h: canvas.clientHeight };
    const dpr = Math.min(devicePixelRatio || 1, 1.5);
    canvas.width = Math.max(1, Math.floor(canvas.clientWidth * dpr));
    canvas.height = Math.max(1, Math.floor(canvas.clientHeight * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    stars.length = 0;
    const count = Math.min(420, Math.max(150, Math.floor(canvas.clientWidth * canvas.clientHeight / 9000)));
    for (let i = 0; i < count; i++) stars.push({ x: Math.random(), y: Math.random(), z: .15 + Math.random() * .85, r: .3 + Math.random() * 1.1, p: Math.random() * 6.28, layer: i % 3 });
    schedule();
  };
  const paintStars = time => {
    if (!ctx) return;
    const w = canvas.clientWidth, h = canvas.clientHeight;
    const scroll = reduced ? 0 : scrollY;
    ctx.clearRect(0, 0, w, h);
    for (const s of stars) {
      // Far stars barely move, near ones drift up past you as you scroll: the sky has depth.
      const speed = [.03, .08, .16][s.layer];
      let x = (s.x * w + pointer.x * s.z * (6 + s.layer * 8)) % w;
      let y = (s.y * h - scroll * speed + pointer.y * s.z * (4 + s.layer * 5)) % h;
      if (x < 0) x += w;
      if (y < 0) y += h;
      const alpha = reduced ? .55 : .22 + (Math.sin(s.p + time * .0005) + 1) * .18;
      ctx.fillStyle = `rgba(220,231,255,${alpha})`;
      ctx.beginPath(); ctx.arc(x, y, s.r * (.8 + s.z), 0, 6.283); ctx.fill();
    }
    if (shot) {
      const t = Math.min(1, (time - shot.started) / 650);
      ctx.strokeStyle = `rgba(226,241,255,${1 - t})`; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(shot.x + t * 170, shot.y + t * 110); ctx.lineTo(shot.x + t * 205, shot.y + t * 133); ctx.stroke();
      if (t >= 1) shot = null; else schedule();
    }
  };
  // Each screenshot starts further out past its edge and settles as its section reaches the middle of the screen.
  const placePeeks = () => {
    if (reduced || narrow.matches) return;
    const vh = innerHeight;
    for (const peek of livePeeks) {                // only the sections near the screen: no layout reads for the rest
      const box = peek.getBoundingClientRect();
      if (box.bottom < -vh || box.top > vh * 2) continue;
      const progressIn = Math.max(-1, Math.min(1, (box.top + box.height / 2 - vh / 2) / vh));
      const out = peek.closest('.is-shot-left') ? -1 : 1;
      peek.style.setProperty('--shift', `${(progressIn * 90 * out).toFixed(1)}px`);
    }
  };
  const paint = time => { frame = 0; if (hidden) return; paintStars(time); placePeeks(); };
  function schedule() { if (!frame && !hidden) frame = requestAnimationFrame(paint); }

  const scheduleShot = () => {
    if (reduced) return;
    shotTimer = setTimeout(() => {
      if (!hidden && performance.now() - lastShot >= 8000) {
        lastShot = performance.now();
        shot = { x: canvas.clientWidth * (.15 + Math.random() * .55), y: canvas.clientHeight * (.08 + Math.random() * .28), started: performance.now() };
        schedule();
      }
      scheduleShot();
    }, 10000 + Math.random() * 6000);
  };

  // Chapter dots on the right, coloured like the program they jump to.
  const dots = chapters.map(chapter => {
    const a = document.createElement('a');
    a.href = `#${chapter.id}`;
    const title = chapter.querySelector('h2');
    a.setAttribute('aria-label', `Go to ${title ? title.textContent.trim() : chapter.id}`);
    const accent = chapter.style.getPropertyValue('--accent');
    if (accent) a.style.setProperty('--accent', accent);
    progress?.append(a);
    return a;
  });
  const reveal = new IntersectionObserver(entries => entries.forEach(e => { if (e.isIntersecting) e.target.classList.add('is-visible'); }), { threshold: .15 });
  chapters.forEach(c => reveal.observe(c));
  // The address is real (owner 2026-12-23): the path pill and the browser's own address follow the chapter on screen,
  // and every path is a page (the-browser.html etc. send you to that chapter), so a copied address works.
  const pathPill = root.querySelector('[data-fr-path]');
  const menuLinks = [...root.querySelectorAll('[data-fr-menu] a[data-path]')];
  const real = /^https?:$/.test(location.protocol);
  if (location.protocol === 'http:') {              // the lock pill tells the truth: no lock until the site has its certificate
    const tls = root.querySelector('.fr-pill.is-https');
    tls?.classList.add('is-http'); tls?.querySelector('svg')?.remove();
    const word = tls?.querySelector('.fr-pill-word'); if (word) word.textContent = 'http';
    tls?.setAttribute('title', 'Not secure yet: the certificate is on its way');
  }
  const showPath = id => {
    const link = menuLinks.find(a => a.dataset.target === id);
    menuLinks.forEach(a => a.classList.toggle('is-here', a === link));
    const path = link ? '/' + link.dataset.path : '/';
    if (pathPill) { pathPill.hidden = !link; pathPill.textContent = path; pathPill.href = path; }
    if (real && location.pathname + location.hash !== path) { try { history.replaceState(null, '', path); } catch (e) {} }
  };
  const goTo = (id, push) => {
    const el = id ? document.getElementById(id) : document.getElementById('top');
    if (!el) return false;
    el.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    const link = menuLinks.find(a => a.dataset.target === id);
    if (push && real) { try { history.pushState(null, '', link ? '/' + link.dataset.path : '/'); } catch (e) {} }
    return true;
  };
  const idFor = path => { const l = menuLinks.find(a => '/' + a.dataset.path === path.replace(/\/$/, '')); return l ? l.dataset.target : ''; };
  root.addEventListener('click', e => {
    const a = e.target.closest('a[href^="/"]');
    if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
    const path = new URL(a.href).pathname;
    if (path !== '/' && !idFor(path)) return;
    e.preventDefault();
    goTo(idFor(path), true);
  });
  addEventListener('popstate', () => goTo(idFor(location.pathname), false));
  if (/^#fr-/.test(location.hash)) {           // arrived from a chapter page (/the-browser -> /#fr-browser)
    const id = location.hash.slice(1);
    requestAnimationFrame(() => { document.getElementById(id)?.scrollIntoView(); showPath(id); });
  }
  root.querySelector('[data-fr-back]')?.addEventListener('click', () => history.back());
  root.querySelector('[data-fr-fwd]')?.addEventListener('click', () => history.forward());
  root.querySelector('[data-fr-reload]')?.addEventListener('click', () => location.reload());
  const current = new IntersectionObserver(entries => entries.forEach(e => {
    if (!e.isIntersecting) return;
    dots.forEach((d, i) => d.classList.toggle('is-current', chapters[i] === e.target));
    showPath(e.target.id);
  }), { rootMargin: '-45% 0px -45% 0px' });
  const top = root.querySelector('#top');
  if (top) new IntersectionObserver(es => { if (es[0].isIntersecting) showPath(''); }, { rootMargin: '-45% 0px -45% 0px' }).observe(top);
  chapters.forEach(c => current.observe(c));

  addEventListener('resize', resize, { passive: true });
  addEventListener('scroll', () => { schedule(); root.querySelector('[data-fr-scroll-cue]')?.classList.toggle('is-gone', scrollY > 24); }, { passive: true });
  addEventListener('pointermove', e => { pointer.x = e.clientX / innerWidth - .5; pointer.y = e.clientY / innerHeight - .5; schedule(); }, { passive: true });
  document.addEventListener('visibilitychange', () => {
    hidden = document.hidden;
    if (hidden) { cancelAnimationFrame(frame); frame = 0; clearTimeout(shotTimer); shotTimer = 0; }
    else { schedule(); scheduleShot(); }
  });
  // The menu: the chapters and Share. Closes on a choice, Escape or a click elsewhere.
  const menuBtn = root.querySelector('[data-fr-menu-btn]'), menu = root.querySelector('[data-fr-menu]');
  const setMenu = open => { if (!menu) return; menu.hidden = !open; menuBtn.setAttribute('aria-expanded', String(open)); };
  menuBtn?.addEventListener('click', e => { e.stopPropagation(); setMenu(menu.hidden); });
  menu?.addEventListener('click', e => { if (e.target.closest('a')) setMenu(false); });
  document.addEventListener('click', e => { if (menu && !menu.hidden && !e.target.closest('.fr-menu-wrap')) setMenu(false); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && menu && !menu.hidden) { setMenu(false); menuBtn.focus(); } });
  const share = root.querySelector('[data-fr-share]'), shareLabel = root.querySelector('[data-fr-share-label]');
  const doShare = async () => {
    const data = { title: 'Frown', text: 'Bloat makes us frown.', url: location.origin.replace(/^file:.*/, 'http://frown.lol') + (pathPill && !pathPill.hidden ? pathPill.textContent : '/') };
    try {
      if (navigator.share) { await navigator.share(data); setMenu(false); return; }
      await navigator.clipboard.writeText(data.url);
      shareLabel.textContent = 'Link copied';
    } catch (err) {
      if (err && err.name === 'AbortError') return;
      shareLabel.textContent = 'frown.lol';
    }
    setTimeout(() => { shareLabel.textContent = 'Share this page'; }, 2200);
  };
  share?.addEventListener('click', doShare);
  root.querySelector('[data-fr-share-quick]')?.addEventListener('click', () => { setMenu(true); doShare(); });
  // CSS animations only run while their section is on screen (or about to be), and the screenshots only move then.
  const live = new IntersectionObserver(entries => entries.forEach(e => {
    e.target.classList.toggle('is-live', e.isIntersecting);
    e.target.querySelectorAll('[data-fr-peek]').forEach(p => e.isIntersecting ? livePeeks.add(p) : livePeeks.delete(p));
  }), { rootMargin: '25% 0px' });
  root.querySelectorAll('main > section, [data-fr-live]').forEach(el => live.observe(el));
  root.classList.add('js-live');
  root.classList.add('js-reveal');
  requestAnimationFrame(() => requestAnimationFrame(() => root.classList.add('is-ready')));
  resize(); paint(performance.now()); scheduleShot();
})();

// The Earth, turning, with Frown in orbit: one canvas, drawn only while the hero is on screen,
// at most 30 times a second. The globe is the flat map (tools/earth.py) wrapped column by column onto a sphere.
(() => {
  const host = document.querySelector('.fr-globe');
  const canvas = document.querySelector('[data-fr-globe]');
  const still = document.querySelector('[data-fr-globe-still]');
  if (!canvas && !still) return;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const load = src => new Promise(ok => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; });
  const TILT = 18 * Math.PI / 180, PERIOD = 13000, TURN = 40000, born = performance.now();
  let tex = null, face = null, layers = null, geo = null, onScreen = true, frame = 0, last = 0;

  // The map, its rows bent so the poles squeeze like on a ball, twice side by side so it wraps.
  const makeTexture = (map, clouds, d) => {
    const H = Math.max(64, Math.round(d)), W = H * 2;
    const flat = document.createElement('canvas'); flat.width = W; flat.height = H;
    const f = flat.getContext('2d'); f.drawImage(map, 0, 0, W, H); if (clouds) { f.globalAlpha = .85; f.drawImage(clouds, 0, 0, W, H); }
    const t = document.createElement('canvas'); t.width = W * 2; t.height = H;
    const g = t.getContext('2d');
    for (let y = 0; y < H; y++) {
      const ny = (y + .5) / H * 2 - 1, sy = (.5 + Math.asin(ny) / Math.PI) * H;
      g.drawImage(flat, 0, Math.min(H - 1, Math.max(0, Math.floor(sy))), W, 1, 0, y, W, 1);
      g.drawImage(flat, 0, Math.min(H - 1, Math.max(0, Math.floor(sy))), W, 1, W, y, W, 1);
    }
    return { c: t, W, H };
  };
  // Light, shade and atmosphere, drawn once per size.
  const makeShade = r => {
    const c = document.createElement('canvas'); c.width = c.height = Math.ceil(r * 2.6);
    const g = c.getContext('2d'), m = c.width / 2;
    const glow = g.createRadialGradient(m, m, r * .96, m, m, r * 1.28);
    glow.addColorStop(0, 'rgba(110,175,255,.55)'); glow.addColorStop(1, 'rgba(60,120,255,0)');
    g.fillStyle = glow; g.beginPath(); g.arc(m, m, r * 1.3, 0, 7); g.fill();
    const disc = document.createElement('canvas'); disc.width = disc.height = c.width;
    const h = disc.getContext('2d');
    h.save(); h.beginPath(); h.arc(m, m, r, 0, 7); h.clip();
    let gr = h.createRadialGradient(m - r * .36, m - r * .44, 0, m - r * .36, m - r * .44, r * .8);
    gr.addColorStop(0, 'rgba(255,255,255,.30)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); h.fillStyle = gr; h.fillRect(0, 0, disc.width, disc.height);
    gr = h.createRadialGradient(m - r * .5, m - r * .55, r * .5, m - r * .2, m - r * .25, r * 1.5);
    gr.addColorStop(0, 'rgba(2,6,25,0)'); gr.addColorStop(.6, 'rgba(2,6,25,.35)'); gr.addColorStop(1, 'rgba(2,6,25,.9)'); h.fillStyle = gr; h.fillRect(0, 0, disc.width, disc.height);
    gr = h.createRadialGradient(m, m, r * .82, m, m, r);
    gr.addColorStop(0, 'rgba(150,205,255,0)'); gr.addColorStop(1, 'rgba(150,205,255,.35)'); h.fillStyle = gr; h.fillRect(0, 0, disc.width, disc.height);
    h.restore();
    return { glow: c, disc };
  };
  const drawGlobe = (g, cx, cy, r, turn, shade) => {
    g.drawImage(shade.glow, cx - shade.glow.width / 2, cy - shade.glow.height / 2);
    g.save(); g.beginPath(); g.arc(cx, cy, r, 0, 7); g.clip();
    g.fillStyle = '#1d5fae'; g.fillRect(cx - r, cy - r, r * 2, r * 2);
    const step = Math.max(1, Math.round(r / 90)), { c, W, H } = tex, u0 = (turn % 1) * W;
    for (let x = -r; x < r; x += step) {
      const a = Math.max(-1, Math.min(1, (x + step / 2) / r)), b = Math.max(-1, Math.min(1, (x + step * 1.5) / r));
      const la = Math.asin(a), lb = Math.asin(b);
      const sx = u0 + (la / (2 * Math.PI) + .25) * W, sw = Math.max(.5, (lb - la) / (2 * Math.PI) * W);
      g.drawImage(c, sx % W, 0, sw, H, cx + x, cy - r, step + .6, r * 2);
    }
    g.restore();
    g.drawImage(shade.disc, cx - shade.disc.width / 2, cy - shade.disc.height / 2);
  };
  const ring = (g, cx, cy, rx, ry, front) => {
    g.save(); g.setLineDash([5, 7]); g.lineWidth = 1.5; g.strokeStyle = 'rgba(255,214,150,.38)';
    g.beginPath(); g.ellipse(cx, cy, rx, ry, TILT, front ? 0 : Math.PI, front ? Math.PI : Math.PI * 2); g.stroke(); g.restore();
  };

  const size = el => {
    const dpr = Math.min(devicePixelRatio || 1, 2), w = el.clientWidth, h = el.clientHeight;
    if (!w || !h) return null;
    if (el.width !== Math.round(w * dpr) || el.height !== Math.round(h * dpr)) { el.width = Math.round(w * dpr); el.height = Math.round(h * dpr); }
    const g = el.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); return { g, w, h, dpr };
  };
  const paint = now => {
    frame = 0;
    const s = size(canvas); if (!s || !host) return;
    const { g, w, h } = s;
    // Where the Earth sits: .fr-globe's box, measured against the canvas (again only when the size changes).
    if (!geo || geo.w !== w || geo.h !== h) {
      const c = canvas.getBoundingClientRect(), b = host.getBoundingClientRect();
      geo = { w, h, cx: b.left - c.left + b.width / 2, cy: b.top - c.top + b.height / 2, gsz: b.width };
    }
    const { cx, cy, gsz } = geo, r = gsz / 2;
    if (!layers || layers.r !== r) layers = { r, shade: makeShade(r) };
    // Starts (and, with reduced motion, stays) at the lower left, the side of the orbit the page shows.
    // Owner 2026-12-23: not so long behind the Earth. Same path and period, uneven speed: slow across the front, quick
    // round the back (k = .8 keeps it in front about 70% of the time); u0 starts it where it always started.
    const u = ((now - born) % PERIOD) / PERIOD + .9596, th = 2 * Math.PI * u + .8 * Math.cos(2 * Math.PI * u);
    const a = reduced ? -1.05 : th - Math.PI / 2;
    const RX = gsz * .64, RY = gsz * .11;
    const ox = Math.sin(a) * RX, oy = Math.cos(a) * RY;
    const px = cx + ox * Math.cos(TILT) - oy * Math.sin(TILT), py = cy + ox * Math.sin(TILT) + oy * Math.cos(TILT);
    const fs = Math.max(56, Math.min(gsz * .17, 132)) * (.95 + .17 * Math.cos(a)), front = Math.cos(a) > 0;
    const dot = () => {
      const halo = g.createRadialGradient(px, py, fs * .3, px, py, fs * .85);
      halo.addColorStop(0, 'rgba(255,190,80,.55)'); halo.addColorStop(1, 'rgba(255,190,80,0)');
      g.fillStyle = halo; g.beginPath(); g.arc(px, py, fs * .85, 0, 7); g.fill();
      g.drawImage(face, px - fs / 2, py - fs / 2, fs, fs);
    };
    g.clearRect(0, 0, w, h);
    ring(g, cx, cy, RX, RY, false);
    if (!front && face) dot();
    drawGlobe(g, cx, cy, r, reduced ? .3 : now / TURN, layers.shade);
    ring(g, cx, cy, RX, RY, true);
    if (front && face) dot();
    if (!reduced) schedule();
  };
  function schedule() {
    if (frame || !onScreen || document.hidden || !canvas) return;
    frame = requestAnimationFrame(now => { if (now - last < 32) { frame = 0; schedule(); return; } last = now; paint(now); });
  }
  const paintStill = () => {
    const s = still && size(still); if (!s) return;
    const r = s.w / 2; s.g.clearRect(0, 0, s.w, s.h);
    drawGlobe(s.g, r, r, r * .86, .55, makeShade(r * .86));
  };

  Promise.all([load('assets/art/earth-web.webp'), Promise.resolve(null), load('assets/icons/frown.svg')]).then(([map, clouds, f]) => {
    if (!map) return;
    face = f;
    tex = makeTexture(map, clouds, Math.min(1100, Math.max(host ? host.clientWidth : 0, still ? still.clientWidth : 0) * Math.min(devicePixelRatio || 1, 2)));
    if (canvas) {
      host?.classList.add('is-drawn');
      new IntersectionObserver(es => { onScreen = es[0].isIntersecting; schedule(); }).observe(canvas);
      document.addEventListener('visibilitychange', schedule);
      paint(performance.now());
    }
    paintStill();
    let lastW = innerWidth;
    addEventListener('resize', () => { if (innerWidth === lastW) return; lastW = innerWidth; layers = null; geo = null; paintStill(); if (canvas) paint(performance.now()); }, { passive: true });
  });
})();

/* The hero types its frown lines (owner 2026-12-25: "have a nice animation like the letters being typed out onto a
 * keyboard"): backspace the subject, type the next one letter by letter, each letter popping in as it lands. Still for
 * reduced motion; paused off screen and in a hidden tab. The h1's aria-label keeps one steady headline. */
(() => {
  const el = document.querySelector('[data-fr-typed]');
  if (!el || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const words = (el.dataset.words || '').split('|').filter(Boolean);
  if (words.length < 2) return;
  let i = 0, text = words[0], onScreen = true, timer = 0;
  el.classList.add('is-typing');
  const render = (popAt) => {
    el.textContent = '';
    for (let k = 0; k < text.length; k++) {
      const c = document.createElement('span');
      c.textContent = text[k] === ' ' ? '\u00a0' : text[k];
      if (k === popAt) c.className = 'fr-key';
      el.appendChild(c);
    }
  };
  const wait = (ms, fn) => { clearTimeout(timer); timer = setTimeout(fn, ms); };
  /* Long lines ("Reinventing the wheel makes") type smaller, sized while the line is empty so nothing jumps. */
  const h1 = el.closest('h1');
  const fit = (phrase) => {
    const probe = document.createElement('span');
    probe.className = 'fr-typed-probe';
    probe.textContent = phrase.replace(/ /g, '\u00a0') + '\u00a0';
    h1.appendChild(probe);
    const under = h1.querySelector('span:not([data-fr-typed]):not(.fr-typed-probe)');
    const room = Math.min(h1.clientWidth * 0.97, under ? under.getBoundingClientRect().width * 1.25 : Infinity);
    const scale = Math.min(1, room / Math.max(1, probe.getBoundingClientRect().width));
    probe.remove();
    el.style.fontSize = scale < 1 ? scale.toFixed(3) + 'em' : '';
  };
  fit(text);
  addEventListener('resize', () => fit(words[i]), { passive: true });
  const step = (target, phase) => {
    if (!onScreen || document.hidden) return wait(400, () => step(target, phase));
    if (phase === 'erase') {
      const keep = target.startsWith(text) ? text.length : 0;
      if (text.length > keep && !target.startsWith(text)) { text = text.slice(0, -1); render(-1); return wait(38, () => step(target, 'erase')); }
      if (!text) fit(target);
      return wait(260, () => step(target, 'type'));
    }
    if (text.length < target.length) {
      text = target.slice(0, text.length + 1); render(text.length - 1);
      return wait(70 + Math.random() * 90, () => step(target, 'type'));
    }
    wait(2600, () => { i = (i + 1) % words.length; step(words[i], 'erase'); });
  };
  new IntersectionObserver(es => { onScreen = es[0].isIntersecting; }).observe(el);
  wait(2600, () => { i = 1; step(words[1], 'erase'); });
})();
