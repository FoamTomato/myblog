import { createPixelWildlifeArt } from './pond-wildlife-pixels.js';

const TAU = Math.PI * 2;
const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
const between = (lo, hi) => lo + Math.random() * (hi - lo);
const mix = (a, b, t) => a + (b - a) * t;
const smooth = (t) => t * t * (3 - 2 * t);
const angleDelta = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));

export function createPondWildlife() {
  let w = 1,
    h = 1,
    habitat = 1,
    worldW = 1,
    worldH = 1,
    frogSize = 1,
    wingSpan = 1,
    last = -1;
  let disposed = false,
    ringAfter = -Infinity,
    fishAfter = 0,
    pitch = 2,
    turtleSize = 28,
    striderSize = 17;
  const art = createPixelWildlifeArt();
  const waves = [];
  const pads = Array.from({ length: 3 }, (_, i) => ({
    i,
    phase: between(0, TAU),
    seed: between(0, TAU),
    offset: between(-0.014, 0.014),
    offsetY: between(-0.012, 0.012),
    tilt: [-0.29, 0.19, -0.13][i] + between(-0.09, 0.09),
    dx: [0.99, -1.02, -0.93][i],
    dy: [0.56, -0.39, 0.61][i],
    spring: 0,
    sway: 0,
    speed: 0,
    flower: i === 2,
    u: 0,
    v: 0,
    x: 0,
    y: 0,
    r: 0,
  }));
  const frog = {
    u: 0,
    v: 0,
    x: 0,
    y: 0,
    phase: 'perch',
    pad: Math.random() < 0.75 ? 0 : 1,
    angle: between(1.8, 3.7),
    stroke: 0,
    squat: 0,
    height: 0,
    breath: between(0, TAU),
    breathRate: between(1.7, 2.45),
    blinkAt: between(1.4, 6),
    gaze: 0,
    look: 0,
    lookAt: between(0.5, 2.8),
    until: between(2.7, 8.3),
    started: 0,
    duration: 1,
    via: 0,
  };
  const fly = {
    u: between(0.61, 0.85),
    v: between(0.28, 0.52),
    x: 0,
    y: 0,
    phase: 'hover',
    angle: between(-2.8, 2.8),
    height: 0,
    alt: between(12, 21),
    wing: between(0, TAU),
    seed: between(0, TAU),
    settle: 0,
    bank: 0,
    tail: 0,
    warm: Math.random() < 0.46,
    until: between(0.9, 3.5),
    started: 0,
    duration: 1,
    aim: 'hover',
    tapped: false,
  };
  let flyBaseU = fly.u,
    flyBaseV = fly.v;
  const stones = [
    { u: 0, v: 0, x: 0, y: 0 },
    { u: 0, v: 0, x: 0, y: 0 },
  ];
  const turtle = {
    mode: 'bask',
    stone: 0,
    u: 0,
    v: 0,
    x: 0,
    y: 0,
    angle: between(-0.7, 0.32),
    stroke: between(0, TAU),
    neck: 0.65,
    alpha: 1,
    until: between(4.8, 11),
    start: 0,
    length: 1,
    fromU: 0,
    fromV: 0,
    side: 1,
  };
  const striders = [0, 1].map((i) => ({
    i,
    u: 0,
    v: 0,
    x: 0,
    y: 0,
    anchorU: between(-0.018, 0.018),
    anchorV: between(-0.014, 0.014),
    angle: between(-3, 3),
    leg: between(0, TAU),
    push: 0,
    gliding: false,
    until: between(0.9, 4.4) + i * 0.8,
    lastPush: -5,
    marks: null,
  }));
  let small = false;

  function resize(width, height, ww, wh) {
    w = Math.max(1, width);
    h = Math.max(1, height);
    worldW = ww;
    worldH = wh;
    habitat = Math.min(h, w < 650 ? 500 : 620);
    small = w < 650;
    pitch = small ? clamp(w / 272, 1.25, 1.65) : clamp(w / 610, 1.65, 2.1);
    frogSize = clamp(Math.min(habitat * 0.057, w * 0.053), 12, 30);
    wingSpan = clamp(Math.min(habitat * 0.102, w * 0.098), 20, 59);
    turtleSize = clamp(Math.min(habitat * 0.052, w * 0.052), 13, 32);
    striderSize = clamp(Math.min(habitat * 0.038, w * 0.045), 10, 23);
    layoutPads(Math.max(0, last), 0);
    if (frog.phase === 'perch' || frog.phase === 'gather') onPad();
    if (turtle.mode === 'bask') turtleOnStone();
    if (last < 0)
      for (const s of striders) {
        const zone = striderHabitat(s);
        s.u = zone[0];
        s.v = zone[1];
      }
    actorPixels();
  }

  function layoutPads(t, dt) {
    const loc = small
      ? [
          [0.845, 0.435, 1],
          [0.68, 0.72, 0.73],
          [0.285, 0.773, 0.74],
        ]
      : [
          [0.82, 0.32, 1],
          [0.66, 0.56, 0.78],
          [0.405, 0.716, 0.76],
        ];
    const base = Math.min(habitat * 0.067, w * 0.079, 42);
    const banks = small
      ? [
          [0.135, 0.885],
          [0.465, 0.618],
        ]
      : [
          [0.138, 0.765],
          [0.545, 0.4],
        ];
    for (let i = 0; i < 2; i++) {
      const rock = stones[i];
      rock.u = banks[i][0];
      rock.v = banks[i][1];
      rock.x = rock.u * w;
      rock.y = rock.v * habitat;
    }
    for (const pad of pads) {
      const i = pad.i,
        phase = pad.phase,
        wind = Math.sin(t * 0.49 + phase) + 0.48 * Math.sin(t * 0.83 + pad.seed);
      pad.speed += (-pad.spring * 20 - pad.speed * 3.3) * dt;
      pad.spring += pad.speed * dt;
      pad.sway = wind * 0.52 + pad.spring;
      pad.r = base * loc[i][2];
      pad.u = loc[i][0] + pad.offset + (Math.sin(t * 0.22 + phase) * 2.8 + wind * 1.12) / w;
      pad.v =
        loc[i][1] +
        pad.offsetY +
        (Math.cos(t * 0.31 + phase) * 1.27 + pad.spring * 1.8) / habitat;
      pad.x = pad.u * w;
      pad.y = pad.v * habitat;
    }
  }

  function actorPixels() {
    frog.x = frog.u * w;
    frog.y = frog.v * habitat;
    fly.x = fly.u * w;
    fly.y = fly.v * habitat;
    turtle.x = turtle.u * w;
    turtle.y = turtle.v * habitat;
    for (const s of striders) {
      s.x = s.u * w;
      s.y = s.v * habitat;
    }
  }

  function onPad() {
    const pad = pads[frog.pad];
    frog.u = pad.u - (pad.r * 0.125) / w;
    frog.v = pad.v - (pad.r * 0.06) / habitat;
  }

  function wave(x, y, t, strength, kind) {
    waves.push({
      x: (x / w - 0.5) * worldW,
      z: (y / h - 0.5) * worldH,
      at: t,
      strength,
      kind,
    });
    if (waves.length > 14) waves.shift();
  }

  function frogStart(t, awayX, awayY) {
    if (frog.phase !== 'perch') return;
    const randomHeading = between(1.72, 3.56);
    let heading =
      awayX == null
        ? randomHeading
        : Math.atan2(frog.v * habitat - awayY, frog.u * w - awayX) + between(-0.39, 0.39);
    const distance = frogSize * between(2.1, 4.6);
    frog.destU = clamp(frog.u + (Math.cos(heading) * distance) / w, 0.44, 0.91);
    frog.destV = clamp(frog.v + (Math.sin(heading) * distance) / habitat, 0.26, 0.79);
    frog.heading = Math.atan2((frog.destV - frog.v) * habitat, (frog.destU - frog.u) * w);
    frog.phase = 'gather';
    frog.started = t;
    frog.duration = between(0.2, 0.39);
    frog.until = t + frog.duration;
  }

  function arc(t, intoWater) {
    frog.fromU = frog.u;
    frog.fromV = frog.v;
    frog.intoWater = intoWater;
    frog.phase = 'arc';
    frog.started = t;
    frog.duration = intoWater ? between(0.43, 0.7) : between(0.32, 0.52);
    frog.until = t + frog.duration;
    if (intoWater) {
      pads[frog.pad].speed -= 2.6;
      wave(frog.u * w, frog.v * habitat, t, 0.24, 'frog');
    } else wave(frog.u * w, frog.v * habitat, t, 0.31, 'frog');
  }

  function swimTarget() {
    const pad = pads[frog.pad];
    if (frog.via > 0) {
      frog.destU = clamp(mix(frog.u, pad.u, 0.36) + between(-0.055, 0.055), 0.43, 0.92);
      frog.destV = clamp(mix(frog.v, pad.v, 0.36) + between(-0.085, 0.085), 0.2, 0.8);
    } else {
      const a = Math.atan2((frog.v - pad.v) * habitat, (frog.u - pad.u) * w);
      frog.destU = pad.u + (Math.cos(a) * pad.r * 1.06) / w;
      frog.destV = pad.v + (Math.sin(a) * pad.r * 0.82) / habitat;
    }
  }

  function updateFrog(t, dt) {
    frog.breath += dt * frog.breathRate;
    if (t > frog.blinkAt + 0.14) frog.blinkAt = t + between(1.7, 7.1);
    if (t > frog.lookAt) {
      frog.look = between(-1, 1);
      frog.lookAt = t + between(1.3, 4.7);
    }
    frog.gaze += (frog.look - frog.gaze) * (1 - Math.exp(-4 * dt));
    switch (frog.phase) {
      case 'perch':
        onPad();
        frog.stroke *= Math.exp(-dt * 5);
        frog.squat *= Math.exp(-dt * 6);
        frog.angle += frog.gaze * 0.045 * dt;
        if (t >= frog.until) frogStart(t);
        break;
      case 'gather':
        onPad();
        frog.squat = smooth(clamp((t - frog.started) / frog.duration, 0, 1)) * 0.94;
        frog.angle += angleDelta(frog.angle, frog.heading) * (1 - Math.exp(-dt * 13));
        if (t >= frog.until) arc(t, true);
        break;
      case 'arc': {
        const a = clamp((t - frog.started) / frog.duration, 0, 1),
          glide = 1 - (1 - a) * (1 - a);
        if (!frog.intoWater) {
          const pad = pads[frog.pad];
          frog.destU = pad.u - (pad.r * 0.125) / w;
          frog.destV = pad.v - (pad.r * 0.06) / habitat;
        }
        frog.u = mix(frog.fromU, frog.destU, glide);
        frog.v = mix(frog.fromV, frog.destV, glide);
        frog.squat = Math.max(0, 1 - 6 * a) * 0.86;
        frog.stroke = clamp(Math.sin(Math.PI * Math.min(1, a * 1.19)) + 0.18 * a, 0, 1);
        frog.height = Math.sin(Math.PI * a) * (frog.intoWater ? 1.15 : 0.77) * frogSize;
        if (a >= 1) {
          frog.height = 0;
          if (frog.intoWater) {
            wave(frog.u * w, frog.v * habitat, t, 0.83, 'frog');
            frog.phase = 'float';
            frog.until = t + between(0.6, 2.4);
          } else {
            pads[frog.pad].speed += 3.2;
            wave(frog.u * w, frog.v * habitat, t, 0.29, 'frog');
            frog.squat = 0.58;
            frog.phase = 'perch';
            frog.until = t + between(6.4, 18.6);
          }
        }
        break;
      }
      case 'float':
        frog.stroke *= Math.exp(-dt * 2);
        frog.angle += Math.sin(frog.breath * 0.32) * dt * 0.13;
        if (t >= frog.until) {
          frog.pad = Math.random() < 0.66 ? 1 - frog.pad : frog.pad;
          frog.via = Math.random() < 0.7 ? 1 : 0;
          frog.phase = 'swim';
          frog.kickAt = t + between(0.17, 0.43);
          frog.lastKick = t - 0.4;
          frog.drift = 0;
          swimTarget();
        }
        break;
      case 'swim': {
        if (frog.via === 0) swimTarget();
        const dx = (frog.destU - frog.u) * w,
          dy = (frog.destV - frog.v) * habitat,
          distance = Math.hypot(dx, dy);
        if (distance < Math.max(4, frogSize * 0.35)) {
          if (frog.via > 0) {
            frog.via--;
            swimTarget();
          } else {
            const pad = pads[frog.pad];
            frog.heading = Math.atan2((pad.v - frog.v) * habitat, (pad.u - frog.u) * w);
            arc(t, false);
          }
          break;
        }
        frog.heading = Math.atan2(dy, dx);
        frog.angle += angleDelta(frog.angle, frog.heading) * (1 - Math.exp(-4 * dt));
        if (t >= frog.kickAt) {
          frog.drift = frogSize * between(2.1, 3.65);
          frog.lastKick = t;
          frog.kickAt = t + between(0.53, 1.0);
          wave(
            frog.u * w - Math.cos(frog.angle) * frogSize * 0.68,
            frog.v * habitat - Math.sin(frog.angle) * frogSize * 0.68,
            t,
            0.2,
            'frog'
          );
        }
        const kickTime = t - frog.lastKick;
        frog.stroke = kickTime < 0.42 ? Math.sin((Math.PI * kickTime) / 0.42) : 0;
        frog.drift *= Math.exp(-2.6 * dt);
        const step = Math.min(distance, (frog.drift + frogSize * 0.24) * dt);
        frog.u += ((dx / distance) * step) / w;
        frog.v += ((dy / distance) * step) / habitat;
        break;
      }
    }
  }

  function pickFlight(t, awayX, awayY) {
    const lastAim = fly.aim,
      escaping = awayX != null;
    const roll = Math.random();
    fly.aim = escaping
      ? 'hover'
      : roll < 0.32 && lastAim !== 'dip'
        ? 'dip'
        : roll < 0.5 && lastAim !== 'perch'
          ? 'perch'
          : 'hover';
    let endU, endV;
    if (fly.aim === 'perch') {
      const pad = pads[2];
      endU = pad.u - (pad.r * 0.42) / w;
      endV = pad.v + (pad.r * 0.08) / habitat;
    } else {
      const theta = escaping
        ? Math.atan2(fly.v * habitat - awayY, fly.u * w - awayX) + between(-0.57, 0.57)
        : between(0, TAU);
      const distance = wingSpan * (escaping ? between(1.25, 2.8) : between(0.79, 3.35));
      endU = clamp(fly.u + (Math.cos(theta) * distance) / w, 0.47, 0.92);
      endV = clamp(
        fly.v + (Math.sin(theta) * distance) / habitat,
        w < 650 ? 0.31 : 0.15,
        0.74
      );
      if (Math.hypot((endU - fly.u) * w, (endV - fly.v) * habitat) < wingSpan * 0.59) {
        endU = mix(fly.u, fly.u > 0.7 ? 0.52 : 0.9, 0.56);
        endV = clamp(endV + between(-0.045, 0.045), 0.21, 0.76);
      }
    }
    const dx = (endU - fly.u) * w,
      dy = (endV - fly.v) * habitat,
      distance = Math.hypot(dx, dy),
      bearing = Math.atan2(dy, dx);
    const bend = clamp(distance * 0.63, wingSpan * 0.34, wingSpan * 1.43);
    const entry = bearing + clamp(angleDelta(bearing, fly.angle), -1.15, 1.15);
    const exit = bearing + between(-1.14, 1.14);
    fly.fromU = fly.u;
    fly.fromV = fly.v;
    fly.destU = endU;
    fly.destV = endV;
    fly.c1u = fly.u + (Math.cos(entry) * bend) / w;
    fly.c1v = fly.v + (Math.sin(entry) * bend) / habitat;
    fly.c2u = endU - (Math.cos(exit) * bend * 0.72) / w;
    fly.c2v = endV - (Math.sin(exit) * bend * 0.72) / habitat;
    fly.startAlt = fly.alt;
    fly.endAlt =
      fly.aim === 'perch'
        ? wingSpan * 0.035
        : fly.aim === 'dip'
          ? wingSpan * 0.15
          : wingSpan * between(0.21, 0.56);
    fly.phase = 'flight';
    fly.started = t;
    fly.duration =
      clamp(distance / (wingSpan * between(1.08, 1.84)), 0.6, 3.44) * (escaping ? 0.79 : 1);
    fly.tapped = false;
  }

  function updateFly(t, dt) {
    const oldAngle = fly.angle;
    if (fly.phase === 'flight') {
      const a = clamp((t - fly.started) / fly.duration, 0, 1),
        u = smooth(a),
        v = 1 - u;
      fly.u =
        v * v * v * fly.fromU +
        3 * v * v * u * fly.c1u +
        3 * v * u * u * fly.c2u +
        u * u * u * fly.destU;
      fly.v =
        v * v * v * fly.fromV +
        3 * v * v * u * fly.c1v +
        3 * v * u * u * fly.c2v +
        u * u * u * fly.destV;
      const dx =
        v * v * (fly.c1u - fly.fromU) +
        2 * v * u * (fly.c2u - fly.c1u) +
        u * u * (fly.destU - fly.c2u);
      const dy =
        v * v * (fly.c1v - fly.fromV) +
        2 * v * u * (fly.c2v - fly.c1v) +
        u * u * (fly.destV - fly.c2v);
      fly.angle +=
        angleDelta(fly.angle, Math.atan2(dy * habitat, dx * w)) * (1 - Math.exp(-dt * 8.5));
      fly.alt = mix(fly.startAlt, fly.endAlt, u) + Math.sin(Math.PI * a) * wingSpan * 0.19;
      if (a >= 1) {
        fly.phase = fly.aim;
        fly.started = t;
        flyBaseU = fly.u;
        flyBaseV = fly.v;
        fly.until =
          t +
          (fly.phase === 'perch'
            ? between(2.5, 7.6)
            : fly.phase === 'dip'
              ? between(0.67, 1.2)
              : between(0.73, 3.12));
        fly.duration = fly.until - t;
      }
    } else if (fly.phase === 'dip') {
      const a = clamp((t - fly.started) / fly.duration, 0, 1);
      fly.alt = wingSpan * (0.15 - 0.137 * Math.sin(a * Math.PI));
      if (!fly.tapped && a > 0.42) {
        fly.tapped = true;
        wave(
          fly.u * w - Math.cos(fly.angle) * wingSpan * 0.29,
          fly.v * habitat - Math.sin(fly.angle) * wingSpan * 0.29,
          t,
          0.35,
          'dragonfly'
        );
      }
    } else if (fly.phase === 'perch') {
      const pad = pads[2];
      fly.u = pad.u - (pad.r * 0.42) / w;
      fly.v = pad.v + (pad.r * 0.08) / habitat;
      fly.alt = wingSpan * 0.035;
    } else {
      const breeze = t + fly.seed;
      fly.u =
        flyBaseU +
        ((Math.sin(breeze * 1.34) + 0.39 * Math.sin(breeze * 2.9)) * wingSpan * 0.034) / w;
      fly.v = flyBaseV + (Math.sin(breeze * 1.73) * wingSpan * 0.034) / habitat;
      fly.angle += Math.sin(breeze * 0.82) * dt * 0.31;
    }
    if (fly.phase !== 'flight' && t >= fly.until) pickFlight(t);
    fly.settle += ((fly.phase === 'perch' ? 1 : 0) - fly.settle) * (1 - Math.exp(-dt * 6));
    fly.bank +=
      ((dt ? clamp(angleDelta(oldAngle, fly.angle) / dt, -1.8, 1.8) : 0) - fly.bank) *
      (1 - Math.exp(-dt * 4));
    fly.tail =
      fly.phase === 'dip'
        ? Math.sin(Math.PI * clamp((t - fly.started) / fly.duration, 0, 1))
        : fly.bank * 0.33;
    fly.wing =
      (fly.wing +
        dt *
          TAU *
          (21.4 + 1.8 * Math.sin(t * 0.73 + fly.seed)) *
          (1 - fly.settle * 0.993)) %
      TAU;
    fly.height = fly.alt;
  }

  function respond(t, rings, school) {
    let newest = ringAfter;
    for (const ring of rings || []) {
      if (
        !(ring.at > ringAfter) ||
        t - ring.at > 0.34 ||
        ring.heading != null ||
        ring.strength < 0.58 ||
        (ring.kind &&
          ring.kind !== 'touch' &&
          ring.kind !== 'click' &&
          ring.kind !== 'food')
      )
        continue;
      newest = Math.max(newest, ring.at);
      const x = (ring.x / worldW + 0.5) * w,
        y = (ring.z / worldH + 0.5) * h;
      if (Math.hypot(frog.x - x, frog.y - y) < frogSize * 3.5) frogStart(t, x, y);
      if (Math.hypot(fly.x - x, fly.y - y) < wingSpan * 1.27) pickFlight(t, x, y);
      if (
        turtle.mode === 'bask' &&
        Math.hypot(turtle.x - x, turtle.y - y) < turtleSize * 2.4
      )
        turtleDive(t);
      for (const s of striders)
        if (Math.hypot(s.x - x, s.y - y) < striderSize * 2.8) striderStep(s, t, x, y);
      for (const pad of pads) {
        const d = Math.hypot(pad.x - x, pad.y - y);
        if (d < pad.r * 2.1) pad.speed += (1 - d / (pad.r * 2.1)) * 2;
      }
    }
    ringAfter = newest;
    if (t < fishAfter || !school?.length) return;
    fishAfter = t + 0.52;
    for (const fish of school) {
      if (fish.depth > 0.6) continue;
      const x = (fish.x / worldW + 0.5) * w,
        y = (fish.z / worldH + 0.5) * h;
      if (Math.hypot(frog.x - x, frog.y - y) > frogSize * 2.2) continue;
      frog.look = Math.sign(Math.sin(Math.atan2(y - frog.y, x - frog.x) - frog.angle));
      frog.lookAt = t + 1.1;
      if (frog.phase === 'float') frog.until = Math.min(frog.until, t + 0.2);
      fishAfter = t + 2.7;
      break;
    }
  }

  function update(t, rings, school) {
    if (disposed || !Number.isFinite(t) || t === last) return;
    const dt = last < 0 ? 0 : clamp(t - last, 0, 0.06);
    last = t;
    while (waves.length && t - waves[0].at > 4.4) waves.shift();
    layoutPads(t, dt);
    respond(t, rings, school);
    updateFrog(t, dt);
    updateFly(t, dt);
    updateTurtle(t, dt);
    updateStriders(t, dt);
    actorPixels();
  }

  function turtleOnStone() {
    const bank = stones[turtle.stone];
    turtle.u = bank.u + (turtleSize * 0.05) / w;
    turtle.v = bank.v - (turtleSize * 0.105) / habitat;
  }

  function turtleDive(t) {
    turtle.mode = 'lean';
    turtle.start = t;
    turtle.length = between(0.45, 0.78);
    turtle.fromStone = turtle.stone;
    turtle.stone = Math.random() < 0.72 ? 1 - turtle.stone : turtle.stone;
    turtle.side = Math.random() < 0.5 ? -1 : 1;
    turtle.fromU = turtle.u;
    turtle.fromV = turtle.v;
  }

  function updateTurtle(t, dt) {
    const animal = turtle,
      bank = stones[animal.stone],
      a = clamp((t - animal.start) / animal.length, 0, 1);
    const ease = 1 - Math.exp(-dt * 3);
    switch (animal.mode) {
      case 'bask':
        turtleOnStone();
        animal.alpha = 1;
        animal.neck +=
          (0.68 + Math.sin(t * 0.47 + animal.side) * 0.25 - animal.neck) * ease;
        if (t >= animal.until) turtleDive(t);
        break;
      case 'lean': {
        const source = stones[animal.fromStone],
          dx = (bank.u - source.u) * w,
          dy = (bank.v - source.v) * habitat;
        const aim = animal.fromStone === animal.stone ? animal.angle : Math.atan2(dy, dx);
        animal.angle += angleDelta(animal.angle, aim) * ease;
        animal.neck = 1 - smooth(a);
        if (a >= 1) {
          animal.mode = 'dive';
          animal.start = t;
          animal.length = between(0.75, 1.05);
          animal.toU = animal.fromU + (Math.cos(animal.angle) * turtleSize * 1.35) / w;
          animal.toV =
            animal.fromV + (Math.sin(animal.angle) * turtleSize * 1.35) / habitat;
          wave(animal.fromU * w, animal.fromV * habitat, t, 0.4, 'turtle');
        }
        break;
      }
      case 'dive':
        animal.u = mix(animal.fromU, animal.toU, smooth(a));
        animal.v = mix(animal.fromV, animal.toV, smooth(a));
        animal.alpha = 1 - 0.53 * smooth(a);
        animal.stroke += dt * 5.1;
        if (a >= 1) {
          animal.mode = 'paddle';
          animal.start = t;
          animal.fromU = animal.u;
          animal.fromV = animal.v;
          const dx = (bank.u - animal.u) * w,
            dy = (bank.v - animal.v) * habitat,
            d = Math.max(1, Math.hypot(dx, dy));
          const bend = turtleSize * between(1.5, 3.9) * animal.side;
          animal.midU = clamp(
            (bank.u + animal.u) * 0.5 - ((dy / d) * bend) / w,
            0.065,
            0.91
          );
          animal.midV = clamp(
            (bank.v + animal.v) * 0.5 + ((dx / d) * bend) / habitat,
            0.23,
            0.92
          );
          animal.toU = bank.u - ((dx / d) * turtleSize * 0.78) / w;
          animal.toV = bank.v - ((dy / d) * turtleSize * 0.78) / habitat;
          animal.length = clamp(d / (turtleSize * between(0.83, 1.27)), 3.5, 18.5);
          animal.exhaleAt = t + between(0.7, 2.3);
        }
        break;
      case 'paddle': {
        const u = 1 - a;
        animal.u = u * u * animal.fromU + 2 * u * a * animal.midU + a * a * animal.toU;
        animal.v = u * u * animal.fromV + 2 * u * a * animal.midV + a * a * animal.toV;
        const dx = u * (animal.midU - animal.fromU) + a * (animal.toU - animal.midU);
        const dy = u * (animal.midV - animal.fromV) + a * (animal.toV - animal.midV);
        animal.angle +=
          angleDelta(animal.angle, Math.atan2(dy * habitat, dx * w)) *
          (1 - Math.exp(-dt * 4.4));
        animal.stroke += dt * (3.6 + 0.6 * Math.sin(t * 0.55));
        animal.neck = 0.3 + 0.2 * Math.sin(animal.stroke * 0.35);
        animal.alpha = 0.47 - 0.19 * Math.sin(a * Math.PI);
        if (t >= animal.exhaleAt) {
          wave(animal.u * w, animal.v * habitat, t, 0.11, 'turtle');
          animal.exhaleAt = t + between(2.7, 5.1);
        }
        if (a >= 1) {
          animal.mode = 'climb';
          animal.start = t;
          animal.length = between(0.82, 1.4);
          animal.fromU = animal.u;
          animal.fromV = animal.v;
          wave(animal.u * w, animal.v * habitat, t, 0.29, 'turtle');
        }
        break;
      }
      case 'climb':
        animal.u = mix(animal.fromU, bank.u + (turtleSize * 0.05) / w, smooth(a));
        animal.v = mix(animal.fromV, bank.v - (turtleSize * 0.105) / habitat, smooth(a));
        animal.alpha = 0.47 + 0.53 * a;
        animal.stroke += dt * 3;
        animal.neck = a * 0.67;
        if (a >= 1) {
          animal.mode = 'bask';
          animal.until = t + between(8, 24);
        }
        break;
    }
  }

  function striderHabitat(s) {
    // One patrols the open water, the other stays by a darker piece of bank.
    const zones = small
      ? [
          [0.67, 0.245],
          [0.43, 0.81],
        ]
      : [
          [0.57, 0.29],
          [0.255, 0.7],
        ];
    return [zones[s.i][0] + s.anchorU, zones[s.i][1] + s.anchorV];
  }

  function striderStep(s, t, awayX, awayY) {
    const [u, v] = striderHabitat(s),
      escape = awayX != null,
      r = striderSize;
    const a = escape
      ? Math.atan2(s.y - awayY, s.x - awayX) + between(-0.4, 0.4)
      : between(-Math.PI, Math.PI);
    const d = r * between(escape ? 1.8 : 0.71, escape ? 3.1 : 2.15);
    const du = clamp(s.u + (Math.cos(a) * d) / w, u - (r * 3) / w, u + (r * 3) / w);
    const dv = clamp(
      s.v + (Math.sin(a) * d) / habitat,
      v - (r * 2.6) / habitat,
      v + (r * 2.6) / habitat
    );
    s.fromU = s.u;
    s.fromV = s.v;
    s.endU = du;
    s.endV = dv;
    s.aim = Math.atan2((dv - s.v) * habitat, (du - s.u) * w);
    s.gliding = true;
    s.lastPush = t;
    s.length = between(0.42, 0.82);
    s.marks = { x: s.x, y: s.y, angle: s.angle, time: t };
  }

  function updateStriders(t, dt) {
    for (const s of striders) {
      if (s.gliding) {
        const a = clamp((t - s.lastPush) / s.length, 0, 1),
          speed = 1 - Math.pow(1 - a, 2.5);
        s.u = mix(s.fromU, s.endU, speed);
        s.v = mix(s.fromV, s.endV, speed);
        s.angle += angleDelta(s.angle, s.aim) * (1 - Math.exp(-dt * 6.7));
        s.push = Math.sin(Math.PI * a);
        s.leg += dt * 6;
        if (a >= 1) {
          s.gliding = false;
          s.until = t + between(0.94, 4.8);
        }
      } else {
        s.leg += dt * 0.91;
        s.push = 0;
        if (t >= s.until) striderStep(s, t);
      }
    }
  }

  function drawUnder(ctx) {
    if (disposed) return;
    const t = Math.max(0, last);
    for (const pad of pads) {
      art.shade(ctx, pad.x + 1, pad.y + pad.r * 0.11, pad.r * 0.88, pitch, pad.tilt);
      art.shade(
        ctx,
        pad.x + pad.dx * pad.r,
        pad.y + pad.dy * pad.r + pad.r * 0.07,
        pad.r * 0.34,
        pitch,
        pad.tilt + 0.4
      );
    }
    if (turtle.mode === 'paddle' || turtle.mode === 'dive') {
      ctx.save();
      ctx.globalAlpha *= turtle.alpha;
      art.turtle(ctx, turtle, turtleSize, pitch);
      ctx.restore();
    }
    if (frog.phase === 'swim' || frog.phase === 'float') {
      ctx.save();
      ctx.globalAlpha *= 0.77;
      art.frog(ctx, frog, frogSize, t, pitch);
      ctx.restore();
      art.ripple(ctx, frog.x, frog.y + frogSize * 0.15, frogSize * 0.6, 0.38, pitch);
    }
    if (fly.phase !== 'perch')
      art.shade(
        ctx,
        fly.x + fly.height * 0.13,
        fly.y + fly.height * 0.16,
        wingSpan * 0.24,
        pitch,
        fly.angle
      );
  }

  function drawOver(ctx) {
    if (disposed) return;
    const t = Math.max(0, last);
    for (const [i, stone] of stones.entries()) {
      const r = turtleSize * (i === 0 ? 1.75 : 1.35);
      art.shade(ctx, stone.x, stone.y + r * 0.12, r * 0.5, pitch, 0.05);
      art.rock(ctx, stone.x, stone.y, r, pitch, i ? 0.03 : -0.17);
      if (i === 0) {
        art.rock(ctx, stone.x - r * 0.48, stone.y + r * 0.17, r * 0.47, pitch, 0.21);
        art.reeds(ctx, stone.x - r * 0.49, stone.y - r * 0.16, r * 0.53, pitch, -1);
      }
    }
    for (const pad of pads) art.pad(ctx, pad, t, pitch);
    if (turtle.mode !== 'paddle' && turtle.mode !== 'dive') {
      ctx.save();
      ctx.globalAlpha *= turtle.alpha;
      art.turtle(ctx, turtle, turtleSize, pitch);
      ctx.restore();
    }
    if (frog.phase !== 'swim' && frog.phase !== 'float') {
      art.shade(
        ctx,
        frog.x + frog.height * 0.08,
        frog.y + 2 + frog.height * 0.14,
        frogSize * 0.52,
        pitch,
        frog.angle
      );
      art.frog(ctx, frog, frogSize, t, pitch);
    }
    for (const s of striders) {
      const print = s.marks,
        age = print ? t - print.time : 2;
      if (age < 0.81) {
        const c = Math.cos(print.angle),
          sn = Math.sin(print.angle);
        for (const [x, y] of [
          [-0.34, -0.32],
          [0.13, 0.41],
          [0.14, -0.41],
        ]) {
          const xx = print.x + (c * x - sn * y) * striderSize,
            yy = print.y + (sn * x + c * y) * striderSize;
          art.ripple(
            ctx,
            xx,
            yy,
            (0.1 + age * 0.45) * striderSize,
            (1 - age / 0.81) * 0.72,
            pitch
          );
        }
      }
      art.strider(ctx, s, striderSize * (s.i ? 0.79 : 1), pitch);
    }
    art.dragonfly(ctx, fly, wingSpan, pitch);
  }

  function dispose() {
    disposed = true;
    waves.length = 0;
    art.release();
  }
  return {
    ready: Promise.resolve(),
    resize,
    update,
    drawUnder,
    drawOver,
    waves,
    shelters: pads,
    dispose,
  };
}
