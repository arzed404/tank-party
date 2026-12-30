'use strict';
// Red Canyon: a gorge right through the desert with a creek at the bottom of it, and three
// ways across - a slab of rock in the west, the plank bridge in the middle and the railway
// in the east. North of it the mine and the mesa, south of it a ghost town, a village of
// clay and the station where the last train still stands.
{
  const SAND = 0xc4955f, RED = 0x9c5a3a, ROCK = 0x9a5a3a, WOOD = 0x8a6440, GREY = 0x8d7a62, DARK = 0x5a3d28;
  const adobe = { c: 0xcf9a68, kind: 'adobe', beam: 0x5a3d26 }, pale = { c: 0xd9ad7a, kind: 'adobe', beam: 0x5a3d26 }, dark = { c: 0x9c6440, cap: 0xeccb9a }, plank = { c: 0x94744e, kind: 'boards', thick: 0.5 }, green = { c: 0x7f8a68, kind: 'boards', thick: 0.5 }, barn = { c: 0x9a4a34, kind: 'boards', thick: 0.5 }, brick = { c: 0x9a5a44, cap: 0xc9ae88, kind: 'brick' };
  const mesa = { top: 0xb9704a, side: 0x7a4028, trim: 0xe0b880, ramp: 0xa9693f, face: 'rock' }, clay = { top: 0xc99466, side: 0xb8835a, trim: 0xe8c898, ramp: 0xb07f52, face: 'adobe', band: 0x8a5a3a }, timber = { top: 0x8f6d48, side: 0x4f3826, trim: 0xd9b27a, ramp: 0x86643e, face: 'timber' };
  const gorge = stream([[-100, 16, 11], [-66, 10, 9.5], [-46, 2, 8.6], [-28, -4, 8], [-10, -3, 8], [8, 4, 9], [24, 8, 10], [40, 2, 9.4], [57, -8.4, 9], [100, -18, 11]], 0.9);
  const strata = [0xb8734a, 0xc98a5a, 0x9c5536, 0xd6a274, 0xa65f3c];
  const line = [[48, -60], [48, -20], [48, 42], [50, 50], [54, 62]];
  const ways = [[[-66, 34.6], [-40, 35], [-12, 34.6], [6, 33]], [[-10, 14], [-10, -12], [-16, -22], [-34, -34]], [[-40, 35], [-41, 14], [-46, 9], [-46, -8], [-50, -20], [-48, -34]], [[6, 33], [2, 14], [-10, 9]], [[-10, -12], [8, -12], [27, -9], [44, -14], [54, -34]], [[41, 25], [44, 8], [48, 6]], [[6, 33], [14, 38], [36, 40], [44, 44]]];

  // Rock the wind has worn away from below: a pillar with a hat on.
  function hoodoo(x, z, k = 1) {
    const P = piece(x, z, x + z);
    let y = 0; [[1.05, 1.25, 0.9], [0.8, 1.02, 0.8], [0.62, 0.8, 0.9], [0.74, 0.6, 0.6]].forEach(([a, b, h], i) => { P.tube(mrand(-0.08, 0.08), mrand(-0.08, 0.08), a * k, b * k, h * k, shade(strata[i + 1], 0.86), y * k, 8); y += h; });
    P.ball(0, 0, 1.15 * k, shade(RED, 0.86), (y + 0.35) * k, 0.55, 1); P.ball(0.3 * k, 0.2 * k, 0.7 * k, shade(RED, 1.05), (y + 0.75) * k, 0.55);
    P.post(0, 0, 1.15 * k, y * k + 0.6);
  }
  // Flat-topped mountains, a long way off.
  function buttes(n) {
    for (let i = 0; i < n; i++) {
      const a = (i + mrand(0.1, 0.9)) / n * TAU, r = mrand(190, 280), w = mrand(16, 42), h = mrand(26, 62), x = Math.sin(a) * r, z = Math.cos(a) * r;
      cyl(x, h * 0.18 - 6, z, w * 0.96, w * 1.7, h * 0.5, 0xb07a52, 11, false);
      for (let k = 0; k < 3; k++) cyl(x, h * (0.42 + k * 0.19) - 5, z, w * (0.9 - k * 0.05), w * (0.94 - k * 0.05), h * 0.2, strata[k * 2 % 5], 11, false);
      if (i % 3 === 0) cyl(x + w * 1.5, h * 0.35 - 5, z + w * 0.4, w * 0.16, w * 0.3, h * 0.8, strata[2], 7, false);
    }
  }
  // What the gold was washed in: a wooden channel on legs, all down the slope.
  function flume(ax, az, ay, bx, bz, by) {
    const L = Math.hypot(bx - ax, bz - az), n = Math.round(L / 3), rot = Math.atan2(-(bz - az), bx - ax), s = Math.sin(rot), c = Math.cos(rot);
    bar([ax, ay, az], [bx, by, bz], 0.9, WOOD, 0.1); bar([ax, ay + 0.12, az], [bx, by + 0.12, bz], 0.66, 0x5f9aa4, 0.06, false);
    for (const v of [-0.5, 0.5]) bar([ax + v * s, ay + 0.2, az + v * c], [bx + v * s, by + 0.2, bz + v * c], 0.1, shade(WOOD, 0.85), 0.5);
    for (let i = 0; i <= n; i++) { const t = i / n, x = lerp(ax, bx, t), z = lerp(az, bz, t), y = lerp(ay, by, t), P = piece(x, z, rot, 0); for (const v of [-0.55, 0.55]) P.box(0, v, 0.16, y + 0.3, 0.16, DARK); P.box(0, 0, 0.12, 0.12, 1.2, DARK, y - 0.2); if (i) for (const [a, b] of [[0.2, y - 0.2], [y - 0.2, 0.2]]) bar([lerp(ax, bx, (i - 1) / n), a, lerp(az, bz, (i - 1) / n)], [x, b, z], 0.12, DARK); }
    addBox((ax + bx) / 2, (az + bz) / 2, L / 2, 0.6, Math.max(ay, by) + 0.4, [], rot, -0.5);
  }
  // The pump that still nods.
  function donkey(x, z, rot) {
    const P = piece(x, z, rot), paint = 0x3f5f5a, y = P.base;
    P.box(0, 0, 5.4, 0.3, 1.6, 0x6a675f); for (const v of [-0.5, 0.5]) for (const s of [-1, 1]) { const a = P.at(s * 1, v), b = P.at(0, v * 0.3); bar([a[0], y + 0.3, a[1]], [b[0], y + 3.2, b[1]], 0.18, paint); }
    const a = P.at(-2.4, 0), b = P.at(2.5, 0); bar([a[0], y + 2.7, a[1]], [b[0], y + 3.7, b[1]], 0.34, 0xc9862f, 0.42); P.box(2.6, 0, 0.5, 1.5, 0.4, 0xc9862f, 3); P.box(-1.9, 0, 1.1, 0.9, 1, 0x4a4d50, 0.3); P.roll(-2.2, 0, 0.75, 0.2, 0x33373b, 1.5, true, 11); P.box(-2.9, 0, 0.8, 0.8, 0.8, shade(paint, 0.8), 0.9);
    P.tube(2.75, 0, 0.05, 0.05, 2.9, 0x9aa0a5, 0.3, 5); P.tube(2.75, 0, 0.3, 0.36, 0.7, 0x5a5f64, 0, 8); P.solid(0, 0, 5.8, 1.7, 2.8);
    onFloor(A => { A.stain(...P.at(2.6, 0), 3, 0x1a1410, 0.6); A.stain(x, z, 4.6, 0x2a1d14, 0.35); });
  }
  // Horns and a jaw, bleached white.
  const skull = (x, z, rot) => { const P = piece(x, z, rot), bone = 0xe9dfc6; P.box(0, 0, 0.42, 0.34, 0.6, bone); P.box(0, 0.5, 0.28, 0.24, 0.5, bone); for (const s of [-1, 1]) { P.slab(s * 0.45, -0.1, 0.55, 0.12, 0.12, bone, 0.32, s * 0.35); P.box(s * 0.12, 0.1, 0.1, 0.1, 0.12, 0x1a1512, 0.26, 0, false); } };
  // A clay oven, and jars that stand about.
  const oven = (x, z, rot) => { const P = piece(x, z, rot); P.box(0, 0, 1.9, 0.4, 1.9, 0xb8835a); P.ball(0, 0, 0.88, 0xd0a06e, 0.62, 0.95, 1); P.box(0, 0.76, 0.5, 0.5, 0.2, 0x1a1210, 0.42, 0, false); P.post(0, 0, 0.98, 1.5); };
  const jars = (x, z, n = 3) => { for (let i = 0; i < n; i++) { const P = piece(x + (i % 2) * 0.62, z + (i >> 1) * 0.66 + (i % 2) * 0.2), c = [0xb8683a, 0x8a4a2e, 0xd09a5e][i % 3]; P.tube(0, 0, 0.3, 0.2, 0.42, c, 0, 8); P.tube(0, 0, 0.16, 0.3, 0.3, c, 0.42, 8); P.tube(0, 0, 0.2, 0.16, 0.08, shade(c, 1.2), 0.72, 8); P.post(0, 0, 0.3, 0.8); } };
  const ladder = (x, z, rot, h) => { const P = piece(x, z, rot, 0); for (const u of [-0.3, 0.3]) { const a = P.at(u, 0.9), b = P.at(u, 0.05); bar([a[0], 0, a[1]], [b[0], h + 0.9, b[1]], 0.1, WOOD); } for (let i = 1; i < h / 0.42 + 1; i++) { const t = i * 0.42 / (h + 0.9); P.box(0, lerp(0.9, 0.05, t), 0.62, 0.07, 0.07, WOOD, i * 0.42, 0, false); } };
  // Where the horses were tied up.
  const hitch = (x, z, rot, len = 3.4) => { const P = piece(x, z, rot); for (const u of [-len / 2, len / 2]) P.box(u, 0, 0.16, 1.1, 0.16, DARK); P.box(0, 0, len + 0.3, 0.14, 0.14, WOOD, 0.95); P.solid(0, 0, len, 0.36, 1.05); };
  const stalks = (x0, z0, nx, nz) => { for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const P = piece(x0 + i * 0.9 + mrand(-0.15, 0.15), z0 + j * 1.3, mrand(0, 3)), h = mrand(1.2, 1.8); P.box(0, 0, 0.07, h, 0.07, 0x7f9a42, 0, 0, false); P.slab(0.16, 0, 0.5, 0.04, 0.12, 0x8fae4a, h * 0.7, 0.5); P.slab(-0.16, 0, 0.5, 0.04, 0.12, 0x86a244, h * 0.5, -0.5); if (i % 2) P.box(0.05, 0, 0.13, 0.3, 0.13, 0xe0b84a, h * 0.62, 0, false); } };

  arena({
    key: 'canyon', name: 'Red Canyon', blurb: 'A gorge right across the desert and three ways over it: a rock bridge, the old plank bridge and the railway. Ghost town, clay village and a sniper’s mesa',
    card: ['#e6c39b', '#b8734a', '#73391f'],
    sky: 0xe9c9a2, zenith: 0x5f98b8, hemi: [0xfff0de, 0x80502e, 0.6], sun: [0xffe2b8, 0.84], sunAt: [0.55, 1, 0.38],
    look: { top: 0xb9704a, side: 0x73391f, trim: 0xf0cd8c, ramp: 0xa9693f, chevron: 0x56290f, band: 0x8a4a2a, deck: 0x8d6238, rail: 0x4a2f1a },
    water: [[-6.35, 0x4f9a94]], bank: [0xb06a42, 0x8f4c30, 0xc98a5a, 0x7a3d26, 0x96532f, 0x4a2618], line: [0xfff4e0, 0.42], grain: 'sand',
    spawns: [[-56, 34], [58, -42], [38, 43], [-36, -41], [-10, 14], [14, -12], [56, 34], [-31.6, 9.6]],
    land() {
      terrain.rim = (x, z, d) => { const t = d / 5.5, k = Math.min(4, Math.floor(t)); return (k + smooth(c01((Math.min(t, 4.99) % 1) * 3.2 - 0.15))) * 3.9 * (0.84 + 0.32 * hash3(Math.round(x / 3), 1, Math.round(z / 3))) + smooth(c01((d - 34) / 40)) * noise2(x, z) * 9; };
      land.shore(7, gorge);
      land.over(-46, 2, 6.4, 'z', { span: 'rock', deck: 0xb0683f });
      land.over(-10, -3, 5.6, 'z', { deck: 0x94683e });
      land.over(48, -2.6, 6, 'z', { span: 'trestle', deck: 0x7a5636 });
      land.deck(10, -38, 32, -22, 3.4, mesa);
      land.ramp(0.6, -35, 10, -29, '+x', 3.4, mesa); land.ramp(24, -22, 30, -12.4, '-z', 3.4, mesa); land.ramp(32, -36.4, 41.4, -30.4, '-x', 3.4, mesa);
      land.deck(-66, -48, -50, -36, 3, mesa); land.ramp(-50, -45, -41.4, -39, '-x', 3, mesa);
      land.deck(15, 22, 34, 36, 2, clay); land.deck(24.6, 28, 34, 36, 3.4, clay); land.ramp(20, 29.6, 24.6, 34.8, '+x', 3.4, clay, 2);
      land.ramp(8, 23, 15, 28.6, '+x', 2, clay); land.ramp(34, 22.4, 41, 28, '-x', 2, clay);
      land.deck(53, 6, 68, 24, 1.1, timber); land.ramp(54, 0, 60, 6, '+z', 1.1, timber); land.ramp(54, 24, 60, 30, '-z', 1.1, timber);
    },
    paint(c, x, z, y, d, n) {
      if (y < -0.1) return paintCol(c, near(x, z, [[-90, 13], [-46, 2], [-10, -3], [24, 8], [57, -8.4], [90, -16]], 3) ? 0x6a4a30 : 0x7a5236, n);
      if (y > 0.4) return paintCol(c, strata[Math.max(0, Math.floor((y + noise2(x, z) * 1.2) * 0.8)) % 5], n, 0.12);
      const g = gorge(x, z), q = noise2(x * 0.9 + 4, z * 1.1);
      paintCol(c, SAND, n, 0.12).lerp(new THREE.Color(0xb27a4c), smooth(c01(q * 1.6 - 0.4)) * 0.6);
      if (g > -7) c.lerp(new THREE.Color(0xa8643e), 0.75 * smooth(c01((g + 7) / 5.5)));
      return c;
    },
    art(A) {
      const dry = (x, z) => gorge(x, z) < -1;
      for (let i = 0; i < 90; i++) { const x = A.rnd(-74, 74), z = A.rnd(-54, 54), w = A.rnd(3, 8); if (gorge(x, z) < -6) for (let k = 0; k < 4; k++) A.line([[x, z + k * 0.7], [x + w * 0.5, z + k * 0.7 - 0.5], [x + w, z + k * 0.7 + 0.1]], 0.22, k % 2 ? 0xe2bd88 : 0x9c6c40, { alpha: 0.28 }); }      // what the wind leaves
      A.blobs(110, 0.8, 3, [0xd9b27c, 0xb98350, 0xcf9f68], 0.4, dry); A.specks(5200, 0.08, 0.26, [0x8a5a38, 0xe2c094, 0x9c6440, 0xb07a50], 0.6, dry);
      A.blobs(60, 0.7, 2.2, [0x8f4e30, 0xb8734a, 0x7f4329], 0.5, (x, z) => { const g = gorge(x, z); return g < -0.4 && g > -5; });
      for (let i = 0; i < 46; i++) { const x = A.rnd(-68, 68), z = A.rnd(-48, 48); if (gorge(x, z) < -2 && gorge(x, z) > -11) A.crack(x, z, A.rnd(1.6, 4), 0x5a2e1a, 0.4); }
      A.bank(1.7, 0x7a3f26, 0.5); A.bank(0.6, 0xd9a06c, 0.6);
      for (const p of ways) A.path(p, 4.4, 0xa67c50, { alpha: 0.8 });
      for (const p of ways) A.tracks(p, 0x4a2e1a, 0.2, 1.7);
      // The street, with its boardwalks.
      A.road([[-67, 34.8], [-13, 34.8]], 8.4, 0xb08a5c, { cap: 'round', alpha: 0.7 }); for (const o of [-1.6, 0.4, 2]) A.tracks(A.offset([[-66, 34.6], [-50, 35.2], [-34, 34.4], [-14, 34.8]], o), 0x5a3a22, 0.24, 1.5);
      A.boards(-57.4, 30.3, -29.6, 32, 'z', 0x8f6f4a, 0.42); A.boards(-26.4, 30.3, -13.6, 32, 'z', 0x86663f, 0.42); A.boards(-52.4, 37.6, -41.6, 39.2, 'z', 0x8a6a44, 0.42); for (const [a, b, z] of [[-57.4, -29.6, 32], [-26.4, -13.6, 32], [-52.4, -41.6, 37.6]]) A.line([[a, z], [b, z]], 0.16, 0x4a3422);
      // The square of the village, and what grows behind it.
      A.paving(0, 0, 0, 0, { size: 0.9, colors: [0xb98a5c, 0xa87a4e, 0xc79a6a], gap: 0x86603e, alpha: 0.85, shape: g => { g.ellipse(6.6, 33.4, 8.4, 5.6, 0, 0, TAU); } }); A.ring(1.6, 33, 2.4, 0.3, 0x7a5636, 0.6);
      for (let i = 0; i < 5; i++) A.line([[-15.6, 40.4 + i * 1.3], [-6, 40.4 + i * 1.3]], 0.8, 0x6f4c2c, { alpha: 0.6 });
      A.stain(57, 37, 8, 0x3a2616, 0.35); A.stain(48, 11, 3.4, 0x1f1a16, 0.5); A.stain(-58, -29, 6, 0x5a4a3c, 0.45); A.stain(42.4, 12, 3, 0x3f5a5a, 0.3);
      A.dot(-34, -8.6, 0.1, 0); for (const [x, z, r] of [[-24, -40, 4.6], [30, 16, 3]]) A.ring(x, z, r, 0.5, 0x8a5f3a, 0.35);
    },
    build() {
      let H;
      // ---- the mesa, and whoever holds it ----
      wall(16.9, -22.8, [[2.4, 2.3], [2.2, 0.95], [2.6, 2.7], [1.8, 0], [2.2, 0.95], [2.2, 2]], 0, dark, 1); wall(26.6, -37.3, [[2.4, 2.2], [2, 0.95], [2.4, 1.9]], 0, dark, -1);
      hoodoo(12.6, -35.4, 0.8); hoodoo(29.6, -25.2, 0.7); boulder(18.8, -36.2, 1.1, 1, ROCK); deadTree(12.2, -26.4, 0.8); sandbags(31, -27.6, 3, Math.PI / 2); crate(24.4, -25.4, 1.2, 1, 0.3); skull(19, -25.4, 0.4);
      // ---- the watchtower ----
      H = ruin(-26, -27, 10, 9, { n: [[3, 2.9], [2, 0.95], [5, 2.9]], s: [[1.8, 2.4], [4.4, 0], [1.8, 1.6], [2, 0.95]], w: [[3, 2.9], [2, 0.95], [4, 2.7]], e: [[1.6, 2.9], [4.4, 0], [3, 2.2]] }, dark, flags(0xa8744e, 0x96633f, 0xb5835a));
      tower(-31, -31.5, 1.7, 5.8, 0x9c6440, 0xd9ae80); furnish(H, ['table', 2.8, -3.2, 0], ['shelf', 1, -4, 0]); barrels(-22.6, -24.4, [[0, 0], [0, 1.1]]); flag(-31, -36, 0xc8463a, 6); sandbags(-19, -22, 3.8, 0.4);
      // ---- the mine ----
      portal(-58, -35.4, 0); rails([[-58, -35], [-58, -27], [-55, -19], [-53, -10]], { bed: 0x8a6a4c, buffers: true }); cart(-57.8, -30, Math.PI / 2, 0xb8923a); cart(-55.4, -20.2, 1.2, 0x6a5444);
      wall(-57.6, -36.7, [[2.4, 0.95], [2.4, 2.2], [2.4, 0.95], [2.4, 0], [2.4, 2.4]], 0, dark, 1); boulder(-63.4, -45, 1.5, 1.5, ROCK); hoodoo(-52.4, -46.2, 0.7); woodpile(-49, -31, 0.3); heap(-64, -29.4, 2.4, 1.9, 0x9a7048); heap(-51, -26.6, 1.8, 1.4, 0xb58a4a);
      flume(-67.4, -34, 3.2, -67.4, 1, 1.3); tent(-64.4, -17.6, 1.5); tent(-64.4, -9.8, 1.7, { color: 0xb8a078 }); campfire(-57.2, -13.4, 0.7); barrels(-48.4, -17.4, [[0, 0], [1, 0.3], [0.4, 1.1]], [0x7a5a3a, 0x8a6a42]); crate(-63.6, -22.8, 1.2, 1, 0.2); signpost(-41.4, -10.6, 0.7);
      // ---- where the wagons camped ----
      dray(-7.6, -43.6, 0.5, 'hay'); dray(1.6, -44.2, -0.5, 'barrels'); dray(-3, -36.6, 0.1, 'none'); campfire(-3.2, -41); tent(-14.6, -42, 1.5, { color: 0xd9c49a }); boulder(-20, -46, 1.7, 1.6, ROCK); hoodoo(8.6, -46.6, 1);
      // ---- along the north bank ----
      sandbags(-3.6, -10.6, 4, 1.3); sandbags(-16.4, -10, 4, -0.2); boulder(-26, -12.8, 1.9, 1.9, ROCK); hoodoo(-37, -20, 1.1); boulder(2.4, -22.6, 1.8, 1.7, ROCK); boulder(18, -10.6, 1.6, 1.6, ROCK); hoodoo(37.4, -16.4, 1); wall(8.6, -7.6, [[2.4, 1.9], [2.2, 0.95], [2.4, 2.4]], -0.35, dark, 1);
      // ---- the ranch ----
      H = ruin(62, -25, 12, 10, { n: [[3.8, 2.8], [4.4, 0], [3.8, 3]], s: [[3, 2.8], [2, 0.95], [2, 2.8], [2, 0.95], [3, 2.6]], w: [[1.6, 2.8], [4.4, 0], [4, 3]], e: [[10, 2.8]] }, barn, 0x8a6a44);
      hay(64.8, -21.8, 0.2); hay(66.2, -27.6, 1.4); furnish(H, ['rack', 1.6, 4, 180]); trough(57.8, -20.6 - 1.4, 0); sign(piece(62, -30.5, Math.PI), 'RANCH', 0, 0.2, 2.8, { size: 0.8, color: 0x7a3a28 });
      windpump(65.8, -36.6, 0.5); fence([[53.4, -47], [53.4, -39]], { kind: 'rails', h: 1.1, color: WOOD }); fence([[68, -45], [60, -48.4]], { kind: 'rails', h: 1.1, color: WOOD }); hay(55, -34.4, 0.5); dray(41, -44.6, 1.4, 'hay'); boulder(36.6, -46, 1.8, 1.7, ROCK); hoodoo(43, -24.6, 0.9); boulder(52, -21.6, 1.8, 1.9, ROCK);
      // ---- the ghost town ----
      H = ruin(-50, 25, 14, 10, { n: [[3, 2.8], [2, 0.95], [4, 2.8], [2, 0.95], [3, 2.4]], s: [[4.8, 3.5], [4.4, 0], [4.8, 3.4]], w: [[2.6, 2.8], [4.4, 0], [3, 2.8]], e: [[4, 2.8], [2, 0.95], [4, 2.6]] }, green, 0x7a5a3c);
      furnish(H, ['counter', -1.8, -3.4], ['counter', 1.3, -3.4], ['shelf', -0.4, -4.5], ['piano', 5.8, 1.6, -90], ['table', -4.6, 3], ['table', 4.6, -2.8], ['rug', 0, 1, 0, 0x7a2f2a, 0xc9a24a]); sign(piece(-50, 30.4, 0), 'SALOON', 0, 0.16, 3, { size: 0.95, color: 0x7a3426, ink: 0xf0d9a0 });
      H = ruin(-34.5, 25.5, 9, 9, { n: [[3.4, 2.8], [2, 0.95], [3.6, 2.8]], s: [[2.3, 3.4], [4.4, 0], [2.3, 3.5]], w: [[9, 2.8]], e: [[2.4, 2.8], [2, 0.95], [4.6, 2.6]] }, brick, tiles(0xa8896a, 0x7a5f48, 1));
      furnish(H, ['desk', -2.4, -1.6, 0, 0x5a3a24], ['locker', 2.8, -3.9, 0, 0x4a5258], ['locker', -3.9, 2.4, 90, 0x4a5258]); sign(piece(-34.5, 30.4, 0), 'BANK', 0, 0.16, 3, { size: 0.95, color: 0x3f4a44, ink: 0xe8cf7a });
      H = ruin(-20, 25, 12, 10, { n: [[3, 2.6], [2, 0.95], [2, 2.8], [2, 0.95], [3, 2.4]], s: [[3.8, 3.3], [4.4, 0], [3.8, 3.5]], w: [[4, 2.8], [2, 0.95], [4, 2.8]], e: [[2.4, 2.6], [4.4, 0], [3.2, 2.8]] }, plank, 0x84623f);
      furnish(H, ['shelf', -4.8, -4.4], ['shelf', 4.6, -4.4], ['counter', -3.6, 3.6, 180], ['shelf', -5.4, -1.4, 90]); crate(-15.4, 28.4, 1.1, 1, 0.2); sign(piece(-20, 30.4, 0), 'STORE', 0, 0.16, 2.9, { size: 0.95, color: 0x5a4a2e });
      H = ruin(-47, 43.4, 10, 8.4, { n: [[2.8, 3.2], [4.4, 0], [2.8, 3]], s: [[3, 2.6], [2, 0.95], [5, 2.6]], w: [[3, 2.6], [2, 0.95], [3.4, 2.6]], e: [[8.4, 2.7]] }, { c: 0x9a8a72, cap: 0xb8a68a }, flags(0x9a8468, 0x8a7459));
      furnish(H, ['desk', -2.8, 0.4, 90], ['bed', 3.4, 3.2, 180, 0x7a7466]); fence([[-45, 44.2], [-42.4, 44.2]], { kind: 'iron', h: 2.1, color: 0x3a3e42 }); sign(piece(-47, 39, Math.PI), 'JAIL', 0, 0.16, 2.9, { size: 0.95, color: 0x4a3a2c });
      H = ruin(-28, 43.4, 15.4, 8.4, { n: [[2.6, 3], [4.4, 0], [1.4, 3.1], [4.4, 0], [2.6, 3]], s: [[4, 2.6], [2, 0.95], [3.4, 2.6], [2, 0.95], [4, 2.6]], w: [[8.4, 2.7]], e: [[2, 2.7], [4.4, 0], [2, 2.6]] }, plank, 0x8f7046);
      hay(-33.6, 45.6, 1.5); hay(-26.6, 45.8, 0.1); trough(-30.4, 46.4, 0); fence([[-28, 42.4], [-28, 47]], { kind: 'rails', h: 1.2, color: WOOD }); sign(piece(-28, 39, Math.PI), 'STABLE', 0, 0.16, 3, { size: 0.9, color: 0x6a4a2e });
      sign(piece(-11.6, 34.8, Math.PI / 2), 'RED GULCH', 0, 0, 3.7, { size: 0.86, color: 0x6a4a2e, posts: true });
      dray(-37.6, 33.5, 0.1, 'barrels'); trough(-45, 32.5, 0); hitch(-24.6, 32.5, 0); barrels(-39, 31.2, [[0, 0], [1, 0]], [0x7a5a3a, 0x8a6a42]); barrels(-53.4, 41.6, [[0, 0], [0.3, 1.1]], [0x7a5a3a, 0x8a6a42]); crate(-28.2, 31.2, 1.1, 1, 0.4); hay(-19.6, 38.6, 0.4); bench(-13.6, 29.4, -Math.PI / 2);
      for (const [x, z, r, k] of [[-66, 42.4, 0.1, 1], [-62.6, 43.4, -0.1, 0], [-65.2, 46.8, 0.2, 1], [-60.8, 47.6, 0, 0], [-57.4, 45, 0.1, 1]]) grave(x, z, r, k, 0x9a8a72); deadTree(-67.6, 38.6, 1.1);
      deadTree(-60, 20.6, 1); boulder(-64.6, 24, 1.8, 1.7, ROCK); sandbags(-52.4, 14.6, 4, 0.2); sandbags(-36, 12, 4, -0.3); boulder(-27.4, 14.6, 1.6, 1.5, ROCK); hoodoo(-19.6, 8.4, 0.9);
      // ---- the village ----
      H = ruin(-3, 23.6, 10, 9, { n: [[3, 2.6], [2, 0.95], [5, 2.6]], s: [[2, 2.6], [4.4, 0], [3.6, 2.4]], w: [[3.4, 2.6], [4.4, 0], [1.2, 2.6]], e: [[3.5, 2.6], [2, 0.95], [3.5, 2.6]] }, adobe, 0xa8794e);
      furnish(H, ['hearth', 3.2, -3.8, 0, 0xb8835a], ['bed', -3.4, -3.6, 0, 0x3f6f7a], ['rug', 0.6, 0.6, 0, 0xa83f2e, 0xe0b04a]); jars(3.6, 26, 3);
      H = ruin(2, 43, 12, 9, { n: [[2, 2.6], [2, 0.95], [1.8, 2.4], [4.4, 0], [1.8, 2.6]], s: [[4, 2.6], [2, 0.95], [6, 2.4]], w: [[2.4, 2.6], [4.4, 0], [2.2, 2.6]], e: [[4.4, 0], [4.6, 2.6]] }, pale, 0xb08258);
      furnish(H, ['table', -2.6, 2.9], ['shelf', 1.4, 4.1, 180, 0x7a5636], ['rug', 1.6, 0, 20, 0x2f6f7a, 0xe8c88a], ['bed', 4.6, 2.6, -90, 0xc8703a]);
      H = ruin(23, 44.8, 11, 7.4, { n: [[2.4, 2.4], [4.4, 0], [2.2, 2.6], [2, 0.95]], s: [[11, 2.6]], w: [[7.4, 2.6]], e: [[1.6, 2.4], [4.4, 0], [1.4, 2.6]] }, adobe, 0xa07048);
      furnish(H, ['shelf', -4.6, 3.2, 180], ['tub', -4.2, -0.6]); jars(26.6, 47, 2); well(1.4, 32.8, 0xb8835a); oven(13.4, 38.4, 0.5); jars(9, 21, 4); awning(12.7, 45.4, 0, 4.6, 3.6, 0xb8442f, 0xe6d6b0); stall(-9.6, 30.6, 0.3, 0x2f7f8a, 0xf0e2c0);
      fence([[-16.2, 39.4], [-16.2, 47]], { h: 1.05, color: WOOD }); stalks(-15.2, 40.4, 10, 5);
      // The terraces: ladders from one roof to the next, and a wall to look over.
      wall(19.6, 22.7, [[2.2, 1.9], [2, 0.95], [2.2, 2.2]], 0, pale, -1); wall(29.4, 28.7, [[2.2, 2.2], [2, 0.95], [2, 2]], 0, adobe, -1); wall(33.3, 32.6, [[2.2, 1.9], [2, 0.95]], -Math.PI / 2, adobe, -1);
      block(17.4, 34, 3.2, 1.5, 2.6, 0xc08a5c); solid(17.4, 34, 3.2, 2.6, 1.5); block(17.4, 34, 3.4, 0.18, 2.8, 0xe0b482, 0, 1.5); ladder(27.4, 36.1, 0, 3.4); ladder(14.9, 31.6, -Math.PI / 2, 2); ladder(34.1, 34.4, Math.PI / 2, 3.4); jars(28.6, 26.9, 3); oven(26.4, 26.9, Math.PI); garland([20, 4.6, 28.6], [32, 6.2, 29], [0xc8342a, 0xb82a22], { sag: 0.5, size: 0.24 }); pole(20, 28.6, 2.6, WOOD, 0.1); pole(32, 29.6, 2.8, WOOD, 0.1);
      // ---- the south bank ----
      wall(3.4, 13.8, [[2.6, 1.9], [2.4, 0.95], [2.2, 2.4]], 0.25, dark, -1); sandbags(-16.4, 11, 4, 0.2); boulder(-3.6, 9.8, 1.4, 1.3, ROCK); hoodoo(13, 16.6, 0.8); boulder(35.4, 14.8, 1.9, 1.8, ROCK); sandbags(26, 17.4, 4, 0);
      // ---- the last train ----
      rails(line, { bed: 0x8f7356 }); locomotive(48, 14.8, Math.PI / 2, 0x2f4a3f, 0xb8442f); wagon(48, 23.4, Math.PI / 2, 'coach', 0x8a3a2e); wagon(48, 36.4, Math.PI / 2 - 0.02, 'open', 0x7a5636, 0x9a7048); watertower(42, 12, { rot: 0 });
      H = ruin(64, 15, 8, 13, { n: [[3, 2.6], [2, 0.95], [3, 2.6]], s: [[8, 2.7]], w: [[2.2, 2.8], [4.4, 0], [2, 2.8], [2, 0.95], [2.4, 2.6]], e: [[4, 2.6], [2, 0.95], [7, 2.8]] }, plank, 0x8a6a48);
      furnish(H, ['counter', 1.6, 3.6, 180], ['locker', 3.4, -2.6, -90, 0x5a6f6a], ['stove', 3, -5.6, 0]); sign(piece(59.6, 12.8, -Math.PI / 2), 'STATION', 0, 0.16, 2.8, { size: 0.8, color: 0x3f5a4a }); bench(58.8, 21.4, -Math.PI / 2); crate(54.4, 7.6, 1.2, 1, 0.1); barrels(54.4, 21.6, [[0, 0], [0, 1.1]], [0x7a5a3a]); lamp(53.6, 13.4, { h: 3.6 });
      telegraph([[43.6, -47], [43.6, -33], [43.4, -18], [43.4, -6.6 - 3]]); telegraph([[43.8, 4.6], [43.8, 18.6], [44.2, 32], [45.4, 47]]);
      // ---- oil, in the corner ----
      donkey(60.6, 42.6, 0.5); rig(66, 33.6); silo(57.4, 47.2, 1.7, 3, 0xa8886a); pipe([[59.4, 47.4], [66.8, 47.4], [66.8, 37]], 0.22, 0.5, 0x8a7a66); barrels(55.4, 38.6, [[0, 0], [1, 0.2], [0.3, 1]], [0x3a3432, 0x6a3a2a]); boulder(38, 48, 1.4, 1.3, ROCK); hoodoo(32.6, 46, 0.8);
      // ---- what grows, what lies about ----
      for (const [x, z, k] of [[36.4, -23.4, 1.1], [-40, -30, 1.1], [-13, -30, 1], [55.6, -15.4, 1], [-66, 19, 1.1], [12.8, 11.6, 1], [40, 34.6, 1.1], [-38.6, 17.4, 0.9], [66.8, 28.6, 1], [-20, -36.6, 1], [27, -45.6, 1.2], [60, -7 + 4.4, 0.9], [-9, 47.6, 1], [13.6, 47.8, 0.9], [-68, -44, 1]]) cactus(x, z, k);
      for (const [x, z, r] of [[69, -20, 1.3], [68, -14, 1.7], [16.4, -45.4, 1.5], [36, 9.8, 1], [-68, 28.6, 1.4], [41.6, 48.4, 1.1]]) boulder(x, z, r, r * 0.95, (x | 0) % 2 ? ROCK : 0xa86844);
      for (const [x, z] of [[-30, -17], [22, -15], [-12, 17.6], [36, 33], [-62, -4], [55, -29]]) skull(x, z, x);
      // Spires left standing in the gorge, and stones in the creek.
      for (const [x, z, h, r] of [[-60, 8.4, 6.4, 1.3], [-24, -4.4, 7.4, 1.2], [12, 5.4, 8, 1.4], [31, 6, 5.8, 1.2], [66, -10.6, 7, 1.3]]) { cyl(x, -7 + h / 2, z, r * 0.42, r, h, RED, 7); cyl(x, -7 + h + 0.2, z, r * 0.7, r * 0.5, 0.6, shade(RED, 1.15), 7); }
      for (let i = 0; i < 26; i++) { const t = -66 + i * 5.2, k = [[-66, 10], [-46, 2], [-28, -4], [-10, -3], [8, 4], [24, 8], [40, 2], [57, -8.4], [70, -11]]; let z = 0; for (let q = 1; q < k.length; q++) if (t >= k[q - 1][0]) z = lerp(k[q - 1][1], k[q][1], c01((t - k[q - 1][0]) / (k[q][0] - k[q - 1][0]))); const s = mrand(0.4, 1); addMesh(lumpGeo[0], std(shade(RED, mrand(0.7, 1))), t, -6.7, z + mrand(-2.4, 2.4), false).scale.set(s, s * 0.8, s); }
      buttes(20);
      const cacti = std(0x4f7a3a);
      scatter(110, 26, [
        { geo: new THREE.CylinderGeometry(0.3, 0.34, 1, 7), mat: cacti, at: s => ({ y: s * 1.2, sx: s, sy: s * 2.4, sz: s }) },
        { geo: new THREE.CylinderGeometry(0.2, 0.2, 1, 6), mat: cacti, at: s => ({ y: s * 1.5, dx: s * 0.5, sx: s, sy: s * 1.1, sz: s }) },
      ], ARENA + 60);
      scatter(90, 5, [{ geo: new THREE.DodecahedronGeometry(1, 0), mat: std(0x8f5236), at: s => ({ y: 0.3 * s, sx: s * 1.4, sy: s * 0.8, sz: s * 1.2 }) }], ARENA + 60);
    },
    zones: {
      2: sidesAt({
        at: [[-59, 35, -40, 35], [59, -42, 44, -30]], flags: [[-20, 25], [15.6, -31]],
        points: [spot('Arch', -46, -11), spot('Square', 8.4, 34), spot('Mesa', 21.4, -30), spot('Station', 57, 15)],
      }),
      3: sidesAt({
        at: [[-59, 35, -40, 35], [59, -42, 44, -30], [40, 42.6, 14, 38]], flags: [[-20, 25], [15.6, -31], [29.4, 33]],
        points: [spot('Arch', -46, -11), spot('Mesa', 21.4, -30), spot('Square', 8.4, 34), spot('Station', 57, 15)],
      }),
      4: sidesAt({
        at: [[-59, 35, -40, 35], [59, -42, 44, -30], [40, 42.6, 14, 38], [-36, -41, -20, -20]], flags: [[-20, 25], [15.6, -31], [56.6, 11], [-60.4, -5.4]],
        points: [spot('Arch', -46, -11), spot('Mesa', 21.4, -30), spot('Square', 8.4, 34), spot('Station', 57, 15)],
      }),
    },
  });
}
