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
// ramps up to them, water or ravines that nothing can drive into, and the
// bridges and islands that put ground back over those. Heights, meshes and
// driving rules are all read from this one list, so what you see is what you
// can drive on.
const mapGroup = new THREE.Group(); scene.add(mapGroup);
scene.userData.still = mapGroup;         // soft.js: nothing in here ever moves
const obstacles = [];
const terrain = { decks: [], ramps: [], pits: [], islands: [], bridges: [], rim: null };
// Half the arena's width and half its depth. Most are square; the big ones are
// wider than they are deep, the way a TV is.
let MAP = null, ARENA = CFG.arena, DEEP = CFG.arena;

function clearTerrain() {
  for (const k of ['decks', 'ramps', 'pits', 'islands', 'bridges']) terrain[k].length = 0;
  terrain.rim = null;
}
const rect = (x0, z0, x1, z1, extra) => Object.assign({ x0: Math.min(x0, x1), z0: Math.min(z0, z1), x1: Math.max(x0, x1), z1: Math.max(z0, z1) }, extra);
const inRect = (r, x, z) => x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1;

function edgeDist(x, z) { return MAP.shape === 'circle' ? Math.hypot(x, z) - ARENA : Math.max(Math.abs(x) - ARENA, Math.abs(z) - DEEP); }

