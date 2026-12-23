'use strict';
// CPU tanks. They drive, take cover behind the terrain, play the objective and
// shoot with roughly the same information a player has.

// ---------------- Finding the way ----------------
// The maps have walls, water and one-way ledges, so bots plan on a grid of the
// ground a tank can actually stand on.
const NAV = { step: 1, n: 0, min: 0, open: null, h: null, edge: null };
const NAV_DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]];
// Would the driving rules let a tank go straight from one spot to the other?
function canDrive(x0, z0, y0, x1, z1) {
  const n = Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 0.18);
  let px = x0, pz = z0, y = y0;
  for (let i = 1; i <= n; i++) {
    const x = x0 + (x1 - x0) * i / n, z = z0 + (z1 - z0) * i / n;
    if (!canStep(px, pz, x, z, y)) return false;
    px = x; pz = z; y = groundHeight(x, z);
  }
  return true;
}
function buildNav() {
  NAV.min = -ARENA; NAV.n = Math.ceil(ARENA * 2 / NAV.step) + 1;
  const n = NAV.n, open = NAV.open = new Uint8Array(n * n), h = NAV.h = new Float32Array(n * n);
  const reach = ARENA - CFG.tankR;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = NAV.min + i * NAV.step, z = NAV.min + j * NAV.step, k = j * n + i;
    if (MAP.shape === 'circle' ? Math.hypot(x, z) > reach : Math.abs(x) > reach || Math.abs(z) > reach) continue;
    const y = h[k] = groundHeight(x, z);
    if (y < CFG.floor || wallPush(x, z, y) || voidPush(x, z)) continue;
    let blocked = false;
    for (const o of obstacles) {
      if (o.top < y + 0.35 || o.base > y + 2) continue;
      if (insideObstacle(o, x, z, CFG.tankR - 0.1)) { blocked = true; break; }
    }
    if (!blocked) open[k] = 1;
  }
  // Which neighbours each cell leads to. It is one-way: you can drop, not climb.
  const edge = NAV.edge = new Uint8Array(n * n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const k = j * n + i;
    if (!open[k]) continue;
    NAV_DIRS.forEach(([di, dj], d) => {
      const a = i + di, b = j + dj;
      if (a < 0 || b < 0 || a >= n || b >= n || !open[b * n + a]) return;
      if (di && dj && (!open[j * n + a] || !open[b * n + i])) return;
      if (canDrive(NAV.min + i, NAV.min + j, h[k], NAV.min + a, NAV.min + b)) edge[k] |= 1 << d;
    });
  }
}
const navCell = v => clamp(Math.round((v - NAV.min) / NAV.step), 0, NAV.n - 1);
// The nearest cell a tank can stand in, preferring one on the same level.
function navNearest(x, z, y) {
  const n = NAV.n, ci = navCell(x), cj = navCell(z);
  let best = -1, bd = 1e9;
  for (let r = 0; r <= 5 && best < 0; r++) for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) {
    const i = ci + di, j = cj + dj;
    if (i < 0 || j < 0 || i >= n || j >= n || !NAV.open[j * n + i]) continue;
    const d = Math.hypot(NAV.min + i - x, NAV.min + j - z) + Math.abs(NAV.h[j * n + i] - y) * 3;
    if (d < bd) { bd = d; best = j * n + i; }
  }
  return best;
}
// Is the straight line between two spots clear, all the way, for a whole tank?
// Both edges of the hull are checked as well as the middle, so a short cut never
// clips the end of a wall.
function navClear(x0, z0, y0, x1, z1) {
  const L = Math.hypot(x1 - x0, z1 - z0), steps = Math.ceil(L / 0.5);
  if (!steps) return true;
  const ox = -(z1 - z0) / L * 0.45, oz = (x1 - x0) / L * 0.45;
  for (let i = 1; i <= steps; i++) {
    const x = x0 + (x1 - x0) * i / steps, z = z0 + (z1 - z0) * i / steps;
    for (let side = -1; side <= 1; side++)
      if (!NAV.open[navCell(z + oz * side) * NAV.n + navCell(x + ox * side)]) return false;
  }
  return canDrive(x0, z0, y0, x1, z1);
}
// A* across the grid. Returns waypoints from the start to the goal, or null.
function navPath(from, to) {
  const n = NAV.n, start = navNearest(from.x, from.z, from.y), goal = navNearest(to.x, to.z, to.y);
  if (start < 0 || goal < 0) return null;
  const g = new Float32Array(n * n).fill(Infinity), came = new Int32Array(n * n).fill(-1);
  const gi = goal % n, gj = (goal / n) | 0;
  const heur = k => { const di = Math.abs(k % n - gi), dj = Math.abs(((k / n) | 0) - gj); return Math.max(di, dj) + 0.41 * Math.min(di, dj); };
  const heap = [];                                   // [priority, cell], smallest first
  const push = (f, k) => {
    let i = heap.push([f, k]) - 1;
    while (i > 0) { const up = (i - 1) >> 1; if (heap[up][0] <= f) break; heap[i] = heap[up]; i = up; }
    heap[i] = [f, k];
  };
  const pop = () => {
    const top = heap[0], last = heap.pop();
    if (heap.length) {
      let i = 0;
      for (;;) {
        let c = i * 2 + 1;
        if (c >= heap.length) break;
        if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++;
        if (heap[c][0] >= last[0]) break;
        heap[i] = heap[c]; i = c;
      }
      heap[i] = last;
    }
    return top;
  };
  g[start] = 0; push(heur(start), start);
  let found = false;
  while (heap.length) {
    const [f, k] = pop();
    if (k === goal) { found = true; break; }
    if (f - heur(k) > g[k] + 0.001) continue;
    const ways = NAV.edge[k];
    for (let d = 0; d < 8; d++) {
      if (!(ways & (1 << d))) continue;
      const m = k + NAV_DIRS[d][0] + NAV_DIRS[d][1] * n;
      const cost = g[k] + (d > 3 ? 1.414 : 1);
      if (cost < g[m]) { g[m] = cost; came[m] = k; push(cost + heur(m), m); }
    }
  }
  if (!found) return null;
  const out = [];
  for (let k = goal; k >= 0 && k !== start; k = came[k]) out.push({ x: NAV.min + (k % n) * NAV.step, z: NAV.min + ((k / n) | 0) * NAV.step });
  return out.reverse();
}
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
    if (d < nearD) { nearD = d; near = c; }
  }
  if (near && Math.random() < (p.hp < 0.6 ? 0.85 : 0.4)) return (ai.goal = { x: near.x, z: near.z, y: near.y, hot: false });
  if (match.mode === 'ctf' && MAP.zones) {
    if (p.carrying != null) { const f = MAP.zones.flags[p.team]; return (ai.goal = { x: f.x, z: f.z, y: 0, hot: true }); }
    const ef = flagState[1 - p.team];
    if (Math.random() < 0.55) return (ai.goal = { x: ef.x, z: ef.z, y: ef.y, hot: true });
  }
  if (match.mode === 'dom' && MAP.zones) {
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
    if (p.strikeAim && tg) {
      ai.strikeT -= dt;
      if (ai.strikeT <= 0) { moveStrikeAim(p, tg.x + tg.vx * 1.2 + rand(-2.5, 2.5), tg.z + tg.vz * 1.2 + rand(-2.5, 2.5)); out.call = true; }
    }
    // Get out from under an air strike.
    const danger = strikes.find(k => k.t < k.until && Math.hypot(k.x - p.x, k.z - p.z) < STRIKE_RADIUS + 1.5 && k.owner !== p && !(match.teams && k.team === p.team));
    if (danger) {
      const away = wrap(Math.atan2(p.x - danger.x, p.z - danger.z) - p.h);
      out.turn = clamp(away * 3, -1, 1); out.move = Math.abs(away) < 1.6 ? 1 : -1;
    }
    if (p.cd.h <= 0 && p.hp < 0.5) out.use = 'h';
  }
  return out;
}
