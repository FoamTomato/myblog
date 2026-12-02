(() => {
  const pond = document.querySelector('[data-pond-scene]');
  if (!pond) return;

  async function showLatestBriefing() {
    const daily = document.querySelector('.pond-daily');
    if (!daily) return;
    try {
      const response = await fetch('/briefings/latest.json', {
        credentials: 'same-origin',
      });
      if (!response.ok || new URL(response.url).origin !== location.origin)
        return;
      const issue = await response.json();
      if (
        !issue ||
        typeof issue.url !== 'string' ||
        typeof issue.title !== 'string' ||
        !issue.title.trim()
      )
        return;
      const url = new URL(issue.url, location.origin);
      if (
        url.origin !== location.origin ||
        !url.pathname.startsWith('/zh/daily/')
      )
        return;
      const title = daily.querySelector('.pond-daily-title');
      title.textContent = issue.title;
      title.href = url.href;
      daily.querySelector('.pond-daily-link').href = url.href;
      if (typeof issue.summary === 'string' && issue.summary.trim()) {
        daily.querySelector('.pond-daily-summary').textContent = issue.summary;
      }
      if (
        typeof issue.date === 'string' &&
        /^\d{4}-\d{2}-\d{2}$/.test(issue.date)
      ) {
        const date = daily.querySelector('time');
        date.dateTime = issue.date;
        date.textContent = issue.date.replaceAll('-', '.');
        date.hidden = false;
      }
    } catch {
      // The server-rendered link still opens the briefing archive.
    }
  }
  showLatestBriefing();

  const preference = matchMedia('(prefers-reduced-motion: reduce)');
  const media = pond.querySelector('.pond-scene-media');
  let canvas = pond.querySelector('.pond-water-surface');
  const toggle = pond.querySelector('.pond-motion'),
    touch = pond.querySelector('.pond-touch');
  const styles = ['kohaku', 'platinum', 'showa', 'kohaku'];
  const fish = styles.map((style, i) => ({
    style,
    x: 0,
    z: 0,
    size: 1,
    heading: [-0.86, 2.92, 1.8, -2.1][i],
    speed: 0.78,
    turn: 0,
  }));
  const rings = [],
    feed = [];
  let paused = false,
    inView = true,
    display = null,
    loading = false,
    failed = false;
  let W = 1,
    H = 1,
    worldW = 16,
    worldH = 6.5,
    elapsed = 0,
    frame = 0,
    last = 0,
    lastWake = 0,
    hovered = null;
  const baseSize = [1.03, 0.89, 0.77, 0.57],
    spawnX = [0.65, 0.83, 0.55, 0.91],
    spawnY = [0.68, 0.34, 0.24, 0.76];
  function resize() {
    const ow = worldW,
      oh = worldH;
    W = media.clientWidth;
    H = media.clientHeight;
    if (!W || !H) return;
    worldH = W < 650 ? 6.1 : 6.5;
    worldW = (worldH * W) / H;
    fish.forEach((f, i) => {
      if (!display || f.initialized !== true) {
        f.x = (spawnX[i] - 0.5) * worldW;
        f.z = (spawnY[i] - 0.5) * worldH;
        f.initialized = true;
      } else {
        f.x *= worldW / ow;
        f.z *= worldH / oh;
      }
      f.size = baseSize[i] * (W < 650 ? 0.72 : 1);
    });
    display?.resize(W, H, worldW, worldH);
    if (display && !pond.classList.contains('is-live'))
      display.render(elapsed, rings, feed);
  }
  const observer = new ResizeObserver(resize);
  observer.observe(media);
  function ring(x, z) {
    rings.push({ x, z, at: elapsed });
    while (rings.length > 10) rings.shift();
  }
  function addFood(u, v) {
    if (!display || !pond.classList.contains('is-live')) return;
    const x = (u - 0.5) * worldW,
      z = (v - 0.5) * worldH;
    ring(x, z);
    for (let i = 0; i < 5; i++) {
      const a = i * 2.4 + elapsed,
        r = 0.08 + 0.05 * i;
      feed.push({
        x: x + Math.cos(a) * r,
        z: z + Math.sin(a) * r,
        at: elapsed,
      });
    }
    if (feed.length > 24) feed.splice(0, feed.length - 24);
  }
  function step(dt) {
    while (feed.length && elapsed - feed[0].at > 8) feed.shift();
    while (rings.length && elapsed - rings[0].at > 5) rings.shift();
    fish.forEach((f, i) => {
      const phase = elapsed * 0.24 + i * 1.76;
      let tx =
        (0.17 + 0.175 * Math.cos(phase) + 0.065 * Math.sin(phase * 1.43 + i)) *
        worldW;
      let tz = 0.3 * Math.sin(phase * 1.17 + i) * worldH;
      let nearest = -1,
        dist = Infinity;
      for (let j = 0; j < feed.length; j++) {
        const d = Math.hypot(f.x - feed[j].x, f.z - feed[j].z);
        if (d < dist) {
          dist = d;
          nearest = j;
        }
      }
      if (nearest !== -1) {
        tx = feed[nearest].x;
        tz = feed[nearest].z;
        const mouthX = f.x + 0.85 * f.size * Math.cos(f.heading),
          mouthZ = f.z + 0.85 * f.size * Math.sin(f.heading);
        if (Math.hypot(mouthX - tx, mouthZ - tz) < 0.32) {
          feed.splice(nearest, 1);
          ring(tx, tz);
        }
      } else if (
        hovered &&
        elapsed - hovered.at < 1.8 &&
        Math.hypot(f.x - hovered.x, f.z - hovered.z) < 2.5
      ) {
        tx = hovered.x;
        tz = hovered.z;
      }
      let dx = tx - f.x,
        dz = tz - f.z;
      for (const other of fish) {
        if (other === f) continue;
        const ox = f.x - other.x,
          oz = f.z - other.z,
          d = Math.hypot(ox, oz);
        if (d > 0 && d < 0.9) {
          dx += (ox / d) * (0.9 - d) * 2.8;
          dz += (oz / d) * (0.9 - d) * 2.8;
        }
      }
      if (Math.abs(f.z) > worldH * 0.42) dz -= Math.sign(f.z) * 3;
      if (Math.abs(f.x) > worldW * 0.43) dx -= Math.sign(f.x) * 3;
      const wanted = Math.atan2(dz, dx),
        delta = Math.atan2(
          Math.sin(wanted - f.heading),
          Math.cos(wanted - f.heading)
        );
      const maxTurn = (nearest >= 0 ? 1.85 : 1.23) * dt;
      const turn = Math.min(maxTurn, Math.max(-maxTurn, delta));
      f.turn = turn / Math.max(maxTurn, 0.001);
      f.heading += turn;
      const cruise =
        (nearest >= 0 ? 1.46 : 0.64 + 0.14 * Math.sin(phase * 1.33 + i)) *
        (0.89 + f.size * 0.16);
      f.speed += (cruise - f.speed) * Math.min(1, dt * 2.4);
      f.x += Math.cos(f.heading) * f.speed * dt;
      f.z += Math.sin(f.heading) * f.speed * dt;
    });
    if (elapsed - lastWake > 1.8) {
      const koi = fish[Math.floor(elapsed / 1.8) % fish.length];
      ring(
        koi.x - 0.95 * koi.size * Math.cos(koi.heading),
        koi.z - 0.95 * koi.size * Math.sin(koi.heading)
      );
      lastWake = elapsed;
    }
  }
  function draw(now) {
    if (!pond.classList.contains('is-live')) return;
    const target = W < 650 ? 34 : 30;
    if (!last || now - last >= target) {
      const dt = last ? Math.min((now - last) / 1000, 0.08) : 0;
      last = now;
      elapsed += dt;
      step(dt);
      display.render(elapsed, rings, feed);
    }
    frame = requestAnimationFrame(draw);
  }
  function sync() {
    const enabled = !preference.matches && !failed;
    const active =
      enabled && !paused && inView && !document.hidden && !!display;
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
      try {
        const module = await import('./pond-scene.js');
        display = module.createPond(canvas, fish);
      } catch {
        const fresh = canvas.cloneNode(false);
        canvas.replaceWith(fresh);
        canvas = fresh;
        const module = await import('./pond-canvas.js');
        display = module.createCanvasPond(canvas, fish);
      }
      resize();
      display.render(elapsed, rings, feed);
    } catch {
      failed = true;
    }
    loading = false;
    sync();
  }
  toggle.addEventListener('click', () => {
    paused = !paused;
    sync();
  });
  touch.addEventListener('click', () => addFood(0.72, 0.59));
  pond.addEventListener('pointerup', (e) => {
    if (!e.isPrimary || e.button !== 0 || e.target.closest('button,a')) return;
    const r = media.getBoundingClientRect();
    addFood((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height);
  });
  pond.addEventListener(
    'pointermove',
    (e) => {
      if (e.pointerType !== 'mouse' || !pond.classList.contains('is-live'))
        return;
      const r = media.getBoundingClientRect();
      hovered = {
        x: ((e.clientX - r.left) / r.width - 0.5) * worldW,
        z: ((e.clientY - r.top) / r.height - 0.5) * worldH,
        at: elapsed,
      };
    },
    { passive: true }
  );
  pond.addEventListener('pointerleave', () => {
    hovered = null;
  });
  document.addEventListener('visibilitychange', sync);
  preference.addEventListener('change', sync);
  if ('IntersectionObserver' in window)
    new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      sync();
    }).observe(pond);
  resize();
  sync();
})();
