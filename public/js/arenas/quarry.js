'use strict';
// Frost Quarry: a mine that froze over. Miners' huts in the west, the rock bench in the
// north, the crusher with its belts and heaps in the east, and in the south a lake with
// ice thick enough to drive on - except where somebody has been fishing.
{
  const ROCK = 0x666b70, BROWN = 0x6d665b, SNOW = 0xd2dce1, LOG = 0x80603f, TIMBER = 0x8a6d4b, ORE = 0x6b5a4c;
  const stone = { c: 0x7d7a72, cap: 0xa39c8c }, logs = { c: LOG, kind: 'logs' }, planks_ = { c: 0x8b6f4e, kind: 'boards', thick: 0.5 }, brick = { c: 0x8a5545, cap: 0xa8a090, kind: 'brick' };
  const timber = { top: TIMBER, side: 0x4d3a28, trim: 0xc99a4a, band: 0x5f4830, face: 'timber', ramp: 0x86694a }, crag = { top: 0x85837b, side: 0x55534e, trim: 0xb9ac8a, face: 'rock' };
  const ice = lake([[-34, 28], [-20, 22.5], [-6, 24], [8, 22], [22, 25], [33, 31], [35, 44], [30, 62], [-30, 62], [-39, 42]], 1.2);
  const holes = [lake([[-19, 37], [-14, 34.5], [-9, 36.5], [-9.5, 40.5], [-14.5, 42], [-19, 40.5]], 0.7), lake([[8, 30.5], [12.5, 29], [15.5, 31.5], [13, 35], [9, 34.5]], 0.6), lake([[17, 43], [22, 41.5], [26, 44], [24, 48], [18.5, 47]], 0.6)];
  const haul = [[[62, -46], [57, -30], [48, -23], [32, -18], [18, -12], [4, -9], [-10, -14], [-24, -28], [-31, -41]], [[32, -18], [30, -6], [30, 10], [28, 22], [40, 27], [60, 22]], [[62, -46], [66, -20], [62, 20], [56, 30]]];
  const foot = [[[-60, 34], [-50, 22], [-48, 4], [-46, -8], [-48, -24], [-58, -34]], [[-48, 4], [-30, 5], [-22, 4], [-4, 8], [8, 9]], [[-30, 5], [-16, 11], [-4, 17], [0, 24]], [[-50, 22], [-36, 25], [-28, 30]], [[-4, 8], [4, -2], [9, -12]]];

  // The tower over the shaft: four legs, two wheels, and stays to hold it against the pull.
  function headframe(x, z) {
    const P = piece(x, z), steel = 0x8a5a3a, dark = 0x2b2f33;
    P.box(0, 0, 4, 1.1, 4, 0x6a675f); P.box(0, 0, 4.3, 0.16, 4.3, 0x8d887c, 1.1); P.box(0, 0, 2.6, 0.04, 2.6, 0x0a0b0d, 1.27, 0, false); P.solid(0, 0, 4, 4, 1.35);
    for (const u of [-1, 1]) for (const v of [-1, 1]) bar([x + u * 1.6, 1.2, z + v * 1.6], [x + u * 0.8, 8.4, z + v * 0.8], 0.26, steel);
    for (const y of [2.9, 4.6, 6.2]) { const w = 3.2 - (y - 1.2) * 0.22; for (const s of [-1, 1]) { P.box(0, s * w / 2, w, 0.16, 0.14, steel, y); P.box(s * w / 2, 0, 0.14, 0.16, w, steel, y); } }
    for (const s of [-1, 1]) { bar([x - 1.5 * s, 1.3, z + 1.5], [x + 1.2 * s, 4.6, z + 1.2], 0.09, steel); bar([x - 1.5 * s, 1.3, z - 1.5], [x + 1.2 * s, 4.6, z - 1.2], 0.09, steel); }
    P.box(0, 0, 2.6, 0.24, 2.4, steel, 8.3); for (const v of [-0.45, 0.45]) { P.roll(0.2, v, 1.05, 0.16, dark, 9.6, true, 16); P.roll(0.2, v, 0.8, 0.2, 0x7a8086, 9.6, true, 16); P.roll(0.2, v, 0.2, 0.5, dark, 9.6, true, 8); }
    P.box(0, 0, 3, 0.14, 2.8, 0x5a4632, 11); P.box(0, 0, 3.02, 0.08, 2.82, SNOW, 11.14); for (const u of [-1.3, 1.3]) for (const v of [-1.1, 1.1]) P.box(u, v, 0.12, 2.6, 0.12, steel, 8.4);
    for (const v of [-1.1, 1.1]) { bar([x - 6.4, 0.2, z + v * 1.6], [x - 0.6, 8.2, z + v * 0.6], 0.3, steel); P.box(-6.4, v * 1.6, 0.9, 0.5, 0.9, 0x6a675f); P.solid(-6.1, v * 1.6, 1.4, 0.9, 1.4); }
    P.box(0, 0, 1.3, 1.6, 1.1, 0x4a5a62, 4.9);                                                 // the cage, half way up
  }
  // Rock goes in at the top, gravel comes out at the bottom.
  function crusher(x, z) {
    const P = piece(x, z), paint = 0xc9862f, steel = 0x5f666c;
    P.box(0, 0.4, 6, 1.9, 5, steel); P.box(0, 0.4, 6.2, 0.2, 5.2, 0x3a3e42, 1.9); P.box(-1.8, 0.6, 1.9, 1.6, 3.4, paint, 2.1); P.box(1.9, 1, 1.6, 1.2, 2.2, 0x3f6f5a, 2.1); P.roll(1.9, 1, 0.75, 0.4, 0x2b2f33, 2.9, true, 12);
    for (const [u, v, lean, tip] of [[0, -1.9, 0.6, 0], [0, 1.1, -0.6, 0]]) P.slab(u, v, 4.4, 1.7, 0.16, paint, 3.3, tip, lean); for (const s of [-1, 1]) P.slab(s * 2.1, -0.4, 1.7, 0.16, 3, shade(paint, 0.85), 3.3, s * 0.95);
    for (const [u, v, r] of [[-0.6, -0.6, 0.6], [0.5, -0.2, 0.7], [0, -0.9, 0.5]]) P.ball(u, v, r, shade(ORE, mrand(0.9, 1.2)), 3.1, 0.8);
    for (let u = -2.8; u <= 2.81; u += 1.4) P.box(u, 2.96, 0.08, 1, 0.08, 0xd9b23a, 1.9, 0, false); P.box(0, 2.96, 5.8, 0.08, 0.08, 0xd9b23a, 2.85, 0, false);
    P.solid(0, 0.4, 6.1, 5, 3.6);
    onFloor(A => A.stain(x, z + 3, 6, 0x2a2622, 0.4));
  }
  // The big shovel, bucket in the ground.
  function digger(x, z, rot) {
    const P = piece(x, z, rot), paint = 0xd69a2e, dark = 0x2a2d30;
    for (const v of [-1.5, 1.5]) { P.box(0, v, 5.2, 1, 0.95, dark, 0.05); for (let u = -2.1; u <= 2.2; u += 0.85) P.roll(u, v, 0.4, 1.02, 0x4a4e52, 0.52, true, 9); for (let u = -2.4; u <= 2.5; u += 0.6) P.box(u, v, 0.18, 0.08, 1.06, 0x50555a, 1.04, 0, false); }
    P.box(-0.3, 0, 4.6, 0.5, 3.4, 0x3a3e42, 1.1); P.box(-1, 0.1, 3.9, 1.9, 3.3, paint, 1.6); P.box(-2.7, 0, 1, 1.5, 3.5, shade(paint, 0.7), 1.5); P.box(1.4, -1, 1.6, 2, 1.3, paint, 1.6); P.box(1.6, -1, 1.5, 1.1, 1.34, 0x24303a, 2.3, 0, false); P.box(1.4, -1, 1.8, 0.14, 1.5, shade(paint, 1.2), 3.6);
    P.tube(-1.8, 0.8, 0.16, 0.16, 1.2, dark, 3.4, 6); P.box(-0.9, 0.1, 3.8, 0.06, 3.2, SNOW, 3.5);
    const y = P.base, a = P.at(1.2, 0.7), b = P.at(6.2, 0.7), c = P.at(9, 0.7), d = P.at(8.2, 0.7);
    bar([a[0], y + 2.2, a[1]], [b[0], y + 6.4, b[1]], 0.7, paint, 0.8); bar([b[0], y + 6.5, b[1]], [c[0], y + 2, c[1]], 0.5, shade(paint, 0.9), 0.6); const h0 = P.at(2.6, 0.7), h1 = P.at(5.4, 0.7); bar([h0[0], y + 2.2, h0[1]], [h1[0], y + 5.3, h1[1]], 0.22, 0xb9bec2);
    const Q = piece(d[0], d[1], rot, y); Q.box(0.6, 0, 1.7, 1.3, 1.9, dark, 0.7, 0); for (const v of [-0.7, 0, 0.7]) Q.slab(1.6, v, 0.5, 0.16, 0.2, 0xb9bec2, 0.85, -0.4); Q.ball(0.6, 0, 0.8, ORE, 1.9, 0.5); Q.solid(0.4, 0, 2, 2, 2.1);
    P.solid(-0.4, 0, 5.4, 4, 3.6);
    onFloor(A => { A.tracks([P.at(-3, 0), P.at(-12, -1), P.at(-20, 3)], 0x000000, 0.3, 3); A.stain(...P.at(8.5, 0.7), 3.6, 0x2a2018, 0.5); });
  }
  // Sawn blocks, one or two high, with the drill marks still in them.
  function blocks(x, z, rot = 0, at = [[0, 0, 0]]) {
    const P = piece(x, z, rot);
    for (const [u, v, row] of at) {
      const c = shade(0x9a988f, mrand(0.88, 1.08)), turn = mrand(-0.05, 0.05);
      P.box(u, v, 2.3, 1.18, 1.35, c, row * 1.2, turn); for (let q = -0.9; q < 1; q += 0.36) P.box(u + q, v, 0.05, 0.9, 1.38, shade(c, 0.7), row * 1.2 + 0.24, turn, false);
      P.box(u, v, 2.2, 0.05, 1.25, SNOW, row * 1.2 + 1.18, turn, false);
      P.solid(u, v, 2.3, 1.35, (row + 1) * 1.2);
    }
  }
  function iceblocks(x, z, rot, at) { const P = piece(x, z, rot); for (const [u, v, row] of at) { P.box(u, v, 1.5, 0.96, 1, shade(0x9ed4e6, mrand(0.9, 1.08)), row * 0.98, mrand(-0.06, 0.06)); P.box(u, v, 1.3, 0.05, 0.8, 0xe6f6fb, row * 0.98 + 0.95, 0, false); P.solid(u, v, 1.5, 1, (row + 1) * 0.98); } }
  function snowman(x, z, rot) {
    const P = piece(x, z, rot);
    P.ball(0, 0, 0.72, SNOW, 0.62, 0.95, 1); P.ball(0, 0, 0.52, SNOW, 1.62, 0.95, 1); P.ball(0, 0, 0.38, SNOW, 2.36, 1, 1); P.tube(0, 0, 0.3, 0.3, 0.42, 0x1f2225, 2.66, 9); P.tube(0, 0, 0.48, 0.48, 0.06, 0x1f2225, 2.66, 9);
    const n = P.tube(0, 0.5, 0, 0.07, 0.42, 0xe07a2a, 2.2, 5); n.rotation.set(Math.PI / 2, rot, 0, 'YXZ'); for (const u of [-0.13, 0.13]) P.ball(u, 0.34, 0.05, 0x111111, 2.46); for (const y of [1.45, 1.7]) P.ball(0, 0.5, 0.06, 0x111111, y);
    P.tube(0, 0, 0.42, 0.44, 0.14, 0xb8342a, 2, 9); for (const s of [-1, 1]) { const a = P.at(s * 0.45, 0), b = P.at(s * 1.2, 0.1); bar([a[0], 1.75, a[1]], [b[0], 2.25, b[1]], 0.06, 0x4a3a2a); }
    P.post(0, 0, 0.7, 2.4);
  }
  function hut(x, z, rot, c = 0x9a5a3a) {
    const P = piece(x, z, rot);
    P.box(0, 0, 2.6, 2.1, 2.2, c, 0.1); for (let u = -1.2; u < 1.3; u += 0.4) P.box(u, 0, 0.05, 2, 2.24, shade(c, 0.72), 0.12, 0, false); P.box(0.3, 1.12, 0.8, 1.6, 0.06, shade(c, 0.55), 0.12, 0, false); P.box(-0.75, 1.12, 0.5, 0.5, 0.05, glow(0xffd98a), 1.2, 0, false);
    for (const s of [-1, 1]) { P.slab(0, s * 0.68, 3, 0.12, 1.6, 0x5a4632, 2.62, 0, s * 0.45); P.slab(0, s * 0.68, 2.9, 0.1, 1.5, SNOW, 2.76, 0, s * 0.45); } P.tube(0.8, -0.5, 0.11, 0.11, 1.2, 0x2b2f33, 2.4, 6); P.box(0, 0, 2.8, 0.12, 2.4, 0x4a3a2a);
    P.solid(0, 0, 2.7, 2.3, 2.7);
  }
  function sledge(x, z, rot, load = 0xb89a68) { const P = piece(x, z, rot); for (const v of [-0.5, 0.5]) { P.box(0, v, 2.5, 0.12, 0.1, 0x5a3d26, 0.06); P.slab(1.4, v, 0.6, 0.1, 0.1, 0x5a3d26, 0.24, 0.6); } P.box(0, 0, 2.2, 0.1, 1.15, 0x8a6238, 0.3); for (const u of [-0.7, 0, 0.7]) for (const v of [-0.26, 0.26]) P.box(u, v, 0.62, 0.36, 0.5, shade(load, mrand(0.85, 1.12)), 0.4, mrand(-0.1, 0.1)); P.box(-0.1, 0, 1.2, 0.34, 0.5, load, 0.76); P.solid(0, 0, 2.7, 1.2, 1.1); }
  // A stump of a mast with a boom: it swung the blocks off the bench.
  function derrick(x, z, rot) {
    const P = piece(x, z, rot), wood = 0x7a5a3a, y = P.base;
    P.box(0, 0, 1.9, 0.6, 1.9, 0x5a5650); P.tube(0, 0, 0.2, 0.28, 8, wood, 0.5, 7); const a = P.at(0.3, 0), b = P.at(6.6, 0); bar([a[0], y + 1.4, a[1]], [b[0], y + 6.6, b[1]], 0.26, wood); bar([x, y + 8.3, z], [b[0], y + 6.7, b[1]], 0.06, 0x2b2b2b, 0.06, false); bar([b[0], y + 6.5, b[1]], [b[0], y + 3.4, b[1]], 0.05, 0x2b2b2b, 0.05, false);
    const Q = piece(b[0], b[1], rot + 0.4, y); Q.box(0, 0, 1.5, 0.9, 1, 0x9a988f, 2.5); P.roll(-0.9, 0, 0.34, 1, 0x4a4e52, 1, true, 9); P.post(0, 0, 1.1, 1.6); P.post(0, 0, 0.35, 8);
    for (const [u, v] of [[-4, 3], [-4, -3]]) { const c = P.at(u, v); bar([x, y + 8.2, z], [c[0], y, c[1]], 0.05, 0x2b2b2b, 0.05, false); }
  }

  arena({
    key: 'quarry', name: 'Frost Quarry', blurb: 'A frozen mine: miners’ huts, a rock bench with a sniper’s wall, a stone crusher and a lake with ice that bears a tank',
    card: ['#9fb3bf', '#8a8579', '#4f5256'],
    sky: 0xa9bcc7, zenith: 0x4a6f86, hemi: [0xe6f0f7, 0x55555a, 0.6], sun: [0xfff1dc, 0.74],
    look: { top: 0x8d897f, side: 0x504d48, trim: 0xd9a441, ramp: 0x8c7c5c, chevron: 0x3f331f, band: 0x625c51, face: 'rock' },
    water: [[-0.32, 0x2c5f78]], bank: [0xb4d3de, 0x1d3c4c], line: [0xf2d16b, 0.5], grain: 'stone',
    spawns: [[-52, 36], [56, -36], [8, 45], [-30, -36], [-41, 9], [56, 22], [26, 26], [-26, -4]],
    land() {
      const open = x => 1 - smooth(c01((Math.abs(x + 2) - 31) / 9));                          // the lake goes on to the south
      terrain.rim = (x, z, d) => {
        const t = d / 7.5, h = Math.min(Math.floor(t) + smooth(c01((t % 1) * 2.4 - 0.2)), 3) * 3.6 * (0.86 + 0.28 * hash3(Math.round(x / 2.4), 1, Math.round(z / 2.4))) + smooth(c01((d - 24) / 40)) * (9 + noise2(x, z) * 8);
        return z > DEEP ? lerp(h, smooth(c01((d - 46) / 40)) * 16, open(x)) : h;
      };
      land.deck(-14, -33, 16, -21, 3);
      land.ramp(-23, -31, -14, -25, '+x', 3); land.ramp(16, -30, 25, -24, '-x', 3); land.ramp(6, -21, 12, -12.4, '-z', 3);
      land.deck(-52, -46, -36, -36, 3, crag); land.ramp(-36, -44.6, -27, -38.6, '-x', 3, crag);
      land.deck(42, -12, 54, 0, 2.6, { top: 0x868a8c, side: 0x565b5f, band: 0x6d7377, ramp: 0x74797c, face: 'steel' });
      land.ramp(45, -21, 51, -12, '+z', 2.6, { ramp: 0x74797c }); land.ramp(33, -9, 42, -3, '+x', 2.6, { ramp: 0x74797c });
      land.deck(15, 5, 25, 14, 2.2, timber); land.ramp(7.2, 6.6, 15, 12.4, '+x', 2.2, timber); land.ramp(17, 14, 23, 21, '-z', 2.2, timber);
      land.deck(-3.4, 26, 2.6, 41, 1.1, timber); land.ramp(-3.4, 20, 2.6, 26, '+z', 1.1, timber);
      land.deck(48, 37, 64, 51, 2.8, crag); land.ramp(39, 40, 48, 46, '+x', 2.8, crag);
      land.shore(1.5, either(...holes));
    },
    paint(c, x, z, y, d, n) {
      if (y < -0.1 && y > -2) return paintCol(c, 0x1c3f52, n);
      const drift = c01(0.42 + noise2(x * 1.7 + 9, z * 1.9) * 0.75 + noise2(x * 5.1, z * 4.3 + 7) * 0.4);
      if (d > 0.3) { if (z > DEEP && ice(x, z) > 0) return paintCol(c, 0xa8c2cc, n, 0.06); const ledge = (y / 3.6) % 1; return paintCol(c, y > 10 || ledge < 0.12 || ledge > 0.86 ? 0xb9c4ca : [0x5d5b58, 0x6b6862, 0x54534f][Math.floor(hash3(Math.round(x / 3), 2, Math.round(z / 3)) * 3)], n, 0.16); }
      if (ice(x, z) > 0) return paintCol(c, 0x8fb2c0, n, 0.05).lerp(new THREE.Color(0xbccdd4), smooth(drift) * 0.7);
      return paintCol(c, 0x747572, n, 0.16).lerp(new THREE.Color(0xb2bdc4), smooth(drift) * 0.82);
    },
    art(A) {
      // Snow lying about, gravel showing through it.
      const dry = (x, z) => ice(x, z) < -1 && !haul.some(p => near(x, z, p, 4));
      A.blobs(90, 0.8, 2.6, [0xc2cdd3, 0xb4c0c7], 0.5, dry); A.blobs(60, 0.6, 1.9, [0x6a6b69, 0x74726c], 0.4, dry);
      A.specks(5200, 0.08, 0.24, [0x4f504e, 0x8f9190, 0xd4dde2, 0x62605a], 0.55, dry);
      // The lake: wind-swept ice, cracks, and the tracks of whoever has been out on it.
      A.blobs(46, 1.4, 4.6, [0xc6d7de, 0xb7cbd4], 0.5, (x, z) => ice(x, z) > 1, { wide: 2.4, turn: 0.4 }); A.blobs(26, 1, 3, [0x6d9db2, 0x79a7b9], 0.35, (x, z) => ice(x, z) > 2, { turn: 0.5 });
      for (let i = 0; i < 34; i++) { const x = A.rnd(-34, 32), z = A.rnd(25, 56), l = A.rnd(2.5, 7); if (ice(x, z) > 1.5) { A.crack(x + 0.08, z + 0.1, l, 0x5f93a8, 0.4); A.crack(x, z, l, 0xffffff, 0.75); } }
      A.bank(2.6, 0xb4d2dc, 0.45); A.bank(1.1, 0xdbe8ec, 0.75);
      A.line([[-39, 42], [-34, 28], [-20, 22.5], [-6, 24], [8, 22], [22, 25], [33, 31], [35, 44], [32, 58]], 2.6, 0xc3ced4, { alpha: 0.55, round: true }); A.line([[-39, 42], [-34, 28], [-20, 22.5], [-6, 24], [8, 22], [22, 25], [33, 31], [35, 44], [32, 58]], 0.5, 0x7f8a8c, { alpha: 0.4, round: true });
      // Haul roads of slush and gravel, with lorry tracks frozen in, and the trodden ways between the huts.
      for (const p of haul) A.path(p, 5.6, 0x635c52, { alpha: 0.95 });
      for (const p of haul) { A.tracks(A.offset(p, 1), 0x2b2723, 0.3, 2.2); A.tracks(A.offset(p, -1.4), 0x2b2723, 0.18, 2.2); }
      for (const p of foot) A.path(p, 2.6, 0x7a6f60, { alpha: 0.75 });
      for (const [x, z, r] of [[36, -14, 1.3], [27, -2, 1], [52, -27, 1.5], [63, 0, 1.2], [-50, 14, 1], [-28, -34, 1.2], [10, -8, 0.9], [33, 23, 1.4], [-45, 27, 1.1]]) A.puddle(x, z, r, 0xb9d6e2);
      A.stain(37, 20, 8, 0x4a4744, 0.5); A.stain(62, 13, 5.5, 0x4a3a2c, 0.5); A.stain(13, -44, 8, 0x3a3532, 0.45);
      // The weighbridge.
      A.area(35.4, -26.4, 43.6, -22.4, 0x55595c); A.stripes(35.4, -26.4, 43.6, -25.8); A.stripes(35.4, -23, 43.6, -22.4); A.line([[39.5, -25.8], [39.5, -23]], 0.12, 0x2b2f33);
      A.text('STOP', 45.8, -24.3, 1.7, { color: 0xf0e6d0, alpha: 0.6, turn: -Math.PI / 2 });
      A.stripes(42.4, -11.6, 43.1, -9.4); A.stripes(42.4, -2.6, 43.1, -0.4); A.stripes(45, -0.9, 51, -0.3);
    },
    build() {
      // ---- the bench ----
      wall(-3.6, -21.8, [[2.6, 2.3], [2, 0.95], [2.6, 2.7], [2, 0.95], [2.4, 2.1], [1.8, 0], [2, 0.95]], 0, stone, 1);
      wall(14.3, -21.8, [[2.4, 1.9]], 0, stone);
      derrick(-6.4, -29.4, 2.5); blocks(9, -31.2, 0.05, [[0, 0, 0], [2.5, 0.1, 0], [1.2, 0, 1]]); blocks(-12, -23.6, 1.5, [[0, 0, 0]]); crate(12.4, -23.6, 1.3, 1, 0.3); boulder(1.6, -31.4, 1.1, 1.1, BROWN, SNOW);
      lamp(15.2, -31.8, { arm: 1.6, rot: 2.6 });
      // ---- the mine ----
      portal(-44, -35.5, 0); wall(-43.4, -36.6, [[2.4, 0.95], [2.2, 2.1], [2.4, 0], [2.4, 2.3], [2, 0.95]], 0, stone, 1); boulder(-49.6, -43.4, 1.5, 1.4, ROCK, SNOW); pine(-38.4, -44.2, 0.8, 1);
      rails([[-44, -35], [-44, -29], [-37, -23], [-26, -18.6], [-12, -9.4], [0, -4.4], [14, 1.4], [31, 2.4]], { bed: 0x57534c, buffers: true });
      cart(-44, -31.4, Math.PI / 2, ORE); cart(-30.6, -20.4, -0.4, ORE); cart(-17.6, -13, -0.6, 0x3a3532); wagon(19.4, 2, -0.06, 'open', 0x5a4a3c, ORE);
      woodpile(-33.4, -31.6, 0.3); blocks(-27, -47, 0, [[0, 0, 0], [2.5, 0, 0], [0, 0, 1]]); boulder(-58, -47, 2, 1.9, ROCK, SNOW); boulder(-66.4, -40, 1.7, 1.6, BROWN, SNOW);
      headframe(-4.4, 1.2);
      // ---- the huts ----
      let H = ruin(-58, -14, 13, 10, {
        n: [[4, 2.6], [2, 0.95], [2.4, 2.6], [2, 0.95], [2.6, 2.4]], s: [[3.6, 2.6], [4.4, 0], [5, 2.4]],
        w: [[3, 2.6], [2, 0.95], [5, 2.6]], e: [[2.2, 2.4], [4.4, 0], [3.4, 2.6]],
      }, logs, 0x7a5f42);
      furnish(H, ['bed', -4.8, -3.9, 0, 0x8a3a34], ['bed', -1.6, -3.9, 0, 0x3f5f7a], ['bed', 1.6, -3.9, 0, 0x4a6a44], ['stove', -5.6, 1.2, 90], ['table', 3.8, 3.2], ['locker', -5.7, 3.8, 90], ['rug', 0.4, 0, 0, 0x7a3a34, 0xb99a5a]);
      H = ruin(-37.6, -10, 12, 10, {
        n: [[2.6, 2.4], [2, 0.95], [3, 2.7], [2, 0.95], [2.4, 2.5]], s: [[4.6, 2.6], [2, 0.95], [1, 2.4], [4.4, 0]],
        w: [[2.8, 2.6], [4.4, 0], [2.8, 2.2]], e: [[4.4, 0], [2, 2.4], [2, 0.95], [1.6, 2.6]],
      }, logs, 0x84674a);
      furnish(H, ['counter', -1.2, -4, 0], ['shelf', 1.6, -4.4, 0], ['piano', 4.8, 3.6, 180], ['table', -4, 3.4], ['rug', 0, 0.4, 0, 0x4a5a3a, 0xc9b27a], ['stove', -5.2, -3.9, 45]);
      H = ruin(-58, 14.6, 12, 9.4, {
        n: [[4.8, 2.6], [4.4, 0], [2.8, 2.4]], s: [[3, 2.6], [2, 0.95], [2.4, 2.4], [2, 0.95], [2.6, 2.6]],
        w: [[9.4, 2.6]], e: [[2.4, 2.4], [4.6, 0], [2.4, 2.6]],
      }, planks_, 0x7a6248);
      furnish(H, ['shelf', -4.6, -4, 0], ['shelf', -5.4, 1, 90], ['shelf', -5.4, 3.2, 90], ['counter', 2.6, 3.8, 180]); crate(-61.4, 12.6, 1.1, 2, 0.2);
      campfire(-48.6, 1.6); bench(-48.6, 4.6, Math.PI); bench(-51.8, 1, Math.PI / 2); bench(-46.2, -0.8, -0.8); signpost(-44.6, 5.4, 0.4, 0xc9a26a, 3);
      sledge(-51.6, -4.8, 0.5); sledge(-66.6, 3.4, 1.4, 0x8a8a7a); woodpile(-49.2, -20.6, 0.1); woodpile(-66.8, -5.4, 1.57); barrels(-44.6, -17.4, [[0, 0], [1, 0.2]]); snowman(-39.6, 3.6, 0.7);
      watertower(-65, -25.4, { snow: SNOW }); hut(-66.4, 24.6, 1.57, 0x6f7f86);
      fence([[-68.4, 8.6], [-68.4, 21.6]], { kind: 'rails', h: 1.05, color: 0x6a5238 }); fence([[-52, 21.4], [-52, 27]], { kind: 'rails', h: 1.05, color: 0x6a5238 });
      H = ruin(-37, 17.6, 9, 8, {                                                            // where the powder was kept
        n: [[2.2, 2.4], [4.4, 0], [2.4, 2.6]], s: [[3.4, 2.6], [2, 0.95], [3.6, 2.2]], w: [[8, 2.6]], e: [[1.4, 2.4], [4.4, 0], [2.2, 2.6]],
      }, brick, tiles(0x77736b, 0x6b675f, 1.2));
      barrels(-40.2, 15.2, [[0, 0], [0, 1.1], [1.1, 0]], [0xb8342a, 0xb8342a, 0x8a2a22]); crate(-40, 20.4, 1.2, 1, 0.1, 0x8a3a2a); sandbags(-30.4, 21.8, 4.4, 0.2);
      // ---- the foreman's office ----
      H = ruin(-16, 12, 11, 9, {
        n: [[3.5, 2.6], [4.2, 0], [3.3, 1.9]], s: [[2.5, 2.6], [2.2, 0.95], [2, 2.6], [1.8, 0], [2.5, 2.2]],
        w: [[3, 2.6], [2.4, 0.95], [3.6, 2.6]], e: [[2.2, 2.4], [4.4, 0], [2.4, 2.6]],
      }, stone, 0x6d5a41);
      furnish(H, ['desk', -3.6, 3.4, 180], ['locker', -4.8, -1.6, 90], ['shelf', 3.8, -3.8, 0], ['hearth', -4.6, 1.4, 90], ['rug', 0.2, -0.4, 0, 0x3f5a6a, 0xc9b27a]);
      // ---- loading, in the middle ----
      sandbags(20, 5.7, 5, 0); crate(23.8, 12.8, 1.4, 1, 0.1); barrels(16.2, 6.2, [[0, 0], [0, 1.1]]); lamp(24.6, 5.6, { arm: 1.4, rot: 2.4 });
      heap(26.8, -11, 2.6, 2.3, ORE); boulder(-9.4, -5.2, 1.5, 1.4, BROWN, SNOW); boulder(13.4, -5.2, 1.4, 1.3, ROCK, SNOW); boulder(-24, 2.2, 1.6, 1.6, ROCK, SNOW); boulder(3.8, 15.4, 1.5, 1.4, BROWN, SNOW); boulder(-27, -10.6, 1.4, 1.3, BROWN, SNOW);
      crate(6.4, 3.2, 1.3, 1, 0.5); sandbags(-20.6, -17.8, 4, 0.5);
      // ---- behind the bench ----
      H = ruin(-6, -45.4, 11, 7.6, { n: [[11, 2.6]], s: [[3, 2.6], [4.6, 0], [3.4, 2.3]], w: [[2.4, 2.4], [2, 0.95], [3.2, 2.6]], e: [[2.8, 2.5], [4.8, 0]] }, stone, flags(0x7d7a72, 0x6f6c65));
      furnish(H, ['engine', -3.2, -2.4, 0], ['rack', 1.4, -2.9, 0], ['locker', -5, 2.2, 90]);
      heap(12.6, -44, 3, 2.7, 0x57524c); heap(18.6, -46.4, 2.3, 2, ORE); truck(28.4, -43, 0.25, 0xc9862f, 'tip', ORE); boulder(32, -36, 1.8, 1.7, ROCK, SNOW);
      // ---- where the lorries stand ----
      container(41, -45.6, 0, 1, 1); container(48.6, -45.8, 0, 1, 5); truck(64.6, -38, Math.PI / 2, 0xc9862f, 'tip', 0x57524c); truck(37, -36, -0.35, 0x9a4a34, 'flat'); silo(66, -23.6, 1.8, 4.6, 0xb8c0c4); barrels(62.6, -25.6, [[0, 0], [1, 0.3], [0.4, 1.2]], [0x3f6f8f, 0xb0502f]);
      hut(33.4, -24.6, 0, 0x7a8a8f); tyres(44.4, -40.4, 3); tyres(45.8, -41, 2); lamp(52.6, -28, { arm: 1.6, rot: 0.4 }); lamp(31, -31, { arm: 1.6, rot: -0.6 }); sandbags(49.4, -30.4, 4.6, 0.25);
      // ---- the crusher ----
      crusher(48, 3.4); conveyor(45.4, 6.6, 1.2, 36.6, 17.4, 5.6); heap(35.6, 19.4, 4.2, 3.8, 0x8d8f8e); conveyor(51, 6.2, 1.2, 61, 11.6, 4.4); heap(62.4, 12.4, 3, 2.8, 0x6a4a36);
      truck(51.8, -5.6, Math.PI / 2, 0xc9862f, 'tip', ORE); silo(64.6, -7, 2.1, 7, 0xa9b2b6); silo(64.8, -1.4, 2.1, 7, 0x9fa9ae); pipe([[64.6, -5], [64.6, -3.4]], 0.24, 6); container(57.2, -13, Math.PI / 2, 1, 3);
      sandbags(36.6, 3.4, 4, 0); boulder(29.4, 15.4, 1.4, 1.4, 0x8d8f8e, SNOW); pallet(56.4, 4.6, 0.2, 'sacks'); pallet(58.2, 5.4, 0.5, 'none');
      // ---- the shovel at the rock face ----
      digger(61.6, 31, -0.75); boulder(67, 30.6, 1.7, 1.6, ROCK, SNOW); blocks(36.6, 32.6, 0.4, [[0, 0, 0], [2.5, 0, 0], [0.4, 0, 1]]); blocks(44.6, 31.4, 1.5, [[0, 0, 0]]);
      wall(53, 37.7, [[2.4, 2.1], [2, 0.95], [2.6, 0], [2.4, 2.3]], 0, stone, 1); boulder(60.6, 47.6, 1.5, 1.5, ROCK, SNOW); pine(50.4, 48.6, 0.8, 1); lamp(41, 36.4, { arm: 1.6, rot: 1.2 });
      // ---- the timber yard ----
      woodpile(-64.6, 31.4, 1.5, 5, 3.6); woodpile(-44, 31.6, 0.2, 5, 3.6); woodpile(-62, 45, 0.1, 4, 3.6); woodpile(-57.6, 45.6, 0.1, 5, 3.6); sledge(-47.4, 44.6, 0.2, 0x7a5636); crate(-68, 38, 1.4, 1, 0.2); lamp(-42.6, 25.6, { arm: 1.6, rot: 0.7 }); truck(-37.4, 40.4, 1.75, 0x3f6f5a, 'flat', LOG);
      stump(-43, 36.4); stump(-66, 47.6); stump(-51.4, 28.2);
      // ---- on the ice ----
      hut(-23.4, 33.4, 0.5); hut(29.4, 38.6, -1.2, 0x3f6f8a); boat(6.4, 36.4, 0.35, 0x8a3f34); iceblocks(-24.6, 44.6, 0.3, [[0, 0, 0], [1.6, 0, 0], [0.8, 0, 1], [0.2, 1.2, 0]]); iceblocks(17.4, 36.8, -0.4, [[0, 0, 0], [0, 1.1, 0], [1.6, 0.2, 0]]);
      shards(-5.6, 32.6, 0.9, 0xa9dcec); shards(-31.4, 38.8, 1.1, 0xa9dcec); snowman(-27.4, 29.6, 2.4);
      crate(1.4, 39.4, 1.2, 1, 0.2); barrel(-2.4, 39.8, 0x3f6f8f); lamp(-2.8, 26.8, { h: 3.4 }); lamp(2, 33.6, { h: 3.4 }); for (const [x, z] of [[-3.6, 29], [-3.6, 35], [2.8, 30], [2.8, 38]]) cyl(x, 0.6, z, 0.15, 0.18, 1.3, 0x4a3522, 6);
      for (let x = -28; x <= 28; x += 7) { const P = piece(x, DEEP + 0.7, 0, 0); P.box(0, 0, 0.12, 1.5, 0.12, 0xc8463a); P.box(3.5, 0, 7, 0.09, 0.05, x % 14 ? 0xf0e6d0 : 0xc8463a, 1.1); }      // thin ice from here on
      // ---- trees, and what stands beyond ----
      for (const [x, z, k] of [[-67.6, 14.6, 1], [-68, 19, 0.8], [-31, -46.4, 1], [-47.6, 48, 1], [-40.6, 47.6, 0.9], [36.6, 48, 1], [42, 47.6, 0.8], [67.4, 44, 1.1], [67.6, 26, 0.9], [68, 5.6, 0.9], [57, -47.6, 0.9], [34.4, -47.4, 1], [2.6, -37.4, 0.8], [-24, -47.8, 1], [-68, -14, 0.9], [-28.6, 14.4, 1], [27.4, 30.6, 0.9]]) pine(x, z, k, 1);
      for (const [x, z, r] of [[-55, 26.6, 1.2], [68, -14, 1.5], [21, -37, 1.4], [-15.4, -36.4, 1.3], [-68, 31, 1.3], [30.4, 21.6, 1.2]]) boulder(x, z, r, r, (x + z) % 2 ? ROCK : BROWN, SNOW);
      peaks({ n: 18, color: 0x7d8890, tip: SNOW });
      const leaves = [0x49635c, 0x5a756e, 0x8fa8ab].map(c => new THREE.Color(c));
      scatter(230, 5, [
        { geo: new THREE.CylinderGeometry(0.18, 0.25, 1, 5), mat: std(0x4a3a2e), at: s => ({ y: s * 0.6, sx: s, sy: s * 1.2, sz: s }) },
        { geo: new THREE.ConeGeometry(1, 1, 7), mat: std(0xffffff), per: 3, colors: leaves, at: (s, j) => ({ y: s * (1.5 + j * 0.85), sx: s * (1.6 - j * 0.4), sy: s * 1.6, sz: s * (1.6 - j * 0.4) }) },
      ], ARENA + 70);
    },
    zones: {
      2: sidesAt({
        at: [[-54, 36, -40, 26], [56, -36, 42, -24]], flags: [[-58, -14], [60, 21]],
        points: [spot('Office', -16.4, 12), spot('Lake', -4, 45), spot('Bench', 0.5, -27), spot('Crusher', 36.6, 9)],
      }),
      3: sidesAt({
        at: [[-60, -34, -46, -26], [56, -36, 42, -24], [8, 45, 4, 24]], flags: [[-37.6, -10], [45.6, -5.8], [20, 9.6]],
        points: [spot('Store', -57, 14.6), spot('Bench', 0.5, -27), spot('Office', -16.4, 12), spot('Crusher', 36.6, 9)],
      }),
      4: sidesAt({
        at: [[-60, -34, -46, -26], [56, -36, 42, -24], [54, 23, 38, 22], [-54, 36, -40, 26]], flags: [[-37.6, -10], [45.6, -5.8], [20, 9.6], [-35.8, 17.4]],
        points: [spot('Bench', 0.5, -27), spot('Office', -16.4, 12), spot('Lake', -4, 45), spot('Crusher', 36.6, 9)],
      }),
    },
  });
}
