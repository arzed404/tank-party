'use strict';
// Renderer, lights, the ground and the obstacles every map is made of.

// What this page is: the big screen running the game (`host`), somebody else's
// screen watching it (`view`), or the picture inside a phone's sniper scope
// (`scope`). Only the host simulates; the other two draw what it sends them.
let ROLE = /[?&]scope(=|&|$)/.test(location.search) ? 'scope' : /[?&](room|join)(=|&|$)/.test(location.search) ? 'view' : 'host';
// Somebody playing on the phone in their hand, from behind their own tank. That
// page runs a game or joins one, and which of the two is settled as it goes.
const PHONE = /\/play(\.html)?\/?$/.test(location.pathname);

const canvas = $('#c');
const scene = new THREE.Scene();
const SKY = 0x9db2bc;
scene.background = new THREE.Color(SKY);
scene.fog = new THREE.Fog(SKY, 80, 190);
const camera = new THREE.PerspectiveCamera(40, 1, 0.5, 520);

const hemi = new THREE.HemisphereLight(0xdfe9f0, 0x4a4239, 0.55); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff3e2, 0.72);
sun.position.set(26, 48, 16);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -60, right: 60, top: 60, bottom: -60, near: 1, far: 190 });
sun.shadow.bias = -0.0008;
scene.add(sun);
scene.add(sun.target);

// Whoever draws it all, for now (picture.js).
let renderer = null;
// How many dots to a point of the page. A phone page works out for itself what it can manage (play.js).
let sharp = () => Picture.ratio(ROLE === 'scope' ? 1.5 : 1.75);
Picture.open(canvas, (r, kind) => {
  renderer = r;
  if (!r.isSoft) {
    const once = ROLE === 'scope' || PHONE, light = kind === 'light', side = light ? 1024 : 2048;
    r.shadowMap.enabled = true;
    r.shadowMap.type = once || light ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
    // A phone draws the arena's shadows once and keeps them, which costs it nothing.
    r.shadowMap.autoUpdate = !once;
    if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; }
    sun.shadow.mapSize.set(side, side);
  }
  resize();
});

function resize() {
  const w = innerWidth, h = innerHeight, k = sharp();
  if (renderer.getPixelRatio() !== k) renderer.setPixelRatio(k);
  renderer.setSize(w, h, false);
  camera.aspect = w / h; camera.updateProjectionMatrix();
}
addEventListener('resize', resize);

// A small picture for a texture, painted once. Kept as plain numbers: what is on a
// canvas is wiped when the graphics card stops, and nobody would paint it again.
function artMap(w, h, paint) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d', { willReadFrequently: true }); paint(g);
  const d = g.getImageData(0, 0, w, h).data, up = new Uint8Array(d.length), row = w * 4;
  for (let y = 0; y < h; y++) up.set(d.subarray(y * row, y * row + row), (h - 1 - y) * row);       // textures start at the bottom
  const t = new THREE.DataTexture(up, w, h, THREE.RGBAFormat);
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
  return t;
}

// ---------------- Terrain ----------------
// A map lays its ground out as rectangles: raised decks with sheer sides, the
// ramps up to them, basins nothing can drive into, and the bridges and islands
// that put ground back over those. Water and ravines with a natural edge are
// drawn freehand (`shore`). Heights, meshes and driving rules are all read from
// this one list, so what you see is what you can drive on.
const mapGroup = new THREE.Group(); scene.add(mapGroup);
scene.userData.still = mapGroup;         // soft.js: nothing in here ever moves
const obstacles = [];
// `loose` is ground that need not be there tomorrow: how high it lies at a spot, or null. `sea`
// is how deep a shell goes before it is lost in the water.
const SEA = -0.3;
const terrain = { decks: [], ramps: [], pits: [], islands: [], bridges: [], rim: null, shore: null, loose: null, sea: SEA };
// Every arena is the same size: half its width, and half its depth.
const ARENA = CFG.arena, DEEP = CFG.deep;
let MAP = null;

const rect = (x0, z0, x1, z1, extra) => Object.assign({ x0: Math.min(x0, x1), z0: Math.min(z0, z1), x1: Math.max(x0, x1), z1: Math.max(z0, z1) }, extra);
const inRect = (r, x, z) => x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1;
const edgeDist = (x, z) => Math.max(Math.abs(x) - ARENA, Math.abs(z) - DEEP);

