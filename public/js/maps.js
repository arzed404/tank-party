'use strict';
// Arenas. Each one has its own lie of the land and its own things standing on
// it. `land` lays out raised decks, the ramps up to them, water, ravines and
// bridges; `build` furnishes it. `spawns` come in opposite pairs, so two tanks
// always start facing each other across the map. `zones` marks the bases,
// capture points and flag stands the team modes need.

// ---------------- Land ----------------
const land = {
  deck: (x0, z0, x1, z1, h, look) => terrain.decks.push(rect(x0, z0, x1, z1, { h, look })),
  // `rise` says which way the ramp climbs: '+x', '-x', '+z' or '-z'.
  ramp(x0, z0, x1, z1, rise, h, look) {
    const up = rise[0] === '+';
    terrain.ramps.push(rect(x0, z0, x1, z1, { axis: rise[1], h0: up ? 0 : h, h1: up ? h : 0, look }));
  },
  pit: (x0, z0, x1, z1, depth = 2.4) => terrain.pits.push(rect(x0, z0, x1, z1, { depth })),
  island: (x0, z0, x1, z1) => terrain.islands.push(rect(x0, z0, x1, z1)),
  bridge: (x0, z0, x1, z1, axis, look) => terrain.bridges.push(rect(x0, z0, x1, z1, { h: 0, axis, look })),
};
// Where the sides of a team game live on a map: a base for each, facing the
// middle with its flag in front of it, and the points to fight over. `order`
// ranks the points from easy to hard for each side, for layouts where a point
// lies halfway between two bases; without it the nearest is the easy one.
function sidesAt(at, points, order) {
  const bases = at.map(([x, z]) => ({ x, z, a: Math.atan2(-x, -z) }));
  return { bases, points, order, flags: bases.map(({ x, z, a }) => ({ x: x + Math.sin(a) * 2, z: z + Math.cos(a) * 2 })) };
}
// Team maps give both sides the same ground: called once with -1 and once with 1.
const both = fn => { fn(-1); fn(1); };
const flipped = (s, pieces) => (s < 0 ? pieces : pieces.slice().reverse());

// ---------------- Furniture ----------------
// A box standing on whatever is under it. Scenery until `solid` backs it.
function block(x, z, w, h, d, mat, rot = 0, lift = 0, shadow = true) {
  const m = addMesh(new THREE.BoxGeometry(w, h, d), mat, x, groundHeight(x, z) + lift + h / 2, z, shadow);
  m.rotation.y = rot;
  return m;
}
const solid = (x, z, w, d, h, rot = 0, base = groundHeight(x, z)) => addBox(x, z, w / 2, d / 2, base + h, [], rot, base - 0.5);
const decal = (x, z, w, d, color, rot = 0, lift = 0.012) => block(x, z, w, 0.02, d, std(color), rot, lift, false);
const shade = (color, k) => new THREE.Color(color).multiplyScalar(k).getHex();
const cyl = (x, y, z, r0, r1, h, mat, sides = 9) => addMesh(new THREE.CylinderGeometry(r0, r1, h, sides), mat, x, y, z);

