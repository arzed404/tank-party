'use strict';
// Boot, local input, camera and the frame loop (the host's, a guest screen's, and a scope's).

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
// The spot on the ground under the pointer, decks and all: walk down the ray
// until it meets the first surface.
function mouseGround() {
  if (!mouse.seen) return null;
  _ndc.set(mouse.px / innerWidth * 2 - 1, -(mouse.py / innerHeight * 2 - 1));
  _ray.setFromCamera(_ndc, camera);
  const o = _ray.ray.origin, d = _ray.ray.direction;
  if (d.y > -1e-3) return null;
  for (let y = 12; y > -0.1; y -= 0.1) {
    const t = (y - o.y) / d.y, x = o.x + d.x * t, z = o.z + d.z * t;
    if (y <= Math.max(0, groundHeight(x, z))) return { x, z };
  }
  return null;
}
// The same spot for artillery: bearing and distance from the tank.
function mouseLob(p) {
  const g = mouseGround();
  return g && { ang: Math.atan2(g.x - p.x, g.z - p.z), dist: Math.hypot(g.x - p.x, g.z - p.z) };
}
// Where a strike called without a pointer goes: onto the enemy nearest the gun's line.
function sightedSpot(p) {
  let best = null, score = 1e9;
  for (const q of liveTanks()) {
    if (!q.alive || !isEnemy(p, q)) continue;
    const s = Math.abs(wrap(angleTo(p, q) - p.h - p.tr)) * 20 + Math.hypot(q.x - p.x, q.z - p.z) * 0.1;
    if (s < score) { score = s; best = q; }
  }
  return best && { x: best.x, z: best.z };
}
// Artillery off a stick: the direction is the bearing, and how far out is how far.
function stickLob(ax, ay) { return { ang: Math.atan2(ax, -ay), frac: c01((Math.hypot(ax, ay) - 0.2) / 0.8) }; }