// Driving, shells and routes ask how high the ground is thousands of times a
// frame, so the pieces are filed by the patch of ground they lie on.
const TGRID = 5, TNEAR = 2.6, PIECES = ['decks', 'ramps', 'pits', 'islands', 'bridges'];
const cellKey = (i, j) => (i + 512) * 4096 + (j + 512);
const bare = () => ({ decks: [], ramps: [], pits: [], islands: [], bridges: [] });
const tCells = new Map(), OPEN_LAND = bare();
const landAt = (x, z) => tCells.get(cellKey(Math.floor(x / TGRID), Math.floor(z / TGRID))) || OPEN_LAND;
function clearTerrain() {
  for (const k of PIECES) terrain[k].length = 0;
  terrain.rim = terrain.shore = terrain.loose = null; terrain.sea = SEA; tCells.clear();
}
function indexTerrain() {
  tCells.clear();
  for (const k of PIECES) for (const r of terrain[k])
    for (let i = Math.floor((r.x0 - TNEAR) / TGRID); i <= Math.floor((r.x1 + TNEAR) / TGRID); i++)
      for (let j = Math.floor((r.z0 - TNEAR) / TGRID); j <= Math.floor((r.z1 + TNEAR) / TGRID); j++) {
        const c = cellKey(i, j);
        if (!tCells.has(c)) tCells.set(c, bare());
        tCells.get(c)[k].push(r);
      }
}

// Water or a ravine whose edge no ruler has drawn. The map says how many metres
// inside it a spot is, less than nothing on dry ground. That is kept every half
// metre and read in between, so driving, shells and the picture all use the very
// same banks.
const SHORE = { step: 0.5, x: ARENA + 12, z: DEEP + 12 };
function layShore(depth, inside) {
  const s = SHORE.step, w = Math.round(SHORE.x * 2 / s) + 1, h = Math.round(SHORE.z * 2 / s) + 1, v = new Float32Array(w * h), B = 4;
  const at = (i, j) => clamp(inside(i * s - SHORE.x, j * s - SHORE.z), -6, 6);
  // Two metres at a time first: only where the edge may run through is it looked at closely.
  const n = Math.ceil((w - 1) / B) + 1, m = Math.ceil((h - 1) / B) + 1, big = new Float32Array(n * m);
  for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) big[j * n + i] = at(i * B, j * B);
  for (let j = 0; j < h - 1; j += B) for (let i = 0; i < w - 1; i += B) {
    const k = j / B * n + i / B, c = [big[k], big[k + 1], big[k + n], big[k + n + 1]], far = Math.min(...c.map(Math.abs)) > 2.4;
    for (let q = j; q <= Math.min(h - 1, j + B); q++) for (let p = i; p <= Math.min(w - 1, i + B); p++) {
      const a = (p - i) / B, b = (q - j) / B;
      v[q * w + p] = far ? lerp(lerp(c[0], c[1], a), lerp(c[2], c[3], a), b) : at(p, q);
    }
  }
  terrain.shore = { depth, inside, w, h, v };
}
function shoreAt(x, z) {
  const S = terrain.shore, u = (x + SHORE.x) / SHORE.step, t = (z + SHORE.z) / SHORE.step, i = Math.floor(u), j = Math.floor(t);
  if (i < 0 || j < 0 || i >= S.w - 1 || j >= S.h - 1) return S.inside(x, z);
  const k = j * S.w + i, a = u - i, b = t - j;
  return (S.v[k] * (1 - a) + S.v[k + 1] * a) * (1 - b) + (S.v[k + S.w] * (1 - a) + S.v[k + S.w + 1] * a) * b;
}

// An outline without the corners that a straight line does as well, to within `by`.
function thinned(p, by) {
  const keep = new Set([0, p.length - 2]), todo = [[0, p.length - 2]];
  while (todo.length) {
    const [a, b] = todo.pop(), dx = p[b] - p[a], dz = p[b + 1] - p[a + 1], L = dx * dx + dz * dz || 1;
    let far = by, at = 0;
    for (let i = a + 2; i < b; i += 2) { const t = c01(((p[i] - p[a]) * dx + (p[i + 1] - p[a + 1]) * dz) / L), d = Math.hypot(p[i] - p[a] - dx * t, p[i + 1] - p[a + 1] - dz * t); if (d > far) { far = d; at = i; } }
    if (at) { keep.add(at); todo.push([a, at], [at, b]); }
  }
  return p.filter((_, i) => keep.has(i - i % 2));
}
// The outlines of it inside the arena, each as x, z, x, z in tenths of a metre.
function shoreLoops(gap = 2) {
  if (!terrain.shore) return [];
  const w = Math.round((ARENA + gap) * 2 / gap), h = Math.round((DEEP + gap) * 2 / gap), X = i => i * gap - ARENA - gap, Z = j => j * gap - DEEP - gap;
  const at = (i, j) => (i < 1 || j < 1 || i > w - 1 || j > h - 1 ? -1 : shoreAt(X(i), Z(j))), next = new Map(), key = p => p[0] + ',' + p[1];
  // (From the same end whichever side it is asked from, or the pieces would not join.)
  const cross = (i, j, a, p, q, b) => { if (p < i || (p === i && q < j)) return cross(p, q, b, i, j, a); const t = clamp(a / (a - b), 0.02, 0.98); return [Math.round(lerp(X(i), X(p), t) * 10), Math.round(lerp(Z(j), Z(q), t) * 10)]; };
  // Every square with the edge in it gives a piece of outline, with the water on its left.
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) for (const t of [[[i, j], [i, j + 1], [i + 1, j + 1]], [[i, j], [i + 1, j + 1], [i + 1, j]]]) {
    const v = t.map(p => at(...p));
    let from = null, to = null;
    for (let k = 0; k < 3; k++) { const m = (k + 1) % 3; if (v[k] > 0 === v[m] > 0) continue; const c = cross(...t[k], v[k], ...t[m], v[m]); if (v[k] > 0) from = c; else to = c; }
    if (from && key(from) !== key(to)) next.set(key(from), to);
  }
  const loops = [];
  while (next.size) {
    const start = next.keys().next().value, loop = [];
    for (let k = start; next.has(k);) { const p = next.get(k); next.delete(k); loop.push(...p); k = key(p); }
    if (loop.length > 5) loops.push(thinned(loop, 3));
  }
  return loops;
}

