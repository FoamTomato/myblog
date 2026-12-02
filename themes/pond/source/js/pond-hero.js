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
  const canvas = pond.querySelector('.pond-water-surface');
  const toggle = pond.querySelector('.pond-motion'),
    touch = pond.querySelector('.pond-touch');
  const foodLifetime = 36;
  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
  const styles = ['kohaku', 'platinum', 'showa', 'kohaku'];
  const fish = styles.map((style, i) => ({
    style,
    id: i,
    x: 0,
    z: 0,
    size: 1,
    heading: [-0.86, 2.92, 1.8, -2.1][i],
    speed: 0.56,
    turn: 0,
    yaw: 0,
    bank: 0,
    depth: 0.33 + i * 0.11,
    effort: 0.5,
    beatPhase: i * 1.9,
    ux: 0,
    uz: 0,
    avoidX: 0,
    avoidZ: 0,
    brake: 1,
    meal: null,
    peckAt: -10,
    spine: new Float64Array(8),
    wakeAt: 1.9 + i * 1.2,
  }));
  const bodyAxis = [-1.04, -0.51, 0.1, 0.73],
    bodyRadius = [0.16, 0.29, 0.36, 0.245];
  const rings = [],
    feed = [];
  const baseSize = [1.03, 0.89, 0.77, 0.57],
    spawnX = [0.65, 0.74, 0.52, 0.86],
    spawnY = [0.71, 0.5, 0.23, 0.76];
  let paused = false,
    inView = true,
    display = null,
    loading = false,
    failed = false,
    destroyed = false,
    running = false;
  let W = 0,
    H = 0,
    worldW = 16,
    worldH = 6.5,
    elapsed = 0,
    frame = 0,
    last = 0,
    hovered = null,
    nextMealCheck = 0;
  let quality = 1,
    perfTime = 0,
    perfFrames = 0,
    bestInterval = 16.67,
    goodWindows = 0;
  function resize() {
    const w = media.clientWidth,
      h = media.clientHeight;
    if (!w || !h || (w === W && h === H)) return;
    const previousWidth = worldW,
      previousHeight = worldH;
    const first = W === 0;
    W = w;
    H = h;
    worldH = w < 650 ? 6.1 : 6.5;
    worldW = (worldH * w) / h;
    for (const f of fish) {
      f.x = first
        ? (spawnX[f.id] - 0.5) * worldW
        : (f.x * worldW) / previousWidth;
      f.z = first
        ? (spawnY[f.id] - 0.5) * worldH
        : (f.z * worldH) / previousHeight;
      f.size = baseSize[f.id] * (w < 650 ? 0.72 : 1);
    }
    for (const crumb of feed) {
      crumb.x *= worldW / previousWidth;
      crumb.z *= worldH / previousHeight;
    }
    display?.resize(W, H, worldW, worldH, quality);
    if (display && !running) display.render(elapsed, rings, feed);
  }
  const observer = new ResizeObserver(resize);
  observer.observe(media);
  function ring(x, z, strength = 1, heading = null) {
    if (rings.length >= 10) rings.shift();
    rings.push({ x, z, at: elapsed, strength, heading });
  }
  function addFood(u, v) {
    if (!running) return;
    const x = (u - 0.5) * worldW,
      z = (v - 0.5) * worldH;
    ring(x, z);
    for (let i = 0; i < 6; i++) {
      const angle = i * 2.39996 + elapsed,
        r = 0.16 + 0.14 * Math.sqrt(i * 3);
      feed.push({
        x: clamp(x + Math.cos(angle) * r, -worldW * 0.46, worldW * 0.46),
        z: clamp(z + Math.sin(angle) * r, -worldH * 0.46, worldH * 0.46),
        at: elapsed,
        guest: -1,
      });
    }
    if (feed.length > 24) feed.splice(0, feed.length - 24);
    nextMealCheck = elapsed;
  }
  // Each approach reserves a feeding spot, so other fish circle instead of meeting nose to nose.
  function chooseMeals() {
    for (const f of fish) if (f.meal && !feed.includes(f.meal)) f.meal = null;
    for (const crumb of feed) {
      if (crumb.guest !== -1) continue;
      if (
        fish.some(
          (f) =>
            f.meal &&
            Math.hypot(f.meal.x - crumb.x, f.meal.z - crumb.z) < 1.55 * f.size
        )
      )
        continue;
      let visitor = null,
        best = Infinity;
      for (const f of fish) {
        if (f.meal) continue;
        const dx = crumb.x - f.x,
          dz = crumb.z - f.z;
        const d = Math.hypot(dx, dz);
        const forward = (dx * f.ux + dz * f.uz) / Math.max(d, 0.01);
        const noseDistance = Math.hypot(dx - f.ux * f.size, dz - f.uz * f.size);
        const score = noseDistance + (1 - forward) * 1.15;
        if (score < best) {
          best = score;
          visitor = f;
        }
      }
      if (visitor) {
        crumb.guest = visitor.id;
        visitor.meal = crumb;
      }
    }
  }
  function pose(f) {
    f.ux = Math.cos(f.heading);
    f.uz = Math.sin(f.heading);
    for (let i = 0; i < 4; i++) {
      const s = bodyAxis[i] * f.size;
      const bend = -f.turn * f.size * Math.max(0, -bodyAxis[i]) ** 2 * 0.27;
      f.spine[i * 2] = f.x + s * f.ux - bend * f.uz;
      f.spine[i * 2 + 1] = f.z + s * f.uz + bend * f.ux;
    }
  }
  // Four overlapping sections describe the tapering body. Predict contacts before steering.
  function separate(project) {
    for (let i = 0; i < fish.length - 1; i++) {
      const a = fish[i];
      for (let j = i + 1; j < fish.length; j++) {
        const b = fish[j];
        if (Math.abs(a.x - b.x) > 3.6 || Math.abs(a.z - b.z) > 3.6) continue;
        const lead = project ? 0 : 0.55;
        const aheadX = (a.ux * a.speed - b.ux * b.speed) * lead,
          aheadZ = (a.uz * a.speed - b.uz * b.speed) * lead;
        let deepest = 0,
          nx = 0,
          nz = 0;
        for (let m = 0; m < 4; m++)
          for (let n = 0; n < 4; n++) {
            const dx = a.spine[m * 2] - b.spine[n * 2] + aheadX,
              dz = a.spine[m * 2 + 1] - b.spine[n * 2 + 1] + aheadZ;
            const gap =
              a.size * bodyRadius[m] +
              b.size * bodyRadius[n] +
              (project ? 0.025 : 0.42);
            const squared = dx * dx + dz * dz;
            if (squared >= gap * gap) continue;
            const dist = Math.sqrt(squared),
              overlap = gap - dist;
            if (overlap > deepest) {
              deepest = overlap;
              nx = dist > 1e-5 ? dx / dist : -a.uz;
              nz = dist > 1e-5 ? dz / dist : a.ux;
            }
          }
        if (!deepest) continue;
        if (project) {
          const shift = deepest * 0.505;
          a.x += nx * shift;
          a.z += nz * shift;
          b.x -= nx * shift;
          b.z -= nz * shift;
          pose(a);
          pose(b);
        } else {
          const force = deepest * 3.3;
          a.avoidX += nx * force;
          a.avoidZ += nz * force;
          b.avoidX -= nx * force;
          b.avoidZ -= nz * force;
          if (a.ux * nx + a.uz * nz < -0.12)
            a.brake = Math.min(a.brake, clamp(1 - deepest, 0.35, 1));
          if (b.ux * nx + b.uz * nz > 0.12)
            b.brake = Math.min(b.brake, clamp(1 - deepest, 0.35, 1));
        }
      }
    }
  }
  function step(dt) {
    while (feed.length && elapsed - feed[0].at > foodLifetime) feed.shift();
    while (rings.length && elapsed - rings[0].at > 4.5) rings.shift();
    for (const f of fish) {
      pose(f);
      f.avoidX = 0;
      f.avoidZ = 0;
      f.brake = 1;
    }
    if (elapsed >= nextMealCheck) {
      chooseMeals();
      nextMealCheck = elapsed + 0.18;
    }
    separate(false);
    for (const f of fish) {
      const i = f.id,
        phase = elapsed * (0.157 + i * 0.013) + i * 1.94;
      // Offset meandering circuits; the fish coast between brief propulsive beats.
      let tx =
        (0.13 + 0.203 * Math.cos(phase) + 0.067 * Math.sin(phase * 1.53 + i)) *
        worldW;
      let tz =
        (0.274 * Math.sin(phase * 1.22 + i) +
          0.054 * Math.cos(phase * 0.71 + i)) *
        worldH;
      let feeding = false;
      if (f.meal && f.meal.at + foodLifetime >= elapsed) {
        const m = f.meal;
        tx = m.x;
        tz = m.z;
        feeding = true;
        const mouthX = f.x + f.ux * f.size,
          mouthZ = f.z + f.uz * f.size;
        const gap = Math.hypot(mouthX - m.x, mouthZ - m.z);
        if (gap < 0.57 * f.size + 0.12 && elapsed - m.at > 0.25) {
          const sip = 1 - Math.exp(-dt * 8);
          m.x += (mouthX - m.x) * sip;
          m.z += (mouthZ - m.z) * sip;
        }
        if (gap < 0.19 + 0.05 * f.size && elapsed - m.at > 0.25) {
          const index = feed.indexOf(m);
          if (index >= 0) feed.splice(index, 1);
          f.meal = null;
          f.peckAt = elapsed;
          ring(mouthX, mouthZ, 0.56);
          feeding = false;
        }
      } else if (feed.length) {
        const crumb = feed[0],
          angle = phase * 0.64 + i * 1.48;
        tx = crumb.x + Math.cos(angle) * (1.65 + 0.24 * i);
        tz = crumb.z + Math.sin(angle) * (1.65 + 0.24 * i);
      } else if (
        hovered &&
        elapsed - hovered.at < 2.2 &&
        Math.hypot(f.x - hovered.x, f.z - hovered.z) < 2.7
      ) {
        tx = hovered.x - 0.45 * f.ux;
        tz = hovered.z - 0.45 * f.uz;
      }
      let dx = tx - f.x,
        dz = tz - f.z;
      const goalDistance = Math.max(0.05, Math.hypot(dx, dz));
      dx = dx / goalDistance + f.avoidX;
      dz = dz / goalDistance + f.avoidZ;
      const forwardX = f.x + f.ux * (1.12 * f.size + 0.4 * f.speed);
      const forwardZ = f.z + f.uz * (1.12 * f.size + 0.4 * f.speed);
      dx -=
        Math.sign(forwardX) *
        Math.max(0, Math.abs(forwardX) - worldW * 0.445) *
        2.4;
      dz -=
        Math.sign(forwardZ) *
        Math.max(0, Math.abs(forwardZ) - worldH * 0.438) *
        2.4;
      const error = Math.atan2(f.ux * dz - f.uz * dx, f.ux * dx + f.uz * dz);
      const limit = (feeding ? 1.7 : 0.96) / (f.size * 0.35 + 0.67);
      const targetYaw = clamp(error * 1.5, -limit, limit);
      f.yaw +=
        (targetYaw - f.yaw) * (1 - Math.exp(-dt * (feeding ? 3.9 : 2.35)));
      f.heading += f.yaw * dt;
      f.turn += (f.yaw / limit - f.turn) * (1 - Math.exp(-dt * 3.3));
      f.bank += (-0.12 * f.turn - f.bank) * (1 - Math.exp(-dt * 2.7));
      const burst =
        (0.5 + 0.5 * Math.sin(phase * 4.7 + 1.28 * Math.sin(phase * 2.1))) ** 2;
      const effort = clamp(
        0.1 + 0.7 * burst + 0.14 * Math.abs(f.turn) + (feeding ? 0.24 : 0),
        0.09,
        1
      );
      f.effort += (effort - f.effort) * (1 - Math.exp(-dt * 2.2));
      f.beatPhase += dt * (2.55 + 3.95 * f.effort + f.speed * 0.5);
      const cruise = (0.32 + 0.63 * f.effort + (feeding ? 0.33 : 0)) * f.brake;
      const nearMouth = feeding
        ? Math.hypot(tx - f.x - f.ux * f.size, tz - f.z - f.uz * f.size)
        : 2;
      const approach =
        elapsed - f.peckAt < 0.31
          ? 0.16
          : feeding
            ? clamp(0.32 + nearMouth * 0.64, 0.36, 1)
            : 1;
      const desired =
        approach *
        cruise *
        (feeding ? clamp(1 - 0.32 * Math.abs(error), 0.3, 1) : 1) *
        (1 - 0.31 * Math.abs(f.turn)) *
        (0.93 + f.size * 0.12);
      f.speed +=
        (desired - f.speed) *
        (1 - Math.exp(-dt * (desired > f.speed ? 1.18 : 0.68)));
      const targetDepth = feeding
        ? 0.17
        : 0.38 + i * 0.11 + 0.12 * Math.sin(phase * 0.8 + i);
      f.depth +=
        (targetDepth - f.depth) * (1 - Math.exp(-dt * (feeding ? 1.3 : 0.63)));
      f.x += Math.cos(f.heading) * f.speed * dt;
      f.z += Math.sin(f.heading) * f.speed * dt;
      if (elapsed > f.wakeAt && f.depth < 0.53 && f.effort > 0.54) {
        ring(
          f.x - 1.1 * f.size * f.ux,
          f.z - 1.1 * f.size * f.uz,
          0.18 + 0.3 * f.effort,
          f.heading
        );
        f.wakeAt = elapsed + 2.45 + 0.5 * i;
      }
      pose(f);
    }
    separate(true);
    separate(true);
  }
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
      step(dt);
      remaining -= dt;
    }
    display.render(elapsed, rings, feed);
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
      const { createCanvasPond } = await import(pond.dataset.renderer);
      if (destroyed) return;
      const next = createCanvasPond(canvas, fish);
      await next.ready;
      if (destroyed) {
        next.dispose();
        return;
      }
      display = next;
      display.resize(W, H, worldW, worldH, quality);
      display.render(elapsed, rings, feed);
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
  touch.addEventListener('click', () => addFood(0.72, 0.59), events);
  pond.addEventListener(
    'pointerup',
    (e) => {
      if (!e.isPrimary || e.button !== 0 || e.target.closest('button,a'))
        return;
      const r = media.getBoundingClientRect();
      addFood((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height);
    },
    events
  );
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
    { passive: true, signal: life.signal }
  );
  pond.addEventListener(
    'pointerleave',
    () => {
      hovered = null;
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
  visibilityObserver?.observe(pond);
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