// Turn a stick or a keyboard into the same {move, turn, aim, fire, lock, use}.
function controlFor(p, dt) {
  if (p.kind === 'cpu') return aiControl(p, dt);
  if (p.kind === 'kb') {
    const s = KB_SCHEMES[p.kbScheme];
    const tapped = code => { const down = !!keys[code], fresh = down && !p.keyPrev[code]; p.keyPrev[code] = down; return fresh; };
    let use = null;
    for (const k in s.ab) if (tapped(s.ab[k])) use = k;
    WEAPON_KEYS.forEach((w, i) => { if (tapped('Digit' + (i + 1))) pickGun(p, w); });
    const side = (tapped(s.right) ? 1 : 0) - (tapped(s.left) ? 1 : 0), calls = tapped(s.call);
    if (side && phase === 'ready' && match.teams && !p.ready) pickSide(p, (p.team + side + match.teamCount) % match.teamCount);
    // Fire doubles as START while the round is waiting, and as SPAWN when they are out.
    let fire = s.fire.some(k => keys[k]) || !!(s.mouse && mouse.down);
    const pressed = fire && !p.firePrev, released = !fire && p.firePrev;
    p.firePrev = fire;
    if (phase === 'ready' && pressed) setReady(p);
    if (pressed && canSpawn(p) && p.outT > 0.35) { spawnNow(p); p.spent = true; }
    // A press that brought them back is spent: it does not also fire the gun.
    if (!fire) p.spent = false;
    else if (p.spent) fire = false;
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
    const out = {
      use, aim, fire, elev,
      move: (keys[s.up] ? 1 : 0) - (keys[s.down] ? 1 : 0),
      turn: (keys[s.left] ? 1 : 0) - (keys[s.right] ? 1 : 0),
      lock: !!keys[s.lock],
    };
    // A strike goes where the pointer is; without one, onto whoever the gun is facing.
    if (calls && p.strike) out.call = s.mouse ? mouseGround() : sightedSpot(p);
    if (s.mouse && weaponOf(p).key === 'artillery') {
      // Hold the button and the ring is under the pointer; let go to fire there.
      const at = mouseLob(p);
      out.lob = fire ? at : null;
      out.shot = released && p.lobbing ? at : null;
      out.fire = false;
      p.lobbing = !!out.lob;
    }
    return out;
  }
  // A remote seat: a phone, or a keyboard on somebody else's screen. A press
  // that arrived and let go since the last frame still counts, once.
  const { x, y, ax, ay } = p.input;
  // Down the scope: the hull stays where it is and the gun is on the crosshair.
  if (p.scope) {
    const fire = p.input.f || p.input.tap;
    p.input.tap = false; p.input.lockTap = false; p.input.shot = null;
    return { move: 0, turn: 0, aim: null, fire, lock: false };
  }
  // Only a flat gun fires off a latched tap: a charged one is meant to be held,
  // so a stray tap there would launch a dud shell nobody asked for.
  const fire = p.input.f || (p.input.tap && !weaponOf(p).charge);
  const lock = p.input.lock || p.input.lockTap;
  p.input.tap = false; p.input.lockTap = false;
  // The aim dial sends how far it is pushed as well as which way, and that
  // distance is the turret's speed: barely out is a fine adjustment.
  const push = Math.min(1, Math.hypot(ax, ay));
  const rate = 0.26 + 0.74 * push;
  const mag = Math.min(1, Math.hypot(x, y));
  const elev = p.input.elev;
  const shot = p.input.shot; p.input.shot = null;
  let gun = { fire, aim: push > 0.12 ? Math.atan2(ax, -ay) : null };
  if (weaponOf(p).key === 'artillery') {
    gun = { fire: false, aim: null, lob: p.input.f && push > 0.1 ? stickLob(ax, ay) : null, shot: shot && stickLob(shot.ax, shot.ay) };
  }
  if (mag < 0.1) return { move: 0, turn: 0, ...gun, rate, lock, elev };
  const want = Math.atan2(x, -y);
  let diff = wrap(want - p.h);
  if (p.rev ? Math.abs(diff) > 1.35 : Math.abs(diff) > 2.15) p.rev = true; else p.rev = false;
  if (p.rev) diff = wrap(want + Math.PI - p.h);
  const align = Math.max(0, Math.cos(diff));
  return { move: (p.rev ? -1 : 1) * mag * align * align, turn: clamp(diff * 4, -1, 1), ...gun, rate, lock, elev };
}

