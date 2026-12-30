'use strict';
// Knock-Off: everybody on a floor of loose slabs over a lake of lava. Shots do no harm but
// shove, and the more somebody has taken the further they fly. Nobody drives over the edge
// by themselves: it takes a shot, somebody who rams them, or a slab that gives way. And they
// do give way, from the outside in, until there is nothing left to stand on.

const EDGE = {
  first: 13, every: 5.4, warn: 3,          // when the first slabs fall, how often more of them do, and for how long they shake before
  chunk: 4,                                // so many at a time, on two sides
  core: 8, last: 9, pair: 4,               // the ones in the middle are left alone that much longer, and then go two by two
  loss: 0.65, light: 2,                    // how much of its harm a shot takes off their footing, and how much further they fly without any
  ram: 1.2, hold: 0.5,                     // how hard it is to be rammed, and for how long the tracks have no hold after it
  kill: 32,                                // a Kill Shot throws anybody that hard
  credit: 6,                               // whoever pushed them last gets it, if it was not longer ago
};

{
  const { slabs, nx, nz, size, gone, lava } = BRINK, N = slabs.length, X = nx * size / 2, Z = nz * size / 2;
  const when = new Float32Array(N).fill(Infinity);          // when each slab falls, in seconds of the round
  let waves = [];
  const at = (i, j) => (i < 0 || j < 0 || i >= nx || j >= nz ? -1 : BRINK.at[j * nx + i]);
  const beside = slabs.map(s => [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([a, b]) => at(s.i + a, s.j + b)).filter(k => k >= 0));
  // How far out a slab lies: nothing in the middle, one at the rim.
  const outer = slabs.map(s => Math.max(Math.abs(s.x) / X, Math.abs(s.z) / Z, (Math.abs(s.x) / X + Math.abs(s.z) / Z) * 0.68));
  const slabUnder = p => BRINK.slabAt(p.x, p.z);

  // Every page works out the same order from the seed of the round, so nobody has to be told.
  function plan(seed) {
    let n = 0; const dice = () => hash3(seed % 9973, ++n, 3);
    const up = new Set(slabs.keys());
    // Would the rest still hang together without it?
    const spare = k => {
      up.delete(k);
      const from = up.values().next().value, seen = new Set([from]), todo = [from];
      while (todo.length) for (const q of beside[todo.pop()]) if (up.has(q) && !seen.has(q)) { seen.add(q); todo.push(q); }
      const ok = seen.size === up.size;
      up.add(k);
      return ok;
    };
    const best = (ok, worth) => { let pick = -1, top = -1e9; for (const k of up) if (ok(k)) { const v = worth(k); if (v > top) { top = v; pick = k; } } return pick; };
    when.fill(Infinity); waves = [];
    let t = EDGE.first;
    while (up.size > EDGE.core) {
      const side = dice() * TAU;
      for (const turn of [0, Math.PI]) {
        const chunk = [], no = new Set(), rim = k => !no.has(k) && beside[k].filter(q => up.has(q)).length < 4;
        let k = best(rim, q => outer[q] + 0.2 * Math.cos(Math.atan2(slabs[q].x, slabs[q].z) - side - turn) + dice() * 0.1);
        while (k >= 0 && chunk.length < EDGE.chunk && up.size > EDGE.core) {
          if (spare(k)) { up.delete(k); when[k] = t + chunk.length * 0.17 + dice() * 0.1; chunk.push(k); } else no.add(k);
          k = best(q => rim(q) && chunk.some(c => Math.abs(slabs[c].i - slabs[q].i) < 2 && Math.abs(slabs[c].j - slabs[q].j) < 2), q => outer[q] + dice() * 0.12);
        }
      }
      waves.push(t); t += EDGE.every;
    }
    t += EDGE.last - EDGE.every;
    const rest = [...up].sort((a, b) => outer[b] - outer[a] || a - b);
    for (let i = 0; i < rest.length; i += 2) { waves.push(t); for (const k of rest.slice(i, i + 2)) when[k] = t; t += EDGE.pair; }
  }

  // ---------------- The game ----------------
  const running = () => phase === 'play' || phase === 'outro';
  // How long the floor holds at a spot. Less than nothing: there is none.
  const holds = (x, z) => { const k = BRINK.slabAt(x, z); return k < 0 || gone[k] ? -1 : when[k] - clock; };
  // And everywhere within `r` of it.
  const holdsRound = (x, z, r) => { let least = holds(x, z); for (let i = 0; i < 8 && least >= 0; i++) least = Math.min(least, holds(x + Math.sin(i * TAU / 8) * r, z + Math.cos(i * TAU / 8) * r)); return least; };
  // What has fallen in by now. `loud` for a page that has been watching.
  function crumble() {
    openEdge = running();
    if (!openEdge) return;
    for (let k = 0; k < N; k++) {
      if (gone[k] || clock < when[k]) continue;
      gone[k] = 1;
      const s = slabs[k];
      for (const q of scorches) if (BRINK.slabAt(q.m.position.x, q.m.position.z) === k) q.life = 0;
      if (clock - when[k] > 0.6) continue;
      emit(s.x, -0.3, s.z, { count: 9, color: [0x8d8078, 0x5b504c, 0xff8a3a], size: 0.4, grow: 1.8, life: 0.8, speed: 4.5, up: 1.5, gravity: 9, floor: -30 });
      soundAt(s.x, s.z); sfxNoise(0.35, 900, 120, 0.34); sfxTone(0.3, 120, 46, 0.3, 'triangle'); soundAt();
      shake(0.12, s.x, s.z);
    }
  }
  const heft = t => 1 + EDGE.light * (1 - c01(t.hp));
  function out(t) {
    const by = t.shovedBy && t.shovedBy !== t && clock - t.shovedT < EDGE.credit ? t.shovedBy : null;
    t.shovedBy = null;
    tellPages({ k: 'in', i: players.indexOf(t), x: r1(t.x), z: r1(t.z), h: t.y < lava + 2 ? 1 : 0 });
    killTank(t, by);
  }

  RULES.edge = {
    brief: 'Shove them in. Mind the edge', deed: ['knocked off', 'fell in'],
    starts(n, taken) {
      const all = n + taken.length, turn = Math.random() * TAU, r = 9.5 + all * 1.05, ring = [];
      for (let i = 0; i < 24; i++) { const a = turn + i * TAU / 24; ring.push({ x: Math.sin(a) * r * 1.18, z: Math.cos(a) * r * 0.86 }); }
      if (!taken.length) return Array.from({ length: n }, (_, i) => ring[Math.round(i * 24 / n) % 24]).map(s => ({ ...s, h: Math.atan2(-s.x, -s.z) }));
      const set = taken.map(q => ({ x: q.x, z: q.z })), add = [];
      for (let i = 0; i < n; i++) { const far = s => Math.min(...set.map(q => Math.hypot(q.x - s.x, q.z - s.z))), s = ring.reduce((a, b) => (far(b) > far(a) ? b : a)); set.push(s); add.push({ ...s, h: Math.atan2(-s.x, -s.z) }); }
      return add;
    },
    start() { for (const t of tanksInRound) { t.shovedBy = null; t.shovedT = -9; t.over = false; } },
    step() {
      crumble();
      for (const t of liveTanks()) {
        if (t.y > -0.4) { t.over = false; continue; }
        t.skid = Math.max(t.skid || 0, 0.25);                                   // nothing under the tracks
        if (t.alive && !t.over) { t.over = true; tellPages({ k: 'off', i: players.indexOf(t) }); sendTo(t, { t: 'buzz', ms: [40, 40, 40, 40, 200] }); }
        if (t.y < lava + 1) t.vfall = Math.max(t.vfall, -1.7);                  // it is thick
        if (t.alive && (t.y < lava + 0.7 || t.vfall === 0) && phase === 'play') out(t);
      }
    },
    // Ramming somebody is as good as a shot: the faster of the two has the better of it.
    touch(a, b) {
      if (clock < (a.ramT || 0) || clock < (b.ramT || 0) || a.y < -0.3 || b.y < -0.3) return;
      const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz) || 1, nx = dx / d, nz = dz / d;
      const va = Math.max(0, a.vx * nx + a.vz * nz), vb = Math.max(0, -b.vx * nx - b.vz * nz);
      if (va + vb < 3) return;
      a.ramT = b.ramT = clock + 0.45;
      for (const [t, by, v, s] of [[b, a, va, 1], [a, b, vb, -1]]) {
        if (v < 1.5) continue;
        const k = v * EDGE.ram * heft(t) * (t.shieldT > 0 || t.shieldHold ? 0.35 : 1);
        shove(t, nx * k * s, nz * k * s, EDGE.hold); t.shovedBy = by; t.shovedT = clock;
        sendTo(t, { t: 'buzz', ms: 90 });
      }
      tellPages({ k: 'ram', x: r1((a.x + b.x) / 2), y: r1(Math.max(a.y, b.y)), z: r1((a.z + b.z) / 2), v: r1(va + vb) });
    },
    heft: (t, push) => (push.kill ? EDGE.kill / Math.max(1, push.by) : heft(t)),
    hit(t, owner, dmg) {
      t.hp = Math.max(0.05, t.hp - dmg * EDGE.loss);
      if (owner !== t) { t.shovedBy = owner; t.shovedT = clock; }
    },
    firm: (x, z) => holdsRound(x, z, 2) > 15,
    note(p) {
      if (p.y < -0.3) return null;
      const t = holds(p.x, p.z);
      return t < EDGE.warn ? { t: 'This slab is going', hot: true } : p.hp < 0.4 ? { t: 'You fly far now', hot: false } : null;
    },
    line() {
      const next = waves.find(t => t > clock);
      return next === undefined || !running() ? [] : [{ t: next - clock < EDGE.warn ? 'The floor is going' : 'The floor holds for', c: '#ff8a3a', n: Math.ceil(next - clock) }];
    },
    heard(ev) {
      const p = players[ev.i], own = !!p && p.own && PHONE;
      if (ev.k === 'ram') {
        const v = Math.min(1, ev.v / 12);
        emit(ev.x, ev.y + 1, ev.z, { count: 6 + 10 * v | 0, color: [0xffe9a8, 0xffb347, 0xffffff], size: 0.14, grow: 0.4, life: 0.4, speed: 8, up: 2, gravity: 14 });
        soundAt(ev.x, ev.z); sfxNoise(0.14, 2600, 500, 0.2 + 0.3 * v); sfxTone(0.2, 190, 70, 0.2 + 0.2 * v, 'square'); soundAt(); shake(0.3 * v, ev.x, ev.z);
      } else if (ev.k === 'off') {
        if (!p) return;
        soundAt(own ? undefined : p.x, p.z); sfxTone(0.85, 1050, 190, own ? 0.2 : 0.13, 'triangle'); soundAt();
      } else if (ev.k === 'in') {
        splash(ev.x, ev.z, ev.h ? 1.6 : 0);
        soundAt(own ? undefined : ev.x, ev.z); sfxNoise(1.3, 5200, 700, 0.3); sfxNoise(0.7, 500, 70, 0.5); soundAt();
        shake(0.35, ev.x, ev.z);
      }
    },
    ...looks(),
    ai: play,
    get when() { return when; },
    get waves() { return waves; },
    // For the little map: the slabs that are still there, and which of them are going.
    floor: () => slabs.filter((s, k) => !gone[k]).map(s => [s.x - size / 2, s.z - size / 2, size, holds(s.x, s.z) < EDGE.warn && running()]),
  };

  // ---------------- What it looks like ----------------
  function splash(x, z, k = 1) {
    if (!k) return;
    emit(x, lava + 0.4, z, { count: 14 * k | 0, color: [0xffd45a, 0xff8a2a, 0xe0561c], size: 0.55 * k, grow: 0.5, life: 1.1, speed: 6 * k, up: 9 * k, gravity: 17, floor: lava - 1 });
    emit(x, lava + 0.6, z, { count: 7, color: [0x5a4a48, 0x3a3234, 0x7a5a50], size: 0.9 * k, grow: 2.6, life: 1.7, speed: 2.2, up: 4, opacity: 0.6, floor: lava });
    flash(x, lava + 2.5, z, 1.4 * k);
  }
  // Pieces of a shape with a colour to each, in one geometry.
  function shape() {
    const pos = [], col = [], c = new THREE.Color();
    const face = (hex, ...p) => { c.setHex(hex); for (let i = 2; i < p.length; i++) for (const q of [p[0], p[i - 1], p[i]]) { pos.push(...q); col.push(c.r, c.g, c.b); } };
    // A band between two squares, one above or inside the other.
    const band = (hexes, r0, y0, r1, y1) => { const s = [[-1, -1], [-1, 1], [1, 1], [1, -1]]; s.forEach(([u, v], i) => { const [a, b] = s[(i + 1) % 4]; face([].concat(hexes)[i % [].concat(hexes).length], [u * r0, y0, v * r0], [a * r0, y0, b * r0], [a * r1, y1, b * r1], [u * r1, y1, v * r1]); }); };
    // A line drawn on the top.
    const stroke = (hex, x0, z0, x1, z1, w, y) => { const L = Math.hypot(x1 - x0, z1 - z0) || 1, u = (z1 - z0) / L * w / 2, v = -(x1 - x0) / L * w / 2; face(hex, [x0 + u, y, z0 + v], [x0 - u, y, z0 - v], [x1 - u, y, z1 - v], [x1 + u, y, z1 + v]); };
    const done = () => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals(); return g; };
    return { face, band, stroke, done };
  }
  function slabGeo() {
    const S = shape(), R = 2.47;
    S.face(0x9a8f88, [-0.95, 0, -0.95], [-0.95, 0, 0.95], [0.95, 0, 0.95], [0.95, 0, -0.95]);                  // the panel in the middle of it
    S.band([0x958a83, 0x9b9089, 0x8f847e, 0x988d86], 1.86, 0, 0.95, 0);
    S.band(0x4d4543, 2.0, 0, 1.86, 0); S.band([0xa79b93, 0xaea29a, 0xa3978f, 0xaa9e96], 2.36, 0, 2.0, 0);      // a groove, and the frame
    S.band([0xc3b7ae, 0xb7aba2, 0xccc0b7, 0xb7aba2], R, -0.12, 2.36, 0);                                       // its worn edge
    S.band([0x7d726d, 0x857a74, 0x8d817b, 0x857a74], R, -0.8, R, -0.12); S.band(0x4a4140, 2.34, -0.86, R, -0.8);
    S.band([0x6a5049, 0x73564d, 0x7a5a50, 0x73564d], 2.34, -1.42, 2.34, -0.86);
    S.band([0x8a4a34, 0x94503a, 0x9c563c, 0x94503a], 1.5, -2.35, 2.34, -1.42);                                 // rough below, with the glow of the lava on it
    S.face(0xb8522e, [-1.5, -2.35, -1.5], [1.5, -2.35, -1.5], [1.5, -2.35, 1.5], [-1.5, -2.35, 1.5]);
    return S.done();
  }
  // Signs cut into them. They take their colour from how long the slab still has.
  const SIGNS = [
    s => { for (let i = 0; i < 12; i++) { const a = i * TAU / 12, b = a + TAU / 12; s(Math.sin(a) * 1.15, Math.cos(a) * 1.15, Math.sin(b) * 1.15, Math.cos(b) * 1.15); } s(0, -0.7, 0, 0.7); s(-0.7, 0, 0.7, 0); },
    s => { for (const [a, b, c, d] of [[0, -1.25, 1.15, 0.85], [1.15, 0.85, -1.15, 0.85], [-1.15, 0.85, 0, -1.25], [0, -0.35, 0, 0.5]]) s(a, b, c, d); },
    s => { for (const [a, b, c, d] of [[-1.15, -1.15, 1.15, -1.15], [1.15, -1.15, 1.15, 1.15], [1.15, 1.15, -0.6, 1.15], [-0.6, 1.15, -0.6, -0.4], [-0.6, -0.4, 0.4, -0.4], [0.4, -0.4, 0.4, 0.45]]) s(a, b, c, d); },
    s => { for (const [a, b, c, d] of [[-1.2, 0, 0, -1.2], [0, -1.2, 1.2, 0], [1.2, 0, 0, 1.2], [0, 1.2, -1.2, 0], [-0.45, 0, 0.45, 0]]) s(a, b, c, d); },
  ];
  const signGeo = draw => { const S = shape(); S.band(0xffffff, 1.98, 0.014, 1.88, 0.014); draw((a, b, c, d) => S.stroke(0xffffff, a, b, c, d, 0.17, 0.014)); return S.done(); };

  const kept = {};                           // geometries and materials, once made
  let show = null;
  function looks() {
    const one = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), full = new THREE.Vector3(1, 1, 1), axis = new THREE.Vector3(), c = new THREE.Color(), e = new THREE.Euler();
    const CALM = new THREE.Color(0x574c49), GLOW = new THREE.Color(0xff7a1a), WHITE = new THREE.Color(0xfff0b0);
    const many = (geo, mat, n, shadow) => { const m = new THREE.InstancedMesh(geo, mat, n); m.frustumCulled = false; m.castShadow = m.receiveShadow = shadow; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(m); return m; };
    // The four chains: from where to where, and which slab they hold.
    const chains = BRINK.posts.map(([px, pz]) => {
      const i = px < 0 ? 1 : nx - 2, j = pz < 0 ? 1 : nz - 2, k = at(i, j), s = slabs[k], d = Math.hypot(px, pz), a = [px - px / d * 2.7, BRINK.high - 1.5, pz - pz / d * 2.7], b = [s.x + Math.sign(px) * 2.35, -0.65, s.z + Math.sign(pz) * 2.35];
      const len = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) * 1.02;
      return { k, a, b, len, n: Math.round(len / 1.5), way: Math.atan2(b[0] - a[0], b[2] - a[2]), flat: Math.hypot(b[0] - a[0], b[2] - a[2]) };
    });
    function hang(t) {
      let n = 0;
      for (const h of chains) {
        const age = t - when[h.k], fall = age > 0 ? Math.min(1, age * age * 0.42) : 0, from = Math.atan2(h.b[1] - h.a[1], h.flat), pitch = lerp(from, -1.5, fall);
        for (let i = 0; i < h.n; i++) {
          const u = (i + 0.5) / h.n, d = u * h.len, sag = 2.6 * 4 * u * (1 - u) * (1 - fall), y = h.a[1] + Math.sin(pitch) * d - sag, r = Math.cos(pitch) * d;
          const slope = Math.atan2(Math.sin(pitch) - 2.6 * 4 * (1 - 2 * u) / h.len * (1 - fall), Math.cos(pitch));
          e.set(-slope, h.way, i % 2 ? 0 : Math.PI / 2, 'YXZ'); q.setFromEuler(e);
          one.compose(v.set(h.a[0] + Math.sin(h.way) * r, y, h.a[2] + Math.cos(h.way) * r), q, full); show.chain.setMatrixAt(n++, one);
        }
      }
      show.chain.instanceMatrix.needsUpdate = true;
    }
    return {
      build() {
        plan(match.seed || 1); gone.fill(0);
        if (!kept.slab) {
          kept.slab = slabGeo(); kept.signs = SIGNS.map(signGeo); kept.link = new THREE.TorusGeometry(0.62, 0.2, 5, 9).rotateY(Math.PI / 2).scale(1, 0.72, 1.5);
          kept.stone = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.94, flatShading: true }); kept.sign = new THREE.MeshBasicMaterial({ color: 0xffffff }); kept.iron = new THREE.MeshStandardMaterial({ color: 0x3d3b40, roughness: 0.55, metalness: 0.2, flatShading: true });
        }
        const kinds = SIGNS.map(() => []);
        slabs.forEach((s, k) => kinds[(hash3(s.i, s.j, 4) * SIGNS.length) | 0].push(k));
        show = { stone: many(kept.slab, kept.stone, N, true), signs: kinds.map((list, i) => ({ list, m: many(kept.signs[i], kept.sign, list.length, false) })), chain: many(kept.link, kept.iron, chains.reduce((a, h) => a + h.n, 0), !PHONE), state: new Uint8Array(N).fill(9), wet: new Uint8Array(N), t: 0, ember: 0, bubble: 0, rumble: -1, taut: true };
        // The further out, the darker, so that you can see who is next. And gold in the middle.
        slabs.forEach((s, k) => { const inner = Math.abs(s.x) < 10 && Math.abs(s.z) < 5, l = lerp(1.1, 0.74, outer[k]) * ((s.i + s.j) & 1 ? 0.955 : 1.03) * (0.96 + 0.08 * hash3(s.i, s.j, 8)); show.stone.setColorAt(k, inner ? c.setRGB(l * 1.12, l * 1, l * 0.78) : c.setRGB(l, l, l)); });
        show.signs.forEach(({ list, m }) => list.forEach((k, i) => m.setColorAt(i, CALM)));
        hang(-1);
      },
      clear() {
        if (!show) return;
        for (const m of [show.stone, show.chain, ...show.signs.map(s => s.m)]) { scene.remove(m); m.dispose(); }
        show = null;
      },
      draw(dt) {
        if (!show) return;
        if (ROLE !== 'host') crumble();
        // The time is only told now and then on other pages. In between it runs on here.
        const live = running(), S = show;
        S.t = !live ? 0 : Math.abs(S.t + dt - clock) > 0.35 ? clock : S.t + dt + (clock - S.t - dt) * 0.12;
        const t = S.t, turned = new Set();
        for (let k = 0; k < N; k++) {
          const a = when[k] - t, mode = !live || a > EDGE.warn ? 0 : a > 0 ? 1 : S.wet[k] > 1 ? 3 : 2;
          if (mode === S.state[k] && (mode === 0 || mode === 3)) continue;
          const s = slabs[k], h = i => hash3(k, i, 6) - 0.5, tilt = h(1) * TAU * 2;
          let y = 0, lean = 0, x = s.x, z = s.z;
          if (mode === 1) {
            const f = 1 - a / EDGE.warn, w = 0.03 + 0.07 * f; x += (Math.random() - 0.5) * w; z += (Math.random() - 0.5) * w; y = -0.05 - 0.16 * f * f + (Math.random() - 0.5) * w * 0.6; lean = (Math.random() - 0.5) * 0.012 * (1 + f * 2);
          } else if (mode > 1) {
            y = -0.2 - 9 * a * a; lean = Math.min(1.1, -a * (0.5 + Math.abs(h(2)) * 0.9));
            if (y < lava) {
              if (!S.wet[k]) { S.wet[k] = 1; if (a > -1.6) { splash(s.x, s.z); soundAt(s.x, s.z); sfxNoise(0.8, 3600, 300, 0.2); soundAt(); } }
              y = lava - (-a - Math.sqrt((-lava - 0.2) / 9)) * 1.7; if (y < lava - 3.2) { S.wet[k] = 2; y = -60; }
            }
          }
          if (mode === 0) S.wet[k] = 0;
          q.setFromAxisAngle(axis.set(Math.sin(tilt), 0, Math.cos(tilt)), lean);
          one.compose(v.set(x, y, z), q, full); S.stone.setMatrixAt(k, one); turned.add(k);
          S.state[k] = mode;
        }
        if (turned.size) {
          S.stone.instanceMatrix.needsUpdate = true;
          for (const { list, m } of S.signs) list.forEach((k, i) => {
            if (!turned.has(k)) return;
            S.stone.getMatrixAt(k, one); m.setMatrixAt(i, one);
            const a = when[k] - t, f = live && a < EDGE.warn ? 1 - Math.max(0, a) / EDGE.warn : 0;
            c.copy(CALM); if (f) c.lerp(GLOW, Math.min(1, 0.45 + f)).lerp(WHITE, f * (0.3 + 0.3 * Math.sin(t * (9 + 14 * f))));
            m.setColorAt(i, c); m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true;
          });
        }
        if (S.taut !== !chains.some(h => t > when[h.k]) || chains.some(h => t > when[h.k] && t < when[h.k] + 3)) { hang(t); S.taut = !chains.some(h => t > when[h.k]); }
        // It rumbles before it goes.
        const wave = live ? waves.findIndex(w => t > w - EDGE.warn && t < w) : -1;
        if (wave !== S.rumble) { S.rumble = wave; if (wave >= 0) { sfxNoise(2.4, 160, 60, 0.42); sfxTone(1.6, 52, 40, 0.3, 'triangle'); } }
        // Embers in the hot air, and the lake is never still.
        if ((S.ember -= dt) <= 0) {
          S.ember = 0.07; const a = Math.random() * TAU, r = 14 + Math.random() * 40;
          emit(Math.sin(a) * r * 1.2, lava + 0.5, Math.cos(a) * r, { count: 1, color: [0xffd45a, 0xff8a2a, 0xff5a1a], size: 0.15, grow: 0.5, life: 3.2, speed: 1.2, up: 3.6, gravity: -0.3, floor: lava });
        }
        if ((S.bubble -= dt) <= 0) {
          S.bubble = rand(0.3, 0.9); const a = Math.random() * TAU, x = Math.sin(a) * rand(33, 50), z = Math.cos(a) * rand(28, 38);
          emit(x, lava + 0.2, z, { count: 5, color: [0xffd45a, 0xff9a3a], size: 0.42, grow: 0.7, life: 0.7, speed: 2.4, up: 4.6, gravity: 13, floor: lava - 0.5 });
        }
      },
    };
  }

  // ---------------- CPU tanks ----------------
  const RANGE = { cannon: 13, shotgun: 6, sniper: 19, artillery: 14 };
  function play(p, dt, live) {
    const ai = p.ai, out = { move: 0, turn: 0, fire: false }, w = weaponOf(p), foes = live.filter(t => t !== p && t.alive && t.y > -0.5);
    ai.ease = 1;
    if (p.y < -0.3) return out;
    const rim = t => holdsRound(t.x, t.z, 4.5) < EDGE.warn;                                        // one good push and they are gone
    ai.pickT = (ai.pickT || 0) - dt;
    if (!foes.includes(ai.prey) || ai.pickT <= 0) {
      ai.pickT = rand(1.2, 2.6);
      const worth = t => Math.hypot(t.x - p.x, t.z - p.z) - (rim(t) ? 9 : 0) - (1 - t.hp) * 8 + (t.shieldHold ? 9 : 0) - (t === ai.hurtBy && ai.hurtT > 0 ? 5 : 0) - (t === ai.prey ? 3 : 0);
      ai.prey = foes.sort((a, b) => worth(a) - worth(b))[0] || null;
    }
    ai.slantT = (ai.slantT || 0) - dt;
    if (ai.slantT <= 0) { ai.slantT = rand(0.9, 2.4); ai.slant = rand(-0.9, 0.9); ai.reach = rand(0.8, 1.15); }
    const tg = ai.prey, here = holdsRound(p.x, p.z, 1.6), mid = Math.atan2(-p.x, -p.z);
    let goal = { x: 0, z: 0 }, fast = 1, through = false;
    if (here < 4.2) {
      // Off this one, to the nearest that lasts.
      let least = 1e9;
      slabs.forEach((s, k) => { const d = Math.hypot(s.x - p.x, s.z - p.z) + outer[k] * 5; if (!gone[k] && when[k] - clock > 9 && d < least) { least = d; goal = s; } });
    } else {
      const c = aiCrate(p, live, null, false);
      if (tg) {
        // On the inner side of them, so that they have the lava at their back.
        const a = Math.atan2(-tg.x, -tg.z) + ai.slant, r = (RANGE[w.key] || 12) * ai.reach, d = Math.hypot(tg.x - p.x, tg.z - p.z);
        goal = { x: tg.x + Math.sin(a) * r, z: tg.z + Math.cos(a) * r };
        if (d < 9 && rim(tg) && !rim(p) && Math.cos(Math.atan2(tg.x - p.x, tg.z - p.z) - Math.atan2(tg.x, tg.z)) > 0.4) { goal = tg; through = true; }       // or simply with the hull
      }
      if (c && !through && holds(c.x, c.z) > 5 && Math.hypot(c.x - p.x, c.z - p.z) < 16) goal = c;
    }
    const to = Math.atan2(goal.x - p.x, goal.z - p.z), far = Math.hypot(goal.x - p.x, goal.z - p.z);
    let h = to, top = -1e9;
    for (let i = 0; i < 16; i++) {
      const a = to + i * TAU / 16, spot = d => holds(p.x + Math.sin(a) * d, p.z + Math.cos(a) * d);
      let v = Math.cos(a - to) * (through ? 3 : 1.6) + Math.cos(a - mid) * (rim(p) ? 1.4 : 0.15);
      if (spot(2) < 1) v -= 9; if (spot(3.6) < 1.6) v -= 4; if (spot(6) < 1) v -= through ? 0.4 : 1.6;
      if (v > top) { top = v; h = a; }
    }
    if (far < 2 && here > 4.2) fast = 0.4;
    if (tg) { aiGun(p, tg, w, out, dt, w.key === 'shotgun' ? 11 : 0); if (p.strike && (ai.strikeT = (ai.strikeT || 0) - dt) <= 0) out.call = { x: tg.x + tg.vx * 0.8, z: tg.z + tg.vz * 0.8 }; }
    aiMove(p, out, h, fast, live, dt, through);
    return out;
  }
}
