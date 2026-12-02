// All motion follows the pond's simulation clock, including periods spent offscreen.
const TAU = 2 * Math.PI;
const deep = '#0b4e54';
const jade = '#66bbb2';
const sky = '#a7ddd3';
const sun = '#e3edcc';

// A breeze arrives in irregular groups; each group has its own fetch, direction and shade.
// Columns are position, reach, tilt, starting phase, period and number of companion crests.
const wind = [
  [0.16, 0.73, 0.105, -0.12, 0.27, 9.7, 1],
  [0.34, 0.36, 0.108, -0.1, 0.62, 8.1, 2],
  [0.57, 0.84, 0.139, -0.15, 0.2, 7.3, 2],
  [0.72, 0.46, 0.108, -0.17, 0.51, 8.8, 2],
  [0.42, 0.13, 0.079, -0.1, 0.34, 6.9, 1],
  [0.86, 0.67, 0.092, -0.22, 0.79, 7.8, 2],
  [0.46, 0.62, 0.083, -0.09, 0.81, 9.1, 1],
  [0.77, 0.2, 0.082, -0.19, 0.06, 7.4, 2],
  [0.22, 0.88, 0.07, -0.13, 0.92, 8.6, 1],
  [0.57, 0.37, 0.081, -0.13, 0.08, 10.4, 1],
];
const pools = [
  [0.6, 0.71, 0.075, 0.3],
  [0.77, 0.61, 0.068, 1.8],
  [0.56, 0.32, 0.061, 3.7],
  [0.85, 0.86, 0.053, 5.1],
];
const empty = [];
const clamp01 = (v) => Math.max(0, Math.min(1, v));

// A brushstroke narrows to pointed ends instead of ending in round Canvas line caps.
function blade(ctx, x, y, span, rise, weight, curl) {
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.bezierCurveTo(
    x + 0.24 * span,
    y + rise,
    x + 0.52 * span,
    y + rise + curl,
    x + span,
    y + curl
  );
  ctx.bezierCurveTo(
    x + 0.56 * span,
    y + rise + curl + weight,
    x + 0.26 * span,
    y + rise + weight,
    x,
    y
  );
  ctx.fill();
}

// Arc fragments have a thick sunward shoulder, a broken outer edge and a pointed tip.
function crescent(ctx, cx, cy, rx, ry, start, sweep, weight) {
  const half = sweep * 0.5,
    mid = start + half,
    end = start + sweep;
  const control = 1 / Math.cos(half * 0.5);
  const k1 = start + half * 0.5,
    k2 = mid + half * 0.5;
  const x0 = cx + rx * Math.cos(start),
    y0 = cy + ry * Math.sin(start);
  const ax = cx + rx * control * Math.cos(k1),
    ay = cy + ry * control * Math.sin(k1);
  const bx = cx + rx * control * Math.cos(k2),
    by = cy + ry * control * Math.sin(k2);
  const xm = cx + rx * Math.cos(mid),
    ym = cy + ry * Math.sin(mid);
  const dx = weight * Math.cos(mid),
    dy = weight * Math.sin(mid);
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.quadraticCurveTo(ax, ay, xm, ym);
  ctx.quadraticCurveTo(
    bx,
    by,
    cx + rx * Math.cos(end),
    cy + ry * Math.sin(end)
  );
  ctx.quadraticCurveTo(bx - 0.5 * dx, by - 0.5 * dy, xm - dx, ym - dy);
  ctx.quadraticCurveTo(ax - 0.7 * dx, ay - 0.7 * dy, x0, y0);
  ctx.fill();
}

