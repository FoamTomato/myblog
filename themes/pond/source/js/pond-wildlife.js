// Coordinates in the animal drawings run from the head (top) to the tail or feet.
const TAU = Math.PI * 2;
const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
const ease = (t) => t * t * (3 - 2 * t);
const mix = (a, b, t) => a + (b - a) * t;
const turn = (a, b, t) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * t;
const facing = (dx, dy) => Math.atan2(dx, -dy);

function loadCel(name) {
  return new Promise((resolve) => {
    const image = new Image();
    image.decoding = 'async';
    image.onload = () => resolve(image);
    image.onerror = () => resolve(null);
    image.src = '/img/pond-' + name + '.webp';
  });
}

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.ceil(w);
  c.height = Math.ceil(h);
  return c;
}

function silhouette(source) {
  const w = 100,
    h = (w * source.height) / source.width;
  const shape = makeCanvas(w + 6, h + 6);
  const g = shape.getContext('2d');
  g.filter = 'blur(1.4px)';
  g.drawImage(source, 3, 3, w, h);
  g.filter = 'none';
  g.globalCompositeOperation = 'source-in';
  g.fillStyle = '#0c423f';
  g.fillRect(0, 0, shape.width, shape.height);
  return shape;
}

function wingLayers(img) {
  const w = Math.min(img.width, 400),
    h = Math.round((w * img.height) / img.width);
  const layer = makeCanvas(w, h);
  const g = layer.getContext('2d', { willReadFrequently: true });
  g.imageSmoothingQuality = 'high';
  g.drawImage(img, 0, 0, w, h);
  const original = g.getImageData(0, 0, w, h);
  const pieces = Array.from({ length: 5 }, () => g.createImageData(w, h));
  const bounds = pieces.map(() => [w, h, -1, -1]);
  // Trace the transparent channel separating the front and rear wing on each side.
  // Where the roots overlap, continue the last contour up to the thorax.
  for (const side of [-1, 1]) {
    let divider = h * 0.31;
    for (let column = 0; column < Math.ceil(w / 2); column++) {
      const x = side < 0 ? column : w - 1 - column;
      if (side > 0 && x < Math.ceil(w / 2)) continue;
      let first = -1,
        gapStart = -1,
        bestGap = -1,
        nearest = Infinity;
      for (let y = 0; y < h; y++) {
        const alpha = original.data[(y * w + x) * 4 + 3];
        if (alpha > 18) {
          if (first < 0) first = y;
          if (gapStart >= 0 && y - gapStart > h * 0.009) {
            const center = (y + gapStart) * 0.5;
            if (Math.abs(center - divider) < nearest) {
              nearest = Math.abs(center - divider);
              bestGap = center;
            }
          }
          gapStart = -1;
        } else if (first >= 0 && gapStart < 0) gapStart = y;
      }
      if (bestGap >= 0 && nearest < h * 0.2) divider = bestGap;
      for (let y = 0; y < h; y++) {
        const off = (y * w + x) * 4;
        if (!original.data[off + 3]) continue;
        const u = (x + 0.5) / w,
          v = (y + 0.5) / h;
        const central =
          Math.abs(u - 0.5) < (v < 0.23 ? 0.064 : v < 0.54 ? 0.043 : 0.026);
        const i = central ? 0 : (side < 0 ? 1 : 3) + Number(y >= divider);
        const bytes = pieces[i].data,
          bb = bounds[i];
        bytes[off] = original.data[off];
        bytes[off + 1] = original.data[off + 1];
        bytes[off + 2] = original.data[off + 2];
        bytes[off + 3] = original.data[off + 3];
        bb[0] = Math.min(bb[0], x);
        bb[1] = Math.min(bb[1], y);
        bb[2] = Math.max(bb[2], x);
        bb[3] = Math.max(bb[3], y);
      }
    }
  }
  const parts = pieces.map((pixels, i) => {
    const [x, y, right, bottom] = bounds[i];
    if (right < x) return null;
    const cel = makeCanvas(right - x + 1, bottom - y + 1);
    cel.getContext('2d').putImageData(pixels, -x, -y);
    return { cel, x, y };
  });
  return { parts, w, h, shadow: silhouette(img) };
}

