'use strict';
// Where a tank can get to. The driving rules (walls, water, one-way ledges) are
// turned into a grid once per arena. Bots plan their routes on it, and team
// spawns and supply crates only ever go where it says every tank can drive.

// ---------------- The grid ----------------
// `open` cells can be stood in, `edge` says which neighbours each one leads to,
// `home` marks the ones every spawn can drive to and drive back from, and `brink` the
// ones a tank might fall off: 2 right beside a drop, 1 one step away from it.
const NAV = { step: 1, n: 0, min: 0, open: null, h: null, edge: null, home: null, brink: null, spawns: {}, starts: [], drops: [] };
const NAV_DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]];
// Would the driving rules let a tank go straight from one spot to the other? They let it
// drop off a ledge; with `keep` that does not count.
function canDrive(x0, z0, y0, x1, z1, keep) {
  const n = Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 0.18);
  let px = x0, pz = z0, y = y0;
  for (let i = 1; i <= n; i++) {
    const x = x0 + (x1 - x0) * i / n, z = z0 + (z1 - z0) * i / n;
    if (!canStep(px, pz, x, z, y)) return false;
    const g = groundHeight(x, z);
    if (keep && g < y - 0.5) return false;
    px = x; pz = z; y = g;
  }
  return true;
}
function buildNav() {
  NAV.min = -ARENA; NAV.n = Math.ceil(ARENA * 2 / NAV.step) + 1; NAV.home = null;
  const n = NAV.n, open = NAV.open = new Uint8Array(n * n), h = NAV.h = new Float32Array(n * n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = NAV.min + i * NAV.step, z = NAV.min + j * NAV.step, k = j * n + i;
    if (edgeDist(x, z) > -CFG.tankR) continue;
    const y = h[k] = groundHeight(x, z);
    if (y < CFG.floor || wallPush(x, z, y) || voidPush(x, z)) continue;
    let blocked = false;
    for (const o of obstaclesNear(x, z)) {
      if (o.top < y + 0.35 || o.base > y + 2) continue;
      if (insideObstacle(o, x, z, CFG.tankR - 0.1)) { blocked = true; break; }
    }
    if (!blocked) open[k] = 1;
  }
  // Which neighbours each cell leads to. It is one-way: you can drop, not climb.
  const edge = NAV.edge = new Uint8Array(n * n), brink = NAV.brink = new Uint8Array(n * n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const k = j * n + i;
    if (!open[k]) continue;
    NAV_DIRS.forEach(([di, dj], d) => {
      const a = i + di, b = j + dj;
      if (a < 0 || b < 0 || a >= n || b >= n) return;
      if (h[b * n + a] < h[k] - 0.7) brink[k] = 2;
      if (!open[b * n + a]) return;
      if (di && dj && (!open[j * n + a] || !open[b * n + i])) return;
      if (canDrive(NAV.min + i, NAV.min + j, h[k], NAV.min + a, NAV.min + b)) edge[k] |= 1 << d;
    });
  }
  for (let k = n + 1; k < n * n - n - 1; k++) if (open[k] && !brink[k] && NAV_DIRS.some(([di, dj]) => brink[k + di + dj * n] > 1)) brink[k] = 1;
}
const navCell = v => clamp(Math.round((v - NAV.min) / NAV.step), 0, NAV.n - 1);
// The nearest cell a tank can stand in: rather one on the same level than one up on the
// ramp beside it, and rather one with a way out than a nook it has squeezed into.
function navNearest(x, z, y) {
  const n = NAV.n, ci = navCell(x), cj = navCell(z);
  let best = -1, bd = 1e9;
  for (let r = 0; r <= 6 && r - 0.5 < bd; r++) for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) {
    if (Math.abs(di) < r && Math.abs(dj) < r) continue;                // those were looked at before
    const i = ci + di, j = cj + dj, k = j * n + i;
    if (i < 0 || j < 0 || i >= n || j >= n || !NAV.open[k]) continue;
    const d = Math.hypot(NAV.min + i - x, NAV.min + j - z) + Math.abs(NAV.h[k] - y) * 3 + (NAV.home && !NAV.home[k] ? 3 : 0);
    if (d < bd) { bd = d; best = k; }
  }
  return best;
}
// Is the straight line between two spots clear, all the way, for a whole tank?
// Both edges of the hull are checked as well as the middle, so a short cut never
// clips the end of a wall or runs along the edge of a deck.
function navClear(x0, z0, y0, x1, z1) {
  const L = Math.hypot(x1 - x0, z1 - z0), steps = Math.ceil(L / 0.5);
  if (!steps) return true;
  const ox = -(z1 - z0) / L * 0.45, oz = (x1 - x0) / L * 0.45;
  for (let i = 1; i <= steps; i++) {
    const x = x0 + (x1 - x0) * i / steps, z = z0 + (z1 - z0) * i / steps;
    const y = NAV.h[navCell(z) * NAV.n + navCell(x)];
    for (let side = -1; side <= 1; side++) {
      const k = navCell(z + oz * side) * NAV.n + navCell(x + ox * side);
      if (!NAV.open[k] || NAV.h[k] < y - 0.7) return false;
    }
  }
  return canDrive(x0, z0, y0, x1, z1, true);
}
// Which ground somebody can see, and so shoot at: worked out four metres at a
// time, as it is asked for, and good for a second or so.
const EYE = { step: 4, keep: 1.2 }, EXPOSED = 2.4;
const eyes = new Map();
function eyeOf(q) {
  const now = performance.now() / 1000;
  let e = eyes.get(q);
  if (!e || now - e.at > EYE.keep || e.map !== MAP) {
    const m = Math.ceil(ARENA * 2 / EYE.step) + 1;
    eyes.set(q, e = { at: now, map: MAP, m, x: q.x, y: q.y + CFG.muzzleY, z: q.z, seen: new Int8Array(m * m) });
  }
  return e;
}
function inSight(e, x, z, y) {
  const k = Math.floor((z + ARENA) / EYE.step) * e.m + Math.floor((x + ARENA) / EYE.step);
  if (!e.seen[k]) {
    const dx = x - e.x, dz = z - e.z, n = Math.ceil(Math.hypot(dx, dz) / 0.9);
    let hid = false;
    for (let i = 1; i < n && !hid; i++) {
      const t = i / n, px = e.x + dx * t, pz = e.z + dz * t, py = lerp(e.y, y + 1, t);
      hid = py < groundHeight(px, pz) || !!obstacleAt(px, py, pz);
    }
    e.seen[k] = hid ? 1 : 2;
  }
  return e.seen[k] === 2;
}
// A* across the grid. Returns waypoints from the start to the goal, or null.
// With a `foe` given, ground in that tank's sight counts for more than its
// length, so the way round behind cover is taken where it is not much longer.
function navPath(from, to, foe) {
  const eye = foe ? eyeOf(foe) : null;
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
      const step = (d > 3 ? 1.414 : 1) * (NAV.brink[m] > 1 ? 2 : 1);
      const cost = g[k] + (eye && inSight(eye, NAV.min + (m % n) * NAV.step, NAV.min + ((m / n) | 0) * NAV.step, NAV.h[m]) ? step * EXPOSED : step);
      if (cost < g[m] - 1e-3) { g[m] = cost; came[m] = k; push(cost + heur(m), m); }
    }
  }
  if (!found) return null;
  const out = [];
  for (let k = goal; k >= 0 && k !== start; k = came[k]) out.push({ x: NAV.min + (k % n) * NAV.step, z: NAV.min + ((k / n) | 0) * NAV.step });
  return out.reverse();
}

