// Indexed pixel drawings are made on their native grid. The final small rotation
// buffer aligns articulated silhouettes with the same display pixels as the koi.
const dot = (p, x, y, c) => {
  p.fillStyle = c;
  p.fillRect(Math.round(x), Math.round(y), 1, 1);
};

function tile(w, h) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  return canvas;
}

function pixels(rows, colors) {
  const image = tile(Math.max(...rows.map((r) => r.length)), rows.length),
    p = image.getContext('2d');
  rows.forEach((line, y) => {
    for (let x = 0; x < line.length; x++) {
      const c = colors[line[x]];
      if (c) dot(p, x, y, c);
    }
  });
  return image;
}

function line(p, x1, y1, x2, y2, color) {
  let x = Math.round(x1),
    y = Math.round(y1);
  x2 = Math.round(x2);
  y2 = Math.round(y2);
  const dx = Math.abs(x2 - x),
    dy = -Math.abs(y2 - y),
    sx = x < x2 ? 1 : -1,
    sy = y < y2 ? 1 : -1;
  let error = dx + dy;
  p.fillStyle = color;
  for (;;) {
    p.fillRect(x, y, 1, 1);
    if (x === x2 && y === y2) break;
    const next = 2 * error;
    if (next >= dy) {
      error += dy;
      x += sx;
    }
    if (next <= dx) {
      error += dx;
      y += sy;
    }
  }
}

function stroke(p, points, color) {
  for (let j = 1; j < points.length; j++) line(p, ...points[j - 1], ...points[j], color);
}

function field(p, points, color) {
  const ys = points.map((a) => a[1]);
  p.fillStyle = color;
  for (let y = Math.min(...ys); y <= Math.max(...ys); y++) {
    const crossings = [];
    for (let j = 0, k = points.length - 1; j < points.length; k = j++) {
      const a = points[j],
        b = points[k];
      const aAbove = a[1] > y;
      const bAbove = b[1] > y;
      if (aAbove === bAbove) continue;
      crossings.push(a[0] + ((y - a[1]) * (b[0] - a[0])) / (b[1] - a[1]));
    }
    crossings.sort((a, b) => a - b);
    for (let j = 0; j + 1 < crossings.length; j += 2) {
      const start = Math.ceil(crossings[j]);
      p.fillRect(start, y, Math.floor(crossings[j + 1]) - start + 1, 1);
    }
  }
}

const outlines = [
  [
    [26, 18],
    [49, 12],
    [50, 11],
    [46, 8],
    [40, 5],
    [31, 3],
    [24, 3],
    [20, 2],
    [13, 4],
    [8, 7],
    [4, 10],
    [2, 15],
    [2, 20],
    [5, 25],
    [10, 28],
    [16, 31],
    [25, 33],
    [31, 33],
    [39, 31],
    [45, 28],
    [49, 25],
    [49, 24],
  ],
  [
    [26, 18],
    [45, 9],
    [44, 7],
    [37, 5],
    [29, 4],
    [24, 3],
    [20, 4],
    [16, 3],
    [9, 6],
    [6, 10],
    [3, 14],
    [4, 18],
    [3, 20],
    [6, 24],
    [12, 27],
    [17, 30],
    [25, 31],
    [31, 30],
    [38, 30],
    [46, 26],
    [50, 22],
    [51, 19],
    [49, 18],
  ],
  [
    [26, 18],
    [51, 19],
    [50, 15],
    [51, 13],
    [47, 10],
    [43, 8],
    [38, 5],
    [29, 4],
    [24, 4],
    [20, 5],
    [15, 4],
    [9, 7],
    [6, 10],
    [4, 13],
    [3, 18],
    [5, 22],
    [10, 27],
    [16, 29],
    [22, 31],
    [30, 32],
    [38, 31],
    [45, 28],
    [49, 24],
  ],
];
const leafColors = [
  ['#48766b', '#668d74', '#8aa480', '#a1b68a', '#bac498', '#cbd7ac'],
  ['#4a7976', '#719789', '#86a899', '#a0b7a0', '#b4c5a1', '#d4dfb6'],
  ['#4e7366', '#748c70', '#899d76', '#a8af80', '#bfc190', '#d2cc93'],
];