// Loose bricks at the foot of a breach. Small enough to drive over.
function rubble(x, z, len, rot, mat) {
  const c = Math.cos(rot), s = Math.sin(rot);
  for (let k = 0; k < len * 1.3; k++) {
    const u = mrand(-len / 2, len / 2), v = mrand(-0.7, 0.7), sz = mrand(0.14, 0.34);
    block(x + u * c + v * s, z - u * s + v * c, sz, sz * 0.7, sz, mat, mrand(0, TAU));
  }
}
// A run of old wall as [length, height] pieces read along it. Height 0 is a
// breach. Tall pieces stop everything; a piece about a metre high stops a tank
// but not a level shot - the gap you peek and snipe through.
function wall(x, z, pieces, rot, stone, cap = stone) {
  const c = Math.cos(rot), s = Math.sin(rot);
  let t = -pieces.reduce((n, p) => n + p[0], 0) / 2;
  for (const [len, h] of pieces) {
    const mid = t + len / 2; t += len;
    const px = x + mid * c, pz = z - mid * s;
    if (!h) { rubble(px, pz, len, rot, stone); continue; }
    const base = groundHeight(px, pz);
    block(px, pz, len, h, 0.7, stone, rot);
    solid(px, pz, len, 0.7, h, rot, base);
    // The low stretches wear a dark coping. A pale one reads as a white bump on
    // the ground rather than as a piece of wall.
    if (h < 1.2) { block(px, pz, len + 0.04, 0.14, 0.86, std(shade(stone.color.getHex(), 0.68)), rot, h); continue; }
    for (let u = -len / 2 + 0.45; u < len / 2 - 0.2; u += 0.9) {                      // a broken crown
      if (mrand(0, 1) < 0.45) continue;
      block(px + u * c, pz - u * s, mrand(0.35, 0.8), mrand(0.18, 0.55), 0.7, stone, rot, h);
    }
    for (let y = 0.55; y < h - 0.2; y += 0.55) block(px, pz, len + 0.02, 0.05, 0.73, cap, rot, y, false);
  }
}
// Four walls and no roof. n and s read west to east, w and e north to south.
function ruin(cx, cz, w, d, sides, stone, floor, cap) {
  decal(cx, cz, w - 0.5, d - 0.5, floor);
  for (let t = -d / 2 + 1.1; t < d / 2 - 0.6; t += 1.3) decal(cx, cz + t, w - 0.9, 0.07, shade(floor, 0.7), 0, 0.028);
  if (sides.n) wall(cx, cz - d / 2, sides.n, 0, stone, cap);
  if (sides.s) wall(cx, cz + d / 2, sides.s, 0, stone, cap);
  if (sides.w) wall(cx - w / 2, cz, sides.w, -Math.PI / 2, stone, cap);
  if (sides.e) wall(cx + w / 2, cz, sides.e, -Math.PI / 2, stone, cap);
}
function sandbags(x, z, len, rot = 0) {
  const c = Math.cos(rot), s = Math.sin(rot), base = groundHeight(x, z), a = std(0x9a8558), b = std(0x7f6c42);
  const per = Math.max(2, Math.round(len / 0.85)), w = len / per;
  for (let row = 0; row < 3; row++) for (let i = 0; i < per - (row % 2); i++) {
    const u = -len / 2 + w * (i + 0.5 + (row % 2) * 0.5);
    block(x + u * c, z - u * s, w * 0.93, 0.3, 0.62 - row * 0.06, (i + row) % 2 ? a : b, rot, row * 0.31);
  }
  solid(x, z, len, 0.65, 0.95, rot, base);
}
function barrel(x, z, color) {
  const base = groundHeight(x, z);
  cyl(x, base + 0.55, z, 0.46, 0.46, 1.1, std(color));
  for (const y of [0.3, 0.82]) cyl(x, base + y, z, 0.49, 0.49, 0.08, std(0x2b2f33));
  addCircle(x, z, 0.5, base + 1.12, [], base - 0.5);
}
const barrels = (x, z, at) => at.forEach(([dx, dz], i) => barrel(x + dx, z + dz, [0xb0502f, 0x3f6f8f, 0x8a7a3a][i % 3]));
function crate(x, z, size = 1.4, stack = 1, rot = 0) {
  const base = groundHeight(x, z), wood = std(0x9a7747), edge = std(0x5f4528);
  for (let i = 0; i < stack; i++) {
    const y = i * size, a = rot + i * 0.14;
    block(x, z, size, size - 0.02, size, wood, a, y);
    for (const at of [0.02, size - 0.18]) block(x, z, size + 0.06, 0.15, size + 0.06, edge, a, y + at);
  }
  solid(x, z, size, size, size * stack, rot, base);
}
function container(x, z, rot, stack = 1, tint = 0) {
  const base = groundHeight(x, z), c = Math.cos(rot), s = Math.sin(rot), frame = std(0x2b2f33);
  const colors = [0xc8553d, 0x2f6f9f, 0x3f8a5a, 0xd9a03f, 0x7a4f8f, 0x9aa3ab];
  for (let i = 0; i < stack; i++) {
    const y = i * 2.6, color = colors[(tint + i * 2) % colors.length], mat = std(color, { roughness: 0.7 });
    block(x, z, 6.1, 2.5, 2.4, mat, rot, y);
    for (const e of [-3.04, 3.04]) block(x + e * c, z - e * s, 0.14, 2.55, 2.46, frame, rot, y);
    for (let u = -2.2; u <= 2.21; u += 1.1) for (const v of [-1.22, 1.22]) block(x + u * c + v * s, z - u * s + v * c, 0.12, 2.1, 0.05, frame, rot, y + 0.2, false);
    // The lid keeps the box's colour: from above it is most of what you see.
    block(x, z, 6.14, 0.1, 2.44, std(shade(color, 0.86), { roughness: 0.7 }), rot, y + 2.46);
    for (let u = -2.4; u <= 2.41; u += 0.96) block(x + u * c, z - u * s, 0.09, 0.05, 2.2, frame, rot, y + 2.56, false);
  }
  solid(x, z, 6.1, 2.4, stack * 2.6, rot, base);
}
function column(x, z, h, stone, cap = stone) {
  const base = groundHeight(x, z);
  cyl(x, base + h / 2, z, 0.48, 0.58, h, stone);
  block(x, z, 1.4, 0.3, 1.4, cap);
  if (h > 2.2) block(x, z, 1.35, 0.25, 1.35, cap, 0, h);
  addCircle(x, z, 0.65, base + h, [], base - 0.5);
}
function pine(x, z, k = 1) {
  const base = groundHeight(x, z);
  cyl(x, base + 0.8 * k, z, 0.22 * k, 0.32 * k, 1.6 * k, std(0x4a3a2e), 6);
  [[1.7, 1.9, 0x2d4a3a], [1.35, 2.9, 0x355642], [1.0, 3.8, 0x27403a]].forEach(([r, y, col]) =>
    addMesh(new THREE.ConeGeometry(r * k, 1.7 * k, 7), std(col), x, base + y * k, z));
  addCircle(x, z, 0.55 * k, base + 4.6 * k, [], base - 0.5);
}
function palm(x, z) {
  const lean = mrand(0, TAU), base = groundHeight(x, z), trunk = std(0x6b4a32);
  for (let i = 0; i < 5; i++) {
    const k = i / 4;
    cyl(x + Math.sin(lean) * k * k * 0.9, base + 0.55 + i, z + Math.cos(lean) * k * k * 0.9, 0.2, 0.26, 1.1, trunk, 6);
  }
  const tx = x + Math.sin(lean) * 0.9, tz = z + Math.cos(lean) * 0.9;
  for (let i = 0; i < 6; i++) {
    const leaf = addMesh(new THREE.BoxGeometry(0.5, 0.08, 2.4), std(i % 2 ? 0x3f7f3a : 0x4d8f41), tx, base + 5, tz);
    leaf.rotation.set(0.35, i * Math.PI / 3, 0); leaf.translateZ(1.1);
  }
  addCircle(x, z, 0.5, base + 5.2, [], base - 0.5);
}
function cactus(x, z, k = 1) {
  const base = groundHeight(x, z), green = std(0x4f7a3a);
  cyl(x, base + 1.3 * k, z, 0.3 * k, 0.36 * k, 2.6 * k, green, 7);
  for (const [dx, y] of [[0.62, 1.2], [-0.56, 1.7]]) {
    block(x + dx * k * 0.5, z, 0.6 * k, 0.26 * k, 0.26 * k, green, 0, y * k);
    cyl(x + dx * k, base + (y + 0.6) * k, z, 0.17 * k, 0.17 * k, 0.9 * k, green, 6);
  }
  addCircle(x, z, 0.45 * k, base + 2.6 * k, [], base - 0.5);
}
function cart(x, z, rot = 0) {
  const c = Math.cos(rot), s = Math.sin(rot), base = groundHeight(x, z);
  block(x, z, 1.8, 0.7, 1.2, std(0x5b4a3a), rot, 0.42);
  block(x, z, 1.92, 0.12, 1.32, std(0x3a3e42), rot, 1.1);
  for (let k = 0; k < 5; k++) block(x + mrand(-0.6, 0.6) * c, z - mrand(-0.6, 0.6) * s, 0.4, 0.3, 0.4, std(0x34383c), mrand(0, TAU), 1.15);
  for (const u of [-0.55, 0.55]) for (const v of [-0.66, 0.66]) {
    const w = cyl(x + u * c + v * s, base + 0.3, z - u * s + v * c, 0.3, 0.3, 0.14, std(0x2b2f33), 10);
    w.rotation.order = 'YXZ'; w.rotation.set(Math.PI / 2, rot, 0);
  }
  solid(x, z, 1.9, 1.35, 1.3, rot, base);
}
function wagon(x, z, rot = 0) {
  const c = Math.cos(rot), s = Math.sin(rot), base = groundHeight(x, z), dark = std(0x33302c);
  block(x, z, 7, 0.3, 2.4, dark, rot, 0.72);
  block(x, z, 6.7, 1.7, 2.3, std(0x84462f), rot, 1.02);
  for (let u = -3.3; u <= 3.31; u += 1.32) block(x + u * c, z - u * s, 0.14, 1.8, 2.42, dark, rot, 1.0);
  for (const u of [-2.6, -1.5, 1.5, 2.6]) for (const v of [-1.05, 1.05]) {
    const w = cyl(x + u * c + v * s, base + 0.45, z - u * s + v * c, 0.45, 0.45, 0.18, dark, 10);
    w.rotation.order = 'YXZ'; w.rotation.set(Math.PI / 2, rot, 0);
  }
  solid(x, z, 7, 2.45, 2.75, rot, base);
}
function wreck(x, z, rot = 0) {
  const c = Math.cos(rot), s = Math.sin(rot), base = groundHeight(x, z), burnt = std(0x2c2a28), rust = std(0x5a3a28);
  for (const v of [-0.85, 0.85]) block(x + v * s, z + v * c, 2.7, 0.6, 0.55, burnt, rot, 0.05);
  block(x, z, 2.3, 0.55, 1.5, rust, rot, 0.5);
  block(x + 0.2 * c, z - 0.2 * s, 1.15, 0.5, 1.15, burnt, rot + 0.55, 1.05);
  const gun = cyl(x + 1.4 * c, base + 1.05, z - 1.4 * s, 0.12, 0.12, 1.8, burnt, 8);
  gun.rotation.order = 'YXZ'; gun.rotation.set(0, rot, Math.PI / 2 - 0.25);
  solid(x, z, 2.7, 2.25, 1.55, rot, base);
}
function rails(x0, z0, x1, z1) {
  const dx = x1 - x0, dz = z1 - z0, L = Math.hypot(dx, dz), c = dx / L, s = dz / L, rot = Math.atan2(-dz, dx);
  for (let t = 0.4; t < L; t += 0.95) block(x0 + c * t, z0 + s * t, 0.34, 0.07, 2.1, std(0x574431), rot, 0, false);
  for (const v of [-0.68, 0.68]) block((x0 + x1) / 2 - s * v, (z0 + z1) / 2 + c * v, L, 0.1, 0.11, std(0x99a0a6), rot, 0.07, false);
}
function lamp(x, z) {
  const base = groundHeight(x, z);
  cyl(x, base + 2.1, z, 0.1, 0.16, 4.2, std(0x3a3e42), 6);
  addMesh(new THREE.SphereGeometry(0.32, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffdf8a }), x, base + 4.35, z, false);
  addCircle(x, z, 0.25, base + 4, [], base - 0.5);
}
// A mine derrick over a timber footing.
function rig(x, z) {
  const base = groundHeight(x, z), steel = std(0x8a5a32);
  block(x, z, 2.4, 1.3, 2.4, std(0x4d4740));
  solid(x, z, 2.4, 2.4, 1.6, 0, base);
  for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
    const leg = block(x + sx * 0.6, z + sz * 0.6, 0.22, 5.6, 0.22, steel, 0, 1.2);
    leg.rotation.x = sz * 0.1; leg.rotation.z = -sx * 0.1;
  }
  block(x, z, 1.1, 0.5, 1.1, steel, 0, 6.6);
  const wheel = addMesh(new THREE.TorusGeometry(0.7, 0.1, 6, 16), std(0x2b2f33), x, base + 7.5, z);
  wheel.rotation.y = 0.5;
}
// A dockside crane: scenery, tall enough to give the harbour its scale.
function crane(x, z) {
  const base = Math.max(0, groundHeight(x, z)), leg = std(0x5b6066), steel = std(0xd8a13c);
  for (const dx of [-2.6, 2.6]) for (const dz of [-2.6, 2.6]) {
    addMesh(new THREE.BoxGeometry(0.6, 11, 0.6), leg, x + dx, base + 5.5, z + dz);
    addCircle(x + dx, z + dz, 0.45, base + 11, [], base - 0.5);
  }
  addMesh(new THREE.BoxGeometry(7, 1.2, 7), steel, x, base + 11.6, z);
  addMesh(new THREE.BoxGeometry(1.4, 0.8, 22), steel, x, base + 12.8, z);
  addMesh(new THREE.BoxGeometry(0.12, 5, 0.12), leg, x, base + 9.8, z + 8, false);
  addMesh(new THREE.BoxGeometry(1.6, 0.5, 1.6), std(0xc8553d), x, base + 7.2, z + 8);
}
// Is (x, z) within `w` of the path through these points?
function near(x, z, pts, w) {
  for (let i = 1; i < pts.length; i++) {
    const [ax, az] = pts[i - 1], [bx, bz] = pts[i], dx = bx - ax, dz = bz - az;
    const t = c01(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1));
    if (Math.hypot(x - ax - dx * t, z - az - dz * t) < w) return true;
  }
  return false;
}
const paintCol = (c, hex, n, spread = 0.16) => c.setHex(hex).multiplyScalar(1 - spread / 2 + n * spread);
const wet = (x, z, r) => pitDepth(x + r, z) || pitDepth(x - r, z) || pitDepth(x, z + r) || pitDepth(x, z - r);

