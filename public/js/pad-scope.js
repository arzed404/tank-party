'use strict';
// Looking down the sniper's scope, on the phone. The picture is the game itself,
// drawn in a frame laid under this (js/scope.js) from the same stream a second
// screen gets. The left stick turns and tilts the gun while the hull stays put,
// two fingers pinch the picture closer, FIRE is on the right with the reload
// running round its rim, and the way out is in the top corner. On the big screen
// the aim line is gone for as long as it is open.

const Sight = (() => {
  const DEG = Math.PI / 180;
  const TURN = 150 * DEG, TILT = 62 * DEG;      // radians a second with the stick right over, zoomed out
  const EASE = 0.85;                            // and how much slower that gets the closer the picture is
  const FINE = 2.2;                             // how gently it starts: half way over is a fifth of the speed
  const DEAD = 0.07, STICKY = 0.55;             // it slows down with somebody under the crosshair
  const box = $('#scope'), btn = $('#scopeBtn'), fireBtn = $('#scopeFire');
  const read = { who: $('#scopeRead b'), at: $('#scopeRead span') }, note = $('#toast');
  let frame = null, eye = null, failed = false, asked = '', loadT = 0;
  let on = false, sure = false, waited = 0, hp = 1;
  let yaw = 0, pitch = 0, vx = 0, vy = 0, sent = '', sentAt = 0;
  let seen = null;
  const CLOSEST = 6, TWITCH = 14, TOGETHER = 250;     // the most zoom; how far a finger has to move to mean it; and two fingers down at once, in ms
  let zoom = 1, pinch = null, pinched = store.get('tp_pinched') === '1';
  const fingers = new Map();                    // every finger on the picture, buttons aside

  // ---- the picture ----
  // It takes a moment to load, so it is fetched as soon as the sniper is picked,
  // and shown each new arena while everybody is still choosing guns.
  function load() {
    if (frame || failed) return;
    frame = document.createElement('iframe');
    frame.tabIndex = -1; frame.setAttribute('aria-hidden', 'true');
    frame.src = './?screen&scope=1';
    frame.addEventListener('load', () => {
      try { eye = frame.contentWindow.Scope || null; } catch (e) { eye = null; }
      if (!eye) { broken(); return; }
      if (on) eye.wake(true);
      asked = ''; askWorld();                    // whatever was sent before now had nobody to read it
    });
    $('#glass').prepend(frame);
  }
  // One more button in the column, which then has to budget its height.
  function offer(yes) { btn.hidden = !yes; btn.parentElement.classList.toggle('scoped', yes); }
  function broken() {
    failed = true; eye = null;
    if (frame) { frame.remove(); frame = null; }
    if (on) { close(); showPickup({ name: 'No scope', does: 'This phone cannot draw it', css: '#ff8a5c' }); }
    offer(false);
  }
  function askWorld() {
    if (!eye || !state.map || state.map === asked) return;
    asked = state.map;
    raw('{"t":"need"}');
  }
  function feed(data) {
    if (!eye) return;
    try { eye.feed(data); } catch (e) { noteErr('scope: ' + (e && e.message)); broken(); }
  }

  // ---- in and out ----
  const allowed = s => s.wp === 'sniper' && s.alive && (s.phase === 'play' || s.phase === 'lobby');
  function open() {
    if (on || failed || !allowed(state)) return;
    StrikeMap.close();
    moveStick.drop(); aimStick.drop(); clearAim();
    load();
    on = true; sure = false; waited = 0; seen = null; hp = state.hp ?? 1;
    yaw = live.tr; pitch = live.tilt;            // starts where the gun already points
    vx = vy = 0; sent = '';
    fingers.clear(); pinch = null; setZoom(1);   // and zoomed right out
    box.classList.add('wait'); box.classList.remove('off', 'foe', 'hit', 'down', 'hurt');
    box.append(note);                            // what there is to say is said in here, not behind it
    raw('{"t":"scope","on":1}');
    if (eye) eye.wake(true);
    buzz(15);
  }
  function close() {
    if (!on) return;
    on = false;
    box.classList.add('off'); box.classList.remove('wait');
    $('#overlay').before(note);
    stick.drop(); vx = vy = 0; trigger(false);
    fingers.clear(); pinch = null;
    if (eye) eye.wake(false);
    raw('{"t":"scope","on":0}');
  }
  // Called whenever the big screen says how things stand.
  function sync() {
    const s = state, sniper = s.wp === 'sniper' && !failed;
    offer(sniper);
    clearTimeout(loadT);
    if (sniper && (allowed(s) || s.phase === 'ready' || s.phase === 'intro' || s.rsp)) loadT = setTimeout(() => { load(); askWorld(); }, 250);
    if (!on) return;
    if (s.scope) sure = true;
    if (!allowed(s) || (sure && !s.scope)) { close(); return; }
    if (s.hp < hp - 0.001) flashOn('hurt');
    hp = s.hp;
    $('#scopeHp b').style.width = Math.max(0, hp * 100) + '%';
  }
  function flashOn(cls) { box.classList.remove(cls); void box.offsetWidth; box.classList.add(cls); }
  // One of ours landed.
  function hit(killed) { if (on) { box.classList.remove('hit', 'down'); flashOn(killed ? 'down' : 'hit'); } }

  // ---- the controls ----
  btn.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); });      // not a touch on the aim dial
  btn.addEventListener('click', open);
  $('#scopeExit').addEventListener('click', () => { buzz(10); close(); });
  const stick = makeStick($('#scopeStick'), R, (dx, dy, d) => {
    const m = clamp((Math.min(1, d / R) - DEAD) / (1 - DEAD), 0, 1) ** FINE;
    vx = d ? dx / d * m : 0; vy = d ? -dy / d * m : 0;
  }, () => { vx = vy = 0; });

  // ---- pinch to zoom ----
  // Two fingers anywhere but on a button. The one on the stick counts as well, but
  // it goes on steering until the other has clearly moved: a second thumb coming
  // to rest on the glass must not take the gun out of the first one's hands.
  // When one of the two lifts, a thumb left on the stick has it back at once.
  const apart = () => { const [a, b] = fingers.values(); return Math.max(24, Math.hypot(a.x - b.x, a.y - b.y)); };
  const strayed = f => Math.hypot(f.x - f.x0, f.y - f.y0);
  function startPinch() { stick.drop(); pinch = { d: apart(), z: zoom }; }
  function setZoom(z) {
    zoom = clamp(z, 1, CLOSEST);
    // Pinching on past either end is not saved up: turning back works at once.
    if (pinch && zoom !== z) pinch = { d: apart(), z: zoom };
    box.classList.toggle('tip', !pinched);
    if (zoom > 1.15 && !pinched) { pinched = true; store.set('tp_pinched', '1'); box.classList.remove('tip'); }
  }
  // All of this listens on the way down, so it hears about a finger before the stick does.
  box.addEventListener('pointerdown', e => {
    if (!on || e.target.closest('button')) return;
    e.preventDefault();
    if (fingers.size > 1) { e.stopPropagation(); return; }
    const first = [...fingers.values()][0], now = performance.now();
    fingers.set(e.pointerId, { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, at: now, steers: !!e.target.closest('#scopeStick') });
    if (!first) return;
    e.stopPropagation();                        // the second finger never takes the stick
    if (stick.id === null || (now - first.at < TOGETHER && strayed(first) < TWITCH)) startPinch();
  }, true);
  box.addEventListener('pointermove', e => {
    const f = fingers.get(e.pointerId);
    if (!f) return;
    f.x = e.clientX; f.y = e.clientY;
    if (fingers.size < 2) return;
    if (!pinch) { if (e.pointerId === stick.id || strayed(f) < TWITCH) return; startPinch(); }
    setZoom(pinch.z * apart() / pinch.d);
  }, true);
  for (const type of ['pointerup', 'pointercancel']) box.addEventListener(type, e => {
    if (!fingers.delete(e.pointerId) || !pinch) return;
    pinch = null;
    for (const [id, f] of fingers) if (f.steers && stick.id === null) try { stick.take({ pointerId: id, clientX: f.x, clientY: f.y }); } catch (err) {}
  }, true);
  box.addEventListener('wheel', e => { e.preventDefault(); if (on) setZoom(zoom * Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0015))); }, { passive: false });

  let held = null;
  function trigger(down) {
    if (!down) held = null;
    if (down === !!input.f) return;
    if (down) aim(true);                        // the crosshair as it is this instant, then the shot
    input.f = down ? 1 : 0;
    fireBtn.classList.toggle('held', down);
    pushInput(true);
  }
  fireBtn.addEventListener('pointerdown', e => { e.preventDefault(); if (!on || held !== null) return; held = e.pointerId; fireBtn.setPointerCapture(held); buzz(10); trigger(true); });
  for (const type of ['pointerup', 'pointercancel']) fireBtn.addEventListener(type, e => { if (e.pointerId === held) trigger(false); });

  function aim(now) {
    const s = `z,${Math.round(yaw * 1000)},${Math.round(pitch * 1000)}`, t = performance.now();
    if (s === sent || (!now && t - sentAt < 33)) return;
    sent = s; sentAt = t; raw(s);
  }

  function tick(dt) {
    if (!on) return;
    const pace = (seen && seen.foe ? STICKY : 1) / zoom ** EASE;
    yaw = wrap(yaw - vx * TURN * pace * dt);     // to the right on the screen is anticlockwise from above
    pitch = clamp(pitch + vy * TILT * pace * dt, -CFG.scopeDown, CFG.scopeUp);
    aim(false);
    if (eye) seen = eye.look(yaw, pitch, zoom);
    const ready = !!seen && seen.live;
    box.classList.toggle('wait', !ready);
    waited = ready ? 0 : waited + dt;
    if (waited > 8) { close(); showPickup({ name: 'No picture', does: 'The scope did not open. Try again', css: '#ff8a5c' }); return; }
    // The ring round FIRE fills as the next shell goes in.
    const w = WEAPONS.sniper, cool = Math.max(0, live.cool - (performance.now() - live.at) / 1000);
    fireBtn.style.setProperty('--p', (1 - clamp(cool / w.reload, 0, 1)).toFixed(3));
    fireBtn.classList.toggle('cool', cool > 0);
    if (!ready) return;
    box.classList.toggle('foe', seen.foe);
    const deg = Math.round(pitch / DEG), at = `${Math.round(seen.range)} m \u00b7 ${deg > 0 ? '+' : ''}${deg}\u00b0 \u00b7 ${zoom.toFixed(1)}\u00d7`;
    if (read.at.textContent !== at) read.at.textContent = at;
    if (read.who.textContent !== seen.who) { read.who.textContent = seen.who; read.who.style.color = seen.color; }
  }

  return { load, open, close, sync, feed, hit, tick, isOpen: () => on, at: () => ({ yaw, pitch, zoom }) };
})();
