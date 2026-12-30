'use strict';
// Highland Pass: a burn comes down from the waterfall under the viaduct and winds through
// the glen to the loch. Four ways over it: the toll bridge, the old gatehouse with its two
// gates that do not face each other, the mill bridge and a few planks. Chapel, stone circle
// and forge on one side; farm, crag and shieling on the other, and sheep everywhere.
{
  const GRASS = 0x67824a, HEATH = 0x8a5f8c, BRACKEN = 0xb07a3a, MOSS = 0x6f8a4a, GREY = 0x85827a, WOOD = 0x7a5a3a, DARK = 0x4a3626, STRAW = 0xd2ae58;
  const dyke = { c: 0x7f7c73, cap: 0x9a978c, thick: 0.62 }, stone = { c: GREY, cap: 0xb9b4a4 }, keep = { c: 0x74756a, cap: 0xb9b4a4 }, croft = { c: 0xd6d1c2, cap: 0x8f8b80, kind: 'plaster', beam: 0x5f4a36, shutter: 0x3f6f8f }, boards = { c: 0x7c5a3c, kind: 'boards', thick: 0.5 }, sooty = { c: 0x5f5c58, cap: 0x9a968c };
  const crag = { top: 0x7f8a66, side: 0x55594d, trim: 0xd6c88e, ramp: 0x7b7d62, face: 'rock' }, knoll = { top: 0x7b9155, side: 0x6a6455, trim: 0xd8cda0, ramp: 0x8d8768, band: 0x4f4a40 }, flagged = { top: 0x928e82, side: 0x5a5850, trim: 0xd6c88e, ramp: 0x8f8a7c, band: 0x44423c };
  const burn = stream([[-15, -76, 9], [-17, -58, 8], [-18.6, -43, 7.4], [-20, -31, 7.4], [-17.4, -17, 7.6], [-9.8, -6.8, 8], [2, -2.6, 8], [12, 1.4, 8], [18, 11, 7.6], [16.6, 25, 7.6], [19.4, 38, 8], [19, 52, 9.4], [14, 78, 22]], 0.6);
  const ways = [
    [[-60, -36], [-46, -33], [-32, -31.4], [-19, -33], [-7, -34.6]], [[-60, -36], [-63, -20], [-63, 2], [-58, 9], [-55, 30], [-58, 38]], [[-46, -33], [-47, -18], [-46.6, -2], [-44, 6], [-30, 9], [-14, 13], [-2, 9], [4.4, 6]], [[-58, 38], [-40, 36.4], [-22, 34], [-10, 32]], [[-22, 34], [-14, 41], [4, 43], [19, 43], [34, 43], [52, 34], [60, 32]],
    [[-7, -34.6], [-5, -24], [-0.4, -10]], [[4.4, 5], [4, 17]], [[4, 13], [17, 20], [27, 23.6], [40, 27.6], [60, 32]], [[-1, -12], [9, -19]], [[4, -14], [20, -13], [31.6, -5], [42, -12], [47, -24], [60, -40]], [[60, -40], [44, -38.6], [30, -38]], [[60, 32], [64, 14], [63.6, -8], [56, -18], [47, -24]], [[48, 14], [55, 9]], [[-31, 9], [-27, 16]],
  ];
  const shorn = (x, z, w = 2.4) => !ways.some(p => near(x, z, p, w));

  function sheep(x, z, rot = x * 3 + z, black = false) {
    const P = piece(x, z, rot), w = black ? 0x47423d : 0xe9e3d4, f = black ? 0x1d1b1a : 0x2d2a27;
    for (const u of [-0.36, 0.36]) for (const v of [-0.22, 0.22]) P.box(u, v, 0.12, 0.45, 0.12, f);
    P.ball(0, 0, 0.58, w, 0.78, 0.82); P.ball(-0.36, 0.05, 0.44, shade(w, 0.94), 0.8, 0.85); P.ball(0.34, -0.04, 0.45, shade(w, 1.03), 0.84, 0.85); P.box(0.84, 0, 0.44, 0.34, 0.3, f, 0.84); P.ball(0.7, 0, 0.24, w, 1.18, 0.7);
    for (const s of [-1, 1]) P.box(0.72, s * 0.24, 0.12, 0.08, 0.24, f, 1.02, 0, false); P.post(0, 0, 0.72, 1.2);
  }
  function stag(x, z, rot) {
    const P = piece(x, z, rot), c = 0x8a5a36, y = P.base, at = (u, v, h) => { const [a, b] = P.at(u, v); return [a, y + h, b]; };
    for (const u of [-0.7, 0.62]) for (const v of [-0.2, 0.2]) P.box(u, v, 0.15, 1.15, 0.15, shade(c, 0.7)); P.box(0, 0, 1.8, 0.72, 0.6, c, 1.1); P.box(-0.92, 0, 0.12, 0.34, 0.24, 0xe6d8b8, 1.5); P.slab(0.98, 0, 0.4, 1.15, 0.4, shade(c, 0.9), 2.05, -0.4); P.box(1.36, 0, 0.62, 0.3, 0.28, c, 2.42);
    for (const s of [-1, 1]) { bar(at(1.16, s * 0.1, 2.7), at(0.86, s * 0.62, 3.5), 0.08, 0xd9c7a0); bar(at(1.02, s * 0.34, 3.08), at(1.36, s * 0.5, 3.5), 0.07, 0xd9c7a0); bar(at(0.92, s * 0.52, 3.35), at(0.62, s * 0.56, 3.8), 0.07, 0xd9c7a0); }
    P.solid(0.1, 0, 2, 0.8, 2.4);
  }
  // A stone somebody stood on end four thousand years ago.
  function menhir(x, z, rot, h = 3, w = 1.3) {
    const P = piece(x, z, rot), c = shade(0x7d7c74, mrand(0.85, 1.12)); P.slab(0, 0, w, h + 0.4, 0.72, c, h / 2, mrand(-0.07, 0.07), mrand(-0.05, 0.05)); P.slab(w * 0.16, 0.1, w * 0.62, h * 0.72, 0.74, shade(c, 1.12), h * 0.38, 0.03); P.ball(-w * 0.2, 0, 0.42, MOSS, h - 0.05, 0.4); P.ball(w * 0.3, 0.3, 0.34, shade(MOSS, 0.85), 0.2, 0.7);
    onFloor(A => A.blobs(5, 0.5, 1, [0x4d6a34, 0x8a9a5a], 0.5, null, { at: [x, z, 1.2] })); P.solid(0, 0, w, 0.8, h);
  }
  const stook = (x, z) => { const P = piece(x, z, x); P.tube(0, 0, 0.36, 0.66, 1.05, STRAW, 0, 7); P.tube(0, 0, 0.5, 0.34, 0.5, shade(STRAW, 1.15), 1.02, 7); P.tube(0, 0, 0.4, 0.42, 0.12, 0x8a6a34, 0.94, 7); P.post(0, 0, 0.62, 1.45); };
  // The wheel of the mill, half in the water.
  function millwheel(x, z, y, r) {
    const P = piece(x, z, 0, 0), n = 12, at = (a, k, u) => [x + u, y + Math.cos(a) * r * k, z + Math.sin(a) * r * k];
    P.roll(0, 0, 0.2, 2.6, DARK, y, false, 7);
    for (const u of [-0.55, 0.55]) for (let i = 0; i < n; i++) { const a = i * TAU / n, b = a + TAU / n; bar(at(a, 1, u), at(b, 1, u), 0.16, WOOD, 0.3); if (i % 2) bar(at(a, 0, u), at(a, 1, u), 0.13, DARK); }
    for (let i = 0; i < n; i++) { const a = (i + 0.5) * TAU / n, m = addMesh(unitBox, std(shade(WOOD, 0.85)), ...at(a, 1.02, 0)); m.scale.set(1.2, 0.5, 0.1); m.rotation.x = a; }
    for (const [u, v] of [[0.2, 0.9], [-0.4, 1.4], [0.5, 1.8], [-0.2, 2.3]]) addMesh(lumpGeo[0], std(0xe4f1f4), x + u, -0.42, z + v, false).scale.set(0.6, 0.16, 0.5);
    onFloor(A => A.stain(x - 1.6, z, 2.6, 0x26331f, 0.4));
  }
  // Coloured wool, hung out between two posts.
  function line(x, z, rot, len, colors) {
    const P = piece(x, z, rot); for (const u of [-len / 2, len / 2]) { P.box(u, 0, 0.16, 2.3, 0.16, WOOD); P.box(u, 0, 0.14, 0.12, 1, WOOD, 2.1); } P.box(0, 0, len, 0.04, 0.04, 0x3a342c, 2.14, 0, false);
    const n = Math.floor((len - 0.4) / 1.25); for (let i = 0; i < n; i++) { const c = colors[i % colors.length], u = (i - (n - 1) / 2) * 1.25, l = mrand(1.2, 1.55); P.box(u, 0, 1.06, l, 0.07, c, 2.14 - l); for (const q of [0.3, 0.7]) { P.box(u, 0, 1.07, 0.09, 0.08, shade(c, 1.6), 2.14 - l * q, 0, false); P.box(u - 0.5 + q, 0, 0.09, l, 0.08, shade(c, 0.6), 2.14 - l, 0, false); } }
    P.solid(0, 0, len, 0.4, 2.2);
  }
  // A small pen for sheep, laid in a ring, with two ways in.
  function fold(x, z, r, gates) { const n = 14; for (let i = 0; i < n; i++) { if (gates.includes(i)) continue; const a = (i + 0.5) * TAU / n; wall(x + Math.sin(a) * r, z + Math.cos(a) * r, [[TAU * r / n + 0.34, i % 3 ? 0.98 : 1.1]], a, dyke); } }
  function cairn(x, z, r, h) { const P = piece(x, z, x), n = 5; for (let i = 0; i < n; i++) { const t = i / n, q = r * (1 - t * 0.86); for (let k = 0; k < Math.round(q * 6); k++) { const a = k * TAU / Math.round(q * 6) + i; P.slab(Math.sin(a) * q * 0.72, Math.cos(a) * q * 0.72, 0.74, h / n * 1.1, 0.6, shade(GREY, mrand(0.78, 1.16)), h * (t + 0.5 / n), 0.04, 0, a); } P.tube(0, 0, q * 0.7, q * 0.8, h / n, shade(GREY, 0.7), h * t, 8, false); } P.box(0, 0, 0.16, 1.6, 0.16, DARK, h - 0.2); P.post(0, 0, r, h); }
  // The railway passes high above the glen, and has stopped there.
  function viaduct(x0, x1, z, top) {
    const n = 11, w = (x1 - x0) / n, c = 0x8b887e, r = w / 2 - 0.8, arch = top - 2.2 - r;
    for (let i = 0; i <= n; i++) { const x = x0 + i * w; addMesh(unitBox, std(shade(c, 0.94)), x, top / 2 - 2, z, false).scale.set(1.6, top + 2.4, 4); addMesh(unitBox, std(shade(c, 1.12)), x, arch, z, false).scale.set(2.1, 0.4, 4.4); }
    for (let i = 0; i < n; i++) { const m = x0 + (i + 0.5) * w; for (let k = 0; k < 8; k++) { const a = Math.PI * k / 8, b = Math.PI * (k + 1) / 8; bar([m + Math.cos(a) * r, arch + Math.sin(a) * r, z], [m + Math.cos(b) * r, arch + Math.sin(b) * r, z], 3.8, shade(c, k % 2 ? 0.84 : 0.92), 0.6, false); const xm = m + Math.cos((a + b) / 2) * r, ym = arch + Math.sin((a + b) / 2) * r; const f = addMesh(unitBox, std(c), xm, (ym + top) / 2 + 0.1, z, false); f.scale.set(w / 8 + 0.12, Math.max(0.2, top - ym), 3.5); } }
    addMesh(unitBox, std(shade(c, 1.05)), (x0 + x1) / 2, top + 0.1, z, false).scale.set(x1 - x0 + 2, 0.5, 4.6); for (const v of [-2.1, 2.1]) addMesh(unitBox, std(c), (x0 + x1) / 2, top + 0.7, z + v, false).scale.set(x1 - x0 + 2, 0.9, 0.35);
    downAt(top + 0.3, () => { locomotive(x0 + w * 6.9, z, Math.PI, 0x7a2f2a, 0xd9b25a, true); for (const [i, k] of [[8.35, 0], [9.35, 1], [10.35, 0]]) wagon(x0 + w * i - 0.4, z, 0, 'coach', k ? 0x7a2f2a : 0x6a2a26); });
  }

  arena({
    key: 'highland', name: 'Highland Pass', blurb: 'A burn winds through the glen and only bridges cross it: the toll bridge, the old gatehouse, the mill. Standing stones, a crag to snipe from, and sheep in the way',
    card: ['#b7c6c8', '#8a5f8c', '#62854a'],
    sky: 0xc6d2d2, zenith: 0x6c93a8, hemi: [0xeaf2f2, 0x4a5640, 0.62], sun: [0xfff0d6, 0.84], sunAt: [0.4, 1, 0.42],
    look: { top: 0x928e82, side: 0x55534c, trim: 0xd6c88e, ramp: 0x8a7a58, chevron: 0x3f3a2a, band: 0x69665d, deck: 0x86694a, rail: 0x4f3a28, span: 'plank' },
    water: [[-0.55, 0x3f6f80, 'water', null, 0.8]], bank: [0x6f7a4c, 0x4a4436], line: [0xf5eccc, 0.45], grain: 'grass',
    spawns: [[-60, -30], [60, 27], [-52, 38], [54, -39], [-7, -28], [-14, 25], [33, -15], [30, 40]],
    land() {
      terrain.rim = (x, z, d) => {
        const hill = smooth(c01(d / 10)) * 5.4 + smooth(c01((d - 5) / 16)) * (3 + noise2(x * 0.7, z * 0.7) * 7) + smooth(c01((d - 24) / 26)) * noise2(x * 0.4 + 9, z * 0.4) * 12;
        const glen = z < -50 ? smooth(c01((Math.abs(x + 17) - 7) / 26)) * 0.78 + 0.22 : 1, loch = smooth(c01((z - 46) / 12));
        return lerp(hill * glen, -2.6 * smooth(c01(d / 9)), loch);
      };
      land.shore(2.1, burn);
      const old = { span: 'stone', deck: 0x8a877c, rail: 0x7a776d };
      land.over(-19.4, -33, 6, 'x', old); land.over(2, -2.6, 11, 'z', old); land.over(17.6, 20, 5.6, 'x', { deck: 0x8a6a48 }); land.over(19.2, 43, 4.8, 'x', { deck: 0x8f7450 });
      land.deck(-36, -14, -25, -3, 2.8, crag); land.ramp(-34, -3, -28, 6.4, '-z', 2.8, crag); land.ramp(-45.4, -12, -36, -6, '+x', 2.8, crag);
      land.deck(27, 8, 38, 19, 2.6, crag); land.ramp(29, -1, 35, 8, '+z', 2.6, crag); land.ramp(38, 11, 47, 17, '-x', 2.6, crag);
      land.deck(0, -43.4, 22, -28, 1.8, knoll); land.ramp(-8, -38, 0, -32, '+x', 1.8, knoll); land.ramp(6, -28, 12, -20, '-z', 1.8, knoll); land.ramp(22, -41, 30, -35, '-x', 1.8, knoll);
      land.deck(-2, 25, 12, 38, 1.6, flagged); land.ramp(1, 17, 7, 25, '+z', 1.6, flagged); land.ramp(-10, 29, -2, 35, '+x', 1.6, flagged);
    },
    paint(c, x, z, y, d, n) {
      const heath = smooth(c01(noise2(x * 0.42 + 5, z * 0.42) * 3 - 1.2));
      if (d > 0.3) {
        paintCol(c, 0x66804c, n, 0.2).lerp(new THREE.Color(HEATH), heath * 0.62).lerp(new THREE.Color(BRACKEN), smooth(c01(noise2(x * 0.6, z * 0.6 + 20) * 2.4 - 1.3)) * 0.5);
        return c.lerp(new THREE.Color(0x7b7a72), smooth(c01((y - 8 + n * 5) / 7)) * 0.8);
      }
      paintCol(c, GRASS, n, 0.16).lerp(new THREE.Color(0x7c9650), smooth(c01(noise2(x * 0.8, z * 0.8 + 3) * 2 - 0.7)) * 0.5);
      return c.lerp(new THREE.Color(0x83657f), heath * 0.72);
    },
    art(A) {
      const wild = (x, z) => shorn(x, z) && !(x < -48 && z > 11 && z < 30), dry = (x, z) => shoreAt(x, z) < -0.6 && shorn(x, z, 2), heath = (x, z) => noise2(x * 0.42 + 5, z * 0.42) > 0.48 && dry(x, z);
      A.blobs(130, 0.8, 3, [0x56793f, 0x7f9c54, 0x4b6b38], 0.4, wild); A.blobs(150, 0.8, 2.6, [HEATH, 0x9a6f9c, 0x75507a], 0.46, heath); A.blobs(46, 0.6, 1.8, [BRACKEN, 0xc08a48, 0x8a6436], 0.4, dry);
      for (const p of ways) A.path(p, 3.6, 0x9d8a66, { alpha: 0.88, stones: true }); for (const p of ways) A.tracks(p, 0x4a3b28, 0.2, 1.7);
      A.grass(13000, [0x3f6a30, 0x86a858, 0x577f3e, 0xa8b46a], dry, 0.45); A.grass(6500, [0xb07ab2, 0x8a5a8a, 0xcaa0ca], heath, 0.45); A.specks(420, 0.1, 0.2, [0xf5f0e0, 0xe8c84a, 0xc06ad0], 0.8, dry);
      A.bank(1.1, 0x5b6a3c, 0.6); A.bank(0.5, 0x8d8a7c, 0.7);
      // The field: stubble in rows, and what the plough did next to it.
      A.area(-67, 12, -50, 29.6, 0xc2a860, 0.85); for (let i = 0; i < 13; i++) { A.line([[-66.4, 12.9 + i * 1.32], [-50.4, 12.9 + i * 1.32]], 0.42, 0xa58a48, { alpha: 0.7 }); A.line([[-66.4, 13.3 + i * 1.32], [-50.4, 13.3 + i * 1.32]], 0.14, 0xe0cb88, { alpha: 0.6, dash: [0.6, 0.3] }); } A.path(ways[1], 3.6, 0x9d8a66, { alpha: 0.8 }); A.tracks(ways[1], 0x4a3b28, 0.24, 1.7);
      for (let i = 0; i < 6; i++) A.line([[-38, 23.4 + i * 1.7], [-33.4, 23.4 + i * 1.7]], 1, 0x5f4a34, { alpha: 0.7 });                       // cabbages
      // The peat, and the place where they danced round the stones.
      A.blobs(12, 1, 2.6, [0x3a2f26, 0x2f2820], 0.72, null, { at: [-23, 43.4, 4] }); for (const [x, z, r] of [[-24, 42.6, 1.4], [-20.4, 44.4, 1], [38, -9.6, 1.1], [-44, -40, 1.2]]) A.puddle(x, z, r, 0xb7c6c8);
      A.ring(46, -25, 8.4, 2.4, 0x9a8f68, 0.35); A.ring(46, -25, 5.2, 0.4, 0xb8ad84, 0.5); for (let i = 0; i < 12; i++) A.line([[46 + Math.sin(i * TAU / 12) * 5.6, -25 + Math.cos(i * TAU / 12) * 5.6], [46 + Math.sin(i * TAU / 12) * 7.2, -25 + Math.cos(i * TAU / 12) * 7.2]], 0.2, 0xb8ad84, { alpha: 0.45 });
      A.paving(0, 0, 0, 0, { size: 0.8, colors: [0x8d897d, 0x7d796d, 0x9a968a], gap: 0x4a4a3c, alpha: 0.85, shape: g => { g.rect(-6, -14, 16, 5); g.rect(-6, 4.6, 16, 4.4); g.rect(-48, -3, 10.6, 9.4); g.rect(46.6, 5.6, 17, 5); g.rect(-9, 37, 5, 3); } });
      for (const [x, z, r] of [[59.4, 3.4, 3.4], [52, 9.4, 2.6]]) A.stain(x, z, r, 0x1a1816, 0.5); A.stain(-31, -22, 5, 0xc9a468, 0.4); A.specks(260, 0.1, 0.26, [0xd9b678, 0xc49a5a], 0.8, null, [-36, -27, -25, -17]);
    },
    bed(A) { A.bank(6, 0x4a5f52, 0.4); A.bank(1.2, 0x7d7a66, 0.5); A.specks(1500, 0.14, 0.5, [0x8f8d80, 0x6a6a60, 0x5a5f50], 0.8, null); A.bank(0.35, 0xdfeae8, 0.55); },
    build() {
      let H;
      // ---- the toll ----
      H = ruin(-34, -41.2, 10, 7.4, { n: [[4, 2.8], [2, 0.95], [4, 2.7]], s: [[1.4, 2.8], [2, 0.95], [1.2, 2.7], [4.4, 0], [1, 2.6]], w: [[7.4, 2.8]], e: [[2.6, 2.7], [2, 0.95], [2.8, 2.8]] }, croft, flags(0x8a867a, 0x77736a)); furnish(H, ['desk', -1.4, -2.8, 0], ['bed', -4, -2, 0, 0x7a3f4a], ['stove', 4.2, -2.8, -45]);
      for (const z of [-37.2, -28.8]) { const P = piece(-26.4, z); P.box(0, 0, 0.9, 1.5, 0.9, GREY); P.box(0, 0, 1.1, 0.2, 1.1, 0xb9b4a4, 1.5); P.ball(0, 0, 0.36, 0xb9b4a4, 2); P.solid(0, 0, 0.9, 0.9, 1.8); } { const P = piece(-26.4, -28.8, 0), a = P.at(0, 0); for (let i = 0; i < 6; i++) bar([a[0], 1.4 + i * 0.95, a[1] - i * 0.22], [a[0], 2.35 + i * 0.95, a[1] - (i + 1) * 0.22], 0.16, i % 2 ? 0xf0ede0 : 0xc23b2c); } sign(piece(-28.6, -37.6, 0), 'TOLL', 0, 0, 1.6, { size: 0.6, color: 0x3f4f3a, ink: 0xf0ede0, posts: true });
      woodpile(-35.4, -25, 1.2, 5, 4); woodpile(-26.8, -21, 1.5, 4, 3.4); for (const [x, z] of [[-30.4, -18.6], [-31.8, -26.2]]) stump(x, z, 0.55); { const P = piece(-32.4, -20.4, 0.5); for (const u of [-0.9, 0.9]) for (const s of [-1, 1]) { const a = P.at(u, s * 0.6), b = P.at(u, -s * 0.35); bar([a[0], 0, a[1]], [b[0], 1.35, b[1]], 0.14, WOOD); } P.roll(0, 0, 0.28, 3.2, 0x8a6238, 1.05, false, 8); P.solid(0, 0, 3, 1.2, 1.3); }
      fold(-48, -23.6, 5.4, [1, 2, 8, 9]); sheep(-49.6, -25, 0.6); sheep(-46.4, -22, 2.4); hay(-50.6, -21.2, 0.4); sheep(-41, -27.4, 1, true); sheep(-54.6, -27, 4);
      // ---- the crag and its watchtower ----
      tower(-27.2, -11.8, 1.9, 4.4, 0x74756a, 0xb9b4a4); wall(-25.5, -6.4, [[2.2, 2.4], [2, 0.95], [2, 1.8]], -Math.PI / 2, keep, -1); wall(-32.2, -13.4, [[2.4, 1.7], [2, 0.95], [2.6, 2.6]], 0, keep, -1); { const P = piece(-34.6, -3.9); P.tube(0, 0, 0.42, 0.3, 0.6, 0x3a3e42, 0.8, 7); for (const a of [0, 2.1, 4.2]) P.box(Math.sin(a) * 0.3, Math.cos(a) * 0.3, 0.09, 0.9, 0.09, 0x3a3e42); P.tube(0, 0, 0, 0.3, 0.75, glow(0xff9a3a), 1.3, 6, false); P.post(0, 0, 0.5, 1.4); }
      // ---- the farm ----
      H = ruin(-54, -4, 13, 10, { n: [[3, 2.8], [2, 0.95], [3, 2.9], [2, 0.95], [3, 2.7]], s: [[2, 2.7], [2, 0.95], [2.4, 2.9], [4.6, 0], [2, 2.6]], w: [[3, 2.8], [2, 0.95], [5, 2.9]], e: [[1.4, 2.7], [4.6, 0], [4, 2.8]] }, croft, planks(0x84633f)); wall(-55.4, -6.6, [[4, 2.4]], -Math.PI / 2, croft);
      furnish(H, ['bed', -5, -3.6, 0, 0x3f6f8f], ['shelf', -2.4, -4.4, 0], ['stove', -5.8, 3.6, 135], ['table', -4, 1.4], ['counter', 3.4, -4.4, 180], ['rug', 1.6, 0.6, 0, 0x8a3f3a, 0xe0c88a]); well(-47.4, 5.4, GREY); trough(-42.2, 2.6, 0.1); dray(-39.4, -0.6, 1.4, 'hay'); barrels(-46.4, -8.6, [[0, 0], [0.9, 0.3]], [0x7a5636, 0x6a4a2e]); for (const [x, z] of [[-49, 8.4], [-44.6, 8.8]]) sheep(x, z);
      H = ruin(-41, 15.6, 12, 8.6, { n: [[2.2, 2.8], [4.8, 0], [5, 2.9]], s: [[4, 2.8], [2, 0.95], [1.4, 2.7], [4.6, 0]], w: [[2, 2.8], [4.6, 0], [2, 2.7]], e: [[2.4, 2.8], [2, 0.95], [4.2, 2.9]] }, boards, 0x8f7048); hay(-36.6, 12.8, 0.1, 2); hay(-45.4, 18.4, 0.9); furnish(H, ['shelf', 1.6, -3.7, 0]);
      for (const [x, z] of [[-65, 15.4], [-61, 14.4], [-62.4, 19.4], [-65.4, 23.6], [-61.4, 24.4], [-51.6, 14.8], [-51.8, 24.6], [-63, 28.6]]) stook(x, z); wall(-61.4, 11.2, [[3, 1], [2.4, 1.1], [3, 0.98]], 0.02, dyke); wall(-49.6, 25.6, [[3, 1], [2.4, 0.98], [2, 1.1]], -Math.PI / 2, dyke); wall(-65.4, 30.6, [[4, 1.05]], 0.05, dyke); { const P = piece(-52.6, 19.6, 0.8); P.box(0, 0, 0.13, 2.3, 0.13, WOOD); P.box(0, 0, 1.8, 0.12, 0.12, WOOD, 1.6); P.box(0, 0, 0.6, 0.85, 0.34, 0x8a3f3a, 1.0); for (const s of [-1, 1]) P.box(s * 0.62, 0, 0.7, 0.24, 0.24, 0x8a3f3a, 1.54); P.ball(0, 0, 0.26, STRAW, 2.4); P.tube(0, 0, 0, 0.42, 0.4, 0x4a3a2c, 2.5, 7); P.post(0, 0, 0.3, 2.4); }
      // ---- the shieling, the cabbages, the cairn ----
      H = ruin(-27, 20.6, 9.4, 8, { n: [[1.4, 2.4], [4.6, 0], [3.4, 2.5]], s: [[3.4, 2.5], [2, 0.95], [4, 2.3]], w: [[3, 2.4], [2, 0.95], [3, 2.5]], e: [[1.7, 2.3], [4.6, 0], [1.7, 2.5]] }, keep, flags(0x77756a, 0x68665c)); furnish(H, ['bed', -3.6, 2.4, 0, 0x6a7a4a], ['stove', 3.6, -2.8, -45]);
      for (let i = 0; i < 6; i++) for (let j = 0; j < 5; j++) if ((i * 5 + j * 3) % 7) { const P = piece(-37.6 + j * 0.98, 23.4 + i * 1.7); P.ball(0, 0, 0.3, i % 2 ? 0x6f9a4a : 0x8a6a94, 0.16, 0.7); } wall(-39.4, 28, [[3, 1], [2.6, 1.08], [3, 1]], -Math.PI / 2, dyke);
      cairn(-31.6, 40.6, 1.9, 2.9); reeds(-26.4, 44.4); reeds(-19.6, 41.8); reeds(-23.6, 45.6); { const P = piece(-27.4, 41.8, 0.5); for (let i = 0; i < 3; i++) for (let k = 0; k < 4 - i; k++) P.box((k - (3 - i) / 2) * 0.62, 0, 0.56, 0.36, 0.95, shade(0x3a2f26, mrand(0.8, 1.3)), i * 0.36); P.solid(0, 0, 2.4, 1, 1.1); } sheep(-36.4, 33, 0.3); sheep(-17.4, 29.6, 2); sheep(-20.6, 26.4, 5); wall(-18.4, 38.4, [[2.4, 1], [2.4, 1.1]], -0.6, dyke); menhir(-14.4, 36.6, 0.4, 2.6, 1.1); bench(-24.4, 38.6, Math.PI);
      // ---- the gatehouse ----
      wall(2, -9.8, [[0.6, 3.4], [4.8, 0], [1.6, 3.2], [2, 0.95], [2, 3.4]], 0, keep, -1); wall(2, 5.2, [[2, 3.4], [2, 0.95], [1.7, 3.2], [4.8, 0], [0.5, 3.4]], 0, keep, 1); for (const [x, z] of [[-4.7, -10.4], [8.6, -9.8], [-4.8, 5.4], [8.7, 6.6]]) tower(x, z, 1.35, 5, 0x74756a, 0xb9b4a4);
      for (const [x, z] of [[-0.5, -9.8], [5.7, 5.2]]) { const P = piece(x, z); P.box(0, 0, 6, 0.8, 0.9, 0x74756a, 3.7); P.box(0, 0, 6.2, 0.2, 1.1, 0xb9b4a4, 4.5); for (const u of [-2.2, -0.75, 0.75, 2.2]) P.box(u, 0, 0.9, 0.55, 0.9, 0x7d7e72, 4.7); for (let u = -2.1; u <= 2.2; u += 0.6) P.box(u, 0, 0.1, 0.75, 0.1, 0x2f3134, 3, 0, false); P.box(0, 0, 4.6, 0.1, 0.1, 0x2f3134, 3.3, 0, false); } flag(-4.7, -10.4, 0x3f6f8f, 7.4); flag(8.7, 6.6, 0x3f6f8f, 7.4); lamp(-2.8, -6.4, { h: 2.6, post: 0x2f3134 }); lamp(6.8, 1.8, { h: 2.6, post: 0x2f3134 });
      wall(-14.4, 1.6, [[2.4, 2.4], [2, 0.95], [2.4, 1.8]], 0.3, keep, -1); wall(15.6, -8.4, [[2.2, 1.9], [2, 0.95], [2.4, 2.5]], 0.25, keep, 1); boulder(-11, 18.6, 1.7, 1.6, GREY, MOSS); boulder(-19.6, 5.4, 1.5, 1.5, GREY, MOSS); sheep(-7.4, 19.6, 1); signpost(-7, 8.8, 0.4); signpost(8.6, -14, 2.2);
      // ---- the mill ----
      H = ruin(4.6, 32, 11, 9.4, { n: [[1.6, 2.9], [4.6, 0], [1.4, 2.7], [2, 0.95], [1.4, 2.9]], s: [[2.6, 2.8], [2, 0.95], [2.4, 3], [2, 0.95], [2, 2.8]], w: [[2.2, 2.8], [4.6, 0], [2.6, 2.9]], e: [[3.4, 3], [2, 0.95], [4, 2.9]] }, stone, planks(0x8a6a45)); { const P = piece(8.2, 33.4, 0.2); P.tube(0, 0, 0.95, 0.95, 0.4, 0xb3ad9e, 0, 12); P.tube(0, 0, 0.9, 0.9, 0.34, 0xa39d8e, 0.44, 12); P.tube(0, 0, 0.12, 0.12, 1.4, DARK, 0.7, 6); P.box(0, 0, 1.3, 0.12, 0.14, DARK, 1.6); P.post(0, 0, 1, 1.3); } furnish(H, ['shelf', -1.4, 4, 180]); pallet(1.4, 35.2, 0, 'sacks'); millwheel(13.3, 31.4, 1.1, 2.6); wall(10.9, 26.6, [[2.4, 0.95]], -Math.PI / 2, stone); cart(-6.4, 24.4, 0.5, 0xd9c08a); { const P = piece(-9.4, 38.4, 0.3); P.tube(0, 0, 0.9, 0.9, 0.36, 0xb3ad9e, 0, 12); P.slab(0.9, 0.2, 1.8, 0.34, 1.8, 0xa39d8e, 0.5, 0.5); P.post(0, 0, 0.92, 1); P.post(1, 0.2, 0.85, 1); } barrels(9.4, 40.4, [[0, 0], [-1, 0.2]], [0x7a5636, 0x6a4a2e]);
      // ---- the chapel and its graves ----
      H = ruin(11.4, -36.6, 14, 9, { n: [[2.2, 3.2], [1.8, 0.95], [1.8, 3.3], [1.8, 0.95], [2, 3.3], [1.8, 0.95], [2.6, 3.2]], s: [[1.2, 3.1], [1.6, 0.95], [1.2, 3], [4.4, 0], [1.4, 2.8], [3.8, 0], [0.4, 3]], w: [[2.2, 3.3], [4.6, 0], [2.2, 3.1]], e: [[3, 3.4], [3, 0.95], [3, 3.4]] }, stone, flags(0x8f8b80, 0x7d796e, 0x9b978b));
      for (const u of [-1.4, 1.6]) for (const v of [-2.9, 2.6]) furnish(H, ['pew', u, v, 90]); furnish(H, ['altar', 5.6, 0, -90, 0x5f3f6a]); steeple(3.2, -41.6, 2.6, 8.2, GREY, 0x46505a, 0, { clock: false }); { const P = piece(18.4, -36.6, Math.PI / 2, 1.8); for (let k = 0; k < 6; k++) { const a = Math.PI * k / 6, b = Math.PI * (k + 1) / 6, at = q => { const [x, z] = P.at(Math.cos(q) * 1.7, 0); return [x, 5 + Math.sin(q) * 1.5, z]; }; bar(at(a), at(b), 0.7, GREY, 0.5); } P.box(0, 0, 0.16, 3.4, 0.2, GREY, 0.95); for (const [u, y, c] of [[-0.85, 1.2, 0x4a7fb0], [0.85, 1.2, 0xc8463a], [-0.85, 2.6, 0xe0b84a], [0.85, 2.6, 0x4a9a6a], [-0.7, 4, 0xc8463a], [0.7, 4, 0x4a7fb0]]) P.box(u, 0, 1.36, 1.2, 0.08, glow(c), y, 0, false); }
      for (const [x, z, k] of [[16.4, -24.6, 0], [20.4, -24.8, 1], [24.4, -24.4, 0], [16.6, -19.6, 0], [20.6, -19.8, 0], [24.8, -19.4, 1]]) grave(x, z, 0, k); fence([[14, -17], [18.4, -17]], { kind: 'iron', h: 1.2 }); fence([[23.4, -17], [28, -17], [28, -21.6]], { kind: 'iron', h: 1.2 }); { const P = piece(29.4, -28.6); P.box(0, 0, 1.3, 0.5, 1.1, 0x6f6d64); P.box(0, 0, 0.5, 3.4, 0.36, GREY, 0.5); P.box(0, 0, 1.7, 0.42, 0.34, GREY, 2.7); for (let i = 0; i < 8; i++) { const a = i * TAU / 8, [x, z] = P.at(0, 0); bar([x + Math.cos(a) * 0.62, 2.9 + Math.sin(a) * 0.62, z], [x + Math.cos(a + 0.79) * 0.62, 2.9 + Math.sin(a + 0.79) * 0.62, z], 0.24, shade(GREY, 1.1)); } P.solid(0, 0, 1.3, 1.1, 3.4); }
      // ---- the stones ----
      for (let i = 0; i < 9; i++) { const a = i * TAU / 9 + 0.2; if (i === 7) { const P = piece(46 + Math.sin(a) * 8.4, -25 + Math.cos(a) * 8.4, a + 0.5); P.box(0, 0, 3.2, 0.8, 1.3, 0x77766e); P.ball(0.8, 0.2, 0.5, MOSS, 0.8, 0.4); P.solid(0, 0, 3.2, 1.3, 0.95); continue; } menhir(46 + Math.sin(a) * 8.4, -25 + Math.cos(a) * 8.4, a, [3.2, 2.7, 3.4, 2.4, 3, 3.3, 2.6, 0, 3.1][i], [1.3, 1.2, 1.4, 1.1, 1.3, 1.5, 1.2, 0, 1.2][i]); }
      menhir(33.4, -31, 0.6, 2.8, 1.2); menhir(58.6, -26.6, 1.2, 2.5, 1.1); stag(62.4, -21, 2.2); boulder(37, -18.4, 1.7, 1.6, GREY, MOSS); boulder(53.6, -34.4, 1.5, 1.4, GREY, MOSS); wall(39, -33.4, [[2.6, 1], [2.4, 1.1], [2.6, 0.98]], -0.35, dyke); sheep(40, -42, 1.2); sheep(36, -42.4, 3.4); sheep(51, -42.6, 0.2); wall(64.6, -31.6, [[2.6, 1], [2.6, 1.08]], -Math.PI / 2, dyke);
      // ---- the forge ----
      H = ruin(55, 0.6, 13, 9.6, { n: [[3, 2.7], [2, 0.95], [1.6, 2.6], [4.6, 0], [1.8, 2.8]], s: [[2, 2.8], [4.8, 0], [2.2, 2.6], [2, 0.95], [2, 2.8]], w: [[2.4, 2.7], [4.6, 0], [2.6, 2.6]], e: [[4, 2.8], [2, 0.95], [3.6, 2.8]] }, sooty, flags(0x5f5c55, 0x504d48)); chimney(62.4, 0.4, 1.1, 7.4, 0x6a5a50, 0x8a8478); furnish(H, ['hearth', 5.4, -0.2, -90], ['shelf', -5.6, -3.6, 90], ['counter', 0.6, 4, 180]);
      { const P = piece(57.6, -1.6, 0.4); P.tube(0, 0, 0.4, 0.46, 0.7, WOOD, 0, 9); P.box(0, 0, 1.1, 0.34, 0.4, 0x3a3e42, 0.72); P.slab(0.7, 0, 0.5, 0.16, 0.26, 0x3a3e42, 0.98, 0.1); P.post(0, 0, 0.55, 1.1); } heap(48.2, 7.8, 1.3, 1.1, 0x26262a); cart(44.6, 6.4, 0.9); for (const [u, k] of [[0, 0], [1.6, 1]]) { const P = piece(60.4 + u * 0.4, 8.4 + u, 0.5); P.roll(0, 0, 0.75, 0.16, WOOD, 0.75, true, 10); P.roll(0, 0, 0.5, 0.18, shade(WOOD, 0.6), 0.75, true, 10); if (!k) P.solid(0.3, 0.6, 1.8, 1.6, 1.4); } sign(piece(47.6, -7, 0), 'FORGE', 0, 0, 1.7, { size: 0.6, color: 0x2f2c2a, ink: 0xffb45a, posts: true }); trough(65.4, 4.4, 1.5, 0x6a5a48);
      // ---- raven rock ----
      deadTree(36.4, 17.4, 1, 0x4a4038); wall(28.2, 13.8, [[2.2, 1.9], [2, 0.95], [2.4, 2.5]], -Math.PI / 2, keep, 1); sandbags(33, 18.2, 4, 0); for (const [x, y, z] of [[36.6, 5.6, 17.2], [35.6, 5, 17.8]]) { addMesh(lumpGeo[0], std(0x1d1f24), x, y, z).scale.set(0.3, 0.22, 0.2); } boulder(36.6, 9.2, 1.1, 1.1, GREY);
      // ---- the weaver's ----
      H = ruin(45, 38.6, 14, 8.6, { n: [[1.6, 2.8], [4.6, 0], [2.4, 2.7], [2, 0.95], [3.4, 2.8]], s: [[3, 2.8], [2, 0.95], [4, 2.9], [2, 0.95], [3, 2.7]], w: [[2, 2.7], [4.6, 0], [2, 2.8]], e: [[8.6, 2.8]] }, croft, planks(0x8a6a48)); { const P = piece(49.4, 40, Math.PI / 2); for (const u of [-1.1, 1.1]) { P.box(u, -0.7, 0.18, 2.1, 0.18, WOOD); P.box(u, 0.7, 0.18, 1.3, 0.18, WOOD); P.box(u, 0, 0.16, 0.14, 1.6, WOOD, 0.8); } P.box(0, -0.7, 2.5, 0.2, 0.2, WOOD, 1.95); P.roll(0, 0.7, 0.18, 2.2, 0x9a4a5a, 0.95); P.slab(0, 0, 2, 0.05, 1.6, 0xb8505f, 1.35, 0, 0.5); P.solid(0, 0, 2.5, 1.7, 1.6); } furnish(H, ['shelf', 2.6, -3.7, 0], ['rug', -1.6, 0.4, 0, 0x3f6f5a, 0xd9c08a]);
      line(37.4, 33.6, 0.12, 6.4, [0xa83f4a, 0x3f6f8f, 0x4f7f4a, 0xd09a3a, 0x7a4f8a]); line(53.4, 23.4, -0.3, 6.4, [0x4f7f4a, 0xd09a3a, 0xa83f4a, 0x3f6f8f]); for (const [dx, dz, c] of [[0, 0, 0xa83f4a], [1.5, 0.5, 0x3f6f8f], [0.4, 1.6, 0x4f7f4a]]) { const P = piece(28.6 + dx, 30.4 + dz); P.tube(0, 0, 0.62, 0.55, 0.85, WOOD, 0, 10); P.tube(0, 0, 0.54, 0.54, 0.03, c, 0.86, 10, false); P.post(0, 0, 0.62, 0.95); } sheep(30.6, 36.6, 2); sheep(26.4, 38.6, 0.4); sheep(61, 40.4, 3); wall(63.4, 23, [[2.6, 1.05], [2.4, 1]], 0.1, dyke); woodpile(55.4, 43.4, 0.1, 3, 3.4); dray(37.4, 24, 0.2, 'none'); boulder(44.6, 21.4, 1.5, 1.4, GREY, MOSS);
      // ---- trees, bushes, stones ----
      for (const [x, z, k] of [[-65.6, -44, 1.2], [-59.6, -45.4, 1.1], [-52.4, -45, 1.2], [-46, -44.6, 1.1], [-66.4, -27.4, 1.1], [-66.6, -12.4, 1.2], [-66.6, -5.6, 1], [-41.4, -37.4, 1], [-24.8, -45, 1.1], [-26, -16.4, 1], [-39, -17.6, 1], [-12.6, -44.4, 1.2], [-10, -17.4, 1], [-11.8, -23.6, 1.1], [-5.4, -45, 1], [27.4, -45.4, 1.1], [33, -45, 1.2], [66, -45, 1.1], [66.4, -37.6, 1], [66, -14.6, 1.2], [67, 11.6, 1], [66.6, 43.8, 1.2], [66.4, 37.4, 1], [40.4, 45.6, 1], [31.6, 46, 1.1], [23.4, 34.6, 1.1], [24.8, 28.6, 1], [22.6, 8, 1.1], [23.6, 0.6, 1.2], [-5.6, 15.4, 1], [-66.4, 34.6, 1.1], [-66.2, 43.6, 1.2], [-48.4, 44.6, 1.1], [-41.6, 45.2, 1], [-3, 46, 1], [11.6, 46.4, 1]]) pine(x, z, k);
      for (const [x, z, k] of [[40.8, 2.4, 1], [44, -6.4, 1.1], [27.6, -32, 1], [57.6, 14.4, 1], [-17, 18, 1], [-24.4, 11.6, 0.9], [-59.6, -13.6, 1], [31, 27.4, 0.9], [-37.4, 40.4, 1], [15.6, -14.4, 1]]) birch(x, z, k);
      for (const [x, z, r] of [[-56.6, -16.6, 1.7], [-38, -44, 1.3], [-10, -39.6, 1.4], [26.4, -8.6, 1.5], [41.4, 6.4, 1.4], [59.4, 20, 1.5], [-44.4, 28, 1.6], [-51.6, 33.4, 1.3], [-4.4, 22.4, 1.3], [24, 15, 1.4], [-25.6, 29.4, 1.2], [23.4, -25.8, 1.2]]) boulder(x, z, r, r, GREY, MOSS);
      for (const [x, z, k] of [[-61, -8.6, 1], [-41, -14, 0.9], [-23.6, -24.4, 1], [30.6, 21.4, 1], [52.4, -14.4, 1.1], [35, -24.6, 1], [-12, -29, 1], [63, 24, 1], [-57.6, 44.6, 1]]) bush(x, z, k, 0x6a6a3c);
      // ---- all round: the viaduct over the glen, the fall, the woods, the loch and the castle in it ----
      viaduct(-64, 32, -68, 14); { const y = 6.4; for (let i = 0; i < 5; i++) { const m = addMesh(unitBox, std(i % 2 ? 0xdcebee : 0xb7d3da), -19.2 + i * 1.9, y / 2 - 0.6, -76 + (i % 2) * 0.4, false); m.scale.set(1.8, y + 1.6, 1.4); m.rotation.x = 0.16; } for (let i = 0; i < 9; i++) addMesh(lumpGeo[0], std(0xeef6f6), -20 + i * 1.2, -0.3, -73.4 + (i % 3) * 0.8, false).scale.set(1.2, 0.5, 1); steam(-15.4, -73, 0, 1.2, 0xe4eef0); }
      const pines = [0x3c5e3a, 0x476b42, 0x335534].map(c => new THREE.Color(c));
      scatter(210, 6, [{ geo: new THREE.CylinderGeometry(0.2, 0.28, 1, 5), mat: std(0x4a3a2e), at: s => ({ y: s * 0.7, sx: s, sy: s * 1.4, sz: s }) }, { geo: new THREE.ConeGeometry(1, 1, 7), mat: std(0xffffff), per: 2, colors: pines, at: (s, j) => ({ y: s * (1.8 + j * 1.1), sx: s * (1.7 - j * 0.5), sy: s * 2, sz: s * (1.7 - j * 0.5) }) }], 120);
      { const x = 34, z = 118; addMesh(lumpGeo[1], std(0x5f7a48), x, -1.4, z, false).scale.set(24, 4.4, 15); for (const [dx, dz, w, h] of [[0, 0, 7, 10], [6, 3, 4, 7], [-6, 2, 4.4, 6]]) { addMesh(unitBox, std(0x8b887e), x + dx, h / 2 + 1.6, z + dz, false).scale.set(w, h, w * 0.8); for (const s of [-1, 1]) addMesh(unitBox, std(0x9b988c), x + dx + s * (w / 2 - 0.5), h + 2, z + dz, false).scale.set(1, 1, w * 0.8 + 0.2); } cyl(x + 3.4, 8.4, z - 3, 1.8, 2, 14, 0x86837a, 9, false); cyl(x + 3.4, 17, z - 3, 0, 2.3, 3.6, 0x46505a, 9, false); boat(-14, 82, 0.6, 0x3f5f6f, { y: -0.6, k: 1.6, mast: true }); }
      peaks({ n: 14, far: [190, 270], high: [46, 104], wide: [56, 96], color: 0x74808a, tip: 0xe9eff2, from: 1.9, to: 4.4 }); peaks({ n: 9, far: [200, 280], high: [22, 44], wide: [60, 100], color: 0x6f7f72, from: 4.6, to: 8 });
    },
    zones: {
      2: sidesAt({
        at: [[-60, -36, -46, -30], [60, 32, 44, 26]], flags: [[-52, -2.4], [52.4, -0.6]],
        points: [spot('Toll', -31.4, -31), spot('Gate', 2, -2.4), spot('Stones', 46, -25), spot('Cairn', -26.4, 34), spot('Weaver', 37.6, 28.4)],
      }),
      3: sidesAt({
        at: [[-60, -36, -46, -30], [60, 32, 44, 26], [-58, 38, -40, 34]], flags: [[-30.4, -8.6], [52.4, -0.6], [-41.6, 15.8]],
        points: [spot('Toll', -31.4, -31), spot('Gate', 2, -2.4), spot('Stones', 46, -25), spot('Cairn', -26.4, 34), spot('Weaver', 37.6, 28.4)],
      }),
      4: sidesAt({
        at: [[-60, -36, -46, -30], [60, 32, 44, 26], [-58, 38, -40, 34], [60, -41, 48, -28]], flags: [[-30.4, -8.6], [32.6, 13.4], [-41.6, 15.8], [34, -14.6]],
        points: [spot('Toll', -31.4, -31), spot('Gate', 2, -2.4), spot('Stones', 46, -25), spot('Cairn', -26.4, 34), spot('Weaver', 37.6, 28.4)],
      }),
    },
  });
}
