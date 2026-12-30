'use strict';
// Arenas. Each one is a file of its own in arenas/, with its own lie of the land and
// its own things standing on it. `land` lays out raised decks, the ramps up to them,
// water, ravines and bridges; `paint` colours the ground and `art` draws on it
// (floor.js); `build` furnishes it (props.js). `spawns` is where tanks stand in the
// lobby and where the first look round starts from; in a free-for-all everybody is
// dropped somewhere new each round. `zones` marks the bases, capture points and flag
// stands the team modes need, for two, three and four sides.
//
// They are all 140 by 100 metres, and every mode can be played in every one of them.
// Those with `only` belong to one game: nobody picks them, they come with it.
const MAPS = [], OWN_MAPS = [];
const arena = def => { (def.only ? OWN_MAPS : MAPS).push(def); };

// ---------------- Land ----------------
const land = {
  deck: (x0, z0, x1, z1, h, look) => terrain.decks.push(rect(x0, z0, x1, z1, { h, look })),
  // `rise` says which way the ramp climbs: '+x', '-x', '+z' or '-z'. It starts on the
  // ground, or `from` a lower deck.
  ramp(x0, z0, x1, z1, rise, h, look, from = 0) {
    const up = rise[0] === '+';
    terrain.ramps.push(rect(x0, z0, x1, z1, { axis: rise[1], h0: up ? from : h, h1: up ? h : from, look }));
  },
  pit: (x0, z0, x1, z1, depth = 2.4) => terrain.pits.push(rect(x0, z0, x1, z1, { depth })),
  island: (x0, z0, x1, z1) => terrain.islands.push(rect(x0, z0, x1, z1)),
  bridge: (x0, z0, x1, z1, axis, look) => terrain.bridges.push(rect(x0, z0, x1, z1, { h: 0, axis, look })),
  // Water or a ravine with a natural edge: how deep, and one of the shapes below.
  shore: layShore,
  // A bridge over it, through (x, z) and `wide` across: it goes on until it has reached
  // firm ground at both ends.
  over(x, z, wide, axis, look) {
    const along = axis === 'x', f = terrain.shore.inside;
    const wet = t => { for (let v = -wide / 2; v < wide / 2 + 0.01; v += wide / 6) if ((along ? f(t, z + v) : f(x + v, t)) > -0.55) return true; return false; };
    let a = along ? x : z, b = a;
    while (wet(a) && a > -90) a -= 0.25;
    while (wet(b) && b < 90) b += 0.25;
    if (along) land.bridge(a, z - wide / 2, b, z + wide / 2, axis, look); else land.bridge(x - wide / 2, a, x + wide / 2, b, axis, look);
  },
};

// Shapes for it. Each says how many metres inside it a spot is, less than nothing outside.
// A smooth line through the points, in short pieces. Whatever else a point carries - how
// wide the stream is there - changes as smoothly.
function curve(pts, closed = false, gap = 2.2) {
  const n = pts.length, out = [], at = i => pts[closed ? (i + n) % n : clamp(i, 0, n - 1)];
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)], k = Math.max(1, Math.round(Math.hypot(c[0] - b[0], c[1] - b[1]) / gap));
    for (let q = 0; q < k; q++) { const t = q / k, u = t * t, v = u * t; out.push(b.map((_, j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * u + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * v))); }
  }
  if (!closed) out.push(pts[n - 1]);
  return out;
}
// The pieces of it laid out flat for measuring: where each starts, how it runs, how wide
// it is. An arena asks some hundred thousand times.
function pieces(line, closed) {
  const out = [], n = line.length;
  for (let i = closed ? 0 : 1; i < n; i++) { const a = line[i ? i - 1 : n - 1], b = line[i], dx = b[0] - a[0], dz = b[1] - a[1], w = a[2] || 0; out.push(a[0], a[1], dx, dz, 1 / (dx * dx + dz * dz || 1), w, (b[2] || 0) - w); }
  return Float64Array.from(out);
}
// How far it is to a line, and in `_wide` how wide that is at the nearest spot.
let _wide = 0;
function offLine(x, z, s) {
  let best = 1e9;
  for (let i = 0; i < s.length; i += 7) {
    const px = x - s[i], pz = z - s[i + 1], dx = s[i + 2], dz = s[i + 3], q = (px * dx + pz * dz) * s[i + 4], t = q < 0 ? 0 : q > 1 ? 1 : q, ex = px - dx * t, ez = pz - dz * t, d = ex * ex + ez * ez;
    if (d < best) { best = d; _wide = s[i + 5] + s[i + 6] * t; }
  }
  return Math.sqrt(best);
}
// Whether a spot is so far from a line that nobody asks how far.
function faraway(line, by) {
  const xs = line.map(p => p[0]), zs = line.map(p => p[1]), x0 = Math.min(...xs) - by, x1 = Math.max(...xs) + by, z0 = Math.min(...zs) - by, z1 = Math.max(...zs) + by;
  return (x, z) => x < x0 || x > x1 || z < z0 || z > z1;
}
const ragged = (x, z, by) => (Math.sin(x * 0.83 + Math.sin(z * 0.61) * 1.7) + Math.sin(z * 0.97 - Math.sin(x * 0.53) * 1.9)) * by / 2;
// A stream through the points, each of them [x, z, how wide].
const stream = (pts, rough = 0.35) => {
  const line = curve(pts), s = pieces(line), out = faraway(line, 8 + Math.max(...pts.map(p => p[2])) / 2);
  return (x, z) => { if (out(x, z)) return -8; const d = offLine(x, z, s); return _wide / 2 - d + ragged(x, z, rough); };
};
// A lake, or an island, with this outline.
const lake = (pts, rough = 0.4) => {
  const line = curve(pts, true), s = pieces(line, true), out = faraway(line, 8);
  return (x, z) => {
    if (out(x, z)) return -8;
    let inside = false;
    for (let i = 0; i < s.length; i += 7) { const az = s[i + 1], dz = s[i + 3]; if (az > z !== az + dz > z && x < s[i + 2] * (z - az) / dz + s[i]) inside = !inside; }
    return (inside ? 1 : -1) * offLine(x, z, s) + ragged(x, z, rough);
  };
};
const either = (...f) => (x, z) => Math.max(...f.map(q => q(x, z)));
const without = (f, ...g) => (x, z) => Math.min(f(x, z), ...g.map(q => -q(x, z)));