// Every cell that can be driven to from `start` - or, going `back`, every cell
// that can drive to it. They differ, because a ledge only goes one way.
function navFlood(start, back) {
  const n = NAV.n, seen = new Uint8Array(n * n), todo = [start];
  seen[start] = 1;
  while (todo.length) {
    const k = todo.pop(), i = k % n, j = (k / n) | 0;
    for (let d = 0; d < 8; d++) {
      const [di, dj] = NAV_DIRS[d], a = back ? i - di : i + di, b = back ? j - dj : j + dj;
      if (a < 0 || b < 0 || a >= n || b >= n) continue;
      const m = b * n + a;
      if (seen[m] || !(NAV.edge[back ? m : k] & (1 << d))) continue;
      seen[m] = 1; todo.push(m);
    }
  }
  return seen;
}

// ---------------- Where things are put ----------------
// Called once per arena, on the screen that runs the game.
function buildSpots() {
  const s = ffaSpawn(0), at = navNearest(s.x, s.z, groundHeight(s.x, s.z));
  const out = navFlood(at, false), back = navFlood(at, true);
  NAV.home = out.map((v, k) => v & back[k]);
  buildStarts();
  buildTeamSpots();
  buildDropSpots();
}

// Each side starts fanned out in front of its base. A place in the fan with
// something standing on it moves to the nearest clear ground. The other places a
// side comes back to (`posts`) get half a fan each.
const FAN = [[0, 0], [-4.5, 3], [4.5, 3], [-4.5, -3], [4.5, -3], [0, 6], [-8, 0], [8, 0]];
function fanSpot(b, i) {
  const [u, v] = FAN[i % FAN.length], s = Math.sin(b.a), c = Math.cos(b.a);
  return { x: b.x + u * c - v * s, z: b.z + u * s + v * c, h: b.a };
}
function buildTeamSpots() {
  NAV.spawns = {};
  const n = NAV.n;
  const around = (b, places) => {
    const y = groundHeight(b.x, b.z), taken = [];
    const free = (x, z, gap) => taken.every(q => Math.hypot(q.x - x, q.z - z) >= gap);
    for (let i = 0; i < places; i++) {
      const want = fanSpot(b, i), k = navCell(want.z) * n + navCell(want.x);
      if (NAV.home[k] && Math.abs(NAV.h[k] - y) < 0.5 && free(want.x, want.z, 3)) { taken.push(want); continue; }
      let best = null, bd = 1e9;
      for (let q = 0; q < n * n; q++) {
        if (!NAV.home[q] || Math.abs(NAV.h[q] - y) > 0.5) continue;
        const x = NAV.min + q % n, z = NAV.min + ((q / n) | 0), d = Math.hypot(x - want.x, z - want.z) + Math.hypot(x - b.x, z - b.z) * 0.6;
        if (d < bd && free(x, z, 3.8)) { bd = d; best = { x, z, h: b.a }; }
      }
      taken.push(best || want);
    }
    return taken;
  };
  for (const count in MAP.zones) {
    const side = teamLayout(+count);
    findPosts(side);
    NAV.spawns[count] = side.bases.map(b => Object.assign(around(b, FAN.length), { posts: b.posts.map(([x, z]) => around({ x, z, a: b.a }, 4)) }));
  }
}
// How many steps it is from `start` to everywhere else.
function navSteps(start) {
  const n = NAV.n, far = new Uint16Array(n * n).fill(65535);
  let ring = [start];
  far[start] = 0;
  for (let s = 1; ring.length; s++) {
    const next = [];
    for (const k of ring) for (let d = 0; d < 8; d++) {
      if (!(NAV.edge[k] & (1 << d))) continue;
      const m = k + NAV_DIRS[d][0] + NAV_DIRS[d][1] * n;
      if (far[m] === 65535) { far[m] = s; next.push(m); }
    }
    ring = next;
  }
  return far;
}
// Where the map names no other places for a side to come back to, they are looked
// for: a short drive from its own camp and a long one from everybody else's, out
// of the way of flags and points.
function findPosts(side) {
  const ask = side.bases.filter(b => b.found || !b.posts.length);
  if (!ask.length) return;
  const cell = q => navCell(q.z) * NAV.n + navCell(q.x), far = side.bases.map(b => navSteps(navNearest(b.x, b.z, groundHeight(b.x, b.z))));
  const busy = [...side.flags, ...side.points], all = [];
  for (const b of ask) { b.found = true; b.posts = []; }
  for (let round = 0; round < 2; round++) for (const b of ask) {
    const i = side.bases.indexOf(b);
    let best = null, top = 0;
    for (const s of NAV.starts) {
      const k = cell(s), own = far[i][k], other = Math.min(...far.filter((_, j) => j !== i).map(f => f[k]));
      if (own < 15 || own > 30 || other - own < 14 || busy.some(q => Math.hypot(q.x - s.x, q.z - s.z) < 10) || all.some(q => Math.hypot(q.x - s.x, q.z - s.z) < 15)) continue;
      const seen = side.bases.some((o, j) => j !== i && !lineBlocked(o.x, groundHeight(o.x, o.z) + CFG.muzzleY, o.z, s.x, 1, s.z));
      const v = Math.min(60, other) - (seen ? 15 : 0) + Math.min(24, Math.hypot(s.x - b.x, s.z - b.z));
      if (v > top) { top = v; best = s; }
    }
    if (best) { all.push(best); b.posts.push([best.x, best.z]); }
  }
}

