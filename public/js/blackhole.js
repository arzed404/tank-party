'use strict';
// The black hole. It is armed like any special shell: wherever the next shot comes
// down, a hole opens. It drags in every tank around it, whoever they belong to,
// bends the path of every shell that passes and swallows the ones that come too
// close. Then it falls in on itself with a bang. The host decides where it opens
// and does the damage; every screen opens its own from the same few numbers.

const HOLE = {
  open: 0.4, life: 3.2, reach: 10,         // seconds to open, seconds until it goes bang, metres it reaches
  rim: 2, core: 8.6, swirl: 0.45,          // how fast it drags a tank at its rim and right by it; how much of that goes round it
  blast: 5.5, most: 0.4, least: 0.12, knock: 17,      // the bang: how far, how much in the middle and at the edge, how hard it throws
  bend: 120, gulp: 1.25,                   // how hard it pulls on a shell, and how close a shell can get and still come out
  up: 1.5,                                 // how high it hangs over the ground
};
const holes = [];                          // open right now, or just gone bang

// ---------------- What it does ----------------
// How strong it is from one moment to the next: it grows to full strength as it opens.
const holePull = h => (h.t >= HOLE.life ? 0 : c01(h.t / HOLE.open));
// The speed at which a tank standing at (x, z) is dragged, as a velocity. A tank
// flat out can outrun it anywhere but close by.
const _drag = { x: 0, z: 0 };
function holeDrag(x, z, y) {
  _drag.x = _drag.z = 0;
  for (const h of holes) {
    const dx = h.x - x, dz = h.z - z, d = Math.hypot(dx, dz), k = holePull(h);
    if (!k || d > HOLE.reach || d < 0.01 || Math.abs(y - h.y) > 6) continue;
    const v = lerp(HOLE.rim, HOLE.core, Math.pow(1 - d / HOLE.reach, 1.25)) * k * Math.min(1, d / 1.3);
    const ux = dx / d, uz = dz / d, round = v * HOLE.swirl * Math.min(1, d / 2.5);
    _drag.x += ux * v - uz * round; _drag.z += uz * v + ux * round;
  }
  return _drag;
}
// Pull on something flying ({x, y, z, vx, vy, vz}) for a moment. True if that was the end of it.
function holeBend(s, dt) {
  for (const h of holes) {
    const dx = h.x - s.x, dy = h.y + HOLE.up - s.y, dz = h.z - s.z, d = Math.hypot(dx, dy, dz), k = holePull(h);
    if (!k || d > HOLE.reach) continue;
    if (d < HOLE.gulp) return true;
    const a = HOLE.bend * k * (1 - d / HOLE.reach) * dt / d;
    s.vx += dx * a; s.vy += dy * a; s.vz += dz * a;
  }
  return false;
}

// The shell that was carrying one has come down.
function tearHole(s, x, z) {
  // A little short of whatever it hit, so it hangs in front of a wall and not in it.
  const v = Math.hypot(s.vx, s.vz) || 1, at = clampSpot(x - s.vx / v * 1.3, z - s.vz / v * 1.3);
  const y = Math.max(0, groundHeight(at.x, at.z));
  openHole({ owner: s.owner, team: s.team, x: at.x, y, z: at.z });
  netEvent({ e: 'h', x: +at.x.toFixed(2), y: +y.toFixed(2), z: +at.z.toFixed(2) });
}
// A shell that got too close is simply gone.
function gulpFx(x, y, z) {
  emit(x, y, z, { count: 7, color: [0xffe2b0, 0xffa531], size: 0.2, grow: 0.2, life: 0.28, speed: 5, floor: y - 2 });
  soundAt(x, z); sfxTone(0.16, 700, 60, 0.12, 'sine'); soundAt();
}
// The end of it. Only the host knows whose it was, and only the host does harm.
function holeBang(h) {
  const struck = [];
  for (const t of liveTanks()) {
    if (!t.alive) continue;
    const d = Math.hypot(t.x - h.x, t.z - h.z);
    if (d > HOLE.blast || Math.abs(t.y - h.y) > 3.5 || (d > 2.5 && lineBlocked(h.x, h.y + HOLE.up, h.z, t.x, t.y + 1.2, t.z))) continue;
    const dmg = lerp(HOLE.most, HOLE.least, d / HOLE.blast);
    const got = hurt(t, h.owner, h.team, dmg, { x: h.x, z: h.z, by: HOLE.knock * (1 - 0.6 * d / HOLE.blast) }, 90 + 160 * dmg);
    if (got) struck.push([players.indexOf(t), Math.round(dmg * 100), got === 'down' ? 1 : 0]);
  }
  const moved = !!rule().blast && rule().blast({ x: h.x, y: h.y, z: h.z, by: 22, reach: HOLE.blast + 1, owner: h.owner });
  if (struck.length || moved) tellHits(h.owner, struck);
}

