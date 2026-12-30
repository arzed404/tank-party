'use strict';
// The Ice Stadium: a rink in the snow with boards, glass, two huge goals and a full house.
// It belongs to Tank Football and is played nowhere else. The ice is slippery (`grip`),
// and everybody is a little faster on it (`pace`).

// Half as long and half as wide as the ice is, how round its corners are; and the goals:
// half as wide, how deep, and how high.
const RINK = { x: 40, z: 24, r: 9, goal: 8, deep: 5.5, high: 5.2 };
// How far inside the boards a spot is - less than nothing outside them - and the way back in.
const _in = { d: 0, x: 0, z: 0 };
function rinkEdge(x, z) {
  const ax = Math.abs(x), az = Math.abs(z), cx = RINK.x - RINK.r, cz = RINK.z - RINK.r, sx = x < 0 ? -1 : 1, sz = z < 0 ? -1 : 1;
  if (ax > cx && az > cz) {
    const dx = ax - cx, dz = az - cz, d = Math.hypot(dx, dz) || 1e-6;
    _in.d = RINK.r - d; _in.x = -sx * dx / d; _in.z = -sz * dz / d;
  } else if (RINK.x - ax < RINK.z - az) { _in.d = RINK.x - ax; _in.x = -sx; _in.z = 0; }
  else { _in.d = RINK.z - az; _in.x = 0; _in.z = -sz; }
  return _in;
}
// The house: when each half of it last had something to cheer about, and a wave going round.
const CROWD = { time: { value: 0 }, joy: { value: new THREE.Vector2() }, wave: { value: -9 } };

