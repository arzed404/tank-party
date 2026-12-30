'use strict';
// Green Atoll: three islands round a lagoon, and nothing but bridges between them. In the
// lagoon the broken tower on its islet, the sandbank with the cross on it and a village on
// stilts; round about a temple, an old plantation, a row of stone heads and a ship that
// broke in two and can be driven through.
{
  const SAND = 0xe0cf98, WOOD = 0x9a7446, DARK = 0x5a4028, STRAW = 0xc9a85a, LEAF = 0x4f8a3c, MOSS = 0x5f7f3c, STONE = 0x8d8670;
  const stone = { c: STONE, cap: 0xc4b994 }, bamboo = { c: 0xb8965a, kind: 'boards', thick: 0.5 }, tarred = { c: 0x7d5a3a, kind: 'boards', thick: 0.5 }, white = { c: 0xe0d8c2, kind: 'plaster', beam: 0x6a4a30, shutter: 0x3f7f86 }, posts = { c: 0x9a7a4a, kind: 'logs' };
  const terrace = { top: 0xa9a083, side: 0x6c6652, trim: 0xe0d5ac, ramp: 0x9d9478, band: 0x575240 }, timber = { top: 0x9a7650, side: 0x5a4028, trim: 0xd9bf8a, band: 0x3f2c1a, ramp: 0x8a6846, face: 'timber' };
  const coast = lake([[-66, -30], [-62, -42], [-46, -46], [-28, -44], [-10, -46.5], [10, -44.6], [28, -46], [46, -45], [60, -43], [65.6, -30], [62.6, -12], [59.4, 2], [61, 13], [67.4, 24], [65.6, 39], [57, 46.6], [40, 46.4], [22, 47], [4, 45.4], [-14, 46.4], [-34, 46.2], [-52, 45.6], [-63, 40], [-66.6, 24], [-63.4, 8], [-66.4, -12]], 0.9);
  const lagoon = lake([[-31, -5], [-26, -16], [-12, -21.4], [4, -20.6], [18, -20], [27.4, -11], [28.4, 2], [21, 11.4], [8, 14.4], [-9, 13.8], [-23, 10.4]], 0.7);
  const sounds = either(stream([[-29, -5, 8], [-38, -3, 8], [-52, 4.4, 8.4], [-80, 9, 12]], 0.5), stream([[22, -13, 8], [27.4, -24, 8], [33, -38, 8.6], [37, -60, 12]], 0.5), stream([[20, 9, 7], [31, 18, 7], [41.4, 28, 7], [49, 40, 8], [56, 64, 12]], 0.5));
  const islets = either(lake([[-18.4, 0], [-15, -6.4], [-9, -7.8], [-3.6, -4.4], [-2.4, 2], [-6, 7.2], [-13.4, 7]], 0.5), lake([[8.2, 5], [10.6, 0.6], [15.6, 0], [19.6, 4], [18, 9], [12.4, 10]], 0.5));
  const isles = either(without(coast, lagoon, sounds), islets), dry = (x, z) => -shoreAt(x, z);
  const ways = [
    [[-55, -36], [-46, -34], [-34, -39], [-14, -40.6], [6, -40.4], [22, -40], [40, -40], [50, -36]], [[-55, -36], [-56, -20], [-54, -2], [-54, 12], [-55, 28], [-57, 38]], [[-47, -33], [-36, -26], [-36, 2], [-34, 14], [-54, 14]], [[-36, -26], [-12, -25], [8, -24.6], [26, -21], [36, -18]],
    [[-34, 14], [-9, 17], [0, 17.6], [16, 19], [32, 17.6], [42, 12]], [[-55, 28], [-34, 34], [-20, 33]], [[20, 33], [34, 33], [48, 35.4], [58, 26]], [[36, -18], [38, -6], [36, 5], [42, 12], [56, 22]], [[46, -27], [38, -18]], [[46, -27], [54, -32], [56, -38]], [[38, 5], [50, 3], [62, 3]], [[-9, 17], [-9, 4]], [[-4, 3], [22, 5], [36, 5]], [[8, -24], [8.4, -10]],
  ];

  // A great stone face, set up to look at whoever comes.
  function head(x, z, rot = 0, k = 1, hat = false) {
    const P = piece(x, z, rot), c = shade(0x7b776b, mrand(0.9, 1.1)), y = 0.45, tip = mrand(-0.05, 0.05);
    P.box(0, 0, 2.1 * k, y, 1.9 * k, 0x5f5c52); P.box(0, 0, 1.6 * k, 1.1 * k, 1.2 * k, shade(c, 0.92), y);
    P.slab(0, 0.02, 1.24 * k, 2.6 * k, 1.12 * k, c, y + 2.1 * k, tip, 0.06); P.box(0, 0.58 * k, 1.3 * k, 0.32 * k, 0.36 * k, shade(c, 1.1), y + 2.55 * k);
    P.box(0, 0.7 * k, 0.32 * k, 0.95 * k, 0.4 * k, shade(c, 1.14), y + 1.66 * k); P.box(0, 0.62 * k, 0.74 * k, 0.16 * k, 0.24 * k, shade(c, 0.78), y + 1.34 * k); P.box(0, 0.54 * k, 0.94 * k, 0.36 * k, 0.3 * k, shade(c, 1.04), y + 0.86 * k);
    for (const s of [-1, 1]) { P.box(s * 0.36 * k, 0.6 * k, 0.32 * k, 0.2 * k, 0.1, 0x35332e, y + 2.32 * k, 0, false); P.box(s * 0.68 * k, 0, 0.16 * k, 1.25 * k, 0.42 * k, shade(c, 0.86), y + 1.4 * k); }
    if (hat) P.tube(0, 0, 0.6 * k, 0.68 * k, 0.62 * k, 0x9a4f38, y + 3.4 * k, 9); P.ball(-0.4 * k, -0.2 * k, 0.4 * k, MOSS, y + 3.3 * k, 0.5);
    onFloor(A => A.blobs(5, 0.6, 1.3, [0x4f7a34, 0x7d9a4a], 0.5, null, { at: [x, z, 1.8] })); P.solid(0, 0, 2 * k, 1.8 * k, 3.3 * k + y);
  }
  // One half of a ship that did not make it into the lagoon: the bow, or the stern with its cabin.
  function hull(x, z, rot, bow) {
    const P = piece(x, z, rot, 0), paint = 0x6d4a34, at = (u, v, y) => { const [a, b] = P.at(u, v); return [a, y, b]; };
    const line = bow ? [[-5, 1], [0.5, 1], [3.6, 0.74], [5.8, 0.36], [7.2, 0.05]] : [[-5.6, 0.78], [-3.4, 0.95], [0, 1], [5, 1]], up = u => (bow ? Math.max(0, u) ** 2 * 0.026 : Math.max(0, -u - 1) ** 2 * 0.05);
    for (const s of [-1, 1]) for (const [v, y, c] of [[1.2, 0.3, 0x3a2d24], [1.95, 1, paint], [2.4, 1.72, shade(paint, 1.14)], [2.6, 2.44, shade(paint, 0.92)], [2.66, 3.12, 0xb79a5e]]) for (let i = 1; i < line.length; i++) { const [u0, k0] = line[i - 1], [u1, k1] = line[i]; bar(at(u0, s * v * k0, y + up(u0)), at(u1, s * v * k1, y + up(u1)), 0.2, shade(c, mrand(0.94, 1.06)), 0.76); }
    for (let u = -4.6; u < (bow ? 4 : 5); u += 1.35) { const k = bow ? clamp(1.12 - u * 0.12, 0.3, 1) : 1; for (const s of [-1, 1]) { bar(at(u, 0, 0.2), at(u, s * 1.5 * k, 0.55), 0.2, 0x3f2f24); bar(at(u, s * 1.5 * k, 0.5), at(u, s * 2.44 * k, 3.4 + up(u) + mrand(0, 0.6)), 0.2, 0x3f2f24); } }
    P.box(0, 0, bow ? 11.4 : 10.4, 0.4, 0.4, 0x3a2d24);
    const end = bow ? -5 : 5, out = bow ? -1 : 1;                                             // splintered where she broke
    for (const s of [-1, 1]) for (const y of [0.9, 1.6, 2.3, 3]) { const l = mrand(0.3, 1.1); bar(at(end, s * (1.9 + y * 0.22), y), at(end + out * l, s * (1.9 + y * 0.22 + mrand(-0.2, 0.3)), y + mrand(-0.2, 0.3)), 0.14, shade(paint, mrand(0.8, 1.3)), 0.4); }
    if (bow) { P.box(-1.4, 0, 7, 0.16, 4.7, WOOD, 2.5); P.box(3.6, 0, 3.4, 0.16, 2.8, WOOD, 2.72); bar(at(5.6, 0, 4.1), at(10.4, 0, 5.9), 0.26, DARK); P.tube(0.6, 0, 0.17, 0.26, 7, DARK, 2.4, 7); bar(at(0.6, -2.6, 7.6), at(0.6, 2.6, 8.2), 0.16, DARK); P.slab(0.75, 0.3, 0.06, 2.6, 3.4, 0xd9cfae, 6.3, 0, 0.12); P.solid(-2.2, 0, 6, 5.2, 3.7); P.solid(2.4, 0, 3.4, 4.2, 3.7); P.solid(5.4, 0, 3, 1.9, 4); }
    else { P.box(1.4, 0, 6.4, 0.16, 4.8, WOOD, 2.5); P.box(-3.7, 0, 3.6, 2, 4.5, shade(paint, 1.2), 2.6); P.box(-3.7, 0, 3.9, 0.2, 4.8, 0xb79a5e, 4.6); for (const v of [-1.4, 0, 1.4]) P.box(-5.54, v, 0.1, 0.8, 0.8, glow(0xffd98a), 3.2, 0, false); for (const v of [-2.28, 2.28]) for (const u of [-4.6, -3]) P.box(u, v, 0.7, 0.7, 0.08, 0x2a2420, 3.2, 0, false); P.box(-5.2, 0, 0.14, 0.7, 4.8, 0xb79a5e, 4.8); bar(at(1.6, -0.4, 2.4), at(3.4, 4.6, 6.6), 0.4, DARK); P.solid(-0.2, 0, 10.6, 5.2, 3.6); P.solid(-3.7, 0, 3.6, 4.6, 4.9); }
    onFloor(A => A.turned(x, z, rot, () => { A.blob(0, 0, 5, 0xb39d68, 0.6, { wide: 1.5 }); for (let i = 0; i < 12; i++) A.turned(A.rnd(-7, 7), A.rnd(-5, 5), A.rnd(0, 3), () => A.area(-A.rnd(0.4, 1.1), -0.1, 0.8, 0.1, 0x6a4e36, 0.8)); }));
  }
  function seaplane(x, z, rot) {
    const P = piece(x, z, rot, -0.55), c = 0xe8e0cc, red = 0xc8463a;
    for (const v of [-1.35, 1.35]) { P.box(0.2, v, 4.6, 0.5, 0.66, 0xb9bec2, 0); P.slab(2.7, v, 0.9, 0.42, 0.6, 0xb9bec2, 0.36, 0.35); for (const u of [-0.9, 1.3]) P.box(u, v * 0.8, 0.12, 1.1, 0.12, 0x6a6f74, 0.45); }
    P.box(0.4, 0, 4.4, 1.3, 1.24, c, 1.4); P.slab(-3.1, 0, 3.2, 0.9, 0.8, c, 2.24, -0.08); P.box(1.1, 0, 1.5, 0.62, 1.14, 0x2f3d47, 2.62); P.box(0.4, 0, 4.42, 0.24, 1.28, red, 1.8, 0, false); P.roll(2.9, 0, 0.6, 0.9, 0x3a3e42, 2.05); P.box(3.5, 0, 0.08, 2.3, 0.2, DARK, 0.95, 0.4);
    P.box(0.8, 0, 1.5, 0.16, 10.6, c, 3.3); for (const v of [-4.4, 4.4]) P.box(0.8, v, 1.52, 0.18, 1.4, red, 3.29, 0, false); for (const v of [-1, 1]) { const a = P.at(0.8, v * 3.2), b = P.at(0.6, v * 0.6); bar([a[0], P.base + 3.3, a[1]], [b[0], P.base + 1.7, b[1]], 0.09, 0x6a6f74); }
    P.box(-4.5, 0, 1, 1.5, 0.12, red, 2.3); P.box(-4.4, 0, 0.9, 0.12, 3, c, 2.4); P.solid(-0.4, 0, 7.6, 1.6, 3.2);
  }
  function canoe(x, z, rot, c = 0x9a5a34) {
    const P = piece(x, z, rot, Math.max(-0.5, groundHeight(x, z)));
    P.box(0, 0, 3.8, 0.46, 0.72, c, 0.05); for (const s of [-1, 1]) P.slab(s * 2.3, 0, 1.3, 0.42, 0.5, shade(c, 1.12), 0.42, s * 0.3); P.box(0, 0, 3.4, 0.04, 0.5, 0x33261a, 0.52, 0, false); for (const u of [-0.9, 0, 0.9]) P.box(u, 0, 0.2, 0.06, 0.7, STRAW, 0.52);
    for (const u of [-1, 1]) P.box(u, 0.8, 0.1, 0.1, 2.1, DARK, 0.5); P.roll(0, 1.75, 0.13, 3.4, STRAW, 0.2); if (P.base > -0.1) { P.solid(0, 0, 5, 0.9, 0.8); P.solid(0, 1.5, 3.4, 0.6, 0.6); }
  }
  function totem(x, z, rot, n = 4) {
    const P = piece(x, z, rot), c = [0xb8442f, 0x3f7f86, 0xd9a83a, 0x6a8a3a, 0x8a5a34];
    P.tube(0, 0, 0.5, 0.62, 0.4, STONE, 0, 8); for (let i = 0; i < n; i++) { const y = 0.4 + i * 0.95, q = c[(i + (x | 0) + 9) % 5]; P.box(0, 0, 0.8, 0.9, 0.7, q, y); P.box(0, 0.38, 0.62, 0.18, 0.12, shade(q, 1.35), y + 0.18, 0, false); for (const s of [-1, 1]) P.box(s * 0.2, 0.37, 0.18, 0.18, 0.08, 0xf5efd8, y + 0.52, 0, false); if (i % 2) for (const s of [-1, 1]) P.slab(s * 0.8, 0, 0.9, 0.3, 0.12, shade(q, 0.8), y + 0.5, s * 0.4); else P.box(0, 0.48, 0.16, 0.3, 0.2, shade(q, 0.7), y + 0.36); }
    P.tube(0, 0, 0, 0.6, 0.5, STRAW, 0.4 + n * 0.95, 7); P.post(0, 0, 0.6, n * 0.95 + 0.5);
  }
  function torch(x, z) { const P = piece(x, z); P.tube(0, 0, 0.06, 0.09, 2.2, DARK, 0, 5); P.tube(0, 0, 0.2, 0.12, 0.34, STRAW, 2.1, 6); P.tube(0, 0, 0, 0.17, 0.55, glow(0xffa63a), 2.42, 5, false); onFloor(A => A.stain(x, z, 3, 0xffb45a, 0.16)); P.post(0, 0, 0.22, 2.4); }
  // A roof of straw that has come down in one piece.
  function thatch(x, z, rot, w = 4, d = 3.4) {
    const P = piece(x, z, rot); for (const s of [-1, 1]) for (let i = 0; i < 4; i++) P.slab(s * w * (0.12 + i * 0.1), mrand(-0.1, 0.1), w * 0.2, 0.3, d * (1 - i * 0.04), shade(STRAW, mrand(0.82, 1.08)), 1.42 - i * 0.36, -s * 0.72);
    P.roll(0, 0, 0.16, d + 0.7, DARK, 1.62, true, 6); P.solid(0, 0, w * 0.9, d, 1.3); onFloor(A => A.blobs(6, 0.5, 1.2, [0xcdb06a], 0.5, null, { at: [x, z, w * 0.6] }));
  }
  // Fish, or nets, hung up to dry.
  function rack(x, z, rot, net = false) { const P = piece(x, z, rot); for (const u of [-1.7, 1.7]) P.box(u, 0, 0.14, 2, 0.14, DARK); P.box(0, 0, 3.8, 0.12, 0.12, WOOD, 1.86); if (net) { P.box(0, 0, 3.2, 1.3, 0.05, 0x5f8a86, 0.5); for (let u = -1.4; u <= 1.5; u += 0.7) P.ball(u, 0, 0.12, 0xd9702a, 0.5); } else for (let u = -1.4; u <= 1.5; u += 0.4) P.slab(u, 0, 0.22, 0.75, 0.08, u * 10 % 2 ? 0x9fb4bc : 0xb8a88a, 1.42, 0.1); P.solid(0, 0, 3.6, 0.4, 1.7); }
  const pineapple = (x, z) => { const P = piece(x, z, x * 3 + z); for (let i = 0; i < 5; i++) { const a = i * TAU / 5, m = P.slab(Math.cos(a) * 0.2, -Math.sin(a) * 0.2, 0.62, 0.05, 0.16, i % 2 ? 0x5f9a5a : 0x4a8050, 0.28, 0.75, 0, a); m.castShadow = false; } P.ball(0, 0, 0.16, 0xd9942e, 0.42, 1.4); };
  // What else there is in this sea.
  function isle(x, z, r) {
    addMesh(lumpGeo[1], std(SAND), x, -1.4, z, false).scale.set(r * 1.5, r * 0.16 + 1, r * 1.2); addMesh(lumpGeo[1], std(shade(LEAF, mrand(0.8, 1.05))), x, -0.6, z, false).scale.set(r * 1.15, r * 0.4 + 1, r * 0.95); addMesh(lumpGeo[0], std(shade(LEAF, 0.8)), x + r * 0.3, 0.4, z, false).scale.set(r * 0.6, r * 0.62 + 1, r * 0.55);
    for (let i = 0; i < 4; i++) { const a = mrand(0, TAU), px = x + Math.sin(a) * r * 1.1, pz = z + Math.cos(a) * r * 0.9, h = mrand(4.5, 7); cyl(px, h / 2, pz, 0.14, 0.26, h, 0x6b4a32, 5, false); for (let k = 0; k < 5; k++) { const m = addMesh(unitBox, std(k % 2 ? 0x3f7f3a : 0x4d8f41), px + Math.cos(k * 1.257) * 1.2, h - 0.2, pz - Math.sin(k * 1.257) * 1.2, false); m.scale.set(2.6, 0.08, 0.7); m.rotation.set(0, k * 1.257, -0.4, 'YXZ'); } }
  }

  arena({
    key: 'atoll', name: 'Green Atoll', blurb: 'Three islands round a lagoon with only bridges between them: a broken tower on its islet, a village on stilts, a temple and a ship to drive through',
    card: ['#2e9fc4', '#e2d29c', '#6a9c52'],
    sky: 0xb4def0, zenith: 0x2a86c8, hemi: [0xf0f8ff, 0x55703e, 0.64], sun: [0xfff2d4, 0.86], sunAt: [-0.42, 1, 0.5],
    look: { top: 0xb0a78c, side: 0x6c6453, trim: 0xf0dfae, ramp: 0x9d9379, chevron: 0x4c4535, band: 0x80775f, deck: 0xa07a50, rail: 0x5a4028 },
    water: [[-0.55, 0x36a9c9, 'water', null, 0.7]], bank: [0xd2c088, 0x8f8158], grain: 'grass',
    spawns: [[-57, -36], [58, 24], [-57, 36], [56, -37], [-9, 0], [36, 2], [16, 30], [-43, 31.2]],
    land() {
      terrain.rim = () => 0;
      land.shore(1.7, (x, z) => -isles(x, z));
      land.over(-54, 5, 6, 'z'); land.over(-36, -3.6, 5, 'z'); land.over(27, -21, 5, 'x'); land.over(33.6, -40, 6, 'x'); land.over(31.4, 17.6, 5.4, 'x'); land.over(46.4, 35.4, 5.6, 'x');
      land.over(-9, 11, 5, 'z'); land.over(3, 3.4, 4.6, 'x'); land.over(24.4, 5, 5, 'x');
      const mole = { deck: 0xa8845a, rail: 0x7a5a3a, span: 'plank' };
      land.bridge(-2, -22.4, 18.6, -7.4, 'x', { ...mole, span: 'mole' }); land.bridge(11, -7.4, 15.4, 1.6, 'z'); land.bridge(58, 0.6, 72, 5.4, 'x');
      land.deck(-10, 26, 10, 40, 1.6, terrace); land.deck(-5.4, 33, 5.4, 40, 3.3, terrace); land.ramp(-2.8, 28, 2.8, 33, '+z', 3.3, terrace, 1.6);
      land.ramp(-3.6, 19.4, 3.6, 26, '+z', 1.6, terrace); land.ramp(-17, 29.6, -10, 35.4, '+x', 1.6, terrace); land.ramp(10, 29.6, 17, 35.4, '-x', 1.6, terrace);
      land.deck(-52, -22, -42, -12, 2.8, timber); land.ramp(-42, -20.4, -33, -14.4, '-x', 2.8, timber); land.ramp(-50.2, -31, -44.2, -22, '+z', 2.8, timber);
    },
    paint(c, x, z, y, d, n) {
      const q = dry(x, z);
      if (q < 0) return paintCol(c, 0xd8cd96, n, 0.05).lerp(new THREE.Color(0x3f8f9a), smooth(c01(-q / 3.6)) * 0.55).lerp(new THREE.Color(0x1f5f86), smooth(c01((-q - 2.6) / 3.6)));
      paintCol(c, 0x629448, n, 0.18).lerp(new THREE.Color(0x4c7c3a), smooth(c01(noise2(x * 0.8, z * 0.8 + 3) * 1.8 - 0.5)) * 0.7);
      return c.lerp(new THREE.Color(SAND), 1 - smooth(c01((q - 2.4 - noise2(x * 1.6, z * 1.6) * 1.8) / 1.8)));
    },
    art(A) {
      const green = (x, z) => dry(x, z) > 5 && !ways.some(p => near(x, z, p, 2.6)), beach = (x, z) => { const q = dry(x, z); return q > 0.3 && q < 3.4; };
      A.blobs(120, 0.7, 2.6, [0x77a852, 0x4b7a36, 0x86b05a], 0.45, green); A.blobs(40, 0.5, 1.5, [0x8a7a4a, 0x6d5f3a], 0.4, green);
      for (const p of ways) A.path(p, 3.8, 0xc4a970, { alpha: 0.85 }); for (const p of ways) A.tracks(p, 0x5a4626, 0.16, 1.7);
      A.grass(15000, [0x3f6f2e, 0x7fb352, 0x588c3e, 0xa5c86a], green, 0.5); A.specks(700, 0.12, 0.22, [0xf5f0e0, 0xf0c33a, 0xe06a7a, 0xb05ad0], 0.85, green);
      A.specks(5200, 0.06, 0.16, [0xf5ecc8, 0xb8a268, 0xcbb880], 0.6, beach); A.specks(260, 0.16, 0.3, [0xf5e8e0, 0xe08a6a, 0xd9705a], 0.8, beach);       // shells
      // Rows in the plantation, the cross on the sandbank, the ring where they danced.
      for (let i = 0; i < 6; i++) { A.line([[-3, -44 + i * 2.1], [9.4, -44 + i * 2.1]], 1.2, 0x7a5a38, { alpha: 0.75 }); A.line([[-3, -44.5 + i * 2.1], [9.4, -44.5 + i * 2.1]], 0.16, 0x4a3520, { alpha: 0.5 }); }
      for (const s of [-1, 1]) A.line([[12.5, 5 - 1.7 * s], [15.9, 5 + 1.7 * s]], 0.7, 0xb8342a, { alpha: 0.85, cap: 'round' }); A.line([[17.6, 1.6], [16.2, 2.6], [15.6, 3.8]], 0.24, 0xb8342a, { alpha: 0.7, dash: [0.5, 0.5], round: true });
      A.ring(-22, 22.6, 4.4, 0.8, 0xc9b27c, 0.6); A.ring(-22, 22.6, 2.6, 0.16, 0xf0e2b8, 0.5);
      A.paving(0, 0, 0, 0, { size: 0.9, colors: [0x9a927a, 0x8a8269, 0xaca488], gap: 0x5f6a40, alpha: 0.75, shape: g => { g.rect(-6, 16.6, 12, 3); g.rect(-19.4, 29, 2.8, 7); g.rect(16.6, 29, 2.8, 7); } });
      for (const [x, z] of [[-7, 28.4], [6.6, 37.6], [-8.4, 38.4], [8.4, 27.6], [-3.6, 38.6]]) A.blobs(4, 0.4, 1.1, [MOSS, 0x7d9a4a], 0.55, null, { at: [x, z, 1.2] });
      A.slabs(-9.7, 26.3, 9.7, 39.7, 1.7, 0xa9a083, 0xa1987b, { line: 0x6f684f, alpha: 0.8 }); A.ring(0, 36.6, 2.2, 0.3, 0x8a5a34, 0.5); A.stain(-22, -23.4, 4, 0x000000, 0.12);
      A.bank(1.5, 0xb39d66, 0.5);
    },
    bed(A) {
      A.bank(7, 0xe2d6a0, 0.18); A.bank(3.8, 0xe6daa6, 0.3); A.bank(1.8, 0xefe6c0, 0.4);
      const deep = (x, z) => dry(x, z) < -1.6 && dry(x, z) > -6; A.blobs(70, 0.5, 1.7, [0xd9705a, 0xe0a04a, 0x8a5aa0, 0xd96a8a], 0.5, (x, z) => dry(x, z) < -1.6 && dry(x, z) > -5); A.blobs(80, 0.8, 2.6, [0x2f7f7a, 0x2a6f5f], 0.4, deep); A.specks(900, 0.1, 0.3, [0xf0e6c0, 0x2a5f5a], 0.5, deep);
      A.bank(0.42, 0xffffff, 0.75);
    },
    build() {
      let H;
      // ---- the broken tower on its islet ----
      tower(-13.4, 2.6, 1.8, 5.6, STONE, 0xc4b994); wall(-10, -5, [[2.6, 2.8], [2, 0.95], [2.6, 2.3]], 0.1, stone, -1); wall(-15.2, -1.6, [[2, 1.9], [2, 0.95]], -Math.PI / 2 + 0.2, stone, -1); wall(-3.7, -1.4, [[2.2, 0.95], [2, 2.2]], -Math.PI / 2 - 0.15, stone, 1);
      palm(-15, -3.6, 0.9); torch(-5.6, 5.4); boulder(-6.2, -4.6, 0.9, 0.8, 0x7d7f78, MOSS); crate(-12.2, -2.6, 1.2, 1, 0.3);
      // ---- where the cross is ----
      palm(17.4, 7.4, 0.9); palm(11.2, 8.4, 0.8); barrels(17.6, 2.2, [[0, 0]], [0x8a5a34]); crate(10.4, 6.6, 1.1, 1, 0.5, 0x8a5a34);
      // ---- the village on stilts ----
      H = ruin(2.4, -16, 8, 7, { n: [[2, 2.4], [2, 0.95], [4, 2.5]], s: [[1.8, 2.4], [4.4, 0], [1.8, 2.2]], w: [[2.4, 2.4], [2, 0.95], [2.6, 2.4]], e: [[1.3, 2.4], [4.4, 0], [1.3, 2.4]] }, bamboo, 0); furnish(H, ['bed', -2.6, -2.5, 0, 0x3f7f86], ['stove', -3.2, 2.3, 90]);
      H = ruin(14, -15.8, 7.6, 7.4, { n: [[7.6, 2.5]], s: [[2, 2.4], [2, 0.95], [3.6, 2.4]], w: [[1.5, 2.4], [4.4, 0], [1.5, 2.2]], e: [[2.6, 2.4], [2, 0.95], [2.8, 2.4]] }, bamboo, 0); furnish(H, ['shelf', 2.4, -3.2, 0], ['table', 2.2, 2.2]);
      rack(5.4, -8.2, 0, true); crate(-1, -8.6, 1.1, 1, 0.2); barrels(17.6, -8.6, [[0, 0]], [0x3f7f86]); torch(-1.2, -21.4); torch(17.8, -21.2); torch(15.9, -8.2); boat(20.6, -12, 1.3, 0x3f7f86); canoe(-5.4, -14, 1.7); boat(20.8, -6.4, 0.6, 0xc8803a, { mast: true });
      // ---- the temple ----
      for (const [x, z, h] of [[-8.6, 27.4, 3.4], [-8.6, 38.4, 2.2], [8.6, 27.4, 1.7], [8.6, 38.4, 3.4], [-4.9, 27.4, 2.6], [4.9, 27.4, 3.2]]) column(x, z, h, STONE, 0xc4b994);
      furnish(piece(0, 38.4), ['altar', 0, 0, 180, 0xb8442f]); wall(-4.8, 36.5, [[2.2, 2.2], [2, 0.95], [2, 1.9]], -Math.PI / 2, stone, 1); wall(4.8, 36.5, [[2, 1.9], [2, 0.95], [2.2, 2.4]], -Math.PI / 2, stone, -1); torch(-3.6, 34); torch(3.6, 34);
      totem(-6.4, 21.4, Math.PI, 3); totem(6.4, 21.4, Math.PI, 4); statue(-14.6, 23.2, 2.6, 0x8f8a74, 0x6f6a58); column(-13.6, 27, 1.5, STONE); { const P = piece(13.4, 25.4, 0.5); P.roll(0, 0, 0.55, 3.8, STONE, 0.55, false, 9); P.box(2.1, 0, 0.35, 1.3, 1.3, 0xc4b994, 0); P.solid(0.1, 0, 4.2, 1.2, 1.2); }
      // ---- the old plantation ----
      H = ruin(-22, -33, 14, 10, { n: [[3, 2.8], [2, 0.95], [4, 2.9], [2, 0.95], [3, 2.8]], s: [[2.6, 2.9], [2, 0.95], [0.4, 2.8], [4.6, 0], [0.4, 2.8], [2, 0.95], [2, 2.7]], w: [[2.6, 2.8], [4.6, 0], [2.8, 2.9]], e: [[4, 2.9], [2, 0.95], [4, 2.6]] }, white, tiles(0xd9cba6, 0xb86a48, 1)); wall(-23.8, -35.8, [[4.4, 2.6]], -Math.PI / 2, white);
      furnish(H, ['bed', 5.6, -3.6, 180, 0x3f7f86], ['desk', 1.4, -3.6, 0], ['piano', 6.2, 3, -90], ['rug', 2.4, 1.4, 0, 0x3f6f7a, 0xe0c88a], ['stove', -6, -4, 45], ['table', -4.4, 3.2]); fence([[-31, -26.6], [-25, -26.6]], { h: 1, color: 0xe6dfcb }); fence([[-19, -26.6], [-13, -26.6]], { h: 1, color: 0xe6dfcb }); well(-10.6, -29.6, 0x9a927a); signpost(-31.6, -30, 0.6);
      for (let j = 0; j < 6; j++) for (let i = 0; i < 9; i++) if ((i * 7 + j * 3) % 5) pineapple(-2.6 + i * 1.44, -44 + j * 2.1); fence([[-4.4, -45], [-4.4, -36]], { kind: 'rails', h: 1.05, color: WOOD }); fence([[-4.4, -32], [6, -32]], { kind: 'rails', h: 1.05, color: WOOD }); dray(12.6, -42.4, 1.5, 'none');
      H = ruin(16, -31, 11, 8, { n: [[3, 2.8], [4.6, 0], [3.4, 2.9]], s: [[2.2, 2.8], [2, 0.95], [2.4, 2.8], [4.4, 0]], w: [[8, 2.8]], e: [[4.4, 0], [3.6, 2.8]] }, tarred, 0x8a6846); furnish(H, ['rack', -3.4, 3.2, 180], ['shelf', -4.8, -1.4, 90]); barrels(20.2, -28.4, [[0, 0], [-1.1, 0.1]], [0x8a5a34, 0x7a4a2c]); crate(14.6, -27.8, 1.3, 2, 0.2); thatch(5.6, -28.4, 0.3);
      for (const [x, z] of [[-34, -43], [-28, -42.6], [-16, -43.2], [-9.6, -42.8]]) palm(x, z, 1.05);
      // ---- the lookout, and the camp below ----
      sandbags(-47, -12.8, 5, 0); wall(-51.4, -17, [[2.4, 2.2], [2.2, 0.95], [2.6, 2.4]], -Math.PI / 2, posts, 1); crate(-43.4, -13.2, 1.2, 1, 0.2); { const P = piece(-49.4, -14.6, -0.6); for (const a of [0, 2.1, 4.2]) bar([P.x, P.base + 1.3, P.z], [P.x + Math.sin(a) * 0.6, P.base, P.z + Math.cos(a) * 0.6], 0.07, DARK); P.slab(0, 0, 1.5, 0.2, 0.2, 0xc9a24a, 1.45, 0.14); P.post(0, 0, 0.5, 1.5); } flag(-43, -21.4, 0xe8b23a, 5);
      tent(-46.4, -42.6, 0.2, { color: 0xd9c89a }); tent(-39.6, -41.8, -0.2, { color: 0x9fae7a }); campfire(-43, -37.4, 0.7); crate(-62.6, -29.6, 1.2, 2, 0.3); barrels(-61.4, -27.4, [[0, 0]]); canoe(-63, -21.6, 1.4); boulder(-59.6, -10.6, 1.7, 1.6, 0x7d7f78, MOSS); boulder(-38.8, -9.2, 1.3, 1.2, 0x7d7f78, MOSS); thatch(-31.6, -21.8, 1.2, 3.6); totem(-39.4, -30.6, 0.6, 3); wall(-59.4, -5.4, [[2, 1.6], [3.2, 2.6], [1.2, 1.2]], 0.06, posts); boulder(-59.4, 19.8, 2.3, 2.2, 0x7d7f78, MOSS); head(-54.8, 16.4, 0, 1.1, true);
      // ---- the heads, and the shrine in the wood ----
      for (const [x, k, hat] of [[-46, 1, true], [-39.6, 1.12, false], [-33.2, 0.95, true], [-26.8, 1.05, false]]) head(x, 42.4, Math.PI, k, hat); head(-30, 27.6, 2.2, 1); { const P = piece(-21, 42, 0.3), c = 0x7b776b; P.box(0, 0, 3.4, 1.1, 1.4, c, 0); P.box(-2, 0, 1, 1.2, 1.7, shade(c, 0.86), 0); P.box(1.5, 0, 0.36, 0.4, 1.3, shade(c, 1.1), 1.05); P.box(0.6, 0, 1, 0.4, 0.4, shade(c, 1.12), 1.05); P.solid(-0.2, 0, 4.4, 1.6, 1.4); }
      H = ruin(-43, 22, 13, 10, { n: [[2.4, 2.6], [2, 0.95], [1.6, 2.4], [4.6, 0], [2.4, 2.8]], s: [[3, 2.7], [4.6, 0], [1.4, 2.4], [2, 0.95], [2, 2.6]], w: [[3, 2.6], [2, 0.95], [5, 2.8]], e: [[1.8, 2.6], [4.6, 0], [3.6, 2.4]] }, stone, flags(0x8a8468, 0x7a745a, 0x969072)); furnish(H, ['altar', -4.4, 2, 90, 0x3f7f5a]); column(-40, 19.6, 2.4, STONE, 0xc4b994); column(-45.6, 19.4, 1.4, STONE); bush(-47.6, 25, 0.8, LEAF); torch(-49.8, 16.2); totem(-36, 29.4, 2.6, 4); torch(-27.2, 20); torch(-18.4, 27); campfire(-32.4, 25.4, 0.7);
      for (const [x, z, k] of [[-63, 14.6, 1.1], [-63.6, 27, 1.05], [-31.6, 17.6, 1], [-26.6, 32.4, 1.1], [-34.6, 37.4, 0.9], [-24, 14.4, 0.9]]) tree(x, z, k, LEAF); boulder(-51.6, 30, 1.7, 1.6, 0x7d7f78, MOSS); wall(-48, 12.4, [[2.2, 1.8], [2, 0.95], [2, 2.2]], 0.15, stone, -1); sandbags(-62, 33.8, 3.6, 1.2); crate(-51.6, 42.4, 1.2, 1, 0.3);
      // ---- the boat builders ----
      H = ruin(30, 39.4, 10, 7.6, { n: [[2.4, 2.6], [4.6, 0], [3, 2.5]], s: [[10, 2.6]], w: [[1.4, 2.6], [4.6, 0], [1.6, 2.4]], e: [[3, 2.6], [2, 0.95], [2.6, 2.6]] }, tarred, 0x84623e); furnish(H, ['rack', 2.6, 3, 180], ['shelf', -2.6, 3.4, 180]); boat(21.6, 26.4, 0.5, 0xc8803a, { k: 1.25 }); boat(36.4, 28.2, -0.8, 0x3f7f86, { k: 1.25 }); canoe(20.8, 43, 0.3); woodpile(38.4, 39.4, 1.5, 3, 3); { const P = piece(27.6, 24.2, 0.6); for (const u of [-1.3, 1.3]) { bar(...[-0.5, 0.5].map(v => { const [a, b] = P.at(u, v * 1.4); return [a, v < 0 ? 0 : 1, b]; }), 0.14, WOOD); bar(...[-0.5, 0.5].map(v => { const [a, b] = P.at(u, v * 1.4); return [a, v < 0 ? 1 : 0, b]; }), 0.14, WOOD); } P.roll(0, 0, 0.3, 4.4, 0x8a5f38, 1, false, 8); P.solid(0, 0, 4.2, 1.2, 1.3); } crate(36.8, 43.2, 1.2, 1, 0.3); torch(40.6, 32.2);
      // ---- the ship ----
      hull(42, -30.6, -0.7, false); hull(54.6, -19.4, -0.6, true); barrels(47.8, -34.6, [[0, 0], [1, 0.4], [0.2, 1.1]], [0x8a5a34, 0x7a4a2c]); crate(42.4, -23.6, 1.3, 1, 0.4); { const P = piece(57.8, -27.4, 0.6); P.slab(0, 0, 1.6, 0.2, 0.2, 0x4a4d50, 0.55, 0.5); P.slab(-0.6, 0, 0.18, 1.3, 0.18, 0x4a4d50, 0.62, 0.5); P.slab(0.75, 0, 0.2, 0.2, 1.3, 0x4a4d50, 0.95, 0.5); P.post(0, 0, 0.7, 1.1); }
      // ---- the fishermen, and the plane ----
      H = ruin(45, -8, 10, 8, { n: [[3.4, 2.5], [2, 0.95], [4.6, 2.6]], s: [[1.4, 2.4], [4.6, 0], [4, 2.6]], w: [[1.7, 2.5], [4.6, 0], [1.7, 2.6]], e: [[2.4, 2.6], [2, 0.95], [3.6, 2.4]] }, bamboo, 0xa07c4c); furnish(H, ['bed', 3.4, -3, 180, 0xc8803a], ['counter', 2.8, 3.1, 180]); thatch(56, -9.4, 1.4, 3.8);
      H = ruin(46.4, 14, 9, 8, { n: [[2, 2.5], [4.6, 0], [2.4, 2.6]], s: [[2.4, 2.6], [2, 0.95], [4.6, 2.4]], w: [[8, 2.6]], e: [[1.6, 2.4], [4.6, 0], [1.8, 2.6]] }, bamboo, 0x97734a); furnish(H, ['bed', -3.2, 2.6, 0, 0xb8442f], ['table', 2.6, 2.4], ['rug', 0.4, -0.6, 0, 0xc8803a, 0xf0e2b8]);
      seaplane(66.4, 9.6, 1.7); rack(55, 7.4, 0.2, true); rack(52.6, -3.6, 1.4); boat(58, 10.4, 1.4, 0xb8442f); crate(56.6, -0.8, 1.2, 1, 0.2); pallet(69.4, 2, 0, 'sacks'); lamp(69.6, 4.8, { h: 3.4 }); torch(60.2, 5);
      totem(37.4, 9.4, -Math.PI / 2, 4); sandbags(38.4, -13.4, 4, 0.3); boulder(37.8, 0.4, 1.4, 1.3, 0x7d7f78, MOSS); crate(56.4, 33, 1.3, 2, 0.4); barrels(63.4, 30.4, [[0, 0], [-0.4, 1]]); canoe(65, 17.4, 1.2); boulder(49.4, 26.4, 1.5, 1.4, 0x7d7f78, MOSS); thatch(54.6, 42, 0.5, 3.8);
      // ---- palms, bushes and stones ----
      for (const [x, z, k] of [[-64, -36, 1], [-54, -44.4, 1], [-36.4, -12.6, 0.9], [-64, -4, 1], [-28.8, -23.6, 1], [22.6, -42.4, 1], [6.6, -25, 0.9], [23, -25, 0.9], [38.4, -42.4, 1], [48.6, -42.6, 1.1], [62.4, -36, 1], [62.6, -26, 1], [60, -17.4, 1.1], [35.4, -5.6, 0.9], [34.2, 9.6, 1], [57.6, 13.6, 1.1], [63.8, 22, 1], [53, 27.6, 1], [62, 42, 1], [42.4, 42.8, 1], [28.6, 45, 1], [17, 44.4, 1], [22.4, 15.6, 0.9], [13.4, 17.8, 1], [-15.6, 17.6, 1], [-19.6, 43.6, 1], [-61.6, 42, 1], [-65, 32, 1], [-64.6, 21.4, 1], [-40.4, 10.6, 1], [-29, 12.4, 1], [42, 1.6, 1]]) palm(x, z, k);
      for (const [x, z, k] of [[-52.6, -24.4, 1], [-40.4, -23.8, 1.1], [-53.6, -11, 1], [-14, -36.4, 1], [-30.6, -36.6, 1.1], [23.4, -34.4, 1], [-50.8, 24.6, 1], [-33.6, 21, 1.2], [-16.6, 27.4, 1], [18.8, 37, 1.1], [50.6, 9.6, 1], [39.6, -4.6, 0.9], [51.4, -14.4, 1], [-28, 39, 1], [-57, 24, 1.1], [16.6, 25.4, 0.9], [36.4, -27, 0.9], [62, -38.4, 1]]) bush(x, z, k, LEAF);
      for (const [x, z, r] of [[-22.6, -44, 1.2], [27.6, -43.4, 1.2], [58, -9.4, 1.2], [-63, 9.8, 1.1], [24.8, 44.4, 1.1]]) boulder(x, z, r, r, 0x7d7f78, MOSS);
      for (let i = 0; i < 44; i++) { const a = i / 44 * TAU + mrand(-0.05, 0.05), x = Math.sin(a) * mrand(66, 76), z = Math.cos(a) * mrand(48, 58); if (dry(x, z) < -1.4 && !(x > 58 && Math.abs(z - 4) < 9)) { const s = mrand(0.4, 1.4), m = addMesh(lumpGeo[0], std(shade(0x6f7470, mrand(0.8, 1.15))), x, -0.7, z); m.scale.set(s * 1.2, s, s); m.rotation.y = i; } }
      for (const [x, z, r] of [[-120, -60, 14], [-160, 40, 20], [-96, 96, 12], [60, 120, 15], [130, 70, 18], [150, -40, 16], [40, -120, 17], [-60, -130, 13], [210, 10, 24], [-20, 190, 22]]) isle(x, z, r);
      for (const [x, z, w, h] of [[-190, -170, 95, 84], [-120, -215, 60, 34], [-255, -120, 60, 30]]) { const m = addMesh(peakGeo[0][0], std(0x5f7f6a), x, -6, z, false); m.scale.set(w, h, w); } steam(-190, -170, 74, 9, 0xf0f2f4);       // the one that made them all
    },
    zones: {
      2: sidesAt({
        at: [[-57, -36, -40, -32], [58, 24, 44, 20]], flags: [[-20, -32], [43.8, -7.9]],
        points: [spot('Lookout', -47, -17), spot('Tower', -9, 0), spot('Temple', 0, 31), spot('Boatyard', 30.2, 31.6)],
      }),
      3: sidesAt({
        at: [[-57, -36, -40, -32], [58, 24, 44, 20], [-57, 38, -44, 32]], flags: [[-20, -32], [43.8, -7.9], [-22, 22.6]],
        points: [spot('Lookout', -47, -17), spot('Boatyard', 30.2, 31.6), spot('Hall', -40.4, 22), spot('Tower', -9, 0), spot('Wreck', 45, -20.2)],
      }),
      4: sidesAt({
        at: [[-57, -36, -40, -32], [58, 24, 44, 20], [-57, 38, -44, 32], [57, -38, 48, -26]], flags: [[-20, -32], [14.2, 5], [-22, 22.6], [15.6, -32.2]],
        points: [spot('Lookout', -47, -17), spot('Boatyard', 30.2, 31.6), spot('Hall', -40.4, 22), spot('Tower', -9, 0), spot('Wreck', 45, -20.2)],
      }),
    },
  });
}
