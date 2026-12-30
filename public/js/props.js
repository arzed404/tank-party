'use strict';
// What arenas are furnished with. Everything is put together from a few plain shapes that
// are shared, stretched and tinted, and welded into one piece when the arena is finished
// (bakeMap in world.js), so a hundred more bricks cost next to nothing.
//
// Two rules keep a map honest: whatever is tall enough to stop a tank is backed by
// `solid`, and only what gives way - leaves, reeds, cloth overhead - can be driven through.

// ---------------- Boxes and round things ----------------
const shade = (color, k) => { const c = new THREE.Color(color).multiplyScalar(k); return c.setRGB(Math.min(1, c.r), Math.min(1, c.g), Math.min(1, c.b)).getHex(); };
const mix = (a, b, t) => new THREE.Color(a).lerp(new THREE.Color(b), t).getHex();
const hexOf = m => (typeof m === 'number' ? m : m.color.getHex());
const cssHex = css => new THREE.Color(css).getHex();
const matOf = m => (typeof m === 'number' ? std(m) : m);
// Lit from within: bulbs, windows, embers.
const glow = color => std(color, { glow: 1 });

const unitBox = (() => {
  const g = new THREE.BufferGeometry(), p = [];
  for (const y of [-0.5, 0.5]) for (const [x, z] of [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]]) p.push(x, y, z);
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setIndex([0, 1, 2, 0, 2, 3, 4, 6, 5, 4, 7, 6, 0, 5, 1, 0, 4, 5, 1, 6, 2, 1, 5, 6, 2, 7, 3, 2, 6, 7, 3, 4, 0, 3, 7, 4]);
  return g;
})();
// A body from outlines one above the other, [height, [[u, v]…]] each with as many corners,
// on a piece `P`: hulls, skulls, hoods. The last one gets a lid.
function loft(P, rings, mat, shadow = true) {
  const n = rings[0][1].length, p = [], turn = rings[0][1].reduce((a, [u, v], i, l) => { const [s, t] = l[(i + 1) % n]; return a + u * t - s * v; }, 0) > 0 ? 1 : -1;
  const at = (k, i) => { const [y, line] = rings[k], [x, z] = P.at(...line[(i * turn % n + n) % n]); p.push(x, P.base + y, z); };
  for (let k = 0; k + 1 < rings.length; k++) for (let i = 0; i < n; i++) for (const [a, b] of [[k, i], [k + 1, i], [k + 1, i + 1], [k, i], [k + 1, i + 1], [k, i + 1]]) at(a, b);
  for (let i = 1; i + 1 < n; i++) for (const b of [0, i + 1, i]) at(rings.length - 1, b);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals();
  return addMesh(g, matOf(mat), 0, 0, 0, shadow);
}
const drums = new Map();
// A cylinder one high and one across the foot, `top` as wide at the top. 0 is a cone.
function drumGeo(top, sides) {
  const key = top.toFixed(2) + '|' + sides;
  let g = drums.get(key);
  if (!g) drums.set(key, g = new THREE.CylinderGeometry(top, 1, 1, sides));
  return g;
}
const lumpGeo = [new THREE.IcosahedronGeometry(1, 0), new THREE.IcosahedronGeometry(1, 1)];

// What things stand on: the ground there, or a level of their own while `downAt` puts
// them up - at the bottom of a cutting, say, with a bridge over their heads.
let _level = null;
const footing = (x, z) => (_level === null ? groundHeight(x, z) : _level);
const downAt = (y, put) => { _level = y; put(); _level = null; };

// A box standing on whatever is under it. Scenery until `solid` backs it.
function block(x, z, w, h, d, mat, rot = 0, lift = 0, shadow = true, base = footing(x, z)) {
  const m = addMesh(unitBox, matOf(mat), x, base + lift + h / 2, z, shadow);
  m.scale.set(w, h, d); m.rotation.y = rot;
  return m;
}
const solid = (x, z, w, d, h, rot = 0, base = footing(x, z)) => addBox(x, z, w / 2, d / 2, base + h, [], rot, base - 0.5);
// Something upright and round, by its middle.
function cyl(x, y, z, r0, r1, h, mat, sides = 9, shadow = true) {
  const up = r1 > 0, m = addMesh(drumGeo(up ? r0 / r1 : 0, sides), matOf(mat), x, y, z, shadow);
  m.scale.set(up ? r1 : r0, h, up ? r1 : r0); if (!up) m.rotation.x = Math.PI;
  return m;
}
// Something laid on the ground that is no more than a colour goes into the floor (floor.js).
const decal = (x, z, w, d, color, rot = 0, alpha = 1) => onFloor(A => A.turned(x, z, rot, () => A.area(-w / 2, -d / 2, w / 2, d / 2, color, alpha)));

