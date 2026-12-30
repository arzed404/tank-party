'use strict';
// A phone that plays: putting it all together. Hosting a game or joining one, the
// frame loop for either, and what a phone needs looking after: its screen kept on
// and full, its sound, and a picture no finer than it can draw smoothly. A computer
// that plays the same way needs less of that.

const Play = (() => {
  const keep = { get(k) { try { return sessionStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { v == null ? sessionStorage.removeItem(k) : sessionStorage.setItem(k, v); } catch (e) {} } };

  // ---------------- In and out ----------------
  // Whoever was fighting behind the start page is gone.
  function clearField() {
    for (const p of players.slice()) removePlayer(p);
    clearTransient(); resetDrops(); tanksInRound = []; phase = 'lobby'; round = 0;
  }
  // This phone runs the game. The others come in through the room it opens.
  function host(name) {
    if (Room.as) return;
    goFull(); awake(); initAudio();
    Room.as = 'host'; ROLE = 'host'; joinPath = '/play'; nextUp = UI.choice; tellMe = heard;
    keep.set('tp_host', '1');
    if (/[?&](room|join)(=|&|$)/.test(location.search)) address('');
    clearField();
    match.mapKey = UI.choice()[1];
    toLobby();
    makePlayer('touch', null, name).desk = atDesk();
    UI.opened(''); refreshLobby();
    initNet();
  }
  // Somebody else's is running it. `sure`: they have been in it before, from here.
  function join(code, name, sure) {
    if (Room.as) return;
    awake(); initAudio();
    Room.as = 'guest'; ROLE = 'view'; Room.code = code;
    Room.url = Room.local ? `${location.origin}/play?join` : `${location.origin}/play?room=${code}`;
    document.body.classList.add('guest');
    keep.set('tp_host', null);
    if (sure) settled();
    address(Room.local ? '?join' : `?room=${code}`);
    clearField();
    UI.waiting(Room.local ? 'Looking for the game' : `Joining ${code}`); UI.opened(Room.url);
    View.enter(code, sure);
  }
  // It is this page they play on, so a reload comes straight back to it.
  function settled() { keep.set('tp_in', Room.code || 'here'); goFull(); }
  // In front of a big screen, and they would rather steer: over to the page for that. A
  // computer is no controller. It can be a second big screen.
  function asPad() {
    if (leaving) return;
    leaving = true; document.body.classList.add('leaving');
    keep.set('tp_in', null); keep.set(atDesk() ? 'tp_above' : 'tp_pad', Room.code || 'here');
    const to = (atDesk() ? '/' : '/pad') + (Room.code ? `?room=${Room.code}` : atDesk() ? '?join' : '');
    View.hangUp(); Room.as = '';
    setTimeout(() => location.replace(to), 60);
  }
  // Out of it, by starting this page over: nothing left behind, and everybody told.
  // The new page may take a moment to arrive, so this one stops and is covered up.
  let leaving = false;
  function quit() {
    if (leaving) return;
    leaving = true; document.body.classList.add('leaving');
    keep.set('tp_host', null); keep.set('tp_in', null);
    if (Room.as === 'guest') View.hangUp(); else if (Room.as === 'host') { Voice.down(); announceEnd(); }
    Room.as = '';
    setTimeout(() => location.replace(location.pathname + (/[?&]here\b/.test(location.search) ? '?here' : '')), 60);
  }
  // The same room, with the game as it is now.
  function again() { location.replace(`${location.pathname}?room=${Room.code}&fresh=${Date.now()}`); }
  const address = q => { try { history.replaceState(null, '', location.pathname + (/[?&]here\b/.test(location.search) ? q + (q ? '&' : '?') + 'here' : q)); } catch (e) {} };
  addEventListener('pagehide', () => { if (Room.as === 'guest') View.leave(); });
  addEventListener('pageshow', e => { if (e.persisted && (Room.as || leaving)) location.reload(); });

  // The arena that has been picked is the one behind the lobby, and the one to try out.
  function preview(key) {
    if (key === 'mix') { if (!MAP.only) return; key = MAPS[0].key; }       // out of one that belongs to another game
    match.mapKey = key;
    if (MAP && MAP.key === key) return;
    loadMap(key);
    players.forEach((p, i) => { placeAtSpawn(p, i, CFG.maxPlayers); resetTank(p); });
    netWorld();
  }

  // ---------------- Looking after the phone ----------------
  // Full screen has to be asked for with a tap. Whoever got in without one, by a
  // link, gets it with the first thing they touch. At a computer it is up to them.
  let fullDue = false, refused = 0;
  function goFull() {
    if (atDesk()) return;
    const el = document.documentElement, ask = el.requestFullscreen || el.webkitRequestFullscreen;
    fullDue = false;
    if (!ask || document.fullscreenElement || document.webkitFullscreenElement || matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches) { sideways(); return; }
    if (navigator.userActivation && !navigator.userActivation.isActive) { fullDue = true; return; }
    try { const p = ask.call(el, { navigationUI: 'hide' }); if (p && p.then) p.then(sideways, () => { fullDue = !refused++; }); } catch (e) {}
  }
  function sideways() { try { const p = screen.orientation && screen.orientation.lock && screen.orientation.lock('landscape'); if (p) p.catch(() => {}); } catch (e) {} }
  let lock = null;
  function awake() { try { if (navigator.wakeLock && !lock) navigator.wakeLock.request('screen').then(l => { lock = l; l.addEventListener('release', () => { lock = null; }); }).catch(() => {}); } catch (e) {} }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { Thumbs.drop(); if (actx) actx.suspend(); return; }
    if (actx) actx.resume();
    if (Room.as) awake();
    if (Room.as === 'guest') View.wake();
  });
  // A phone lets a page make a sound once it has been touched, and forgets that easily.
  for (const type of ['pointerup', 'click']) addEventListener(type, () => { if (!Room.as) return; initAudio(); if (fullDue) goFull(); });

  // A canvas that has changed size is an empty one until something is drawn on it, so
  // whichever frame that happens in has to draw.
  let wiped = false;
  addEventListener('resize', () => { wiped = true; });
  Picture.on((kind, why) => {
    wiped = true; Fine.anew();
    if (why === 'stopped' && Room.as) UI.toast('Graphics card stopped', 'The game goes on with a simpler picture', '#ffb04a', 5);
  });

  // As sharp as it can go without falling behind. Too slow for a while, and the
  // picture gets coarser; if that turns out not to help, it was not the pixels and
  // it goes back. It is let up again carefully, and no further than where it held.
  const Fine = (() => {
    // At a computer the screen is 60 Hz or more, and what does not keep up with it has too much to do.
    const least = Math.min(devicePixelRatio || 1, atDesk() ? 0.75 : 0.9), SLOW = atDesk() ? 18.4 : 21.5;
    let most = Picture.ratio(2), now = most, roof = most, slow = 0, n = 0, sum = 0, calm = 0, hold = 2.5, tried = null;
    const set = v => { now = clamp(v, Math.min(least, most), most); resize(); wiped = true; hold = 0.6; };
    // A bigger window, or somebody else drawing it: what was all it could take still is.
    function anew() {
      const was = most; most = Picture.ratio(2);
      now = now >= was ? most : Math.min(now, most); roof = roof >= was ? most : Math.min(roof, most);
      slow = n = sum = calm = 0; tried = null; hold = Math.max(hold, 1.5);
    }
    sharp = () => { if (most !== Picture.ratio(2)) anew(); return now; };
    function judge(avg) {
      if (tried) {
        const { from, was } = tried; tried = null;
        if (avg > SLOW && avg > was * 0.93) { roof = from; set(from); hold = 25; return; }
      }
      if (avg > SLOW && now > least) {
        if (++slow < 2) return;
        slow = calm = 0; tried = { from: now, was: avg };
        roof = Math.max(least, now * 0.92); set(now * (avg > 32 ? 0.72 : 0.85));
      } else {
        slow = 0;
        if (avg < 17.6 && now < roof && ++calm > 14) { calm = 0; set(Math.min(roof, now * 1.08)); }
      }
    }
    return {
      settle(s) { hold = Math.max(hold, s); n = sum = 0; },            // a hitch is coming that says nothing about the phone
      tick(ms, dt) {
        if (hold > 0) { hold -= dt; return; }
        if (renderer.isSoft) return;                                   // which sees to that itself
        sum += Math.min(ms, 100);
        if (++n < 40) return;
        const avg = sum / n; n = sum = 0;
        judge(avg);
      },
      ratio: () => now, anew,
    };
  })();

  // ---------------- The frame loop ----------------
  let last = performance.now(), bornWas = -1, drawn = null, gaze = 0;
  // Our own aim, and the line of a CPU sniper that is taking aim at somebody.
  const dress = p => { const me = p === mine(); if (me || p.laser || p.beam.visible) updateAimGuide(p, me || p.laser); if (!me || !p.charging) p.guide.count = 0; };
  function frame(now) {
    if (leaving) return;
    requestAnimationFrame(frame);
    const ms = now - last;
    // A 120 Hz screen: every other one is plenty, and half the battery.
    if (ms < 9.5 && !wiped) return;
    last = now;
    const dt = Math.min(0.05, ms / 1000);
    if (drawn !== MAP) { drawn = MAP; Fine.settle(2); }

    // Not while there is a tank to look after, unless the menu is over it anyway.
    { const p = mine(), at = UI.at(); Picture.tick(!(p && p.alive && (at === 'play' || at === 'warm')) || UI.sheet() === 'menu'); }
    Desk.tick(dt); Thumbs.tick(dt);
    if (Room.as === 'guest') {
      View.apply(dt);
      const p = mine();
      if (p) Own.step(p, dt);
      for (const q of players) dress(q);
      updateStrikes(dt); updateHoles(dt);
      if (rule().draw) rule().draw(dt);
    } else stepMatch(dt, now, dress);
    updateParticles(dt); updateScorch(dt);
    flashLight.intensity = Math.max(0, flashLight.intensity - dt * 18);

    const me = mine();
    // A tank fresh out of the works, or one that is waiting to go, faces forward.
    if (me && (me.born !== bornWas || !Thumbs.live() && !UI.busy())) { bornWas = me.born; Thumbs.face(me.h); }
    const eye = point(me, dt);
    Cam.update(dt, eye); Look.update(dt);
    const quiet = eye.way === 'orbit';
    ear = quiet ? { x: 999, z: 999, yaw: 0 } : { x: lerp(camera.position.x, eye.p.x, 0.6), z: lerp(camera.position.z, eye.p.z, 0.6), yaw: Cam.pose().yaw };
    UI.update(dt);
    Hud.update(dt, quiet && UI.now() !== 'out' ? null : eye.p || me, eye.yaw == null ? Cam.pose().yaw : eye.yaw);
    Thumbs.paint(dt); Desk.paint(); Plan.tick();
    if (Room.as === 'host') sendMatch(dt);
    Fine.tick(ms, dt);
    if (wiped || !Plan.isOpen() || (skip = !skip)) renderer.render(scene, camera);
    wiped = false;
  }
  let skip = false;                             // under the strike map there is next to nothing to see

  // Where to look from, for whatever is going on.
  function point(me, dt) {
    const at = UI.at();
    if (at === 'ready') return { way: 'front', who: me, p: me };
    if (at === 'play' || at === 'warm') {
      if (openEdge && me.y < -0.6) return { way: 'chase', who: me, p: me, yaw: Eye.yaw, el: Eye.el };       // going down
      if (Thumbs.aiming()) return { way: Thumbs.scoped() ? 'scope' : 'shoulder', who: me, p: me, yaw: Eye.yaw, pitch: Eye.pitch, zoom: Eye.zoom, kick: Thumbs.kick() };
      if (Thumbs.lobbing()) return { way: 'lob', who: me, p: me, yaw: Eye.yaw, dist: Eye.dist };
      return { way: 'chase', who: me, p: me, yaw: Eye.yaw, el: Eye.el };
    }
    if (at === 'dead' || (at === 'out' && !me.fresh)) return { way: 'wreck', who: me, p: me };
    if (at === 'watch') {
      const q = UI.watched();
      if (q) {
        const want = q.h + q.tr;
        gaze = watching === q ? wrap(gaze + wrap(want - gaze) * (1 - Math.exp(-4.5 * dt))) : want; watching = q;
        return { way: 'chase', who: q, p: q, yaw: gaze, el: Cam.LEVEL };
      }
    } else watching = null;
    return { way: 'orbit', who: null };
  }
  let watching = null;

  // ---------------- Boot ----------------
  // Until somebody starts or joins a game, a few CPU tanks fight it out behind the page.
  async function boot() {
    const q = new URLSearchParams(location.search), room = cleanCode(q.get('room'));
    ROLE = 'host';
    UI.hush();
    const key = MAPS[(Math.random() * MAPS.length) | 0].key;
    loadMap(key);
    for (let i = 0; i < 6; i++) makePlayer('cpu', null, null);
    startSession({ mode: 'lastman', map: key, rounds: 99 });
    if (room) UI.startWith(room);
    requestAnimationFrame(t => { last = t; frame(t + 16); });
    const found = await findMode();
    Room.local = found.mode === 'local';
    if (Room.local) UI.startWith('', q.has('join'));
    if (location.protocol === 'file:') { UI.startMsg('Start the server first: node server.js'); return; }
    const name = memo.get('tp_name'), asked = room || (Room.local && q.has('join'));
    // They come from the page of a big screen, where they have said that they want this one.
    Room.own = keep.get('tp_own') === (room || 'here');
    keep.set('tp_own', null);
    // The page was only reloaded: straight back to where it was.
    if (keep.get('tp_host') && !room && !q.has('join')) host(name || 'Player');
    else if (asked && keep.get('tp_in') === (room || 'here')) join(room, name || 'Player', true);
    // Asked in, by a link or a QR code, and we know who they are: nothing left to type.
    else if (asked && name) join(room, name);
  }
  return { host, join, settled, asPad, quit, again, preview, goFull, boot, ratio: Fine.ratio };
})();
Play.boot();