// ---------------- The arenas ----------------
const MAPS = [
  {
    key: 'quarry', name: 'Frost Quarry', blurb: 'A frozen mine: a rock bench with a sniper’s wall, a roofless office and an ice pond',
    card: ['#8fa3ad', '#8a8579', '#4f4a42'], shape: 'square', arena: 32,
    sky: 0x8fa3ad, hemi: [0xdfe9f0, 0x4a4239, 0.6], sun: [0xfff3e2, 0.75],
    look: { top: 0x938d7d, side: 0x4f4a42, trim: 0xd9a441, ramp: 0x8c7c5c, chevron: 0x3f331f, band: 0x625c51 },
    water: [-0.35, 0x57879a], bank: 0x4a4640, line: [0xf2d16b, 0.55],
    spawns: [[-26, 0], [26, -2], [0, 27], [-4, -28], [-24, 24], [24, -24], [24, 24], [-24, -27]],
    land() {
      terrain.rim = (x, z, d) => smooth(c01(d / 7)) * 4.6 + smooth(c01((d - 4) / 8)) * (noise2(x, z) * 2.2 + 1.4);
      land.deck(-10, -25, 14, -15, 3);
      land.ramp(-18, -23, -10, -17, '+x', 3);
      land.ramp(6, -15, 12, -7, '-z', 3);
      land.deck(15, 6, 23, 15, 2.2, { top: 0x8a6d4b, side: 0x4d3a28, band: 0x5f4830 });
      land.ramp(9, 8, 15, 13, '+x', 2.2, { ramp: 0x8a6d4b });
      land.pit(-3, 15, 8, 23, 1.4);
    },
    paint(c, x, z, y, d, n) {
      if (y < -0.1) return paintCol(c, 0x2b414c, n);
      if (d > 0.3) { paintCol(c, 0x57534b, n, 0.22); if (y > 4.8) c.lerp(_snow, c01((y - 4.8) / 1.5) * 0.8); return c; }
      paintCol(c, 0x77736a, n, 0.2);
      if (near(x, z, [[9, -5], [4, -3], [4, 14]], 2.1)) c.multiplyScalar(0.82);       // the haul road
    },
    build() {
      const rock = std(0x565b60), brown = std(0x625c52), stone = std(0x7d766a), cap = std(0xaaa08c);
      // The sniper's wall along the front of the bench.
      wall(-1, -15.6, [[2.2, 2.2], [2, 0.95], [2.4, 2.7], [1.6, 0], [1.8, 0.6]], 0, stone, cap);
      makeRock(11, -21.5, 1.3, 1.3, rock); makeRock(-7.5, -22.5, 1.2, 1.1, brown);
      crate(3, -23, 1.3, 2, 0.2);
      // The foreman's office.
      ruin(-16, 12, 11, 9, {
        n: [[3.5, 2.6], [4.2, 0], [3.3, 1.9]],
        s: [[2.5, 2.6], [2.2, 0.95], [2, 2.6], [1.8, 0], [2.5, 2.2]],
        w: [[3, 2.6], [2.4, 0.95], [3.6, 2.6]],
        e: [[2.2, 2.4], [4.4, 0], [2.4, 2.6]],
      }, stone, 0x6d5a41, cap);
      crate(-19.9, 14.9, 1.1, 1, 0.3);
      sandbags(19, 6.8, 6, 0);
      crate(21.6, 13.6, 1.4, 1, 0.1);
      rig(1, 0);
      const ice = std(0x8fb9ca, { roughness: 0.4 });                                   // floes on the pond
      for (const [x, z, r] of [[-1.3, 17, 1.1], [1.2, 19.4, 0.7], [5.6, 16.6, 0.9], [6.4, 20.8, 1.2], [2.4, 21.6, 0.6]])
        addMesh(new THREE.CylinderGeometry(r, r * 0.92, 0.1, 7), ice, x, -0.32, z, false);
      makeRock(-1.8, 1.6, 1.4, 1.2, brown);
      rails(4, -5, 4, 13.5);
      cart(4, 6, Math.PI / 2);
      cart(-6, -4, 0.4);
      for (const [x, z, r, h] of [[-24, -6, 1.8, 1.7], [24, -10, 2, 1.9], [-8, -7, 1.5, 1.4], [12, 2, 1.4, 1.3], [-4, 9, 1.3, 1.2],
      [20, 21, 1.7, 1.6], [-20, 23, 1.6, 1.5], [21, -18, 1.8, 1.9], [-27, -14, 1.7, 1.6]]) makeRock(x, z, r, h, (x + z) % 2 ? rock : brown);
      lamp(-12, -2); lamp(18, -4);
      const leaves = [0x2d4a3a, 0x355642, 0x27403a].map(c => new THREE.Color(c));
      scatter(190, 5, [
        { geo: new THREE.CylinderGeometry(0.18, 0.25, 1, 5), mat: std(0x4a3a2e), at: s => ({ y: s * 0.6, sx: s, sy: s * 1.2, sz: s }) },
        { geo: new THREE.ConeGeometry(1, 1, 7), mat: std(0xffffff), per: 3, colors: leaves, at: (s, j) => ({ y: s * (1.5 + j * 0.85), sx: s * (1.6 - j * 0.4), sy: s * 1.6, sz: s * (1.6 - j * 0.4) }) },
      ]);
    },
  },
  {
    key: 'canyon', name: 'Red Canyon', blurb: 'A ravine splits the desert. One plank bridge, adobe ruins and a sniper’s mesa',
    card: ['#e6c39b', '#b8734a', '#73391f'], shape: 'square', arena: 33,
    sky: 0xe6c39b, hemi: [0xfff0de, 0x7a4a2a, 0.6], sun: [0xffe2b8, 0.85],
    look: { top: 0xb9704a, side: 0x73391f, trim: 0xf0cd8c, ramp: 0xa9693f, chevron: 0x56290f, band: 0x8a4a2a, deck: 0x8d6238, rail: 0x4a2f1a },
    bank: 0x8a4630, line: [0xfff4e0, 0.5],
    spawns: [[-27, -27], [27, 27], [27, -25], [-27, 27], [0, -28], [0, 27], [-28, -10], [28, 10]],
    land() {
      terrain.rim = (x, z, d) => smooth(c01(d / 2.5)) * 7 + smooth(c01((d - 3) / 12)) * (noise2(x, z) * 3 + 3);
      land.pit(-90, -6, 90, 2, 7);
      land.bridge(-13, -6.7, -7.4, 2.7, 'z');
      land.deck(7, -25, 19, -14, 3.2);
      land.ramp(-1, -23, 7, -17, '+x', 3.2);
    },
    paint(c, x, z, y, d, n) {
      if (y < -0.1) return paintCol(c, 0x3f2316, n);
      if (y > 0.3) return paintCol(c, [0xb8734a, 0xc98a5a, 0xa65f3c, 0xd6a274][Math.floor(y * 1.2) % 4], n, 0.1);
      paintCol(c, 0xc4955f, n, 0.14);
      if (near(x, z, [[-10.2, -16], [-10.2, 9], [0, 14], [8.5, 11]], 2) || near(x, z, [[-10.2, -16], [-1, -20]], 2)) c.multiplyScalar(0.86);
      if (Math.abs(z + 2) < 4.8) c.multiplyScalar(0.8);                               // the ravine's lip
    },
    build() {
      const adobe = std(0xcf9a68), dark = std(0x9c6440), cap = std(0xeccb9a), boulder = std(0x9a5a3a);
      // The watchtower.
      ruin(-22, -19, 8, 8, {
        n: [[3, 2.8], [2, 0.95], [3, 2.8]],
        s: [[1.8, 2.2], [4.4, 0], [1.8, 1.4]],
        w: [[8, 2.8]],
        e: [[2, 2.8], [4.2, 0], [1.8, 2]],
      }, dark, 0x8a5a38, cap);
      // The sniper's wall on the mesa, looking down on the bridge.
      wall(13, -14.6, [[2.6, 2.4], [2.2, 0.95], [2.8, 2.6], [1.4, 0], [2, 0.7]], 0, adobe, cap);
      makeRock(16.5, -22, 1.2, 1.2, boulder);
      // The village south of the ravine.
      ruin(14, 14, 11, 9, {
        n: [[3.2, 2.6], [1.8, 0.95], [1.8, 2.6], [4.2, 0]],
        s: [[4, 2.6], [2, 0.95], [5, 2.2]],
        w: [[2.2, 2.6], [4.4, 0], [2.4, 2.4]],
        e: [[3, 2.6], [3, 0.95], [3, 1.8]],
      }, adobe, 0x9c6a45, cap);
      ruin(-19, 17, 9, 9, {
        n: [[2.4, 2.4], [4.2, 0], [2.4, 2.6]],
        s: [[9, 2.6]],
        w: [[3.3, 2.6], [2.4, 0], [3.3, 1]],
        e: [[3, 2.6], [2, 0.95], [4, 2]],
      }, adobe, 0x9c6a45, cap);
      wall(1, 6.4, [[2.6, 1.9], [2.4, 0.95], [2.2, 2.4]], 0, dark, cap);              // a look-out across the ravine
      sandbags(-3.6, -9.5, 4, Math.PI / 2);
      sandbags(-16.5, 5.8, 4, 0);
      for (const [x, z, r, h] of [[-28, -15, 1.8, 1.9], [27, -8, 1.7, 1.6], [28, 20, 2, 2.2], [0, 18, 1.8, 1.7], [24, -29, 1.3, 1.2],
      [3.4, -29, 1.3, 1.4], [-8, 26, 1.3, 1.2], [-2, -13, 1.6, 1.8], [23, 6, 1.5, 1.4]]) makeRock(x, z, r, h, boulder);
      crate(8, 21, 1.2, 1, 0.4); barrels(17, 21.5, [[0, 0], [1.1, 0.2], [0.5, 1]]);
      cart(-6, 13, 1.1);
      for (const [x, z] of [[21, -9], [-24, 7], [9, 27], [-13, -28]]) cactus(x, z);
      for (const [x, z, h] of [[-25, -3, 6], [18, 0, 7.5], [27, -2.5, 5]])            // spires standing in the ravine
        cyl(x, -7 + h / 2, z, 0.6, 1.5, h, std(0x8a4630), 7);
      const green = std(0x4f7a3a);
      scatter(100, 3, [
        { geo: new THREE.CylinderGeometry(0.3, 0.34, 1, 7), mat: green, shadow: true, at: s => ({ y: s * 1.2, sx: s, sy: s * 2.4, sz: s }) },
        { geo: new THREE.CylinderGeometry(0.2, 0.2, 1, 6), mat: green, at: s => ({ y: s * 1.5, dx: s * 0.5, sx: s, sy: s * 1.1, sz: s }) },
      ]);
      scatter(70, 4, [{ geo: new THREE.DodecahedronGeometry(1, 0), mat: std(0x8f5236), at: s => ({ y: 0.3 * s, sx: s * 1.4, sy: s * 0.8, sz: s * 1.2 }) }]);
    },
  },
  {
    key: 'yard', name: 'Container Yard', blurb: 'A rail depot: a roofless warehouse, a loading dock and a derailed train',
    card: ['#8a96a3', '#c8553d', '#4a4e53'], shape: 'square', arena: 32,
    sky: 0x8a96a3, hemi: [0xd8e2ec, 0x3a3e44, 0.66], sun: [0xfff6ea, 0.74],
    look: { top: 0x93969b, side: 0x55595f, trim: 0xf5c542, ramp: 0x74787e, chevron: 0xf5c542, band: 0x666a70 },
    line: [0xf5c542, 0.8],
    spawns: [[-27, -2], [29, -22], [0, 27], [0, -28], [-27, 26], [27, -27], [27, 27], [-28, -28]],
    land() {
      land.deck(17, -13, 27, 9, 2.4);
      land.ramp(19, 9, 25, 16, '-z', 2.4);
      land.ramp(11, -10, 17, -4, '+x', 2.4);
    },
    paint(c, x, z, y, d, n) {
      paintCol(c, d < 0 ? 0x4a4e53 : 0x73767a, n);
      if (d < 0 && Math.abs(z - 20.4) < 2.6) paintCol(c, 0x57514a, n, 0.3);           // ballast under the tracks
    },
    build() {
      const brick = std(0x9a5540), cap = std(0xc9b8a4), yellow = 0xc9a640;
      // The warehouse: four walls left standing.
      ruin(-14, -14, 16, 13, {
        n: [[3, 3.2], [2, 0.95], [3, 3.2], [2, 0.95], [6, 3.2]],
        s: [[2.4, 3.2], [4.6, 0], [3, 3.2], [2, 0.95], [4, 2.2]],
        w: [[4, 3.2], [2, 0.95], [7, 3.2]],
        e: [[3, 3.2], [4.4, 0], [2.6, 3], [1.6, 0], [1.4, 1.2]],
      }, brick, 0x5c5f64, cap);
      crate(-19.6, -17.8, 1.4, 2, 0.1); crate(-9.6, -10.6, 1.4, 1, 0.5); barrel(-20.3, -10.3, 0xb0502f);
      // The dock.
      wall(17.7, 3, [[2.2, 2.2], [2.2, 0.95], [2.4, 2.6]], -Math.PI / 2, std(0x6f747b), cap);
      container(23.2, -7.6, Math.PI / 2, 1, 1);
      // The train, one wagon off the rails.
      rails(-31, 20, 31, 20);
      wagon(-6, 20, 0);
      wagon(5.8, 20.9, 0.17);
      // The lanes.
      container(1, 2, 0, 1, 0);
      container(-5, -2.6, Math.PI / 2, 1, 2);
      container(8, -15, 0, 2, 3);
      container(-22, 6, Math.PI / 2, 2, 1);
      container(-12, 11, 0, 1, 4);
      container(6, 11, Math.PI / 2, 1, 5);
      container(22, 24, 0, 1, 2);
      container(-24, -25, Math.PI / 2, 1, 0);
      container(2, -24, 0.5, 1, 3);
      container(-1.6, -9, 0, 1, 5);
      barrels(10, 3.6, [[0, 0], [1, 0.3], [0.3, 1]]); barrels(-18, 16, [[0, 0], [1.1, 0], [0.5, 1], [1.6, 1]]); barrels(12, -23, [[0, 0], [1, 0.4]]);
      crate(-3, 14, 1.4, 1, 0.6); crate(14, 25, 1.2, 2, 0.2);
      wreck(-12, 27, 0.4);
      sandbags(12, 4, 4, Math.PI / 2);
      for (const v of [-24, 24]) for (let t = -29; t <= 29; t += 4) { decal(v, t, 0.25, 2, yellow); if (v < 0) decal(t, v - 5.5, 2, 0.25, yellow); }
      for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) lamp(sx * 30, sz * 14);
      const barrier = new THREE.InstancedMesh(new THREE.BoxGeometry(2.3, 0.9, 0.6), std(0xa3a6a9), 104);
      const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
      let k = 0;
      for (const side of [0, 1, 2, 3]) for (let t = -ARENA; t <= ARENA && k < 104; t += 2.5) {
        const e = ARENA + 0.5, [x, z] = [[t, e], [t, -e], [e, t], [-e, t]][side];
        q.setFromAxisAngle(up, side < 2 ? 0 : Math.PI / 2);
        barrier.setMatrixAt(k++, m4.compose(new THREE.Vector3(x, 0.45, z), q, new THREE.Vector3(1, 1, 1)));
      }
      barrier.count = k; barrier.castShadow = true; mapGroup.add(barrier);
      const outside = [0xc8553d, 0x2f6f9f, 0x3f8a5a, 0xd9a03f, 0x7a4f8f, 0x9aa3ab].map(c => new THREE.Color(c));
      scatter(80, 8, [{ geo: new THREE.BoxGeometry(6.1, 2.5, 2.4), mat: std(0xffffff, { roughness: 0.7 }), per: 2, colors: outside, shadow: true, at: (s, j) => ({ y: 1.25 + j * 2.6, sx: 1, sy: 1, sz: 1 }) }]);
    },
  },
  {
    key: 'atoll', name: 'Green Atoll', blurb: 'A lagoon with a broken tower on an islet: one bridge in. Temple ruins and a wreck',
    card: ['#2e8db8', '#e2d29c', '#6a9c52'], shape: 'circle', arena: 31,
    sky: 0x9fd0ec, hemi: [0xeaf6ff, 0x4f6b3a, 0.64], sun: [0xfff4dc, 0.85],
    look: { top: 0xb7ac93, side: 0x6c6453, trim: 0xf0dfae, ramp: 0x9d9379, chevron: 0x4c4535, band: 0x80775f, deck: 0x9a7250, rail: 0x5a4028 },
    water: [-0.55, 0x2e8db8], bank: 0x8a7a55, line: [0xffffff, 0.5],
    spawns: [[0, -27], [0, 27], [-26, 11], [26, -11], [-19, -20], [19, 20], [-19, 19], [10, -21]],
    land() {
      terrain.rim = (x, z, d) => d < 5 ? -smooth(d / 5) * 1.3 : -1.3 - smooth(c01((d - 5) / 20)) * 3;
      land.pit(-10, -14, 10, 4, 2); land.pit(-7, -16, 7, 6, 2); land.pit(-12, -11, 12, 1, 2);
      land.island(-4.5, -9.5, 4.5, -0.5);
      land.bridge(-2.8, -1.1, 2.8, 6.6, 'z');
      land.deck(-6, 15, 6, 22, 1.4);
      land.ramp(-11, 16, -6, 21, '+x', 1.4);
      land.ramp(6, 16, 11, 21, '-x', 1.4);
      land.deck(-25, -7, -17, 1, 2.8, { top: 0x9a7250, side: 0x5a4028, trim: 0xd9bf8a, band: 0x3f2c1a });
      land.ramp(-24, 1, -18, 8, '-z', 2.8, { ramp: 0x8a6444, chevron: 0x3f2c1a, side: 0x5a4028 });
    },
    paint(c, x, z, y, d, n) {
      if (y < -0.3) return paintCol(c, 0x8d7f55, n);
      paintCol(c, 0x66964c, n, 0.2);
      if (near(x, z, [[0, 6], [0, 13], [-12, 18.5]], 1.8) || near(x, z, [[0, 9], [13, 10]], 1.6)) paintCol(c, 0xbfa873, n);
      if (d > -2.4 || wet(x, z, 1.7)) paintCol(c, 0xdecd97, n, 0.1);
    },
    build() {
      const stone = std(0x8d8670), cap = std(0xc9bf9f), wood = std(0x8a6444);
      // The broken tower on the islet.
      wall(0, -8.3, [[2.2, 2.8], [1.8, 0.95], [2.2, 2.2]], 0, stone, cap);
      wall(-3.7, -6.7, [[2.2, 2.4]], -Math.PI / 2, stone, cap);
      // The temple: a dais, its columns and the wall behind the altar.
      column(-5, 15.9, 3.2, stone, cap); column(5, 15.9, 1.9, stone, cap);
      column(-5, 21, 2.4, stone, cap); column(5, 21, 3.2, stone, cap);
      wall(0, 21.4, [[3, 2.2], [2, 0.95], [3, 2.4]], 0, stone, cap);
      // Parapets on the lookout.
      wall(-17.5, -3, [[1.8, 2.2], [1.8, 0.95], [1.8, 2.2]], -Math.PI / 2, wood, std(0xd9bf8a));
      sandbags(-21, -6.4, 5, 0);
      // Two huts that lost their roofs.
      ruin(19, -7, 8, 8, {
        n: [[8, 2.4]], s: [[2, 2.4], [4.2, 0], [1.8, 2]],
        w: [[2.2, 2.4], [1.6, 0.95], [4.2, 0]], e: [[3, 2.4], [2, 0.95], [3, 1.8]],
      }, wood, 0x7a5a3a, std(0xd9bf8a));
      ruin(17, 10, 8, 7, {
        n: [[1.9, 2.2], [4.2, 0], [1.9, 2.4]], s: [[8, 1.0]],
        w: [[2.4, 2.4], [4.6, 0]], e: [[7, 2.4]],
      }, wood, 0x7a5a3a, std(0xd9bf8a));
      // A hull broken on the north-east beach.
      const c = Math.cos(0.7), s = Math.sin(0.7), hull = std(0x5a4028), rib = std(0x3f2c1a);
      block(18, -20, 9, 1.8, 2.6, hull, 0.7);
      for (let u = -4; u <= 4.1; u += 1.6) block(18 + u * c, -20 - u * s, 0.3, 2.5, 2.9, rib, 0.7);
      const mast = cyl(18, groundHeight(18, -20) + 4, -20, 0.18, 0.24, 5, rib, 6); mast.rotation.z = 0.3;
      solid(18, -20, 9, 2.8, 2, 0.7);
      for (const [x, z] of [[-12, -22], [-4, -24.5], [8, -25], [25, 4], [-25, 15], [-16, 23], [14, 23], [-8, 26.5], [25, -1]]) palm(x, z);
      for (const [x, z, r, h] of [[-14, 11, 1.6, 1.5], [13.5, -16, 1.4, 1.3], [-16, -15, 1.5, 1.6], [23, 13, 1.3, 1.2]]) makeRock(x, z, r, h, std(0x7d7f80));
      crate(-9, 12, 1.2, 1, 0.3); barrels(11, -13, [[0, 0], [1, 0.5]]);
      const bush = std(0x3b6e34);
      for (let i = 0; i < 9; i++) {
        const a = i * TAU / 9 + 0.3, bx = Math.sin(a) * 29.2, bz = Math.cos(a) * 29.2;
        const b = addMesh(new THREE.IcosahedronGeometry(1.1, 0), bush, bx, groundHeight(bx, bz) + 0.4, bz); b.scale.set(1, 0.7, 1);
      }
      for (let i = 0; i < 5; i++) {
        const a = i * TAU / 5 + 0.4, r = mrand(66, 95), x = Math.sin(a) * r, z = Math.cos(a) * r;
        const isle = addMesh(new THREE.SphereGeometry(mrand(4, 7), 10, 6), std(0xe2d29c), x, -1.6, z, false); isle.scale.y = 0.35;
        addMesh(new THREE.ConeGeometry(2.2, 4, 7), std(0x3f7f3a), x, 1.8, z, false);
      }
    },
  },

  // ---------------- Big arenas: built for the team modes ----------------
  // East and west (or north and south) get the same ground and the same cover,
  // dressed differently, so neither side starts with the easier half.
  {
    key: 'highland', name: 'Highland Pass', blurb: 'A ruined keep, a chapel across the stream (two bridges) and a village each side',
    card: ['#8fa88c', '#5f7a55', '#928e82'], shape: 'square', arena: 48, big: true,
    sky: 0xb9c9cf, hemi: [0xe6f1f4, 0x44513f, 0.62], sun: [0xfff2dd, 0.8],
    look: { top: 0x928e82, side: 0x55534c, trim: 0xd6bd7e, ramp: 0x8a7a58, chevron: 0x463924, band: 0x69665d, deck: 0x8a6a45, rail: 0x45331f },
    water: [-0.4, 0x35728c], bank: 0x4f5a45, line: [0xffe9a8, 0.6],
    spawns: [[-40, 0], [40, 0], [-38, -36], [38, 36], [38, -36], [-38, 36], [0, -45], [0, 40]],
    land() {
      terrain.rim = (x, z, d) => smooth(c01(d / 6)) * 6 + smooth(c01((d - 4) / 14)) * (noise2(x, z) * 3 + 2.5);
      land.pit(-100, -27, 100, -20, 2.2);
      both(s => land.bridge(s * 16, -27.6, s * 22, -19.4, 'z'));
      land.deck(-8, -6, 8, 6, 3.2);
      land.ramp(-4, -14, 4, -6, '+z', 3.2);
      land.ramp(-4, 6, 4, 14, '-z', 3.2);
      both(s => {
        land.deck(s * 24, -15, s * 31, -8, 2.2, { top: 0x7d8272, side: 0x4a4e43, band: 0x60645a });
        land.ramp(s * 25, -8, s * 30, -2, '-z', 2.2);
      });
    },
    paint(c, x, z, y, d, n) {
      if (y < -0.1) return paintCol(c, 0x34443a, n);
      if (d > 0.3) { paintCol(c, 0x66755a, n, 0.22); if (y > 2) c.lerp(_crag, c01((y - 2) / 4)); return c; }
      paintCol(c, 0x5f7a55, n, 0.2);
      const road = near(Math.abs(x), z, [[40, 0], [22, 2], [19, -20]], 1.9) || near(Math.abs(x), z, [[40, 1], [24, 15]], 1.9) || near(Math.abs(x), z, [[20, 2], [4, 15]], 1.8);
      if (road) paintCol(c, 0x8b7a58, n, 0.14);
      if (z > -28.4 && z < -18.6) c.multiplyScalar(0.8);                              // the stream bank
    },
    build() {
      const stone = std(0x86837a), mossy = std(0x6c7462), cap = std(0xb9b4a4), wood = std(0x7a5a3a);
      // The keep.
      both(s => {
        wall(s * 7.4, 0, [[2.4, 2.2], [2.2, 0.95], [1.6, 0], [2.2, 0.95], [2.4, 2.4]], -Math.PI / 2, stone, cap);
        for (const z of [-5.4, 5.4]) {
          const base = groundHeight(s * 7.2, z);
          cyl(s * 7.2, base + 2, z, 0.9, 1.05, 4, mossy, 8);
          cyl(s * 7.2, base + 4.15, z, 1.1, 1.1, 0.3, cap, 8);
          addCircle(s * 7.2, z, 1, base + 4.2, [], base - 0.5);
        }
      });
      column(0, 0, 2, stone, cap);
      // The chapel over the stream - the point is inside it.
      ruin(0, -36.5, 14, 11, {
        n: [[2.4, 3.4], [1.6, 0.95], [2.4, 3.6], [1.2, 0.95], [2.4, 3.6], [1.6, 0.95], [2.4, 3.4]],
        s: [[2.6, 2.6], [1.6, 0.95], [0.6, 2.8], [4.4, 0], [0.6, 2.8], [1.6, 0.95], [2.6, 2.6]],
        w: [[3.3, 2.6], [4.4, 0], [3.3, 2.6]],
        e: [[3.3, 2.6], [4.4, 0], [3.3, 2.6]],
      }, stone, 0x7a776c, cap);
      both(s => {
        // A farm in the west, a smithy in the east: the same walls, different lives.
        const dress = s < 0 ? wood : stone, floor = s < 0 ? 0x7a5f3c : 0x5f5c55;
        ruin(s * 34, 17, 9, 12, {
          n: [[2.4, 2.6], [4.2, 0], [2.4, 2.2]],
          s: [[9, 2.8]],
          w: s < 0 ? [[5, 2.6], [2, 0.95], [5, 2.6]] : [[3, 2.6], [4.4, 0], [4.6, 2.4]],
          e: s < 0 ? [[3, 2.6], [4.4, 0], [4.6, 2.4]] : [[5, 2.6], [2, 0.95], [5, 2.6]],
        }, dress, floor, cap);
        ruin(s * 17, 31, 10, 8, {
          n: flipped(s, [[2.8, 2.4], [4.4, 0], [2.8, 2.6]]),
          s: flipped(s, [[3, 2.6], [2, 0.95], [5, 2.2]]),
          w: [[8, 2.4]], e: [[2, 2.4], [4.2, 0], [1.8, 2]],
        }, dress, floor, cap);
        wall(s * 22, 9, [[2.6, 1.0], [2.4, 0], [2.6, 1.0]], 0, mossy, cap);            // the sheepfold wall
        wall(s * 27, -33.5, flipped(s, [[2.4, 2.4], [2, 0.95], [2.4, 2.2]]), 0, stone, cap);
        for (const [x, z, r, h] of [[13, 13, 1.8, 1.7], [13, -13, 1.7, 1.8], [37, -13, 2, 2.2], [10, 24, 1.6, 1.5], [34, -34, 2.2, 2.4], [8, -15.5, 1.3, 1.4]])
          makeRock(s * x, z, r, h, s < 0 ? mossy : stone);
        for (const [x, z] of [[10, 39], [13, 43], [40, -30], [43, -26], [40, 30], [44, 12], [44, -14], [30, -43], [14, -44], [30, 40], [6, 44]]) pine(s * x, z);
        if (s < 0) { cart(-28, 27, 0.7); barrels(-29, 9.5, [[0, 0], [1, 0.2]]); }
        else { barrels(28, 27, [[0, 0], [1, 0.3], [0.4, 1]]); crate(29, 9.5, 1.3, 1, 0.3); }
      });
      makeRock(0, 24, 2.4, 2.6, mossy);
      const leaves = [0x3c5e3a, 0x476b42, 0x335534].map(c => new THREE.Color(c));
      scatter(230, 6, [
        { geo: new THREE.CylinderGeometry(0.2, 0.28, 1, 5), mat: std(0x4a3a2e), at: s => ({ y: s * 0.7, sx: s, sy: s * 1.4, sz: s }) },
        { geo: new THREE.ConeGeometry(1, 1, 7), mat: std(0xffffff), per: 2, colors: leaves, at: (s, j) => ({ y: s * (1.8 + j * 1.1), sx: s * (1.7 - j * 0.5), sy: s * 2, sz: s * (1.7 - j * 0.5) }) },
      ], 140);
    },
    zones: {
      2: sidesAt([[-40, 0], [40, 0]], [
        { name: 'Crag', x: -22, z: 17, r: 7 },          // the west village
        { name: 'Chapel', x: 0, z: -36.5, r: 5 },       // over the stream: two bridges in
        { name: 'Cairn', x: 22, z: 17, r: 7 },          // the east village
      ]),
      3: sidesAt([[-38, -36], [38, -36], [0, 37]], [
        { name: 'Chapel', x: 0, z: -36.5, r: 5 },
        { name: 'Toll', x: -18.5, z: -8.5, r: 5 },      // where the west bridge comes down
        { name: 'Forge', x: 21, z: 1, r: 6 },
      ], [[1, 0, 2], [0, 2, 1], [2, 1, 0]]),
      4: sidesAt([[-38, -36], [38, -36], [-38, 36], [38, 36]], [
        { name: 'Chapel', x: 0, z: -36.5, r: 5 },
        { name: 'Toll', x: -18.5, z: -8.5, r: 5 },      // where the west bridge comes down
        { name: 'Forge', x: 21, z: 1, r: 6 },
        { name: 'Green', x: 0, z: 33, r: 5.5 },
      ], [[1, 0, 2, 3], [0, 2, 3, 1], [3, 1, 0, 2], [2, 3, 1, 0]]),
    },
  },
  {
    key: 'dunes', name: 'Dune Fortress', blurb: 'Two brick forts, an oasis shrine on an island (two bridges) and a buried temple',
    card: ['#d9b684', '#bd7f52', '#2f9a9a'], shape: 'square', arena: 52, big: true,
    sky: 0xdcbd93, hemi: [0xffeed6, 0x6b4526, 0.52], sun: [0xffe0b0, 0.78],
    look: { top: 0xbd7f52, side: 0x7a4a2c, trim: 0xf0d08a, ramp: 0xa8744a, chevron: 0x4f2f15, band: 0x8f5c37, deck: 0x8a6238, rail: 0x4a3018 },
    water: [-0.45, 0x2f9a9a], bank: 0x8a6a42, line: [0xfff4e0, 0.5],
    spawns: [[-42, 0], [42, 0], [0, -36], [0, 44], [-30, 32], [36, -40], [30, 32], [-36, -40]],
    land() {
      terrain.rim = (x, z, d) => smooth(c01(d / 3)) * 8 + smooth(c01((d - 3) / 14)) * (noise2(x, z) * 3 + 3);
      both(s => {
        land.deck(s * 36, -11, s * 53, 11, 3.6);
        land.ramp(s * 27, -9, s * 36, -3, s < 0 ? '-x' : '+x', 3.6);
        land.ramp(s * 27, 3, s * 36, 9, s < 0 ? '-x' : '+x', 3.6);
        land.bridge(s * 4.9, -3, s * 13.6, 3, 'x');
        land.ramp(s * 11, 29, s * 18, 36, s < 0 ? '+x' : '-x', 2.4, { ramp: 0xa9946c });
      });
      land.pit(-13, -11, 13, 11, 2.4); land.pit(-10, -14, 10, 14, 2.4);
      land.island(-5.5, -5.5, 5.5, 5.5);
      land.deck(-11, 27, 11, 38, 2.4, { top: 0xb9a57e, side: 0x6e5c3c, band: 0x877252 });
    },
    paint(c, x, z, y, d, n) {
      if (y < -0.1) return paintCol(c, 0x6f6440, n);
      if (d > 0.3) { paintCol(c, 0xc09058, n, 0.16); if (y > 2) c.lerp(_rust, c01((y - 2) / 4)); return c; }
      paintCol(c, 0xc9a168, n, 0.12);
      c.multiplyScalar(1 + Math.sin(x * 0.75 + Math.sin(z * 0.28) * 2.2) * 0.035);    // wind ripples
      if (near(Math.abs(x), z, [[27, -6], [17, 0], [13.5, 0]], 2) || near(Math.abs(x), z, [[27, 6], [20, 32], [18, 32]], 2)) c.multiplyScalar(0.88);
      if (wet(x, z, 1.8)) paintCol(c, 0x8f9a52, n);                                   // green round the water
    },
    build() {
      const brick = std(0xb07a4a), cap = std(0xe0c08c), sand = std(0xb39c72), rock = std(0x96663c);
      both(s => {
        // Parapets and towers on the forts.
        wall(s * 36.6, 0, [[1.6, 1.0], [2.2, 2.2], [1.6, 1.0]], -Math.PI / 2, brick, cap);
        for (const z of [-10, 10]) wall(s * 36.6, z, [[2, 2.2]], -Math.PI / 2, brick, cap);
        for (const z of [-9, 9]) {
          const base = groundHeight(s * 48.5, z);
          cyl(s * 48.5, base + 2.6, z, 1.5, 1.8, 5.2, std(0x8a5a36), 8);
          cyl(s * 48.5, base + 5.4, z, 1.9, 1.9, 0.5, cap, 8);
          addCircle(s * 48.5, z, 1.7, base + 5.2, [], base - 0.5);
        }
        // The market: a roofless house and a low wall on each flank.
        const house = {
          n: [[10, 2.6]], s: [[2.9, 2.6], [4.2, 0], [2.9, 2.0]],
          w: [[3, 2.6], [1.8, 0.95], [4.2, 2.2]], e: [[2.2, 2.6], [4.4, 0], [2.4, 1.8]],
        };
        ruin(s * 26, -34, 10, 9, s < 0 ? house : { n: house.n, s: house.s.slice().reverse(), w: house.e, e: house.w }, brick, 0x9a7048, cap);
        wall(s * 17, -21, [[2.4, 1.0], [2.6, 0], [2.4, 1.0]], -Math.PI / 2, brick, cap);
        for (const [x, z, r, h] of [[18, 6, 2, 2.2], [21, -9, 1.8, 2], [28, 18, 2, 2.2], [34, 30, 2.2, 2.4], [41, -26, 1.9, 2.1],
        [11, 45, 1.8, 2], [30, -46, 2, 2.2], [20, 17, 1.6, 1.8], [44, 40, 2.2, 2.6], [17, -36, 1.6, 1.7]]) makeRock(s * x, z, r, h, rock);
        crate(s * 34, -23, 1.4, 2, 0.2); barrels(s * 19, -30, [[0, 0], [1, 0.3], [0.4, 1.1]]);
        for (let i = 0; i < 3; i++) block(s * (33 + i * 2.4), -18, 2.2, 0.1, 1.8, std([0xc8553d, 0x2f6f9f, 0xd9a03f][i]), 0, 2.3);   // market awnings
        for (let i = 0; i < 3; i++) for (const dz of [-0.8, 0.8]) block(s * (33 + i * 2.4), -18 + dz, 0.12, 2.3, 0.12, std(0x5a4028));
        for (const [x, z] of [[15.5, 8.5], [15.5, -8.5], [8, 17]]) palm(s * x, z);
        for (const [x, z] of [[31, -13], [46, 30], [16, -44], [44, -38], [38, 44], [8, -24]]) cactus(s * x, z, 1.1);
        // The aqueduct along the north edge.
        for (const x of [4, 12, 20]) column(s * x, -44, 5, sand, cap);
        block(s * 8, -44, 9.4, 0.7, 1.3, sand, 0, 5.2);
        block(s * 16, -44, 9.4, 0.7, 1.3, sand, 0, 5.2);
        // Columns on the buried temple.
        column(s * 8.5, 35.5, 3, sand, cap);
        column(s * 3.6, 4.2, 2.4, sand, cap);
      });
      wall(0, -4.6, [[2, 2.2], [1.8, 0.95], [2, 1.6]], 0, sand, cap);                  // the shrine's broken wall
      wall(0, 27.7, [[2.2, 1.0], [2.4, 2.4], [2.2, 0.95], [2.4, 0], [2.2, 0.95], [2.4, 2.4], [2.2, 1.0]], 0, sand, cap);
      block(0, 36, 2.2, 1.2, 2.2, sand); solid(0, 36, 2.2, 2.2, 3.4);
      block(0, 36, 1.3, 2.2, 1.3, sand, 0.5, 1.2);                                     // a broken statue
      const green = std(0x4f7a3a);
      scatter(120, 4, [
        { geo: new THREE.CylinderGeometry(0.3, 0.34, 1, 7), mat: green, shadow: true, at: s => ({ y: s * 1.2, sx: s, sy: s * 2.4, sz: s }) },
        { geo: new THREE.CylinderGeometry(0.2, 0.2, 1, 6), mat: green, at: s => ({ y: s * 1.5, dx: s * 0.5, sx: s, sy: s * 1.1, sz: s }) },
      ], 150);
      scatter(90, 5, [{ geo: new THREE.DodecahedronGeometry(1, 0), mat: std(0x8f5236), at: s => ({ y: 0.3 * s, sx: s * 1.4, sy: s * 0.8, sz: s * 1.2 }) }], 150);
    },
    zones: {
      2: sidesAt([[-42, 0], [42, 0]], [
        { name: 'Drift', x: -26, z: -21, r: 7.5 },
        { name: 'Shrine', x: 0, z: 0, r: 4.5 },          // on the island: two bridges in
        { name: 'Scarp', x: 26, z: -21, r: 7.5 },
      ]),
      3: sidesAt([[-40, 38], [40, 38], [0, -36]], [
        { name: 'Palms', x: -21, z: 0, r: 5.5 },
        { name: 'Temple', x: 0, z: 32.5, r: 5 },         // up on the temple floor
        { name: 'Wells', x: 21, z: 0, r: 5.5 },
      ], [[0, 1, 2], [1, 2, 0], [2, 0, 1]]),
      4: sidesAt([[-38, -40], [38, -40], [-40, 38], [40, 38]], [
        { name: 'Palms', x: -21, z: 0, r: 5.5 },
        { name: 'Temple', x: 0, z: 32.5, r: 5 },
        { name: 'Wells', x: 21, z: 0, r: 5.5 },
        { name: 'Arches', x: 0, z: -36, r: 5.5 },        // under the aqueduct
      ], [[0, 3, 1, 2], [3, 2, 0, 1], [1, 0, 2, 3], [2, 1, 3, 0]]),
    },
  },
  {
    key: 'works', name: 'Harbour Works', blurb: 'A canal cuts the docks in two: one drawbridge, one footbridge, quays and warehouses',
    card: ['#7f8c99', '#1f4a5e', '#c8553d'], shape: 'square', arena: 46, big: true,
    sky: 0x8a96a3, hemi: [0xd8e2ec, 0x3a3e44, 0.68], sun: [0xfff6ea, 0.78],
    look: { top: 0x8a949d, side: 0x4a545d, trim: 0xf5c542, ramp: 0x737b83, chevron: 0xf5c542, band: 0x59636c, deck: 0x8a6a45, rail: 0x45331f },
    water: [-0.7, 0x1f4a5e], bank: 0x5a6068, line: [0xf5c542, 0.8],
    spawns: [[0, -38], [0, 38], [-40, -36], [40, 36], [40, -36], [-40, 36], [-41, -14], [41, 14]],
    land() {
      land.pit(-100, -6, 100, 6, 3);
      land.bridge(-5.5, -6.8, 5.5, 6.8, 'z', { deck: 0x646b72, seam: 0x40464c, rail: 0xd8a13c });
      land.bridge(-33, -6.8, -27.6, 6.8, 'z');
      both(s => {
        land.deck(13, s * 9, 25, s * 19, 2.6);
        land.ramp(25, s * 11, 32, s * 17, '-x', 2.6);
      });
    },
    paint(c, x, z, y, d, n) {
      if (y < -0.1) return paintCol(c, 0x23303a, n);
      paintCol(c, d < 0 ? 0x4c5056 : 0x6f767d, n, 0.14);
      const edge = Math.abs(z) - 6;
      if (edge > 0 && edge < 1.2 && d < 0) paintCol(c, Math.floor((x + 200) / 1.3) % 2 ? 0xd9b23a : 0x23262a, n, 0.06);   // hazard stripes
    },
    build() {
      const brick = std(0x8f5a48), cap = std(0xc9c2b4), steel = std(0x6f747b);
      both(s => {
        wall(19, s * 9.6, [[2.6, 2.2], [2.2, 0.95], [2.4, 0], [2.2, 0.95], [2.6, 2.2]], 0, steel, cap);
        // A warehouse on each bank, with a capture point inside.
        const canal = [[3, 3.2], [2, 0.95], [1.4, 3.2], [4.4, 0], [1.4, 3.2], [2, 0.95], [1.8, 2.4]];
        const back = [[5.8, 3.2], [4.4, 0], [5.8, 3.2]];
        const west = [[11, 3.2]], east = [[3.3, 3.2], [4.4, 0], [3.3, 2]];
        ruin(-20, s * 22, 16, 11, {
          n: s > 0 ? canal : back, s: s < 0 ? canal : back,
          w: west, e: s < 0 ? east : east.slice().reverse(),
        }, brick, 0x6a6e74, cap);
        container(-6, s * 16, -s * Math.PI / 2, 1, 0);
        container(8, s * 24, -s * 0.35, 1, 1);
        container(-36, s * 16, 0, 1, 2);
        container(36, s * 24, Math.PI / 2, 2, 3);
        container(22, s * 30, 0, 1, 4);
        container(-10, s * 33, 0, 1, 5);
        container(38, s * 9.5, Math.PI / 2, 1, 1);
        barrels(3, s * 15, [[0, 0], [1, 0.2]]); barrels(-38, s * 26, [[0, 0], [1.1, 0.3], [0.4, 1]]);
        crate(14, s * 26, 1.4, 2, 0.2); crate(-3, s * 27, 1.3, 1, 0.5); crate(21.6, s * 16.6, 1.2, 1, 0.3);
        sandbags(-24, s * 10.5, 5, 0);
        lamp(-7.5, s * 8.8); lamp(7.5, s * 8.8);
        for (let x = -44; x <= 44; x += 4) {
          if (Math.abs(x) < 7 || (x > -35 && x < -26)) continue;
          cyl(x, 0.22, s * 6.45, 0.18, 0.22, 0.44, std(0x2b2f33), 6);
        }
        crane(36, s * 36);
      });
      // A barge tied up in the canal.
      block(21, 0, 11, 1.4, 4.4, std(0x7a3f30), 0, 2);
      block(24, 0, 3, 1.6, 3, std(0xc9c2b4), 0, 3.4);
      const outside = [0xc8553d, 0x2f6f9f, 0x3f8a5a, 0xd9a03f, 0x7a4f8f, 0x9aa3ab].map(c => new THREE.Color(c));
      scatter(90, 8, [{ geo: new THREE.BoxGeometry(6.1, 2.5, 2.4), mat: std(0xffffff, { roughness: 0.7 }), per: 2, colors: outside, shadow: true, at: (s, j) => ({ y: 1.25 + j * 2.6, sx: 1, sy: 1, sz: 1 }) }], 130);
    },
    zones: {
      2: sidesAt([[0, -38], [0, 38]], [
        { name: 'Wharf', x: -20, z: -22, r: 4.8 },       // inside the north warehouse
        { name: 'Lock', x: 0, z: 0, r: 4.5 },            // on the drawbridge itself
        { name: 'Slip', x: -20, z: 22, r: 4.8 },         // inside the south warehouse
      ]),
      3: sidesAt([[-36, -38], [25, -38], [0, 38]], [
        { name: 'Wharf', x: -20, z: -22, r: 4.8 },
        { name: 'Quay', x: 19, z: -14, r: 4.5 },         // up on the north quay
        { name: 'Slip', x: -20, z: 22, r: 4.8 },
      ], [[0, 2, 1], [1, 0, 2], [2, 0, 1]]),
      4: sidesAt([[-36, -38], [24, -38], [-36, 38], [24, 38]], [
        { name: 'Wharf', x: -20, z: -22, r: 4.8 },
        { name: 'North Quay', x: 19, z: -14, r: 4.5 },
        { name: 'Slip', x: -20, z: 22, r: 4.8 },
        { name: 'South Quay', x: 19, z: 14, r: 4.5 },
      ], [[0, 2, 1, 3], [1, 0, 2, 3], [2, 0, 3, 1], [3, 2, 0, 1]]),
    },
  },
];
const _snow = new THREE.Color(0xc4ced4), _crag = new THREE.Color(0x8b8a80), _rust = new THREE.Color(0x8a5630);
const MIX = { key: 'mix', name: 'Mix', blurb: 'A different arena every round', card: ['#9db2bc', '#c99d6b', '#6a9c52'] };
const mapByKey = k => MAPS.find(m => m.key === k);
// Which arenas can host a given mode: the team modes need room for bases.
function mapsFor(modeKey) {
  return MAPS.filter(map => !MODES[modeKey].needs || map.zones);
}

