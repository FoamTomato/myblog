// Hand-built indexed patterns are shaded on a small pixel grid. Each shoulder,
// tail beat and fin is subsequently articulated on its own screen-aligned grid.
const tau = Math.PI * 2;
// outline, shadow, flank, sunlit flank, crest, dark marking, main marking,
// lit marking, fin, iris. The silhouette always keeps at least two value steps.
const swatches = {
  cinnabar: [
    '#31585e',
    '#77908a',
    '#bbccbf',
    '#ebe7ce',
    '#fff4d8',
    '#913f39',
    '#bc5545',
    '#e18361',
    '#899e8b',
    '#e1ad69',
  ],
  indigo: [
    '#264c55',
    '#527476',
    '#94ad9e',
    '#c9d6bf',
    '#e9ead0',
    '#274c54',
    '#3c6267',
    '#658780',
    '#748e84',
    '#cca96a',
  ],
  amber: [
    '#48605a',
    '#829378',
    '#cabb83',
    '#e8d69c',
    '#fff0bb',
    '#8e714a',
    '#b18648',
    '#d8aa63',
    '#929c78',
    '#835d3b',
  ],
  ink: [
    '#254e59',
    '#406a70',
    '#5c8381',
    '#83a090',
    '#a7b8a3',
    '#284f5b',
    '#3a6670',
    '#679190',
    '#588481',
    '#aabda5',
  ],
  loach: [
    '#3e5958',
    '#627b68',
    '#8e9c78',
    '#bec398',
    '#ddd4ab',
    '#4e6458',
    '#6b7860',
    '#879071',
    '#83927b',
    '#d3bd77',
  ],
  bitterling: [
    '#365867',
    '#65868c',
    '#94aaa4',
    '#c2c7ae',
    '#e1d1b0',
    '#5d747e',
    '#8b797a',
    '#b18a80',
    '#8e9990',
    '#cdb371',
  ],
  shiner: [
    '#31596a',
    '#66838a',
    '#9db6ad',
    '#c6d5bc',
    '#ebe7c6',
    '#457181',
    '#729a9b',
    '#a2bca9',
    '#829e90',
    '#a9b9a1',
  ],
  fry: [
    '#496b67',
    '#849b81',
    '#aab795',
    '#c6cba3',
    '#e5ddb2',
    '#77816a',
    '#9e986f',
    '#beb080',
    '#a7ac86',
    '#b2a77b',
  ],
};
const profiles = {
  koi: [
    0.052, 0.072, 0.137, 0.194, 0.253, 0.287, 0.308, 0.295, 0.254, 0.173, 0.031,
  ],
  loach: [
    0.051, 0.084, 0.101, 0.134, 0.166, 0.177, 0.179, 0.184, 0.196, 0.15, 0.048,
  ],
  bitterling: [
    0.052, 0.079, 0.145, 0.251, 0.34, 0.361, 0.355, 0.324, 0.271, 0.197, 0.036,
  ],
  shiner: [
    0.05, 0.07, 0.102, 0.141, 0.186, 0.209, 0.204, 0.18, 0.142, 0.1, 0.022,
  ],
};
const markings = [
  [
    [0.88, -0.14],
    [0.85, 0.02],
    [0.69, 0.17],
    [0.53, 0.21],
    [0.41, 0.12],
    [0.39, -0.015],
    [0.31, -0.09],
    [0.37, -0.215],
    [0.55, -0.26],
    [0.72, -0.203],
  ],
  [
    [0.02, -0.26],
    [0.15, -0.13],
    [0.11, -0.016],
    [-0.02, 0.032],
    [0.04, 0.13],
    [-0.09, 0.26],
    [-0.27, 0.24],
    [-0.32, 0.12],
    [-0.23, 0.03],
    [-0.39, -0.04],
    [-0.36, -0.15],
    [-0.21, -0.27],
  ],
  [
    [-0.52, -0.17],
    [-0.47, -0.08],
    [-0.54, 0.03],
    [-0.65, 0.08],
    [-0.77, 0.035],
    [-0.81, -0.055],
    [-0.74, -0.12],
    [-0.64, -0.14],
  ],
];
const left = -1.12,
  top = -0.37,
  span = 2.16,
  height = 0.74;
