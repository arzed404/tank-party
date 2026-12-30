'use strict';
// Two thumbs on a phone that plays. The left one drives: a stick that turns up
// wherever it comes down, pushed the way you want to go as you see it. The right
// one looks: dragging anywhere else turns the turret, and the gun points where
// you look. FIRE can be dragged as well, so the thumb on it goes on aiming.
// Holding it with artillery puts up a ring to drag, and letting go is the shot.
// Down the sniper's scope both go on doing what they did, and two fingers zoom; and so
// they do with the camera at the cannon's shoulder. At a computer the keys and the mouse
// do all of this, through the same calls (play-keys.js).

// Where this player is looking: the heading, how high the camera rides over the
// tank, how far out the artillery's ring is, the tilt of the barrel while it is held by
// hand, and the zoom of the scope.
const Eye = { yaw: 0, el: Cam.LEVEL, dist: 20, pitch: 0, zoom: 1 };

const Thumbs = (() => {
  const DEG = Math.PI / 180;
  const R = 52, DEAD = 0.13;                             // the stick: its reach in pixels, and the bit in the middle that is nothing
  const TURN = 0.3 * DEG, RISE = 0.16 * DEG;             // radians for every pixel a finger is dragged
  const STICKY = 0.62;                                   // and how much of that is left with an enemy in the sights
  const EDGE = 20, SWEEP = 125 * DEG;                    // out of screen to drag across: it goes on turning by itself
  const GLASS = { drag: 0.15 * DEG, ease: 0.85, sticky: 0.7, closest: 6 };
  const SHOULDER = 0.62;                                 // and of that, with the camera at the gun's shoulder
  const TWITCH = 14;                                     // how far a finger strays before it means it
  const el = { stick: $('#stick'), knob: $('#stick i'), fire: $('#fire'), fix: $('#fix'), ads: $('#ads'), jets: $('#jets'), nope: $('#nope'), tip: $('#tip'), banner: $('#banner'), glass: $('#glass'), zoom: $('#zoomBtn') };

  const held = new Map();                                // every finger on the picture or on FIRE
  const st = { f: null, x: 0, y: 0, sx: 0, sy: 0, m: 0 };
  // `aims`: the barrel is held by hand. `scoped`: and it is the sniper's, through the glass.
  let trig = null, tapped = false, lob = false, shot = null, aims = false, scoped = false, pinch = null, kick = 0, wasCool = 0;

  const live = () => { const p = mine(); return !!p && p.alive && (UI.now() === 'play' || UI.now() === 'warm') && !UI.busy(); };

  // ---------------- What people have found out for themselves ----------------
  // A line of help for each thing, until it has been done once.
  const known = new Set((memo.get('tp_knows') || '').split(','));
  function learnt(what) { if (!known.has(what)) { known.add(what); memo.set('tp_knows', [...known].join(',')); } }
  const knows = what => known.has(what);

  // ---------------- Fingers ----------------
  function take(e, on, kind) {
    e.preventDefault();
    try { on.setPointerCapture(e.pointerId); } catch (err) {}
    const f = { id: e.pointerId, kind, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t: e.timeStamp, v: 0, right: false, push: 0 };
    held.set(f.id, f);
    if (kind === 'stick') { st.f = f; st.x = f.x; st.y = f.y; lean(f); }
    return f;
  }
  // The left side is the stick's, all of it on its side and the lower half upright.
  const stickSide = e => e.clientX < Safe.w * 0.45 && (Safe.w > Safe.h || e.clientY > Safe.h * 0.52);
  canvas.addEventListener('pointerdown', e => {
    if (!live()) return;
    if (atDesk()) { if (e.pointerType === 'mouse') return; Desk.leave(); }           // a laptop whose screen can be touched, and is
    const f = take(e, canvas, stickSide(e) && !st.f ? 'stick' : 'look');
    if (scoped) mayPinch(f);
  });
  addEventListener('pointermove', e => {
    const f = held.get(e.pointerId);
    if (!f) return;
    const dx = e.clientX - f.x, dy = e.clientY - f.y, ms = Math.max(4, e.timeStamp - f.t);
    f.x = e.clientX; f.y = e.clientY; f.t = e.timeStamp;
    if (pinch && pinch.of.includes(f)) stretch(); else if (f.kind === 'stick') lean(f); else if (!pinch) drag(f, dx, dy, ms);
  });
  function lift(e) {
    const f = held.get(e.pointerId);
    if (!f) return;
    held.delete(f.id);
    if (pinch && pinch.of.includes(f)) {
      // Whichever finger is left has its old job back, from where it is now.
      const other = pinch.of.find(q => q !== f); pinch = null;
      if (other.kind === 'stick') { st.f = other; st.x = other.x; st.y = other.y; lean(other); }
    }
    if (f === st.f) rest();
    if (f === trig) release(e.type === 'pointerup');
  }
  addEventListener('pointerup', lift); addEventListener('pointercancel', lift);
  // Everything let go of at once: the tank is gone, or something has opened over it.
  // `driving`: all but the stick, for when the way they look changes and nothing else.
  function drop(driving) {
    const f = driving && st.f;
    held.clear(); pinch = null; if (f) held.set(f.id, f); else rest();
    trig = null; tapped = false; shot = null; endLob(false);
    el.fire.classList.remove('held');
    say(true);
  }
  addEventListener('blur', () => drop());

  // ---------------- The stick ----------------
  function rest() { st.f = null; st.sx = st.sy = st.m = 0; st.x = Safe.l + 84; st.y = Safe.h - Safe.b - 82; paintStick(0, 0); }
  function lean(f) {
    let dx = f.x - st.x, dy = f.y - st.y, d = Math.hypot(dx, dy);
    // A thumb that has slid past the rim takes the stick along, so turning back works at once.
    if (d > R * 1.3) { const k = 1 - R * 1.3 / d; st.x += dx * k; st.y += dy * k; dx -= dx * k; dy -= dy * k; d = R * 1.3; }
    const out = Math.min(1, d / R);
    st.sx = d ? dx / d : 0; st.sy = d ? -dy / d : 0;
    st.m = c01((out - DEAD) / (0.86 - DEAD));
    paintStick(st.sx * out * R, -st.sy * out * R);
    if (st.m > 0.5) learnt('drive');
  }
  function paintStick(kx, ky) {
    el.stick.style.transform = `translate(${st.x.toFixed(1)}px,${st.y.toFixed(1)}px)`;
    el.knob.style.transform = `translate(${kx.toFixed(1)}px,${ky.toFixed(1)}px)`;
    el.stick.classList.toggle('on', !!st.f);
  }

  // Pushed with keys: right and up on the screen.
  function push(x, y) {
    if (st.f) return;
    const d = Math.hypot(x, y);
    st.sx = d ? x / d : 0; st.sy = d ? y / d : 0; st.m = d ? 1 : 0;
  }

  // ---------------- Looking about ----------------
  // Round by `a`, and up by `up`: the camera behind the tank, or the gun itself.
  function turn(a, up) {
    Eye.yaw = wrap(Eye.yaw + a);
    if (aims) Eye.pitch = clamp(Eye.pitch + up, -CFG.scopeDown, CFG.scopeUp); else Eye.el = clamp(Eye.el - up, Cam.LOW, Cam.HIGH);
  }
  // The artillery's ring, so many times as far out.
  function reach(times) { const [near, far] = lobReach(); Eye.dist = clamp(Eye.dist * times, near, far); }
  function zoom(times) { Eye.zoom = clamp(Eye.zoom * times, 1, GLASS.closest); }
  // Slow drags are for lining up and quick ones for turning round, so the same
  // number of pixels is worth more the faster it goes by.
  function drag(f, dx, dy, ms) {
    f.v += (Math.hypot(dx, dy) / ms * 1000 - f.v) * 0.4;
    if (Math.abs(dx) > 0.4) f.right = dx > 0;
    const quick = lerp(0.72, 1.5, smooth(c01((f.v - 80) / 1000))), k = UI.sens(), foe = Hud.onFoe();
    if (f === trig && lob) {
      // The ring goes with the thumb: round with it, and out and in.
      Eye.yaw = wrap(Eye.yaw - dx * TURN * 0.85 * k);
      reach(Math.exp(-dy * 0.0078 * k));
      const b = el.nope.getBoundingClientRect(), over = Math.hypot(f.x - b.left - b.width / 2, f.y - b.top - b.height / 2) < b.width * 0.75;
      if (over !== el.nope.classList.contains('over')) { el.nope.classList.toggle('over', over); if (over) buzz(12); }
    } else if (scoped) {
      const g = GLASS.drag * quick * k * (foe ? GLASS.sticky : 1) / Eye.zoom ** GLASS.ease;
      turn(-dx * g, -dy * g);
    } else {
      const g = TURN * quick * k * (foe ? STICKY : 1);
      if (aims) turn(-dx * g * SHOULDER, -dy * g * SHOULDER * 0.7); else turn(-dx * g, -dy * RISE * k);
    }
    if (f.kind === 'look' && Math.abs(f.x - f.x0) > 60) learnt('look');
  }

  // ---------------- FIRE ----------------
  el.fire.addEventListener('pointerdown', e => {
    e.preventDefault();
    if (live() && !trig) squeeze(take(e, el.fire, 'fire'));
  });
  // `by`: the finger on it, or whatever stands in for one.
  function squeeze(by) {
    if (!live() || trig) return;
    trig = by;
    el.fire.classList.add('held'); buzz(8);
    const p = mine();
    if (weaponOf(p).charge) startLob(p); else tapped = true;
    if (p.undead) learnt(atDesk() ? 'kLeap' : 'leap');
    say(true);
  }
  function release(meant) {
    trig = null;
    el.fire.classList.remove('held');
    if (lob) endLob(meant && !el.nope.classList.contains('over'));
    say(true);
  }
  // The ring starts out on whoever is straight ahead and in plain sight.
  function startLob(p) {
    const [near, far] = lobReach();
    let err = 12 * DEG;
    for (const q of liveTanks()) {
      if (!q.alive || !isEnemy(p, q) || !Hud.knows(q)) continue;
      const e = Math.abs(wrap(angleTo(p, q) - Eye.yaw));
      if (e < err) { err = e; Eye.dist = clamp(Math.hypot(q.x - p.x, q.z - p.z), near, far); }
    }
    // Or just behind the ball, so that it goes the way they are looking.
    if (rule().aims) for (const q of rule().aims()) if (Math.abs(wrap(angleTo(p, q) - Eye.yaw)) < 16 * DEG) Eye.dist = clamp(Math.hypot(q.x - p.x, q.z - p.z) - q.r - 0.4, near, far);
    lob = true;
    document.body.classList.add('lobbing'); show(el.nope, true); el.nope.classList.remove('over');
  }
  function endLob(go) {
    if (!lob) return;
    lob = false;
    document.body.classList.remove('lobbing'); show(el.nope, false);
    if (go) { shot = { ang: Eye.yaw, dist: Eye.dist }; learnt(atDesk() ? 'kLob' : 'lob'); }
  }
  // Not this one: the shell stays where it is, and the trigger has done nothing.
  function callOff() { endLob(false); trig = null; el.fire.classList.remove('held'); say(true); }

  // ---------------- The other buttons ----------------
  // They act the moment they are touched, and some are gone before the finger lifts.
  // The click that may still come of it is theirs, not that of whatever lay beneath.
  let spent = null, spentAt = -1e9;
  const press = (b, f) => b.addEventListener('pointerdown', e => {
    e.preventDefault(); spent = e.pointerId; spentAt = performance.now();
    if (live()) { buzz(12); f(); }
  });
  for (const type of ['pointerup', 'pointercancel']) addEventListener(type, e => { if (e.pointerId === spent) { spent = null; spentAt = performance.now(); } }, true);
  addEventListener('click', e => { if (performance.now() - spentAt < 450) { e.stopPropagation(); e.preventDefault(); } }, true);
  press(el.nope, () => { endLob(false); say(true); });                                      // a finger to spare can call the shot off too
  function fix() { const p = mine(); if (p.cd.h <= 0 && p.hp >= 0.999) UI.toast('No damage', 'Keep it for when you need it', '#4fdc8a', 1.2); else Do.fix(); }
  press(el.fix, fix);
  press(el.ads, () => scope(!aims));
  press($('#adsOut'), () => scope(false));
  press(el.jets, () => { drop(); Plan.open(); });
  press(el.zoom, () => { Eye.zoom = Eye.zoom < 1.5 ? 2 : Eye.zoom < 3.5 ? 4 : 1; learnt('zoom'); });

  // ---------------- Aiming down the gun ----------------
  // Through the sniper's scope, or from beside the cannon's barrel.
  function scope(on) {
    const p = mine(), glass = on && !!p && weaponOf(p).sight === 'glass';
    if (on === aims || (on && (!p || !live() || !weaponOf(p).sight))) return;
    if (on) { Eye.yaw = wrap(p.h + p.tr); Eye.pitch = 0; Eye.zoom = 1; learnt((atDesk() ? 'kScope' : 'scope') + (glass ? '' : '2')); }       // where the gun points already, and zoomed right out
    // At the shoulder nothing else changes, so a thumb that is firing or looking goes on with it.
    if (glass || scoped) drop(true);
    aims = on; scoped = glass;
    document.body.classList.toggle('scoped', glass); show(el.glass, glass);
    document.body.classList.toggle('shoulder', on && !glass);
    el.glass.classList.toggle('new', glass && !known.has('zoom'));
    Do.scope(on); say(true);
  }
  // Two fingers on the same side of the picture are a pinch. One on each side is somebody
  // driving and aiming, and so is a second one next to a thumb that is busy steering.
  function mayPinch(f) {
    const near = q => stickSide({ clientX: q.x0, clientY: q.y0 }) === stickSide({ clientX: f.x0, clientY: f.y0 });
    const other = [...held.values()].find(q => q !== f && q.kind !== 'fire' && near(q));
    if (!other || pinch || (other === st.f && Math.hypot(other.x - other.x0, other.y - other.y0) > TWITCH && st.m > 0)) return;
    if (other === st.f) rest();
    pinch = { of: [other, f], d: apart(other, f), z: Eye.zoom };
  }
  const apart = (a, b) => Math.max(24, Math.hypot(a.x - b.x, a.y - b.y));
  function stretch() {
    const want = pinch.z * apart(...pinch.of) / pinch.d;
    Eye.zoom = clamp(want, 1, GLASS.closest);
    if (want !== Eye.zoom) { pinch.d = apart(...pinch.of); pinch.z = Eye.zoom; }               // past either end nothing is saved up
    if (Eye.zoom > 1.15) learnt('zoom');
  }

  // ---------------- What comes of it ----------------
  // The way the stick is pushed, on the ground: up is where you look, or up on the strike map.
  const way = () => wrap((Plan.isOpen() ? Plan.yaw() : Eye.yaw) - Math.atan2(st.sx, st.sy));
  // For the tank itself, or for this phone's own idea of it (play-own.js).
  function drive(q) { return st.m && live() ? steer(q, way(), st.m) : { move: 0, turn: 0 }; }
  function gun(p) {
    const s = shot; shot = null;
    if (weaponOf(p).charge) return { fire: false, aim: Eye.yaw, lob: lob ? { ang: Eye.yaw, dist: Eye.dist } : null, shot: s };
    const fire = live() && (!!trig || tapped), press = tapped;
    if (!allButLoaded(p)) tapped = false;
    return { fire, press, aim: Eye.yaw };
  }
  // On the phone that runs the game this is one of its seats.
  localSeats.touch = p => {
    if (!aims || !p.scope) return { ...drive(p), ...gun(p), lock: false };
    p.scope.yaw = Eye.yaw; p.scope.pitch = Eye.pitch;
    return { ...drive(p), ...gun(p), aim: null, lock: false };
  };
  // And in somebody else's game it is sent: thirty times a second at the most, and
  // once a second at the least, in case the other side has started over since.
  let sent = '', sentF = 0, sentAt = 0, sentZ = '';
  function say(now) {
    if (Room.as !== 'guest' || !View.seated()) return;
    const t = performance.now();
    if (!now && t - sentAt < 32) return;
    if (aims) {
      const z = `z,${Math.round(Eye.yaw * 1000)},${Math.round(Eye.pitch * 1000)}`;
      if (z !== sentZ) { sentZ = z; sentAt = t; View.sendInput(z); }
    } else sentZ = '';
    const go = st.m && live(), a = go ? way() : 0, f = trig || lob ? 1 : 0;
    const s = `j,${go ? Math.round(Math.sin(a) * st.m * 100) : 0},${go ? Math.round(-Math.cos(a) * st.m * 100) : 0},${Math.round(Eye.yaw * 1000)},${f},${lob ? Math.round(Eye.dist * 10) : 0}`;
    if (s !== sent || t - sentAt > 1000) { sent = s; sentAt = t; View.sendInput(s); }
  }

  // Facing forward, to begin with: a new tank, or a new round.
  function face(yaw) { Eye.yaw = yaw; Eye.el = Cam.LEVEL; Eye.pitch = 0; shot = null; }

  // ---------------- Every frame ----------------
  // Before anything moves: whatever is still being pushed.
  function tick(dt) {
    const p = mine(), on = live();
    if (!on && (held.size || trig || lob)) drop();
    if (aims && (!p || !p.alive || !on && !UI.busy() || (Room.as === 'host' && !p.scope) || weaponOf(p).sight !== (scoped ? 'glass' : 'shoulder'))) scope(false);
    if (!on) { say(false); return; }
    for (const f of held.values()) {
      if (f.kind === 'stick' || pinch) continue;
      f.push = f.x > Safe.w - EDGE && f.right ? Math.min(1, f.push + dt * 5) : 0;
      if (f.push) Eye.yaw = wrap(Eye.yaw - SWEEP * f.push * UI.sens() * dt * (lob ? 0.45 : scoped ? 0.3 / Eye.zoom : aims ? SHOULDER : 1));
    }
    say(false);
  }
  // After it: how the buttons look.
  function paint(dt) {
    const p = mine();
    kick = Math.max(0, kick - dt * 3.2);
    if (!p) return;
    if (p.cool > wasCool + 0.2 && p.alive && !reduceMotion) kick = 1;
    wasCool = p.cool;
    const w = weaponOf(p), cd = p.cd.h, total = AB.h.total;
    gauge(el.fire, c01(1 - p.cool / w.reload)); el.fire.classList.toggle('cool', p.cool > 0.02);
    show(el.ads, !!w.sight); el.ads.classList.toggle('on', aims); show(el.jets, p.strike && phase === 'play');
    show(el.fix, mendable(p));
    const ic = p.undead ? '#i-leap' : '#i-fire';
    if (el.fire._ic !== ic) { el.fire._ic = ic; el.fire.querySelector('.ic use').setAttribute('href', ic); }
    gauge(el.fix, c01(1 - cd / total));
    const c = el.fix.classList;
    c.toggle('wait', cd > 0); c.toggle('full', cd <= 0 && p.hp >= 0.999); c.toggle('go', cd <= 0 && p.hp < 0.999); c.toggle('need', cd <= 0 && p.hp < 0.45);
    put(el.fix.lastElementChild, cd > 0 ? String(Math.ceil(cd)) : '');
    if (scoped) put(el.zoom, Eye.zoom.toFixed(1).replace('.0', '') + '×');
    put(el.tip, advice(p, w)); show(el.tip, el.tip._was !== '' && el.banner.hidden);
  }
  function gauge(b, v) { const s = (v * 100).toFixed(1); if (b._p !== s) { b._p = s; b.style.setProperty('--p', s); } }
  function advice(p, w) {
    if (!live() || phase === 'intro' || !$('#toast').hidden) return '';
    if (atDesk()) return Desk.advice(p, w);
    if (p.undead) return known.has('leap') ? '' : 'Tap the claws to leap at somebody.';
    if (lob) return known.has('lob') ? '' : 'Drag the ring. Let go to fire.';
    if (!known.has('drive') || !known.has('look')) return 'Left thumb drives. Drag on the right to aim.';
    if (w.charge && !known.has('lob')) return 'Hold Fire, drag the ring, let go.';
    if (w.sight === 'glass' && !known.has('scope')) return 'Tap the crosshair for the scope.';
    if (w.sight === 'shoulder' && !known.has('scope2')) return 'Tap the crosshair to aim along the barrel.';
    return '';
  }

  // A page that slides about, zooms or goes back a page under two thumbs is no use to anybody.
  for (const type of ['gesturestart', 'gesturechange', 'contextmenu', 'dblclick']) document.addEventListener(type, e => { if (!atDesk() || !e.target.closest || !e.target.closest('input')) e.preventDefault(); });
  addEventListener('touchstart', e => { if (e.cancelable && (e.target === canvas || (e.target.closest('#touch,#plan,#glass') && !e.target.closest('.btn')))) e.preventDefault(); }, { passive: false });
  addEventListener('touchmove', e => { if (e.cancelable && !e.target.closest('.scroll,input')) e.preventDefault(); }, { passive: false });

  rest();
  return { tick, paint, drive, gun, face, say, scope, drop, take, stickSide, rest, scoped: () => scoped, aiming: () => aims, lobbing: () => lob, kick: () => kick, live, stickFree: () => !st.f,
    push, turn, reach, zoom, squeeze, release, callOff, fix, learnt, knows, firing: () => !!trig };
})();