// A piece of furniture in a frame of its own: u along it, v across, up from the ground it
// stands on. `rot` is the same angle as a mesh's rotation.y.
function piece(x, z, rot = 0, base = footing(x, z)) {
  const c = Math.cos(rot), s = Math.sin(rot), at = (u, v) => [x + u * c + v * s, z - u * s + v * c];
  return {
    x, z, rot, base, at,
    box(u, v, w, h, d, mat, lift = 0, turn = 0, shadow = true) { const [a, b] = at(u, v); return block(a, b, w, h, d, mat, rot + turn, lift, shadow, base); },
    // Leaning: `tip` about the way it runs, `lean` about the way across.
    slab(u, v, w, h, d, mat, lift, tip = 0, lean = 0, turn = 0) { const m = this.box(u, v, w, h, d, mat, lift - h / 2, turn); m.rotation.set(lean, rot + turn, tip, 'YXZ'); return m; },
    tube(u, v, r0, r1, h, mat, lift = 0, sides = 8, shadow = true) { const [a, b] = at(u, v); return cyl(a, base + lift + h / 2, b, r0, r1, h, mat, sides, shadow); },
    // Lying: along u, or across it.
    roll(u, v, r, len, mat, lift, across = false, sides = 8) { const [a, b] = at(u, v), m = cyl(a, base + lift, b, r, r, len, mat, sides); m.rotation.set(0, rot + (across ? Math.PI / 2 : 0), Math.PI / 2, 'YXZ'); return m; },
    ball(u, v, r, mat, lift, sy = 1, fine = 0) { const [a, b] = at(u, v), m = addMesh(lumpGeo[fine], matOf(mat), a, base + lift, b); m.scale.set(r, r * sy, r); m.rotation.y = a * 3 + b; return m; },
    solid(u, v, w, d, h, lift = 0) { const [a, b] = at(u, v); return addBox(a, b, w / 2, d / 2, base + lift + h, [], rot, base + lift - 0.5); },
    post(u, v, r, h, lift = 0) { const [a, b] = at(u, v); return addCircle(a, b, r, base + lift + h, [], base + lift - 0.5); },
  };
}
// A straight bar between two points in the air.
const _bar = new THREE.Vector3();
function bar(a, b, w, mat, h = w, shadow = true) {
  _bar.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const L = _bar.length(), m = addMesh(unitBox, matOf(mat), (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, shadow);
  m.scale.set(L, h, w); m.rotation.set(0, Math.atan2(-_bar.z, _bar.x), Math.asin(clamp(_bar.y / L, -1, 1)), 'YXZ');
  return m;
}
// Runs through all the points: each stretch with its middle, its length and its angle.
function stretches(pts, each) {
  for (let i = 1; i < pts.length; i++) {
    const [ax, az] = pts[i - 1], [bx, bz] = pts[i], L = Math.hypot(bx - ax, bz - az);
    each((ax + bx) / 2, (az + bz) / 2, L, Math.atan2(-(bz - az), bx - ax), i);
  }
}

// ---------------- Walls ----------------
// Loose bricks at the foot of a breach. Small enough to drive over.
function rubble(x, z, len, rot, mat) {
  const c = Math.cos(rot), s = Math.sin(rot), tint = hexOf(mat);
  onFloor(A => A.blobs(3, 0.5, 1.1, [shade(tint, 0.8)], 0.3, undefined, { at: [x, z, len / 2] }));
  for (let k = 0; k < len * 1.3; k++) {
    const u = mrand(-len / 2, len / 2), v = mrand(-0.7, 0.7), sz = mrand(0.14, 0.32);
    block(x + u * c + v * s, z - u * s + v * c, sz, sz * 0.7, sz, k % 3 ? tint : shade(tint, 0.82), mrand(0, TAU), 0, false);
  }
}
// What a wall is made of: a colour, or { c, cap, kind, thick, beam, shutter }.
const skinOf = s => (typeof s === 'object' && !s.isMaterial ? s : { c: hexOf(s) });
// One tall piece of it, in its own frame. All of them end in a broken crown: the roof is gone.
const WALLS = {
  // Courses, stones that stand out, and dressed ones at both ends.
  stone(Q, L, h, t, k) {
    Q.box(0, 0, L, h, t, k.c);
    for (let y = 0.62; y < h - 0.25; y += 0.7) Q.box(0, 0, L + 0.01, 0.05, t + 0.02, shade(k.c, 0.76), y, 0, false);
    for (let i = 0; i < L * 1.1; i++) Q.box(mrand(-L / 2 + 0.3, L / 2 - 0.3), 0, mrand(0.35, 0.7), mrand(0.22, 0.4), t + 0.07, shade(k.c, mrand(0.82, 1.2)), mrand(0.1, h - 0.5), 0, false);
    for (const e of [-1, 1]) for (let y = 0, i = 0; y < h - 0.3; y += 0.46, i++) Q.box(e * (L / 2 - (i % 2 ? 0.17 : 0.27)), 0, i % 2 ? 0.36 : 0.56, 0.4, t + 0.09, shade(k.cap, i % 2 ? 0.92 : 1), y, 0, false);
    for (let u = -L / 2 + 0.45; u < L / 2 - 0.2; u += 0.9) if (mrand() > 0.42) Q.box(u, 0, mrand(0.4, 0.85), mrand(0.18, 0.55), t * mrand(0.8, 1), shade(k.c, mrand(0.9, 1.1)), h);
  },
  // Thin courses, holes where bricks have come out, and a crown in steps.
  brick(Q, L, h, t, k) {
    Q.box(0, 0, L, h, t, k.c);
    for (let y = 0.4; y < h - 0.1; y += 0.42) Q.box(0, 0, L + 0.01, 0.035, t + 0.015, shade(k.c, 0.72), y, 0, false);
    for (let i = 0; i < L * 0.9; i++) { const u = mrand(-L / 2 + 0.3, L / 2 - 0.3), y = mrand(0.2, h - 0.5), dark = mrand() < 0.35; Q.box(u, 0, mrand(0.3, 0.6), 0.2, t + 0.04, shade(k.c, dark ? 0.6 : mrand(0.86, 1.22)), y, 0, false); }
    if (h > 2.6) Q.box(0, 0, L, 0.2, t + 0.12, k.cap, h * 0.62);
    let y = mrand(0.1, 0.5);
    for (let u = -L / 2; u < L / 2 - 0.1;) { const w = Math.min(mrand(0.4, 0.8), L / 2 - u); if (y > 0.08) Q.box(u + w / 2, 0, w, y, t, shade(k.c, mrand(0.92, 1.08)), h); u += w; y = clamp(y + mrand(-0.32, 0.3), 0, 0.75); }
  },
  // Round timbers, notched over each other at the corners.
  logs(Q, L, h, t, k) {
    const r = 0.27, gap = 0.47, n = Math.max(1, Math.round(h / gap));
    Q.box(0, 0, L - 0.1, h - 0.25, t * 0.5, shade(k.c, 0.55));
    for (let i = 0; i < n; i++) { const cut = i === n - 1 ? mrand(0, L * 0.45) : 0; Q.roll(cut / 2 * (i % 2 ? 1 : -1), 0, r, L - cut + (i % 2 ? 0.5 : 0.1), shade(k.c, mrand(0.84, 1.14)), r + i * gap, false, 7); }
    for (const u of [-L / 2 + 0.4, L / 2 - 0.4]) for (const v of [-1, 1]) if (L > 2.4) Q.box(u, v * (r + 0.03), 0.2, h - 0.2, 0.12, shade(k.c, 0.7), 0, 0, false);
  },
  // Upright planks on a frame, all of a different length by now.
  boards(Q, L, h, t, k) {
    const n = Math.max(1, Math.round(L / 0.46)), w = L / n;
    for (let i = 0; i < n; i++) Q.box(-L / 2 + w * (i + 0.5), 0, w - 0.03, h + (mrand() < 0.3 ? mrand(0.05, 0.4) : -mrand(0, 0.12)), t * 0.4, shade(k.c, mrand(0.82, 1.14)));
    for (const v of [-1, 1]) for (const y of [0.3, h - 0.65]) Q.box(0, v * t * 0.29, L, 0.17, t * 0.2, shade(k.c, 0.66), y);
    for (const u of [-L / 2 + 0.1, L / 2 - 0.1]) Q.box(u, 0, 0.24, h + 0.16, t, shade(k.c, 0.6));
  },
  // Plaster between timbers.
  plaster(Q, L, h, t, k) {
    const beam = k.beam || 0x4a3524, n = Math.max(1, Math.round(L / 1.5)), w = L / n;
    Q.box(0, 0, L - 0.04, h - 0.1, t - 0.12, k.c);
    for (let i = 0; i <= n; i++) Q.box(clamp(-L / 2 + w * i, -L / 2 + 0.12, L / 2 - 0.12), 0, 0.24, h + (i % 2 ? mrand(0, 0.5) : 0), t, beam);
    for (const y of [0, h * 0.48, h - 0.24]) Q.box(0, 0, L, 0.2, t - 0.02, beam, y);
    for (let i = 0; i < n; i++) if (w > 0.9 && (i + n) % 2) for (const v of [-1, 1]) Q.slab(-L / 2 + w * (i + 0.5), v * (t / 2 - 0.05), Math.hypot(w, h * 0.46), 0.16, 0.06, beam, h * 0.26, (i % 2 ? 1 : -1) * Math.atan2(h * 0.46, w)).castShadow = false;
    for (let i = 0; i < L * 0.5; i++) Q.box(mrand(-L / 2 + 0.4, L / 2 - 0.4), 0, mrand(0.3, 0.6), mrand(0.3, 0.5), t - 0.1, shade(k.c, 0.72), mrand(0.3, h - 0.8), 0, false);
    for (let i = 0; i < L * 0.6; i++) Q.box(mrand(-L / 2 + 0.4, L / 2 - 0.4), 0, mrand(0.4, 0.9), mrand(0.12, 0.4), t - 0.16, shade(k.c, 0.95), h - 0.1);
  },
  // Clay: soft edges, the ends of the roof beams, bricks where it has come off.
  adobe(Q, L, h, t, k) {
    Q.box(0, 0, L, h, t, k.c); Q.box(0, 0, L + 0.06, 0.4, t + 0.14, shade(k.c, 0.88));
    for (let u = -L / 2 + 0.3; u < L / 2; u += mrand(0.7, 1.2)) Q.ball(u, 0, mrand(0.3, 0.44), shade(k.c, mrand(0.94, 1.08)), h, mrand(0.4, 1));
    for (let u = -L / 2 + 0.55; u < L / 2 - 0.3; u += 1.15) Q.roll(u, 0, 0.1, t + mrand(0.5, 0.9), k.beam || 0x5a3d26, h - 0.42, true, 6);
    for (let i = 0; i < L * 0.35; i++) { const u = mrand(-L / 2 + 0.6, L / 2 - 0.6), y = mrand(0.5, h - 1); for (let j = 0; j < 4; j++) Q.box(u + (j % 2) * 0.3, 0, 0.28, 0.16, t + 0.03, shade(k.c, mrand(0.6, 0.78)), y + (j >> 1) * 0.2, 0, false); }
  },
  // Corrugated sheet on posts.
  sheet(Q, L, h, t, k) {
    Q.box(0, 0, L, h, t * 0.3, k.c);
    for (let u = -L / 2 + 0.2; u < L / 2; u += 0.4) Q.box(u, 0, 0.14, h - mrand(0, 0.12), t * 0.44, shade(k.c, mrand(0.84, 1.02)), 0, 0, false);
    for (const u of [-L / 2 + 0.1, L / 2 - 0.1]) Q.box(u, 0, 0.2, h + 0.3, t, k.cap);
    for (const y of [0.5, h - 0.35]) Q.box(0, 0, L, 0.14, t * 0.8, k.cap, y);
    for (let i = 0; i < L * 0.4; i++) Q.box(mrand(-L / 2 + 0.5, L / 2 - 0.5), 0, mrand(0.4, 0.9), mrand(0.3, 0.7), t * 0.5, mix(k.c, 0x7a4426, 0.6), mrand(0, h - 1), 0, false);
  },
};
// A run of old wall as [length, height] pieces read along it. Height 0 is a breach. Tall
// pieces stop everything; a piece about a metre high stops a tank but not a level shot -
// the gap you peek and snipe through. `out` is the side that looks away from the house.
function wall(x, z, pieces, rot, skin, out = 0) {
  const s = skinOf(skin), k = { cap: shade(s.c, 1.25), kind: 'stone', thick: 0.7, ...s }, P = piece(x, z, rot);
  let t = -pieces.reduce((n, p) => n + p[0], 0) / 2;
  pieces.forEach(([len, h], i) => {
    const [px, pz] = P.at(t + len / 2, 0); t += len;
    if (!h) { rubble(px, pz, len, rot, k.c); return; }
    const Q = piece(px, pz, rot), tall = q => pieces[q] && pieces[q][1] > 1.8;
    Q.solid(0, 0, len, k.thick, h);
    if (h >= 1.2) { WALLS[k.kind](Q, len, h, k.thick, k); return; }
    // The low stretches wear a dark coping. A pale one reads as a white bump on
    // the ground rather than as a piece of wall.
    if (k.kind === 'logs') for (let y = 0.27; y < h; y += 0.47) Q.roll(0, 0, 0.27, len + 0.1, shade(k.c, mrand(0.84, 1.1)), y, false, 7);
    else { Q.box(0, 0, len, h, k.thick, k.c); for (let y = 0.3; y < h - 0.1; y += 0.32) Q.box(0, 0, len + 0.01, 0.04, k.thick + 0.02, shade(k.c, 0.72), y, 0, false); }
    Q.box(0, 0, len + 0.04, 0.14, k.thick + 0.16, shade(k.beam || k.c, k.beam ? 1 : 0.6), h);
    // A window, if there is wall on both sides of it: its shutters hang there still.
    if (k.shutter && out && tall(i - 1) && tall(i + 1)) for (const e of [-1, 1]) Q.slab(e * (len / 2 + 0.36), out * (k.thick / 2 + 0.07), 0.62, 0.98, 0.07, k.shutter, h + 0.62, e > 0 ? 0.05 : 0, 0).castShadow = false;
  });
}
// Four walls and no roof. n and s read west to east, w and e north to south. `floor` is a
// colour, or paints itself: it gets the brushes and the room's four sides. Gives the frame
// of the room, to put furniture in.
function ruin(cx, cz, w, d, sides, skin, floor) {
  const x0 = cx - w / 2 + 0.2, z0 = cz - d / 2 + 0.2, x1 = cx + w / 2 - 0.2, z1 = cz + d / 2 - 0.2;
  onFloor(A => {
    A.area(x0 - 0.5, z0 - 0.5, x1 + 0.5, z1 + 0.5, 0x000000, 0.22);
    if (typeof floor === 'function') floor(A, x0, z0, x1, z1); else A.boards(x0, z0, x1, z1, w > d ? 'x' : 'z', floor);
    for (let i = 0; i < w * d / 9; i++) A.stain(A.rnd(x0 + 1, x1 - 1), A.rnd(z0 + 1, z1 - 1), A.rnd(0.6, 1.7), 0x000000, 0.2);
  });
  if (sides.n) wall(cx, cz - d / 2, sides.n, 0, skin, -1);
  if (sides.s) wall(cx, cz + d / 2, sides.s, 0, skin, 1);
  if (sides.w) wall(cx - w / 2, cz, sides.w, -Math.PI / 2, skin, 1);
  if (sides.e) wall(cx + w / 2, cz, sides.e, -Math.PI / 2, skin, -1);
  return piece(cx, cz, 0);
}
// Floors for it.
const tiles = (a, b, size = 1) => (A, x0, z0, x1, z1) => A.slabs(x0, z0, x1, z1, size, a, b, { line: shade(a, 0.7) });
const planks = (color, axis = 'x', wide) => (A, x0, z0, x1, z1) => A.boards(x0, z0, x1, z1, axis, color, wide);
const flags = (...colors) => (A, x0, z0, x1, z1) => A.paving(x0, z0, x1, z1, { size: 1.1, colors, gap: shade(colors[0], 0.6) });
// A rug, by its middle.
const rug = (x, z, w, d, color, rim, rot = 0) => onFloor(A => A.turned(x, z, rot, () => { A.area(-w / 2, -d / 2, w / 2, d / 2, rim); A.area(-w / 2 + 0.2, -d / 2 + 0.2, w / 2 - 0.2, d / 2 - 0.2, color); A.area(-w / 2 + 0.55, -d / 2 + 0.55, w / 2 - 0.55, d / 2 - 0.55, rim, 0.5); }));

// A stretch of wall through a garden: brick with piers, at one height all along.
function fence(pts, { h = 1.05, color = 0x7a5a3a, kind = 'pickets', thick = 0.16, gap = 2.2 } = {}) {
  stretches(pts, (x, z, L, rot) => {
    const P = piece(x, z, rot, Math.max(0, groundHeight(x, z))), n = Math.max(1, Math.round(L / gap)), dark = shade(color, 0.8);
    if (kind === 'wall') { P.box(0, 0, L, h, 0.42, color); P.box(0, 0, L + 0.1, 0.12, 0.6, shade(color, 1.2), h); for (let i = 0; i <= n; i++) P.box(-L / 2 + L * i / n, 0, 0.62, h + 0.3, 0.62, dark); P.solid(0, 0, L, 0.5, h + 0.1); return; }
    for (let i = 0; i <= n; i++) P.box(-L / 2 + L * i / n, 0, 0.18, h + 0.12, 0.18, dark);
    if (kind === 'rails') for (const y of [h * 0.38, h * 0.8]) P.box(0, 0, L, 0.14, 0.1, color, y);
    else if (kind === 'iron') { P.box(0, 0, L, 0.08, 0.08, color, h * 0.86); P.box(0, 0, L, 0.08, 0.08, color, 0.18); for (let u = -L / 2 + 0.3; u < L / 2; u += 0.44) P.box(u, 0, 0.06, h, 0.06, color, 0, 0, false); }
    else if (kind === 'boards') { P.box(0, 0, L, h - 0.1, 0.1, color, 0.05); P.box(0, 0.07, L, 0.12, 0.06, dark, h * 0.7); }
    else { for (const y of [h * 0.3, h * 0.72]) P.box(0, 0, L, 0.1, 0.07, dark, y); for (let u = -L / 2 + 0.25; u < L / 2; u += 0.42) P.box(u, 0.05, 0.24, h, 0.06, color, 0, 0, false); }
    P.solid(0, 0, L, Math.max(0.36, thick), h);
  });
}
function hedge(pts, h = 1.15, color = 0x3f6b36, wide = 1.1) {
  stretches(pts, (x, z, L, rot) => {
    const P = piece(x, z, rot);
    P.box(0, 0, L, h * 0.86, wide, color); P.box(0, 0, L - 0.16, h * 0.18, wide - 0.2, shade(color, 1.22), h * 0.84);
    for (let u = -L / 2 + 0.5; u < L / 2; u += 1.1) P.box(u + mrand(-0.3, 0.3), mrand(-0.2, 0.2), mrand(0.5, 0.9), 0.24, wide * 0.7, shade(color, mrand(0.9, 1.35)), h - 0.1, mrand(-0.3, 0.3), false);
    P.solid(0, 0, L, wide, h);
  });
}
function sandbags(x, z, len, rot = 0) {
  const P = piece(x, z, rot), per = Math.max(2, Math.round(len / 0.85)), w = len / per;
  for (let row = 0; row < 3; row++) for (let i = 0; i < per - (row % 2); i++)
    P.box(-len / 2 + w * (i + 0.5 + (row % 2) * 0.5), 0, w * 0.93, 0.3, 0.62 - row * 0.06, (i + row) % 2 ? 0x9a8558 : 0x7f6c42, row * 0.31);
  P.solid(0, 0, len, 0.65, 0.95);
}
// Concrete barriers along a line.
function barriers(pts, color = 0xa3a6a9, alt = color) {
  stretches(pts, (x, z, L, rot) => {
    const P = piece(x, z, rot, Math.max(0, groundHeight(x, z))), n = Math.max(1, Math.round(L / 2.4)), w = L / n;
    for (let i = 0; i < n; i++) { const u = -L / 2 + w * (i + 0.5), c = i % 2 ? alt : color; P.box(u, 0, w - 0.1, 0.34, 0.74, c); P.box(u, 0, w - 0.14, 0.66, 0.34, c, 0.3); }
    P.solid(0, 0, L, 0.7, 0.96);
  });
}
function column(x, z, h, stone, cap = stone) {
  const P = piece(x, z);
  P.tube(0, 0, 0.48, 0.58, h, stone, 0, 9); P.box(0, 0, 1.4, 0.3, 1.4, cap);
  if (h > 2.2) P.box(0, 0, 1.35, 0.25, 1.35, cap, h);
  P.post(0, 0, 0.65, h);
}
// A round tower with a broken crown.
function tower(x, z, r, h, stone, cap) {
  const P = piece(x, z);
  P.tube(0, 0, r * 0.86, r, h, stone, 0, 8); P.tube(0, 0, r * 1.08, r * 1.08, 0.28, cap, h, 8);
  for (let y = 1.1; y < h - 0.5; y += 1.3) P.tube(0, 0, r * (1.02 - 0.14 * y / h), r * (1.02 - 0.14 * y / h), 0.07, shade(hexOf(stone), 0.8), y, 8, false);
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + 0.4; P.box(Math.sin(a) * r * 0.82, Math.cos(a) * r * 0.82, r * 0.5, 0.5, r * 0.36, stone, h + 0.25, a); }
  P.post(0, 0, r, h);
}
// A square one under a pointed roof: a belfry, a mill, a lock keeper's house.
function steeple(x, z, w, h, stone, roof, rot = 0, { clock, lit } = {}) {
  const P = piece(x, z, rot), t = hexOf(stone);
  P.box(0, 0, w, h, w, stone); P.box(0, 0, w + 0.3, 0.24, w + 0.3, roof, h);
  const top = P.tube(0, 0, 0, w * 0.8, w * 0.95, roof, h + 0.24, 4); top.rotation.y = rot + Math.PI / 4;
  for (let y = 1.6; y < h - 1; y += 1.9) P.box(0, 0, w + 0.06, 0.1, w + 0.06, shade(t, 0.8), y, 0, false);
  for (const [u, v, a] of [[0, w / 2, 0], [0, -w / 2, 0], [w / 2, 0, 1], [-w / 2, 0, 1]]) {
    P.box(u, v, a ? 0.08 : w * 0.3, w * 0.42, a ? w * 0.3 : 0.08, lit ? glow(0xffd98a) : 0x23262b, h - w * 0.62, 0, false);
    if (clock) P.box(u * 1.01, v * 1.01, a ? 0.1 : w * 0.46, w * 0.46, a ? w * 0.46 : 0.1, 0xf0ead8, h - w * 1.3, 0, false);
  }
  P.solid(0, 0, w, w, h);
}
// The sails of a windmill, on the side of it that `rot` faces.
function sails(x, z, y, reach, rot, wood, cloth) {
  const hub = new THREE.Matrix4().makeRotationY(rot).setPosition(x, y, z), m = new THREE.Matrix4();
  const put = (w, h, d, dx, dy, dz, a, mat) => {
    const g = new THREE.BoxGeometry(w, h, d); g.translate(dx, dy, dz);
    g.applyMatrix4(m.makeRotationZ(a)); g.applyMatrix4(hub); addMesh(g, matOf(mat), 0, 0, 0);
  };
  put(0.5, 0.5, 0.7, 0, 0, -0.2, 0, wood);
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2 + 0.42;
    put(0.16, reach, 0.14, 0, reach / 2, 0.1, a, wood);
    put(0.95, reach * 0.74, 0.06, 0.5, reach * 0.6, 0.1, a, cloth);
    for (let k = 0; k < 4; k++) put(1, 0.08, 0.1, 0.5, reach * (0.26 + k * 0.23), 0.13, a, wood);
  }
}