{
  const WOOD = 0x8a5f3c, DARK = 0x4a3524, SNOW = 0xc3cfdb, STEEL = 0x7f8a94, WHITE = 0xcfd5da, TEAM = TEAMS.map(t => cssHex(t.hex)), sideAt = x => TEAM[x < 0 ? 0 : 1];
  // The line of the boards from one goal to the other, `out` metres outside it: the south half or the north one.
  function half(out, north, steps = 6) {
    const r = RINK.r + out, cx = RINK.x - RINK.r, cz = RINK.z - RINK.r, p = [], k = north ? -1 : 1;
    p.push([k * (RINK.x + out), k * RINK.goal]);
    for (let q = 0; q < 2; q++) for (let i = 0; i <= steps; i++) { const a = (q + i / steps) * Math.PI / 2, c = Math.cos(a), s = Math.sin(a); p.push([k * ((q ? -cx : cx) + r * c), k * (cz + r * s)]); }
    p.push([-k * (RINK.x + out), k * RINK.goal]);
    return p;
  }
  const ring = out => [...half(out, false), ...half(out, true)];
  const round = (g, out) => { ring(out).forEach(([x, z], i) => g[i ? 'lineTo' : 'moveTo'](x, z)); g.closePath(); };
  // Where you get in: the stands leave the corners open.
  const gate = (x, z) => Math.abs(Math.abs(Math.atan2(Math.abs(z) - 15, Math.abs(x) - 31)) - Math.PI / 4) < 0.2 && Math.abs(x) > 31 && Math.abs(z) > 15;
  const ROW = { first: 3.4, deep: 1.9, rise: 0.95, rows: 5 };

  // A sheet of anything flat and see-through, given as [corner, corner, corner, corner], each with the whole picture on it.
  function sheet(quads, material) {
    const p = [], uv = [];
    for (const q of quads) for (const i of [0, 1, 2, 0, 2, 3]) { p.push(...q[i]); uv.push(i === 1 || i === 2 ? 1 : 0, i > 1 ? 1 : 0); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals();
    const m = new THREE.Mesh(g, material); m.userData.keep = true; m.renderOrder = 3; mapGroup.add(m);
    return m;
  }

  function boards() {
    const ads = [['BOOM COLA', 0xc23a3a, WHITE], ['TRACKS & CO', 0x24507a, WHITE], ['HOT SOUP', 0xd98a2a, 0x2a1c10], ['TURBO OIL', 0x2b2f33, 0xf2c23a], ['ICE CREAM', 0x3f9aa8, WHITE], ['ARMOUR ALLEY', 0x6a4a8a, WHITE]];
    const panes = [];
    let ad = 0;
    for (const north of [false, true]) stretches(half(0, north), (x, z, L, rot) => {
      const P = piece(x, z, rot, 0);
      P.box(0, -0.25, L + 0.1, 1.24, 0.5, WHITE); P.box(0, -0.24, L + 0.12, 0.22, 0.56, 0xe9b830); P.box(0, -0.25, L + 0.1, 0.12, 0.62, 0x2f5f94, 1.24);
      P.solid(0, -0.25, L + 0.1, 0.5, 2.7);
      // The glass over them, and what holds it.
      const n = Math.max(1, Math.round(L / 3)), at = (u, y) => { const [a, b] = P.at(u, -0.25); return [a, y, b]; };
      for (let i = 0; i < n; i++) { const a = -L / 2 + L * i / n, b = a + L / n; panes.push([at(a, 1.36), at(b, 1.36), at(b, 2.7), at(a, 2.7)]); P.box(a, -0.25, 0.1, 1.4, 0.12, 0xc3ccd4, 1.3, 0, false); }
      for (let u = -L / 2 + 5; L > 20 && u < L / 2 - 4; u += 10.4) {
        const [text, color, ink] = ads[ad++ % ads.length];
        P.box(u, 0.02, 8.6, 0.86, 0.05, color, 0.3, 0, false); letters(P, text, u, 0.06, 0.45, 0.58, ink);
      }
    });
    sheet(panes, new THREE.MeshBasicMaterial({ color: 0xd8efff, transparent: true, opacity: 0.17, side: THREE.DoubleSide, depthWrite: false }));
  }

  function goal(side) {
    const { x: X, goal: W, deep: D, high: H } = RINK, c = sideAt(side), s = side, P = piece(s * X, 0, 0, 0), net = [];
    for (const v of [-1, 1]) {
      P.tube(0, v * (W + 0.15), 0.24, 0.24, H + 0.25, c, 0, 10); P.post(0, v * (W + 0.15), 0.26, H + 0.25);
      P.box(s * (D / 2), v * (W + 0.15), D, 0.3, 0.3, WHITE); P.solid(s * D / 2, v * (W + 0.15), D, 0.3, H);
      P.tube(s * D, v * (W + 0.15), 0.12, 0.12, H, WHITE, 0, 6);
      bar([s * X, H + 0.05, v * (W + 0.15)], [s * (X + D), H - 0.05, v * (W + 0.15)], 0.16, WHITE);
      for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { const x0 = s * (X + D * i / 2), x1 = s * (X + D * (i + 1) / 2), y = H * j / 2, z = v * (W + 0.1); net.push([[x0, y, z], [x1, y, z], [x1, y + H / 2, z], [x0, y + H / 2, z]]); }
    }
    const top = P.tube(0, 0, 0.24, 0.24, W * 2 + 0.6, c, H - W - 0.2, 10); top.rotation.x = Math.PI / 2;
    P.box(s * D, 0, 0.3, 0.3, W * 2 + 0.6, WHITE); P.box(s * D, 0, 0.2, 0.2, W * 2 + 0.4, WHITE, H - 0.15); P.solid(s * (D + 0.05), 0, 0.3, W * 2 + 0.6, H);
    for (let i = 0; i < 5; i++) for (let j = 0; j < 2; j++) {
      const z0 = -W + W * 2 * i / 5, z1 = z0 + W * 2 / 5, y = H * j / 2, x = s * (X + D - 0.1), a = s * (X + D * j / 2), b = s * (X + D * (j + 1) / 2);
      net.push([[x, y, z0], [x, y, z1], [x, y + H / 2, z1], [x, y + H / 2, z0]], [[a, H, z0], [a, H, z1], [b, H, z1], [b, H, z0]]);
    }
    // Whose it is, in letters you can read from the other end.
    const Q = piece(s * (X + D + 2.6), 0, -s * Math.PI / 2, 0), name = TEAMS[s < 0 ? 0 : 1].name.toUpperCase(), size = Math.min(2.5, 11.4 / (name.length * 0.8));
    Q.box(0, -0.3, W * 2 + 1.6, 8.6, 0.5, c); Q.box(0, -0.3, W * 2 + 1.9, 0.3, 0.74, WHITE, 8.6); Q.box(0, -0.02, W * 2 + 1.2, 0.18, 0.12, WHITE, 8, 0, false); Q.box(0, -0.02, W * 2 + 1.2, 0.18, 0.12, WHITE, 5, 0, false);
    letters(Q, name, 0, 0, 5.35 + (2.5 - size) / 2, size, WHITE); Q.solid(0, -0.3, W * 2 + 1.6, 0.6, 8.8);
    for (const u of [-6.6, 6.6]) { Q.box(u, -0.9, 0.6, 8, 0.6, DARK); Q.tube(u, -0.3, 0.06, 0.09, 3.6, 0xd9d4c6, 8.8, 5, false); Q.box(u + 1, -0.3, 1.9, 1.2, 0.05, WHITE, 11, 0, false); }
    const mesh = artMap(64, 64, g => { g.strokeStyle = 'rgba(255,255,255,.95)'; g.lineWidth = 2.6; for (let i = 0; i <= 5; i++) { const t = i * 12.8; g.beginPath(); g.moveTo(t, 0); g.lineTo(t, 64); g.moveTo(0, t); g.lineTo(64, t); g.stroke(); } });
    sheet(net, new THREE.MeshBasicMaterial({ color: 0xffffff, map: mesh, transparent: true, opacity: 0.62, side: THREE.DoubleSide, depthWrite: false }));
  }

  // People, on every row of the stands: a coat and a head each, in the colours of the end they sit at.
  function crowd(seats) {
    const coat = new THREE.CylinderGeometry(0.27, 0.42, 0.95, 5, 1, true).translate(0, 0.5, 0), head = new THREE.IcosahedronGeometry(0.27, 0).translate(0, 1.2, 0);
    const move = sh => {
      Object.assign(sh.uniforms, { crowdT: CROWD.time, crowdJoy: CROWD.joy, crowdWave: CROWD.wave });
      sh.vertexShader = 'uniform float crowdT, crowdWave; uniform vec2 crowdJoy;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        vec3 seat = instanceMatrix[3].xyz;
        float own = fract(sin(dot(seat.xz, vec2(12.9898, 78.233))) * 43758.5453);
        float joy = seat.x < 0.0 ? crowdJoy.x : crowdJoy.y;
        float off = abs(mod(atan(seat.z, seat.x) - crowdWave + 3.14159, 6.28318) - 3.14159);
        transformed.y += abs(sin(crowdT * (5.0 + own * 3.0) + own * 6.28)) * (0.05 + joy * 0.75) + smoothstep(0.35, 0.0, off) * 0.7;`);
    };
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), at = new THREE.Vector3(), one = new THREE.Vector3(), c = new THREE.Color();
    const skins = [0xf0c8a0, 0xd9a273, 0x9a6a44, 0x6a452c, 0xf4d6b4], hats = [0xffffff, 0x2b2f33, 0xe9b830];
    [coat, head].forEach((geo, part) => {
      const mat = new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true }); mat.onBeforeCompile = move;
      const m = new THREE.InstancedMesh(geo, mat, seats.length);
      seats.forEach(({ x, y, z, face, k }, i) => {
        m.setMatrixAt(i, m4.compose(at.set(x, y, z), q.setFromAxisAngle(up, face), one.setScalar(0.95 + k * 0.3)));
        const fan = k < 0.72 ? sideAt(x) : [0xe8e2d4, 0x5a6a78, 0xe0a83a, 0x4f7f5a, 0x8a5a7a][(k * 97 | 0) % 5];
        m.setColorAt(i, part ? c.setHex(k * 31 % 1 < 0.42 ? (k * 57 % 1 < 0.6 ? sideAt(x) : hats[(k * 71 | 0) % 3]) : skins[(k * 89 | 0) % 5]) : c.setHex(fan).multiplyScalar(0.75 + (k * 13 % 1) * 0.4));
      });
      mapGroup.add(m);
    });
  }
  function stands() {
    const seats = [];
    for (let row = 0; row < ROW.rows; row++) for (const north of [false, true]) {
      const out = ROW.first + (row + 0.5) * ROW.deep, y = (row + 1) * ROW.rise, line = half(out, north);
      stretches(line, (x, z, L, rot, i) => {
        if (gate(x, z)) return;
        const P = piece(x, z, rot, 0), end = Math.abs(x) > RINK.x;
        P.box(0, 0, L + 0.5, y, ROW.deep, row % 2 ? 0x8e99a5 : 0x99a4b0, 0, 0, row === ROW.rows - 1);
        P.box(0, ROW.deep / 2 - 0.06, L + 0.3, 0.3, 0.2, end ? sideAt(x) : shade(sideAt(x), 0.82), y - 0.34, 0, false);
        if (row === 1 || row === 4) P.solid(0, row === 1 ? 0.95 : 1.9, L + 0.4, row === 1 ? 3.8 : 5.7, y + 1.5);
        for (let u = -L / 2 + 0.5; u < L / 2 - 0.3; u += 1.22) { const k = mrand(); if (k > 0.1) { const [a, b] = P.at(u + mrand(-0.15, 0.15), -0.1); seats.push({ x: a, y, z: b, face: rot + mrand(-0.5, 0.5), k: (k - 0.1) / 0.9 }); } }
        if (row < ROW.rows - 1) return;
        // The wall at the back of it all, and the flags on top.
        P.box(0, -ROW.deep / 2 - 0.2, L + 0.7, y + 1.7, 0.4, WOOD, 0, 0, true); P.box(0, -ROW.deep / 2 - 0.2, L + 0.8, 0.22, 0.6, SNOW, y + 1.7, 0, false);
        P.box(L / 2, -ROW.deep / 2 - 0.2, 0.44, y + 2, 0.62, DARK, 0, 0, false);
        for (let u = L > 20 ? -L / 2 + 6 : 0; u < L / 2; u += 12) { const [a, b] = P.at(u, -ROW.deep / 2 - 0.2), F = piece(a, b, 0.25, y + 1.7); F.tube(0, 0, 0.05, 0.08, 3.4, 0xd9d4c6, 0, 5, false); F.box(0.95, 0, 1.8, 1.1, 0.05, (i + (u > 0 ? 1 : 0)) % 2 ? WHITE : sideAt(x), 2.2, 0, false); }
      });
    }
    crowd(seats);
  }
  // The frame of the big board; what is lit on it belongs to the game (modes/ball.js).
  function board(z, rot) {
    const P = piece(0, z, rot, 0);
    for (const u of [-9.4, 9.4]) { P.box(u, 0, 0.8, 9, 0.8, STEEL); bar([P.at(u, -3)[0], 0, P.at(u, -3)[1]], [P.at(u, 0)[0], 8.4, P.at(u, 0)[1]], 0.3, STEEL); }
    P.box(0, 0, 22.6, 7.2, 0.9, 0x1a2026, 8.2); P.box(0, 0.02, 23.2, 0.34, 1.1, 0xe9b830, 15.3, 0, false); P.box(0, 0.02, 23.2, 0.34, 1.1, 0xe9b830, 7.95, 0, false);
    for (const u of [-1, 1]) P.box(u * 11.45, 0.02, 0.34, 7.5, 1.1, TEAM[(u < 0) === (rot === 0) ? 0 : 1], 8.1, 0, false);
    sign(P, 'ICE STADIUM', 0, 0.1, 15.9, { size: 1.5, color: 0x24507a, ink: WHITE });
  }
  // The machine that makes the ice smooth again, waiting for the break.
  function resurfacer(x, z, rot) {
    const P = piece(x, z, rot);
    P.box(-0.3, 0, 4.4, 1.3, 2.3, 0x2f7fb8, 0.55); P.box(-1.2, 0, 2.5, 1.1, 2.1, WHITE, 1.85); P.box(1.3, 0, 1, 0.5, 1.6, 0x2b2f33, 1.85); P.box(1.2, 0, 0.7, 1, 0.7, 0xc23a3a, 2.2); P.ball(1.2, 0, 0.32, 0xf0c8a0, 3.5);
    P.box(-2.9, 0, 0.9, 0.5, 2.7, 0xe9b830, 0.3); wheels(P, [-1.6, 1.3], 1.05, 0.52, 0x1d2023, 0.4); P.solid(-0.4, 0, 5.6, 2.5, 2.9);
  }
  const snowed = (x, z, r, k = 0.5) => { const P = piece(x, z, x * 3 + z); P.ball(0, 0, r, SNOW, 0.05, k, 1); P.ball(r * 0.7, r * 0.2, r * 0.6, 0xdde9f1, 0, k * 0.9); };

  arena({
    key: 'rink', only: 'ball', name: 'Ice Stadium', blurb: 'A rink in the snow with boards, two huge goals and a full house',
    sky: 0xaec7dc, zenith: 0x3f73a8, hemi: [0xe6f1ff, 0x93a6b8, 0.7], sun: [0xffe9cc, 0.78], sunAt: [0.42, 1, 0.36],
    look: { top: 0x928e82, side: 0x55534c, trim: 0xd6c88e, ramp: 0x8a7a58, chevron: 0x3f3a2a }, grain: 'hard',
    grip: 1.4, pace: 1.35,
    spawns: [[-22, -9], [22, 9], [-22, 9], [22, -9], [-9, -15], [9, 15], [-9, 15], [9, -15]],
    land() { terrain.rim = (x, z, d) => smooth(c01((d - 4) / 34)) * (4 + noise2(x * 0.5, z * 0.5) * 9) + smooth(c01(d / 7)) * noise2(x * 0.9 + 3, z * 0.9) * 0.9; },
    paint(c, x, z, y, d, n) {
      if (rinkEdge(x, z).d > -0.6) return paintCol(c, 0x9cb5c8, n, 0.05);
      paintCol(c, 0xb7c3d1, n, 0.08).lerp(new THREE.Color(0x97aac0), smooth(c01(noise2(x * 0.7, z * 0.7) * 2 - 0.7)) * 0.6);
      return d > 20 ? c.lerp(new THREE.Color(0x7d93a6), smooth(c01((n - 0.72) * 4)) * 0.6) : c;
    },
    art(A) {
      const { x: X, z: Z, goal: W, deep: D } = RINK, RED = 0xc8404a, BLUE = 0x2f62a8;
      // Round about: a rubber mat along the boards, and the snow everybody has walked through.
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) A.path([[sx * 36, sz * 21], [sx * 47, sz * 31], [sx * 60, sz * 42], [sx * 74, sz * 50]], 6, 0x93a4b4, { alpha: 0.9, stones: 0 });
      A.path([[-74, -46], [-40, -45], [0, -46.5], [40, -45], [74, -46]], 5, 0x98a9b9, { alpha: 0.8, stones: 0 }); A.path([[-74, 46], [-40, 45], [0, 46], [40, 45], [74, 46]], 5, 0x98a9b9, { alpha: 0.8, stones: 0 });
      A.tracks([[-74, -47], [-40, -45.6], [0, -47], [40, -45.6], [74, -47]], 0x5f7386, 0.2); A.tracks([[46, 30], [58, 41], [74, 49]], 0x5f7386, 0.24);
      A.g.fillStyle = A.css(0x46566a); A.g.beginPath(); round(A.g, ROW.first + 0.2); A.g.fill(); A.g.strokeStyle = A.css(0x000000, 0.16); A.g.lineWidth = 0.12; for (const o of [1.1, 2.1, 3]) { A.g.beginPath(); round(A.g, o); A.g.stroke(); }
      for (const s of [-1, 1]) A.area(Math.min(s * X, s * (X + D)), -W, Math.max(s * X, s * (X + D)), W, mix(0xa9bfd0, sideAt(s), 0.5));
      // The ice.
      A.within(g => round(g, 0), () => {
        A.area(-X, -Z, X, Z, 0x9fb8ca);
        A.blobs(110, 2, 6, [0xb9cfde, 0x86a4ba, 0xa9c3d4], 0.22, undefined, { at: [0, 0, 44] });
        for (const [x, z, r] of [[-24, -12, 15], [24, -12, 15], [-24, 12, 15], [24, 12, 15], [0, 0, 17]]) A.stain(x, z, r, 0xe4f1fa, 0.3);
        // Whose end it is.
        for (const s of [-1, 1]) {
          const c = sideAt(s), a = s < 0 ? -Math.PI / 2 : Math.PI / 2;
          A.g.fillStyle = A.css(c, 0.34); A.g.beginPath(); A.g.arc(s * X, 0, 9.6, a, a + Math.PI); A.g.fill();
          A.ring(s * X, 0, 9.6, 0.36, c, 0.85, a, a + Math.PI);
          A.line([[s * (X - 0.3), -Z], [s * (X - 0.3), Z]], 0.34, RED, { alpha: 0.85 });
          A.line([[s * 13.5, -Z], [s * 13.5, Z]], 0.62, BLUE, { alpha: 0.8 });
          for (const v of [-1, 1]) { A.ring(s * 25, v * 13, 4.6, 0.28, RED, 0.7); A.dot(s * 25, v * 13, 0.6, RED, 0.85); for (const u of [-1, 1]) A.line([[s * 25 + u * 1.2, v * 13 - 1], [s * 25 + u * 1.2, v * 13 + 1]], 0.2, RED, { alpha: 0.6 }); A.dot(s * 8, v * 13, 0.5, RED, 0.8); }
          A.text(TEAMS[s < 0 ? 0 : 1].name.toUpperCase(), s * 25, 0.1, 3.7, { color: c, alpha: 0.42, turn: s < 0 ? Math.PI / 2 : -Math.PI / 2 });
        }
        A.line([[0, -Z], [0, Z]], 0.62, RED, { alpha: 0.8, dash: [1.5, 0.7] });
        A.dot(0, 0, 7.4, 0x24507a, 0.9); A.dot(0, 0, 6.9, 0xb9c9d5, 0.9); A.dot(0, 0, 5, 0x24507a, 0.92);
        A.text('TANK', 0, -1.4, 2.9, { color: 0xd4dde4, alpha: 0.95 }); A.text('FOOTBALL', 0, 1.3, 1.6, { color: 0xe0b63c, alpha: 0.95 });
        for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; A.dot(Math.sin(a) * 5.95, Math.cos(a) * 5.95, i % 2 ? 0.34 : 0.22, i % 2 ? 0xc8404a : 0x24507a, 0.95); }
        // Where tracks and blades have been.
        for (let i = 0; i < 420; i++) { const r = A.rnd(3, 26), a = A.rnd(0, TAU), x = A.rnd(-X - 10, X + 10), z = A.rnd(-Z - 10, Z + 10); A.ring(x, z, r, A.rnd(0.05, 0.11), i % 4 ? 0xcfdfea : 0x6f91a8, A.rnd(0.2, 0.5), a, a + A.rnd(0.12, 0.7)); }
        for (let i = 0; i < 16; i++) { const x = A.rnd(-34, 34), z = A.rnd(-19, 19), a = A.rnd(0, TAU), l = A.rnd(4, 11); A.tracks([[x, z], [x + Math.cos(a) * l, z + Math.sin(a) * l], [x + Math.cos(a + 0.5) * l * 1.9, z + Math.sin(a + 0.5) * l * 1.9]], 0xc9dae6, 0.34); }
        A.specks(900, 0.06, 0.16, [0xc9dae6], 0.6, undefined, [-X, -Z, X, Z]);
        A.g.strokeStyle = A.css(0xc3d2de, 0.4); A.g.lineCap = 'butt'; for (const w of [1.9, 1.1, 0.5]) { A.g.lineWidth = w * 2; A.g.beginPath(); round(A.g, 0); A.g.stroke(); }
      });
    },
    build() {
      boards(); goal(-1); goal(1); stands(); board(-42.6, 0); board(42.6, Math.PI);
      // Light: four masts, and lamps where you come in.
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        const x = sx * 55, z = sz * 36, P = piece(x, z, Math.atan2(-x, -z)); mast(x, z, 17, STEEL, { w: 1.5 });
        P.slab(0, 0.6, 5.4, 3, 0.4, 0x3a434c, 18.2, 0, 0.34); for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) P.slab(-1.95 + i * 1.3, 0.86 - (j ? 0.24 : -0.24), 1, 1, 0.12, glow(0xfff6dc), 17.6 + j * 1.3, 0, 0.34).castShadow = false;
        lamp(sx * 45.6, sz * 24.6, { h: 3.6 });
      }
      // Outside: where it is run from, who came, and the woods.
      resurfacer(47.6, 31.4, -2.35); cabin(-49, 32.2, 0.72, 0xb8442f); cabin(-52, -31.8, -0.7, 0x2f6f9f); cabin(51.6, -32.6, 0.7, 0x4f7f5a); sign(piece(-47.5, 30.2, Math.PI + 0.72), 'TICKETS', 0, 0.1, 3.2, { size: 0.6, color: 0x24507a });
      truck(-61, 41.4, 0.68, 0xd9d4c6, 'box', 0x2f7fb8); van(60.4, 44.4, 0.6, 0xd98a2a, WHITE); van(-60.6, -45.4, 0.1, 0x3f7fa8, WHITE); car(57, -44.6, 0.06, 0xc23a3a); car(63.6, -43.6, 0.2, 0x4f7f5a); car(-54.6, -44.6, -0.05, 0xe0b04a);
      stall(-58, 27.4, 1.1, 0xc23a3a, WHITE); stall(58.6, -26.6, -1.9, 0x24507a, WHITE); campfire(-58.6, 34.8, 1); bench(-61.2, 35.6, 1.4); bench(-58, 38, 0.1);
      for (const [x, z, k] of [[-66, -36, 1.3], [-63, -24, 1.1], [-67, -12, 1.5], [-64.4, 2, 1.2], [-67.6, 14, 1.4], [-66, 24, 1], [66, -34, 1.2], [63.6, -16, 1.4], [67, -5, 1.1], [64.8, 8, 1.5], [67.4, 20, 1.2], [64.2, 31, 1.3], [-30, -48, 1.1], [-14, -48.8, 0.9], [18, -48.6, 1.2], [34, -48, 1], [-26, 48.4, 1.1], [28, 48.6, 1.2], [8, 49, 0.9]]) { pine(x, z, k, 1); snowed(x + 0.6, z + 0.5, 1.3 * k, 0.3); }
      for (const [x, z, r] of [[-46, 21, 1.5], [45.6, 20.4, 1.7], [-46.6, -20.6, 1.6], [46, -21, 1.4], [-20, -46.8, 1.8], [24, 45.4, 1.6], [-40, 45.8, 2.1], [41, -45.6, 1.9], [60, 1, 1.6], [-60.6, -5, 1.8]]) snowed(x, z, r);
      for (const [a, b] of [[[-55, 9.6, -36], [-46, 8, -34]], [[-45.6, 4.4, 24.6], [-55, 12, 36]], [[45.6, 4.4, -24.6], [55, 12, -36]], [[45.6, 4.4, 24.6], [55, 12, 36]], [[-45.6, 4.4, -24.6], [-55, 12, -36]]]) garland(a, b, [0xffd98a, 0xff8a5a, 0x8ad0ff], { sag: 1.4, step: 1.1, lit: true, size: 0.26 });
      // Woods and mountains.
      const cone = (r, y, tall) => (s => ({ y: y * s, sx: r * s, sy: tall * s, sz: r * s }));
      scatter(190, 5, [
        { geo: drumGeo(0, 7), mat: std(0x5f7f80), shadow: false, at: cone(1.9, 2.4, 3) }, { geo: drumGeo(0, 7), mat: std(0x88a5a8), at: cone(1.5, 3.9, 2.6) }, { geo: drumGeo(0, 7), mat: std(0xd3e3ea), at: cone(1.02, 5.2, 2.2) },
        { geo: drumGeo(1, 5), mat: std(0x4a3a2e), at: s => ({ y: 0.6 * s, sx: 0.26 * s, sy: 1.6 * s, sz: 0.26 * s }) },
      ], 118);
      peaks({ n: 15, far: [170, 250], high: [46, 96], wide: [58, 96], color: 0x7d93a6, tip: 0xf2f7fa });
    },
    zones: { 2: sidesAt({ at: [[-21, 0, 0, 0], [21, 0, 0, 0]], flags: [], points: [] }) },
  });
}
