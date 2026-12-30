'use strict';
// This player's own tank, on a phone in somebody else's game. What the game says
// about it is always a moment old, and a tank that answers a moment late is no
// fun to drive. So this phone works out for itself where it is going, by the same
// rules as the phone or screen that runs the game, and is quietly put right by
// what that one says. A shot is seen and heard the instant the trigger is pulled
// as well. Everything that counts is still decided over there.

const Own = (() => {
  const GAIN = 0.16, LOST = 2.6;               // how much of the difference is made up every time we hear, and when to give up and jump
  let g = null, said = null, idx = -1;         // the tank as worked out here; the last word on it; and its place on the list
  const trail = [];                            // where it has been: what we hear now is about back then
  let loadedAt = 0, shotAt = -9, rapid = 0, pulled = false;
  const now = () => performance.now() / 1000;
  const lag = () => Math.min(0.6, View.ping() / 1000) + 0.02;         // from a thumb moving to hearing what came of it

  // A picture of the match has come in. `m.k` is everybody, as sent.
  function hear(m) {
    idx = players.findIndex(p => p.own);
    said = idx < 0 ? null : m.k[idx] || null;
    if (!said || !(said[6] & 1)) return;
    const t = now(), cool = said[9] || 0;
    // Loaded or not is the game's to say, once it has had time to hear about our last shot.
    if (t - shotAt > lag() + 0.15) { loadedAt = cool > 0 ? t + cool - lag() : Math.min(loadedAt, t); rapid = said[6] >> 13 & 3; }
    if (!g) return;
    let past = trail[0];
    for (let i = trail.length - 1; i >= 0; i--) if (trail[i].t <= t - lag()) { past = trail[i]; break; }
    if (!past) return;
    const dx = said[0] - past.x, dz = said[2] - past.z, off = Math.hypot(dx, dz);
    if (off > LOST || Math.abs(said[1] - past.y) > 2.5) { start(); return; }
    const k = off > 1 ? GAIN * 1.6 : GAIN, dh = wrap(said[3] - past.h) * GAIN;
    g.x += dx * k; g.z += dz * k; g.h = wrap(g.h + dh);
    for (const q of trail) { q.x += dx * k; q.z += dz * k; q.h = wrap(q.h + dh); }
  }
  // From where the game says it is.
  function start() {
    g = { x: said[0], y: said[1], z: said[2], h: said[3], tr: said[4], vx: 0, vz: 0, vfall: 0, rev: false, alive: true, skid: 0, slowT: 0, leapT: 0 };
    trail.length = 0; owed.x = owed.z = 0;
  }
  // Something has thrown us. Over there that was a moment ago, so we have come some way since
  // then: that is made up for within a few frames, and from here on we fly like it does.
  const owed = { x: 0, z: 0 };
  function shoved({ v: [vx, vz], k: skid }) {
    if (!g) return;
    const late = lag(), from = now() - late, k = gripOf({ ...g, skid }), far = t => (1 - Math.exp(-k * Math.max(0, t))) / k;
    for (const q of trail) { const s = far(q.t - from); q.x += vx * s; q.z += vz * s; }
    owed.x += vx * far(late); owed.z += vz * far(late);
    g.vx += vx * Math.exp(-k * late); g.vz += vz * Math.exp(-k * late);
    g.skid = Math.max(g.skid, skid - late);
  }

  // Once a frame, after everybody has been put where they were last seen.
  function step(p, dt) {
    for (const k in p.cd) p.cd[k] = Math.max(0, p.cd[k] - dt);
    fly(dt);
    if (!p.alive || !said || !(said[6] & 1)) { g = null; p.queuedShot = null; return; }
    if (!g) { start(); loadedAt = now() + said[9]; Thumbs.face(g.h); Thumbs.say(true); }
    const go = phase === 'play' || phase === 'lobby', aims = Thumbs.aiming();
    p.scope = aims ? p : null;
    const w = weaponOf(p);
    g.weapon = p.weapon; g.boostT = p.boostT; g.carrying = p.carrying; g.scope = p.scope;
    g.undead = p.undead; g.bomb = p.bomb; g.slowT = p.slowT;
    wearOff(g, dt);
    const c = go ? Thumbs.drive(g) : { move: 0, turn: 0 };
    swing(g, c.turn, dt); roll(g, c.move, dt, c.way);
    if (owed.x || owed.z) { const k = 1 - Math.exp(-14 * dt); g.x += owed.x * k; g.z += owed.z * k; owed.x *= 1 - k; owed.z *= 1 - k; }
    offWalls(g); jostle(p);
    trail.push({ t: now(), x: g.x + owed.x, y: g.y, z: g.z + owed.z, h: g.h, vx: g.vx, vz: g.vz });
    if (rule().nudge) rule().nudge(g, trail, lag(), dt);
    while (trail.length > 2 && trail[1].t < now() - 1.2) trail.shift();

    Object.assign(p, { x: g.x, y: g.y, z: g.z, h: g.h, vx: g.vx, vz: g.vz, leapT: g.leapT });
    p.cool = Math.max(0, loadedAt - now()); p.rapid = rapid;
    const by = aims && heldGun(p, Eye.yaw, Eye.pitch);
    p.elev = by ? by.pitch : 0;
    p.tr = wrap((by ? by.yaw : w.flat ? assistAngle(p, Eye.yaw) : Eye.yaw) - p.h);
    if (go) pull(p, w, Thumbs.gun(p));
    poseTank(p); fumes(p, dt);
  }
  // The trigger, as the game will see it.
  function pull(p, w, gun) {
    if (!w.charge) {
      const press = gun.press || !pulled; pulled = gun.fire;
      if (gun.fire && p.cool <= 0 && (press || now() - shotAt >= w.reload)) shoot(p, w);
      return;
    }
    if (gun.shot) View.sendInput(JSON.stringify({ t: 'lob', a: Math.round(gun.shot.ang * 1000), d: Math.round(gun.shot.dist * 10) }));
    if (gun.lob) p.queuedShot = null;
    if (gun.shot) p.queuedShot = lobSpot(p, gun.shot);
    if (p.queuedShot && p.cool <= 0) { layGun(p, lobAt(p, p.queuedShot)); p.queuedShot = null; shoot(p, w); }
    if (gun.lob) layGun(p, gun.lob);
    p.charging = p.dragAim = !!gun.lob;
    if (!gun.lob) p.charge = 0;
  }
  // Kept off everybody else, who are drawn a moment behind where they are.
  function jostle(p) {
    for (const q of players) {
      if (q === p || !q.alive || !q.group.visible || Math.abs(q.y - g.y) > 2) continue;
      const dx = g.x - q.x, dz = g.z - q.z, d = Math.hypot(dx, dz), min = CFG.tankR * 2;
      if (d >= min || d < 0.01) continue;
      const nx = dx / d, nz = dz / d, push = (min - d) * 0.5;
      if (canStep(g.x, g.z, g.x + nx * push, g.z + nz * push, g.y)) { g.x += nx * push; g.z += nz * push; }
      const vn = g.vx * nx + g.vz * nz;
      if (vn < 0) { g.vx -= vn * nx; g.vz -= vn * nz; }
    }
  }

  // ---- our own shells ----
  // Each follows the path the gun was laid on, a touch slower than the real one,
  // so that it gets there when word of what it hit does.
  const flying = [];
  transientClears.push(() => { for (const s of flying) scene.remove(s.mesh); flying.length = 0; });
  function shoot(p, w) {
    if (w.leap) {
      g.tr = p.tr; leap(g, w);
      muzzleFx(p.x, p.y + 0.6, p.z, Math.sin(p.h + p.tr), Math.cos(p.h + p.tr), w.key, 1);
      p.cool = w.reload; shotAt = now(); loadedAt = shotAt + p.cool;
      return;
    }
    const hit = predictShot(p), path = Float32Array.from(guidePts), kind = p.next, late = lag();
    const add = (off, tilt, speed) => {
      const mesh = new THREE.Mesh(shellGeo, shellMat); dressShell(mesh, shellSize(w, kind), kind); mesh.visible = false; scene.add(mesh);
      flying.push({ mesh, path, off, tilt, x: p.x, z: p.z, t: 0, last: Math.max(0.03, hit.t) * speed + late, trail: 0, w, kind });
    };
    const n = kind ? 1 : w.pellets;                         // a special shell is a single one, from a shotgun too
    for (let i = 0; i < n; i++) n > 1 ? add((i / (n - 1) - 0.5) * 2 * w.spread + rand(-0.02, 0.02), rand(-0.035, 0.035), rand(0.95, 1.08)) : add(0, 0, 1);
    if (kind) sfxSpecial(kind);
    p.next = null;
    const ang = p.h + p.tr, fx = Math.sin(ang), fz = Math.cos(ang);
    muzzleFx(p.x + fx * CFG.muzzleFwd, p.y + CFG.muzzleY, p.z + fz * CFG.muzzleFwd, fx, fz, w.key, n);
    recoil(g, w, fx, fz);
    if (rapid) sfxQuick(p.rapid = --rapid);
    p.cool = rapid ? 0 : w.reload; p.charge = 0; shotAt = now(); loadedAt = shotAt + p.cool;
  }
  function fly(dt) {
    for (let i = flying.length - 1; i >= 0; i--) {
      const s = flying[i], n = s.path.length / 3;
      s.t += dt;
      if (s.t >= s.last || n < 2) { scene.remove(s.mesh); flying.splice(i, 1); continue; }
      const f = s.t / s.last * (n - 1), a = Math.floor(f) * 3, b = Math.min(n - 1, Math.floor(f) + 1) * 3, u = f % 1;
      const dx = lerp(s.path[a], s.path[b], u) - s.x, dz = lerp(s.path[a + 2], s.path[b + 2], u) - s.z, c = Math.cos(s.off), v = Math.sin(s.off);
      const y = lerp(s.path[a + 1], s.path[b + 1], u) + s.tilt * Math.hypot(dx, dz);
      s.mesh.visible = true; s.mesh.position.set(s.x + dx * c + dz * v, y, s.z + dz * c - dx * v);
      s.trail -= dt;
      if (s.trail <= 0) { s.trail = s.w.trail; const q = s.mesh.position; shellTrail(q.x, q.y, q.z, s.kind); }
    }
  }
  // The same shot, as the game tells everybody: we have had it already.
  const ours = i => i >= 0 && i === idx && now() - shotAt < 4;
  return { hear, step, shoved, fired: ev => ours(ev.i) && now() - shotAt < lag() + 0.9, shows: ours, forget() { g = said = null; trail.length = 0; } };
})();