// A ramp runs along one axis, from `h0` at its low-coordinate end to `h1`.
function rampAt(r, x, z) {
  const t = r.axis === 'x' ? (x - r.x0) / (r.x1 - r.x0) : (z - r.z0) / (r.z1 - r.z0);
  return lerp(r.h0, r.h1, c01(t));
}
// How deep the basins with straight sides go here.
function basinDepth(x, z, here = landAt(x, z)) {
  let d = 0;
  for (const p of here.pits) if (p.depth > d && inRect(p, x, z)) d = p.depth;
  if (d) for (const i of here.islands) if (inRect(i, x, z)) return 0;
  return d;
}
function pitDepth(x, z, here = landAt(x, z)) {
  const d = basinDepth(x, z, here);
  return terrain.shore && terrain.shore.depth > d && shoreAt(x, z) > 0 ? terrain.shore.depth : d;
}
function groundHeight(x, z) {
  if (!MAP) return 0;
  const here = landAt(x, z);
  for (const b of here.bridges) if (inRect(b, x, z)) return b.h;
  if (terrain.loose) { const h = terrain.loose(x, z); if (h !== null) return h; }
  const deep = pitDepth(x, z, here);
  if (deep) return -deep;
  const d = edgeDist(x, z);
  let h = d > 0 && terrain.rim ? terrain.rim(x, z, d) : 0;
  for (const k of here.decks) if (k.h > h && inRect(k, x, z)) h = k.h;
  for (const r of here.ramps) if (inRect(r, x, z)) h = Math.max(h, rampAt(r, x, z));
  return h;
}

// Rise per metre along one direction. Sheer faces are ignored: a tank standing
// beside a ledge is not tipped over by it.
function riseAlong(x, z, sx, sz, e) {
  const h = groundHeight(x, z);
  const f = (groundHeight(x + sx * e, z + sz * e) - h) / e;
  const b = (h - groundHeight(x - sx * e, z - sz * e)) / e;
  const okF = Math.abs(f) < 1.1, okB = Math.abs(b) < 1.1;
  return okF && okB ? (f + b) / 2 : okF ? f : okB ? b : 0;
}
const _n = { x: 0, y: 1, z: 0 };
function groundNormal(x, z) {
  const sx = riseAlong(x, z, 1, 0, 0.7), sz = riseAlong(x, z, 0, 1, 0.7);
  const l = Math.hypot(sx, 1, sz);
  _n.x = -sx / l; _n.y = 1 / l; _n.z = -sz / l;
  return _n;
}
// tan(slope) walking toward `ang`; positive is uphill.
function slopeAlong(x, z, ang) { return riseAlong(x, z, Math.sin(ang), Math.cos(ang), 0.8); }

// ---------------- Where a tank may go ----------------
const isVoid = (x, z) => groundHeight(x, z) < CFG.floor;
// In the game that is about falling in (`openEdge`) a tank may go over a drop, but only if
// something has thrown it: `overEdge` is on while such a one is on the move (stepPosition).
let openEdge = false, overEdge = false;

// May a tank at height y0 move from one spot to the other? Down is always fine
// (you can drop off a ledge); up only as steeply as a ramp, or over a kerb such
// as the low end of a ramp's side; never into water.
function canStep(x0, z0, x1, z1, y0) {
  const h = groundHeight(x1, z1);
  if (h < CFG.floor) return overEdge;
  return h - y0 <= Math.max(CFG.kerb, Math.hypot(x1 - x0, z1 - z0) * CFG.maxClimb + 0.03);
}

