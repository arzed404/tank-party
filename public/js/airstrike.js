'use strict';
// The air strike. Whoever picks it up gets a ring on the ground to drive around
// with their right stick; CALL sends two jets over it, one behind the other,
// each dropping one heavy shell. The host decides where and when the shells
// land, and every screen flies its own jets from the same few numbers.

const JET_SPEED = 92, JET_HEIGHT = 14;           // metres a second, and how far above the target
const STRIKE_FIRST = 1.5, STRIKE_GAP = 0.45;     // from CALL to the first impact, and on to the second
const STRIKE_FALL = 0.65, STRIKE_LEAD = 16;      // how long a shell falls, and how far short it is let go
const STRIKE_SPREAD = 1.8;                       // the two land this far either side of the mark
const AIM_SPEED = 34;                            // the target ring at full stick, metres a second

// ---------------- The target you place ----------------
function clampSpot(x, z) {
  const lim = ARENA - CFG.tankR;
  if (MAP.shape === 'circle') { const d = Math.hypot(x, z); if (d > lim) { x *= lim / d; z *= lim / d; } return { x, z }; }
  return { x: clamp(x, -lim, lim), z: clamp(z, -lim, lim) };
}
// Picking one up puts the ring in the middle of the map. A second one in hand
// changes nothing: you still have one ring, where you left it.
function armStrike(p) { if (!p.strikeAim) p.strikeAim = { x: 0, z: 0, mouse: null, follow: false }; }
function moveStrikeAim(p, x, z) {
  const s = clampSpot(x, z);
  p.strikeAim.x = s.x; p.strikeAim.z = s.z;
}

function flatMat(color, opacity, depthTest) {
  return new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, depthTest, side: THREE.DoubleSide });
}
function lay(group, geo, mat) {
  const m = new THREE.Mesh(geo, mat); m.rotation.x = -Math.PI / 2; m.renderOrder = 4; group.add(m); return m;
}
function makeAimMark(color) {
  const g = new THREE.Group();
  const ring = flatMat(0xc77dff, 0.95, false), fill = flatMat(0xc77dff, 0.14, false), own = flatMat(color, 0.95, false);
  lay(g, new THREE.CircleGeometry(STRIKE_RADIUS, 56), fill);
  lay(g, new THREE.RingGeometry(STRIKE_RADIUS - 0.35, STRIKE_RADIUS, 56), ring);
  lay(g, new THREE.RingGeometry(0.75, 1.1, 32), own);          // your colour in the middle: whose ring it is
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2;
    const bar = lay(g, new THREE.PlaneGeometry(0.32, 2), ring);
    bar.rotation.z = a;
    bar.position.set(Math.sin(a) * (STRIKE_RADIUS - 0.6), 0, Math.cos(a) * (STRIKE_RADIUS - 0.6));
  }
  g.userData = { ring, own };
  return g;
}
// The ring follows its owner's strike while they hold one; `show` is whether
// this is the screen they are looking at.
function drawStrikeAim(p, show) {
  const a = p.strikeAim;
  if (!a || !show || !p.alive) { if (p.strikeMark) p.strikeMark.visible = false; return; }
  if (!p.strikeMark) { p.strikeMark = makeAimMark(p.color); scene.add(p.strikeMark); }
  const m = p.strikeMark;
  m.visible = true;
  m.position.set(a.x, Math.max(0, groundHeight(a.x, a.z)) + 0.16, a.z);
  m.rotation.y = performance.now() / 900;
  m.userData.own.color.set(p.color);
}

// ---------------- Calling it in ----------------
function callAirStrike(p) {
  if (!p.strikeAim || !p.alive || (phase !== 'play' && phase !== 'lobby')) return false;
  const { x, z } = clampSpot(p.strikeAim.x, p.strikeAim.z);
  p.strikeAim = null;
  // The jets cross the screen, coming from whichever side the caller is on.
  const side = p.x <= x ? 1 : -1, tilt = rand(-0.3, 0.3);
  const dx = +(Math.cos(tilt) * side).toFixed(3), dz = +(Math.sin(tilt) * side).toFixed(3);
  launchStrike({ owner: p, team: p.team, x, z, dx, dz, color: p.color });
  netEvent({ e: 's', x: +x.toFixed(2), z: +z.toFixed(2), dx, dz, c: p.color });
  feedText(`${p.name} called an air strike`, '#c77dff');
  sendTo(p, { t: 'buzz', ms: [80, 50, 80] });
  syncPads(true);
  return true;
}

