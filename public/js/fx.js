'use strict';
// Particles, scorch marks, screen shake and the synthesized sound effects.

const transientClears = [];
function clearTransient() { for (const f of transientClears) f(); }

const pGeo = new THREE.IcosahedronGeometry(1, 0);
const pool = [];
for (let i = 0; i < 420; i++) {
  const m = new THREE.Mesh(pGeo, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false }));
  m.visible = false; scene.add(m);
  pool.push({ m, life: 0, max: 1, vx: 0, vy: 0, vz: 0, s0: 1, s1: 1, g: 0, op: 1 });
}
let poolIdx = 0;
function emit(x, y, z, o) {
  const cols = o.color, n = o.count || 1;
  for (let i = 0; i < n; i++) {
    const p = pool[poolIdx = (poolIdx + 1) % pool.length];
    let dx = rand(-1, 1), dy = rand(0, 1), dz = rand(-1, 1);
    if (o.dir) { dx = o.dir[0] + dx * o.spread; dy = o.dir[1] + dy * o.spread; dz = o.dir[2] + dz * o.spread; }
    const l = Math.hypot(dx, dy, dz) || 1, sp = (o.speed || 1) * rand(0.4, 1);
    p.vx = dx / l * sp; p.vy = dy / l * sp + (o.up || 0) * rand(0.3, 1); p.vz = dz / l * sp;
    p.m.position.set(x + rand(-0.2, 0.2), y, z + rand(-0.2, 0.2));
    p.m.material.color.setHex(cols[(Math.random() * cols.length) | 0]);
    p.life = p.max = (o.life || 1) * rand(0.7, 1.15);
    const s = (o.size || 0.3) * rand(0.7, 1.3);
    p.s0 = s; p.s1 = s * (o.grow || 1); p.g = o.gravity || 0; p.op = o.opacity ?? 1;
    p.floor = o.floor ?? groundHeight(x, z);
    p.m.rotation.set(rand(0, 6), rand(0, 6), 0);
    p.m.visible = true;
  }
}
function updateParticles(dt) {
  const drag = Math.exp(-2.2 * dt);
  for (const p of pool) {
    if (!p.m.visible) continue;
    p.life -= dt;
    if (p.life <= 0) { p.m.visible = false; continue; }
    const t = 1 - p.life / p.max;
    p.vy -= p.g * dt;
    if (!p.g) { p.vx *= drag; p.vy *= drag; p.vz *= drag; }
    const m = p.m;
    m.position.x += p.vx * dt; m.position.z += p.vz * dt;
    m.position.y = Math.max(p.floor + 0.05, m.position.y + p.vy * dt);
    m.scale.setScalar(lerp(p.s0, p.s1, Math.sqrt(t)));
    m.material.opacity = p.op * (1 - t * t);
  }
}
transientClears.push(() => { for (const p of pool) { p.life = 0; p.m.visible = false; } });

const scorchGeo = new THREE.CircleGeometry(1, 18);
const scorches = [];
function scorch(x, z, r) {
  let s;
  if (scorches.length > 44) s = scorches.shift();
  else { s = { m: new THREE.Mesh(scorchGeo, new THREE.MeshBasicMaterial({ color: 0x1a1816, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })) }; scene.add(s.m); }
  const n = groundNormal(x, z);
  s.m.position.set(x, groundHeight(x, z) + 0.05, z);
  s.m.quaternion.setFromUnitVectors(UP, new THREE.Vector3(n.x, n.y, n.z));
  s.m.rotateX(-Math.PI / 2);
  s.m.scale.set(r * rand(0.85, 1.15), r * rand(0.85, 1.15), 1);
  s.life = 25; scorches.push(s);
}
function updateScorch(dt) { for (const s of scorches) { s.life -= dt; s.m.material.opacity = clamp(s.life / 25, 0, 1) * 0.42; } }
transientClears.push(() => { for (const s of scorches) scene.remove(s.m); scorches.length = 0; });

const UP = new THREE.Vector3(0, 1, 0);
const flashLight = new THREE.PointLight(0xffa64d, 0, 26, 2); scene.add(flashLight);
// Guarded on purpose: one bad argument here used to turn the light's intensity
// into NaN, and a NaN light makes the whole scene render black until reload.
function flash(x, y, z, i) {
  if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z) || !Number.isFinite(i)) return;
  flashLight.position.set(x, y, z);
  flashLight.intensity = Math.max(Number.isFinite(flashLight.intensity) ? flashLight.intensity : 0, i);
}
let shakeAmt = 0;
function shake(a) { if (!reduceMotion) shakeAmt = Math.min(1.2, shakeAmt + a); }

