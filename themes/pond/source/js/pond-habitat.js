// Submerged gravel shelves establish the scale of the pond. Material is sampled on
// a fine pixel grid once per resize; only a few rooted grasses move each frame.
const daylight = {
  sand: ["#93bcaa", "#aac6aa", "#b8ccac", "#c4d2b2", "#d3d9b3"],
  stone: ["#648c87", "#789d91", "#94b1a0", "#b5c6ab", "#d1d9be"],
  fern: ["#71998e", "#689581", "#7eaa8c", "#a1bfa0"],
};
const moonlight = {
  sand: ["#224549", "#294c4c", "#2e5350", "#365a54", "#3f625b"],
  stone: ["#193d43", "#315554", "#3a5c57", "#4a6960", "#5e7a6c"],
  fern: ["#2c504e", "#315d59", "#436c61", "#668376"],
};

function generator(seed) {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function surface(w, h) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  return canvas;
}

function gravel(ctx, cx, cy, radius, palette, rand) {
  const aspect = 0.47 + rand() * 0.28;
  const h = Math.max(2, Math.round(radius * aspect));
  const skew = (rand() - 0.5) * 0.55;
  const variation = rand() * 5;
  for (let y = -h; y <= h; y++) {
    const t = y / h;
    const half = Math.round(
      radius *
        Math.sqrt(Math.max(0, 1 - t * t)) *
        (0.91 + 0.09 * Math.sin(t * 4 + variation)),
    );
    const x = cx + Math.round(y * skew) - half;
    const light = y < -h * 0.53 ? 3 : y < h * 0.16 ? 2 : y < h * 0.69 ? 1 : 0;
    ctx.fillStyle = palette[light];
    ctx.fillRect(x, cy + y, half * 2 + 1, 1);
    if (half >= 3 && y < 0 && y > -h * 0.8) {
      ctx.fillStyle = palette[Math.min(4, light + 1)];
      ctx.fillRect(x + 1, cy + y, Math.max(1, Math.floor(half * 0.65)), 1);
    }
  }
}

function meadow(palette, offset, rush) {
  const canopy = [];
  const rand = generator(1201 + offset * 811);
  const stems = Array.from({ length: rush ? 8 : 10 }, (_, index) => ({
    x: 13 + (rand() - 0.5) * 12,
    extent: 5 + rand() * (rush ? 16 : 11),
    spread: (rand() - 0.5) * 22,
    tint: index % 3,
    tip: rush && index % 4 === 0,
  }));
  for (let frame = 0; frame < 7; frame++) {
    const canvas = surface(34, 29),
      ctx = canvas.getContext("2d");
    const bend = (frame - 3) / 3;
    for (const stem of stems) {
      for (let j = 0; j < stem.extent; j++) {
        const f = j / stem.extent;
        const x = Math.round(stem.x + stem.spread * f * f + bend * 2.5 * f * f);
        const y = 25 - j;
        ctx.fillStyle = palette.fern[stem.tint + (f > 0.68 ? 1 : 0)];
        ctx.fillRect(x, y, f < 0.35 ? 2 : 1, 1);
        if (stem.tip && j > stem.extent - 5) {
          ctx.fillStyle = palette.stone[0];
          ctx.fillRect(x, y, 2, 1);
        }
      }
    }
    canopy.push(canvas);
  }
  return canopy;
}

