'use strict';
// Playing at a computer: the keyboard, the mouse, and the bar along the bottom of the
// screen that says which key does what and what is ready. The main screen seats up to two
// people at its keyboard. A second screen seats one. Their tank is simulated by the host,
// so what they press goes there in the same messages a phone sends.

// ---------------- What is pressed ----------------
// Held down right now; and pressed since the game last looked. A quick tap can begin and
// end between two frames, and has to count all the same.
const keys = {}, struck = new Set();
const mouse = { px: 0, py: 0, down: false, hit: false, seen: false };
{
  const typing = () => /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName || '');
  // What the browser would scroll or search with.
  const OURS = ['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Quote', 'Slash'];
  addEventListener('keydown', e => {
    if (typing()) return;
    if (OURS.includes(e.code)) e.preventDefault();
    if (e.ctrlKey || e.metaKey || e.altKey) return;            // the browser's own shortcuts
    keys[e.code] = true;
    if (!e.repeat) struck.add(e.code);
  });
  addEventListener('keyup', e => { keys[e.code] = false; });
  addEventListener('blur', () => { for (const k in keys) keys[k] = false; mouse.down = false; struck.clear(); });
  addEventListener('pointermove', e => { mouse.px = e.clientX; mouse.py = e.clientY; mouse.seen = true; });
  canvas.addEventListener('pointerdown', e => { if (e.button === 0) { mouse.down = mouse.hit = true; initAudio(); } });
  addEventListener('pointerup', e => { if (e.button === 0) mouse.down = false; });
  canvas.addEventListener('contextmenu', e => e.preventDefault());
}
// The mouse wheel tilts a sniper's barrel, same as the raise and lower keys.
let wheel = 0;
canvas.addEventListener('wheel', e => { wheel -= Math.sign(e.deltaY); e.preventDefault(); }, { passive: false });
const TILT_RATE = 12 * Math.PI / 180, TILT_NOTCH = Math.PI / 180;

// ---------------- Where the mouse points ----------------
// On the battlefield, as a world angle from a tank.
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