// ---------------- Boxes, barrels, things that lie about ----------------
function barrel(x, z, color) {
  const P = piece(x, z);
  P.tube(0, 0, 0.46, 0.46, 1.1, color, 0, 9);
  for (const y of [0.26, 0.78]) P.tube(0, 0, 0.49, 0.49, 0.08, 0x2b2f33, y, 9, false);
  P.post(0, 0, 0.5, 1.12);
}
const barrels = (x, z, at, colors = [0xb0502f, 0x3f6f8f, 0x8a7a3a]) => at.forEach(([dx, dz], i) => barrel(x + dx, z + dz, colors[i % colors.length]));
function crate(x, z, size = 1.4, stack = 1, rot = 0, wood = 0x9a7747) {
  const base = groundHeight(x, z), edge = shade(wood, 0.62);
  for (let i = 0; i < stack; i++) {
    const y = i * size, a = rot + i * 0.14;
    block(x, z, size, size - 0.02, size, wood, a, y, true, base);
    for (const at of [0.02, size - 0.18]) block(x, z, size + 0.06, 0.15, size + 0.06, edge, a, y + at, false, base);
  }
  solid(x, z, size, size, size * stack, rot, base);
}
// Pallets with something on them: 'sacks', 'bricks', 'pipes', or nothing.
function pallet(x, z, rot = 0, load = 'sacks', color = 0xc8b48a) {
  const P = piece(x, z, rot);
  for (const v of [-0.6, 0, 0.6]) P.box(0, v, 1.5, 0.12, 0.2, 0x8a6a42);
  P.box(0, 0, 1.5, 0.08, 1.5, 0xa8845a, 0.12);
  if (load === 'sacks') for (let r = 0; r < 3; r++) for (const u of [-0.36, 0.36]) for (const v of [-0.36, 0.36]) P.box(u, v, 0.68, 0.28, 0.66, shade(color, mrand(0.86, 1.1)), 0.2 + r * 0.28, r % 2 ? 0.08 : -0.06, r > 1);
  else if (load === 'bricks') { P.box(0, 0, 1.3, 0.95, 1.3, color, 0.2); for (const y of [0.45, 0.75]) P.box(0, 0, 1.33, 0.04, 1.33, shade(color, 0.7), y, 0, false); }
  else if (load === 'pipes') for (let i = 0; i < 6; i++) P.roll(0, (i % 3 - 1) * 0.44, 0.21, 2.4, color, 0.42 + (i / 3 | 0) * 0.42);
  P.solid(0, 0, load === 'pipes' ? 2.4 : 1.5, 1.5, load === 'none' ? 0.2 : 1.1);
}
function container(x, z, rot, stack = 1, tint = 0, open = false) {
  const colors = [0xc8553d, 0x2f6f9f, 0x3f8a5a, 0xd9a03f, 0x7a4f8f, 0x9aa3ab], P = piece(x, z, rot), frame = 0x2b2f33;
  for (let i = 0; i < stack; i++) {
    const y = i * 2.6, color = colors[(tint + i * 2) % colors.length];
    P.box(0, 0, 6.1, 2.5, 2.4, color, y);
    for (const e of [-1, 1]) { P.box(e * 3.02, 0, 0.12, 2.55, 2.46, frame, y); P.box(e * 3.07, 0, 0.08, 2.2, 2.14, shade(color, 0.84), y + 0.17, 0, false); }
    for (let u = -2.2; u <= 2.21; u += 1.1) P.box(u, 0, 0.12, 2.1, 2.48, shade(color, 0.7), y + 0.2, 0, false);
    // The lid keeps the box's colour: from above it is most of what you see.
    P.box(0, 0, 6.14, 0.1, 2.44, shade(color, 0.86), y + 2.46);
    for (let u = -2.4; u <= 2.41; u += 1.2) P.box(u, 0, 0.09, 0.05, 2.2, shade(color, 0.6), y + 2.56, 0, false);
    if (!i) for (const v of [-0.6, 0.6]) P.box(-3.12, v, 0.06, 2.2, 0.08, 0xb9bec2, y + 0.15, 0, false);
  }
  P.solid(0, 0, 6.1, 2.4, stack * 2.6);
}
function tyres(x, z, n = 3, color = 0x24262a) {
  const P = piece(x, z);
  for (let i = 0; i < n; i++) { P.tube(mrand(-0.05, 0.05), mrand(-0.05, 0.05), 0.58, 0.58, 0.3, color, i * 0.33, 9); }
  P.tube(0, 0, 0.3, 0.3, 0.02, 0x101214, n * 0.33 - 0.03, 8, false);
  P.post(0, 0, 0.6, n * 0.33);
}
function hay(x, z, rot = 0, stack = 1) {
  const P = piece(x, z, rot);
  for (let i = 0; i < stack; i++) { P.roll(0, 0, 0.72, 1.5, 0xc9a94e, 0.7 + i * 1.3, false, 10); for (const u of [-0.76, 0.76]) P.roll(u, 0, 0.5, 0.04, 0xa88a3c, 0.7 + i * 1.3, false, 10); }
  P.solid(0, 0, 1.6, 1.4, 1.4 * stack);
}
function woodpile(x, z, rot = 0, n = 4, len = 3) {
  const P = piece(x, z, rot);
  for (let r = 0; r < 3; r++) for (let i = 0; i < n - r; i++) { const v = (i - (n - r - 1) / 2) * 0.62, y = 0.32 + r * 0.54, c = shade(0x7a5636, mrand(0.85, 1.15)); P.roll(0, v, 0.31, len, c, y, false, 7); P.roll(len / 2 + 0.01, v, 0.24, 0.04, 0xc9a06a, y, false, 7); P.roll(-len / 2 - 0.01, v, 0.24, 0.04, 0xc9a06a, y, false, 7); }
  P.solid(0, 0, len, n * 0.62, 1.7);
}

// ---------------- Trees and stones ----------------
// `base` is how much taller than its foot it is; leaves can be driven under, the trunk not.
function pine(x, z, k = 1, snow = 0) {
  const P = piece(x, z), greens = snow ? [0x5f7a78, 0x75908d, 0xa9bfc4] : [0x2d4a3a, 0x355642, 0x27403a];
  P.tube(0, 0, 0.22 * k, 0.32 * k, 1.6 * k, 0x4a3a2e, 0, 6);
  [[1.62, 1.3], [1.3, 2.25], [0.96, 3.1]].forEach(([r, y], i) => { P.tube(0, 0, 0, r * k, 1.7 * k, greens[i], Math.max(1.26 + i * 0.7, y * k), 7); });
  P.post(0, 0, 0.6 * k, 4.8 * k);
}
function tree(x, z, k = 1, leaves = 0x4f7f3c, trunk = 0x5a432f) {
  const P = piece(x, z, x + z), h = mrand(1.9, 2.4) * k;
  P.tube(0, 0, 0.2 * k, 0.34 * k, h, trunk, 0, 6);
  for (const [u, v, r, y] of [[0, 0, 1.5, 1.05], [0.95, 0.35, 1.02, 0.55], [-0.8, 0.6, 1.08, 0.7], [0.05, -0.95, 1, 0.5], [0.15, 0.1, 1, 1.9]]) P.ball(u * k, v * k, r * k * mrand(0.92, 1.1), shade(leaves, mrand(0.82, 1.2)), h + y * k, 0.82);
  P.post(0, 0, 0.42 * k, h + 1.4 * k);
}
function birch(x, z, k = 1, leaves = 0x8aa548) {
  const P = piece(x, z, x * 2 + z), h = 3.1 * k;
  P.tube(0, 0, 0.12 * k, 0.19 * k, h, 0xdcd8cc, 0, 6);
  for (const y of [0.7, 1.35, 2.1]) P.box(0, 0, 0.3 * k, 0.09, 0.3 * k, 0x3a3834, y * k, y, false);
  for (const [u, v, r, y] of [[0, 0, 0.95, 0.9], [0.5, 0.2, 0.75, 0.15], [-0.4, 0.35, 0.7, -0.1], [0, 0, 0.62, 1.75]]) P.ball(u * k, v * k, r * k, shade(leaves, mrand(0.85, 1.15)), h + y * k, 1.05);
  P.post(0, 0, 0.32 * k, h);
}
// A boulder that has lain there for ever, with moss or snow on it, and small ones round it.
function boulder(x, z, r = 1.6, h = r * 0.95, color = 0x6a6862, top = 0) {
  const m = makeRock(x, z, r, h, matOf(color), true, top), P = piece(x, z, x + z * 1.7), all = obstacles[obstacles.length - 1].meshes;
  all.push(P.ball(r * 0.62, r * 0.45, r * 0.52, shade(color, 0.9), h * 0.16, 0.8), P.ball(-r * 0.75, r * 0.3, r * 0.4, shade(color, 1.1), h * 0.1, 0.8), P.ball(-r * 0.2, -r * 0.85, r * 0.36, shade(color, 0.82), h * 0.1, 0.8));
  if (top) all.push(P.ball(r * 0.62, r * 0.45, r * 0.4, top, h * 0.34, 0.6));
  onFloor(A => A.blobs(4, r * 0.5, r * 1.2, [shade(color, 0.8), shade(color, 1.1)], 0.3, null, { at: [x, z, r * 1.2] }));
  return m;
}
function deadTree(x, z, k = 1, wood = 0x4a4038) {
  const P = piece(x, z, x * 1.7 + z), foot = [x, P.base, z], fork = [x + 0.2 * k, P.base + 2.3 * k, z];
  bar(foot, fork, 0.42 * k, wood);
  for (const [u, v, y, w] of [[1.3, 0.5, 3.7, 0.2], [-1.1, 0.7, 3.5, 0.22], [0.2, -1.2, 4, 0.18]]) {
    const [a, b] = P.at(u * k, v * k), tip = [a, P.base + y * k, b]; bar(fork, tip, w * k, wood);
    const [c, d] = P.at(u * 1.5 * k, v * 0.4 * k); bar([(fork[0] + tip[0]) / 2, (fork[1] + tip[1]) / 2, (fork[2] + tip[2]) / 2], [c, P.base + (y + 0.3) * k, d], w * 0.6 * k, wood);
  }
  P.post(0, 0, 0.42 * k, 2.6 * k);
}
const bush = (x, z, k = 1, color = 0x4a7a3a) => { const P = piece(x, z, x + z * 2); for (const [u, v, r] of [[0, 0, 0.8], [0.6, 0.2, 0.55], [-0.4, 0.45, 0.6]]) P.ball(u * k, v * k, r * k, shade(color, mrand(0.85, 1.2)), r * k * 0.5, 0.8); };
function palm(x, z, k = 1) {
  const P = piece(x, z), lean = mrand(0, TAU), sx = Math.sin(lean), sz = Math.cos(lean);
  for (let i = 0; i < 5; i++) { const t = i / 4; P.tube(sx * t * t * 0.9, sz * t * t * 0.9, 0.2 * k, 0.26 * k, 1.1 * k, i % 2 ? 0x6b4a32 : 0x75553b, i * k, 6); }
  const top = piece(x + sx * 0.9, z + sz * 0.9, 0, P.base);
  for (let i = 0; i < 7; i++) {
    const a = i * TAU / 7 + lean, c = i % 2 ? 0x3f7f3a : 0x4d8f41;
    for (const [d, y, tip, len] of [[0.85, 5.25, 0.12, 1.5], [2.05, 4.95, -0.62, 1.2]]) { const m = top.slab(Math.cos(a) * d * k, -Math.sin(a) * d * k, len * k, 0.07, 0.56 * k, c, y * k, tip, 0, a); m.castShadow = true; }
  }
  for (const a of [0, 2, 4]) top.ball(Math.sin(a) * 0.24, Math.cos(a) * 0.24, 0.17, 0x5a3d22, 4.95 * k);
  P.post(0, 0, 0.5, 5.2 * k);
}
function cactus(x, z, k = 1) {
  const P = piece(x, z, x + z), green = 0x4f7a3a;
  P.tube(0, 0, 0.3 * k, 0.36 * k, 2.6 * k, green, 0, 7);
  for (const [u, y] of [[0.62, 1.2], [-0.56, 1.7]]) { P.box(u * k * 0.5, 0, 0.6 * k, 0.26 * k, 0.26 * k, green, y * k); P.tube(u * k, 0, 0.17 * k, 0.17 * k, 0.9 * k, 0x5a8842, (y + 0.15) * k, 6); }
  P.post(0, 0, 0.45 * k, 2.6 * k);
}
// Reeds and tall grass: something to look at, nothing to stop anybody.
function reeds(x, z, n = 7, color = 0x7f8a48, tall = 1.3) {
  for (let i = 0; i < n; i++) { const a = mrand(0, TAU), r = mrand(0, 1.1), P = piece(x + Math.sin(a) * r, z + Math.cos(a) * r, a, Math.max(-0.5, groundHeight(x, z))); P.box(0, 0, 0.07, tall * mrand(0.7, 1.15), 0.07, shade(color, mrand(0.8, 1.2)), 0, 0, false); if (i % 3 === 0) P.box(0, 0, 0.13, 0.3, 0.13, 0x6a4a2c, tall * 0.8, 0, false); }
}
// Six-sided pillars of basalt in a clump, tallest in the middle.
function basalt(x, z, r, h, color = 0x4b4a50) {
  const P = piece(x, z, x + z * 1.3), n = Math.max(1, Math.round(r / 0.62));
  for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) {
    const u = (i + (j & 1) / 2) * 1.02, v = j * 0.88, d = Math.hypot(u, v);
    if (d > r - 0.3) continue;
    const H = h * (1 - 0.45 * d / r) * mrand(0.82, 1.08);
    P.tube(u, v, 0.57, 0.57, H, shade(color, mrand(0.85, 1.12)), 0, 6); P.tube(u, v, 0.5, 0.5, 0.04, shade(color, 1.3), H, 6, false);
  }
  P.post(0, 0, r, h * 0.8);
}
// Shards growing out of the ground: ice, crystal.
function shards(x, z, k = 1, color = 0x9fd6ea, lit = false) {
  const P = piece(x, z, x * 1.3 + z);
  for (const [u, v, r, h, tip, lean] of [[0, 0, 0.5, 2.6, 0.1, -0.08], [0.55, 0.2, 0.34, 1.7, -0.4, 0.1], [-0.5, 0.3, 0.36, 1.9, 0.42, 0.12], [0.05, -0.55, 0.3, 1.4, 0.05, -0.45]]) {
    const m = P.tube(u * k, v * k, r * 0.25 * k, r * k, h * k, lit ? glow(color) : shade(color, mrand(0.85, 1.12)), -0.1, 5); m.rotation.set(lean, u * 9, tip);
  }
  P.post(0, 0, 0.8 * k, 2.2 * k);
}