// The slope is irregular along the waterline; grain, rubble and silt follow the
// same bank contour so they read as one shallow habitat.
function shelf(ctx, x, y, rx, ry, seed, palette) {
  const rand = generator(seed);
  const left = Math.max(0, Math.floor(x - rx * 1.25)),
    right = Math.min(ctx.canvas.width, Math.ceil(x + rx * 1.25));
  const top = Math.max(0, Math.floor(y - ry * 1.25)),
    bottom = Math.min(ctx.canvas.height, Math.ceil(y + ry * 1.25));
  for (let iy = top; iy < bottom; iy += 1) {
    for (let ix = left; ix < right; ix += 1) {
      const nx = (ix - x) / rx,
        ny = (iy - y) / ry;
      const curve =
        Math.hypot(nx, ny) +
        0.055 * Math.sin(nx * 9 + ny * 3) +
        0.035 * Math.cos(ny * 15 - nx * 5);
      if (curve > 1.07) continue;
      const depth = 1 - curve + 0.025 * Math.sin(ix / 4 + Math.sin(iy / 8));
      if (depth < 0.13 && rand() > Math.max(0, (depth + 0.07) * 5)) continue;
      const band = Math.max(
        0,
        Math.min(4, Math.floor(depth * 5 + rand() * 0.45)),
      );
      ctx.fillStyle = palette.sand[band];
      ctx.fillRect(ix, iy, 1, 1);
    }
  }
  // Loose stones cluster into short shoals and thin out towards the deep.
  const count = Math.max(26, Math.round((rx * ry) / 106));
  for (let k = 0; k < count; k++) {
    const a = rand() * Math.PI * 2,
      r = 0.38 + rand() * 0.84;
    const sx = Math.round(x + Math.cos(a) * rx * r),
      sy = Math.round(y + Math.sin(a) * ry * r);
    if (
      sx < -5 ||
      sx > ctx.canvas.width + 5 ||
      sy < -5 ||
      sy > ctx.canvas.height + 5
    )
      continue;
    const size = Math.max(
      1,
      Math.round(1 + Math.pow(rand(), 4) * Math.min(7, ry / 8)),
    );
    gravel(ctx, sx, sy, size, palette.stone, rand);
  }
}

export function createHabitat() {
  let plants = [],
    step = 1;
  return {
    paintBed(bed, width, height, dark) {
      const palette = dark ? moonlight : daylight;
      step = width < 520 ? 1.35 : width < 1000 ? 1.55 : 1.9;
      const w = Math.ceil(width / step),
        h = Math.ceil(height / step);
      const ground = surface(w, h),
        p = ground.getContext("2d");
      shelf(
        p,
        -w * 0.055,
        h * 0.76,
        Math.min(w * 0.17, 114),
        h * 0.155,
        3859,
        palette,
      );
      shelf(
        p,
        w * 0.993,
        -h * 0.063,
        Math.min(w * 0.142, 125),
        h * 0.2,
        1910,
        palette,
      );
      shelf(
        p,
        w * 1.067,
        h * 0.86,
        Math.min(w * 0.12, 82),
        h * 0.105,
        765,
        palette,
      );
      const target = bed.getContext("2d");
      target.save();
      target.setTransform(1, 0, 0, 1, 0, 0);
      target.imageSmoothingEnabled = false;
      target.globalAlpha = dark ? 0.7 : 0.48;
      target.drawImage(ground, 0, 0, bed.width, bed.height);
      target.restore();
      plants = [
        [0.045, 0.765, 1, true],
        [0.022, 0.724, 0.68, false],
        [0.95, 0.065, 0.9, false],
        [0.981, 0.09, 0.64, true],
        [0.982, 0.86, 0.68, false],
      ].map(([x, y, scale, rush], i) => ({
        x,
        y,
        scale,
        frames: meadow(palette, i, rush),
        phase: i * 1.31 + 0.22,
        rate: 0.48 + (i % 4) * 0.115,
      }));
    },
    draw(ctx, time, w, h, dark) {
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.globalAlpha = dark ? 0.75 : 0.69;
      for (const plant of plants) {
        const flow =
          Math.sin(time * plant.rate + plant.phase) * 0.65 +
          Math.sin(time * plant.rate * 0.43 + plant.phase * 3) * 0.35;
        const frame =
          plant.frames[Math.max(0, Math.min(6, Math.round(3 + flow * 3)))];
        const unit = step * plant.scale;
        ctx.drawImage(
          frame,
          Math.round(w * plant.x - 13 * unit),
          Math.round(h * plant.y - 25 * unit),
          Math.round(34 * unit),
          Math.round(29 * unit),
        );
      }
      ctx.restore();
    },
  };
}