// The shove that gets a tank clear of the faces it cannot climb, or null. The
// middle is kept `wallR` out, so the hull never sinks into the side of a ledge -
// which is also what stops a tank creeping up one by scraping along it.
function wallPush(x, z, y) {
  const R = CFG.wallR;
  let ox = x, oz = z, moved = false;
  const here = landAt(x, z);
  for (const list of [here.decks, here.ramps]) for (const r of list) {
    const qx = clamp(ox, r.x0, r.x1), qz = clamp(oz, r.z0, r.z1);
    if (Math.abs(ox - qx) >= R || Math.abs(oz - qz) >= R) continue;
    const h = r.axis ? rampAt(r, qx, qz) : r.h;
    if (h - y <= CFG.stepUp) continue;
    const dx = ox - qx, dz = oz - qz, d = Math.hypot(dx, dz);
    if (d >= R) continue;
    if (d > 1e-6) { ox = qx + dx / d * R; oz = qz + dz / d * R; }
    else {                                      // inside it: out through the nearest side
      const l = ox - r.x0, rt = r.x1 - ox, t = oz - r.z0, b = r.z1 - oz, m = Math.min(l, rt, t, b);
      if (m === l) ox = r.x0 - R; else if (m === rt) ox = r.x1 + R; else if (m === t) oz = r.z0 - R; else oz = r.z1 + R;
    }
    moved = true;
  }
  return moved ? { x: ox - x, z: oz - z } : null;
}

// The same for water and ravines. Their edges can be any shape (bridges and
// islands cut into them), so this one feels its way round with probes.
function voidPush(x, z) {
  if (overEdge) return null;
  const R = openEdge ? CFG.wallR * 0.4 : CFG.wallR;                // there they may well hang out over it
  if (isVoid(x, z)) {                           // already over it: back to the nearest ground
    for (let r = 0.3; r < 9; r += 0.3) for (let i = 0; i < 16; i++) {
      const a = i / 16 * TAU, sx = Math.sin(a), sz = Math.cos(a);
      if (!isVoid(x + sx * r, z + sz * r)) return { x: sx * (r + R), z: sz * (r + R) };
    }
    return null;
  }
  let bx = 0, bz = 0, best = 0;
  for (let i = 0; i < 16; i++) {
    const a = i / 16 * TAU, sx = Math.sin(a), sz = Math.cos(a);
    if (!isVoid(x + sx * R, z + sz * R)) continue;
    let lo = 0, hi = R;
    for (let k = 0; k < 6; k++) { const m = (lo + hi) / 2; if (isVoid(x + sx * m, z + sz * m)) hi = m; else lo = m; }
    if (R - lo > best) { best = R - lo; bx = -sx; bz = -sz; }
  }
  return best > 0.02 ? { x: bx * best, z: bz * best } : null;
}

// ---------------- Obstacles ----------------
// Materials are shared. Two of the same kind that differ in nothing but their
// colour end up in one piece when the arena is finished (bakeMap). `glow` is lit
// from within, `veil` is how much of something see-through there is to see.
const matCache = new Map();
function std(color, o = {}) {
  const kind = JSON.stringify(o), key = color + '|' + kind;
  let m = matCache.get(key);
  if (m) return m;
  const { glow, veil, ...rest } = o;
  m = glow ? new THREE.MeshBasicMaterial({ color, ...rest }) : new THREE.MeshStandardMaterial({ color, roughness: 0.9, flatShading: true, ...rest });
  if (veil) Object.assign(m, { transparent: true, opacity: veil, depthWrite: false });
  m.userData.kind = kind;
  matCache.set(key, m);
  return m;
}
function addMesh(geo, mat, x, y, z, shadow = true) {
  const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z);
  m.castShadow = shadow; m.receiveShadow = true; mapGroup.add(m); return m;
}
// `top` and `base` are absolute heights: shells pass over the top, and a tank
// below the base is not touching it at all.
function addCircle(x, z, r, top, meshes = [], base = top - 3) {
  const o = { type: 'circle', x, z, r, br: r, top, base, meshes }; obstacles.push(o); return o;
}
// `rot` is the same angle as a mesh's rotation.y, so a turned wall blocks what
// it looks like it blocks.
function addBox(x, z, hw, hd, top, meshes = [], rot = 0, base = top - 3) {
  const o = { type: 'box', x, z, hw, hd, rot, c: Math.cos(rot), s: Math.sin(rot), r: Math.hypot(hw, hd), br: Math.hypot(hw, hd), top, base, meshes };
  obstacles.push(o); return o;
}
function insideObstacle(o, x, z, pad = 0) {
  const dx = x - o.x, dz = z - o.z;
  if (o.type !== 'box') return dx * dx + dz * dz < (o.r + pad) * (o.r + pad);
  return Math.abs(dx * o.c - dz * o.s) < o.hw + pad && Math.abs(dx * o.s + dz * o.c) < o.hd + pad;
}

// Shells ask "is there a wall here?" thousands of times a frame, so obstacles
// are filed by the patch of ground they stand on.
const OGRID = 4, oCells = new Map(), NO_OBSTACLES = [];
// Everything that comes within a tank's width of a spot in the same patch.
const obstaclesNear = (x, z) => oCells.get(cellKey(Math.floor(x / OGRID), Math.floor(z / OGRID))) || NO_OBSTACLES;
function indexObstacles() {
  oCells.clear();
  for (const o of obstacles) {
    const r = o.br + 1.6;
    for (let i = Math.floor((o.x - r) / OGRID); i <= Math.floor((o.x + r) / OGRID); i++)
      for (let j = Math.floor((o.z - r) / OGRID); j <= Math.floor((o.z + r) / OGRID); j++) {
        const k = cellKey(i, j);
        if (!oCells.has(k)) oCells.set(k, []);
        oCells.get(k).push(o);
      }
  }
}
function obstacleAt(x, y, z, pad = 0) {
  for (const o of obstaclesNear(x, z)) {
    if (y < o.top + pad && y > o.base - 0.3 - pad && insideObstacle(o, x, z, pad)) return o;
  }
  return null;
}

