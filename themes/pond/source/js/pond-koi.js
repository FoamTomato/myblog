// Coordinates are longitudinal (x), vertical (y), lateral (z). The nose points along +x.
const TAU = Math.PI * 2;
const clamp = (v, low = 0, high = 1) => Math.max(low, Math.min(high, v));
const smooth = (v) => {
  const x = clamp(v);
  return x * x * (3 - 2 * x);
};
const skins = new WeakMap();

function paintSkin(THREE, style) {
  let textures = skins.get(THREE);
  if (!textures) {
    textures = new Map();
    skins.set(THREE, textures);
  }
  if (textures.has(style)) return textures.get(style);

  const paint = document.createElement("canvas");
  paint.width = 640;
  paint.height = 320;
  const ctx = paint.getContext("2d");
  const pixels = ctx.createImageData(paint.width, paint.height);
  const pigment = style === "showa" ? [200, 62, 23] : [217, 70, 27];
  // Each marking wraps across the back and down the flanks of one fish.
  const redPatches =
    style === "showa"
      ? [
          [0.22, 0.46, 0.11, 0.13],
          [0.44, 0.61, 0.11, 0.15],
          [0.62, 0.44, 0.1, 0.14],
          [0.85, 0.52, 0.1, 0.12],
        ]
      : [
          [0.2, 0.55, 0.085, 0.14],
          [0.38, 0.45, 0.085, 0.15],
          [0.55, 0.56, 0.105, 0.16],
          [0.66, 0.62, 0.065, 0.095],
          [0.835, 0.49, 0.09, 0.115],
        ];
  const charcoal = [
    [0.2, 0.6, 0.075, 0.1],
    [0.39, 0.43, 0.1, 0.16],
    [0.59, 0.54, 0.08, 0.12],
    [0.74, 0.43, 0.09, 0.11],
    [0.87, 0.39, 0.055, 0.08],
  ];
  function marking(u, v, shapes) {
    let edge = -2;
    for (const [x, y, rx, ry] of shapes) {
      const dx = (u - x) / rx;
      const dy = (v - y) / ry;
      edge = Math.max(edge, 1 - dx * dx - dy * dy);
    }
    return smooth(edge * 14 + 0.5);
  }
  for (let y = 0; y < paint.height; y++) {
    const v = (y + 0.5) / paint.height;
    for (let x = 0; x < paint.width; x++) {
      const u = (x + 0.5) / paint.width;
      const dorsal = 0.5 + 0.5 * Math.cos((v - 0.5) * TAU);
      const warpU =
        u +
        0.012 * Math.sin(28 * v + 14 * u) +
        0.008 * Math.sin(53 * v - 31 * u) +
        0.002 * Math.sin(104 * v + 82 * u);
      const warpV =
        v +
        0.018 * Math.sin(18 * u - 6 * v) +
        0.007 * Math.sin(66 * u + 24 * v) +
        0.003 * Math.cos(97 * v - 70 * u);
      const hi = style === "platinum" ? 0 : marking(warpU, warpV, redPatches);
      const sumi = style === "showa" ? marking(warpU, warpV, charcoal) : 0;
      const ash = (1 - dorsal) * 16;
      const scaleRow = Math.floor(v * 43);
      const sx = ((u * 54 + (scaleRow % 2) * 0.5) % 1) - 0.5;
      const sy = (v * 43) % 1;
      const arc = 0.2 + 0.58 * Math.sqrt(Math.max(0, 1 - 4 * sx * sx));
      const scales =
        smooth((0.12 - Math.abs(sy - arc)) / 0.12) *
        smooth((u - 0.09) * 14) *
        smooth((0.8 - u) * 21) *
        dorsal;
      const vein = style === "platinum" ? 1 : 0.53;
      const luster =
        Math.sin(38 * u - 10 * v) * 2.4 +
        Math.cos(v * TAU * 2) * 2.8 -
        scales * 26 * vein;
      const seed = (Math.imul(x + 1, 31847) ^ Math.imul(y + 1, 77449)) & 15;
      const pearl = style === "platinum" ? [215, 223, 222] : [236, 232, 214];
      const off = (y * paint.width + x) * 4;
      for (let c = 0; c < 3; c++) {
        const color = pearl[c] * (1 - hi) + pigment[c] * hi;
        pixels.data[off + c] =
          color * (1 - sumi) +
          [40, 43, 39][c] * sumi +
          luster -
          ash +
          seed * 0.2;
      }
      pixels.data[off + 3] = 255;
    }
  }
  ctx.putImageData(pixels, 0, 0);
  // Paired opercula and nare markings follow the volume rather than hovering on top.
  ctx.scale(paint.width, paint.height);
  for (const side of [-1, 1]) {
    const at = (n) => 0.5 + side * n;
    ctx.strokeStyle = "rgba(78,67,50,.24)";
    ctx.lineWidth = 0.003;
    ctx.beginPath();
    ctx.moveTo(0.75, at(0.175));
    ctx.quadraticCurveTo(0.79, at(0.14), 0.78, at(0.07));
    ctx.stroke();
    ctx.fillStyle = "rgba(55,47,39,.65)";
    ctx.beginPath();
    ctx.ellipse(0.945, at(0.071), 0.006, 0.006, 0, 0, TAU);
    ctx.fill();
  }
  const map = new THREE.CanvasTexture(paint);
  map.colorSpace = THREE.SRGBColorSpace;
  textures.set(style, map);
  return map;
}

