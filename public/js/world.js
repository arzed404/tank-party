'use strict';
// Renderer, lights, the height field and the building blocks every map is made of.

const canvas = $('#c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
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

function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h; camera.updateProjectionMatrix();
}
addEventListener('resize', resize); resize();

// ---------------- Height field ----------------
// Every map returns its surface height from height(x, z, edgeDistance). Tanks ride
// on it, shells bury into it and sightlines are blocked by it, so ramps and
// plateaus are real terrain rather than decoration.
const mapGroup = new THREE.Group(); scene.add(mapGroup);
const obstacles = [];
let MAP = null, ARENA = CFG.arena;

function edgeDist(x, z) { return MAP.shape === 'circle' ? Math.hypot(x, z) - ARENA : Math.max(Math.abs(x), Math.abs(z)) - ARENA; }
function groundHeight(x, z) { return MAP ? MAP.height(x, z, edgeDist(x, z)) : 0; }

// Surface normal by sampling around the point.
const _n = { x: 0, y: 1, z: 0 };
function groundNormal(x, z) {
  const e = 0.6;
  const hx = groundHeight(x + e, z) - groundHeight(x - e, z);
  const hz = groundHeight(x, z + e) - groundHeight(x, z - e);
  const nx = -hx / (2 * e), nz = -hz / (2 * e);
  const l = Math.hypot(nx, 1, nz);
  _n.x = nx / l; _n.y = 1 / l; _n.z = nz / l;
  return _n;
}
// tan(slope) walking toward `ang`; positive is uphill.
function slopeAlong(x, z, ang) {
  const s = Math.sin(ang), c = Math.cos(ang), e = 0.8;
  return (groundHeight(x + s * e, z + c * e) - groundHeight(x - s * e, z - c * e)) / (2 * e);
}

// Height-field pieces. A map composes them with Math.max, so a ramp running into
// a plateau joins it cleanly without the two adding up.
const H = {
  // Flat top with sloped sides. A small `slope` gives a cliff, a big one a hill.
  plateau(x, z, cx, cz, hw, hd, h, slope = 1.1) {
    const dx = Math.max(Math.abs(x - cx) - hw, 0), dz = Math.max(Math.abs(z - cz) - hd, 0);
    return h * smooth(c01(1 - Math.hypot(dx, dz) / slope));
  },
  // A driveable strip from a to b, rising from h0 to h1. Off the strip the ground
  // falls away at a fixed, gentle gradient rather than dropping off a lip, so
  // drifting a little wide on the way up is a bumpless slide back down and never
  // an invisible wall that stops the tank dead.
  ramp(x, z, ax, az, bx, bz, halfW, h0, h1, grade = CFG.rampGrade) {
    const dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz || 1;
    const t = ((x - ax) * dx + (z - az) * dz) / L2, tc = c01(t);
    const px = ax + dx * tc, pz = az + dz * tc;
    const off = Math.max(0, Math.hypot(x - px, z - pz) - halfW);
    const over = (t < 0 ? -t : t > 1 ? t - 1 : 0) * Math.sqrt(L2);
    // The climb finishes a little short of the end and the last stretch runs
    // level, so the ramp arrives at the plateau already at its height. Without
    // that the rounded shoulder of the plateau rises faster than the ramp does
    // and leaves a lip at the summit that stops a tank dead.
    return Math.max(0, lerp(h0, h1, c01(tc / 0.82)) - Math.hypot(off, over) * grade);
  },
  mound(x, z, cx, cz, r, h) { return h * smooth(c01(1 - Math.hypot(x - cx, z - cz) / r)); },
  // A long rise, flat along its length, with flanks that fall away at one
  // steady gradient. Straight sides rather than an S-curve: an S-curve is
  // shallow at the bottom and steep in the middle, so a tank climbs halfway up
  // and jams. These you can grind up anywhere, slowly - the ramps are just the
  // quick way.
  ridge(x, z, ax, az, bx, bz, halfW, h, slope = 4) {
    const dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz || 1;
    const t = c01(((x - ax) * dx + (z - az) * dz) / L2);
    const px = ax + dx * t, pz = az + dz * t;
    const off = Math.max(0, Math.hypot(x - px, z - pz) - halfW);
    return Math.max(0, h - off * (h / slope));
  },
};