// ---------------- Who sits here, and what their keys do ----------------
const Keys = (() => {
  const here = () => players.filter(p => (ROLE === 'view' ? p.mouse : p.kind === 'kb'));
  const layout = p => KB_SCHEMES[p.kbScheme || 0];
  const send = m => View.sendInput(JSON.stringify(m)), away = () => ROLE === 'view';

  const name = KeyName.of, cap = KeyName.cap;

  // With two people at one keyboard each has numbers on their own side of it. One alone
  // has 1 to 4, and the number pad as well.
  const gunKeys = p => KB_SCHEMES[p.kbScheme && here().length > 1 ? 1 : 0].guns;
  const pad = p => p.kbScheme === 1 || here().length < 2;

  // The gun can be changed until the round starts, and again once they are out. Picked at
  // any other time, it is what they come back with.
  const fixed = p => phase === 'play' && p.alive;
  const later = () => (match.respawn ? 'after you are destroyed' : 'next round');
  function choose(p, w) {
    if (!WEAPONS[w]) return;
    sfxTone(0.05, 620, 780, 0.07, 'triangle');
    if (!fixed(p)) { put(p, w); return; }
    if (w !== p.weapon) say(p, `${WEAPONS[w].name} ${later()}`); else if (p.wish) say(p, `You keep the ${WEAPONS[w].name}`);
    put(p, w, true);
    p.wish = w === p.weapon ? null : w;
  }
  function put(p, w, ahead) {
    if (!away()) { pickGun(p, w, ahead); return; }
    send({ t: 'weapon', w, q: ahead ? 1 : undefined });
    p.wish = null;
    if (!fixed(p)) p.weapon = w;
  }
  function side(p, v) { if (v !== p.team && v >= 0 && v < match.teamCount) { if (away()) send({ t: 'team', v }); else pickSide(p, v); } }
  function ready(p) { if (phase === 'ready' && !p.ready) { if (away()) send({ t: 'ready' }); else setReady(p); } }
  function spawn(p) { if (!p.alive) { if (away()) send({ t: 'spawn' }); else spawnNow(p); } }
  function repair(p) {
    if (!p.alive || (phase !== 'play' && phase !== 'lobby') || !mendable(p)) return;
    if (p.cd.h > 0) say(p, `Repair is ready in ${Math.ceil(p.cd.h)} s`);
    else if (p.hp >= 0.999) say(p, 'Nothing to repair');
    else if (away()) send({ t: 'use', k: 'h' }); else useAbility(p, 'h');
  }
  // The jets go where the pointer is when the key comes up, or without a pointer to whoever
  // the gun is facing. Escape calls it off.
  const spot = p => (layout(p).mouse ? mouseGround() : sightedSpot(p));
  function strike(p) {
    const code = layout(p).call;
    if (struck.has(code) && p.alive && phase === 'play' && strikesIn(match.mode)) { if (p.strike) p.calls = true; else say(p, 'No air strike. Drive over one first'); }
    if (!p.calls) return null;
    if (!p.strike || !p.alive || phase !== 'play' || struck.has('Escape')) { p.calls = false; return null; }
    if (keys[code]) return null;
    p.calls = false;
    const at = spot(p);
    if (!at) say(p, layout(p).mouse ? 'Point at the field with the mouse, then press it again' : 'Nobody to send it to');
    return at;
  }

  // Everything that is one press, for whoever it belongs to.
  function presses(p) {
    const s = layout(p), codes = gunKeys(p);
    WEAPON_KEYS.forEach((w, i) => { if (struck.has(codes[i]) || (pad(p) && struck.has('Numpad' + (i + 1)))) choose(p, w); });
    if (struck.has(s.ab.h)) repair(p);
    const turn = (struck.has(s.right) ? 1 : 0) - (struck.has(s.left) ? 1 : 0), go = s.fire.some(k => struck.has(k));
    if (phase === 'ready' && match.teams && !p.ready && turn) side(p, p.team + turn);
    // Fire doubles as START while the round is waiting, and as SPAWN when they are out.
    if (go && phase === 'ready' && performance.now() - asked > 600) ready(p);
    // (Not with the press that was still meant for the gun.)
    if (go && backSoon(p) && performance.now() - (up.get(p) || 0) > 350) { spawn(p); p.spent = true; }
  }
  const up = new WeakMap();                    // when each of them was last seen in one piece
  let asked = 0;                               // and when START came up
  const backSoon = p => (away() ? !p.alive && !!p.respawnT && phase === 'play' : canSpawn(p));
  // They have been looked at.
  function done() { struck.clear(); mouse.hit = false; }

  // ---------------- The bar ----------------
  const box = $('#deck'), rows = new Map(), words = new WeakMap();
  function say(p, text) { words.set(p, { text, until: performance.now() + 2200 }); }

  const tile = (cls, caps, text, c) => `<div class="tile ${cls}"${c ? ` style="--c:${c}"` : ''}>${caps}<span>${text}</span><i></i></div>`;
  // How to drive, aim and fire, in one line.
  function how(p) {
    const s = layout(p), lob = p.weapon === 'artillery';
    const drive = [s.up, s.left, s.down, s.right].map(cap).join('');
    return s.mouse ? `<span>${drive} drive</span><span><kbd>Mouse</kbd> aim</span><span><kbd>Click</kbd> ${lob ? 'hold to aim, let go to fire' : 'fire'}</span>`
      : `<span>${drive} drive</span><span>${cap('Comma')}${cap('Period')} turn the gun</span><span>${cap(s.fire[0])} ${lob ? 'hold to aim, let go to fire' : 'fire'}</span>`;
  }
  function build(p, many) {
    const s = layout(p), el = document.createElement('div'), codes = gunKeys(p);
    el.className = 'seat'; el.style.setProperty('--me', p.color);
    el.innerHTML = `<p class="word" hidden></p><p class="how">${how(p)}</p>
      <div class="tiles">${many ? `<b class="who">${esc(p.name)}</b>` : ''}${WEAPON_KEYS.map((w, i) => tile('gun', cap(codes[i]), WEAPONS[w].name, WEAPONS[w].tint)).join('')}${tile('leap', s.mouse ? '<kbd>Click</kbd>' : cap(s.fire[0]), 'Leap', WEAPONS.claws.tint)}<u></u>${tile('fix', cap(s.ab.h), 'Repair', '#6ee08c')}${tile('strike', cap(s.call), 'Air strike', pickupOf('strike').css)}${tile('lock', cap(s.lock), 'Lock', '#ffd34d')}${tile('tilt', cap(s.raise) + cap(s.lower), 'Tilt', '#7fe3ff')}${tile('shot', '', '', '#fff')}${tile('shield', '', 'Shield', pickupOf('shield').css)}${tile('speed', '', 'Speed', pickupOf('speed').css)}${tile('mic', cap('KeyV'), '', '#6ee08c')}</div>`;
    const q = c => el.querySelector('.' + c);
    return { el, codes: codes.join(), color: p.color, name: many ? p.name : '', gun: p.weapon, map: KeyName.map(), word: q('word'), how: q('how'), guns: [...el.querySelectorAll('.gun')], leap: q('leap'), fix: q('fix'), strike: q('strike'), lock: q('lock'), tilt: q('tilt'), shot: q('shot'), shield: q('shield'), speed: q('speed'), mic: q('mic') };
  }
  // Only what has changed is touched.
  const text = (el, t) => { const s = el.querySelector('span'); if (s._was !== t) { s._was = t; s.textContent = t; } };
  const state = (el, cls) => { if (el._cls !== cls) { el._cls = cls; for (const c of ['on', 'next', 'lit', 'dim']) el.classList.toggle(c, cls.includes(c)); } };
  const fill = (el, f) => { const v = Math.round(c01(f) * 50) / 50; if (el._f !== v) { el._f = v; el.style.setProperty('--f', v); } };
  const show = (el, yes) => { if (el.hidden === yes) el.hidden = !yes; };

  function paint(r, p, calm) {
    const w = weaponOf(p), next = p.wish, out = !p.alive, word = words.get(p), hint = phase === 'play' && rule().note ? rule().note(p) : null;
    const said = word && word.until > performance.now() ? word.text
      : p.calls ? `${layout(p).mouse ? 'Point at' : 'Turn the gun towards'} the target, then let go of ${name(layout(p).call)}. Esc calls it off`
        : hint ? hint.t + (hint.n === undefined ? '' : ` ${hint.n}`)
          : out && !match.respawn && phase === 'play' ? 'Out until the next round. Pick your gun for it here' : '';
    show(r.word, !!said);
    if (said && r.word.textContent !== said) r.word.textContent = said;
    show(r.how, calm);
    // (The undead have no guns, only claws.)
    show(r.leap, p.undead && !out); state(r.leap, 'on'); fill(r.leap, 1 - p.cool / w.reload);
    r.guns.forEach((el, i) => {
      show(el, !p.undead);
      const k = WEAPON_KEYS[i], mine = k === p.weapon;
      text(el, k === next ? `${WEAPONS[k].name} next` : WEAPONS[k].name);
      state(el, k === next ? 'next' : mine && !(out && next) ? 'on' : fixed(p) ? 'dim' : '');
      fill(el, mine && !out && w.reload ? 1 - p.cool / w.reload : 0);
    });
    show(r.fix, !out && mendable(p)); show(r.strike, !out && strikesIn(match.mode));
    if (!out) {
      const cd = p.cd.h, hurt = p.hp < 0.999;
      text(r.fix, cd > 0 ? `Repair ${Math.ceil(cd)}` : 'Repair');
      state(r.fix, cd > 0 ? 'dim' : hurt ? 'lit' : ''); fill(r.fix, 1 - cd / AB.h.total);
      state(r.strike, p.strike ? 'lit' : 'dim');
    }
    show(r.lock, !out && !!w.flat); state(r.lock, p.lockOn ? 'on' : ''); text(r.lock, p.lockOn ? 'Locked' : 'Lock');
    show(r.tilt, !out && !!w.elev);
    if (w.elev) { const deg = Math.round(p.elev * 180 / Math.PI); text(r.tilt, `Tilt ${deg > 0 ? '+' : deg < 0 ? '−' : ''}${Math.abs(deg)}°`); }
    const armed = p.next ? pickupOf(p.next) : p.rapid ? pickupOf('rapid') : null;
    show(r.shot, !out && !!armed);
    if (armed) { text(r.shot, p.next ? `${armed.name}: next shot` : `${armed.name}: ${p.rapid} left`); if (r.shot._c !== armed.css) { r.shot._c = armed.css; r.shot.style.setProperty('--c', armed.css); } state(r.shot, 'on'); }
    show(r.shield, !out && !!(p.shieldHold || p.shieldT > 0)); state(r.shield, 'on');
    show(r.speed, !out && p.boostT > 0); state(r.speed, 'on');
    // One microphone at one computer, once somebody has turned the voice chat on.
    const mic = Voice.mode();
    show(r.mic, mic !== 'off' && here()[0] === p); text(r.mic, mic === 'talk' ? 'Mic on' : 'Muted'); state(r.mic, mic === 'talk' ? 'on' : '');
  }

  // The ring under the pointer while a strike is being placed. It is only drawn when nobody
  // else is looking at this screen: the others are not to know where it is coming down.
  let ring = null;
  const alone = p => (away() ? players.filter(q => q.own).length < 2 : here().length < 2 && !players.some(q => q.kind === 'pad' && q.connected && !q.screen && !q.hand));
  function mark() {
    const p = here().find(q => q.calls), at = p && alone(p) ? spot(p) : null;
    if (!at) { if (ring) ring.visible = false; return; }
    if (!ring) {
      const skin = o => new THREE.MeshBasicMaterial({ color: pickupOf('strike').css, transparent: true, opacity: o, depthWrite: false, depthTest: false });
      ring = new THREE.Group();
      ring.add(new THREE.Mesh(new THREE.RingGeometry(STRIKE_RADIUS - 0.45, STRIKE_RADIUS, 64), skin(0.95)), new THREE.Mesh(new THREE.CircleGeometry(STRIKE_RADIUS, 48), skin(0.18)));
      ring.rotation.x = -Math.PI / 2;
      for (const m of ring.children) m.renderOrder = 3;
    }
    if (!ring.parent) scene.add(ring);
    ring.visible = true;
    ring.position.set(at.x, Math.max(0, groundHeight(at.x, at.z)) + 0.15, at.z);
  }

  let tall = 0, look = 0;
  let at = 0;
  function update(dt) {
    const t = performance.now(), real = (t - at) / 1000; at = t;
    if (phase !== 'ready') asked = t;
    const list = here(), open = !setupOpen && ['lobby', 'intro', 'play', 'outro'].includes(phase);
    for (const p of list) {
      if (p.alive) up.set(p, t);
      if (p.wish && !fixed(p)) put(p, p.wish, true);
      // Here it only counts down; the host says when it starts.
      if (away() && p.alive && p.cd.h > 0 && (phase === 'play' || phase === 'lobby')) p.cd.h = Math.max(0, p.cd.h - real);
    }
    mark();
    for (const [p, r] of rows) if (!list.includes(p)) { r.el.remove(); rows.delete(p); }
    const seats = open ? list.filter(p => !backSoon(p)) : [];
    show(box, seats.length > 0);
    document.body.classList.toggle('keyed', away() && list.length > 0 && phase !== 'lobby');
    box.classList.toggle('home', phase === 'lobby' && !away()); box.classList.toggle('two', list.length > 1);
    for (const p of list) {
      let r = rows.get(p);
      if (r && !seats.includes(p)) { show(r.el, false); continue; }
      if (!seats.includes(p)) continue;
      const many = list.length > 1;
      if (!r || r.codes !== gunKeys(p).join() || r.color !== p.color || r.name !== (many ? p.name : '') || r.gun !== p.weapon || r.map !== KeyName.map()) {
        const was = r; r = build(p, many); rows.set(p, r);
        if (was) was.el.replaceWith(r.el); else box.append(r.el);
      }
      show(r.el, true);
      paint(r, p, phase !== 'play' && phase !== 'outro');
    }
    // Nobody drives behind the bar: the camera keeps the tanks above it. (So does whatever
    // else comes up along the bottom, going by --deck.)
    if ((look -= dt) <= 0) {
      look = 0.3;
      const h = box.hidden ? 0 : box.offsetHeight, inset = phase === 'lobby' ? 0 : h;
      if (h !== tall) document.body.style.setProperty('--deck', (tall = h) + 'px');
      FRAME.bottom = inset ? Math.min(0.88, 1 - 2 * (inset + 26) / innerHeight) : 0.88;
    }
  }

  // A second screen hears about its own tank's repair in the message a phone gets.
  function told(m) { const p = here()[0]; if (p && m.t === 's' && m.ab) p.cd.h = m.ab.h[0]; }

  return {
    here, layout, name, cap, how, gunCaps: p => gunKeys(p).map(cap), choose, side, ready, spawn, presses, strike, done, update, told,
    sayCall: p => (layout(p).mouse ? `Press ${name(layout(p).call)}: they go where you point` : `Press ${name(layout(p).call)}: they go for whoever you face`),
  };
})();

