// Lightweight views of the pond for directory mastheads and daily edition covers.
(() => {
  const windows = document.querySelectorAll(
    '.directory-print, [data-pond-window]'
  );
  if (!windows.length) return;
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const source =
    document.currentScript?.dataset.canvasModule || '/js/pond-canvas.js';
  const nursery = [
    { style: 'kohaku', phase: 1.42, depth: 0.33, size: 0.87 },
    { style: 'showa', phase: 3.83, depth: 0.56, size: 0.73 },
    { style: 'platinum', phase: 5.47, depth: 0.72, size: 0.57 },
  ];
  for (const host of windows) {
    const canvas = document.createElement('canvas');
    canvas.setAttribute('aria-hidden', 'true');
    Object.assign(canvas.style, {
      position: 'absolute',
      inset: '0',
      width: '100%',
      height: '100%',
      pointerEvents: 'none',
      zIndex: '0',
    });
    const fish = nursery.map((seed) => ({
      ...seed,
      x: 0,
      z: 0,
      heading: 0,
      speed: 0.5,
      turn: 0,
      effort: 0.45,
      beatPhase: seed.phase,
      bank: 0,
    }));
    const waves = [];
    let scene,
      pending = false,
      failed = false,
      visible = false,
      frame = 0,
      previous = 0,
      time = 0;
    let worldW = 10,
      worldH = 4,
      w = 0,
      h = 0;
    function place(j, dt) {
      const f = fish[j],
        age = time * (0.125 + 0.016 * j) + f.phase;
      const rx = worldW * (0.26 - 0.024 * j),
        rz = worldH * (0.2 + 0.03 * j);
      const swing = age * 0.69 + 0.75 * j;
      f.x =
        worldW * (0.02 + 0.075 * j) +
        rx * Math.cos(age) +
        worldW * 0.045 * Math.sin(swing);
      f.z =
        worldH * (j === 1 ? -0.13 : 0.06) +
        rz * Math.sin(age) +
        worldH * 0.047 * Math.cos(age * 1.61);
      const dx = -rx * Math.sin(age) + worldW * 0.045 * 0.69 * Math.cos(swing);
      const dz =
        rz * Math.cos(age) - worldH * 0.047 * 1.61 * Math.sin(age * 1.61);
      const angle = Math.atan2(dz, dx);
      const yaw = Math.atan2(
        Math.sin(angle - f.heading),
        Math.cos(angle - f.heading)
      );
      f.turn = dt ? Math.max(-1, Math.min(1, (yaw / dt) * 0.55)) : 0;
      f.heading = angle;
      f.speed = Math.hypot(dx, dz) * (0.125 + 0.016 * j);
      f.effort = 0.38 + 0.16 * Math.sin(age * 1.75);
      f.beatPhase += dt * (2 + f.speed * 0.92);
      f.bank = f.turn * 0.12;
    }
    function draw(dt) {
      for (let j = 0; j < fish.length; j++) place(j, dt);
      while (waves.length && time - waves[0].at > 3.1) waves.shift();
      scene.render(time, waves, []);
    }
    function stop() {
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
      previous = 0;
    }
    function resize() {
      const width = host.clientWidth,
        height = host.clientHeight;
      if (!scene || width <= 0 || height <= 0 || (w === width && h === height))
        return;
      w = width;
      h = height;
      // Keep each koi in scale as the header narrows or becomes a full-height cover.
      worldH = Math.max(3.1, Math.min(6.2, (8.3 * h) / w));
      worldW = (worldH * w) / h;
      scene.resize(w, h, worldW, worldH);
      draw(0);
    }
    function tick(now) {
      frame = 0;
      if (!visible || document.hidden || motion.matches || !scene) return;
      const dt = previous
        ? Math.min(0.06, Math.max(0, (now - previous) / 1000))
        : 0;
      previous = now;
      time += dt;
      draw(dt);
      frame = requestAnimationFrame(tick);
    }
    async function sync() {
      stop();
      if (!visible || document.hidden || motion.matches) {
        canvas.hidden = motion.matches;
        return;
      }
      if (!scene && !pending && !failed) {
        pending = true;
        try {
          const { createCanvasPond } = await import(source);
          const next = createCanvasPond(canvas, fish);
          await next.ready;
          scene = next;
          host.prepend(canvas);
        } catch {
          failed = true;
        } finally {
          pending = false;
        }
      }
      if (!scene || !visible || document.hidden || motion.matches) return;
      canvas.hidden = false;
      host.classList.add('pond-window-ready');
      resize();
      if (!frame) frame = requestAnimationFrame(tick);
    }
    const observer =
      'IntersectionObserver' in window
        ? new IntersectionObserver(([entry]) => {
            visible = entry.isIntersecting;
            sync();
          })
        : null;
    if (observer) observer.observe(host);
    else {
      visible = true;
      sync();
    }
    if ('ResizeObserver' in window) new ResizeObserver(resize).observe(host);
    else window.addEventListener('resize', resize, { passive: true });
    host.addEventListener(
      'pointerdown',
      (event) => {
        if (!visible || !scene || motion.matches || event.button !== 0) return;
        const rect = host.getBoundingClientRect();
        waves.push({
          x: ((event.clientX - rect.left) / w - 0.5) * worldW,
          z: ((event.clientY - rect.top) / h - 0.5) * worldH,
          at: time,
          strength: 0.7,
        });
        if (waves.length > 4) waves.shift();
      },
      { passive: true }
    );
    motion.addEventListener('change', sync);
    document.addEventListener('visibilitychange', sync);
    window.addEventListener('pagehide', stop);
    window.addEventListener('pageshow', sync);
  }
})();