// On a guest screen the local player is simulated by the host, so the keyboard
// and mouse are packed into exactly the same message a phone sends.
let viewInputT = 0, lastViewInput = '', viewElev = 0;
let viewDown = false, viewSpent = false, viewLobbing = false, viewCallKey = false;
function sendViewInput(dt) {
  viewInputT -= dt;
  if (viewInputT > 0) return;
  viewInputT = 1 / 30;
  const tanks = View.ownTanks();
  const own = tanks.find(t => t.mouse) || tanks[0];           // the seat this screen's mouse plays, else a phone's
  const move = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0);
  const strafe = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0);
  // The drive stick is "point where you want to go", so build that vector in world space.
  let ix = 0, iy = 0;
  if (move || strafe) {
    const len = Math.hypot(move, strafe) || 1;
    ix = Math.round(strafe / len * 100); iy = Math.round(move / len * 100);
  }
  let ax = 0, ay = 0, fire = (mouse.down || keys.Space) ? 1 : 0;
  const pressed = fire && !viewDown, released = !fire && viewDown;
  viewDown = !!fire;
  if (!fire) viewSpent = false;
  const callKey = !!keys.KeyE, callPressed = callKey && !viewCallKey;
  viewCallKey = callKey;
  if (callPressed && own && own.strike) {
    const at = mouseGround();                                 // the jets go where the pointer is
    if (at) View.sendInput(JSON.stringify({ t: 'call', x: +at.x.toFixed(2), z: +at.z.toFixed(2) }));
  }
  if (own && own.mouse && !own.alive && pressed && own.respawnT) { View.sendInput('{"t":"spawn"}'); viewSpent = true; }
  if (own && own.weapon === 'artillery') {
    const at = mouseLob(own);
    if (at) {
      const [near, far] = lobReach(), m = 0.2 + 0.8 * c01((at.dist - near) / (far - near));
      ax = Math.round(Math.sin(at.ang) * m * 100); ay = Math.round(-Math.cos(at.ang) * m * 100);
    }
    if (viewSpent) fire = 0;
    if (released && viewLobbing) View.sendInput(JSON.stringify({ t: 'lob', x: ax, y: ay }));
    viewLobbing = !!fire;
  } else if (own) {
    const a = mouseAngleFrom(own);
    if (a != null) { ax = Math.round(Math.sin(a) * 100); ay = Math.round(-Math.cos(a) * 100); }
    if (viewSpent) fire = 0;
  }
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
// A marker under a mouse pointer is on screen by definition, and framing it
// would chase the pointer: the camera moves, so the marker moves, so it moves.
const mouseDriven = p => !!p.mouse || (p.kind === 'kb' && !!KB_SCHEMES[p.kbScheme]?.mouse);
function updateCamera(dt) {
  let tx = 0, tz = 0, ty = 0, td = ARENA * 2.3, hold = false;
  const list = focusList();
  if (list && list.length) {
    let minX = 1e9, maxX = -1e9, minZ = 1e9, maxZ = -1e9;
    const take = (x, z, r = 0) => {
      minX = Math.min(minX, x - r); maxX = Math.max(maxX, x + r); minZ = Math.min(minZ, z - r); maxZ = Math.max(maxZ, z + r);
    };
    for (const t of list) {
      take(t.x, t.z); ty += t.y;
      if (!t.alive) continue;
      // The artillery ring is what is being aimed, so it stays in the picture.
      const ring = t.aimRing && t.aimRing.visible ? t.aimRing : t.loadRing && t.loadRing.visible ? t.loadRing : null;
      if (ring) {
        if (mouseDriven(t)) hold = true; else take(ring.position.x, ring.position.z, 3);
      } else if (t.beam && t.beam.visible) {
        // Keep part of each player's aim line in frame - shooting at something off
        // the edge of the screen is no fun. Only part of it, though: pulling the
        // whole of a long line into shot would hold the camera wide open even
        // when every tank is in one corner.
        const dx = t.beamEnd.x - t.x, dz = t.beamEnd.z - t.z;
        const d = Math.hypot(dx, dz) || 1, reach = Math.min(d, 15);
        take(t.x + dx / d * reach, t.z + dz / d * reach);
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
  if (hold) { tx = cam.x; tz = cam.z; td = cam.d; }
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

  if (ROLE === 'scope') { Scope.draw(dt); return; }
  if (ROLE === 'view') {
    View.apply(dt);
    if (View.seated()) sendViewInput(dt);
    updateStrikes(dt);
    updateParticles(dt); updateScorch(dt);
    flashLight.intensity = Math.max(0, flashLight.intensity - dt * 18);
    updateCamera(dt); updateLabels(); updateClock();
    renderReady();
    renderSpawn();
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
  for (const p of players) if (!active.includes(p)) { p.group.visible = false; p.aimRing.visible = false; p.aimDot.visible = false; p.loadRing.visible = false; p.guide.count = 0; }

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
  renderSpawn();
  syncPads(false);
  syncAim(dt);
  syncMaps(dt);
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

if (ROLE === 'scope') {
  document.body.classList.add('scope');        // just the picture: the phone page draws the rest
} else {
  loadMap('quarry');
  if (ROLE === 'view') View.boot();
  else { refreshLobby(); initNet(); }
}
requestAnimationFrame(frame);