// ---------------- What it looks like ----------------
const holeArt = (() => {
  const paint = (size, draw) => {
    const t = artMap(size, size, g => { g.translate(size / 2, size / 2); draw(g, size / 2); });
    t.center.set(0.5, 0.5);
    return t;
  };
  const stops = (f, list) => { for (const [at, col] of list) f.addColorStop(at, col); return f; };
  // The halo of bent light: a hard bright edge around the dark, fading outwards.
  const halo = paint(256, (g, r) => {
    g.fillStyle = stops(g.createRadialGradient(0, 0, 0, 0, 0, r), [[0, 'rgba(0,0,0,0)'], [0.385, 'rgba(0,0,0,0)'], [0.41, 'rgba(255,246,224,1)'], [0.45, 'rgba(255,205,120,.9)'], [0.55, 'rgba(255,140,40,.42)'], [0.75, 'rgba(255,90,20,.12)'], [1, 'rgba(255,70,10,0)']]);
    g.fillRect(-r, -r, r * 2, r * 2);
  });
  // The darkness it sits in, so that it reads against a bright desert as well.
  const gloom = paint(128, (g, r) => {
    g.fillStyle = stops(g.createRadialGradient(0, 0, 0, 0, 0, r), [[0, 'rgba(8,4,12,.95)'], [0.3, 'rgba(8,4,12,.72)'], [0.65, 'rgba(8,4,12,.28)'], [1, 'rgba(8,4,12,0)']]);
    g.fillRect(-r, -r, r * 2, r * 2);
  });
  // Streaks bent into arcs, hotter towards the middle: what is on its way in.
  const disc = paint(512, (g, r) => {
    g.globalCompositeOperation = 'lighter'; g.lineCap = 'round';
    for (let i = 0; i < 520; i++) {
      const q = Math.pow(Math.random(), 1.5), at = r * (0.31 + 0.66 * q), a = Math.random() * TAU, len = rand(0.25, 1.5) * (1 - q * 0.45);
      const heat = 1 - q, fade = (1 - q) * 0.5 + 0.06;
      g.strokeStyle = `rgba(255,${Math.round(120 + 120 * heat)},${Math.round(30 + 170 * heat * heat)},${(fade * rand(0.35, 1)).toFixed(3)})`;
      g.lineWidth = rand(0.6, 3.4);
      g.beginPath();
      for (let k = 0; k <= 10; k++) { const t = k / 10, b = a + t * len, d = at * (1 - 0.1 * t); g[k ? 'lineTo' : 'moveTo'](Math.cos(b) * d, Math.sin(b) * d); }
      g.stroke();
    }
  });
  // And on the ground: arms winding in from the rim, and the rim itself, which is
  // how you can tell whether it has got you.
  const swirl = paint(512, (g, r) => {
    g.fillStyle = stops(g.createRadialGradient(0, 0, 0, 0, 0, r), [[0, 'rgba(6,3,10,.92)'], [0.22, 'rgba(6,3,10,.74)'], [0.6, 'rgba(10,5,14,.34)'], [0.97, 'rgba(10,5,14,.1)'], [1, 'rgba(10,5,14,0)']]);
    g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fill();
    g.lineCap = 'round';
    for (let arm = 0; arm < 7; arm++) for (let j = 0; j < 5; j++) {
      const a0 = arm / 7 * TAU + j * 0.075;
      for (let k = 0; k < 46; k++) {
        const t = k / 46, d = r * (0.97 - 0.86 * t), a = a0 + t * t * 3.6 + t * 1.2, d2 = r * (0.97 - 0.86 * (t + 1 / 46)), a2 = a0 + (t + 1 / 46) ** 2 * 3.6 + (t + 1 / 46) * 1.2;
        g.strokeStyle = `rgba(255,${Math.round(130 + 105 * t)},${Math.round(40 + 130 * t)},${(Math.sin(Math.PI * Math.min(1, t * 1.15)) * (0.62 - j * 0.11)).toFixed(3)})`;
        g.lineWidth = (5.5 - j) * (1 - t * 0.6);
        g.beginPath(); g.moveTo(Math.cos(a) * d, Math.sin(a) * d); g.lineTo(Math.cos(a2) * d2, Math.sin(a2) * d2); g.stroke();
      }
    }
    g.strokeStyle = 'rgba(255,176,84,.85)'; g.lineWidth = 4; g.beginPath(); g.arc(0, 0, r - 4, 0, TAU); g.stroke();
  });
  const glow = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false };
  const flat = new THREE.PlaneGeometry(2, 2); flat.rotateX(-Math.PI / 2);
  // The shock front: sharp on the outside, trailing off to nothing behind it.
  const ring = new THREE.RingGeometry(0.62, 1, 64, 4), at = ring.getAttribute('position'), tint = [];
  for (let i = 0; i < at.count; i++) { const v = Math.pow((Math.hypot(at.getX(i), at.getY(i)) - 0.62) / 0.38, 3); tint.push(v, v, v); }
  ring.setAttribute('color', new THREE.Float32BufferAttribute(tint, 3));
  return { halo, gloom, disc, swirl, glow, flat, ball: new THREE.SphereGeometry(1, 28, 20), black: new THREE.MeshBasicMaterial({ color: 0x000000, fog: false }), ring };
})();