// A ramp runs along one axis, from `h0` at its low-coordinate end to `h1`.
function rampAt(r, x, z) {
  const t = r.axis === 'x' ? (x - r.x0) / (r.x1 - r.x0) : (z - r.z0) / (r.z1 - r.z0);
  return lerp(r.h0, r.h1, c01(t));
}
function pitDepth(x, z) {
  let d = 0;
  for (const p of terrain.pits) if (p.depth > d && inRect(p, x, z)) d = p.depth;
  if (d) for (const i of terrain.islands) if (inRect(i, x, z)) return 0;
  return d;
}
function groundHeight(x, z) {
  if (!MAP) return 0;
  for (const b of terrain.bridges) if (inRect(b, x, z)) return b.h;
  const deep = pitDepth(x, z);
  if (deep) return -deep;
  const d = edgeDist(x, z);
  let h = d > 0 && terrain.rim ? terrain.rim(x, z, d) : 0;
  for (const k of terrain.decks) if (k.h > h && inRect(k, x, z)) h = k.h;
  for (const r of terrain.ramps) if (inRect(r, x, z)) h = Math.max(h, rampAt(r, x, z));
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

// May a tank at height y0 move from one spot to the other? Down is always fine
// (you can drop off a ledge); up only as steeply as a ramp, or over a kerb such
// as the low end of a ramp's side; never into water.
function canStep(x0, z0, x1, z1, y0) {
  const h = groundHeight(x1, z1);
  if (h < CFG.floor) return false;
  return h - y0 <= Math.max(CFG.kerb, Math.hypot(x1 - x0, z1 - z0) * CFG.maxClimb + 0.03);
}

// The shove that gets a tank clear of the faces it cannot climb, or null. The
// middle is kept `wallR` out, so the hull never sinks into the side of a ledge -
// which is also what stops a tank creeping up one by scraping along it.
function wallPush(x, z, y) {
  const R = CFG.wallR;
  let ox = x, oz = z, moved = false;
  for (const list of [terrain.decks, terrain.ramps]) for (const r of list) {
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
  const R = CFG.wallR;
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
// Materials are shared, so that everything painted alike can be drawn at once.
const matCache = new Map();
function std(color, o = {}) {
  const key = color + '|' + JSON.stringify(o);
  let m = matCache.get(key);
  if (!m) matCache.set(key, m = new THREE.MeshStandardMaterial({ color, roughness: 0.9, flatShading: true, ...o }));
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
const cellKey = (i, j) => (i + 512) * 4096 + (j + 512);
function indexObstacles() {
  oCells.clear();
  for (const o of obstacles) {
    const r = o.br + 0.5;
    for (let i = Math.floor((o.x - r) / OGRID); i <= Math.floor((o.x + r) / OGRID); i++)
      for (let j = Math.floor((o.z - r) / OGRID); j <= Math.floor((o.z + r) / OGRID); j++) {
        const k = cellKey(i, j);
        if (!oCells.has(k)) oCells.set(k, []);
        oCells.get(k).push(o);
      }
  }
}
function obstacleAt(x, y, z, pad = 0) {
  for (const o of oCells.get(cellKey(Math.floor(x / OGRID), Math.floor(z / OGRID))) || NO_OBSTACLES) {
    if (y < o.top + pad && y > o.base - 0.3 - pad && insideObstacle(o, x, z, pad)) return o;
  }
  return null;
}

function makeRock(x, z, r, h, mat, collide = true) {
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
  if (collide) addCircle(x, z, r * 0.95, base + h * 1.25, [m], base - 0.5).loose = true;
  return m;
}

// Fold every plain mesh that shares a material into one, so a map full of
// bricks and planks costs a handful of draw calls rather than hundreds.
function bakeMap() {
  const groups = new Map();
  for (const m of mapGroup.children.slice()) {
    if (!m.isMesh || m.isInstancedMesh || m.userData.keep || Array.isArray(m.material) || m.material.transparent) continue;
    const key = m.material.uuid + (m.castShadow ? 'c' : '') + (m.receiveShadow ? 'r' : '');
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(m);
  }
  for (const list of groups.values()) {
    if (list.length < 2) continue;
    const parts = list.map(m => {
      m.updateMatrix();
      const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
      g.applyMatrix4(m.matrix);
      return g.attributes.position.array;
    });
    const pos = new Float32Array(parts.reduce((n, a) => n + a.length, 0));
    let at = 0;
    for (const a of parts) { pos.set(a, at); at += a.length; }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.computeVertexNormals();
    const merged = new THREE.Mesh(geo, list[0].material);
    merged.castShadow = list[0].castShadow; merged.receiveShadow = list[0].receiveShadow;
    for (const m of list) { mapGroup.remove(m); m.geometry.dispose(); }
    mapGroup.add(merged);
  }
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

// ---------------- Ground ----------------
// The floor, the scenery beyond it, and the holes cut in both. Grid lines are
// laid exactly on the edges of every pit, so banks come out straight.
function buildGround(colorAt, bankColor = 0x4a3f35) {
  const far = ARENA + 150;
  const lines = (a, b, inner) => {
    const edges = [];
    for (const r of [...terrain.pits, ...terrain.islands]) edges.push(r[a], r[b]);
    const v = [];
    for (let t = -inner; t < inner; t += 1.2) v.push(t);
    for (let t = inner, step = 1.8; t < far; t += step, step *= 1.3) v.push(t, -t);
    v.push(far, -far);
    const keep = v.filter(t => !edges.some(e => Math.abs(e - t) < 0.3));
    for (const e of edges) if (Math.abs(e) < far) keep.push(e);
    return [...new Set(keep.map(t => +t.toFixed(3)))].sort((m, n) => m - n);
  };
  const xs = lines('x0', 'x1', ARENA + 7), zs = lines('z0', 'z1', DEEP + 7), nx = xs.length - 1, nz = zs.length - 1;
  const deep = new Float32Array(nx * nz);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) deep[j * nx + i] = pitDepth((xs[i] + xs[i + 1]) / 2, (zs[j] + zs[j + 1]) / 2);
  const base = (x, z) => { const d = edgeDist(x, z); return d > 0 && terrain.rim ? terrain.rim(x, z, d) : 0; };

  const buckets = [{ pos: [], col: [] }, { pos: [], col: [] }];
  const c = new THREE.Color();
  const vert = (b, x, y, z) => {
    colorAt(c, x, z, y, edgeDist(x, z), noise2(x * 2.3, z * 2.3) * 0.5 + hash3(x, 0, z) * 0.5);
    b.pos.push(x, y, z); b.col.push(c.r, c.g, c.b);
  };
  const bank = new THREE.Color(bankColor);
  const wall = (b, ax, az, bx, bz, ya, yb, floor) => {
    const q = [[ax, ya, az], [ax, floor, az], [bx, floor, bz], [ax, ya, az], [bx, floor, bz], [bx, yb, bz]];
    for (const [x, y, z] of q) { c.copy(bank).multiplyScalar(y > floor + 0.01 ? 1.15 : 0.6); b.pos.push(x, y, z); b.col.push(c.r, c.g, c.b); }
  };
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const x0 = xs[i], x1 = xs[i + 1], z0 = zs[j], z1 = zs[j + 1], d = deep[j * nx + i];
    const b = buckets[edgeDist((x0 + x1) / 2, (z0 + z1) / 2) < 8 ? 0 : 1];
    const y = (x, z) => d ? -d : base(x, z);
    for (const [x, z] of [[x0, z0], [x0, z1], [x1, z0], [x1, z0], [x0, z1], [x1, z1]]) vert(b, x, y(x, z), z);
    if (!d) continue;
    for (const [di, dj, ax, az, bx, bz] of [[-1, 0, x0, z0, x0, z1], [1, 0, x1, z1, x1, z0], [0, -1, x1, z0, x0, z0], [0, 1, x0, z1, x1, z1]]) {
      const ni = i + di, nj = j + dj;
      if (ni < 0 || nj < 0 || ni >= nx || nj >= nz) continue;
      const nd = deep[nj * nx + ni];
      if (nd >= d) continue;
      wall(b, ax, az, bx, bz, nd ? -nd : base(ax, az), nd ? -nd : base(bx, bz), -d);
    }
  }
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, flatShading: true, side: THREE.DoubleSide });
  buckets.forEach((b, k) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(b.pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(b.col, 3));
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, mat);
    m.receiveShadow = !k; m.userData.keep = true;      // the far scenery is outside the shadow map
    mapGroup.add(m);
  });
}

