'use strict';
// Arenas. Each one owns its size, its height field and the props standing on it.
// `zones` marks the bases, capture points and flag stands the team modes need.

const MAPS = [
  {
    key: 'quarry', name: 'Frost Quarry', blurb: 'Snowy pit. A cliff shelf in the middle, ramps on both flanks',
    card: ['#9db2bc', '#dfe5e8', '#8e9799'], shape: 'square', arena: 32,
    sky: 0x9db2bc, fog: [80, 200], hemi: [0xdfe9f0, 0x4a4239, 0.55], sun: [0xfff3e2, 0.72],
    height: (x, z, d) => {
      const rim = d <= 0 ? 0 : smooth(c01(d / 7)) * 4.6 + smooth(c01((d - 4) / 8)) * (noise2(x, z) * 2.2 + 1.4);
      const shelf = H.plateau(x, z, 0, 0, 6.5, 6, 3.1, 1.4);
      const ramps = Math.max(H.ramp(x, z, -14, 0, -6.2, 0, 3.2, 0, 3.1), H.ramp(x, z, 14, 0, 6.2, 0, 3.2, 0, 3.1));
      return Math.max(rim, shelf, ramps);
    },
    build() {
      const slate = new THREE.Color(0x8e9799), dark = new THREE.Color(0x5f6b68), snow = new THREE.Color(0xdfe5e8);
      buildGround((c, x, z, y, d, n) => {
        c.copy(slate).multiplyScalar(0.93 + n * 0.1);
        if (y > 0.05) { c.lerp(dark, c01(y / 3) * 0.7); if (y > 2.4) c.lerp(snow, c01((y - 2.4) / 1)); }
      });
      buildBoundary(0xf2d16b, 0.55);
      const a = std(0x4b545a), b = std(0x5d5a55);
      // Cover on top of the shelf, so holding the high ground still needs care.
      makeRock(3.2, 3.4, 1.5, 1.5, a); makeRock(-3.4, -3, 1.4, 1.4, b);
      for (let k = 0; k < 6; k++) {
        const ang = k * Math.PI / 3;
        makeRock(Math.sin(ang) * 13.5, Math.cos(ang) * 13.5, 2.1 + (k % 2) * 0.4, 2.2 + (k % 3) * 0.3, k % 2 ? b : a);
        makeRock(Math.sin(ang) * 26, Math.cos(ang) * 26, 1.7, 1.9, a);
      }
      [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(([sx, sz]) => makeRock(sx * 26.5, sz * 26.5, 1.5, 1.4, b));
      const leaves = [0x2d4a3a, 0x355642, 0x27403a].map(c => new THREE.Color(c));
      scatter(190, 5, [
        { geo: new THREE.CylinderGeometry(0.18, 0.25, 1, 5), mat: std(0x4a3a2e), at: s => ({ y: s * 0.6, sx: s, sy: s * 1.2, sz: s }) },
        { geo: new THREE.ConeGeometry(1, 1, 7), mat: std(0xffffff), per: 3, colors: leaves, at: (s, j) => ({ y: s * (1.5 + j * 0.85), sx: s * (1.6 - j * 0.4), sy: s * 1.6, sz: s * (1.6 - j * 0.4) }) },
      ]);
    },
  },
  {
    key: 'canyon', name: 'Red Canyon', blurb: 'Sandstone walls, long sightlines and a mesa you can drive up',
    card: ['#e6c39b', '#b8734a', '#c99d6b'], shape: 'square', arena: 33,
    sky: 0xe6c39b, fog: [90, 220], hemi: [0xfff0de, 0x7a4a2a, 0.6], sun: [0xffe2b8, 0.85],
    height: (x, z, d) => {
      const rim = d <= 0 ? 0 : smooth(c01(d / 2.5)) * 7 + smooth(c01((d - 3) / 12)) * (noise2(x, z) * 3 + 3);
      const mesa = H.plateau(x, z, 0, 0, 4.4, 4.4, 4.6, 1.5);
      const up = H.ramp(x, z, 0, -13, 0, -4.2, 2.9, 0, 4.6);
      const shoulder = Math.max(H.plateau(x, z, 15, 15, 3, 3, 2.2, 2.6), H.plateau(x, z, -15, -15, 3, 3, 2.2, 2.6));
      return Math.max(rim, mesa, up, shoulder);
    },
    build() {
      const sand = new THREE.Color(0xc99d6b), bands = [0xb8734a, 0xc98a5a, 0xa65f3c, 0xd6a274].map(c => new THREE.Color(c));
      buildGround((c, x, z, y, d, n) => {
        if (y < 0.3) c.copy(sand).multiplyScalar(0.92 + n * 0.12);
        else c.copy(bands[Math.floor(y * 1.2) % 4]).multiplyScalar(0.94 + n * 0.08);
      });
      buildBoundary(0xfff4e0, 0.5);
      const layerMats = [0xb8734a, 0xc98a5a, 0xa65f3c].map(c => std(c));
      const mesa = (x, z, hw, hd, h) => {
        const meshes = [], layers = Math.max(2, Math.round(h / 0.8)), base = groundHeight(x, z);
        for (let i = 0; i < layers; i++) {
          const k = 1 - i * 0.05, lh = h / layers;
          meshes.push(addMesh(new THREE.BoxGeometry(hw * 2 * k, lh, hd * 2 * k), layerMats[i % 3], x, base + lh * (i + 0.5), z));
        }
        addBox(x, z, hw, hd, base + h, meshes);
      };
      mesa(13, 0, 0.9, 5, 2.4); mesa(-13, 0, 0.9, 5, 2.4);
      mesa(0, 13, 5, 0.9, 2.4);
      [[24, 11], [-24, 11], [24, -11], [-24, -11]].forEach(([x, z]) => mesa(x, z, 2.4, 0.8, 2));
      const boulder = std(0x9a5a3a);
      [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(([sx, sz]) => makeRock(sx * 18, sz * 18, 1.8, 1.7, boulder));
      makeRock(6.5, 19, 1.2, 1.1, boulder); makeRock(-6.5, -19, 1.2, 1.1, boulder);
      makeRock(2.6, 1.8, 1.1, 1.2, boulder);   // a little shade on the mesa top
      const cactus = std(0x4f7a3a);
      scatter(100, 3, [
        { geo: new THREE.CylinderGeometry(0.3, 0.34, 1, 7), mat: cactus, shadow: true, at: s => ({ y: s * 1.2, sx: s, sy: s * 2.4, sz: s }) },
        { geo: new THREE.CylinderGeometry(0.2, 0.2, 1, 6), mat: cactus, at: s => ({ y: s * 1.5, dx: s * 0.5, sx: s, sy: s * 1.1, sz: s }) },
      ]);
      scatter(70, 4, [{ geo: new THREE.DodecahedronGeometry(1, 0), mat: std(0x8f5236), at: s => ({ y: 0.3 * s, sx: s * 1.4, sy: s * 0.8, sz: s * 1.2 }) }]);
    },
  },
  {
    key: 'yard', name: 'Container Yard', blurb: 'Tight lanes between containers, with a loading deck above them',
    card: ['#8a96a3', '#c8553d', '#4a4e53'], shape: 'square', arena: 32,
    sky: 0x8a96a3, fog: [70, 190], hemi: [0xd8e2ec, 0x3a3e44, 0.62], sun: [0xfff6ea, 0.72],
    height: (x, z, d) => {
      const deck = H.plateau(x, z, 0, 0, 5.5, 5.5, 2.5, 1.0);
      const ramps = Math.max(H.ramp(x, z, -13.5, 0, -5.2, 0, 3, 0, 2.5), H.ramp(x, z, 13.5, 0, 5.2, 0, 3, 0, 2.5));
      return Math.max(0, deck, ramps);
    },
    build() {
      const asphalt = new THREE.Color(0x4a4e53), concrete = new THREE.Color(0x76797d), deck = new THREE.Color(0x8d9095);
      buildGround((c, x, z, y, d, n) => {
        c.copy(d < 0 ? asphalt : concrete).multiplyScalar(0.9 + n * 0.14);
        if (y > 0.2) c.lerp(deck, c01(y / 2.5) * 0.85);
      });
      buildBoundary(0xf5c542, 0.8);
      const paint = new THREE.MeshBasicMaterial({ color: 0xe9e3d0, transparent: true, opacity: 0.35, depthWrite: false });
      for (const v of [-20, 20]) for (let t = -27; t <= 27; t += 4) {
        [[v, t, 0.25, 2], [t, v, 2, 0.25]].forEach(([x, z, w, dd]) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, dd), paint); m.rotation.x = -Math.PI / 2; m.position.set(x, 0.021, z); mapGroup.add(m); });
      }
      const boxColors = [0xc8553d, 0x2f6f9f, 0x3f8a5a, 0xd9a03f, 0x7a4f8f, 0x9aa3ab];
      const mats = boxColors.map(c => std(c, { roughness: 0.7 }));
      const frame = std(0x2b2f33);
      let ci = 0;
      // A shipping container is about 6.1 m long, 2.4 m wide and 2.6 m tall.
      const container = (x, z, vertical, stack) => {
        const hw = vertical ? 1.2 : 3.05, hd = vertical ? 3.05 : 1.2, meshes = [], base = groundHeight(x, z);
        for (let i = 0; i < stack; i++) {
          const y = base + 1.3 + i * 2.6;
          meshes.push(addMesh(new THREE.BoxGeometry(hw * 2, 2.5, hd * 2), mats[ci++ % mats.length], x, y, z));
          for (const e of [-1, 1]) meshes.push(addMesh(new THREE.BoxGeometry(vertical ? hw * 2.04 : 0.12, 2.56, vertical ? 0.12 : hd * 2.04), frame, x + (vertical ? 0 : e * hw), y, z + (vertical ? e * hd : 0)));
        }
        addBox(x, z, hw, hd, base + stack * 2.6, meshes);
      };
      container(0, 3.4, false, 1);
      container(-10, 7, false, 1); container(10, 7, false, 1); container(-10, -7, false, 1); container(10, -7, false, 1);
      container(0, 15, false, 1); container(0, -15, false, 1);
      container(17, 0, true, 2); container(-17, 0, true, 2);
      container(23, 23, true, 1); container(-23, -23, true, 1); container(-23, 23, false, 1); container(23, -23, false, 1);
      const n = 104, barrier = new THREE.InstancedMesh(new THREE.BoxGeometry(2.3, 0.9, 0.6), std(0xa3a6a9), n);
      const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
      let k = 0;
      for (const side of [0, 1, 2, 3]) for (let t = -ARENA; t <= ARENA && k < n; t += 2.5) {
        const e = ARENA + 0.5;
        const [x, z] = [[t, e], [t, -e], [e, t], [-e, t]][side];
        q.setFromAxisAngle(up, side < 2 ? 0 : Math.PI / 2);
        barrier.setMatrixAt(k++, m4.compose(new THREE.Vector3(x, 0.45, z), q, new THREE.Vector3(1, 1, 1)));
      }
      barrier.count = k; barrier.castShadow = true; mapGroup.add(barrier);
      const outside = boxColors.map(c => new THREE.Color(c));
      scatter(80, 8, [{ geo: new THREE.BoxGeometry(6.1, 2.5, 2.4), mat: std(0xffffff, { roughness: 0.7 }), per: 2, colors: outside, shadow: true, at: (s, j) => ({ y: 1.25 + j * 2.6, sx: 1, sy: 1, sz: 1 }) }]);
      const mast = std(0x5b6066), lamp = new THREE.MeshBasicMaterial({ color: 0xfff1c4 });
      [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(([sx, sz]) => {
        addMesh(new THREE.CylinderGeometry(0.2, 0.3, 14, 6), mast, sx * 35, 7, sz * 35);
        addMesh(new THREE.BoxGeometry(2.2, 0.5, 1), lamp, sx * 35, 14, sz * 35, false);
      });
    },
  },
  {
    key: 'atoll', name: 'Green Atoll', blurb: 'Round island with a grassy hill and trees that stop lobbed shells',
    card: ['#2e8db8', '#e2d29c', '#6a9c52'], shape: 'circle', arena: 31,
    sky: 0x9fd0ec, fog: [100, 240], hemi: [0xeaf6ff, 0x4f6b3a, 0.62], sun: [0xfff4dc, 0.85],
    height: (x, z, d) => {
      const base = d <= 0 ? 0 : d < 6 ? -smooth(d / 6) * 1.4 : -1.4 - smooth(c01((d - 6) / 20)) * 3;
      return Math.max(base, H.mound(x, z, 0, 0, 11, 3.6));
    },
    build() {
      const grass = new THREE.Color(0x6a9c52), sand = new THREE.Color(0xe2d29c), wet = new THREE.Color(0xa99a6c), high = new THREE.Color(0x87ab5f);
      buildGround((c, x, z, y, d, n) => {
        c.copy(grass).multiplyScalar(0.9 + n * 0.16);
        if (y > 0.6) c.lerp(high, c01((y - 0.6) / 3));
        if (d > -2.2) c.lerp(sand, c01((d + 2.2) / 1.6));
        if (y < -0.5) c.copy(wet).multiplyScalar(0.9 + n * 0.1);
      });
      buildBoundary(0xffffff, 0.55);
      const water = new THREE.Mesh(new THREE.PlaneGeometry(600, 600), new THREE.MeshStandardMaterial({ color: 0x2e8db8, transparent: true, opacity: 0.82, roughness: 0.25, metalness: 0.1 }));
      water.rotation.x = -Math.PI / 2; water.position.y = -0.55; mapGroup.add(water);
      makeRock(0, 0, 2.4, 2.1, std(0x7d7f80));
      makeRock(2.4, 2.1, 1.2, 1.1, std(0x6c6e6f), false);
      const trunkMat = std(0x6b4a32), leafMat = std(0x3f7f3a), leafMat2 = std(0x4d8f41), bushMat = std(0x3b6e34);
      const tree = (x, z) => {
        const base = groundHeight(x, z);
        const t = addMesh(new THREE.CylinderGeometry(0.35, 0.5, 3.2, 6), trunkMat, x, base + 1.6, z);
        const c = addMesh(new THREE.IcosahedronGeometry(2.3, 0), leafMat, x, base + 4.1, z); c.rotation.set(mrand(0, 1), mrand(0, 6), 0);
        addCircle(x, z, 1.0, base + 6, [t, c]);
      };
      const palm = (x, z) => {
        const lean = mrand(0, TAU), meshes = [], base = groundHeight(x, z);
        for (let i = 0; i < 5; i++) {
          const k = i / 4;
          meshes.push(addMesh(new THREE.CylinderGeometry(0.2, 0.26, 1.1, 6), trunkMat, x + Math.sin(lean) * k * k * 0.9, base + 0.55 + i, z + Math.cos(lean) * k * k * 0.9));
        }
        const tx = x + Math.sin(lean) * 0.9, tz = z + Math.cos(lean) * 0.9;
        for (let i = 0; i < 6; i++) {
          const leaf = addMesh(new THREE.BoxGeometry(0.5, 0.08, 2.4), i % 2 ? leafMat : leafMat2, tx, base + 5, tz);
          leaf.rotation.set(0.35, i * Math.PI / 3, 0); leaf.translateZ(1.1);
          meshes.push(leaf);
        }
        addCircle(x, z, 0.6, base + 5.2, meshes);
      };
      for (let k = 0; k < 6; k++) {
        const a = k * Math.PI / 3;
        tree(Math.sin(a) * 13, Math.cos(a) * 13);
        palm(Math.sin(a) * 20, Math.cos(a) * 20);
        const bx = Math.sin(a) * 26.5, bz = Math.cos(a) * 26.5, by = groundHeight(bx, bz);
        const b = addMesh(new THREE.IcosahedronGeometry(1.5, 0), bushMat, bx, by + 0.5, bz);
        b.scale.set(1, 0.75, 1);
        addCircle(bx, bz, 1.4, by + 1.5, [b]);
      }
      for (let i = 0; i < 5; i++) {
        const a = i * TAU / 5 + 0.4, r = mrand(66, 95), x = Math.sin(a) * r, z = Math.cos(a) * r;
        const isle = addMesh(new THREE.SphereGeometry(mrand(4, 7), 10, 6), std(0xe2d29c), x, -1.6, z, false); isle.scale.y = 0.35;
        addMesh(new THREE.ConeGeometry(2.2, 4, 7), leafMat, x, 1.8, z, false);
      }
    },
  },

  // ---------------- Big arenas: built for the team modes ----------------
  {
    key: 'highland', name: 'Highland Pass', blurb: 'Two ridges and a central keep. Big enough for 4-a-side',
    card: ['#8fa88c', '#6d8a6a', '#cfd8c6'], shape: 'square', arena: 48, big: true,
    sky: 0xb9c9cf, fog: [110, 280], hemi: [0xe6f1f4, 0x44513f, 0.6], sun: [0xfff2dd, 0.8],
    height: (x, z, d) => {
      const rim = d <= 0 ? 0 : smooth(c01(d / 6)) * 6 + smooth(c01((d - 4) / 14)) * (noise2(x, z) * 3 + 2.5);
      const keep = H.plateau(x, z, 0, 0, 7, 7, 4.2, 1.6);
      const keepRamps = Math.max(
        H.ramp(x, z, 0, -17, 0, -6.6, 3.4, 0, 4.2),
        H.ramp(x, z, 0, 17, 0, 6.6, 3.4, 0, 4.2));
      // A long ridge on each flank, with a ramp up at either end.
      const ridges = Math.max(H.ridge(x, z, -20, -24, 20, -24, 5.5, 3.2, 4.5), H.ridge(x, z, -20, 24, 20, 24, 5.5, 3.2, 4.5));
      const ridgeRamps = Math.max(
        H.ramp(x, z, -32, -24, -20, -24, 4, 0, 3.2), H.ramp(x, z, 32, -24, 20, -24, 4, 0, 3.2),
        H.ramp(x, z, -32, 24, -20, 24, 4, 0, 3.2), H.ramp(x, z, 32, 24, 20, 24, 4, 0, 3.2));
      const knolls = Math.max(H.mound(x, z, -26, 0, 7, 1.8), H.mound(x, z, 26, 0, 7, 1.8));
      return Math.max(rim, keep, keepRamps, ridges, ridgeRamps, knolls, noise2(x * 0.4, z * 0.4) * 0.25 + 0.25);
    },
    build() {
      const grass = new THREE.Color(0x6d8a6a), rock = new THREE.Color(0x8b8a80), pale = new THREE.Color(0xcfd8c6);
      buildGround((c, x, z, y, d, n) => {
        c.copy(grass).multiplyScalar(0.88 + n * 0.2);
        if (y > 1) c.lerp(rock, c01((y - 1) / 3.2) * 0.8);
        if (y > 4.4) c.lerp(pale, c01((y - 4.4) / 2));
      });
      buildBoundary(0xffe9a8, 0.6);
      const stone = std(0x7f7d75), dark = std(0x5f5e58);
      // The keep: a low wall ring on top with gaps facing the ramps.
      for (let i = 0; i < 12; i++) {
        const a = i * TAU / 12;
        if (Math.abs(Math.sin(a)) < 0.26) continue;     // leave the two ramp mouths open
        const x = Math.sin(a) * 7.6, z = Math.cos(a) * 7.6, base = groundHeight(x, z);
        const m = addMesh(new THREE.BoxGeometry(3, 1.5, 1.1), stone, x, base + 0.75, z);
        m.rotation.y = a;
        addBox(x, z, 1.5, 0.6, base + 1.5, [m]);
      }
      makeRock(0, 0, 2.2, 2.6, dark);
      // Cover scattered down the middle and along the ridge tops.
      for (const [x, z, r, h] of [[-14, -8, 2, 2.2], [14, 8, 2, 2.2], [-14, 9, 1.7, 1.9], [14, -9, 1.7, 1.9],
      [-32, -8, 2.2, 2.4], [32, 8, 2.2, 2.4], [-32, 9, 1.8, 2], [32, -9, 1.8, 2],
      [-8, -26, 1.6, 1.8], [8, 26, 1.6, 1.8], [10, -26, 1.5, 1.7], [-10, 26, 1.5, 1.7]])
        makeRock(x, z, r, h, (x + z) % 2 ? stone : dark);
      // Timber palisades give the flanks something to duck behind.
      const wood = std(0x6b543c);
      for (const [x, z, rot] of [[-21, 0, 0], [21, 0, 0], [0, -34, Math.PI / 2], [0, 34, Math.PI / 2]]) {
        const base = groundHeight(x, z);
        const m = addMesh(new THREE.BoxGeometry(1, 2.2, 9), wood, x, base + 1.1, z);
        m.rotation.y = rot;
        const hw = rot ? 4.5 : 0.5, hd = rot ? 0.5 : 4.5;
        addBox(x, z, hw, hd, base + 2.2, [m]);
      }
      const leaves = [0x3c5e3a, 0x476b42, 0x335534].map(c => new THREE.Color(c));
      scatter(210, 6, [
        { geo: new THREE.CylinderGeometry(0.2, 0.28, 1, 5), mat: std(0x4a3a2e), at: s => ({ y: s * 0.7, sx: s, sy: s * 1.4, sz: s }) },
        { geo: new THREE.ConeGeometry(1, 1, 7), mat: std(0xffffff), per: 2, colors: leaves, at: (s, j) => ({ y: s * (1.8 + j * 1.1), sx: s * (1.7 - j * 0.5), sy: s * 2, sz: s * (1.7 - j * 0.5) }) },
      ], 140);
    },
    zones: {
      bases: [{ x: -40, z: 0, a: Math.PI / 2 }, { x: 40, z: 0, a: -Math.PI / 2 }],
      // A wide triangle, not a row of dots: two points tucked under the south
      // ridge and one at the keep's north gate, with the keep itself looming
      // over it. Mirrored left to right, so neither side gets the easier half.
      points: [
        { name: 'Crag', x: -21, z: 17, r: 7 },     // under the south ridge, a short run from the west base
        { name: 'Gate', x: 0, z: -16, r: 7.5 },    // the keep's north ramp mouth - taken from below, held from above
        { name: 'Cairn', x: 21, z: 17, r: 7 },     // the mirror of Crag, and a long way from home if you are not east
      ],
      flags: [{ x: -38, z: 0 }, { x: 38, z: 0 }],
    },
  },
  {
    key: 'dunes', name: 'Dune Fortress', blurb: 'Desert bowl between two fortified mesas. The longest sightlines',
    card: ['#d9b684', '#b47f44', '#835532'], shape: 'square', arena: 52, big: true,
    sky: 0xdcbd93, fog: [130, 330], hemi: [0xffeed6, 0x6b4526, 0.5], sun: [0xffe0b0, 0.78],
    height: (x, z, d) => {
      const rim = d <= 0 ? 0 : smooth(c01(d / 3)) * 8 + smooth(c01((d - 3) / 14)) * (noise2(x, z) * 3 + 3);
      const fort = Math.max(H.plateau(x, z, -42, 0, 7, 11, 4.4, 1.7), H.plateau(x, z, 42, 0, 7, 11, 4.4, 1.7));
      const fortRamps = Math.max(
        H.ramp(x, z, -27, -7, -36, -7, 3.6, 0, 4.4), H.ramp(x, z, -27, 7, -36, 7, 3.6, 0, 4.4),
        H.ramp(x, z, 27, -7, 36, -7, 3.6, 0, 4.4), H.ramp(x, z, 27, 7, 36, 7, 3.6, 0, 4.4));
      const mid = H.mound(x, z, 0, 0, 13, 3.2);                  // a gentle dome you can drive straight over
      const dunes = Math.max(H.mound(x, z, -16, -22, 12, 2.6), H.mound(x, z, 16, 22, 12, 2.6),
        H.mound(x, z, 20, -20, 10, 2.2), H.mound(x, z, -20, 20, 10, 2.2));
      return Math.max(rim, fort, fortRamps, mid, dunes, noise2(x * 0.5, z * 0.5) * 0.3 + 0.3);
    },
    build() {
      const sand = new THREE.Color(0xd9b684), deep = new THREE.Color(0xb47f44), stone = new THREE.Color(0x835532);
      buildGround((c, x, z, y, d, n) => {
        c.copy(sand).multiplyScalar(0.92 + n * 0.14);
        if (y > 0.8) c.lerp(deep, c01((y - 0.8) / 2.5) * 0.7);
        if (y > 3.6) c.lerp(stone, c01((y - 3.6) / 1.6));
      });
      buildBoundary(0xfff4e0, 0.5);
      const brick = std(0xb5814c), dark = std(0x8a5f38);
      // Battlements on both forts, open where the ramps arrive.
      for (const sx of [-1, 1]) {
        for (let i = -4; i <= 4; i++) {
          const z = i * 2.6;
          if (Math.abs(z) > 3 && Math.abs(z) < 8) continue;
          const x = sx * 34.4, base = groundHeight(x, z);
          const m = addMesh(new THREE.BoxGeometry(1.2, 1.8, 2.2), brick, x, base + 0.9, z);
          addBox(x, z, 0.6, 1.1, base + 1.8, [m]);
        }
        const tx = sx * 44, tz = 0, tb = groundHeight(tx, tz);
        const tower = addMesh(new THREE.CylinderGeometry(1.8, 2.2, 5, 8), dark, tx, tb + 2.5, tz);
        addCircle(tx, tz, 2, tb + 5, [tower]);
      }
      const rockMat = std(0x9a6b3f);
      for (const [x, z, r, h] of [[-12, 0, 2.4, 2.6], [12, 0, 2.4, 2.6], [0, -14, 2.2, 2.4], [0, 14, 2.2, 2.4],
      [-24, -6, 1.8, 2], [24, 6, 1.8, 2], [-24, 7, 1.7, 1.9], [24, -7, 1.7, 1.9],
      [-6, -30, 2, 2.2], [6, 30, 2, 2.2], [18, -32, 1.8, 2], [-18, 32, 1.8, 2],
      [-31, -22, 2.2, 2.4], [31, 22, 2.2, 2.4], [-31, 22, 2, 2.2], [31, -22, 2, 2.2],
      [-8, -40, 1.9, 2.1], [8, 40, 1.9, 2.1], [-20, -40, 1.7, 1.9], [20, 40, 1.7, 1.9],
      [0, -34, 2.3, 2.5], [0, 34, 2.3, 2.5]])
        makeRock(x, z, r, h, rockMat);
      // Half-buried walls make lanes across the open middle.
      for (const [x, z, rot] of [[-16, 12, 0.4], [16, -12, 0.4], [-16, -12, -0.4], [16, 12, -0.4],
      [-26, 33, 1.2], [26, -33, 1.2], [-26, -33, -1.2], [26, 33, -1.2]]) {
        const base = groundHeight(x, z);
        const m = addMesh(new THREE.BoxGeometry(11, 2, 1.2), brick, x, base + 0.9, z);
        m.rotation.y = rot;
        addBox(x, z, 5.4, 0.9, base + 2, [m]);
      }
      const cactus = std(0x4f7a3a);
      scatter(120, 4, [
        { geo: new THREE.CylinderGeometry(0.3, 0.34, 1, 7), mat: cactus, shadow: true, at: s => ({ y: s * 1.2, sx: s, sy: s * 2.4, sz: s }) },
        { geo: new THREE.CylinderGeometry(0.2, 0.2, 1, 6), mat: cactus, at: s => ({ y: s * 1.5, dx: s * 0.5, sx: s, sy: s * 1.1, sz: s }) },
      ], 150);
      scatter(90, 5, [{ geo: new THREE.DodecahedronGeometry(1, 0), mat: std(0x8f5236), at: s => ({ y: 0.3 * s, sx: s * 1.4, sy: s * 0.8, sz: s * 1.2 }) }], 150);
    },
    zones: {
      bases: [{ x: -42, z: 0, a: Math.PI / 2 }, { x: 42, z: 0, a: -Math.PI / 2 }],
      // Two in the northern dunes and one on top of the central dome: a long,
      // shallow triangle where the middle point is the only high ground.
      points: [
        { name: 'Drift', x: -26, z: -21, r: 7.5 },  // in the lee of the north-west dune
        { name: 'Dome', x: 0, z: 0, r: 7 },         // the bald crown of the bowl - no cover at all up there
        { name: 'Scarp', x: 26, z: -21, r: 7.5 },
      ],
      flags: [{ x: -41, z: 0 }, { x: 41, z: 0 }],
    },
  },
  {
    key: 'works', name: 'Harbour Works', blurb: 'Cranes, containers and raised gantries. Close quarters, many levels',
    card: ['#7f8c99', '#2f6f9f', '#c8553d'], shape: 'square', arena: 46, big: true,
    sky: 0x8a96a3, fog: [90, 240], hemi: [0xd8e2ec, 0x3a3e44, 0.66], sun: [0xfff6ea, 0.78],
    height: (x, z, d) => {
      const gantry = Math.max(H.plateau(x, z, -22, 0, 6, 9, 2.8, 1.0), H.plateau(x, z, 22, 0, 6, 9, 2.8, 1.0));
      const gRamps = Math.max(
        H.ramp(x, z, -22, -18, -22, -8, 3.4, 0, 2.8), H.ramp(x, z, -22, 18, -22, 8, 3.4, 0, 2.8),
        H.ramp(x, z, 22, -18, 22, -8, 3.4, 0, 2.8), H.ramp(x, z, 22, 18, 22, 8, 3.4, 0, 2.8));
      const quay = Math.max(H.plateau(x, z, 0, -30, 12, 4, 2.2, 1.0), H.plateau(x, z, 0, 30, 12, 4, 2.2, 1.0));
      const qRamps = Math.max(H.ramp(x, z, 0, -20, 0, -27, 3.4, 0, 2.2), H.ramp(x, z, 0, 20, 0, 27, 3.4, 0, 2.2));
      return Math.max(0, gantry, gRamps, quay, qRamps);
    },
    build() {
      const asphalt = new THREE.Color(0x4a4e53), concrete = new THREE.Color(0x7f8c99), deck = new THREE.Color(0x949aa1);
      buildGround((c, x, z, y, d, n) => {
        c.copy(d < 0 ? asphalt : concrete).multiplyScalar(0.9 + n * 0.14);
        if (y > 0.2) c.lerp(deck, c01(y / 2.6) * 0.9);
      });
      buildBoundary(0xf5c542, 0.8);
      const boxColors = [0xc8553d, 0x2f6f9f, 0x3f8a5a, 0xd9a03f, 0x7a4f8f, 0x9aa3ab];
      const mats = boxColors.map(c => std(c, { roughness: 0.7 }));
      const frame = std(0x2b2f33);
      let ci = 0;
      const container = (x, z, vertical, stack) => {
        const hw = vertical ? 1.2 : 3.05, hd = vertical ? 3.05 : 1.2, meshes = [], base = groundHeight(x, z);
        for (let i = 0; i < stack; i++) {
          const y = base + 1.3 + i * 2.6;
          meshes.push(addMesh(new THREE.BoxGeometry(hw * 2, 2.5, hd * 2), mats[ci++ % mats.length], x, y, z));
          for (const e of [-1, 1]) meshes.push(addMesh(new THREE.BoxGeometry(vertical ? hw * 2.04 : 0.12, 2.56, vertical ? 0.12 : hd * 2.04), frame, x + (vertical ? 0 : e * hw), y, z + (vertical ? e * hd : 0)));
        }
        addBox(x, z, hw, hd, base + stack * 2.6, meshes);
      };
      container(0, 0, true, 2);
      container(-8, -6, false, 1); container(8, 6, false, 1);
      container(-8, 6, false, 1); container(8, -6, false, 1);
      container(-30, -14, false, 1); container(30, 14, false, 1);
      container(-30, 14, false, 1); container(30, -14, false, 1);
      container(0, -16, true, 1); container(0, 16, true, 1);
      container(-22, 0, false, 1);   // cover standing on the west gantry
      container(22, 0, false, 1);
      container(-38, -30, true, 2); container(38, 30, true, 2);
      container(14, -34, false, 1); container(-14, 34, false, 1);
      // Dockside cranes: tall, purely scenery, and they sell the scale.
      const steel = std(0xd8a13c), leg = std(0x5b6066);
      for (const sz of [-1, 1]) {
        const x = sz * 36, z = sz * -36, base = groundHeight(x, z);
        for (const dx of [-3, 3]) for (const dz of [-3, 3]) addMesh(new THREE.BoxGeometry(0.8, 16, 0.8), leg, x + dx, base + 8, z + dz);
        addMesh(new THREE.BoxGeometry(9, 1.6, 9), steel, x, base + 16.8, z);
        addMesh(new THREE.BoxGeometry(2, 1.2, 30), steel, x, base + 18, z);
      }
      const mast = std(0x5b6066), lamp = new THREE.MeshBasicMaterial({ color: 0xfff1c4 });
      [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(([sx, sz]) => {
        addMesh(new THREE.CylinderGeometry(0.2, 0.3, 16, 6), mast, sx * 48, 8, sz * 48);
        addMesh(new THREE.BoxGeometry(2.2, 0.5, 1), lamp, sx * 48, 16, sz * 48, false);
      });
      const outside = boxColors.map(c => new THREE.Color(c));
      scatter(90, 8, [{ geo: new THREE.BoxGeometry(6.1, 2.5, 2.4), mat: std(0xffffff, { roughness: 0.7 }), per: 2, colors: outside, shadow: true, at: (s, j) => ({ y: 1.25 + j * 2.6, sx: 1, sy: 1, sz: 1 }) }], 130);
    },
    zones: {
      bases: [{ x: 0, z: -38, a: 0 }, { x: 0, z: 38, a: Math.PI }],
      // Both ends of the west quay, plus the east gantry deck. Mirrored front to
      // back: the only way onto the middle point is up a ramp, in the open.
      points: [
        { name: 'Wharf', x: -18, z: -20, r: 7 },    // covers the foot of the west gantry's north ramp
        { name: 'Gantry', x: 22, z: 0, r: 6.5 },    // up on the east deck, reachable only by its two ramps
        { name: 'Slip', x: -18, z: 20, r: 7 },
      ],
      flags: [{ x: 0, z: -36 }, { x: 0, z: 36 }],
    },
  },
];
const MIX = { key: 'mix', name: 'Mix', blurb: 'A different arena every round', card: ['#9db2bc', '#c99d6b', '#6a9c52'] };
const mapByKey = k => MAPS.find(m => m.key === k);
// Which arenas can host a given mode: the team modes need bases, zones and flags.
function mapsFor(modeKey) {
  const m = MODES[modeKey];
  return MAPS.filter(map => !m.needs || (map.zones && map.zones.bases && map.zones.points && map.zones.flags));
}

function applyTheme(m) {
  scene.background.setHex(m.sky);
  scene.fog.color.setHex(m.sky); scene.fog.near = m.fog[0]; scene.fog.far = m.fog[1];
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

// Free-for-all spawn ring: evenly spaced, facing the middle.
function ffaSpawn(slot, total) {
  const n = Math.max(2, total || CFG.maxPlayers);
  const a = (slot % n) / n * TAU + 0.4;
  const r = ARENA * 0.7;
  return { x: Math.sin(a) * r, z: Math.cos(a) * r, h: Math.atan2(-Math.sin(a), -Math.cos(a)) };
}
// Team spawn: fanned out in front of the base, facing out of it.
function teamSpawn(team, i) {
  const b = MAP.zones.bases[team % 2];
  const off = [[0, 0], [-4.5, 3], [4.5, 3], [-4.5, -3], [4.5, -3], [0, 6], [-8, 0], [8, 0]][i % 8];
  const s = Math.sin(b.a), c = Math.cos(b.a);
  return { x: b.x + off[0] * c - off[1] * s, z: b.z + off[0] * s + off[1] * c, h: b.a };
}

function loadMap(key) {
  const def = mapByKey(key) || MAPS[0];
  if (MAP === def) return;
  mapGroup.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) [].concat(o.material).forEach(m => m.dispose()); });
  while (mapGroup.children.length) mapGroup.remove(mapGroup.children[0]);
  obstacles.length = 0;
  clearTransient();
  MAP = def;
  ARENA = def.arena || CFG.arena;
  srand(keySeed(def.key));
  applyTheme(def);
  def.build();
  // Safety net: never leave a prop sitting on a spawn point, a capture point or
  // a flag stand. Cover around the rim of a zone is good; a container parked in
  // the middle of one is not.
  const spots = [];
  for (let k = 0; k < CFG.maxPlayers; k++) spots.push(ffaSpawn(k, CFG.maxPlayers));
  if (def.zones) {
    for (let t = 0; t < 2; t++) for (let i = 0; i < 6; i++) spots.push(teamSpawn(t, i));
    for (const q of def.zones.points || []) spots.push(q);
    for (const q of def.zones.flags || []) spots.push(q);
  }
  for (let i = obstacles.length - 1; i >= 0; i--) {
    const o = obstacles[i];
    for (const s of spots) {
      const d = o.type === 'box'
        ? Math.hypot(Math.max(Math.abs(s.x - o.x) - o.hw, 0), Math.max(Math.abs(s.z - o.z) - o.hd, 0))
        : Math.hypot(s.x - o.x, s.z - o.z) - o.r;
      if (d < 3.2) { o.meshes.forEach(m => mapGroup.remove(m)); obstacles.splice(i, 1); break; }
    }
  }
  buildObjectives();
}