// Hold, bank, and cross the water in short flights with a hovering beat between them.
const flights = [
  [0, 0.645, 0.265, 1.24],
  [1.8, 0.666, 0.293, 1.68],
  [3.0, 0.715, 0.405, 2.3],
  [4.5, 0.728, 0.416, 1.96],
  [6.4, 0.867, 0.275, 0.76],
  [8.1, 0.872, 0.262, 0.38],
  [10.2, 0.77, 0.194, -1.16],
  [12.1, 0.732, 0.19, -1.6],
  [14.0, 0.618, 0.322, -2.46],
  [15.4, 0.604, 0.321, -1.9],
  [17.6, 0.645, 0.265, 1.24],
];
const flightPeriod = flights[flights.length - 1][0];
const frogRestHeading = -2.2;
const depart = 0.65,
  swimming = 4.55,
  arrival = 0.57;
const returnAt = depart + swimming,
  endHop = returnAt + arrival;

export function createPondWildlife() {
  let width = 0,
    height = 0,
    worldW = 1,
    worldH = 1,
    t = 0,
    previous = -1,
    disposed = false;
  let homeX = 0,
    homeY = 0,
    dx = 0,
    dy = 0,
    frogSize = 0,
    flySize = 0,
    small = false;
  let launch = 3.7,
    visits = 0,
    startHeading = frogRestHeading,
    lastTouch = -Infinity;
  let crouched, swimmingCel, shadow, fly;
  let frogX = 0,
    frogY = 0,
    frogTurn = frogRestHeading,
    altitude = 0,
    extension = 0,
    compression = 0,
    submerged = false;
  let flyX = 0,
    flyY = 0,
    flyTurn = 0,
    flyAltitude = 0,
    dipping = 0;
  let startledAt = -Infinity,
    startleX = 0,
    startleY = 0,
    lastDip = -1;
  const waves = [];
  const ready = Promise.all([
    loadCel('frog'),
    loadCel('frog-swim'),
    loadCel('dragonfly'),
  ]).then(([frog, swimmer, dragonfly]) => {
    if (disposed) return;
    crouched = frog || swimmer;
    swimmingCel = swimmer || frog;
    if (crouched) shadow = silhouette(crouched);
    if (dragonfly) fly = wingLayers(dragonfly);
  });

  function resize(w, h, ww, wh) {
    width = w;
    height = h;
    worldW = ww;
    worldH = wh;
    const scale = Math.max(w / 1774, h / 887);
    const sw = 1774 * scale,
      sh = 887 * scale;
    homeX = (w - sw) * (w < 620 ? 0.78 : 0.58) + 0.758 * sw;
    homeY = (h - sh) * 0.52 + 0.375 * sh;
    small = h < 210;
    dx = Math.min(w * 0.165, h * 0.3);
    dy = h * 0.135;
    frogSize = clamp(h * 0.137, small ? 13 : 34, 82);
    flySize = clamp(h * 0.183, small ? 18 : 43, 105);
  }

  function wave(x, y, at, strength, kind) {
    if (x < 0 || y < 0 || x > width || y > height) return;
    waves.push({
      x: (x / width - 0.5) * worldW,
      z: (y / height - 0.5) * worldH,
      at,
      strength,
      kind,
    });
    if (waves.length > 12) waves.shift();
  }

  function updateFrog(time, rings) {
    let age = time - launch;
    const period = endHop + 9.5;
    if (age >= period) {
      const cycles = Math.floor(age / period);
      launch += cycles * period;
      visits += cycles;
      startHeading = frogRestHeading;
      age = time - launch;
    }
    // Feeding creates a full-strength disturbance. Ignore the passing tail wakes
    // and the animal's own footfalls, and handle each click just once.
    for (const ring of rings) {
      if (
        ring.heading != null ||
        (ring.strength ?? 1) < 0.66 ||
        ring.at <= lastTouch ||
        time - ring.at > 0.18
      )
        continue;
      lastTouch = ring.at;
      const x = (ring.x / worldW + 0.5) * width,
        y = (ring.z / worldH + 0.5) * height;
      const distance = Math.hypot(x - homeX, y - homeY);
      if (
        distance <
          Math.max(frogSize * 2.8, Math.min(width * 0.23, height * 0.34)) &&
        (age < -0.28 || age > endHop + 0.36)
      ) {
        startHeading = frogTurn;
        launch = time + 0.24;
        visits++;
        age = time - launch;
      }
      if (
        Math.hypot(x - flyX, y - flyY) < flySize * 1.8 &&
        time - startledAt > 1.4
      ) {
        startledAt = time;
        const d = Math.max(1, Math.hypot(flyX - x, flyY - y));
        startleX = (flyX - x) / d;
        startleY = (flyY - y) / d;
      }
    }

    const entry = facing(-dx, dy),
      exit = facing(dx * 0.78, -dy * 0.74);
    submerged = false;
    altitude = 0;
    extension = 0;
    compression = 0;
    frogX = homeX;
    frogY = homeY;
    frogTurn = frogRestHeading;
    if (age < 0) {
      const anticipate = clamp(1 + age / 0.3, 0, 1);
      compression = 0.13 * anticipate;
      frogTurn = turn(startHeading, entry, ease(anticipate));
      return;
    }
    if (age < depart) {
      const u = age / depart;
      frogX = homeX - dx * u;
      frogY = homeY + dy * u;
      altitude = 4 * u * (1 - u) * frogSize * 0.59;
      extension = Math.min(1, u / 0.25);
      compression = 0.13 * (1 - extension);
      frogTurn = entry;
    } else if (age < returnAt) {
      submerged = true;
      const u = (age - depart) / swimming,
        a = 1 - u;
      // The endpoint tangents join the outward hop and return to the leaf.
      const x =
        a * a * a * -1 +
        3 * a * a * u * -1.59 +
        3 * a * u * u * -1.86 +
        u * u * u * -0.78;
      const y =
        a * a * a +
        3 * a * a * u * 1.65 +
        3 * a * u * u * 1.72 +
        u * u * u * 0.74;
      const vx = 3 * (a * a * -0.59 + 2 * a * u * -0.27 + u * u * 1.08);
      const vy = 3 * (a * a * 0.65 + 2 * a * u * 0.07 - u * u * 0.98);
      const kick = (1 + Math.cos(((age - depart) * TAU) / 0.95)) * 0.5;
      frogX = homeX + dx * x;
      frogY = homeY + dy * y;
      frogTurn = facing(dx * vx, dy * vy);
      extension = 0.59 + 0.41 * kick;
      const kicks = Math.floor((age - depart) / 0.95);
      const footfall = launch + depart + kicks * 0.95;
      if (previous < footfall && time - footfall < 0.15) {
        if (kicks === 0) wave(frogX, frogY, footfall, 1, 'frog');
        else if (!small)
          wave(
            frogX - Math.sin(frogTurn) * frogSize * 0.3,
            frogY + Math.cos(frogTurn) * frogSize * 0.3,
            footfall,
            0.35,
            'frog'
          );
      }
    } else if (age < endHop) {
      const u = (age - returnAt) / arrival;
      frogX = homeX - dx * 0.78 * (1 - u);
      frogY = homeY + dy * 0.74 * (1 - u);
      frogTurn = exit;
      altitude = 4 * u * (1 - u) * frogSize * 0.4;
      extension = 1 - ease(u);
      if (previous < launch + returnAt && time - launch - returnAt < 0.15)
        wave(frogX, frogY, launch + returnAt, 0.55, 'frog');
    } else {
      const settle = age - endHop;
      frogTurn = turn(
        exit,
        frogRestHeading,
        ease(clamp((settle - 0.27) / 1.12, 0, 1))
      );
      compression = 0.07 * Math.sin(clamp(settle / 0.3, 0, 1) * Math.PI);
    }
  }

  function updateFly(time) {
    const loop = Math.floor(time / flightPeriod);
    const phase = time - loop * flightPeriod;
    let i = 1;
    while (i < flights.length - 1 && phase > flights[i][0]) i++;
    const from = flights[i - 1],
      to = flights[i];
    const blend = ease(clamp((phase - from[0]) / (to[0] - from[0]), 0, 1));
    const touch = 3.48;
    dipping = Math.max(0, 1 - Math.abs(phase - touch) / 0.7);
    dipping = ease(dipping);
    const rise = 1 - dipping;
    let u = mix(from[1], to[1], blend),
      v = mix(from[2], to[2], blend);
    // Draw a small arc during each flight; hover motion fades near the water.
    u += Math.sin(blend * Math.PI) * 0.012 * (i % 2 ? 1 : -1);
    v -= Math.sin(blend * Math.PI) * 0.021;
    flyX =
      u * width +
      rise * (Math.sin(time * 2.7) * 1.3 + Math.cos(time * 1.46) * 1.9);
    flyY = v * height + rise * 2.5 * Math.sin(time * 2.04);
    flyTurn = turn(from[3], to[3], blend) + 0.035 * Math.sin(time * 3.1);
    flyAltitude =
      (0.035 + rise * (0.21 + 0.035 * Math.sin(time * 2.04))) * flySize;
    const since = time - startledAt;
    if (since >= 0 && since < 1.55) {
      const flee = Math.sin((Math.PI * since) / 1.55) ** 1.25;
      flyX += flee * startleX * flySize * 0.53;
      flyY += flee * startleY * flySize * 0.43;
      flyAltitude += flee * flySize * 0.2;
      flyTurn += flee * startleX * 0.48;
    }
    if (phase >= touch && lastDip !== loop) {
      lastDip = loop;
      if (phase - touch < 0.15 && since > 1.5) {
        const tail = fly ? (0.45 * flySize * fly.h) / fly.w : 0.39 * flySize;
        wave(
          flyX - Math.sin(flyTurn) * tail,
          flyY + Math.cos(flyTurn) * tail,
          time,
          0.41,
          'dragonfly'
        );
      }
    }
  }

  function update(time, rings = []) {
    if (disposed || !width) return;
    if (time < previous) {
      launch = time + 3.7;
      lastTouch = -Infinity;
      lastDip = -1;
      startledAt = -Infinity;
      waves.length = 0;
      previous = -1;
    }
    t = time;
    while (waves.length && time - waves[0].at > 4.4) waves.shift();
    if (crouched) updateFrog(time, rings);
    if (fly) updateFly(time);
    previous = time;
  }

  function frogShadow(ctx) {
    if (!shadow || submerged) return;
    const bodyW = (frogSize * crouched.width) / crouched.height;
    ctx.save();
    ctx.translate(
      frogX + frogSize * 0.035 + altitude * 0.17,
      frogY + frogSize * 0.05 + altitude * 0.22
    );
    ctx.rotate(frogTurn);
    ctx.globalAlpha = 0.32 - (altitude / frogSize) * 0.2;
    ctx.drawImage(
      shadow,
      -bodyW * 0.52,
      -frogSize * 0.5,
      bodyW * 1.04,
      frogSize * 1.04
    );
    ctx.restore();
  }

  function frog(ctx) {
    if (!crouched) return;
    ctx.save();
    ctx.translate(frogX, frogY - altitude * 0.66);
    ctx.rotate(frogTurn);
    const breath = Math.sin(t * 2.3 + 0.6 * visits);
    ctx.scale(
      1 + compression * 0.55 + 0.012 * breath,
      1 - compression - 0.01 * breath
    );
    const cw = (frogSize * crouched.width) / crouched.height;
    const swimmerWeight = ease(clamp(extension * 2.4, 0, 1));
    if (swimmerWeight < 1) {
      ctx.globalAlpha = 1 - swimmerWeight;
      ctx.drawImage(crouched, -cw * 0.5, -frogSize * 0.5, cw, frogSize);
      const blink = (t + 0.28) % 4.85;
      if (blink < 0.18 && !submerged) {
        const lid = Math.sin((blink / 0.18) * Math.PI);
        for (const side of [-1, 1]) {
          ctx.save();
          ctx.translate(side * cw * 0.178, -frogSize * 0.305);
          ctx.rotate(-side * 0.33);
          const rx = cw * 0.038,
            ry = frogSize * 0.06,
            edge = -ry + 2 * ry * lid;
          ctx.beginPath();
          ctx.ellipse(0, 0, rx, ry, 0, 0, TAU);
          ctx.clip();
          ctx.fillStyle = '#8e9355';
          ctx.fillRect(-rx, -ry, rx * 2, edge + ry);
          ctx.strokeStyle = '#675832';
          ctx.lineWidth = Math.max(0.45, frogSize * 0.01);
          ctx.beginPath();
          ctx.moveTo(-rx, edge);
          ctx.quadraticCurveTo(0, edge + ry * 0.25, rx, edge);
          ctx.stroke();
          ctx.restore();
        }
      }
    }
    if (swimmerWeight > 0) {
      const sprite = swimmingCel,
        w = cw,
        h = (w * sprite.height) / sprite.width;
      const joint = 0.56,
        top = -frogSize * 0.49;
      ctx.globalAlpha = swimmerWeight * (submerged ? 0.85 : 1);
      ctx.drawImage(
        sprite,
        0,
        0,
        sprite.width,
        sprite.height * joint,
        -w * 0.5,
        top,
        w,
        h * joint
      );
      const kick = extension;
      for (const side of [-1, 1]) {
        ctx.save();
        ctx.translate(side * w * 0.17, top + h * joint);
        const angle =
          side *
          (0.15 * (1 - kick) +
            0.025 * Math.sin(t * 5.9 + side * 0.5) * (submerged ? 1 : 0));
        ctx.rotate(angle);
        ctx.scale(1, 0.6 + 0.4 * kick);
        ctx.drawImage(
          sprite,
          side < 0 ? 0 : sprite.width * 0.5,
          sprite.height * joint,
          sprite.width * 0.5,
          sprite.height * (1 - joint),
          (side < 0 ? -0.5 : 0) * w - side * w * 0.17,
          -0.35,
          w * 0.5,
          h * (1 - joint) + 0.4
        );
        ctx.restore();
      }
    }
    ctx.restore();
  }

  function flyShadow(ctx) {
    if (!fly) return;
    const h = (flySize * fly.h) / fly.w;
    ctx.save();
    ctx.translate(flyX + flyAltitude * 0.32, flyY + flyAltitude * 0.48);
    ctx.rotate(flyTurn);
    ctx.globalAlpha = 0.16 + 0.12 * dipping;
    ctx.drawImage(
      fly.shadow,
      -flySize * 0.495,
      -h * 0.46,
      flySize * 0.99,
      h * 0.99
    );
    ctx.restore();
  }

  function dragonfly(ctx) {
    if (!fly) return;
    const { parts, w, h } = fly;
    const scale = flySize / w;
    ctx.save();
    ctx.translate(flyX, flyY - flyAltitude * 0.48);
    ctx.rotate(flyTurn);
    ctx.scale(scale, scale);
    ctx.translate(-w * 0.5, -h * 0.5);
    const phase = t * TAU * 15.7;
    for (let i = 1; i < 5; i++) {
      const wing = parts[i];
      if (!wing) continue;
      const side = i < 3 ? -1 : 1,
        rear = i % 2 === 0;
      const beat = Math.sin(phase + (rear ? 0.73 : 0) + side * 0.12);
      const hingeX = w * (0.5 + side * 0.03),
        hingeY = h * (rear ? 0.315 : 0.245);
      ctx.save();
      ctx.translate(hingeX, hingeY);
      ctx.rotate(side * (0.095 * beat + (rear ? 0.045 : -0.055) * dipping));
      ctx.scale(0.92 + 0.08 * beat, 0.97 + 0.03 * Math.cos(phase));
      ctx.globalAlpha = 0.87 + 0.1 * beat;
      ctx.drawImage(wing.cel, wing.x - hingeX, wing.y - hingeY);
      ctx.restore();
    }
    const body = parts[0];
    ctx.globalAlpha = 1;
    if (body) ctx.drawImage(body.cel, body.x, body.y);
    ctx.restore();
  }
  return {
    ready,
    resize,
    update,
    waves,
    drawUnder(ctx) {
      if (submerged) frog(ctx);
    },
    drawOver(ctx) {
      if (!submerged) {
        frogShadow(ctx);
        frog(ctx);
      }
      flyShadow(ctx);
      dragonfly(ctx);
    },
    dispose() {
      disposed = true;
      waves.length = 0;
      crouched = swimmingCel = shadow = fly = null;
    },
  };
}
