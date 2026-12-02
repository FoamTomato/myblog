// Small windows share the pond's free-swimming model and ink brushes.
(() => {
  const hosts = document.querySelectorAll(
    '.directory-print, [data-pond-window]'
  );
  if (!hosts.length) return;
  const source =
    document.currentScript?.dataset.canvasModule || '/js/pond-canvas.js';
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  for (const host of hosts) {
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
    let motion,
      scene,
      pending = false,
      failed = false,
      visible = false,
      frame = 0,
      last = 0,
      time = 0;
    let w = 0,
      h = 0,
      worldW = 1,
      worldH = 1;
    function resize() {
      if (!scene || !host.clientWidth || !host.clientHeight) return;
      if (w === host.clientWidth && h === host.clientHeight) return;
      w = host.clientWidth;
      h = host.clientHeight;
      worldH = Math.max(3.1, Math.min(6.8, (8.3 * h) / w));
      worldW = (worldH * w) / h;
      motion.resize(w, h, worldW, worldH);
      scene.resize(w, h, worldW, worldH);
      scene.render(time, motion.rings, motion.food);
    }
    function stop() {
      cancelAnimationFrame(frame);
      frame = 0;
      last = 0;
    }
    function tick(now) {
      frame = 0;
      if (!visible || document.hidden || reduced.matches || !scene) return;
      const duration = last ? Math.min(0.085, (now - last) / 1000) : 0;
      for (let left = duration; left > 0;) {
        const step = Math.min(left, 1 / 45);
        time += step;
        motion.step(step, time);
        left -= step;
      }
      last = now;
      scene.render(time, motion.rings, motion.food);
      frame = requestAnimationFrame(tick);
    }
    async function sync() {
      stop();
      if (!visible || document.hidden) return;
      if (!scene && !pending && !failed) {
        pending = true;
        try {
          const { createCanvasPond, createPondMotion } = await import(source);
          motion = createPondMotion(true);
          const next = createCanvasPond(canvas, motion.fish);
          await next.ready;
          motion.useShelters(next.shelters);
          scene = next;
          host.prepend(canvas);
          resize();
        } catch {
          failed = true;
        } finally {
          pending = false;
        }
      }
      if (!scene || !visible || document.hidden) return;
      host.classList.add('pond-window-ready');
      resize();
      if (!reduced.matches && !frame) frame = requestAnimationFrame(tick);
    }
    const observer =
      'IntersectionObserver' in window
        ? new IntersectionObserver(([e]) => {
            visible = e.isIntersecting;
            sync();
          })
        : null;
    if (observer) observer.observe(host);
    else {
      visible = true;
      sync();
    }
    const sizes =
      'ResizeObserver' in window ? new ResizeObserver(resize) : null;
    if (sizes) sizes.observe(host);
    else window.addEventListener('resize', resize, { passive: true });
    host.addEventListener(
      'pointerdown',
      (e) => {
        if (!visible || !scene || reduced.matches || e.button !== 0) return;
        const r = host.getBoundingClientRect();
        motion.touch(
          (e.clientX - r.left) / r.width,
          (e.clientY - r.top) / r.height
        );
      },
      { passive: true }
    );
    reduced.addEventListener('change', sync);
    document.addEventListener('visibilitychange', sync);
    window.addEventListener('pagehide', (e) => {
      stop();
      if (!e.persisted) {
        observer?.disconnect();
        sizes?.disconnect();
        scene?.dispose();
      }
    });
    window.addEventListener('pageshow', sync);
  }
})();
