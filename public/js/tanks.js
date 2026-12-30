'use strict';
// Tanks: how they look, how they drive over the terrain, and everything their guns do.

// ---------------- Visuals ----------------
// A tank is five meshes: hull, turret and gun, the first two split into what is
// painted in its owner's colour and what is bare metal. Everybody shares the
// shapes, which are welded together once out of simple parts. A part's shade is
// a colour for metal, and for paint how much lighter or darker than the rest.
const tankGeo = (() => {
  const _pm = new THREE.Matrix4(), _pe = new THREE.Euler();
  function weld(parts) {
    const pos = [], col = [], c = new THREE.Color();
    for (const { g, at = [0, 0, 0], turn = [0, 0, 0], size = [1, 1, 1], shade = 1 } of parts) {
      const flat = g.index ? g.toNonIndexed() : g.clone();
      _pm.compose(new THREE.Vector3(...at), new THREE.Quaternion().setFromEuler(_pe.set(...turn)), new THREE.Vector3(...size));
      flat.applyMatrix4(_pm);
      if (shade > 2) c.setHex(shade); else c.setRGB(shade, shade, shade);
      for (const v of flat.attributes.position.array) pos.push(v);
      for (let i = 0; i < flat.attributes.position.count; i++) col.push(c.r, c.g, c.b);
    }
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    out.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    out.computeVertexNormals();
    return out;
  }
  const box3 = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  const tube = (r0, r1, len, n = 8) => { const g = new THREE.CylinderGeometry(r1, r0, len, n); g.rotateX(Math.PI / 2); return g; };    // along z, r0 at the back
  // A side view, as [z, y] points going round, given a width.
  function slab(points, width) {
    const g = new THREE.ExtrudeGeometry(new THREE.Shape(points.map(([z, y]) => new THREE.Vector2(-z, y))), { depth: width, bevelEnabled: false });
    g.rotateY(Math.PI / 2); g.translate(-width / 2, 0, 0);
    return g;
  }
  const both = f => [-1, 1].flatMap(f);
  const TRACK = 0x25292d, LINK = 0x33383d, WHEEL = 0x41474d, HUB = 0x6b737a, STEEL = 0x3a4046, SOOT = 0x1b1e21, GLASS = 0x8fc7d8, LAMP = 0xffe6a6;
  const run = [[-1.44, 0.34], [-1.3, 0.1], [-1.02, 0], [1.02, 0], [1.32, 0.12], [1.5, 0.38], [1.46, 0.6], [1.26, 0.74], [-1.24, 0.74], [-1.42, 0.6]];
  const links = [];
  for (let i = 0; i < 11; i++) links.push({ at: [0, 0.755, -1.2 + i * 0.24], size: [0.57, 0.05, 0.13] });
  for (const [z, y, r] of [[1.46, 0.5, 1.35], [1.43, 0.25, -1.05], [1.19, 0.06, -0.42], [-1.45, 0.47, 1.6], [-1.38, 0.22, 1.05], [-1.17, 0.05, 0.4]]) links.push({ at: [0, y, z], turn: [r, 0, 0], size: [0.57, 0.05, 0.13] });
  const tracks = both(s => [
    { g: slab(run, 0.54), at: [s * 1.04, 0, 0], shade: TRACK },
    ...links.map(l => ({ g: box3(1, 1, 1), ...l, at: [s * 1.04, l.at[1], l.at[2]], shade: LINK })),
    ...[-0.98, -0.49, 0, 0.49, 0.98].flatMap(z => [
      { g: new THREE.CylinderGeometry(0.235, 0.235, 0.08, 10), at: [s * 1.335, 0.27, z], turn: [0, 0, Math.PI / 2], shade: WHEEL },
      { g: new THREE.CylinderGeometry(0.09, 0.09, 0.05, 6), at: [s * 1.39, 0.27, z], turn: [0, 0, Math.PI / 2], shade: HUB }]),
  ]);
  return {
    hull: weld([
      { g: slab([[-1.38, 0.42], [-1.46, 0.98], [-1.2, 1.09], [0.62, 1.09], [1.6, 0.74], [1.5, 0.44]], 1.5) },
      { g: slab([[-1.5, 0.8], [-1.5, 0.87], [1.42, 0.87], [1.66, 0.68], [1.62, 0.62], [1.38, 0.8]], 2.62), shade: 0.82 },        // the plate over the tracks
      ...both(s => [{ g: box3(0.4, 0.17, 0.95), at: [s * 1.03, 0.95, 0.32], shade: 0.95 }, { g: box3(0.4, 0.2, 0.6), at: [s * 1.03, 0.96, -0.72], shade: 0.9 }]),   // stowage
      { g: box3(1.02, 0.05, 0.13), at: [0, 0.955, 1.05], turn: [0.345, 0, 0], shade: 1.35 },
      { g: box3(0.98, 0.1, 0.34), at: [0, 0.8, -1.47], turn: [0.14, 0, 0], shade: 0.7 },
    ]),
    hullMetal: weld([
      ...tracks,
      { g: box3(1.5, 0.4, 2.7), at: [0, 0.42, 0], shade: SOOT },
      ...[-1.12, -0.99, -0.86, -0.73].map(z => ({ g: box3(1.05, 0.045, 0.075), at: [0, 1.1, z], shade: SOOT })),                 // the engine's grille
      ...both(s => [
        { g: tube(0.095, 0.085, 0.36), at: [s * 0.52, 0.94, -1.58], shade: STEEL }, { g: tube(0.065, 0.06, 0.04), at: [s * 0.52, 0.94, -1.77], shade: SOOT },
        { g: box3(0.2, 0.13, 0.1), at: [s * 0.62, 0.93, 1.27], turn: [0.35, 0, 0], shade: LAMP },
        { g: box3(0.13, 0.09, 0.05), at: [s * 0.62, 0.68, -1.45], shade: 0xc8402f },
      ]),
    ]),
    turret: weld([
      { g: new THREE.CylinderGeometry(0.66, 0.84, 0.42, 8), at: [0, 1.36, 0], turn: [0, Math.PI / 8, 0], size: [1, 1, 1.12] },
      { g: new THREE.CylinderGeometry(0.52, 0.66, 0.08, 8), at: [0, 1.61, 0], turn: [0, Math.PI / 8, 0], size: [1, 1, 1.12], shade: 1.18 },
      { g: slab([[-1.24, 1.22], [-1.2, 1.5], [-0.5, 1.54], [-0.5, 1.18]], 0.98), shade: 0.86 },                                   // the bin behind
      { g: box3(0.52, 0.34, 0.3), at: [0, 1.37, 0.76], shade: 0.78 },                                                              // the mantlet
    ]),
    turretMetal: weld([
      { g: new THREE.CylinderGeometry(0.8, 0.8, 0.08, 12), at: [0, 1.13, 0], shade: SOOT },
      { g: new THREE.CylinderGeometry(0.24, 0.26, 0.13, 8), at: [0.24, 1.7, -0.16], shade: STEEL },
      { g: new THREE.CylinderGeometry(0.19, 0.19, 0.04, 8), at: [0.24, 1.785, -0.16], shade: WHEEL },
      { g: box3(0.17, 0.12, 0.2), at: [-0.27, 1.69, 0.24], shade: STEEL }, { g: box3(0.13, 0.07, 0.03), at: [-0.27, 1.7, 0.35], shade: GLASS },
      { g: new THREE.CylinderGeometry(0.014, 0.022, 1.25, 4), at: [0.42, 2.12, -0.82], turn: [-0.1, 0, 0], shade: SOOT },
      ...both(s => [0, 0.17].map(z => ({ g: new THREE.CylinderGeometry(0.055, 0.055, 0.2, 6), at: [s * 0.78, 1.46, 0.2 + z], turn: [0.7, 0, -s * 0.75], shade: STEEL }))),
    ]),
    // Four guns to tell apart from across the arena. They hang off the trunnion.
    guns: {
      cannon: weld([
        { g: tube(0.17, 0.15, 0.5), at: [0, 0, 0.98], shade: STEEL }, { g: tube(0.125, 0.115, 1.2), at: [0, 0, 1.45], shade: STEEL },
        { g: tube(0.175, 0.175, 0.34), at: [0, 0, 1.4], shade: WHEEL }, { g: tube(0.2, 0.2, 0.16), at: [0, 0, 1.82], shade: SOOT }, { g: tube(0.2, 0.2, 0.12), at: [0, 0, 2.03], shade: SOOT },
      ]),
      shotgun: weld([
        ...both(s => [{ g: tube(0.17, 0.165, 1.05), at: [s * 0.19, 0, 1.25], shade: STEEL }, { g: tube(0.21, 0.21, 0.2), at: [s * 0.19, 0, 1.74], shade: SOOT }]),
        { g: box3(0.78, 0.2, 0.2), at: [0, 0, 1.12], shade: WHEEL }, { g: box3(0.24, 0.16, 0.7), at: [0, 0.17, 1.1], shade: SOOT },
      ]),
      sniper: weld([
        { g: tube(0.14, 0.12, 0.55), at: [0, 0, 1.0], shade: STEEL }, { g: tube(0.085, 0.07, 1.5), at: [0, 0, 1.8], shade: STEEL },
        { g: box3(0.24, 0.13, 0.3), at: [0, 0, 2.44], shade: SOOT }, { g: box3(0.05, 0.18, 0.42), at: [0.17, 0.14, 0.98], shade: SOOT },
        { g: tube(0.075, 0.075, 0.62), at: [0.17, 0.26, 1.0], shade: WHEEL }, { g: tube(0.085, 0.085, 0.03), at: [0.17, 0.26, 1.32], shade: GLASS },
      ]),
      artillery: weld([
        { g: tube(0.26, 0.24, 0.7), at: [0, 0, 0.98], shade: STEEL }, { g: tube(0.19, 0.19, 0.95), at: [0, 0, 1.42], shade: STEEL },
        { g: tube(0.3, 0.3, 0.14), at: [0, 0, 1.2], shade: WHEEL }, { g: tube(0.26, 0.29, 0.34), at: [0, 0, 1.84], shade: SOOT },
        ...both(s => [{ g: tube(0.06, 0.06, 0.8), at: [s * 0.24, 0.13, 1.02], shade: WHEEL }]),
      ]),
      // A zombie has a mouth where the gun was: two jaws full of teeth, wide open.
      claws: weld([
        ...both(s => [
          { g: slab([[0.62, -0.16], [0.62, 0.16], [1.5, 0.12], [1.95, 0.02], [1.9, -0.06], [1.45, -0.1]], 1.08), at: [0, s * 0.27, 0], turn: [-s * 0.24, 0, 0], size: [1, s, 1], shade: 0x4d6b2c },
          ...[0.95, 1.2, 1.45, 1.7].flatMap(z => both(x => [{ g: new THREE.ConeGeometry(0.075, 0.27, 5), at: [x * 0.45, s * (0.24 + (z - 0.6) * 0.21), z], turn: [s > 0 ? Math.PI : 0, 0, 0], shade: 0xf0ead0 }])),
          ...[-0.24, 0, 0.24].map(x => ({ g: new THREE.ConeGeometry(0.085, 0.32, 5), at: [x, s * 0.42, 1.88], turn: [s > 0 ? Math.PI : 0, 0, 0], shade: 0xf0ead0 })),
        ]),
        { g: box3(0.86, 0.42, 0.5), at: [0, 0, 0.72], shade: 0x7a1f2a }, { g: slab([[0.8, -0.1], [1.35, -0.13], [1.5, -0.2], [0.8, -0.2]], 0.42), shade: 0xc8485a },
      ]),
    },
  };
})();
const metalMat = new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.75, metalness: 0.15, flatShading: true });
function buildTank(hex) {
  const g = new THREE.Group();
  const paint = new THREE.MeshStandardMaterial({ color: hex, vertexColors: true, roughness: 0.55, metalness: 0.1, flatShading: true });
  const add = (to, geo, mat) => { const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; to.add(m); return m; };
  add(g, tankGeo.hull, paint); add(g, tankGeo.hullMetal, metalMat);
  // The turret pivots on its own so it can aim independently of the hull.
  const turret = new THREE.Group(); turret.position.set(0, 0, -0.15); g.add(turret);
  add(turret, tankGeo.turret, paint); add(turret, tankGeo.turretMetal, metalMat);
  // The barrel hangs off its own trunnion so it can be held level while the hull
  // leans. A stabilised gun shoots flat, and the barrel has to look like it.
  const gun = new THREE.Group(); gun.position.set(0, 1.38, 0); turret.add(gun);
  const barrel = add(gun, tankGeo.guns.cannon, metalMat);
  // A flat chevron on the ground, locked to the turret: the clearest possible
  // read on which way this tank is pointing its gun.
  const chev = new THREE.Mesh(new THREE.ConeGeometry(0.62, 1.5, 3),
    new THREE.MeshBasicMaterial({ color: hex, transparent: true, opacity: 0.62, depthWrite: false }));
  chev.rotation.set(-Math.PI / 2, 0, 0); chev.position.set(0, 0.09, 2.5);
  turret.add(chev);
  return { group: g, bodyMat: paint, turret, gun, barrel, chev };
}