function applyTheme(m) {
  scene.background.setHex(m.sky);
  scene.fog.color.setHex(m.sky);
  hemi.color.setHex(m.hemi[0]); hemi.groundColor.setHex(m.hemi[1]); hemi.intensity = m.hemi[2];
  sun.color.setHex(m.sun[0]); sun.intensity = m.sun[1];
  // The shadow frustum has to cover the whole arena and the scenery around it:
  // anything sampled outside it comes back looking like a giant shadow.
  const a = m.arena || CFG.arena, s = a + 12;
  Object.assign(sun.shadow.camera, { left: -s, right: s, top: s, bottom: -s, near: 1, far: a * 4 + 160 });
  sun.shadow.camera.updateProjectionMatrix();
  sun.position.set(a * 0.75, a * 1.7 + 40, a * 0.55);
  sun.target.position.set(0, 0, 0);
  sun.target.updateMatrixWorld();
}

// Free-for-all spawns, facing the middle. They are listed in opposite pairs.
function ffaSpawn(slot) {
  const [x, z] = MAP.spawns[slot % MAP.spawns.length];
  return { x, z, h: Math.atan2(-x, -z) };
}
// The bases, capture points and flags for this many sides.
const teamLayout = n => MAP.zones[n || match.teamCount] || MAP.zones[2];
// Team spawn: the places nav.js worked out around the base, facing the fight.
function teamSpawn(team, i) {
  const spots = (NAV.spawns[match.teamCount] || [])[team];
  return spots ? spots[i % spots.length] : fanSpot(teamLayout().bases[team], i);
}

