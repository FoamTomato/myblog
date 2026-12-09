(() => {
  const pond = document.querySelector('[data-pond-scene]');
  if (!pond) return;

  const daily = pond.querySelector('.pond-daily');
  const editionDate = daily.querySelector('[data-brief-field="date"]');
  let lastBriefCheck = 0;
  let checkingBrief = false;

  async function showLatestBriefing() {
    // An open tab and a restored history entry can outlive the daily publication.
    if (document.hidden || checkingBrief || Date.now() - lastBriefCheck < 300000)
      return;
    checkingBrief = true;
    lastBriefCheck = Date.now();
    try {
      const response = await fetch('/briefings/latest.json', {
        credentials: 'same-origin',
        cache: 'no-cache',
      });
      if (!response.ok || new URL(response.url).origin !== location.origin)
        return;
      const issue = await response.json();
      if (
        !issue ||
        !/^\d{4}-\d{2}-\d{2}$/.test(issue.date) ||
        issue.date < editionDate.dateTime ||
        typeof issue.title !== 'string' ||
        !issue.title.trim() ||
        typeof issue.summary !== 'string' ||
        !issue.summary.trim() ||
        typeof issue.url !== 'string'
      ) return;
      const url = new URL(issue.url, location.origin);
      const canonical = daily.ownerDocument.querySelector('link[rel="canonical"]');
      const publicationOrigin = canonical ? new URL(canonical.href).origin : location.origin;
      if ((url.origin !== location.origin && url.origin !== publicationOrigin) ||
          url.pathname !== '/zh/daily/' + issue.date + '-ai-tech-digest/') return;

      const title = daily.querySelector('[data-brief-field="title"]');
      const summary = issue.summary.trim();
      const firstSentence = summary.match(/^[\s\S]*?[。！？]+[”’」』】）》]*/);
      title.textContent = issue.title.trim();
      title.setAttribute('href', url.pathname);
      daily.querySelector('[data-brief-field="link"]').setAttribute('href', url.pathname);
      daily.querySelector('[data-brief-field="summary"]').textContent = firstSentence ? firstSentence[0] : summary;
      editionDate.dateTime = issue.date;
      editionDate.textContent = issue.date.replaceAll('-', '.');
    } catch {
      // The static home page already contains the most recently published issue.
    } finally {
      checkingBrief = false;
    }
  }
  showLatestBriefing();
  window.setInterval(showLatestBriefing, 15 * 60 * 1000);
  window.addEventListener('pageshow', showLatestBriefing);
  document.addEventListener('visibilitychange', showLatestBriefing);

  const preference = matchMedia('(prefers-reduced-motion: reduce)');
  const media = pond.querySelector('.pond-scene-media');
  const canvas = pond.querySelector('.pond-water-surface');
  const toggle = pond.querySelector('.pond-motion'),
    touch = pond.querySelector('.pond-touch');
  const hero = pond.querySelector('.pond-scene-hero') || pond;
  let motion,
    display,
    W = 0,
    H = 0,
    worldW = 1,
    worldH = 1,
    elapsed = 0,
    frame = 0,
    last = 0;
  let paused = false,
    inView = true,
    loading = false,
    failed = false,
    destroyed = false,
    running = false;
  let quality = 1,
    perfTime = 0,
    perfFrames = 0,
    bestInterval = 16.67,
    goodWindows = 0;
  function resize() {
    const w = media.clientWidth,
      h = media.clientHeight;
    if (!w || !h || (w === W && h === H)) return;
    W = w;
    H = h;
    worldH =
      w < 650
        ? Math.max(6.5, Math.min(9.7, h / 72))
        : Math.max(6.3, Math.min(9.6, h / 96));
    worldW = (worldH * w) / h;
    motion?.resize(w, h, worldW, worldH);
    display?.resize(w, h, worldW, worldH, quality);
    if (display && !running) display.render(elapsed, motion.rings, motion.food);
  }
  const observer = new ResizeObserver(resize);
  observer.observe(media);
  // Keep simulation and display at the panel's rate. Under sustained load lower only
  // the drawing-buffer resolution; avoid repeatedly resizing for transient slow frames.
  function adapt(interval) {
    if (interval < 3 || interval > 100) return;
    bestInterval = Math.min(bestInterval, Math.max(6.3, interval));
    perfTime += interval;
    perfFrames++;
    if (perfTime < 2100) return;
    const average = perfTime / perfFrames,
      before = quality;
    if (average > bestInterval * 1.43 && average > 11.0) {
      quality = Math.max(0.6, quality - 0.12);
      goodWindows = 0;
    } else if (average < bestInterval * 1.08 && ++goodWindows >= 5) {
      quality = Math.min(1, quality + 0.06);
      goodWindows = 0;
    } else if (average >= bestInterval * 1.08) goodWindows = 0;
    perfTime = 0;
    perfFrames = 0;
    if (before !== quality) display.resize(W, H, worldW, worldH, quality);
  }
  function draw(now) {
    if (!running || destroyed) return;
    const interval = last ? now - last : 0;
    last = now;
    if (interval) adapt(interval);
    let remaining = Math.min(interval * 0.001, 0.12);
    while (remaining > 0) {
      const dt = Math.min(remaining, 1 / 45);
      elapsed += dt;
      motion.step(dt, elapsed);
      remaining -= dt;
    }
    display.render(elapsed, motion.rings, motion.food);
    frame = requestAnimationFrame(draw);
  }
  function sync() {
    if (destroyed) return;
    const enabled = !preference.matches && !failed;
    const active =
      enabled && !paused && inView && !document.hidden && !!display;
    running = active;
    pond.classList.toggle('is-live', active);
    pond.classList.toggle('is-rendered', enabled && !!display);
    toggle.hidden = !enabled || !display;
    touch.hidden = !enabled || !display || paused;
    toggle.setAttribute('aria-pressed', String(paused));
    const label = paused ? '播放鱼塘动画' : '暂停鱼塘动画';
    toggle.setAttribute('aria-label', label);
    toggle.title = label;
    cancelAnimationFrame(frame);
    last = 0;
    if (active) frame = requestAnimationFrame(draw);
    if (enabled && inView && !document.hidden && !display && !loading) start();
  }
  async function start() {
    loading = true;
    try {
      const { createCanvasPond, createPondMotion } = await import(
        pond.dataset.renderer
      );
      if (destroyed) return;
      motion = createPondMotion();
      motion.resize(W, H, worldW, worldH);
      const next = createCanvasPond(canvas, motion.fish);
      await next.ready;
      motion.useShelters(next.shelters);
      if (destroyed) {
        next.dispose();
        return;
      }
      display = next;
      display.resize(W, H, worldW, worldH, quality);
      display.render(elapsed, motion.rings, motion.food);
    } catch {
      failed = true;
    }
    loading = false;
    sync();
  }
  const life = new AbortController(),
    events = { signal: life.signal };
  toggle.addEventListener(
    'click',
    () => {
      paused = !paused;
      sync();
    },
    events
  );
  touch.addEventListener(
    'click',
    () => {
      if (!running) return;
      const r = media.getBoundingClientRect();
      const visibleHeight = Math.min(
        1,
        (hero.getBoundingClientRect().bottom - r.top) / r.height
      );
      const resident = motion.fish.find(
        (f) => f.id < 3 && f.z / worldH + 0.5 < visibleHeight
      );
      const u = resident
        ? (resident.x + resident.ux * resident.size * 1.48) / worldW + 0.5
        : 0.69;
      const v = resident
        ? (resident.z + resident.uz * resident.size * 1.48) / worldH + 0.5
        : 0.32;
      motion.feed(
        Math.max(0.1, Math.min(0.9, u)),
        Math.max(0.1, Math.min(visibleHeight * 0.89, v))
      );
    },
    events
  );
  let press = null;
  hero.addEventListener(
    'pointerdown',
    (e) => {
      if (
        e.isPrimary &&
        e.button === 0 &&
        !e.target.closest('button,a,input,.pond-daily,.pond-home-posts')
      )
        press = { id: e.pointerId, x: e.clientX, y: e.clientY };
    },
    { passive: true, signal: life.signal }
  );
  hero.addEventListener(
    'pointercancel',
    () => {
      press = null;
    },
    events
  );
  hero.addEventListener(
    'pointerup',
    (e) => {
      const down = press;
      press = null;
      if (
        !running ||
        !down ||
        e.pointerId !== down.id ||
        Math.hypot(e.clientX - down.x, e.clientY - down.y) > 11 ||
        e.target.closest('button,a,input,.pond-daily,.pond-home-posts')
      )
        return;
      const r = media.getBoundingClientRect();
      motion.feed(
        (e.clientX - r.left) / r.width,
        (e.clientY - r.top) / r.height
      );
    },
    events
  );
  hero.addEventListener(
    'pointermove',
    (e) => {
      if (!running || e.pointerType !== 'mouse') return;
      if (e.target.closest('.pond-daily,.pond-home-posts')) {
        motion.hover(null);
        return;
      }
      const r = media.getBoundingClientRect();
      motion.hover(
        (e.clientX - r.left) / r.width,
        (e.clientY - r.top) / r.height
      );
    },
    { passive: true, signal: life.signal }
  );
  hero.addEventListener(
    'pointerleave',
    () => {
      press = null;
      motion?.hover(null);
    },
    events
  );
  document.addEventListener('visibilitychange', sync, events);
  preference.addEventListener('change', sync, events);
  let visibilityObserver;
  if ('IntersectionObserver' in window)
    visibilityObserver = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      sync();
    });
  visibilityObserver?.observe(media);
  window.addEventListener(
    'pagehide',
    (event) => {
      running = false;
      cancelAnimationFrame(frame);
      if (event.persisted) return;
      destroyed = true;
      life.abort();
      observer.disconnect();
      visibilityObserver?.disconnect();
      display?.dispose?.();
      display = null;
    },
    events
  );
  window.addEventListener('pageshow', sync, events);
  resize();
  sync();
})();