function windCrests(ctx, time, w, h, count) {
  for (let i = 0; i < count; i++) {
    const band = wind[i],
      age = (time / band[5] + band[4]) % 1;
    const envelope = Math.sin(Math.PI * age) ** 1.5;
    if (envelope < 0.025) continue;
    const breath = Math.sin(time * 0.49 + i * 2.73);
    const span = Math.min(165, w * band[2]) * (0.8 + age * 0.34);
    const x = w * band[0] + span * (age - 0.5) * 0.58;
    const y = h * band[1] + (age - 0.5) * Math.min(h * 0.09, 37) + 1.8 * breath;
    const crest = Math.min(12, Math.max(3.4, h * 0.025));
    const weight = Math.min(2.6, Math.max(0.9, h * 0.005));
    const strength = i === 0 || i === 8 ? 0.68 : 1;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(band[3] + 0.018 * breath);
    ctx.fillStyle = deep;
    ctx.globalAlpha = 0.27 * envelope * strength;
    blade(
      ctx,
      -0.55 * span,
      1.25,
      span,
      -crest * (0.65 + 0.22 * breath),
      weight * 1.6,
      0.4 * crest
    );
    ctx.fillStyle = jade;
    ctx.globalAlpha = 0.43 * envelope * strength;
    blade(
      ctx,
      -0.55 * span,
      0,
      span,
      -crest * (0.65 + 0.22 * breath),
      weight,
      0.4 * crest
    );
    ctx.fillStyle = sky;
    ctx.globalAlpha = 0.52 * envelope * strength;
    blade(
      ctx,
      -span * 0.45,
      -crest * 0.21,
      span * (0.26 + 0.075 * breath),
      -crest * 0.36,
      weight * 0.7,
      -crest * 0.23
    );
    if (band[6] === 2) {
      ctx.fillStyle = jade;
      ctx.globalAlpha = 0.3 * envelope;
      blade(
        ctx,
        -span * 0.3,
        crest * 0.55,
        span * 0.69,
        -crest * 0.52,
        weight * 0.72,
        crest * 0.05
      );
      ctx.fillStyle = sun;
      ctx.globalAlpha = 0.36 * envelope;
      blade(
        ctx,
        span * 0.37,
        crest * 0.13,
        span * 0.15,
        -crest * 0.28,
        weight * 0.74,
        crest * 0.12
      );
    }
    ctx.restore();
  }
}

// Small, branching light patches slide over the pale rocks of the eastern shallows.
function shallows(ctx, time, w, h, count) {
  for (let i = 0; i < count; i++) {
    const pool = pools[i],
      t = time * 0.31 + pool[3];
    const s = Math.min(w * pool[2], 94),
      a = Math.sin(t),
      b = Math.cos(t * 0.82 + i);
    ctx.save();
    ctx.translate(w * pool[0] + a * s * 0.2, h * pool[1] + b * s * 0.12);
    ctx.scale(s, s * 0.48);
    ctx.rotate(-0.18 + 0.06 * a);
    ctx.globalAlpha = 0.12 + 0.075 * (0.5 + 0.5 * Math.sin(t * 1.6));
    ctx.fillStyle = sky;
    blade(ctx, -0.81, 0.15, 0.88, -0.32 + 0.07 * a, 0.039, 0.08 + b * 0.08);
    blade(ctx, 0.04, 0.22, 0.72, 0.38 + 0.06 * b, 0.05, -0.16 + a * 0.09);
    blade(ctx, 0.03, 0.23, 0.3, -0.32, 0.038, -0.48 + b * 0.08);
    ctx.fillStyle = sun;
    ctx.globalAlpha = 0.18 + 0.07 * b;
    blade(ctx, -0.17, 0.098, 0.21, 0.09, 0.036, 0.13);
    ctx.restore();
  }
}

function wake(ctx, x, y, direction, age, strength, unit) {
  const fade = clamp01(1 - age / 2.45) ** 1.7 * strength;
  if (fade < 0.012) return;
  const reach = unit * (0.11 + 0.68 * age),
    width = unit * (0.04 + 0.35 * age);
  const weight = Math.min(2.5, Math.max(0.75, unit * 0.019));
  ctx.save();
  ctx.translate(x + age * unit * 0.027, y);
  ctx.rotate(direction);
  for (let side = -1; side <= 1; side += 2) {
    ctx.save();
    ctx.scale(-1, side);
    const trail = reach * (side > 0 ? 1 : 0.88);
    ctx.globalAlpha = 0.47 * fade;
    ctx.fillStyle = deep;
    blade(
      ctx,
      trail * 0.04,
      width * 0.14 + weight,
      trail,
      width * 0.66,
      weight * 1.65,
      width * 0.71
    );
    ctx.globalAlpha = 0.78 * fade;
    ctx.fillStyle = sky;
    blade(
      ctx,
      trail * 0.04,
      width * 0.14,
      trail,
      width * 0.66,
      weight,
      width * 0.71
    );
    ctx.globalAlpha = 0.39 * fade;
    ctx.fillStyle = jade;
    blade(
      ctx,
      trail * 0.27,
      width * 0.18,
      trail * 0.47,
      width * 0.36,
      weight * 0.8,
      width * 0.36
    );
    ctx.restore();
  }
  ctx.restore();
}