function seeded(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}
function inside(x, y, polygon) {
  let result = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const [ax, ay] = polygon[i],
      [bx, by] = polygon[j];
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax)
      result = !result;
  }
  return result;
}
function bodyWidth(x, profile) {
  const q = Math.max(0, Math.min(9.999, ((x + 1.075) / 2.085) * 10)),
    i = Math.floor(q),
    t = q - i;
  const before = profile[Math.max(0, i - 1)],
    after = profile[Math.min(10, i + 2)];
  const a = profile[i],
    b = profile[i + 1];
  // Cubic interpolation keeps the flank curved between hand-placed widths.
  return (
    a +
    0.5 * (b - before) * t +
    0.5 * (2 * before - 5 * a + 4 * b - after) * t * t +
    0.5 * (3 * a - before - 3 * b + after) * t * t * t
  );
}
export function createFishBrush(f) {
  const colors = swatches[f.style] || swatches.ink,
    rand = seeded(f.seed);
  const rgb = colors.map((hex) =>
    [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
  );
  const minor = f.style === 'shiner' || f.style === 'fry',
    profile = profiles[minor ? 'shiner' : f.style] || profiles.koi;
  const plate = document.createElement('canvas');
  const density = minor ? 22 : f.style === 'loach' ? 37 : 47;
  plate.width = Math.ceil(span * density);
  plate.height = Math.ceil(height * density);
  const p = plate.getContext('2d'),
    im = p.createImageData(plate.width, plate.height);
  const dx = (rand() - 0.5) * 0.16,
    dy = (rand() - 0.5) * 0.04,
    tilt = (rand() - 0.5) * 0.22;
  const sign = rand() < 0.5 ? -1 : 1,
    crest = 0.17 + rand() * 0.055;
  for (let j = 0; j < plate.height; j++)
    for (let i = 0; i < plate.width; i++) {
      const x = left + (i + 0.5) / density,
        y = top + (j + 0.5) / density;
      if (x < -1.075 || x > 1.008) continue;
      const r = bodyWidth(x, profile),
        v = y / r;
      if (Math.abs(v) > 1) continue;
      let idx =
        v < -0.82 ? 1 : v < -0.52 ? 2 : v < crest ? 3 : v < 0.62 ? 2 : 1;
      if (y > 0.011 && y < 0.064 && x > 0.02 && x < 0.62) idx = 3;
      if (Math.abs(v) > 0.91) idx = v > 0.64 || x < -0.55 || x > 0.78 ? 0 : 1;
      const mx = x + dx,
        my = sign * (y + dy) + tilt * x * 0.12;
      let marked = false;
      if (f.style === 'loach')
        marked =
          (Math.cos(mx * 19 + my * 8) > 0.31 && Math.abs(v) < 0.61) ||
          Math.abs(v - 0.44) < 0.13;
      else if (f.style === 'shiner') marked = v > 0.14 && v < 0.46 && x < 0.62;
      else if (f.style === 'fry') marked = v > 0.2 && v < 0.58 && x < 0.52;
      else if (f.style === 'bitterling')
        marked =
          (x < 0.13 && x > -0.64 && v > -0.24 && v < 0.26) ||
          (x > 0.1 && x < 0.58 && v > 0.43);
      else if (f.style === 'amber')
        marked =
          inside(mx, my, markings[1]) ||
          inside(mx, my, markings[2]) ||
          Math.abs(v + 0.47) < 0.22;
      else marked = markings.some((mark) => inside(mx, my, mark));
      if (marked) idx = v > 0.58 || v < -0.85 ? 5 : v < -0.16 ? 7 : 6;
      if (
        v < -0.23 &&
        v > -0.4 &&
        x > -0.21 &&
        x < 0.62 &&
        (i + j * 2 + f.id) % 11 < 4
      )
        idx = marked ? 7 : 4;
      const rgbPixel = rgb[idx],
        k = (i + j * plate.width) * 4;
      im.data[k] = rgbPixel[0];
      im.data[k + 1] = rgbPixel[1];
      im.data[k + 2] = rgbPixel[2];
      im.data[k + 3] = 255;
    }
  p.putImageData(im, 0, 0);
  const px = (x) => Math.round((x - left) * density),
    py = (y) => Math.round((y - top) * density);
  function mark(x, y, dx, dy, ink) {
    p.fillStyle = colors[ink];
    p.fillRect(px(x), py(y), dx, dy);
  }
  p.globalCompositeOperation = 'source-atop';
  // Short stepped scale crescents occur in islands on the sunny side; each fish
  // gets its own omissions and a differently broken lateral line.
  for (let row = -2; row <= 2; row++)
    for (let col = 0; col < 14; col++) {
      const x = -0.78 + col * 0.102 + (row % 2) * 0.045,
        y = row * 0.073 + 0.019 * Math.cos(x * 3);
      if (
        Math.abs(y) > bodyWidth(x, profile) * 0.73 ||
        rand() > (minor ? 0.13 : 0.43)
      )
        continue;
      const shade = row > 0 || rand() < 0.45 ? 1 : 3;
      mark(x, y, 1, 1, shade);
      if (!minor && rand() < 0.7) mark(x + 0.015, y + 0.019, 1, 1, shade);
    }
  if (!minor) {
    for (const s of [-1, 1]) {
      for (let j = 0; j < 7; j++) {
        const t = j / 6;
        mark(0.65 - 0.16 * t, s * (0.11 + 0.095 * t), 1, 2, 1);
      }
      mark(0.802, s * 0.138, 3, 2, 0);
      mark(0.824, s * 0.135, 1, 1, 9);
      mark(0.847, s * 0.129, 1, 1, 4);
    }
    mark(0.96, -0.038, 1, 3, 1);
    mark(0.958, 0.044, 2, 1, 0);
  } else {
    mark(0.735, -0.053, 2, 1, 0);
    mark(0.74, 0.069, 1, 1, 0);
  }
  const shade = document.createElement('canvas');
  shade.width = plate.width;
  shade.height = plate.height;
  const shadow = shade.getContext('2d');
  shadow.drawImage(plate, 0, 0);
  shadow.globalCompositeOperation = 'source-in';
  shadow.fillStyle = '#275658';
  shadow.fillRect(0, 0, shade.width, shade.height);
  return {
    plate,
    shade,
    palette: {
      fin: rgb[8].join(','),
      deep: colors[0],
      edge: colors[1],
      light: colors[3],
    },
    minor,
  };
}
function tail(ctx, f, fin, bend, detail) {
  const base = bend(-1.0),
    tip = bend(-1.72);
  const spread = 0.23 + f.effort * 0.13;
  for (const side of [-1, 1]) {
    const lift = Math.cos(f.beatPhase - 1.55) * 0.062 * side;
    const end = -1.03 - (0.59 + side * 0.055) * f.tailLength,
      endY = tip + side * (spread + lift);
    ctx.beginPath();
    ctx.moveTo(-0.91, base + side * 0.054);
    ctx.bezierCurveTo(
      -1.2,
      base + side * 0.12,
      -1.39,
      tip + side * (spread + 0.032),
      end,
      endY
    );
    ctx.bezierCurveTo(
      end + 0.065,
      tip + side * 0.028,
      -1.3,
      base - side * 0.01,
      -1.07,
      base
    );
    ctx.closePath();
    ctx.fillStyle = 'rgba(' + fin + ',.68)';
    ctx.fill();
    if (!detail) continue;
    ctx.strokeStyle = 'rgba(' + fin + ',.56)';
    ctx.lineWidth = 0.024;
    for (let j = 1; j < 5; j++) {
      const t = j / 5;
      ctx.beginPath();
      ctx.moveTo(-1.0, base + side * 0.023);
      ctx.quadraticCurveTo(
        -1.34,
        base + (tip - base) * 0.52 + side * (0.046 + t * 0.099),
        end + 0.075 * (1 - t),
        tip + side * (0.028 + t * spread * 0.91)
      );
      ctx.stroke();
    }
  }
}

function pairedFin(ctx, f, fin, side, pectoral, detail) {
  const root = pectoral ? 0.37 : -0.33,
    span = pectoral ? 0.385 : 0.2;
  const phase = f.finPhase * (pectoral ? 1 : 0.63) + f.phase + side * 0.63;
  const open = (1 + Math.sin(phase)) * 0.5;
  const fan = 0.5 + open * 0.36 + side * f.turn * 0.22;
  const sweep = -0.24 - (1 - open) * 0.16 - f.effort * 0.13;
  const x = root + sweep * (pectoral ? 1 : 0.66),
    y = side * (0.19 + span * fan);
  ctx.beginPath();
  ctx.moveTo(root + 0.11, side * 0.16);
  ctx.bezierCurveTo(
    root + 0.065,
    side * (0.31 + span * 0.25),
    x + 0.057,
    y,
    x - 0.043,
    y
  );
  ctx.bezierCurveTo(
    x - 0.115,
    side * (0.22 + span * 0.38),
    root - 0.115,
    side * 0.21,
    root - 0.09,
    side * 0.15
  );
  ctx.closePath();
  ctx.fillStyle = 'rgba(' + fin + ',.62)';
  ctx.fill();
  if (!detail) return;
  ctx.strokeStyle = 'rgba(' + fin + ',.46)';
  ctx.lineWidth = 0.02;
  for (let j = 0; j < 4; j++) {
    ctx.beginPath();
    ctx.moveTo(root + 0.055 - j * 0.022, side * 0.18);
    ctx.quadraticCurveTo(
      root - j * 0.038,
      side * (0.22 + span * 0.38),
      x + 0.01 + j * 0.013,
      y - side * (0.01 + j * 0.035)
    );
    ctx.stroke();
  }
}
export function drawInkFish(ctx, f, brush, x, y, unit, time, dark) {
  const size = f.size * unit,
    { plate, shade, palette } = brush,
    detail = size > 19;
  const amplitude = (f.style === 'loach' ? 1.72 : 1) * (0.08 + 0.55 * f.effort),
    phase = f.beatPhase;
  function bend(pos) {
    const t = Math.max(0, (0.47 - pos) / 2.18),
      s = t * (0.23 + 0.77 * t);
    return (
      amplitude * s * Math.sin(phase - t * 3.18) -
      s * (0.54 * f.bellyTurn + 0.37 * f.tailTurn * t)
    );
  }
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(f.heading);
  const depth = f.depth;
  const projection = 1.03 - depth * 0.09;
  ctx.scale(
    size * projection,
    size * f.girth * projection * (1 - 0.28 * Math.abs(f.bank))
  );
  ctx.globalAlpha = (dark ? 0.12 : 0.09) + depth * 0.08;
  ctx.drawImage(
    shade,
    left + 0.035 + depth * 0.1,
    top + 0.08 + depth * 0.23,
    span,
    height
  );
  ctx.globalAlpha =
    (brush.minor ? 0.8 : f.style === 'ink' ? 0.85 : 1) -
    depth * (dark ? 0.12 : 0.2);
  tail(ctx, f, palette.fin, bend, detail);
  for (const side of [-1, 1]) {
    if (!brush.minor) pairedFin(ctx, f, palette.fin, side, false, false);
    pairedFin(ctx, f, palette.fin, side, true, detail);
  }
  // Only the posterior third flexes appreciably. Overlapping samples are cropped
  // inside the same plate, avoiding transparent hairlines at high-DPI widths.
  const count = detail ? 8 : 4,
    joint = 0.27,
    w = (joint - left) / count;
  for (let i = 0; i < count; i++) {
    const a = left + i * w,
      b = bend(a),
      slope = (bend(a + w) - b) / w,
      sw = w + 0.009;
    ctx.save();
    ctx.transform(1, slope, 0, 1, 0, b - a * slope);
    ctx.drawImage(
      plate,
      ((a - left) / span) * plate.width,
      0,
      (sw / span) * plate.width,
      plate.height,
      a,
      top,
      sw,
      height
    );
    ctx.restore();
  }
  const j = ((joint - left) / span) * plate.width;
  ctx.drawImage(
    plate,
    j,
    0,
    plate.width - j,
    plate.height,
    joint,
    top + 0.001,
    span + left - joint,
    height
  );
  if (detail) {
    const lift = 0.019 * Math.sin(f.beatPhase * 0.62) - f.bank * 0.13;
    ctx.beginPath();
    ctx.moveTo(0.36, -0.027);
    ctx.bezierCurveTo(
      0.21,
      -0.053 + lift,
      -0.24,
      bend(-0.24) - 0.097 + lift,
      -0.63,
      bend(-0.63) - 0.053
    );
    ctx.quadraticCurveTo(-0.3, bend(-0.3) - 0.006, 0.31, 0.003);
    ctx.closePath();
    ctx.fillStyle = 'rgba(' + palette.fin + ',.30)';
    ctx.fill();
  }
  if (time - f.peckAt >= 0 && time - f.peckAt < 0.36) {
    ctx.fillStyle = palette.deep;
    ctx.beginPath();
    ctx.ellipse(
      1,
      0,
      0.018,
      0.008 + Math.sin((time - f.peckAt) * 8.72) * 0.023,
      0,
      0,
      tau
    );
    ctx.fill();
  }
  ctx.restore();
}
