'use strict';
// CPU tanks. They drive, take cover behind the terrain, play the objective and
// shoot with roughly the same information a player has.

// ---------------- Finding the way ----------------
// Which way to drive to get to `dest`: straight there if nothing is in the way,
// otherwise along a planned route, cutting every corner that can be cut. With a
// `foe`, by the way that shows them the least of you.
function navHeading(p, dest, dt, foe) {
  const ai = p.ai;
  if (!foe && navClear(p.x, p.z, p.y, dest.x, dest.z)) { ai.path = null; return Math.atan2(dest.x - p.x, dest.z - p.z); }
  ai.pathT -= dt;
  if (!ai.path || ai.pathT <= 0 || Math.hypot(dest.x - ai.pathTo.x, dest.z - ai.pathTo.z) > 3) {
    ai.path = navPath(p, dest, foe); ai.pathTo = { x: dest.x, z: dest.z }; ai.pathT = rand(0.8, 1.4);
  }
  const path = ai.path;
  if (!path || !path.length) return Math.atan2(dest.x - p.x, dest.z - p.z);
  while (path.length > 1 && Math.hypot(path[0].x - p.x, path[0].z - p.z) < 1.3) path.shift();
  let k = 0;
  while (k + 1 < Math.min(path.length, foe ? 5 : 14) && navClear(p.x, p.z, p.y, path[k + 1].x, path[k + 1].z)) k++;
  return Math.atan2(path[k].x - p.x, path[k].z - p.z);
}

// Where should this bot be right now? In the objective modes that is a zone or
// a flag; otherwise it is simply "near the fight".
function aiGoal(p) {
  const ai = p.ai;
  ai.goalT -= 1 / 60;
  if (ai.goal && ai.goalT > 0) return ai.goal;
  ai.goalT = rand(2.5, 5);
  const last = ai.goal;
  ai.goal = null;
  // A crate already on the ground is worth a detour, and more so when hurt.
  let near = null, nearD = 40;
  for (const c of crates) {
    if (!c.landed) continue;
    const d = Math.hypot(c.x - p.x, c.z - p.z);
    if (c.left < d / 5) continue;                            // it would be gone by then
    if (d < nearD) { nearD = d; near = c; }
  }
  if (near && Math.random() < (p.hp < 0.6 ? 0.85 : 0.4)) return (ai.goal = { x: near.x, z: near.z, y: near.y, hot: false });
  if (flagState.length) {
    const ours = flagState[p.team];
    if (p.carrying != null) {
      // Home with it. It only counts with our own on its stand, so if that is
      // lying loose nearby, or there is nobody else to fetch it, get it first.
      const alone = !liveTanks().some(t => t !== p && t.alive && t.team === p.team);
      const fetch = ours.state !== 'home' && (alone || (ours.state === 'dropped' && Math.hypot(ours.x - p.x, ours.z - p.z) < 35));
      const at = fetch ? ours : ours.home;
      return (ai.goal = { x: at.x, z: at.z, y: at.y, hot: true });
    }
    // Ours is out there somewhere: nobody scores until it is back.
    if (ours.state !== 'home' && Math.random() < 0.4) return (ai.goal = { x: ours.x, z: ours.z, y: ours.y, hot: true });
    // With enough of them about, one stays behind to look after it.
    const side = liveTanks().filter(t => t.alive && t.team === p.team);
    if (side.length > 2 && side[side.length - 1] === p && ours.state === 'home' && Math.random() < 0.7)
      return (ai.goal = { x: ours.home.x + rand(-5, 5), z: ours.home.z + rand(-5, 5), y: ours.home.y, hot: false });
    // The nearest enemy flag that is not already on a teammate's back.
    const far = f => Math.hypot(f.x - p.x, f.z - p.z);
    const ef = flagState.filter(f => f !== ours && f.state !== 'off' && !(f.carrier && f.carrier.team === p.team)).sort((a, b) => far(a) - far(b))[0];
    if (ef && Math.random() < 0.65) return (ai.goal = { x: ef.x, z: ef.z, y: ef.y, hot: true });
  }
  if (zones.length) {
    // On the way to a point that is still not ours: see it through. They are a
    // long drive apart, and turning back halfway takes nothing.
    if (last && last.zone && last.zone.owner !== p.team && zones.includes(last.zone) && Math.random() < 0.85) return (ai.goal = last);
    // The cheapest one to take: a short drive and a quick capture, and not one a
    // teammate is already on the way to.
    const mates = liveTanks().filter(t => t !== p && t.alive && t.team === p.team);
    const cost = z => Math.hypot(z.x - p.x, z.z - p.z) + z.effort[p.team] * 14 + 24 * mates.filter(t => (t.ai && t.ai.goal && t.ai.goal.zone === z) || Math.hypot(t.x - z.x, t.z - z.z) < z.r).length + rand(0, 18);
    const want = zones.filter(z => z.owner !== p.team).map(z => [cost(z), z]).sort((a, b) => a[0] - b[0]);
    const pick = want.length ? want[0][1] : zones[(Math.random() * zones.length) | 0];
    if (Math.random() < 0.8) return (ai.goal = { x: pick.x + rand(-2, 2), z: pick.z + rand(-2, 2), y: pick.y, hot: true, zone: pick });
  }
  return null;
}