// A blast looks the same whoever simulated it, so guest screens replay it from an event.
function blastFx(x, y, z, size, big) {
  const vs = size || 1;
  emit(x, y + 0.3, z, { count: big ? 30 : 18, color: [0xfff1a8, 0xffb347, 0xff6a2b], size: 0.6 * vs, grow: 2.6, life: 0.42, speed: 7 * vs, up: 3 });
  emit(x, y + 0.5, z, { count: 12, color: [0x8b8f93, 0x5f6468, 0xa7abae], size: 0.8, grow: 3.4, life: 1.6, speed: 2.6, up: 2.5, opacity: 0.75 });
  emit(x, y + 0.2, z, { count: 10, color: [0x3a3632, 0x6b6157], size: 0.18, grow: 0.9, life: 0.9, speed: 9, up: 7, gravity: 22 });
  scorch(x, z, 1.6 * vs);
  flash(x, y + 1, z, 3.2 * vs);
  shake(0.35 * vs);
  sfxBoom(vs);
}
function wreckFx(x, y, z, hex) {
  emit(x, y + 1.2, z, { count: 30, color: [0xfff1a8, 0xffb347, 0xff5a1f], size: 0.9, grow: 3.2, life: 0.6, speed: 10, up: 5 });
  emit(x, y + 1.4, z, { count: 20, color: [0x3d3f42, 0x55585b], size: 1.1, grow: 4, life: 2.4, speed: 3, up: 3, opacity: 0.8 });
  emit(x, y + 1.0, z, { count: 16, color: [0x2a2e33, hex], size: 0.3, grow: 0.8, life: 1.2, speed: 11, up: 9, gravity: 22 });
  scorch(x, z, 2.6);
  flash(x, y + 2, z, 6);
  shake(0.8);
  sfxBoom(1.8);
}

// ---------------- Audio (synthesized, no files) ----------------
let actx = null, master = null, noiseBuf = null, muted = false;
function initAudio() {
  if (actx) { if (actx.state === 'suspended') actx.resume(); return; }
  try {
    actx = new (window.AudioContext || window.webkitAudioContext)();
    master = actx.createGain(); master.gain.value = 0.55; master.connect(actx.destination);
    noiseBuf = actx.createBuffer(1, actx.sampleRate * 1.5, actx.sampleRate);
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  } catch (e) { actx = null; }
}
function sfxNoise(dur, f0, f1, gain) {
  if (!actx || muted) return;
  const t = actx.currentTime, src = actx.createBufferSource(); src.buffer = noiseBuf;
  const lp = actx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(f0, t); lp.frequency.exponentialRampToValueAtTime(f1, t + dur);
  const g = actx.createGain(); g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  src.connect(lp); lp.connect(g); g.connect(master); src.start(t); src.stop(t + dur);
}
function sfxTone(dur, f0, f1, gain, type = 'sine') {
  if (!actx || muted) return;
  const t = actx.currentTime, o = actx.createOscillator(); o.type = type;
  o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  const g = actx.createGain(); g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g); g.connect(master); o.start(t); o.stop(t + dur);
}
// Each gun gets its own report so you can hear what is shooting at you.
function sfxFire(weaponKey) {
  if (weaponKey === 'shotgun') { sfxNoise(0.3, 3000, 320, 0.4); sfxTone(0.16, 220, 70, 0.3); }
  else if (weaponKey === 'sniper') { sfxNoise(0.18, 5200, 900, 0.3); sfxTone(0.3, 320, 60, 0.42, 'sawtooth'); }
  else if (weaponKey === 'cannon') { sfxNoise(0.2, 2600, 260, 0.33); sfxTone(0.18, 190, 55, 0.38); }
  else { sfxNoise(0.25, 2200, 200, 0.35); sfxTone(0.2, 160, 50, 0.4); }
}
function sfxBoom(size) { sfxNoise(0.9 * size, 1400, 60, 0.7); sfxTone(0.7 * size, 90, 28, 0.6); }
// A jet going over: noise that rises to a scream as it arrives and drops away behind it.
function sfxJet(delay) {
  if (!actx || muted) return;
  const t = actx.currentTime + (delay || 0), src = actx.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
  const bp = actx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 0.8;
  bp.frequency.setValueAtTime(600, t); bp.frequency.exponentialRampToValueAtTime(2700, t + 0.5); bp.frequency.exponentialRampToValueAtTime(200, t + 1.6);
  const g = actx.createGain(); g.gain.setValueAtTime(0.001, t); g.gain.exponentialRampToValueAtTime(0.7, t + 0.5); g.gain.exponentialRampToValueAtTime(0.001, t + 1.7);
  src.connect(bp); bp.connect(g); g.connect(master); src.start(t); src.stop(t + 1.75);
}
function sfxReload() { sfxTone(0.08, 900, 1300, 0.1, 'square'); }
function startTone(p) {
  if (!actx || muted || p.tone) return;
  const o = actx.createOscillator(), g = actx.createGain();
  o.type = 'triangle'; o.frequency.value = 180; g.gain.value = 0.03;
  o.connect(g); g.connect(master); o.start(); p.tone = { o, g };
}
function stopTone(p) { if (p.tone) { try { p.tone.o.stop(); } catch (e) {} p.tone = null; } }