// ---------------- In the street ----------------
function lamp(x, z, { h = 4.2, color = 0xffdf8a, post = 0x3a3e42, arm = 0, rot = 0 } = {}) {
  const P = piece(x, z, rot);
  P.tube(0, 0, 0.09, 0.15, h, post, 0, 6); P.tube(0, 0, 0.2, 0.26, 0.4, post, 0, 6);
  if (arm) { P.box(arm / 2, 0, arm, 0.09, 0.09, post, h - 0.1); P.box(arm, 0, 0.62, 0.14, 0.3, post, h - 0.06); P.box(arm, 0, 0.5, 0.08, 0.24, glow(color), h - 0.14, 0, false); }
  else { P.ball(0, 0, 0.3, glow(color), h + 0.18); P.tube(0, 0, 0.12, 0.34, 0.14, post, h + 0.4, 6); }
  onFloor(A => A.stain(...P.at(arm, 0), 4.2, color, 0.16));
  P.post(0, 0, 0.25, h);
}
function bench(x, z, rot = 0, wood = 0x8a6238) {
  const P = piece(x, z, rot);
  for (const u of [-0.7, 0.7]) P.box(u, 0, 0.12, 0.44, 0.56, 0x33373b);
  P.box(0, 0.06, 1.8, 0.09, 0.5, wood, 0.44); P.slab(0, -0.26, 1.8, 0.46, 0.08, wood, 0.82, 0, -0.18);
  P.solid(0, 0, 1.8, 0.7, 1);
}
function signpost(x, z, rot = 0, board = 0xd9b26a, n = 2) {
  const P = piece(x, z, rot);
  P.tube(0, 0, 0.08, 0.1, 2.6, 0x5a4028, 0, 5);
  for (let i = 0; i < n; i++) P.box(i % 2 ? -0.5 : 0.5, 0, 1.3, 0.32, 0.08, board, 2.1 - i * 0.44, i * 0.5 - 0.2);
  P.post(0, 0, 0.22, 2.5);
}
// A stall: four posts, a counter with something on it and a striped roof of cloth.
function stall(x, z, rot = 0, a = 0xc8463a, b = 0xf0e6d0, goods = [0xd9702a, 0x7aa03a, 0xc83a3a]) {
  const P = piece(x, z, rot), n = 6, w = 3.4;
  for (const u of [-w / 2 + 0.1, w / 2 - 0.1]) for (const v of [-0.95, 0.95]) P.box(u, v, 0.12, v > 0 ? 2.15 : 2.6, 0.12, 0x6a4a2e);
  for (let i = 0; i < n; i++) { const u = -w / 2 + w * (i + 0.5) / n; P.slab(u, 0, w / n + 0.01, 0.07, 2.5, i % 2 ? a : b, 2.5, 0, 0.22); P.box(u, 1.22, w / n, 0.3, 0.05, i % 2 ? a : b, 1.95, 0, false); }
  P.box(0, 0.35, w - 0.3, 0.86, 1.1, 0x8a6238); P.box(0, 0.35, w - 0.1, 0.08, 1.25, 0xa67c4a, 0.86);
  for (let i = 0; i < 4; i++) { const u = -w / 2 + 0.6 + i * (w - 1.2) / 3, c = goods[i % goods.length]; P.box(u, 0.35, 0.66, 0.2, 0.9, 0xb08a55, 0.94); for (let k = 0; k < 4; k++) P.ball(u + mrand(-0.2, 0.2), 0.35 + mrand(-0.3, 0.3), 0.15, shade(c, mrand(0.85, 1.15)), 1.18); }
  P.solid(0, 0.2, w, 1.6, 1.2);
}
function umbrella(x, z, a = 0xc8463a, b = 0xf0e6d0, r = 1.6) {
  const P = piece(x, z);
  P.tube(0, 0, 0.05, 0.05, 2.5, 0xb9b2a4, 0, 5);
  for (let i = 0; i < 2; i++) { const m = P.tube(0, 0, 0, r - i * 0.02, 0.62, i ? b : a, 2.1 + i * 0.012, 8); if (i) m.scale.set(r * 0.55, 0.36, r * 0.55), m.position.y += 0.16; }
  P.tube(0, 0, 0.55, 0.55, 0.06, 0xe6dfcf, 0.72, 9); P.tube(0, 0, 0.3, 0.34, 0.06, 0x3a3e42, 0, 7);
  for (const q of [0.4, 2.5, 4.6]) { const u = Math.sin(q) * 0.98, v = Math.cos(q) * 0.98; P.box(u, v, 0.4, 0.44, 0.4, 0x7a5a3a, 0, q); P.box(u * 1.2, v * 1.2, 0.4, 0.5, 0.07, 0x7a5a3a, 0.42, q); }
  P.post(0, 0, 1.15, 1);
}
function well(x, z, stone = 0x8d8778) {
  const P = piece(x, z, 0.4);
  P.tube(0, 0, 1.05, 1.12, 0.95, stone, 0, 10); P.tube(0, 0, 1.2, 1.2, 0.14, shade(stone, 1.2), 0.9, 10); P.tube(0, 0, 0.85, 0.85, 0.02, 0x16242c, 1.04, 10, false);
  for (const u of [-1, 1]) P.box(u, 0, 0.16, 2.5, 0.16, 0x6a4a2e);
  P.roll(0, 0, 0.1, 2, 0x5a4028, 2.1); for (const s of [-1, 1]) P.slab(0, s * 0.5, 2.6, 0.08, 1.2, 0x8a4a34, 2.75, 0, s * 0.6);
  P.post(0, 0, 1.2, 1.1);
}
// A round basin with a figure in the middle.
function fountain(x, z, r = 3, stone = 0xb3aa98, water = 0x5fa8c4) {
  const P = piece(x, z);
  P.tube(0, 0, r, r + 0.12, 0.75, stone, 0, 16); P.tube(0, 0, r - 0.4, r - 0.4, 0.03, water, 0.75, 16, false); P.tube(0, 0, r - 0.55, r - 0.55, 0.02, shade(water, 1.25), 0.78, 9, false);
  P.tube(0, 0, 0.5, 0.75, 1.5, stone, 0.6, 8); P.tube(0, 0, 1.35, 0.6, 0.35, stone, 1.9, 12); P.tube(0, 0, 1.2, 1.2, 0.04, water, 2.25, 12, false);
  P.tube(0, 0, 0.3, 0.42, 0.9, stone, 2.2, 7); P.ball(0, 0, 0.4, stone, 3.3, 1.3); P.ball(0, 0, 0.26, stone, 3.95);
  for (let i = 0; i < 6; i++) { const a = i * TAU / 6; P.tube(Math.sin(a) * 1.5, Math.cos(a) * 1.5, 0.05, 0.05, 1.5, 0xd9f0f7, 0.72, 4, false); }
  P.post(0, 0, r + 0.1, 1); P.post(0, 0, 0.8, 3.8);
}
function statue(x, z, rot = 0, stone = 0x9a9486, foot = 0x7d776a) {
  const P = piece(x, z, rot);
  P.box(0, 0, 2.2, 0.4, 2.2, foot); P.box(0, 0, 1.6, 1.4, 1.6, foot, 0.4); P.box(0, 0, 1.8, 0.18, 1.8, shade(foot, 1.2), 1.8);
  P.box(-0.2, 0, 0.34, 1.1, 0.4, stone, 1.98); P.box(0.2, 0.08, 0.34, 1.1, 0.4, stone, 1.98); P.box(0, 0, 0.95, 1.1, 0.56, stone, 3.0); P.ball(0, 0, 0.3, stone, 4.42, 1.15);
  P.slab(0.72, 0.25, 0.24, 1.2, 0.26, stone, 3.9, -0.5, 0.5); P.box(-0.62, 0, 0.24, 1, 0.3, stone, 3.0); P.slab(1, 0.5, 0.1, 1.9, 0.1, 0xb9a46a, 4.7, -0.2, 0.3);
  P.solid(0, 0, 2.2, 2.2, 3.6);
}
function grave(x, z, rot = 0, kind = 0, stone = 0x8a8a82) {
  const P = piece(x, z, rot), c = shade(stone, mrand(0.85, 1.1));
  onFloor(A => A.turned(x, z, rot, () => { A.blob(0, 1.1, 1, 0x5a4a34, 0.5, { wide: 0.7 }); }));
  if (kind === 1) { P.box(0, 0, 0.26, 1.7, 0.22, c); P.box(0, 0, 1, 0.24, 0.22, c, 1.05); P.box(0, 0, 0.8, 0.22, 0.6, c); }
  else { P.slab(0, 0, 0.95, 1.15, 0.24, c, 0.55, mrand(-0.06, 0.06), mrand(-0.08, 0.08)); P.roll(0, 0, 0.47, 0.24, c, 1.12, true, 10); P.box(0, 0, 1.2, 0.2, 0.5, c); }
  P.solid(0, 0, 1.1, 0.5, 1.4);
}
// Flags on a string between two poles: 'bunting', or bulbs that glow.
function garland(a, b, colors, { sag = 0.9, step = 0.8, lit = false, size = 0.3 } = {}) {
  const L = Math.hypot(b[0] - a[0], b[2] - a[2]), n = Math.max(2, Math.round(L / step));
  let last = a;
  for (let i = 1; i <= n; i++) {
    const t = i / n, p = [lerp(a[0], b[0], t), lerp(a[1], b[1], t) - sag * 4 * t * (1 - t), lerp(a[2], b[2], t)];
    if (i % 2 === 0 || i === n) { bar(last, p, 0.035, 0x2b2b2b, 0.035, false); last = p; }
    if (i === n) break;
    const c = colors[i % colors.length], m = addMesh(lit ? lumpGeo[0] : drumGeo(0, 3), lit ? glow(c) : std(c), p[0], p[1] - (lit ? 0.12 : 0.22), p[2], false);
    if (lit) m.scale.setScalar(size * 0.5); else { m.scale.set(size * 0.62, size * 1.5, size * 0.2); m.rotation.set(Math.PI, Math.atan2(-(b[2] - a[2]), b[0] - a[0]), 0, 'YXZ'); }
  }
}
function pole(x, z, h = 5, color = 0x6a6f74, r = 0.12) { const P = piece(x, z); P.tube(0, 0, r * 0.7, r, h, color, 0, 6); P.post(0, 0, Math.max(0.24, r), h); return [x, P.base + h, z]; }
function flag(x, z, color, h = 5.4, rot = 0.3) { const P = piece(x, z, rot); P.tube(0, 0, 0.06, 0.09, h, 0xc9c4b8, 0, 5); P.box(0.85, 0, 1.6, 0.95, 0.05, color, h - 1.05); P.box(0.85, 0, 1.62, 0.3, 0.06, shade(color, 1.35), h - 0.72, 0, false); P.post(0, 0, 0.22, h); }