const UP3 = new THREE.Vector3(0, 1, 0);
const ringGeo = new THREE.RingGeometry(0.82, 1, 40);
const streakGeo = new THREE.PlaneGeometry(0.55, 4.2);
const streakMat = (() => {
  const map = artMap(8, 64, g => {
    const fade = g.createLinearGradient(0, 0, 0, 64);
    fade.addColorStop(0, 'rgba(198,245,61,0)'); fade.addColorStop(1, 'rgba(226,255,140,1)');
    g.fillStyle = fade; g.fillRect(1, 0, 6, 64);
  });
  return new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending });
})();
// A special shell gives off light in the colour of the crate it came from, in the
// barrel and in the air. A Kill Shot burns; a Black Hole is a small one of those.
const glowMap = artMap(64, 64, g => {
  const f = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  f.addColorStop(0, 'rgba(255,255,255,1)'); f.addColorStop(0.18, 'rgba(255,255,255,.75)'); f.addColorStop(0.5, 'rgba(255,255,255,.2)'); f.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = f; g.fillRect(0, 0, 64, 64);
});
const emberMat = {
  kill: new THREE.SpriteMaterial({ map: glowMap, color: 0xff4a2a, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }),
  hole: new THREE.SpriteMaterial({ map: holeArt.halo, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }),
};
const emberCore = { kill: new THREE.MeshBasicMaterial({ color: 0xffd9c4 }), hole: holeArt.black };
const emberGeo = new THREE.SphereGeometry(1, 12, 10);
function makeEmber() {
  const g = new THREE.Group(), core = new THREE.Mesh(emberGeo, emberCore.kill), glow = new THREE.Sprite(emberMat.kill);
  glow.renderOrder = 4;
  g.add(core, glow); g.visible = false; g.userData = { core, glow, kind: '' };
  return g;
}
// `size` is across the core, in metres.
function showEmber(g, kind, size) {
  g.visible = !!kind;
  if (!kind) return;
  const u = g.userData;
  if (u.kind !== kind) { u.kind = kind; u.core.material = emberCore[kind]; u.glow.material = emberMat[kind]; }
  const beat = 1 + Math.sin(performance.now() / (kind === 'kill' ? 70 : 160)) * 0.12;
  u.core.scale.setScalar(size / 2); u.glow.scale.setScalar(size * (kind === 'kill' ? 7.5 : 2.7) * beat);
}
// Quick shots in hand: that many shells standing in a rack at the back of the turret,
// where whoever drives it has them in view. Each is gone as it is fired.
const roundGeo = new THREE.LatheGeometry([[0, -0.4], [0.15, -0.4], [0.17, -0.34], [0.15, -0.3], [0.15, 0.1], [0.11, 0.28], [0, 0.44]].map(([x, y]) => new THREE.Vector2(x, y)), 9);
const roundMat = new THREE.MeshBasicMaterial({ color: 0xffb9dc });
const roundGlow = new THREE.SpriteMaterial({ map: glowMap, color: 0xff3d9a, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
function makeRack() {
  const g = new THREE.Group(); g.visible = false;
  for (let i = 0; i < RAPID.shots; i++) {
    const m = new THREE.Mesh(roundGeo, roundMat), glow = new THREE.Sprite(roundGlow);
    m.position.set((i - (RAPID.shots - 1) / 2) * 0.46, 1.72, -1.2); glow.scale.setScalar(1.15); glow.renderOrder = 4;
    m.add(glow); g.add(m);
  }
  return g;
}
const LOAD_SEGS = 64;                                        // the thin ring shown while artillery reloads
const loadGeo = () => new THREE.RingGeometry(0.93, 1, LOAD_SEGS, 1, Math.PI / 2);
const dotGeo = new THREE.SphereGeometry(0.12, 6, 5);
const guideGeo = new THREE.OctahedronGeometry(0.18, 0);
// A unit beam along +Z with no end caps. The aim line is a chain of these and
// it is see-through, so a closed box would show its two end faces at every
// joint and the line would read as a ladder instead of a line.
const beamGeo = (() => {
  const g = new THREE.BufferGeometry(), v = [], idx = [];
  const c = [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]];
  for (const z of [0, 1]) for (const [x, y] of c) v.push(x, y, z);
  for (let i = 0; i < 4; i++) {
    const a = i, b = (i + 1) % 4;
    idx.push(a, b, b + 4, a, b + 4, a + 4);
  }
  g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  g.setIndex(idx);
  return g;
})();
const BEAM_SEGS = 26;    // enough joints to read as one line while it bends
const NEAR = PHONE || ROLE === 'scope';      // this page looks on from right behind the gun, where a hair is plenty
const BEAM_WIDE = NEAR ? 0.1 : 0.28, BEAM_FINE = NEAR ? 0.055 : BEAM_WIDE;
const AIM_RED = '#ff2d1c';
const bubbleGeo = new THREE.SphereGeometry(2.2, 20, 14);
const GUIDE_DOTS = 56;

const players = [];            // everyone in the room
const byId = new Map();        // remote seat id -> player
let tanksInRound = [];

function makePlayer(kind, id, name, opts) {
  opts = opts || {};
  const used = new Set(players.map(p => p.colorIdx));
  let colorIdx = 0; while (used.has(colorIdx)) colorIdx++;
  const botName = () => { const used = new Set(players.map(q => q.name)); return BOT_NAMES.find(n => !used.has(n)) || 'Bot ' + (colorIdx + 1); };
  const p = {
    kind, id, name: name || (kind === 'cpu' ? botName() : COLORS[colorIdx % COLORS.length].name), colorIdx,
    color: COLORS[colorIdx % COLORS.length].hex, team: null, connected: true, screen: opts.screen || null, hand: !!opts.hand, desk: opts.hand === 2,
    input: { x: 0, y: 0, ax: 0, ay: 0, f: false, lock: false, tap: 0, lockTap: false, elev: 0, shot: null, yaw: null, reach: 0 }, kbScheme: null,
    weapon: kind === 'cpu' ? WEAPON_KEYS[(Math.random() * WEAPON_KEYS.length) | 0] : 'cannon',
    kills: 0, deaths: 0, wins: 0, shots: 0, hits: 0, caps: 0, waiting: false,
    x: 0, z: 0, y: 0, h: 0, tr: 0, vx: 0, vz: 0, hp: 1, alive: true,
    charge: 0, charging: false, cool: 0, rev: false, respawnT: 0, elev: 0, vfall: 0, ready: false,
    cd: { h: 0, s: 0, o: 0 }, shieldT: 0, shieldHold: false, next: null,
    boostT: 0, boostFx: 0, strike: false, scope: null, dragAim: false, queuedShot: null, laser: false,
    hold: false, fresh: false, outT: 0, mapT: 0, wish: null,
    undead: false, bomb: false, slowT: 0, skid: 0, leapT: 0, thrown: null,
    lockOn: null, lockPrev: false, carrying: null, aligned: false,
    ai: kind === 'cpu' ? { target: null, retarget: 0, hurtBy: null, hurtT: 0, crateT: rand(2, 8), brawl: 0, stuck: 0, revT: 0, revWay: 0, react: 0.6, strikeT: 1, wander: rand(0, TAU), goal: null, goalT: 0, path: null, pathTo: null, pathT: 0, checkT: 0, cx: 0, cz: 0, eyeOn: null, track: 0, sway: 0, swayTo: 0, swayT: 0, far: 0, farOff: 0, farTo: 0, hide: null, hideT: 0, side: Math.random() < 0.5 ? 1 : -1, sideT: 0 } : null,
    smokeT: 0, dustT: 0, tone: null, lastSync: '', goneAt: 0, byeAt: 0, freeAt: 0,
    streak: 0, best: 0, multi: 0, multiAt: 0,
  };
  attachAvatar(p);
  players.push(p);
  const s = ffaSpawn(players.length - 1);
  p.x = s.x; p.z = s.z; p.h = s.h; p.y = groundHeight(p.x, p.z);
  resetTank(p);
  return p;
}

// The 3D body, labels and aim guide. Guest screens build the same avatar for a
// streamed player, which is why this is split out from makePlayer.
function attachAvatar(p) {
  const { group, bodyMat, turret, gun, barrel, chev } = buildTank(p.color);
  scene.add(group);
  p.group = group; p.bodyMat = bodyMat; p.turret = turret; p.gun = gun; p.barrel = barrel; p.chev = chev;
  p.ember = makeEmber(); p.ember.position.z = 2.3; gun.add(p.ember);
  p.rack = makeRack(); p.turret.add(p.rack);
  // Both artillery rings draw over the terrain: you aim by them, so a ramp or a
  // ledge must never swallow half of one.
  p.aimRing = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: p.color, transparent: true, opacity: 0.9, depthWrite: false, depthTest: false }));
  p.aimRing.visible = false; p.aimRing.renderOrder = 3; scene.add(p.aimRing);
  p.aimDot = new THREE.Mesh(dotGeo, new THREE.MeshBasicMaterial({ color: p.color, transparent: true, opacity: 0.95, depthWrite: false }));
  p.aimDot.visible = false; scene.add(p.aimDot);
  p.loadRing = new THREE.Group(); p.loadRing.visible = false; scene.add(p.loadRing);
  for (const [color, opacity] of [[p.color, 0.3], [0xffffff, 0.9]]) {
    const arc = new THREE.Mesh(loadGeo(), new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, depthTest: false, side: THREE.DoubleSide }));
    arc.renderOrder = 3; p.loadRing.add(arc);
  }
  p.loadRing.children[1].scale.x = -1;                       // mirrored, so it fills clockwise
  p.guide = new THREE.InstancedMesh(guideGeo, new THREE.MeshBasicMaterial({ color: p.color, transparent: true, opacity: 0.7, depthWrite: false }), GUIDE_DOTS);
  p.guide.count = 0; p.guide.frustumCulled = false; scene.add(p.guide);
  // The straight guns draw one solid line from the muzzle to wherever the shell
  // stops. No dots to count, no ring to read: the line is the shot.
  p.beam = new THREE.InstancedMesh(beamGeo, new THREE.MeshBasicMaterial({ color: p.color, transparent: true, opacity: 0.45, depthWrite: false, side: THREE.DoubleSide }), BEAM_SEGS);
  p.beam.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  p.beam.count = 0; p.beam.visible = false; p.beam.frustumCulled = false; scene.add(p.beam);
  p.beamEnd = new THREE.Vector3();
  p.bubble = new THREE.Mesh(bubbleGeo, new THREE.MeshBasicMaterial({ color: 0x8eeaff, transparent: true, opacity: 0.28, depthWrite: false }));
  p.bubble.visible = false; group.add(p.bubble);
  // Speed streaks off both tracks, shown while boosted.
  p.streaks = new THREE.Group(); p.streaks.visible = false; group.add(p.streaks);
  for (const x of [-1.05, 1.05]) {
    const s = new THREE.Mesh(streakGeo, streakMat); s.rotation.x = -Math.PI / 2; s.position.set(x, 0.55, -3.4); p.streaks.add(s);
  }
  p.teamRing = new THREE.Mesh(new THREE.RingGeometry(1.55, 1.95, 24), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.5, depthWrite: false }));
  p.teamRing.rotation.x = -Math.PI / 2; p.teamRing.position.y = 0.07; p.teamRing.visible = false; group.add(p.teamRing);
  const tag = document.createElement('div');
  tag.className = 'tag';
  tag.innerHTML = `<div class="tb"></div><div class="tn"></div><div class="th"><b style="background:${p.color}"></b></div><div class="tc"><b></b></div>`;
  $('#labels').appendChild(tag);
  p.tag = tag; p.tagName = tag.querySelector('.tn'); p.tagHp = tag.querySelector('.th b');
  p.tagCh = tag.querySelector('.tc'); p.tagChB = tag.querySelector('.tc b'); p.tagBadge = tag.querySelector('.tb');
  p.tagName.textContent = p.name;
  return p;
}