function lily(index) {
  const image = tile(54, 36),
    p = image.getContext('2d'),
    colors = leafColors[index],
    border = outlines[index];
  field(p, border, colors[1]);
  p.globalCompositeOperation = 'source-atop';
  // Broad terraces of light follow the leaf lobes, with a few two-pixel broken edges.
  field(
    p,
    [
      [1, 0],
      [54, 0],
      [54, 8],
      [44, 12],
      [38, 13],
      [32, 17],
      [25, 16],
      [20, 19],
      [15, 18],
      [12, 20],
      [8, 19],
      [1, 21],
    ],
    colors[2]
  );
  field(
    p,
    [
      [1, 0],
      [46, 0],
      [44, 5],
      [36, 8],
      [31, 9],
      [24, 13],
      [18, 13],
      [16, 15],
      [8, 15],
      [6, 16],
      [1, 15],
    ],
    colors[3]
  );
  field(
    p,
    [
      [0, 0],
      [31, 0],
      [24, 6],
      [18, 6],
      [15, 9],
      [10, 9],
      [9, 11],
      [4, 11],
      [0, 14],
    ],
    colors[4]
  );
  field(
    p,
    [
      [4, 26],
      [14, 28],
      [17, 30],
      [24, 29],
      [29, 31],
      [36, 29],
      [40, 29],
      [47, 23],
      [54, 21],
      [54, 36],
      [1, 36],
    ],
    colors[0]
  );
  if (index === 1)
    field(
      p,
      [
        [18, 22],
        [23, 19],
        [26, 18],
        [24, 22],
        [22, 24],
        [19, 26],
        [15, 26],
      ],
      colors[2]
    );
  const veins = [
    [
      [26, 18],
      [20, 16],
      [15, 13],
      [9, 12],
    ],
    [
      [26, 18],
      [24, 13],
      [18, 8],
      [17, 6],
    ],
    [
      [26, 18],
      [29, 12],
      [31, 9],
      [36, 6],
    ],
    [
      [26, 18],
      [34, 16],
      [39, 12],
      [45, 11],
    ],
    [
      [26, 18],
      [33, 22],
      [38, 23],
      [44, 26],
    ],
    [
      [26, 18],
      [27, 23],
      [31, 29],
    ],
    [
      [26, 18],
      [22, 22],
      [17, 25],
      [13, 26],
    ],
    [
      [26, 18],
      [19, 20],
      [13, 20],
      [6, 22],
    ],
  ];
  veins.forEach((v, j) => {
    stroke(p, v, j % 3 ? colors[3] : colors[1]);
    if (j % 3 === 0) line(p, v[1][0] + 1, v[1][1], v[1][0] + 3, v[1][1] + 1, colors[4]);
  });
  stroke(
    p,
    [
      [28, 18],
      [37, 18],
      [44, 20],
      [49, 20],
    ],
    colors[5]
  );
  [
    [10, 11],
    [12, 10],
    [17, 7],
    [21, 8],
    [33, 11],
    [38, 12],
    [7, 21],
    [13, 25],
    [16, 25],
    [35, 26],
    [41, 24],
    [31, 23],
  ].forEach(([x, y], j) => dot(p, x + (index % 2), y, colors[j % 2 ? 3 : 2]));
  p.globalCompositeOperation = 'source-over';
  // Tiny beads have a cool penumbra, a warm one-pixel glint and an offset reflection.
  [
    [15, 13, 2],
    [20, 10, 1],
    [12, 15, 1],
  ].forEach(([x, y, n]) => {
    p.fillStyle = colors[0];
    p.fillRect(x, y, n + 1, n);
    p.fillStyle = colors[5];
    p.fillRect(x, y - 1, n, 1);
    dot(p, x + 1, y + 1, colors[3]);
  });
  return image;
}

const flowerRows = [
  '..........p..........',
  '......q..prp..q......',
  '......rppuruppq......',
  '...p..ruuuvuur..p....',
  '...qpruvvuvvuurpq....',
  '...qruuvvvvvuurq.....',
  '.pprruuvvvvuvuurppq..',
  '..rruvvuuuvuuvuurp...',
  '..qruuuurrruuuuurq...',
  'pqruuurrooooruuuurrp.',
  '.quuvrrocccooruvuurq.',
  '..qrurocaaacoruurrq..',
  '...qurrocaacorruuq...',
  '..qruuvroocoruvuurrp.',
  '.qruvvuurrorruuvvurr.',
  '...qruuvurruuuvuurq..',
  '....qrrruuvvuurrq....',
  '......qruuvuurrq.....',
  '......qrruuruq.......',
  '........qrrq.........',
  '.........qq..........',
];

