// frown.lol (from the fridge's Beyond page): starfield that drifts with the scroll, screenshots that slide in from their side, chapters that light up.
(() => {
  const root = document.querySelector('[data-fr]');
  const canvas = root?.querySelector('[data-fr-stars]');
  if (!root || !canvas) return;
  const ctx = canvas.getContext('2d', { alpha: true });
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const chapters = [...root.querySelectorAll('[data-fr-chapter]')];
  const peeks = [...root.querySelectorAll('[data-fr-peek]')];
  const progress = root.querySelector('[data-fr-progress]');
  const stars = [];
  const pointer = { x: 0, y: 0 };
  let hidden = document.hidden, frame = 0, shot = null, lastShot = -Infinity, shotTimer = 0;

  const resize = () => {
    if (!ctx) return;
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
    if (reduced) return;
    const vh = innerHeight;
    for (const peek of peeks) {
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
  const current = new IntersectionObserver(entries => entries.forEach(e => {
    if (e.isIntersecting) dots.forEach((d, i) => d.classList.toggle('is-current', chapters[i] === e.target));
  }), { rootMargin: '-45% 0px -45% 0px' });
  chapters.forEach(c => current.observe(c));

  addEventListener('resize', resize, { passive: true });
  addEventListener('scroll', () => { schedule(); root.querySelector('[data-fr-scroll-cue]')?.classList.toggle('is-gone', scrollY > 24); }, { passive: true });
  addEventListener('pointermove', e => { pointer.x = e.clientX / innerWidth - .5; pointer.y = e.clientY / innerHeight - .5; schedule(); }, { passive: true });
  document.addEventListener('visibilitychange', () => {
    hidden = document.hidden;
    if (hidden) { cancelAnimationFrame(frame); frame = 0; clearTimeout(shotTimer); shotTimer = 0; }
    else { schedule(); scheduleShot(); }
  });
  // The top bar gets its glass once the page has moved.
  const bar = root.querySelector('[data-fr-bar]');
  const barState = () => bar?.classList.toggle('is-scrolled', scrollY > 40);
  addEventListener('scroll', barState, { passive: true });
  barState();
  root.classList.add('js-reveal');
  resize(); paint(performance.now()); scheduleShot();
})();