function recolor(p, hex) {
  p.color = hex;
  p.bodyMat.color.set(hex); p.skin = hex;
  p.chev.material.color.set(hex);
  p.aimRing.material.color.set(hex);
  p.aimDot.material.color.set(hex);
  p.loadRing.children[0].material.color.set(hex);
  p.guide.material.color.set(hex);
  p.beam.material.color.set(hex);
  p.aimTint = hex;
  p.tagHp.style.background = hex;
}

function removePlayer(p) {
  const i = players.indexOf(p); if (i < 0) return;
  if (rule().left && ROLE === 'host' && phase === 'play' && p.alive) rule().left(p);
  players.splice(i, 1);
  if (p.id) {
    byId.delete(p.id);
    if (match.teams && p.team != null) match.sideOf.set(p.id, p.team);     // theirs again if they come back
  }
  scene.remove(p.group); scene.remove(p.aimRing); scene.remove(p.aimDot); scene.remove(p.guide); scene.remove(p.beam);
  scene.remove(p.loadRing);
  p.tag.remove(); stopTone(p);
  tanksInRound = tanksInRound.filter(t => t !== p);
  for (const q of players) if (q.lockOn === p) q.lockOn = null;
  dropFlagOf(p, false);
  if (match.teams && phase === 'ready') { settleSides(); lineUp(); }
  refreshLobby();
  checkAbandoned();
}

function placeAt(p, s) { p.x = s.x; p.z = s.z; p.h = s.h; p.y = groundHeight(p.x, p.z); p.vx = p.vz = 0; }
const placeAtSpawn = (p, i) => placeAt(p, match.teams ? teamSpawn(p.team || 0, i) : ffaSpawn(i));
function resetTank(p) {
  p.tr = 0; p.turret.rotation.y = 0; p.lockOn = null;
  for (const k in AB) p.cd[k] = phase === 'lobby' ? 0 : AB[k].total;
  p.shieldT = 0; p.shieldHold = false; p.next = null; p.rapid = p.held = 0; p.elev = 0; p.vfall = 0;
  p.boostT = 0; p.strike = false; p.scope = null; p.dragAim = false; p.queuedShot = null; p.input.shot = null;
  p.hold = false; p.fresh = false; p.laser = false;
  p.undead = p.bomb = false; p.slowT = p.skid = p.leapT = p.spilt = 0; p.thrown = null;
  p.input.yaw = null; p.born = (p.born || 0) + 1;           // whoever is looking out of it starts by facing forward
  p.hp = 1; p.alive = true; p.charge = 0; p.charging = false; p.cool = 0.3; p.respawnT = 0;
  p.group.visible = true; p.y = groundHeight(p.x, p.z);
  p.group.position.set(p.x, p.y, p.z); p.group.rotation.set(0, p.h, 0);
  p.bodyMat.color.set(p.color); p.bodyMat.emissive.setHex(0); p.skin = p.color;
  if (p.ai) { p.ai.target = null; p.ai.stuck = 0; p.ai.revT = 0; p.ai.goal = null; p.ai.path = null; p.ai.hide = null; p.ai.hideT = 0; p.ai.track = 0; }
  stopTone(p);
}

// ---------------- Ballistics ----------------
// The three direct guns are stabilised (`tilt` 0): the shell leaves level however
// the hull is sitting, so the line never wanders when you drive over a slope.
// Artillery is not - its barrel picks up the ground, which is what makes lobbing
// downhill feel good.
function shotPitch(p, ang, w) {
  const tilt = w.tilt == null ? 0.6 : w.tilt;
  let pitch = w.pitch + (tilt ? Math.atan(slopeAlong(p.x, p.z, ang)) * tilt : 0);
  if (w.elev || p.scope) pitch += p.elev || 0;            // held by hand
  else if (w.flat) pitch += liftToward(p, ang, w);
  return pitch;
}
// Cannon and shotgun shells leave level, which would make a ledge untouchable
// from below and the ground untouchable from on top of one. So with a tank at
// another height under the sights, the barrel tips onto it.
function liftToward(p, ang, w) {
  let best = null, err = 0.14;
  const reach = gunReach(w) + 1.5;
  for (const q of liveTanks()) {
    if (q === p || !q.alive || !isEnemy(p, q) || Math.abs(q.y - p.y) < 0.8) continue;
    const dx = q.x - p.x, dz = q.z - p.z, d = Math.hypot(dx, dz);
    if (d < 3 || d > reach) continue;
    const e = Math.abs(wrap(Math.atan2(dx, dz) - ang));
    if (e < err) { err = e; best = q; }
  }
  if (!best) return 0;
  return clamp(Math.atan2(best.y - p.y, Math.max(1, Math.hypot(best.x - p.x, best.z - p.z) - CFG.muzzleFwd)), -0.35, 0.35);
}
// The barrel reaches well past the hull, so a tank nosed up to a thin wall
// could otherwise shoot from the far side of it. Returns where the shot is
// stopped before it has even left, or null.
function muzzleBlock(p, ang) {
  const y = p.y + CFG.muzzleY, fx = Math.sin(ang), fz = Math.cos(ang);
  for (let d = 0.5; d <= CFG.muzzleFwd + 0.01; d += 0.25) {
    const x = p.x + fx * d, z = p.z + fz * d;
    if (obstacleAt(x, y, z) || groundHeight(x, z) > y) return { x, y, z };
  }
  return null;
}
// Aiming from beside the barrel: where the camera is, over its right shoulder, and which
// way it looks. The gun's own line runs through the middle of the picture some way out,
// whatever is nearer than that being hit a touch to the left. `y` is what the tank stands
// on, and a wall at its side has the camera move in to the barrel. A picture that is held
// upright is too narrow for a barrel that close, and has it further back.
const SHOULDER = { wide: { right: 0.97, up: 0.55, back: 0.68, fov: 44 }, tall: { right: 0.7, up: 0.95, back: 2.4, fov: 58 }, meet: 24 };
function shoulderView(p, y, yaw, pitch, kick = 0) {
  const fx = Math.sin(yaw), fz = Math.cos(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch), gy = y + CFG.muzzleY;
  const tall = camera.aspect < 1, at = tall ? SHOULDER.tall : SHOULDER.wide;
  let k = 1, cx, cy, cz;
  for (; k > 0.05; k -= 0.12) {
    const b = -(at.back * k + kick * 0.12), r = at.right * k, u = at.up;
    // Forward along the barrel is (fx, fz) leaning by the pitch; right of it is (-fz, fx).
    cx = p.x + fx * (b * cp - u * sp) - fz * r; cz = p.z + fz * (b * cp - u * sp) + fx * r;
    cy = Math.max(gy + b * sp + u * cp, groundHeight(cx, cz) + 0.6);
    if (edgeDist(cx, cz) < 0 && !obstacleAt(cx, cy, cz, 0.3) && groundHeight(cx, cz) < y + 1.6) break;
  }
  const m = SHOULDER.meet, dx = p.x + fx * cp * m - cx, dy = gy + sp * m - cy, dz = p.z + fz * cp * m - cz;
  return { x: cx, y: cy, z: cz, yaw: Math.atan2(dx, dz), pitch: Math.atan2(dy, Math.hypot(dx, dz)) + kick * kick * 0.012, fov: tall ? at.fov : clamp(at.fov * 1.9 / camera.aspect, 40, 52) };
}
// And where the gun points for somebody looking that way. An enemy all but under the
// crosshair has it come to rest on them, as it does from behind the tank: up and down as
// well here, with what the shell will have sunk by then.
function steady(p, yaw, pitch) {
  const w = weaponOf(p);
  let at = null, off = 1;
  for (const q of liveTanks()) {
    if (!q.alive || !isEnemy(p, q)) continue;
    const a = angleTo(p, q), d = Math.hypot(q.x - p.x, q.z - p.z) - CFG.muzzleFwd;
    if (d < 1 || d > gunReach(w)) continue;
    const up = Math.atan2(q.y - p.y + 1.1 + sinkAt(w, d) - CFG.muzzleY, d), e = Math.hypot(wrap(a - yaw), up - pitch) / CFG.steady;
    if (e < off) { off = e; at = { yaw: a, pitch: up }; }
  }
  return at || { yaw, pitch };
}
// Through the scope the gun is on the crosshair, and nowhere else.
function heldGun(p, yaw, pitch) { return weaponOf(p).sight === 'glass' ? { yaw, pitch } : steady(p, yaw, pitch); }
// Somebody looking down a scope gives nothing away: whatever shows where they aim is gone.
const inGlass = p => !!p.scope && weaponOf(p).sight === 'glass';
// How far this gun's shell actually gets. A straight gun is speed x lifetime;
// the sniper has no lifetime to run out of, so it reaches whatever it can see.
function gunReach(w) {
  if (!w.flat) return rangeFor(w, 1, w.pitch, 0);
  return w.life >= 90 ? 999 : CFG.muzzleFwd + (Array.isArray(w.v) ? w.v[1] : w.v) * w.life;
}
// Ground range for a charge level, allowing for a target above or below you.
function rangeFor(w, charge, pitch, dy) {
  const v = muzzleSpeed(w, charge), g = CFG.g * w.grav;
  const vh = v * Math.cos(pitch), vy = v * Math.sin(pitch);
  const disc = vy * vy + 2 * g * (CFG.muzzleY - (dy || 0));
  if (disc < 0) return 0;
  return CFG.muzzleFwd + vh * ((vy + Math.sqrt(disc)) / g);
}
// How long a lobbed shell is in the air to come down that far away.
function lobTime(w, dist) {
  const v = muzzleSpeed(w, chargeFor(w, dist, w.pitch, 0)) * Math.sin(w.pitch), g = CFG.g * w.grav;
  return (v + Math.sqrt(v * v + 2 * g * CFG.muzzleY)) / g;
}
function chargeFor(w, dist, pitch, dy) {
  if (!Array.isArray(w.v)) return 1;
  let lo = 0, hi = 1;
  for (let i = 0; i < 16; i++) { const m = (lo + hi) / 2; if (rangeFor(w, m, pitch, dy) < dist) lo = m; else hi = m; }
  return (lo + hi) / 2;
}
// Artillery's reach on level ground, nearest and farthest: what a stick or a
// mouse can drag the ring between.
function lobReach() { const w = WEAPONS.artillery; return [rangeFor(w, 0, w.pitch, 0), rangeFor(w, 1, w.pitch, 0)]; }
// The ground that a bearing and either metres or a fraction of the reach come to, and back.
function lobSpot(p, aim) {
  const [near, far] = lobReach(), d = aim.dist != null ? clamp(aim.dist, near, far) : lerp(near, far, aim.frac);
  return { x: p.x + Math.sin(aim.ang) * d, z: p.z + Math.cos(aim.ang) * d };
}
const lobAt = (p, at) => ({ ang: Math.atan2(at.x - p.x, at.z - p.z), dist: Math.hypot(at.x - p.x, at.z - p.z) });
// Point the gun at such a spot, and set the charge that drops a shell there.
function layGun(p, aim) {
  const w = weaponOf(p), [near, far] = lobReach();
  const want = aim.dist != null ? clamp(aim.dist, near, far) : lerp(near, far, aim.frac);
  // Dragged past the arena wall, the ring stops at the wall: a shell lobbed
  // clean out of the map is a shot nobody meant to take.
  const at = clampSpot(p.x + Math.sin(aim.ang) * want, p.z + Math.cos(aim.ang) * want);
  const ang = Math.atan2(at.x - p.x, at.z - p.z), dist = Math.hypot(at.x - p.x, at.z - p.z);
  p.tr = wrap(ang - p.h);
  const dy = Math.max(0, groundHeight(at.x, at.z)) - p.y;
  // Onto a ledge, aim a touch short: an arc timed to the exact spot can graze
  // past its far lip and sail on for metres.
  p.charge = chargeFor(w, dist - (dy > 0.5 ? 0.45 : 0), shotPitch(p, ang, w), dy);
  p.aligned = true;
}

