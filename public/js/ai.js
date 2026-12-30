'use strict';
// CPU tanks. They are here to fight: whoever is in reach comes first, then the
// objective, and a crate only if it lies on the way. They drive, take cover and shoot
// with roughly the same information a player has.

// ---------------- Finding the way ----------------
// Which way to drive to get to `dest`: straight there if nothing is in the way,
// otherwise along a planned route, cutting every corner that can be cut. With a
// `foe`, by the way that shows them the least of you. `ai.ease` is how fast to take it.
function navHeading(p, dest, dt, foe) {
  const ai = p.ai;
  ai.ease = 1;
  // A tank slides on for a moment when it turns, so they steer from where that takes them.
  const to = q => { const far = Math.hypot(q.x - p.x, q.z - p.z) > 1.6 ? 1 / CFG.accelK : 0; return Math.atan2(q.x - p.x - p.vx * far, q.z - p.z - p.vz * far); };
  if (!foe && navClear(p.x, p.z, p.y, dest.x, dest.z)) { ai.path = null; return to(dest); }
  ai.pathT -= dt;
  if (!ai.path || ai.pathT <= 0 || Math.hypot(dest.x - ai.pathTo.x, dest.z - ai.pathTo.z) > 3) {
    ai.path = navPath(p, dest, foe); ai.pathTo = { x: dest.x, z: dest.z }; ai.pathT = rand(0.8, 1.4);
  }
  const path = ai.path;
  if (!path || !path.length) return to(dest);
  // One it has come close to is done with, unless there is something between it and the next.
  while (path.length > 1) {
    const d = Math.hypot(path[0].x - p.x, path[0].z - p.z);
    if (d > 1.3 || (d > 0.7 && !navClear(p.x, p.z, p.y, path[1].x, path[1].z))) break;
    path.shift();
  }
  let k = 0;
  while (k + 1 < Math.min(path.length, foe ? 5 : 14) && navClear(p.x, p.z, p.y, path[k + 1].x, path[k + 1].z)) k++;
  // Round a sharp corner beside a drop they take their time.
  const q = path[k], on = path[k + 2];
  if (on && NAV.brink[navCell(q.z) * NAV.n + navCell(q.x)] && Math.hypot(q.x - p.x, q.z - p.z) < 2.6 && (on.x - q.x) * p.vx + (on.z - q.z) * p.vz < 1.4 * Math.hypot(p.vx, p.vz)) ai.ease = 0.45;
  return to(q);
}

// ---------------- Who to fight ----------------
// The nearest one, only that somebody in plain sight comes before somebody behind a
// house, whoever has just hit it before the others, and a thief with its own flag before
// anybody. And not all of them on the same tank.
function aiTarget(p, live, dt) {
  const ai = p.ai, old = ai.target;
  ai.retarget -= dt; ai.hurtT -= dt;
  if (old && old.alive && ai.retarget > 0 && live.includes(old) && isEnemy(p, old)) return old;
  ai.retarget = rand(0.7, 1.3);
  const ours = flagState[p.team];
  let best = null, least = 1e9;
  for (const t of live) {
    if (!t.alive || !isEnemy(p, t)) continue;
    let d = Math.hypot(t.x - p.x, t.z - p.z);
    if (lineBlocked(p.x, p.y + CFG.muzzleY, p.z, t.x, t.y + 1, t.z)) d += 14;
    if (ai.hurtT > 0 && t === ai.hurtBy) d -= 12;
    if (ours && ours.carrier === t) d -= 30;
    if (t === old) d -= 4;                                   // no dithering between two of them
    if (rule().prey) d -= rule().prey(t);
    for (const q of live) if (q !== p && q.ai && q.alive && q.ai.target === t) d += 7;
    if (d < least) { least = d; best = t; }
  }
  return (ai.target = best);
}

