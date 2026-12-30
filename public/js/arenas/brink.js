'use strict';
// The Brink: where the Knock-Off is played. A floor of loose slabs over a lake of lava, held
// by four chains and a stump of basalt under its middle. Which slabs are still there is up
// to modes/edge.js; here is where they lie, and the crater round about.

const BRINK = {
  nx: 10, nz: 8, size: 5,                  // slabs from west to east, from north to south, and how wide each is
  lava: -7, deep: 9.5,                     // where the lava lies under them, and the bottom of it
  stump: { x: 11, z: 6.4, top: -2.5 },     // the rock under the middle
  posts: [[-57, -41], [57, -40], [57.6, 41.4], [-57.6, 41]], high: 11,      // what the chains are fixed to
};
{
  const { nx, nz, size, stump } = BRINK, X = nx * size / 2, Z = nz * size / 2;
  // Its corners are cut off, three slabs each.
  const cut = (i, j) => Math.min(i, nx - 1 - i) + Math.min(j, nz - 1 - j) < 2;
  BRINK.slabs = [];
  BRINK.at = new Int16Array(nx * nz).fill(-1);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) if (!cut(i, j)) { BRINK.at[j * nx + i] = BRINK.slabs.length; BRINK.slabs.push({ i, j, x: (i + 0.5) * size - X, z: (j + 0.5) * size - Z }); }
  // The slab at a spot, or -1.
  BRINK.slabAt = (x, z) => { const i = Math.floor((x + X) / size), j = Math.floor((z + Z) / size); return i < 0 || j < 0 || i >= nx || j >= nz ? -1 : BRINK.at[j * nx + i]; };
  BRINK.gone = new Uint8Array(BRINK.slabs.length);            // one for each that has fallen in

  const ROCK = 0x57525a, DARK = 0x37343b, WARM = 0x6b5650, HOT = 0xff8a3a, FLAME = 0xffc34a;
  const pool = lake([[-63, -8], [-60, -27], [-49, -40], [-28, -44], [-8, -41.6], [14, -45], [37, -42.6], [53, -36], [62, -20], [60.6, 2], [64, 21], [54, 37], [35, 45], [12, 42.6], [-10, 46], [-33, 43], [-52, 38], [-61, 22]], 0.7);
  const glow = c => std(c, { glow: 1 });

  arena({
    key: 'brink', only: 'edge', name: 'The Brink', blurb: 'A floor of loose slabs over a lake of lava, and it does not last',
    sky: 0x8a5548, zenith: 0x3b2f45, hemi: [0xffd8bd, 0xa8492a, 0.72], sun: [0xffd9b0, 0.74], sunAt: [0.5, 1, 0.42],
    look: { top: 0x6b625c, side: 0x4a4443, trim: 0xc9963a, ramp: 0x6b625c, chevron: 0xe6dcbc },
    water: [[BRINK.lava, 0xe0561c, 'lava']], bank: [0x5a4a46, 0xc8481c], grain: 'stone',
    spawns: [[-12, -7], [12, 7], [-12, 7], [12, -7], [0, -12], [0, 12], [-19, 0], [19, 0]],
    land() {
      terrain.rim = (x, z, d) => {
        const t = d / 5.4, steps = Math.min(Math.floor(t) + smooth(c01((t % 1) * 2.6 - 0.2)), 6) * 4.2 * (0.78 + 0.44 * hash3(Math.round(x / 3.1), 1, Math.round(z / 3.1)));
        return steps + smooth(c01((d - 30) / 40)) * (14 + noise2(x, z) * 10);
      };
      land.shore(BRINK.deep, pool);
      terrain.sea = BRINK.lava + 0.1;
      terrain.loose = (x, z) => {
        const k = BRINK.slabAt(x, z);
        if (k < 0) return null;
        return !BRINK.gone[k] ? 0 : Math.abs(x) < stump.x && Math.abs(z) < stump.z ? stump.top : null;
      };
    },
    paint(c, x, z, y, d, n) {
      if (y < -0.1) return paintCol(c, 0x6a2a16, n);
      const heat = smooth(c01(1 + pool(x, z) / 7));
      if (d > 0.4) { const ledge = (y / 4.2) % 1; return paintCol(c, ledge < 0.12 || ledge > 0.88 ? 0x7d6157 : [0x564a4d, 0x62534f, 0x4d4347][Math.floor(hash3(Math.round(x / 3), 2, Math.round(z / 3)) * 3)], n, 0.18).lerp(new THREE.Color(0xc2532a), heat * 0.5); }
      return paintCol(c, WARM, n, 0.16).lerp(new THREE.Color(0xa8543a), heat * 0.55);
    },
    art(A) {
      const dry = (x, z) => pool(x, z) < -0.6;
      A.blobs(90, 0.8, 3, [0x4d4547, 0x7a665f, 0x5d4a45], 0.45, dry); A.specks(3000, 0.08, 0.26, [0x2f2a2b, 0x8d7f78, 0x50403c], 0.5, dry);
      A.bank(8, HOT, 0.12); A.bank(4, HOT, 0.2); A.bank(2, 0xff9a4a, 0.3); A.bank(0.8, 0x3a231b, 0.75);
    },
    build() {
      // The rock in the middle, which the last slabs lie on. It comes up out of the lava in
      // pillars, broader and lower the further out.
      downAt(-BRINK.deep, () => {
        const P = piece(0, 0, 0), base = -BRINK.deep;
        for (let i = -9; i <= 9; i++) for (let j = -6; j <= 6; j++) {
          const u = (i + (j & 1) / 2) * 1.5, v = j * 1.3, d = Math.max(Math.abs(u) / (stump.x + 1.4), Math.abs(v) / (stump.z + 1.4));
          if (d > 1.02) continue;
          const top = d < 0.92 ? stump.top - mrand(0, 0.12) : stump.top - mrand(0.6, 2.8);
          P.tube(u, v, 0.86, 0.9, top - base, shade(ROCK, mrand(0.8, 1.12)), 0, 6);
        }
        // Rocks that stick out of the lava.
        for (const [x, z, r, h] of [[-38, -31, 2.6, 6], [-42, -26.4, 1.6, 4.6], [36, -32, 2, 5], [44, 26, 2.8, 6.4], [39, 31.6, 1.5, 4.4], [-37, 30.4, 2.2, 5.4], [-45, 6, 1.7, 4.8], [46, -8, 2.1, 5.2], [6, 34.6, 1.7, 4.6], [-12, -35, 1.8, 4.8], [20, 36, 1.2, 4]]) basalt(x, z, r, h, shade(DARK, 1.25));
      });
      // What the chains are fixed to: a post of rock with an iron collar on each corner.
      for (const [x, z] of BRINK.posts) {
        const P = piece(x, z, Math.atan2(-x, -z), 0), h = BRINK.high;
        P.tube(0, 0, 2.3, 3.4, h - 1, ROCK, 0, 7); P.tube(0, 0, 1.9, 2.3, 1.8, shade(ROCK, 1.15), h - 1, 7); P.tube(0, 0, 2.5, 2.5, 0.7, 0x2f3035, h - 1.7, 9); P.tube(0, 0, 2.62, 2.62, 0.16, 0xc9963a, h - 1.42, 9);
        P.box(0, 2.5, 1, 1.2, 0.7, 0x2f3035, h - 1.9); P.post(0, 0, 2.6, h);
        P.tube(0, 0, 0.9, 0.5, 0.6, 0x2f3035, h + 0.8, 8); P.ball(0, 0, 0.62, glow(FLAME), h + 1.6, 1.35); P.ball(0.2, 0.1, 0.36, glow(HOT), h + 2.3, 1.5);
      }
      // Lava that comes down the walls.
      for (const [x, z, w, top] of [[-24, -52, 8, 17], [27, -53, 6, 15], [-70.6, 12, 7, 15], [70.6, -8, 8, 17], [-66, -30, 4, 12], [4, 52.6, 7, 13]]) lavafall(x, z, w, top);
      // The banks.
      for (const [x, z, r, h] of [[-66, -20, 2.4, 6.4], [-67, -2, 2, 4.4], [66, 12, 2.2, 5.6], [66.4, 30, 2.6, 7], [-44, -47, 2.2, 5.4], [0, -47.4, 2.4, 6], [46, -47, 2, 5], [-20, 48.4, 1.8, 3.4], [26, 48.6, 1.9, 3.6], [-66.4, 34, 2.3, 6.2], [67, -30, 2, 5]]) basalt(x, z, r, h, shade(DARK, 1.2));
      for (const [x, z, k] of [[-64, -36, 1.2], [-52, -46, 1], [17, -48, 1.1], [64, -45, 1.3], [68, 2, 1], [48, 47, 1.1], [-42, 48, 1], [-65, 46, 1.2]]) shards(x, z, k, 0x2a2733);
      for (const [x, z, r] of [[-67, 8, 1.6], [-36, -48, 1.4], [38, -48, 1.7], [67, 20, 1.5], [10, 49, 1.3], [-31, 47.6, 1.5], [64, 44, 1.8], [-68, -44, 2]]) boulder(x, z, r, r * 0.8, 0x5b5054);
      peaks({ n: 15, far: [165, 240], high: [60, 110], wide: [55, 95], color: 0x4d3f46, tip: 0 });
    },
    zones: { 2: sidesAt({ at: [[-12, 0], [12, 0]], flags: [], points: [] }) },
  });

  // Down a wall, over the bank and into the lake, always on the move.
  function lavafall(x, z, w, top) {
    const pos = [], uv = [], idx = [], lava = BRINK.lava;
    const ends = Math.abs(x) / ARENA > Math.abs(z) / DEEP ? [Math.sign(-x), 0] : [0, Math.sign(-z)], flat = [ends[1] ? 1 : 0, ends[1] ? 0 : 1];
    // Over the steps of the wall as they come.
    const lies = d => Math.max(...[-0.8, -0.4, 0, 0.4, 0.8].map(s => groundHeight(x + ends[0] * d + flat[0] * s * w * 0.5, z + ends[1] * d + flat[1] * s * w * 0.5))) + 0.7;
    const line = [[-15, top + 9]];
    for (let d = -13; d < 1.5; d += 1.2) line.push([d, Math.min(line[line.length - 1][1] - 0.1, lies(d))]);
    // How far the bank goes on in front of the wall.
    let edge = 2; while (edge < 22 && pool(x + ends[0] * edge, z + ends[1] * edge) < 0.6) edge += 0.5;
    line.push([edge - 1, 0.5], [edge + 0.4, -0.6], [edge + 1.1, -3.4], [edge + 1.5, lava - 0.4]);
    let far = 0;
    line.forEach(([d, y], k) => {
      if (k) far += Math.hypot(d - line[k - 1][0], y - line[k - 1][1]);
      const wide = w * (0.36 + 0.16 * Math.min(1, k / 9)) * (1 + 0.12 * Math.sin(k * 1.3 + x));
      for (const s of [-1, 0, 1]) { pos.push(x + ends[0] * (d + (s ? 0 : 0.7)) + flat[0] * s * wide, y + (s ? 0 : 0.35), z + ends[1] * (d + (s ? 0 : 0.7)) + flat[1] * s * wide); uv.push(s * wide / 9 + x, far / 14); }
      if (k) for (const s of [0, 1]) { const a = (k - 1) * 3 + s, b = k * 3 + s; idx.push(a, b, a + 1, b, b + 1, a + 1); }
    });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
    const map = artMap(256, 256, RIPPLES.lava); map.wrapS = map.wrapT = THREE.RepeatWrapping; map.anisotropy = 4;
    const mat = new THREE.MeshBasicMaterial({ color: 0xffe0c0, map, side: THREE.DoubleSide }), m = new THREE.Mesh(g, mat);
    mat.userData.soft = new THREE.Color(0xff7a2a); mat.userData.own = true; m.userData.keep = true;
    m.onBeforeRender = () => { map.offset.y = performance.now() / 1000 * 0.16 % 1; };
    mapGroup.add(m);
  }
}