// `top` is what lies on it: snow or moss, on every face that looks up.
function makeRock(x, z, r, h, mat, collide = true, top = 0) {
  const g = new THREE.DodecahedronGeometry(1, 1);
  const p = g.attributes.position, sx = x * 3.1, sz = z * 1.7;
  for (let i = 0; i < p.count; i++) {
    const vx = p.getX(i), vy = p.getY(i), vz = p.getZ(i);
    const k = 0.82 + hash3(vx * 3 + sx, vy * 3, vz * 3 + sz) * 0.36;
    p.setXYZ(i, vx * k, vy * k, vz * k);
  }
  g.computeVertexNormals();
  const base = groundHeight(x, z);
  const m = addMesh(g, mat, x, base + h * 0.35, z);
  m.scale.set(r, h, r); m.rotation.y = hash3(x, z, 1) * TAU;
  if (top) {
    const n = g.attributes.normal, out = [];
    for (let i = 0; i < p.count; i += 3) if ((n.getY(i) + n.getY(i + 1) + n.getY(i + 2)) / 3 > 0.55) for (let k = i; k < i + 3; k++) out.push(p.getX(k) * 1.015, p.getY(k) + 0.05, p.getZ(k) * 1.015);
    const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(out, 3));
    const cap = addMesh(q, std(top), x, m.position.y, z, false); cap.scale.copy(m.scale); cap.rotation.y = m.rotation.y;
    if (collide) { addCircle(x, z, r * 0.95, base + h * 1.25, [m, cap], base - 0.5).loose = true; return m; }
  }
  if (collide) addCircle(x, z, r * 0.95, base + h * 1.25, [m], base - 0.5).loose = true;
  return m;
}

// The corners of a shape, each of them once, and which three make a face.
const welded = new WeakMap();
function weld(geo) {
  let w = welded.get(geo);
  if (w) return w;
  const p = geo.attributes.position, ix = geo.index, seen = new Map(), pos = [], idx = [], n = ix ? ix.count : p.count;
  for (let i = 0; i < n; i++) {
    const k = ix ? ix.getX(i) : i, x = p.getX(k), y = p.getY(k), z = p.getZ(k), key = Math.round(x * 4096) + ',' + Math.round(y * 4096) + ',' + Math.round(z * 4096);
    let v = seen.get(key);
    if (v === undefined) { seen.set(key, v = pos.length / 3); pos.push(x, y, z); }
    idx.push(v);
  }
  welded.set(geo, w = { pos, idx });
  return w;
}
// Fold all the plain pieces into a few big ones, by what they are made of and which
// part of the arena they stand in. The colour goes to the corners, a little darker
// towards the ground, so a map full of bricks and planks is drawn in a couple of dozen
// calls, and what is behind you is not drawn at all.
const BAKE = { wide: 3, deep: 2 };
function bakeMap() {
  const groups = new Map(), c = new THREE.Color();
  for (const m of mapGroup.children.slice()) {
    if (!m.isMesh || m.isInstancedMesh || m.userData.keep || !m.material.userData.kind) continue;
    m.updateMatrix();
    const e = m.matrix.elements, { kind } = m.material.userData, see = m.material.transparent;
    const i = clamp(Math.floor((e[12] / ARENA + 1) / 2 * BAKE.wide), 0, BAKE.wide - 1), j = clamp(Math.floor((e[14] / DEEP + 1) / 2 * BAKE.deep), 0, BAKE.deep - 1);
    const key = kind + (m.castShadow ? 'c' : '') + (see ? '' : edgeDist(e[12], e[14]) > 30 ? 'far' : i + ',' + j);
    if (!groups.has(key)) groups.set(key, { list: [], corners: 0, faces: 0 });
    const g = groups.get(key), w = weld(m.geometry);
    g.list.push(m); g.corners += w.pos.length / 3; g.faces += w.idx.length;
  }
  const whole = [];
  for (const { list, corners, faces } of groups.values()) {
    const pos = new Float32Array(corners * 3), skin = new Uint8Array(corners * 4), up = new Int8Array(corners * 4), idx = corners > 65535 ? new Uint32Array(faces) : new Uint16Array(faces);
    let v = 0, f = 0;
    for (const m of list) {
      const w = weld(m.geometry), e = m.matrix.elements, n = w.pos.length / 3, plain = m.material.isMeshBasicMaterial || m.material.transparent;
      let low = 1e9;
      for (let k = 0; k < n; k++) {
        const x = w.pos[k * 3], y = w.pos[k * 3 + 1], z = w.pos[k * 3 + 2], q = (v + k) * 3;
        pos[q] = e[0] * x + e[4] * y + e[8] * z + e[12]; pos[q + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]; pos[q + 2] = e[2] * x + e[6] * y + e[10] * z + e[14];
        if (pos[q + 1] < low) low = pos[q + 1];
      }
      const foot = Math.min(low, groundHeight(e[12], e[14])), tone = plain ? 255 : 255 * (0.97 + 0.06 * hash3(e[12], e[13], e[14]));
      c.copy(m.material.color);
      for (let k = 0; k < n; k++) {
        const q = v + k, l = plain ? tone : tone * (0.78 + 0.22 * smooth(c01((pos[q * 3 + 1] - foot) / 1.5)));
        skin[q * 4] = Math.min(255, c.r * l); skin[q * 4 + 1] = Math.min(255, c.g * l); skin[q * 4 + 2] = Math.min(255, c.b * l); up[q * 4 + 1] = 127;
      }
      const flip = m.matrix.determinant() < 0;
      for (let k = 0; k < w.idx.length; k += 3) { idx[f++] = v + w.idx[k]; idx[f++] = v + w.idx[k + (flip ? 2 : 1)]; idx[f++] = v + w.idx[k + (flip ? 1 : 2)]; }
      v += n; m.parent = null;
    }
    const geo = new THREE.BufferGeometry(), one = list[0].material, key = 'all|' + one.userData.kind;
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    // Four bytes each: three to a colour would cost a graphics card more than the one that is left over.
    geo.setAttribute('color', new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(skin, 4), 3, 0, true));
    geo.setAttribute('normal', new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(up, 4), 3, 0, true));      // (only the shadows ask for one)
    geo.setIndex(new THREE.BufferAttribute(idx, 1));
    let mat = matCache.get(key);
    if (!mat) { matCache.set(key, mat = one.clone()); mat.color.setHex(0xffffff); mat.vertexColors = true; }
    const all = new THREE.Mesh(geo, mat);
    all.castShadow = list[0].castShadow; all.receiveShadow = !one.isMeshBasicMaterial;
    whole.push(all);
  }
  mapGroup.children = mapGroup.children.filter(m => m.parent);                                // thousands at once: one by one takes far longer
  mapGroup.add(...whole);
}