// `owner` is only known on the host.
function openHole({ owner = null, team = null, x, y, z }) {
  const A = holeArt, h = { owner, team, x, y, z, t: 0, puff: 0, gone: false };
  const sprite = (map, size, more) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false, fog: false, ...more })); s.scale.setScalar(size); s.userData.size = size; return s; };
  h.grp = new THREE.Group(); h.grp.position.set(x, y + HOLE.up, z);
  h.gloom = sprite(A.gloom, 7.4); h.gloom.renderOrder = 4;
  h.halo = sprite(A.halo, 5.6, { blending: THREE.AdditiveBlending }); h.halo.renderOrder = 6;
  h.ball = new THREE.Mesh(A.ball, A.black); h.ball.scale.setScalar(1.12); h.ball.renderOrder = 5;
  h.discs = [[3.5, 0.95, 0.2], [4.6, 0.6, 0.27]].map(([size, op, tip], i) => {
    const m = new THREE.Mesh(A.flat, new THREE.MeshBasicMaterial({ map: A.disc, opacity: op, ...A.glow }));
    m.scale.setScalar(size); m.userData = { size, op }; m.renderOrder = 7;
    const lean = new THREE.Group(); lean.rotation.set(tip, i * 2.1, i ? -0.12 : 0.1); lean.add(m); h.grp.add(lean);
    return m;
  });
  h.grp.add(h.gloom, h.halo, h.ball);
  // Laid over the ground, up ramps and over ledges alike.
  const g = drapedRing(x, z, 0.02, HOLE.reach, 64, 10, 0.09), at = g.getAttribute('position'), uv = [];
  for (let i = 0; i < at.count; i++) uv.push(0.5 + at.getX(i) / HOLE.reach / 2, 0.5 + at.getZ(i) / HOLE.reach / 2);
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  h.floor = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: A.swirl, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3 }));
  h.floor.position.set(x, 0, z); h.floor.renderOrder = 1;
  h.wave = new THREE.Mesh(A.ring, new THREE.MeshBasicMaterial({ color: 0xffc98a, vertexColors: true, opacity: 0, ...A.glow }));
  h.wave.rotation.x = -Math.PI / 2; h.wave.position.set(x, y + 0.4, z); h.wave.visible = false;
  scene.add(h.grp, h.floor, h.wave);
  holes.push(h);
  emit(x, y + HOLE.up, z, { count: 16, color: [0xffe2b0, 0xff9a3c, 0xffffff], size: 0.3, grow: 0.4, life: 0.4, speed: 9 });
  soundAt(x, z); sfxHole(HOLE.life); soundAt();
  shake(0.25, x, z);
  return h;
}
function dropHole(h) {
  scene.remove(h.grp, h.floor, h.wave);
  h.floor.geometry.dispose();
  for (const m of [h.gloom, h.halo, h.floor, h.wave, ...h.discs]) m.material.dispose();
}
transientClears.push(() => { for (const h of holes) dropHole(h); holes.length = 0; });

