'use strict';
// Boot, local input, camera and the frame loop (one for the host, one for a guest screen).

const ROLE = /[?&](room|join)(=|&|$)/.test(location.search) ? 'view' : 'host';

// ---------------- Local input ----------------
const keys = {};
addEventListener('keydown', e => {
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Quote', 'Slash'].includes(e.code) && document.activeElement?.tagName !== 'INPUT') e.preventDefault();
  keys[e.code] = true;
});
addEventListener('keyup', e => { keys[e.code] = false; });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; mouse.down = false; });

const mouse = { px: 0, py: 0, down: false, seen: false, ang: null };
addEventListener('pointermove', e => { mouse.px = e.clientX; mouse.py = e.clientY; mouse.seen = true; });
canvas.addEventListener('pointerdown', e => { if (e.button === 0) { mouse.down = true; initAudio(); } });
addEventListener('pointerup', e => { if (e.button === 0) mouse.down = false; });
canvas.addEventListener('contextmenu', e => e.preventDefault());
// The mouse wheel tilts a sniper's barrel, same as the raise and lower keys.
let wheel = 0;
canvas.addEventListener('wheel', e => { wheel -= Math.sign(e.deltaY); e.preventDefault(); }, { passive: false });
const TILT_RATE = 12 * Math.PI / 180, TILT_NOTCH = Math.PI / 180;

// Where the mouse is pointing on the battlefield, as a world angle from a tank.
const _ray = new THREE.Raycaster(), _plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), _hit = new THREE.Vector3(), _ndc = new THREE.Vector2();
function mouseAngleFrom(p) {
  if (!mouse.seen) return null;
  _ndc.set(mouse.px / innerWidth * 2 - 1, -(mouse.py / innerHeight * 2 - 1));
  _ray.setFromCamera(_ndc, camera);
  _plane.constant = -(p.y + 1.1);
  if (!_ray.ray.intersectPlane(_plane, _hit)) return null;
  return Math.atan2(_hit.x - p.x, _hit.z - p.z);
}

// Turn a stick or a keyboard into the same {move, turn, aim, fire, lock, use}.
function controlFor(p, dt) {
  if (p.kind === 'cpu') return aiControl(p, dt);
  if (p.kind === 'kb') {
    const s = KB_SCHEMES[p.kbScheme];
    let use = null;
    for (const k in s.ab) { const down = !!keys[s.ab[k]]; if (down && !p.abPrev[k]) use = k; p.abPrev[k] = down; }
    for (let i = 0; i < WEAPON_KEYS.length; i++) {
      if (keys['Digit' + (i + 1)] && !(phase === 'play' && p.alive)) p.weapon = WEAPON_KEYS[i];
    }
    // Fire doubles as START: a fresh press while the round is waiting.
    const fire = s.fire.some(k => keys[k]) || !!(s.mouse && mouse.down);
    if (phase === 'ready' && fire && !p.firePrev) setReady(p);
    p.firePrev = fire;
    const tilt = (keys[s.raise] ? 1 : 0) - (keys[s.lower] ? 1 : 0), notches = s.mouse ? wheel : 0;
    if (s.mouse) wheel = 0;
    let elev;
    if (tilt || notches) elev = clamp(p.elev + tilt * TILT_RATE * dt + notches * TILT_NOTCH, -CFG.elevMax, CFG.elevMax);
    let aim;
    if (s.mouse) aim = mouseAngleFrom(p);
    else {
      p.aimAbs = p.aimAbs == null ? p.h : p.aimAbs;
      const dir = (keys.Comma ? -1 : 0) + (keys.Period ? 1 : 0);
      p.aimAbs = wrap(p.aimAbs + dir * 2.4 * dt);
      aim = p.aimAbs;
    }
    return {
      use, aim, fire, elev,
      move: (keys[s.up] ? 1 : 0) - (keys[s.down] ? 1 : 0),
      turn: (keys[s.left] ? 1 : 0) - (keys[s.right] ? 1 : 0),
      lock: !!keys[s.lock],
    };
  }
  // A remote seat: a phone, or a keyboard on somebody else's screen. A press
  // that arrived and let go since the last frame still counts, once.
  const { x, y, ax, ay } = p.input;
  // Only a flat gun fires off a latched tap: a charged one is meant to be held,
  // so a stray tap there would launch a dud shell nobody asked for.
  const fire = p.input.f || (p.input.tap && !weaponOf(p).charge);
  const lock = p.input.lock || p.input.lockTap;
  p.input.tap = false; p.input.lockTap = false;
  // The aim dial sends how far it is pushed as well as which way, and that
  // distance is the turret's speed: barely out is a fine adjustment.
  const push = Math.min(1, Math.hypot(ax, ay));
  const aim = push > 0.12 ? Math.atan2(ax, -ay) : null;
  const rate = 0.26 + 0.74 * push;
  const mag = Math.min(1, Math.hypot(x, y));
  const elev = p.input.elev;
  if (mag < 0.1) return { move: 0, turn: 0, fire, aim, rate, lock, elev };
  const want = Math.atan2(x, -y);
  let diff = wrap(want - p.h);
  if (p.rev ? Math.abs(diff) > 1.35 : Math.abs(diff) > 2.15) p.rev = true; else p.rev = false;
  if (p.rev) diff = wrap(want + Math.PI - p.h);
  const align = Math.max(0, Math.cos(diff));
  return { move: (p.rev ? -1 : 1) * mag * align * align, turn: clamp(diff * 4, -1, 1), fire, aim, rate, lock, elev };
}

