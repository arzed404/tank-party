'use strict';
// Ticking Bomb: somebody has a bomb on the roof and gets rid of it by running into
// somebody else. Whoever has it when it goes off is out, the last one left wins the round.
// Shots hurt nobody: they slow a tank down, whether it is running away or coming after you.

const BOMB = {
  first: 2.4, next: 2.6,                   // seconds until the first one is dealt, and from a bang to the next
  fuse: [16, 19], duel: 20,                // how long they burn, and between the last two
  keep: 0.3, back: 1.6,                    // whoever has just got it is stuck with it that long, and cannot give it back for that long
  mercy: 3,                                // caught with it at the last moment they still get this long, and less every time
  twice: 6,                                // with so many tanks left there are two
  slow: 2.6,                               // seconds of slowness for a shot that would have finished somebody off
  reach: 10, push: 16,                     // and who stands close by is only thrown
};

{
  // Until when it burns and what it may do is said in seconds of the round (clock), which every page knows.
  let bombs = [], wait = 0, held = new Map();
  const left = k => Math.max(0, k.end - clock), of = p => bombs.find(k => k.p === p);

  // ---------------- The game ----------------
  const alive = () => liveTanks().filter(t => t.alive);
  // Dealt to whoever has had it least: in this round, and to begin with in the ones before.
  function deal(live) {
    const free = live.filter(t => !t.bomb), n = t => (held.get(t) || 0) * 2 + (match.first.get(t) || 0) + Math.random();
    const p = free.sort((a, b) => n(a) - n(b))[0]; if (!p) return;
    if (!held.size) match.first.set(p, (match.first.get(p) || 0) + 1);
    held.set(p, (held.get(p) || 0) + 1);
    const len = live.length < 3 ? BOMB.duel : rand(...BOMB.fuse);
    bombs.push({ p, from: null, end: clock + len, free: clock + 0.8, back: 0, mercy: BOMB.mercy });
    p.bomb = true;
    tellPages({ k: 'deal', i: players.indexOf(p) });
    sendTo(p, { t: 'buzz', ms: [90, 60, 90, 60, 90] });
  }
  function pass(k, to) {
    const p = k.p;
    p.bomb = false; p.caps++; to.bomb = true;
    k.from = p; k.p = to; k.free = clock + BOMB.keep; k.back = clock + BOMB.back;
    k.end = Math.max(k.end, clock + k.mercy); k.mercy *= 0.8;
    tellPages({ k: 'pass', i: players.indexOf(to), f: players.indexOf(p) });
    sendTo(to, { t: 'buzz', ms: [90, 60, 90, 60, 90] }); sendTo(p, { t: 'buzz', ms: 40 });
    if (p.ai) p.ai.fleeT = 0; if (to.ai) to.ai.fleeT = 0;
  }
  function bang(k) {
    const p = k.p;
    bombs.splice(bombs.indexOf(k), 1); wait = BOMB.next;
    if (k.from) k.from.kills++;
    tellPages({ k: 'bang', i: players.indexOf(p), x: r1(p.x), z: r1(p.z) });
    killTank(p, null);
    throwFrom(p.x, p.z, BOMB.reach, BOMB.push, p);
  }

  RULES.bomb = {
    brief: 'Do not be the one it blows up on', deed: ['', ''],
    starts: (n, taken) => closeStarts(n, taken, 8 + 4 * (n + taken.length)),
    start() { bombs = []; wait = BOMB.first; held = new Map(); },
    step(dt) {
      if (phase !== 'play') return;
      const live = alive();
      for (const k of bombs.slice()) if (!live.includes(k.p) || live.length < 2) { k.p.bomb = false; bombs.splice(bombs.indexOf(k), 1); wait = 1.2; }
      if (live.length < 2) return;
      if (!bombs.length && (wait -= dt) <= 0) { deal(live); if (live.length >= BOMB.twice) deal(live); }
      for (const k of bombs.slice()) if (clock >= k.end) bang(k);
    },
    touch(a, b) {
      for (const k of bombs) {
        const to = k.p === a ? b : k.p === b ? a : null;
        if (!to || to.bomb || clock < k.free || (to === k.from && clock < k.back)) continue;
        if (to.shieldHold || to.shieldT > 0) {
          // A shield will not have it, once.
          const dx = to.x - k.p.x, dz = to.z - k.p.z, d = Math.hypot(dx, dz) || 1;
          shieldTakes(to, to.shieldHold, 0); k.free = clock + 1;
          shove(k.p, -dx / d * 11, -dz / d * 11, 0.3); shove(to, dx / d * 6, dz / d * 6, 0.2);
        } else pass(k, to);
        return;
      }
    },
    hit(t, owner, dmg) { t.slowT = Math.min(SLOW.most, t.slowT + dmg * BOMB.slow); },
    pack: () => bombs.map(k => [players.indexOf(k.p), +k.end.toFixed(2), k.from ? players.indexOf(k.from) : -1, +k.back.toFixed(2)]),
    unpack(rows) { bombs = rows.map(([i, end, f, back]) => ({ p: players[i], end, from: players[f] || null, back })).filter(k => k.p); },
    badge: p => (p.slowT > 0 && !p.bomb ? ['SLOWED', '#bfe9ff'] : null),
    note(p) {
      const k = of(p);
      if (k) return { t: 'Ram somebody to get rid of it', n: Math.ceil(left(k)), hot: true };
      const near = bombs.map(q => Math.hypot(q.p.x - p.x, q.p.z - p.z)).sort((a, b) => a - b)[0];
      return near < 13 ? { t: 'Get away from it', hot: false } : p.slowT > 0 ? { t: 'Slowed down', hot: false } : null;
    },
    marks(me) {
      if (me && of(me)) {
        // Who to go after.
        const k = of(me), q = alive().filter(t => t !== me && !t.bomb && !(t === k.from && clock < k.back)).sort((a, b) => Math.hypot(a.x - me.x, a.z - me.z) - Math.hypot(b.x - me.x, b.z - me.z))[0];
        return q ? [{ x: q.x, y: q.y + 3.7, z: q.z, c: '#ffd34d', t: 'RAM', ic: 'ram', near: 0 }] : [];
      }
      return bombs.map(k => ({ x: k.p.x, y: k.p.y + 4.4, z: k.p.z, c: '#ff5a3c', t: 'BOMB', ic: 'bomb', near: 16 }));
    },
    blips: () => bombs.map(k => ({ x: k.p.x, z: k.p.z, c: '#ff5a3c', kind: 'bomb' })),
    line: me => bombs.filter(k => k.p !== me).map(k => ({ t: `${k.p.name} has the bomb`, c: k.p.color, n: Math.ceil(left(k)), hot: left(k) < 5 })),
    heard(ev) {
      const p = players[ev.i], own = !!p && p.own && PHONE; if (!p) return;
      if (ev.k === 'bang') {
        blastFx(ev.x, groundHeight(ev.x, ev.z) + 1, ev.z, 3); shake(0.7, ev.x, ev.z);
        emit(ev.x, 1.5, ev.z, { count: 34, color: [0xff5a1f, 0xffb347, 0x2a2a2a, 0xffe9a8], size: 0.5, grow: 1.6, life: 1.2, speed: 17, up: 9, gravity: 15 });
        soundAt(ev.x, ev.z); sfxBoom(1.8); soundAt();
        feedText(`${p.name} went up with the bomb`, '#ff8a5c');
        return;
      }
      soundAt(own ? undefined : p.x, p.z);
      if (ev.k === 'deal') for (const t of [0, 0.16, 0.32]) sfxTone(0.12, 520, 540, own ? 0.24 : 0.14, 'square', t);
      else { sfxTone(0.1, 330, 880, own ? 0.26 : 0.16, 'square'); sfxTone(0.16, 880, 660, own ? 0.2 : 0.12, 'square', 0.1); }
      soundAt();
      emit(p.x, p.y + 2.2, p.z, { count: 10, color: [0xff5a3c, 0xffd34d], size: 0.22, grow: 0.6, life: 0.5, speed: 6, up: 2 });
      feedText(ev.k === 'deal' ? `${p.name} has the bomb` : `${players[ev.f] ? players[ev.f].name : 'Somebody'} passed it to ${p.name}`, '#ff8a5c');
    },
    ...looks(),
    ai: play,
    get bombs() { return bombs; },
  };

  // ---------------- What it looks like ----------------
  let show = [];
  function bombMesh() {
    const g = new THREE.Group(), add = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = !PHONE; g.add(m); return m; };
    const black = new THREE.MeshStandardMaterial({ color: 0x23262b, roughness: 0.32, emissive: 0xff2a10, emissiveIntensity: 0 });
    add(new THREE.SphereGeometry(0.72, 20, 14), black, 0, 0, 0);
    add(new THREE.CylinderGeometry(0.21, 0.24, 0.24, 12), new THREE.MeshStandardMaterial({ color: 0x5a616a, roughness: 0.5 }), 0, 0.76, 0);
    // A curl of cord with the fire at the end of it.
    const cord = new THREE.CatmullRomCurve3([[0, 0.8, 0], [0.04, 1.02, 0], [0.2, 1.16, 0.02], [0.36, 1.1, 0.05]].map(a => new THREE.Vector3(...a)));
    add(new THREE.TubeGeometry(cord, 10, 0.055, 6), new THREE.MeshStandardMaterial({ color: 0xc9a36a, roughness: 1 }), 0, 0, 0);
    const glare = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff })); glare.position.set(-0.3, 0.38, 0.42); glare.scale.set(1, 0.7, 0.4); g.add(glare);
    const fire = (s, c) => { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowMap, color: c, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); m.scale.setScalar(s); g.add(m); return m; };
    const spark = fire(1.1, 0xffc04a), halo = fire(6, 0xff3a1a); spark.position.set(0.36, 1.1, 0.05);
    g.userData = { black, spark, halo, num: makeNumber(NEAR ? 1.25 : 2.6), beat: 0, last: -1, sparkT: 0 };
    g.visible = false; scene.add(g);
    return g;
  }
  function looks() {
    return {
      build() { bombs = []; for (const p of players) p.bomb = false; show = [bombMesh(), bombMesh()]; },
      clear() {
        for (const g of show) { g.userData.num.userData.drop(); g.traverse(o => { if (o.isSprite) o.material.dispose(); else if (o.geometry) { o.geometry.dispose(); o.material.dispose(); } }); scene.remove(g); }
        show = []; bombs = [];
      },
      draw(dt) {
        show.forEach((g, i) => {
          const k = bombs[i], u = g.userData, on = !!k && k.p.alive && k.p.group.visible && (phase === 'play' || phase === 'outro');
          g.visible = u.num.visible = on;
          if (!on) { u.last = -1; return; }
          const p = k.p, s = left(k), at = p.group.position, own = p.own && PHONE;
          // It ticks, and faster and faster.
          const every = s > 9 ? 1 : s > 5 ? 0.5 : s > 2.2 ? 0.25 : 0.125, tick = Math.floor(s / every) + every * 1000;
          if (tick !== u.last) {
            u.last = tick; u.beat = 1;
            const loud = own ? 0.17 : 0.1, high = s > 5 ? 1250 : s > 2.2 ? 1500 : 1900;
            soundAt(own ? undefined : p.x, p.z); sfxTone(0.035, high, high * 0.9, loud, 'square'); soundAt();
          }
          u.beat *= Math.exp(-9 * dt);
          const swell = 1 + u.beat * (s < 5 ? 0.24 : 0.12);
          g.position.set(at.x, at.y + 2.45, at.z); g.rotation.y = p.h + p.tr + 0.6; g.scale.setScalar((NEAR ? 0.92 : 1.35) * swell);
          u.black.emissiveIntensity = u.beat * (s < 5 ? 1 : 0.55);
          u.halo.material.opacity = 0.16 + u.beat * 0.5; u.spark.material.opacity = 0.7 + Math.random() * 0.3; u.spark.scale.setScalar(0.8 + Math.random() * 0.7);
          u.num.position.set(at.x, at.y + (NEAR ? 4.5 : 5.9), at.z); u.num.userData.set(Math.ceil(s), s < 5 ? (u.beat > 0.4 ? 0xffffff : 0xff4a30) : 0xffffff);
          u.num.scale.setScalar(1 + u.beat * 0.12);
          u.sparkT -= dt;
          if (u.sparkT <= 0) { u.sparkT = 0.05; emit(at.x, at.y + (NEAR ? 3.5 : 4), at.z, { count: 1, color: [0xffe9a8, 0xffb347], size: 0.09, grow: 0.4, life: 0.35, speed: 2.4, up: 1.2, gravity: 5 }); }
        });
      },
      focus: () => bombs.filter(k => k.p.alive).map(k => [k.p.x, k.p.y + 4, k.p.z, 4]),
    };
  }

  // ---------------- CPU tanks ----------------
  function play(p, dt, live) {
    const ai = p.ai, out = { move: 0, turn: 0, fire: false }, w = weaponOf(p), k = of(p), rest = live.filter(t => t.alive && t !== p);
    ai.ease = 1;
    if (!rest.length) return out;
    let h = p.h, fast = 0, tg = null;
    if (k) {
      // After whoever is quickest to get to, and not after somebody else every other moment.
      let best = null, least = 1e9;
      for (const t of rest) {
        if (t.bomb) continue;
        let d = Math.hypot(t.x - p.x, t.z - p.z);
        if (t === k.from && clock < k.back) d += 9;
        if (!navClear(p.x, p.z, p.y, t.x, t.z)) d = d * 1.3 + 6;
        if (t === ai.prey) d -= 5;
        if (t.slowT > 0.5) d *= 0.75;
        if (t.shieldHold) d += 7;
        if (d < least) { least = d; best = t; }
      }
      ai.prey = best;
      if (best) {
        const soon = Math.min(0.9, Math.hypot(best.x - p.x, best.z - p.z) / 12), x = best.x + best.vx * soon, z = best.z + best.vz * soon;
        h = navHeading(p, navClear(best.x, best.z, best.y, x, z) ? { x, z, y: best.y } : best, dt); fast = 1; tg = best;
      }
    } else {
      const foe = bombs.map(q => q.p).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0], d = foe ? Math.hypot(foe.x - p.x, foe.z - p.z) : 99;
      if (d < 30) { h = fleeWay(p, bombs.map(q => q.p), dt); fast = d < 24 || !bombs.length ? 1 : 0.6; }
      else {
        const c = aiCrate(p, live, null, false);
        if (c) { h = navHeading(p, c, dt); fast = 1; }
        else { ai.wander += dt * 0.3; h = navHeading(p, { x: Math.sin(ai.wander) * ARENA * 0.5, z: Math.cos(ai.wander) * DEEP * 0.5, y: 0 }, dt); fast = 0.5; }
      }
      if (foe && d < gunReach(w)) tg = foe;
    }
    if (tg) aiGun(p, tg, w, out, dt, w.key === 'shotgun' ? 13 : 0);
    aiMove(p, out, h, fast * ai.ease, live, dt, !!k);
    return out;
  }
}
