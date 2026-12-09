import { createPondWildlife } from './pond-wildlife.js';
import { createWaterSurface } from './pond-water.js';
import { createFishBrush, drawInkFish } from './pond-ink.js';
import { createHabitat } from './pond-habitat.js';
import { createPondMotion } from './pond-swim.js';
export { createPondMotion };

export function createCanvasPond(canvas, fish) {
  const ctx = canvas.getContext('2d', { alpha: false });
  if (!ctx) throw new Error('Canvas is unavailable');
  const bed = document.createElement('canvas');
  const atlas = document.createElement('canvas'),
    pen = atlas.getContext('2d');
  let pixel = 1.7;
  const habitat = createHabitat();
  const water = createWaterSurface(),
    wildlife = createPondWildlife();
  const brushes = new Map(fish.map((f) => [f, createFishBrush(f)]));
  const order = fish.slice();
  let w = 0,
    h = 0,
    ww = 1,
    wh = 1,
    dark = null,
    disposed = false;
  let last = 0,
    latestRings = [],
    latestFood = [];
  function isDark() {
    const mode = document.documentElement.dataset.theme;
    return mode
      ? mode === 'dark'
      : matchMedia('(prefers-color-scheme:dark)').matches;
  }
  function render(time, rings = [], food = []) {
    if (disposed || !w || !h) return;
    last = time;
    latestRings = rings;
    latestFood = food;
    const nextDark = isDark();
    if (dark !== nextDark) {
      dark = nextDark;
      water.makeBed(bed, w, h, dark);
      habitat.paintBed(bed, w, h, dark);
    }
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(bed, 0, 0, w, h);
    habitat.draw(ctx, time, w, h, dark);
    wildlife.update(time, rings, fish);
    const unit = h / wh;
    order.sort((a, b) => b.depth - a.depth);
    // Finish all brushwork on a single atlas before compositing any fish.
    // Interleaved reads and writes of many canvases stall the GPU in WebKit.
    for (const f of fish) {
      const brush = brushes.get(f),
        minor = brush.minor;
      const facing = Math.round(f.heading * (minor ? 27 : 65));
      const beat = Math.floor(f.beatPhase * (minor ? 4 : 7));
      const fins = Math.floor(f.finPhase * (minor ? 2 : 5));
      const effort = Math.round(f.effort * 10);
      const curvature = Math.round(f.bellyTurn * 13);
      const depth = Math.round(f.depth * 12);
      const feeding = time - f.peckAt < 0.36 && time >= f.peckAt;
      if (
        brush.facing === facing &&
        brush.beat === beat &&
        brush.fins === fins &&
        brush.effort === effort &&
        brush.curvature === curvature &&
        brush.depth === depth &&
        brush.feeding === feeding &&
        brush.dark === dark
      )
        continue;
      Object.assign(brush, {
        facing,
        beat,
        fins,
        effort,
        curvature,
        depth,
        feeding,
        dark,
      });
      const side = brush.side,
        half = side * pixel * 0.5;
      pen.setTransform(1, 0, 0, 1, 0, 0);
      pen.clearRect(brush.at, 0, side, side);
      pen.setTransform(1 / pixel, 0, 0, 1 / pixel, brush.at, 0);
      drawInkFish(pen, f, brush, half, half, unit, time, dark);
    }
    for (const f of order) {
      const brush = brushes.get(f),
        side = brush.side,
        size = side * pixel;
      const x = (f.x / ww + 0.5) * w - size * 0.5,
        y = (f.z / wh + 0.5) * h - size * 0.5;
      ctx.drawImage(atlas, brush.at, 0, side, side, x, y, size, size);
    }
    wildlife.drawUnder(ctx);
    water.draw(ctx, time, ww, wh, rings, wildlife.waves);
    for (const crumb of food) {
      const x = (crumb.x / ww + 0.5) * w,
        y = (crumb.z / wh + 0.5) * h;
      const age = time - crumb.at,
        fall = Math.max(0, 1 - age / 0.34) ** 2 * 0.19 * unit;
      const r = Math.max(1.8, 0.031 * unit),
        bob = Math.sin(age * 2.85 + crumb.x * 2) * 0.46;
      ctx.fillStyle = 'rgba(34,67,58,.22)';
      ctx.beginPath();
      ctx.ellipse(x + 1.1, y + 1.4, r * 1.15, r * 0.7, -0.27, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#b2824d';
      ctx.beginPath();
      ctx.ellipse(x, y - fall + bob, r, r * 0.78, -0.28, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#edd4a0';
      ctx.fillRect(x - r * 0.46, y - r * 0.4 - fall + bob, r * 0.55, r * 0.33);
    }
    wildlife.drawOver(ctx);
  }
  const themeObserver = new MutationObserver(() => {
    if (!disposed && w && isDark() !== dark)
      render(last, latestRings, latestFood);
  });
  themeObserver.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['data-theme'],
  });
  return {
    ready: wildlife.ready,
    get shelters() {
      return wildlife.shelters;
    },
    resize(width, height, worldW, worldH, quality = 1) {
      const resized =
        width !== w || height !== h || worldH !== wh || worldW !== ww;
      w = width;
      h = height;
      ww = worldW;
      wh = worldH;
      const ratio = Math.max(
        0.7,
        Math.min(window.devicePixelRatio || 1, 1.6) * quality
      );
      canvas.width = Math.max(1, Math.round(w * ratio));
      canvas.height = Math.max(1, Math.round(h * ratio));
      ctx.setTransform(canvas.width / w, 0, 0, canvas.height / h, 0, 0);
      if (resized) {
        dark = null;
        pixel = w < 580 ? 1.38 : w < 1060 ? 1.52 : 1.7;
        let at = 0,
          highest = 1;
        for (const f of fish) {
          const brush = brushes.get(f);
          brush.side = Math.ceil((((4.15 * h) / wh) * f.size + 5) / pixel);
          brush.at = at;
          brush.facing = NaN;
          at += brush.side;
          highest = Math.max(highest, brush.side);
        }
        atlas.width = at;
        atlas.height = highest;
        pen.imageSmoothingEnabled = false;
        wildlife.resize(w, h, ww, wh);
      }
    },
    render,
    dispose() {
      disposed = true;
      themeObserver.disconnect();
      wildlife.dispose();
      brushes.clear();
      bed.width = bed.height = atlas.width = atlas.height = 1;
    },
  };
}