function impact(ctx, x, y, age, strength, radius, scale, seed, dimple, splash) {
  const life = dimple ? 1.5 : splash ? 3.5 : 3.15;
  const fade = clamp01(1 - age / life) ** 1.45 * strength;
  if (fade < 0.014) return;
  const wobble = Math.sin(age * 2.3 + seed);
  const aspect = (dimple ? 0.71 : 0.79) + 0.035 * wobble;
  const phase = seed + 0.095 * Math.sin(age + seed);
  const weight = Math.max(0.76, Math.min(2.35, scale * 0.024));
  for (let j = 0; j < (dimple ? 2 : 3); j++) {
    const r = radius - j * (0.084 * scale + 0.115 * radius);
    if (r < 1.3) continue;
    const shift = j * 0.21,
      cy = y + j * weight * 0.24;
    const start = phase + 0.13 * age + (j % 2 ? 1 : -1) * shift;
    const alpha = fade * (1 - 0.25 * j);
    ctx.fillStyle = deep;
    ctx.globalAlpha = 0.56 * alpha;
    crescent(
      ctx,
      x,
      cy + weight * 0.75,
      r,
      r * aspect,
      start,
      2.75,
      weight * 1.85
    );
    ctx.fillStyle = j === 0 ? sky : jade;
    ctx.globalAlpha = 0.86 * alpha;
    crescent(
      ctx,
      x,
      cy,
      r,
      r * aspect,
      start,
      2.73 - j * 0.33,
      weight * (1 - j * 0.09)
    );
    ctx.fillStyle = j === 0 ? sun : sky;
    ctx.globalAlpha = 0.75 * alpha;
    crescent(
      ctx,
      x,
      cy,
      r * (1 + 0.016 * wobble),
      r * aspect,
      start + 3.19,
      1.38 + 0.24 * wobble,
      weight * 0.84
    );
    if (j === 0 && !dimple) {
      ctx.globalAlpha = 0.42 * alpha;
      crescent(
        ctx,
        x,
        cy,
        r * 0.985,
        r * aspect,
        start + 5.04,
        0.73,
        weight * 0.7
      );
    }
  }
  if (age < 0.4 && (splash || strength > 0.85) && !dimple) {
    const t = age / 0.4,
      jump = Math.sin(t * Math.PI);
    ctx.fillStyle = sun;
    ctx.globalAlpha = 0.8 * (1 - t);
    for (let i = 0; i < 3; i++) {
      const angle = seed + 2.17 * i,
        distance = scale * (0.024 + 0.175 * t);
      const dx = x + Math.cos(angle) * distance;
      const dy =
        y +
        Math.sin(angle) * distance * 0.65 -
        jump * scale * (i === 0 ? 0.12 : 0.075);
      ctx.beginPath();
      ctx.ellipse(
        dx,
        dy,
        weight * 0.73,
        weight * (0.8 + 0.7 * jump),
        angle,
        0,
        TAU
      );
      ctx.fill();
    }
  }
}

const isDimple = (k) =>
  k === 'dimple' || k === 'dragonfly' || k === 'skater' || k === 'touch';
const isSplash = (k) => k === 'splash' || k === 'frog' || k === 'landing';
const impactRadius = (age, unit, dimple, splash, strength) =>
  unit *
  (0.026 + (dimple ? 0.4 : splash ? 0.97 : 0.81) * age) *
  (1 + 0.12 * strength);

// Copy only the piece of the painted bed directly underneath a moving lens.
// Source coordinates use backing-store pixels; destination coordinates use CSS pixels.
function shiftBed(ctx, bed, w, h, left, top, right, bottom, offX, offY) {
  const x = Math.max(0, left, -offX),
    y = Math.max(0, top, -offY);
  const patchW = Math.min(w, right, w - offX) - x,
    patchH = Math.min(h, bottom, h - offY) - y;
  if (patchW <= 0 || patchH <= 0) return;
  const sx = bed.width / w,
    sy = bed.height / h;
  ctx.drawImage(
    bed,
    (x + offX) * sx,
    (y + offY) * sy,
    patchW * sx,
    patchH * sy,
    x,
    y,
    patchW,
    patchH
  );
}
function lensArc(ctx, x, y, rx, ry, thickness, a, b) {
  ctx.moveTo(x + rx * Math.cos(a), y + ry * Math.sin(a));
  ctx.ellipse(x, y, rx, ry, 0, a, b);
  ctx.ellipse(
    x,
    y,
    Math.max(0.1, rx - thickness),
    Math.max(0.1, ry - thickness * 0.8),
    0,
    b,
    a,
    true
  );
  ctx.closePath();
}