// ---------------- Obstacles ----------------
const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.9, flatShading: true, ...o });
function addMesh(geo, mat, x, y, z, shadow = true) {
  const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z);
  m.castShadow = shadow; m.receiveShadow = true; mapGroup.add(m); return m;
}
// `top` is an absolute height: shells clear an obstacle only above it.
function addCircle(x, z, r, top, meshes) { obstacles.push({ type: 'circle', x, z, r, top, meshes }); }
function addBox(x, z, hw, hd, top, meshes) { obstacles.push({ type: 'box', x, z, hw, hd, r: Math.hypot(hw, hd), top, meshes }); }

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
  if (collide) addCircle(x, z, r * 0.95, base + h * 1.25, [m]);
  return m;
}

// A ring or filled disc laid onto the height field, so a capture zone hugs the
// hill it sits on instead of hovering over it. Vertices come back relative to
// the centre, so the mesh goes at (cx, 0, cz).
function drapedRing(cx, cz, r0, r1, segs = 56, rings = 1, lift = 0.07) {
  const pos = [], idx = [], row = segs + 1;
  for (let j = 0; j <= rings; j++) {
    const r = Math.max(0.001, lerp(r0, r1, j / rings));
    for (let i = 0; i <= segs; i++) {
      const a = i / segs * TAU, x = cx + Math.sin(a) * r, z = cz + Math.cos(a) * r;
      pos.push(x - cx, groundHeight(x, z) + lift, z - cz);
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
// and a halo on the ground once it has landed. Built the same way on the host and
// on every guest screen, so a drop looks identical wherever you are watching.
function makeCrate(tint = 0xffd34d) {
  const grp = new THREE.Group();
  const box = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.3, 1.5), std(0x6d7a4a, { roughness: 0.8 }));
  box.position.y = 0.65; box.castShadow = true; grp.add(box);
  // The band and the halo are painted with what is inside, so you can tell a
  // shield crate from a rapid-fire crate right across the arena.
  const band = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.26, 1.56), new THREE.MeshBasicMaterial({ color: tint }));
  band.position.y = 0.95; grp.add(band);
  const mark = new THREE.Mesh(new THREE.BoxGeometry(1.58, 0.9, 0.22), new THREE.MeshBasicMaterial({ color: tint }));
  mark.position.y = 0.62; grp.add(mark);
  const chute = new THREE.Mesh(new THREE.SphereGeometry(2.1, 14, 8, 0, TAU, 0, Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: 0xf2f5f7, side: THREE.DoubleSide, transparent: true, opacity: 0.92 }));
  chute.position.y = 3.1; grp.add(chute);
  const halo = new THREE.Mesh(new THREE.RingGeometry(1.5, 2.2, 28),
    new THREE.MeshBasicMaterial({ color: tint, transparent: true, opacity: 0.5, depthWrite: false, side: THREE.DoubleSide }));
  halo.rotation.x = -Math.PI / 2; halo.position.y = 0.05; halo.visible = false; grp.add(halo);
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.3, 7, 8, 1, true),
    new THREE.MeshBasicMaterial({ color: tint, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide }));
  beam.position.y = 4; beam.visible = false; grp.add(beam);
  return { grp, box, chute, halo, band, mark, beam, tint };
}