// How high the solid scenery reaches over every half metre of ground, read off
// the meshes themselves: walls, trees, awnings, beams, whatever is in the picture.
function meshTops() {
  const step = 0.5, min = -ARENA - 4, n = Math.ceil((ARENA + 4) * 2 / step) + 1;
  const top = new Float32Array(n * n).fill(-1e3);
  const cell = v => Math.floor((v - min) / step);
  const mark = (x, y, z) => { const i = cell(x), j = cell(z); if (i >= 0 && j >= 0 && i < n && j < n && y > top[j * n + i]) top[j * n + i] = y; };
  const v = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  for (const m of mapGroup.children) {
    if (!m.isMesh || m.isInstancedMesh || m.userData.keep || m.material.transparent) continue;
    m.updateMatrix();
    const pos = m.geometry.attributes.position, idx = m.geometry.index, count = idx ? idx.count : pos.count;
    for (let t = 0; t + 2 < count; t += 3) {
      for (let k = 0; k < 3; k++) v[k].fromBufferAttribute(pos, idx ? idx.getX(t + k) : t + k).applyMatrix4(m.matrix);
      const [a, b, c] = v;
      const parts = Math.min(400, Math.ceil(Math.max(Math.hypot(b.x - a.x, b.z - a.z), Math.hypot(c.x - a.x, c.z - a.z), Math.hypot(c.x - b.x, c.z - b.z)) / (step * 0.7)) || 1);
      for (let i = 0; i <= parts; i++) for (let j = 0; i + j <= parts; j++) {
        const f = i / parts, g = j / parts, h = 1 - f - g;
        mark(a.x * h + b.x * f + c.x * g, a.y * h + b.y * f + c.y * g, a.z * h + b.z * f + c.z * g);
      }
    }
  }
  return {
    // Is anything within `r` of here taller than `y`?
    over(x, z, r, y) {
      for (let j = cell(z - r); j <= cell(z + r); j++) for (let i = cell(x - r); i <= cell(x + r); i++) {
        if (i < 0 || j < 0 || i >= n || j >= n || top[j * n + i] <= y) continue;
        const dx = Math.max(0, Math.abs(min + (i + 0.5) * step - x) - step / 2), dz = Math.max(0, Math.abs(min + (j + 0.5) * step - z) - step / 2);
        if (dx * dx + dz * dz < r * r) return true;
      }
      return false;
    },
  };
}

