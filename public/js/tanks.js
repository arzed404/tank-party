'use strict';
// Tanks: how they look, how they drive over the terrain, and everything their guns do.

// ---------------- Visuals ----------------
function buildTank(hex) {
  const g = new THREE.Group();
  const body = new THREE.MeshStandardMaterial({ color: hex, roughness: 0.55, metalness: 0.1, flatShading: true });
  const dark = new THREE.MeshStandardMaterial({ color: 0x2a2e33, roughness: 0.85, flatShading: true });
  let parent = g;
  const add = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; parent.add(m); return m; };
  add(new THREE.BoxGeometry(0.62, 0.72, 2.9), dark, -1.02, 0.42, 0);
  add(new THREE.BoxGeometry(0.62, 0.72, 2.9), dark, 1.02, 0.42, 0);
  for (const sx of [-1.02, 1.02]) for (let i = -1; i <= 1; i++) {
    const w = add(new THREE.CylinderGeometry(0.3, 0.3, 0.66, 8), dark, sx, 0.33, i * 0.95);
    w.rotation.z = Math.PI / 2;
  }
  add(new THREE.BoxGeometry(1.7, 0.62, 2.55), body, 0, 0.78, -0.05);
  const nose = add(new THREE.BoxGeometry(1.7, 0.36, 0.6), body, 0, 0.66, 1.4); nose.rotation.x = -0.5;
  // The turret pivots on its own so it can aim independently of the hull.
  const turret = new THREE.Group(); turret.position.set(0, 0, -0.15); g.add(turret); parent = turret;
  add(new THREE.CylinderGeometry(0.62, 0.78, 0.52, 8), body, 0, 1.35, 0).rotation.y = Math.PI / 8;
  add(new THREE.CylinderGeometry(0.22, 0.22, 0.14, 8), dark, 0.22, 1.66, -0.2);
  // The barrel hangs off its own trunnion so it can be held level while the hull
  // leans. A stabilised gun shoots flat, and the barrel has to look like it.
  const gun = new THREE.Group(); gun.position.set(0, 1.38, 0); turret.add(gun); parent = gun;
  const barrel = add(new THREE.CylinderGeometry(0.13, 0.15, 1.7, 8), dark, 0, 0, 1.1); barrel.rotation.x = Math.PI / 2 - 0.08;
  const brake = add(new THREE.CylinderGeometry(0.19, 0.19, 0.3, 8), dark, 0, 0.07, 1.9); brake.rotation.x = Math.PI / 2 - 0.08;
  parent = turret;
  // A flat chevron on the ground, locked to the turret: the clearest possible
  // read on which way this tank is pointing its gun.
  const chev = new THREE.Mesh(new THREE.ConeGeometry(0.62, 1.5, 3),
    new THREE.MeshBasicMaterial({ color: hex, transparent: true, opacity: 0.62, depthWrite: false }));
  chev.rotation.set(-Math.PI / 2, 0, 0); chev.position.set(0, 0.09, 2.5);
  turret.add(chev);
  return { group: g, bodyMat: body, turret, gun, barrel, brake, chev };
}

const UP3 = new THREE.Vector3(0, 1, 0);
const ringGeo = new THREE.RingGeometry(0.82, 1, 40);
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
const bubbleGeo = new THREE.SphereGeometry(2.2, 20, 14);
const GUIDE_DOTS = 56;

const players = [];            // everyone in the room
const byId = new Map();        // remote seat id -> player
let tanksInRound = [];

function teamColor(team) { return TEAMS[team % 2].hex; }
function colorFor(idx, team) {
  if (team == null) return COLORS[idx % COLORS.length].hex;
  const pal = TEAMS[team % 2].pal;
  return pal[idx % pal.length];
}