// Which way to run from these: to where they are furthest, with a way on from there. They
// make up their mind a few times a second, and stick with it as long as it is any good.
function fleeWay(p, foes, dt) {
  const ai = p.ai;
  ai.fleeT = (ai.fleeT || 0) - dt;
  if (ai.fleeT > 0 && navClear(p.x, p.z, p.y, p.x + Math.sin(ai.flee) * 4, p.z + Math.cos(ai.flee) * 4)) return ai.flee;
  ai.fleeT = rand(0.25, 0.45);
  const near = (x, z) => Math.min(...foes.map(f => Math.hypot(f.x + f.vx * 0.4 - x, f.z + f.vz * 0.4 - z)));
  const far = (x, z, y, h, most) => { let d = 0; while (d < most && navClear(x, z, y, x + Math.sin(h) * (d + 3), z + Math.cos(h) * (d + 3))) d += 3; return d; };
  let best = ai.flee == null ? p.h : ai.flee, top = -1e9;
  for (let i = 0; i < 16; i++) {
    const h = i * TAU / 16, d = far(p.x, p.z, p.y, h, 12);
    if (!d) continue;
    const x = p.x + Math.sin(h) * d, z = p.z + Math.cos(h) * d, y = groundHeight(x, z);
    // How much room there is once it is there: no running into a corner.
    let on = 0; for (let j = 0; j < 8; j++) { const a = j * TAU / 8, e = far(x, z, y, a, 9); if (e) on = Math.max(on, near(x + Math.sin(a) * e, z + Math.cos(a) * e)); }
    const v = near(x, z) * 1.1 + Math.min(40, on) + d * 0.35 + Math.cos(h - best) * 2.5 + near(p.x + Math.sin(h) * 3, p.z + Math.cos(h) * 3) * 1.4;
    if (v > top) { top = v; ai.flee = h; }
  }
  return ai.flee == null ? p.h : ai.flee;
}

