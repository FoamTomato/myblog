// Paint a layered cel-animation pond. Only the spine, surface light and interactions change per frame.
export function createCanvasPond(canvas, fish) {
  const ctx = canvas.getContext('2d', { alpha: false });
  if (!ctx) throw new Error('Canvas is unavailable');
  const bed = document.createElement('canvas');
  let width = 1,
    height = 1,
    worldW = 1,
    worldH = 1;
  const tau = 2 * Math.PI;
  const sprites = new Map();
  let pondBed = null,
    bank = null,
    disposed = false,
    ratio = 1;
  let previousTime = 0,
    previousRings = [],
    previousFood = [],
    painted = false;
  function cover(context, image) {
    const scale = Math.max(
      width / image.naturalWidth,
      height / image.naturalHeight
    );
    const w = image.naturalWidth * scale,
      h = image.naturalHeight * scale;
    context.drawImage(
      image,
      (width - w) * (width < 620 ? 0.78 : 0.58),
      (height - h) * 0.52,
      w,
      h
    );
  }
  function paintBed() {
    const c = bed.getContext('2d');
    c.setTransform(bed.width / width, 0, 0, bed.height / height, 0, 0);
    const g = c.createLinearGradient(0, 0, width, height * 0.55);
    g.addColorStop(0, '#0b2929');
    g.addColorStop(0.5, '#1e493f');
    g.addColorStop(1, '#52715b');
    c.fillStyle = g;
    c.fillRect(0, 0, width, height);
    let seed = 1703;
    const random = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    if (pondBed) {
      cover(c, pondBed);
      return;
    }
    for (let i = 0; i < 200; i++) {
      const x = width * Math.pow(random(), 0.5),
        y = random() * height,
        r = height * (0.005 + random() * 0.022);
      c.beginPath();
      c.ellipse(x, y, r, r * (0.42 + random() * 0.4), random() * 3, 0, tau);
      c.fillStyle =
        random() > 0.45 ? 'rgba(128,138,106,.21)' : 'rgba(19,44,42,.22)';
      c.fill();
    }
  }
  function paintPlaceholder(f, index, time, unit) {
    const s = unit * f.size,
      wiggle = Math.sin(time * (4.3 + f.speed * 1.35) + index) * 0.32;
    ctx.save();
    ctx.translate((f.x / worldW + 0.5) * width, (f.z / worldH + 0.5) * height);
    ctx.rotate(f.heading);
    ctx.scale(s, s);
    ctx.shadowColor = 'rgba(5,27,26,.5)';
    ctx.shadowBlur = s * 0.08;
    ctx.shadowOffsetY = s * 0.09;
    ctx.fillStyle = 'rgba(203,202,165,.79)';
    ctx.beginPath();
    ctx.moveTo(-0.76, 0);
    ctx.quadraticCurveTo(-1.15, wiggle - 0.06, -1.48, wiggle - 0.34);
    ctx.quadraticCurveTo(-1.47, wiggle, -1.3, wiggle + 0.035);
    ctx.quadraticCurveTo(-1.46, wiggle + 0.18, -1.43, wiggle + 0.35);
    ctx.quadraticCurveTo(-1.04, wiggle + 0.13, -0.76, 0);
    ctx.fill();
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(0.37, side * 0.12);
      ctx.quadraticCurveTo(
        0.31,
        side * 0.48,
        -0.14,
        side * (0.64 + 0.04 * Math.sin(time * 3 + index))
      );
      ctx.quadraticCurveTo(-0.12, side * 0.4, 0.1, side * 0.18);
      ctx.fill();
    }
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;
    ctx.beginPath();
    ctx.moveTo(1.12, 0);
    ctx.bezierCurveTo(1.16, -0.21, 0.73, -0.37, 0.32, -0.345);
    ctx.bezierCurveTo(
      -0.19,
      -0.355,
      -0.71,
      -0.17 + wiggle * 0.3,
      -0.98,
      wiggle * 0.55
    );
    ctx.bezierCurveTo(-0.68, 0.18 + wiggle * 0.3, -0.15, 0.39, 0.32, 0.345);
    ctx.bezierCurveTo(0.8, 0.35, 1.16, 0.17, 1.12, 0);
    ctx.closePath();
    const body = ctx.createLinearGradient(0, -0.36, 0, 0.36);
    body.addColorStop(0, '#939b86');
    body.addColorStop(0.38, '#f7e9c8');
    body.addColorStop(0.68, '#e0d6b2');
    body.addColorStop(1, '#9a9e87');
    ctx.fillStyle = body;
    ctx.fill();
    ctx.save();
    ctx.clip();
    if (f.style !== 'platinum') {
      [
        [0.82, -0.13, 0.28, 0.24],
        [0.44, 0.18, 0.28, 0.21],
        [0.04, -0.1, 0.24, 0.31],
        [-0.41, 0.08, 0.19, 0.2],
      ].forEach(([x, y, rx, ry], k) => {
        ctx.fillStyle =
          k === 1 && f.style === 'showa'
            ? '#302f29'
            : k % 2
              ? '#d2572b'
              : '#bc4322';
        ctx.beginPath();
        ctx.ellipse(x, y, rx, ry, 0.4 + k, 0, tau);
        ctx.fill();
      });
    }
    ctx.strokeStyle = 'rgba(94,85,57,.19)';
    ctx.lineWidth = 0.009;
    for (let j = -6; j < 6; j++)
      for (let k = -2; k < 3; k++) {
        ctx.beginPath();
        ctx.arc(j * 0.116, 0.1 * k + (j % 2) * 0.045, 0.064, -0.95, 0.95);
        ctx.stroke();
      }
    ctx.restore();
    ctx.fillStyle = '#262e27';
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(0.86, 0.22 * side, 0.043, 0.028, -0.28 * side, 0, tau);
      ctx.fill();
    }
    ctx.restore();
  }
  // The exported artwork is already trimmed. Pre-bake its shadow only once.
  function prepareSprite(sprite, style) {
    const shadow = document.createElement('canvas');
    shadow.width = 142;
    shadow.height = Math.max(
      24,
      Math.round((shadow.width * sprite.height) / sprite.width)
    );
    const sh = shadow.getContext('2d');
    sh.filter = 'blur(2px)';
    sh.drawImage(sprite, 4, 4, shadow.width - 8, shadow.height - 8);
    sh.filter = 'none';
    sh.globalCompositeOperation = 'source-in';
    sh.fillStyle = '#1c3d37';
    sh.fillRect(0, 0, shadow.width, shadow.height);
    const body = document.createElement('canvas');
    const w = (body.width = sprite.width),
      h = (body.height = sprite.height);
    const bodyCtx = body.getContext('2d');
    bodyCtx.drawImage(sprite, 0, 0);
    // Each cel has two pectorals painted outside the flank. Cut along the shoulder,
    // retaining a little pigment on both sides of the joint to hide the seam in motion.
    const edges =
      style === 'kohaku'
        ? [0.228, 0.262, 0.824, 0.783]
        : style === 'showa'
          ? [0.218, 0.259, 0.835, 0.782]
          : [0.219, 0.25, 0.831, 0.794];
    const fins = [-1, 1].map((side, index) => {
      const x = Math.floor(w * 0.672),
        end = Math.ceil(w * 0.85);
      const a = edges[index * 2] * h,
        b = edges[index * 2 + 1] * h;
      function shape(offset) {
        const outline = new Path2D();
        outline.moveTo(x, a + offset);
        outline.quadraticCurveTo(w * 0.765, a + offset, end, b + offset);
        outline.lineTo(end, side < 0 ? 0 : h);
        outline.lineTo(x, side < 0 ? 0 : h);
        outline.closePath();
        return outline;
      }
      const cel = document.createElement('canvas');
      const y = side < 0 ? 0 : Math.floor(Math.min(a, b) - 4);
      cel.width = end - x;
      cel.height = side < 0 ? Math.ceil(Math.max(a, b) + 4) : h - y;
      const pen = cel.getContext('2d');
      pen.translate(-x, -y);
      pen.clip(shape(-2 * side));
      pen.drawImage(sprite, 0, 0);
      bodyCtx.globalCompositeOperation = 'destination-out';
      bodyCtx.fill(shape(0.3 * side));
      return { cel, x, y, hingeX: w * 0.803, hingeY: (a + b) * 0.5, side };
    });
    return { sprite: body, shadow, fins };
  }
  function loadImage(src, ready) {
    return new Promise((resolve) => {
      const image = new Image();
      image.decoding = 'async';
      image.onerror = () => resolve();
      image.onload = () => {
        if (!disposed) {
          ready(image);
          if (painted) render(previousTime, previousRings, previousFood);
        }
        resolve();
      };
      image.src = src;
    });
  }
  const assets = [
    loadImage('/img/pond-bed.webp', (image) => {
      pondBed = image;
      paintBed();
    }),
    loadImage('/img/pond-bank.webp', (image) => {
      bank = image;
    }),
  ];
  for (const style of new Set(fish.map((f) => f.style))) {
    if (['kohaku', 'platinum', 'showa'].includes(style))
      assets.push(
        loadImage('/img/koi-' + style + '.webp', (image) =>
          sprites.set(style, prepareSprite(image, style))
        )
      );
  }
  const ready = Promise.all(assets);
  const strips = 20,
    spine = new Float64Array(strips + 1);
  function paintFish(f, index, time, unit) {
    const size = f.size * unit,
      texture = sprites.get(f.style);
    if (!texture) {
      paintPlaceholder(f, index, time, unit);
      return;
    }
    const { sprite, shadow, fins } = texture,
      length = 2.71 * size,
      halfHeight = ((length * sprite.height) / sprite.width) * 0.5;
    const depth = f.depth ?? 0.45,
      effort = f.effort ?? 0.45,
      phase = f.beatPhase ?? time * 4.65 + index * 1.8;
    const turn = clamp(f.turn ?? 0, -1, 1),
      stripWidth = length / strips,
      sourceWidth = sprite.width / strips;
    const x = (f.x / worldW + 0.5) * width,
      z = (f.z / worldH + 0.5) * height;
    ctx.save();
    ctx.translate(x, z);
    ctx.rotate(f.heading);
    // Integrate the local tangents from the rigid snout back toward the flexible tail.
    spine[strips] = 0;
    for (let n = strips - 1; n >= 0; n--) {
      const rear = 1 - (n + 0.5) / strips,
        envelope = rear ** 1.84;
      const slope =
        envelope *
        ((0.15 + 0.55 * effort) * Math.sin(phase - rear * 5.9) - 0.93 * turn);
      spine[n] = spine[n + 1] - stripWidth * slope;
    }
    ctx.globalAlpha = 0.12 + 0.14 * (1 - depth);
    for (let part = 0; part < 5; part++) {
      const start = part / 5,
        bend = spine[part * 4];
      ctx.drawImage(
        shadow,
        start * shadow.width,
        0,
        shadow.width / 5,
        shadow.height,
        -length * 0.55 + length * start + size * 0.09,
        -halfHeight + size * (0.12 + 0.2 * depth) + bend,
        length / 5 + 0.4,
        2 * halfHeight
      );
    }
    ctx.globalAlpha = 0.99 - 0.15 * depth;
    const peck = Math.max(0, 1 - (time - (f.peckAt ?? -10)) / 0.42);
    const finPhase = time * (1.45 + effort * 0.44) + index * 1.47;
    const artScale = length / sprite.width;
    for (const fin of fins) {
      const side = fin.side;
      const stroke = Math.sin(finPhase + side * 0.7);
      ctx.save();
      ctx.translate(
        -length * 0.55 + fin.hingeX * artScale,
        -halfHeight + fin.hingeY * artScale + spine[16]
      );
      ctx.rotate(side * (0.095 + 0.16 * stroke + 0.11 * effort) + turn * 0.13);
      ctx.scale(artScale, artScale * (0.86 + 0.16 * stroke + peck * 0.13));
      ctx.drawImage(fin.cel, fin.x - fin.hingeX, fin.y - fin.hingeY);
      ctx.restore();
    }
    for (let n = 0; n < strips; n++) {
      const start = -length * 0.55 + n * stripWidth;
      const slope = (spine[n + 1] - spine[n]) / stripWidth;
      const margin = n === strips - 1 ? 0 : 0.38;
      ctx.save();
      const tail = Math.max(0, 1 - n / (strips * 0.32));
      const fold =
        1 -
        tail *
          tail *
          (0.12 + 0.12 * Math.cos(phase - 1.8) + Math.abs(turn) * 0.1);
      ctx.transform(1, slope, 0, Math.cos(f.bank ?? 0) * fold, start, spine[n]);
      ctx.drawImage(
        sprite,
        n * sourceWidth,
        0,
        Math.min(
          sourceWidth + (margin * sourceWidth) / stripWidth,
          sprite.width - n * sourceWidth
        ),
        sprite.height,
        0,
        -halfHeight,
        stripWidth + margin,
        2 * halfHeight
      );
      ctx.restore();
    }
    // A small change in the gill line and mouth punctuates the feeding hold.
    const breath = 0.5 + 0.5 * Math.sin(time * 2.15 + index);
    ctx.strokeStyle = 'rgba(76,55,42,' + (0.2 + 0.09 * breath) + ')';
    ctx.lineWidth = Math.max(0.45, size * 0.009);
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(length * 0.302, side * halfHeight * 0.22);
      ctx.quadraticCurveTo(
        length * (0.294 - 0.005 * breath),
        side * halfHeight * 0.39,
        length * 0.267,
        side * halfHeight * 0.45
      );
      ctx.stroke();
    }
    if (peck > 0) {
      ctx.fillStyle = 'rgba(74,50,40,' + 0.52 * peck + ')';
      ctx.beginPath();
      ctx.ellipse(
        length * 0.436,
        0,
        Math.max(0.7, peck * size * 0.037),
        Math.max(0.55, peck * size * 0.026),
        0,
        0,
        tau
      );
      ctx.fill();
    }
    ctx.restore();
  }
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  function render(time, rings = [], food = []) {
    if (disposed) return;
    previousTime = time;
    previousRings = rings;
    previousFood = food;
    painted = true;
    const unit = height / worldH;
    ctx.drawImage(bed, 0, 0, width, height);
    for (let i = 0; i < fish.length; i++) paintFish(fish[i], i, time, unit);
    // Short, tapered reflection marks breathe independently over the shallows.
    // The outer edges remain open like ink lines on an animation background.
    for (let i = 0; i < 9; i++) {
      const cycle = (time * (0.12 + 0.007 * (i % 3)) + i * 0.309) % 1;
      const glow = Math.sin(cycle * Math.PI) ** 3;
      const x = width * (0.16 + 0.79 * ((i * 0.382 + 0.24) % 1)) + 7 * cycle;
      const y =
        height * (0.075 + 0.83 * ((i * 0.619 + 0.39) % 1)) +
        2.5 * Math.sin(time * 0.63 + i);
      const span = Math.min(width * 0.029, 23) * (0.3 + glow);
      ctx.fillStyle = 'rgba(202,236,204,' + 0.22 * glow + ')';
      ctx.beginPath();
      ctx.moveTo(x - span, y);
      ctx.quadraticCurveTo(x, y - 2.7, x + span, y - 0.6);
      ctx.quadraticCurveTo(x, y - 0.7, x - span, y);
      ctx.fill();
    }
    ctx.lineWidth = 1.05;
    for (const crumb of food) {
      const x = (crumb.x / worldW + 0.5) * width,
        y = (crumb.z / worldH + 0.5) * height;
      const age = Math.max(0, time - (crumb.at ?? time)),
        landing = Math.min(1, age / 0.32);
      const lift = (1 - landing) * (1 - landing) * unit * 0.19;
      const r = Math.max(1.7, 0.034 * unit);
      const bob = Math.sin(age * 3.3 + crumb.x * 1.6) * Math.min(1.1, r * 0.35);
      ctx.fillStyle = 'rgba(22,52,46,.28)';
      ctx.beginPath();
      ctx.ellipse(x + 1, y + 1, r * 1.19, r * 0.68, -0.3, 0, tau);
      ctx.fill();
      ctx.fillStyle = '#ac7649';
      ctx.beginPath();
      ctx.ellipse(x, y - lift + bob, r, r * 0.8, -0.3, 0, tau);
      ctx.fill();
      ctx.fillStyle = '#f4d095';
      ctx.beginPath();
      ctx.arc(
        x - r * 0.23,
        y - lift + bob - r * 0.3,
        Math.max(0.5, r * 0.29),
        0,
        tau
      );
      ctx.fill();
    }
    for (const r of rings) {
      const age = time - r.at;
      if (age < 0 || age > 5) continue;
      ctx.strokeStyle =
        'rgba(225,236,209,' +
        0.31 * (r.strength ?? 1) * Math.exp(-age * 1.25) +
        ')';
      if (r.heading != null) {
        const reach = unit * (0.065 + age * 0.54);
        ctx.save();
        ctx.translate(
          (r.x / worldW + 0.5) * width,
          (r.z / worldH + 0.5) * height
        );
        ctx.rotate(r.heading);
        for (const side of [-1, 1]) {
          ctx.beginPath();
          ctx.moveTo(-reach * 0.12, side * reach * 0.14);
          ctx.quadraticCurveTo(
            -reach * 0.39,
            side * reach * 0.53,
            -reach,
            side * reach * 0.67
          );
          ctx.stroke();
        }
        ctx.restore();
        continue;
      }
      ctx.beginPath();
      ctx.ellipse(
        (r.x / worldW + 0.5) * width,
        (r.z / worldH + 0.5) * height,
        Math.max(1, age * 0.95 * unit),
        Math.max(1, age * 0.9 * unit),
        -0.13,
        0,
        tau
      );
      ctx.stroke();
      if ((r.strength ?? 1) > 0.6 && age > 0.13) {
        const radius = (age - 0.12) * 0.86 * unit;
        ctx.beginPath();
        ctx.ellipse(
          (r.x / worldW + 0.5) * width,
          (r.z / worldH + 0.5) * height,
          radius,
          radius * 0.91,
          -0.13,
          0.25,
          2.58
        );
        ctx.stroke();
      }
    }
    // Repaint the transparent bank and lilies in front so a passing koi disappears beneath them.
    if (bank) cover(ctx, bank);
  }
  return {
    resize(w, h, ww, wh, quality = 1) {
      const oldWidth = bed.width,
        oldHeight = bed.height;
      width = w;
      height = h;
      worldW = ww;
      worldH = wh;
      ratio = Math.min(1.5, devicePixelRatio || 1, 1600 / w) * quality;
      canvas.width = Math.max(1, Math.round(w * ratio));
      canvas.height = Math.max(1, Math.round(h * ratio));
      ctx.setTransform(canvas.width / w, 0, 0, canvas.height / h, 0, 0);
      if (oldWidth !== canvas.width || oldHeight !== canvas.height) {
        bed.width = canvas.width;
        bed.height = canvas.height;
        paintBed();
      }
    },
    ready,
    render,
    dispose() {
      disposed = true;
      pondBed = bank = null;
      sprites.clear();
      bed.width = bed.height = 1;
      previousRings = [];
      previousFood = [];
    },
  };
}