// Walk the exact trajectory the gun would fire, so the on-screen guide never lies.
const guidePts = [], _fly = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0 };
function predictShot(p, chargeOverride) {
  const w = weaponOf(p);
  const charge = chargeOverride != null ? chargeOverride : (w.charge ? p.charge : 1);
  const ang = p.h + p.tr, pitch = shotPitch(p, ang, w);
  const v = muzzleSpeed(w, charge), g = shellGrav(w);
  const fx = Math.sin(ang), fz = Math.cos(ang);
  let x = p.x + fx * CFG.muzzleFwd, z = p.z + fz * CFG.muzzleFwd, y = p.y + CFG.muzzleY;
  let vx = fx * v * Math.cos(pitch), vy = v * Math.sin(pitch), vz = fz * v * Math.cos(pitch);
  // Step by distance, not by time: a sniper shell covers 170 m a second and would
  // otherwise skip straight through a wall between two samples.
  const dt = w.flat ? 0.35 / Math.max(1, v) : 1 / 60;
  guidePts.length = 0;
  let t = 0, hitTank = null, landed = false;
  const { stops } = rule();                                  // a ball in the way
  const stopped = w.flat ? muzzleBlock(p, ang) : null;       // a lob clears whatever is at its feet
  if (stopped) { guidePts.push(stopped.x, stopped.y, stopped.z); return { ...stopped, hitTank, t, landed: true }; }
  for (let i = 0; i < 640; i++) {
    const px = x, py = y, pz = z;
    // Exact parabola, not Euler: y advances by the closed form so the step size
    // cannot bias the drop. The shell below marches the same way, so the ring
    // lands where the shell lands whatever the frame rate is doing.
    // Same order as the shell below: age first, then the weight that age earns.
    t += dt;
    const gt = g * gravScale(w, t);
    x += vx * dt; y += vy * dt - 0.5 * gt * dt * dt; z += vz * dt; vy -= gt * dt;
    guidePts.push(x, y, z);
    if (holes.length) {
      _fly.x = x; _fly.y = y; _fly.z = z; _fly.vx = vx; _fly.vy = vy; _fly.vz = vz;
      if (holeBend(_fly, dt)) { landed = true; break; }                 // the shot ends in there
      vx = _fly.vx; vy = _fly.vy; vz = _fly.vz;
    }
    if (y <= groundHeight(x, z)) {
      // Finish on the dirt, not a step past it, so the line ends where the
      // shell ends rather than half a metre into the hillside.
      const d0 = py - groundHeight(px, pz), d1 = y - groundHeight(x, z);
      const f = d0 - d1 > 1e-6 ? c01(d0 / (d0 - d1)) : 1;
      x = px + (x - px) * f; y = py + (y - py) * f; z = pz + (z - pz) * f;
      guidePts[guidePts.length - 3] = x; guidePts[guidePts.length - 2] = y; guidePts[guidePts.length - 1] = z;
      landed = true; break;
    }
    if (obstacleAt(x, y, z) || (stops && !w.leap && stops(x, y, z))) { landed = true; break; }
    if (w.flat && edgeDist(x, z) > 0) { landed = true; break; }     // the arena wall
    for (const q of liveTanks()) {
      if (q === p || !q.alive) continue;
      if (y - q.y < 2.1 && y - q.y > -0.4 && Math.hypot(x - q.x, z - q.z) < CFG.tankR + 0.2) { hitTank = q; break; }
    }
    if (hitTank) { landed = true; break; }
    if (t > w.life || edgeDist(x, z) > 6) break;
  }
  return { x, y, z, hitTank, t, landed };
}

const shells = [];
const shellSize = (w, kind) => (kind ? 1.5 : w.shellR || 1);
function dressShell(m, size, kind) {
  m.scale.setScalar(size);
  if (!m.userData.ember) { if (!kind) return; m.add(m.userData.ember = makeEmber()); }
  showEmber(m.userData.ember, kind, 0.56);
}
const shellGeo = new THREE.SphereGeometry(0.24, 10, 8);
const shellMat = new THREE.MeshStandardMaterial({ color: 0x1d2024, emissive: 0x3a2200, roughness: 0.4 });
transientClears.push(() => { for (const s of shells) scene.remove(s.mesh); shells.length = 0; });

// `kind` is 'kill' or 'hole' for a special one: a single big shell, from a shotgun too.
function spawnShell(p, w, ang, pitch, v, kind) {
  const fx = Math.sin(ang), fz = Math.cos(ang);
  const m = new THREE.Mesh(shellGeo, shellMat); m.castShadow = true; scene.add(m);
  dressShell(m, shellSize(w, kind), kind);
  const stopped = w.flat ? muzzleBlock(p, ang) : null;
  const s = {
    owner: p, team: p.team, mesh: m, age: 0, trailT: 0, travel: 0, w,
    splash: w.splash, dmg: w.dmg * (kind ? w.pellets : 1), knock: w.knock * (kind ? 1.5 : 1), kind,
    x: p.x + fx * CFG.muzzleFwd, y: p.y + CFG.muzzleY, z: p.z + fz * CFG.muzzleFwd,
    vx: fx * v * Math.cos(pitch), vy: v * Math.sin(pitch), vz: fz * v * Math.cos(pitch),
    g: shellGrav(w), dud: false, volley: p.volley,
  };
  s.px = s.x; s.py = s.y; s.pz = s.z;
  // Stopped by a wall at the muzzle: it bursts there, and the blast is measured from the tank.
  if (stopped) { s.x = stopped.x; s.z = stopped.z; s.px = p.x; s.pz = p.z; s.dud = true; }
  m.position.set(s.x, s.y, s.z);
  shells.push(s);
  return s;
}

// A zombie is its own shell: it goes where it is aimed, all four tracks off the ground.
function leap(p, w) {
  const ang = p.h + p.tr;
  p.vx = Math.sin(ang) * w.leap.speed; p.vz = Math.cos(ang) * w.leap.speed;
  p.leapT = w.leap.time;
}
function fire(p) {
  const w = weaponOf(p);
  if (w.leap) {
    leap(p, w);
    p.cool = p.held = w.reload;
    muzzleFx(p.x, p.y + 0.6, p.z, Math.sin(p.h + p.tr), Math.cos(p.h + p.tr), w.key, 1);
    netEvent({ e: 'f', x: +p.x.toFixed(2), y: +(p.y + 0.6).toFixed(2), z: +p.z.toFixed(2), d: [+Math.sin(p.h + p.tr).toFixed(2), +Math.cos(p.h + p.tr).toFixed(2)], w: w.key, n: 1, i: players.indexOf(p) });
    return;
  }
  const charge = w.charge ? p.charge : 1;
  const ang = p.h + p.tr, pitch = shotPitch(p, ang, w);
  const v = muzzleSpeed(w, charge);
  const kind = p.next, spread = w.spread, n = kind ? 1 : w.pellets;
  p.volley = { hit: false };                  // however many shells, one pull of the trigger is one shot
  for (let i = 0; i < n; i++) {
    const off = n > 1 ? (i / (n - 1) - 0.5) * 2 * spread + rand(-0.02, 0.02) : 0;
    spawnShell(p, w, ang + off, pitch + (n > 1 ? rand(-0.035, 0.035) : 0), v * (n > 1 ? rand(0.92, 1.05) : 1), kind);
  }
  if (kind) { p.next = null; soundAt(p.x, p.z); sfxSpecial(kind); soundAt(); }
  p.charge = 0; p.charging = false;
  // Of the quick ones, the last is followed by a reload like any other.
  const quick = p.rapid > 0;
  if (quick) { p.rapid--; soundAt(p.x, p.z); sfxQuick(p.rapid); soundAt(); }
  p.cool = p.rapid ? 0 : w.reload;
  p.held = p.rapid && !hasButton(p) ? RAPID.held : w.reload;
  if (kind || quick) syncPads(true);
  p.shots++;
  const fx = Math.sin(ang), fz = Math.cos(ang);
  recoil(p, w, fx, fz);
  stopTone(p);
  const mx = p.x + fx * CFG.muzzleFwd, my = p.y + CFG.muzzleY, mz = p.z + fz * CFG.muzzleFwd;
  muzzleFx(mx, my, mz, fx, fz, w.key, n);
  netEvent({ e: 'f', x: +mx.toFixed(2), y: +my.toFixed(2), z: +mz.toFixed(2), d: [+fx.toFixed(2), +fz.toFixed(2)], w: w.key, n, i: players.indexOf(p) });
}

// One tank caught by something of `owner`'s. It is shoved away from (x, z), and
// then a shield takes the hit or its health does. Says how an enemy came out of
// it: 'hit', 'down', or nothing if there was no harm done.
function hurt(t, owner, team, dmg, push, ms) {
  soundAt(t.x, t.z);
  const got = harm(t, owner, team, dmg, push, ms);
  soundAt();
  return got;
}
function harm(t, owner, team, dmg, push, ms) {
  // In the Infection the living only ever hurt the dead.
  const friendly = match.teams ? t.team === team && t !== owner : match.mode === 'zombie' && (!t.undead || owner.undead);
  const shielded = t.shieldT > 0 || t.shieldHold, { skid, hit } = modeDef();
  const dx = t.x - push.x, dz = t.z - push.z, by = push.by * (shielded ? 0.35 : rule().heft ? rule().heft(t, push) : 1) / (Math.hypot(dx, dz) || 1);
  shove(t, dx * by, dz * by, skid && !shielded ? skid * c01(push.by / 8) : 0);
  if (t.ai && t !== owner && !friendly) { t.ai.hurtBy = owner; t.ai.hurtT = 4; t.ai.retarget = 0; }       // that one wants it
  if (shielded) {
    // A picked-up shield holds for as long as it takes: no clock on it. The
    // first thing that lands breaks it, a direct hit and a blast at the rim
    // alike. Breaking it leaves a moment's grace, so one shotgun volley takes
    // the shield rather than the shield and the tank behind it.
    shieldTakes(t, t.shieldHold && phase === 'play' && !friendly, push.seen && t !== owner ? [r1(owner.x), r1(owner.z)] : 0);
    return '';
  }
  if (phase !== 'play' || friendly) return '';      // lobby practice and teammates: knockback only
  if (hit) {
    // Nobody dies of a shot here. What it does instead is up to the game.
    if (rule().hit) rule().hit(t, owner, dmg);
    sendTo(t, { t: 'buzz', ms: Math.round(ms), by: push.seen && t !== owner ? [r1(owner.x), r1(owner.z)] : 0 });
    return t === owner ? '' : 'hit';
  }
  if (rule().tough) dmg *= rule().tough(t);
  t.hp -= dmg;
  // Where it came from, for somebody who only sees what is in front of them.
  sendTo(t, { t: 'buzz', ms: Math.round(ms), by: push.seen && t !== owner ? [r1(owner.x), r1(owner.z)] : 0 });
  const down = t.hp <= 0;
  if (down) killTank(t, owner);
  return t === owner ? '' : down ? 'down' : 'hit';
}