// ---------------- Somebody at this screen ----------------
localSeats.kb = (p, dt) => {
  const s = KB_SCHEMES[p.kbScheme];
  Keys.presses(p);
  const press = s.fire.some(k => struck.has(k)) || !!(s.mouse && mouse.hit);
  let fire = press || s.fire.some(k => keys[k]) || !!(s.mouse && mouse.down);
  const released = !fire && p.firePrev;
  p.firePrev = fire;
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
  // The way the key points on the screen, at once, as with a phone's stick.
  const x = (keys[s.right] ? 1 : 0) - (keys[s.left] ? 1 : 0), y = (keys[s.up] ? 1 : 0) - (keys[s.down] ? 1 : 0);
  const out = {
    aim, fire, press, elev,
    ...(x || y ? steer(p, Math.atan2(x, -y), 1) : { move: 0, turn: 0 }),
    lock: !!keys[s.lock] || struck.has(s.lock),
    call: Keys.strike(p),
  };
  if (s.mouse && weaponOf(p).key === 'artillery') {
    // Hold the button and the ring is under the pointer; let go to fire there.
    const at = mouseLob(p);
    out.lob = fire ? at : null;
    out.shot = released && p.lobbing ? at : null;
    out.fire = false;
    p.lobbing = !!out.lob;
  }
  return out;
};