function makePlayer(kind, id, name, opts) {
  opts = opts || {};
  const used = new Set(players.map(p => p.colorIdx));
  let colorIdx = 0; while (used.has(colorIdx)) colorIdx++;
  const botName = () => { const used = new Set(players.map(q => q.name)); return BOT_NAMES.find(n => !used.has(n)) || 'Bot ' + (colorIdx + 1); };
  const p = {
    kind, id, name: name || (kind === 'cpu' ? botName() : COLORS[colorIdx % COLORS.length].name), colorIdx,
    color: COLORS[colorIdx % COLORS.length].hex, team: null, connected: true, screen: opts.screen || null,
    input: { x: 0, y: 0, ax: 0, ay: 0, f: false, lock: false, tap: false, lockTap: false }, kbScheme: null,
    weapon: kind === 'cpu' ? WEAPON_KEYS[(Math.random() * WEAPON_KEYS.length) | 0] : 'cannon',
    kills: 0, deaths: 0, wins: 0, shots: 0, hits: 0, caps: 0, waiting: false,
    x: 0, z: 0, y: 0, h: 0, tr: 0, vx: 0, vz: 0, hp: 1, alive: true,
    charge: 0, charging: false, cool: 0, rev: false, respawnT: 0,
    cd: { h: 0, s: 0, o: 0 }, shieldT: 0, shieldHold: false, next: null, rapidT: 0, abPrev: {},
    lockOn: null, lockPrev: false, carrying: null, aligned: false,
    ai: kind === 'cpu' ? { target: null, retarget: 0, stuck: 0, revT: 0, revDir: -1, revTurn: 1, react: 0.6, aimCharge: 0, wander: rand(0, TAU), goal: null, goalT: 0 } : null,
    smokeT: 0, dustT: 0, tone: null, lastSync: '', goneAt: 0, byeAt: 0, freeAt: 0,
    streak: 0, best: 0, multi: 0, multiAt: 0,
  };
  attachAvatar(p);
  players.push(p);
  const s = ffaSpawn(players.length - 1, CFG.maxPlayers);
  p.x = s.x; p.z = s.z; p.h = s.h; p.y = groundHeight(p.x, p.z);
  resetTank(p);
  return p;
}

// The 3D body, labels and aim guide. Guest screens build the same avatar for a
// streamed player, which is why this is split out from makePlayer.
function attachAvatar(p) {
  const { group, bodyMat, turret, gun, chev } = buildTank(p.color);
  scene.add(group);
  p.group = group; p.bodyMat = bodyMat; p.turret = turret; p.gun = gun; p.chev = chev;
  p.aimRing = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: p.color, transparent: true, opacity: 0.9, depthWrite: false }));
  p.aimRing.visible = false; scene.add(p.aimRing);
  p.aimDot = new THREE.Mesh(dotGeo, new THREE.MeshBasicMaterial({ color: p.color, transparent: true, opacity: 0.95, depthWrite: false }));
  p.aimDot.visible = false; scene.add(p.aimDot);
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
  p.bodyMat.color.set(hex);
  p.chev.material.color.set(hex);
  p.aimRing.material.color.set(hex);
  p.aimDot.material.color.set(hex);
  p.guide.material.color.set(hex);
  p.beam.material.color.set(hex);
  p.tagHp.style.background = hex;
}

function removePlayer(p) {
  const i = players.indexOf(p); if (i < 0) return;
  players.splice(i, 1);
  if (p.id) byId.delete(p.id);
  scene.remove(p.group); scene.remove(p.aimRing); scene.remove(p.aimDot); scene.remove(p.guide); scene.remove(p.beam);
  p.tag.remove(); stopTone(p);
  tanksInRound = tanksInRound.filter(t => t !== p);
  for (const q of players) if (q.lockOn === p) q.lockOn = null;
  dropFlagOf(p, false);
  refreshLobby();
  checkAbandoned();
}

function placeAtSpawn(p, i, n) {
  const s = match.teams ? teamSpawn(p.team || 0, i) : ffaSpawn(i, n);
  p.x = s.x; p.z = s.z; p.h = s.h; p.y = groundHeight(p.x, p.z); p.vx = p.vz = 0;
}
function resetTank(p) {
  p.tr = 0; p.turret.rotation.y = 0; p.lockOn = null;
  for (const k in AB) p.cd[k] = phase === 'lobby' ? 0 : AB[k].total;
  p.shieldT = 0; p.shieldHold = false; p.next = null; p.rapidT = 0;
  p.hp = 1; p.alive = true; p.charge = 0; p.charging = false; p.cool = 0.3; p.respawnT = 0;
  p.group.visible = true; p.y = groundHeight(p.x, p.z);
  p.group.position.set(p.x, p.y, p.z); p.group.rotation.set(0, p.h, 0);
  p.bodyMat.color.set(p.color); p.bodyMat.emissive.setHex(0);
  if (p.ai) { p.ai.target = null; p.ai.stuck = 0; p.ai.revT = 0; p.ai.goal = null; }
  stopTone(p);
}

