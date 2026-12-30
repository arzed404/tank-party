'use strict';
// The same game at a computer: behind your own tank, with the mouse in place of the right
// thumb and the keys in place of the left one. What they do goes through the thumbs
// (play-touch.js), so a tank answers to both alike. In here is which of them does what,
// holding on to the pointer, and the row along the bottom that says what is ready.

const Desk = (() => {
  const DEG = Math.PI / 180;
  const TURN = 0.115 * DEG, RISE = 0.055 * DEG;          // radians for every pixel the mouse is moved
  const GLASS = 0.07 * DEG, EASE = 0.85;                 // down the scope, and how that slows down as it is zoomed in
  const SHOULDER = 0.075 * DEG;                          // and with the camera at the gun's shoulder
  const SLOW = 18 * DEG, FAST = 140 * DEG, RAMP = 0.55;  // the arrow keys start out slow and are at full speed after so many seconds
  const JUMP = 600;                                      // more pixels than this at once is not a hand
  const PEEK = 450;                                      // a right button held for longer than this aims only while it is held
  const K = KB_SCHEMES[0], GO = ['Space', 'Enter', 'NumpadEnter'];
  const cap = KeyName.cap, word = t => `<kbd>${t}</kbd>`, glyph = n => `<kbd class="m">${icon(n)}</kbd>`;
  const WASD = () => [K.up, K.left, K.down, K.right].map(cap).join('');

  const down = new Set();                                // the keys that are held
  const held = c => (down.has(c) ? 1 : 0);
  const spot = { x: 0, y: 0, in: false };                // the pointer, while it is free
  let trig = '';                                         // what the trigger is held with: 'mouse', or a key
  let peek = 0, turning = 0, moved = 0, seen = '';

  // ---------------- Holding on to the pointer ----------------
  // While somebody is aiming the pointer belongs to the game, or it would run into the edge
  // of the screen. A browser only gives it away for a press of something, may say no, and
  // takes it back for Escape. Without it the mouse still aims, as far as the window goes.
  let locked = false, letting = false, asking = false, until = 0, after = 0, grace = 0, misses = 0, lockedAt = 0, wanted = false;
  const canLock = typeof canvas.requestPointerLock === 'function';
  const voiceBox = () => { const b = $('#voiceBox'); return !!b && !b.hidden; };
  const wants = () => atDesk() && ['play', 'warm', 'dead'].includes(UI.now()) && !UI.busy() && !voiceBox() && !document.hidden;

  function grab() {
    const t = performance.now();
    if (!canLock || locked || asking || t < after || !document.hasFocus()) return;
    asking = true;
    const no = () => { if (!asking) return; asking = false; misses++; after = performance.now() + 350; };
    try {
      const p = canvas.requestPointerLock();
      if (p && p.then) p.then(() => { asking = false; }, no); else setTimeout(() => { if (!locked) no(); }, 500);
    } catch (e) { no(); }
  }
  function free() { if (!locked || letting) return; letting = true; document.exitPointerLock(); }
  // They have just pressed something that gets them going. That press is what the browser wants to see.
  function soon() { const t = performance.now(); until = t + 4500; grace = t + 1500; grab(); }
  document.addEventListener('pointerlockerror', () => { asking = false; after = performance.now() + 350; });
  document.addEventListener('pointerlockchange', () => {
    const now = document.pointerLockElement === canvas;
    if (now === locked) return;
    locked = now; asking = false;
    if (now) { misses = 0; lockedAt = performance.now(); return; }
    if (letting) { letting = false; return; }
    // Escape, most likely, which the page is not told about. Or they have gone to another window.
    until = 0; after = performance.now() + 1300;
    setTimeout(() => { if (document.hasFocus() && !document.hidden) escape(); }, 40);
  });

  // ---------------- One press, one thing ----------------
  const click = () => sfxTone(0.05, 620, 780, 0.07, 'triangle');
  const fixed = p => phase === 'play' && p.alive;
  // The gun can be changed until the round starts, and again once they are out. Picked at any
  // other time, it is what they come back with.
  function choose(w) {
    const p = mine();
    if (!p || !WEAPONS[w]) return;
    click();
    if (!fixed(p)) { p.wish = null; Do.gun(w); UI.stale(); return; }
    if (w !== p.weapon) UI.toast(WEAPONS[w].name, match.respawn ? 'after you are destroyed' : 'next round', WEAPONS[w].tint, 1.4);
    else if (p.wish) UI.toast(WEAPONS[w].name, 'you keep it', WEAPONS[w].tint, 1.2);
    Do.gun(w, true);
    p.wish = w === p.weapon ? null : w;
  }
  function repair() {
    const p = mine();
    if (!mendable(p)) return;
    if (p.cd.h > 0) UI.toast('Repair', `ready in ${Math.ceil(p.cd.h)} s`, '#4fdc8a', 1.1); else Thumbs.fix();
  }
  function strike() {
    const p = mine();
    if (Plan.isOpen()) { Plan.close(); return; }
    if (phase !== 'play') return;
    if (!p.strike) { UI.toast('No air strike', 'Drive over one first', pickupOf('strike').css, 1.4); return; }
    Thumbs.scope(false); Thumbs.drop();
    trig = ''; Plan.open();
  }
  // The right button: the sniper's scope and the cannon's shoulder, or, with artillery in the
  // air as it were, not this shot.
  function sight(on) {
    if (!on) { if (peek && performance.now() - peek > PEEK && Thumbs.aiming()) Thumbs.scope(false); peek = 0; return; }
    if (Plan.isOpen()) { Plan.close(); return; }
    if (Thumbs.lobbing()) { Thumbs.callOff(); trig = ''; return; }
    if (Thumbs.aiming()) { Thumbs.scope(false); return; }
    const w = weaponOf(mine());
    if (w.leap) return;
    if (!w.sight) { UI.toast('Nothing to aim down', 'The cannon and the sniper have it', w.tint, 1.4); return; }
    Thumbs.scope(true); peek = performance.now();
    if (!Thumbs.firing()) trig = '';
  }
  function pull(by) { if (trig) return; Thumbs.squeeze(by); if (Thumbs.firing()) { trig = by; Thumbs.learnt('kFire'); } }
  function letGo(by) { if (trig !== by) return; trig = ''; if (Thumbs.firing()) Thumbs.release(true); }
  // One step back from wherever they are. (It can come from the key and from losing the pointer.)
  let escaped = -1e9;
  function escape() {
    const t = performance.now();
    if (t - escaped < 300) return;
    escaped = t;
    if (Plan.isOpen()) Plan.close();
    else if (Thumbs.lobbing()) { Thumbs.callOff(); trig = ''; }
    else if (Thumbs.aiming()) Thumbs.scope(false);
    else if (UI.now() === 'warm') UI.home();
    else UI.menu();
  }

  // ---------------- The keys ----------------
  const typing = e => e.target.tagName === 'INPUT' && e.target.type !== 'range';
  const gunAt = c => WEAPON_KEYS[K.guns.indexOf(c)] || (/^Numpad[1-4]$/.test(c) && WEAPON_KEYS[+c.slice(-1) - 1]) || null;
  const sideways = c => (c === K.right || c === 'ArrowRight' ? 1 : c === K.left || c === 'ArrowLeft' ? -1 : 0);
  // Says whether it was one of ours.
  function press(c) {
    const now = UI.now(), g = gunAt(c), go = GO.includes(c), side = sideways(c);
    if (UI.noted()) { if (c !== 'Escape' && !(go && c !== 'Space')) return false; UI.reply(c !== 'Escape'); return true; }
    if (UI.sheet()) { if (c !== 'Escape') return false; escaped = performance.now(); UI.close(); return true; }
    if (now === 'ready') {
      if (g) choose(g);
      else if (go) { if (UI.age() > 600 && !mine().ready) { until = performance.now() + 4500; click(); Do.ready(); UI.stale(); } }
      else if (side && match.teams && !mine().ready) { const v = mine().team + side; if (v >= 0 && v < match.teamCount) { click(); Do.side(v); UI.stale(); } }
      else return false;
      return true;
    }
    if (now === 'out') {
      if (g) choose(g);
      else if (go) { if (UI.age() > 350) { soon(); Do.spawn(); UI.stale(); } }
      else if (c === 'Escape') UI.menu();
      else return false;
      return true;
    }
    if (now === 'watch') {
      if (side) UI.nextEye(side); else if (c === 'Escape') UI.menu(); else return false;
      return true;
    }
    if (!['play', 'warm', 'dead'].includes(now)) return false;
    if (c === 'Escape') { escape(); return true; }
    if (g) choose(g);
    else if (c === 'KeyV' && Voice.mode() === 'off') { if (!UI.canTalk()) return false; UI.menu(); return true; }      // it is switched on in there
    else if (Thumbs.live()) {
      if (Plan.isOpen() && go) Plan.send();
      else if (go) pull(c);
      else if (c === K.ab.h) repair();
      else if (c === K.call) strike();
    }
    if (Thumbs.live() && !locked) grab();
    return true;
  }
  addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey || /^F\d/.test(e.code) || typing(e)) return;      // the browser's own
    if (!atDesk()) { if (![K.up, K.down, K.left, K.right].includes(e.code) || !Thumbs.live() || !matchMedia('(any-pointer: fine)').matches) return; sit(true); }
    if (voiceBox()) return;                                                     // which has an Escape of its own
    down.add(e.code);
    if (Room.as) initAudio();
    // A key that is held down is one press. (And a button that was clicked is not pressed again with Space.)
    if (e.repeat ? ['play', 'warm', 'dead'].includes(UI.now()) && !UI.busy() : press(e.code)) e.preventDefault();
  }, true);
  addEventListener('keyup', e => {
    if (e.key === 'Meta') down.clear();                                         // a Mac does not say what else was let go of meanwhile
    down.delete(e.code);
    if (GO.includes(e.code)) { letGo(e.code); if (atDesk() && e.code === 'Space' && Thumbs.live()) e.preventDefault(); }
  }, true);
  addEventListener('blur', () => { down.clear(); trig = ''; peek = 0; spot.in = false; });

  // ---------------- The mouse ----------------
  // On the picture, and not on a button or a page over it. While it is held it has no place, and is ours.
  const ours = e => locked || e.target === canvas || !!(e.target.closest && e.target.closest('#plan') && !e.target.closest('button'));
  const isRight = e => e.button === 2 || (e.button === 0 && e.ctrlKey);       // and that is how a Mac does it
  addEventListener('mousedown', e => {
    if (!atDesk() || !ours(e)) return;
    if (UI.now() === 'watch' && e.button === 0) { UI.nextEye(1); return; }
    if (!Thumbs.live()) return;
    e.preventDefault();
    if (!locked) grab();
    if (e.button !== 0 && e.button !== 2) return;
    if (isRight(e)) sight(true);
    else if (Plan.isOpen()) { if (!locked) Plan.put(e); Plan.send(); }
    else pull('mouse');
  });
  addEventListener('mouseup', e => {
    if (!atDesk()) return;
    if (e.button > 2 && Thumbs.live()) e.preventDefault();                      // back a page, in the middle of a match
    if (e.button === 2 || peek && e.button === 0 && !trig) sight(false);
    if (e.button === 0) letGo('mouse');
  });
  addEventListener('mousemove', e => {
    if (!atDesk()) return;
    const dx = e.movementX === undefined ? e.clientX - spot.x : e.movementX, dy = e.movementY === undefined ? e.clientY - spot.y : e.movementY;
    Object.assign(spot, { x: e.clientX, y: e.clientY, in: true });
    if (!Thumbs.live() || Math.abs(dx) > JUMP || Math.abs(dy) > JUMP || performance.now() - lockedAt < 30) return;
    if (Plan.isOpen()) { if (locked) Plan.nudge(dx, dy); else if (ours(e)) Plan.put(e); return; }
    look(dx, dy);
  });
  document.addEventListener('mouseleave', () => { spot.in = false; });
  function look(dx, dy) {
    const k = UI.sens();
    if (Thumbs.lobbing()) { Thumbs.turn(-dx * TURN * 0.8 * k, 0); Thumbs.reach(Math.exp(-dy * 0.0036 * k)); }
    else if (Thumbs.scoped()) { const g = GLASS * k / Eye.zoom ** EASE; Thumbs.turn(-dx * g, -dy * g); }
    else if (Thumbs.aiming()) Thumbs.turn(-dx * SHOULDER * k, -dy * SHOULDER * 0.8 * k);
    else Thumbs.turn(-dx * TURN * k, -dy * RISE * k);
    if ((moved += Math.abs(dx)) > 700) Thumbs.learnt('kLook');
  }
  // The wheel, or two fingers on a touch pad: closer in the scope, and the artillery's ring out and in.
  addEventListener('wheel', e => {
    if (!atDesk() || !ours(e)) return;
    e.preventDefault();
    if (!Thumbs.live() || Plan.isOpen()) return;
    const d = clamp(e.deltaY * (e.deltaMode === 1 ? 36 : e.deltaMode === 2 ? 400 : 1) * (e.ctrlKey ? 9 : 1), -240, 240);
    if (Thumbs.scoped()) { Thumbs.zoom(Math.exp(-d * 0.0024)); if (Eye.zoom > 1.15) Thumbs.learnt('kZoom'); }
    else if (Thumbs.lobbing()) Thumbs.reach(Math.exp(-d * 0.0014));
  }, { passive: false });
  // A click on the picture is not a click on whatever comes up beneath the pointer next.
  addEventListener('click', e => {
    if (!atDesk()) return;
    const b = e.target.closest && e.target.closest('button');
    if (!b) return;
    if (e.detail) b.blur();                                                     // or the next Space would press it again
    if (b.id === 'meGo' || b.id === 'warmBtn') soon(); else if (b.id === 'rGo') until = performance.now() + 4500;
  });
  $('#oGo').addEventListener('pointerdown', () => { if (atDesk() && UI.age() > 350) soon(); });

  // ---------------- At the desk, or not ----------------
  // A laptop whose screen can be touched is played with whichever they use.
  function sit(yes) {
    if (atDesk() === yes) return;
    down.clear(); trig = ''; Thumbs.drop();
    document.documentElement.classList.toggle('desk', yes);
    document.body.classList.remove('aim');
    if (!yes) free();
    dispatchEvent(new Event('resize'));                                         // other margins
    UI.stale();
  }

  // ---------------- Full screen ----------------
  const isFull = () => !!(document.fullscreenElement || document.webkitFullscreenElement);
  async function full() {
    const el = document.documentElement;
    try {
      if (isFull()) { await (document.exitFullscreen || document.webkitExitFullscreen).call(document); return; }
      await (el.requestFullscreen || el.webkitRequestFullscreen).call(el);
      // Then Escape can be the menu's, and leaves the full screen when it is held.
      if (navigator.keyboard && navigator.keyboard.lock) await navigator.keyboard.lock(['Escape']);
    } catch (e) {}
  }
  for (const b of document.querySelectorAll('.full')) b.addEventListener('click', full);
  const fullWord = () => { for (const b of document.querySelectorAll('.full')) b.lastElementChild.textContent = isFull() ? 'Leave full screen' : 'Full screen'; };
  for (const type of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(type, fullWord);

  // ---------------- Every frame ----------------
  // Before the thumbs have their turn.
  function tick(dt) {
    if (!atDesk()) return;
    const t = performance.now(), want = wants(), p = mine();
    // It comes back by itself when there is something to aim at again, if the browser lets it.
    if (want && !wanted) until = Math.max(until, t + 900);
    wanted = want;
    if (want) { if (!locked && t < until) grab(); } else if (locked && t > grace) free();
    document.body.classList.toggle('aim', want && !Plan.isOpen() || locked);
    if (p && p.wish && !fixed(p)) { const w = p.wish; p.wish = null; Do.gun(w, true); }
    if (trig && !Thumbs.firing()) trig = '';
    const live = Thumbs.live(), glass = Thumbs.scoped(), aims = Thumbs.aiming(), x = held(K.right) - held(K.left), y = held(K.up) - held(K.down);
    Thumbs.push(x, y);
    if (live && (x || y)) Thumbs.learnt('kDrive');
    // The arrow keys look about, for a laptop without a mouse.
    let lx = held('ArrowRight') - held('ArrowLeft'), ly = held('ArrowUp') - held('ArrowDown');
    // A pointer that is not held stops at the edge of the window. The view does not.
    const edge = live && !locked && spot.in && !glass ? (spot.x >= innerWidth - 3 ? 1 : spot.x <= 2 ? -1 : 0) : 0;
    if (!live || Plan.isOpen() || !(lx || ly || edge)) { turning = 0; return; }
    turning = Math.min(1, turning + dt / RAMP);
    const v = lerp(SLOW, FAST, turning * turning) * dt;
    lx = clamp(lx + edge, -1, 1);
    if (Thumbs.lobbing()) { Thumbs.turn(-lx * v * 0.5, 0); Thumbs.reach(Math.exp(ly * dt * 0.9)); }
    else if (glass) { const g = lerp(6, 34, turning * turning) * DEG * dt / Eye.zoom ** EASE; Thumbs.turn(-lx * g, ly * g * 0.7); }
    else Thumbs.turn(-lx * v * (aims ? 0.55 : 1), ly * v * (aims ? 0.2 : 0.3));
  }

  // ---------------- What the keys do, and what is ready ----------------
  const bar = $('#keys'), glassEl = $('#glass');
  const tile = (cls, key, text, c) => `<div class="tile ${cls}" style="--c:${c}">${key}<span>${text}</span><i></i></div>`;
  let parts = null;
  function build() {
    seen = KeyName.map();
    bar.innerHTML = `<div class="l">${WEAPON_KEYS.map((w, i) => tile('wpn', cap(K.guns[i]), WEAPONS[w].name, WEAPONS[w].tint)).join('')}${tile('leap', word('Click'), 'Leap', WEAPONS.claws.tint)}</div>
      <div class="r">${tile('jets', cap(K.call), 'Air strike', '#c98bff')}${tile('zoom', word('Wheel'), '1×', '#8eeaff')}${tile('sight', glyph('rmb'), 'Scope', '#8eeaff')}${tile('fix', cap(K.ab.h), 'Repair', '#4fdc8a')}</div>`;
    const q = c => bar.querySelector('.' + c);
    parts = { guns: [...bar.querySelectorAll('.wpn')], leap: q('leap'), jets: q('jets'), zoom: q('zoom'), sight: q('sight'), fix: q('fix') };
    for (const el of document.querySelectorAll('[data-key]')) el.textContent = KeyName.of(el.dataset.key);
    const vc = $('#hud .vc'), root = document.documentElement.style;
    if (vc) (vc.querySelector('kbd') || vc.appendChild(document.createElement('kbd'))).textContent = KeyName.of('KeyV');
    root.setProperty('--ka', JSON.stringify(KeyName.of(K.left))); root.setProperty('--kd', JSON.stringify(KeyName.of(K.right)));
    for (const el of document.querySelectorAll('.keylist')) el.innerHTML = [
      [WASD(), 'Drive'], [word('Mouse'), 'Look and aim'], [word('Click') + word('Space'), 'Fire'], [word('Right click'), 'Aim closely'],
      [K.guns.map(cap).join(''), 'Pick a gun'], [cap(K.ab.h), 'Repair'], [cap(K.call), 'Air strike'], [cap('KeyV'), 'Microphone'], [word('Esc'), 'Menu'],
    ].map(([k, t]) => `<div><dt>${k}</dt><dd>${t}</dd></div>`).join('');
  }
  // Only what has changed is touched.
  const text = (el, t) => put(el.children[1], t);
  const state = (el, cls) => { if (el._cls !== cls) { el._cls = cls; for (const c of ['on', 'next', 'lit', 'dim', 'need']) el.classList.toggle(c, cls.split(' ').includes(c)); } };
  const fill = (el, f) => { const v = (c01(f) * 100).toFixed(0); if (el._f !== v) { el._f = v; el.style.setProperty('--f', v / 100); } };
  function paint() {
    if (atDesk() && (!parts || seen !== KeyName.map())) build();
    const p = mine(), up = atDesk() && !!p && ['play', 'warm', 'dead'].includes(UI.now()) && !Plan.isOpen();
    show(bar, up);
    if (!up) return;
    const w = weaponOf(p), cd = p.cd.h, loaded = c01(1 - p.cool / w.reload), lob = Thumbs.lobbing(), glass = Thumbs.scoped();
    parts.guns.forEach((el, i) => {
      const k = WEAPON_KEYS[i], mineNow = k === p.weapon;
      text(el, k === p.wish ? `${WEAPONS[k].name}<small>next</small>` : WEAPONS[k].name);
      state(el, k === p.wish ? 'next' : mineNow ? 'on' : fixed(p) ? 'dim' : '');
      fill(el, mineNow && p.alive ? loaded : 0);
      show(el, !p.undead);
    });
    show(parts.leap, !!p.undead); state(parts.leap, 'on'); fill(parts.leap, loaded);
    show(parts.fix, !lob && p.alive && mendable(p)); show(parts.jets, p.strike && phase === 'play' && !lob && p.alive);
    show(parts.sight, p.alive && (lob || !!w.sight)); text(parts.sight, lob ? 'Keep the shell' : Thumbs.aiming() ? 'Close' : w.sight === 'glass' ? 'Scope' : 'Aim');
    show(parts.zoom, glass); text(parts.zoom, Eye.zoom.toFixed(1).replace('.0', '') + '×');
    text(parts.fix, cd > 0 ? `Repair<small>${Math.ceil(cd)}</small>` : 'Repair');
    state(parts.fix, cd > 0 || p.hp >= 0.999 ? 'dim' : p.hp < 0.45 ? 'lit need' : 'lit'); fill(parts.fix, 1 - cd / AB.h.total);
    if (glass) { fill(glassEl, loaded); glassEl.classList.toggle('cool', p.cool > 0.02); }
  }
  // A line of help for each thing, until it has been done once (play-touch.js asks).
  function advice(p, w) {
    const k = Thumbs.knows;
    if (canLock && !locked && !asking && misses < 4 && UI.age() > 1100 && performance.now() > after) return `${word('Click')} to aim with the mouse`;
    if (Plan.isOpen()) return '';
    if (p.undead) return k('kLeap') ? '' : `${word('Click')} to leap at somebody`;
    if (Thumbs.lobbing()) return k('kLob') ? '' : `Move the circle with the mouse. Let go to fire, ${word('Right click')} to keep the shell`;
    if (Thumbs.scoped()) return k('kZoom') ? '' : `${word('Wheel')} to zoom`;
    if (!k('kDrive')) return `${WASD()} to drive`;
    if (!k('kLook')) return 'Move the mouse to look and aim';
    if (w.charge && !k('kLob')) return `Hold ${word('Click')}, move the circle, let go`;
    if (!k('kFire')) return `${word('Click')} to fire`;
    if (w.sight === 'glass' && !k('kScope')) return `${word('Right click')} for the scope`;
    if (w.sight === 'shoulder' && !k('kScope2')) return `${word('Right click')} to aim along the barrel`;
    return '';
  }

  return { tick, paint, advice, leave: () => sit(false), full, locked: () => locked };
})();
