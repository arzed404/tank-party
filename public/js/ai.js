'use strict';
// CPU tanks. They drive, take cover behind the terrain, play the objective and
// shoot with roughly the same information a player has.

function blockingObstacle(x0, z0, x1, z1) {
  const dx = x1 - x0, dz = z1 - z0, L2 = dx * dx + dz * dz || 1;
  let best = null, bestT = 2;
  const L = Math.sqrt(L2);
  for (const o of obstacles) {
    if (o.type === 'box') {
      for (let t = 0.03; t < 0.97 && t < bestT; t += 0.8 / L) {
        const px = x0 + dx * t, pz = z0 + dz * t;
        if (Math.abs(px - o.x) < o.hw + 1.1 && Math.abs(pz - o.z) < o.hd + 1.1) { best = o; bestT = t; break; }
      }
      continue;
    }
    const t = clamp(((o.x - x0) * dx + (o.z - z0) * dz) / L2, 0, 1);
    const px = x0 + dx * t, pz = z0 + dz * t;
    if (Math.hypot(o.x - px, o.z - pz) < o.r + 1.1 && t > 0.02 && t < 0.98 && t < bestT) { best = o; bestT = t; }
  }
  return best;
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
    if (d < nearD) { nearD = d; near = c; }
  }
  if (near && Math.random() < (p.hp < 0.6 ? 0.85 : 0.4)) return (ai.goal = { x: near.x, z: near.z, hot: false });
  if (match.mode === 'ctf' && MAP.zones) {
    if (p.carrying != null) { const f = MAP.zones.flags[p.team]; return (ai.goal = { x: f.x, z: f.z, hot: true }); }
    const ef = flagState[1 - p.team];
    if (Math.random() < 0.55) return (ai.goal = { x: ef.x, z: ef.z, hot: true });
  }
  if (match.mode === 'dom' && MAP.zones) {
    // Go for the cheapest point to take first, the way a person would.
    const want = zones.filter(z => z.owner !== p.team).sort((a, b) => a.effort[p.team] - b.effort[p.team]);
    const pick = want.length
      ? want[Math.random() < 0.6 ? 0 : (Math.random() * want.length) | 0]
      : zones[(Math.random() * zones.length) | 0];
    if (pick && Math.random() < 0.75) return (ai.goal = { x: pick.x + rand(-2, 2), z: pick.z + rand(-2, 2), hot: true });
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
  const want = w.key === 'shotgun' ? 11 : w.key === 'sniper' ? 42 : w.key === 'cannon' ? 24 : 26;
  let goalH, moveWant = 0;

  if (goal) {
    const d = Math.hypot(goal.x - p.x, goal.z - p.z);
    goalH = Math.atan2(goal.x - p.x, goal.z - p.z);
    moveWant = d > 4 ? 1 : 0;
    if (tg) out.aim = leadAngle(p, tg, w);
  } else if (!tg) {
    ai.wander += dt * 0.4;
    goalH = Math.atan2(Math.sin(ai.wander) * ARENA * 0.4 - p.x, Math.cos(ai.wander) * ARENA * 0.4 - p.z);
    moveWant = 0.5;
  } else {
    const dist = Math.hypot(tg.x - p.x, tg.z - p.z);
    const block = blockingObstacle(p.x, p.z, tg.x, tg.z);
    if (block && w.flat) {
      const tx = tg.x - p.x, tz = tg.z - p.z, ox = block.x - p.x, oz = block.z - p.z;
      const side = Math.sign(tx * oz - tz * ox) || 1;
      const nl = Math.hypot(tx, tz) || 1;
      const wx = block.x + (-tz / nl) * side * -(block.r + 3.4), wz = block.z + (tx / nl) * side * -(block.r + 3.4);
      goalH = Math.atan2(wx - p.x, wz - p.z); moveWant = 1;
      out.aim = leadAngle(p, tg, w);
    } else {
      goalH = Math.atan2(tg.x - p.x, tg.z - p.z);
      if (dist > want * 1.35) moveWant = 1;
      else if (dist < want * 0.7) moveWant = -0.8;
      else moveWant = Math.sin(performance.now() / 900 + p.colorIdx) * 0.35;
      out.aim = leadAngle(p, tg, w);
    }
  }

  // Shooting. Flat guns need a clear line; artillery is happy to lob over things.
  if (tg && phase === 'play') {
    const aimDist = Math.hypot(tg.x - p.x, tg.z - p.z);
    const aimErr = Math.abs(wrap((out.aim ?? goalH) - p.h - p.tr));
    const clear = !w.flat || !lineBlocked(p.x, p.y + CFG.muzzleY, p.z, tg.x, tg.y + 1, tg.z);
    if (w.charge > 0) {
      if (p.charging) {
        out.fire = p.charge < ai.aimCharge - 0.01;
        if (w.needFull) out.fire = p.charge < 0.999;
      } else if (p.cool <= 0 && aimErr < 0.07 && clear && aimDist < (w.key === 'sniper' ? 95 : 48) && aimDist > (w.flat ? 6 : 8)) {
        ai.react -= dt;
        if (ai.react <= 0) {
          ai.aimCharge = w.flat ? 1 : clamp(chargeFor(w, aimDist + rand(-2.2, 2.2), shotPitch(p, p.h + p.tr, w), tg.y - p.y), 0.05, 1);
          out.fire = true; ai.react = rand(0.25, 0.8);
        }
      }
    } else if (p.cool <= 0 && aimErr < 0.09 && clear && aimDist < (w.key === 'shotgun' ? 20 : 55)) {
      ai.react -= dt;
      if (ai.react <= 0) { out.fire = true; ai.react = rand(0.1, 0.45); }
    }
  }

  // Steering, plus a nudge around terrain the tank cannot climb.
  let steer = goalH;
  if (slopeAlong(p.x, p.z, steer) > CFG.maxClimb * 0.8 && moveWant > 0) {
    const l = slopeAlong(p.x, p.z, steer - 1.1), r = slopeAlong(p.x, p.z, steer + 1.1);
    steer += l < r ? -1.1 : 1.1;
  }
  const diff = wrap(steer - p.h);
  out.turn = clamp(diff * 3, -1, 1);
  out.move = Math.abs(diff) < 1.1 || moveWant < 0 ? moveWant : moveWant * 0.2;
  const sp = Math.hypot(p.vx, p.vz);
  if (Math.abs(out.move) > 0.5 && sp < 0.9) ai.stuck += dt; else ai.stuck = Math.max(0, ai.stuck - dt);
  if (ai.stuck > 0.8) { ai.revT = 0.7; ai.revDir = -Math.sign(out.move) || -1; ai.revTurn = Math.random() < 0.5 ? 1 : -1; ai.stuck = 0; ai.goalT = 0; }
  if (ai.revT > 0) { ai.revT -= dt; out.move = ai.revDir; out.turn = ai.revTurn; }

  if (phase === 'play') {
    const incoming = shells.some(sh => isEnemy(p, sh.owner) && sh.vy < 0 && Math.hypot(sh.x - p.x, sh.z - p.z) < 5);
    if (p.cd.h <= 0 && p.hp < 0.5) out.use = 'h';
    else if (p.cd.s <= 0 && (incoming || p.hp < 0.3)) out.use = 's';
    else if (p.cd.o <= 0 && tg && Math.hypot(tg.x - p.x, tg.z - p.z) < 40 && Math.random() < dt * 0.8) out.use = 'o';
  }
  return out;
}