// Say so to whoever fired, if they have the target in front of them rather than
// on a big screen across the room: down a scope, or playing on their own phone.
function tellHits(p, struck) {
  if (p && (p.scope || p.hand || p.kind === 'touch')) sendTo(p, { t: 'hit', k: struck.some(r => r[2]) ? 1 : 0, r: struck });
}

function explode(s, x, y, z) {
  if (s.kind === 'hole') { tearHole(s, x, z); return; }
  const owner = s.owner, struck = [], kill = s.kind === 'kill';
  // Shotgun pellets bleed off with distance, so range still matters.
  let fall = 1;
  if (s.w.falloff) { const [a, b, min] = s.w.falloff; fall = lerp(1, min, c01((s.travel - a) / (b - a))); }
  // A shell counts as hitting a tank out to tankR + a whisker, so the damage has
  // to reach at least that far too - otherwise a shotgun pellet, whose blast is
  // smaller than a tank, could strike the hull and do nothing at all.
  const reach = Math.max(s.splash, CFG.tankR + 0.6);
  // Blasts do not go through walls: it is measured from where the shell was a
  // moment before it struck, which is on the shooter's side of whatever it hit.
  const from = { x: s.px, y: Math.max(s.py, y) + 0.05, z: s.pz };
  for (const t of liveTanks()) {
    if (!t.alive || t === owner) continue;                    // your own shells are no danger to you
    const dx = t.x - x, dz = t.z - z, dy = Math.max(0, y - (t.y + 1), terrain.loose ? t.y - y - 1 : 0);
    const d = Math.hypot(dx, dz, dy);
    if (d > reach) continue;
    if (d > CFG.tankR + 0.35 && lineBlocked(from.x, from.y, from.z, t.x, t.y + 1.2, t.z)) continue;
    const f = Math.max(0, 1 - d / reach);
    // `dmg` is what a direct hit takes off. Anything caught by the blast rather
    // than the shell itself gets a share of that, down to `rim` at the rim.
    const direct = d <= CFG.tankR + 0.6, rim = s.w.rim || 0.2;
    // A Kill Shot that strikes an enemy's hull is the end of them, however healthy.
    // Close by is not good enough: that is an ordinary blast.
    const dmg = kill && direct ? 1 : clamp(s.dmg * (direct ? 1 : rim + (1 - rim) * f), 0, 1) * fall;
    const got = hurt(t, owner, s.team, dmg, { x, z, by: s.knock * f, seen: true, kill: kill && direct }, 40 + 120 * f);
    if (got) struck.push([players.indexOf(t), modeDef().hit ? 0 : Math.round(dmg * 100), got === 'down' ? 1 : 0]);
  }
  // And a ball, if there is one: that counts as a hit as well.
  const moved = !!rule().blast && rule().blast({ x, y, z, by: s.w.kick || 0, reach, dir: s, owner, share: fall });
  if (struck.length || moved) {
    if (s.volley && !s.volley.hit) { s.volley.hit = true; owner.hits++; }
    tellHits(owner, struck);
  }
  const size = kill ? 1.5 : WEAPONS[s.w.key].splash / 4 + 0.45, how = kill ? 1 : s.w.pellets > 1 ? 2 : 0;
  blastFx(x, y, z, size, how);
  netEvent({ e: 'x', x: +x.toFixed(2), y: +y.toFixed(2), z: +z.toFixed(2), s: +size.toFixed(2), b: how });
}

function shellTrail(x, y, z, kind) {
  if (kind) emit(x, y, z, { count: 1, color: kind === 'kill' ? [0xff4a2a, 0xffb27a, 0xff2d1c] : [0xffa531, 0x2a1a3a, 0xffd9a0], size: 0.3, grow: 0.3, life: 0.5, speed: 0.5, opacity: 0.95, floor: y - 0.5 });
  else emit(x, y, z, { count: 1, color: [0xe8eaec, 0xcfd3d6], size: 0.16, grow: 2.2, life: 0.45, speed: 0.2, opacity: 0.55, floor: y - 0.5 });
}
function updateShells(dt) {
  const { stops } = rule();
  for (let i = shells.length - 1; i >= 0; i--) {
    const s = shells[i];
    // March in sub-steps of at most 0.8 m. A fast shell crosses several metres in
    // one frame, and a shell that teleports past a wall is a shell through cover.
    const speed = Math.hypot(s.vx, s.vy, s.vz);
    const steps = Math.max(1, Math.min(48, Math.ceil(speed * dt / 0.35)));
    const sdt = dt / steps;
    let hit = !!s.dud, spent = false, gone = false, walled = false;
    for (let k = 0; k < steps && !hit && !spent && !gone && !walled; k++) {
      s.age += sdt;
      const px = s.x, pz = s.z;
      s.px = s.x; s.py = s.y; s.pz = s.z;
      const sg = s.g * gravScale(s.w, s.age);
      s.x += s.vx * sdt; s.y += s.vy * sdt - 0.5 * sg * sdt * sdt; s.z += s.vz * sdt;
      s.vy -= sg * sdt;
      s.travel += Math.hypot(s.x - px, s.z - pz);
      if (holes.length && holeBend(s, sdt)) { gone = true; gulpFx(s.x, s.y, s.z); break; }
      s.trailT -= sdt;
      if (s.trailT <= 0) {
        s.trailT = s.w.trail;
        shellTrail(s.x, s.y, s.z, s.kind);
      }
      hit = s.y <= groundHeight(s.x, s.z) || !!obstacleAt(s.x, s.y, s.z) || (s.y < terrain.sea && !!MAP.water) || (!!stops && stops(s.x, s.y, s.z));
      if (!hit) for (const t of liveTanks()) {
        if (!t.alive || (t === s.owner && s.age < 0.12)) continue;
        if (s.y - t.y < 2.1 && s.y - t.y > -0.5 && Math.hypot(s.x - t.x, s.z - t.z) < CFG.tankR + 0.15) { hit = true; break; }
      }
      if (!hit) {
        if (s.w.flat && edgeDist(s.x, s.z) > 0) walled = true;   // into the arena wall
        else if (edgeDist(s.x, s.z) > 8) gone = true;     // lobbed over the wall and away
        else if (s.age > s.w.life) spent = true;          // out of range
      }
    }
    s.mesh.position.set(s.x, s.y, s.z);
    if (s.kind) dressShell(s.mesh, shellSize(s.w, s.kind), s.kind);
    if (hit) { explode(s, s.x, Math.max(groundHeight(s.x, s.z), s.y), s.z); scene.remove(s.mesh); shells.splice(i, 1); }
    else if (spent) {
      // A cannon or shotgun round has a range and bursts when it gets there, so
      // the end of the line is a real thing that happens rather than a shell
      // quietly carrying on for ever. The sniper has no range to run out of.
      if (s.w.burst) explode(s, s.x, s.y, s.z);
      else emit(s.x, s.y, s.z, { count: 4, color: [0xd9dde0, 0xa9aeb2], size: 0.22, grow: 2.4, life: 0.4, speed: 1.2, opacity: 0.5 });
      scene.remove(s.mesh); shells.splice(i, 1);
    } else if (walled) {
      // Cannon and shotgun rounds burst on the wall like on any other.
      if (s.w.burst) explode(s, s.x, s.y, s.z);
      else emit(s.x, s.y, s.z, { count: 6, color: [0xd9dde0, 0xa9aeb2], size: 0.22, grow: 2, life: 0.35, speed: 2.5, opacity: 0.6 });
      scene.remove(s.mesh); shells.splice(i, 1);
    } else if (gone) {
      scene.remove(s.mesh); shells.splice(i, 1);
    }
  }
}

// ---------------- Power-ups ----------------
// Is there anything a repair could do for them? Not where nobody gets hurt, and not for the undead.
const mendable = p => modeDef().heal !== false && !p.undead;
// The only power-up on a cooldown now. Shields and attack pickups come out of
// supply crates instead, so the controller stays down to one button.
function useAbility(p, k) {
  if (k !== 'h' || !AB[k] || !p.alive || (phase !== 'play' && phase !== 'lobby') || p.cd[k] > 0 || !mendable(p)) return false;
  if (p.hp >= 0.999) { sendTo(p, { t: 'buzz', ms: 15 }); return false; }
  p.hp = Math.min(1, p.hp + HEAL_AMOUNT);
  emit(p.x, p.y + 0.6, p.z, { count: 18, color: [0x6dff9a, 0xc8ffd6, 0x3ddc84], size: 0.22, grow: 1.4, life: 0.9, speed: 2.5, up: 4 });
  soundAt(p.x, p.z); sfxTone(0.12, 520, 780, 0.18, 'triangle'); sfxTone(0.18, 780, 1170, 0.16, 'triangle', 0.11); soundAt();
  p.cd[k] = AB[k].total;
  sendTo(p, { t: 'buzz', ms: 35 });
  syncPads(true);
  return true;
}

// Multi-kills and streaks: the feed is where a match tells its own story.
const MULTI_CALL = [null, null, 'Double kill', 'Triple kill', 'Quad kill', 'Unstoppable'];
function callouts(k, victim, ended) {
  const multi = Math.min(k.multi, MULTI_CALL.length - 1);
  if (multi >= 2) {
    banner(MULTI_CALL[multi], `${k.name} · ${k.multi} in four seconds`, k.color, 1.5);
    feedText(`${MULTI_CALL[multi]} · ${k.name}`, k.color);
    sfxTone(0.3, 520, 880, 0.14, 'triangle');
    sendTo(k, { t: 'buzz', ms: [60, 40, 60, 40, 60] });
  }
  if ([3, 5, 7, 10, 15].includes(k.streak)) {
    feedText(`${k.name} is on ${k.streak}`, k.color);
    if (k.streak >= 5) { banner(`${k.streak} in a row`, `${k.name} is running the table`, k.color, 1.5); sfxTone(0.35, 300, 760, 0.14, 'square'); }
  }
  if (ended >= 3) feedText(`${k.name} ended ${victim.name}'s run of ${ended}`, k.color);
}

