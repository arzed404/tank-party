'use strict';
// Container Yard: a goods depot. A railway cutting curves right through it, with a train
// down there and three bridges over it. On this side the long warehouse, the engine shed
// with its turntable and a train that came off the rails; on the other the terminal, all
// stacks and lanes under the gantry; and the tank farm in the north.
{
  const YELLOW = 0xf5c542, STEEL = 0x6f747b, ASPHALT = 0x575b61;
  const brick = { c: 0x9a5540, cap: 0xc9b8a4, kind: 'brick' }, plain = { c: 0x8b8f94, cap: 0xb9bdc0 }, tin = { c: 0x7f929c, cap: 0x4a5258, kind: 'sheet', thick: 0.55 }, soot = { c: 0x7a4a3c, cap: 0xa8957f, kind: 'brick' };
  const steel = { top: 0x7f868d, side: 0x4a5158, trim: YELLOW, ramp: 0x70777e, face: 'steel', band: 0x666a70 }, kerb = { top: 0x8f9296, side: 0x5c6066, trim: 0xe8e2d0, ramp: 0x7c8085 };
  const cut = [[110, -24, 9.8], [58, -24, 9.8], [36, -18.6, 9.8], [20, -5, 9.8], [9, 13, 9.8], [1, 32, 9.8], [-5, 90, 9.8]], trench = stream(cut, 0), mid = curve(cut).map(p => [p[0], p[1]]);
  const siding = [[-74, 26], [-10, 26]], hub = [-47, 6], stalls = [2.42, 2.86, 3.3, 3.74].map(a => [Math.cos(a), Math.sin(a), a]);
  const roads = [
    [[-60, 52], [-60, 16], [-60, -14], [-22, -14.6], [0, -14], [14, -28], [30, -31], [74, -31]],
    [[-60, 41.6], [-20, 42], [-2, 38.4], [24, 38], [46, 42], [74, 42]], [[44, -31], [44, -10], [52, 0], [52, 42]], [[-22, -14.6], [-6, 4.6], [10, 4.4], [30, 4.6], [52, 4]],
  ];

  // The box they work the points from, up on its legs.
  function signalbox(x, z, rot) {
    const P = piece(x, z, rot), wood = 0x9aa58a, trim = 0x5a3428;
    P.box(0, 0, 3.4, 2.1, 2.6, 0x8a5545); for (let y = 0.4; y < 2; y += 0.42) P.box(0, 0, 3.41, 0.04, 2.62, 0x5f3a2e, y, 0, false); P.box(0, 0, 4, 0.2, 3.2, trim, 2.1);
    P.box(0, 0, 3.4, 1.5, 2.6, wood, 2.3); P.box(0, 0, 3.46, 0.9, 2.66, glow(0xd9ecf0), 2.6, 0, false); for (let u = -1.7; u <= 1.71; u += 0.68) P.box(u, 0, 0.09, 0.95, 2.72, trim, 2.58, 0, false); for (const v of [-0.65, 0, 0.65]) P.box(0, v, 3.52, 0.95, 0.09, trim, 2.58, 0, false);
    for (const s of [-1, 1]) P.slab(0, s * 0.85, 4.2, 0.14, 2, 0x46505a, 4.1, 0, s * 0.42); P.box(0, 0, 4.3, 0.16, 0.24, trim, 4.42); P.box(1.2, 0.4, 0.5, 1.3, 0.5, 0x8a5545, 3.9);
    for (let i = 0; i < 6; i++) P.box(-2.2 - (5 - i) * 0.3, 0.8, 0.34, 0.1, 0.9, trim, 0.3 + i * 0.34); P.solid(0, 0, 3.8, 3, 4.4); P.solid(-3, 0.8, 1.9, 0.9, 1.6);
  }
  // Red over white, and a lamp: stop.
  function semaphore(x, z, rot = 0, down = true, base = groundHeight(x, z), h = 5) { const P = piece(x, z, rot, base); P.tube(0, 0, 0.08, 0.13, h, 0xe6e2d6, 0, 6); P.box(0, 0, 0.6, 0.4, 0.6, 0x4a4d50); const m = P.slab(0.75, 0, 1.5, 0.3, 0.07, 0xc8342a, h - 0.4, down ? -0.7 : 0); P.box(0, 0.05, 0.3, 0.5, 0.16, 0x2b2f33, h - 0.75); P.box(0, 0.14, 0.18, 0.18, 0.05, glow(0xff5a3a), h - 0.5, 0, false); for (let i = 0; i < 7; i++) P.box(0, 0.16, 0.4, 0.05, 0.05, 0x8a9096, 0.5 + i * 0.55, 0, false); P.post(0, 0, 0.35, h); return m; }
  // Lifts boxes over other boxes.
  function stacker(x, z, rot, tint = 0xc8553d) {
    const P = piece(x, z, rot), paint = 0xd9862e, dark = 0x2a2d30, y = P.base;
    P.box(-0.4, 0, 5.4, 1, 2.6, paint, 0.9); P.box(-2.7, 0, 1.2, 1.3, 2.7, shade(paint, 0.7), 1); P.box(-0.2, -0.7, 1.4, 1.5, 1.1, dark, 1.9); P.box(-0.2, -0.7, 1.5, 0.12, 1.2, paint, 3.4); for (const u of [-2.1, 1.7]) for (const v of [-1.35, 1.35]) { P.roll(u, v, 0.85, 0.5, dark, 0.85, true, 12); P.roll(u, v * 1.02, 0.42, 0.52, 0xd9b23a, 0.85, true, 8); }
    const a = P.at(-2.2, 0.35), b = P.at(3.6, 0.35); bar([a[0], y + 2.3, a[1]], [b[0], y + 4.9, b[1]], 0.6, paint, 0.7); P.box(3.6, 0, 0.7, 0.4, 5.6, 0xd9b23a, 4.4); const Q = piece(...P.at(3.6, 0), rot + Math.PI / 2, y); Q.box(0, 0, 6.1, 2.5, 2.4, tint, 0.7); for (const e of [-3.04, 3.04]) Q.box(e, 0, 0.14, 2.55, 2.46, dark, 0.7); for (let u = -2.2; u <= 2.21; u += 1.1) Q.box(u, 0, 0.12, 2.1, 2.48, shade(tint, 0.7), 0.9, 0, false); for (const v of [-2, 2]) Q.box(v, 0, 0.12, 1.2, 0.12, dark, 3.2);
    P.solid(-0.4, 0, 5.6, 3, 3.2); P.solid(3.6, 0, 2.6, 6.2, 4.4);
  }
  // Far off, behind the fence: the town all this is for.
  function skyline() {
    for (let i = 0; i < 74; i++) { const a = i / 74 * TAU + mrand(-0.03, 0.03), r = mrand(170, 270), x = Math.sin(a) * r, z = Math.cos(a) * r, w = mrand(9, 20), h = mrand(12, 44) * (i % 7 ? 1 : 1.6), c = shade([0x7c8894, 0x8a8f98, 0x6f7a86, 0x94867a][i % 4], mrand(0.85, 1.1)); block(x, z, w, h, w * mrand(0.7, 1.1), c, a, -1, false, 0); if (i % 3 === 0) block(x, z, w * 0.6, h * 0.24, w * 0.5, shade(c, 0.9), a, h - 1, false, 0); if (i % 5 === 0) cyl(x + w, h * 0.7, z, 1.4, 2, h * 1.4, 0x8a6a5c, 8, false); }
  }

  arena({
    key: 'yard', name: 'Container Yard', blurb: 'A rail depot round a deep cutting: three bridges, a long warehouse, an engine shed, a derailed train and a terminal full of stacks',
    card: ['#8fa3b3', '#c8553d', '#4a4e53'],
    sky: 0xa9b8c4, zenith: 0x5c7f9c, hemi: [0xdfe8f0, 0x44484e, 0.64], sun: [0xfff1dc, 0.8], sunAt: [0.5, 1, 0.42],
    look: { top: 0x93969b, side: 0x55595f, trim: YELLOW, ramp: 0x74787e, chevron: YELLOW, band: 0x666a70, deck: 0x63676d, rail: 0xc9982e, span: 'steel' },
    bank: [0x8f9397, 0x4a4e52], line: [YELLOW, 0.7], grain: 'hard',
    spawns: [[-60, 43], [60, -39], [58, 41.4], [-34, -17], [-2, -41], [23.6, 2.6], [-31, 41], [-64, -26]],
    land() {
      land.shore(5, trench);
      land.over(44, -21, 7, 'z', { rail: 0xc9982e }); land.over(13.6, 4.4, 5.6, 'x', { rail: STEEL }); land.over(-1.4, 38.4, 7, 'x', { span: 'stone', deck: 0x7f8286, rail: 0xb9bcbf, paint(A, b) { A.area(b.x0, b.z0, b.x1, b.z1, 0x666a6f); A.line([[b.x0, 38.4], [b.x1, 38.4]], 0.18, 0xf0ede0, { alpha: 0.8, dash: [1.4, 1.2] }); } });
      land.deck(-21, -38, -9, -20, 1.2, kerb); land.ramp(-18.4, -44, -12, -38, '+z', 1.2, kerb); land.ramp(-18.4, -20, -12, -14.6, '-z', 1.2, kerb);
      land.deck(-19, 0, -7, 13, 2.7, steel); land.ramp(-28, 1.4, -19, 7.4, '+x', 2.7, steel); land.ramp(-16.4, 13, -10, 21.4, '-z', 2.7, steel);
      land.deck(-50, 27.6, -27, 35, 1.1, kerb); land.ramp(-27, 28.4, -21, 34.2, '-x', 1.1, kerb); land.ramp(-41, 35, -35, 40.4, '-z', 1.1, kerb);
      land.deck(56, 8, 68, 22, 2.7, steel); land.ramp(59, 22, 65, 31, '-z', 2.7, steel); land.ramp(59, -1, 65, 8, '+z', 2.7, steel);
    },
    paint(c, x, z, y, d, n) {
      if (y < -0.1) return paintCol(c, 0x4d4942, n, 0.3);
      if (d > 0.4) return paintCol(c, d < 9 ? 0x6a6c68 : noise2(x, z) > 0.2 ? 0x707468 : 0x7c7f7a, n);
      return paintCol(c, noise2(x * 0.5, z * 0.6) > 0.15 ? ASPHALT : 0x5f6369, n, 0.1);
    },
    art(A) {
      const dry = (x, z) => trench(x, z) < -0.5;
      // Slabs of concrete where it is heavy work, tar where it has been mended.
      A.slabs(-34, -13, 4, 24, 5, 0x6b6f74, 0x70747a, { line: 0x4a4d52, alpha: 0.7 }); A.slabs(22, -10, 70, 50, 6, 0x63686e, 0x696e74, { line: 0x44484d, alpha: 0.7 }); A.slabs(14, -50, 56, -33, 5, 0x74756f, 0x7a7b75, { line: 0x4f504c, alpha: 0.7 });
      A.blobs(70, 0.7, 2.6, [0x484b50, 0x6c7076, 0x505459], 0.35, dry); for (let i = 0; i < 26; i++) { const x = A.rnd(-66, 66), z = A.rnd(-47, 47), w = A.rnd(1.6, 5), h = A.rnd(1.2, 3); if (dry(x, z) && dry(x + w, z + h)) { A.area(x, z, x + w, z + h, 0x44474c, 0.5); A.line([[x, z], [x + w, z], [x + w, z + h], [x, z + h], [x, z]], 0.09, 0x2b2d30, { alpha: 0.6 }); } }
      A.specks(3600, 0.06, 0.18, [0x3a3d40, 0x8a8e92, 0x74787c], 0.5, dry); for (let i = 0; i < 40; i++) A.crack(A.rnd(-68, 68), A.rnd(-48, 48), A.rnd(1.6, 5), 0x2b2d30, 0.5);
      for (const r of roads) A.road(r, 7.4, 0x4b4f54, { kerb: 0x7d8186, wide: 0.24 });
      for (const r of roads) { A.line(r, 0.17, 0xf0ede0, { alpha: 0.7, round: true, dash: [2, 1.8] }); for (const s of [-3.3, 3.3]) A.line(A.offset(r, s), 0.14, 0xf0ede0, { alpha: 0.4, round: true }); }
      for (const r of roads) A.tracks(A.offset(r, 1.6), 0x1a1c1e, 0.16, 1.9);
      for (const [x, z, t] of [[-61.8, 32, 1], [-58.2, 0, -1], [42.2, -4, -1], [53.8, 24, 1]]) A.shape([[x - 0.16, z + 1.6 * t], [x + 0.16, z + 1.6 * t], [x + 0.16, z - 0.2 * t], [x + 0.7, z - 0.2 * t], [x, z - 1.7 * t], [x - 0.7, z - 0.2 * t], [x - 0.16, z - 0.2 * t]], 0xf0ede0, 0.7);
      A.text('SLOW', -8, -14.3, 2.4, { alpha: 0.6 }); A.text('STOP', 44, -13, 2.2, { alpha: 0.65, turn: 0 }); A.text('NO PARKING', -46, -18.4, 1.7, { color: YELLOW, alpha: 0.55 });
      // The bays of the terminal, numbered, and the runway of the gantry.
      for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { const x = 26 + i * 6.9, z = 11 + j * 7.6; if (x < 50) { A.line([[x, z], [x + 6.4, z], [x + 6.4, z + 2.8], [x, z + 2.8], [x, z]], 0.13, YELLOW, { alpha: 0.6 }); A.text('ABCD'[j] + (i + 1), x + 3.2, z + 1.4, 1.3, { color: YELLOW, alpha: 0.5 }); } }
      for (const x of [27.4, 48.6]) { A.line([[x, 6], [x, 48]], 1, 0x3f4347, { alpha: 0.8 }); A.line([[x, 6], [x, 48]], 0.2, 0xa3aab0); }
      A.stripes(28, 33.6, 48, 34.4); A.stripes(-21, -20.5, -18.6, -20); A.stripes(-11.8, -20.5, -9, -20);
      // Where lorries wait, and where they are not to.
      for (let i = 0; i < 6; i++) A.line([[-32 + i * 3.6, 44.6], [-32 + i * 3.6, 49.4]], 0.15, 0xf0ede0, { alpha: 0.7 });
      // The turntable, and a track out of it for every stall.
      const [hx, hz] = hub; A.dot(hx, hz, 9.4, 0x5a5650); A.ring(hx, hz, 8.8, 0.8, 0x2f2d2a, 0.8); A.ring(hx, hz, 8.2, 0.16, 0xa3aab0, 1); A.dot(hx, hz, 7.8, 0x6a665e); A.stain(hx, hz, 7, 0x2a2622, 0.4);
      for (const [cx, cz] of stalls) track(A, [[hx + cx * 9.4, hz + cz * 9.4], [hx + cx * 19, hz + cz * 19]], { bed: 0x57534b });
      track(A, [[hx + 9.4, hz + 1], [-30, 12], [-26, 26]], { bed: 0x57534b });
      A.turned(hx, hz, 0.5, () => { A.boards(-8, -1.7, 8, 1.7, 'z', 0x6a5a48); track(A, [[-8, 0], [8, 0]], {}); });
      A.area(-63.6, 24, -56.4, 28, 0x6a5a48); A.boards(-63.6, 24.2, -56.4, 27.8, 'x', 0x7a6650);                   // the level crossing
      for (const [x, z, r] of [[-54, 14, 3], [-36, -8, 2.6], [30, -26, 3], [62, 34, 3], [-14, 44, 3.4], [2, -30, 3], [36, 46, 2.6], [-30, 26, 4], [58, -14, 3]]) A.stain(x, z, r, 0x15161a, 0.5);
      for (const [x, z, r] of [[-66, 4, 1.4], [24, -36, 1.2], [6, -22, 1.6], [36, 0.6, 1.5], [-18, 47, 1.3], [66, 48, 1.4], [-40, 20, 1.2]]) A.puddle(x, z, r, 0x9fb4c4);
      A.bank(1.2, 0x8f9397, 0.9); A.bank(0.24, YELLOW, 0.8);
    },
    bed(A) { A.line(mid, 5.4, 0x5a554c, { alpha: 0.8 }); track(A, A.offset(mid, -1.9), { bed: 0x55504a }); track(A, A.offset(mid, 1.9), { bed: 0x55504a }); },
    build() {
      let H;
      // ---- the warehouse ----
      ruin(-43, -32, 32, 20, {
        n: [[5, 3.2], [2, 0.95], [4, 3.2], [5, 0], [4, 3.2], [2, 0.95], [5, 3.2], [5, 3]], s: [[4, 3.2], [5, 0], [4, 3.2], [2, 0.95], [3, 3.2], [5, 0], [4, 3.2], [2, 0.95], [3, 2.6]],
        w: [[6, 3.2], [2, 0.95], [3, 3.2], [5, 0], [4, 3]], e: [[4, 3.2], [5, 0], [4, 3.2], [2, 0.95], [5, 2.4]],
      }, brick, (A, x0, z0, x1, z1) => { A.slabs(x0, z0, x1, z1, 3.2, 0x72757a, 0x787b80, { line: 0x4f5257 }); for (const z of [-35.4, -28.2]) A.line([[x0 + 1, z], [x1 - 1, z]], 0.2, YELLOW, { alpha: 0.7, dash: [1.6, 1] }); A.text('HALL 3', -50.6, -25.4, 2.6, { alpha: 0.45 }); A.text('HALL 4', -34.6, -25.4, 2.6, { alpha: 0.45 }); });
      wall(-42, -32, [[6, 3], [5.4, 0], [2, 0.95], [5.8, 2.8]], -Math.PI / 2, brick);
      for (const [x, z, r] of [[-56.4, -40.7, 0], [-57.8, -37, Math.PI / 2], [-35, -40.7, 0], [-50.6, -33.4, 0]]) FURNITURE.rack(piece(x, z, r));
      forklift(-54.6, -29, 0.7, 0xd9982e, 0x9a7747); forklift(-30.4, -25, 2.5, 0xb8442f); pallet(-46.6, -25.4, 0.2, 'sacks'); pallet(-57, -24.2, 0.1, 'bricks', 0x9a5540); pallet(-40, -39.6, 0.4, 'pipes', 0x8a9096); crate(-28.4, -40.4, 1.5, 2, 0.1); crate(-43.4, -26, 1.4, 2, 0.3); crate(-40.6, -27.6, 1.3, 1, 0.4); barrels(-57.8, -33.8, [[0, 0], [0, 1.1]]);
      // ---- the dock, with lorries backed up to it ----
      truck(-4.6, -34.6, 0, 0x2f6f9f, 'box'); truck(-4.6, -29.8, 0, 0xc8553d, 'box', 0xd9d4c6); wall(-20.4, -29, [[2.4, 2.2], [2.2, 0.95], [2.4, 2.2], [2.2, 0.95], [2.4, 1.9]], -Math.PI / 2, tin); forklift(-14.6, -26, -0.4, 0xd9982e, 0x9a7747); crate(-10.6, -22.6, 1.4, 2, 0.1); crate(-10.4, -36.4, 1.3, 1, 0.3); pallet(-19.7, -36.8, 0, 'sacks'); lamp(-9.8, -26, { arm: 1.6, h: 5 }); cabin(4, -44.6, 0, 0x5f7f94); van(12.4, -44, 0.2);
      // ---- the signal box, looking over the cutting ----
      signalbox(-15.8, 10.6, 0); wall(-7.6, 5.6, [[2.4, 2.3], [2.2, 0.95], [2.4, 2.6], [2.2, 0.95], [2.2, 2]], -Math.PI / 2, plain); sandbags(-13.4, 0.8, 4, 0); crate(-8.6, 11.6, 1.2, 1, 0.2); semaphore(-21, 11.4, 0.2);
      // ---- the engine shed: stalls round the turntable ----
      const [hx, hz] = hub, at = (a, r) => [hx + Math.cos(a) * r, hz + Math.sin(a) * r];
      for (const a of [2.2, 2.64, 3.08, 3.52, 3.96]) wall(...at(a, 15.6), [[4, 3.2], [2, 2]], -a, soot);
      for (const [, , a] of stalls) wall(...at(a, 19.2), a > 3 && a < 3.4 ? [[2.4, 3], [2, 0.95], [2.6, 3.2]] : a < 2.6 ? [[7, 3.2]] : [[2.6, 3.2], [2, 0.95], [2.4, 2.6]], Math.PI / 2 - a, soot);
      locomotive(hx, hz, 0.5, 0x33463f, 0xb8442f); wagon(...at(stalls[3][2], 15.4), Math.PI - stalls[3][2], 'tank', 0x6a7076); locomotive(...at(stalls[0][2], 15), Math.PI - stalls[0][2], 0x6a3a30, 0x2b2f33, false); barrels(-56.8, 1.4, [[0, 0], [0.4, 1.1]]); watertower(-36.6, -5.6, { wood: 0x6a7076, r: 1.7, h: 4.2 }); heap(-31.6, 15.6, 2.4, 2, 0x26272a); heap(-67.6, -1.4, 1.7, 1.5, 0x26272a);
      // ---- the train that did not get far ----
      rails(siding, { bed: 0x57534b, buffers: true }); locomotive(-44.6, 26, Math.PI, 0xc9862f, 0x2b2f33, false); wagon(-36, 26, 0, 'box', 0x84462f); wagon(-23.4, 26.2, 0.05, 'tank', 0xb8bcc0); wagon(-15.4, 28.8, 0.62, 'open', 0x3f5f7a, 0x26272a); heap(-10.6, 31.4, 2, 1.3, 0x26272a);
      H = ruin(-44.4, 31.4, 9, 5.6, { n: [[9, 2.6]], s: [[2, 2.4], [2, 0.95], [5, 2.6]], w: [[5.6, 2.6]], e: [[0.8, 2.6], [4, 0], [0.8, 2.4]] }, soot, tiles(0x8f8a80, 0x6f6a62, 0.9)); furnish(H, ['counter', -2.2, 1.9, 180], ['locker', -3.8, -0.8, 90]);
      bench(-31.6, 29, 0); bench(-35.6, 29, 0); lamp(-29, 34.2, { h: 3.8 }); lamp(-38.4, 29, { h: 3.8 }); sign(piece(-33.6, 28.1, 0), 'YARD', 0, 0, 1.8, { size: 0.7, color: 0x2f4f7a, ink: 0xf0ede0, posts: true });
      barriers([[-66.4, 22], [-64.2, 22]], 0xe8e2d0, 0xc8342a); barriers([[-55.8, 30.2], [-53.4, 30.2]], 0xe8e2d0, 0xc8342a); semaphore(-54.6, 22, 0, false);
      // ---- lorry park and lanes in the south-west ----
      truck(-17.8, 46.4, Math.PI / 2, 0x3f8a5a, 'flat', 0); truck(-26.6, 46, Math.PI / 2, 0xd9a03f, 'box'); container(-9.4, 46.6, 0, 2, 1); container(-6.6, 24.6, Math.PI / 2 - 0.36, 1, 3); container(-64.6, 37.4, Math.PI / 2, 2, 0); container(-49.6, 46.6, 0, 2, 4); container(-42.6, 46.4, 0.06, 1, 1); wreck(-66.4, 47, 0.3); tyres(-33.4, 48, 3); tyres(-34.6, 47.4, 4);
      container(-64, -7, 0, 2, 2); container(-66.6, -18.4, Math.PI / 2, 1, 5); container(-46, -19.4, 0, 1, 1); barriers([[-31, -10.6], [-24, -10.6]]); crate(-27.4, -6.6, 1.4, 2, 0.2); container(-24, -4.4, 0.3, 1, 0); sandbags(-29, 10.6, 4, 1.2); container(3.6, -5.6, 1.05, 1, 4); container(-3.4, -20.4, 0, 1, 2); barrels(4.4, -18.4, [[0, 0], [1, 0.3], [0.3, 1]]); sandbags(9.4, -36.6, 4, 0.2);
      container(-66.8, -46.6, Math.PI / 2, 1, 3); container(-7, -47.6, 0, 2, 5); pallet(-24.4, -34, 0.3, 'pipes', 0x9aa0a5); barriers([[2.6, 7.8], [-0.6, 15.6]]); crate(-3.6, 19.6, 1.4, 1, 0.4);
      // ---- the tank farm ----
      for (const [x, z, r, h, c] of [[20.4, -43.6, 4, 5.6, 0xd6d2c4], [33, -43.6, 4, 5.6, 0xc9ccc8], [45.4, -43.6, 3.4, 6.6, 0xb8553d]]) silo(x, z, r, h, c);
      wall(33.2, -35, [[3.6, 1], [4.8, 0], [5.6, 1], [4.8, 0], [6.4, 1], [4.8, 0], [3.6, 1]], 0, plain); wall(50.4, -42, [[4, 1], [4.6, 0], [3.4, 1]], -Math.PI / 2, plain); for (const p of [[[19.4, -39.8], [19.4, -35]], [[19.4, -35], [27.6, -35]], [[27.6, -35], [38, -35]], [[38, -35], [47.6, -35]], [[47.6, -35], [47.6, -41]]]) pipe(p, 0.24, 3.4, 0xc9a23a, { step: 12 });
      truck(56.4, -46.4, 0, 0xe6e2d6, 'tank', 0xc9ccc8); cabin(66.6, -45, Math.PI / 2, 0x8a7a5a); barrels(52.6, -36, [[0, 0], [1, 0.2], [0.4, 1.1]], [0xb8442f, 0xd9a03f]); sandbags(31, -26.4, 4, -0.3); container(18.6, -27, 0.7, 1, 0); container(66.8, -31, Math.PI / 2, 1, 3); tyres(38.4, -27.8, 3);
      // ---- the terminal ----
      gantry(27.4, 48.6, 22, 0xd8a13c, STEEL, 9.6);
      for (const [x, z, rot, n, tint] of [[29.6, 12.4, 0, 2, 0], [36.2, 12.4, 0, 1, 1], [45.4, 12.4, 0, 2, 3], [33.4, 20, 0, 1, 2], [40, 20.2, 0, 2, 4], [30.4, 28, 0, 2, 5], [44.6, 27.8, 0, 1, 0], [37.8, 27.8, 0, 1, 3], [21.6, 20, Math.PI / 2, 2, 1], [17.4, 29, Math.PI / 2 - 0.3, 1, 2], [32, 47, 0, 2, 3], [40.6, 47, 0, 1, 5], [64.8, 47.6, 0, 2, 1], [67, 36, Math.PI / 2, 1, 0], [31, -3, 0.6, 1, 4]]) container(x, z, rot, n, tint);
      stacker(56.4, 35.6, 2.6); truck(42, 34.4, 0, 0x3a5f8a, 'flat'); 
      cabin(66, -6.6, 0, 0x5f7f94); cabin(66, -9.8, 0, 0x7a8a6a); car(57.6, -7.4, Math.PI / 2, 0xb8442f); car(54.6, -7.4, Math.PI / 2, 0x3f6f8f); barriers([[48, -12], [54, -14.4]], 0xe8e2d0, 0xc8342a); lamp(50, -5, { arm: 1.8, h: 5.4, rot: 2.6 }); lamp(24, 34.4, { arm: 1.8, h: 5.4, rot: -0.6 }); lamp(51, 47.8, { arm: 1.8, h: 5.4, rot: 2 }); truck(14.4, 39.6, 1.36, 0xb8442f, 'box', 0xd9d4c6); wall(56.6, 15, [[2.4, 2.2], [2.2, 0.95], [2.4, 2.4], [2.2, 0.95], [2.4, 1.9]], -Math.PI / 2, tin); crate(66.4, 10, 1.4, 1, 0.2); crate(66.6, 20, 1.3, 2, 0.1); mast(66.6, 14.6, 10, STEEL, { w: 1.4, lights: true });
      pallet(24.4, 42.8, 0.3, 'bricks', 0xb8bcc0); crate(23.4, 9.4, 1.3, 1, 0.5); wreck(38, -5, 0.5); barrels(46.6, 6.4, [[0, 0], [1.1, 0.2]]); crate(20.4, 47, 1.4, 2, 0.3);
      // ---- down in the cutting ----
      const run = (list, from, off) => { let L = 0; const seg = []; for (let i = 1; i < mid.length; i++) { const [a, b] = [mid[i - 1], mid[i]], l = Math.hypot(b[0] - a[0], b[1] - a[1]); seg.push([L, l, a, b]); L += l; } list.forEach(([kind, ...more], i) => { const s = from + i * 8.1, q = seg.find(k => s < k[0] + k[1]), t = (s - q[0]) / q[1], dx = (q[3][0] - q[2][0]) / q[1], dz = (q[3][1] - q[2][1]) / q[1], x = lerp(q[2][0], q[3][0], t) - dz * off, z = lerp(q[2][1], q[3][1], t) + dx * off, rot = Math.atan2(-dz, dx); downAt(-5, () => (kind === 'engine' ? locomotive(x, z, rot, ...more) : wagon(x, z, rot, kind, ...more))); }); };
      run([['open', 0x5a4a3c, 0x8a6a4a], ['open', 0x6a3a2c, 0x26272a], ['tank', 0x9aa0a5], ['box', 0x3f5f4a], ['flat', 0], ['engine', 0x2f5f8a, 0xe0b03a, false]], 66, -1.9); run([['box', 0x8a4a34], ['coach', 0x2f4f6a], ['coach', 0x2f4f6a]], 128, 1.9);
      for (const [x, z, r] of [[56, -18.4, 0.2], [2.6, 9.4, -1.2], [8.4, 33, 1.4]]) semaphore(x, z, r, true, 0, 4.6);
      // ---- lamps, the fence, and the town behind it ----
      for (const [x, z, r] of [[-64, 20, 0], [-40, -10.4, -1.6], [-2, -10, -1.6], [-56, 38.4, -1.6], [22, -26.4, 1.2]]) lamp(x, z, { arm: 1.8, h: 5.4, rot: r });
      for (let t = -68; t <= 68; t += 4.8) for (const s of [-1, 1]) if (trench(t, s * 51) < -2.6 && !(s > 0 && Math.abs(t + 60) < 5)) { block(t, s * (DEEP + 0.6), 4.6, 0.36, 0.76, 0xa3a6a9, 0, 0, true, 0); block(t, s * (DEEP + 0.6), 4.6, 0.66, 0.34, 0xadb0b3, 0, 0.3, true, 0); }
      for (let t = -48; t <= 48; t += 4.8) for (const s of [-1, 1]) if (trench(s * 71, t) < -2.6 && !(s < 0 && Math.abs(t - 26) < 4)) { block(s * (ARENA + 0.6), t, 0.76, 0.36, 4.6, 0xa3a6a9, 0, 0, true, 0); block(s * (ARENA + 0.6), t, 0.34, 0.66, 4.6, 0xadb0b3, 0, 0.3, true, 0); }
      const outside = [0xc8553d, 0x2f6f9f, 0x3f8a5a, 0xd9a03f, 0x7a4f8f, 0x9aa3ab].map(c => new THREE.Color(c));
      scatter(120, 7, [{ geo: new THREE.BoxGeometry(6.1, 2.5, 2.4), mat: std(0xffffff, { roughness: 0.7 }), per: 2, colors: outside, shadow: true, at: (s, j) => ({ y: 1.25 + j * 2.6, sx: 1, sy: 1, sz: 1 }) }], ARENA + 55);
      for (const [x, z, r] of [[-92, -40, 0.4], [96, 10, 2.4], [84, 74, 3.6]]) crane(x, z, r); mast(-84, 30, 22, 0x9a5a44, { w: 3, arms: 3 }); mast(-30, -86, 22, 0x9a5a44, { w: 3, arms: 3 }); mast(40, -92, 22, 0x9a5a44, { w: 3, arms: 3 }); skyline();
    },
    zones: {
      2: sidesAt({
        at: [[-64.2, -32, -50, -30], [58, 43.4, 40, 40]], flags: [[-62.6, 3.5], [22.8, 26.4]],
        points: [spot('Hall 4', -35, -31.6), spot('Signal', -12.6, 6), spot('Farm', 37.6, -39.4), spot('Stacks', 38.6, 23.8)],
      }),
      3: sidesAt({
        at: [[-64.2, -32, -50, -30], [61, -39.6, 46, -30], [58, 43.4, 40, 40]], flags: [[-62.6, 3.5], [26.7, -39.6], [22.8, 26.4]],
        points: [spot('Hall 4', -35, -31.6), spot('Signal', -12.6, 6), spot('Farm', 37.6, -39.4), spot('Stacks', 38.6, 23.8)],
      }),
      4: sidesAt({
        at: [[-60, 43, -44, 40], [61, -39.6, 46, -30], [58, 43.4, 40, 40], [-64.2, -32, -50, -30]], flags: [[-37, 20.6], [26.7, -39.6], [22.8, 26.4], [-23.6, -44]],
        points: [spot('Hall 4', -35, -31.6), spot('Station', -33.4, 31.4), spot('Signal', -12.6, 6), spot('Farm', 37.6, -39.4), spot('Stacks', 38.6, 23.8)],
      }),
    },
  });
}
