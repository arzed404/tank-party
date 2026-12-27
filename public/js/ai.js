'use strict';
// CPU tanks. They drive, take cover behind the terrain, play the objective and
// shoot with roughly the same information a player has.

// ---------------- Finding the way ----------------
// Which way to drive to get to `dest`: straight there if nothing is in the way,
// otherwise along a planned route, cutting every corner that can be cut.
function navHeading(p, dest, dt) {
  const ai = p.ai;
  if (navClear(p.x, p.z, p.y, dest.x, dest.z)) { ai.path = null; return Math.atan2(dest.x - p.x, dest.z - p.z); }
  ai.pathT -= dt;
  if (!ai.path || ai.pathT <= 0 || Math.hypot(dest.x - ai.pathTo.x, dest.z - ai.pathTo.z) > 3) {
    ai.path = navPath(p, dest); ai.pathTo = { x: dest.x, z: dest.z }; ai.pathT = rand(0.8, 1.4);
  }
  const path = ai.path;
  if (!path || !path.length) return Math.atan2(dest.x - p.x, dest.z - p.z);
  while (path.length > 1 && Math.hypot(path[0].x - p.x, path[0].z - p.z) < 1.3) path.shift();
  let k = 0;
  while (k + 1 < Math.min(path.length, 14) && navClear(p.x, p.z, p.y, path[k + 1].x, path[k + 1].z)) k++;
  return Math.atan2(path[k].x - p.x, path[k].z - p.z);
}

// Where should this bot be right now? In the objective modes that is a zone or
// a flag; otherwise it is simply "near the fight".
function aiGoal(p) {
  const ai = p.ai;
  ai.goalT -= 1 / 60;
  if (ai.goal && ai.goalT > 0) return ai.goal;
  ai.goalT = rand(2.5, 5);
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
    // The nearest enemy flag that is not already on a teammate's back.
    const far = f => Math.hypot(f.x - p.x, f.z - p.z);
    const ef = flagState.filter(f => f !== ours && f.state !== 'off' && !(f.carrier && f.carrier.team === p.team)).sort((a, b) => far(a) - far(b))[0];
    if (ef && Math.random() < 0.55) return (ai.goal = { x: ef.x, z: ef.z, y: ef.y, hot: true });
  }
  if (zones.length) {
    // Go for the cheapest point to take first, the way a person would.
    const want = zones.filter(z => z.owner !== p.team).sort((a, b) => a.effort[p.team] - b.effort[p.team]);
    const pick = want.length
      ? want[Math.random() < 0.6 ? 0 : (Math.random() * want.length) | 0]
      : zones[(Math.random() * zones.length) | 0];
    if (pick && Math.random() < 0.75) return (ai.goal = { x: pick.x + rand(-2, 2), z: pick.z + rand(-2, 2), y: pick.y, hot: true });
  }
  return null;
}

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
  const want = w.key === 'shotgun' ? Math.min(11, reach * 0.5) : w.key === 'sniper' ? 42 : Math.min(26, reach * 0.7);
  let goalH, moveWant = 0;

  if (goal) {
    const d = Math.hypot(goal.x - p.x, goal.z - p.z);
    goalH = navHeading(p, goal, dt);
    moveWant = d > 3 ? 1 : 0;
    if (tg) out.aim = leadAngle(p, tg, w);
  } else if (!tg) {
    ai.wander += dt * 0.4;
    goalH = navHeading(p, { x: Math.sin(ai.wander) * ARENA * 0.4, z: Math.cos(ai.wander) * ARENA * 0.4, y: 0 }, dt);
    moveWant = 0.5;
  } else {
    const dist = Math.hypot(tg.x - p.x, tg.z - p.z);
    const seen = !w.flat || !lineBlocked(p.x, p.y + CFG.muzzleY, p.z, tg.x, tg.y + 1, tg.z);
    out.aim = leadAngle(p, tg, w);
    if (!seen || dist > want * 1.35) {
      goalH = navHeading(p, tg, dt); moveWant = 1;        // go and find them
    } else {
      goalH = Math.atan2(tg.x - p.x, tg.z - p.z);
      moveWant = dist < want * 0.7 ? -0.8 : Math.sin(performance.now() / 900 + p.colorIdx) * 0.35;
      // Do not back into a wall or off the edge of a pier.
      const bx = p.x - Math.sin(p.h) * 3, bz = p.z - Math.cos(p.h) * 3;
      if (moveWant < 0 && !navClear(p.x, p.z, p.y, bx, bz)) moveWant = 0;
    }
  }

  // Shooting. Flat guns need a clear line; artillery is happy to lob over things.
  if (tg && phase === 'play') {
    const aimDist = Math.hypot(tg.x - p.x, tg.z - p.z);
    const aimErr = Math.abs(wrap((out.aim ?? goalH) - p.h - p.tr));
    const clear = !w.flat || !lineBlocked(p.x, p.y + CFG.muzzleY, p.z, tg.x, tg.y + 1, tg.z);
    // The sniper has to be tilted onto a target that is higher or lower.
    if (w.elev) out.elev = Math.atan2(tg.y - p.y, Math.max(1, aimDist - CFG.muzzleFwd));
    if (w.charge > 0) {
      if (p.charging) {
        out.fire = p.charge < ai.aimCharge - 0.01;
      } else if (p.cool <= 0 && aimErr < 0.07 && clear && aimDist < reach * 0.95 && aimDist > (w.flat ? 6 : 8)) {
        ai.react -= dt;
        if (ai.react <= 0) {
          ai.aimCharge = w.flat ? 1 : clamp(chargeFor(w, aimDist + rand(-2.2, 2.2), shotPitch(p, p.h + p.tr, w), tg.y - p.y), 0.05, 1);
          out.fire = true; ai.react = rand(0.25, 0.8);
        }
      }
    } else if (p.cool <= 0 && aimErr < 0.09 && clear && aimDist < reach * 0.92) {
      ai.react -= dt;
      if (ai.react <= 0) { out.fire = true; ai.react = rand(0.1, 0.45); }
    }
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
    if (p.cd.h <= 0 && p.hp < 0.5) out.use = 'h';
  }
  return out;
}