// Something meant for a tank ends at its shield. `by` is where it came from.
function shieldTakes(t, breaks, by) {
  if (breaks) {
    t.shieldHold = false;
    t.shieldT = Math.max(t.shieldT, SHIELD_BREAK);
    sendTo(t, { t: 'buzz', ms: 150, by, sh: 1 });
    sfxTone(0.3, 700, 180, 0.16, 'sawtooth');
  }
  emit(t.x, t.y + 1.4, t.z, { count: breaks ? 22 : 8, color: [0x8eeaff, 0xffffff], size: 0.25, grow: 1.5, life: breaks ? 0.5 : 0.35, speed: breaks ? 9 : 6, up: 2 });
  sfxTone(0.15, 900, 1400, 0.12, 'triangle');
}
function killTank(t, killer) {
  const ended = t.streak || 0;
  t.alive = false; t.hp = 0; t.charging = false; t.aimRing.visible = false; t.aimDot.visible = false; t.guide.count = 0; t.beam.visible = false;
  stopTone(t);
  t.shieldT = 0; t.shieldHold = false; t.next = null; t.rapid = 0; t.bubble.visible = false; t.lockOn = null;
  t.boostT = 0; t.strike = false; t.scope = null; t.dragAim = false; t.queuedShot = null; t.laser = false; t.loadRing.visible = false;
  t.deaths++;
  const self = !killer || killer === t;
  const friendly = !self && match.teams && killer.team === t.team;
  if (!self && !friendly) {
    killer.kills++; sendTo(killer, { t: 'buzz', ms: 200 }); onScore(killer, 'kill');
    const now = performance.now();
    killer.multi = now - killer.multiAt < 4000 ? killer.multi + 1 : 1;
    killer.multiAt = now;
    killer.streak++;
    killer.best = Math.max(killer.best, killer.streak);
    callouts(killer, t, ended);
  }
  else if (friendly) killer.kills = Math.max(0, killer.kills - 1);
  t.bodyMat.color.setHex(SOOTY); t.skin = 'soot';
  feed(self ? null : killer, t, friendly);
  sendTo(t, { t: 'buzz', ms: 500 });
  wreckFx(t.x, t.y, t.z, t.bodyMat.color.getHex());
  netEvent({ e: 'k', i: players.indexOf(t), by: self ? -1 : players.indexOf(killer), ff: friendly ? 1 : 0 });
  dropFlagOf(t, true);
  t.streak = 0; t.multi = 0;
  t.outT = 0; t.hold = false;
  if (match.respawn) t.respawnT = CFG.respawn;
  if (t.wish) pickGun(t, t.wish, true);
  if (rule().died) rule().died(t, self ? null : killer);
  t.bomb = false; t.slowT = t.leapT = 0;
  syncPads(true);
}

// ---------------- Aim control ----------------
function liveTanks() { return tanksInRound.length ? tanksInRound : players; }
function isEnemy(a, b) { return a !== b && (match.teams ? a.team !== b.team : match.mode !== 'zombie' || !!a.undead !== !!b.undead); }
function angleTo(p, q) { return Math.atan2(q.x - p.x, q.z - p.z); }

// Lead the shot: where the target will be once the shell gets there.
function leadAngle(p, q, w) {
  const d = Math.hypot(q.x - p.x, q.z - p.z);
  const v = Array.isArray(w.v) ? w.v[1] : w.v;
  const tFlight = clamp(d / Math.max(6, v * Math.cos(w.pitch)), 0, 1.4);
  return Math.atan2(q.x + q.vx * tFlight * 0.85 - p.x, q.z + q.vz * tFlight * 0.85 - p.z);
}

// Light magnetism: if an enemy sits within a whisker of where you are pointing,
// snap onto them. Enough to stop the turret sliding straight past a target.
function assistAngle(p, want) {
  let best = null, bestErr = CFG.aimAssist;
  // Nobody who is aiming at the ball wants to be pulled off it.
  const { aims } = rule();
  if (aims) for (const q of aims()) if (Math.abs(wrap(angleTo(p, q) - want)) < CFG.aimAssist * 0.6 + Math.atan2(q.r, Math.hypot(q.x - p.x, q.z - p.z))) return want;
  for (const q of liveTanks()) {
    if (!q.alive || !isEnemy(p, q)) continue;
    const d = Math.hypot(q.x - p.x, q.z - p.z);
    if (d > 70) continue;
    const err = Math.abs(wrap(angleTo(p, q) - want));
    if (err < bestErr) { bestErr = err; best = q; }
  }
  return best ? angleTo(p, best) : want;
}

function acquireLock(p) {
  const w = weaponOf(p), aim = p.h + p.tr;
  if (!w.flat) return false;                  // artillery is aimed by hand, always
  let best = null, score = 1e9;
  for (const q of liveTanks()) {
    if (!q.alive || !isEnemy(p, q)) continue;
    const d = Math.hypot(q.x - p.x, q.z - p.z);
    if (d > 80) continue;
    const err = Math.abs(wrap(angleTo(p, q) - aim));
    if (err > CFG.lockCone) continue;
    const s = err * 14 + d * 0.1;
    if (s < score) { score = s; best = q; }
  }
  p.lockOn = best;
  if (best) { sendTo(p, { t: 'buzz', ms: [18, 30, 18] }); sfxTone(0.1, 880, 1320, 0.1, 'square'); }
  else sendTo(p, { t: 'buzz', ms: 10 });
  return !!best;
}

// ---------------- Simulation ----------------
// The trigger pulled with nothing in the breech.
function clunk(p) { soundAt(p.x, p.z); sfxTone(0.08, 300, 180, 0.08, 'square'); soundAt(); }
// Whether they fire with something that is pressed. A controller's stick is pushed out for
// it, except down the scope, where there is a button; and a CPU tank just wants to shoot.
const hasButton = p => p.kind !== 'cpu' && (p.kind !== 'pad' || !!p.scope || !!p.screen || p.hand);
function updateTank(p, dt, ctl, enabled) {
  const w = weaponOf(p);
  if (p.cool > 0) { p.cool -= dt; if (p.cool <= 0) { p.cool = 0; if (p.alive) sendTo(p, { t: 'buzz', ms: 12 }); } }
  // A trigger that is kept down fires at the gun's own pace, also when it is loaded sooner.
  if (p.held > 0) p.held -= dt;
  const press = ctl.press || !p.pulled; p.pulled = !!ctl.fire;
  let move = 0, way;
  if (enabled && p.alive) {
    for (const k in AB) if (p.cd[k] > 0) { p.cd[k] = Math.max(0, p.cd[k] - dt); if (p.cd[k] === 0) syncPads(true); }
    if (p.shieldT > 0) p.shieldT = Math.max(0, p.shieldT - dt);
    wearOff(p, dt);
    if (p.boostT > 0) { p.boostT = Math.max(0, p.boostT - dt); if (!p.boostT) syncPads(true); }
    if (ctl.use) useAbility(p, ctl.use);
    if (ctl.call) callAirStrike(p, ctl.call.x, ctl.call.z);
    if (p.scope && !w.sight) p.scope = null;

    // Assist lock: press to grab the target under your gun, press again to let go.
    if (ctl.lock && !p.lockPrev) { if (p.lockOn) p.lockOn = null; else acquireLock(p); }
    p.lockPrev = !!ctl.lock;
    if (p.lockOn && (!w.flat || !p.lockOn.alive || !liveTanks().includes(p.lockOn) || Math.hypot(p.lockOn.x - p.x, p.lockOn.z - p.z) > 90)) p.lockOn = null;
    const by = p.scope && heldGun(p, p.scope.yaw, p.scope.pitch);
    if (by) p.elev = by.pitch;
    else if (w.elev) {
      // A locked sniper tilts itself, and a keyboard can tilt it. A phone does that
      // through the scope and nowhere else: out of it, the barrel is level.
      const q = p.lockOn;
      const want = q ? Math.atan2(q.y - p.y, Math.max(1, Math.hypot(q.x - p.x, q.z - p.z) - CFG.muzzleFwd)) : ctl.elev;
      if (want != null) p.elev = clamp(want, -CFG.elevMax, CFG.elevMax);
    }

    move = ctl.move; way = ctl.way;
    swing(p, ctl.turn, dt);

    // No magnetism on artillery either: a lobbed shot is placed exactly.
    let want = p.lockOn ? leadAngle(p, p.lockOn, w) : ctl.aim == null ? null : w.flat && p.kind !== 'cpu' ? assistAngle(p, ctl.aim) : ctl.aim;
    if (by) {
      p.tr = wrap(by.yaw - p.h);
      p.aligned = true;
    } else if (want != null) {
      const err = wrap(wrap(want - p.h) - p.tr);
      if (p.kind !== 'cpu' && !p.lockOn) {
        // The dial is the turret: point it and the gun is already there.
        p.tr = wrap(want - p.h);
        p.aligned = true;
      } else {
        // Bots and the assist lock still sweep - the gun's slew rate is what
        // makes a bot beatable and what makes a tracked target feel tracked.
        const rate = w.turret * (ctl.rate == null ? 1 : ctl.rate) * (0.25 + 0.75 * c01(Math.abs(err) / 0.7));
        const step = rate * dt;
        p.tr = wrap(p.tr + clamp(err, -step, step));
        p.aligned = Math.abs(err) < 0.045;
      }
    } else p.aligned = false;

    // Firing. Flat guns shoot the moment you press and keep going while held.
    // Artillery on a stick or a mouse is dragged into place and fires on release.
    // Bots and arrow keys fill the charge while held and fire when they let go.
    if (w.charge > 0 && ctl.lob !== undefined) dragAim(p, ctl);
    else if (w.charge > 0) {
      if (ctl.fire && p.cool <= 0) {
        if (!p.charging) { p.charging = true; p.charge = 0; startTone(p); }
        p.charge = Math.min(1, p.charge + dt / w.charge);
        if (p.tone) p.tone.o.frequency.value = 180 + p.charge * 420;
      } else if (p.charging) {
        p.charging = false; stopTone(p);
        if (p.cool <= 0) fire(p); else { p.charge = 0; clunk(p); }
      }
    } else if (ctl.fire && p.cool <= 0 && (press || p.held <= 0)) fire(p);
  } else if (p.charging) { p.charging = false; p.charge = 0; p.dragAim = false; stopTone(p); }

  roll(p, move, dt, way);
  if (p.alive && p.boostT > 0) boostTrail(p, dt);
  fumes(p, dt);
}