// A ridge tent with its ropes, the flap open on the side it faces.
function tent(x, z, rot = 0, { w = 3.2, d = 4, h = 2.3, color = 0xc9b48a, floor = 0x7a6248 } = {}) {
  const P = piece(x, z, rot), a = Math.atan2(h, w / 2), L = Math.hypot(h, w / 2) + 0.15, dark = shade(color, 0.62);
  for (const s of [-1, 1]) { P.slab(s * w / 4, 0, L, 0.07, d, s > 0 ? color : shade(color, 0.9), h / 2, -s * a); P.slab(s * w * 0.29, 0, L * 0.16, 0.08, d + 0.02, dark, h * 0.42, -s * a); }
  P.box(0, -d / 2 + 0.1, w * 0.5, h * 0.62, 0.05, dark); P.box(0, -d / 2 + 0.1, w * 0.24, h * 0.88, 0.05, dark); P.box(0, d / 2 - 0.12, w * 0.4, h * 0.6, 0.05, 0x17130f, 0, 0, false);
  for (const v of [-1, 1]) { P.box(0, v * d / 2, 0.09, h + 0.3, 0.09, 0x5a4028); for (const u of [-1, 1]) { const p = P.at(0, v * d / 2), q = P.at(u * w * 0.72, v * (d / 2 + 0.9)); bar([p[0], P.base + h, p[1]], [q[0], P.base, q[1]], 0.035, 0xd9ccb0, 0.035, false); } }
  onFloor(A => A.turned(x, z, rot, () => { A.area(-w / 2 - 0.3, -d / 2 - 0.3, w / 2 + 0.3, d / 2 + 1.2, floor, 0.45); }));
  P.solid(0, 0, w * 0.9, d, h * 0.9);
}
// Cloth on four poles, to drive under. Two colours in stripes.
function awning(x, z, rot = 0, w = 5, d = 4, a = 0xb8442f, b = 0xe6d6b0, h = 2.9) {
  const P = piece(x, z, rot), n = Math.max(3, Math.round(w / 0.7)), k = w / n;
  for (const u of [-1, 1]) for (const v of [-1, 1]) { P.box(u * (w / 2 - 0.12), v * (d / 2 - 0.12), 0.16, v > 0 ? h - 0.5 : h, 0.16, 0x5a4028); P.post(u * (w / 2 - 0.12), v * (d / 2 - 0.12), 0.24, h - 0.5); }
  for (let i = 0; i < n; i++) { const u = -w / 2 + k * (i + 0.5), c = i % 2 ? b : a; P.slab(u, 0, k + 0.01, 0.06, d + 0.5, c, h - 0.22, 0, 0.13); P.box(u, d / 2 + 0.22, k, 0.32, 0.05, c, h - 0.84, 0, false); }
}
function trough(x, z, rot = 0, wood = 0x7a5a3a) {
  const P = piece(x, z, rot);
  P.box(0, 0, 2.5, 0.5, 0.85, wood, 0.22); P.box(0, 0, 2.2, 0.03, 0.58, 0x4f8a9a, 0.7, 0, false); for (const u of [-1.3, 1.3]) P.box(u, 0, 0.14, 0.82, 1, shade(wood, 0.7));
  P.solid(0, 0, 2.6, 1, 0.95);
}
// A windpump: a wheel of blades and a vane, on a lattice of its own.
function windpump(x, z, rot = 0.6, h = 7) {
  const P = piece(x, z, rot), steel = 0x8a8f92, at = (u, v, y) => { const [a, b] = P.at(u, v); return [a, P.base + y, b]; };
  for (const u of [-1, 1]) for (const v of [-1, 1]) bar(at(u * 1.1, v * 1.1, 0), at(u * 0.2, v * 0.2, h), 0.13, steel);
  for (const y of [1.6, 3.4, 5.2]) { const w = 2.2 * (1 - y / h) + 0.4 * y / h; for (const s of [-1, 1]) { P.box(0, s * w / 2, w, 0.08, 0.08, steel, y, 0, false); P.box(s * w / 2, 0, 0.08, 0.08, w, steel, y, 0, false); } }
  P.box(0, 0.1, 0.4, 0.4, 0.9, 0x5a4a3a, h); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, m = P.box(Math.cos(a) * 0.95, 0.66, 1, 0.34, 0.06, i % 3 ? 0xc9c4b4 : 0xb8442f, h + 0.2 + Math.sin(a) * 0.95 - 0.17); m.rotation.set(0.3, rot, a, 'YXZ'); }
  P.box(0, -1.5, 0.08, 0.1, 2.4, steel, h + 0.15); P.box(0, -2.7, 0.06, 0.9, 1.1, 0xb8442f, h - 0.2);
  P.solid(0, 0, 2.2, 2.2, h); trough(...P.at(2.6, 0.4), rot + 1.4);
}
// Poles with wires from one to the next.
function telegraph(pts, h = 6.2, wood = 0x5a4632) {
  let last = null;
  pts.forEach(([x, z], i) => {
    const [ax, az] = pts[Math.max(0, i - 1)], [bx, bz] = pts[Math.min(pts.length - 1, i + 1)], P = piece(x, z, Math.atan2(bx - ax, bz - az)), ends = [];
    P.tube(0, 0, 0.1, 0.16, h, wood, 0, 6); P.post(0, 0, 0.26, h);
    for (const [y, w] of [[h - 0.4, 2], [h - 1.1, 1.5]]) { P.box(0, 0, w, 0.13, 0.13, wood, y); for (const s of [-1, 1]) { P.tube(s * (w / 2 - 0.12), 0, 0.05, 0.07, 0.2, 0xd9e2dc, y + 0.13, 5, false); const [a, b] = P.at(s * (w / 2 - 0.12), 0); ends.push([a, P.base + y + 0.3, b]); } }
    if (last) ends.forEach((e, k) => { const f = last[k], m = [(e[0] + f[0]) / 2, (e[1] + f[1]) / 2 - 0.5, (e[2] + f[2]) / 2]; bar(f, m, 0.03, 0x222222, 0.03, false); bar(m, e, 0.03, 0x222222, 0.03, false); });
    last = ends;
  });
}
function forklift(x, z, rot = 0, color = 0xd9982e, load = 0) {
  const P = piece(x, z, rot), dark = 0x2a2d30;
  P.box(-0.3, 0, 1.9, 0.75, 1.15, color, 0.28); P.box(-1.05, 0, 0.5, 0.95, 1.15, shade(color, 0.7), 0.4); P.box(-0.3, 0, 0.6, 0.3, 0.6, dark, 1.03);
  for (const u of [-0.8, 0.45]) for (const v of [-0.5, 0.5]) P.box(u, v, 0.08, 1.2, 0.08, dark, 1); P.box(-0.2, 0, 1.5, 0.08, 1.2, dark, 2.2);
  for (const v of [-0.36, 0.36]) { P.box(0.85, v, 0.12, 2.3, 0.12, dark, 0.1); P.box(1.5, v, 1.2, 0.07, 0.14, 0x8a9096, 0.18); } P.box(0.86, 0, 0.1, 0.4, 0.9, dark, 0.3);
  wheels(P, [-0.95, 0.5], 0.52, 0.3); if (load) { P.box(1.5, 0, 1.1, 0.85, 1.1, load, 0.26); for (const y of [0.4, 0.95]) P.box(1.5, 0, 1.14, 0.1, 1.14, shade(load, 0.65), y, 0, false); }
  P.solid(load ? 0.4 : 0.1, 0, load ? 3.3 : 2.7, 1.25, 1.9);
}
// An office on a building site.
function cabin(x, z, rot = 0, color = 0x5f7f94, lit = true) {
  const P = piece(x, z, rot);
  for (const u of [-2.4, 2.4]) P.box(u, 0, 0.3, 0.3, 2.3, 0x4a4d50); P.box(0, 0, 5.6, 2.35, 2.5, color, 0.3); for (let u = -2.6; u <= 2.61; u += 0.65) P.box(u, 0, 0.06, 2.2, 2.54, shade(color, 0.8), 0.36, 0, false);
  P.box(0, 0, 5.8, 0.14, 2.7, shade(color, 0.55), 2.65); P.box(0, 0, 5.4, 0.06, 2.3, shade(color, 1.25), 2.79);
  for (const u of [-1.5, 1.7]) P.box(u, 1.27, 1.2, 0.8, 0.05, lit ? glow(0xffe2a0) : 0x2f3d47, 1.35, 0, false); P.box(0.1, 1.27, 0.9, 1.9, 0.05, shade(color, 0.5), 0.42, 0, false); P.box(0.1, 1.55, 1.2, 0.3, 0.6, 0x6a6f74);
  P.solid(0, 0, 5.7, 2.6, 2.9);
}
const bollard = (x, z, color = 0x2b2f33) => { const P = piece(x, z, 0, 0); P.tube(0, 0, 0.2, 0.24, 0.62, color, 0, 7); P.tube(0, 0, 0.3, 0.24, 0.16, color, 0.56, 7); P.post(0, 0, 0.26, 0.7); };