// ---------------- Jets ----------------
const strikes = [];                                // inbound: bots keep clear, the camera keeps them in frame
const jetSkin = new THREE.MeshStandardMaterial({ color: 0xaab6c2, roughness: 0.42, metalness: 0.35, flatShading: true, side: THREE.DoubleSide });
const jetDark = new THREE.MeshStandardMaterial({ color: 0x47525e, roughness: 0.6, metalness: 0.3, flatShading: true, side: THREE.DoubleSide });
const jetGlass = new THREE.MeshStandardMaterial({ color: 0x102a44, roughness: 0.12, metalness: 0.75 });
const flameOuter = new THREE.MeshBasicMaterial({ color: 0xff7a1f, transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending });
const flameInner = new THREE.MeshBasicMaterial({ color: 0xbfe3ff, transparent: true, opacity: 0.95, depthWrite: false, blending: THREE.AdditiveBlending });
const trailMat = (() => {                          // vapour off the wingtips, fading out behind
  const c = document.createElement('canvas'); c.width = 8; c.height = 64;
  const g = c.getContext('2d'), fade = g.createLinearGradient(0, 0, 0, 64);
  fade.addColorStop(0, 'rgba(255,255,255,0)'); fade.addColorStop(0.6, 'rgba(255,255,255,.28)'); fade.addColorStop(1, 'rgba(255,255,255,.75)');
  g.fillStyle = fade; g.fillRect(1, 0, 6, 64);
  return new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, side: THREE.DoubleSide });
})();
const liveryMats = new Map();
function livery(color) {
  let m = liveryMats.get(color);
  if (!m) liveryMats.set(color, m = new THREE.MeshStandardMaterial({ color, roughness: 0.5, metalness: 0.2, flatShading: true, side: THREE.DoubleSide, emissive: color, emissiveIntensity: 0.18 }));
  return m;
}
// A flat shape given as [x, z] points, with a little thickness: wings and fins.
function plate(points, thick) {
  const geo = new THREE.ExtrudeGeometry(new THREE.Shape(points.map(([x, z]) => new THREE.Vector2(x, z))), { depth: thick, bevelEnabled: false });
  geo.rotateX(Math.PI / 2);
  geo.translate(0, thick / 2, 0);
  return geo;
}
const mirror = pts => pts.map(([x, z]) => [-x, z]);
const jetGeo = (() => {
  const wing = [[0.45, 1.3], [3.7, -1.2], [3.7, -1.95], [0.45, -1.65]];
  const tail = [[0.4, -1.8], [1.95, -3.0], [1.95, -3.4], [0.4, -3.15]];
  const stripe = [[1.55, 0.02], [2.15, -0.45], [2.15, -1.75], [1.55, -1.72]];
  const fin = [[0, -1.5], [1.65, -2.85], [1.65, -3.4], [0, -3.05]];
  const finTip = [[1.15, -2.45], [1.66, -2.86], [1.66, -3.4], [1.15, -3.31]];
  return {
    body: new THREE.CylinderGeometry(0.5, 0.64, 4.9, 8),
    nose: new THREE.ConeGeometry(0.5, 2.1, 8),
    canopy: new THREE.SphereGeometry(0.38, 10, 8),
    intake: new THREE.BoxGeometry(0.36, 0.48, 1.7),
    nozzle: new THREE.CylinderGeometry(0.44, 0.36, 0.55, 8),
    pod: new THREE.CylinderGeometry(0.11, 0.11, 1.3, 6),
    flame: new THREE.ConeGeometry(0.34, 2.6, 8),
    core: new THREE.ConeGeometry(0.19, 1.3, 8),
    trail: new THREE.PlaneGeometry(0.3, 15),
    wingR: plate(wing, 0.12), wingL: plate(mirror(wing), 0.12),
    tailR: plate(tail, 0.1), tailL: plate(mirror(tail), 0.1),
    stripeR: plate(stripe, 0.16), stripeL: plate(mirror(stripe), 0.16),
    fin: plate(fin, 0.1), finTip: plate(finTip, 0.14),
  };
})();
function makeJet(color) {
  const g = new THREE.Group(), paint = livery(color);
  const add = (geo, mat, x = 0, y = 0, z = 0, shadow = true) => {
    const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = shadow; g.add(m); return m;
  };
  add(jetGeo.body, jetSkin).rotation.x = Math.PI / 2;
  add(jetGeo.nose, jetDark, 0, 0, 3.45).rotation.x = Math.PI / 2;
  add(jetGeo.canopy, jetGlass, 0, 0.43, 1.45).scale.set(1, 0.8, 2.4);
  for (const s of [-1, 1]) {
    add(jetGeo.intake, jetDark, s * 0.66, -0.06, 0.55);
    add(jetGeo.pod, paint, s * 3.75, -0.02, -1.45).rotation.x = Math.PI / 2;
    const fin = add(jetGeo.fin, jetSkin, s * 0.5, 0.3, 0);
    const tip = add(jetGeo.finTip, paint, s * 0.5, 0.3, 0);
    fin.rotation.z = tip.rotation.z = Math.PI / 2 - s * 0.34;        // canted outwards
    const t = add(jetGeo.trail, trailMat, s * 3.75, 0, -9.6, false);
    t.rotation.x = -Math.PI / 2;
  }
  add(jetGeo.wingR, jetSkin); add(jetGeo.wingL, jetSkin);
  add(jetGeo.tailR, jetSkin); add(jetGeo.tailL, jetSkin);
  add(jetGeo.stripeR, paint); add(jetGeo.stripeL, paint);
  add(jetGeo.nozzle, jetDark, 0, 0, -2.7).rotation.x = Math.PI / 2;
  const flame = add(jetGeo.flame, flameOuter, 0, 0, -4.25, false), core = add(jetGeo.core, flameInner, 0, 0, -3.6, false);
  flame.rotation.x = core.rotation.x = -Math.PI / 2;
  g.scale.setScalar(1.15);
  g.userData = { flame, core };
  return g;
}