// On a guest screen the local player is simulated by the host, so the keyboard
// and mouse are packed into exactly the same message a phone sends.
let viewInputT = 0, lastViewInput = '', viewElev = 0;
function sendViewInput(dt) {
  viewInputT -= dt;
  if (viewInputT > 0) return;
  viewInputT = 1 / 30;
  const own = View.ownTanks()[0];
  const move = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0);
  const strafe = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0);
  // The drive stick is "point where you want to go", so build that vector in world space.
  let ix = 0, iy = 0;
  if (move || strafe) {
    const len = Math.hypot(move, strafe) || 1;
    ix = Math.round(strafe / len * 100); iy = Math.round(move / len * 100);
  }
  let ax = 0, ay = 0;
  if (own) {
    const a = mouseAngleFrom(own);
    if (a != null) { ax = Math.round(Math.sin(a) * 100); ay = Math.round(-Math.cos(a) * 100); }
  }
  const fire = (mouse.down || keys.Space) ? 1 : 0;
  const lock = keys.ShiftLeft || keys.ShiftRight ? 1 : 0;
  if (phase === 'ready') viewElev = 0;
  viewElev = clamp(viewElev + ((keys.KeyR ? 1 : 0) - (keys.KeyF ? 1 : 0)) * 12 / 30 + wheel, -15, 15);
  wheel = 0;
  const s = `i,${ix},${iy},${ax},${ay},${fire},${lock},${Math.round(viewElev * 10)}`;
  if (s !== lastViewInput) { lastViewInput = s; View.sendInput(s); }
  for (const k in KB_SCHEMES[0].ab) {
    const down = !!keys[KB_SCHEMES[0].ab[k]];
    if (down && !viewAbPrev[k]) View.sendInput(JSON.stringify({ t: 'use', k }));
    viewAbPrev[k] = down;
  }
  for (let i = 0; i < WEAPON_KEYS.length; i++) {
    const down = !!keys['Digit' + (i + 1)];
    if (down && !viewWpPrev[i]) View.sendInput(JSON.stringify({ t: 'weapon', w: WEAPON_KEYS[i] }));
    viewWpPrev[i] = down;
  }
}
const viewAbPrev = {}, viewWpPrev = {};

// ---------------- Camera ----------------
// Where a solid aim line stops, in world space: the beam is a unit box scaled
// along its own +Z, so its far end is that length down its forward axis.

// Each screen frames the tanks it is responsible for: the host frames the players
// sitting in front of it, a guest screen frames the phones paired to it.
const cam = { x: 0, z: 0, d: 70, y: 0 };
const PITCH = 1.0;
// The camera frames everybody who is still in the round, not just the players
// sitting at this screen. A fight you cannot see is not a fight, and knowing
// where the others are is most of the game.
function focusList() {
  if (ROLE === 'view') {
    const all = View.allTanks();
    const live = all.filter(t => t.alive);
    return live.length ? live : (all.length ? all : null);
  }
  if (phase === 'lobby') return null;      // the lobby shows the whole arena
  const live = tanksInRound.filter(t => t.alive && t.group.visible);
  return live.length ? live : (tanksInRound.length ? tanksInRound : null);
}
function updateCamera(dt) {
  let tx = 0, tz = 0, ty = 0, td = ARENA * 2.3;
  const list = focusList();
  if (list && list.length) {
    let minX = 1e9, maxX = -1e9, minZ = 1e9, maxZ = -1e9;
    for (const t of list) {
      minX = Math.min(minX, t.x); maxX = Math.max(maxX, t.x); minZ = Math.min(minZ, t.z); maxZ = Math.max(maxZ, t.z); ty += t.y;
      // Keep part of each player's aim line in frame - shooting at something off
      // the edge of the screen is no fun. Only part of it, though: pulling the
      // whole of a long line into shot would hold the camera wide open even
      // when every tank is in one corner.
      const mark = t.alive && t.beam && t.beam.visible ? t.beam : t.alive && t.aimRing && t.aimRing.visible ? t.aimRing : null;
      if (mark) {
        const end = mark === t.beam ? t.beamEnd : mark.position;
        const dx = end.x - t.x, dz = end.z - t.z;
        const d = Math.hypot(dx, dz) || 1, reach = Math.min(d, 15);
        const px = t.x + dx / d * reach, pz = t.z + dz / d * reach;
        minX = Math.min(minX, px); maxX = Math.max(maxX, px); minZ = Math.min(minZ, pz); maxZ = Math.max(maxZ, pz);
      }
    }
    ty /= list.length;
    tx = (minX + maxX) / 2; tz = (minZ + maxZ) / 2;
    const k = 2 * Math.tan(camera.fov * Math.PI / 360);
    const pad = list.length > 1 ? 16 : 34;
    const dW = (maxX - minX + pad) / (k * camera.aspect), dH = (maxZ - minZ + pad) / k * 1.04;
    // Wide enough to hold the whole arena when the round is spread across it,
    // because the point of framing everybody is that nobody falls off the edge -
    // and close enough to be worth watching when they are all in one corner.
    td = clamp(Math.max(dW, dH), 26, ARENA * 3.6);
  } else if (ROLE === 'view') {
    tx = View.streamCam.x; tz = View.streamCam.z; td = View.streamCam.d;
  }
  const a = 1 - Math.exp(-2.5 * dt);
  cam.x += (tx - cam.x) * a; cam.z += (tz - cam.z) * a; cam.d += (td - cam.d) * a; cam.y += (ty - cam.y) * a;
  shakeAmt = Math.max(0, shakeAmt - dt * 2.2);
  const sx = (Math.random() - 0.5) * shakeAmt, sz = (Math.random() - 0.5) * shakeAmt;
  camera.position.set(cam.x + sx, cam.y + Math.sin(PITCH) * cam.d, cam.z + Math.cos(PITCH) * cam.d + sz);
  camera.lookAt(cam.x + sx * 0.5, cam.y, cam.z + sz * 0.5);
  // Haze starts beyond the far side of the arena wherever the camera has got to,
  // so zooming out never washes the battlefield out.
  scene.fog.near = cam.d + ARENA * 0.9;
  scene.fog.far = cam.d + ARENA * 3.6 + 60;
}