function loadMap(key) {
  const def = mapByKey(key) || MAPS[0];
  if (MAP === def) return;
  mapGroup.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) [].concat(o.material).forEach(m => m.dispose()); });
  while (mapGroup.children.length) mapGroup.remove(mapGroup.children[0]);
  matCache.clear();
  obstacles.length = 0;
  clearTerrain();
  clearTransient();
  MAP = def;
  ARENA = def.arena || CFG.arena;
  srand(keySeed(def.key));
  applyTheme(def);
  def.land();
  buildGround((c, x, z, y, d, n) => def.paint(c, x, z, y, d, n), def.bank);
  buildStructures(def.look);
  if (def.water) buildWater(...def.water);
  buildBoundary(...def.line);
  def.build();
  // Safety net: a loose rock never sits on a spawn, a capture point or a flag.
  const spots = [];
  for (let k = 0; k < def.spawns.length; k++) spots.push(ffaSpawn(k));
  for (const n in def.zones || {}) {
    const lay = def.zones[n];
    for (const b of lay.bases) for (let i = 0; i < FAN.length; i++) spots.push(fanSpot(b, i));
    spots.push(...lay.points, ...lay.flags);
  }
  for (let i = obstacles.length - 1; i >= 0; i--) {
    const o = obstacles[i];
    if (!o.loose || !spots.some(s => Math.hypot(s.x - o.x, s.z - o.z) - o.r < 1.8)) continue;
    o.meshes.forEach(m => mapGroup.remove(m)); obstacles.splice(i, 1);
  }
  indexObstacles();
  bakeMap();
  if (ROLE === 'host') { buildNav(); buildSpots(); }
  buildObjectives();
}