function updateHoles(dt) {
  if (!holes.length) return;
  holeArt.swirl.rotation += dt * 2.6;
  for (let i = holes.length - 1; i >= 0; i--) {
    const h = holes[i];
    h.t += dt;
    const left = HOLE.life - h.t;
    if (left <= 0) {
      if (!h.gone) {
        h.gone = true;
        h.grp.visible = h.floor.visible = false; h.wave.visible = true;
        if (h.owner) holeBang(h);
        holeFx(h.x, h.y, h.z);
      }
      const a = -left / 0.55;
      if (a >= 1) { dropHole(h); holes.splice(i, 1); continue; }
      h.wave.scale.setScalar(1 + Math.sqrt(a) * (HOLE.blast + 1.5)); h.wave.material.opacity = 0.85 * (1 - a) * (1 - a);
      continue;
    }
    // Opens with a snap, breathes, and shrinks to a point right before the bang.
    const u = c01(h.t / HOLE.open), born = u < 1 ? 1 - Math.pow(1 - u, 3) * Math.cos(u * 5) : 1, end = c01(left / 0.32);
    const size = born * (1 + Math.sin(h.t * 9) * 0.025) * (0.05 + 0.95 * end * end), rush = 1 + (1 - c01(left / 1.4)) * 1.8;
    h.grp.scale.setScalar(Math.max(0.01, size));
    h.grp.position.y = h.y + HOLE.up + Math.sin(h.t * 2.3) * 0.12;
    h.discs[0].rotation.y -= dt * 5.2 * rush; h.discs[1].rotation.y -= dt * 3.1 * rush;
    h.halo.material.rotation -= dt * 0.8;
    h.halo.material.opacity = 0.86 + Math.sin(h.t * 23) * 0.09;
    for (const s of [h.gloom, h.halo]) s.scale.setScalar(s.userData.size * Math.max(0.01, size));
    h.floor.material.opacity = u * (0.3 + 0.7 * end);
    // Grit off the ground, going in on a curve.
    h.puff -= dt;
    while (h.puff <= 0) {
      h.puff += PHONE ? 0.03 : 0.018;
      const a = Math.random() * TAU, d = rand(3.5, HOLE.reach * 0.95), px = h.x + Math.sin(a) * d, pz = h.z + Math.cos(a) * d, gy = Math.max(0, groundHeight(px, pz));
      const dx = h.x - px, dy = h.y + HOLE.up - gy, dz = h.z - pz;
      emit(px, gy + rand(0.1, 1), pz, { count: 1, color: [0xffb45c, 0xffe2b0, 0x6b5b4a, 0xff8a2a], size: rand(0.1, 0.24), grow: 0.25, life: rand(0.5, 0.75), speed: d * 2.6, dir: [dx / d - dz / d * 0.55, dy / d, dz / d + dx / d * 0.55], spread: 0.08, floor: gy });
    }
    flash(h.x, h.y + 2.4, h.z, 1.5 * u);
    if (ear || Math.random() < 0.5) shake(0.022 * rush, h.x, h.z);
  }
}
function holeFx(x, y, z) {
  emit(x, y + HOLE.up, z, { count: 34, color: [0xffffff, 0xffd08a, 0xff8a2a, 0x8a5cff], size: 0.42, grow: 0.5, life: 0.75, speed: 19, up: 2 });
  emit(x, y + 0.5, z, { count: 14, color: [0x3a3632, 0x6b6157, 0xffb347], size: 0.2, grow: 0.9, life: 1, speed: 12, up: 9, gravity: 24 });
  emit(x, y + 0.8, z, { count: 12, color: [0x4a4440, 0x6b6560], size: 0.8 * SMOKE.size, grow: 3.2 * SMOKE.grow, life: 1.5, speed: 3, up: 3, opacity: 0.7 * SMOKE.op });
  scorch(x, z, 2.2);
  flash(x, y + 2, z, 3.4);
  shake(0.7, x, z);
  soundAt(x, z); sfxBoom(1.5); sfxTone(0.5, 60, 24, 0.5, 'square'); soundAt();
}
// A drone that climbs and swells for as long as it is open, over rushing air.
function sfxHole(secs) {
  const out = actx && !muted && speaker(); if (!out) return;
  const t = actx.currentTime, end = t + secs;
  const swell = (peak, at) => { const g = actx.createGain(); g.gain.setValueAtTime(0.001, t); g.gain.exponentialRampToValueAtTime(peak * 0.5, t + 0.25); g.gain.exponentialRampToValueAtTime(peak, at); g.gain.exponentialRampToValueAtTime(0.001, end); g.connect(out); return g; };
  for (const [f0, f1, gain, type] of [[34, 92, 0.5, 'sine'], [51, 139, 0.16, 'sawtooth'], [68.7, 187, 0.12, 'triangle']]) {
    const o = actx.createOscillator(); o.type = type;
    o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, end - 0.05);
    o.connect(swell(gain, end - 0.12)); o.start(t); o.stop(end);
  }
  const src = actx.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
  const bp = actx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 2.2;
  bp.frequency.setValueAtTime(220, t); bp.frequency.exponentialRampToValueAtTime(2400, end - 0.05);
  src.connect(bp); bp.connect(swell(0.3, end - 0.12)); src.start(t); src.stop(end);
}
