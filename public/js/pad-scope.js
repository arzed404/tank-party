'use strict';
// Looking down the sniper's scope, on the phone. The picture is the game itself,
// drawn in a frame laid under this (js/scope.js) from the same stream a second
// screen gets. The left stick turns and tilts the gun while the hull stays put,
// FIRE is on the right with the reload running round its rim, and the way out is
// in the top corner. On the big screen the aim line is gone for as long as it is open.

const Sight = (() => {
  const DEG = Math.PI / 180;
  const TURN = 72 * DEG, TILT = 30 * DEG;       // radians a second with the stick right over
  const FINE = 2.2;                             // how gently it starts: half way over is a fifth of the speed
  const DEAD = 0.07, STICKY = 0.55;             // it slows down with somebody under the crosshair
  const box = $('#scope'), btn = $('#scopeBtn'), fireBtn = $('#scopeFire');
  const read = { who: $('#scopeRead b'), at: $('#scopeRead span') };
  let frame = null, eye = null, failed = false, asked = '', loadT = 0;
  let on = false, sure = false, waited = 0, hp = 1;
  let yaw = 0, pitch = 0, vx = 0, vy = 0, sent = '', sentAt = 0;
  let seen = null;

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
  function broken() {
    failed = true; eye = null;
    if (frame) { frame.remove(); frame = null; }
    if (on) { close(); showPickup({ name: 'No scope', does: 'This phone cannot draw it', css: '#ff8a5c' }); }
    btn.hidden = true;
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
    yaw = live.tr; pitch = elevDeg * DEG;        // starts where the gun already points
    vx = vy = 0; sent = '';
    box.classList.add('wait'); box.classList.remove('off', 'foe', 'hit', 'down', 'hurt');
    raw('{"t":"scope","on":1}');
    if (eye) eye.wake(true);
    buzz(15);
  }
  function close() {
    if (!on) return;
    on = false;
    box.classList.add('off'); box.classList.remove('wait');
    stick.drop(); vx = vy = 0; trigger(false);
    if (eye) eye.wake(false);
    raw('{"t":"scope","on":0}');
  }
  // Called whenever the big screen says how things stand.
  function sync() {
    const s = state, sniper = s.wp === 'sniper' && !failed;
    btn.hidden = !sniper;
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
    const calm = seen && seen.foe ? STICKY : 1;
    yaw = wrap(yaw - vx * TURN * calm * dt);     // to the right on the screen is anticlockwise from above
    pitch = clamp(pitch + vy * TILT * calm * dt, -CFG.scopeDown, CFG.scopeUp);
    aim(false);
    if (eye) seen = eye.look(yaw, pitch);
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
    const deg = Math.round(pitch / DEG), at = `${Math.round(seen.range)} m \u00b7 ${deg > 0 ? '+' : ''}${deg}\u00b0`;
    if (read.at.textContent !== at) read.at.textContent = at;
    if (read.who.textContent !== seen.who) { read.who.textContent = seen.who; read.who.style.color = seen.color; }
  }

  return { load, open, close, sync, feed, hit, tick, isOpen: () => on, at: () => ({ yaw, pitch }) };
})();
