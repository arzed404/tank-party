'use strict';
// Gold Rush: coins lie all over the arena, and whoever is destroyed spills every one they
// had. Most coins when the time is up wins. What somebody has on them is their `caps`.

const GOLD = {
  lies: n => 10 + n * 2,                   // how many coins lie about, for so many tanks
  every: n => 6.4 / Math.sqrt(n),          // seconds from one handful to the next
  big: 18, worth: 5,                       // and from one big one to the next, which is worth five
  grab: 2.3,                               // from how far they are picked up
  toss: [2.5, 7.5], air: 0.6,              // how far they fly out of a wreck, and for how long
  pieces: 12, most: 80,
};

{
  let coins = [], ids = 1, dropT = 0, bigT = 0, lead = null, led = null, ledAt = 0;
  const piece = (x, z, v, from) => ({ id: ids++, x, z, y: groundHeight(x, z), v, from: from || null, t: 0 });
  const free = (x, z, d = 3) => !coins.some(c => Math.hypot(c.x - x, c.z - z) < d);

  // ---------------- The game ----------------
  // Three to five in a row, on open ground.
  function handful() {
    for (let tries = 0; tries < 12; tries++) {
      const s = NAV.drops[(Math.random() * NAV.drops.length) | 0], a = rand(0, TAU), n = 3 + ((Math.random() * 3) | 0), row = [];
      if (!s || liveTanks().some(t => t.alive && Math.hypot(t.x - s.x, t.z - s.z) < 7)) continue;
      for (let i = 0; i < n; i++) {
        const x = s.x + Math.sin(a) * i * 2.6, z = s.z + Math.cos(a) * i * 2.6, y = groundHeight(x, z);
        if (edgeDist(x, z) > -2 || Math.abs(y - s.y) > 0.4 || !free(x, z) || (i && !navClear(s.x, s.z, s.y, x, z))) break;
        row.push([x, z]);
      }
      if (row.length < 3) continue;
      for (const [x, z] of row) coins.push(piece(x, z, 1));
      return;
    }
  }
  // The big one lands where nobody is any nearer to it than they have to be.
  function bigOne() {
    let best = null, far = -1;
    for (let i = 0; i < 14; i++) {
      const s = NAV.drops[(Math.random() * NAV.drops.length) | 0]; if (!s || !free(s.x, s.z, 4)) continue;
      const d = Math.min(40, ...liveTanks().filter(t => t.alive).map(t => Math.hypot(t.x - s.x, t.z - s.z)));
      if (d > far) { far = d; best = s; }
    }
    if (!best) return;
    coins.push(piece(best.x, best.z, GOLD.worth));
    tellPages({ k: 'big', x: r1(best.x), z: r1(best.z) });
  }
  // Out of a wreck, in all directions, to where they can be got at. With a lot of them some are fives.
  function spill(t) {
    let n = t.caps; t.caps = 0;
    const had = n;
    const row = [];
    while (n > 0) { const v = n > GOLD.pieces - row.length && n >= GOLD.worth ? GOLD.worth : 1; row.push(v); n -= v; }
    while (row.length > GOLD.pieces * 2) row[0] += row.pop();
    for (const v of row) {
      let x = t.x, z = t.z;
      for (let i = 0; i < 14; i++) {
        const a = rand(0, TAU), d = rand(...GOLD.toss), u = t.x + Math.sin(a) * d, w = t.z + Math.cos(a) * d;
        if (edgeDist(u, w) < -1.5 && NAV.home[navCell(w) * NAV.n + navCell(u)] && navClear(t.x, t.z, t.y, u, w) && free(u, w, 1.1)) { x = u; z = w; break; }
      }
      coins.push(piece(x, z, v, [t.x, t.z]));
    }
    t.spilt = had;
    if (row.length) tellPages({ k: 'spill', i: players.indexOf(t), v: had, x: r1(t.x), z: r1(t.z), n: row.length });
  }
  function take(p, c) {
    coins.splice(coins.indexOf(c), 1);
    p.caps += c.v;
    tellPages({ k: 'coin', i: players.indexOf(p), v: c.v, x: r1(c.x), z: r1(c.z) });
    if (p.ai) p.ai.goalT = 0;
  }

  RULES.gold = {
    decider: { name: 'Sudden gold', say: 'The next coin decides it', time: 60 },
    start() { coins = []; dropT = 0; bigT = 9; for (let i = 0; i < 40 && coins.length < GOLD.lies(liveTanks().length); i++) handful(); },
    step(dt) {
      if (phase !== 'play') { for (const c of coins) c.t += dt; return; }
      dropT -= dt; bigT -= dt;
      if (dropT <= 0) { dropT = GOLD.every(liveTanks().length); if (coins.length < Math.min(GOLD.most, GOLD.lies(liveTanks().length))) handful(); }
      if (bigT <= 0) { bigT = GOLD.big; if (!coins.some(c => c.v >= GOLD.worth && !c.from)) bigOne(); }
      const live = liveTanks().filter(t => t.alive);
      for (const c of coins.slice()) {
        c.t += dt;
        if (c.from && c.t < GOLD.air) continue;
        let who = null, least = GOLD.grab;
        for (const t of live) { const d = Math.hypot(t.x - c.x, t.z - c.z); if (d < least && Math.abs(t.y - c.y) < 2.2) { least = d; who = t; } }
        if (who) take(who, c);
      }
    },
    died: t => spill(t),
    left: t => spill(t),                       // nobody takes it home with them
    // Whoever has a lot of it is worth a detour.
    prey: t => Math.min(14, t.caps * 0.7),
    // A coin is worth what it is and costs the way there. One that somebody else is nearer to is only half a chance.
    // And whoever is far behind goes after the ones who have it, for a while.
    job(p) {
      const ai = p.ai, live = liveTanks(), t0 = clock, rich = Math.max(0, ...live.filter(t => t !== p && t.alive).map(t => t.caps));
      if (!(Math.abs(ai.huntAt - t0) < 9)) { ai.huntAt = t0 - rand(0, 4); ai.hunt = rich > Math.max(5, p.caps * 1.25) && Math.random() < 0.7; }
      if (ai.hunt) return null;
      const far = coins.map(c => {
        const d = Math.hypot(c.x - p.x, c.z - p.z);
        return [d / Math.sqrt(c.v) + (live.some(t => t !== p && t.alive && Math.hypot(t.x - c.x, t.z - c.z) < d * 0.75) ? 9 : 0), c];
      }).sort((a, b) => a[0] - b[0]).slice(0, 3).map(([, c]) => [driveTo(p, c) / Math.sqrt(c.v), c]).sort((a, b) => a[0] - b[0]);
      if (!far.length || far[0][0] > 200) return null;
      const c = far[0][1];
      return { x: c.x, z: c.z, y: c.y, near: 0.4, over: () => !coins.includes(c) };
    },
    pack: () => coins.map(c => (c.from && c.t < 1.5 ? [c.id, r1(c.x), r1(c.z), c.v, r1(c.from[0]), r1(c.from[1])] : [c.id, r1(c.x), r1(c.z), c.v])),
    unpack(rows) {
      const had = new Map(coins.map(c => [c.id, c]));
      coins = rows.map(([id, x, z, v, fx, fz]) => had.get(id) || { id, x, z, y: groundHeight(x, z), v, from: fx == null ? null : [fx, fz], t: 0, new: true });
    },
    badge: p => (p.caps ? ['● ' + p.caps, '#ffd34d'] : null),
    // Whoever has just gone ahead is told what comes with it.
    note(p) {
      const q = leader();
      if (q !== led) { led = q; ledAt = clock; }
      return q === p && p.caps > 2 && Math.abs(clock - ledAt) < 4.5 ? { t: 'You have the most. They can all see you', hot: false } : null;
    },
    // Whoever is ahead can be seen by everybody. That is what the crown costs.
    marks(me) {
      const q = leader(), m = coins.filter(c => c.v >= GOLD.worth).slice(-2).map(c => ({ x: c.x, y: c.y + 2.6, z: c.z, c: '#ffd34d', t: `+${c.v}`, ic: 'coin', near: 7 }));
      if (q && q !== me && q.alive && q.caps > 2) m.push({ x: q.x, y: q.y + 3.6, z: q.z, c: '#ffd34d', t: 'LEADER', ic: 'crown', near: 12 });
      return m;
    },
    blips() {
      const q = leader(), all = coins.map(c => ({ x: c.x, z: c.z, c: '#ffd34d', kind: c.v >= GOLD.worth ? 'big' : 'coin' }));
      if (q && q.alive && q.caps > 2) all.push({ x: q.x, z: q.z, c: '#ffd34d', kind: 'crown' });
      return all;
    },
    heard(ev) {
      soundAt(ev.x, ev.z);
      if (ev.k === 'coin') {
        // One after the other in quick succession goes up the scale.
        if (PHONE && players[ev.i] && players[ev.i].own) Hud.gain(`+${ev.v}`, ev.x, groundHeight(ev.x, ev.z) + 2.4, ev.z);
        const now = performance.now(), r = run[ev.i] || (run[ev.i] = { n: 0, at: 0 });
        r.n = now - r.at < 1400 ? Math.min(r.n + 1, SCALE.length - 1) : 0; r.at = now;
        const f = 988 * Math.pow(2, SCALE[r.n] / 12);
        sfxTone(0.07, f, f, 0.13, 'square'); sfxTone(0.26, f * 1.335, f * 1.335, 0.12, 'square', 0.07);
        if (ev.v >= GOLD.worth) for (const k of [1.5, 2, 2.67]) sfxTone(0.3, f * k, f * k, 0.08, 'triangle', 0.1 + k * 0.07);
        emit(ev.x, groundHeight(ev.x, ev.z) + 1, ev.z, { count: ev.v >= GOLD.worth ? 18 : 6, color: [0xffd34d, 0xfff3b0, 0xffb020], size: 0.17, grow: 0.4, life: 0.5, speed: 3.6, up: 3.4, gravity: 6 });
      } else if (ev.k === 'spill') {
        if (PHONE && players[ev.i] && players[ev.i].own) UI.toast(`${ev.v} coin${ev.v === 1 ? '' : 's'} lost`, 'They lie where you fell', '#ffd34d', 2.6);
        for (let i = 0; i < Math.min(9, ev.n + 1); i++) sfxTone(0.09, 1500 + rand(0, 1500), 1900 + rand(0, 900), 0.08, 'square', i * 0.045 + rand(0, 0.03));
      } else if (ev.k === 'big') {
        for (const [i, f] of [784, 988, 1175, 1568].entries()) sfxTone(0.22, f, f, 0.07, 'triangle', i * 0.08);
        feedText('A big coin has dropped', '#ffd34d');
      }
      soundAt();
    },
    ...looks(),
    get coins() { return coins; },
  };
  const run = {}, SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];

  // ---------------- What it looks like ----------------
  let pile = null, beams = [], crown = null, geo = null;
  // A coin standing up, with a thick rim and a star on either side, over the spot where it lies.
  function coinGeo() {
    const pos = [], nor = [], col = [], c = new THREE.Color();
    const put = (g, hex) => { g = g.index ? g.toNonIndexed() : g; c.setHex(hex); const p = g.attributes.position, n = g.attributes.normal; for (let i = 0; i < p.count; i++) { pos.push(p.getX(i), p.getY(i), p.getZ(i)); nor.push(n.getX(i), n.getY(i), n.getZ(i)); col.push(c.r, c.g, c.b); } };
    put(new THREE.CylinderGeometry(0.56, 0.56, 0.17, 18).rotateX(Math.PI / 2).translate(0, 0.95, 0), 0xffb71c);
    put(new THREE.CylinderGeometry(0.44, 0.44, 0.2, 18).rotateX(Math.PI / 2).translate(0, 0.95, 0), 0xffd84a);
    const star = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5, r = i % 2 ? 0.13 : 0.31; star[i ? 'lineTo' : 'moveTo'](Math.sin(a) * r, Math.cos(a) * r); }
    put(new THREE.ExtrudeGeometry(star, { depth: 0.25, bevelEnabled: false }).translate(0, 0.95, -0.125), 0xfff0a0);
    put(new THREE.CylinderGeometry(0.42, 0.42, 0.02, 14).translate(0, 0.03, 0), 0x6b5320);
    const g = new THREE.BufferGeometry();
    for (const [k, a] of [['position', pos], ['normal', nor], ['color', col]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, 3));
    return g;
  }
  function crownMesh() {
    const gold = new THREE.MeshStandardMaterial({ color: 0xffc72e, roughness: 0.35, metalness: 0.2, emissive: 0xff9a00, emissiveIntensity: 0.28 }), g = new THREE.Group();
    const add = (geo, x, y, z, m = gold) => { const q = new THREE.Mesh(geo, m); q.position.set(x, y, z); g.add(q); return q; };
    add(new THREE.CylinderGeometry(0.62, 0.55, 0.34, 10, 1, true), 0, 0, 0).material.side = THREE.DoubleSide;
    add(new THREE.CylinderGeometry(0.67, 0.67, 0.1, 10), 0, -0.16, 0);
    const ruby = new THREE.MeshStandardMaterial({ color: 0xe0304a, roughness: 0.3, emissive: 0xc01030, emissiveIntensity: 0.5 });
    for (let i = 0; i < 5; i++) { const a = i * TAU / 5; add(new THREE.ConeGeometry(0.19, 0.46, 4), Math.sin(a) * 0.55, 0.36, Math.cos(a) * 0.55); add(new THREE.SphereGeometry(0.09, 6, 5), Math.sin(a) * 0.55, 0.62, Math.cos(a) * 0.55, ruby); }
    return g;
  }
  const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
  function looks() {
    return {
      build() {
        coins = []; lead = null;
        if (!geo) geo = { coin: coinGeo(), mat: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.35, metalness: 0.1, emissive: 0xff9500, emissiveIntensity: 0.22 }), beam: new THREE.CylinderGeometry(0.5, 1.1, 15, 12, 1, true).translate(0, 7.5, 0) };
        pile = new THREE.InstancedMesh(geo.coin, geo.mat, 160); pile.count = 0; pile.frustumCulled = false; pile.castShadow = !PHONE; pile.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(pile);
        beams = [0, 1, 2].map(() => { const m = new THREE.Mesh(geo.beam, new THREE.MeshBasicMaterial({ color: 0xffd34d, transparent: true, opacity: 0.2, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending })); m.visible = false; scene.add(m); return m; });
        crown = crownMesh(); crown.visible = false; scene.add(crown);
      },
      clear() {
        if (!pile) return;
        scene.remove(pile, crown, ...beams); pile.dispose(); for (const b of beams) b.material.dispose();
        crown.traverse(o => { if (o.geometry) { o.geometry.dispose(); o.material.dispose(); } });
        pile = crown = null; beams = []; coins = [];
      },
      draw(dt) {
        if (!pile) return;
        const t = performance.now() / 1000, big = NEAR ? 1 : 1.35;
        let n = 0, b = 0;
        for (const c of coins) {
          if (n >= 160) break;
          if (ROLE !== 'host') c.t += dt;
          const fly = c.from ? c01(c.t / GOLD.air) : 1, s = big * (c.v >= GOLD.worth ? 1.75 : 1) * (c.from ? 0.5 + 0.5 * fly : Math.min(1, 0.2 + c.t * 4));
          _p.set(c.from ? lerp(c.from[0], c.x, fly) : c.x, c.y + (c.from ? 12 * fly * (1 - fly) : 0), c.from ? lerp(c.from[1], c.z, fly) : c.z);
          _q.setFromAxisAngle(UP, t * 2.4 + c.id * 0.7);
          pile.setMatrixAt(n++, _m.compose(_p, _q, _s.setScalar(s)));
          if (c.v >= GOLD.worth && !c.from && b < beams.length) { const m = beams[b++]; m.visible = true; m.position.set(c.x, c.y, c.z); m.material.opacity = 0.17 + Math.sin(t * 4) * 0.06; }
        }
        pile.count = n; pile.instanceMatrix.needsUpdate = true;
        for (; b < beams.length; b++) beams[b].visible = false;
        const q = leader();
        crown.visible = !!q && q.alive && q.group.visible && phase !== 'lobby' && phase !== 'ready' && !(NEAR && inGlass(q));
        if (crown.visible) { const g = q.group.position; crown.position.set(g.x, g.y + (NEAR ? 2.5 : 2.7) + Math.sin(t * 2.6) * 0.1, g.z); crown.rotation.y = t * 0.8; crown.scale.setScalar(NEAR ? 0.85 : 1.35); }
        if (q !== lead) {
          if (q && phase === 'play' && q.caps > 4) feedText(`${q.name} is in the lead`, '#ffd34d');
          if (q) lead = q;
        }
      },
    };
  }
}
