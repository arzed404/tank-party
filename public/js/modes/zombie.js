'use strict';
// Infection: a few seconds into the round one of them turns into a zombie. It has no gun
// but a mouth, it is faster than the others and it can leap. Whoever it touches is one of
// them a moment later. The last one left wins the round, or everybody who is left when the
// time is up. A zombie that is shot to pieces is back in three seconds.

const ROT_TIME = {
  turn: 4.5, rise: 1.7, back: 3,           // until the first one turns, from being caught to getting up, and from being shot to coming back
  limit: n => Math.min(150, 45 + 15 * n),  // how long the others have to hold out, for so many tanks
  many: 7,                                 // with so many of them two turn at the start
  far: 22,                                 // and not closer than this to anybody it comes back
};

{
  let turnAt = ROT_TIME.turn, turned = false, bite = null, stop = 120;
  const back = new Map();                  // whoever is down: when they get up, and whether it is somewhere else
  const left = () => liveTanks().filter(t => t.alive && !t.undead), dead = () => liveTanks().filter(t => t.undead && t.alive);

  // ---------------- The game ----------------
  function turn(p) {
    p.undead = true; p.hp = 1; p.shieldHold = false; p.shieldT = 0; p.next = null; p.rapid = 0; p.strike = false; p.boostT = 0; p.scope = null; p.cool = 0.6; p.charging = false; p.dragAim = false; p.queuedShot = null;
    match.first.set(p, (match.first.get(p) || 0) + 1);
    tellPages({ k: 'turn', i: players.indexOf(p) });
    sendTo(p, { t: 'buzz', ms: [200, 80, 300] });
    throwFrom(p.x, p.z, 11, 13, p);
  }
  function getUp(p) {
    const { x, z, h, tr } = p, spot = back.get(p).spot;
    back.delete(p);
    if (spot) placeAt(p, awayFrom(left()));
    resetTank(p);
    if (!spot) { p.x = x; p.z = z; p.h = h; p.tr = tr; }
    p.undead = true; p.cool = 0.7;
    tellPages({ k: 'rise', i: players.indexOf(p) });
    if (!spot) throwFrom(p.x, p.z, 6, 9, p);
    syncPads(true);
  }
  // Somewhere they do not see it coming, but no journey away.
  function awayFrom(foes) {
    let best = null, top = -1e9;
    for (let i = 0; i < 24; i++) {
      const s = NAV.starts[(Math.random() * NAV.starts.length) | 0], d = Math.min(99, ...foes.map(t => Math.hypot(t.x - s.x, t.z - s.z)));
      const v = d < ROT_TIME.far ? d - 60 : -Math.abs(d - ROT_TIME.far - 8);
      if (v > top) { top = v; best = s; }
    }
    return { ...best, h: openWay(best.x, best.z) };
  }

  RULES.zombie = {
    brief: 'Run. Shoot. Stay alive',
    start() { turnAt = ROT_TIME.turn; turned = false; bite = null; back.clear(); stop = ROT_TIME.limit(liveTanks().length); },
    step(dt) {
      if (phase !== 'play') return;
      const live = left();
      // The one who had it first in the other rounds is last in line for it.
      if ((!turned || !dead().length && !back.size) && clock >= turnAt && live.length) {
        const n = t => (match.first.get(t) || 0) + Math.random() * 0.9, some = live.slice().sort((a, b) => n(a) - n(b)).slice(0, live.length >= ROT_TIME.many ? 2 : 1);
        turned = true;
        for (const p of some) turn(p);
        banner(some.map(p => p.name).join(' + '), some.length > 1 ? 'are the zombies. Run!' : 'is the zombie. Run!', '#9be35a', 2.4);
      }
      if (!turned || RULES.zombie.over()) return;
      for (const [p, b] of back) { if (!liveTanks().includes(p)) { back.delete(p); continue; } if (clock >= b.at) getUp(p); }
      if (!dead().length && !back.size) turnAt = clock + 1.5;              // the only one has left the game
    },
    touch(a, b) {
      const z = a.undead ? a : b, t = a.undead ? b : a;
      if (!z.undead || t.undead || !turned || RULES.zombie.over()) return;
      if (t.shieldHold || t.shieldT > 0) {
        const dx = z.x - t.x, dz = z.z - t.z, d = Math.hypot(dx, dz) || 1;
        shieldTakes(t, t.shieldHold, 0);
        z.leapT = 0; z.cool = Math.max(z.cool, 1.4); z.vx = z.vz = 0; shove(z, dx / d * 17, dz / d * 17, 0.5);
        return;
      }
      bite = z;
      killTank(t, z);
    },
    died(t) { back.set(t, { at: clock + (t.undead ? ROT_TIME.back : ROT_TIME.rise), spot: t.undead }); },
    back: p => (back.has(p) ? Math.max(0, back.get(p).at - clock) : null),
    // Against a crowd of guns it takes more to stop the only one of them.
    tough: t => (t.undead ? 1 / (1 + 0.45 * Math.max(0, left().length - 1) / Math.max(1, dead().length)) : 1),
    over() { return turned && (left().length <= (liveTanks().length > 2 ? 1 : 0) || clock >= stop); },
    won() {
      const s = left();
      if (s.length) return { win: s, say: s.length > 1 ? 'Survivors win' : clock >= stop ? 'survived' : 'is the last one left' };
      return { win: bite ? [bite] : [], say: bite ? 'caught them all' : 'Nobody is left' };
    },
    pack: () => [+turnAt.toFixed(1), turned ? 1 : 0, stop, [...back].map(([p, b]) => [players.indexOf(p), +b.at.toFixed(1)])],
    unpack([at, on, end, down]) { turnAt = at; turned = !!on; stop = end; back.clear(); for (const [i, up] of down) if (players[i]) back.set(players[i], { at: up }); },
    badge: p => (p.undead ? ['ZOMBIE', '#9be35a'] : null),
    note(p) {
      if (!turned) return { t: 'One of you is about to turn', n: Math.max(1, Math.ceil(turnAt - clock)), hot: true };
      if (!p.alive) return back.has(p) ? { t: p.undead ? 'You are back in' : 'You rise as a zombie in', n: Math.max(1, Math.ceil(back.get(p).at - clock)), hot: false } : null;
      if (p.undead) return clock - turnAt < 6 || p.fresh ? { t: 'Catch them. One touch is enough', hot: false } : null;
      const near = dead().map(q => Math.hypot(q.x - p.x, q.z - p.z)).sort((a, b) => a - b)[0];
      return near < 14 ? { t: 'Run!', hot: true } : null;
    },
    // They smell the living everywhere. The living only notice what is close.
    marks(me) {
      if (!me || !turned) return [];
      const list = me.undead ? left() : dead().filter(q => Math.hypot(q.x - me.x, q.z - me.z) < 26);
      return list.map(q => ({ x: q.x, y: q.y + 3.7, z: q.z, c: me.undead ? '#ff8a5c' : '#9be35a', t: me.undead ? '' : 'ZOMBIE', ic: me.undead ? 'prey' : 'zombie', near: me.undead ? 0 : 7 }));
    },
    blips: me => (!me || !turned ? [] : (me.undead ? left() : dead().filter(q => Math.hypot(q.x - me.x, q.z - me.z) < 45)).map(q => ({ x: q.x, z: q.z, c: me.undead ? q.color : '#9be35a', kind: 'dot' }))),
    line(me) {
      if (!turned) return me ? [] : [{ t: 'Somebody is about to turn', c: '#9be35a', n: Math.max(1, Math.ceil(turnAt - clock)) }];
      const n = left().length;
      return [{ t: n === 1 ? '1 survivor' : `${n} survivors`, c: '#9be35a', n: mmss(Math.max(0, stop - clock)) }];
    },
    heard(ev) {
      const p = players[ev.i]; if (!p) return;
      const own = p.own && PHONE;
      emit(p.x, p.y + 1.2, p.z, { count: 26, color: [0x9be35a, 0x5f9a3a, 0xd6ff9a], size: 0.5, grow: 2.4, life: 0.9, speed: 7, up: 5, opacity: 0.85 });
      soundAt(own ? undefined : p.x, p.z);
      sfxTone(0.9, 130, 48, own ? 0.42 : 0.3, 'sawtooth'); sfxTone(0.7, 88, 176, 0.2, 'square', 0.06); sfxNoise(0.7, 700, 140, 0.24);
      if (ev.k === 'turn') { sfxTone(1.1, 392, 370, 0.12, 'sawtooth', 0.25); sfxTone(1.1, 415, 392, 0.12, 'sawtooth', 0.25); }
      soundAt();
      if (ev.k === 'turn') feedText(`${p.name} is a zombie`, '#9be35a');
    },
    ...looks(),
    ai: play,
  };

  // ---------------- What it looks like ----------------
  function looks() {
    let reek = 0;
    return {
      build() { turned = false; turnAt = ROT_TIME.turn; back.clear(); for (const p of players) p.undead = false; },
      clear() { back.clear(); },
      draw(dt) {
        reek -= dt;
        if (reek > 0) return;
        reek = 0.09;
        for (const p of dead()) if (p.group.visible) emit(p.x + rand(-0.7, 0.7), p.y + rand(0.8, 1.7), p.z + rand(-0.7, 0.7), { count: 1, color: [0x9be35a, 0x6fae3f, 0xc6f08a], size: 0.34, grow: 2.4, life: 0.9, speed: 0.5, up: 1.1, opacity: 0.42 });
      },
    };
  }

  // ---------------- CPU tanks ----------------
  function play(p, dt, live) {
    const ai = p.ai, out = { move: 0, turn: 0, fire: false }, w = weaponOf(p);
    ai.ease = 1;
    let h = p.h, fast = 0, tg = null;
    if (p.undead) {
      let least = 1e9;
      for (const t of left()) {
        let d = Math.hypot(t.x - p.x, t.z - p.z);
        if (!navClear(p.x, p.z, p.y, t.x, t.z)) d = d * 1.3 + 6;
        if (t === ai.prey) d -= 6;
        if (t.shieldHold) d += 6;
        // Not all of them after the same one.
        for (const q of live) if (q !== p && q.ai && q.undead && q.ai.prey === t) d += 5;
        if (d < least) { least = d; tg = t; }
      }
      ai.prey = tg;
      if (tg) {
        const soon = Math.min(0.9, Math.hypot(tg.x - p.x, tg.z - p.z) / 10), x = tg.x + tg.vx * soon, z = tg.z + tg.vz * soon;
        h = navHeading(p, navClear(tg.x, tg.z, tg.y, x, z) ? { x, z, y: tg.y } : tg, dt); fast = 1;
      }
    } else if (!turned) {
      // Not next to anybody when it happens.
      const near = live.filter(t => t !== p && t.alive && Math.hypot(t.x - p.x, t.z - p.z) < 18);
      if (near.length) { h = fleeWay(p, near, dt); fast = 0.8; }
    } else {
      const foes = dead().sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z)), foe = foes[0], d = foe ? Math.hypot(foe.x - p.x, foe.z - p.z) : 99;
      if (d < (navClear(p.x, p.z, p.y, foe ? foe.x : p.x, foe ? foe.z : p.z) ? 21 : 13)) { h = fleeWay(p, foes.slice(0, 4), dt); fast = 1; }
      else {
        const c = aiCrate(p, live, null, false);
        if (c) { h = navHeading(p, c, dt); fast = 1; }
        else { ai.wander += dt * 0.3; h = navHeading(p, { x: Math.sin(ai.wander + p.colorIdx) * ARENA * 0.55, z: Math.cos(ai.wander + p.colorIdx) * DEEP * 0.55, y: 0 }, dt); fast = 0.55; }
      }
      if (foe && d < gunReach(w) * 1.1) tg = foe;
      if (p.strike && foe && (ai.strikeT -= dt) <= 0) out.call = { x: foe.x + foe.vx * 1.2, z: foe.z + foe.vz * 1.2 };
    }
    if (tg) aiGun(p, tg, w, out, dt, w.key === 'shotgun' ? 11 : 0);
    aiMove(p, out, h, fast * ai.ease, live, dt, p.undead);
    return out;
  }
}