const frogRows = [
  '.......................',
  '............kggk.......',
  '..........kgdYYdk......',
  '.......kggmmYWkYgk.....',
  '....kggmmLLgggmmmgk....',
  '..kgmLLHLLLhLmmmhmgk...',
  '.kgmhhLLmmhLhhLLLhmggk.',
  'kgmLLLmmLHHhLLmLLmLmhgk',
  'kgmmmLhHHHmmLmgmmLmhhmk',
  '.kgmhmLLmLLmLhhLmgggmk.',
  '..kgmmmLHHHLLmmLhmmgk..',
  '....kggLmmmmmggmmgk....',
  '.......kggmgYkkYgk.....',
  '..........kggYYgk......',
  '............kggk.......',
];
const frogColors = {
  k: '#355a47',
  g: '#53774d',
  m: '#729458',
  L: '#98b46a',
  h: '#68874a',
  H: '#c3c67a',
  Y: '#d3ad67',
  W: '#f5dfa3',
  d: '#454d37',
};

const shellRows = [
  '........kkk.........',
  '.....kkklloook......',
  '...kkggllhoollok....',
  '..kggmhlLOOlhggok...',
  '.kggmmLLLhhgglllokk.',
  'kgmhlLggllOHLLllllk.',
  'kgmLggmLLllLllmHmmmk',
  'kgLLglLHHlgggmmLmmmk',
  '.kLlLHHhlggLlhhmlmk.',
  '.kgglhlggLHHhlLggmk.',
  '..koggglLHLllggmmk..',
  '...koolLLllggmmmk...',
  '....koollggmokkk....',
  '......kkookkk.......',
  '........kk..........',
];
const shellColors = {
  k: '#526152',
  g: '#607454',
  m: '#7c8858',
  l: '#959052',
  L: '#b19c5f',
  h: '#b9aa70',
  H: '#d0b878',
  o: '#6b7052',
  O: '#b59d66',
};
const stoneRows = [
  '......ssss..........',
  '....sswwwwss........',
  '...swwwwwwwmss......',
  '..swwhwwwwmmwwss....',
  '.swwwhwwwmmmmwwwss..',
  '.swwwwwmmmmmmwwmms..',
  'smmwmmmmmdmmmmmmmms.',
  '.smmmmdmdddddmmmdss.',
  '..sddddddssssssss...',
  '....ssssss..........',
];