// ---------------- What to do ----------------
// How far it is to drive somewhere.
function driveTo(p, q) {
  if (navClear(p.x, p.z, p.y, q.x, q.z)) return Math.hypot(q.x - p.x, q.z - p.z);
  let n = 0, x = p.x, z = p.z;
  for (const s of navPath(p, q) || []) { n += Math.hypot(s.x - x, s.z - z); x = s.x; z = s.z; }
  return n || 1e9;
}
// A crate is worth a small detour, never a journey: one close by, more or less on the way
// to `dest`, that nobody else is about to reach, and only with nothing in hand already.
// Badly hurt they go further for the patch-up. In a fight it has to lie at their feet.
function aiCrate(p, live, dest, fight) {
  if (p.ai.crateT > 0 || p.next || p.rapid || p.strike) return null;
  const hurt = p.hp < 0.45;
  let best = null, least = fight ? 7 : hurt ? 26 : 15;
  for (const c of crates) {
    const d = Math.hypot(c.x - p.x, c.z - p.z);
    if (!c.landed || d > least || c.left < d / 5 || (c.kind === 'shield' && p.shieldHold)) continue;
    if (dest && d + Math.hypot(dest.x - c.x, dest.z - c.z) - Math.hypot(dest.x - p.x, dest.z - p.z) > (hurt ? 24 : 9)) continue;
    if (live.some(t => t !== p && t.alive && Math.hypot(t.x - c.x, t.z - c.z) < d * 0.8)) continue;
    least = d; best = c;
  }
  return best && driveTo(p, best) < least * 1.6 + 3 ? best : null;
}
// Where this one is off to when nobody is in its reach: its job in this mode, or a crate
// on the way there. Null is "find somebody to fight".
function aiGoal(p, live, tg, fight, dt) {
  const ai = p.ai, g = ai.goal;
  ai.goalT -= dt; ai.crateT -= dt;
  // Somebody was quicker, or somebody is there to fight: never mind the crate, and it
  // does not look for the next one straight away either.
  if (g && g.crate && (!crates.includes(g.crate) || (fight && Math.hypot(g.x - p.x, g.z - p.z) > 7))) { ai.goal = null; ai.goalT = 0; ai.crateT = rand(7, 12); }
  if (g && g.over && g.over()) ai.goal = null, ai.goalT = 0;
  if (ai.goalT > 0) return ai.goal;
  const job = aiJob(p, ai.goal), c = p.carrying == null && aiCrate(p, live, job || tg, fight);
  ai.goal = c ? { x: c.x, z: c.z, y: c.y, crate: c } : job;
  ai.goalT = ai.goal ? rand(2.5, 5) : rand(0.6, 1.4);
  return ai.goal;
}
// What the mode asks of it: a flag, a point to hold, or nothing but the fight.
function aiJob(p, last) {
  if (rule().job) return rule().job(p, last);
  if (flagState.length) {
    const ours = flagState[p.team], side = liveTanks().filter(t => t.alive && t.team === p.team);
    if (p.carrying != null) {
      // Home with it. It only counts with our own on its stand, so if that is
      // lying loose nearby, or there is nobody with free hands to fetch it, get it first.
      const alone = !side.some(t => t !== p && t.carrying == null);
      const fetch = ours.state !== 'home' && (alone || (ours.state === 'dropped' && Math.hypot(ours.x - p.x, ours.z - p.z) < 35));
      const at = fetch ? ours : ours.home;
      return { x: at.x, z: at.z, y: at.y };
    }
    // Ours is out there somewhere: nobody scores until it is back, least of all the one
    // who is waiting at home with theirs.
    if (ours.state !== 'home' && Math.random() < (side.some(t => t.carrying != null) ? 0.9 : 0.5)) return { x: ours.x, z: ours.z, y: ours.y };
    // With enough of them about, one stays behind to look after it.
    if (side.length > 2 && side[side.length - 1] === p && ours.state === 'home' && Math.random() < 0.7)
      return { x: ours.home.x + rand(-5, 5), z: ours.home.z + rand(-5, 5), y: ours.home.y, near: 3 };
    // The nearest enemy flag that is not already on a teammate's back.
    const far = f => Math.hypot(f.x - p.x, f.z - p.z);
    const ef = flagState.filter(f => f !== ours && f.state !== 'off' && !(f.carrier && f.carrier.team === p.team)).sort((a, b) => far(a) - far(b))[0];
    if (ef && Math.random() < 0.65) return { x: ef.x, z: ef.z, y: ef.y };
  }
  if (zones.length) {
    // On the way to a point that is still not ours: see it through. They are a
    // long drive apart, and turning back halfway takes nothing.
    if (last && last.zone && last.zone.owner !== p.team && zones.includes(last.zone) && Math.random() < 0.85) return last;
    // The cheapest one to take: a short drive and a quick capture, and not one a
    // teammate is already on the way to.
    const mates = liveTanks().filter(t => t !== p && t.alive && t.team === p.team);
    const cost = z => Math.hypot(z.x - p.x, z.z - p.z) + z.effort[p.team] * 14 + 24 * mates.filter(t => (t.ai && t.ai.goal && t.ai.goal.zone === z) || Math.hypot(t.x - z.x, t.z - z.z) < z.r).length + rand(0, 18);
    const want = zones.filter(z => z.owner !== p.team).map(z => [cost(z), z]).sort((a, b) => a[0] - b[0]);
    const pick = want.length ? want[0][1] : zones[(Math.random() * zones.length) | 0];
    if (Math.random() < 0.8) return { x: pick.x + rand(-2, 2), z: pick.z + rand(-2, 2), y: pick.y, zone: pick, near: 3 };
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
// shifts while it reloads, then stops and takes aim. On a point they are holding (`keep`)
// they do all that without stepping off it. Returns heading and speed.
function aiDuel(p, tg, w, dist, want, dt, keep) {
  const ai = p.ai, to = Math.atan2(tg.x - p.x, tg.z - p.z);
  if (w.key === 'sniper' && p.cool < 0.9 && dist > 9) return [p.h, 0];
  ai.sideT -= dt;
  const far = keep ? 2.2 : 4;
  const clear = h => { const x = p.x + Math.sin(h) * far, z = p.z + Math.cos(h) * far; return (!keep || Math.hypot(x - keep.x, z - keep.z) < keep.r) && navClear(p.x, p.z, p.y, x, z); };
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
const AIM_TIME = { cannon: 0.25, shotgun: 0.15, sniper: 0.8, artillery: 0.3, claws: 0.1 };
const AIM_NEAR = { shotgun: 9.5, claws: 6.4 };
const AIM_REST = { shotgun: [0.2, 0.6], sniper: [0.25, 0.65], artillery: [0.2, 0.8] };

// The gun on somebody, or on something that moves about like them.
function aiLook(p, tg, w, out, dt) {
  const dist = Math.max(0.5, Math.hypot(tg.x - p.x, tg.z - p.z)), seen = !w.flat || !lineBlocked(p.x, p.y + CFG.muzzleY, p.z, tg.x, tg.y + 1, tg.z);
  out.aim = aiAim(p, tg, w, dist, seen, dt);
  return { dist, seen };
}
// Shooting. Flat guns need a clear line; artillery is happy to lob over things. `near` is
// from how close it is worth a shell.
function aiShoot(p, tg, w, dist, clear, out, dt, near) {
  if (phase !== 'play') return;
  const ai = p.ai, reach = gunReach(w), aimErr = Math.abs(wrap(out.aim - p.h - p.tr));
  // The sniper has to be tilted onto a target that is higher or lower.
  if (w.elev) out.elev = Math.atan2(tg.y - p.y, Math.max(1, dist - CFG.muzzleFwd));
  if (w.charge > 0) {
    // Laid the way a person lays it: the ring goes down where it is wanted and
    // the shell follows, without a gauge to fill up first.
    out.lob = null;
    if (p.cool <= 0 && aimErr < 0.06 && ai.track >= AIM_TIME[w.key] && ai.far < reach * 0.98 && ai.far > lobReach()[0]) {
      ai.react -= dt;
      if (ai.react <= 0) { out.shot = { ang: p.h + p.tr, dist: ai.far }; ai.react = rand(...AIM_REST.artillery); }
    }
  } else if (p.cool <= 0 && aimErr < 0.05 && clear && ai.track >= AIM_TIME[w.key] && dist < (near || AIM_NEAR[w.key] || reach * 0.92)) {
    // Once they are at it they keep the trigger down. A sniper aims every shot.
    ai.react -= dt;
    if (ai.react <= 0) { out.fire = true; const rest = AIM_REST[w.key]; if (rest) ai.react = rand(...rest); }
  } else if (!clear) ai.react = rand(0.15, 0.4);
}
function aiGun(p, tg, w, out, dt, near) { const { dist, seen } = aiLook(p, tg, w, out, dt); aiShoot(p, tg, w, dist, seen, out, dt, near); }

// Off that way. `through`: right into whoever is there.
function aiMove(p, out, goalH, mag, live, dt, through) {
  const ai = p.ai;
  // Somebody in the way, friend, foe or wreck: pass them on one side. Head-on,
  // both pick the same hand, so they get by instead of locking horns.
  if (mag > 0 && !through) for (const q of live) {
    if (q === p || Math.abs(q.y - p.y) > 1.5) continue;
    const dx = q.x - p.x, dz = q.z - p.z;
    if (dx * dx + dz * dz > 20) continue;
    const off = wrap(Math.atan2(dx, dz) - goalH);
    if (Math.abs(off) < 0.75) { goalH = wrap(goalH + (off > 0.25 ? -0.9 : 0.9)); break; }
  }
  // They drive as people do: off at once in the direction they want, hull or no hull.
  const drive = (h, mag) => Object.assign(out, steer(p, h, mag));
  drive(goalH, mag);
  // Stuck is judged by ground covered, not by the speed it thinks it has: a tank
  // wedged against something can read as moving while it goes nowhere.
  if (mag > 0.44) ai.stuck += dt;
  ai.checkT += dt;
  if (ai.checkT >= 0.9) {
    if (ai.stuck > 0.6 && Math.hypot(p.x - ai.cx, p.z - ai.cz) < 0.8) {
      ai.revT = rand(0.5, 0.9); ai.revWay = wrap(goalH + Math.PI + rand(-1.1, 1.1)); ai.goalT = 0; ai.path = null;
    }
    ai.stuck = 0; ai.checkT = 0; ai.cx = p.x; ai.cz = p.z;
  }
  if (ai.revT > 0) { ai.revT -= dt; drive(ai.revWay, 1); }
  if (phase !== 'play') return;
  // Get out from under an air strike, once there is a shell in the air to see.
  const danger = strikes.find(k => strikeSeen(k) && Math.hypot(k.x - p.x, k.z - p.z) < STRIKE_RADIUS + 2 && k.owner !== p && !(match.teams && k.team === p.team));
  if (danger) drive(Math.atan2(p.x - danger.x, p.z - danger.z), 1);
  // And away from a black hole, straight out, for as long as it is open.
  const hole = holes.find(h => h.t < HOLE.life && Math.hypot(h.x - p.x, h.z - p.z) < HOLE.reach + 1);
  if (hole) drive(Math.atan2(p.x - hole.x, p.z - hole.z), 1);
  if (p.cd.h <= 0 && p.hp < 0.5) out.use = 'h';
}

function aiControl(p, dt) {
  const ai = p.ai, out = { move: 0, turn: 0, fire: false };
  const w = weaponOf(p);
  const live = liveTanks(), tg = aiTarget(p, live, dt);
  // Preferred range depends on the gun: the shotgun wants to be in your face.
  // Sit at a range this gun can actually shoot from, not a number typed out by
  // hand: shorten a gun's reach and the bots close in to match it.
  const reach = gunReach(w);
  const want = w.key === 'shotgun' ? reach * 0.42 : w.key === 'sniper' ? 42 : Math.min(26, reach * 0.7);
  let goalH, moveWant = 0;
  ai.ease = 1;

  const { dist, seen } = tg ? aiLook(p, tg, w, out, dt) : { dist: 0, seen: false };

  // Somebody in front of the gun comes before the errand. Only a tank with a flag on its
  // back drives on, or one that is as good as there - and after a few seconds of it they
  // remember what they came for.
  const fight = seen && dist < Math.min(45, reach * 1.1), goal = aiGoal(p, live, tg, fight, dt);
  const left = goal ? Math.hypot(goal.x - p.x, goal.z - p.z) : 0;
  // On a point, or waiting at home with a flag: they fight from where they are.
  const keep = !goal ? null : goal.zone && left < goal.zone.r - 0.5 ? goal.zone : p.carrying != null && left < 4 ? { x: goal.x, z: goal.z, r: 5 } : null;
  ai.brawl = fight ? ai.brawl + dt : Math.max(0, ai.brawl - dt * 2);
  if (goal && !(keep && fight) && (!fight || p.carrying != null || left < (goal.crate ? 7 : 10) || ai.brawl > 7)) {
    goalH = navHeading(p, goal, dt);
    moveWant = left > (goal.near || 0.6) ? 1 : 0;
  } else if (!tg) {
    ai.wander += dt * 0.4;
    goalH = navHeading(p, { x: Math.sin(ai.wander) * ARENA * 0.4, z: Math.cos(ai.wander) * DEEP * 0.4, y: 0 }, dt);
    moveWant = 0.5;
  } else {
    const hide = w.flat || keep ? null : aiCover(p, tg, reach, dt);
    if (hide) {
      goalH = navHeading(p, hide, dt, tg);
      moveWant = Math.hypot(hide.x - p.x, hide.z - p.z) > 1.5 ? 1 : 0;
    } else if (!keep && (!seen || dist > want * 1.35)) {
      // Go and find them, from behind something if they could hit us on the way.
      goalH = navHeading(p, tg, dt, w.key !== 'sniper' && dist > reach * 0.8 ? tg : null); moveWant = 1;
    } else [goalH, moveWant] = aiDuel(p, tg, w, dist, want, dt, keep);
  }

  // A sniper taking aim shows its line, the same as a person's does. Whoever it
  // is lying across has about a second to get out of the way.
  p.laser = w.key === 'sniper' && !!tg && seen && p.cool < 0.6 && phase === 'play';

  if (tg) aiShoot(p, tg, w, dist, seen, out, dt);
  aiMove(p, out, goalH, moveWant * ai.ease, live, dt);
  if (phase === 'play') {
    // A strike in hand goes on whoever they are fighting, roughly where that
    // tank will be by the time the shells land.
    if (p.strike && tg) {
      ai.strikeT -= dt;
      if (ai.strikeT <= 0) out.call = { x: tg.x + tg.vx * 1.2 + rand(-2.5, 2.5), z: tg.z + tg.vz * 1.2 + rand(-2.5, 2.5) };
    }
  }
  return out;
}
