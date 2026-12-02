// Reflections dissolve into the margins. The high-frequency paper grain and
// branching tangles are painted at resize; only the wind front and waves move.
const tau = 2 * Math.PI;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
function sequence(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}
function bloom(p, x, y, rx, ry, rgb, opacity) {
  p.save();
  p.translate(x, y);
  p.scale(rx, ry);
  const g = p.createRadialGradient(0, 0, 0, 0, 0, 1);
  g.addColorStop(0, 'rgba(' + rgb + ',' + opacity + ')');
  g.addColorStop(0.46, 'rgba(' + rgb + ',' + opacity * 0.66 + ')');
  g.addColorStop(0.8, 'rgba(' + rgb + ',' + opacity * 0.16 + ')');
  g.addColorStop(1, 'rgba(' + rgb + ',0)');
  p.fillStyle = g;
  p.fillRect(-1, -1, 2, 2);
  p.restore();
}
function bough(p, rand, x, y, heading, length, thickness, depth, dark) {
  const turn = (rand() - 0.51) * 0.77,
    bend = heading + turn * 0.53,
    end = heading + turn;
  const nx = x + Math.cos(bend) * length,
    ny = y + Math.sin(bend) * length;
  p.lineCap = 'round';
  p.lineWidth = thickness;
  p.strokeStyle = dark ? 'rgba(9,28,31,.35)' : 'rgba(42,78,76,.16)';
  p.beginPath();
  p.moveTo(x, y);
  p.quadraticCurveTo(
    x + Math.cos(heading) * length * 0.57,
    y + Math.sin(heading) * length * 0.57,
    nx,
    ny
  );
  p.stroke();
  if (depth > 0) {
    bough(
      p,
      rand,
      nx,
      ny,
      end + (rand() - 0.5) * 0.6,
      length * (0.64 + rand() * 0.16),
      thickness * 0.66,
      depth - 1,
      dark
    );
    bough(
      p,
      rand,
      x + (nx - x) * 0.7,
      y + (ny - y) * 0.7,
      end + (rand() < 0.5 ? -1 : 1) * (0.37 + rand() * 0.83),
      length * (0.45 + rand() * 0.19),
      thickness * 0.51,
      depth - 1,
      dark
    );
  }
  if (depth > 1) return;
  for (let i = 0; i < 8; i++) {
    const t = rand(),
      lx = x + (nx - x) * t + (rand() - 0.5) * length * 0.37,
      ly = y + (ny - y) * t + (rand() - 0.5) * length * 0.36;
    const l = length * (0.105 + rand() * 0.16),
      a = end + (rand() - 0.5) * 1.64;
    p.save();
    p.translate(lx, ly);
    p.rotate(a);
    p.beginPath();
    p.moveTo(-l * 0.55, 0);
    p.quadraticCurveTo(0, -l * 0.28, l, 0);
    p.quadraticCurveTo(l * 0.12, l * 0.2, -l * 0.55, 0);
    p.fillStyle = dark
      ? 'rgba(12,34,35,.28)'
      : 'rgba(53,91,83,' + (0.065 + rand() * 0.13) + ')';
    p.fill();
    p.restore();
  }
}
export function createWaterSurface() {
  const seed = Math.floor(Math.random() * 4294967295),
    ran = sequence(seed);
  const streams = Array.from({ length: 19 }, (_, i) => ({
    x: i % 4 === 1 ? 0.31 + ran() * 0.41 : ran(),
    y: (i + ran() * 0.84) / 19,
    length: i % 4 === 1 ? 0.46 + ran() * 0.39 : 0.055 + ran() * 0.21,
    angle: (ran() - 0.55) * 0.14,
    a: ran() * tau,
    b: ran() * tau,
    speed: 0.09 + ran() * 0.13,
    amp: 2.8 + ran() * 6.6,
    spread: 1.8 + ran() * 4,
    gain: 0.5 + ran() * 0.45,
  }));
  let width = 1,
    height = 1,
    dark = false,
    unit = 1,
    nextRain = 0.45 + ran() * 1.4;
  const drops = [
    {
      u: 0.28 + ran() * 0.2,
      v: 0.22 + ran() * 0.23,
      at: -0.82,
      k: 0.32,
      seed: ran(),
    },
    {
      u: 0.69 + ran() * 0.2,
      v: 0.63 + ran() * 0.24,
      at: -1.41,
      k: 0.54,
      seed: ran(),
    },
  ];
  const flecks = Array.from({ length: 19 }, (_, i) => ({
    u: ran(),
    v: ran(),
    age: ran() * 5,
    duration: 4 + ran() * 5,
    tilt: ran(),
    seed: ran() * tau,
    mid: i % 4 === 0,
  }));
  let previous = 0;
  function makeBed(bed, w, h, isDark) {
    width = w;
    height = h;
    dark = isDark;
    const scale = 1 / (w < 580 ? 1.38 : w < 1050 ? 1.55 : 1.85),
      bw = Math.ceil(w * scale),
      bh = Math.ceil(h * scale);
    bed.width = bw;
    bed.height = bh;
    const p = bed.getContext('2d', { alpha: false }),
      rand = sequence(seed);
    p.setTransform(scale, 0, 0, scale, 0, 0);
    const ground = p.createLinearGradient(0, 0, w * 0.73, h);
    const colors = dark
      ? ['#203c45', '#274950', '#234847', '#122e36']
      : ['#99cbd2', '#add8d7', '#91cac6', '#79bdbb'];
    colors.forEach((c, i) => ground.addColorStop([0, 0.31, 0.7, 1][i], c));
    p.fillStyle = ground;
    p.fillRect(0, 0, bw / scale, bh / scale);
    const pools = [
      [0.86, -0.13, 0.43, 0.51, '54,149,158', '9,39,52', 0.63],
      [0.81, 0.36, 0.31, 0.45, '203,238,225', '65,97,94', 0.49],
      [-0.09, 0.68, 0.42, 0.48, '164,208,213', '9,34,39', 0.74],
      [0.51, 1.16, 0.56, 0.44, '51,166,157', '15,59,59', 0.57],
      [0.07, 0.07, 0.34, 0.34, '175,221,225', '48,82,85', 0.56],
      [0.5, 0.48, 0.35, 0.32, '207,235,226', '53,97,91', 0.37],
    ];
    for (const [x, y, rx, ry, a, b, o] of pools)
      bloom(p, x * w, y * h, rx * w, ry * h, dark ? b : a, o);
    // Two broad shafts of sky light refract through the deep teal wash. Their
    // staggered banks leave the centre of the water visually open.
    p.save();
    p.translate(w * 0.38, h * 0.27);
    p.rotate(-0.29);
    bloom(
      p,
      0,
      0,
      w * 0.54,
      h * 0.17,
      dark ? '69,105,106' : '207,236,235',
      dark ? 0.2 : 0.46
    );
    bloom(
      p,
      -w * 0.1,
      h * 0.25,
      w * 0.43,
      h * 0.11,
      dark ? '53,103,105' : '205,236,228',
      dark ? 0.17 : 0.3
    );
    p.restore();
    // Broken dilutions at the far shore: related washes, different widths and settling edges.
    for (let i = 0; i < 65; i++) {
      const edge = i % 3,
        t = rand(),
        x =
          edge === 0
            ? 0.76 + t * 0.38
            : edge === 1
              ? -0.05 + t * 0.22
              : 0.45 + t * 0.66;
      const y =
        edge === 0
          ? -0.07 + rand() * 0.11
          : edge === 1
            ? 0.42 + t * 0.3 + rand() * 0.12
            : 0.98 + rand() * 0.09;
      bloom(
        p,
        x * w,
        y * h,
        w * (0.035 + rand() * 0.095),
        h * (0.017 + rand() * 0.065),
        dark ? '10,39,48' : '49,137,143',
        0.02 + rand() * 0.05
      );
    }
    const extent = Math.min(w, h);
    p.save();
    bough(
      p,
      rand,
      w * 1.035,
      h * -0.07,
      2.22,
      extent * 0.11,
      extent * 0.005,
      4,
      dark
    );
    bough(
      p,
      rand,
      -extent * 0.045,
      h * 0.7,
      -0.74,
      extent * 0.071,
      extent * 0.003,
      3,
      dark
    );
    p.restore();
    // A sparse silt bed and woven paper tooth. The same pigment appears through glass.
    const total = clamp((w * h) / 300, 340, 3900);
    for (let i = 0; i < total; i++) {
      const x = rand() * w,
        y = rand() * h,
        r = rand() * 0.9 + 0.18;
      p.fillStyle = dark
        ? i % 4
          ? 'rgba(195,217,187,.077)'
          : 'rgba(7,25,30,.15)'
        : i % 4
          ? 'rgba(49,96,93,.067)'
          : 'rgba(252,246,220,.38)';
      p.fillRect(x, y, r * (1 + rand() * 1.5), r);
    }
    const fibers = clamp((w * h) / 1150, 140, 1050);
    p.strokeStyle = dark ? 'rgba(170,197,175,.025)' : 'rgba(55,84,72,.033)';
    p.lineWidth = 0.42;
    p.beginPath();
    for (let i = 0; i < fibers; i++) {
      const x = rand() * w,
        y = rand() * h;
      p.moveTo(x, y);
      p.quadraticCurveTo(
        x + 1.2,
        y + 0.3,
        x + 2.4 + rand() * 4,
        y + (rand() - 0.5) * 1.3
      );
    }
    p.stroke();
    // A limited ramp gives the submerged light real colour bands. Ordered
    // thresholding at their margins breaks long contours into sparse clusters.
    const image = p.getImageData(0, 0, bw, bh),
      data = image.data;
    const thresholds = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
    for (let y = 0; y < bh; y++)
      for (let x = 0; x < bw; x++) {
        const k = (y * bw + x) * 4,
          threshold = (thresholds[(y & 3) * 4 + (x & 3)] - 7.5) * 0.095;
        for (let c = 0; c < 3; c++)
          data[k + c] = Math.round((data[k + c] + threshold) / 3) * 3;
      }
    p.putImageData(image, 0, 0);
  }
  function flowedY(t, s, offset, age) {
    return (
      (Math.sin(t * 6.32 + s.a + age) * 0.61 +
        Math.sin(t * 11.1 + s.b - age * 0.72) * 0.27 +
        Math.sin(t * 18.1 + age * 0.47) * 0.12) *
        s.amp +
      offset +
      s.angle * (t - 0.5) * s.length * width
    );
  }
  function flows(p, time) {
    const cell = width < 580 ? 1.42 : 1.83,
      light = dark ? '143,195,189' : '226,249,239',
      ink = dark ? '121,178,180' : '46,136,148';
    for (const s of streams) {
      const age = time * s.speed,
        center = (s.x + 0.022 * Math.sin(age * 0.5 + s.b)) * width,
        len = s.length * width;
      const y0 = (s.y + 0.012 * Math.sin(age * 0.48 + s.a)) * height;
      const gain = (0.54 + 0.44 * Math.sin(age * 0.63 + s.a)) * s.gain;
      const long = s.length > 0.45,
        steps = Math.max(9, Math.ceil(len / (cell * (long ? 5.5 : 3.7))));
      for (let strand = 0; strand < (long ? 2 : 3); strand++) {
        p.beginPath();
        for (let q = 0; q < steps; q++) {
          const t = q / steps,
            tail = (q + 1) / steps;
          if (strand === 1 && (t < 0.19 || t > 0.89)) continue;
          const breakage =
            Math.sin(t * 26 + s.a + age * 0.62) +
            0.53 * Math.cos(t * 47 + s.b - age * 0.36);
          if (
            breakage < (strand === 0 ? -0.79 : 0.02) ||
            (strand === 2 && (t < 0.39 || t > 0.83))
          )
            continue;
          const px = Math.round((center + (t - 0.5) * len) / cell),
            nx = Math.round((center + (tail - 0.5) * len) / cell);
          const py = Math.round(
            (y0 + flowedY(t, s, (strand === 2 ? 1 : -strand) * s.spread, age)) /
              cell
          );
          p.rect(
            px * cell,
            py * cell,
            Math.max(1, nx - px) * cell,
            cell * (long ? 0.72 : 0.83)
          );
        }
        const opacity =
          (strand === 1 ? 0.17 : dark ? 0.22 : long ? 0.25 : 0.47) * gain;
        p.fillStyle =
          'rgba(' + (strand === 1 ? ink : light) + ',' + opacity + ')';
        p.fill();
      }
    }
  }
  function wave(p, x, y, age, strength, kind, heading, seedValue) {
    const wake = kind === 'wake' || Number.isFinite(heading),
      rain = kind === 'rain';
    const life = rain ? 2.5 : wake ? 2.04 : 3.62;
    if (age < 0 || age > life) return;
    const progress = age / life,
      alpha =
        (1 - progress) ** 1.32 *
        Math.min(1, age * 13) *
        clamp(strength, 0.2, 1);
    if (alpha < 0.016) return;
    const max =
      unit *
      (rain
        ? 0.34 + strength * 0.47
        : wake
          ? 0.35 + strength * 0.49
          : kind === 'rise'
            ? 0.39
            : 0.48 + strength * 0.92);
    const count = wake || rain ? 2 : 3,
      seed = Number.isFinite(seedValue) ? seedValue : 0.4;
    const cell = width < 580 ? 1.38 : 1.77,
      rotation = wake ? heading : -0.08,
      c = Math.cos(rotation),
      s = Math.sin(rotation);
    for (let k = 0; k < count; k++) {
      const fraction = progress - k * (wake ? 0.16 : 0.102);
      if (fraction <= 0) continue;
      const r = (0.017 + 1 - (1 - fraction) ** 1.51) * max;
      const start = wake ? 2.05 : seed * 1.8 + k * 0.19,
        end = wake ? 4.22 : start + tau * (k === 0 ? 0.97 : 0.85);
      const samples = Math.max(
        9,
        Math.ceil(((end - start) * r) / (cell * 0.94))
      );
      for (let shine = 0; shine < 2; shine++) {
        p.beginPath();
        for (let n = 0; n <= samples; n++) {
          const t = n / samples,
            ang = start + t * (end - start);
          if (
            (shine && (t < 0.08 || t > 0.79)) ||
            (Math.cos(ang * 4.4 + seed * 5 + k) > 0.9 && k > 0)
          )
            continue;
          const a = Math.cos(ang) * (r + shine * cell * 0.7),
            b = Math.sin(ang) * r * (wake ? 0.6 : 0.77 + seed * 0.1);
          const px = Math.round((x + a * c - b * s) / cell) * cell,
            py =
              Math.round((y + a * s + b * c - shine * cell * 0.8) / cell) *
              cell;
          p.rect(px, py, cell, cell);
        }
        const color = shine
          ? dark
            ? '191,226,203'
            : '225,252,243'
          : dark
            ? '141,199,188'
            : '50,131,140';
        p.fillStyle =
          'rgba(' +
          color +
          ',' +
          (alpha * (shine ? 0.84 : 0.62)) / (1 + k * 0.35) +
          ')';
        p.fill();
      }
    }
  }
  function draw(p, time, ww, wh, rings, lifeWaves) {
    unit = height / wh;
    flows(p, time);
    const dt = clamp(time - previous, 0, 0.08);
    previous = time;
    const cell = width < 580 ? 1.38 : 1.77;
    // Minute suspended flecks follow two different currents. Each spends
    // a few seconds in the light before a new fleck rises elsewhere.
    for (const fleck of flecks) {
      fleck.age += dt;
      if (fleck.age > fleck.duration || fleck.u > 1.04) {
        fleck.u = ran();
        fleck.v = ran();
        fleck.age = 0;
        fleck.duration = 4 + ran() * 7;
      }
      const current = 0.00085 + 0.0015 * Math.sin(fleck.v * 9 + time * 0.11);
      fleck.u += dt * (current + (fleck.mid ? 0.0029 : 0));
      fleck.v +=
        dt * 0.0013 * Math.cos(fleck.u * 12 + time * 0.14 + fleck.seed);
      const luma = Math.sin((Math.PI * fleck.age) / fleck.duration);
      const x = Math.round((width * fleck.u) / cell) * cell,
        y = Math.round((height * fleck.v) / cell) * cell;
      p.fillStyle =
        'rgba(' +
        (dark ? '172,207,188' : '228,250,227') +
        ',' +
        luma * (fleck.mid ? 0.48 : 0.28) +
        ')';
      p.fillRect(x, y, (fleck.tilt > 0.58 ? 2 : 1) * cell, cell);
      if (fleck.mid) {
        p.fillRect(x - cell * 2, y + cell, cell, cell);
        p.fillRect(x + cell * 4, y - cell, cell * 2, cell);
      }
    }
    if (time >= nextRain) {
      drops.push({
        u: 0.055 + ran() * 0.89,
        v: 0.047 + ran() * 0.88,
        at: time,
        k: 0.29 + ran() * 0.36,
        seed: ran(),
      });
      nextRain = time + 0.95 - Math.log(Math.max(0.001, ran())) * 1.82;
    }
    while (drops.length && time - drops[0].at > 2.6) drops.shift();
    for (const d of drops)
      wave(
        p,
        d.u * width,
        d.v * height,
        time - d.at,
        d.k,
        'rain',
        null,
        d.seed
      );
    for (const layers of [rings, lifeWaves])
      for (const r of layers || []) {
        wave(
          p,
          (r.x / ww + 0.5) * width,
          (r.z / wh + 0.5) * height,
          time - r.at,
          r.strength,
          r.kind,
          r.heading,
          r.seed
        );
      }
  }
  return { makeBed, draw };
}