// Decks, ramps and bridges. Every raised edge gets a dark face and a bright lip,
// and every ramp is striped uphill: you should never have to guess what you can
// drive onto.
function buildStructures(look) {
  const flat = (x, y, z, w, h, d, mat, shadow = true) => addMesh(new THREE.BoxGeometry(w, h, d), mat, x, y, z, shadow);
  for (const k of terrain.decks) {
    const s = { ...look, ...k.look }, w = k.x1 - k.x0, d = k.z1 - k.z0, cx = (k.x0 + k.x1) / 2, cz = (k.z0 + k.z1) / 2;
    flat(cx, (k.h - 0.08) / 2, cz, w, k.h - 0.08, d, std(s.side));
    flat(cx, k.h - 0.06, cz, w, 0.12, d, std(s.top));
    for (let y = k.h - 1.1; y > 0.3; y -= 1.1) flat(cx, y, cz, w + 0.08, 0.1, d + 0.08, std(s.band || s.trim), false);   // courses, so height reads
    const lip = std(s.trim);
    flat(cx, k.h + 0.03, k.z0 + 0.14, w, 0.08, 0.28, lip, false); flat(cx, k.h + 0.03, k.z1 - 0.14, w, 0.08, 0.28, lip, false);
    flat(k.x0 + 0.14, k.h + 0.03, cz, 0.28, 0.08, d, lip, false); flat(k.x1 - 0.14, k.h + 0.03, cz, 0.28, 0.08, d, lip, false);
  }
  for (const r of terrain.ramps) {
    const s = { ...look, ...r.look };
    const along = r.axis === 'x';
    const len = along ? r.x1 - r.x0 : r.z1 - r.z0, wid = along ? r.z1 - r.z0 : r.x1 - r.x0;
    const up = r.h1 > r.h0 ? 1 : -1, hi = Math.max(r.h0, r.h1), lo = Math.min(r.h0, r.h1);
    // Built pointing +x with the low end at 0, then turned into place.
    const grp = new THREE.Matrix4().makeRotationY(along ? (up > 0 ? 0 : Math.PI) : (up > 0 ? -Math.PI / 2 : Math.PI / 2));
    grp.setPosition((r.x0 + r.x1) / 2, 0, (r.z0 + r.z1) / 2);
    const wedge = (pts, mat) => {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pts.flat(), 3));
      g.applyMatrix4(grp); g.computeVertexNormals();
      addMesh(g, mat, 0, 0, 0);
    };
    const L = len / 2, W = wid / 2;
    const A = [-L, lo, -W], B = [-L, lo, W], C = [L, hi, W], D = [L, hi, -W];
    const E = [-L, 0, -W], F = [-L, 0, W], G = [L, 0, W], I = [L, 0, -W];
    wedge([A, B, C, A, C, D], std(s.ramp, { side: THREE.DoubleSide }));
    wedge([F, C, B, F, G, C, E, A, D, E, D, I, I, D, C, I, C, G, E, F, B, E, B, A], std(s.side, { side: THREE.DoubleSide }));
    const slope = Math.atan2(hi - lo, len), stripe = std(s.chevron);
    for (let t = -L + 0.9; t < L - 0.5; t += 1.5) {
      const y = lerp(lo, hi, (t + L) / len) + 0.035;
      for (const side of [-1, 1]) {
        const g = new THREE.BoxGeometry(0.34, 0.06, W * 0.82);
        const m4 = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0, side * 0.62, slope, 'ZYX'));
        m4.setPosition(t - 0.28, y - 0.0, side * W * 0.34);
        g.applyMatrix4(m4); g.applyMatrix4(grp);
        addMesh(g, stripe, 0, 0, 0, false);
      }
    }
    for (const side of [-1, 1]) {                      // kerbs down both edges
      const g = new THREE.BoxGeometry(Math.hypot(len, hi - lo), 0.14, 0.26);
      const m4 = new THREE.Matrix4().makeRotationZ(slope);
      m4.setPosition(0, (lo + hi) / 2 + 0.05, side * (W - 0.13));
      g.applyMatrix4(m4); g.applyMatrix4(grp);
      addMesh(g, std(s.trim), 0, 0, 0, false);
    }
  }
  for (const b of terrain.bridges) {
    const s = { ...look, ...b.look };
    const w = b.x1 - b.x0, d = b.z1 - b.z0, cx = (b.x0 + b.x1) / 2, cz = (b.z0 + b.z1) / 2;
    const along = b.axis === 'x';                       // the way you drive across it
    flat(cx, b.h - 0.16, cz, w, 0.36, d, std(s.deck || 0x8a6a45));
    const seam = std(s.seam || 0x4a3624), rail = std(s.rail || 0x3a2c1e);
    const len = along ? w : d, wid = along ? d : w;
    for (let t = -len / 2 + 0.8; t < len / 2; t += 0.95)
      flat(cx + (along ? t : 0), b.h + 0.02, cz + (along ? 0 : t), along ? 0.1 : wid, 0.03, along ? wid : 0.1, seam, false);
    for (const side of [-1, 1]) {
      const off = side * (wid / 2 - 0.16);
      for (let t = -len / 2 + 0.3; t <= len / 2; t += (len - 0.6) / Math.max(2, Math.round(len / 2.2)))
        flat(cx + (along ? t : off), b.h + 0.4, cz + (along ? off : t), 0.24, 0.8, 0.24, rail);
      flat(cx + (along ? 0 : off), b.h + 0.74, cz + (along ? off : 0), along ? len : 0.14, 0.14, along ? 0.14 : len, rail);
      for (let t = -len / 4; t <= len / 4 + 0.01; t += len / 2)
        flat(cx + (along ? t : off), b.h - 3.4, cz + (along ? off : t), 0.6, 6.2, 0.6, rail, false);
    }
  }
}

