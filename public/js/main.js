'use strict';
// Boot, camera and the frame loop (the host's, a guest screen's, and a scope's).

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
// The closest the camera can be with all of `pts` ([x, y, z]) in the picture: off
// the edges a little, clear of the score along the top and of the key bar (keyboard.js)
// if there is one. What is nearer to the
// camera takes up more room, so the middle of the picture is not the middle of them.
const FRAME = { side: 0.92, top: 0.76, bottom: 0.88 };
function frameAll(pts, y0, least, most) {
  const s = Math.sin(PITCH), c = Math.cos(PITCH), v = Math.tan(camera.fov * Math.PI / 360);
  const a = FRAME.side * v * camera.aspect, t = FRAME.top * v, b = FRAME.bottom * v;
  let right = -1e9, left = -1e9, top = -1e9, low = -1e9;
  for (const [x, y, z] of pts) {
    const near = s * y + c * z, up = c * y - s * z;
    right = Math.max(right, x + a * near); left = Math.max(left, a * near - x);
    top = Math.max(top, up + t * near); low = Math.max(low, b * near - up);
  }
  const at = D => { const z = (c * y0 - (top - low + (b - t) * D) / 2) / s; return { z, d: D - s * y0 - c * z }; };
  let D = Math.max((right + left) / (2 * a), (top + low) / (t + b));
  D += (clamp(at(D).d, least, most) - at(D).d) / (1 + c * (b - t) / (2 * s));
  return { x: (right - left) / 2, ...at(D) };
}
const _pts = [];
function updateCamera(dt) {
  let tx = 0, tz = 0, ty = 0, td = Math.max(ARENA * 1.7, DEEP * 2.3), hold = false;
  const list = focusList();
  if (list && list.length) {
    _pts.length = 0;
    const take = (x, y, z, r) => { _pts.push([x - r, y, z - r], [x + r, y, z - r], [x - r, y, z + r], [x + r, y, z + r]); };
    for (const t of list) {
      take(t.x, t.y, t.z, list.length > 1 ? 5 : 14); ty += t.y;
      if (!t.alive) continue;
      // The artillery ring is what is being aimed, so it stays in the picture.
      const ring = t.aimRing && t.aimRing.visible ? t.aimRing : t.loadRing && t.loadRing.visible ? t.loadRing : null;
      if (ring) {
        if (mouseDriven(t)) hold = true; else take(ring.position.x, ring.position.y, ring.position.z, 3);
      } else if (t.beam && t.beam.visible) {
        // Keep part of each player's aim line in frame - shooting at something off
        // the edge of the screen is no fun. Only part of it, though: pulling the
        // whole of a long line into shot would hold the camera wide open even
        // when every tank is in one corner.
        const dx = t.beamEnd.x - t.x, dz = t.beamEnd.z - t.z;
        const d = Math.hypot(dx, dz) || 1, reach = Math.min(d, 15);
        take(t.x + dx / d * reach, t.y, t.z + dz / d * reach, 2);
      }
    }
    ty /= list.length;
    if (rule().focus) for (const [x, y, z, r] of rule().focus()) take(x, y, z, r);
    // Wide enough to hold the whole arena when the round is spread across it,
    // because the point of framing everybody is that nobody falls off the edge -
    // and close enough to be worth watching when they are all in one corner.
    ({ x: tx, z: tz, d: td } = frameAll(_pts, ty, 26, ARENA * 3.6));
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
Picture.on((kind, why) => { if (why === 'stopped') feedText('Graphics card stopped. Simpler picture for now', '#ffb04a'); });
let last = performance.now(), scoreT = 0;
function frame(now) {
  requestAnimationFrame(frame);
  if (now - last < 9.5) return;                // a 120 Hz screen or faster: every other one is plenty
  const dt = Math.min(0.05, (now - last) / 1000); last = now;

  Picture.tick(ROLE === 'scope' ? !Scope.awake() : phase !== 'play');
  if (ROLE === 'scope') { Scope.draw(dt); return; }
  if (ROLE === 'view') {
    View.apply(dt);
    if (View.seated()) sendViewInput(dt); else Keys.done();
    Keys.update(dt);
    updateStrikes(dt); updateHoles(dt);
    if (rule().draw) rule().draw(dt);
    updateParticles(dt); updateScorch(dt);
    flashLight.intensity = Math.max(0, flashLight.intensity - dt * 18);
    updateCamera(dt); updateLabels(); updateClock();
    renderReady();
    renderSpawn();
    renderer.render(scene, camera);
    return;
  }

  stepMatch(dt, now, p => updateAimGuide(p, p.alive && (p.kind === 'cpu' ? p.laser : !p.screen)));
  Keys.done(); Keys.update(dt);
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
  sendMatch(dt);
  renderer.render(scene, camera);
}

// ---------------- Boot ----------------
$('#joinScreenBtn')?.addEventListener('click', () => { location.search = '?join'; });
// Everybody with a picture of their own is another page, and a game of its own. Whoever is
// in here already would lose this one, so then it takes two clicks.
$('#ownView')?.addEventListener('click', e => {
  const el = e.currentTarget, note = el.querySelector('i'), was = note.textContent;
  if (el.classList.contains('sure') || !players.some(p => p.kind === 'pad' && p.connected)) return;
  e.preventDefault();
  el.classList.add('sure'); note.textContent = 'That closes this room for those who are in it. Click again to go';
  setTimeout(() => { el.classList.remove('sure'); note.textContent = was; }, 5000);
});
addEventListener('keydown', () => { if (actx && actx.state === 'suspended') initAudio(); });
$('#vjOwn')?.addEventListener('click', () => View.own());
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