// ---------------- On wheels, on rails, afloat ----------------
function wheels(P, us, v, r = 0.36, color = 0x1d2023, wide = 0.24) { for (const u of us) for (const s of [-1, 1]) { P.roll(u, s * v, r, wide, color, r, true, 9); P.roll(u, s * (v + 0.02), r * 0.5, wide, 0x8a9096, r, true, 7); } }
function car(x, z, rot = 0, color = 0x4a7fa8, wrecked = false) {
  const P = piece(x, z, rot), glass = 0x27333c, c = wrecked ? 0x4a3a30 : color;
  P.box(0, 0, 4.1, 0.58, 1.76, c, 0.34); P.box(-0.25, 0, 2.2, 0.56, 1.56, glass, 0.92); P.box(-0.3, 0, 1.7, 0.1, 1.5, c, 1.46); P.slab(0.98, 0, 0.75, 0.06, 1.46, wrecked ? 0x1a1a1a : 0x3f5563, 1.2, -0.75); P.box(1.45, 0, 1.15, 0.08, 1.66, shade(c, 1.08), 0.9);
  for (const v of [-0.58, 0.58]) { P.box(2.06, v, 0.08, 0.18, 0.34, wrecked ? 0x222222 : glow(0xfff2c8), 0.62, 0, false); P.box(-2.06, v, 0.08, 0.16, 0.34, 0x9a1f1a, 0.64, 0, false); }
  for (const u of [-2.04, 2.04]) P.box(u, 0, 0.16, 0.18, 1.7, 0x9aa0a5, 0.32, 0, false);
  wheels(P, [-1.3, 1.3], 0.8, wrecked ? 0.26 : 0.36);
  P.solid(0, 0, 4.1, 1.8, 1.5);
}
function van(x, z, rot = 0, color = 0xd9d4c6, stripe = 0x3f7fa8) {
  const P = piece(x, z, rot);
  P.box(-0.5, 0, 3.8, 1.9, 1.95, color, 0.42); P.box(1.95, 0, 1.2, 1.05, 1.9, color, 0.42); P.slab(1.65, 0, 0.95, 0.07, 1.7, 0x33454f, 1.82, -0.95); P.box(-0.5, 0, 3.84, 0.36, 2, stripe, 1.1, 0, false); P.box(-0.5, 0, 3.7, 0.08, 1.85, shade(color, 1.1), 2.32);
  for (const v of [-0.6, 0.6]) P.box(2.56, v, 0.06, 0.2, 0.36, glow(0xfff2c8), 0.8, 0, false);
  wheels(P, [-1.5, 1.6], 0.88, 0.4); P.solid(0, 0, 5.1, 2, 2.3);
}
// A lorry: 'box', 'flat', 'tank' or 'tip' behind the cab.
function truck(x, z, rot = 0, color = 0xb8442f, kind = 'box', load = 0xcfcabb) {
  const P = piece(x, z, rot), dark = 0x2b2f33;
  P.box(-0.4, 0, 7.2, 0.28, 1.2, dark, 0.62); P.box(3, 0, 1.7, 2.1, 2.3, color, 0.6); P.box(3.3, 0, 1.2, 0.8, 2.36, 0x2f3d47, 1.65, 0, false); P.box(3, 0, 1.74, 0.12, 2.36, shade(color, 1.15), 2.7); P.box(3.88, 0, 0.12, 0.5, 2.2, 0x9aa0a5, 0.7);
  if (kind === 'box') { P.box(-1.1, 0, 5.9, 2.5, 2.4, load, 0.9); P.box(-1.1, 0, 5.94, 0.4, 2.44, color, 1.7, 0, false); P.box(-1.1, 0, 5.8, 0.08, 2.3, shade(load, 1.1), 3.4); }
  else if (kind === 'tank') { P.roll(-1.1, 0, 1.12, 5.7, load, 2, false, 12); for (const u of [-3.6, -1.1, 1.4]) P.roll(u, 0, 1.17, 0.14, 0x6a7076, 2, false, 12); P.box(-1.1, 0, 4.6, 0.12, 0.6, 0x6a7076, 3.08); }
  else if (kind === 'tip') { P.box(-1.1, 0, 5.7, 1.3, 2.4, color, 0.95); P.box(-1.1, 0, 5.3, 0.1, 2, load, 2.2); for (const [u, v] of [[-2.4, 0.3], [-0.8, -0.3], [0.4, 0.4]]) P.ball(u, v, 0.85, shade(load, mrand(0.85, 1.1)), 2.2, 0.6); }
  else { P.box(-1.1, 0, 5.9, 0.2, 2.4, 0x8a6a42, 0.9); for (const u of [-4, 1.75]) P.box(u, 0, 0.12, 0.8, 2.4, dark, 1); }
  wheels(P, [-3.2, -2.1, 2.8], 1.02, 0.5); P.solid(-0.15, 0, 7.9, 2.45, kind === 'flat' ? 1.3 : kind === 'tip' ? 2.3 : 3.2); if (kind === 'flat') P.solid(3, 0, 1.7, 2.4, 2.7);
}
// (`track` paints it, for the bottom of a cutting; `rails` lays it on the ground.)
function track(A, pts, { gauge = 1.36, bed = 0, tie = 0x574431, rail = 0xa3aab0 } = {}) {
  if (bed) A.line(pts, 3.4, bed, { alpha: 0.9, round: true, cap: 'round' });
  A.along(pts, 0.92, (x, z, ux, uz) => A.turned(x, z, -Math.atan2(uz, ux), () => { A.area(-0.19, -1.12, 0.19, 1.12, shade(tie, A.rnd(0.85, 1.15))); A.area(0.19, -1.12, 0.26, 1.12, 0x000000, 0.3); }));
  for (const s of [-1, 1]) for (const [w, c, a] of [[0.3, 0x000000, 0.35], [0.15, rail, 1]]) A.line(A.offset(pts, s * gauge / 2), w, c, { alpha: a, round: true });
}
function rails(pts, { buffers = false, ...look } = {}) {
  onFloor(A => track(A, pts, look));
  if (buffers) { const [a, b] = pts.slice(-2), P = piece(b[0], b[1], Math.atan2(-(b[1] - a[1]), b[0] - a[0])); P.box(0, 0, 0.5, 1.1, 2.4, 0xb8442f); P.box(-0.3, 0, 0.12, 0.3, 2.5, 0xf0e6d0, 0.7); for (const v of [-0.7, 0.7]) P.roll(-0.45, v, 0.24, 0.4, 0x2b2f33, 0.85); P.solid(0, 0, 0.8, 2.5, 1.3); }
}
function bogies(P, us, dark = 0x26282b) { for (const u of us) { P.box(u, 0, 1.5, 0.3, 1.5, dark, 0.42); for (const d of [-0.45, 0.45]) for (const v of [-0.72, 0.72]) P.roll(u + d, v, 0.38, 0.14, dark, 0.38, true, 9); } }
// Rolling stock: 'box', 'open', 'tank', 'flat', 'coach'.
function wagon(x, z, rot = 0, kind = 'box', color = 0x84462f, load = 0x3a3c40) {
  const P = piece(x, z, rot), dark = 0x33302c;
  P.box(0, 0, 7.2, 0.28, 2.2, dark, 0.78); bogies(P, [-2.4, 2.4]);
  for (const u of [-3.7, 3.7]) for (const v of [-0.6, 0.6]) P.roll(u, v, 0.18, 0.22, dark, 0.92);
  if (kind === 'tank') { P.roll(0, 0, 1.08, 6.6, color, 2.05, false, 12); for (const u of [-2.6, 0, 2.6]) P.roll(u, 0, 1.12, 0.14, dark, 2.05, false, 12); P.tube(0, 0, 0.4, 0.4, 0.4, dark, 3.05, 8); P.solid(0, 0, 7.3, 2.3, 3.1); return; }
  if (kind === 'flat') { P.box(0, 0, 7.2, 0.16, 2.4, 0x8a6a42, 1.04); P.solid(0, 0, 7.3, 2.4, 1.25); return; }
  const h = kind === 'open' ? 1.5 : kind === 'coach' ? 2.3 : 2.2;
  P.box(0, 0, 7, h, 2.36, color, 1.04);
  if (kind === 'coach') { for (let u = -2.8; u <= 2.81; u += 1.12) P.box(u, 0, 0.72, 0.8, 2.42, glow(0xffe2a0), 1.9, 0, false); P.box(0, 0, 7.04, 0.14, 2.42, 0xe8dcc0, 1.6, 0, false); P.box(0, 0, 7.1, 0.16, 2.5, shade(color, 0.6), 1.04 + h); P.box(0, 0, 6.6, 0.18, 1.5, shade(color, 0.7), 1.2 + h); }
  else { for (let u = -3.4; u <= 3.41; u += 1.36) P.box(u, 0, 0.12, h, 2.44, shade(color, 0.7), 1.04, 0, false); if (kind === 'box') { P.box(0, 0, 1.6, h - 0.2, 2.46, shade(color, 1.18), 1.12, 0, false); P.box(0, 0, 7.1, 0.14, 2.44, shade(color, 0.75), 1.04 + h); } else { P.box(0, 0, 6.7, 0.1, 2.1, load, 1 + h); for (let i = 0; i < 7; i++) P.ball(-2.8 + i * 0.94, mrand(-0.5, 0.5), mrand(0.5, 0.75), shade(load, mrand(0.8, 1.25)), 1.05 + h, 0.55); } }
  P.solid(0, 0, 7.3, 2.45, 1.1 + h);
}
function locomotive(x, z, rot = 0, color = 0x2f4a3a, trim = 0xc8463a, steam = true) {
  const P = piece(x, z, rot), dark = 0x1f2225, brass = 0xc9a24a;
  P.box(0, 0, 8.4, 0.34, 2.3, trim, 0.86);
  if (steam) {
    P.roll(1.15, 0, 0.98, 5.4, color, 2.16, false, 12); P.roll(3.9, 0, 1.02, 0.5, dark, 2.16, false, 12); for (const u of [-0.8, 0.9, 2.5]) P.roll(u, 0, 1.01, 0.1, brass, 2.16, false, 12);
    P.tube(3.3, 0, 0.46, 0.3, 1.25, dark, 3, 8); P.tube(1.7, 0, 0.36, 0.4, 0.5, brass, 3, 8); P.tube(0.3, 0, 0.3, 0.34, 0.42, color, 3, 8);
    P.box(-2.75, 0, 2.3, 2.5, 2.3, color, 1.2); P.box(-2.75, 0, 2.7, 0.16, 2.6, dark, 3.7); for (const v of [-1.16, 1.16]) P.box(-2.6, v, 0.9, 0.8, 0.06, 0x24303a, 2.5, 0, false);
    P.slab(4.45, 0, 0.8, 0.5, 2, trim, 0.6, 0.5); P.ball(4.2, 0, 0.26, glow(0xffe9b0), 2.9);
  } else {
    P.box(0.9, 0, 5.8, 1.7, 1.9, color, 1.2); P.box(-2.7, 0, 2.2, 2.5, 2.3, color, 1.2); P.box(-2.7, 0, 2.26, 0.7, 2.36, 0x24303a, 2.6, 0, false); P.box(-2.7, 0, 2.4, 0.14, 2.44, dark, 3.7); P.box(0.9, 0, 5.84, 0.3, 1.96, 0xf0e6d0, 1.9, 0, false); for (let u = -0.8; u < 3.4; u += 0.6) P.box(u, 0, 0.3, 0.1, 1.5, dark, 2.9, 0, false);
  }
  for (const u of [-2.4, -0.6, 1.2]) for (const v of [-0.8, 0.8]) P.roll(u, v, 0.62, 0.18, dark, 0.62, true, 10); for (const u of [2.7, 3.5]) for (const v of [-0.8, 0.8]) P.roll(u, v, 0.36, 0.18, dark, 0.36, true, 9);
  P.box(-0.6, 0, 4, 0.12, 1.96, 0x9aa0a5, 0.58, 0, false);
  P.solid(0, 0, 8.6, 2.4, 3.2);
}
function cart(x, z, rot = 0, load = 0x34383c) {
  const P = piece(x, z, rot);
  P.box(0, 0, 1.8, 0.7, 1.2, 0x5b4a3a, 0.42); P.box(0, 0, 1.92, 0.12, 1.32, 0x3a3e42, 1.1);
  for (let k = 0; k < 5; k++) P.ball(mrand(-0.6, 0.6), mrand(-0.35, 0.35), mrand(0.22, 0.34), shade(load, mrand(0.85, 1.3)), 1.2, 0.8);
  for (const u of [-0.55, 0.55]) for (const v of [-0.62, 0.62]) P.roll(u, v, 0.3, 0.12, 0x2b2f33, 0.3, true, 9);
  P.solid(0, 0, 1.9, 1.35, 1.3);
}
// A farm waggon with big spoked wheels.
function dray(x, z, rot = 0, load = 'hay', wood = 0x7a5636) {
  const P = piece(x, z, rot);
  P.box(0, 0, 3.6, 0.16, 1.7, wood, 0.8); for (const v of [-0.85, 0.85]) P.slab(0, v, 3.6, 0.5, 0.08, shade(wood, 1.15), 1.2, 0, v * 0.25); P.box(2.6, 0, 1.8, 0.12, 0.12, wood, 0.7);
  for (const [u, r] of [[-1.15, 0.72], [1.2, 0.55]]) for (const v of [-1, 1]) { P.roll(u, v, r, 0.12, 0x4a3420, r, true, 11); P.roll(u, v, r * 0.72, 0.14, wood, r, true, 11); P.roll(u, v, 0.14, 0.22, 0x33261a, r, true, 6); }
  if (load === 'hay') for (const [u, v, r] of [[-0.9, 0, 0.95], [0.4, 0.1, 1], [-0.2, -0.2, 0.9]]) P.ball(u, v, r, shade(0xc9a94e, mrand(0.9, 1.1)), 1.25, 0.75);
  else if (load === 'barrels') for (const u of [-1.1, 0, 1.1]) P.roll(u, 0, 0.42, 1.2, 0x8a5a34, 1.32, true, 9);
  P.solid(0, 0, 3.8, 2.1, 1.7);
}
function wreck(x, z, rot = 0) {
  const P = piece(x, z, rot), burnt = 0x2c2a28, rust = 0x5a3a28;
  onFloor(A => { A.stain(x, z, 3.4, 0x000000, 0.55); });
  for (const v of [-0.85, 0.85]) { P.box(0, v, 2.7, 0.6, 0.55, burnt, 0.05); for (let u = -1; u <= 1; u += 0.5) P.roll(u, v, 0.22, 0.6, 0x1d1c1b, 0.24, true, 8); }
  P.box(0, 0, 2.3, 0.55, 1.5, rust, 0.5); P.box(0.2, 0, 1.15, 0.5, 1.15, burnt, 1.05, 0.55); P.slab(1.35, -0.7, 1.9, 0.2, 0.2, burnt, 1.25, -0.22, 0, 0.55); P.box(-0.9, 0.3, 0.6, 0.1, 0.7, rust, 1.06, 0.3);
  P.solid(0, 0, 2.7, 2.25, 1.55);
}
function boat(x, z, rot = 0, color = 0x9a4a34, { y = null, k = 1, mast = false } = {}) {
  const P = piece(x, z, rot, y == null ? Math.max(-0.45, groundHeight(x, z)) : y), dark = shade(color, 0.6);
  P.box(0, 0, 2.6 * k, 0.6 * k, 1.3 * k, color); for (const s of [-1, 1]) P.slab(1.65 * k, s * 0.33 * k, 1.25 * k, 0.6 * k, 0.14 * k, color, 0.3 * k, 0, 0, s * 0.5);
  P.box(-1.32 * k, 0, 0.12 * k, 0.7 * k, 1.3 * k, dark); P.box(0.1 * k, 0, 2.3 * k, 0.04, 1 * k, 0xb08a55, 0.52 * k, 0, false); for (const u of [-0.7, 0.4]) P.box(u * k, 0, 0.28 * k, 0.08 * k, 1.25 * k, 0xc9a06a, 0.6 * k); for (const s of [-1, 1]) P.box(0, s * 0.64 * k, 2.7 * k, 0.1 * k, 0.1 * k, dark, 0.58 * k);
  if (mast) { P.tube(0.3 * k, 0, 0.06 * k, 0.09 * k, 4.6 * k, 0x6a4a2e, 0.4, 5); P.slab(-0.55 * k, 0, 1.7 * k, 3.4 * k, 0.05, 0xf0e6d0, 3 * k, 0); P.box(-0.55 * k, 0, 1.8 * k, 0.1 * k, 0.1 * k, 0x6a4a2e, 1.2 * k); }
  if (groundHeight(x, z) > CFG.floor) P.solid(0.3 * k, 0, 3.8 * k, 1.4 * k, 0.75 * k);
}