// Driving, in two halves, so that a phone in somebody else's game can work out
// where its own tank is going without waiting to be told.
// The turret holds its own heading. Turning the hull swings the body around
// underneath the gun instead of dragging the gun along with it, so driving
// never costs you the angle you had lined up.
function swing(p, turn, dt) {
  const h0 = p.h;
  p.h = wrap(p.h + turn * CFG.turnRate * dt);
  p.tr = wrap(p.tr - wrap(p.h - h0));
}
// Over the height field, at whatever speed the slope and the load allow: the way they
// want to go, or else the way the hull points.
function roll(p, move, dt, way = p.h) {
  const fx = Math.sin(way), fz = Math.cos(way);
  const k = 1 - Math.exp(-gripOf(p) * dt);
  const slope = slopeAlong(p.x, p.z, way) * Math.sign(move || 1);
  const grip = clamp(1 - slope * CFG.climbDrag, 0.35, 1.2);
  const load = p.carrying != null ? CFG.flagDrag : 1;     // a flag on your back is heavy
  const top = CFG.maxSpeed * (weaponOf(p).pace || 1) * grip * load * (p.boostT > 0 ? BOOST.mul : 1) * paceBy(p);
  const drag = holeDrag(p.x, p.z, p.y);                   // a black hole close by has its own idea of where to go
  p.vx += (fx * move * top + drag.x - p.vx) * k;
  p.vz += (fz * move * top + drag.z - p.vz) * k;
  stepPosition(p, dt);
}
// Dust off the tracks, and smoke out of one that is damaged or done for.
function fumes(p, dt) {
  if (p.alive) {
    const fx = Math.sin(p.h), fz = Math.cos(p.h);
    p.dustT -= dt;
    if (Math.hypot(p.vx, p.vz) > 2 && p.dustT <= 0) {
      p.dustT = 0.07;
      for (const s of [-1, 1]) emit(p.x - fx * 1.4 + fz * s, p.y + 0.2, p.z - fz * 1.4 - fx * s, { count: 1, color: [0xc9cdc8, 0xb4b8b2], size: 0.3, grow: 2.4, life: 0.8, speed: 0.6, up: 0.6, opacity: 0.6 });
    }
    if (p.hp < 0.4 && phase === 'play') { p.smokeT -= dt; if (p.smokeT <= 0) { p.smokeT = 0.12; emit(p.x, p.y + 1.4, p.z, { count: 1, color: [0x6b6e71, 0x45484b], size: 0.35, grow: 2.5, life: 1.2, speed: 0.4, up: 1.6, opacity: 0.6 }); } }
  } else if (phase === 'play' || phase === 'outro') {
    p.smokeT -= dt; if (p.smokeT <= 0) { p.smokeT = 0.1; emit(p.x, p.y + 1.2, p.z, { count: 1, color: [0x3d3f42, 0x2c2e31, 0xff7a2b], size: 0.5, grow: 3, life: 1.8, speed: 0.5, up: 2.2, opacity: 0.7 }); }
  }
}
// What a kick a gun has, pushing the tank back the way it came.
function recoil(p, w, fx, fz) {
  const kick = (w.key === 'sniper' ? 3.2 : w.key === 'shotgun' ? 2.8 : 2.2) * (MAP.grip ? 0.45 : 1);        // on ice there is nothing to stop it
  p.vx -= fx * kick; p.vz -= fz * kick;
}
// The flash and the smoke at the muzzle, and the report.
function muzzleFx(x, y, z, fx, fz, key, n) {
  if (key === 'claws') {
    emit(x - fx, y - 0.4, z - fz, { count: 12, color: [0x9be35a, 0x5f8f3a, 0xc9cdc8], size: 0.34, grow: 2, life: 0.5, speed: 4, up: 1.5, dir: [-fx, 0.3, -fz], spread: 0.8, opacity: 0.8 });
    soundAt(x, z); sfxTone(0.42, 150, 62, 0.34, 'sawtooth'); sfxTone(0.3, 95, 190, 0.2, 'square', 0.04); sfxNoise(0.35, 900, 200, 0.22); soundAt();
    return;
  }
  // Right in front of the camera - down a scope - there would be nothing but smoke, and
  // beside the barrel there is a flash of it, and then the view is clear for the next one.
  const away = Math.hypot(camera.position.x - x, camera.position.y - y, camera.position.z - z);
  if (away > 6) {
    emit(x, y, z, { count: n > 1 ? 10 : 6, color: [0xffd36b, 0xff9a3c], size: 0.35, grow: 1.6, life: 0.18, speed: 4, up: 1, dir: [fx, 0.3, fz], spread: 0.6 });
    emit(x, y, z, { count: 4, color: [0xd9dde0], size: 0.4, grow: 2.2, life: 0.7, speed: 1.6, up: 1, opacity: 0.5 });
  } else if (away > 1.5) emit(x, y, z, { count: 3, color: [0xffd36b, 0xff9a3c], size: 0.16, grow: 1.5, life: 0.1, speed: 3, up: 0.4, dir: [fx, 0.1, fz], spread: 0.3, opacity: 0.8 });
  soundAt(x, z); sfxFire(key); soundAt();
}

// Artillery on a stick or a mouse. While it is held the ring is wherever it has
// been dragged to (`ctl.lob`); letting go there is the shot (`ctl.shot`). Let go of
// before the next shell is in, it is for that spot on the ground, and goes there the
// moment it can, wherever the tank has got to by then.
function dragAim(p, ctl) {
  if (ctl.lob) p.queuedShot = null;
  if (ctl.shot) p.queuedShot = lobSpot(p, ctl.shot);
  if (p.queuedShot && p.cool <= 0) { layGun(p, lobAt(p, p.queuedShot)); p.queuedShot = null; fire(p); }
  if (ctl.lob) { layGun(p, ctl.lob); p.charging = true; p.dragAim = true; stopTone(p); }
  else if (p.dragAim) { p.charging = false; p.charge = 0; p.dragAim = false; }
}

// Sparks off the back of a boosted tank, on top of its streaks.
function boostTrail(p, dt) {
  p.boostFx -= dt;
  if (p.boostFx > 0) return;
  p.boostFx = 0.02;
  const fx = Math.sin(p.h), fz = Math.cos(p.h);
  for (const s of [-1, 1]) emit(p.x - fx * 1.7 + fz * s * 1.05, p.y + 0.6, p.z - fz * 1.7 - fx * s * 1.05, { count: 1, color: [0xc6f53d, 0xeaff9e, 0x9be000], size: 0.34, grow: 0.3, life: 0.5, speed: 0.3, opacity: 0.95 });
}

// Move in short hops. Water, ravines and sheer faces stop the tank (it slides
// along them); going down is always allowed, so driving off a ledge drops you.
function stepPosition(p, dt) {
  overEdge = flung(p);
  const n = Math.max(1, Math.ceil(Math.hypot(p.vx, p.vz) * dt / 0.18)), h = dt / n;
  for (let i = 0; i < n; i++) {
    const nx = p.x + p.vx * h, nz = p.z + p.vz * h;
    if (canStep(p.x, p.z, nx, nz, p.y)) { p.x = nx; p.z = nz; }
    else if (canStep(p.x, p.z, nx, p.z, p.y)) { p.x = nx; p.vz *= 0.7; }
    else if (canStep(p.x, p.z, p.x, nz, p.y)) { p.z = nz; p.vx *= 0.7; }
    else { p.vx *= 0.3; p.vz *= 0.3; }
    keepClear(p, h);
    settle(p, h);
  }
  overEdge = false;
}
// Hold the hull off walls and water, and take out the part of the velocity that
// was driving into them.
function keepClear(p, dt) {
  for (const push of [wallPush(p.x, p.z, p.y), voidPush(p.x, p.z)]) {
    if (!push) continue;
    const d = Math.hypot(push.x, push.z);
    if (d < 1e-4) continue;
    const step = Math.min(d, 9 * dt + 0.02), nx = push.x / d, nz = push.z / d;
    p.x += nx * step; p.z += nz * step;
    const vn = p.vx * nx + p.vz * nz;
    if (vn < 0) { p.vx -= vn * nx; p.vz -= vn * nz; }
  }
}
// Sit on the ground; fall to it if it has dropped away.
function settle(p, dt) {
  const g = groundHeight(p.x, p.z);
  if (g >= p.y - 0.3) { p.y = g; p.vfall = 0; return; }
  p.vfall -= CFG.g * dt;
  p.y += p.vfall * dt;
  if (p.y <= g) {
    p.y = g; p.vfall = 0;
    emit(p.x, p.y + 0.2, p.z, { count: 10, color: [0xc9cdc8, 0xb4b8b2], size: 0.34, grow: 2.4, life: 0.6, speed: 3.5, up: 1 });
  }
}

// One tank kept out of the scenery and inside the arena.
function offWalls(p) {
  const R = CFG.tankR, A = ARENA - R, D = DEEP - R;
  for (const o of obstaclesNear(p.x, p.z)) {
    const far = o.br + R;
    if (Math.abs(p.x - o.x) > far || Math.abs(p.z - o.z) > far) continue;
    if (o.top < p.y + 0.35 || o.base > p.y + 2) continue;   // sunk below us, or up on a ledge above
    let nx, nz, pen;
    if (o.type === 'box') {
      const dx = p.x - o.x, dz = p.z - o.z;
      const lx = dx * o.c - dz * o.s, lz = dx * o.s + dz * o.c;     // into the wall's own frame
      const ex = lx - clamp(lx, -o.hw, o.hw), ez = lz - clamp(lz, -o.hd, o.hd), d = Math.hypot(ex, ez);
      if (d >= R) continue;
      let ux, uz;
      if (d > 0.0001) { ux = ex / d; uz = ez / d; pen = R - d; }
      else {
        const ox = o.hw - Math.abs(lx), oz = o.hd - Math.abs(lz);
        if (ox < oz) { ux = Math.sign(lx) || 1; uz = 0; pen = ox + R; } else { ux = 0; uz = Math.sign(lz) || 1; pen = oz + R; }
      }
      nx = ux * o.c + uz * o.s; nz = -ux * o.s + uz * o.c;
    } else {
      const dx = p.x - o.x, dz = p.z - o.z, d = Math.hypot(dx, dz), min = o.r + R;
      if (d >= min || d < 0.0001) continue;
      nx = dx / d; nz = dz / d; pen = min - d;
    }
    p.x += nx * pen; p.z += nz * pen;
    const vn = p.vx * nx + p.vz * nz; if (vn < 0) { p.vx -= vn * nx; p.vz -= vn * nz; }
  }
  if (p.x < -A) { p.x = -A; p.vx = Math.max(0, p.vx); } if (p.x > A) { p.x = A; p.vx = Math.min(0, p.vx); }
  if (p.z < -D) { p.z = -D; p.vz = Math.max(0, p.vz); } if (p.z > D) { p.z = D; p.vz = Math.min(0, p.vz); }
}

function collide() {
  const R = CFG.tankR, list = liveTanks(), { touch } = rule();
  for (const p of list) offWalls(p);
  for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
    const a = list[i], b = list[j];
    const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz), min = R * 2;
    if (touch && phase === 'play' && d < min + 0.12 && a.alive && b.alive && Math.abs(a.y - b.y) < 2) touch(a, b);
    if (d < min && d > 0.0001 && Math.abs(a.y - b.y) < 2) {
      const nx = dx / d, nz = dz / d, push = (min - d) / 2;
      // A shove never puts a tank up a wall or out over water.
      if (canStep(a.x, a.z, a.x - nx * push, a.z - nz * push, a.y)) { a.x -= nx * push; a.z -= nz * push; }
      if (canStep(b.x, b.z, b.x + nx * push, b.z + nz * push, b.y)) { b.x += nx * push; b.z += nz * push; }
      const rv = (b.vx - a.vx) * nx + (b.vz - a.vz) * nz;
      if (rv < 0) { a.vx += rv * nx * 0.5; a.vz += rv * nz * 0.5; b.vx -= rv * nx * 0.5; b.vz -= rv * nz * 0.5; }
    }
  }
}