// Open, level ground anywhere in the arena: where a free-for-all may begin.
function buildStarts() {
  NAV.starts = [];
  const n = NAV.n;
  for (let j = 4; j < n - 4; j += 2) for (let i = 4; i < n - 4; i += 2) {
    const k = j * n + i, x = NAV.min + i, z = NAV.min + j;
    if (!NAV.home[k] || Math.abs(NAV.h[k]) > 0.1 || edgeDist(x, z) > -4) continue;
    let clear = true;
    for (let dj = -2; dj <= 2 && clear; dj++) for (let di = -2; di <= 2 && clear; di++) clear = !!NAV.home[k + dj * n + di];
    if (clear) NAV.starts.push({ x, z });
  }
}
// Everybody somewhere new, well apart and out of each other's sight, facing open
// ground. `taken` are tanks that are standing already. Of a couple of dozen
// ways to do it this takes the best.
function scatterStarts(count, taken = []) {
  const all = NAV.starts, some = () => all[(Math.random() * all.length) | 0], many = count + taken.length;
  const gap = many < 3 ? Math.min(60, ARENA * 1.5) : Math.sqrt(4 * ARENA * DEEP / many) * 0.85;
  let best = null, top = -Infinity;
  for (let t = 0; t < 24 && top < -1; t++) {
    const set = taken.map(q => ({ x: q.x, z: q.z }));
    while (set.length < many) {
      let pick = some(), far = -1;
      for (let k = 0; k < 12 && set.length; k++) {
        const c = some(), d = Math.min(gap + 2, ...set.map(q => Math.hypot(q.x - c.x, q.z - c.z)));
        if (d > far) { far = d; pick = c; }
      }
      set.push(pick);
    }
    let v = 0;
    for (let i = 0; i < many; i++) for (let k = Math.max(i + 1, taken.length); k < many; k++) {
      const a = set[i], b = set[k], d = Math.hypot(a.x - b.x, a.z - b.z);
      v -= Math.max(0, gap - d) * 2;
      if (many < 3) v -= Math.max(0, d - gap * 1.25);         // two of them should not have to look for each other
      if (!lineBlocked(a.x, groundHeight(a.x, a.z) + CFG.muzzleY, a.z, b.x, groundHeight(b.x, b.z) + 1, b.z)) v -= 14 + Math.max(0, 40 - d);
    }
    if (v > top) { top = v; best = set; }
  }
  return best.slice(taken.length).map(q => ({ ...q, h: openWay(q.x, q.z) }));
}
// A way to face with room to drive off in, on the whole towards the middle.
function openWay(x, z) {
  const mid = Math.atan2(-x, -z), y = groundHeight(x, z);
  let h = mid, least = 1e9;
  for (let i = 0; i < 16; i++) {
    const a = mid + i * TAU / 16, off = Math.abs(wrap(a - mid)) + rand(0, 0.9);
    if (off < least && navClear(x, z, y, x + Math.sin(a) * 9, z + Math.cos(a) * 9)) { least = off; h = a; }
  }
  return h;
}

// Crates come down only where every tank can drive, on flat ground or a flat
// deck, with nothing in the picture tall enough to stick into the crate or its
// parachute. Tops are read off the arena's own meshes, so that holds for a
// palm's leaves and a crane's beam as well as for a wall.
const DROP_CLEAR = 2.25, DROP_FLAT = 2;
function buildDropSpots() {
  NAV.drops = [];
  const tops = meshTops(), n = NAV.n, rim = [];
  for (let i = 0; i < 12; i++) rim.push([Math.sin(i * TAU / 12) * DROP_FLAT, Math.cos(i * TAU / 12) * DROP_FLAT]);
  for (let k = 0; k < n * n; k++) {
    if (!NAV.home[k]) continue;
    const x = NAV.min + k % n, z = NAV.min + ((k / n) | 0), y = NAV.h[k];
    if (edgeDist(x, z) > -4) continue;
    if (rim.some(([u, v]) => Math.abs(groundHeight(x + u, z + v) - y) > 0.12)) continue;
    if (tops.over(x, z, DROP_CLEAR, y + 0.2)) continue;
    NAV.drops.push({ x, y, z });
  }
}