// A ring or filled disc laid onto the height field, so a capture zone hugs the
// ground it sits on instead of hovering over it. Vertices come back relative to
// the centre, so the mesh goes at (cx, 0, cz).
function drapedRing(cx, cz, r0, r1, segs = 56, rings = 1, lift = 0.07) {
  const pos = [], idx = [], row = segs + 1;
  for (let j = 0; j <= rings; j++) {
    const r = Math.max(0.001, lerp(r0, r1, j / rings));
    for (let i = 0; i <= segs; i++) {
      const a = i / segs * TAU, x = cx + Math.sin(a) * r, z = cz + Math.cos(a) * r;
      pos.push(x - cx, Math.max(0, groundHeight(x, z)) + lift, z - cz);
    }
  }
  for (let j = 0; j < rings; j++) for (let i = 0; i < segs; i++) {
    const a = j * row + i, b = a + row;
    idx.push(a, b, a + 1, b, b + 1, a + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  // One colour per vertex, so a capture can be painted round the ring a slice at
  // a time instead of the whole thing flipping colour at once.
  g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(pos.length).fill(1), 3));
  g.setIndex(idx);
  g.userData = { segs, rings };
  return g;
}

// Paint the first `frac` of the way round a draped ring in `hot`, the rest in
// `cold`. The seam starts at the top of the circle and sweeps clockwise.
const _ca = new THREE.Color(), _cb = new THREE.Color();
function sweepRing(mesh, frac, hot, cold) {
  const g = mesh.geometry, { segs, rings } = g.userData, attr = g.getAttribute('color');
  _ca.set(hot); _cb.set(cold);
  const cut = c01(frac) * segs, row = segs + 1;
  for (let i = 0; i <= segs; i++) {
    const c = i < cut ? _ca : _cb;
    for (let j = 0; j <= rings; j++) attr.setXYZ(j * row + i, c.r, c.g, c.b);
  }
  attr.needsUpdate = true;
}

// A supply crate: a box with a stripe, a parachute while it is on the way down,
// and a halo on the ground once it has landed. The emblem floating over it says
// what is inside. Built the same way on the host and on every guest screen.
function crateIcon(kind, mat, ink) {
  const g = new THREE.Group();
  const add = (geo, x, y, z, m0 = mat) => { const m = new THREE.Mesh(geo, m0); m.position.set(x, y, z); g.add(m); return m; };
  if (kind === 'shield') {
    add(new THREE.CylinderGeometry(0.62, 0.62, 0.16, 6), 0, 0, 0).rotation.x = Math.PI / 2;
    add(new THREE.ConeGeometry(0.54, 0.5, 6), 0, -0.62, 0).rotation.x = Math.PI;
  } else if (kind === 'kill') {
    // A skull, with a face on both sides because it never stops turning.
    add(new THREE.SphereGeometry(0.62, 14, 10), 0, 0.16, 0).scale.set(1, 0.92, 0.9);
    add(new THREE.BoxGeometry(0.62, 0.42, 0.66), 0, -0.48, 0);
    for (const s of [-1, 1]) {
      for (const x of [-0.24, 0.24]) add(new THREE.SphereGeometry(0.185, 10, 8), x, 0.12, s * 0.46, ink).scale.z = 0.6;
      add(new THREE.ConeGeometry(0.08, 0.2, 4), 0, -0.13, s * 0.53, ink);
      for (const x of [-0.16, 0, 0.16]) add(new THREE.BoxGeometry(0.045, 0.24, 0.05), x, -0.55, s * 0.325, ink);
    }
  } else if (kind === 'hole') {
    // The dark, with a ring of light around it.
    add(new THREE.SphereGeometry(0.46, 18, 14), 0, 0, 0, ink);
    for (const [r, thick, tip] of [[0.86, 0.085, 0.42], [0.64, 0.05, 0.42]]) { const o = add(new THREE.TorusGeometry(r, thick, 6, 36), 0, 0, 0); o.rotation.set(Math.PI / 2 - tip, 0.25, 0); o.scale.z = 0.5; }
  } else if (kind === 'rapid') {
    // Three shells in a row.
    for (const x of [-0.62, 0, 0.62]) {
      const at = x ? -0.08 : 0.08;
      add(roundGeo, x, at, 0).scale.set(1.75, 1.95, 1.75);
      add(new THREE.CylinderGeometry(0.29, 0.29, 0.1, 9), x, at - 0.42, 0, ink);
    }
  } else if (kind === 'speed') {
    // A lightning bolt.
    const bolt = new THREE.Shape([[0.12, 0.85], [-0.45, -0.05], [-0.06, -0.05], [-0.2, -0.85], [0.45, 0.15], [0.05, 0.15], [0.36, 0.85]].map(([x, y]) => new THREE.Vector2(x, y)));
    add(new THREE.ExtrudeGeometry(bolt, { depth: 0.22, bevelEnabled: false }), 0, 0, -0.11);
  } else {
    add(new THREE.SphereGeometry(0.42, 10, 8), 0, -0.05, 0).scale.y = 1.5;
    for (let i = 0; i < 4; i++) { const f = add(new THREE.BoxGeometry(0.08, 0.4, 0.34), 0, 0.62, 0); f.rotation.y = i * Math.PI / 2; f.translateZ(0.24); }
  }
  return g;
}
function makeCrate(kind = 'shield') {
  const tint = pickupOf(kind).tint;
  const grp = new THREE.Group();
  const box = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.3, 1.5), new THREE.MeshStandardMaterial({ color: 0x6d7a4a, roughness: 0.8, flatShading: true }));
  box.position.y = 0.65; box.castShadow = true; grp.add(box);
  const paint = new THREE.MeshBasicMaterial({ color: tint }), ink = new THREE.MeshBasicMaterial({ color: 0x0b0709 });
  const band = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.26, 1.56), paint);
  band.position.y = 0.95; grp.add(band);
  const icon = new THREE.Group(); icon.position.y = 2.3; icon.add(crateIcon(kind, paint, ink)); grp.add(icon);
  const chute = new THREE.Mesh(new THREE.SphereGeometry(2.1, 14, 8, 0, TAU, 0, Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: 0xd8d2c0, side: THREE.DoubleSide, transparent: true, opacity: 0.92 }));
  chute.position.y = 4.1; grp.add(chute);
  const halo = new THREE.Mesh(new THREE.RingGeometry(1.5, 2.2, 28),
    new THREE.MeshBasicMaterial({ color: tint, transparent: true, opacity: 0.5, depthWrite: false, side: THREE.DoubleSide }));
  halo.rotation.x = -Math.PI / 2; halo.position.y = 0.05; halo.visible = false; grp.add(halo);
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.3, 7, 8, 1, true),
    new THREE.MeshBasicMaterial({ color: tint, transparent: true, opacity: 0.14, depthWrite: false, side: THREE.DoubleSide }));
  beam.position.y = 4; beam.visible = false; grp.add(beam);
  return { grp, box, chute, halo, band, icon, beam, paint, ink, kind };
}
// See-through, while it is about to move on.
function setCrateAlpha(c, a) {
  if (c.alpha === a) return;
  c.alpha = a;
  for (const m of [c.box.material, c.paint, c.ink]) { m.transparent = a < 1; m.opacity = a; }
  c.beam.material.opacity = 0.14 * a;
  c.box.castShadow = a > 0.7;
}
// Repaint a pooled crate as something else.
function setCrateKind(c, kind) {
  if (c.kind === kind) return;
  c.kind = kind;
  const tint = pickupOf(kind).tint;
  for (const m of [c.paint, c.halo.material, c.beam.material]) m.color.setHex(tint);
  while (c.icon.children.length) c.icon.remove(c.icon.children[0]);
  c.icon.add(crateIcon(kind, c.paint, c.ink));
}