// ---------------- Ballistics ----------------
// The three direct guns are stabilised (`tilt` 0): the shell leaves level however
// the hull is sitting, so the line never wanders when you drive over a slope.
// Artillery is not - its barrel picks up the ground, which is what makes lobbing
// downhill feel good.
function shotPitch(p, ang, w) {
  const tilt = w.tilt == null ? 0.6 : w.tilt;
  return w.pitch + (tilt ? Math.atan(slopeAlong(p.x, p.z, ang)) * tilt : 0);
}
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
  const disc = vy * vy + 2 * g * Math.max(0.05, CFG.muzzleY - (dy || 0));
  if (disc < 0) return 0;
  return CFG.muzzleFwd + vh * ((vy + Math.sqrt(disc)) / g);
}
function chargeFor(w, dist, pitch, dy) {
  if (!Array.isArray(w.v)) return 1;
  let lo = 0, hi = 1;
  for (let i = 0; i < 16; i++) { const m = (lo + hi) / 2; if (rangeFor(w, m, pitch, dy) < dist) lo = m; else hi = m; }
  return (lo + hi) / 2;
}

// Walk the exact trajectory the gun would fire, so the on-screen guide never lies.
const guidePts = [];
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
  const dt = w.flat ? 0.6 / Math.max(1, v) : 1 / 45;
  guidePts.length = 0;
  let t = 0, hitTank = null, landed = false;
  for (let i = 0; i < 420; i++) {
    const px = x, py = y, pz = z;
    // Exact parabola, not Euler: y advances by the closed form so the step size
    // cannot bias the drop. The shell below marches the same way, so the ring
    // lands where the shell lands whatever the frame rate is doing.
    // Same order as the shell below: age first, then the weight that age earns.
    t += dt;
    const gt = g * gravScale(w, t);
    x += vx * dt; y += vy * dt - 0.5 * gt * dt * dt; z += vz * dt; vy -= gt * dt;
    guidePts.push(x, y, z);
    if (y <= groundHeight(x, z)) {
      // Finish on the dirt, not a step past it, so the line ends where the
      // shell ends rather than half a metre into the hillside.
      const d0 = py - groundHeight(px, pz), d1 = y - groundHeight(x, z);
      const f = d0 - d1 > 1e-6 ? c01(d0 / (d0 - d1)) : 1;
      x = px + (x - px) * f; y = py + (y - py) * f; z = pz + (z - pz) * f;
      guidePts[guidePts.length - 3] = x; guidePts[guidePts.length - 2] = y; guidePts[guidePts.length - 1] = z;
      landed = true; break;
    }
    let blocked = false;
    for (const o of obstacles) {
      if (y >= o.top) continue;
      if (o.type === 'box' ? Math.abs(x - o.x) < o.hw && Math.abs(z - o.z) < o.hd : Math.hypot(x - o.x, z - o.z) < o.r) { blocked = true; break; }
    }
    if (blocked) { landed = true; break; }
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
const shellGeo = new THREE.SphereGeometry(0.24, 10, 8);
const shellMat = new THREE.MeshStandardMaterial({ color: 0x1d2024, emissive: 0x3a2200, roughness: 0.4 });
transientClears.push(() => { for (const s of shells) scene.remove(s.mesh); shells.length = 0; });

function spawnShell(p, w, ang, pitch, v, big, scale) {
  const fx = Math.sin(ang), fz = Math.cos(ang);
  const m = new THREE.Mesh(shellGeo, shellMat); m.castShadow = true; scene.add(m);
  m.scale.setScalar((w.shellR || 1) * (big ? 1.8 : 1) * (scale || 1));
  const s = {
    owner: p, team: p.team, mesh: m, age: 0, trailT: 0, travel: 0, w,
    splash: w.splash * (big ? 1.7 : 1), dmg: w.dmg * (big ? 1.4 : 1), knock: w.knock * (big ? 1.3 : 1), big,
    x: p.x + fx * CFG.muzzleFwd, y: p.y + CFG.muzzleY, z: p.z + fz * CFG.muzzleFwd,
    vx: fx * v * Math.cos(pitch), vy: v * Math.sin(pitch), vz: fz * v * Math.cos(pitch),
    g: shellGrav(w),
  };
  m.position.set(s.x, s.y, s.z);
  shells.push(s);
  return s;
}

function fire(p) {
  const w = weaponOf(p);
  const charge = w.charge ? p.charge : 1;
  const ang = p.h + p.tr, pitch = shotPitch(p, ang, w);
  const v = muzzleSpeed(w, charge);
  const big = p.next === 'big';
  const spread = w.spread, n = w.pellets;
  for (let i = 0; i < n; i++) {
    const off = n > 1 ? (i / (n - 1) - 0.5) * 2 * spread + rand(-0.02, 0.02) : 0;
    spawnShell(p, w, ang + off, pitch + (n > 1 ? rand(-0.035, 0.035) : 0), v * (n > 1 ? rand(0.92, 1.05) : 1), big, 1);
  }
  if (p.next === 'triple') { spawnShell(p, w, ang - 0.18, pitch, v, false, 1); spawnShell(p, w, ang + 0.18, pitch, v, false, 1); }
  if (p.next) { p.next = null; syncPads(true); }
  p.charge = 0; p.charging = false;
  p.cool = (p.rapidT > 0 ? 0.18 : w.reload);
  p.shots++;
  const fx = Math.sin(ang), fz = Math.cos(ang), kick = w.key === 'sniper' ? 3.2 : w.key === 'shotgun' ? 2.8 : 2.2;
  p.vx -= fx * kick; p.vz -= fz * kick;
  stopTone(p);
  const mx = p.x + fx * CFG.muzzleFwd, my = p.y + CFG.muzzleY, mz = p.z + fz * CFG.muzzleFwd;
  emit(mx, my, mz, { count: n > 1 ? 10 : 6, color: [0xffd36b, 0xff9a3c], size: 0.35, grow: 1.6, life: 0.18, speed: 4, up: 1, dir: [fx, 0.3, fz], spread: 0.6 });
  emit(mx, my, mz, { count: 4, color: [0xd9dde0], size: 0.4, grow: 2.2, life: 0.7, speed: 1.6, up: 1, opacity: 0.5 });
  sfxFire(w.key);
  netEvent({ e: 'f', x: +mx.toFixed(2), y: +my.toFixed(2), z: +mz.toFixed(2), d: [+fx.toFixed(2), +fz.toFixed(2)], w: w.key, n });
}

function explode(s, x, y, z) {
  const owner = s.owner;
  let hitEnemy = false;
  // Shotgun pellets bleed off with distance, so range still matters.
  let fall = 1;
  if (s.w.falloff) { const [a, b, min] = s.w.falloff; fall = lerp(1, min, c01((s.travel - a) / (b - a))); }
  // A shell counts as hitting a tank out to tankR + a whisker, so the damage has
  // to reach at least that far too - otherwise a shotgun pellet, whose blast is
  // smaller than a tank, could strike the hull and do nothing at all.
  const reach = Math.max(s.splash, CFG.tankR + 0.6);
  for (const t of liveTanks()) {
    if (!t.alive) continue;
    const dx = t.x - x, dz = t.z - z, dy = Math.max(0, y - (t.y + 1));
    const d = Math.hypot(dx, dz, dy);
    if (d > reach) continue;
    const f = Math.max(0, 1 - d / reach);
    const dl = Math.hypot(dx, dz) || 1;
    const friendly = match.teams && t.team === s.team && t !== owner;
    const shielded = t.shieldT > 0 || t.shieldHold;
    t.vx += dx / dl * s.knock * f * (shielded ? 0.35 : 1); t.vz += dz / dl * s.knock * f * (shielded ? 0.35 : 1);
    if (shielded) {
      // A picked-up shield holds for as long as it takes: no clock on it. The
      // first thing that lands breaks it, a direct hit and a blast at the rim
      // alike. Breaking it leaves a moment's grace, so one shotgun volley takes
      // the shield rather than the shield and the tank behind it.
      const breaks = t.shieldHold && phase === 'play' && !friendly;
      if (breaks) {
        t.shieldHold = false;
        t.shieldT = Math.max(t.shieldT, SHIELD_BREAK);
        sendTo(t, { t: 'buzz', ms: 150 });
        sfxTone(0.3, 700, 180, 0.16, 'sawtooth');
      }
      emit(t.x, t.y + 1.4, t.z, { count: breaks ? 22 : 8, color: [0x8eeaff, 0xffffff], size: 0.25, grow: 1.5, life: breaks ? 0.5 : 0.35, speed: breaks ? 9 : 6, up: 2 });
      sfxTone(0.15, 900, 1400, 0.12, 'triangle'); continue;
    }
    if (phase !== 'play' || friendly) continue;     // lobby practice and teammates: knockback only
    // `dmg` is what a direct hit takes off. Anything caught by the blast rather
    // than the shell itself gets a share of that, down to a fifth at the rim.
    const direct = d <= CFG.tankR + 0.6;
    const dmg = clamp(s.dmg * (direct ? 1 : 0.2 + 0.8 * f), 0, 1) * fall;
    t.hp -= dmg;
    if (t !== owner) hitEnemy = true;
    sendTo(t, { t: 'buzz', ms: Math.round(40 + 120 * f) });
    if (t.hp <= 0) killTank(t, owner);
  }
  if (hitEnemy) owner.hits++;
  blastFx(x, y, z, s.big ? 1.6 : (s.w.splash / 4 + 0.45), s.big);
  netEvent({ e: 'x', x: +x.toFixed(2), y: +y.toFixed(2), z: +z.toFixed(2), s: +(s.big ? 1.6 : (s.w.splash / 4 + 0.45)).toFixed(2), b: s.big ? 1 : 0 });
}

function updateShells(dt) {
  for (let i = shells.length - 1; i >= 0; i--) {
    const s = shells[i];
    // March in sub-steps of at most 0.8 m. A fast shell crosses several metres in
    // one frame, and a shell that teleports past a wall is a shell through cover.
    const speed = Math.hypot(s.vx, s.vy, s.vz);
    const steps = Math.max(1, Math.min(12, Math.ceil(speed * dt / 0.8)));
    const sdt = dt / steps;
    let hit = false, spent = false, gone = false;
    for (let k = 0; k < steps && !hit && !spent && !gone; k++) {
      s.age += sdt;
      const px = s.x, pz = s.z;
      const sg = s.g * gravScale(s.w, s.age);
      s.x += s.vx * sdt; s.y += s.vy * sdt - 0.5 * sg * sdt * sdt; s.z += s.vz * sdt;
      s.vy -= sg * sdt;
      s.travel += Math.hypot(s.x - px, s.z - pz);
      s.trailT -= sdt;
      if (s.trailT <= 0) {
        s.trailT = s.w.trail;
        emit(s.x, s.y, s.z, { count: 1, color: [0xe8eaec, 0xcfd3d6], size: 0.16, grow: 2.2, life: 0.45, speed: 0.2, opacity: 0.55, floor: s.y - 0.5 });
      }
      hit = s.y <= groundHeight(s.x, s.z);
      if (!hit) for (const o of obstacles) {
        if (s.y >= o.top) continue;
        if (o.type === 'box' ? Math.abs(s.x - o.x) < o.hw && Math.abs(s.z - o.z) < o.hd : Math.hypot(s.x - o.x, s.z - o.z) < o.r) { hit = true; break; }
      }
      if (!hit) for (const t of liveTanks()) {
        if (!t.alive || (t === s.owner && s.age < 0.12)) continue;
        if (s.y - t.y < 2.1 && s.y - t.y > -0.5 && Math.hypot(s.x - t.x, s.z - t.z) < CFG.tankR + 0.15) { hit = true; break; }
      }
      if (!hit) {
        if (edgeDist(s.x, s.z) > 8) gone = true;          // over the wall and away
        else if (s.age > s.w.life) spent = true;          // out of range
      }
    }
    s.mesh.position.set(s.x, s.y, s.z);
    if (hit) { explode(s, s.x, Math.max(groundHeight(s.x, s.z), s.y), s.z); scene.remove(s.mesh); shells.splice(i, 1); }
    else if (spent) {
      // A cannon or shotgun round has a range and bursts when it gets there, so
      // the end of the line is a real thing that happens rather than a shell
      // quietly carrying on for ever. The sniper has no range to run out of.
      if (s.w.burst) explode(s, s.x, s.y, s.z);
      else emit(s.x, s.y, s.z, { count: 4, color: [0xd9dde0, 0xa9aeb2], size: 0.22, grow: 2.4, life: 0.4, speed: 1.2, opacity: 0.5 });
      scene.remove(s.mesh); shells.splice(i, 1);
    } else if (gone) { scene.remove(s.mesh); shells.splice(i, 1); }
  }
}

// ---------------- Power-ups ----------------
// The only power-up on a cooldown now. Shields and attack pickups come out of
// supply crates instead, so the controller stays down to one button.
function useAbility(p, k) {
  if (k !== 'h' || !AB[k] || !p.alive || (phase !== 'play' && phase !== 'lobby') || p.cd[k] > 0) return false;
  if (p.hp >= 0.999) { sendTo(p, { t: 'buzz', ms: 15 }); return false; }
  p.hp = Math.min(1, p.hp + HEAL_AMOUNT);
  emit(p.x, p.y + 0.6, p.z, { count: 18, color: [0x6dff9a, 0xc8ffd6, 0x3ddc84], size: 0.22, grow: 1.4, life: 0.9, speed: 2.5, up: 4 });
  sfxTone(0.12, 520, 780, 0.18, 'triangle'); setTimeout(() => sfxTone(0.18, 780, 1170, 0.16, 'triangle'), 110);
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

function killTank(t, killer) {
  const ended = t.streak || 0;
  t.alive = false; t.hp = 0; t.charging = false; t.aimRing.visible = false; t.aimDot.visible = false; t.guide.count = 0; t.beam.visible = false;
  stopTone(t);
  t.shieldT = 0; t.shieldHold = false; t.rapidT = 0; t.next = null; t.bubble.visible = false; t.lockOn = null;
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
  t.bodyMat.color.setHex(0x2c2a28);
  feed(self ? null : killer, t, friendly);
  sendTo(t, { t: 'buzz', ms: 500 });
  wreckFx(t.x, t.y, t.z, t.bodyMat.color.getHex());
  netEvent({ e: 'k', i: players.indexOf(t), by: self ? -1 : players.indexOf(killer), ff: friendly ? 1 : 0 });
  dropFlagOf(t, true);
  t.streak = 0; t.multi = 0;
  if (match.respawn) t.respawnT = CFG.respawn;
  syncPads(true);
}

// ---------------- Aim control ----------------
function liveTanks() { return tanksInRound.length ? tanksInRound : players; }
function isEnemy(a, b) { return a !== b && (!match.teams || a.team !== b.team); }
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
function updateTank(p, dt, ctl, enabled) {
  const w = weaponOf(p);
  if (p.cool > 0) { p.cool -= dt; if (p.cool <= 0) { p.cool = 0; if (p.alive) sendTo(p, { t: 'buzz', ms: 12 }); } }
  let move = 0, turn = 0;
  if (enabled && p.alive) {
    for (const k in AB) if (p.cd[k] > 0) { p.cd[k] = Math.max(0, p.cd[k] - dt); if (p.cd[k] === 0) syncPads(true); }
    if (p.shieldT > 0) p.shieldT = Math.max(0, p.shieldT - dt);
    if (p.rapidT > 0) { p.rapidT = Math.max(0, p.rapidT - dt); if (p.rapidT === 0) syncPads(true); }
    if (ctl.use) useAbility(p, ctl.use);

    // Assist lock: press to grab the target under your gun, press again to let go.
    if (ctl.lock && !p.lockPrev) { if (p.lockOn) p.lockOn = null; else acquireLock(p); }
    p.lockPrev = !!ctl.lock;
    if (p.lockOn && (!p.lockOn.alive || !liveTanks().includes(p.lockOn) || Math.hypot(p.lockOn.x - p.x, p.lockOn.z - p.z) > 90)) p.lockOn = null;

    move = ctl.move; turn = ctl.turn;
    const h0 = p.h;
    p.h = wrap(p.h + turn * CFG.turnRate * dt);
    // The turret holds its own heading. Turning the hull swings the body around
    // underneath the gun instead of dragging the gun along with it, so driving
    // never costs you the angle you had lined up.
    p.tr = wrap(p.tr - wrap(p.h - h0));

    let want = p.lockOn ? leadAngle(p, p.lockOn, w) : (ctl.aim != null ? assistAngle(p, ctl.aim) : null);
    if (want != null) {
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
    // Charged guns fill while held and fire when you let go - never on their own.
    if (w.charge > 0) {
      if (ctl.fire && p.cool <= 0) {
        if (!p.charging) { p.charging = true; p.charge = 0; startTone(p); }
        if (p.lockOn && !w.flat) {
          const dy = p.lockOn.y - p.y;
          p.charge = clamp(chargeFor(w, Math.hypot(p.lockOn.x - p.x, p.lockOn.z - p.z), shotPitch(p, p.h + p.tr, w), dy), 0.04, 1);
        } else {
          p.charge = Math.min(1, p.charge + dt / (w.charge * (p.rapidT > 0 ? 0.5 : 1)));
        }
        if (p.tone) p.tone.o.frequency.value = 180 + p.charge * 420;
      } else if (p.charging) {
        p.charging = false; stopTone(p);
        if (p.cool <= 0) fire(p); else { p.charge = 0; sfxTone(0.08, 300, 180, 0.08, 'square'); }
      }
    } else if (ctl.fire && p.cool <= 0) fire(p);
  } else if (p.charging) { p.charging = false; p.charge = 0; stopTone(p); }

  // ---- driving over the height field ----
  const fx = Math.sin(p.h), fz = Math.cos(p.h);
  const k = 1 - Math.exp(-CFG.accelK * dt);
  const slope = slopeAlong(p.x, p.z, p.h) * Math.sign(move || 1);
  const grip = clamp(1 - slope * CFG.climbDrag, 0.35, 1.2);
  const load = p.carrying != null ? CFG.flagDrag : 1;     // a flag on your back is heavy
  p.vx += (fx * move * CFG.maxSpeed * grip * load - p.vx) * k;
  p.vz += (fz * move * CFG.maxSpeed * grip * load - p.vz) * k;
  stepPosition(p, dt);

  if (p.alive) {
    const sp = Math.hypot(p.vx, p.vz);
    p.dustT -= dt;
    if (sp > 2 && p.dustT <= 0) {
      p.dustT = 0.07;
      for (const s of [-1, 1]) emit(p.x - fx * 1.4 + fz * s, p.y + 0.2, p.z - fz * 1.4 - fx * s, { count: 1, color: [0xc9cdc8, 0xb4b8b2], size: 0.3, grow: 2.4, life: 0.8, speed: 0.6, up: 0.6, opacity: 0.6 });
    }
    if (p.hp < 0.4 && phase === 'play') { p.smokeT -= dt; if (p.smokeT <= 0) { p.smokeT = 0.12; emit(p.x, p.y + 1.4, p.z, { count: 1, color: [0x6b6e71, 0x45484b], size: 0.35, grow: 2.5, life: 1.2, speed: 0.4, up: 1.6, opacity: 0.6 }); } }
  } else if (phase === 'play' || phase === 'outro') {
    p.smokeT -= dt; if (p.smokeT <= 0) { p.smokeT = 0.1; emit(p.x, p.y + 1.2, p.z, { count: 1, color: [0x3d3f42, 0x2c2e31, 0xff7a2b], size: 0.5, grow: 3, life: 1.8, speed: 0.5, up: 2.2, opacity: 0.7 }); }
  }
}

// Move, but refuse anything steeper than the tank can climb. Axis by axis, so a
// cliff face is something you slide along instead of sticking to.
function stepPosition(p, dt) {
  const h0 = groundHeight(p.x, p.z);
  const nx = p.x + p.vx * dt, nz = p.z + p.vz * dt;
  const tryMove = (x, z) => {
    const d = Math.hypot(x - p.x, z - p.z);
    if (d < 1e-5) return true;
    return (groundHeight(x, z) - h0) / d <= CFG.maxClimb;
  };
  if (tryMove(nx, nz)) { p.x = nx; p.z = nz; }
  else if (tryMove(nx, p.z)) { p.x = nx; p.vz *= 0.4; }
  else if (tryMove(p.x, nz)) { p.z = nz; p.vx *= 0.4; }
  else { p.vx *= 0.2; p.vz *= 0.2; }
  p.y = groundHeight(p.x, p.z);
}

function collide() {
  const A = ARENA - CFG.tankR, R = CFG.tankR;
  const list = liveTanks();
  for (const p of list) {
    for (const o of obstacles) {
      if (o.top < p.y + 0.35) continue;         // driving over something sunk below us
      let nx, nz, pen;
      if (o.type === 'box') {
        const cx = clamp(p.x, o.x - o.hw, o.x + o.hw), cz = clamp(p.z, o.z - o.hd, o.z + o.hd);
        const dx = p.x - cx, dz = p.z - cz, d = Math.hypot(dx, dz);
        if (d >= R) continue;
        if (d > 0.0001) { nx = dx / d; nz = dz / d; pen = R - d; }
        else {
          const ox = o.hw - Math.abs(p.x - o.x), oz = o.hd - Math.abs(p.z - o.z);
          if (ox < oz) { nx = Math.sign(p.x - o.x) || 1; nz = 0; pen = ox + R; } else { nx = 0; nz = Math.sign(p.z - o.z) || 1; pen = oz + R; }
        }
      } else {
        const dx = p.x - o.x, dz = p.z - o.z, d = Math.hypot(dx, dz), min = o.r + R;
        if (d >= min || d < 0.0001) continue;
        nx = dx / d; nz = dz / d; pen = min - d;
      }
      p.x += nx * pen; p.z += nz * pen;
      const vn = p.vx * nx + p.vz * nz; if (vn < 0) { p.vx -= vn * nx; p.vz -= vn * nz; }
    }
    if (MAP.shape === 'circle') {
      const d = Math.hypot(p.x, p.z);
      if (d > A) { const nx = p.x / d, nz = p.z / d; p.x = nx * A; p.z = nz * A; const vn = p.vx * nx + p.vz * nz; if (vn > 0) { p.vx -= vn * nx; p.vz -= vn * nz; } }
    } else {
      if (p.x < -A) { p.x = -A; p.vx = Math.max(0, p.vx); } if (p.x > A) { p.x = A; p.vx = Math.min(0, p.vx); }
      if (p.z < -A) { p.z = -A; p.vz = Math.max(0, p.vz); } if (p.z > A) { p.z = A; p.vz = Math.min(0, p.vz); }
    }
    p.y = groundHeight(p.x, p.z);
  }
  for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
    const a = list[i], b = list[j];
    const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz), min = R * 2;
    if (d < min && d > 0.0001 && Math.abs(a.y - b.y) < 2) {
      const nx = dx / d, nz = dz / d, push = (min - d) / 2;
      a.x -= nx * push; a.z -= nz * push; b.x += nx * push; b.z += nz * push;
      const rv = (b.vx - a.vx) * nx + (b.vz - a.vz) * nz;
      if (rv < 0) { a.vx += rv * nx * 0.5; a.vz += rv * nz * 0.5; b.vx -= rv * nx * 0.5; b.vz -= rv * nz * 0.5; }
    }
  }
}

// ---------------- Per-frame presentation ----------------
const _q1 = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _nv = new THREE.Vector3();
function poseTank(p) {
  p.group.position.set(p.x, p.y, p.z);
  const n = groundNormal(p.x, p.z);
  _nv.set(n.x, n.y, n.z);
  _q1.setFromUnitVectors(UP3, _nv);
  _q2.setFromAxisAngle(UP3, p.h);
  p.group.quaternion.copy(_q1).multiply(_q2);
  p.turret.rotation.y = p.tr;
  // Point the barrel where the shell actually goes. The hull leans with the
  // ground; a stabilised gun does not, so the trunnion takes that lean back out.
  const w = weaponOf(p), tilt = w.tilt == null ? 0.6 : w.tilt;
  const lean = Math.atan(slopeAlong(p.x, p.z, p.h + p.tr));
  p.gun.rotation.x = clamp(lean * (1 - tilt) - w.pitch, -0.8, 0.8);
}

// What you are about to shoot, drawn honestly. A straight gun gets one solid
// line from the muzzle to the point the shell stops - no dots, no ring, nothing
// to interpret. Artillery keeps the dotted arc and the ring where it will land,
// because a lobbed shell really does come down somewhere you cannot see along.
function updateAimGuide(p, full) {
  if (!p.alive || (phase !== 'play' && phase !== 'lobby')) {
    p.guide.count = 0; p.beam.visible = false; p.aimRing.visible = false; p.aimDot.visible = false; return;
  }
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
  if (w.charge > 0 && !p.charging) {
    p.beam.visible = false; p.aimRing.visible = false; p.aimDot.visible = false;
    facingStub(p);
    return;
  }
  const hit = predictShot(p);

  if (w.flat) {
    // One solid line from the muzzle to the end of the shot - no dots, no ring.
    // It is drawn as a chain of boxes rather than one, so a shell that runs
    // level and then sinks is shown running level and then sinking.
    p.guide.count = 0; p.aimRing.visible = false; p.aimDot.visible = false;
    const ang = p.h + p.tr;
    let px = p.x + Math.sin(ang) * CFG.muzzleFwd, pz = p.z + Math.cos(ang) * CFG.muzzleFwd;
    let py = p.y + CFG.muzzleY;
    p.beamEnd.set(hit.x, hit.y, hit.z);
    p.beam.material.opacity = hit.hitTank ? 0.72 : p.cool > 0 ? 0.22 : 0.45;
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
  const nr = groundNormal(hit.x, hit.z);
  p.aimRing.position.set(hit.x, (hit.hitTank ? hit.y : groundHeight(hit.x, hit.z) + 0.08), hit.z);
  p.aimRing.quaternion.setFromUnitVectors(UP3, _nv.set(nr.x, nr.y, nr.z));
  p.aimRing.rotateX(-Math.PI / 2);
  p.aimRing.scale.setScalar(Math.max(1.1, w.splash * 0.85));
  p.aimRing.material.opacity = hit.hitTank ? 1 : 0.65;
  p.aimDot.position.copy(p.aimRing.position);
  p.aimDot.scale.setScalar(hit.hitTank ? 2.2 : 1);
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
  _m4.compose(_bp.set(ax, ay, az), _bq, _bs.set(0.28, 0.1, len));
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