const bodyProfile = [
  // x from tail root to nose; half-width and half-height.
  [-1.02, 0.036, 0.054],
  [-0.92, 0.066, 0.086],
  [-0.72, 0.105, 0.125],
  [-0.51, 0.177, 0.163],
  [-0.24, 0.255, 0.199],
  [0.04, 0.31, 0.229],
  [0.31, 0.336, 0.242],
  [0.5, 0.326, 0.235],
  [0.67, 0.296, 0.217],
  [0.84, 0.247, 0.173],
  [0.99, 0.158, 0.104],
  [1.095, 0.065, 0.052],
  [1.117, 0.004, 0.012],
];
function profileAt(x) {
  let i = 0;
  while (i < bodyProfile.length - 2 && x > bodyProfile[i + 1][0]) i++;
  const a = bodyProfile[i],
    b = bodyProfile[i + 1],
    before = bodyProfile[Math.max(0, i - 1)],
    after = bodyProfile[Math.min(bodyProfile.length - 1, i + 2)];
  const span = b[0] - a[0],
    t = clamp((x - a[0]) / span),
    t2 = t * t,
    t3 = t2 * t;
  return [1, 2].map(
    (k) =>
      (2 * t3 - 3 * t2 + 1) * a[k] +
      (((t3 - 2 * t2 + t) * (b[k] - before[k])) / (b[0] - before[0])) * span +
      (-2 * t3 + 3 * t2) * b[k] +
      (((t3 - t2) * (after[k] - a[k])) / (after[0] - a[0])) * span,
  );
}
function hull(THREE) {
  const vertices = [],
    uv = [],
    index = [];
  const rings = 40,
    sides = 24;
  for (let i = 0; i <= rings; i++) {
    const u = i / rings;
    const x = -1.02 + u * 2.137;
    const [w, h] = profileAt(x);
    for (let j = 0; j <= sides; j++) {
      const v = j / sides,
        theta = TAU * (v - 0.5),
        c = Math.cos(theta);
      vertices.push(x, h * c * (c >= 0 ? 1 : 0.81), w * Math.sin(theta));
      uv.push(u, v);
      if (i < rings && j < sides) {
        const a = i * (sides + 1) + j,
          b = a + sides + 1;
        index.push(a, a + 1, b, b, a + 1, b + 1);
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(index);
  geo.computeVertexNormals();
  return geo;
}

function fins(THREE, style) {
  const vertices = [],
    colors = [],
    index = [],
    finMotion = [];
  const finColor = new THREE.Color(
    style === "platinum" ? "#e6e1c2" : "#e1d4b7",
  );
  const rayColor = new THREE.Color(style === "showa" ? "#927c65" : "#b8a17e");
  // A web of translucent rays instead of flat triangular paddles.
  function web(rows, cols, shape, flap) {
    const start = vertices.length / 3;
    for (let r = 0; r <= rows; r++) {
      const t = r / rows;
      for (let c = 0; c <= cols; c++) {
        const s = c / cols;
        vertices.push(...shape(t, s));
        finMotion.push(flap * t * t);
        const rib = c % 3 === 0;
        const ink = rib ? rayColor : finColor;
        colors.push(ink.r, ink.g, ink.b, (rib ? 0.75 : 0.53) * (1 - 0.4 * t));
        if (r < rows && c < cols) {
          const a = start + r * (cols + 1) + c,
            b = a + cols + 1;
          index.push(a, b, a + 1, b, b + 1, a + 1);
        }
      }
    }
  }
  for (const side of [-1, 1]) {
    web(
      5,
      18,
      (t, s) => [
        0.41 - 0.23 * s - t * (0.19 + 0.37 * s),
        -0.014 - 0.035 * s + 0.055 * Math.sin(t * Math.PI) - 0.085 * t,
        side *
          (0.23 +
            0.065 * s +
            t * (0.2 + 0.2 * Math.sin(Math.PI * s) + 0.05 * (1 - s))),
      ],
      side,
    );
    web(
      4,
      12,
      (t, s) => [
        -0.15 - 0.15 * s - t * (0.14 + 0.12 * s),
        -0.076 - 0.07 * t,
        side * (0.16 + 0.04 * s + t * (0.1 + 0.1 * Math.sin(Math.PI * s))),
      ],
      side * 0.4,
    );
  }
  web(
    10,
    24,
    (t, s) => {
      const across = s * 2 - 1,
        lobe = Math.abs(across) ** 1.3;
      return [
        -0.98 - t * (0.355 + 0.2 * lobe),
        0.015 + across * (0.045 + t * 0.26),
        across * (0.02 + t * 0.18) + t * t * 0.065,
      ];
    },
    0,
  );
  web(
    4,
    21,
    (t, s) => {
      const x = -0.54 + s * 0.88;
      const [, h] = profileAt(x);
      return [
        x - 0.095 * t,
        h - 0.014 + t * (0.034 + 0.1 * Math.sin(s * Math.PI) ** 0.7),
        0.006 + 0.044 * t,
      ];
    },
    0,
  );
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
  geo.setAttribute("color", new THREE.Float32BufferAttribute(colors, 4));
  geo.setIndex(index);
  geo.computeVertexNormals();
  return { geo, finMotion };
}

export function createKoi(THREE, style = "kohaku") {
  const object = new THREE.Group();
  const body = new THREE.Mesh(
    hull(THREE),
    new THREE.MeshStandardMaterial({
      map: paintSkin(THREE, style),
      roughness: 0.43,
      metalness: 0.055,
    }),
  );
  const { geo, finMotion } = fins(THREE, style);
  const membrane = new THREE.Mesh(
    geo,
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      roughness: 0.72,
    }),
  );
  membrane.material.forceSinglePass = true;
  object.add(body, membrane);
  const eyeGeometry = new THREE.SphereGeometry(1, 10, 7);
  const iris = new THREE.MeshStandardMaterial({
    color: 0xb89857,
    roughness: 0.4,
  });
  const pupil = new THREE.MeshStandardMaterial({
    color: 0x161b1b,
    roughness: 0.15,
  });
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(eyeGeometry, iris);
    eye.scale.set(0.047, 0.031, 0.039);
    eye.position.set(0.812, 0.126, side * 0.179);
    const center = new THREE.Mesh(eyeGeometry, pupil);
    center.scale.set(0.027, 0.023, 0.025);
    center.position.set(0.822, 0.145, side * 0.183);
    object.add(eye, center);
  }
  const parts = [body, membrane].map((mesh) => {
    const vertices = mesh.geometry.attributes.position;
    vertices.setUsage(THREE.DynamicDrawUsage);
    const base = vertices.array.slice();
    // Keep a conservative bound for the flexing tail.
    mesh.geometry.computeBoundingSphere();
    mesh.geometry.boundingSphere.radius += 0.42;
    return { vertices, base };
  });
  const angle = style === "showa" ? 1.2 : style === "platinum" ? 3.1 : 0;
  function swim(time, speed = 1, turn = 0) {
    const intensity = clamp(speed, 0, 2.2);
    const phase = time * 3.4 + angle;
    for (let p = 0; p < parts.length; p++) {
      const { vertices, base } = parts[p];
      const out = vertices.array;
      for (let i = 0; i < base.length; i += 3) {
        const x = base[i],
          tail = clamp((0.58 - x) / 2.17),
          bend = tail * tail;
        const wave = Math.sin(phase + 3.8 * tail);
        const amplitude = 0.24 + 0.19 * intensity;
        out[i + 2] =
          base[i + 2] + bend * (amplitude * wave - clamp(turn, -1, 1) * 0.28);
        // Slightly shorten the body at full sweep so the tail doesn't stretch.
        out[i] = x + 0.043 * bend * wave * wave;
        if (p === 1)
          out[i + 1] =
            base[i + 1] + finMotion[i / 3] * Math.sin(phase * 0.66) * 0.068;
      }
      vertices.needsUpdate = true;
    }
  }
  return { object, swim };
}