// ---------------- Aiming ----------------
// A CPU tank's gun is never exactly on you. How far off it is comes from what
// makes it hard for a person: somebody crossing the sights, driving yourself,
// and having only just caught sight of them. It adds up to an angle, so distance
// does the rest. Stand still close by and it will not miss; keep crossing in
// front of it and it is about even odds. `lob` is how badly artillery judges
// where a moving tank will be when the shell comes down.
const AIM = { still: 0.05, cross: 0.35, own: 0.012, fresh: 0.07, settle: 0.6, lob: 1.35 };
function aiAim(p, tg, w, dist, clear, dt) {
  const ai = p.ai;
  if (ai.eyeOn !== tg) { ai.eyeOn = tg; ai.track = 0; }
  ai.track = clear ? Math.min(3, ai.track + dt) : Math.max(0, ai.track - dt * 2);
  const ux = (tg.x - p.x) / dist, uz = (tg.z - p.z) / dist;
  const cross = Math.abs((tg.vx - p.vx) * uz - (tg.vz - p.vz) * ux) / Math.max(5, dist);
  const off = AIM.still + AIM.cross * cross + AIM.own * Math.hypot(p.vx, p.vz) / CFG.maxSpeed + AIM.fresh * Math.exp(-ai.track / AIM.settle);
  // The hand on the gun drifts about rather than jumping.
  const drift = () => (Math.random() + Math.random() + Math.random() - 1.5) * 2;
  ai.swayT -= dt;
  if (ai.swayT <= 0) { ai.swayT = rand(0.3, 0.6); ai.swayTo = drift(); ai.farTo = drift(); }
  const k = 1 - Math.exp(-dt * 8);
  ai.sway += (ai.swayTo - ai.sway) * k; ai.farOff += (ai.farTo - ai.farOff) * k;
  if (w.flat) return leadAngle(p, tg, w) + ai.sway * off;
  // A lobbed shell is in the air for up to a second, so where it has to come down is
  // a guess at where they will have got to by then.
  let d = dist, x = tg.x, z = tg.z;
  for (let i = 0; i < 2; i++) {
    const t = lobTime(w, d) * 0.8;
    x = tg.x + tg.vx * t; z = tg.z + tg.vz * t; d = Math.hypot(x - p.x, z - p.z);
  }
  const miss = AIM.still * d * 1.4 + AIM.lob * Math.hypot(tg.vx, tg.vz) * lobTime(w, d);
  ai.far = d + ai.farOff * miss;
  return Math.atan2(x - p.x, z - p.z) + ai.sway * miss / Math.max(8, d);
}
// In range and in sight. A tank that stands there is an easy target, so they cut
// across the other one's sights, first one way and then the other, closing in or
// opening up as their gun likes. A sniper cannot shoot straight on the move: it
// shifts while it reloads, then stops and takes aim. Returns heading and speed.
function aiDuel(p, tg, w, dist, want, dt) {
  const ai = p.ai, to = Math.atan2(tg.x - p.x, tg.z - p.z);
  if (w.key === 'sniper' && p.cool < 0.9 && dist > 9) return [p.h, 0];
  ai.sideT -= dt;
  const clear = h => navClear(p.x, p.z, p.y, p.x + Math.sin(h) * 4, p.z + Math.cos(h) * 4);
  const lean = dist > want ? (w.key === 'shotgun' ? 0.5 : 0.95) : dist > want * 0.7 ? 1.45 : 2.1;        // off the straight line to them: under a right angle closes in
  let h = to + ai.side * lean;
  if (ai.sideT <= 0 || !clear(h)) {
    ai.side = -ai.side; ai.sideT = rand(1.1, 2.6);
    h = to + ai.side * lean;
    if (!clear(h)) { h = to + (dist > want * 0.7 ? 0 : Math.PI); if (!clear(h)) return [to, 0]; }
  }
  return [h, 0.85];
}
// Artillery fights from where nobody can shoot back: the nearest ground in range
// of them that they have no view of. Null if there is none close by.
function aiCover(p, tg, reach, dt) {
  const ai = p.ai, eye = eyeOf(tg);
  const good = q => { const d = Math.hypot(q.x - tg.x, q.z - tg.z); return d > 13 && d < reach * 0.9 && !inSight(eye, q.x, q.z, q.y); };
  ai.hideT -= dt;
  if (ai.hide && ai.hideT > 0 && good(ai.hide)) return ai.hide;
  if (!ai.hide && ai.hideT > 0) return null;
  ai.hideT = ai.hide ? rand(3, 6) : 0.7;
  ai.hide = null;
  let best = 1e9;
  for (let i = 0; i < 64; i++) {
    const r = Math.sqrt(i) * 3, a = i * 2.4 + p.colorIdx;
    const x = p.x + Math.sin(a) * r, z = p.z + Math.cos(a) * r, k = navCell(z) * NAV.n + navCell(x);
    if (edgeDist(x, z) > 0 || !NAV.open[k] || !NAV.home[k]) continue;
    const q = { x, z, y: NAV.h[k] }, cost = r + Math.abs(Math.hypot(x - tg.x, z - tg.z) - 22) * 0.4;
    if (cost < best && good(q)) { best = cost; ai.hide = q; }
  }
  return ai.hide;
}
// How long it has to have had somebody in its sights before it dares to shoot,
// and from how close it is worth the shell: a shotgun is saved for close up. After that
// it is the gun that sets the pace, except where it is a quicker one than a finger's.
const AIM_TIME = { cannon: 0.25, shotgun: 0.15, sniper: 0.8, artillery: 0.3 };
const AIM_NEAR = { shotgun: 9.5 };
const AIM_REST = { shotgun: [0.2, 0.6], sniper: [0.25, 0.65], artillery: [0.2, 0.8] };