export function createWaterSurface() {
  let width = 1,
    height = 1;
  // Only the outer fronts need to participate in wave crossings. Scratch space is reused.
  const px = new Float32Array(14),
    py = new Float32Array(14);
  const radii = new Float32Array(14),
    amplitudes = new Float32Array(14);
  return {
    resize(w, h) {
      width = w;
      height = h;
    },
    drawRefraction(
      ctx,
      bed,
      time,
      worldW,
      worldH,
      rings = empty,
      animalWaves = empty
    ) {
      if (
        width <= 1 ||
        height <= 1 ||
        worldW <= 0 ||
        worldH <= 0 ||
        !bed.width ||
        !bed.height
      )
        return;
      const unit = height / worldH,
        count = height < 185 || width < 420 ? 1 : 2;
      // Lenses travel over the shallow stones while the unaffected bed stays perfectly still.
      for (let i = 0; i < count; i++) {
        const t = time * (i ? 0.37 : 0.29) + i * 2.47,
          phase = (Math.sin(t) + 1) * 0.5;
        const x = width * (i ? 0.745 : 0.58) + Math.cos(t) * width * 0.034;
        const y =
          height * (i ? 0.43 : 0.75) + Math.sin(t * 0.8) * height * 0.044;
        const span = Math.min(width * 0.19, height * 0.6),
          rise = Math.min(14, height * 0.06);
        const depth = Math.max(1.5, height * 0.012) * (0.65 + 0.35 * phase);
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(x - span * 0.5, y);
        ctx.bezierCurveTo(
          x - span * 0.25,
          y - rise,
          x + span * 0.12,
          y + rise * 0.8,
          x + span * 0.5,
          y - rise * 0.3
        );
        ctx.bezierCurveTo(
          x + span * 0.17,
          y + rise * 0.82 + depth,
          x - span * 0.21,
          y - rise + depth,
          x - span * 0.5,
          y
        );
        ctx.closePath();
        ctx.moveTo(x - span * 0.3, y + rise * 0.74);
        ctx.quadraticCurveTo(
          x + span * 0.05,
          y + rise * 0.25,
          x + span * 0.31,
          y + rise * 1.24
        );
        ctx.quadraticCurveTo(
          x + span * 0.06,
          y + rise * 0.29 + depth * 0.68,
          x - span * 0.3,
          y + rise * 0.74
        );
        ctx.closePath();
        ctx.clip();
        const offset = Math.min(2.35, Math.max(0.85, unit * 0.027));
        shiftBed(
          ctx,
          bed,
          width,
          height,
          x - span * 0.52,
          y - rise - 2,
          x + span * 0.52,
          y + rise * 1.5 + depth + 2,
          offset * Math.cos(t + 0.48),
          offset * (0.66 + 0.44 * phase)
        );
        ctx.restore();
      }
      let used = 0;
      for (let list = 0; list < 2 && used < 4; list++) {
        const events = list === 0 ? rings : animalWaves;
        for (let i = events.length - 1; i >= 0 && used < 4; i--) {
          const e = events[i],
            age = time - e.at,
            strength = clamp01(e.strength ?? 1);
          if (age < 0.055 || age > 2.4 || strength < 0.16) continue;
          const dimple = isDimple(e.kind),
            splash = isSplash(e.kind);
          if (e.heading != null && !splash && !dimple) continue;
          const radius = impactRadius(age, unit, dimple, splash, strength);
          if (radius < 2.2) continue;
          const drift = age * unit * 0.037,
            x = (e.x / worldW + 0.5) * width + drift;
          const y = (e.z / worldH + 0.5) * height - 0.23 * drift;
          const seed = (e.x * 1.31 + e.z * 0.47 + e.at * 0.37) % TAU;
          const ry =
            radius *
            ((dimple ? 0.71 : 0.79) + 0.035 * Math.sin(age * 2.3 + seed));
          const start = seed + 0.095 * Math.sin(age + seed) + 0.13 * age;
          const thickness = Math.max(
            1.5,
            Math.min(radius * 0.31, unit * (dimple ? 0.044 : 0.087))
          );
          ctx.save();
          ctx.beginPath();
          lensArc(ctx, x, y, radius, ry, thickness, start + 0.09, start + 2.66);
          lensArc(
            ctx,
            x,
            y,
            radius,
            ry,
            thickness * 0.7,
            start + 3.2,
            start + 4.49
          );
          ctx.clip();
          const offset =
            Math.min(3, Math.max(0.9, unit * 0.038)) *
            (1 - age / 2.5) *
            strength;
          shiftBed(
            ctx,
            bed,
            width,
            height,
            x - radius - 2,
            y - ry - 2,
            x + radius + 2,
            y + ry + 2,
            offset * Math.cos(start + 0.9),
            offset * Math.sin(start + 0.9)
          );
          ctx.restore();
          used++;
        }
      }
    },
    draw(
      ctx,
      time,
      worldW,
      worldH,
      rings = empty,
      animalWaves = empty,
      fish = empty
    ) {
      if (width <= 1 || height <= 1 || worldH <= 0 || worldW <= 0) return;
      const unit = height / worldH,
        small = height < 185 || width < 420;
      let active = 0;
      ctx.save();
      windCrests(ctx, time, width, height, small ? 6 : wind.length);
      shallows(ctx, time, width, height, small ? 2 : pools.length);
      for (let list = 0; list < 2; list++) {
        const events = list === 0 ? rings : animalWaves;
        for (let i = 0; i < events.length; i++) {
          const event = events[i],
            age = time - event.at;
          if (age < 0 || age > 3.5) continue;
          const kind = event.kind;
          const dimple = isDimple(kind);
          const splash = isSplash(kind);
          const strength = clamp01(event.strength ?? 1);
          const x = (event.x / worldW + 0.5) * width,
            y = (event.z / worldH + 0.5) * height;
          if (event.heading != null && !dimple && !splash) {
            wake(ctx, x, y, event.heading, age, strength, unit);
            continue;
          }
          const drift = age * unit * 0.037;
          const dx = x + drift,
            dy = y - 0.23 * drift;
          const radius = impactRadius(age, unit, dimple, splash, strength);
          const seed =
            (event.x * 1.31 + event.z * 0.47 + event.at * 0.37) % TAU;
          impact(
            ctx,
            dx,
            dy,
            age,
            strength,
            radius,
            unit,
            seed,
            dimple,
            splash
          );
          if (active < px.length && radius > 4) {
            px[active] = dx;
            py[active] = dy;
            radii[active] = radius;
            amplitudes[active] =
              strength * clamp01(1 - age / (dimple ? 1.5 : 3.2));
            active++;
          }
        }
      }
      // Two intersecting wavefronts briefly pick up a broken sliver of reflected sky.
      let crossings = 0;
      for (let i = 1; i < active && crossings < 4; i++)
        for (let j = 0; j < i && crossings < 4; j++) {
          const dx = px[j] - px[i],
            dy = (py[j] - py[i]) / 0.79,
            d = Math.hypot(dx, dy);
          const r = radii[i],
            s = radii[j];
          if (d < 4 || d >= r + s || d <= Math.abs(r - s)) continue;
          const along = (r * r - s * s + d * d) / (2 * d);
          const side = Math.sqrt(Math.max(0, r * r - along * along)),
            inv = 1 / d;
          const envelope = clamp01(side / (0.28 * Math.min(r, s)));
          ctx.fillStyle = sun;
          ctx.globalAlpha =
            0.52 * envelope * Math.min(amplitudes[i], amplitudes[j]);
          const span = Math.min(12, Math.min(r, s) * 0.32);
          for (let k = -1; k <= 1; k += 2) {
            const ix = px[i] + (along * dx - k * side * dy) * inv;
            const iy = py[i] + (along * dy + k * side * dx) * inv * 0.79;
            blade(ctx, ix - span * 0.5, iy, span, -1.55, 1.5, 0.5);
          }
          crossings++;
        }
      // Near-surface turns leave a short bow crease, even between tail strokes.
      for (let i = 0; i < fish.length; i++) {
        const f = fish[i],
          turn = Math.abs(f.turn || 0),
          depth = f.depth ?? 0.5;
        if (turn < 0.22 || depth > 0.63) continue;
        const size = unit * f.size,
          x = (f.x / worldW + 0.5) * width,
          y = (f.z / worldH + 0.5) * height;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(f.heading);
        ctx.scale(1, f.turn < 0 ? -1 : 1);
        ctx.fillStyle = sky;
        ctx.globalAlpha = clamp01((turn - 0.19) * (0.78 - depth)) * 0.68;
        blade(
          ctx,
          -size * 0.36,
          size * 0.47,
          size * 1.08,
          size * 0.16,
          Math.max(0.6, size * 0.02),
          -size * 0.15
        );
        ctx.restore();
      }
      ctx.restore();
    },
  };
}