// ---------------- Per-frame presentation ----------------
const _q1 = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _nv = new THREE.Vector3();
// What it is painted in at the moment: its owner's colour, soot, rot or frost.
const ROT = new THREE.Color(0x6f9a3a), FROST = new THREE.Color(0xd4f1ff), SOOTY = 0x2c2a28;
const eyeMat = new THREE.SpriteMaterial({ map: glowMap, color: 0xc8ff3a, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
function paintBody(p) {
  const skin = !p.alive ? 'soot' : p.undead ? 'rot' : p.slowT > 0 ? 'frost' : p.color;
  if (p.skin === skin) return;
  p.skin = skin;
  if (skin === 'soot') p.bodyMat.color.setHex(SOOTY);
  else {
    p.bodyMat.color.set(p.color);
    if (skin === 'rot') p.bodyMat.color.lerp(ROT, 0.86); else if (skin === 'frost') p.bodyMat.color.lerp(FROST, 0.62);
  }
  // Two eyes over the jaws, which give a zombie away in the dark.
  if (skin === 'rot' && !p.eyes) p.turret.add(p.eyes = eyePair());
  if (p.eyes) p.eyes.visible = skin === 'rot';
}
function eyePair() {
  const g = new THREE.Group();
  for (const s of [-1, 1]) {
    const m = new THREE.Mesh(emberGeo, new THREE.MeshBasicMaterial({ color: 0xf3ffb0 })), glow = new THREE.Sprite(eyeMat);
    m.scale.setScalar(0.13); m.position.set(s * 0.33, 1.66, 0.74); glow.scale.setScalar(8.5); glow.renderOrder = 4;
    m.add(glow); g.add(m);
  }
  return g;
}
function poseTank(p) {
  const hop = p.leapT > 0 ? Math.sin(Math.PI * c01(p.leapT / WEAPONS.claws.leap.time)) * 1.15 : 0;
  p.group.position.set(p.x, p.y + hop, p.z);
  paintBody(p);
  const n = groundNormal(p.x, p.z);
  _nv.set(n.x, n.y, n.z);
  _q1.setFromUnitVectors(UP3, _nv);
  _q2.setFromAxisAngle(UP3, p.h);
  p.group.quaternion.copy(_q1).multiply(_q2);
  if (openEdge) tipOver(p);
  p.turret.rotation.y = p.tr;
  const secret = inGlass(p);
  p.chev.visible = !NEAR && !secret;                         // nothing on the ground gives a sniper away
  p.streaks.visible = p.alive && p.boostT > 0;
  showEmber(p.ember, p.alive && !secret ? p.next : null, 0.42);
  const quick = p.alive && !secret ? p.rapid : 0;
  if (p.rack.visible = quick > 0) p.rack.children.forEach((m, i) => { m.visible = i < quick; });
  if (p.streaks.visible) p.streaks.scale.z = 0.85 + Math.random() * 0.3;
  // Point the barrel where the shell actually goes: the hull leans with the
  // ground, so the trunnion takes that lean back out of the shot's own pitch.
  const w = weaponOf(p);
  if (p.barrel.geometry !== tankGeo.guns[w.key]) p.barrel.geometry = tankGeo.guns[w.key];
  const lean = Math.atan(slopeAlong(p.x, p.z, p.h + p.tr));
  p.gun.rotation.x = clamp(lean - shotPitch(p, p.h + p.tr, w), -0.8, 0.8);
}

// A tank's shade on the ground, soft at the rim, for the pages that look on from down
// there. The arena's own shadows are drawn once and kept by them, so nothing that moves
// can be in those.
const shadeTanks = (() => {
  const shades = [], _t = new THREE.Vector3(), _a = new THREE.Quaternion(), _b = new THREE.Quaternion();
  let geo = null, mat = null;
  function make() {
    if (!mat) {
      const map = artMap(64, 64, g => {
        const img = g.createImageData(64, 64);
        for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) {
          const u = Math.max(0, Math.abs(x - 31.5) / 32 - 0.42) / 0.58, v = Math.max(0, Math.abs(y - 31.5) / 32 - 0.5) / 0.5;
          img.data[(y * 64 + x) * 4 + 3] = 255 * smooth(c01(1 - Math.hypot(u, v)));
        }
        g.putImageData(img, 0, 0);
      });
      mat = new THREE.MeshBasicMaterial({ map, color: 0x000000, transparent: true, opacity: 0.5, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
      geo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    }
    const m = new THREE.Mesh(geo, mat); m.renderOrder = 1; scene.add(m); shades.push(m);
  }
  return () => {
    while (shades.length < players.length) make();
    const far = sun.position.length() || 1, sx = sun.position.x / far * 0.35, sz = sun.position.z / far * 0.35;
    shades.forEach((m, i) => {
      const p = players[i];
      m.visible = !!p && p.group.visible;
      if (!m.visible) return;
      const y = Math.max(groundHeight(p.x, p.z), p.y - 6), n = groundNormal(p.x, p.z), s = 1 + (p.y - y) * 0.1;
      m.position.set(p.x - sx, y + 0.045, p.z - sz);
      m.quaternion.copy(_a.setFromUnitVectors(UP3, _t.set(n.x, n.y, n.z))).multiply(_b.setFromAxisAngle(UP3, p.h));
      m.scale.set(3.9 * s, 1, 4.5 * s);
    });
  };
})();

// What you are about to shoot, drawn honestly. A straight gun gets one solid
// line from the muzzle to the point the shell stops - no dots, no ring, nothing
// to interpret. Artillery keeps the dotted arc and the ring where it will land,
// because a lobbed shell really does come down somewhere you cannot see along.
function updateAimGuide(p, full) {
  p.loadRing.visible = false;
  // Red for somebody aiming down the barrel. Otherwise, with something special loaded, the
  // line is the colour of what is coming.
  const tint = p.scope ? AIM_RED : p.next ? pickupOf(p.next).css : p.color;
  if (p.aimTint !== tint) { p.aimTint = tint; for (const o of [p.beam, p.guide, p.aimRing, p.aimDot]) o.material.color.set(tint); }
  if (!p.alive || (phase !== 'play' && phase !== 'lobby')) {
    p.guide.count = 0; p.beam.visible = false; p.aimRing.visible = false; p.aimDot.visible = false; return;
  }
  if (inGlass(p)) { p.guide.count = 0; p.beam.visible = false; p.aimRing.visible = false; p.aimDot.visible = false; return; }
  const w = weaponOf(p);
  if (!full) {
    // Someone else's tank: a stub out of the barrel, just to show the facing.
    p.beam.visible = false; p.aimRing.visible = false; p.aimDot.visible = false;
    facingStub(p);
    return;
  }
  // A charged gun aims while you hold the trigger and not before. With the
  // trigger up there is no shot to draw, so it shows the barrel's heading and
  // no landing marker at all - a ring you have no way of hitting is a lie.
  // Unless one is already meant for somewhere, and waits for the shell.
  if (w.charge > 0 && !p.charging) {
    p.beam.visible = false; p.aimRing.visible = false; p.aimDot.visible = false;
    facingStub(p);
    if (p.queuedShot) loadingRing(p, w, p.queuedShot);
    return;
  }
  const hit = predictShot(p);
  p.sighted = hit.hitTank;

  if (w.flat) {
    // One solid line from the muzzle to the end of the shot - no dots, no ring.
    // It is drawn as a chain of boxes rather than one, so a shell that runs
    // level and then sinks is shown running level and then sinking.
    p.guide.count = 0; p.aimRing.visible = false; p.aimDot.visible = false;
    const ang = p.h + p.tr;
    let px = p.x + Math.sin(ang) * CFG.muzzleFwd, pz = p.z + Math.cos(ang) * CFG.muzzleFwd;
    let py = p.y + CFG.muzzleY;
    p.beamEnd.set(hit.x, hit.y, hit.z);
    p.beam.material.opacity = p.scope ? (hit.hitTank ? 0.95 : 0.7) : hit.hitTank ? 0.72 : p.cool > 0 ? 0.22 : 0.45;
    const n = guidePts.length / 3, stride = Math.max(1, Math.ceil(n / (BEAM_SEGS - 1)));
    let c = 0;
    for (let i = stride - 1; i < n && c < BEAM_SEGS - 1; i += stride) {
      const b = i * 3;
      c = beamSeg(p, c, px, py, pz, guidePts[b], guidePts[b + 1], guidePts[b + 2]);
      px = guidePts[b]; py = guidePts[b + 1]; pz = guidePts[b + 2];
    }
    c = beamSeg(p, c, px, py, pz, hit.x, hit.y, hit.z);
    p.beam.count = c;
    p.beam.instanceMatrix.needsUpdate = true;
    p.beam.visible = c > 0;
    return;
  }

  // Artillery: the arc, spaced by distance travelled, and the ring where it lands.
  p.beam.visible = false;
  if (p.cool > 0.02) {
    // Still reloading: no arc and no solid ring, just a thin outline that fills
    // as the next shell goes in.
    p.guide.count = 0; p.aimRing.visible = false; p.aimDot.visible = false;
    if (hit.landed) loadingRing(p, w, hit);
    return;
  }
  const n = guidePts.length / 3;
  let len = 0;
  for (let i = 1; i < n; i++) {
    const a = (i - 1) * 3, b = i * 3;
    len += Math.hypot(guidePts[b] - guidePts[a], guidePts[b + 1] - guidePts[a + 1], guidePts[b + 2] - guidePts[a + 2]);
  }
  const step = Math.max(1.2, len / GUIDE_DOTS);
  let c = 0, walked = 0, next = step;
  for (let i = 1; i < n && c < GUIDE_DOTS; i++) {
    const a = (i - 1) * 3, b = i * 3;
    walked += Math.hypot(guidePts[b] - guidePts[a], guidePts[b + 1] - guidePts[a + 1], guidePts[b + 2] - guidePts[a + 2]);
    if (walked < next) continue;
    next += step;
    _m4.makeTranslation(guidePts[b], guidePts[b + 1], guidePts[b + 2]);
    _m4.scale(_s3.setScalar(0.5 + (walked / Math.max(1, len)) * 0.5));
    p.guide.setMatrixAt(c++, _m4);
  }
  p.guide.count = c; p.guide.instanceMatrix.needsUpdate = true;
  p.guide.material.opacity = 0.7;
  // Only mark the ground when the arc actually ends on something. A shot still
  // climbing when it leaves the arena has nowhere to mark.
  p.aimRing.visible = hit.landed;
  p.aimDot.visible = hit.landed;
  if (!hit.landed) return;
  ringOnGround(p.aimRing, hit, w);
  p.aimRing.material.opacity = hit.hitTank ? 1 : 0.65;
  p.aimDot.position.copy(p.aimRing.position);
  p.aimDot.scale.setScalar(hit.hitTank ? 2.2 : 1);
}

function loadingRing(p, w, at) {
  ringOnGround(p.loadRing, at, w);
  p.loadRing.children[1].geometry.setDrawRange(0, Math.round(c01(1 - p.cool / w.reload) * LOAD_SEGS) * 6);
  p.loadRing.visible = true;
}
// Lay a ring flat where the shell lands, sized to the blast.
function ringOnGround(ring, hit, w) {
  const nr = groundNormal(hit.x, hit.z);
  ring.position.set(hit.x, hit.hitTank ? hit.y : groundHeight(hit.x, hit.z) + 0.08, hit.z);
  ring.quaternion.setFromUnitVectors(UP3, _nv.set(nr.x, nr.y, nr.z));
  ring.rotateX(-Math.PI / 2);
  ring.scale.setScalar(Math.max(1.1, w.splash * 0.85));
}

// One box of the aim line, laid from a to b. They meet end to end rather than
// overlapping: the line is see-through, so an overlap would blend twice and
// show up as a bright rung at every joint.
const _bq = new THREE.Quaternion(), _bp = new THREE.Vector3(), _bs = new THREE.Vector3();
const _bdir = new THREE.Vector3(), Z3 = new THREE.Vector3(0, 0, 1);
function beamSeg(p, c, ax, ay, az, bx, by, bz) {
  if (c >= BEAM_SEGS) return c;
  _bdir.set(bx - ax, by - ay, bz - az);
  const len = _bdir.length();
  if (len < 0.02) return c;
  _bq.setFromUnitVectors(Z3, _bdir.divideScalar(len));
  const wide = p.scope ? BEAM_FINE : BEAM_WIDE;
  _m4.compose(_bp.set(ax, ay, az), _bq, _bs.set(wide, Math.min(wide, 0.1), len));
  p.beam.setMatrixAt(c, _m4);
  return c + 1;
}

// Three dots out of the muzzle: which way the barrel points, nothing more.
function facingStub(p) {
  const ang = p.h + p.tr, fx = Math.sin(ang), fz = Math.cos(ang);
  for (let i = 0; i < 3; i++) {
    const d = 2.4 + i * 1.1;
    _m4.makeTranslation(p.x + fx * d, p.y + CFG.muzzleY + 0.1, p.z + fz * d);
    _m4.scale(_s3.set(0.5, 0.5, 0.5));
    p.guide.setMatrixAt(i, _m4);
  }
  p.guide.count = 3; p.guide.instanceMatrix.needsUpdate = true;
  p.guide.material.opacity = 0.45;
}
const _m4 = new THREE.Matrix4(), _s3 = new THREE.Vector3();