// ---------------- Works ----------------
// A standing tank for oil or water, with a rail round the top and a ladder.
function silo(x, z, r, h, color = 0xc9ccc8, band = 0x8a9096) {
  const P = piece(x, z, 0.5), n = Math.max(10, Math.round(r * 5));
  P.tube(0, 0, r, r, h, color, 0, n); P.tube(0, 0, r * 0.25, r + 0.05, r * 0.22, shade(color, 1.08), h, n);
  for (let y = 0.9; y < h; y += 1.5) P.tube(0, 0, r + 0.05, r + 0.05, 0.1, band, y, n, false);
  for (let i = 0; i < h * 2; i++) P.box(0, r + 0.16, 0.5, 0.06, 0.06, band, 0.4 + i * 0.5, 0, false); for (const u of [-0.25, 0.25]) P.box(u, r + 0.16, 0.06, h, 0.06, band, 0.2, 0, false);
  onFloor(A => A.ring(x, z, r + 0.5, 0.6, 0x000000, 0.18));
  P.post(0, 0, r + 0.05, h);
}
function chimney(x, z, r = 1, h = 9, color = 0x9a5a44, bands = 0xe6dfcf) {
  const P = piece(x, z);
  P.box(0, 0, r * 2.6, 1.3, r * 2.6, shade(color, 0.8)); P.tube(0, 0, r * 0.68, r, h, color, 1, 10); P.tube(0, 0, r * 0.8, r * 0.76, 0.5, shade(color, 0.7), h + 0.7, 10);
  for (const t of [0.72, 0.86]) P.tube(0, 0, r * (1.02 - 0.32 * t), r * (1.05 - 0.32 * t), h * 0.07, bands, 1 + h * t, 10, false);
  P.solid(0, 0, r * 2.6, r * 2.6, 1.4); P.post(0, 0, r, h);
}
// A pipe along the ground or overhead, on trestles. Lower than a tank is tall, it is a wall.
function pipe(pts, r = 0.4, y = 0.7, color = 0x9aa3a8, { step = 4, foot = 0x5a5f64 } = {}) {
  stretches(pts, (x, z, L, rot, i) => {
    const P = piece(x, z, rot, 0), n = Math.max(1, Math.round(L / step));
    P.roll(0, 0, r, L + r * 0.6, color, y, false, 9);
    for (let k = 0; k <= n; k++) {
      const u = -L / 2 + L * k / n, [a, b] = P.at(u, 0), g = groundHeight(a, b);
      if (k && k < n) P.roll(u, 0, r * 1.2, 0.16, shade(color, 0.75), y, false, 9);
      if (g > -0.1) { P.box(u, 0, 0.24, Math.max(0.1, y - r), 0.24, foot, 0, 0, y > 1); P.box(u, 0, 0.3, 0.12, r * 2.4, foot, Math.max(0, y - r - 0.12)); if (y - r > 2) addCircle(a, b, 0.3, y, [], -0.5); }
    }
    if (y - r < 2) addBox(x, z, L / 2, r, y + r, [], rot, Math.min(-0.5, y - r - 0.5));
  });
}
// A belt on legs, climbing from one end to the other.
function conveyor(ax, az, ay, bx, bz, by, color = 0xc9a23a) {
  const L = Math.hypot(bx - ax, bz - az), rot = Math.atan2(-(bz - az), bx - ax), ga = groundHeight(ax, az), n = Math.max(2, Math.round(L / 3.6));
  const a = [ax, ga + ay, az], b = [bx, ga + by, bz], c = Math.cos(rot), s = Math.sin(rot);
  bar(a, b, 1.3, 0x33363a, 0.2); for (const v of [-0.7, 0.7]) bar([a[0] + v * s, a[1] + 0.12, a[2] + v * c], [b[0] + v * s, b[1] + 0.12, b[2] + v * c], 0.12, color, 0.42);
  for (let i = 0; i <= n; i++) {
    const t = i / n, x = lerp(ax, bx, t), z = lerp(az, bz, t), y = lerp(a[1], b[1], t), g = groundHeight(x, z), P = piece(x, z, rot, g);
    if (y - g > 0.5) for (const v of [-0.6, 0.6]) P.box(0, v, 0.18, y - g, 0.18, color);
    if (y - g > 2.4) { P.solid(0, 0, 0.4, 1.5, y - g); if (i % 2) { const [p, q] = [P.at(0, -0.6), P.at(0, 0.6)]; bar([p[0], g + 0.3, p[1]], [q[0], y - 0.3, q[1]], 0.08, color); } }
  }
  const low = clamp((2.4 - ay) / (by - ay || 1), 0, 1);                                       // as far as it is in anybody's way
  if (low > 0) addBox(lerp(ax, bx, low / 2), lerp(az, bz, low / 2), L * low / 2, 0.75, ga + lerp(ay, by, low) + 0.3, [], rot, ga - 0.5);
}
// A mine derrick over a timber footing.
function rig(x, z) {
  const P = piece(x, z), steel = 0x8a5a32;
  P.box(0, 0, 2.4, 1.3, 2.4, 0x4d4740); P.solid(0, 0, 2.4, 2.4, 1.6);
  for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) bar([x + sx * 0.9, P.base + 1.2, z + sz * 0.9], [x + sx * 0.4, P.base + 6.8, z + sz * 0.4], 0.2, steel);
  for (const y of [2.6, 4.1, 5.5]) { const w = 1.6 - (y - 1.2) * 0.17; P.box(0, w / 2, w, 0.12, 0.12, steel, y); P.box(0, -w / 2, w, 0.12, 0.12, steel, y); P.box(w / 2, 0, 0.12, 0.12, w, steel, y); P.box(-w / 2, 0, 0.12, 0.12, w, steel, y); }
  P.box(0, 0, 1.1, 0.5, 1.1, steel, 6.6); P.roll(0, 0, 0.72, 0.16, 0x2b2f33, 7.6, true, 14); P.roll(0, 0, 0.5, 0.18, 0x6a6f74, 7.6, true, 14);
}
// A lattice mast: for wires, for lights, for the radio.
function mast(x, z, h = 11, color = 0x8a9096, { w = 1.6, arms = 0, dish = false, lights = false } = {}) {
  const P = piece(x, z, 0.3), n = Math.round(h / 2);
  const at = (i, q) => { const t = i / n, r = w / 2 * (1 - 0.78 * t), [a, b] = P.at([1, 1, -1, -1][q] * r, [1, -1, -1, 1][q] * r); return [a, P.base + h * t, b]; };
  for (let q = 0; q < 4; q++) { bar(at(0, q), at(n, q), 0.13, color); for (let i = 0; i < n; i++) bar(at(i, q), at(i + 1, (q + 1) % 4), 0.07, color, 0.07, false); }
  for (let k = 0; k < arms; k++) { P.box(0, 0, 4.4 - k, 0.14, 0.14, color, h - 0.8 - k * 1.5); for (const u of [-2, 2]) P.tube(u * (1 - k * 0.22), 0, 0.09, 0.09, 0.5, 0x6a4a3a, h - 1.3 - k * 1.5, 5); }
  if (dish) { const m = P.tube(0.6, 0.3, 1.1, 0.2, 0.5, 0xe6e8ea, h - 1.6, 12); m.rotation.set(1.1, 0.6, 0, 'YXZ'); }
  if (lights) for (const u of [-0.8, 0, 0.8]) P.box(u, 0.2, 0.62, 0.5, 0.2, glow(0xfff6dc), h);
  P.ball(0, 0, 0.16, glow(0xff5a3a), h + 0.3); P.solid(0, 0, w, w, h);
}
// A gantry crane astride a quay or a track from x0 to x1: four legs to drive between.
function gantry(x0, x1, z, paint = 0xd8a13c, steel = 0x6f747b, y = 9) {
  const mid = (x0 + x1) / 2, span = Math.abs(x1 - x0);
  for (const x of [x0, x1]) {
    const P = piece(x, z, 0, 0);
    for (const v of [-2.4, 2.4]) { P.box(0, v, 0.7, y, 0.7, paint); addCircle(x, z + v, 0.55, y, [], -0.5); }
    P.box(0, 0, 0.6, 0.5, 5.6, steel, y * 0.62 + 0.5); P.box(0, 0, 0.5, 0.5, 4.6, paint, y * 0.62);
    for (const v of [-2.4, 2.4]) P.box(0, v, 1.1, 0.5, 1.4, 0xd9b23a, 0);
  }
  for (const v of [-1.3, 1.3]) { block(mid, z + v, span + 5, 0.7, 0.5, paint, 0, y, true, 0); for (let u = -span / 2; u < span / 2; u += 1.8) bar([mid + u, y + 0.7, z + v], [mid + u + 0.9, y + 1.5, z + v], 0.1, paint, 0.1, false); block(mid, z + v, span + 1, 0.16, 0.16, paint, 0, y + 1.5, false, 0); }
  block(mid + span * 0.18, z, 2, 0.9, 3.4, steel, 0, y + 0.6, true, 0); block(mid + span * 0.18, z, 1.4, 1.2, 1.4, 0xdfe6ea, 0, y - 1.3, true, 0);
  for (const v of [-0.5, 0.5]) block(mid + span * 0.18 - 1.5, z + v, 0.06, 3.4, 0.06, 0x2b2f33, 0, y - 3.4, false, 0); block(mid + span * 0.18 - 1.5, z, 1.7, 0.3, 1.7, 0xc8553d, 0, y - 3.7, true, 0);
}
// A dockside crane: scenery, tall enough to give the harbour its scale.
function crane(x, z, rot = 0, paint = 0xd8a13c) {
  const base = Math.max(0, groundHeight(x, z)), P = piece(x, z, rot, base), leg = 0x5b6066;
  for (const u of [-2.6, 2.6]) for (const v of [-2.6, 2.6]) { P.box(u, v, 0.6, 11, 0.6, leg); const [a, b] = P.at(u, v); addCircle(a, b, 0.45, base + 11, [], base - 0.5); }
  for (const v of [-2.6, 2.6]) { P.box(0, v, 5.2, 0.4, 0.4, leg, 6); P.box(v, 0, 0.4, 0.4, 5.2, leg, 6); }
  P.box(0, 0, 7, 1.2, 7, paint, 11); P.box(0, -2, 3, 2.4, 3.4, shade(paint, 1.15), 12.2); P.box(0, -0.2, 2.4, 1, 0.2, 0x2f3d47, 13, 0, false);
  P.slab(0, 8, 1.1, 0.8, 16, paint, 14.6, 0, -0.18); P.box(0, 14, 0.1, 8, 0.1, leg, 7.4, 0, false); P.box(0, 14, 1.6, 0.5, 1.6, 0xc8553d, 6.9);
}
// Steam or smoke that hangs there: a few pale puffs, see-through on purpose.
const steam = (x, z, y, k = 1, color = 0xe6eaec) => { const P = piece(x, z, x); for (const [u, h, r] of [[0, 0, 0.7], [0.5, 1.2, 1], [0.2, 2.6, 1.3], [1.1, 4, 1.6]]) P.ball(u * k, u * 0.4 * k, r * k, std(color, { veil: 0.34 }), y + h * k, 0.9, 1).castShadow = false; };

// Mountains all round, far out: something for the horizon to end in. Seen from above
// they are out of the picture, and from down there the haze is over them.
// Ridged, no two sides of one the same. The second of each pair is the snow on it.
const peakGeo = [0, 1, 2].map(k => {
  const n = 14, rings = [0, 0.2, 0.42, 0.62, 0.8, 1], at = (i, t, more = 1) => { const a = i / n * TAU, w = (1 - t) * (i % 2 ? 1 : 0.68) * (0.78 + 0.44 * hash3(i % n, k, 5)) * (1 + (hash3(i % n, t * 10, k) - 0.5) * 0.35 * (1 - t)) * more; return [Math.sin(a) * w, t + (t && t < 1 ? (hash3(i % n, t * 7, k + 3) - 0.5) * 0.07 : 0), Math.cos(a) * w]; };
  const make = (levels, more) => {
    const p = [];
    for (let j = 1; j < levels.length; j++) for (let i = 0; i < n; i++) { const a = at(i, levels[j - 1](i), more), b = at(i + 1, levels[j - 1](i + 1), more), c = at(i + 1, levels[j](i + 1), more), d = at(i, levels[j](i), more); p.push(...a, ...b, ...c); if (levels[j](i) < 1) p.push(...a, ...c, ...d); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); return g;
  };
  return [make(rings.map(t => () => t), 1), make([i => (i % 2 ? 0.52 : 0.66) + (hash3(i % n, k, 9) - 0.5) * 0.12, () => 0.8, () => 1], 1.05)];
});
function peaks({ n = 16, far = [175, 260], high = [40, 90], wide = [45, 80], color = 0x6a7076, tip = 0, from = 0, to = TAU } = {}) {
  for (let i = 0; i < n; i++) {
    const a = lerp(from, to, (i + mrand(0.1, 0.9)) / n), r = mrand(...far), h = mrand(...high), w = mrand(...wide), x = Math.sin(a) * r, z = Math.cos(a) * r, turn = mrand(0, 1), c = shade(color, mrand(0.88, 1.1));
    for (const [dx, dz, W, H, k] of [[0, 0, w, h, i % 3], [w * 0.55, w * 0.25, w * 0.75, h * 0.62, (i + 1) % 3]]) for (const top of tip ? [0, 1] : [0]) {
      const m = addMesh(peakGeo[k][top], std(top ? tip : c), x + dx, -6, z + dz, false); m.scale.set(W, H, W); m.rotation.y = turn * TAU;
    }
  }
}
// Is (x, z) within `w` of the path through these points?
function near(x, z, pts, w) {
  for (let i = 1; i < pts.length; i++) {
    const [ax, az] = pts[i - 1], [bx, bz] = pts[i], dx = bx - ax, dz = bz - az;
    const t = c01(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1));
    if (Math.hypot(x - ax - dx * t, z - az - dz * t) < w) return true;
  }
  return false;
}
const paintCol = (c, hex, n, spread = 0.16) => c.setHex(hex).multiplyScalar(1 - spread / 2 + n * spread);
const wet = (x, z, r) => pitDepth(x + r, z) || pitDepth(x - r, z) || pitDepth(x, z + r) || pitDepth(x, z - r);

// Writing in relief: it reads from the side the frame faces (+v). Five rows of three dots a letter.
const LETTERS = { A: 25755, B: 65656, C: 34443, D: 65556, E: 74647, F: 74644, G: 34553, H: 55755, I: 72227, J: 11152, K: 55655, L: 44447, M: 57755, N: 65555, O: 25552, P: 65644, R: 65655, S: 34216, T: 72222, U: 55557, V: 55552, W: 55775, X: 55255, Y: 55222, Z: 71247, 0: 75557, 1: 26227, 2: 71747, 3: 71717, 4: 55711, 5: 74717, 6: 74757, 7: 71122, 8: 75757, 9: 75717, '&': 25253, '-': 700, '!': 22202 };
function letters(P, text, u, v, y, size, color) {
  const d = size / 5, w = d * 4, m = matOf(color); let x = u - (text.length * w - d) / 2;
  for (const ch of text) {
    const rows = String(LETTERS[ch] || 0).padStart(5, '0');
    for (let j = 0; j < 5; j++) for (let i = 0, n = 0; i <= 3; i++) if (i < 3 && +rows[j] >> (2 - i) & 1) n++; else if (n) { P.box(x + (i - n / 2) * d, v, n * d, d, 0.07, m, y + size - (j + 1) * d, 0, false); n = 0; }
    x += w;
  }
}
// A board with writing on it, by its middle: over a door, or on two posts of its own.
function sign(P, text, u, v, y, { size = 0.7, color = 0x6a3a24, ink = 0xf0e0b0, posts = false } = {}) {
  const w = text.length * size * 0.8 + size * 0.5, h = size * 1.55;
  P.box(u, v, w, h, 0.14, color, y); P.box(u, v, w + 0.14, 0.1, 0.22, shade(color, 1.4), y + h); P.box(u, v, w + 0.14, 0.1, 0.22, shade(color, 0.7), y - 0.1);
  letters(P, text, u, v + 0.09, y + size * 0.28, size, ink);
  if (posts) for (const s of [-1, 1]) { P.box(u + s * w * 0.42, v - 0.12, 0.18, y + h, 0.18, shade(color, 0.7)); P.post(u + s * w * 0.42, v - 0.12, 0.22, y + h); }
}