// One sheet of water under the whole map: it shows wherever the ground is cut
// away, and as the sea round an island.
function buildWater(y, color) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(700, 700), new THREE.MeshStandardMaterial({ color, transparent: true, opacity: 0.86, roughness: 0.25, metalness: 0.1 }));
  m.rotation.x = -Math.PI / 2; m.position.y = y; m.receiveShadow = true; mapGroup.add(m);
}

// The glowing line that marks where the arena ends, laid onto the ground.
function buildBoundary(color, opacity) {
  const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide });
  const pts = [];
  const n = MAP.shape === 'circle' ? 128 : 4;
  const at = i => {
    if (MAP.shape === 'circle') { const a = i / n * TAU; return [Math.sin(a) * (ARENA - 0.6), Math.cos(a) * (ARENA - 0.6)]; }
    const A = ARENA - 0.6, D = DEEP - 0.6;
    return [[-A, -D], [A, -D], [A, D], [-A, D]][i % 4];
  };
  const idx = [];
  for (let i = 0; i <= n; i++) {
    const [x, z] = at(i % n), [x2, z2] = at((i + 1) % n);
    const steps = MAP.shape === 'circle' ? 1 : 60;
    for (let s = 0; s < steps; s++) {
      const t = s / steps, px = lerp(x, x2, t), pz = lerp(z, z2, t);
      const dx = x2 - x, dz = z2 - z, l = Math.hypot(dx, dz) || 1;
      const ox = -dz / l * 0.16, oz = dx / l * 0.16;
      const y = Math.max(0, groundHeight(px, pz)) + 0.06;
      pts.push(px - ox, y, pz - oz, px + ox, y, pz + oz);
    }
  }
  const v = pts.length / 3;
  for (let i = 0; i < v - 2; i += 2) idx.push(i, i + 1, i + 3, i, i + 3, i + 2);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  geo.setIndex(idx);
  mapGroup.add(new THREE.Mesh(geo, mat));
}

// Instanced decoration outside the arena: one draw call per part.
function scatter(n, minEdge, parts, spread) {
  const far = spread || ARENA + 85;
  const meshes = parts.map(pt => new THREE.InstancedMesh(pt.geo, pt.mat, n * (pt.per || 1)));
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), pos = new THREE.Vector3(), scl = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  let placed = 0, tries = 0;
  while (placed < n && tries++ < n * 30) {
    const x = mrand(-far, far), z = mrand(-far, far);
    if (edgeDist(x, z) < minEdge || groundHeight(x, z) < CFG.floor) continue;
    const y = groundHeight(x, z), s = mrand(0.8, 1.6);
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