// ---------------- Frame loop ----------------
let last = performance.now(), scoreT = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000); last = now;

  if (ROLE === 'view') {
    View.apply(dt);
    if (View.seated()) sendViewInput(dt);
    updateParticles(dt); updateScorch(dt);
    flashLight.intensity = Math.max(0, flashLight.intensity - dt * 18);
    updateCamera(dt); updateLabels(); updateClock();
    renderReady();
    renderer.render(scene, camera);
    return;
  }

  syncT -= dt;
  const active = phase === 'lobby' ? players : tanksInRound;
  const enabled = phase === 'play' || phase === 'lobby';
  for (const p of active) updateTank(p, dt, controlFor(p, dt), enabled);
  collide();
  updateShells(dt);
  updateStrikes(dt);
  respawnTick(dt);
  updateObjectives(dt);
  updateDrops(dt);
  for (const p of active) {
    poseTank(p);
    p.bubble.visible = p.alive && (p.shieldHold || (p.shieldT > 0 && (p.shieldT > 1 || Math.floor(p.shieldT * 10) % 2 === 0)));
    if (p.bubble.visible) p.bubble.scale.setScalar(1 + Math.sin(now / 90) * 0.03);
    p.teamRing.visible = match.teams && p.alive;
    if (match.teams && p.team != null) p.teamRing.material.color.set(TEAMS[p.team].hex);
    updateAimGuide(p, p.alive && p.kind !== 'cpu' && !p.screen);
  }
  for (const p of players) if (!active.includes(p)) { p.group.visible = false; p.aimRing.visible = false; p.aimDot.visible = false; p.guide.count = 0; }

  // Seats that went away. Closing the tab frees the slot within a couple of
  // seconds; a socket that simply died gets a few more in case the phone is
  // switching cell; a silent phone that never said anything gets the longest.
  for (const p of players.slice()) {
    if (p.kind !== 'pad' || p.connected) continue;
    if (p.freeAt && now > p.freeAt) { removePlayer(p); netWorld(); }
    else if (!p.freeAt && p.goneAt && now - p.goneAt > 20000) { removePlayer(p); netWorld(); }
  }

  updateFlow(dt);
  updateParticles(dt);
  updateScorch(dt);
  flashLight.intensity = Math.max(0, flashLight.intensity - dt * 18);
  updateCamera(dt);
  updateLabels();
  updateClock();
  scoreT -= dt;
  if (phase === 'play' && scoreT <= 0) { scoreT = 0.25; renderScorebar(); }
  if (phase === 'ready') renderReady();
  syncPads(false);
  syncAim(dt);
  netFrame(dt);
  renderer.render(scene, camera);
}

// ---------------- Boot ----------------
$('#joinScreenBtn')?.addEventListener('click', () => { location.search = '?join'; });
$('#vjWatch')?.addEventListener('click', () => View.join(false));
$('#vjPlay')?.addEventListener('click', () => View.join(true));
$('#seatBtn')?.addEventListener('click', () => View.requestSeat());
$('#vLeave')?.addEventListener('click', () => { View.leave(); location.href = location.pathname; });
addEventListener('pagehide', () => { if (ROLE === 'view') View.leave(); });

loadMap('quarry');
if (ROLE === 'view') {
  View.boot();
} else {
  refreshLobby();
  initNet();
}
requestAnimationFrame(frame);
