'use strict';
// Ember Crater: the floor of a volcano that is only dozing. A lake of lava with an island in
// it and three arms that nothing but bridges cross, an observatory whose dome has come down,
// a power station that lives on the steam, hot springs in every colour, terraces of basalt,
// a temple of the fire, and the bones of a dragon curled up round her nest.
{
  const BASALT = 0x55525a, DARK = 0x35333a, ASH = 0x6f6864, SCORIA = 0x86543f, PALE = 0xa1998a, LIME = 0xc4b795, BONE = 0xd6c8a6, RUST = 0x8a5a3c, STEEL = 0x7d868c, IRON = 0x2f3337, ORANGE = 0xd9692c, HOT = 0xff8a3a, FLAME = 0xffc45a, GOLD = 0xd9a83a, BURNT = 0x332d2b, SULPHUR = 0xcdb83e, COPPER = 0x5a8f7c, WHITE = 0xe6e0d2, LAVA = 0xf0672a;
  const stone = { c: 0x948b7c, cap: 0xbab09a }, dome = { c: 0x9c9484, cap: 0xc4b996, thick: 0.6 }, study = { c: 0x8a6a4e, cap: 0xb9a88c, kind: 'brick', beam: 0x5a4030, shutter: 0x3f6a6a }, camp = { c: 0xb9bdb8, cap: ORANGE, kind: 'sheet', thick: 0.45 }, mill = { c: 0x5f8088, cap: 0x3a474c, kind: 'sheet', thick: 0.5 }, plant = { c: 0x9a958c, cap: 0xc4bfb2, kind: 'brick', beam: 0x6a6660, shutter: 0x3f5f6a }, temple = { c: 0x75584e, cap: 0xa88a70 }, charred = { c: 0x453d3a, cap: 0x6a5a50, kind: 'logs' }, rough = { c: BASALT, cap: 0x7d7980 };
  const terrace = { top: 0xa39a8a, side: 0x7a7264, trim: 0xc9963a, ramp: 0x958b7a, chevron: 0xe6dcbc, band: 0x5d5648 }, dock = { top: 0x8a8d8e, side: 0x5a5f64, trim: 0xd9b23a, ramp: 0x7f8486, chevron: 0xf0dca8, band: ORANGE, face: 'steel' }, valves = { top: 0x7f898c, side: 0x48545a, trim: 0xd9b23a, ramp: 0x727c80, chevron: 0xf0dca8, band: 0x3a4449, face: 'steel' }, ledge = { top: 0x67646c, side: 0x48454d, trim: 0x8f8a94, ramp: 0x5c5860, chevron: 0xd9a060, band: 0x38353c, face: 'rock' }, lair = { top: 0x7d6656, side: 0x574238, trim: 0xb58a5a, ramp: 0x6f5848, chevron: 0xe6c88a, band: 0x43322b, face: 'rock' };

  // ---- the lie of the lava ----
  const river = stream([[13, -116, 11], [12, -70, 8.6], [11, -52, 7.8], [8.6, -38, 7.4], [5.4, -26, 7.4], [3, -13, 7.2], [1, -2, 8], [0, 6, 8]], 0.3);
  const basin = lake([[-17, 9], [-11, 1], [1, -2], [13, 2], [18, 11], [15, 21], [6, 27], [-7, 27.6], [-16, 20]], 0.5);
  const heart = lake([[-8, 12.6], [-5, 7.4], [1.6, 6.2], [6.6, 10.4], [6.2, 16.6], [0.6, 19.8], [-5.6, 18]], 0.3);
  const west = stream([[-12, 19.6, 8], [-24, 21, 7.4], [-38, 19.4, 7.4], [-48, 21.8, 6.8], [-54, 23.2, 5.6]], 0.3);
  const south = stream([[12, 17, 8], [21, 23.4, 7.4], [28.6, 30.6, 7.2], [32.6, 40, 7.2], [34.6, 52, 8], [36, 72, 9], [38, 116, 11]], 0.3);
  const flow = either(river, basin, west, south), lava = without(flow, heart);
  const POOLS = [[-12.6, -30.6, 4.6], [-17.8, -43.6, 2.9], [-2.6, -46, 2.4], [-22.6, -30.4, 1.7], [-3.4, -21.6, 1.5]], TOWER = { x: 55, z: -15.6, r: 8 };
  const springs = (x, z) => Math.hypot((x + 11) / 15, (z + 34) / 17) < 1 + noise2(x * 0.6, z * 0.6) * 0.3, works = (x, z) => x > 15 && z < -7 && x + z * 0.25 > 14, burnt = (x, z) => x > 30 && z > -5 && z < 24, columns = (x, z) => x < 6 && z > 23, moss = (x, z) => x < -28 && z > -31 && z < 14;
  const ways = [
    [[-66, 9], [-54, 11.4], [-42, 11], [-31, 11.4], [-20, 5], [-13, -4], [-6, -12.4], [3, -13], [12, -12.8], [20, -8], [30, -7.4], [41, -4.6], [47, 6], [55, 17], [62, 22]], [[-49, -25], [-48, -17], [-53, -12], [-54.4, -4], [-57, 6]], [[-46, -15], [-30, -14], [-20, -16], [-14, -13], [-6, -12.4]],
    [[-22, -43], [-12, -39], [2, -38], [14, -38], [25, -33], [40, -33], [47, -36], [47.6, -42], [63, -42]], [[-39, 11], [-39, 25], [-47, 31], [-55, 37], [-61, 42]], [[-39, 25], [-26, 31], [-16, 27.6], [-4, 31], [0, 33]], [[0, 27], [0, 33], [4, 37], [2, 46]], [[4, 32.6], [16, 32], [26, 33], [28, 36.4], [38, 36.4], [42, 40], [47, 44]],
    [[62, 22], [60, 30]], [[38, 36.4], [37, 26], [36, 17], [40, 6], [44, -4]], [[20, 12.4], [24, 4], [24, -7]], [[28, -11], [28, -8]], [[43, -23], [45, -10], [44, -4]], [[-63, -44], [-63, -30], [-55, -24], [-49, -24]], [[-58, 8], [-62, 20], [-62, 32], [-61, 42]],
  ];
  const trodden = (x, z) => ways.some(p => near(x, z, p, 3.4));

  // ---- painted ----
  // Basalt from above: six-sided flagstones wherever `ok` says, more broken towards its edge.
  function hexes(A, x0, z0, x1, z1, ok, r = 1.05, colors = [0x5c5961, 0x66636b, 0x514e56, 0x706c74]) {
    const w = r * Math.sqrt(3);
    for (let j = 0, z = z0; z < z1; z += r * 1.5, j++) for (let x = x0 + (j & 1) * w / 2; x < x1; x += w) if (ok(x, z)) { const s = []; for (let i = 0; i < 6; i++) s.push([x + Math.sin(i * TAU / 6) * r * 0.93, z + Math.cos(i * TAU / 6) * r * 0.93]); A.shape(s, 0x2b292e, 0.7); A.shape(s.map(([a, b]) => [x + (a - x) * 0.94, z + (b - z) * 0.94]), shade(A.pick(colors), A.rnd(0.9, 1.12)), A.rnd(0.75, 1)); }
  }
  // A hot spring: deep blue in the middle, then every colour that lives in hot water. Flat
  // enough to drive through.
  function spring(A, x, z, r) {
    for (let i = 0; i < r * 7; i++) { const a = i / (r * 7) * TAU + A.rnd(-0.1, 0.1), k = A.rnd(1.35, 1.9); A.line([[x + Math.sin(a) * r, z + Math.cos(a) * r], [x + Math.sin(a + 0.08) * r * k, z + Math.cos(a + 0.08) * r * k]], A.rnd(0.12, 0.34), A.pick([0xb5642f, 0xc98238, 0x9a5230]), { alpha: 0.5, cap: 'round' }); }
    for (const [k, c, a] of [[1.42, 0xb06a38, 0.7], [1.26, 0xd1893a, 0.9], [1.12, 0xd6bb4c, 0.9], [0.98, 0x8db868, 0.95], [0.86, 0x46a69a, 1], [0.64, 0x2f84ac, 1], [0.36, 0x215f94, 0.9]]) A.blob(x, z, r * k, c, a, { rough: 0.05 });
    A.blob(x + r * 0.25, z - r * 0.3, r * 0.22, 0xffffff, 0.22);
  }

  // ---- stone and steam ----
  function vent(x, z, r = 1.3, h = 1.5, c = LIME, hot = false) {
    const P = piece(x, z, x + z);
    P.tube(0, 0, r * 0.44, r, h, c, 0, 9); P.tube(0, 0, r * 0.7, r * 1.28, h * 0.38, shade(c, 0.86), 0, 9); P.tube(0, 0, r * 0.5, r * 0.5, 0.12, hot ? 0x6a4a3a : SULPHUR, h - 0.06, 9, false); P.tube(0, 0, r * 0.32, r * 0.32, 0.05, hot ? glow(HOT) : 0x25424a, h + 0.05, 8, false);
    onFloor(A => { A.blobs(6, r * 0.7, r * 1.5, hot ? [0x4a4043, 0x5a4a46] : [LIME, 0xd6bf72, 0xb8a878], 0.4, null, { at: [x, z, r * 1.3] }); if (hot) A.stain(x, z, r * 3.4, HOT, 0.3); });
    P.post(0, 0, r * 1.02, h);
  }
  // Lava under the crust: cracks that glow, and the light they throw.
  const seam = (x, z, len) => onFloor(A => { A.stain(x, z, len * 0.8, HOT, 0.2); A.crack(x, z, len, 0x1c1412, 0.9); for (let k = 0; k < 2; k++) { let a = k * 2.6 + x, px = x, pz = z; const p = [[x, z]]; for (let i = 0; i < 5; i++) { a += A.rnd(-0.8, 0.8); px += Math.cos(a) * len / 6; pz += Math.sin(a) * len / 6; p.push([px, pz]); } A.line(p, 0.42, 0x2a1a15, { alpha: 0.8 }); A.line(p, 0.24, 0xff6a24, { alpha: 0.95 }); A.line(p, 0.09, 0xffd98a, { alpha: 0.9 }); } });
  function glass(x, z, k = 1) { shards(x, z, k, 0x2a2733); const P = piece(x, z, x); for (const [u, v, h] of [[0.9, 0.5, 0.7], [-0.9, 0.2, 0.55], [0.2, -0.95, 0.6]]) { const m = P.tube(u * k, v * k, 0.05, 0.2 * k, h * k, glow(HOT), 0, 5, false); m.rotation.set(0.2, 0, u * -0.4); } onFloor(A => A.stain(x, z, 3 * k, HOT, 0.26)); }
  function snag(x, z, k = 1) { deadTree(x, z, k, BURNT); onFloor(A => { A.stain(x, z, 2.2 * k, 0x000000, 0.5); A.stain(x, z, 1.1 * k, HOT, 0.4); }); }
  function log(x, z, rot, len = 4.6, r = 0.46) { const P = piece(x, z, rot); P.roll(0, 0, r, len, BURNT, r, false, 8); for (const u of [-len * 0.3, len * 0.12]) P.roll(u, 0, r * 1.02, 0.22, glow(0xe0561c), r, false, 8); for (const s of [-1, 1]) P.roll(s * (len / 2 + 0.01), 0, r * 0.7, 0.05, 0x6a4a36, r, false, 8); P.slab(len * 0.2, 0.3, 1.1, 0.16, 0.16, BURNT, r * 2.1, 0.8, 0, 0.7); P.solid(0, 0, len, r * 1.9, r * 2); onFloor(A => A.stain(x, z, len * 0.7, 0x000000, 0.4)); }
  // A bowl of fire on a foot.
  function brazier(x, z, h = 1.5, c = 0x6a5048) { const P = piece(x, z, 0.4); P.box(0, 0, 1.1, 0.24, 1.1, shade(c, 0.8)); P.tube(0, 0, 0.26, 0.42, h - 0.4, c, 0.24, 7); P.tube(0, 0, 0.72, 0.34, 0.5, shade(c, 1.15), h - 0.3, 8); P.tube(0, 0, 0.6, 0.6, 0.05, glow(0xe0561c), h + 0.17, 8, false); P.tube(0, 0, 0, 0.42, 1.1, glow(HOT), h + 0.2, 6, false); P.tube(0.14, 0.1, 0, 0.24, 0.8, glow(FLAME), h + 0.24, 5, false); onFloor(A => A.stain(x, z, 5.4, 0xffa04a, 0.34)); P.post(0, 0, 0.62, h + 0.4); }
  // One of the old faces that look at the fire.
  function idol(x, z, rot, h = 3.1) {
    const P = piece(x, z, rot), c = 0x6f635c, d = shade(c, 0.74), sq = (w, a, b) => [[-w / 2, -a], [w / 2, -a], [w / 2, b], [-w / 2, b]];
    P.box(0, 0, 2, 0.34, 1.8, d); loft(P, [[0.3, sq(1.5, 0.6, 0.55)], [h * 0.45, sq(1.42, 0.66, 0.5)], [h * 0.8, sq(1.5, 0.6, 0.62)], [h, sq(1.2, 0.5, 0.4)]], c); P.box(0, 0.62, 1.5, 0.3, 0.34, d, h * 0.72); P.slab(0, 0.66, 0.34, h * 0.32, 0.36, shade(c, 1.12), h * 0.56, 0, -0.14); P.box(0, 0.58, 0.8, 0.16, 0.16, d, h * 0.3); for (const s of [-1, 1]) { P.box(s * 0.38, 0.6, 0.3, 0.17, 0.12, glow(HOT), h * 0.63, 0, false); P.box(s * 0.76, 0, 0.18, h * 0.42, 0.4, d, h * 0.42); }
    P.solid(0, 0, 1.7, 1.5, h);
  }
  // Pieces of a shell: from angle to angle, up through [height, how far out].
  const plate = (P, a0, a1, levels, thick, mat) => { const p = (a, r) => [Math.sin(a) * r, Math.cos(a) * r]; return loft(P, levels.map(([y, r]) => [y, [p(a1, r), p(a0, r), p(a0, r - thick), p(a1, r - thick)]]), mat); };

  // ---- the observatory ----
  function rotunda(x, z, r) {
    const P = piece(x, z), n = 14, step = TAU / n, tall = [0, 2.5, 0.95, 0, 0, 2.7, 3, 3, 3, 3, 3, 0.95, 2.6, 0], up = (a, t) => { const [u, v] = P.at(Math.sin(a) * r * Math.cos(t), Math.cos(a) * r * Math.cos(t)); return [u, P.base + 3 + r * 0.95 * Math.sin(t), v]; };
    tall.forEach((h, i) => { const a = (i + 0.5) * step; wall(x + Math.sin(a) * r, z + Math.cos(a) * r, [[2 * r * Math.sin(step / 2) + 0.4, h]], a, dome, 1); });
    for (const [i, to] of [[5, 0.7], [6, 1.3], [7, 1.5], [8, 1.5], [9, 1.5], [10, 1.2], [11, 0.6]]) for (let t = 0; t < to - 0.05; t += 0.3) bar(up(i * step, t), up(i * step, Math.min(to, t + 0.3)), 0.24, 0x3a4a4a);
    for (const [i, t0, t1] of [[5, 0, 0.3], [6, 0, 0.9], [7, 0, 1.2], [8, 0.3, 1.2], [9, 0, 0.6], [9, 0.9, 1.2], [10, 0, 0.6]]) { const lv = []; for (let t = t0; t < t1 + 0.01; t += 0.3) lv.push([3 + r * 0.95 * Math.sin(t), r * Math.cos(t) + 0.08]); plate(P, i * step + 0.02, (i + 1) * step - 0.02, lv, 0.1, shade(COPPER, mrand(0.82, 1.12))); }
    onFloor(A => {                                                                      // the sky, on its floor
      A.dot(x, z, r - 0.2, 0x2a3b58); A.ring(x, z, r - 0.5, 0.3, GOLD); A.ring(x, z, r - 1.5, 0.1, GOLD, 0.8); A.ring(x, z, r - 3, 0.1, GOLD, 0.7);
      for (let i = 0; i < 24; i++) { const a = i * TAU / 24; A.line([[x + Math.sin(a) * (r - 1.5), z + Math.cos(a) * (r - 1.5)], [x + Math.sin(a) * (r - (i % 2 ? 1 : 0.65)), z + Math.cos(a) * (r - (i % 2 ? 1 : 0.65))]], 0.1, GOLD, { alpha: 0.9 }); }
      for (let i = 0; i < 90; i++) { const a = A.rnd(0, TAU), q = Math.sqrt(A.rnd()) * (r - 1.7); A.dot(x + Math.sin(a) * q, z + Math.cos(a) * q, A.rnd(0.03, 0.08), WHITE, 0.8); }
      for (const s of [[[-3.6, 2], [-2.6, 2.7], [-1.8, 2.1], [-0.6, 2.8], [-0.2, 3.9], [1, 3.7], [0.8, 2.5]], [[1.8, -3.6], [2.7, -2.6], [3.8, -2.4], [3.4, -1], [2.4, -1.4], [2.7, -2.6]], [[-3.9, -1.4], [-3, -2.4], [-2, -2.2], [-1.6, -3.6], [-0.4, -4]]]) { A.line(s.map(([a, b]) => [x + a, z + b]), 0.06, 0x9fc0e0, { round: false, alpha: 0.8 }); for (const [a, b] of s) A.dot(x + a, z + b, 0.13, FLAME); }
    });
  }
  function telescope(x, z, rot, tilt = 0.8) {
    const P = piece(x, z, rot), y = 3.3, tube = (r0, r1, len, mat, along, sides = 12) => { const m = P.tube(0, 0, r1, r0, len, mat, 0, sides), [a, b] = P.at(0, along * Math.sin(tilt)); m.rotation.set(tilt, rot, 0, 'YXZ'); m.position.set(a, P.base + y + along * Math.cos(tilt), b); };
    P.tube(0, 0, 0.85, 1.2, 1.4, 0x857c6c, 0, 10); P.tube(0, 0, 1.05, 1.05, 0.2, GOLD, 1.4, 12); for (const s of [-1, 1]) { P.box(s * 1, 0, 0.3, 2.1, 0.8, IRON, 1.6); P.roll(s * 1.22, 0, 0.36, 0.16, GOLD, y, false, 10); }
    tube(0.66, 0.74, 6, WHITE, 1.4); tube(0.86, 0.86, 0.5, GOLD, 4.3); tube(0.76, 0.76, 0.24, GOLD, 1.8); tube(0.76, 0.76, 0.24, GOLD, -0.6); tube(0.3, 0.5, 1, IRON, -2); tube(0.72, 0.72, 0.06, glow(0x9fd0ff), 4.6); tube(0.16, 0.16, 0.8, GOLD, -2.8, 7); P.post(0, 0, 1.2, 4.4);
  }
  // The planets on brass arms.
  function orrery(x, z) { const P = piece(x, z), y = P.base; P.tube(0, 0, 0.5, 0.7, 0.9, 0x5a4030, 0, 8); P.tube(0, 0, 0.06, 0.06, 1.2, GOLD, 0.9, 6); P.ball(0, 0, 0.36, glow(FLAME), 2.1, 1, 1); for (const [a, r, s, c, h] of [[0.5, 0.75, 0.12, 0xb8a890, 1.6], [2.2, 1.05, 0.17, 0x4a86b8, 1.85], [3.7, 1.35, 0.15, 0xb8553a, 1.45], [5.3, 1.6, 0.3, 0xc9a070, 2.1]]) { const [u, v] = P.at(Math.sin(a) * r, Math.cos(a) * r); bar([x, y + h, z], [u, y + h, v], 0.05, GOLD, 0.05, false); addMesh(lumpGeo[0], std(c), u, y + h, v).scale.setScalar(s); if (s === 0.3) P.tube(Math.sin(a) * r, Math.cos(a) * r, 0.5, 0.5, 0.03, 0xe0c890, h, 12, false); } P.post(0, 0, 1.1, 2.3); }
  function globe(x, z) { const P = piece(x, z, 0.5); P.tube(0, 0, 0.12, 0.5, 0.6, 0x5a4030, 0, 7); P.ball(0, 0, 0.62, 0x3f7f9a, 1.24, 1, 1); for (const [u, v, h] of [[0.3, 0.36, 1.4], [-0.34, 0.3, 1.1], [0.2, -0.42, 1.35], [-0.2, 0.46, 1.6]]) P.ball(u, v, 0.26, 0x7a9a5a, h, 0.8); P.tube(0, 0, 0.72, 0.72, 0.06, GOLD, 1.2, 14, false); P.post(0, 0, 0.66, 1.8); }

  // ---- the camp ----
  function bubble(x, z, r, c, rot = 0) { const P = piece(x, z, rot); P.ball(0, 0, r, c, 0, 1, 1); P.tube(0, 0, r * 1.02, r * 1.04, 0.24, shade(c, 0.6), 0, 14); P.box(0, r * 0.86, 1.2, 1.5, 0.7, shade(c, 0.72)); P.box(0, r * 0.86 + 0.36, 0.86, 1.24, 0.04, 0x23262a, 0, 0, false); P.box(0, r * 0.86, 1.34, 0.12, 0.84, WHITE, 1.5); for (const s of [-1, 1]) P.ball(s * r * 0.72, r * 0.5, 0.26, glow(0xffe2a0), r * 0.42, 1, 0); onFloor(A => A.dot(x, z, r + 0.5, 0x3a3634, 0.45)); P.post(0, 0, r, r * 0.95); P.solid(0, r * 0.86, 1.3, 0.8, 1.6); }
  function chopper(x, z, rot, c = ORANGE) {
    const P = piece(x, z, rot), at = (u, y, v) => { const [a, b] = P.at(u, v); return [a, P.base + y, b]; };
    loft(P, [[0.6, [[-1.4, -0.7], [1.6, -0.7], [1.9, 0], [1.6, 0.7], [-1.4, 0.7], [-1.7, 0]]], [1.3, [[-1.7, -0.95], [1.9, -0.9], [2.5, 0], [1.9, 0.9], [-1.7, 0.95], [-2.2, 0]]], [2.1, [[-1.7, -0.85], [1.2, -0.8], [1.6, 0], [1.2, 0.8], [-1.7, 0.85], [-2.3, 0]]], [2.5, [[-1.3, -0.5], [0.4, -0.5], [0.6, 0], [0.4, 0.5], [-1.3, 0.5], [-1.6, 0]]]], c);
    for (const s of [-1, 1]) { P.box(1.25, s * 0.86, 0.95, 0.66, 0.08, 0x23323c, 1.3, s * 0.06, false); P.box(-0.2, s * 0.92, 1.1, 0.9, 0.06, WHITE, 1, 0, false); P.box(-0.1, s * 0.95, 0.5, 0.12, 0.05, c, 1.4, 0, false); bar(at(-1.6, 0.12, s * 1.15), at(1.9, 0.12, s * 1.15), 0.12, IRON); for (const u of [-1, 1]) bar(at(u, 0.12, s * 1.15), at(u, 0.8, s * 0.6), 0.09, IRON); } P.slab(2, 0, 0.9, 0.7, 1.3, 0x2f4350, 1.68, -0.7); P.box(0, 0, 3.9, 0.16, 1.92, WHITE, 1.02);
    bar(at(-1.9, 1.7, 0), at(-6.2, 1.75, 0), 0.4, c, 0.5); P.slab(-6.2, 0, 0.9, 1.7, 0.12, c, 2.4, -0.3); P.slab(-5.7, 0, 0.7, 0.9, 0.1, c, 1.1, 0.5); P.box(-5.6, 0, 0.5, 0.08, 1.9, WHITE, 2.1); for (const a of [0.4, 1.97]) { const m = P.box(-6.3, 0.2, 1.6, 0.13, 0.05, IRON, 2.6); m.rotation.set(0, rot, a, 'YXZ'); } P.tube(0, 0, 0.12, 0.16, 0.5, IRON, 2.5, 7); for (const a of [0.5, 2.07]) P.box(0, 0, 9, 0.06, 0.32, IRON, 3, a); P.ball(0, 0, 0.24, IRON, 3.04);
    P.solid(0.1, 0, 4.4, 2, 2.4); P.solid(-4.3, 0, 4, 0.7, 2.6);
  }
  function rover(x, z, rot) {
    const P = piece(x, z, rot), y = P.base; for (const u of [-1.15, 0, 1.15]) for (const v of [-0.85, 0.85]) { P.roll(u, v, 0.36, 0.34, 0x26282b, 0.36, true, 9); P.roll(u, v, 0.17, 0.37, STEEL, 0.36, true, 6); }
    for (const v of [-0.66, 0.66]) P.box(0, v, 2.6, 0.12, 0.1, STEEL, 0.5); P.box(0, 0, 2.3, 0.5, 1.2, WHITE, 0.66); P.box(-0.3, 0, 1.9, 0.06, 1.7, 0x26406a, 1.24); for (const u of [-0.95, -0.3, 0.35]) P.box(u, 0, 0.05, 0.08, 1.72, STEEL, 1.24, 0, false); P.box(0.95, 0.3, 0.09, 0.9, 0.09, STEEL, 1.16); P.box(0.98, 0.3, 0.3, 0.26, 0.5, WHITE, 2); P.box(1.14, 0.3, 0.03, 0.14, 0.36, 0x14181c, 2.06, 0, false); const [a, b] = P.at(1.1, -0.3), [c, d] = P.at(2, -0.4); bar([a, y + 0.9, b], [c, y + 1.2, d], 0.1, ORANGE); bar([c, y + 1.2, d], [P.at(2.3, -0.4)[0], y + 0.5, P.at(2.3, -0.4)[1]], 0.1, ORANGE); const m = P.tube(-1, 0, 0.42, 0.1, 0.2, WHITE, 1.5, 9); m.rotation.set(0.5, 0, 0.4); P.solid(0.1, 0, 2.9, 2, 1.6);
  }
  // The rope railway: from the station over everybody's heads to the far rim.
  const ROPE = [[-67.4, -15.6, 6.4], [-27.4, 3.6, 12.6], [23.4, -3.4, 13.6], [66.4, -24.6, 17], [138, -58, 46]];
  function ropeway() {
    for (let i = 1; i < 4; i++) { const [x, z, h] = ROPE[i], P = piece(x, z, 0.36); P.box(0, 0, 1.7, 0.6, 1.7, 0x7a7670); P.tube(0, 0, 0.26, 0.5, h - 0.3, 0x8d9498, 0.6, 8); P.box(0, 0, 0.5, 0.3, 4.2, ORANGE, h - 0.4); for (const v of [-1.7, 1.7]) for (const u of [-0.5, 0.5]) P.roll(u, v, 0.26, 0.16, IRON, h, true, 8); P.post(0, 0, 0.9, h); }
    for (let i = 1; i < ROPE.length; i++) {
      const [ax, az, ay] = ROPE[i - 1], [bx, bz, by] = ROPE[i], L = Math.hypot(bx - ax, bz - az), nx = -(bz - az) / L * 1.7, nz = (bx - ax) / L * 1.7, sag = L * 0.03, at = (t, s) => [lerp(ax, bx, t) + nx * s, lerp(ay, by, t) + 0.3 - sag * 4 * t * (1 - t), lerp(az, bz, t) + nz * s];
      for (const s of [-1, 1]) for (let k = 0; k < 5; k++) bar(at(k / 5, s), at((k + 1) / 5, s), 0.07, 0x26282b, 0.07, false);
      for (const [t, s, c] of [[[0.3, 1, ORANGE], [0.76, -1, 0x3f8f9f]], [[0.24, -1, GOLD], [0.56, 1, ORANGE]], [[0.42, 1, 0x3f8f9f], [0.82, -1, GOLD]], [[0.3, -1, ORANGE]]][i - 1]) gondola(...at(t, s), Math.atan2(-(bz - az), bx - ax), c);
    }
  }
  function gondola(x, y, z, rot, c) { const P = piece(x, z, rot, y - 3.1); P.box(0, 0, 0.12, 1.3, 0.12, IRON, 1.9); P.box(0, 0, 0.6, 0.16, 0.3, IRON, 3); P.box(0, 0, 2, 0.6, 1.5, c); P.box(0, 0, 1.86, 0.85, 1.36, 0x2a3a44, 0.6); for (const u of [-0.94, 0, 0.94]) for (const v of [-0.7, 0.7]) P.box(u, v, 0.12, 0.85, 0.1, c, 0.6, 0, false); P.box(0, 0, 2.1, 0.34, 1.6, c, 1.45); P.box(0, 0, 1.7, 0.12, 1.2, WHITE, 1.79); return P; }

  // ---- the power station ----
  // What is left of a cooling tower: a ring of slanting legs with the broken shell on them.
  function cooler({ x, z, r }) {
    const P = piece(x, z), n = 20, step = TAU / n, top = [3.6, 3.5, 4.3, 5.6, 6.8, 7.6, 8.6, 9.4, 10.2, 10.6, 10, 10.4, 9.2, 8, 6.6, 5.6, 5, 4, 0, 3.4], out = y => r * (1 - 0.036 * (y - 2.5) + 0.0014 * (y - 2.5) ** 2), pt = (a, q, y) => [x + Math.sin(a) * q, P.base + y, z + Math.cos(a) * q];
    top.forEach((h, i) => {
      const a = i * step, b = a + step, m = a + step / 2; if (!h) return;
      const lv = [2.5]; for (let y = 4.4; y < h - 0.5; y += 1.9) lv.push(y); lv.push(h); plate(P, a, b, lv.map(y => [y, out(y)]), 0.34, shade(0xa39d92, mrand(0.9, 1.08)));
      if (h > 6.4) plate(P, a, b, [[5.4, out(5.4) + 0.05], [6.3, out(6.3) + 0.05]], 0.1, i % 2 ? 0xb8452f : 0xb04a34); const Q = piece(x + Math.sin(m) * r * 0.97, z + Math.cos(m) * r * 0.97, m); Q.box(0, 0, 2 * r * Math.sin(step / 2) + 0.2, 0.46, 0.62, 0x7f7a70, 2.2); Q.solid(0, 0, 2 * r * Math.sin(step / 2), 0.5, h - 2.6, 2.6);
    });
    for (let i = 0; i < n; i += 2) { const a = i * step + step, foot = pt(a, r * 1.05, 0); for (const s of [-1, 1]) if (top[(i + (s > 0 ? 1 : 0)) % n]) bar(foot, pt(a + s * step, r * 0.98, 2.4), 0.36, 0x8d887d); const Q = piece(foot[0], foot[2], a); Q.box(0, 0, 0.9, 0.4, 0.9, 0x6f6b63); Q.post(0, 0, 0.5, 2.4); }
    onFloor(A => { A.dot(x, z, r + 1.1, 0x827d74); A.ring(x, z, r + 0.9, 0.3, 0x5f5b54); A.dot(x, z, r - 0.9, 0x5a6d72); A.blobs(16, 0.8, 2, [0x6f8a90, 0x4f6268], 0.5, (a, b) => Math.hypot(a - x, b - z) < r - 2, { at: [x, z, r - 2] }); A.ring(x, z, r - 1, 0.26, 0x4a4640, 0.8); A.ring(x, z, r - 3.4, 0.14, 0x9fb4b8, 0.4); A.ring(x, z, r - 5.4, 0.14, 0x9fb4b8, 0.4); A.specks(260, 0.12, 0.5, [0x8d887d, 0x6f6b63, 0xa39d92], 0.8, null, [x - 5, z - 5, x + 5, z + 5]); });
  }
  function turbine(x, z, rot, c = 0x4f8590) {
    const P = piece(x, z, rot); P.box(0, 0, 6.2, 0.5, 2, 0x5a5f64); for (const [u, q, len, k] of [[-2.3, 0.62, 0.9, 1.1], [-1.4, 0.86, 0.9, 0.95], [-0.4, 1.1, 1.1, 1.05], [0.6, 0.8, 0.9, 0.9]]) { P.roll(u, 0, q, len, shade(c, k), 1.45, false, 12); P.roll(u + len / 2, 0, q + 0.07, 0.12, shade(c, 0.6), 1.45, false, 12); }
    P.roll(1.25, 0, 0.3, 0.6, STEEL, 1.45); P.box(2.15, 0, 1.6, 1.6, 1.7, 0xc9963a, 0.5); for (let u = 1.5; u < 2.9; u += 0.32) P.box(u, 0, 0.1, 1.5, 1.8, shade(0xc9963a, 0.78), 0.56, 0, false); P.box(2.15, 0, 1.2, 0.3, 1.1, shade(0xc9963a, 1.15), 2.1); P.tube(-0.4, 0, 0.36, 0.36, 1.2, STEEL, 2.4, 8); P.roll(-0.4, -0.6, 0.36, 1.3, STEEL, 3.5, true, 8); P.box(-2.3, 0.9, 0.5, 0.7, 0.3, 0x2f3a40, 0.5); P.box(-2.3, 1.06, 0.36, 0.2, 0.03, glow(0x8af0a0), 0.9, 0, false); P.solid(0, 0, 6.2, 2.2, 2.5);
  }
  function transformer(x, z, rot) { const P = piece(x, z, rot), c = 0x6f807a; P.box(0, 0, 2.5, 0.3, 1.9, 0x6a6660); P.box(0, 0, 2.1, 1.6, 1.3, c, 0.3); for (let u = -0.9; u < 1; u += 0.3) P.box(u, 0, 0.1, 1.3, 1.86, shade(c, 0.8), 0.42, 0, false); for (const u of [-0.7, 0, 0.7]) { P.tube(u, 0, 0.09, 0.2, 0.9, 0x8a4a34, 1.9, 6); P.ball(u, 0, 0.13, STEEL, 2.86); } P.roll(0, -0.7, 0.3, 1.9, shade(c, 1.1), 2.15); P.box(0.2, 0.94, 0.5, 0.42, 0.03, 0xd9b23a, 1, 0, false); P.solid(0, 0, 2.5, 1.9, 2.4); }
  // Where they have drilled down to the steam.
  function wellhead(x, z, rot = 0, puff = true) { const P = piece(x, z, rot), c = 0xb8432f; P.box(0, 0, 1.9, 0.3, 1.9, 0x7f7a70); P.tube(0, 0, 0.34, 0.4, 1.7, c, 0.3, 8); for (const y of [0.7, 1.2, 1.9]) P.tube(0, 0, 0.52, 0.52, 0.12, shade(c, 0.7), y, 8); P.roll(0, 0, 0.22, 1.9, c, 1.5, false, 7); for (const s of [-1, 1]) { P.roll(s * 1, 0, 0.36, 0.1, STEEL, 1.5, false, 8); P.roll(s * 0.55, 0.42, 0.34, 0.07, 0xd9b23a, 1.5, true, 9); } P.tube(0, 0, 0.44, 0.44, 0.08, 0xd9b23a, 2.3, 9); P.tube(0, 0, 0.07, 0.07, 0.4, STEEL, 2, 5); onFloor(A => { A.area(x - 1.5, z - 1.5, x + 1.5, z + 1.5, 0x8d887d, 0.8); A.stain(x, z, 2.6, 0x4a3a2c, 0.35); }); P.solid(0, 0, 2, 1.6, 2.3); if (puff) steam(x, z, P.base + 2.6, 0.55); }

  // ---- what the dragon left ----
  // Two ribs that meet in a joint of the backbone, over a way `w` wide. `broken`: the
  // side that has lost its foot, which leaves a gap to drive through.
  function ribs(x, z, rot, w, h, lean = 0.5, broken = 0) {
    const P = piece(x, z, rot), at = (u, y, v) => { const [a, b] = P.at(u, v); return [a, P.base + y, b]; };
    for (const s of [-1, 1]) { const q = [[0, 0, w / 2, 0.4], [lean * 0.2, h * 0.36, w / 2 + 0.36, 0.46], [lean * 0.55, h * 0.7, w / 2 - 0.2, 0.44], [lean * 0.85, h * 0.94, w * 0.24, 0.4], [lean, h, 0.2, 0.36]], from = broken === s ? 2 : 0; for (let i = from; i < 4; i++) bar(at(...q[i]), at(...q[i + 1]), q[i][3], shade(BONE, 0.94 + i * 0.02), q[i][3] * 1.1); if (!from) P.post(0, s * w / 2, 0.42, h * 0.7); }
    joint(P, lean, h - 0.1, 0.9);
  }
  function joint(P, u, y, k) { P.box(u, 0, 1.2 * k, 0.62 * k, 0.74 * k, BONE, y); P.box(u, 0, 0.5 * k, 0.5 * k, 1.5 * k, shade(BONE, 0.86), y + 0.08 * k); P.slab(u - 0.25 * k, 0, 0.42 * k, 1.5 * k, 0.24 * k, shade(BONE, 1.05), y + 1.1 * k, 0.42); }
  function tail(pts) { const line = curve(pts, false, 1.75); line.forEach(([x, z], i) => { const [ax, az] = line[Math.max(0, i - 1)], [bx, bz] = line[Math.min(line.length - 1, i + 1)], k = lerp(1, 0.62, i / line.length), P = piece(x, z, Math.atan2(-(bz - az), bx - ax)); joint(P, 0, 0, k); P.solid(0, 0, 1.7, 1 * k, 0.72 * k + 0.2); }); }
  // Her head, nose along u, with the last of the fire behind the eyes.
  function dragonHead(x, z, rot, k = 1, lift = 0) {
    const P = piece(x, z, rot), c = BONE, d = shade(c, 0.76), K = l => l.map(([y, q]) => [lift + y * k, q.map(([u, v]) => [u * k, v * k])]), at = (u, y, v) => { const [a, b] = P.at(u * k, v * k); return [a, P.base + lift + y * k, b]; };
    loft(P, K([[0, [[-1.2, -0.9], [1, -0.72], [3, -0.42], [3, 0.42], [1, 0.72], [-1.2, 0.9]]], [0.5, [[-1.4, -1], [1, -0.8], [3.2, -0.5], [3.2, 0.5], [1, 0.8], [-1.4, 1]]]]), d); loft(P, K([[1, [[-1.7, -1.1], [0.5, -1], [3.3, -0.6], [3.3, 0.6], [0.5, 1], [-1.7, 1.1]]], [1.7, [[-1.9, -1.25], [0.4, -1.15], [3.5, -0.62], [3.5, 0.62], [0.4, 1.15], [-1.9, 1.25]]], [2.3, [[-1.7, -0.95], [0.2, -0.86], [2.6, -0.4], [2.6, 0.4], [0.2, 0.86], [-1.7, 0.95]]], [2.6, [[-1.3, -0.5], [0, -0.45], [0.9, -0.2], [0.9, 0.2], [0, 0.45], [-1.3, 0.5]]]]), c);
    P.box(-1.2 * k, 0, 0.9 * k, 0.6 * k, 1.5 * k, d, lift + 0.45 * k); for (const s of [-1, 1]) { P.ball(0.2 * k, s * 0.98 * k, 0.4 * k, 0x1d1512, lift + 1.78 * k); P.ball(0.3 * k, s * 1.14 * k, 0.24 * k, glow(0xff6a24), lift + 1.78 * k); P.slab(0.2 * k, s * 1.02 * k, 1.3 * k, 0.24 * k, 0.4 * k, shade(c, 1.08), lift + 2.22 * k, -0.24); P.box(3.1 * k, s * 0.34 * k, 0.4 * k, 0.24 * k, 0.24 * k, 0x1d1512, lift + 1.62 * k, 0, false); bar(at(-1.5, 2.1, s * 0.8), at(-2.7, 2.8, s * 1.5), 0.46 * k, d); bar(at(-2.7, 2.8, s * 1.5), at(-3.9, 2.7, s * 1.7), 0.34 * k, d); bar(at(-3.9, 2.7, s * 1.7), at(-4.7, 3.3, s * 1.5), 0.2 * k, BONE); for (let i = 0; i < 5; i++) { P.tube((0.9 + i * 0.5) * k, s * (0.84 - i * 0.07) * k, 0.12 * k, 0, (i === 3 ? 0.62 : 0.42) * k, WHITE, lift + (i === 3 ? 0.42 : 0.6) * k, 5, false); if (i < 4) P.tube((1.1 + i * 0.5) * k, s * (0.7 - i * 0.07) * k, 0, 0.1 * k, 0.34 * k, WHITE, lift + 0.5 * k, 5, false); } }
    P.solid(0.75 * k, 0, 5.2 * k, 2.4 * k, lift + 2.6 * k);
  }
  function greatsword(x, z, rot, tip = 0.1) {
    const P = piece(x, z, rot), put = (y, w, h, d, m, turn = 0) => { const q = P.slab(-Math.sin(tip) * y, 0, w, h, d, m, Math.cos(tip) * y, tip); return q; };
    put(3, 1.15, 6.4, 0.3, 0xa9b2b8); put(3, 0.3, 6.4, 0.38, 0x7d868c); for (let i = 0; i < 5; i++) put(1.6 + i * 0.85, 0.2, 0.42, 0.42, glow(i % 2 ? HOT : FLAME)); put(6.4, 3.4, 0.5, 0.6, GOLD); for (const s of [-1, 1]) { const q = P.at(-Math.sin(tip) * 6.4 + s * 1.75, 0); addMesh(lumpGeo[0], std(GOLD), q[0], P.base + Math.cos(tip) * 6.4 + s * 0.17, q[1]).scale.setScalar(0.42); } put(7.5, 0.42, 1.8, 0.42, 0x5a2f28); put(8.6, 0.8, 0.7, 0.6, GOLD); put(8.6, 0.36, 0.36, 0.66, glow(0xff4a3a)); P.ball(0.2, 0.3, 0.9, BASALT, 0.1, 0.6); P.ball(-0.6, -0.2, 0.7, shade(BASALT, 0.85), 0.1, 0.6); P.post(0, 0, 0.95, 6);
  }
  function nest(x, z, r = 2) { const P = piece(x, z), y = P.base; for (let i = 0; i < 22; i++) { const a = i * 2.4, b = a + mrand(0.7, 1.3), q = r * mrand(0.8, 1.05), h = 0.15 + (i % 4) * 0.24; bar([x + Math.sin(a) * q, y + h, z + Math.cos(a) * q], [x + Math.sin(b) * q, y + h + mrand(0, 0.3), z + Math.cos(b) * q], 0.24, i % 3 ? BURNT : 0x5a4436); } for (const [u, v, c, t] of [[-0.55, 0.3, 0x7a4a5a, 0.2], [0.6, 0.35, 0x4a6a6a, -0.25], [0.05, -0.65, 0x8a5a34, 0.1]]) { const m = P.ball(u, v, 0.62, c, 0.95, 1.4, 1); m.rotation.z = t; P.box(u, v + 0.56, 0.1, 0.5, 0.12, glow(HOT), 0.8, 0.2, false); P.box(u + 0.2, v + 0.52, 0.3, 0.09, 0.12, glow(HOT), 1, 0.4, false); } onFloor(A => { A.dot(x, z, r + 0.5, 0x2b2422, 0.7); A.stain(x, z, 5.4, 0xffa04a, 0.36); }); P.post(0, 0, r * 1.02, 1.5); }
  function chest(x, z, rot) { const P = piece(x, z, rot); P.box(0, 0, 1.6, 0.75, 1, 0x6a4228); for (const u of [-0.66, 0, 0.66]) P.box(u, 0, 0.14, 0.8, 1.06, GOLD); P.box(0, 0, 1.4, 0.16, 0.84, glow(0xf0c04a), 0.72, 0, false); P.slab(0, -0.62, 1.6, 0.28, 0.9, 0x6a4228, 1.2, 0, 1.1); for (const [u, v] of [[0.3, 0.1], [-0.35, -0.1], [0, 0.2]]) P.ball(u, v, 0.26, GOLD, 0.92); P.solid(0, 0, 1.7, 1.2, 1.2); }
  function hoard(x, z, r, h) { heap(x, z, r, h, 0xc9982f); const P = piece(x, z, x), goblet = (u, v, y) => { P.tube(u, v, 0.26, 0.08, 0.36, 0xf0d070, y + 0.2, 7); P.tube(u, v, 0.18, 0.18, 0.05, 0xf0d070, y, 7); }; goblet(r * 0.5, r * 0.4, h * 0.4); goblet(-r * 0.4, r * 0.6, h * 0.34); const m = P.tube(-r * 0.2, r * 0.55, 0.62, 0.62, 0.12, 0xb8432f, h * 0.55, 12); m.rotation.set(1, 0, 0.3); for (const [u, v, c] of [[0.2, 0.7, 0xd9483a], [-0.7, 0.1, 0x3f9f7a], [0.7, -0.1, 0x4a7ad0]]) P.ball(u * r * 0.7, v * r * 0.7, 0.2, glow(c), h * 0.5); onFloor(A => { A.stain(x, z, r * 2, 0xffd070, 0.36); for (let i = 0; i < 90; i++) { const a = A.rnd(0, TAU), q = r * A.rnd(0.9, 1.75); A.dot(x + Math.sin(a) * q, z + Math.cos(a) * q, A.rnd(0.08, 0.15), A.pick([0xf0c84a, 0xd9a02f, 0xffe08a]), 0.95); } }); }
  // A long bone, lying about.
  function femur(x, z, rot, len = 3.4, r = 0.3) { const P = piece(x, z, rot); P.roll(0, 0, r, len, BONE, r + 0.12, false, 7); for (const s of [-1, 1]) for (const v of [-0.26, 0.26]) P.ball(s * len / 2, v, r * 1.35, shade(BONE, 0.96), r + 0.14); P.solid(0, 0, len + 0.5, 1, 0.9); onFloor(A => A.stain(x, z, len * 0.6, 0x000000, 0.25)); }
  // Beyond the rim: whole cooling towers, and the mountain this crater belongs to.
  function coolingTower(x, z, r, h, base) { const P = piece(x, z, 0, base), n = 14, ring = q => Array.from({ length: n }, (_, i) => [Math.sin(i * TAU / n) * q, Math.cos(i * TAU / n) * q]); loft(P, [[-4, ring(r)], [h * 0.3, ring(r * 0.76)], [h * 0.68, ring(r * 0.6)], [h * 0.9, ring(r * 0.62)], [h, ring(r * 0.66)]], 0xa8a196, false); loft(P, [[h * 0.86, ring(r * 0.62 + 0.15)], [h * 0.94, ring(r * 0.64 + 0.15)]], 0xb04a34, false); for (const [y, q, u] of [[1.5, 0.6, 0], [7, 0.8, 2], [14, 1.05, 5], [22, 1.3, 9]]) P.ball(u, u * 0.4, r * q, std(0xeadfd8, { veil: 0.4 }), h + y, 0.85, 1).castShadow = false; }
  function mountain(x, z) {
    const P = piece(x, z, 0.4, -6), n = 16, ring = (q, k) => Array.from({ length: n }, (_, i) => { const r = q * (1 + (hash3(i, k, 5) - 0.5) * 0.16); return [Math.sin(i * TAU / n) * r, Math.cos(i * TAU / n) * r]; });
    loft(P, [[0, ring(118, 1)], [36, ring(70, 2)], [68, ring(40, 3)], [92, ring(22, 4)], [98, ring(17, 4)]], 0x5f4c4e, false); P.tube(0, 0, 15, 17, 1.4, glow(HOT), 97.4, 14, false);
    for (const [a, w, to] of [[0.1, 5, 118], [-0.7, 3.4, 84], [0.8, 3.6, 70]]) { let last = null; for (const [y, q] of [[98, 17.4], [92, 23], [68, 41], [36, 71], [2, 117]]) { const t = a + Math.sin(y * 0.1) * 0.06, p = [...P.at(Math.sin(t) * q, Math.cos(t) * q)], at = [p[0], P.base + y + 0.8, p[1]]; if (last && q <= to) bar(last, at, w, glow(q > 50 ? 0xe0561c : HOT), 1.4, false); last = at; } }
    for (const [y, r, u] of [[104, 13, 2], [120, 18, 12], [142, 25, 30], [170, 34, 58]]) P.ball(u, -u * 0.3, r, std(0x9a8684, { veil: 0.55 }), y, 0.8, 1).castShadow = false;
  }

  arena({
    key: 'ember', name: 'Ember Crater', blurb: 'The floor of a sleeping volcano: a lake of lava that only bridges cross, a broken observatory, a steam power station and a dragon’s bones to drive through',
    card: ['#f0672a', '#55525a', '#46a69a'],
    sky: 0xd9a78c, zenith: 0x655a76, hemi: [0xf6dccb, 0x7a5646, 0.64], sun: [0xffdcb6, 0.8], sunAt: [0.55, 1, 0.5],
    look: { ...terrace, deck: 0x7f7871, rail: 0x6f675f, span: 'stone' },
    water: [[-0.8, LAVA, 'lava']], bank: [0x5d4a43, 0xb8481f], line: [0xffc27a, 0.35], grain: 'stone',
    spawns: [[-62, 8], [62, 22], [-63, -44], [-61, 42], [63, -43], [1.6, 44.6], [-0.6, 13], [28.6, -6.6]],
    land() {
      terrain.rim = (x, z, d) => {
        const t = d / 6.6, steps = Math.min(Math.floor(t) + smooth(c01((t % 1) * 2.5 - 0.25)), 5) * 3.7 * (0.82 + 0.36 * hash3(Math.round(x / 2.8), 1, Math.round(z / 2.8)));
        return (steps + smooth(c01((d - 30) / 40)) * (12 + noise2(x, z) * 9)) * smooth(c01(-flow(x, z) / 7.6));
      };
      land.shore(2.4, lava);
      land.over(8.6, -38, 6, 'x', { span: 'steel', deck: 0x7f898c, rail: 0x5f6a70 }); land.over(3, -13, 7, 'x'); land.over(-39, 19.6, 6.4, 'z'); land.over(-22, 21, 5.4, 'z', { span: 'plank', deck: 0x94704e, rail: 0x5a4030 });
      land.over(31, 36.4, 6, 'x', { span: 'rock', deck: 0x67646c }); land.over(12.6, 12.2, 5.8, 'x', { span: 'rock', deck: 0x67646c }); land.over(-12, 12.5, 5.4, 'x', { span: 'plank', deck: 0x94704e, rail: 0x5a4030 }); land.over(0, 23.4, 5.6, 'z');
      // The observatory, the station of the rope railway, and the platform with the valves.
      land.deck(-56, -50, -30, -33, 2.8, terrace); land.ramp(-52, -33, -46, -25.2, '-z', 2.8, terrace); land.ramp(-30, -46, -22.6, -40, '-x', 2.8, terrace);
      land.deck(-70, -21, -58, -10, 1.8, dock); land.ramp(-58, -18.4, -52.2, -12.8, '-x', 1.8, dock); land.ramp(-67.4, -10, -61.8, -4.2, '-z', 1.8, dock); land.ramp(-64.6, -27, -59, -21, '+z', 1.8, dock);
      land.deck(22, -29, 34, -19, 2.4, valves); land.ramp(14.6, -27, 22, -21.4, '+x', 2.4, valves); land.ramp(34, -26.6, 41.4, -21, '-x', 2.4, valves); land.ramp(25, -19, 31, -11.6, '-z', 2.4, valves);
      // Terraces of basalt, one upon the other, and the hill where the dragon kept her gold.
      land.deck(-38, 35, -10, 50, 1.4, ledge); land.ramp(-44.4, 40, -38, 46, '+x', 1.4, ledge); land.ramp(-19, 29, -13, 35, '+z', 1.4, ledge); land.ramp(-10, 36, -4, 41.6, '-x', 1.4, ledge);
      land.deck(-34, 41, -22, 50, 2.9, ledge); land.ramp(-22, 43.4, -15.6, 49, '-x', 2.9, ledge, 1.4); land.ramp(-38, 43.6, -34, 49, '+x', 2.9, ledge, 1.4);
      land.deck(54, 36, 70, 50, 2.2, lair); land.ramp(57, 29.2, 63, 36, '+z', 2.2, lair); land.ramp(47.2, 41, 54, 47, '+x', 2.2, lair);
    },
    paint(c, x, z, y, d, n) {
      if (y < -0.1 && y > -3) return paintCol(c, 0x6a2a16, n);
      const rough = noise2(x * 0.5 + 3, z * 0.5), heat = smooth(c01(1 + lava(x, z) / 5));
      if (d > 0.4) { const ledge = (y / 3.7) % 1; return paintCol(c, ledge < 0.12 || ledge > 0.88 ? 0x86685a : [0x5f5153, 0x6b5a59, 0x564a4d][Math.floor(hash3(Math.round(x / 3), 2, Math.round(z / 3)) * 3)], n, 0.18).lerp(new THREE.Color(0xc2532a), heat * 0.6); }
      const base = works(x, z) ? 0x8c877f : springs(x, z) ? 0xbfb08c : burnt(x, z) ? 0x665a55 : columns(x, z) ? 0x5f5b60 : moss(x, z) ? 0x7d7360 : ASH;
      return paintCol(c, base, n, 0.16).lerp(new THREE.Color(SCORIA), smooth(c01(rough * 2.4 - 0.9)) * (works(x, z) || springs(x, z) ? 0.2 : 0.55)).lerp(new THREE.Color(0xa8543a), heat * 0.4);
    },
    art(A) {
      const dry = (x, z) => lava(x, z) < -0.8 && groundHeight(x, z) < 0.02, open = (x, z) => dry(x, z) && !trodden(x, z), wild = (x, z) => open(x, z) && !works(x, z) && !springs(x, z);
      A.blobs(120, 0.8, 3, [0x5d5654, 0x7f766f, 0x6a5e58], 0.42, open); A.blobs(60, 0.8, 2.6, [SCORIA, 0x7a4a38, 0x94604a], 0.4, wild); A.specks(6400, 0.08, 0.26, [0x3a3634, 0x9a918b, 0x5a4a44, 0xb0a294], 0.5, dry);
      // The south is one pavement of basalt, up to where the ash has covered it.
      hexes(A, -74, 22, 9, 54, (x, z) => dry(x, z) && columns(x, z) && noise2(x * 0.8 + 5, z * 0.8) > -0.24 - (z > 30 ? 0.16 : 0));
      hexes(A, -10, 5, 9, 21, (x, z) => heart(x, z) > 0.5, 0.95, [0x6a5e60, 0x5f5558, 0x75696a]);
      // Moss where the camp is, and salt round the springs.
      A.blobs(80, 0.6, 2.2, [0x6f7f48, 0x86934f, 0x5f7044], 0.5, (x, z) => moss(x, z) && open(x, z)); A.grass(3400, [0x86934f, 0x66783f, 0xa0ab62], (x, z) => moss(x, z) && open(x, z) && noise2(x * 0.9, z * 0.9 + 4) > 0, 0.4);
      A.blobs(70, 0.8, 2.8, [0xd2c6a6, 0xc4b28a, 0xd8c27c, 0xb89a70], 0.5, (x, z) => springs(x, z) && dry(x, z)); for (const p of POOLS) spring(A, ...p); for (const [x, z, r] of [[-8.4, -42.6, 0.9], [-19, -26.8, 0.8], [-1.4, -27.6, 1], [-13.4, -48.2, 0.8], [-23.2, -47, 0.9]]) spring(A, x, z, r);
      A.blobs(60, 0.8, 2.8, [0x3f3a38, 0x4a4340, 0x8f8680], 0.45, (x, z) => burnt(x, z) && open(x, z));
      // The ways, and who drove them.
      for (const p of ways) A.path(p, 4.4, 0x94836f, { alpha: 0.5 }); for (const i of [0, 3, 4, 9]) A.tracks(ways[i], 0x2b2421, 0.2);
      // Hard standing at the power station.
      A.slabs(28, -36.6, 47.6, -29.4, 2.4, 0x918c84, 0x867f77, { alpha: 0.75, line: 0x5f5b54 }); A.slabs(46.4, -50, 69.6, -38, 2.4, 0x918c84, 0x867f77, { alpha: 0.75, line: 0x5f5b54 }); A.line([[29, -33], [47, -33]], 0.2, 0xd9b23a, { alpha: 0.8, dash: [1.4, 1] }); A.stripes(28.4, -36.9, 45.8, -36.5); A.text('DANGER  STEAM', 20.4, -38.4, 1.5, { color: 0xe0c050, alpha: 0.55 });
      A.stain(37, -40, 6, 0x2a2622, 0.4); A.stain(38.4, -14, 5, 0x3a2a1e, 0.45); A.stain(31, 9, 6, 0x3a2a1e, 0.35);
      // Where the helicopter comes down.
      A.dot(-21.4, -6.6, 5.4, 0x5a5f62, 0.95); A.ring(-21.4, -6.6, 4.8, 0.36, WHITE, 0.9); A.ring(-21.4, -6.6, 5.3, 0.18, ORANGE, 0.9); for (const s of [-1, 1]) A.area(-21.4 + s * 1.3 - 0.3, -8.6, -21.4 + s * 1.3 + 0.3, -4.6, WHITE, 0.9); A.area(-22.7, -6.9, -20.1, -6.3, WHITE, 0.9);
      // The glow along the lava, and its crust.
      A.bank(9, HOT, 0.1); A.bank(5, HOT, 0.16); A.bank(2.6, 0xff9a4a, 0.28); A.bank(1.2, 0x3a231b, 0.75); A.bank(0.34, 0xffb45a, 0.85);
    },
    build() {
      let H, P;
      // ---- north-west: the way up to the observatory ----
      wall(-64.6, -34.8, [[2.4, 2], [2.4, 0.95]], 0.12, rough, 1); basalt(-67.2, -29.4, 1.7, 3.2, BASALT); snag(-56.4, -29.4, 0.9); boulder(-67.6, -38.6, 1.3, 1.2, 0x6a6264); seam(-60.6, -31, 2.4);
      rotunda(-49, -42.8, 6.4); telescope(-49, -43.4, 0.8);
      wall(-36.2, -33.5, [[2.4, 2.2], [2, 0.95], [2.4, 2.5], [2, 0.95]], 0, stone, 1); wall(-30.5, -36.9, [[2.4, 0.95], [2.4, 2.3]], -Math.PI / 2, stone, 1); orrery(-38, -47.2); crate(-31.8, -48.2, 1.2, 1, 0.2); lamp(-55, -34, { h: 4.4, color: FLAME });
      sign(piece(-42.8, -28.8, 0), 'OBSERVATORY', 0, 0, 1.9, { size: 0.5, color: 0x2a3b58, ink: 0xf0d9a0, posts: true });
      H = ruin(-33.6, -22, 12, 9, { n: [[3, 2.8], [2, 0.95], [2, 2.8], [2, 0.95], [3, 2.6]], s: [[3.6, 2.6], [4.6, 0], [3.8, 2.4]], w: [[2.2, 2.7], [4.6, 0], [2.2, 2.5]], e: [[3.4, 2.8], [2, 0.95], [3.6, 2.6]] }, study, planks(0x7a5538));
      furnish(H, ['shelf', -4.6, -4], ['shelf', 0, -4], ['shelf', 4.6, -4], ['desk', 5, 1.4, -90, 0x5a3a24], ['shelf', 5.5, -1.6, -90], ['rug', 0, 0.2, 0, 0x2f4a6a, GOLD]); globe(-38.2, -18.8);
      // ---- the station of the rope railway ----
      P = piece(-66.8, -15.6); P.box(0, 0, 3.4, 2, 4.6, 0x7a8286); P.box(0, 0, 3.6, 0.16, 4.8, ORANGE, 2); for (const v of [-1.4, 0, 1.4]) P.box(1.72, v, 0.05, 0.7, 0.9, 0x2a3a44, 0.9, 0, false); P.tube(0, 0, 0.3, 0.42, 2.4, IRON, 2.1, 8); P.tube(0, 0, 1.9, 1.9, 0.22, ORANGE, 4.4, 18); P.tube(0, 0, 1.7, 1.7, 0.34, 0x8d9498, 4.34, 18); P.tube(0, 0, 0.5, 0.5, 0.5, IRON, 4.3, 8); P.solid(0, 0, 3.4, 4.6, 2.3);
      gondola(-67.4, 4.9, -19.7, 0, 0x3f8f9f).solid(0, 0, 2.1, 1.6, 2); sandbags(-58.5, -11.4, 2.4, Math.PI / 2); barrels(-69, -11, [[0, 0], [1, 0.1]], [ORANGE, 0x3f8f9f]); ropeway(); sign(piece(-59.4, -10.2, 0), 'ROPEWAY', 0, 0, 1.4, { size: 0.42, color: ORANGE, ink: WHITE });
      // ---- the camp ----
      H = ruin(-41, -5.4, 13, 9.4, { n: [[4.2, 2.6], [2, 0.95], [2.4, 2.6], [2, 0.95], [2.4, 2.4]], s: [[2.6, 2.6], [4.6, 0], [2.8, 2.6], [2, 0.95], [1, 2.5]], w: [[2.2, 2.4], [4.6, 0], [2.6, 2.6]], e: [[2.6, 2.6], [4.6, 0], [2.2, 2.4]] }, camp, tiles(0xaeb2b0, 0x969b9a, 1.2));
      furnish(H, ['counter', -4.4, -4, 0, 0x8fa0a4], ['locker', 0.2, -4.2, 0, 0x5f8a94], ['counter', 4.2, -4, 0, 0x8fa0a4], ['desk', 1.6, 4, 180, 0x8a9296], ['locker', 6, 3.4, -90, 0x5f8a94]); shards(-36, -8.6, 0.5, 0xff8a3a, true); sign(piece(-38.8, -0.4, 0), 'EMBER LAB', 0, 0.1, 2.7, { size: 0.6, color: 0x3a474c, ink: 0xffc27a });
      bubble(-53.4, -2, 1.9, ORANGE, 0.5); bubble(-51.4, 4.2, 2.1, 0xd9d4c6, 0.2); bubble(-46.4, 4.8, 1.7, 0x3f8f9f, -0.3); rover(-35.6, 6.6, 0.5); mast(-33.2, 2.4, 10, STEEL, { dish: true, w: 1.3 }); crate(-49.6, 0.6, 1.1, 2, 0.3); crate(-48.4, -0.6, 0.9, 1, 0.9); flag(-56.4, 1.6, ORANGE, 5.4); barrels(-36.8, 1.2, [[0, 0], [0.9, 0.5]], [0x3f8f9f, ORANGE]);
      sandbags(-50.4, 15.4, 3.4, 0.15); boulder(-31, 13.4, 1.5, 1.4, 0x6a6264); glass(-46, 14.6, 0.9); snag(-57, 16.6, 0.8);
      chopper(-21.4, -6.4, 0.75); barrels(-27.6, -12.4, [[0, 0], [1, 0.2], [0.4, 1]], [ORANGE, 0xb8442f, ORANGE]); lamp(-27.4, -1.8, { h: 3.6, color: FLAME }); crate(-15.6, -11.6, 1.2, 1, 0.5);
      // ---- the hot springs ----
      vent(-19.6, -36.6, 1.5, 2.1); vent(-5.2, -33.4, 1.2, 1.6); vent(-17.4, -24.2, 1.3, 1.9); vent(-9.6, -46.8, 1.3, 1.7); vent(-8, -23.6, 1.5, 2.4); vent(-25.2, -35.2, 1, 1.4); vent(-1.2, -42.6, 0.9, 1.2); steam(-12.6, -30.6, 0.3, 0.8); steam(-19.6, -36.6, 2.2, 0.55); steam(-8, -23.6, 2.5, 0.6); steam(-17.8, -43.6, 0.2, 0.5);
      shards(-24.6, -24.8, 0.8, SULPHUR); shards(-0.8, -30.8, 0.9, SULPHUR); boulder(-25, -48.2, 1.6, 1.5, 0x9a8f78); boulder(-12.4, -19.2, 1.4, 1.3, 0x9a8f78); duckboards([-20, -42.4], [-13, -38.6], [-6.6, -39.4], [3, -38]); sign(piece(-22.4, -20.4, 0.2), 'HOT SPRINGS', 0, 0, 1.9, { size: 0.44, color: 0x3f7f7a, ink: 0xf4ecd0, posts: true });
      // ---- between the river and the lake ----
      glass(-9.6, -5.6, 1.1); boulder(-14.6, -0.4, 1.5, 1.4, 0x6a6264); wall(-3.6, -5.4, [[2.2, 0.95], [2.4, 2.1]], 0.2, rough, 1); seam(-17.6, 2, 3); glass(13.6, -5.4, 1.2); boulder(19.8, -2, 1.7, 1.7, 0x6a6264); seam(10.6, -6.6, 2.6); barriers([[14.6, -19], [14.8, -15.6]], 0xa39d92, ORANGE);
      // ---- the power station ----
      H = ruin(37.4, -42.4, 17, 11, { n: [[3, 2.9], [2, 0.95], [2.5, 3], [2, 0.95], [2.5, 3], [2, 0.95], [3, 2.9]], s: [[2.6, 3], [2, 0.95], [3.4, 3], [5, 0], [4, 2.7]], w: [[3, 3], [5, 0], [3, 2.8]], e: [[3, 2.8], [5, 0], [3, 3]] }, plant, tiles(0x8a9294, 0x7a8284, 1.2));
      turbine(33.6, -45.6, 0); turbine(41.2, -45.6, 0, 0x7a8f5a); furnish(H, ['locker', -4, 4.9, 180, 0x5f7a80], ['desk', -7.2, 4.4, 180, 0x5a6a70], ['rack', 6.6, 4.6, 180]); sign(piece(32.8, -36.8, 0), 'STEAM WORKS', 0, 0.1, 3.1, { size: 0.6, color: 0x3a474c, ink: 0xffd070 });
      wellhead(18.6, -46.4); wellhead(24, -44.4, 0.2, false); pipe([[19.8, -46.4], [22.6, -47.4], [28.6, -47.4]], 0.34, 0.8, STEEL); wellhead(17.4, -31.4, 0.3); pipe([[18.6, -31.4], [24, -31.4], [24, -29.2]], 0.36, 0.8, STEEL); pipe([[8.6, -41.4], [18, -41.8]], 0.22, 0.6, STEEL, { step: 3 });
      P = piece(28, -28.3); P.roll(0, 0, 0.5, 11.4, STEEL, 0.85, false, 10); for (const u of [-5, -2.4, 0.4, 3, 5.2]) { P.roll(u, 0, 0.6, 0.14, shade(STEEL, 0.7), 0.85, false, 10); P.box(u, 0, 0.3, 0.5, 0.7, 0x48545a); } for (const u of [-3.7, -1, 1.8, 4.2]) { P.tube(u, 0, 0.1, 0.1, 0.9, IRON, 1.2, 6); P.tube(u, 0, 0.44, 0.44, 0.09, 0xb8432f, 2, 10); } P.solid(0, 0, 11.4, 1.1, 1.4);
      wall(23.4, -19.5, [[2.4, 2]], 0, mill, 1); wall(32.6, -19.5, [[2.4, 0.95]], 0, mill, 1); wall(22.5, -20.2, [[2, 0.95]], -Math.PI / 2, mill, 1); crate(33, -20.8, 1.1, 1, 0.3); lamp(22.6, -28.4, { h: 4.6, arm: 1.4, rot: -0.6 });
      H = ruin(53.2, -33.6, 10, 7.6, { n: [[2.4, 2.6], [2, 0.95], [1.2, 2.6], [2, 0.95], [2.4, 2.6]], s: [[2.6, 2.6], [4.6, 0], [2.8, 2.4]], w: [[1.5, 2.6], [4.6, 0], [1.5, 2.6]], e: [[2.8, 2.6], [2, 0.95], [2.8, 2.5]] }, mill, tiles(0x8f9a9c, 0x7a8588, 1));
      furnish(H, ['counter', -2.2, -3.2, 0, 0x4a5a62], ['counter', 1.8, -3.2, 0, 0x4a5a62], ['locker', 4.5, -1.4, -90, 0x5f7a80], ['desk', 4.2, 2.2, -90, 0x5a6a70], ['locker', -3.6, 3.2, 180, 0x5f7a80]); P = piece(53.2, -37); for (let i = 0; i < 9; i++) P.box(-3.4 + i * 0.85, 0, 0.5, 0.3, 0.06, glow([0x8af0a0, 0xffc45a, 0xff6a5a][i % 3]), 1.4, 0, false);
      transformer(50.4, -47.8, 0); transformer(54.4, -47.8, 0); fence([[48.2, -49.4], [48.2, -46]], { kind: 'iron', h: 1.8, color: 0x6a7076 }); mast(58.4, -48, 13, STEEL, { arms: 2, w: 1.7 }); barrels(47.8, -39, [[0, 0], [0.2, 1]], [0x5f7a80, 0xd9b23a]);
      cooler(TOWER); wall(64.8, -28.8, [[2.4, 2.2], [2.2, 2]], 0.05, plant, 1); wellhead(67.6, -12, 1.4); silo(38.4, -14.4, 2.1, 5.2, 0xb0aaa0, RUST); pipe([[38.4, -16.6], [38.4, -19.6]], 0.3, 0.8, STEEL); tyres(43.4, -30, 3); container(47.4, -27, 1.45, 1, 1); boulder(67.4, -6, 1.6, 1.5, 0x6a6264);
      // ---- the pump house ----
      H = ruin(31, 9, 10, 8.4, { n: [[3, 2.7], [2, 0.95], [5, 2.7]], s: [[4, 2.6], [2, 0.95], [4, 2.5]], w: [[1.9, 2.6], [4.6, 0], [1.9, 2.6]], e: [[1.9, 2.4], [4.6, 0], [1.9, 2.6]] }, plant, tiles(0x8a8680, 0x7a766f, 1.2)); furnish(H, ['engine', 2.4, -3.3, 0, 0x4f8590], ['locker', -3.6, -3.8, 0, 0x5f7a80], ['desk', -3.6, 3.6, 180, 0x5a6a70], ['locker', 3.4, 3.8, 180, 0x5f7a80]);
      truck(33, 0.2, 0.12, 0xb8432f, 'tip', 0x5a5254); barriers([[20.4, 5.6], [21.8, 1.8]], 0xa39d92, ORANGE); boulder(24, 17.4, 1.6, 1.6, 0x6a6264); wreck(17.6, -9.4 + 13.4, 1.1); tyres(27.4, 1.6, 2);
      // ---- the burnt wood ----
      H = ruin(60.6, 3.4, 9.4, 8, { n: [[3.4, 2.2], [2, 0.95], [4, 1.6]], s: [[2.4, 1.9], [4.6, 0], [2.4, 0.95]], w: [[1.7, 2.2], [4.6, 0], [1.7, 1.4]], e: [[8, 2.1]] }, charred, 0x443935); furnish(H, ['stove', 3.8, -3, 0], ['bed', 0.6, -3.2, 0, 0x4a3f3a], ['table', 3.4, 2.6, 0, 0x4a3a30]);
      for (const [x, z, k] of [[41.6, 1.4, 1], [46.8, 11, 1.2], [42, 12.6, 0.9], [51.4, 12.8, 1.1], [51.6, 0.4, 1], [68.4, 11, 1], [46.6, 18, 1], [38, 17.8, 0.8], [57, 9.8, 0.8], [68, 29.6, 1], [54, 20.4, 0.7], [65.6, 14.4, 0.8]]) snag(x, z, k);
      log(47.8, 1.2, 0.5, 5); log(52.4, 7.2, -0.7, 4.4); log(65.4, 31.8, 0.3, 4); log(41.6, 7.4, 1.3, 4.2); stump(49.4, 15.8, 0.5, BURNT); stump(44.6, 5.6, 0.45, BURNT); seam(45, 14.6, 2.6); seam(55.6, 0.8, 2.4); hide(56.4, 13.8, 0.4, 0x4a3d36, 2.6);
      // ---- the dragon ----
      for (const [x, z, turn, w, h, lean, broken] of [[40.4, 24.8, 0.1, 5.9, 4.3, 0.6, 0], [43.1, 24.6, 0.04, 6.4, 4.9, 0.55, 0], [45.8, 24.5, 0, 6.7, 5.2, 0.5, 0], [48.5, 24.6, -0.04, 6.7, 5.1, 0.45, 1], [51.2, 24.9, -0.1, 6.3, 4.6, 0.4, -1], [53.9, 25.4, -0.2, 5.5, 3.9, 0.4, 0]]) ribs(x, z, turn, w, h, lean, broken);
      for (const [x, y, z, turn] of [[39, 4.7, 24.9, 0.5], [37.2, 5.3, 24.8, 0.1], [35.4, 5, 24.3, -0.4], [34, 4.2, 23.7, -0.8]]) { P = piece(x, z, 0.2); joint(P, 0, y, 0.85); P.slab(0.9, 0, 1.2, 0.4, 0.4, shade(BONE, 0.9), y + 0.2, -turn); }
      basalt(31.2, 22.8, 1.9, 1.3, 0x5f5a5e); dragonHead(31.8, 22.8, Math.PI + 0.12, 0.95, 0.9); tail([[55.5, 26.6], [56, 29.2], [55.6, 32.2], [53.8, 34.8], [50.2, 36.6], [45.8, 37.2]]); nest(51.6, 31.8, 2); greatsword(41, 34.8, 0.5); femur(42.4, 18.4, 0.25, 3.6); onFloor(A => { for (const [x, z] of [[45, 24.6], [50, 25]]) A.stain(x, z, 5, 0x3a2a22, 0.3); A.blobs(26, 0.3, 0.9, [BONE, 0xb8a888], 0.4, null, { at: [47, 28, 9] }); });
      { const w = [41.2, 9, 17.4], s = [43.4, 4.4, 22.4]; bar(s, w, 0.42, BONE); addMesh(lumpGeo[0], std(BONE), ...w).scale.setScalar(0.5); for (const e of [[33.8, 3.6, 19.2], [35.6, 3.2, 14.6], [40, 3, 11.4], [45.4, 3.4, 11.8]]) { const m = [(w[0] + e[0]) / 2, (w[1] + e[1]) / 2 + 1.5, (w[2] + e[2]) / 2]; bar(w, m, 0.24, BONE); bar(m, e, 0.17, shade(BONE, 0.92)); } }      // one wing is still up
      hoard(66.2, 46.2, 2.3, 2.1); hoard(56.4, 48, 1.4, 1.2); chest(67.8, 40.4, -0.7); wall(66.4, 36.5, [[2.2, 2.2], [2.4, 0.95], [2, 2]], 0, rough, -1); wall(54.5, 38.7, [[2.2, 0.95], [2.4, 2.4]], -Math.PI / 2, rough, 1); brazier(64, 37.4, 1.3); boulder(44.6, 47.8, 1.7, 1.7, 0x6a6264); basalt(39.4, 46.6, 1.4, 2.6, BASALT); seam(41.6, 42.4, 2.8); glass(68, 34, 0.9);
      // ---- the temple of the fire ----
      H = ruin(16.4, 41, 15, 12.4, { n: [[2.4, 3], [2, 0.95], [1, 3], [5, 0], [1, 3], [2, 0.95], [1.6, 2.4]], s: [[3, 2.6], [2, 0.95], [5, 3], [2, 0.95], [3, 2.4]], w: [[3.8, 2.8], [4.8, 0], [3.8, 3]], e: [[3.8, 3], [4.8, 0], [3.8, 2.5]] }, temple, (A, x0, z0, x1, z1) => {
        const x = 16.4, z = 40.6; A.paving(x0, z0, x1, z1, { size: 0.9, colors: [0x7d625a, 0x6f554e, 0x886c62], gap: 0x4a3833 }); A.dot(x, z, 4.6, 0x4a3436); A.ring(x, z, 4.5, 0.22, GOLD);
        for (let i = 0; i < 16; i++) { const a = i * TAU / 16, r = i % 2 ? 4.1 : 3.3; A.shape([[x + Math.sin(a) * r, z + Math.cos(a) * r], [x + Math.sin(a + 0.2) * 2, z + Math.cos(a + 0.2) * 2], [x + Math.sin(a - 0.2) * 2, z + Math.cos(a - 0.2) * 2]], i % 2 ? 0xc8552c : 0xe0953a); } A.dot(x, z, 2, 0xe0b04a); A.dot(x, z, 1.5, 0xc8552c); A.dot(x, z, 0.9, 0xf0cc6a);
      });
      column(11.2, 37, 3, 0x8a6e62, 0xa88a70); column(21.6, 37, 1.8, 0x8a6e62, 0xa88a70); column(11.2, 45, 2.4, 0x8a6e62, 0xa88a70); column(21.6, 45, 3.2, 0x8a6e62, 0xa88a70); P = piece(16.4, 46); P.box(0, 0, 3.4, 0.4, 1.4, 0x5a443c); P.box(0, 0, 2.8, 0.7, 1, 0x7d625a, 0.4); P.solid(0, 0, 3.4, 1.4, 1.3); P.tube(0, 0, 0, 0.6, 1.6, glow(HOT), 1.1, 7, false); P.tube(0.2, 0.1, 0, 0.32, 1.1, glow(FLAME), 1.1, 6, false); P.tube(0, 0, 1, 0.8, 0.14, GOLD, 1.06, 10); onFloor(A => A.stain(16.4, 45.6, 5, 0xffa04a, 0.36));
      brazier(12.4, 33.2, 1.5); brazier(21, 33, 1.5); idol(5.6, 30.6, Math.PI + 0.1); idol(11.4, 29.4, Math.PI - 0.1, 3.5); idol(16.8, 28.9, Math.PI - 0.5); wall(3.4, 37.2, [[2.2, 2], [2, 0.95]], 0.1, rough, 1); basalt(25.6, 45.6, 1.4, 2.8, BASALT); boulder(7, 48.2, 1.3, 1.2, 0x6a6264);
      // ---- the heart of the crater ----
      brazier(-5.6, 15.4, 1.3); brazier(4.8, 17, 1.3); wall(-0.2, 7.9, [[2, 2.2], [1.8, 0.95]], 0.1, temple, -1); column(4.6, 8.4, 2.6, 0x8a6e62, 0xa88a70); onFloor(A => { A.stain(-0.6, 13, 5, HOT, 0.3); A.ring(-0.6, 13, 3.6, 0.3, 0xffb45a, 0.7); A.ring(-0.6, 13, 2.2, 0.18, 0xffb45a, 0.6); for (let i = 0; i < 6; i++) { const a = i * TAU / 6; A.line([[-0.6 + Math.sin(a) * 2.2, 13 + Math.cos(a) * 2.2], [-0.6 + Math.sin(a) * 3.6, 13 + Math.cos(a) * 3.6]], 0.2, 0xffb45a, { alpha: 0.7 }); } });
      // ---- the terraces ----
      basalt(-36.3, 36.7, 1.3, 2.8, BASALT); basalt(-25.4, 36.4, 1.2, 2.4, 0x5f5b63); wall(-31.2, 35.5, [[2.2, 0.95], [2.2, 2.1]], 0, rough, -1); basalt(-11.8, 47.8, 1.6, 3.2, BASALT); basalt(-12, 42.8, 1, 2, 0x5f5b63); wall(-28, 41.5, [[2.2, 2.1], [2, 0.95], [2.4, 2.6], [2, 0.95], [2.2, 1.8]], 0, rough, -1); glass(-23.4, 48.6, 0.8); shards(-32.8, 48.8, 0.8, HOT, true); onFloor(A => A.stain(-32.8, 48.8, 4, HOT, 0.4));
      boulder(-31, 28.6, 1.6, 1.6, 0x6a6264); basalt(-9.2, 31.4, 1.4, 2.8, BASALT); seam(-26.4, 32.4, 3); sandbags(-34.4, 31.8, 3.2, 0.3); glass(-13.6, 25.8, 0.9);
      // ---- the south-west ----
      basalt(-49.4, 35.8, 1.8, 3.9, BASALT); basalt(-58, 30.6, 1.6, 3, 0x5f5b63); basalt(-66.6, 33.4, 1.9, 4.2, BASALT); basalt(-50.8, 48, 1.6, 3.4, 0x5f5b63); basalt(-41.2, 48.4, 1.5, 2.6, BASALT); boulder(-67.4, 20.6, 1.8, 1.8, 0x6a6264); boulder(-44.4, 34.4, 1.3, 1.2, 0x6a6264); glass(-66.6, 26.6, 1); seam(-53.6, 40.6, 2.8); seam(-46, 28.4, 2.6); vent(-62.6, 26.4 - 8, 1.1, 1.4, 0x6a5a58, true); vent(-45.4, 48.2, 1, 1.3, 0x6a5a58, true);
      // ---- outside ----
      const falls = (pts, w) => { for (let i = 1; i < pts.length; i++) { bar(pts[i - 1], pts[i], w, glow(0xe0561c), 0.8, false); bar([pts[i - 1][0] + w * 0.2, pts[i - 1][1] + 0.3, pts[i - 1][2]], [pts[i][0] + w * 0.16, pts[i][1] + 0.3, pts[i][2]], w * 0.24, glow(FLAME), 0.6, false); bar([pts[i - 1][0] - w * 0.26, pts[i - 1][1] + 0.3, pts[i - 1][2]], [pts[i][0] - w * 0.22, pts[i][1] + 0.3, pts[i][2]], w * 0.16, glow(HOT), 0.6, false); } };
      falls([[13, 34, -138], [13, 26, -122], [12.6, 14, -112], [12.4, 9, -98], [12, 1.4, -92], [12, -1.2, -80]], 9);
      scatter(230, 3.4, [{ geo: drumGeo(1, 6), mat: std(0xffffff), colors: [0x5f5458, 0x6b5e60, 0x544a4e].map(c => new THREE.Color(c)), per: 3, shadow: true, at: (s, j) => ({ y: (1.5 - j * 0.45) * s, sx: 1.1 * s, sy: (4.4 - j * 0.9) * s, sz: 1.1 * s, dx: [0, 0.98, 0.5][j] * s, dz: [0, 0.1, 0.94][j] * s }) }], 116); scatter(120, 3, [{ geo: new THREE.DodecahedronGeometry(1, 0), mat: std(0x6b5a5a), at: s => ({ y: 0.3 * s, sx: s * 1.4, sy: s * 0.8, sz: s * 1.2 }) }], 120);
      coolingTower(101, -78, 13, 30, 16); coolingTower(74, -100, 12, 28, 18); mountain(-26, -236); peaks({ n: 17, far: [196, 290], high: [44, 90], wide: [66, 110], color: 0x6d5a62 });
    },
    zones: {
      2: sidesAt({
        at: [[-62, 8, -30, 4], [62, 22, 40, 10]], flags: [[-33.6, -21.4], [55, -15.6]],
        points: [spot('Library', -33.6, -21.6, 4.4), spot('Terraces', -28, 45.8, 4.4), spot('Heart', -0.6, 13, 4.6), spot('Cooling Tower', 55, -15.6), spot('Turbines', 37.4, -40.8)],
        posts: [0, [[57.6, -3.4], [61.6, 43.4]]],
      }),
      3: sidesAt({
        at: [[-63, -44, -50, -20], [63, -43, 40, -40], [1.6, 44.6, 0, 20]], flags: [[-61.4, -15.4], [55, -15.6], [-28, 45.8]],
        points: [spot('Observatory', -35.6, -42.2), spot('Station', -61.6, -15.4, 4.6), spot('Turbines', 37.4, -40.8), spot('Heart', -0.6, 13, 4.6), spot('Pump House', 31, 9, 4.6)],
        posts: [0, [[41, -33], [66.4, -17]], 0],
      }),
      4: sidesAt({
        at: [[-63, -44, -50, -20], [63, -43, 40, -40], [-61, 42, -40, 30], [62, 22, 40, 10]], flags: [[-33.6, -21.4], [33.4, -41], [-28, 45.8], [38.6, 31]],
        points: [spot('Observatory', -35.6, -42.2), spot('Valves', 28, -23.6), spot('Heart', -0.6, 13, 4.6), spot('Temple', 16.4, 40.6, 4.6), spot('Lab', -41, -5, 4.6)],
        posts: [0, [[41, -33], [66.4, -17]], 0, [[57.6, -3.4], [61.6, 43.4]]],
      }),
    },
  });
}
