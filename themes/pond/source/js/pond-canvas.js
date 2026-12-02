// Low-GPU path. Shares the movement, food and ripple simulation with the 3D renderer.
export function createCanvasPond(canvas, fish) {
  const ctx = canvas.getContext('2d', { alpha: false });
  if (!ctx) throw new Error('Canvas is unavailable');
  const bed = document.createElement('canvas');
  let width = 1,
    height = 1,
    worldW = 1,
    worldH = 1;
  const tau = 2 * Math.PI;
  function paintBed() {
    const c = bed.getContext('2d');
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
  function paintKoi(f, index, time, unit) {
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
  return {
    resize(w, h, ww, wh) {
      worldW = ww;
      worldH = wh;
      width = w;
      height = h;
      const ratio = Math.min(1.25, devicePixelRatio || 1, 1400 / w);
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      bed.width = w;
      bed.height = h;
      paintBed();
    },
    render(time, rings, food) {
      const unit = height / worldH;
      ctx.drawImage(bed, 0, 0);
      fish.forEach((f, i) => paintKoi(f, i, time, unit));
      ctx.lineWidth = 0.8;
      for (let i = 0; i < 8; i++) {
        ctx.strokeStyle = 'rgba(200,222,174,.09)';
        ctx.beginPath();
        for (let x = width * 0.25; x < width + 24; x += 24) {
          const y =
            height * (0.07 + 0.125 * i) +
            7 * Math.sin(x * 0.013 + time * 0.5 + i) +
            5 * Math.cos(x * 0.022 - time * 0.32 + i);
          if (x === width * 0.25) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
      ctx.fillStyle = '#deaf73';
      for (const f of food) {
        ctx.beginPath();
        ctx.arc(
          (f.x / worldW + 0.5) * width,
          (f.z / worldH + 0.5) * height,
          Math.max(2, 0.032 * unit),
          0,
          tau
        );
        ctx.fill();
      }
      for (const r of rings) {
        const age = time - r.at;
        ctx.strokeStyle =
          'rgba(216,235,204,' + 0.33 * Math.exp(-age * 1.1) + ')';
        ctx.beginPath();
        ctx.arc(
          (r.x / worldW + 0.5) * width,
          (r.z / worldH + 0.5) * height,
          Math.max(1, age * 0.93 * unit),
          0,
          tau
        );
        ctx.stroke();
      }
    },
  };
}