// The heavy shell: fat, finned, with a hot band so it reads against the ground.
const bombSteel = new THREE.MeshStandardMaterial({ color: 0x2c3138, roughness: 0.4, metalness: 0.6, flatShading: true });
const bombBand = new THREE.MeshBasicMaterial({ color: 0xffa23a });
const bombGeo = {
  body: new THREE.CylinderGeometry(0.36, 0.36, 1.25, 10),
  nose: new THREE.ConeGeometry(0.36, 0.6, 10),
  tail: new THREE.CylinderGeometry(0.36, 0.17, 0.45, 10),
  band: new THREE.CylinderGeometry(0.385, 0.385, 0.16, 10),
  fin: new THREE.BoxGeometry(0.06, 0.5, 0.45),
};
function makeBomb() {
  const g = new THREE.Group();
  const add = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; g.add(m); return m; };
  add(bombGeo.body, bombSteel, 0, 0, 0).rotation.x = Math.PI / 2;
  add(bombGeo.nose, bombSteel, 0, 0, 0.92).rotation.x = Math.PI / 2;
  add(bombGeo.tail, bombSteel, 0, 0, -0.85).rotation.x = Math.PI / 2;
  add(bombGeo.band, bombBand, 0, 0, 0.36).rotation.x = Math.PI / 2;
  for (let i = 0; i < 4; i++) {
    const f = add(bombGeo.fin, bombSteel, 0, 0, -1.05);
    f.rotation.z = i * Math.PI / 2; f.translateY(0.34);
  }
  g.scale.setScalar(1.35);
  g.visible = false;
  return g;
}