// ---------------- Indoors ----------------
// Furniture for houses that have lost their roofs, kept to the walls so that there is room
// to turn. Each stands in a frame of its own with its back at v = -depth / 2.
const FURNITURE = {
  bed(P, c = 0x8a3a34) { P.box(0, 0, 2.1, 0.34, 1.05, 0x6a4a2e); P.box(0, 0, 2, 0.16, 0.95, 0xd9d2c0, 0.34); P.box(0.3, 0, 1.4, 0.18, 1.02, c, 0.34); P.box(-0.75, 0, 0.42, 0.14, 0.7, 0xf0ebe0, 0.48); P.box(-1.05, 0, 0.1, 0.95, 1.1, 0x5a3d26); P.solid(0, 0, 2.1, 1.05, 0.9); },
  table(P, c = 0x8a6238) { P.box(0, 0, 1.6, 0.09, 0.95, c, 0.74); for (const u of [-0.68, 0.68]) for (const v of [-0.36, 0.36]) P.box(u, v, 0.1, 0.74, 0.1, shade(c, 0.7)); P.tube(0.3, 0.1, 0.09, 0.07, 0.16, 0xc9c2b4, 0.83, 7); P.tube(-0.35, -0.15, 0.2, 0.12, 0.09, 0xb8683a, 0.83, 8); for (const [u, v] of [[-0.5, 0.75], [0.55, -0.75]]) P.tube(u, v, 0.22, 0.18, 0.46, shade(c, 0.85), 0, 7); P.solid(0, 0, 1.6, 1.7, 0.95); },
  stove(P) { P.box(0, 0, 0.9, 0.95, 0.75, 0x2b2d30); P.box(0, 0.38, 0.4, 0.34, 0.03, glow(0xff8a3a), 0.3, 0, false); P.box(0, 0, 1, 0.07, 0.85, 0x3a3d41, 0.95); P.tube(0.2, -0.15, 0.11, 0.11, 2.6, 0x3a3d41, 1, 7); P.tube(-0.2, 0.1, 0.17, 0.14, 0.22, 0x8a4a34, 1.02, 8); P.solid(0, 0, 1, 0.85, 2.4); },
  shelf(P, c = 0x7a5636) { P.box(0, -0.2, 1.7, 2.1, 0.05, shade(c, 0.7)); for (const u of [-0.84, 0.84]) P.box(u, 0, 0.07, 2.1, 0.46, c); for (const y of [0.1, 0.62, 1.14, 1.66]) { P.box(0, 0, 1.66, 0.06, 0.46, c, y); for (let u = -0.6; u < 0.7; u += 0.4) if (mrand() < 0.75) P.box(u, 0.02, mrand(0.2, 0.36), mrand(0.2, 0.4), 0.3, [0xb8683a, 0x5a7a4a, 0xc9b27a, 0x4a6a8a, 0xd9d2c0][(mrand() * 5) | 0], y + 0.06); } P.solid(0, 0, 1.7, 0.5, 2.1); },
  desk(P, c = 0x6a4a2e) { P.box(0, 0, 1.6, 0.08, 0.8, c, 0.74); P.box(-0.5, 0, 0.5, 0.74, 0.7, shade(c, 0.85)); P.box(0.72, 0, 0.08, 0.74, 0.7, shade(c, 0.85)); P.box(0.15, 0, 0.42, 0.02, 0.3, 0xf0ebe0, 0.82, 0.2, false); P.box(-0.55, -0.15, 0.3, 0.26, 0.24, 0x2f3d47, 0.82); P.box(0.1, 0.72, 0.5, 0.48, 0.5, shade(c, 0.7)); P.solid(0, 0.1, 1.6, 1.1, 0.95); },
  locker(P, c = 0x6f8088) { P.box(0, 0, 1.5, 1.95, 0.5, c); for (const u of [-0.25, 0.25]) P.box(u, 0.25, 0.03, 1.85, 0.02, shade(c, 0.5), 0.05, 0, false); for (const u of [-0.5, 0, 0.5]) { P.box(u, 0.25, 0.26, 0.05, 0.02, shade(c, 0.5), 1.6, 0, false); P.box(u + 0.14, 0.26, 0.04, 0.16, 0.03, 0xd9d2c0, 0.95, 0, false); } P.solid(0, 0, 1.5, 0.5, 1.95); },
  counter(P, c = 0x6a3f28) { P.box(0, 0, 3, 1.05, 0.6, c); P.box(0, 0.04, 3.2, 0.09, 0.8, shade(c, 1.4), 1.05); for (const u of [-1, 0, 1]) P.box(u, 0.31, 0.7, 0.7, 0.03, shade(c, 0.75), 0.18, 0, false); for (let u = -1.2; u < 1.3; u += 0.5) P.tube(u, -0.1, 0.05, 0.08, 0.32, [0x3f6b3a, 0x8a5a24, 0xb03a2a][(u * 4 + 9 | 0) % 3], 1.14, 6); P.solid(0, 0, 3.1, 0.8, 1.3); },
  hearth(P, stone = 0x7d766a) { P.box(0, 0, 2, 1.35, 0.8, stone); P.box(0, 0.38, 1, 0.8, 0.1, 0x14110f, 0.1, 0, false); P.box(0, 0.42, 0.7, 0.3, 0.05, glow(0xff8a3a), 0.12, 0, false); P.box(0, 0.05, 2.3, 0.14, 1, 0x5a3d26, 1.35); P.box(0, -0.1, 1.2, 2.6, 0.6, shade(stone, 0.9), 1.45); P.solid(0, 0, 2, 0.9, 3.6); },
  rack(P, c = 0xc8703a) { for (const u of [-1.7, 0, 1.7]) for (const v of [-0.45, 0.45]) P.box(u, v, 0.1, 3.3, 0.1, 0x3f5f8a); for (const y of [0.15, 1.3, 2.45]) { for (const v of [-0.45, 0.45]) P.box(0, v, 3.5, 0.12, 0.08, c, y); P.box(0, 0, 3.4, 0.05, 0.9, 0x8a6a42, y + 0.12); for (const u of [-1.2, -0.4, 0.45, 1.25]) if (mrand() < 0.8) P.box(u, 0, mrand(0.5, 0.75), mrand(0.4, 0.85), 0.75, [0xb08a55, 0x9a7747, 0xc9b27a, 0x5f7f9a, 0x7a8a5a][(mrand() * 5) | 0], y + 0.17, mrand(-0.08, 0.08)); } P.solid(0, 0, 3.6, 1, 3.3); },
  engine(P, c = 0x4a6a5a) { P.box(0, 0, 2.6, 0.3, 1.4, 0x4a4d50); P.box(-0.2, 0, 1.7, 1, 0.9, c, 0.3); P.roll(-0.2, 0, 0.42, 1.8, shade(c, 1.2), 1.4); P.roll(1.05, 0, 0.8, 0.18, 0x33373b, 1.05, false, 14); P.roll(1.05, 0, 0.28, 0.3, 0xc9a24a, 1.05, false, 8); P.tube(-0.8, 0.2, 0.09, 0.09, 1.5, 0x3a3d41, 1.3, 6); P.solid(0, 0, 2.6, 1.5, 2); },
  pew(P, c = 0x6a4a2e) { P.box(0, 0.05, 2.7, 0.08, 0.45, c, 0.42); P.box(0, -0.2, 2.7, 0.95, 0.08, c); for (const u of [-1.3, 1.3]) P.box(u, 0, 0.08, 0.9, 0.55, shade(c, 0.8)); P.solid(0, 0, 2.7, 0.55, 0.95); },
  altar(P, cloth = 0xf0ebe0) { P.box(0, 0, 2.2, 1, 0.95, 0x9a9486); P.box(0, 0, 2.3, 0.1, 1.05, cloth, 1); P.box(0, 0.5, 0.7, 0.7, 0.04, 0x8a2a2a, 0.35, 0, false); P.box(0, 0, 0.08, 0.7, 0.08, 0xc9a24a, 1.1); P.box(0, 0, 0.4, 0.08, 0.08, 0xc9a24a, 1.5); for (const u of [-0.8, 0.8]) { P.tube(u, 0, 0.05, 0.05, 0.34, 0xf5f0e0, 1.1, 6); P.ball(u, 0, 0.06, glow(0xffd070), 1.5); } P.solid(0, 0, 2.3, 1.1, 1.3); },
  piano(P) { P.box(0, 0, 1.7, 1.35, 0.6, 0x3a2418); P.box(0, 0.42, 1.6, 0.12, 0.36, 0x3a2418, 0.7); P.box(0, 0.44, 1.45, 0.04, 0.24, 0xf0ebe0, 0.82, 0, false); P.box(0.1, 1, 0.7, 0.5, 0.4, 0x5a3520); P.solid(0, 0.25, 1.7, 1.2, 1.35); },
  tub(P) { P.tube(0, 0, 0.75, 0.62, 0.7, 0xb9bec2, 0, 11); P.tube(0, 0, 0.66, 0.66, 0.02, 0x8fc0d0, 0.6, 11, false); P.post(0, 0, 0.75, 0.75); },
  rug(P, c = 0x8a3a34, rim = 0xc9a24a) { rug(...P.at(0, 0), 3, 2, c, rim, P.rot); },
};
// [what, u, v, turned by how many degrees, colour], in the frame of the house.
function furnish(P, ...things) { for (const [what, u, v, turn = 0, ...more] of things) FURNITURE[what](piece(...P.at(u, v), P.rot + turn * Math.PI / 180, P.base), ...more); }

function stump(x, z, r = 0.5, color = 0x7a5a3a) { const P = piece(x, z, x); P.tube(0, 0, r * 0.86, r, 0.7, color, 0, 9); P.tube(0, 0, r * 0.74, r * 0.74, 0.03, 0xd9b27a, 0.7, 9, false); for (const a of [0.4, 2.4, 4.4]) P.box(Math.sin(a) * r, Math.cos(a) * r, 0.24, 0.26, 0.5, shade(color, 0.85), 0, a); P.post(0, 0, r, 0.75); }
// A heap of ore, coal or sand, with what has rolled off it.
const moundGeo = (() => {
  const p = [], n = 11, at = (i, j) => { const t = [0, 0.4, 0.78, 1][j], a = (i + j / 2) / n * TAU, w = [1, 0.62, 0.26, 0][j] * (0.9 + 0.22 * hash3(i % n, j, 2)); return [Math.sin(a) * w, t * (0.94 + 0.1 * hash3(i % n, j, 4)) * (j < 3 ? 1 : 0.96), Math.cos(a) * w]; };
  for (let j = 0; j < 3; j++) for (let i = 0; i < n; i++) { p.push(...at(i, j), ...at(i + 1, j), ...at(i, j + 1)); if (j < 2) p.push(...at(i + 1, j), ...at(i + 1, j + 1), ...at(i, j + 1)); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); return g;
})();
function heap(x, z, r, h, color) {
  const P = piece(x, z, x + z), m = addMesh(moundGeo, matOf(color), x, P.base, z); m.scale.set(r, h, r); m.rotation.y = x;
  const q = addMesh(moundGeo, matOf(shade(color, 1.08)), ...(([a, b]) => [a, P.base, b])(P.at(r * 0.46, r * 0.22))); q.scale.set(r * 0.66, h * 0.6, r * 0.66); q.rotation.y = z;
  for (let i = 0; i < r * 5; i++) { const a = mrand(0, TAU), q = r * mrand(0.7, 1.12); P.ball(Math.sin(a) * q, Math.cos(a) * q, mrand(0.14, 0.34), shade(color, mrand(0.75, 1.3)), 0.1, 0.8).castShadow = false; }
  onFloor(A => A.blobs(5, r * 0.7, r * 1.05, [shade(color, 0.85)], 0.45, null, { at: [x, z, r * 0.35] }));
  P.post(0, 0, r * 0.86, h * 0.66);
}
// The way into a mine: a timber frame with the dark behind it, against a rock face.
function portal(x, z, rot = 0, w = 4.6, h = 3.1, wood = 0x6a4a2e) {
  const P = piece(x, z, rot);
  P.box(0, 0, w, h, 0.5, 0x0b0c0e);
  for (const s of [-1, 1]) { P.box(s * w / 2, 0.15, 0.5, h + 0.1, 0.7, wood); bar([P.at(s * (w / 2 - 0.1), 0.4)[0], P.base + h * 0.72, P.at(s * (w / 2 - 0.1), 0.4)[1]], [P.at(s * (w / 2 - 1), 0.4)[0], P.base + h, P.at(s * (w / 2 - 1), 0.4)[1]], 0.26, shade(wood, 0.8)); }
  P.box(0, 0.2, w + 1.4, 0.55, 0.8, shade(wood, 1.15), h); P.box(0, 0.62, 1.7, 0.6, 0.08, 0xc9a24a, h + 0.55);
  P.solid(0, 0.1, w + 0.8, 0.9, h);
}
// A lookout on four legs, with a ladder up to it. Nobody is in.
function hide(x, z, rot = 0, wood = 0x7a5636, h = 3) {
  const P = piece(x, z, rot);
  for (const u of [-0.9, 0.9]) for (const v of [-0.9, 0.9]) P.box(u, v, 0.18, h + 2.1, 0.18, shade(wood, 0.8));
  P.box(0, 0, 2.2, 0.14, 2.2, wood, h); for (const [u, v, w, d] of [[0, 1.05, 2.2, 0.08], [0, -1.05, 2.2, 0.08], [1.05, 0, 0.08, 2.2], [-1.05, 0, 0.08, 2.2]]) P.box(u, v, w, 0.85, d, wood, h + 0.14);
  for (const s of [-1, 1]) P.slab(0, s * 0.62, 2.7, 0.09, 1.4, shade(wood, 0.65), h + 2.3, 0, s * 0.35);
  for (let i = 0; i < h * 2.4; i++) P.box(0, 1.2 + (h - i * 0.42) * 0.12, 0.6, 0.07, 0.07, wood, 0.2 + i * 0.42, 0, false);
  P.solid(0, 0, 2.1, 2.1, h + 1);
}
// Boards laid over the mud, from one place to another.
const duckboards = (...pts) => onFloor(A => A.along(pts, 0.42, (x, z, ux, uz) => A.turned(x, z, -Math.atan2(uz, ux), () => { A.area(-0.17, -0.8, 0.17, 0.8, shade(0x8a6f4c, A.rnd(0.8, 1.15))); A.area(0.17, -0.8, 0.21, 0.8, 0x000000, 0.35); })));
function campfire(x, z, r = 0.8) {
  const P = piece(x, z);
  for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; P.ball(Math.sin(a) * r, Math.cos(a) * r, 0.22, shade(0x6f6b64, mrand(0.8, 1.2)), 0.12, 0.8); }
  for (const a of [0.3, 1.4, 2.5]) P.slab(0, 0, r * 1.7, 0.18, 0.2, 0x3a2a1e, 0.34, 0.12, 0, a);
  P.tube(0, 0, 0, r * 0.5, 0.95, glow(0xff9a3a), 0.12, 5, false); P.tube(0.12, 0.08, 0, r * 0.28, 0.7, glow(0xffd97a), 0.14, 5, false);
  onFloor(A => { A.stain(x, z, r * 2.4, 0x000000, 0.6); A.stain(x, z, 6, 0xff9a3a, 0.22); });
  P.post(0, 0, r, 0.7);
}
// A wooden tank on legs, for a railway or a village.
function watertower(x, z, { wood = 0x8a5a3a, h = 3.6, r = 1.75, snow = 0, rot = 0.3 } = {}) {
  const P = piece(x, z, rot), leg = shade(wood, 0.6), w = 1.25;
  for (const u of [-w, w]) for (const v of [-w, w]) P.box(u, v, 0.26, h, 0.26, leg);
  for (const s of [-1, 1]) for (const [a, b] of [[-w, w], [w, -w]]) { const p = P.at(a, s * w), q = P.at(b, s * w), m = P.at(s * w, a), n = P.at(s * w, b); bar([p[0], P.base + 0.3, p[1]], [q[0], P.base + h - 0.2, q[1]], 0.1, leg, 0.1, false); bar([m[0], P.base + 0.3, m[1]], [n[0], P.base + h - 0.2, n[1]], 0.1, leg, 0.1, false); }
  P.box(0, 0, r * 2.2, 0.2, r * 2.2, leg, h); P.tube(0, 0, r * 0.94, r, 2.5, wood, h + 0.2, 12); for (const y of [0.5, 1.3, 2.1]) P.tube(0, 0, r * (1.01 - y * 0.02), r * (1.02 - y * 0.02), 0.1, 0x3a3e42, h + 0.2 + y, 12, false);
  P.tube(0, 0, 0.1, r * 1.12, 1.1, snow || shade(wood, 0.7), h + 2.7, 12); P.slab(r + 0.6, 0, 1.5, 0.16, 0.24, 0x3a3e42, h + 0.4, -0.5);
  for (let i = 0; i < h * 2.2; i++) P.box(0, w + 0.24, 0.5, 0.06, 0.06, leg, 0.3 + i * 0.45, 0, false);
  onFloor(A => A.puddle(...P.at(r + 0.9, 0.6), 0.8));
  P.solid(0, 0, w * 2 + 0.3, w * 2 + 0.3, h + 2.6);
}
