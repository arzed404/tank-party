'use strict';
// Guest screen. Joins a room that is already running somewhere else, draws the
// whole match from the host's snapshots, and can claim a seat to play from here.
// A phone that plays in somebody else's game is one of these too: the same stream
// and the same tanks, with panels of its own round them (`PhoneFace`, play-ui.js).

const View = (() => {
  let myId = null, mode = null, room = '';
  let haveWorld = false, wantSeat = false, seated = false, stopped = false;
  const buf = [];                       // snapshot buffer, drawn a little behind real time
  const DELAY = ROLE === 'scope' ? 0.07 : 0.11;               // through a scope, every bit of lag is a miss
  let padUrl = '', pingMs = 0, lastPing = 0;

  try { myId = sessionStorage.getItem('tp_view'); } catch (e) {}
  if (!myId) { myId = 'v' + Math.random().toString(36).slice(2, 10); try { sessionStorage.setItem('tp_view', myId); } catch (e) {} }

  const link = ROLE === 'scope' ? null : makeLink({ id: myId, role: 'client', onOpen, onText: onMsg, onDown: () => { clearTimeout(askT); Voice.lost(); face.status('Lost the game. Reconnecting...'); }, say: t => face.status(t) });
  const vsend = s => { if (link) link.send(s); };
  const say = (t, cls) => { const el = $('#vjStatus'); el.textContent = t; el.className = cls || 'muted'; };

  // What a big screen puts round the picture. `status` is about the line to the
  // game; `news` is something that happened to us: the game ended, it is full,
  // we were taken off the list, or one of the two pages is out of date.
  const screenFace = {
    status(t) { $('#vmsg').textContent = t; $('#vmsg').hidden = !t; },
    ping(ms) { $('#vping').textContent = ms + ' ms'; },
    news(what, v) {
      if (what === 'old') $('#seatBtn').hidden = $('#vPair').hidden = true;
      this.status(what === 'end' ? 'The main screen closed the session.' : what === 'nohost' ? 'The main screen is not open.'
        : what === 'full' ? 'The game is full, so this screen is watching only.'
        : what === 'kick' ? 'The main screen removed your tank. You can still watch from here.'
        : what === 'nap' ? (v ? 'The main screen is in the background. The match goes on when it is back.' : '')
        : v > BUILD ? 'This page is out of date. Reload it to join.' : 'The main screen is running an older version. Reload it there, then join again.');
    },
    welcome() { showPair(); },
    seat(m) { Keys.told(m); },             // the controllers' own messages: this screen has nearly all of it in the stream
    world() {
      $('#vhud').hidden = false;
      $('#seatBtn').hidden = seated;
      renderScorebar();
      showPair();
    },
    frame(m) {
      if (m.bn) banner(m.bn[0], m.bn[1], m.bn[2]); else bannerOff();
      $('#vhud').hidden = false;
      // The score during a match and the table after it, as on the main screen.
      $('#hud').hidden = phase === 'lobby' || phase === 'over';
      if (phase !== 'over') $('#results').hidden = true;
      else if ($('#results').hidden) showResults();
      renderScorebar();
    },
  };
  const face = typeof PhoneFace !== 'undefined' ? PhoneFace : screenFace;

  async function boot() {
    document.body.classList.add('viewer');
    $('#lobby').hidden = true; $('#hud').hidden = true;
    const url = new URL(location.href);
    room = cleanCode(url.searchParams.get('room'));
    const found = await findMode();
    mode = found.mode;
    if (found.info) padUrl = found.info.padUrl;
    $('#vjRoom').hidden = mode === 'local';
    if (mode === 'local') say('The game on this network has been found.');
    else if (room) { $('#vjRoom').value = room; }
    setInterval(() => vsend(`p,${performance.now().toFixed(1)}`), 1000);
    // They have said already that they want it from above, on the page that is played with a mouse (play.js).
    let said = null;
    try { said = sessionStorage.getItem('tp_above'); sessionStorage.removeItem('tp_above'); } catch (e) {}
    if (said === (room || 'here')) join(true); else $('#viewjoin').hidden = false;
  }

  // Is it known which game? Online that takes its code.
  function which() {
    if (mode !== 'online') return true;
    room = cleanCode($('#vjRoom').value || room);
    if (!room) say('Type the room code of the game first.', 'warn');
    return !!room;
  }
  function join(play) {
    wantSeat = play;
    if (!which()) return;
    if (mode === 'online') { try { history.replaceState(null, '', `?room=${room}`); } catch (e) {} }
    $('#viewjoin').hidden = true;
    $('#vhud').hidden = false;
    initAudio();
    say('Connecting...');
    link.start(mode, room);
  }
  // From behind their own tank: that is the other page.
  function own() {
    if (!which()) return;
    try { sessionStorage.setItem('tp_own', room || 'here'); } catch (e) {}
    location.href = '/play' + (room ? `?room=${room}` : '?join');
  }
  // The same for a phone that has already asked for the code and a name.
  // `sure`: it is settled how they play, so there is nothing to ask.
  async function enter(code, sure) {
    const found = await findMode();
    mode = found.mode; room = cleanCode(code);
    if (found.info) padUrl = found.info.padUrl;
    wantSeat = true; stopped = false; asking = sure ? 0 : 1;
    clearInterval(pinger);
    pinger = setInterval(() => vsend(`p,${performance.now().toFixed(1)}`), 1000);
    link.start(mode, room);
  }
  let pinger = 0;

  // Before a phone takes a seat it asks what sort of game this is. On a big screen
  // there is a choice: this page, or the controller. `asking` counts the times it
  // has asked, and is 0 once it is settled.
  let asking = 0, askT = 0;
  function ask() {
    clearTimeout(askT);
    vsend('{"t":"who"}');
    askT = setTimeout(() => { if (++asking > 2) goIn(); else ask(); }, 2600);      // an older game does not know the question
  }
  function goIn() {
    clearTimeout(askT);
    if (!asking) return;
    asking = 0;
    if (!link.wanted) link.start(mode, room); else if (link.way) onOpen();
  }
  // The question can wait as long as it likes. The line to the game does not.
  function here(m) {
    clearTimeout(askT);
    if (!asking) return;
    if (m.v !== BUILD) { outdated(m.v || 0); return; }
    askT = setTimeout(() => { if (asking) link.close(); }, 60e3);
    face.here(m, goIn);
  }

  let asleep = false;
  function onOpen() {
    asleep = link.quiet;
    face.status(asleep ? 'The game is not answering. Its screen may be asleep or in the background.' : '');
    if (asking) { asking = 1; ask(); return; }
    vsend(JSON.stringify({ t: 'hello', as: 'view', name: 'Screen', v: BUILD, hand: PHONE ? (atDesk() ? 2 : 1) : undefined }));
    if (wantSeat) vsend(JSON.stringify({ t: 'seat', name: viewerName(), back: seated ? 1 : 0 }));
    if (mode === 'online') Voice.up(vsend, { room: () => room, hurry: link.hurry });
  }
  function viewerName() {
    let n = null; try { n = localStorage.getItem('tp_name'); } catch (e) {}
    return (n || (PHONE ? 'Player' : 'Screen')).slice(0, 12);
  }

  // ---- incoming ----
  function onMsg(data) {
    if (stopped) return;
    const c0 = data.charCodeAt(0);
    if (c0 === 123) {               // '{'
      let m; try { m = JSON.parse(data); } catch (e) { return; }
      if (asleep) { asleep = false; face.status(''); }
      if (m.t === 'p') { pingMs = performance.now() - m.ts; face.ping(Math.round(pingMs)); return; }
      if (m.t === 'w') return applyWorld(m);
      if (m.t === 'f') return applyFrame(m);
      if (/^v[ter]$/.test(m.t)) { Voice.news(m); return; }
      if (m.t === 'welcome') { if (m.v !== BUILD) { outdated(m.v || 0); return; } padUrl = m.pad || padUrl; room = m.room || room; face.welcome(m); return; }
      if (m.t === 'here') { here(m); return; }
      if (m.t === 'nohost') { clearTimeout(askT); face.news('nohost'); return; }
      if (m.t === 'end') { seated = false; Voice.down(); if (mode === 'online') link.close(); face.news('end'); return; }
      if (m.t === 'old') { outdated(m.v); return; }
      if (m.t === 'full') { seated = false; face.news('full'); return; }
      if (m.t === 'kick') { wantSeat = seated = false; Voice.turn('off'); face.news('kick'); return; }
      if (m.t === 'nap') { face.news('nap', m.on); return; }
      if (m.t === 'hello?') { onOpen(); return; }
      face.seat(m);
    } else if (c0 === 118 || c0 === 86) Voice.hear(data);         // 'v', 'V': somebody talking
  }

  // This page and the main screen are different versions of the game, so it does
  // not join. An older main screen has already let it in: that seat goes back.
  function outdated(v) {
    if (stopped) return;
    stopped = true; wantSeat = false;
    Voice.down();
    leave();
    link.close();
    face.news('old', v);
  }

  function showPair() {
    if (ROLE !== 'view') return;
    const base = padUrl || `${location.origin}/pad${room ? `?room=${room}` : ''}`;
    const url = base + (base.includes('?') ? '&' : '?') + 'via=' + myId;
    $('#vPadUrl').textContent = url.replace(/^https?:\/\//, '');
    const qr = qrcode(0, 'M'); qr.addData(url); qr.make();
    $('#vQr').innerHTML = qr.createSvgTag({ cellSize: 5, margin: 1, scalable: true });
    $('#vPair').hidden = false;
  }

  let ownIdx = [], lastRound = '', needs = [], lopsided = false, ahead = 0;
  function applyWorld(m) {
    haveWorld = true;
    match.mode = m.mode; match.teams = !!m.teams; match.target = m.target; match.time = m.time;
    match.rounds = m.rounds; match.respawn = !!MODES[m.mode] && !!MODES[m.mode].respawn;
    match.teamCount = m.tc || 2; lopsided = !!m.one;
    round = m.round; phase = m.phase;
    ownIdx = m.own || [];
    lastRound = m.last || ''; ahead = m.nx || 0;
    seated = ownIdx.length > 0;
    // The bases, points and flags depend on the mode and on how many sides there are.
    const rules = m.mode + match.teamCount, anew = m.seed !== match.seed;
    match.seed = m.seed;
    if (MAP && MAP.key === m.map && rules !== objRules) buildObjectives();
    else if (MAP && MAP.key === m.map && anew) setUpRules();               // another round of it
    objRules = rules;
    loadMap(m.map);
    // Rebuild the roster of avatars to match the host exactly.
    while (players.length > m.pl.length) removeAvatar(players[players.length - 1]);
    needs = [];
    m.pl.forEach((row, i) => {
      const [name, color, team, kind, screen, weapon, ready, need, seat, desk] = row;
      let p = players[i];
      if (!p) p = makeAvatar(i);
      p.name = name; p.tagName.textContent = name;
      p.team = team < 0 ? null : team; p.kind = kind; p.screen = screen || null; p.weapon = weapon;
      p.ready = !!ready; needs[i] = !!need;
      if (p.color !== color) recolor(p, color);
      p.desk = !!desk;
      p.own = ownIdx.includes(i);
      p.mouse = p.own && !!seat;                             // this screen's own keyboard-and-mouse tank
    });
    tanksInRound = players.slice();
    if (m.fin) m.fin.forEach(([best, shots, hits], i) => Object.assign(players[i], { best, shots, hits }));
    if (ROLE === 'view') face.world();
  }
  let objRules = '';

  function makeAvatar(i) {
    const p = {
      kind: 'pad', id: null, name: 'Player', colorIdx: i, color: COLORS[i % COLORS.length].hex, team: null,
      connected: true, screen: null, weapon: 'cannon',
      kills: 0, deaths: 0, wins: 0, caps: 0, shots: 0, hits: 0, waiting: false, own: false,
      x: 0, y: 0, z: 0, h: 0, tr: 0, vx: 0, vz: 0, hp: 1, alive: true, charge: 0, charging: false,
      cool: 0, shieldT: 0, next: null, carrying: null, lockOn: null, cd: { h: 0, s: 0, o: 0 }, elev: 0, ready: false,
      boostT: 0, boostFx: 0, dustT: 0, smokeT: 0, strike: false, scope: null, hold: false, respawnT: 0, mouse: false,
      input: { x: 0, y: 0, ax: 0, ay: 0, f: false, lock: false }, ai: null, tone: null, lastSync: '',
    };
    attachAvatar(p);
    players.push(p);
    return p;
  }
  function removeAvatar(p) {
    const i = players.indexOf(p); if (i < 0) return;
    players.splice(i, 1);
    scene.remove(p.group); scene.remove(p.aimRing); scene.remove(p.aimDot); scene.remove(p.guide); scene.remove(p.beam); p.tag.remove();
    scene.remove(p.loadRing);
  }

  const kept = {};                       // the last word on whatever is only sent when it changes
  function applyFrame(m) {
    if (!haveWorld) return;
    const word = m.o;                                      // what the game itself has to say (modes.js)
    for (const k of ['sc', 'bn', 'st', 'c', 'z', 'g', 'd']) { if (m[k] !== undefined) kept[k] = m[k] || null; m[k] = kept[k] || null; }
    if (m.e) for (const ev of m.e) playEvent(ev);
    buf.push({ t: performance.now() / 1000, m });
    if (buf.length > 24) buf.shift();
    phase = m.ph; round = m.rd; clock = m.cl;
    match.extra = phase === 'play' && match.time > 0 && clock < 0;
    if (word && rule().unpack) rule().unpack(word);
    if (m.b && rule().hear) rule().hear(m.b);
    if (m.sc) m.sc.forEach((v, i) => { score[i] = v; });
    if (m.st) m.st.forEach((s, i) => { const p = players[i]; if (p) { p.kills = s[0]; p.deaths = s[1]; p.caps = s[2]; p.wins = s[3]; } });
    if (m.z && zones.length) m.z.forEach((z, i) => {
      const o = zones[i]; if (!o) return;
      // A point changing hands gets a line in the feed here too - the host no
      // longer shouts about it, so this screen has to notice for itself.
      if (ROLE === 'view' && z[0] >= 0 && z[0] !== o.owner) {
        const w = o.worth[z[0]];
        feedText(`${TEAMS[z[0]].name} holds ${o.name}${w > 1 ? ` · ×${w} points` : ''}`, TEAMS[z[0]].hex);
      }
      o.owner = z[0]; o.cap = z[1]; o.capTeam = z[2]; o.contest = !!z[3];
    });
    if (ROLE === 'view') face.frame(m);
  }

  function playEvent(ev) {
    if (ev.e === 'x') blastFx(ev.x, ev.y, ev.z, ev.s, ev.b);
    else if (ev.e === 'f') {
      if (ROLE === 'scope' ? Scope.own(ev) : PHONE && Own.fired(ev)) return;      // seen and heard when the trigger was pulled
      muzzleFx(ev.x, ev.y, ev.z, ev.d[0], ev.d[1], ev.w, ev.n);
    } else if (ev.e === 'k') {
      const v = players[ev.i], k = ev.by >= 0 ? players[ev.by] : null;
      if (v) { wreckFx(v.x, v.y, v.z, 0x2c2a28); if (ROLE === 'view') feed(k, v, !!ev.ff); }
    } else if (ev.e === 's') {
      // Our own jets for the host's strike: same target, same course, no damage here.
      launchStrike({ x: ev.x, z: ev.z, dx: ev.dx, dz: ev.dz, color: ev.c });
      if (ROLE === 'view' && players[ev.by]) raid(players[ev.by]);
    } else if (ev.e === 'h') {
      openHole({ x: ev.x, y: ev.y, z: ev.z });                 // and our own hole, which drags our own tank
    } else if (ev.e === 'm') {
      if (rule().heard) rule().heard(ev);
    } else if (ROLE !== 'view') {
      // The rest is news for the screen's own feed. There is none in a scope.
    } else if (ev.e === 'd') {
      dropNews([].concat(ev.k).map(k => PICKUPS[k] || PICKUPS[0]));
    } else if (ev.e === 'g') {
      const p = players[ev.i], def = PICKUPS[ev.k] || PICKUPS[0];
      if (p) { popup(p, def); feedText(`${p.name} picked up ${def.name}`, def.css); }
    }
  }

  // Draw a little behind real time and interpolate, so a 20 Hz stream still
  // looks like a game rather than a slideshow.
  const viewShells = [], viewCrates = [];
  function sample() {
    if (buf.length < 2) return buf.length ? buf[buf.length - 1].m : null;
    const t = performance.now() / 1000 - DELAY;
    let i = buf.length - 1;
    while (i > 0 && buf[i - 1].t > t) i--;
    const b = buf[i], a = buf[Math.max(0, i - 1)];
    const span = b.t - a.t;
    const f = span > 0.0001 ? clamp((t - a.t) / span, 0, 1) : 1;
    return blend(a.m, b.m, f);
  }
  const blended = { k: [], s: [], g: [], c: [], b: null };
  const FAR = 5;                               // nothing gets this far from one word to the next: it has been put there
  function blend(a, b, f) {
    const out = b;
    blended.k.length = 0;
    for (let i = 0; i < b.k.length; i++) {
      const kb = b.k[i], was = a.k[i], ka = was && Math.hypot(was[0] - kb[0], was[2] - kb[2]) < FAR ? was : kb;
      blended.k.push([
        lerp(ka[0], kb[0], f), lerp(ka[1], kb[1], f), lerp(ka[2], kb[2], f),
        ka[3] + wrap(kb[3] - ka[3]) * f, ka[4] + wrap(kb[4] - ka[4]) * f,
        kb[5], kb[6], kb[7], kb[8] || 0, kb[9] || 0, kb[10] || 0,
      ]);
    }
    blended.s.length = 0;
    for (let i = 0; i < b.s.length; i++) {
      const sb = b.s[i], sa = a.s[i] && a.s.length === b.s.length ? a.s[i] : sb;
      if (PHONE && Own.shows(sb[4])) continue;                 // it is on its way already, drawn right here
      blended.s.push([lerp(sa[0], sb[0], f), lerp(sa[1], sb[1], f), lerp(sa[2], sb[2], f), sb[3], sb[5] || 0]);
    }
    blended.g.length = 0;
    if (b.g) for (let i = 0; i < b.g.length; i++) {
      const gb = b.g[i], ga = a.g && a.g[i] ? a.g[i] : gb;
      blended.g.push([lerp(ga[0], gb[0], f), lerp(ga[1], gb[1], f), lerp(ga[2], gb[2], f), gb[3], gb[4]]);
    }
    if (b.c) for (let i = 0; i < 3; i++) blended.c[i] = lerp((a.c || b.c)[i], b.c[i], f);
    blended.d = b.d || null;
    // Height is the only thing about a crate that changes. (Is it still the same one?)
    if (b.d && a.d) blended.d = b.d.map((db, i) => {
      const da = a.d[i], same = da && da[0] === db[0] && da[2] === db[2];
      return [db[0], same ? lerp(da[1], db[1], f) : db[1], db[2], db[3], db[4], db[5] || 0];
    });
    // What is played with, if it never lies still.
    blended.b = b.b ? (a.b && Math.hypot(a.b[0] - b.b[0], a.b[2] - b.b[2]) < FAR ? b.b.map((v, i) => lerp(a.b[i], v, f)) : b.b) : null;
    blended.ph = out.ph; blended.z = out.z;
    return blended;
  }

  function apply(dt) {
    const s = sample();
    if (!s) return;
    s.k.forEach((k, i) => {
      const p = players[i]; if (!p) return;
      const vx = (k[0] - p.x) / dt, vz = (k[2] - p.z) / dt;
      p.x = k[0]; p.y = k[1]; p.z = k[2]; p.h = k[3]; p.tr = k[4]; p.hp = k[5];
      const fl = k[6];
      p.alive = !!(fl & 1); p.shieldT = (fl & 2) ? 1 : 0; p.charging = !!(fl & 4);
      p.carrying = (fl & 8) && s.g ? s.g.findIndex(g => g[4] === i) : null;
      p.waiting = !!(fl & 16); p.group.visible = !!(fl & 32); p.lockOn = (fl & 64) ? p : null;
      p.charge = k[7]; p.elev = k[8];
      p.cool = k[9]; p.boostT = (fl & 128) ? 1 : 0;
      p.strike = !!(fl & 256); p.scope = (fl & 512) ? p : null; p.laser = !!(fl & 1024);
      p.undead = !!(fl & 32768); p.slowT = (fl & 65536) ? 1 : 0; p.bomb = !!(fl & 131072);
      if (!PHONE || !p.own) p.leapT = !(fl & 262144) ? 0 : p.leapT > 0 ? Math.max(0.01, p.leapT - dt) : WEAPONS.claws.leap.time;
      if (!PHONE || !p.own) { p.next = SPECIAL.find((_, k) => fl & (2048 << k)) || null; p.rapid = fl >> 13 & 3; }       // ours we hear about first, and we know when it is gone
      p.respawnT = k[10]; p.hold = k[10] < 0;                  // 0 unless they are on their way back in
      p.dragAim = p.charging && p.weapon === 'artillery' && p.kind !== 'cpu';
      poseTank(p);
      if (p.boostT && p.alive) boostTrail(p, dt);
      p.bubble.visible = p.alive && p.shieldT > 0;
      p.teamRing.visible = match.teams && p.alive;
      if (match.teams) p.teamRing.material.color.set(TEAMS[p.team || 0].hex);
      if (!PHONE) { updateAimGuide(p, (p.own || p.laser) && p.alive); return; }
      // Up close there is dust off the tracks to see. (Our own tank sees to itself.)
      const far = Math.hypot(vx, vz) > 25;
      if (!p.own || !p.alive) { p.vx = far ? 0 : vx; p.vz = far ? 0 : vz; if (p.group.visible) fumes(p, dt); }
    });
    // Shells are pooled: the host's list order is good enough for a visual.
    while (viewShells.length < s.s.length) {
      const m = new THREE.Mesh(shellGeo, shellMat); m.castShadow = true; scene.add(m); viewShells.push(m);
    }
    viewShells.forEach((m, i) => {
      const d = s.s[i];
      m.visible = !!d;
      if (d) { m.position.set(d[0], d[1], d[2]); dressShell(m, d[3], SPECIAL[d[4] - 1] || null); }
    });
    if (s.g && flagState.length) s.g.forEach((g, i) => {
      const f = flagState[i]; if (!f) return;
      f.x = g[0]; f.y = g[1]; f.z = g[2]; f.state = g[3];
      f.carrier = g[4] >= 0 ? players[g[4]] : null;
      f.grp.visible = f.state !== 'off';
      f.grp.position.set(f.x, f.y, f.z);
      f.grp.scale.setScalar(f.state === 'carried' ? 0.7 : 1);
    });
    if (zones.length) for (const z of zones) {
      paintZone(z, clock);
      const w = z.owner >= 0 ? z.worth[z.owner] : 1;
      z.banner.scale.x = w; z.banner.position.x = z.x + 1.2 * w;
    }
    // Supply crates are pooled the same way shells are. A new map empties the
    // scene, so a pooled crate is put back before it is used.
    const drops = s.d || [];
    while (viewCrates.length < drops.length) viewCrates.push(makeCrate());
    viewCrates.forEach((c, i) => {
      const d = drops[i];
      c.grp.visible = !!d;
      if (!d) return;
      if (!c.grp.parent) scene.add(c.grp);
      setCrateKind(c, (PICKUPS[d[4]] || PICKUPS[0]).key);      // the pool is shared
      c.grp.position.set(d[0], d[1], d[2]);
      c.grp.rotation.y += dt * (d[3] ? 0.35 : 0.6);
      c.icon.position.y = 2.3 + Math.sin(performance.now() / 333) * 0.18;
      c.chute.visible = !d[3];
      c.halo.visible = !!d[3];
      c.beam.visible = !!d[3];
      setCrateAlpha(c, crateAlpha(d[5]));
      if (d[3]) c.halo.material.opacity = (0.3 + Math.abs(Math.sin(performance.now() / 333)) * 0.35) * c.alpha;
    });
    if (s.b && rule().show) rule().show(s.b);
    if (s.c && s.c.length) { streamCam.x = s.c[0]; streamCam.z = s.c[1]; streamCam.d = s.c[2]; }
  }

  const streamCam = { x: 0, z: 0, d: 70 };
  function ownTanks() { return players.filter(p => p.own && p.group.visible); }
  function allTanks() { return players.filter(p => p.group.visible); }

  function requestSeat() {
    wantSeat = true;
    face.status('');
    vsend(JSON.stringify({ t: 'seat', name: viewerName() }));
    $('#seatBtn').hidden = true;
  }
  function sendInput(s) { vsend(s); }
  function leave(quit) { vsend(JSON.stringify(quit ? { t: 'bye', quit: 1 } : { t: 'bye' })); }
  function hangUp() { Voice.down(); leave(true); stopped = true; wantSeat = seated = false; clearInterval(pinger); link.close(); }

  // What the ready panel needs to know about everyone in the room.
  const roster = () => players.map((p, i) => ({ name: p.name, color: p.color, weapon: p.weapon, cpu: p.kind === 'cpu', needs: !!needs[i], ready: p.ready, own: p.own, team: p.team }));

  return { boot, join, own, enter, apply, ownTanks, allTanks, streamCam, requestSeat, sendInput, leave, hangUp, roster, id: () => myId, seated: () => seated,
    ping: () => pingMs, wake: () => link.wake(), info: () => link.info(),
    crates: () => viewCrates, lastResult: () => lastRound, nextUp: () => ahead, oneSided: () => lopsided, feed: onMsg, forget: () => { buf.length = 0; } };
})();
