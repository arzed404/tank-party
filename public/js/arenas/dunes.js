'use strict';
// Dune Fortress: a bay reaches in from the sea, with a shrine on the island in it and three
// bridges out to it. An old mud fort on one shore, one on two levels on the other, a temple
// terrace between them. The souk and the oasis lie to the west; to the east they are digging
// something out of the sand that has been looking up at them for three thousand years.
{
  const SAND = 0xba966a, STONE = 0xb9a276, MUD = 0xab784a, WOOD = 0x7a5636, GOLD = 0xc9a24a, PALM = 0x8a9a4a, CLOTH = [0xb8442f, 0x2f7f8f, 0xd9a03f, 0x7a3f5f, 0xe6d6b0];
  const mud = { c: MUD, cap: 0xc9a672, kind: 'adobe', beam: 0x6a4a2e, shutter: 0x2f7f8f }, pale = { c: 0xbd9566, cap: 0xd9be8e, kind: 'adobe', beam: 0x6a4a2e, shutter: 0x8a4a34 }, stone = { c: STONE, cap: 0xd2be92 }, low = { c: 0xa48c62, cap: 0xc4b084 };
  const fort = { top: 0xab8357, side: 0x8f5f3a, trim: 0xf0d08a, ramp: 0x9c7046, band: 0xa06e42, face: 'adobe' }, white = { top: 0xb79b70, side: 0x9c7f56, trim: 0xf6e4ba, ramp: 0xa88a5e, band: 0xac8d62, face: 'adobe' }, holy = { top: 0xb09c74, side: 0x8c7854, trim: 0xf4e2b4, ramp: 0xa28e68, band: 0xa28d66 }, tomb = { top: 0xb08c5c, side: 0x926a44, trim: 0xf0d8a4, ramp: 0xa07c50, face: 'rock' };
  const isle = lake([[-9.4, 26], [-7.4, 19.8], [0, 17.8], [7.6, 19.6], [9.8, 26.6], [7.8, 34], [0.4, 36.4], [-7.2, 34.6]], 0.3), reef = lake([[-5.4, 45.4], [-1, 42.6], [4.6, 43.8], [5, 47.6], [0, 49.4], [-4.6, 48.4]], 0.5);
  const bay = without(lake([[-23, 74], [-25, 50], [-24.6, 38], [-22, 27], [-17.6, 17.6], [-9, 10.4], [1, 8], [11, 9.4], [19, 15.4], [23.6, 25], [25.4, 37], [27, 50], [30, 74]], 0.7), isle, reef);
  const pool = lake([[-46.5, -38], [-44, -42.4], [-38, -43.4], [-33.4, -40.6], [-33.6, -36], [-38.4, -33], [-44.4, -33.8]], 0.4);
  const ways = [
    [[-60, -40], [-62, -24], [-61, 1], [-56, 11]], [[-61, -8], [-50, -8.6], [-44, -4]], [[-40, -10], [-37, -16], [-27, -24], [-23.6, -33]], [[-60, -40], [-50, -30], [-30, -30], [-23, -33]], [[-37, 2], [-34, 10], [-32, 20], [-32, 32], [-34, 45]], [[-24, 27], [-32, 27]], [[-26.6, -8], [-14, -14], [-1, -16]], [[-1, -17], [-1, 8]], [[-32, 12], [-20, 6], [-6, 2], [8, 3], [20, 8], [29, 15]],
    [[19, -30], [46, -31], [59, -27], [61, -20]], [[61, -20], [46, -8], [37, -9], [37, -14]], [[61, -20], [60, 0]], [[44, -6], [46, 10], [44, 24], [31, 21]], [[25, 25.4], [33, 29]], [[37, 38], [36, 45]], [[-1, -14], [16, -12], [31, -14]], [[40, -43], [30, -40], [6, -44], [-16, -44], [-24, -36]],
  ];
  const near2 = (x, z, w = 2.2) => ways.some(p => near(x, z, p, w));

  function camel(x, z, rot, cloth = 0xb8442f, down = false) {
    const P = piece(x, z, rot), c = shade(0xc49a64, mrand(0.88, 1.1)), y = down ? -0.9 : 0, at = (u, v, h) => { const [a, b] = P.at(u, v); return [a, P.base + h + y, b]; };
    if (down) for (const v of [-0.38, 0.38]) { P.box(-0.62, v, 0.95, 0.3, 0.24, shade(c, 0.84)); P.box(0.6, v, 0.85, 0.28, 0.22, shade(c, 0.84)); } else for (const u of [-0.74, 0.7]) for (const v of [-0.23, 0.23]) { P.box(u, v, 0.17, 1.35, 0.17, shade(c, 0.84)); P.box(u + 0.04, v, 0.28, 0.12, 0.26, shade(c, 0.55)); }
    P.box(0, 0, 1.9, 0.68, 0.64, c, 1.22 + y); P.ball(0, 0, 0.66, shade(c, 0.96), 1.5 + y, 0.8); P.ball(-0.05, 0, 0.52, shade(c, 1.08), 2.08 + y, 1.15); P.box(-0.05, 0, 1.05, 0.72, 0.84, cloth, 1.36 + y); for (const u of [-0.42, 0.32]) P.box(u, 0, 0.12, 0.74, 0.86, 0xe6d6b0, 1.36 + y, 0, false);
    bar(at(0.8, 0, 1.6), at(1.36, 0, 1.36), 0.36, c); bar(at(1.28, 0, 1.3), at(1.6, 0, 2.42), 0.29, c); P.box(1.84, 0, 0.7, 0.3, 0.29, shade(c, 1.06), 2.28 + y); P.box(2.14, 0, 0.18, 0.2, 0.25, shade(c, 0.65), 2.28 + y); for (const v of [-0.13, 0.13]) P.box(1.56, v, 0.09, 0.2, 0.07, c, 2.54 + y, 0, false); bar(at(-0.94, 0, 1.75), at(-1.12, 0, 1.05), 0.08, shade(c, 0.6));
    P.solid(0.3, 0, 2.9, 0.9, 2.3 + y);
  }
  function sphinx(x, z, rot, k = 0.95, whole = true) {
    const P = piece(x, z, rot), c = shade(STONE, mrand(0.94, 1.06)), b = (u, v, w, h, d, m, y) => P.box(u * k, v * k, w * k, h * k, d * k, m, y * k);
    b(0, 0, 4.3, 0.66, 1.75, shade(c, 0.8), 0); b(0, 0, 4.4, 0.14, 1.85, shade(c, 1.12), 0.6); b(-0.55, 0, 2.6, 0.95, 1.05, c, 0.74); b(0.72, 0, 0.75, 1.35, 1, shade(c, 1.04), 0.74); for (const v of [-0.36, 0.36]) { b(1.32, v, 1.5, 0.38, 0.38, c, 0.74); P.ball(-1.4 * k, v * 1.3 * k, 0.62 * k, shade(c, 0.95), 1.2 * k, 0.9); }
    if (whole) { b(0.84, 0, 0.62, 0.8, 0.62, shade(c, 1.1), 2); b(0.7, 0, 0.6, 0.95, 1.1, shade(c, 0.86), 1.9); for (const y of [2.04, 2.32, 2.6]) b(0.7, 0, 0.62, 0.09, 1.12, 0x7f8f88, y); b(1.16, 0, 0.06, 0.1, 0.4, shade(c, 0.6), 2.44); b(0.74, 0, 0.7, 0.14, 0.9, shade(c, 1.1), 2.78); } else rubble(...P.at(1.6 * k, 1 * k), 2, rot, c);
    P.solid(0, 0, 4.3 * k, 1.75 * k, (whole ? 2.9 : 2) * k);
  }
  // What they are digging out: a king up to his chin in the sand.
  function king(x, z, rot) {
    const P = piece(x, z, rot, -0.15), c = 0xcdb282, dark = 0x4a3a28; heap(...P.at(-1.9, 1.5), 1.5, 0.9, SAND); heap(...P.at(1.9, -1.3), 1.7, 1.3, SAND);
    P.box(0, -0.35, 4.3, 3.1, 2.1, shade(c, 0.9)); P.box(0, -0.35, 3.5, 0.7, 2, shade(c, 0.94), 3.1); P.box(0, -0.35, 2.4, 0.4, 1.7, shade(c, 0.98), 3.75); for (let y = 0.3; y < 3; y += 0.46) P.box(0, -0.35, 4.34, 0.2, 2.14, 0x5f8a90, y, 0, false); for (const y of [3.2, 3.55]) P.box(0, -0.35, 3.54, 0.14, 2.04, 0x5f8a90, y, 0, false);
    P.box(0, 0.62, 2.3, 2.9, 1, c, 0.3); P.box(0, 0.7, 2.5, 0.34, 1.04, shade(c, 1.12), 3); P.box(0, 1.18, 0.34, 0.8, 0.34, shade(c, 1.05), 1.45); P.box(0, 1.15, 0.95, 0.14, 0.12, shade(c, 0.6), 0.98, 0, false); for (const u of [-0.58, 0.58]) { P.box(u, 1.14, 0.66, 0.2, 0.06, dark, 2.12, 0, false); P.box(u, 1.15, 0.26, 0.22, 0.07, 0xf0e6d0, 2.11, 0, false); P.box(u, 1.17, 0.8, 0.12, 0.14, shade(c, 0.75), 2.46, 0, false); P.box(u * 2.1, 0.5, 0.2, 0.7, 0.42, shade(c, 1.06), 1.75); }
    P.box(0, 1.02, 0.26, 0.85, 0.24, GOLD, 3.1); P.box(0, 1.14, 0.42, 0.34, 0.14, GOLD, 3.5); P.solid(0, 0, 4.4, 2.9, 3.7);
    for (const [u, v, a] of [[-2.9, -0.6, 0.2], [2.8, 1, -0.2]]) { const p = P.at(u, v), q = P.at(u * 0.78, v); for (const s of [-0.22, 0.22]) bar([p[0] + s, 0, p[1]], [q[0] + s, 3.2, q[1]], 0.08, WOOD); for (let i = 1; i < 7; i++) { const t = i / 7; bar([lerp(p[0], q[0], t) - 0.22, 3.2 * t, lerp(p[1], q[1], t)], [lerp(p[0], q[0], t) + 0.22, 3.2 * t, lerp(p[1], q[1], t)], 0.06, WOOD, 0.06, false); } }
  }
  // One of the pair that sits by the steps of the temple; of the other there is less left.
  function colossus(x, z, rot, whole) {
    const P = piece(x, z, rot), c = shade(STONE, 1.02), d = shade(c, 0.84);
    P.box(0, 0, 2.9, 0.5, 3.3, d); P.box(0, -0.5, 2.5, 1.7, 2, d, 0.5); P.box(0, -1.3, 2.3, whole ? 3.2 : 2.3, 0.5, d, 0.5); for (const u of [-0.55, 0.55]) { P.box(u, 0.7, 0.72, 1.7, 0.7, c, 0.5); P.box(u, 1.1, 0.72, 0.34, 1, c, 0.5); P.box(u, 0.1, 0.78, 0.66, 1.9, c, 1.75); }
    if (whole) { P.box(0, -0.6, 1.8, 1.9, 0.95, c, 2.3); for (const u of [-1.05, 1.05]) { P.box(u, -0.5, 0.42, 1.5, 0.6, c, 2.6); P.box(u * 0.8, 0.25, 0.4, 0.34, 1.4, c, 2.4); } P.box(0, -0.6, 1.7, 1.2, 0.8, d, 4.1); P.box(0, -0.35, 0.85, 1, 0.8, shade(c, 1.08), 4.2); for (const y of [4.25, 4.6, 4.95]) P.box(0, -0.6, 1.74, 0.12, 0.84, 0x5f8a90, y, 0, false); P.box(0, -0.5, 0.95, 0.9, 0.9, GOLD, 5.25); }
    else { P.slab(0.2, -0.6, 1.7, 0.7, 0.95, c, 2.5, 0.2); const [a, b] = P.at(-0.4, 3), Q = piece(a, b, rot + 0.7); Q.box(0, 0, 0.85, 0.9, 0.8, c); Q.box(0, -0.3, 1.5, 1, 0.5, d, 0, 0); Q.solid(0, -0.1, 1.5, 1.2, 1); }
    P.solid(0, 0, 2.9, 3.3, whole ? 5 : 2.8);
  }
  function obelisk(x, z) { const P = piece(x, z, 0.1); P.box(0, 0, 2.2, 0.35, 2.2, shade(STONE, 0.85)); P.box(0, 0, 1.7, 0.75, 1.7, STONE, 0.35); const m = P.tube(0, 0, 0.56, 0.92, 6.6, shade(STONE, 1.08), 1.1, 4), t = P.tube(0, 0, 0, 0.56, 0.8, GOLD, 7.7, 4); m.rotation.y = t.rotation.y = 0.1 + Math.PI / 4; for (let i = 0; i < 9; i++) for (const [u, v] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) P.box(u * (0.64 - i * 0.025), v * (0.64 - i * 0.025), u ? 0.05 : 0.3 - (i % 3) * 0.06, 0.24, u ? 0.3 - (i % 3) * 0.06 : 0.05, 0x8a7448, 1.6 + i * 0.62, 0, false); P.solid(0, 0, 1.8, 1.8, 7); }
  // Three-cornered cloth: the sails of the dhows.
  const cloth = (a, b, c, color) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b, ...c, ...a, ...c, ...b], 3)); return addMesh(g, std(color), 0, 0, 0); };
  function dhow(x, z, rot, { y = null, color = 0x7a4a2e, sail = 0xf0e2c4, k = 2 } = {}) {
    boat(x, z, rot, color, { k, y }); const P = piece(x, z, rot, y == null ? Math.max(-0.45, groundHeight(x, z)) : y), at = (u, h, v = 0) => { const [a, b] = P.at(u * k / 2, v); return [a, P.base + h * k / 2, b]; };
    bar(at(0.5, 0.4), at(0.9, 6.4), 0.2, 0x5a3c26); bar(at(3, 1.8), at(-2.4, 7), 0.13, 0x5a3c26); bar(at(3.6, 0.9), at(5, 1.8), 0.16, 0x5a3c26); P.box(-1.1 * k, 0, 0.6 * k, 0.5 * k, 1.2 * k, shade(color, 1.2), 0.5 * k); for (const v of [-1, 1]) P.box(0, v * 0.66 * k, 2.7 * k, 0.12 * k, 0.05, 0x2f7f8f, 0.36 * k, 0, false);
    if (sail) cloth(at(2.9, 1.9), at(-2.3, 6.9), at(-2.5, 1.7), sail); else bar(at(2.6, 2), at(-2.1, 6.5), 0.34, 0xe0d2b4);
  }
  function cannon(x, z, rot) { const P = piece(x, z, rot); P.slab(0, 0, 1.7, 0.3, 0.5, WOOD, 0.62, 0.08); for (const v of [-0.46, 0.46]) { P.roll(0.25, v, 0.46, 0.14, 0x4a3420, 0.46, true, 10); P.roll(0.25, v, 0.16, 0.2, GOLD, 0.46, true, 6); } P.roll(0.55, 0, 0.21, 2.1, 0x8a6a3a, 0.98); for (const u of [-0.4, 0.4, 1.5]) P.roll(u, 0, 0.26, 0.14, 0xa8823f, 0.98); P.solid(0.3, 0, 2.6, 1.2, 1.2); }
  function pots(x, z, colors = [0xb8683a, 0xc9824a, 0x9a5434]) { const P = piece(x, z, x * 2 + z); for (const [u, v, k, i] of [[-0.42, -0.2, 1, 0], [0.42, -0.1, 0.85, 1], [0, 0.5, 0.7, 2]]) { P.tube(u, v, 0.36 * k, 0.2 * k, 0.62 * k, colors[i], 0, 9); P.tube(u, v, 0.17 * k, 0.36 * k, 0.34 * k, colors[i], 0.62 * k, 9); P.tube(u, v, 0.23 * k, 0.17 * k, 0.12 * k, shade(colors[i], 1.2), 0.96 * k, 9); } P.post(0, 0, 0.78, 1); }
  // Nets, hung up to dry.
  function nets(x, z, rot, len = 5) { const P = piece(x, z, rot); for (let i = 0; i < 3; i++) P.tube((i - 1) * len / 2, 0, 0.07, 0.1, 2.3, WOOD, 0, 5); P.box(0, 0, len + 0.4, 0.1, 0.1, WOOD, 2.2); for (let u = -len / 2 + 0.2; u < len / 2; u += 0.34) P.box(u, 0.03, 0.035, 1.5, 0.035, 0x5f7f78, 0.68, 0, false); for (let y = 0.7; y < 2.2; y += 0.3) P.box(0, 0.03, len, 0.035, 0.035, 0x5f7f78, y, 0, false); for (let u = -len / 2 + 0.4; u < len / 2; u += 0.9) P.ball(u, 0.05, 0.12, 0xd98a3a, 0.66); P.solid(0, 0, len, 0.36, 2.2); }
  // A tower that catches the wind for the house below it.
  function windtower(x, z, h = 6.4, w = 2.4, rot = 0) { const P = piece(x, z, rot); P.box(0, 0, w, h, w, MUD); P.box(0, 0, w + 0.24, 0.26, w + 0.24, 0xc9a672, h); P.box(0, 0, w + 0.2, 0.2, w + 0.2, 0xc9a672, h - 2.4); for (const [u, v] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) for (const q of [-0.66, 0, 0.66]) P.box(u ? u * w / 2 : q, v ? v * w / 2 : q, u ? 0.08 : 0.36, 1.75, u ? 0.36 : 0.08, 0x2e2018, h - 2, 0, false); for (const y of [1.7, 3.1]) for (const q of [-0.8, 0, 0.8]) { P.roll(q, 0, 0.08, w + 0.9, 0x6a4a2e, y, true, 5); } P.solid(0, 0, w, w, h); }
  // A carpet over a wall or a rail.
  const carpet = (P, u, v, w, y, c) => { P.box(u, v, w, 1.5, 0.07, c, y); for (const q of [0.16, 1.2]) P.box(u, v, w + 0.01, 0.13, 0.09, 0xe6d6b0, y + q, 0, false); P.box(u, v, w * 0.4, 0.5, 0.09, shade(c, 1.5), y + 0.5, 0, false); };

  arena({
    key: 'dunes', name: 'Dune Fortress', blurb: 'Two forts across a bay and a shrine on the island between them. A souk, an oasis, a temple above it all - and a king they are still digging out',
    card: ['#e0bd86', '#b98352', '#2f9a9a'],
    sky: 0xe8cda2, zenith: 0x7fa9b8, hemi: [0xfff0da, 0x8a6440, 0.6], sun: [0xffe8c6, 0.8], sunAt: [-0.44, 1, 0.4],
    look: { top: 0xab8357, side: 0x8f5f3a, trim: 0xf0d08a, ramp: 0x9c7046, chevron: 0x5a3518, band: 0xa87444, deck: 0x9a7044, rail: 0x5a3c22, span: 'plank', face: 'adobe' },
    water: [[-0.5, 0x2f9aa2, 'water', null, 0.76]], bank: [0xb98f5c, 0x86653e], line: [0xfff4e0, 0.5], grain: 'sand',
    spawns: [[-61, 1], [61, -20], [-60, -40], [36, 45], [-34, 45], [-24, -20], [14, -10], [24, -43]],
    land() {
      terrain.rim = (x, z, d) => {
        const crest = 1 - Math.abs(noise2(x * 0.17 + 4, z * 0.26) * 2 - 1), h = smooth(c01(d / 12)) * 3.2 + smooth(c01((d - 3) / 26)) * crest * crest * 8 + smooth(c01((d - 34) / 40)) * noise2(x * 0.16, z * 0.16 + 6) * 7;
        return lerp(h, -2.2 * smooth(c01(d / 8)), smooth(c01((z - 48) / 8)) * smooth(c01((36 + (z - 50) * 1.1 - Math.abs(x - 1)) / 14)));
      };
      land.shore(2.1, either(bay, pool));
      const old = { span: 'stone', deck: 0xc2ab7e, rail: 0xa8926a };
      land.over(-1, 13, 5.6, 'z', old); land.over(-15.6, 28, 5.6, 'x'); land.over(16.6, 25.4, 5, 'x');
      land.deck(-66, 22, -45, 43, 3.2, fort); land.ramp(-59, 12.4, -53, 22, '+z', 3.2, fort); land.ramp(-45, 31, -35.4, 37, '-x', 3.2, fort);
      land.deck(53, 11, 66, 25, 3.2, white); land.deck(43, 25, 66, 42, 2, white); land.ramp(56, 1.2, 62, 11, '+z', 3.2, white); land.ramp(34.4, 26, 43, 32, '+x', 2, white); land.ramp(57, 25, 63, 31.6, '-z', 3.2, white, 2);
      land.deck(-15, -39, 11, -26, 2.4, holy); land.ramp(-5, -26, 2, -17.4, '-z', 2.4, holy); land.ramp(-23.6, -36, -15, -30, '+x', 2.4, holy); land.ramp(11, -33, 19.6, -27, '-x', 2.4, holy);
      land.deck(49, -50, 70, -38, 2.6, tomb); land.ramp(40, -46, 49, -40, '+x', 2.6, tomb); land.ramp(56, -38, 62, -29, '-z', 2.6, tomb);
    },
    paint(c, x, z, y, d, n) {
      if (d > 0.3) { paintCol(c, 0xc49c68, n, 0.1); return c.lerp(new THREE.Color(0xd8b684), smooth(c01((y - 2) / 8)) * 0.6); }
      paintCol(c, SAND, n, 0.1).lerp(new THREE.Color(0xa5794a), smooth(c01(noise2(x * 0.5 + 8, z * 0.5) * 2.4 - 1)) * 0.5);
      const s = shoreAt(x, z), green = x < -28 && z < -26 ? 6 : 1.6;
      return s > -green ? c.lerp(new THREE.Color(0x7f8c48), smooth(c01((s + green) / green)) * 0.7) : c;
    },
    art(A) {
      const dry = (x, z) => shoreAt(x, z) < -0.7, open = (x, z) => dry(x, z) && !near2(x, z);
      A.blobs(110, 1, 3.4, [0xcda673, 0xac8452, 0xd6b27e], 0.36, dry);
      // What the wind has drawn.
      for (let i = 0; i < 420; i++) { const x = A.rnd(-76, 72), z = A.rnd(-56, 56), l = A.rnd(2.4, 6), q = A.rnd(0, 6); if (!open(x, z)) continue; const pts = []; for (let k = 0; k <= 5; k++) pts.push([x + l * k / 5, z + Math.sin(q + k * 1.1) * 0.22 + k * 0.12]); A.line(pts, 0.11, 0x8a6236, { alpha: 0.22, round: true }); A.line(pts.map(([a, b]) => [a, b - 0.13]), 0.1, 0xfbe6bc, { alpha: 0.3, round: true }); }
      for (const p of ways) A.path(p, 3.4, 0xa98050, { alpha: 0.8 }); for (const p of ways.slice(0, 12)) A.tracks(p, 0x7a5430, 0.16, 1.7);
      // The square of the souk, the forecourt, the avenue.
      A.paving(0, 0, 0, 0, { size: 0.9, colors: [0xb09066, 0xa28056, 0xbc9c70], gap: 0x7a5e3a, alpha: 0.9, shape: g => { g.rect(-54, -11.4, 15, 13.8); g.rect(-41, -17, 4.6, 6); g.rect(-37.4, 0, 9, 4); } });
      A.paving(0, 0, 0, 0, { size: 1.25, colors: [0xb5a27a, 0xa6926c, 0xc0ae86], gap: 0x85704a, alpha: 0.88, shape: g => { g.rect(-13, -17.6, 24, 6); g.rect(19.6, -33, 24, 6); g.rect(-24.8, -36, 1.4, 6); } });
      A.line([[19.6, -33], [43.6, -33]], 0.4, 0xe6d6ae, { alpha: 0.7 }); A.line([[19.6, -27], [43.6, -27]], 0.4, 0xe6d6ae, { alpha: 0.7 }); for (let i = 0; i < 12; i++) A.stain(A.rnd(-50, 42), A.rnd(-36, 0), A.rnd(1.4, 3), SAND, 0.5);
      // On the island: a star of blue tiles under the sky.
      A.dot(0, 27, 6.4, 0xb5a27a); A.ring(0, 27, 6.1, 0.5, 0x2f7f8f); A.ring(0, 27, 5.2, 0.24, GOLD); for (let k = 0; k < 8; k++) { const a = k * TAU / 8, p = (q, r) => [Math.sin(q) * r, 27 + Math.cos(q) * r]; A.shape([p(a, 4.8), p(a + 0.39, 2.4), [0, 27], p(a - 0.39, 2.4)], k % 2 ? 0x2f7f8f : 0x3f97a4); A.shape([p(a + 0.39, 4.4), p(a + 0.62, 2.9), p(a + 0.39, 2.3), p(a + 0.16, 2.9)], 0xc9702f); } A.dot(0, 27, 1.1, GOLD); A.dot(0, 27, 0.75, 0x2f5f7f);
      // Carpets for sale, camels' feet, what the diggers have marked out.
      for (const [x, z, w, d, r, i] of [[-50.4, 0.6, 2.6, 1.6, 0.1, 0], [-47.4, 0.9, 2.4, 1.5, -0.1, 1], [-55, -9.4, 1.6, 2.6, 0.06, 3], [-39.8, -13.6, 2, 1.4, 0.3, 2], [-52.4, -28.4, 3, 2, 0.4, 3], [-20.4, -1.8, 2.8, 1.8, 0.3, 0]]) A.turned(x, z, r, () => { A.area(-w / 2, -d / 2, w / 2, d / 2, CLOTH[i]); A.area(-w / 2 + 0.18, -d / 2 + 0.18, w / 2 - 0.18, d / 2 - 0.18, 0xe6d6b0); A.area(-w / 2 + 0.3, -d / 2 + 0.3, w / 2 - 0.3, d / 2 - 0.3, shade(CLOTH[i], 0.8)); for (let q = -1; q <= 1; q++) A.shape([[q * w * 0.26, -d * 0.26], [q * w * 0.26 + 0.24, 0], [q * w * 0.26, d * 0.26], [q * w * 0.26 - 0.24, 0]], GOLD); });
      for (const p of [[[-30, -34], [-24, -20], [-22, -6], [-22, 2]], [[-48, -30], [-58, -22], [-60, -6]], [[52, 14], [47, 4], [40, 0]]]) A.along(p, 0.7, (x, z, ux, uz) => { const s = A.rnd() < 0.5 ? 0.24 : -0.24; A.blob(x - uz * s, z + ux * s, 0.13, 0x7a5430, 0.5); });
      for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) { const x = 28.4 + i * 2.5, z = -7.4 + j * 2.6, deep = (i * 3 + j * 5) % 4; if (x > 42 && z > -3) continue; A.area(x, z, x + 2.1, z + 2.2, deep ? 0xb0824c : 0x8a6236, 0.8); A.area(x, z, x + 2.1, z + 0.3, 0x5a3c20, 0.5); A.area(x, z, x + 0.24, z + 2.2, 0x5a3c20, 0.35); if (deep === 1) { A.shape([[x + 0.5, z + 0.8], [x + 1.5, z + 0.7], [x + 1.6, z + 1.5], [x + 0.6, z + 1.6]], 0xcdb282, 0.8); } if (deep === 2) A.specks(14, 0.1, 0.24, [0xb8683a, 0x2f7f8f], 0.9, null, [x + 0.3, z + 0.5, x + 1.8, z + 1.9]); }
      for (let i = 0; i <= 6; i++) A.line([[28.2 + i * 2.5, -7.8], [28.2 + i * 2.5, 2.8]], 0.05, 0xf5f0e0, { alpha: 0.7 }); for (let j = 0; j <= 4; j++) A.line([[27.8, -7.6 + j * 2.6], [43.6, -7.6 + j * 2.6]], 0.05, 0xf5f0e0, { alpha: 0.7 });
      A.grass(1500, [0x6f8a3a, 0x9aa850, 0x5a7a34], (x, z) => x < -28 && z < -26 && shoreAt(x, z) > -5 && shoreAt(x, z) < -0.3, 0.5); A.grass(700, [0x8a9a4a, 0xa8a858], (x, z) => shoreAt(x, z) > -1.8 && shoreAt(x, z) < -0.3, 0.42); A.specks(700, 0.08, 0.2, [0x8a6a42, 0xf0dcae, 0xa88452], 0.6, dry);
      A.bank(1.2, 0x9a7a48, 0.45); A.bank(0.4, 0xe6cfa0, 0.6);
    },
    bed(A) { A.bank(9, 0xd8c890, 0.4); A.bank(4, 0xe2d29c, 0.5); A.specks(900, 0.14, 0.5, [0xb8a878, 0x7f8a70, 0xe6d8ae], 0.6, null); A.blobs(34, 0.8, 2.4, [0x3f6f5a, 0x5a8a6a], 0.4, null); A.bank(0.35, 0xf2efdc, 0.6); },
    build() {
      let H, P;
      // ---- the old fort in the west ----
      H = ruin(-60.4, 37, 9.6, 8.6, { n: [[1.5, 2.8], [4.6, 0], [3.5, 2.9]], s: [[3.4, 2.9], [2, 0.95], [4.2, 2.8]], w: [[3.2, 2.9], [2, 0.95], [3.4, 2.7]], e: [[2, 2.7], [4.6, 0], [2, 2.9]] }, mud, tiles(0xb8905c, 0xc8a26c)); furnish(H, ['shelf', 3, -3.7, 0], ['bed', -3.6, 3.5, 180, 0x7a3f5f], ['table', 3.2, 3.2, 90]);
      wall(-62.5, 22.5, [[2.6, 2.3], [2, 0.95], [2.4, 2.3]], 0, mud, -1); wall(-49, 22.5, [[2.4, 2.2], [2, 0.95], [3.2, 2.4]], 0, mud, -1); wall(-45.5, 26.6, [[2.4, 2.4], [2, 0.95], [4.2, 2.2]], -Math.PI / 2, mud, -1); wall(-45.5, 40, [[2.2, 2.2], [2, 0.95], [1.6, 2.3]], -Math.PI / 2, mud, -1); wall(-50.6, 42.5, [[2.6, 2.2], [2, 0.95], [2.6, 2.3], [2, 0.95], [1.4, 2.2]], 0, mud, 1);
      for (const [x, z] of [[-65, 23], [-46, 22.9], [-45.9, 42.4]]) { tower(x, z, 1.5, 4.6, MUD, 0xc9a672); flag(x, z, 0xb8442f, 7); } wall(-52.4, 29.6, [[2.4, 2.2], [2, 0.95], [2.4, 2.3]], 0.12, mud, 1); cannon(-47.6, 25.6, -0.1); cannon(-47.4, 40, 0); P = piece(-49, 34.6); for (const [u, v, y] of [[0, 0, 0], [0.4, 0, 0], [0.2, 0.36, 0], [0.2, 0.14, 0.32]]) P.ball(u, v, 0.2, 0x2b2b2e, y + 0.2, 1, 1); barrels(-52.6, 40.4, [[0, 0], [1, 0.2]], [WOOD, 0x6a4a2e]); lamp(-55, 30.4, { h: 2.4, post: 0x3a2a1e, color: 0xffb45a });
      // ---- the souk ----
      H = ruin(-47, -16, 11, 9, { n: [[2.4, 2.7], [2, 0.95], [6.6, 2.9]], s: [[1.6, 2.8], [4.6, 0], [1.4, 2.6], [2, 0.95], [1.4, 2.7]], w: [[2.2, 2.7], [4.6, 0], [2.2, 2.8]], e: [[3, 2.8], [2, 0.95], [4, 2.7]] }, pale, tiles(0xb8683a, 0xcf9a62)); furnish(H, ['shelf', -1.6, -3.9, 0], ['shelf', 1, -3.9, 0], ['counter', 4.6, -1.4, -90, 0x7a5636], ['rug', -0.6, 0.2, 0, 0x2f7f8f, 0xe6d6b0]); pots(-43.2, -18.6); P = piece(-47, -11.5, 0); carpet(P, 2.4, 0.42, 1.3, 1.1, CLOTH[0]); carpet(P, 4.9, 0.42, 1.1, 1.1, CLOTH[3]);
      H = ruin(-31.6, -5.6, 10, 9, { n: [[2.6, 2.6], [4.6, 0], [2.8, 2.8]], s: [[3.4, 2.8], [2, 0.95], [4.6, 2.7]], w: [[1.6, 2.8], [4.6, 0], [2.8, 2.7]], e: [[2.4, 2.7], [2, 0.95], [4.6, 2.8]] }, mud, planks(0x9a7248)); furnish(H, ['bed', -3.6, 3.7, 180, 0x2f7f8f], ['stove', 4, 3.6, 180], ['table', 3.6, -3], ['rug', 0.2, 0.4, 0, 0x7a3f5f, 0xe6d6b0]);
      H = ruin(-45, 6.8, 11, 8.4, { n: [[1.4, 2.7], [4.6, 0], [1.6, 2.6], [2, 0.95], [1.4, 2.7]], s: [[4, 2.8], [2, 0.95], [5, 2.7]], w: [[3, 2.7], [2, 0.95], [3.4, 2.8]], e: [[1.8, 2.6], [4.6, 0], [2, 2.8]] }, mud, tiles(0xc49a62, 0xa8794a)); furnish(H, ['hearth', -4.7, 2.6, 90, 0xa8794a], ['counter', 0.6, 3.6, 180, 0x8a5a34], ['shelf', 3.6, 3.6, 180]); pots(-48.8, 9.6); pots(-41.4, 9.4, [0x2f7f8f, 0xc9824a, 0x3f97a4]);
      stall(-43.4, -9, 0, 0xb8442f, 0xf0e2c4, [0xd98a2a, 0xc8463a, 0xe0b84a]); stall(-40.8, 0.2, Math.PI, 0x2f7f8f, 0xf0e2c4, [0x8a5a34, 0xd9a03f, 0x7a3f5f]); stall(-54, -2, Math.PI / 2, 0xd9a03f, 0x7a3f5f, [0xc9a24a, 0xb8683a, 0x8a5a34]); well(-50, -5.2, 0xb8986a); awning(-38.4, -14.4, 0.3, 5.4, 4, 0xb8442f, 0xe6d6b0, 3); pots(-51.8, 0.6); barrels(-39.2, -3, [[0, 0], [0.5, 0.95]], [0xb8683a, 0x8a5a34]); for (const [x, z, i] of [[-54.8, -5, 0], [-53.6, -5.4, 2]]) { P = piece(x, z, 0.3); P.tube(0, 0, 0.42, 0.34, 0.6, 0xc8b48a, 0, 9); P.ball(0, 0, 0.36, [0xd9782a, 0, 0xc8463a][i], 0.6, 0.6); P.post(0, 0, 0.42, 0.7); }
      { const a = pole(-54.6, -11.6, 4.6, WOOD), b = pole(-39.6, 1.9, 4.4, WOOD), c = pole(-39, -10.6, 4.4, WOOD); garland(a, b, [CLOTH[0], CLOTH[4], CLOTH[1], CLOTH[2]], { sag: 0.7, step: 0.8, size: 0.42 }); garland(a, c, [CLOTH[2], CLOTH[4], CLOTH[3]], { sag: 0.6, step: 0.8, size: 0.42 }); } windtower(-37.4, 6.4, 6.6, 2.4); windtower(-55.2, -17.6, 6, 2.2);
      // ---- the caravan ----
      wall(-22, -7.4, [[2.6, 2.7], [2, 0.95], [2.4, 2.5]], -Math.PI / 2, mud, -1); wall(-19.4, 4.4, [[2.4, 2.4], [2, 0.95], [1.8, 2.6]], -0.25, mud, 1); camel(-24.8, 0.4, 0.5, 0xb8442f, true); camel(-20.6, -12.6, 2.6, 0x2f7f8f); camel(-26.4, -15.4, -1.2, 0xd9a03f); crate(-25.6, 4.4, 1.3, 1, 0.3, 0xa8824a); pallet(-23.4, 3.8, 0.2, 'sacks', 0xd9c08a); barrels(-28.6, 1.8, [[0, 0]], [0xb8683a]);
      // ---- the oasis ----
      for (const [x, z, k] of [[-49, -35.6, 1.1], [-47.8, -43.6, 1], [-36.4, -46, 1.1], [-30.6, -42.6, 1], [-30.8, -34.6, 1.1], [-41.6, -30.6, 1], [-51.4, -40.6, 0.95], [-43.6, -46, 1.05]]) palm(x, z, k); for (const [x, z] of [[-45.2, -34.4], [-46, -40.6], [-39.8, -43.2], [-33.4, -38.4], [-35.8, -34.4], [-42.4, -33.4]]) reeds(x, z, 8, PALM, 1.4); for (const [x, z] of [[-41.6, -39.6], [-37.6, -37.4], [-39.4, -41]]) for (let i = 0; i < 4; i++) { P = piece(x + (i % 2) * 0.8, z + i * 0.45, i, -0.52); P.tube(0, 0, 0.36, 0.36, 0.05, 0x5a8a3a, 0, 8, false); if (i === 1) P.ball(0.1, 0, 0.16, 0xf0b8c8, 0.14); }
      camel(-37.6, -30.4, Math.PI / 2 + 0.2, 0x7a3f5f); camel(-29.6, -38.6, Math.PI - 0.1, 0xb8442f); tent(-55, -27, 0.5, { w: 3.6, d: 4.6, color: 0x5a4438, floor: 0x7a3f2f }); tent(-48.4, -25.2, -0.2, { w: 3.4, d: 4.2, color: 0xd8c39a, floor: 0x2f5f6f }); campfire(-51.6, -31.6, 0.7); pots(-45.4, -28.4); boulder(-66, -31, 1.6, 1.5, 0xb98f5c); bush(-52.4, -45.6, 1, 0x7a8a44); bush(-28.4, -45.4, 1, 0x7a8a44);
      // ---- the temple ----
      H = ruin(-9, -34.6, 9, 8, { n: [[3.4, 3.2], [2, 0.95], [3.6, 3.3]], s: [[2, 3.2], [2, 0.95], [5, 3.3]], w: [[1.7, 3.2], [4.6, 0], [1.7, 3]], e: [[1.7, 3.1], [4.6, 0], [1.7, 3.3]] }, stone, flags(0xc8b48c, 0xbaa478, 0xd6c49c)); furnish(H, ['altar', 0.6, -3.1, 0, 0x2f7f8f]); for (const [u, v] of [[-3.6, 3.1], [3.6, 3.1]]) { const [x, z] = H.at(u, v); P = piece(x, z); P.tube(0, 0, 0.42, 0.2, 0.7, GOLD, 0.5, 8); P.tube(0, 0, 0.12, 0.3, 0.5, GOLD, 0, 6); P.tube(0, 0, 0, 0.32, 0.8, glow(0xff9a3a), 1.1, 6, false); P.post(0, 0, 0.45, 1.3); }
      for (const [x, z, h] of [[-1.6, -38, 4.2], [3, -38, 3.6], [7.4, -38, 4.2], [-1.6, -27.2, 0], [4.2, -27.2, 4.2], [9.6, -26.8, 1.6], [9.8, -36, 4], [9.8, -34.2, 0]]) if (h) column(x, z, h, shade(STONE, 1.05), 0xcab58a); for (const [a, b] of [[[-1.6, 6.9, -38], [3, 6.4, -38]], [[7.4, 6.9, -38], [9.8, 6.7, -36]]]) bar(a, b, 1.1, 0xd9c494, 0.6); P = piece(3.4, -36.4, 0.6); P.roll(0, 0, 0.5, 2.1, shade(STONE, 0.95), 0.5, false, 9); P.roll(1.8, 0.5, 0.5, 0.9, shade(STONE, 1.05), 0.5, false, 9); P.solid(0.5, 0.2, 3.2, 1.2, 1);
      colossus(-8.6, -22.4, 0, true); colossus(5.6, -22.4, 0, false); obelisk(13.4, -20.6);
      // Its twin, lying where it fell. It keeps one side of the open ground from looking straight at the other.
      { const lie = 0.52, c = Math.cos(lie), n = Math.sin(lie), ox = -3.6, oz = -8.6; for (const [u, w, h, len] of [[-3.9, 1.85, 1.75, 3.6], [-0.1, 1.65, 1.6, 3.6], [3.6, 1.4, 1.4, 3.4]]) { block(ox + u * c, oz - u * n, len, h, w, shade(STONE, 1.06), lie); for (let k = -1; k <= 1; k++) block(ox + (u + k) * c, oz - (u + k) * n, 0.4, 0.05, 0.7, 0x8a7448, lie, h, false); } const m = addMesh(drumGeo(0, 4), std(GOLD), ox + 6.2 * c, 0.72, oz - 6.2 * n); m.scale.set(0.95, 1.7, 0.95); m.rotation.set(0, lie, -Math.PI / 2, 'YXZ'); solid(ox + 0.2 * c, oz - 0.2 * n, 12, 1.8, 1.6, lie); block(ox - 7.4 * c, oz + 7.4 * n, 2.2, 0.7, 2.2, STONE, 0.3); solid(ox - 7.4 * c, oz + 7.4 * n, 2.2, 2.2, 0.9, 0.3); }
      wall(-13.8, -1, [[2.4, 2.3], [2, 0.95], [2.2, 1.9]], -Math.PI / 2 + 0.2, low, 1); wall(10, -2.8, [[2.4, 2.2], [2, 0.95], [2.6, 2.4]], 0.2, low, 1); wall(20, -20, [[2.2, 1.9], [2, 0.95], [2.4, 2.4]], 0.1, low, 1); boulder(20.6, -4.6, 1.8, 1.8, 0xb98f5c); boulder(-26, -40, 1.5, 1.4, 0xb98f5c); boulder(15.4, 3.8, 1.5, 1.4, 0xb98f5c); for (const [x, z, k] of [[17.6, 7.6, 1], [-14.6, 7.4, 1.05], [6.4, 4.4, 1], [23.6, 11.6, 1.1], [-23, 11.4, 1]]) palm(x, z, k);
      for (const [x, z, h] of [[-12, -46.6, 3.2], [-4, -46.6, 1.7], [4, -46.4, 3.4], [12, -46.6, 2.4], [14.6, -46, 3]]) column(x, z, h, shade(STONE, 0.98), 0xc4b086);
      // ---- the shrine ----
      wall(0, 34.4, [[2.2, 2.2], [2, 0.95], [2.6, 2.7], [2, 0.95], [2.2, 2.2]], 0, stone, 1); for (const [x, z, h] of [[-6, 21.8, 3.4], [6, 21.6, 2.4], [7, 31.6, 3.4], [-6.8, 32.2, 1.8]]) column(x, z, h, STONE, 0xcab58a); P = piece(0, 33, 0); P.tube(0, 0, 0.7, 0.34, 0.5, GOLD, 1, 10); P.tube(0, 0, 0.18, 0.5, 1, shade(STONE, 0.9), 0, 8); P.tube(0, 0, 0, 0.44, 1.2, glow(0xff9a3a), 1.45, 7, false); P.post(0, 0, 0.6, 2); palm(-8, 25.2, 0.8); reeds(8.8, 29.6, 6, PALM, 1.2); reeds(-8.4, 30.8, 6, PALM, 1.2);
      tower(0.6, 45.8, 1.9, 4.4, 0xb39a6c, 0xc4b086); boulder(-2.8, 46, 1.6, 2.4, 0xa8845a); boulder(3.6, 45.4, 1.4, 1.9, 0xa8845a); P = piece(0.6, 45.8); P.tube(0, 0, 0.5, 0.9, 0.6, 0x4a3a2e, 4.6, 8); P.tube(0, 0, 0, 0.6, 1.2, glow(0xffa04a), 5.1, 7, false);
      // ---- boats on the beach, boats in the bay ----
      dhow(-30.4, 10.6, 0.16, { color: 0x7a4a2e, sail: 0 }); dhow(-27.4, 32.6, 1.42, { color: 0x5a6a6a, sail: 0 }); nets(-37.6, 22.6, Math.PI / 2, 5); nets(-29, 26.4 - 1.6, 0.1, 4.4); barrels(-36, 14.6, [[0, 0], [0.9, 0.5], [-0.1, 1]], [0xb8683a, 0x8a5a34, 0x9a5434]); palm(-37.4, 28, 1); palm(-24.6, 22.4, 0.95); pots(-35.8, 26.2); crate(-26, 14.8, 1.3, 1, 0.5, 0xa8824a);
      dhow(-15.4, 40, 0.9, { y: -0.55, color: 0x6a3f28, sail: 0xf0e2c4 }); dhow(14.6, 36, 2.3, { y: -0.55, color: 0x2f5f6f, sail: 0xe6b87a }); boat(-14.6, 20.6, 0.5, 0x8a5a34, { y: -0.5, k: 1.1 }); boat(18, 20.8, -0.6, 0x3f7f8a, { y: -0.5, k: 1.1 });
      nets(38.8, 17.2, 0, 4.6); { P = piece(39.4, 22.6, 0.4); P.box(0, 0, 4.6, 0.7, 1.7, 0x3f7f8a, 0.3); P.box(0, 0, 4.4, 0.4, 1, 0x2f6f7a, 0.95); for (const s of [-1, 1]) P.slab(2.5, s * 0.4, 1.6, 0.7, 0.16, 0x3f7f8a, 0.65, 0, 0, s * 0.5); for (const u of [-1.5, 1.5]) P.box(u, 0, 0.24, 0.34, 2.2, WOOD); P.solid(0.3, 0, 5.4, 1.8, 1.2); } pots(26.8, 16.4); barrels(27.2, 25.2 - 4.6, [[0, 0], [0.2, 1]], [0x8a5a34, 0xb8683a]); palm(28.6, 34, 1.05); palm(25.4, 14, 0.9); wall(30, 37.4, [[2.2, 2.2], [2, 0.95], [2.2, 2.4]], 0.08, mud, 1); wall(28.4, 44.8, [[2.6, 2.4], [2, 0.95], [2.8, 2.3]], -Math.PI / 2, mud, 1); wall(-27, 43.8, [[2.8, 2.3], [2, 0.95], [2.4, 2.4]], -Math.PI / 2, mud, 1); crate(42, 39.6, 1.4, 2, 0.2, 0xa8824a);
      // ---- the harbour master's ----
      H = ruin(36, 9, 11, 9, { n: [[1.6, 2.8], [4.6, 0], [1.2, 2.6], [2, 0.95], [1.6, 2.8]], s: [[3, 2.7], [2, 0.95], [6, 2.9]], w: [[2.2, 2.8], [4.6, 0], [2.2, 2.7]], e: [[2.6, 2.7], [2, 0.95], [4.4, 2.8]] }, pale, tiles(0x5f8a8a, 0xe0d0a8)); furnish(H, ['desk', 4, 1.6, -90], ['shelf', 1.6, 3.9, 180], ['locker', 4.2, -3.9, 0, 0x7a5636], ['bed', -3.8, 3.8, 180, 0xb8442f]); windtower(43.6, 13.2, 6.4, 2.3);
      // ---- the fort in the east, on two levels ----
      H = ruin(49, 37, 9, 8, { n: [[2, 2.7], [4.6, 0], [2.4, 2.8]], s: [[3, 2.8], [2, 0.95], [4, 2.7]], w: [[3, 2.7], [2, 0.95], [3, 2.8]], e: [[1.7, 2.6], [4.6, 0], [1.7, 2.8]] }, pale, planks(0xa87e50)); furnish(H, ['bed', -3.3, -2.9, 0, 0xb8442f], ['bed', -3.3, 3.3, 180, 0xb8442f], ['locker', 1, 3.6, 180, 0x7a5636]);
      wall(54.4, 11.5, [[2.8, 2.4]], 0, pale, -1); wall(64, 11.5, [[2.2, 0.95], [1.8, 2.3]], 0, pale, -1); wall(53.5, 18, [[2.4, 2.3], [2, 0.95], [2.6, 2.4], [2, 0.95], [2.4, 2.3], [2.4, 0]], -Math.PI / 2, pale, 1); wall(60, 41.5, [[2.6, 2.2], [2, 0.95], [2.6, 2.4], [2, 0.95], [2.6, 2.2]], 0, pale, 1); wall(48, 25.5, [[2.6, 2.2], [2, 0.95], [2.8, 2.4], [2, 0.95]], 0, pale, -1); wall(65.5, 31, [[3, 2.3], [2, 0.95], [3, 2.2]], -Math.PI / 2, pale, -1);
      tower(64.2, 13, 1.6, 5, 0xcda470, 0xcfb282); tower(64.2, 40.4, 1.5, 4.6, 0xcda470, 0xcfb282); tower(43.9, 25.8, 1.4, 4.2, 0xcda470, 0xcfb282); for (const [x, z] of [[64.2, 13], [64.2, 40.4]]) flag(x, z, 0x2f7f8f, 7.4); cannon(55.4, 14.6, Math.PI + 0.2); cannon(55.4, 22, Math.PI - 0.1); crate(64.6, 23.4, 1.4, 1, 0.2, 0xa8824a); barrels(64.4, 34.4, [[0, 0], [-0.2, 1]], [WOOD, 0x6a4a2e]); lamp(55.4, 32.6, { h: 2.4, post: 0x3a2a1e, color: 0xffb45a }); pallet(63.6, 36.6 + 1.6, 0.1, 'sacks', 0xd9c08a);
      // ---- the avenue ----
      sphinx(25, -36, -Math.PI / 2); sphinx(33, -36, -Math.PI / 2, 0.95, false); sphinx(25, -24, Math.PI / 2, 0.95, false); sphinx(33, -24, Math.PI / 2); sphinx(41, -24, Math.PI / 2); column(38.6, -36.4, 1.6, STONE, 0xc4b086);
      // ---- the dig ----
      H = ruin(37, -13.6, 12, 9, { n: [[2.4, 1.9], [4.8, 0], [1.6, 0.95], [3.2, 2.2]], s: [[2, 2.1], [2, 0.95], [1.4, 1.9], [4.8, 0], [1.8, 2.3]], w: [[2.2, 2], [4.6, 0], [2.2, 0.95]], e: [[2.2, 2.2], [4.6, 0], [2.2, 1.9]] }, low, (A, x0, z0, x1, z1) => { A.slabs(x0, z0, x1, z1, 0.5, 0xe0d0a8, 0xcdb98c); const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2; for (const [r, w, c] of [[3.6, 0.34, 0x2f5f7f], [3.1, 0.2, 0xb8442f], [1.7, 0.3, 0x2f7f8f]]) A.ring(cx, cz, r, w, c); for (let i = 0; i < 12; i++) { const a = i * TAU / 12; A.dot(cx + Math.sin(a) * 2.4, cz + Math.cos(a) * 2.4, 0.3, i % 2 ? 0xb8442f : GOLD); } A.shape([[cx - 0.9, cz + 0.2], [cx, cz - 0.7], [cx + 1, cz], [cx, cz + 0.6]], 0x2f7f8f); A.line([[x0 + 0.5, z0 + 0.5], [x1 - 0.5, z0 + 0.5], [x1 - 0.5, z1 - 0.5], [x0 + 0.5, z1 - 0.5], [x0 + 0.5, z0 + 0.4]], 0.3, 0x2f5f7f, { dash: [0.5, 0.3] }); A.blobs(7, 0.6, 1.7, [SAND], 0.75, null, { at: [cx, cz, 5] }); });
      king(47.4, -2.8, -0.55); tent(50.2, -25, 0.25, { w: 3.6, d: 4.4, color: 0xe6dcc0 }); tent(50.8, -14.6, -0.3, { w: 3.4, d: 4.2, color: 0xe6dcc0 }); awning(48.6, -8.6, 0.1, 4.6, 3.4, 0xe6dcc0, 0xd0c09a, 2.8); furnish(piece(48.6, -8.8, 0.1), ['table', 0, 0, 0]); heap(28.4, 4.4, 1.9, 1.7, 0xc79a5e); heap(26.4, -9.6, 1.6, 1.4, 0xc79a5e); cart(27, -4.4, 0.5, SAND); crate(53.6, -10.8, 1.3, 1, 0.3, 0xa8824a); crate(55.2, -11.2, 1.1, 1, -0.2, 0xa8824a); hide(66, -8.4, -Math.PI / 2, WOOD, 3); { P = piece(41, -1, 0.4); for (const a of [0, 2.1, 4.2]) { const [p, q] = P.at(Math.sin(a) * 1.05, Math.cos(a) * 1.05); bar([p, 0, q], [P.x, 2.9, P.z], 0.12, WOOD); } P.box(0, 0, 0.05, 1.6, 0.05, 0x3a2a1e, 1.2, 0, false); P.box(0, 0, 0.9, 0.7, 0.7, STONE, 0.5); P.post(0, 0, 1, 1.4); } sign(piece(53.6, -30.4, 0.3), 'DIG', 0, 0, 1.4, { size: 0.6, color: 0x5a3c22, ink: 0xf0e2c4, posts: true });
      boulder(47.6, 19, 1.9, 1.9, 0xb98f5c); boulder(49, 7.4, 1.4, 1.3, 0xb98f5c); camel(51, 9.4, 2.4, 0x2f7f8f, true); camel(65.6, -1.4, -1.9, 0xb8442f); bush(24.4, 2, 1, 0x9a8a4a); bush(54.4, 6.6, 1, 0x9a8a4a); trough(64.6, 3.6, 1.5);
      // ---- the tombs ----
      wall(52.6, -38.5, [[2.4, 2.2], [2, 0.95], [2.4, 2]], 0, stone, 1); wall(64, -38.5, [[2, 0.95], [2, 2.2]], 0, stone, 1); column(50.4, -46, 3, STONE, 0xc4b086); column(55, -46, 2, STONE, 0xc4b086); column(64.6, -46, 3.2, STONE, 0xc4b086); sandbags(60, -45.6, 3.6, 0); crate(65, -41.4, 1.3, 1, 0.2, 0xa8824a);
      for (const [x, w] of [[34, 9], [57.4, 13]]) { P = piece(x, -56.4, 0, 0); P.box(0, 0, w, 7.4, 2, 0xc09a66); P.box(0, 0.4, w + 1, 0.7, 2.6, 0xe0c48e, 7.4); P.box(0, 0.9, w - 0.8, 0.5, 1, 0xe0c48e, 6.2); P.box(0, 1.02, 2.6, 4.4, 0.1, 0x1c140e, 0, 0, false); for (let u = -w / 2 + 1.1; u < w / 2; u += (w - 2.2) / 3) { P.tube(u, 1.3, 0.5, 0.6, 5.6, 0xd2b07a, 0.4, 9); P.box(u, 1.3, 1.3, 0.4, 1.3, 0xe0c48e); P.box(u, 1.3, 1.3, 0.34, 1.3, 0xe0c48e, 5.9); } }
      // ---- palms, stones, thorn bushes ----
      for (const [x, z, k] of [[-66, -16, 1.1], [-65.4, 13.4, 1], [-40, 16.4, 0.95], [-41.6, 41.2, 1], [45, 46.6, 1.05], [64, 46.4, 1], [52, 1.4, 0.95], [33, -44.4, 1]]) palm(x, z, k); for (const [x, z, r] of [[54.6, 46.8, 1.5], [8.6, -13.4, 1.2], [-17.6, -22, 1.5], [44.6, -36, 1.5]]) boulder(x, z, r, r * 0.95, 0xb98f5c); for (const [x, z] of [[-57, -21.6], [-65.6, -8], [-28, -20.6], [16.6, -39.6], [27.4, -18.6], [62.6, -9], [-10.4, -14.6], [24.6, 46.6], [-57.6, 9.6 - 1.4]]) bush(x, z, 0.9, 0x9a8a4a);
      // ---- far away: the pyramids, the city, the caravan on the dune ----
      for (const [x, z, r, h] of [[60, -205, 58, 62], [-22, -240, 52, 55], [128, -170, 34, 34]]) { P = piece(x, z, 0, -4); for (let i = 0; i < 9; i++) { const m = P.tube(0, 0, r * (1 - (i + 1) / 10) * 1.02, r * (1 - i / 10), h / 10 + 0.1, shade(0xc49c66, 0.96 + (i % 2) * 0.025 + (i > 7 ? 0.14 : 0)), h * i / 10, 4, false); m.rotation.y = Math.PI / 4; } P.tube(0, 0, 0, r * 0.1, h / 10, 0xf0dcae, h * 0.9, 4, false).rotation.y = Math.PI / 4; }
      for (let i = 0; i < 44; i++) { const w = mrand(6, 13), h = mrand(5, 13), x = -160 + mrand(-26, 24), z = -34 + mrand(-52, 52); block(x, z, w, h + 5, w * mrand(0.7, 1.2), shade(0xd8ae7c, mrand(0.86, 1.1)), mrand(-0.2, 0.2), 0, false, 3); block(x + w / 2 + 0.05, z, 0.1, 1.4, w * 0.24, 0x5a3f2a, 0, h * 0.7, false, 5); if (i % 9 === 4) addMesh(lumpGeo[1], std(i % 2 ? 0x5fa0a0 : 0xe6cfa0), x, h + 8, z, false).scale.set(w * 0.5, w * 0.55, w * 0.5); if (i % 7 === 3) { block(x, z, 2.6, h + 14, 2.6, 0xd2a870, 0, 0, false, 3); addMesh(drumGeo(0, 6), std(0x5fa0a0), x, h + 18.5, z, false).scale.set(1.9, 3.4, 1.9); } }
      for (let i = 0; i < 5; i++) { const x = 8 + i * 5.2, z = -92 - i * 1.3, y = terrain.rim(x, z, -DEEP - z) - 0.3; P = piece(x, z, 0.1, y); P.box(0, 0, 2.4, 0.9, 0.8, 0x7a5434, 1.6); P.ball(0, 0, 0.7, 0x7a5434, 2.7, 1); for (const u of [-0.9, 0.9]) P.box(u, 0, 0.24, 1.7, 0.6, 0x6a4a2e); P.slab(1.5, 0, 0.36, 1.6, 0.34, 0x7a5434, 2.6, -0.4); P.box(2, 0, 0.8, 0.36, 0.34, 0x7a5434, 3.2); }
      peaks({ n: 12, far: [230, 300], high: [16, 34], wide: [70, 120], color: 0xc29868, from: 2.2, to: 5.6 });
      scatter(90, 5, [{ geo: new THREE.DodecahedronGeometry(1, 0), mat: std(0xb98f5c), at: s => ({ y: 0.3 * s, sx: s * 1.4, sy: s * 0.8, sz: s * 1.2 }) }], 150);
    },
    zones: {
      2: sidesAt({
        at: [[-61, 1, -48, -6], [61, -20, 46, -12]], flags: [[-60.4, 37], [59, 18]],
        points: [spot('Souk', -44.6, -4.2), spot('Temple', 3.4, -32.4), spot('Shrine', 0, 27), spot('Dig', 37, -13.6)],
      }),
      3: sidesAt({
        at: [[-61, 1, -48, -6], [24, -43, 14, -36], [36, 45, 34, 34]], posts: [0, 0, [[61, 46]]], flags: [[-60.4, 37], [56, -42.6], [59.6, 36.4]],
        points: [spot('Souk', -44.6, -4.2), spot('Temple', 3.4, -32.4), spot('Shrine', 0, 27), spot('Dhows', -31.8, 19), spot('Nets', 31.6, 20.4)],
      }),
      4: sidesAt({
        at: [[-61, -36, -48, -26], [36, 45, 34, 34], [-34, 45, -31, 32], [61, -20, 46, -12]], posts: [0, [[61, 46]], 0, 0], flags: [[-47, -15.4], [59.6, 36.4], [-60.4, 37], [53, -42.6]],
        points: [spot('Souk', -44.6, -4.2), spot('Temple', 3.4, -32.4), spot('Shrine', 0, 27), spot('Dig', 37, -13.6), spot('Dhows', -31.8, 19), spot('Nets', 31.6, 20.4)],
      }),
    },
  });
}