function buildGround(colorAt) {
  // One grid of vertices, bunched up inside the arena where the terrain matters
  // and spread out over the scenery beyond it. It is drawn as two meshes that
  // share those vertices: only the inner one receives shadows, because the sun's
  // shadow frustum covers the arena and anything outside it would read as night.
  const seg = 168, N = seg + 1, inner = ARENA + 7, far = ARENA + 150, split = 0.7;
  const remap = u => {
    const f = Math.abs(u), sg = Math.sign(u) || 1;
    return f <= split ? sg * (f / split) * inner : sg * (inner + Math.pow((f - split) / (1 - split), 1.8) * (far - inner));
  };
  const pos = new Float32Array(N * N * 3), cols = new Float32Array(N * N * 3), c = new THREE.Color();
  const us = new Float32Array(N);
  for (let i = 0; i < N; i++) us[i] = remap(-1 + 2 * i / seg);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const k = (j * N + i) * 3, x = us[i], z = us[j], y = groundHeight(x, z);
    pos[k] = x; pos[k + 1] = y; pos[k + 2] = z;
    colorAt(c, x, z, y, edgeDist(x, z), noise2(x * 2.3, z * 2.3) * 0.5 + hash3(x, 0, z) * 0.5);
    cols[k] = c.r; cols[k + 1] = c.g; cols[k + 2] = c.b;
  }
  const lim = Math.round(seg * (1 - split) / 2), lo = lim, hi = seg - lim;   // cells inside the fine zone
  const inIdx = [], outIdx = [];
  for (let j = 0; j < seg; j++) for (let i = 0; i < seg; i++) {
    const a = j * N + i, b = a + 1, cc = a + N, d = cc + 1;
    (i >= lo && i < hi && j >= lo && j < hi ? inIdx : outIdx).push(a, cc, b, b, cc, d);
  }
  const posAttr = new THREE.Float32BufferAttribute(pos, 3), colAttr = new THREE.Float32BufferAttribute(cols, 3);
  const all = new THREE.BufferGeometry();
  all.setAttribute('position', posAttr);
  all.setIndex(inIdx.concat(outIdx));
  all.computeVertexNormals();
  const nrmAttr = all.attributes.normal;
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, flatShading: true });
  for (const [idx, shadow] of [[inIdx, true], [outIdx, false]]) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', posAttr); g.setAttribute('normal', nrmAttr); g.setAttribute('color', colAttr);
    g.setIndex(idx);
    const m = new THREE.Mesh(g, mat);
    m.receiveShadow = shadow;
    mapGroup.add(m);
  }
}

// The glowing line that marks where the arena ends, laid onto the terrain.
function buildBoundary(color, opacity) {
  const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide });
  const pts = [];
  const n = MAP.shape === 'circle' ? 128 : 4;
  const at = i => {
    if (MAP.shape === 'circle') { const a = i / n * TAU; return [Math.sin(a) * (ARENA - 0.6), Math.cos(a) * (ARENA - 0.6)]; }
    const A = ARENA - 0.6;
    return [[-A, -A], [A, -A], [A, A], [-A, A]][i % 4];
  };
  const idx = [];
  for (let i = 0; i <= n; i++) {
    const [x, z] = at(i % n), [x2, z2] = at((i + 1) % n);
    const steps = MAP.shape === 'circle' ? 1 : 40;
    for (let s = 0; s < steps; s++) {
      const t = s / steps, px = lerp(x, x2, t), pz = lerp(z, z2, t);
      const dx = x2 - x, dz = z2 - z, l = Math.hypot(dx, dz) || 1;
      const ox = -dz / l * 0.16, oz = dx / l * 0.16;
      const y = groundHeight(px, pz) + 0.06;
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
    if (edgeDist(x, z) < minEdge) continue;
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
// Used by the AI and by the "can I actually hit that" part of the assist lock.
function lineBlocked(x0, y0, z0, x1, y1, z1) {
  const dx = x1 - x0, dz = z1 - z0, L = Math.hypot(dx, dz);
  const steps = Math.min(60, Math.max(4, Math.ceil(L / 1.5)));
  for (let i = 1; i < steps; i++) {
    const t = i / steps, px = x0 + dx * t, pz = z0 + dz * t, py = lerp(y0, y1, t);
    if (py < groundHeight(px, pz)) return true;
    for (const o of obstacles) {
      if (py >= o.top) continue;
      if (o.type === 'box' ? Math.abs(px - o.x) < o.hw && Math.abs(pz - o.z) < o.hd
        : Math.hypot(px - o.x, pz - o.z) < o.r) return true;
    }
  }
  return false;
}
