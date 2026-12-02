// Small illustrated ponds used in directory mastheads and daily edition covers.
(() => {
  'use strict';

  const hosts = document.querySelectorAll('.directory-print, [data-pond-window]');
  if (!hosts.length) return;
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const tau = Math.PI * 2;

  // Draw the bed once per size. Its translucent pigments let the cover photograph show through.
  function paintWater(ctx, w, h) {
    const wash = ctx.createLinearGradient(0, h, w, 0);
    wash.addColorStop(0, 'rgba(11,40,35,.91)');
    wash.addColorStop(.54, 'rgba(35,77,63,.88)');
    wash.addColorStop(1, 'rgba(58,92,70,.89)');
    ctx.fillStyle = wash;
    ctx.fillRect(0, 0, w, h);
    let seed = 7729;
    const sample = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
    // Sediment and short brush marks, with a little open water around the fish.
    for (let i = 0; i < 78; i++) {
      const x = sample() * w, y = sample() * h;
      const r = Math.max(.6, h * (.003 + sample() ** 3 * .04));
      ctx.beginPath();
      ctx.ellipse(x, y, r, r * (.2 + sample() * .5), -.4 + sample() * .45, 0, tau);
      ctx.fillStyle = i % 3 ? 'rgba(183,191,144,.12)' : 'rgba(9,41,36,.23)';
      ctx.fill();
    }
    ctx.lineCap = 'round';
    for (let i = 0; i < 8; i++) {
      const x = w * (.85 + sample() * .19), base = h * (1.08 + sample() * .15);
      const height = h * (.35 + sample() * .44), lean = height * (.25 + sample() * .45);
      ctx.beginPath();
      ctx.moveTo(x, base);
      ctx.quadraticCurveTo(x - lean * .8, base - height * .75, x - lean, base - height);
      ctx.quadraticCurveTo(x - lean * .65, base - height * .77, x + h * .015, base);
      ctx.fillStyle = i % 4 ? 'rgba(14,47,36,.5)' : 'rgba(176,184,123,.27)';
      ctx.fill();
    }
  }

  const skins = [
    { body: '#e2dab3', fins: '#c7c7a0', ink: '#ce6137', fleck: '#846f50' },
    { body: '#be673e', fins: '#c48c61', ink: '#e5c496', fleck: '#554e3a' },
    { body: '#b3c0a4', fins: '#94aa93', ink: '#566c5d', fleck: '#819580' }
  ];
  function paintFish(ctx, x, y, direction, size, wave, skin) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(direction);
    ctx.scale(size, size);
    const bend = .22 * Math.sin(wave);
    const tail = bend * 1.9;
    ctx.fillStyle = skin.fins;
    ctx.globalAlpha = .82;
    ctx.beginPath();
    ctx.moveTo(-.56, bend * .58);
    ctx.bezierCurveTo(-.82, bend * .82 - .03, -.94, tail - .26, -1.13, tail - .24);
    ctx.quadraticCurveTo(-1.02, tail - .045, -.95, tail);
    ctx.quadraticCurveTo(-1.09, tail + .11, -1.12, tail + .25);
    ctx.bezierCurveTo(-.92, tail + .21, -.77, bend * .69, -.56, bend * .58);
    ctx.fill();
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(.28, side * .12);
      ctx.quadraticCurveTo(.24, side * .31, .015, side * (.365 + .032 * Math.cos(wave)));
      ctx.quadraticCurveTo(-.025, side * .25, .11, side * .12);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.beginPath();
    ctx.moveTo(.73, .005);
    ctx.bezierCurveTo(.72, -.17, .4, -.23, .17, -.222);
    ctx.bezierCurveTo(-.18, -.22, -.5, bend * .3 - .08, -.74, bend * .8);
    ctx.bezierCurveTo(-.52, bend * .4 + .08, -.19, .21, .12, .23);
    ctx.bezierCurveTo(.39, .248, .72, .16, .73, .005);
    ctx.closePath();
    ctx.fillStyle = skin.body;
    ctx.fill();
    ctx.save();
    ctx.clip();
    // Uneven-edged pigment islands follow the spine and wrap over the flanks.
    for (let i = 0; i < 4; i++) {
      ctx.save();
      ctx.translate(.53 - .28 * i, i % 2 ? .07 : -.095);
      ctx.rotate(i * .66);
      ctx.scale(1 - i * .08, .98 - i * .08);
      ctx.beginPath();
      ctx.moveTo(-.14, -.07);
      ctx.bezierCurveTo(-.08, -.12, .03, -.19, .09, -.13);
      ctx.bezierCurveTo(.17, -.1, .08, -.035, .14, .03);
      ctx.bezierCurveTo(.19, .14, .04, .135, -.036, .12);
      ctx.bezierCurveTo(-.15, .13, -.08, .04, -.14, -.07);
      ctx.fillStyle = i === 2 ? skin.fleck : skin.ink;
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
    ctx.strokeStyle = 'rgba(51,60,43,.43)';
    ctx.lineWidth = .012;
    ctx.beginPath();
    ctx.moveTo(.15, .01);
    ctx.quadraticCurveTo(-.06, -.004, -.22, bend * .15);
    ctx.stroke();
    ctx.fillStyle = '#263a30';
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(.53, side * .126, .026, .018, side * -.3, 0, tau);
      ctx.fill();
    }
    ctx.restore();
  }

  function mount(host) {
    if (host.querySelector('canvas.pond-window-canvas')) return;
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    const bed = document.createElement('canvas');
    const bedCtx = bed.getContext('2d');
    if (!ctx || !bedCtx) return;
    canvas.className = 'pond-window-canvas';
    canvas.setAttribute('aria-hidden', 'true');
    canvas.style.cssText = 'position:absolute;inset:0;display:block;width:100%;height:100%;pointer-events:none;z-index:0';
    if (getComputedStyle(host).position === 'static') host.style.position = 'relative';
    host.prepend(canvas);

    let w = 0, h = 0, ratio = 0, visible = false;
    let elapsed = 0, last = 0, frame = 0, timer = 0;
    const touches = [];
    function draw() {
      if (!w || !h) return;
      ctx.clearRect(0, 0, w, h);
      ctx.drawImage(bed, 0, 0, w, h);
      const compact = w < 175;
      const unit = compact ? Math.min(w * .17, h * .27) : Math.min(w * .083, h * .235);
      for (let i = compact ? 1 : 2; i >= 0; i--) {
        const phase = elapsed * [.21, -.255, .154][i] + [.32, 2.57, 4.01][i];
        const sign = i === 1 ? -1 : 1;
        const rx = w * [.282, .244, .234][i], ry = h * [.214, .203, .177][i];
        const x = w * (compact ? .54 : .55) + rx * Math.cos(phase);
        const y = h * [.48, .625, .41][i] + ry * Math.sin(phase);
        const direction = Math.atan2(sign * ry * Math.cos(phase), -sign * rx * Math.sin(phase));
        paintFish(ctx, x, y, direction, unit * [1, .74, .58][i], elapsed * (3.0 + .38 * i) + i, skins[i]);
      }
      // Broken concentric strokes catch the light, like water rings in a woodblock print.
      const ring = (x, y, r, alpha, offset) => {
        ctx.strokeStyle = 'rgba(216,221,177,' + alpha + ')';
        ctx.lineWidth = Math.max(.55, h * .004);
        ctx.beginPath();
        ctx.ellipse(x, y, r, r * .54, -.16, offset, offset + Math.PI * 1.48);
        ctx.stroke();
      };
      const cycle = (elapsed * .14 + .32) % 1;
      for (let i = 0; i < 3; i++) {
        const age = (cycle + .26 * i) % 1;
        ring(w * .82, h * .72, (age + .09) * h * .41, .28 * Math.sin(age * Math.PI), -.7 + i);
      }
      for (let i = touches.length - 1; i >= 0; i--) {
        const wave = touches[i], age = (elapsed - wave.start) / 2.2;
        if (age >= 1) { touches.splice(i, 1); continue; }
        ring(wave.x, wave.y, 1 + age * h * .48, .52 * (1 - age), -.7);
        if (age > .18) ring(wave.x, wave.y, 1 + (age - .18) * h * .45, .32 * (1 - age), .65);
      }
    }

    function stop() {
      cancelAnimationFrame(frame);
      clearTimeout(timer);
      frame = timer = last = 0;
    }
    const animated = () => visible && !document.hidden && !motion.matches;
    function tick(now) {
      frame = 0;
      if (!animated()) return;
      if (last) elapsed += Math.min((now - last) / 1000, .12);
      last = now;
      draw();
      timer = setTimeout(() => { timer = 0; if (animated()) frame = requestAnimationFrame(tick); }, 30);
    }
    function sync() {
      stop();
      if (!visible || document.hidden) return;
      draw();
      if (animated()) frame = requestAnimationFrame(tick);
    }
    function resize() {
      const width = host.clientWidth, height = host.clientHeight;
      const dpi = Math.min(window.devicePixelRatio || 1, 1.75, 1200 / Math.max(width, 1));
      if (!width || !height || (width === w && height === h && dpi === ratio)) return;
      w = width; h = height; ratio = dpi;
      canvas.width = bed.width = Math.max(1, Math.round(w * ratio));
      canvas.height = bed.height = Math.max(1, Math.round(h * ratio));
      ctx.setTransform(canvas.width / w, 0, 0, canvas.height / h, 0, 0);
      bedCtx.setTransform(bed.width / w, 0, 0, bed.height / h, 0, 0);
      paintWater(bedCtx, w, h);
      if (visible && !document.hidden) draw();
    }
    function observeVisibility(inView) {
      if (visible === inView) return;
      visible = inView;
      if (visible) { resize(); host.classList.add('pond-window-ready'); }
      sync();
    }
    const bounds = host.getBoundingClientRect();
    observeVisibility(bounds.bottom > 0 && bounds.top < innerHeight && bounds.right > 0 && bounds.left < innerWidth);
    if ('ResizeObserver' in window) new ResizeObserver(resize).observe(host);
    else window.addEventListener('resize', resize, { passive: true });
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(entries => observeVisibility(entries[0].isIntersecting)).observe(host);
    } else {
      const check = () => { const r = host.getBoundingClientRect(); observeVisibility(r.bottom > 0 && r.top < innerHeight); };
      window.addEventListener('scroll', check, {passive:true});
      window.addEventListener('resize', check, {passive:true});
    }
    host.addEventListener('pointerdown', event => {
      if (!animated() || (event.pointerType === 'mouse' && event.button !== 0)) return;
      const rect = host.getBoundingClientRect();
      touches.push({x:event.clientX - rect.left, y:event.clientY - rect.top, start:elapsed});
      if (touches.length > 3) touches.shift();
    }, {passive:true});
    document.addEventListener('visibilitychange', sync);
    motion.addEventListener('change', sync);
    window.addEventListener('pagehide', stop);
    window.addEventListener('pageshow', sync);
  }
  hosts.forEach(mount);
})();