function aiControl(p, dt) {
  const ai = p.ai, out = { move: 0, turn: 0, fire: false };
  const w = weaponOf(p);
  const live = liveTanks();
  ai.retarget -= dt;
  if (!ai.target || !ai.target.alive || ai.retarget <= 0 || !live.includes(ai.target) || !isEnemy(p, ai.target)) {
    let best = null, bd = 1e9;
    for (const t of live) {
      if (!t.alive || !isEnemy(p, t)) continue;
      const d = Math.hypot(t.x - p.x, t.z - p.z);
      if (d < bd) { bd = d; best = t; }
    }
    ai.target = best; ai.retarget = rand(1.2, 2.5);
  }
  const tg = ai.target;
  const goal = aiGoal(p);
  // Preferred range depends on the gun: the shotgun wants to be in your face.
  // Sit at a range this gun can actually shoot from, not a number typed out by
  // hand: shorten a gun's reach and the bots close in to match it.
  const reach = gunReach(w);
  const want = w.key === 'shotgun' ? reach * 0.42 : w.key === 'sniper' ? 42 : Math.min(26, reach * 0.7);
  let goalH, moveWant = 0;

  const dist = tg ? Math.max(0.5, Math.hypot(tg.x - p.x, tg.z - p.z)) : 0;
  const seen = !!tg && (!w.flat || !lineBlocked(p.x, p.y + CFG.muzzleY, p.z, tg.x, tg.y + 1, tg.z));
  if (tg) out.aim = aiAim(p, tg, w, dist, seen, dt);

  if (goal) {
    const d = Math.hypot(goal.x - p.x, goal.z - p.z);
    goalH = navHeading(p, goal, dt);
    moveWant = d > 3 ? 1 : 0;
  } else if (!tg) {
    ai.wander += dt * 0.4;
    goalH = navHeading(p, { x: Math.sin(ai.wander) * ARENA * 0.4, z: Math.cos(ai.wander) * DEEP * 0.4, y: 0 }, dt);
    moveWant = 0.5;
  } else {
    const hide = w.flat ? null : aiCover(p, tg, reach, dt);
    if (hide) {
      goalH = navHeading(p, hide, dt, tg);
      moveWant = Math.hypot(hide.x - p.x, hide.z - p.z) > 1.5 ? 1 : 0;
    } else if (!seen || dist > want * 1.35) {
      // Go and find them, from behind something if they could hit us on the way.
      goalH = navHeading(p, tg, dt, w.key !== 'sniper' && dist > reach * 0.8 ? tg : null); moveWant = 1;
    } else [goalH, moveWant] = aiDuel(p, tg, w, dist, want, dt);
  }

  // A sniper taking aim shows its line, the same as a person's does. Whoever it
  // is lying across has about a second to get out of the way.
  p.laser = w.key === 'sniper' && !!tg && seen && p.cool < 0.6 && phase === 'play';

  // Shooting. Flat guns need a clear line; artillery is happy to lob over things.
  if (tg && phase === 'play') {
    const aimDist = dist, clear = seen;
    const aimErr = Math.abs(wrap(out.aim - p.h - p.tr));
    // The sniper has to be tilted onto a target that is higher or lower.
    if (w.elev) out.elev = Math.atan2(tg.y - p.y, Math.max(1, aimDist - CFG.muzzleFwd));
    if (w.charge > 0) {
      // Laid the way a person lays it: the ring goes down where it is wanted and
      // the shell follows, without a gauge to fill up first.
      out.lob = null;
      if (p.cool <= 0 && aimErr < 0.06 && ai.track >= AIM_TIME[w.key] && ai.far < reach * 0.98 && ai.far > lobReach()[0]) {
        ai.react -= dt;
        if (ai.react <= 0) { out.shot = { ang: p.h + p.tr, dist: ai.far }; ai.react = rand(...AIM_REST.artillery); }
      }
    } else if (p.cool <= 0 && aimErr < 0.05 && clear && ai.track >= AIM_TIME[w.key] && aimDist < (AIM_NEAR[w.key] || reach * 0.92)) {
      // Once they are at it they keep the trigger down. A sniper aims every shot.
      ai.react -= dt;
      if (ai.react <= 0) { out.fire = true; const rest = AIM_REST[w.key]; if (rest) ai.react = rand(...rest); }
    } else if (!clear) ai.react = rand(0.15, 0.4);
  }

  // Somebody in the way, friend, foe or wreck: pass them on one side. Head-on,
  // both pick the same hand, so they get by instead of locking horns.
  if (moveWant > 0) for (const q of live) {
    if (q === p || Math.abs(q.y - p.y) > 1.5) continue;
    const dx = q.x - p.x, dz = q.z - p.z;
    if (dx * dx + dz * dz > 20) continue;
    const off = wrap(Math.atan2(dx, dz) - goalH);
    if (Math.abs(off) < 0.75) { goalH = wrap(goalH + (off > 0.25 ? -0.9 : 0.9)); break; }
  }
  const diff = wrap(goalH - p.h);
  out.turn = clamp(diff * 3, -1, 1);
  out.move = Math.abs(diff) < 1.1 || moveWant < 0 ? moveWant : moveWant * 0.2;
  // Stuck is judged by ground covered, not by the speed it thinks it has: a tank
  // wedged against something can read as moving while it goes nowhere.
  if (Math.abs(out.move) > 0.5) ai.stuck += dt;
  ai.checkT += dt;
  if (ai.checkT >= 0.9) {
    if (ai.stuck > 0.6 && Math.hypot(p.x - ai.cx, p.z - ai.cz) < 0.8) {
      ai.revT = rand(0.6, 1); ai.revDir = -Math.sign(out.move) || -1; ai.revTurn = Math.random() < 0.5 ? 1 : -1; ai.goalT = 0; ai.path = null;
    }
    ai.stuck = 0; ai.checkT = 0; ai.cx = p.x; ai.cz = p.z;
  }
  if (ai.revT > 0) { ai.revT -= dt; out.move = ai.revDir; out.turn = ai.revTurn; }

  if (phase === 'play') {
    // A strike in hand goes on whoever they are fighting, roughly where that
    // tank will be by the time the shells land.
    if (p.strike && tg) {
      ai.strikeT -= dt;
      if (ai.strikeT <= 0) out.call = { x: tg.x + tg.vx * 1.2 + rand(-2.5, 2.5), z: tg.z + tg.vz * 1.2 + rand(-2.5, 2.5) };
    }
    // Get out from under an air strike, once there is a shell in the air to see.
    const danger = strikes.find(k => strikeSeen(k) && Math.hypot(k.x - p.x, k.z - p.z) < STRIKE_RADIUS + 2 && k.owner !== p && !(match.teams && k.team === p.team));
    if (danger) {
      const away = wrap(Math.atan2(p.x - danger.x, p.z - danger.z) - p.h);
      out.turn = clamp(away * 3, -1, 1); out.move = Math.abs(away) < 1.6 ? 1 : -1;
    }
    // And away from a black hole, straight out, for as long as it is open.
    const hole = holes.find(h => h.t < HOLE.life && Math.hypot(h.x - p.x, h.z - p.z) < HOLE.reach + 1);
    if (hole) {
      const away = wrap(Math.atan2(p.x - hole.x, p.z - hole.z) - p.h);
      if (Math.abs(away) < 1.7) { out.turn = clamp(away * 3, -1, 1); out.move = 1; } else { out.turn = clamp(wrap(away - Math.PI) * 3, -1, 1); out.move = -1; }
    }
    if (p.cd.h <= 0 && p.hp < 0.5) out.use = 'h';
  }
  return out;
}