export function createPixelWildlifeArt() {
  const assets = {
    leaves: [0, 1, 2].map(lily),
    flower: pixels(flowerRows, {
      p: '#a5627a',
      q: '#c87d91',
      r: '#e0a1a3',
      u: '#edc1b3',
      v: '#f6d9c3',
      o: '#a78953',
      c: '#c29d58',
      a: '#e7c57e',
    }),
    frog: pixels(frogRows, frogColors),
    shell: pixels(shellRows, shellColors),
    stone: pixels(stoneRows, {
      s: '#6c8787',
      w: '#b3c1b7',
      h: '#c6cbbd',
      m: '#8ea5a0',
      d: '#749392',
    }),
  };
  const prepared = new Map();
  const animalPoses = new Map();
  const ids = new WeakMap();
  let nextId = 1;
  let local = null;
  const sprig = tile(28, 33),
    s = sprig.getContext('2d');
  stroke(
    s,
    [
      [13, 31],
      [12, 24],
      [9, 16],
      [8, 9],
      [4, 2],
    ],
    '#6d9180'
  );
  stroke(
    s,
    [
      [13, 31],
      [16, 23],
      [17, 15],
      [21, 6],
      [24, 3],
    ],
    '#789781'
  );
  stroke(
    s,
    [
      [13, 31],
      [9, 26],
      [6, 19],
      [4, 16],
      [1, 14],
    ],
    '#88a189'
  );
  stroke(
    s,
    [
      [13, 30],
      [14, 22],
      [12, 13],
      [11, 9],
    ],
    '#b0b893'
  );
  stroke(
    s,
    [
      [18, 15],
      [20, 8],
      [23, 4],
    ],
    '#aab893'
  );
  assets.sprig = sprig;

  // Immutable pose and orientation tiles avoid a GPU copy when the next animal
  // changes pose. Bound both caches so long sessions and resizes stay inexpensive.
  function remember(cache, key, limit, paint) {
    let result = cache.get(key);
    if (result) return result;
    if (cache.size >= limit) {
      const first = cache.keys().next().value;
      cache.delete(first);
    }
    result = paint();
    cache.set(key, result);
    return result;
  }

  function blit(ctx, image, x, y, pitch) {
    const extent = image.width,
      center = extent / 2;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(
      image,
      Math.round(x / pitch - center) * pitch,
      Math.round(y / pitch - center) * pitch,
      extent * pitch,
      extent * pitch
    );
    ctx.restore();
  }

  function place(ctx, image, x, y, width, height, angle, pitch, mirror = 1) {
    if (!ids.has(image)) ids.set(image, nextId++);
    const pw = Math.max(1, Math.round(width / pitch)),
      ph = Math.max(1, Math.round(height / pitch));
    const facing = Math.round((angle * 36) / Math.PI);
    const key = ids.get(image) + '/' + pw + '/' + ph + '/' + facing + '/' + mirror;
    const spun = remember(prepared, key, 384, () => {
      const n = Math.ceil(Math.hypot(pw, ph)) + 3,
        im = tile(n, n),
        p = im.getContext('2d');
      p.imageSmoothingEnabled = false;
      p.translate(n / 2, n / 2);
      p.rotate((facing * Math.PI) / 36);
      p.scale(mirror, 1);
      p.drawImage(image, -pw / 2, -ph / 2, pw, ph);
      return im;
    });
    blit(ctx, spun, x, y, pitch);
  }

  function pose(key, paint) {
    return remember(animalPoses, key, 80, () => {
      const image = tile(50, 46);
      local = image.getContext('2d');
      local.imageSmoothingEnabled = false;
      paint();
      return image;
    });
  }

  function nativeActor(ctx, key, x, y, size, angle, pitch, paint) {
    const cells = Math.max(8, Math.round(size / pitch));
    const facing = Math.round((angle * 36) / Math.PI);
    const result = remember(prepared, key + '/' + cells + '/' + facing, 384, () => {
      const n = Math.ceil(cells * 1.49) + 5,
        image = tile(n, n),
        p = image.getContext('2d');
      const c = Math.cos((facing * Math.PI) / 36) * cells,
        s = Math.sin((facing * Math.PI) / 36) * cells,
        mid = Math.floor(n / 2);
      const point = (u, v) => [
        Math.round(mid + c * u - s * v),
        Math.round(mid + s * u + c * v),
      ];
      paint(p, point, cells);
      return image;
    });
    blit(ctx, result, x, y, pitch);
  }

  function frog(ctx, f, size, t, pitch) {
    const blink = Math.abs(t - f.blinkAt) < 0.1,
      breathing = Math.sin(f.breath) > 0.6;
    const key =
      'frog/' +
      Math.round(f.stroke * 8) +
      '/' +
      Math.round(f.squat * 3) +
      '/' +
      Number(blink) +
      '/' +
      Number(breathing) +
      '/' +
      Number(f.gaze > 0.45);
    const body = pose(key, () => {
      const cx = 26,
        cy = 23;
      for (const side of [-1, 1]) {
        const k = Math.min(
          1,
          Math.max(0, f.stroke + side * 0.054 * Math.sin(f.breath * 0.5))
        );
        const px = (x, y) => [Math.round(cx + x), Math.round(cy + y * side)];
        const knee = px(-1 - k * 11, 14 - k * 8),
          ankle = px(-16 - k * 4, 7 - k * 4),
          feet = px(-13 - k * 9, 13 - k * 9);
        const elbow = px(1 - 3 * k, 12 - k * 2),
          palm = px(8 - 4 * k, 12 - k * 2);
        const thigh = [
          px(-7, 2),
          px(-1, 4),
          [knee[0] + 1, knee[1] - 2 * side],
          knee,
          [knee[0] - 2, knee[1] + side],
          px(-10 - k * 2, 10 - k * 3),
        ];
        field(local, thigh, '#5d814f');
        line(local, knee[0] - 2, knee[1] + side, ankle[0], ankle[1] + side, '#4c704a');
        line(local, ...px(-7, 4), knee[0] - 1, knee[1] - side, '#b9bd74');
        const shin = [
          knee,
          [knee[0] - 1, knee[1] + side],
          [ankle[0], ankle[1] + side],
          ankle,
          [ankle[0] + 1, ankle[1] - side / 2],
        ];
        field(
          local,
          shin.map(([x, y]) => [Math.round(x), Math.round(y)]),
          '#53724c'
        );
        line(local, ...ankle, ...feet, '#83945b');
        line(local, ...feet, feet[0] - 3, feet[1] + side * 2, '#507451');
        dot(local, feet[0] - 3, feet[1] + side * 3, '#a7a66c');
        dot(local, feet[0] - 1, feet[1] + side * 3, '#9ea56a');
        line(local, ...px(4, 3), ...elbow, '#56724e');
        line(local, ...elbow, ...palm, '#8b985e');
        line(local, palm[0], palm[1], palm[0] + 2, palm[1] + side, '#c6bb79');
        dot(local, palm[0] + 1, palm[1] + side * 2, '#9c9f69');
      }
      const breath = Math.sin(f.breath) > 0.6 ? 1 : 0;
      local.drawImage(
        assets.frog,
        15 + Math.round(f.squat * 2),
        15 - breath,
        24 - Math.round(f.squat * 2),
        16 + breath
      );
      const iris = Math.abs(t - f.blinkAt) > 0.1;
      for (const side of [-1, 1]) {
        const y = side < 0 ? 18 : 28;
        if (iris) {
          dot(local, 32 + (f.gaze > 0.45 ? 1 : 0), y, '#394d40');
          dot(local, 33, y - 1, '#dfcb81');
        } else line(local, 31, y, 33, y, '#93984f');
      }
    });
    place(ctx, body, f.x, f.y - f.height * 0.64, size * 2.2, size * 2.03, f.angle, pitch);
  }

  function dragonfly(ctx, f, span, pitch) {
    const beat = Math.floor((f.wing / (Math.PI * 2)) * 8),
      settle = Math.round(f.settle * 3),
      tail = Math.round(f.tail * 3);
    const key = 'dragonfly/' + Number(f.warm) + '/' + beat + '/' + settle + '/' + tail;
    nativeActor(
      ctx,
      key,
      f.x,
      f.y - f.height * 0.61,
      span,
      f.angle,
      pitch,
      (p, Q, cells) => {
        for (const side of [-1, 1])
          for (let hind = 1; hind >= 0; hind--) {
            const flap =
              Math.sin((beat * Math.PI) / 4 - side * 0.29 + hind * 1.2) * (1 - settle / 3);
            const sweep = (hind ? 2.1 : 1.21) + flap * 0.17;
            const cs = Math.cos(sweep),
              sn = Math.sin(sweep),
              length = (hind ? 0.44 : 0.53) * (1 - 0.21 * Math.abs(flap));
            const wing = (d, chord) =>
              Q(
                (hind ? -0.025 : 0.043) + cs * d - sn * chord,
                side * (0.017 + sn * d + cs * chord)
              );
            const outline = [
              wing(0, 0),
              wing(length * 0.34, -0.025),
              wing(length * 0.78, -0.043),
              wing(length, -0.032),
              wing(length * 0.99, 0.018),
              wing(length * 0.69, hind ? 0.09 : 0.067),
              wing(length * 0.36, hind ? 0.095 : 0.063),
              wing(0, 0.014),
            ];
            field(p, outline, hind ? '#a3c1b5dc' : '#c4d1bacc');
            stroke(p, outline.slice(0, 4), hind ? '#779891de' : '#77979aed');
            stroke(
              p,
              [wing(0.016, 0.007), wing(length * 0.56, 0.023), wing(length * 0.87, 0.007)],
              '#91b0a6'
            );
            if (cells > 21) {
              line(
                p,
                ...wing(length * 0.43, -0.014),
                ...wing(length * 0.49, 0.045),
                '#b2c7b5'
              );
              line(
                p,
                ...wing(length * 0.66, -0.019),
                ...wing(length * 0.74, 0.031),
                '#dae1bd'
              );
            }
            line(
              p,
              ...wing(length * 0.82, -0.034),
              ...wing(length * 0.95, -0.033),
              f.warm ? '#ab8559' : '#889374'
            );
          }
        const abdomen = f.warm ? '#93684f' : '#487b78',
          light = f.warm ? '#cd986a' : '#a2b99d';
        const abdomenPoints = [];
        for (let i = 0; i < 7; i++)
          abdomenPoints.push(Q(-0.005 - i * 0.061, tail * i * i * 0.00048));
        stroke(p, abdomenPoints, abdomen);
        for (let i = 1; i < 7; i += 2) {
          const point = abdomenPoints[i];
          dot(p, point[0], point[1], light);
        }
        const chest = [
          Q(-0.056, -0.027),
          Q(-0.008, -0.054),
          Q(0.089, -0.04),
          Q(0.119, 0.004),
          Q(0.063, 0.05),
          Q(-0.04, 0.037),
        ];
        field(p, chest, abdomen);
        line(p, ...Q(-0.014, -0.027), ...Q(0.053, -0.03), light);
        line(p, ...Q(0.112, -0.032), ...Q(0.13, 0.033), '#405e59');
        dot(p, ...Q(0.128, -0.033), f.warm ? '#c89c73' : '#aec1aa');
      }
    );
  }

  function turtle(ctx, t, size, pitch) {
    const swimming = t.mode === 'dive' || t.mode === 'paddle';
    const gait = swimming ? Math.floor((t.stroke % (Math.PI * 2)) * 1.9) : 0;
    const key = 'terrapin/' + Number(swimming) + '/' + gait + '/' + Math.round(t.neck * 6);
    const body = pose(key, () => {
      const p = local;
      for (const side of [-1, 1]) {
        const forward =
          t.mode === 'dive' || t.mode === 'paddle' ? Math.sin(t.stroke + side * 0.7) : 0.1;
        const hind =
          t.mode === 'dive' || t.mode === 'paddle' ? Math.sin(t.stroke + side * 2.1) : -0.2;
        const limb = (base, step, dy) => {
          const x = Math.round(base + step * 3),
            y = 23 + side * dy;
          field(
            p,
            [
              [base + 1, 23 + side * 3],
              [base + 3, 23 + side * 5],
              [x + 2, y],
              [x, y + side],
              [x - 2, y],
            ],
            '#697f60'
          );
          dot(p, x + 1, y, '#b4ad77');
        };
        limb(29, forward, 12);
        limb(17, hind, 11);
      }
      stroke(
        p,
        [
          [15, 24],
          [11, 25],
          [7, 27],
        ],
        '#6b8061'
      );
      const neck = 2 + Math.round(t.neck * 6);
      p.fillStyle = '#718459';
      p.fillRect(30, 21, 4 + neck, 5);
      field(
        p,
        [
          [32 + neck, 20],
          [36 + neck, 20],
          [38 + neck, 22],
          [38 + neck, 24],
          [35 + neck, 25],
          [32 + neck, 24],
        ],
        '#889663'
      );
      line(p, 34 + neck, 21, 36 + neck, 21, '#bcab72');
      dot(p, 36 + neck, 22, '#485745');
      dot(p, 37 + neck, 24, '#ccaa77');
      p.drawImage(assets.shell, 13, 15, 22, 16);
    });
    place(ctx, body, t.x, t.y, size * 1.9, size * 1.75, t.angle, pitch);
  }

  function strider(ctx, s, size, pitch) {
    const push = Math.round(s.push * 5) / 5;
    const key = 'strider/' + push + '/' + Number(Math.sin(s.leg) > 0.4);
    nativeActor(ctx, key, s.x, s.y, size * 1.24, s.angle, pitch, (p, Q) => {
      for (const side of [-1, 1]) {
        const pt = (u, v) => Q(u, side * v);
        stroke(p, [pt(0.12, 0.02), pt(0.22, 0.1), pt(0.33, 0.16)], '#708479');
        stroke(
          p,
          [
            pt(0.06, 0.03),
            pt(0.07, 0.2),
            pt(0.21 - push * 0.21, 0.4),
            pt(0.34 - push * 0.31, 0.45),
          ],
          '#59746b'
        );
        stroke(
          p,
          [
            pt(-0.05, 0.02),
            pt(-0.22, 0.13),
            pt(-0.41 - push * 0.04, 0.36),
            pt(-0.51 - push * 0.06, 0.38),
          ],
          '#749184'
        );
        dot(p, ...pt(0.35 - push * 0.31, 0.45), '#a6b7a1');
      }
      line(p, ...Q(-0.25, 0), ...Q(0.14, 0), '#56665a');
      line(p, ...Q(-0.06, -0.028), ...Q(0.08, -0.028), '#a29568');
      dot(p, ...Q(0.16, 0), '#4a695e');
    });
  }

  const shadow = pixels(
    [
      '......ssssssss.....',
      '...ssbbbbbbbbbsss..',
      '.ssbbbbbbbbbbbbbbss',
      '.sbbbbbbbbbbbbbbbbs',
      '...ssbbbbbbbbbsss..',
      '......sssssss......',
    ],
    { s: '#4d7a7382', b: '#517770ad' }
  );
  function shade(ctx, x, y, r, pitch, angle = 0) {
    ctx.save();
    ctx.globalAlpha *= 0.31;
    place(ctx, shadow, x, y, r * 1.87, r * 0.67, angle, pitch);
    ctx.restore();
  }

  function pad(ctx, pad, t, pitch) {
    const size = pad.r;
    const theta = pad.tilt * 0.68 + pad.sway * 0.056,
      flip = pad.i === 0 ? -1 : 1;
    // Each colony has a different mix of adult, folded and recently opened pads.
    place(
      ctx,
      assets.leaves[pad.i],
      pad.x,
      pad.y,
      size * 1.93,
      size * (1.28 + pad.sway * 0.015),
      theta,
      pitch,
      flip
    );
    const x = pad.x + pad.dx * size,
      y = pad.y + pad.dy * size;
    place(
      ctx,
      assets.leaves[(pad.i + 2) % 3],
      x,
      y,
      size * (pad.i === 2 ? 0.95 : 0.75),
      size * (pad.i === 2 ? 0.62 : 0.48),
      theta + 0.52,
      pitch,
      -flip
    );
    if (pad.i === 0)
      place(
        ctx,
        assets.leaves[1],
        x - size * 0.1,
        y - size * 0.36,
        size * 0.43,
        size * 0.26,
        theta - 0.19,
        pitch,
        flip
      );
    if (pad.flower) {
      const r = size * 0.86;
      place(
        ctx,
        assets.flower,
        pad.x + size * 0.2,
        pad.y - size * 0.21,
        r,
        r * 0.84,
        theta * 0.35,
        pitch
      );
    }
  }

  function reeds(ctx, x, y, width, pitch, flip = 1) {
    place(ctx, assets.sprig, x, y, width, width * 1.18, 0, pitch, flip);
  }
  function rock(ctx, x, y, width, pitch, rotate = 0) {
    place(ctx, assets.stone, x, y, width, width * 0.52, rotate, pitch);
  }
  function ripple(ctx, x, y, r, alpha, pitch) {
    ctx.save();
    ctx.globalAlpha *= alpha;
    ctx.fillStyle = '#8baeab';
    const a = Math.max(1, Math.round(r / pitch)),
      b = Math.max(1, Math.round(a * 0.34));
    const xx = Math.round(x / pitch),
      yy = Math.round(y / pitch);
    for (const sign of [-1, 1]) {
      ctx.fillRect((xx - a) * pitch, (yy + sign * b * 0.36) * pitch, pitch * 2, pitch);
      ctx.fillRect((xx + a - 1) * pitch, (yy + sign * b * 0.31) * pitch, pitch, pitch);
      ctx.fillRect(
        (xx - Math.floor(a * 0.45)) * pitch,
        (yy + sign * b) * pitch,
        Math.max(1, a * 0.72) * pitch,
        pitch
      );
    }
    ctx.restore();
  }

  function release() {
    prepared.clear();
    animalPoses.clear();
    local = null;
    for (const image of [
      shadow,
      ...assets.leaves,
      assets.flower,
      assets.frog,
      assets.shell,
      assets.stone,
      assets.sprig,
    ])
      image.width = image.height = 1;
  }
  return { frog, dragonfly, turtle, strider, shade, pad, reeds, rock, ripple, release };
}
