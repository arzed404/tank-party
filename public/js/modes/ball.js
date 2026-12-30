'use strict';
// Tank Football: two sides, one giant ball and a rink of ice (arenas/rink.js). The ball is
// pushed with the hull and kicked with shells, and nobody is destroyed. The page that runs
// the game moves it. A phone in somebody else's game does the same sums for a ball that is
// close to its own tank, so that a push is felt at once, and is put right by what it hears.

const BALL = {
  r: 1.7, g: 22, mass: 0.32,               // metres, metres a second squared, and what it weighs next to a tank
  floor: 0.55, wall: 0.78, hull: 0.5,      // how much speed is left when it comes off the ice, the boards and a tank
  roll: 0.13, top: 30,                     // how quickly it slows down by itself, and as fast as it ever gets
  lift: 0.42,                              // how much of a kick goes up
  drop: 13, cheer: 2.8,                    // from how high it is dropped in, and how long a goal is celebrated
};

{
  const R = BALL.r, GX = RINK.x, GZ = RINK.goal;
  const fresh = () => ({ x: 0, y: BALL.drop, z: 0, vx: 0, vy: 0, vz: 0 });
  let ball = fresh(), held = true;         // until the match begins it hangs over the middle
  let last = null, lastOf = [null, null], cheer = 0, idle = 0, time = 0;

  // ---------------- How it moves ----------------
  // Off something round: (x, y, z) is the way from the middle of that to the middle of the ball.
  function glance(b, x, y, z, reach, keep) {
    const d = Math.hypot(x, y, z);
    if (d >= reach || d < 1e-4) return;
    x /= d; y /= d; z /= d;
    b.x += x * (reach - d); b.y += y * (reach - d); b.z += z * (reach - d);
    const vn = b.vx * x + b.vy * y + b.vz * z;
    if (vn < 0) { b.vx -= x * vn * (1 + keep); b.vy -= y * vn * (1 + keep); b.vz -= z * vn * (1 + keep); }
  }
  // Kept on the ice, at any height. Where a goal is there are two posts and a bar, and behind
  // them a net that takes the speed out of it.
  function boards(b) {
    const ax = Math.abs(b.x), az = Math.abs(b.z), s = b.x < 0 ? -1 : 1, { high, deep } = RINK;
    if (ax > GX - R && az < GZ + 0.15 && b.y < high + 0.2) {
      for (const v of [-1, 1]) glance(b, b.x - s * GX, 0, b.z - v * (GZ + 0.15), R + 0.24, 0.6);
      glance(b, b.x - s * GX, b.y - high - 0.05, 0, R + 0.24, 0.6);
      if (ax > GX) {
        if (ax > GX + deep - R) { b.x = s * (GX + deep - R); b.vx *= -0.12; b.vz *= 0.6; }
        if (az > GZ - R) { b.z = Math.sign(b.z) * (GZ - R); b.vz *= -0.2; }
        if (b.y > high - R) { b.y = high - R; b.vy = Math.min(0, b.vy); }
      }
      return;
    }
    const e = rinkEdge(b.x, b.z);
    if (e.d >= R) return;
    b.x += e.x * (R - e.d); b.z += e.z * (R - e.d);
    const vn = b.vx * e.x + b.vz * e.z;
    if (vn < 0) { b.vx -= e.x * vn * (1 + BALL.wall); b.vz -= e.z * vn * (1 + BALL.wall); }
  }
  // A moment of it by itself: it falls, bounces, rolls on, and a black hole drags at it.
  function roam(b, dt) {
    if (b.y > R + 0.01 || b.vy > 0.4) b.vy -= BALL.g * dt; else b.vy = 0;
    const k = Math.exp(-BALL.roll * dt), q = holeDrag(b.x, b.z, b.y);
    b.vx = b.vx * k + q.x * 2.4 * dt; b.vz = b.vz * k + q.z * 2.4 * dt;
    const v = Math.hypot(b.vx, b.vz);
    if (v > BALL.top) { b.vx *= BALL.top / v; b.vz *= BALL.top / v; }
    b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
    if (b.y < R) { b.y = R; b.vy = b.vy < -2.5 ? -b.vy * BALL.floor : 0; }
    boards(b);
  }
  // Against a hull: a box as long, as wide and as high as a tank is. A flat front keeps the
  // ball in front of it, which something round would not. Fills in `_n`, the way it is pushed
  // and how far it is in there; false if they do not touch.
  const _n = { x: 0, y: 0, z: 0, in: 0 }, LONG = 1.7, WIDE = 1.42, TALL = 1.75;
  function against(b, t) {
    const dx = b.x - t.x, dz = b.z - t.z;
    if (dx * dx + dz * dz > 18) return false;
    const c = Math.cos(t.h), s = Math.sin(t.h), u = dx * c - dz * s, v = dx * s + dz * c;
    let pu = u - clamp(u, -WIDE, WIDE), pv = v - clamp(v, -LONG, LONG), py = b.y - clamp(b.y, t.y, t.y + TALL), d = Math.hypot(pu, pv, py);
    if (d >= R) return false;
    if (d < 1e-3) { d = Math.hypot(u, v) || 1; pu = u; pv = v; py = 0; _n.in = R; } else _n.in = R - d;
    _n.x = (pu * c + pv * s) / d; _n.z = (pv * c - pu * s) / d; _n.y = py / d;
    return true;
  }
  // They knock each other: how hard, or 0. `still` for a tank that has been where it was already.
  function bump(b, t, still) {
    if (!against(b, t)) return 0;
    const flat = Math.hypot(_n.x, _n.z), mb = 1 / BALL.mass, mt = flat, vn = (b.vx - t.vx) * _n.x + b.vy * _n.y + (b.vz - t.vz) * _n.z;
    b.x += _n.x * _n.in; b.y = Math.max(R, b.y + _n.y * _n.in); b.z += _n.z * _n.in;
    if (vn < 0) {
      const j = -vn * (1 + BALL.hull * c01((-vn - 1) / 6)) / (mb + mt);
      b.vx += _n.x * j * mb; b.vy += _n.y * j * mb; b.vz += _n.z * j * mb;
      if (flat > 0.8 && vn < -5) b.vy += (-vn - 5) * BALL.lift;
      if (!still) { t.vx -= _n.x * j; t.vz -= _n.z * j; }
    }
    // Pressed against the boards it cannot give way, so the tank has to.
    boards(b);
    if (!still && against(b, t) && _n.in > 0.02) {
      const on = t.vx * _n.x + t.vz * _n.z;
      t.x -= _n.x * _n.in; t.z -= _n.z * _n.in;
      if (on > 0) { t.vx -= _n.x * on; t.vz -= _n.z * on; }
    }
    return Math.max(0.01, -vn);
  }
  function run(b, dt, tanks, touched) {
    const n = Math.max(1, Math.ceil(dt * 120));
    for (let i = 0; i < n; i++) {
      roam(b, dt / n);
      for (const t of tanks) { const v = bump(b, t); if (v && touched) touched(t, v); }
    }
  }

  // ---------------- The game ----------------
  const by = p => { last = p; lastOf[p.team] = { p, at: time }; idle = 0; };
  function kickOff() {
    const n = [0, 0];
    for (const p of tanksInRound) { placeAt(p, teamSpawn(p.team, n[p.team]++)); p.tr = 0; p.skid = 0; p.born = (p.born || 0) + 1; p.input.yaw = null; }
    ball = fresh(); held = false; last = null; lastOf = [null, null]; idle = 0;
    tellPages({ k: 'kick' });
  }
  function scored(t) {
    // Whoever touched it last. If that was one of the others, it is still whoever shot it at them.
    const shot = lastOf[t], by = last && last.team === t ? last : shot && time - shot.at < 4 ? shot.p : null, own = !by && last;
    score[t]++;
    if (by) by.caps++;
    cheer = BALL.cheer;
    const tally = `${TEAMS[0].name} ${score[0]} : ${score[1]} ${TEAMS[1].name}`;
    banner(by ? 'GOAL!' : 'OWN GOAL!', `${by ? by.name + ' scores' : own ? own.name + ', of all people' : TEAMS[t].name + ' scores'} · ${tally}`, TEAMS[t].hex, 2.4);
    for (const p of tanksInRound) sendTo(p, { t: 'buzz', ms: p.team === t ? [60, 40, 60, 40, 160] : 220 });
    tellPages({ k: 'goal', t, x: r1(ball.x), z: r1(ball.z) });
    throwFrom(ball.x, ball.z, 15, 17);
    syncPads(true); renderScorebar();
  }

  RULES.ball = {
    decider: { name: 'Golden goal', say: 'The next one wins it', time: 120 },
    busy: () => cheer > 0,
    start() { held = false; ball = fresh(); cheer = 0; idle = 0; time = 0; last = null; lastOf = [null, null]; },
    step(dt) {
      time += dt;
      if (cheer > 0) {
        cheer -= dt;
        // On with it, unless that was the end.
        if (cheer <= 0 && phase === 'play' && standing().top < match.target && !match.extra) kickOff();
        return;
      }
      run(ball, dt, liveTanks().filter(t => t.alive), by);
      if (phase !== 'play') return;
      if (Math.abs(ball.x) > GX + 0.9 && Math.abs(ball.z) < GZ && ball.y < RINK.high) { scored(ball.x > 0 ? 0 : 1); return; }
      // Jammed somewhere nobody gets it out of: a new one.
      idle = Math.hypot(ball.vx, ball.vz) < 0.4 ? idle + dt : 0;
      if (idle > 9 && rinkEdge(ball.x, ball.z).d < 4 || !Number.isFinite(ball.x + ball.y + ball.z)) kickOff();
    },
    stops: (x, y, z) => !held && cheer <= 0 && (x - ball.x) ** 2 + (y - ball.y) ** 2 + (z - ball.z) ** 2 < R * R,
    // Kicked by whatever went off beside it: along the way the shell was going, and away from it.
    blast({ x, y, z, by: force, reach, dir, owner, share = 1 }) {
      if (held || cheer > 0 || !force) return false;
      let dx = ball.x - x, dz = ball.z - z;
      const far = Math.hypot(dx, ball.y - y, dz) - R, d = Math.hypot(dx, dz) || 1;
      if (far > reach) return false;
      dx /= d; dz /= d;
      if (dir && dir.w.flat) { const v = Math.hypot(dir.vx, dir.vz) || 1; dx = dx * 0.45 + dir.vx / v * 0.75; dz = dz * 0.45 + dir.vz / v * 0.75; }
      const v = force * share * (1 - 0.65 * c01(far / reach)) / (Math.hypot(dx, dz) || 1);
      ball.vx += dx * v; ball.vz += dz * v; ball.vy += Math.hypot(dx, dz) * v * BALL.lift;
      if (owner) by(owner);
      return true;
    },
    // For the pages that only watch, twenty times a second.
    live: () => [ball.x, ball.y, ball.z, ball.vx, ball.vy, ball.vz].map(v => Math.round(v * 100) / 100),
    heard(ev) {
      if (ev.k === 'kick') { gone = false; if (ROLE !== 'host') { seen = null; mine = null; if (PHONE) Own.forget(); } return; }
      if (ev.k !== 'goal') return;
      const c = cssHex(TEAMS[ev.t].hex), s = Math.sign(ev.x);
      gone = true; lamp = 2.6; lampAt = s;
      CROWD.joy.value[ev.t ? 'y' : 'x'] = 1;
      blastFx(ev.x, R, ev.z, 2.1);
      for (const [x, z] of [[ev.x, ev.z], [s * GX, -GZ], [s * GX, GZ], [s * 24, -20], [s * 24, 20]]) confetti(x, 3, z, [c, 0xffffff, 0xffd34d], 26);
      soundAt(ev.x, ev.z);
      for (const t of [0, 0.42, 0.84]) for (const f of [233, 294, 349]) sfxTone(t > 0.8 ? 0.9 : 0.4, f, f * 0.99, 0.11, 'sawtooth', t);
      sfxNoise(1.5, 2400, 900, 0.3);
      soundAt();
    },
    ...looks(),
    ai: play,
    get ball() { return ball; }, set ball(b) { ball = b; held = false; },         // (for tests)
    parts: { run, roam, bump, boards },
  };

  // ---------------- What it looks like ----------------
  let grp = null, shade = null, boardsLit = [], lampGlow = null, gone = false, lamp = 0, lampAt = 1, wave = 6, spray = 0, was = null;
  // Twelve dark five-sided patches and twenty bright six-sided ones, a little proud of what is
  // between them. Every patch is a fan of small triangles, bent round the ball.
  function football() {
    const ico = new THREE.IcosahedronGeometry(1, 0).attributes.position, tips = [], pos = [], col = [];
    for (let i = 0; i < 60; i++) { const v = new THREE.Vector3().fromBufferAttribute(ico, i).normalize(); if (!tips.some(t => t.distanceTo(v) < 0.1)) tips.push(v); }
    const put = (v, r, c) => { const p = v.clone().normalize().multiplyScalar(r); pos.push(p.x, p.y, p.z); col.push(c.r, c.g, c.b); };
    const patch = (rim, color) => {
      const c = new THREE.Color(color), mid = rim.reduce((a, v) => a.add(v), new THREE.Vector3()).divideScalar(rim.length), n = rim.length, K = 3;
      const at = (i, k) => mid.clone().lerp(rim[i % n], k / K * 0.93);
      const tri = (a, b, d) => { const turn = b.clone().sub(a).cross(d.clone().sub(a)).dot(a) > 0; for (const v of turn ? [a, b, d] : [a, d, b]) put(v, 1, c); };
      for (let i = 0; i < n; i++) for (let k = 0; k < K; k++) {
        // Between two neighbouring corners, in strips from the middle out.
        const A = at(i, k), B = at(i + 1, k), C = at(i, k + 1), D = at(i + 1, k + 1);
        const row = (P, Q, m) => Array.from({ length: m + 1 }, (_, j) => P.clone().lerp(Q, m ? j / m : 0)), low = row(A, B, k), high = row(C, D, k + 1);
        for (let j = 0; j <= k; j++) { tri(low[j], high[j], high[j + 1]); if (j < k) tri(low[j], high[j + 1], low[j + 1]); }
      }
    };
    const third = (a, b) => a.clone().lerp(b, 1 / 3), next = (a, b) => a.distanceTo(b) < 1.2 && a !== b;
    for (const t of tips) {
      const near = tips.filter(q => next(t, q)), u = near[0].clone().sub(t).cross(t).normalize(), w = t.clone().cross(u);
      patch(near.map(q => third(t, q)).sort((a, b) => Math.atan2(a.dot(u), a.dot(w)) - Math.atan2(b.dot(u), b.dot(w))), 0x1d2a44);
    }
    for (let i = 0; i < 12; i++) for (let j = i + 1; j < 12; j++) for (let k = j + 1; k < 12; k++) {
      const [a, b, c] = [tips[i], tips[j], tips[k]];
      if (next(a, b) && next(b, c) && next(a, c)) patch([third(a, b), third(b, a), third(b, c), third(c, b), third(c, a), third(a, c)], 0xff8420);
    }
    // What shows between the patches.
    const inner = new THREE.IcosahedronGeometry(0.975, 3).attributes.position, seam = new THREE.Color(0x2a1a10);
    for (let i = 0; i < inner.count; i++) { pos.push(inner.getX(i), inner.getY(i), inner.getZ(i)); col.push(seam.r, seam.g, seam.b); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(pos, 3)); g.normalizeNormals();
    return g;
  }
  let skin = null;

  // Lit figures: seven bars each, and which of them make a number.
  const BARS = [[0, 1, 1, 0], [0.5, 0.5, 0, 1], [0.5, -0.5, 0, 1], [0, -1, 1, 0], [-0.5, -0.5, 0, 1], [-0.5, 0.5, 0, 1], [0, 0, 1, 0]], LIT = [63, 6, 91, 79, 102, 109, 125, 7, 127, 111];
  function figures(z, rot, turned) {
    const pos = [], quad = (x, y, w, h) => { for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) pos.push(x + a * w / 2, y + b * h / 2, 0); };
    const digit = (x, y, w, h) => { const t = h * 0.13; for (const [u, v, flat, up] of BARS) quad(x + u * w, y + v * h / 2, flat ? w - t * 0.7 : t, up ? h / 2 - t * 0.7 : t); };
    digit(-8.4, 0, 2.7, 5); digit(8.4, 0, 2.7, 5); digit(-3.3, 0, 1.8, 3.3); digit(0.95, 0, 1.8, 3.3); digit(3.65, 0, 1.8, 3.3);
    quad(-1.2, 0.8, 0.42, 0.42); quad(-1.2, -0.8, 0.42, 0.42);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(pos.map(() => 0.1), 3));
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true }));
    m.position.set(0, 11.75, z); m.rotation.y = rot; m.userData = { turned, said: '' }; scene.add(m);
    return m;
  }
  function light(m) {
    const secs = Math.ceil(Math.max(0, clock)), [l, r] = m.userData.turned ? [1, 0] : [0, 1], late = match.extra && performance.now() % 700 < 350;
    const said = [score[l], score[r], Math.floor(secs / 60) % 10, Math.floor(secs % 60 / 10), secs % 10, late].join();
    if (said === m.userData.said) return;
    m.userData.said = said;
    const c = m.geometry.attributes.color, dim = new THREE.Color(0x1f2a31), amber = new THREE.Color(0xffc23a), team = TEAMS.map(t => new THREE.Color(t.hex).lerp(new THREE.Color(0xffffff), 0.12));
    const nums = [score[l], score[r], Math.floor(secs / 60), Math.floor(secs % 60 / 10), secs % 10], tint = [team[l], team[r], amber, amber, amber];
    for (let q = 0; q < 37; q++) {
      const d = q / 7 | 0, on = d > 4 ? !late : LIT[clamp(Math.round(nums[d]), 0, 99) % 10] >> (q % 7) & 1 && !(late && d > 1), k = on ? tint[d] || amber : dim;
      for (let i = 0; i < 6; i++) c.setXYZ(q * 6 + i, k.r, k.g, k.b);
    }
    c.needsUpdate = true;
  }
  const _axis = new THREE.Vector3(), _spin = new THREE.Quaternion();
  function looks() {
    return {
      build() {
        ball = fresh(); held = true; gone = false; cheer = 0; seen = mine = was = null;
        if (!skin) skin = { geo: football(), mat: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, emissive: 0xff7a18, emissiveIntensity: 0.1 }) };
        grp = new THREE.Mesh(skin.geo, skin.mat); grp.scale.setScalar(R); grp.castShadow = !PHONE; scene.add(grp);
        shade = roundShade();
        boardsLit = [figures(-42.6 + 0.48, 0, false), figures(42.6 - 0.48, Math.PI, true)];
        lampGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowMap, color: 0xff4030, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); lampGlow.scale.setScalar(16); lampGlow.visible = false; scene.add(lampGlow);
      },
      clear() {
        if (!grp) return;
        scene.remove(grp, shade, lampGlow, ...boardsLit); lampGlow.material.dispose();
        for (const m of boardsLit) { m.geometry.dispose(); m.material.dispose(); }
        grp = null; boardsLit = [];
      },
      draw(dt) {
        if (!grp) return;
        if (ROLE !== 'host') ball = shown(dt) || ball;
        grp.visible = shade.visible = !gone;
        const t = performance.now() / 1000, hang = held ? Math.sin(t * 2) * 0.25 : 0;
        grp.position.set(ball.x, ball.y + hang, ball.z);
        const q = was || ball, dx = ball.x - q.x, dz = ball.z - q.z, d = Math.hypot(dx, dz);
        if (held) grp.rotateOnWorldAxis(_axis.set(0, 1, 0), dt * 0.7);
        else if (d > 0.001 && d < 3) grp.quaternion.premultiply(_spin.setFromAxisAngle(_axis.set(dz / d, 0, -dx / d), d / R));
        const up = Math.max(0, ball.y - R), k = 1 / (1 + up * 0.14);
        shade.position.set(ball.x, 0.05, ball.z); shade.scale.setScalar(R * 2.6 / k); if (PHONE) shade.material.opacity = 0.5; shade.visible = !gone && (PHONE || up > 0.3);
        // A knock is heard, and the harder ones throw up ice.
        const jolt = was && d < 3 ? Math.hypot(ball.vx - was.vx, ball.vz - was.vz, up > 0.4 ? 0 : (ball.vy - was.vy) * 0.6) : 0;
        if (jolt > 3.5 && !gone && !held) thud(jolt, rinkEdge(ball.x, ball.z).d < R + 0.5);
        const v = Math.hypot(ball.vx, ball.vz);
        spray -= dt;
        if (v > 11 && up < 0.3 && !gone && spray <= 0) { spray = 0.045; emit(ball.x - ball.vx / v * R * 0.7, 0.2, ball.z - ball.vz / v * R * 0.7, { count: 1, color: [0xffffff, 0xd2e6f2], size: 0.24, grow: 2, life: 0.5, speed: 1.6, up: 1.4, opacity: 0.6 }); }
        was = { ...ball };
        // The house.
        CROWD.time.value = t % 1000;
        for (const e of ['x', 'y']) CROWD.joy.value[e] = Math.max(0, CROWD.joy.value[e] - dt * 0.26);
        wave -= dt;
        if (wave < -7) wave = rand(16, 30);
        CROWD.wave.value = wave < 0 ? Math.PI + wave * TAU / 7 : -9;
        lamp = Math.max(0, lamp - dt);
        lampGlow.visible = lamp > 0; lampGlow.position.set(lampAt * (GX + 6.5), 10.4, 0); lampGlow.material.opacity = Math.abs(Math.sin(lamp * 8));
        for (const m of boardsLit) light(m);
      },
      focus: () => (gone ? [] : [[ball.x, Math.min(ball.y, 6), ball.z, 3.5]]),
      blips: () => [...[-1, 1].map(s => ({ x: s * GX, z: 0, c: TEAMS[s < 0 ? 0 : 1].hex, kind: 'goal', w: GZ })), ...(gone ? [] : [{ x: ball.x, z: ball.z, c: '#ff9a3c', kind: 'ball' }])],
      marks(me) {
        const s = me && me.team === 1 ? -1 : 1;
        return [...(gone ? [] : [{ x: ball.x, y: ball.y + R + 0.9, z: ball.z, c: '#ffa64a', t: 'BALL', ic: 'ball', near: 9 }]), { x: s * GX, y: RINK.high + 1.6, z: 0, c: TEAMS[s < 0 ? 0 : 1].hex, t: 'SCORE HERE', ic: 'goal', near: 0 }];
      },
      aims: () => (gone || held ? [] : [{ x: ball.x, y: ball.y, z: ball.z, r: R }]),
      show(b) { seen = b; },
      hear(b) { told = b; },
      nudge,
    };
  }
  function thud(v, wood) {
    const loud = c01(v / 22);
    soundAt(ball.x, ball.z);
    if (wood) { sfxNoise(0.12, 1300, 180, 0.12 + 0.3 * loud); sfxTone(0.14, 150, 62, 0.12 + 0.28 * loud, 'triangle'); }
    else { sfxTone(0.13, 210 - 60 * loud, 70, 0.14 + 0.34 * loud, 'sine'); sfxNoise(0.05, 2600, 700, 0.08 + 0.14 * loud); }
    soundAt();
    if (v > 7) emit(ball.x, Math.max(0.3, ball.y - R * 0.6), ball.z, { count: Math.min(12, 3 + v * 0.5 | 0), color: [0xffffff, 0xcfe3ee], size: 0.18, grow: 0.8, life: 0.6, speed: 6, up: 3.5, gravity: 14 });
    if (v > 12) shake(0.12, ball.x, ball.z);
  }

  // ---------------- Beside our own tank, on a phone in somebody else's game ----------------
  // `seen` is where it was a moment ago, as smoothly as everybody else is shown; `told` the
  // last word on it, as old as the line is slow. From there we work out where it is by now,
  // with everywhere our own tank has been since, and go on with that. What the two differ by
  // is made up for bit by bit (`gap`), so it never jumps.
  let seen = null, told = null, mine = null;
  const gap = { x: 0, y: 0, z: 0 };
  function nudge(g, trail, lag, dt) {
    if (gone || !told && !mine) { mine = null; return; }
    if (told) {
      const [x, y, z, vx, vy, vz] = told, b = { x, y, z, vx, vy, vz }, from = performance.now() / 1000 - lag;
      told = null;
      if (b.y > BALL.drop - 0.5) { mine = null; return; }
      const way = trail.filter(q => q.t >= from);
      for (let i = 0, t = from; i < way.length; i++) { const d = clamp(way[i].t - t, 0, 0.05); t = way[i].t; roam(b, d / 2); roam(b, d / 2); bump(b, { ...way[i], vx: way[i].vx || 0, vz: way[i].vz || 0 }, true); }
      if (mine) for (const e of ['x', 'y', 'z']) gap[e] = mine[e] + gap[e] - b[e]; else gap.x = gap.y = gap.z = 0;
      if (Math.hypot(gap.x, gap.z) > 7) gap.x = gap.y = gap.z = 0;
      mine = b;
      return;
    }
    run(mine, dt, [g]);
    const k = Math.exp(-9 * dt);
    gap.x *= k; gap.y *= k; gap.z *= k;
  }
  function shown() {
    const s = seen && { x: seen[0], y: seen[1], z: seen[2], vx: seen[3], vy: seen[4], vz: seen[5] }, me = PHONE && players.find(p => p.own);
    if (s) held = s.y > BALL.drop - 0.3 && phase !== 'play';
    if (!mine || !s || !me || !me.alive) return s;
    // Near us it is where our tank says it is, far away where the others are.
    const w = smooth(c01((17 - Math.hypot(mine.x - me.x, mine.z - me.z)) / 8)), out = { ...s };
    if (w > 0) for (const e of ['x', 'y', 'z', 'vx', 'vy', 'vz']) out[e] = lerp(s[e], mine[e] + (gap[e] || 0), w);
    return out;
  }

  // ---------------- CPU tanks ----------------
  // The one who is best placed goes for the ball, the one nearest to their own goal minds it,
  // and the others keep behind the play and shoot. On ice they steer for where they will be.
  function play(p, dt, live) {
    const ai = p.ai, out = { move: 0, turn: 0, fire: false }, w = weaponOf(p), s = p.team ? -1 : 1, reach = gunReach(w);
    const side = live.filter(t => t.alive && t.team === p.team), soon = clamp(Math.hypot(ball.x - p.x, ball.z - p.z) / 11, 0, 0.9);
    const bx = clamp(ball.x + ball.vx * soon, -GX + R, GX - R), bz = clamp(ball.z + ball.vz * soon, -RINK.z + R, RINK.z - R);
    // To the goal from there, a little to the side of the middle that is the shorter way.
    let gx = s * (GX + 2) - bx, gz = clamp(bz * 0.25, -2.5, 2.5) - bz; { const d = Math.hypot(gx, gz) || 1; gx /= d; gz /= d; }
    const cost = t => { const dx = bx - t.x, dz = bz - t.z, d = Math.hypot(dx, dz) || 1; return d + 7 * (1 - (dx * gx + dz * gz) / d); };
    const order = side.slice().sort((a, b) => cost(a) - cost(b)), first = order[0] === p;
    const minder = side.length > 1 ? order.slice(1).sort((a, b) => a.x * s - b.x * s)[0] : null;
    const danger = ball.x * s < -14;
    let tx, tz, fast = 1, push = false;
    if (first || p === minder && ball.x * s < -24 && cost(p) < 20) {
      const dx = bx - p.x, dz = bz - p.z, d = Math.hypot(dx, dz) || 1, on = (dx * gx + dz * gz) / d, off = wrap(Math.atan2(dx, dz) - Math.atan2(gx, gz));
      if (on > 0.86 || on > 0.5 && d < 4.5) {
        // Behind it: straight on, and round the outside a little to bring it onto the goal.
        const a = Math.atan2(dx, dz) + clamp(off * 0.9, -0.55, 0.55);
        tx = p.x + Math.sin(a) * 9; tz = p.z + Math.cos(a) * 9; push = true;
      } else {
        // Round it, without taking it along the wrong way.
        const wide = on < 0.1, back = wide ? 0.6 : R + 3, out = (wide ? R + 3.8 : 0.4) * (Math.sign(dx * gz - dz * gx) || 1);
        tx = bx - gx * back - gz * out; tz = bz - gz * back + gx * out;
      }
    } else if (p === minder) { tx = side.length > 2 ? -s * (GX - 4.6) : lerp(-s * (GX - 4), bx, 0.32); tz = clamp(bz * 0.34, -4.6, 4.6); fast = Math.hypot(tx - p.x, tz - p.z) > 1.2 ? 1 : 0; }
    else { const k = order.indexOf(p) % 2 ? 1 : -1; tx = clamp(bx - s * 11, -GX + 5, GX - 5); tz = clamp(bz + k * 8, -RINK.z + 3, RINK.z - 3); fast = Math.hypot(tx - p.x, tz - p.z) > 2 ? 1 : 0; }
    const crate = !first && aiCrate(p, live, { x: tx, z: tz }, false);
    if (crate) { tx = crate.x; tz = crate.z; fast = 1; }
    if (!push) { const e = rinkEdge(tx, tz); if (e.d < 1.8) { tx += e.x * (1.8 - e.d); tz += e.z * (1.8 - e.d); } }
    const slide = push ? 0.18 : 0.5;
    const h = Math.atan2(tx - p.x - p.vx * slide, tz - p.z - p.vz * slide);

    // The gun: at the ball whenever a shot sends it the right way, else at whoever is closest
    // to it. The right way is what makes up for where it is rolling already.
    const w0 = w.kick * (w.pellets || 1) * 0.8, across = ball.vx * gz - ball.vz * gx, wx = gx * w0 - gz * across, wz = gz * w0 + gx * across;
    const dx = ball.x - p.x, dz = ball.z - p.z, d = Math.hypot(dx, dz) || 1, off = wrap(Math.atan2(wx, wz) - Math.atan2(dx, dz));
    const good = Math.abs(off) < 0.6 || danger && (dx * s / d > 0.25 || Math.abs(off) < 1);
    let foe = null;
    if (!good || d > reach) { let least = 15; for (const t of live) if (t.alive && isEnemy(p, t)) { const q = Math.hypot(t.x - p.x, t.z - p.z); if (q < least) { least = q; foe = t; } } }
    let tg = foe;
    if (good && d < reach * 1.2) {
      // Struck on one side it goes off to the other: that is how they bend it.
      const e = -R * clamp(off * 2.2, -0.78, 0.78);
      tg = ai.eye = Object.assign(ai.eye || {}, { x: ball.x + dz / d * e, y: ball.y - 1, z: ball.z - dx / d * e, vx: ball.vx, vz: ball.vz });
    }
    if (tg) aiGun(p, tg, w, out, dt, tg === foe || w.key !== 'shotgun' ? 0 : 7);
    if (p.strike && (ai.strikeT -= dt) <= 0 && Math.abs(ball.x) < GX - 4) out.call = { x: ball.x + ball.vx * 1.3 - gx * 3, z: ball.z + ball.vz * 1.3 - gz * 3 };
    aiMove(p, out, h, fast, live, dt, push);
    return out;
  }
}