// ---------------- Somebody at a second screen ----------------
let viewInputT = 0, lastViewInput = '', viewElev = 0, viewDown = false, viewLobbing = false;
function sendViewInput(dt) {
  viewInputT -= dt;
  if (viewInputT > 0) return;
  viewInputT = 1 / 30;
  const own = Keys.here()[0];
  if (!own) { Keys.done(); return; }                          // only phones play on this screen, and they steer themselves
  Keys.presses(own);
  const move = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0);
  const strafe = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0);
  // The drive stick is "point where you want to go", so build that vector in world space.
  let ix = 0, iy = 0;
  if (move || strafe) {
    const len = Math.hypot(move, strafe) || 1;
    ix = Math.round(strafe / len * 100); iy = Math.round(move / len * 100);
  }
  let ax = 0, ay = 0, fire = mouse.down || mouse.hit || keys.Space || struck.has('Space') ? 1 : 0;
  const released = !fire && viewDown;
  viewDown = !!fire;
  if (!fire) own.spent = false; else if (own.spent) fire = 0;
  const at = Keys.strike(own);
  if (at) View.sendInput(JSON.stringify({ t: 'call', x: +at.x.toFixed(2), z: +at.z.toFixed(2) }));
  if (own.weapon === 'artillery') {
    const spot = mouseLob(own);
    if (spot) {
      const [near, far] = lobReach(), m = 0.2 + 0.8 * c01((spot.dist - near) / (far - near));
      ax = Math.round(Math.sin(spot.ang) * m * 100); ay = Math.round(-Math.cos(spot.ang) * m * 100);
    }
    if (released && viewLobbing) View.sendInput(JSON.stringify({ t: 'lob', x: ax, y: ay }));
    viewLobbing = !!fire;
  } else {
    const a = mouseAngleFrom(own);
    if (a != null) { ax = Math.round(Math.sin(a) * 100); ay = Math.round(-Math.cos(a) * 100); }
  }
  const lock = keys.ShiftLeft || keys.ShiftRight || struck.has('ShiftLeft') || struck.has('ShiftRight') ? 1 : 0;
  if (phase === 'ready') viewElev = 0;
  viewElev = clamp(viewElev + ((keys.KeyR ? 1 : 0) - (keys.KeyF ? 1 : 0)) * 12 / 30 + wheel, -15, 15);
  wheel = 0;
  const s = `i,${ix},${iy},${ax},${ay},${fire},${lock},${Math.round(viewElev * 10)}`;
  if (s !== lastViewInput) { lastViewInput = s; View.sendInput(s); }
  Keys.done();
}
