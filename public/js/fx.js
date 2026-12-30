'use strict';
// Particles, scorch marks, screen shake and the synthesized sound effects.

const transientClears = [];
function clearTransient() { for (const f of transientClears) f(); }

// ---------------- Near and far ----------------
// The big screen sees and hears the whole arena alike. A phone playing from
// behind its own tank has an `ear` there instead: it hears what is close to it,
// from the side it is on, and only what goes off nearby shakes the picture.
let ear = null;                          // { x, z, yaw }
const EARSHOT = 62, sound = { x: 0, z: 0, on: false };
// The sounds made from here on come from this spot; with nothing given, from nowhere.
function soundAt(x, z) { sound.on = x !== undefined; sound.x = x; sound.z = z; }
function nearness(x, z) { return ear ? Math.max(0, 1 - Math.hypot(x - ear.x, z - ear.z) / EARSHOT) ** 1.6 : 1; }

// ---------------- Particles ----------------
// All of them are one mesh, drawn many times over in a single go. A colour, a
// size and how solid it is belong to each; the rest they share. From behind a
// tank a puff can fill the picture, so there they have soft rims, and the ones
// right in front of the camera are left out.
const PUFFS = 420, SOFT = PHONE;
const pGeo = new THREE.IcosahedronGeometry(1, SOFT ? 1 : 0);
const pMat = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false });
pMat.onBeforeCompile = sh => {
  sh.vertexShader = 'attribute float solid;\nvarying float vSolid;\n' + sh.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
    vSolid = solid;` + (SOFT ? `
    vSolid *= smoothstep(0.0, 0.85, dot(normalize(mat3(modelViewMatrix) * mat3(instanceMatrix) * position), normalize(-mvPosition.xyz)));` : ''));
  sh.fragmentShader = 'varying float vSolid;\n' + sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n  diffuseColor.a *= vSolid;');
};
const puffs = new THREE.InstancedMesh(pGeo, pMat, PUFFS);
puffs.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
puffs.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(PUFFS * 3), 3).setUsage(THREE.DynamicDrawUsage);
const pSolid = new THREE.InstancedBufferAttribute(new Float32Array(PUFFS), 1).setUsage(THREE.DynamicDrawUsage);
pGeo.setAttribute('solid', pSolid);
puffs.frustumCulled = false; puffs.renderOrder = 2; puffs.count = 0; puffs.visible = false; puffs.userData.soft = SOFT;
scene.add(puffs);
const pool = [], poolCol = new THREE.Color();
for (let i = 0; i < PUFFS; i++) {
  const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rand(0, 6), rand(0, 6), 0)).elements;
  pool.push({ turn: [m[0], m[1], m[2], m[4], m[5], m[6], m[8], m[9], m[10]], life: 0, max: 1, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, s0: 1, s1: 1, g: 0, op: 1, r: 1, gr: 1, b: 1, far: 0 });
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
    p.x = x + rand(-0.2, 0.2); p.y = y; p.z = z + rand(-0.2, 0.2);
    poolCol.setHex(cols[(Math.random() * cols.length) | 0]);
    p.r = poolCol.r; p.gr = poolCol.g; p.b = poolCol.b;
    p.life = p.max = (o.life || 1) * rand(0.7, 1.15);
    const s = (o.size || 0.3) * rand(0.7, 1.3);
    p.s0 = s; p.s1 = s * (o.grow || 1); p.g = o.gravity || 0; p.op = o.opacity ?? 1;
    p.floor = o.floor ?? groundHeight(x, z);
  }
}
// A gun that goes off right under the scope would have its smoke drawn over the whole
// picture forty times. Nobody sees through that many, so it ends with the nearest few.
const LAYERS = 6;
const alight = [], ahead = new THREE.Vector3();
function updateParticles(dt) {
  const drag = Math.exp(-2.2 * dt), eye = camera.position, tall = Math.tan(camera.fov * Math.PI / 360), room = 4 * camera.aspect * tall * tall;
  const wide = tall * Math.hypot(1, camera.aspect) * 1.3;                  // to the corners, and a bit: the camera has yet to move
  camera.getWorldDirection(ahead);
  alight.length = 0;
  for (const p of pool) {
    if (p.life <= 0) continue;
    p.life -= dt;
    if (p.life <= 0) continue;
    p.vy -= p.g * dt;
    if (!p.g) { p.vx *= drag; p.vy *= drag; p.vz *= drag; }
    p.x += p.vx * dt; p.z += p.vz * dt;
    p.y = Math.max(p.floor + 0.05, p.y + p.vy * dt);
    const x = p.x - eye.x, y = p.y - eye.y, z = p.z - eye.z, on = x * ahead.x + y * ahead.y + z * ahead.z;
    p.far = Math.hypot(x, y, z);
    p.s = lerp(p.s0, p.s1, Math.sqrt(1 - p.life / p.max));
    if (on < -p.s || Math.sqrt(Math.max(0, p.far * p.far - on * on)) - p.s * 1.3 > (on + p.s) * wide) continue;      // out of the picture
    alight.push(p);
  }
  // Farthest first, so the see-through ones cover each other in the right order.
  alight.sort((a, b) => b.far - a.far);
  let from = alight.length;
  for (let full = 0; from > 0 && full < LAYERS; from--) { const p = alight[from - 1], r = p.s / Math.max(0.1, p.far); full += Math.min(1, 3.14 * r * r / room); }
  const M = puffs.instanceMatrix.array, C = puffs.instanceColor.array, A = pSolid.array;
  let n = 0;
  for (; from < alight.length; from++) {
    const p = alight[from], t = 1 - p.life / p.max, s = p.s, q = p.turn;
    let a = p.op * (1 - t * t);
    if (SOFT) { a *= c01((p.far - s * 0.9) / (s * 0.8 + 1.6)); if (a < 0.01) continue; }
    const i = n * 16, j = n * 3;
    M[i] = q[0] * s; M[i + 1] = q[1] * s; M[i + 2] = q[2] * s; M[i + 3] = 0;
    M[i + 4] = q[3] * s; M[i + 5] = q[4] * s; M[i + 6] = q[5] * s; M[i + 7] = 0;
    M[i + 8] = q[6] * s; M[i + 9] = q[7] * s; M[i + 10] = q[8] * s; M[i + 11] = 0;
    M[i + 12] = p.x; M[i + 13] = p.y; M[i + 14] = p.z; M[i + 15] = 1;
    C[j] = p.r; C[j + 1] = p.gr; C[j + 2] = p.b; A[n] = a;
    n++;
  }
  puffs.count = n; puffs.visible = n > 0;
  puffs.instanceMatrix.needsUpdate = puffs.instanceColor.needsUpdate = pSolid.needsUpdate = true;
}
transientClears.push(() => { for (const p of pool) p.life = 0; puffs.count = 0; puffs.visible = false; });

const scorchGeo = new THREE.CircleGeometry(1, 18);
// Seen from the tank beside it a burn has a ragged, soft edge, not eighteen corners.
const scorchMap = PHONE ? artMap(64, 64, g => {
  const img = g.createImageData(64, 64);
  for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) {
    const dx = (x - 31.5) / 31.5, dy = (y - 31.5) / 31.5, a = Math.atan2(dy, dx);
    const rim = 0.86 + 0.08 * Math.sin(a * 5 + 1) + 0.06 * Math.sin(a * 11 + 4);
    img.data.fill(255, (y * 64 + x) * 4, (y * 64 + x) * 4 + 3);
    img.data[(y * 64 + x) * 4 + 3] = 255 * smooth(c01((rim - Math.hypot(dx, dy)) / 0.42));
  }
  g.putImageData(img, 0, 0);
}) : null;
const scorches = [];
function scorch(x, z, r) {
  let s;
  if (scorches.length > 44) s = scorches.shift();
  else { s = { m: new THREE.Mesh(scorchGeo, new THREE.MeshBasicMaterial({ color: 0x1a1816, map: scorchMap, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })) }; scene.add(s.m); }
  const n = groundNormal(x, z);
  s.m.position.set(x, groundHeight(x, z) + 0.05, z);
  s.m.quaternion.setFromUnitVectors(UP, new THREE.Vector3(n.x, n.y, n.z));
  s.m.rotateX(-Math.PI / 2);
  const k = scorchMap ? 1.25 : 1;
  s.m.scale.set(r * k * rand(0.85, 1.15), r * k * rand(0.85, 1.15), 1);
  s.life = 25; scorches.push(s);
}
function updateScorch(dt) { for (const s of scorches) { s.life -= dt; s.m.material.opacity = clamp(s.life / 25, 0, 1) * (scorchMap ? 0.6 : 0.42); } }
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
function shake(a, x, z) {
  if (ear && x !== undefined) a *= nearness(x, z) ** 2;
  if (!reduceMotion) shakeAmt = Math.min(1.2, shakeAmt + a);
}

// Smoke that is only a wisp from overhead would shut out everything from behind a tank.
const SMOKE = PHONE ? { size: 0.7, grow: 0.66, op: 0.7 } : { size: 1, grow: 1, op: 1 };

// A blast looks the same whoever simulated it, so guest screens replay it from an event.
// A Kill Shot goes off red, with sparks. Of a shotgun's pellets there are seven at once and
// more right behind them, so each of those is a spurt of its own and they share one bang.
let burstAt = 0;
function blastFx(x, y, z, size, how) {
  const vs = size || 1, kill = how === 1;
  if (how === 2) {
    emit(x, y + 0.2, z, { count: 4, color: [0xfff1a8, 0xffb347, 0xff6a2b], size: 0.5, grow: 2.2, life: 0.3, speed: 4.5, up: 2 });
    emit(x, y + 0.2, z, { count: 3, color: [0x3a3632, 0x6b6157], size: 0.15, grow: 0.9, life: 0.6, speed: 7, up: 5, gravity: 22 });
    emit(x, y + 0.4, z, { count: 1, color: [0x8b8f93, 0xa7abae], size: 0.7 * SMOKE.size, grow: 3 * SMOKE.grow, life: 1, speed: 1.6, up: 2, opacity: 0.5 * SMOKE.op });
    if (Math.random() < 0.5) scorch(x, z, 0.8);
    const now = performance.now();
    if (now - burstAt < 60) return;
    burstAt = now;
    flash(x, y + 1, z, 2.6); shake(0.3, x, z);
    soundAt(x, z); sfxBoom(0.75); soundAt();
    return;
  }
  emit(x, y + 0.3, z, { count: kill ? 26 : 18, color: kill ? [0xffffff, 0xff5a3c, 0xff2418] : [0xfff1a8, 0xffb347, 0xff6a2b], size: 0.6 * vs, grow: 2.6, life: 0.42, speed: 7 * vs, up: 3 });
  if (kill) {
    emit(x, y + 0.8, z, { count: 26, color: [0xff3b28, 0xffd0b8, 0xff7a4a], size: 0.2, grow: 0.3, life: 1, speed: 17, up: 8, gravity: 18 });
    soundAt(x, z); sfxTone(0.45, 520, 60, 0.26, 'sawtooth'); soundAt();
  }
  emit(x, y + 0.5, z, { count: 12, color: [0x8b8f93, 0x5f6468, 0xa7abae], size: 0.8 * SMOKE.size, grow: 3.4 * SMOKE.grow, life: 1.6, speed: 2.6, up: 2.5, opacity: 0.75 * SMOKE.op });
  emit(x, y + 0.2, z, { count: 10, color: [0x3a3632, 0x6b6157], size: 0.18, grow: 0.9, life: 0.9, speed: 9, up: 7, gravity: 22 });
  scorch(x, z, 1.6 * vs);
  flash(x, y + 1, z, 3.2 * vs);
  shake(0.35 * vs, x, z);
  soundAt(x, z); sfxBoom(vs); soundAt();
}
function wreckFx(x, y, z, hex) {
  emit(x, y + 1.2, z, { count: 30, color: [0xfff1a8, 0xffb347, 0xff5a1f], size: 0.9, grow: 3.2, life: 0.6, speed: 10, up: 5 });
  emit(x, y + 1.4, z, { count: 20, color: [0x3d3f42, 0x55585b], size: 1.1 * SMOKE.size, grow: 4 * SMOKE.grow, life: 2.4 * SMOKE.op, speed: 3, up: 3, opacity: 0.8 * SMOKE.op });
  emit(x, y + 1.0, z, { count: 16, color: [0x2a2e33, hex], size: 0.3, grow: 0.8, life: 1.2, speed: 11, up: 9, gravity: 22 });
  scorch(x, z, 2.6);
  flash(x, y + 2, z, 6);
  shake(0.8, x, z);
  soundAt(x, z); sfxBoom(1.8); soundAt();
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
// Where a sound comes out: louder the closer it is, and from the side it is on.
// Nothing at all if it is out of earshot.
function speaker() {
  if (!ear || !sound.on) return master;
  const loud = nearness(sound.x, sound.z);
  if (loud < 0.02) return null;
  const g = actx.createGain(); g.gain.value = loud;
  if (!actx.createStereoPanner) { g.connect(master); return g; }
  const side = actx.createStereoPanner(), dx = sound.x - ear.x, dz = sound.z - ear.z, d = Math.hypot(dx, dz);
  side.pan.value = clamp((dz * Math.sin(ear.yaw) - dx * Math.cos(ear.yaw)) / Math.max(d, 8), -1, 1) * 0.75;
  g.connect(side); side.connect(master);
  return g;
}
function sfxNoise(dur, f0, f1, gain) {
  const out = actx && !muted && speaker(); if (!out) return;
  const t = actx.currentTime, src = actx.createBufferSource(); src.buffer = noiseBuf;
  const lp = actx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(f0, t); lp.frequency.exponentialRampToValueAtTime(f1, t + dur);
  const g = actx.createGain(); g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  src.connect(lp); lp.connect(g); g.connect(out); src.start(t); src.stop(t + dur);
}
function sfxTone(dur, f0, f1, gain, type = 'sine', delay = 0) {
  const out = actx && !muted && speaker(); if (!out) return;
  const t = actx.currentTime + delay, o = actx.createOscillator(); o.type = type;
  o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  const g = actx.createGain(); g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g); g.connect(out); o.start(t); o.stop(t + dur);
}
// Each gun gets its own report so you can hear what is shooting at you.
function sfxFire(weaponKey) {
  if (weaponKey === 'shotgun') { sfxNoise(0.3, 3000, 320, 0.4); sfxTone(0.16, 220, 70, 0.3); }
  else if (weaponKey === 'sniper') { sfxNoise(0.18, 5200, 900, 0.3); sfxTone(0.3, 320, 60, 0.42, 'sawtooth'); }
  else if (weaponKey === 'cannon') { sfxNoise(0.2, 2600, 260, 0.33); sfxTone(0.18, 190, 55, 0.38); }
  else { sfxNoise(0.25, 2200, 200, 0.35); sfxTone(0.2, 160, 50, 0.4); }
}
// A special shell leaves the barrel with a note of its own on top. After a quick shot the
// next one goes in with a clack, and a higher one the fewer there are left.
function sfxSpecial(kind) {
  if (kind === 'kill') { sfxTone(0.5, 1400, 180, 0.2, 'sawtooth'); sfxTone(0.4, 2100, 300, 0.08, 'square'); }
  else { sfxTone(0.6, 120, 520, 0.2, 'sine'); sfxTone(0.6, 90, 380, 0.12, 'triangle'); }
}
function sfxQuick(left) { if (left) { sfxNoise(0.05, 5200, 2400, 0.22); sfxTone(0.06, 1500 - left * 240, 700, 0.12, 'square', 0.05); } }
function sfxBoom(size) { sfxNoise(0.9 * size, 1400, 60, 0.7); sfxTone(0.7 * size, 90, 28, 0.6); }
// A jet going over: noise that rises to a scream as it arrives and drops away behind it.
function sfxJet(delay) {
  const out = actx && !muted && speaker(); if (!out) return;
  const t = actx.currentTime + (delay || 0), src = actx.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
  const bp = actx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 0.8;
  bp.frequency.setValueAtTime(600, t); bp.frequency.exponentialRampToValueAtTime(2700, t + 0.5); bp.frequency.exponentialRampToValueAtTime(200, t + 1.6);
  const g = actx.createGain(); g.gain.setValueAtTime(0.001, t); g.gain.exponentialRampToValueAtTime(0.7, t + 0.5); g.gain.exponentialRampToValueAtTime(0.001, t + 1.7);
  src.connect(bp); bp.connect(g); g.connect(out); src.start(t); src.stop(t + 1.75);
}
// The siren before an air strike: one long rise and fall. It comes from nowhere in
// particular, so it says that something is coming and not where to.
function sfxSiren() {
  const out = actx && !muted && speaker(); if (!out) return;
  const t = actx.currentTime, lp = actx.createBiquadFilter(), g = actx.createGain();
  lp.type = 'lowpass'; lp.frequency.value = 1500;
  g.gain.setValueAtTime(0.001, t); g.gain.exponentialRampToValueAtTime(0.17, t + 0.12);
  g.gain.setValueAtTime(0.17, t + 1.1); g.gain.exponentialRampToValueAtTime(0.001, t + 1.55);
  for (const f of [1, 1.26]) {
    const o = actx.createOscillator(); o.type = 'sawtooth';
    o.frequency.setValueAtTime(290 * f, t); o.frequency.linearRampToValueAtTime(640 * f, t + 0.7); o.frequency.linearRampToValueAtTime(320 * f, t + 1.55);
    o.connect(lp); o.start(t); o.stop(t + 1.6);
  }
  lp.connect(g); g.connect(out);
}
function startTone(p) {
  soundAt(p.x, p.z);
  const out = actx && !muted && !p.tone && speaker();
  soundAt();
  if (!out) return;
  const o = actx.createOscillator(), g = actx.createGain();
  o.type = 'triangle'; o.frequency.value = 180; g.gain.value = 0.03;
  o.connect(g); g.connect(out); o.start(); p.tone = { o, g };
}
function stopTone(p) { if (p.tone) { try { p.tone.o.stop(); } catch (e) {} p.tone = null; } }