function makeInboundMark(x, z) {
  const g = new THREE.Group();
  const ring = flatMat(0xff3b6b, 0.85, true), fill = flatMat(0xff3b6b, 0.14, true);
  lay(g, new THREE.CircleGeometry(STRIKE_RADIUS, 56), fill);
  lay(g, new THREE.RingGeometry(STRIKE_RADIUS - 0.25, STRIKE_RADIUS + 0.15, 56), ring);
  const inner = lay(g, new THREE.RingGeometry(0.86, 1, 56), ring);        // closes in as the jets do
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2;
    const bar = lay(g, new THREE.PlaneGeometry(0.32, 1.8), ring);
    bar.rotation.z = a;
    bar.position.set(Math.sin(a) * (STRIKE_RADIUS + 0.3), 0, Math.cos(a) * (STRIKE_RADIUS + 0.3));
  }
  g.position.set(x, Math.max(0, groundHeight(x, z)) + 0.13, z);
  g.userData = { ring, inner };
  return g;
}

// The highest solid thing under a point: where a falling shell stops.
function surfaceAt(x, z) {
  let y = Math.max(0, groundHeight(x, z));
  for (const o of obstacles) if (o.top > y && insideObstacle(o, x, z)) y = o.top;
  return y;
}

// `owner` is only known on the host, which is the only screen that does damage.
function launchStrike({ owner = null, team = null, x, z, dx, dz, color }) {
  const high = surfaceAt(x, z) + JET_HEIGHT;
  const k = { owner, team, x, z, dx, dz, t: 0, until: STRIKE_FIRST + STRIKE_GAP, jets: [], mark: makeInboundMark(x, z) };
  scene.add(k.mark);
  for (let i = 0; i < 2; i++) {
    const s = i ? 1 : -1;                          // the leader drops short of the mark, the wingman past it
    const tx = x + dx * STRIKE_SPREAD * s - dz * 0.5 * s, tz = z + dz * STRIKE_SPREAD * s + dx * 0.5 * s;
    const impact = STRIKE_FIRST + i * STRIKE_GAP;
    const jet = makeJet(color), bomb = makeBomb();
    jet.rotation.y = Math.atan2(dx, dz);
    jet.visible = false;
    scene.add(jet); scene.add(bomb);
    k.jets.push({
      jet, bomb, tx, tz, ty: surfaceAt(tx, tz), impact, release: impact - STRIKE_FALL,
      off: i * 5.5, alt: high + i * 1.8, done: false, dropped: false, puff: 0,
    });
  }
  strikes.push(k);
  sfxTone(0.45, 1250, 620, 0.1, 'sawtooth');
  sfxJet(0.35); sfxJet(0.8);
}

// Where a jet is: `along` metres past its target on the flight line, `off` to the side of it.
function flightPoint(k, j, along, out) {
  return out.set(j.tx + k.dx * along - k.dz * j.off, j.alt, j.tz + k.dz * along + k.dx * j.off);
}
const _jp = new THREE.Vector3(), _bn = new THREE.Vector3();
function bombPoint(k, j, s, out) {
  flightPoint(k, j, -STRIKE_LEAD, out);
  return out.set(lerp(out.x, j.tx, s), lerp(j.alt - 0.8, j.ty, s * s), lerp(out.z, j.tz, s));
}