// Where the sides of a team game live on a map. `at` gives each its base and the
// way it faces from there: [x, z, towards x, towards z]. `posts` are the other
// places its tanks come back to, `flags` where its flag stands - a drive from
// the base, somewhere that has to be got into - and `points` what there is to
// fight over. `order` ranks the points from easy to hard for each side; without
// it the nearest is the easy one.
function sidesAt({ at, posts, flags, points, order }) {
  const bases = at.map(([x, z, tx = 0, tz = 0], i) => ({ x, z, a: Math.atan2(tx - x, tz - z), posts: (posts && posts[i]) || [] }));
  return { bases, points, order, flags: flags.map(([x, z]) => ({ x, z })) };
}
const spot = (name, x, z, r = 5) => ({ name, x, z, r });

const MIX = { key: 'mix', name: 'Mix', blurb: 'A different arena every round' };
const mapByKey = k => MAPS.find(m => m.key === k) || OWN_MAPS.find(m => m.key === k);

// ---------------- Putting one up ----------------
function applyTheme(m) {
  scene.background.setHex(m.sky);
  scene.fog.color.setHex(m.sky);
  hemi.color.setHex(m.hemi[0]); hemi.groundColor.setHex(m.hemi[1]); hemi.intensity = m.hemi[2];
  sun.color.setHex(m.sun[0]); sun.intensity = m.sun[1];
  // The shadows have to cover the whole arena and the scenery right around it:
  // anything sampled outside comes back looking like a giant shadow. Seen from the
  // sun it lies the way it does on the screen, so none of the picture is wasted.
  const [x, y, z] = m.sunAt || [0.4, 1, 0.3], k = 170 / Math.hypot(x, y, z), cam = sun.shadow.camera;
  cam.up.set(0, 0, -1);
  Object.assign(cam, { left: -ARENA - 10, right: ARENA + 10, top: DEEP + 10, bottom: -DEEP - 10, near: 40, far: 320 });
  cam.updateProjectionMatrix();
  sun.position.set(x * k, y * k, z * k);
  sun.target.position.set(0, 0, 0);
  sun.target.updateMatrixWorld();
}

// Where tanks stand about in the lobby, facing the middle.
function ffaSpawn(slot) {
  const [x, z] = MAP.spawns[slot % MAP.spawns.length];
  return { x, z, h: Math.atan2(-x, -z) };
}
// The bases, capture points and flags for this many sides.
const teamLayout = n => MAP.zones[n || match.teamCount] || MAP.zones[2];
// Team spawn: the places nav.js worked out around the base, facing the fight.
function teamSpawn(team, i) {
  const spots = (NAV.spawns[match.teamCount] || [])[team];
  return spots ? spots[i % spots.length] : fanSpot(teamLayout().bases[team], i);
}

function loadMap(key) {
  const def = mapByKey(key) || MAPS[0];
  if (MAP === def) return;
  mapGroup.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) [].concat(o.material).forEach(m => { if (m.userData.own) m.map.dispose(); m.dispose(); }); });
  while (mapGroup.children.length) mapGroup.remove(mapGroup.children[0]);
  matCache.clear();
  obstacles.length = 0;
  clearTerrain();
  clearTransient();
  MAP = def;
  srand(keySeed(def.key));
  applyTheme(def);
  def.land();
  indexTerrain();
  buildStructures(def.look);
  def.build();
  // Safety net: a loose rock never sits on a spawn, a capture point or a flag.
  const spots = [];
  for (let k = 0; k < def.spawns.length; k++) spots.push(ffaSpawn(k));
  for (const n in def.zones) {
    const lay = def.zones[n];
    for (const b of lay.bases) for (let i = 0; i < FAN.length; i++) spots.push(fanSpot(b, i));
    spots.push(...lay.points, ...lay.flags);
  }
  for (let i = obstacles.length - 1; i >= 0; i--) {
    const o = obstacles[i];
    if (!o.loose || !spots.some(s => Math.hypot(s.x - o.x, s.z - o.z) - o.r < 1.8)) continue;
    o.meshes.forEach(m => mapGroup.remove(m)); obstacles.splice(i, 1);
  }
  indexObstacles();
  bakeMap();
  buildGround(def);                    // last: the picture has the shade of all that stands on it
  for (const w of def.water || []) buildWater(w);
  if (ROLE === 'host') { buildNav(); buildSpots(); }
  buildObjectives();
}
