'use strict';
// Guest screen. Joins a room that is already running somewhere else, draws the
// whole match from the host's snapshots, and can claim a seat to play from here.

const View = (() => {
  let myId = null, mode = null, room = '', conn = null, peer = null, ws = null;
  let dialTimer = 0, retry = 0, haveWorld = false, wantSeat = false, seated = false, stopped = false;
  const buf = [];                       // snapshot buffer, drawn a little behind real time
  const DELAY = ROLE === 'scope' ? 0.07 : 0.11;               // through a scope, every bit of lag is a miss
  let padUrl = '', pingMs = 0, lastPing = 0;

  try { myId = sessionStorage.getItem('tp_view'); } catch (e) {}
  if (!myId) { myId = 'v' + Math.random().toString(36).slice(2, 10); try { sessionStorage.setItem('tp_view', myId); } catch (e) {} }

  const vsend = s => {
    if (mode === 'local') { if (ws && ws.readyState === 1) ws.send(s); }
    else if (conn && conn.open) { try { conn.send(s); } catch (e) {} }
  };
  const say = (t, cls) => { const el = $('#vjStatus'); el.textContent = t; el.className = cls || 'muted'; };

  async function boot() {
    document.body.classList.add('viewer');
    $('#lobby').hidden = true; $('#hud').hidden = true;
    const url = new URL(location.href);
    room = (url.searchParams.get('room') || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
    try {
      const r = await fetch('/info', { cache: 'no-store' });
      if (r.ok && (r.headers.get('content-type') || '').includes('json')) { mode = 'local'; const i = await r.json(); padUrl = i.padUrl; }
    } catch (e) {}
    if (!mode) mode = 'peer';
    $('#vjRoom').hidden = mode === 'local';
    if (mode === 'local') say('This screen is on the same network as the game. Tap Watch to join it.');
    else if (room) { $('#vjRoom').value = room; }
    $('#viewjoin').hidden = false;
    setInterval(() => vsend(`p,${performance.now().toFixed(1)}`), 1000);
  }

  function join(play) {
    wantSeat = play;
    if (mode === 'peer') {
      room = ($('#vjRoom').value || room || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
      if (!room) { say('Type the room code shown on the main screen.', 'warn'); return; }
      try { history.replaceState(null, '', `?room=${room}`); } catch (e) {}
    }
    $('#viewjoin').hidden = true;
    $('#vhud').hidden = false;
    initAudio();
    say('Connecting...');
    connect();
  }

  function connect() {
    if (mode === 'local') {
      const proto = location.protocol === 'https:' ? 'wss' : 'ws';
      ws = new WebSocket(`${proto}://${location.host}/ws?role=client&id=${myId}`);
      ws.onopen = onOpen;
      ws.onmessage = e => onMsg(e.data);
      ws.onclose = () => { vstatus('Lost the game. Reconnecting...'); setTimeout(connect, Math.min(3000, 500 + retry++ * 500)); };
      ws.onerror = () => {};
      return;
    }
    if (!window.Peer) { vstatus('Could not load the connection library.'); return; }
    if (peer && !peer.destroyed) { if (peer.open) dial(); return; }
    peer = new Peer({ debug: 1, config: rtcConfig() });
    peer.on('open', dial);
    peer.on('disconnected', () => setTimeout(() => { if (!peer.destroyed && peer.disconnected) peer.reconnect(); }, 1500));
    peer.on('error', err => {
      if (err.type === 'peer-unavailable') { vstatus(`Room ${room} is not open. Check the code on the main screen.`); redial(); }
      else if (['network', 'server-error', 'socket-error', 'socket-closed'].includes(err.type)) { vstatus('Connection problem. Retrying...'); redial(); }
    });
  }
  function dial() {
    const c = peer.connect(PEER_PREFIX + room, { metadata: { id: myId }, serialization: 'raw', reliable: true });
    conn = c;
    c.on('open', () => { if (conn === c) onOpen(); });
    c.on('data', d => textOf(d, onMsg));
    c.on('close', () => { if (conn === c) { vstatus('Reconnecting...'); redial(); } });
    c.on('error', () => { if (conn === c) redial(); });
  }
  function redial() {
    if (dialTimer) return;
    dialTimer = setTimeout(() => {
      dialTimer = 0;
      if (peer && !peer.destroyed && peer.open) dial();
      else { if (peer) try { peer.destroy(); } catch (e) {} peer = null; connect(); }
    }, Math.min(4000, 800 + retry++ * 600));
  }

  function onOpen() {
    retry = 0;
    vstatus('');
    vsend(JSON.stringify({ t: 'hello', as: 'view', name: 'Screen', v: BUILD }));
    if (wantSeat) vsend(JSON.stringify({ t: 'seat', name: viewerName(), back: seated ? 1 : 0 }));
  }
  function viewerName() {
    let n = null; try { n = localStorage.getItem('tp_name'); } catch (e) {}
    return (n || 'Screen').slice(0, 12);
  }
  function vstatus(t) { $('#vmsg').textContent = t; $('#vmsg').hidden = !t; }

  // ---- incoming ----
  function onMsg(data) {
    if (stopped) return;
    const c0 = data.charCodeAt(0);
    if (c0 === 123) {               // '{'
      let m; try { m = JSON.parse(data); } catch (e) { return; }
      if (m.t === 'p') { pingMs = Math.round(performance.now() - m.ts); return; }
      if (m.t === 'w') return applyWorld(m);
      if (m.t === 'f') return applyFrame(m);
      if (m.t === 'welcome') { if (m.v !== BUILD) { outdated(m.v || 0); return; } padUrl = m.pad || padUrl; room = m.room || room; showPair(); return; }
      if (m.t === 'nohost') { vstatus('The main screen is not open.'); return; }
      if (m.t === 'end') { vstatus('The main screen closed the session.'); seated = false; const c = conn; conn = null; try { if (c) c.close(); } catch (e) {} return; }
      if (m.t === 'old') { outdated(m.v); return; }
      if (m.t === 'full') { vstatus('The game is full, so this screen is watching only.'); seated = false; return; }
      if (m.t === 'kick') { wantSeat = seated = false; vstatus('The main screen removed your tank. You can still watch from here.'); return; }
      if (m.t === 'hello?') { onOpen(); return; }
    }
  }

  // This page and the main screen are different versions of the game, so it does
  // not join. An older main screen has already let it in: that seat goes back.
  function outdated(v) {
    if (stopped) return;
    stopped = true; wantSeat = false;
    leave();
    const c = conn, w = ws;
    conn = null; ws = null;
    if (w) w.onclose = null;
    setTimeout(() => { try { if (c) c.close(); if (w) w.close(); } catch (e) {} }, 300);      // once the goodbye is out
    $('#seatBtn').hidden = $('#vPair').hidden = true;
    vstatus(v > BUILD ? 'This page is out of date. Reload it to join.' : 'The main screen is running an older version. Reload it there, then join again.');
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

  let ownIdx = [], lastRound = '', needs = [], lopsided = false;
  function applyWorld(m) {
    haveWorld = true;
    match.mode = m.mode; match.teams = !!m.teams; match.target = m.target; match.time = m.time;
    match.rounds = m.rounds; match.respawn = !!MODES[m.mode] && !!MODES[m.mode].respawn;
    match.teamCount = m.tc || 2; lopsided = !!m.one;
    round = m.round; phase = m.phase;
    ownIdx = m.own || [];
    lastRound = m.last || '';
    seated = ownIdx.length > 0;
    // The bases, points and flags depend on the mode and on how many sides there are.
    const rules = m.mode + match.teamCount;
    if (MAP && MAP.key === m.map && rules !== objRules) buildObjectives();
    objRules = rules;
    loadMap(m.map);
    // Rebuild the roster of avatars to match the host exactly.
    while (players.length > m.pl.length) removeAvatar(players[players.length - 1]);
    needs = [];
    m.pl.forEach((row, i) => {
      const [name, color, team, kind, screen, weapon, ready, need, seat] = row;
      let p = players[i];
      if (!p) p = makeAvatar(i);
      p.name = name; p.tagName.textContent = name;
      p.team = team < 0 ? null : team; p.kind = kind; p.screen = screen || null; p.weapon = weapon;
      p.ready = !!ready; needs[i] = !!need;
      if (p.color !== color) recolor(p, color);
      p.own = ownIdx.includes(i);
      p.mouse = p.own && !!seat;                             // this screen's own keyboard-and-mouse tank
    });
    tanksInRound = players.slice();
    if (m.fin) m.fin.forEach(([best, shots, hits], i) => Object.assign(players[i], { best, shots, hits }));
    if (ROLE !== 'view') return;
    $('#vhud').hidden = false;
    $('#seatBtn').hidden = seated;
    renderScorebar();
    showPair();
  }
  let objRules = '';

  function makeAvatar(i) {
    const p = {
      kind: 'pad', id: null, name: 'Player', colorIdx: i, color: COLORS[i % COLORS.length].hex, team: null,
      connected: true, screen: null, weapon: 'cannon', off: 'triple',
      kills: 0, deaths: 0, wins: 0, caps: 0, shots: 0, hits: 0, waiting: false, own: false,
      x: 0, y: 0, z: 0, h: 0, tr: 0, vx: 0, vz: 0, hp: 1, alive: true, charge: 0, charging: false,
      cool: 0, shieldT: 0, next: null, carrying: null, lockOn: null, cd: { h: 0, s: 0, o: 0 }, elev: 0, ready: false,
      boostT: 0, boostFx: 0, strike: false, scope: null, hold: false, respawnT: 0, mouse: false,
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

  function applyFrame(m) {
    if (!haveWorld || m.v !== undefined && m.v !== null && haveWorld === false) return;
    if (m.e) for (const ev of m.e) playEvent(ev);
    buf.push({ t: performance.now() / 1000, m });
    if (buf.length > 24) buf.shift();
    phase = m.ph; round = m.rd; clock = m.cl;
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
    if (ROLE !== 'view') return;
    if (m.bn) banner(m.bn[0], m.bn[1], m.bn[2]); else bannerOff();
    $('#vhud').hidden = false;
    // The score during a match and the table after it, as on the main screen.
    $('#hud').hidden = phase === 'lobby' || phase === 'over';
    if (phase !== 'over') $('#results').hidden = true;
    else if ($('#results').hidden) showResults();
    renderScorebar();
  }

  function playEvent(ev) {
    if (ev.e === 'x') blastFx(ev.x, ev.y, ev.z, ev.s, !!ev.b);
    else if (ev.e === 'f') {
      if (ROLE === 'scope' && Scope.own(ev)) return;
      emit(ev.x, ev.y, ev.z, { count: ev.n > 1 ? 10 : 6, color: [0xffd36b, 0xff9a3c], size: 0.35, grow: 1.6, life: 0.18, speed: 4, up: 1, dir: [ev.d[0], 0.3, ev.d[1]], spread: 0.6 });
      emit(ev.x, ev.y, ev.z, { count: 4, color: [0xd9dde0], size: 0.4, grow: 2.2, life: 0.7, speed: 1.6, up: 1, opacity: 0.5 });
      sfxFire(ev.w);
    } else if (ev.e === 'k') {
      const v = players[ev.i], k = ev.by >= 0 ? players[ev.by] : null;
      if (v) { wreckFx(v.x, v.y, v.z, 0x2c2a28); if (ROLE === 'view') feed(k, v, !!ev.ff); }
    } else if (ev.e === 's') {
      // Our own jets for the host's strike: same target, same course, no damage here.
      launchStrike({ x: ev.x, z: ev.z, dx: ev.dx, dz: ev.dz, color: ev.c });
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
  const blended = { k: [], s: [], g: [], c: [] };
  function blend(a, b, f) {
    const out = b;
    blended.k.length = 0;
    for (let i = 0; i < b.k.length; i++) {
      const kb = b.k[i], ka = a.k[i] || kb;
      blended.k.push([
        lerp(ka[0], kb[0], f), lerp(ka[1], kb[1], f), lerp(ka[2], kb[2], f),
        ka[3] + wrap(kb[3] - ka[3]) * f, ka[4] + wrap(kb[4] - ka[4]) * f,
        kb[5], kb[6], kb[7], kb[8] || 0, kb[9] || 0, kb[10] || 0,
      ]);
    }
    blended.s.length = 0;
    for (let i = 0; i < b.s.length; i++) {
      const sb = b.s[i], sa = a.s[i] && a.s.length === b.s.length ? a.s[i] : sb;
      blended.s.push([lerp(sa[0], sb[0], f), lerp(sa[1], sb[1], f), lerp(sa[2], sb[2], f), sb[3]]);
    }
    blended.g.length = 0;
    if (b.g) for (let i = 0; i < b.g.length; i++) {
      const gb = b.g[i], ga = a.g && a.g[i] ? a.g[i] : gb;
      blended.g.push([lerp(ga[0], gb[0], f), lerp(ga[1], gb[1], f), lerp(ga[2], gb[2], f), gb[3], gb[4]]);
    }
    blended.c[0] = lerp((a.c || b.c)[0], b.c[0], f);
    blended.c[1] = lerp((a.c || b.c)[1], b.c[1], f);
    blended.c[2] = lerp((a.c || b.c)[2], b.c[2], f);
    blended.d = b.d || null;
    if (b.d && a.d && a.d.length === b.d.length) {
      blended.d = b.d.map((db, i) => [db[0], lerp(a.d[i][1], db[1], f), db[2], db[3], db[4]]);
    }
    blended.ph = out.ph; blended.z = out.z;
    return blended;
  }

  function apply(dt) {
    const s = sample();
    if (!s) return;
    s.k.forEach((k, i) => {
      const p = players[i]; if (!p) return;
      p.x = k[0]; p.y = k[1]; p.z = k[2]; p.h = k[3]; p.tr = k[4]; p.hp = k[5];
      const fl = k[6];
      p.alive = !!(fl & 1); p.shieldT = (fl & 2) ? 1 : 0; p.charging = !!(fl & 4);
      p.carrying = (fl & 8) && s.g ? s.g.findIndex(g => g[4] === i) : null;
      p.waiting = !!(fl & 16); p.group.visible = !!(fl & 32); p.lockOn = (fl & 64) ? p : null;
      p.charge = k[7]; p.elev = k[8];
      p.cool = k[9]; p.boostT = (fl & 128) ? 1 : 0;
      p.strike = !!(fl & 256); p.scope = (fl & 512) ? p : null;
      p.respawnT = k[10]; p.hold = k[10] < 0;                  // 0 unless they are on their way back in
      p.dragAim = p.charging && p.weapon === 'artillery' && p.kind !== 'cpu';
      poseTank(p);
      if (p.boostT && p.alive) boostTrail(p, dt);
      p.bubble.visible = p.alive && p.shieldT > 0;
      p.teamRing.visible = match.teams && p.alive;
      if (match.teams) p.teamRing.material.color.set(TEAMS[p.team || 0].hex);
      if (!p.alive) p.bodyMat.color.setHex(0x2c2a28); else if (p.bodyMat.color.getHexString() === '2c2a28') p.bodyMat.color.set(p.color);
      updateAimGuide(p, p.own && p.alive);
    });
    // Shells are pooled: the host's list order is good enough for a visual.
    while (viewShells.length < s.s.length) {
      const m = new THREE.Mesh(shellGeo, shellMat); m.castShadow = true; scene.add(m); viewShells.push(m);
    }
    viewShells.forEach((m, i) => {
      const d = s.s[i];
      m.visible = !!d;
      if (d) { m.position.set(d[0], d[1], d[2]); m.scale.setScalar(d[3]); }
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
      if (d[3]) c.halo.material.opacity = 0.3 + Math.abs(Math.sin(performance.now() / 333)) * 0.35;
    });
    if (ROLE !== 'view') return;
    streamCam.x = s.c[0]; streamCam.z = s.c[1]; streamCam.d = s.c[2];
    $('#vping').textContent = pingMs ? pingMs + ' ms' : '';
  }

  const streamCam = { x: 0, z: 0, d: 70 };
  function ownTanks() { return players.filter(p => p.own && p.group.visible); }
  function allTanks() { return players.filter(p => p.group.visible); }

  function requestSeat() {
    wantSeat = true;
    vstatus('');
    vsend(JSON.stringify({ t: 'seat', name: viewerName() }));
    $('#seatBtn').hidden = true;
  }
  function sendInput(s) { vsend(s); }
  function leave() { vsend(JSON.stringify({ t: 'bye' })); }

  // What the ready panel needs to know about everyone in the room.
  const roster = () => players.map((p, i) => ({ name: p.name, color: p.color, weapon: p.weapon, cpu: p.kind === 'cpu', needs: !!needs[i], ready: p.ready, own: p.own, kb: p.kind === 'kb', team: p.team }));

  return { boot, join, apply, ownTanks, allTanks, streamCam, requestSeat, sendInput, leave, roster, id: () => myId, seated: () => seated,
    crates: () => viewCrates, lastResult: () => lastRound, oneSided: () => lopsided, feed: onMsg, forget: () => { buf.length = 0; } };
})();