function updateStrikes(dt) {
  for (let i = strikes.length - 1; i >= 0; i--) {
    const k = strikes[i];
    k.t += dt;
    if (k.mark) {
      const m = k.mark.userData;
      m.ring.opacity = 0.5 + Math.abs(Math.sin(k.t * 11)) * 0.45;
      m.inner.scale.setScalar(Math.max(0.6, STRIKE_RADIUS * (1 - k.t / STRIKE_FIRST)));
      k.mark.rotation.y += dt * 1.4;
      if (k.t > k.until) { scene.remove(k.mark); k.mark = null; }
    }
    for (const j of k.jets) {
      if (j.jet) {
        const along = (k.t - j.release) * JET_SPEED - STRIKE_LEAD;
        flightPoint(k, j, along, j.jet.position);
        j.jet.visible = along > -110;
        const flick = 0.85 + Math.random() * 0.35;
        j.jet.userData.flame.scale.set(1, flick, 1); j.jet.userData.core.scale.set(1, 1.2 - flick * 0.25, 1);
        if (along > 150) { scene.remove(j.jet); j.jet = null; }
      }
      if (j.done || k.t < j.release) continue;
      if (!j.dropped) { j.dropped = true; j.bomb.visible = true; sfxTone(0.6, 1900, 420, 0.07, 'sine'); }
      const s = clamp((k.t - j.release) / STRIKE_FALL, 0, 1);
      bombPoint(k, j, s, j.bomb.position);
      j.bomb.lookAt(bombPoint(k, j, s + 0.04, _bn));
      j.puff -= dt;
      if (j.puff <= 0) {
        j.puff = 0.025;
        emit(j.bomb.position.x, j.bomb.position.y, j.bomb.position.z, { count: 1, color: [0xe8eaec, 0xaeb4b9, 0xffb347], size: 0.34, grow: 2.3, life: 0.5, speed: 0.3, opacity: 0.6, floor: j.bomb.position.y - 1 });
      }
      if (k.t < j.impact) continue;
      j.done = true;
      scene.remove(j.bomb);
      if (k.owner) strikeHit(k, j);
      else blastFx(j.tx, j.ty, j.tz, STRIKE.splash / 4 + 0.45);
      heavyImpact(j.tx, j.ty, j.tz);
    }
    if (k.t > k.until + 1 && !k.jets.some(j => j.jet)) strikes.splice(i, 1);
  }
  updateWaves(dt);
}

function strikeHit(k, j) {
  explode({
    owner: k.owner, team: k.team, w: STRIKE, splash: STRIKE.splash, dmg: STRIKE.dmg, knock: STRIKE.knock,
    big: false, travel: 0, px: j.tx, py: j.ty, pz: j.tz,
  }, j.tx, j.ty, j.tz);
}

// ---------------- The big bang ----------------
// On top of the ordinary blast: a shockwave racing over the ground, a fireball,
// a column of smoke and a proper kick of the screen.
const waveGeo = new THREE.RingGeometry(0.72, 1, 48), ballGeo = new THREE.IcosahedronGeometry(1, 2);
const waves = [];
function heavyImpact(x, y, z) {
  const glow = (geo, color) => new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
  const ring = glow(waveGeo, 0xffd9a0); ring.rotation.x = -Math.PI / 2; ring.position.set(x, y + 0.35, z);
  const ball = glow(ballGeo, 0xff8a2a); ball.position.set(x, y + 1.2, z);
  scene.add(ring); scene.add(ball);
  waves.push({ ring, ball, t: 0 });
  emit(x, y + 0.8, z, { count: 22, color: [0x4a4440, 0x6b6560, 0x2f2b29], size: 0.9, grow: 3.4, life: 2.2, speed: 2.2, up: 7, opacity: 0.8 });
  emit(x, y + 0.4, z, { count: 16, color: [0x6b5b45, 0x3a3632, 0xffb347], size: 0.24, grow: 0.9, life: 1.1, speed: 13, up: 11, gravity: 24 });
  flash(x, y + 3, z, 9);
  shake(0.75);
}
function updateWaves(dt) {
  for (let i = waves.length - 1; i >= 0; i--) {
    const w = waves[i];
    w.t += dt;
    const a = w.t / 0.55, b = w.t / 0.32;
    w.ring.scale.setScalar(1 + Math.sqrt(Math.min(1, a)) * (STRIKE.splash + 2.5));
    w.ring.material.opacity = 0.85 * Math.max(0, 1 - a);
    w.ball.scale.setScalar(0.8 + Math.sqrt(Math.min(1, b)) * 3);
    w.ball.material.opacity = 0.8 * Math.max(0, 1 - b);
    if (a >= 1) { dropWave(w); waves.splice(i, 1); }
  }
}
function dropWave(w) { scene.remove(w.ring); scene.remove(w.ball); w.ring.material.dispose(); w.ball.material.dispose(); }

transientClears.push(() => {
  for (const k of strikes) {
    if (k.mark) scene.remove(k.mark);
    for (const j of k.jets) { if (j.jet) scene.remove(j.jet); scene.remove(j.bomb); }
  }
  strikes.length = 0;
  for (const w of waves) dropWave(w);
  waves.length = 0;
});