// Instanced decoration outside the arena: one draw call per part.
function scatter(n, minEdge, parts, spread) {
  const far = spread || ARENA + 85;
  const meshes = parts.map(pt => new THREE.InstancedMesh(pt.geo, pt.mat, n * (pt.per || 1)));
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), pos = new THREE.Vector3(), scl = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  let placed = 0, tries = 0;
  const xs = groundLines('x0', 'x1', ARENA, 3.4), zs = groundLines('z0', 'z1', DEEP, 3.4);
  while (placed < n && tries++ < n * 30) {
    const x = mrand(-far, far), z = mrand(-far, far);
    if (edgeDist(x, z) < minEdge || groundHeight(x, z) < CFG.floor) continue;
    const y = slopeAt(x, z, xs, zs), s = mrand(0.8, 1.6);
    q.setFromAxisAngle(up, mrand(0, TAU));
    parts.forEach((pt, k) => {
      for (let j = 0; j < (pt.per || 1); j++) {
        const t = pt.at(s, j);
        meshes[k].setMatrixAt(placed * (pt.per || 1) + j, m4.compose(pos.set(x + (t.dx || 0), y + t.y, z + (t.dz || 0)), q, scl.set(t.sx, t.sy, t.sz)));
        if (pt.colors) meshes[k].setColorAt(placed * (pt.per || 1) + j, pt.colors[(placed + j) % pt.colors.length]);
      }
    });
    placed++;
  }
  meshes.forEach((m, k) => { m.count = placed * (parts[k].per || 1); m.castShadow = !!parts[k].shadow; mapGroup.add(m); });
}

// Does terrain or an obstacle block the straight line between two points?
// Used by blasts, by the AI and by the assist lock.
function lineBlocked(x0, y0, z0, x1, y1, z1) {
  const dx = x1 - x0, dz = z1 - z0, L = Math.hypot(dx, dz);
  const steps = Math.min(320, Math.max(4, Math.ceil(L / 0.4)));
  for (let i = 1; i < steps; i++) {
    const t = i / steps, px = x0 + dx * t, pz = z0 + dz * t, py = lerp(y0, y1, t);
    if (py < groundHeight(px, pz) || obstacleAt(px, py, pz)) return true;
  }
  return false;
}
