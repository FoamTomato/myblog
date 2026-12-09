// Coordinates are in pond units, measured from the middle of the water. The clock
// only runs while visible, so wakes and swimming survive a tab switch or pause.
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const tau = Math.PI * 2;
const between = (lo, hi) => lo + Math.random() * (hi - lo);
const follow = (value, target, dt, rate) =>
  value + (target - value) * (1 - Math.exp(-dt * rate));

const residentModes = {
  surface: ['roam', 'rise', 'roam', 'upstream', 'rise', 'rest'],
  shade: ['shade', 'roam', 'patrol', 'shade', 'rest'],
  forage: ['forage', 'rise', 'patrol', 'forage', 'roam'],
  patrol: ['patrol', 'roam', 'upstream', 'shade'],
  bed: ['forage', 'rest', 'patrol', 'forage'],
  reed: ['shade', 'upstream', 'roam', 'rest'],
  shoal: ['school', 'school', 'roam', 'school', 'upstream'],
  eddy: ['school', 'rest', 'upstream', 'school', 'roam'],
};

export function createPondMotion(compact = false) {
  const fish = [],
    rings = [],
    feed = [];
  // Starting habitats place the small schools in different reaches of the water.
  // Sizes are in world units (the largest adult is about 95 CSS pixels at rest).
  const residents = [
    ['cinnabar', 0.347, 0.75, 0.145, 'surface'],
    ['indigo', 0.329, 0.9, 0.27, 'shade'],
    ['amber', 0.268, 0.39, 0.84, 'forage'],
    ['ink', 0.222, 0.84, 0.7, 'patrol'],
    ['loach', 0.216, 0.19, 0.5, 'bed'],
    ['bitterling', 0.157, 0.53, 0.25, 'reed'],
    ['shiner', 0.103, 0.24, 0.64, 'shoal'],
    ['shiner', 0.112, 0.29, 0.67, 'shoal'],
    ['shiner', 0.085, 0.26, 0.71, 'shoal'],
    ['shiner', 0.089, 0.32, 0.69, 'shoal'],
    ['fry', 0.081, 0.7, 0.83, 'eddy'],
    ['fry', 0.077, 0.73, 0.88, 'eddy'],
    ['fry', 0.072, 0.78, 0.84, 'eddy'],
    ['loach', 0.15, 0.18, 0.86, 'bed'],
    ['bitterling', 0.12, 0.62, 0.2, 'reed'],
  ];
  let viewW = 1,
    viewH = 1,
    shelters = [];
  let worldW = 0,
    worldH = 0,
    elapsed = 0,
    hovered = null,
    nextMealCheck = 0;
  const foodLifetime = 36;
  const bodyAxis = [-1.04, -0.51, 0.1, 0.73],
    bodyRadius = [0.15, 0.24, 0.3, 0.21];
  const active = compact ? [0, 2, 5, 6, 7, 8] : residents.map((_, i) => i);
  for (const id of active) {
    const [style, length, sx, sy, habitat] = residents[id];
    const tiny = style === 'fry' || style === 'shiner';
    const phase = between(0, tau),
      heading =
        (tiny ? (habitat === 'eddy' ? Math.PI : 0) : id % 2 ? 0 : Math.PI) +
        between(-0.7, 0.7);
    fish.push({
      id,
      style,
      habitat,
      homeX: sx,
      homeZ: sy,
      holding: false,
      holdHeading: heading,
      wary: tiny || habitat === 'reed',
      swift: tiny || style === 'bitterling',
      formation: between(-0.45, 0.45),
      nextSip: between(6, 21),
      size: 1,
      baseSize: length * between(0.93, 1.07),
      seed: Math.floor(Math.random() * 4294967295),
      phase,
      beatPhase: phase,
      x: 0,
      z: 0,
      spawnX: sx + between(-0.019, 0.019),
      spawnY: sy + between(-0.022, 0.022),
      heading,
      ux: Math.cos(heading),
      uz: Math.sin(heading),
      depth: habitat === 'bed' ? between(0.64, 0.79) : between(0.21, 0.54),
      speed: between(0.22, 0.46),
      effort: 0.32,
      strokeAt: -0.38,
      strokePower: between(0.45, 0.75),
      nextStroke: between(0.25, 1.65),
      finPhase: phase,
      gait: (tiny ? 1.2 : 1) * between(0.82, 1.14),
      tailLength: between(0.89, 1.13),
      girth:
        (style === 'loach'
          ? 0.7
          : style === 'shiner'
            ? 0.8
            : style === 'bitterling'
              ? 1.12
              : 1) * between(0.92, 1.05),
      turn: 0,
      bellyTurn: 0,
      tailTurn: 0,
      yaw: 0,
      bank: 0,
      meal: null,
      peckAt: -20,
      spine: new Float64Array(8),
      avoidX: 0,
      avoidZ: 0,
      brake: 1,
      wakeAt: between(2, 8),
      until: 0,
      mode: 'roam',
      targetX: 0,
      targetZ: 0,
      targetDepth: 0.38,
      partner: null,
    });
  }
  function resize(w, h, ww, wh) {
    const first = !worldW;
    viewW = w;
    viewH = h;
    for (const f of fish) {
      const sx = compact ? 0.5 + (f.spawnX - 0.58) * 1.06 : f.spawnX;
      const sz = compact ? 0.5 + (f.spawnY - 0.45) * 0.7 : f.spawnY;
      f.x = first ? (sx - 0.5) * ww : (f.x * ww) / worldW;
      f.z = first ? (sz - 0.5) * wh : (f.z * wh) / worldH;
      f.size = f.baseSize * (compact ? 1.08 : w < 650 ? 0.94 : 1);
      if (!first) {
        f.targetX *= ww / worldW;
        f.targetZ *= wh / worldH;
      }
      pose(f);
    }
    if (!first)
      for (const item of [...feed, ...rings]) {
        item.x *= ww / worldW;
        item.z *= wh / worldH;
      }
    worldW = ww;
    worldH = wh;
  }
  function ring(x, z, strength = 1, heading = null, kind = 'touch') {
    if (rings.length >= 28) rings.shift();
    rings.push({
      x,
      z,
      at: elapsed,
      strength,
      heading,
      kind,
      seed: Math.random(),
    });
  }
  function addFood(u, v) {
    const x = (clamp(u, 0.02, 0.98) - 0.5) * worldW,
      z = (clamp(v, 0.02, 0.98) - 0.5) * worldH;
    ring(x, z, 0.98);
    const wind = between(0, tau);
    for (let i = 0; i < 5; i++) {
      const angle = wind + i * 2.39996 + between(-0.32, 0.32),
        r = between(0.075, 0.16) * Math.sqrt(i + 1);
      feed.push({
        x: clamp(x + Math.cos(angle) * r, -worldW * 0.46, worldW * 0.46),
        z: clamp(z + Math.sin(angle) * r, -worldH * 0.46, worldH * 0.46),
        at: elapsed,
        guest: -1,
      });
    }
    if (feed.length > 24) feed.splice(0, feed.length - 24);
    nextMealCheck = elapsed;
  }
  function pickGoal(f) {
    const choices = residentModes[f.habitat];
    f.mode = choices[Math.floor(Math.random() * choices.length)];
    f.holding = false;
    f.partner = null;
    let distance = between(1.3, 4.0) * Math.max(0.52, Math.sqrt(f.size));
    let angle = f.heading + between(-1.6, 1.6);
    let tx = f.x + Math.cos(angle) * distance,
      tz = f.z + Math.sin(angle) * distance;
    if (f.mode === 'school') {
      let nearest = Infinity;
      for (const other of fish) {
        if (other === f || other.habitat !== f.habitat || other.partner === f)
          continue;
        const d = (other.x - f.x) ** 2 + (other.z - f.z) ** 2;
        if (d < nearest) {
          nearest = d;
          f.partner = other;
        }
      }
    } else if (f.mode === 'shade' && shelters.length) {
      const pad = shelters[Math.floor(Math.random() * shelters.length)];
      const a = between(0, tau),
        inset = between(0.18, 0.86);
      tx = ((pad.x + Math.cos(a) * pad.r * inset) / viewW - 0.5) * worldW;
      tz = ((pad.y + Math.sin(a) * pad.r * inset * 0.7) / viewH - 0.5) * worldH;
    } else if (f.mode === 'patrol') {
      const horizontal = Math.random() < 0.53;
      tx = horizontal
        ? between(-0.42, 0.42) * worldW
        : Math.sign(f.x || 1) * worldW * 0.39;
      tz = horizontal
        ? Math.sign(f.z || 1) * worldH * 0.38
        : between(-0.41, 0.4) * worldH;
    } else if (f.mode === 'rest' || f.mode === 'forage') {
      const nearHome = Math.random() < 0.5;
      tx = nearHome
        ? (f.homeX - 0.5) * worldW + between(-0.49, 0.49)
        : f.x + Math.cos(angle) * 0.6;
      tz = nearHome
        ? (f.homeZ - 0.5) * worldH + between(-0.39, 0.39)
        : f.z + Math.sin(angle) * 0.6;
    } else if (f.mode === 'upstream') {
      // Hold position facing into the slow eastward current.
      f.holding = true;
      angle = Math.PI + between(-0.36, 0.36);
      f.holdHeading = angle;
      tx = f.x + Math.cos(angle) * 1.12;
      tz = f.z + Math.sin(angle) * 1.12;
    }
    f.targetX = clamp(tx, -worldW * 0.42, worldW * 0.42);
    f.targetZ = clamp(tz, -worldH * 0.41, worldH * 0.41);
    f.until =
      elapsed +
      between(f.mode === 'upstream' ? 2.5 : 4, f.mode === 'shade' ? 21 : 12);
    f.targetDepth =
      f.mode === 'rise'
        ? between(0.1, 0.21)
        : f.habitat === 'bed'
          ? between(0.64, 0.81)
          : between(0.24, 0.55);
  }
  // Each approach reserves a feeding spot, so other fish circle instead of meeting nose to nose.
  function chooseMeals() {
    for (const f of fish) if (f.meal && !feed.includes(f.meal)) f.meal = null;
    for (const crumb of feed) {
      if (crumb.guest !== -1) continue;
      if (
        fish.some(
          (f) =>
            f.meal &&
            Math.hypot(f.meal.x - crumb.x, f.meal.z - crumb.z) < 1.55 * f.size
        )
      )
        continue;
      let visitor = null,
        best = Infinity;
      for (const f of fish) {
        if (f.meal) continue;
        const dx = crumb.x - f.x,
          dz = crumb.z - f.z;
        const d = Math.hypot(dx, dz);
        const forward = (dx * f.ux + dz * f.uz) / Math.max(d, 0.01);
        const noseDistance = Math.hypot(dx - f.ux * f.size, dz - f.uz * f.size);
        const score = noseDistance + (1 - forward) * 1.15;
        if (score < best) {
          best = score;
          visitor = f;
        }
      }
      if (visitor) {
        crumb.guest = visitor.id;
        visitor.meal = crumb;
        // React immediately, with nearby fish starting at slightly different times.
        visitor.nextStroke = Math.min(
          visitor.nextStroke,
          elapsed + between(0.02, 0.24)
        );
      }
    }
  }
  function pose(f) {
    f.ux = Math.cos(f.heading);
    f.uz = Math.sin(f.heading);
    for (let i = 0; i < 4; i++) {
      const s = bodyAxis[i] * f.size;
      const bend = -f.turn * f.size * Math.max(0, -bodyAxis[i]) ** 2 * 0.27;
      f.spine[i * 2] = f.x + s * f.ux - bend * f.uz;
      f.spine[i * 2 + 1] = f.z + s * f.uz + bend * f.ux;
    }
  }
  // Four overlapping sections describe the tapering body. Predict contacts before steering.
  function separate(project, shiftLimit = 0) {
    for (let i = 0; i < fish.length - 1; i++) {
      const a = fish[i];
      for (let j = i + 1; j < fish.length; j++) {
        const b = fish[j];
        if (Math.abs(a.depth - b.depth) > 0.34) continue;
        const reach = (a.size + b.size) * 1.16 + (project ? 0.04 : 0.88);
        if (Math.abs(a.x - b.x) > reach || Math.abs(a.z - b.z) > reach)
          continue;
        const lead = project ? 0 : 0.55;
        const aheadX = (a.ux * a.speed - b.ux * b.speed) * lead,
          aheadZ = (a.uz * a.speed - b.uz * b.speed) * lead;
        let deepest = 0,
          nx = 0,
          nz = 0;
        for (let m = 0; m < 4; m++)
          for (let n = 0; n < 4; n++) {
            const dx = a.spine[m * 2] - b.spine[n * 2] + aheadX,
              dz = a.spine[m * 2 + 1] - b.spine[n * 2 + 1] + aheadZ;
            const gap =
              a.size * bodyRadius[m] +
              b.size * bodyRadius[n] +
              (project ? 0.025 : 0.42);
            const squared = dx * dx + dz * dz;
            if (squared >= gap * gap) continue;
            const dist = Math.sqrt(squared),
              overlap = gap - dist;
            if (overlap > deepest) {
              deepest = overlap;
              nx = dist > 1e-5 ? dx / dist : -a.uz;
              nz = dist > 1e-5 ? dz / dist : a.ux;
            }
          }
        if (!deepest) continue;
        if (project) {
          const shift = Math.min(deepest * 0.505, shiftLimit);
          a.x += nx * shift;
          a.z += nz * shift;
          b.x -= nx * shift;
          b.z -= nz * shift;
          pose(a);
          pose(b);
        } else {
          const force = deepest * 3.3;
          a.avoidX += nx * force;
          a.avoidZ += nz * force;
          b.avoidX -= nx * force;
          b.avoidZ -= nz * force;
          if (a.ux * nx + a.uz * nz < -0.12)
            a.brake = Math.min(a.brake, clamp(1 - deepest, 0.35, 1));
          if (b.ux * nx + b.uz * nz > 0.12)
            b.brake = Math.min(b.brake, clamp(1 - deepest, 0.35, 1));
        }
      }
    }
  }
  function step(dt, time) {
    elapsed = time;
    while (feed.length && elapsed - feed[0].at > foodLifetime) feed.shift();
    while (rings.length && elapsed - rings[0].at > 4.5) rings.shift();
    for (const f of fish) {
      pose(f);
      f.avoidX = 0;
      f.avoidZ = 0;
      f.brake = 1;
    }
    if (elapsed >= nextMealCheck) {
      chooseMeals();
      nextMealCheck = elapsed + 0.18;
    }
    separate(false);
    for (const f of fish) {
      const gapToGoal = Math.hypot(f.targetX - f.x, f.targetZ - f.z);
      const sheltering =
        f.mode === 'shade' || f.mode === 'rest' || f.mode === 'forage';
      if (gapToGoal < 0.2 && sheltering && !f.holding) {
        f.holding = true;
        f.holdHeading = f.heading;
        f.until = elapsed + between(0.85, f.mode === 'shade' ? 4.8 : 2.8);
      }
      if (
        elapsed >= f.until ||
        (!sheltering && !f.holding && !f.partner && gapToGoal < 0.22)
      )
        pickGoal(f);
      let tx = f.targetX,
        tz = f.targetZ;
      if (f.partner) {
        const gap = 0.29 + f.size * 0.95;
        tx =
          f.partner.x -
          Math.cos(f.partner.heading) * gap -
          Math.sin(f.partner.heading) * f.formation;
        tz =
          f.partner.z -
          Math.sin(f.partner.heading) * gap +
          Math.cos(f.partner.heading) * f.formation;
      }
      let feeding = false;
      let startled = false;
      if (f.meal && f.meal.at + foodLifetime >= elapsed) {
        const m = f.meal;
        tx = m.x;
        tz = m.z;
        feeding = true;
        const mouthX = f.x + f.ux * f.size,
          mouthZ = f.z + f.uz * f.size;
        const gap = Math.hypot(mouthX - m.x, mouthZ - m.z);
        if (gap < 0.57 * f.size + 0.12 && elapsed - m.at > 0.25) {
          const sip = 1 - Math.exp(-dt * 8);
          m.x += (mouthX - m.x) * sip;
          m.z += (mouthZ - m.z) * sip;
        }
        if (gap < 0.19 + 0.05 * f.size && elapsed - m.at > 0.25) {
          const index = feed.indexOf(m);
          if (index >= 0) feed.splice(index, 1);
          f.meal = null;
          f.peckAt = elapsed;
          ring(mouthX, mouthZ, 0.44 + 0.35 * f.size, null, 'rise');
          f.nextStroke = elapsed + between(0.32, 0.72);
          // Swim through the bite before choosing another route.
          tx = f.x + f.ux;
          tz = f.z + f.uz;
          feeding = false;
        }
      } else if (
        hovered &&
        elapsed - hovered.at < 2.2 &&
        f.habitat !== 'bed' &&
        Math.hypot(f.x - hovered.x, f.z - hovered.z) < 1.9
      ) {
        // A small shoal gives a moving shadow room; the surface-feeding carp
        // noses toward the same disturbance and the loaches stay on the bed.
        startled = f.wary && Math.hypot(f.x - hovered.x, f.z - hovered.z) < 0.8;
        if (startled && elapsed - f.strokeAt > 0.9) f.nextStroke = elapsed;
        if (f.wary) {
          tx = f.x + (f.x - hovered.x) * 0.7;
          tz = f.z + (f.z - hovered.z) * 0.7;
        } else if (f.habitat === 'surface') {
          tx = hovered.x - f.ux * f.size;
          tz = hovered.z - f.uz * f.size;
        }
      }
      const holding = f.holding && !feeding && !startled;
      if (holding) {
        tx = f.x + Math.cos(f.holdHeading);
        tz = f.z + Math.sin(f.holdHeading);
      }
      let dx = tx - f.x,
        dz = tz - f.z;
      const goalDistance = Math.max(0.05, Math.hypot(dx, dz));
      dx = dx / goalDistance + f.avoidX;
      dz = dz / goalDistance + f.avoidZ;
      const forwardX = f.x + f.ux * (1.12 * f.size + 0.4 * f.speed);
      const forwardZ = f.z + f.uz * (1.12 * f.size + 0.4 * f.speed);
      dx -=
        Math.sign(forwardX) *
        Math.max(0, Math.abs(forwardX) - worldW * 0.445) *
        2.4;
      dz -=
        Math.sign(forwardZ) *
        Math.max(0, Math.abs(forwardZ) - worldH * 0.438) *
        2.4;
      const error = Math.atan2(f.ux * dz - f.uz * dx, f.ux * dx + f.uz * dz);
      const limit =
        (feeding ? 1.95 : f.swift ? 1.65 : 1.23) / (0.76 + f.size * 0.68);
      const targetYaw = clamp(error * (feeding ? 2.25 : 1.75), -limit, limit);
      f.yaw = follow(f.yaw, targetYaw, dt, feeding || startled ? 5.2 : 3.15);
      f.heading += f.yaw * dt;
      f.turn = follow(f.turn, f.yaw / limit, dt, 5.2);
      f.bank = follow(f.bank, -0.31 * f.turn, dt, 4.0);

      // The fast power stroke is followed by a longer glide. Holding fish use
      // mainly their pectoral fins and small tail corrections to stay in place.
      const pecking = elapsed - f.peckAt < 0.27;
      if (elapsed >= f.nextStroke) {
        f.strokeAt = elapsed;
        f.strokePower = holding ? between(0.12, 0.25) : between(0.58, 0.98);
        f.nextStroke =
          elapsed +
          (holding
            ? between(1.35, 2.8)
            : feeding || startled
              ? between(0.43, 0.81)
              : f.swift
                ? between(0.61, 1.46)
                : between(0.9, 2.05)) /
            f.gait;
      }
      const strokeAge = elapsed - f.strokeAt;
      const stroke =
        f.strokePower *
        (1 - Math.exp(-strokeAge * 19)) *
        Math.exp(-strokeAge * (f.swift ? 2.65 : 2.1));
      const effort = clamp(
        (holding ? 0.045 : 0.11) +
          stroke * 1.46 +
          Math.abs(f.turn) * 0.22 +
          (feeding ? 0.16 : 0),
        0.04,
        1
      );
      f.effort = follow(f.effort, pecking ? 0.12 : effort, dt, 8.0);
      f.beatPhase += dt * (1.62 + 10.6 * f.effort) * f.gait;
      f.finPhase += dt * (holding || pecking ? 7.9 : 4.25 + 2.4 * f.effort);
      f.bellyTurn = follow(f.bellyTurn, f.turn, dt, 5.9);
      f.tailTurn = follow(f.tailTurn, f.bellyTurn, dt, 3.4);

      const approach = feeding
        ? clamp(0.28 + 1.12 * Math.max(0, goalDistance - f.size), 0.24, 1)
        : 1;
      const pace = holding
        ? 0.016 + stroke * 0.27
        : (f.swift ? 0.26 : 0.21) + (f.swift ? 1.46 : 1.25) * stroke;
      const desired = pecking
        ? 0.045
        : (pace + (feeding ? 0.6 : startled ? 0.36 : 0)) *
          approach *
          f.gait *
          f.brake *
          (1 - 0.38 * Math.abs(f.turn)) *
          (feeding ? clamp(1 - 0.28 * Math.abs(error), 0.26, 1) : 1);
      f.speed = follow(
        f.speed,
        desired,
        dt,
        pecking ? 10 : desired > f.speed ? 4.7 : holding ? 3.2 : 1.62
      );
      if (
        f.mode === 'rise' &&
        !feeding &&
        f.depth < 0.27 &&
        elapsed > f.nextSip
      ) {
        ring(f.x + f.ux * f.size, f.z + f.uz * f.size, 0.34, null, 'rise');
        f.nextSip = elapsed + between(9, 23);
        f.until = elapsed + between(0.6, 1.4);
      }
      const targetDepth = feeding ? 0.17 : f.targetDepth;
      f.depth = follow(f.depth, targetDepth, dt, feeding ? 1.65 : 0.58);
      const lateral = Math.sin(f.beatPhase) * 0.14 * f.effort * f.size;
      const current = 0.018 + 0.024 * (1 - f.depth);
      f.x += (Math.cos(f.heading) * f.speed - f.uz * lateral + current) * dt;
      f.z += (Math.sin(f.heading) * f.speed + f.ux * lateral) * dt;
      f.x = clamp(f.x, -worldW * 0.48, worldW * 0.48);
      f.z = clamp(f.z, -worldH * 0.48, worldH * 0.48);
      if (
        f.size > 0.12 &&
        elapsed > f.wakeAt &&
        f.depth < 0.37 &&
        f.speed > 0.42 &&
        f.effort > 0.43
      ) {
        ring(
          f.x - 1.38 * f.size * f.ux,
          f.z - 1.38 * f.size * f.uz,
          0.16 + 0.25 * clamp(f.speed, 0, 1) + 0.21 * f.effort,
          f.heading,
          'wake'
        );
        f.wakeAt = elapsed + between(1.4, 4.3);
      }
      pose(f);
    }
    const shiftLimit = dt * 1.12;
    separate(true, shiftLimit);
    separate(true, shiftLimit);
  }
  return {
    fish,
    rings,
    food: feed,
    resize,
    useShelters(pads) {
      shelters = pads || [];
    },
    step,
    feed: addFood,
    touch(u, v) {
      ring((u - 0.5) * worldW, (v - 0.5) * worldH, 0.82);
    },
    hover(u, v) {
      hovered =
        u === null
          ? null
          : { x: (u - 0.5) * worldW, z: (v - 0.5) * worldH, at: elapsed };
    },
  };
}
