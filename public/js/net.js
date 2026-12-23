'use strict';
// Host networking. Phones and guest screens are both "clients": phones send
// input, guest screens receive a stream of the match and draw it themselves. A
// phone looking down its sniper scope gets that same stream while it does.

const PEER_PREFIX = 'tankparty-v2-';
const net = { mode: null, send: () => {} };
const clients = new Map();         // client id -> { kind, name }
let roomCodeNow = '', padBase = '';
let worldVer = 0, pendingEvents = [];

function rawTo(id, s) { if (ROLE === 'host') net.send(id, s); }
function sendTo(p, obj) { if (p && p.kind === 'pad' && p.connected) rawTo(p.id, JSON.stringify(obj)); }
function markAllOffline() { for (const p of players) if (p.kind === 'pad') { p.connected = false; p.goneAt = performance.now(); } refreshLobby(); }
// Closing the big screen ends the session for everyone. Without this the phones
// are left holding a controller for a game that is not there any more, retrying
// into the dark; a guest screen is left watching a frozen arena.
function announceEnd() {
  if (ROLE !== 'host') return;
  const s = JSON.stringify({ t: 'end' });
  try {
    if (net.mode === 'local') net.send('*', s);
    else for (const id of clients.keys()) rawTo(id, s);
  } catch (e) {}
}
addEventListener('pagehide', e => { if (!e.persisted) announceEnd(); });
addEventListener('beforeunload', announceEnd);

function viewerCount() { let n = 0; for (const c of clients.values()) if (c.kind === 'view') n++; return n; }
// Everyone who needs the match streamed: the extra screens, and any open scope.
const scoped = p => p.kind === 'pad' && p.connected && !!p.scope;
function streamIds() { const a = []; for (const [id, c] of clients) if (c.kind === 'view') a.push(id); for (const p of players) if (scoped(p)) a.push(p.id); return a; }

async function initNet() {
  if (location.protocol === 'file:') { serverMsg('Start the server first: run  node server.js  in this folder, then open http://localhost:8080'); return; }
  let info = null;
  try {
    const r = await fetch('/info', { cache: 'no-store' });
    if (r.ok && (r.headers.get('content-type') || '').includes('json')) info = await r.json();
  } catch (e) {}
  if (info && info.padUrl) startLocal(info); else startPeer();
}

function showJoin(url, code) {
  padBase = url; roomCodeNow = code || '';
  $('#padUrl').textContent = url;
  const qr = qrcode(0, 'M'); qr.addData(url); qr.make();
  $('#qrBox').innerHTML = qr.createSvgTag({ cellSize: 8, margin: 2, scalable: true });
  $('#roomCode').textContent = code || '';
  $('#roomRow').hidden = !code;
  $('#screenHint').textContent = code
    ? 'Friends far away: open the same link on their TV or laptop and type this code to watch and play on their own screen.'
    : 'Another screen on this Wi-Fi: open this address and tap "Join another room as a screen".';
}

function startLocal(info) {
  net.mode = 'local';
  showJoin(info.padUrl, '');
  if (info.ip === 'localhost') $('#padUrl').insertAdjacentHTML('afterend', '<p class="note warn">No Wi-Fi network found. Connect this PC to Wi-Fi so phones can reach it.</p>');
  let ws = null;
  net.send = (id, s) => { if (ws && ws.readyState === 1) ws.send(id + '|' + s); };
  const connect = () => {
    ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws?role=host`);
    ws.onopen = () => { serverMsg(''); markAllOffline(); };
    ws.onmessage = e => { const d = e.data, bar = d.indexOf('|'); if (bar > 0) onClientMsg(d.slice(0, bar), d.slice(bar + 1)); };
    ws.onclose = () => { serverMsg('Lost connection to the server. Retrying...'); setTimeout(connect, 1000); };
  };
  connect();
}

function roomCode(fresh) {
  let c = null;
  try { if (!fresh) c = sessionStorage.getItem('tp_room'); } catch (e) {}
  if (!c) {
    const A = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
    c = Array.from({ length: 5 }, () => A[(Math.random() * A.length) | 0]).join('');
    try { sessionStorage.setItem('tp_room', c); } catch (e) {}
  }
  return c;
}

function startPeer() {
  net.mode = 'peer';
  if (!window.Peer) { serverMsg('Could not load the connection library. Check the internet connection and reload.'); return; }
  $('#padUrl').textContent = 'Opening a room...';
  const conns = new Map();
  net.send = (id, s) => { const c = conns.get(id); if (c && c.open) { try { c.send(s); } catch (e) {} } };
  let code = roomCode(false), peer = null, retryT = 0;
  const open = () => {
    peer = new Peer(PEER_PREFIX + code, { debug: 1, config: rtcConfig() });
    peer.on('open', () => { serverMsg(''); showJoin(`${location.origin}/pad?room=${code}`, code); });
    peer.on('connection', conn => {
      const id = String((conn.metadata && conn.metadata.id) || '').replace(/[^a-z0-9]/gi, '').slice(0, 16);
      if (!id) { conn.close(); return; }
      conn.on('open', () => {
        const old = conns.get(id);
        if (old && old !== conn) { try { old.close(); } catch (e) {} }
        conns.set(id, conn);
        onClientMsg(id, '{"t":"open"}');
      });
      conn.on('data', d => textOf(d, m => onClientMsg(id, m)));
      const gone = () => { if (conns.get(id) === conn) { conns.delete(id); onClientMsg(id, '{"t":"close"}'); } };
      conn.on('close', gone);
      conn.on('error', gone);
    });
    peer.on('disconnected', () => { setTimeout(() => { if (!peer.destroyed && peer.disconnected) peer.reconnect(); }, 1500); });
    peer.on('error', err => {
      if (err.type === 'unavailable-id') { code = roomCode(true); peer.destroy(); open(); return; }
      if (['network', 'server-error', 'socket-error', 'socket-closed'].includes(err.type)) {
        serverMsg('Cannot reach the lobby service. Check the internet connection. Retrying...');
        clearTimeout(retryT);
        retryT = setTimeout(() => { if (peer.destroyed) open(); else if (peer.disconnected) peer.reconnect(); }, 3000);
      }
    });
  };
  open();
}

// ---------------- Incoming ----------------
// Somebody taken off the list on the big screen. Their controller is told, and
// goes back to the page where you type a room code. It may be out of touch just
// then (a locked phone), so whoever was removed is remembered and told when it
// calls in again. Joining afresh, on purpose, is always allowed.
const removed = new Set();
function kick(p) {
  if (p.kind === 'pad') { removed.add(p.id); sendTo(p, { t: 'kick' }); }
  removePlayer(p);
  netWorld();
}
// `back` is a controller picking up where it left off, not a person joining.
function turnedOut(id, back) {
  if (back && removed.has(id)) { rawTo(id, '{"t":"kick"}'); return true; }
  removed.delete(id);
  return false;
}
function seatFor(id, name, screenId) {
  if (players.length >= CFG.maxPlayers) {
    const bot = players.slice().reverse().find(q => q.kind === 'cpu' || q.kind === 'kb');
    if (bot && phase === 'lobby') removePlayer(bot); else return null;
  }
  const p = makePlayer('pad', id, name, { screen: screenId || null });
  byId.set(id, p);
  if (phase === 'ready') joinBeforeStart(p);
  else if (phase !== 'lobby' && phase !== 'over') {
    if (match.respawn) joinLate(p);
    else { p.waiting = true; p.alive = false; p.group.visible = false; }
  }
  sfxTone(0.12, 520, 880, 0.15, 'triangle');
  refreshLobby();
  netWorld();
  return p;
}

function onClientMsg(id, body) {
  const c0 = body.charCodeAt(0);
  if (c0 === 105) {               // 'i' = input: i,x,y,ax,ay,f,lock[,sniper tilt in tenths of a degree, from a keyboard]
    const p = byId.get(id); if (!p) return;
    const a = body.split(',');
    p.input.x = clamp(+a[1] / 100, -1, 1) || 0; p.input.y = clamp(+a[2] / 100, -1, 1) || 0;
    p.input.ax = clamp(+a[3] / 100, -1, 1) || 0; p.input.ay = clamp(+a[4] / 100, -1, 1) || 0;
    const f = a[5] === '1', lk = a[6] === '1';
    // Latch the press. A quick tap can begin and end between two frames, and a
    // trigger that silently does nothing is the worst feeling in the game.
    if (f && !p.input.f) p.input.tap = true;
    if (lk && !p.input.lock) p.input.lockTap = true;
    p.input.f = f;
    p.input.lock = lk;
    if (a[7] !== undefined) p.input.elev = clamp(+a[7] / 10 * Math.PI / 180 || 0, -CFG.elevMax, CFG.elevMax);
    return;
  }
  if (c0 === 112) { rawTo(id, `{"t":"p","ts":${+body.slice(2) || 0}}`); return; }   // 'p' = ping echo
  if (c0 === 122) {               // 'z' = the scope's crosshair: heading and tilt in thousandths of a radian
    const p = byId.get(id), a = body.split(','), yaw = +a[1] / 1000, pitch = +a[2] / 1000;
    if (p && p.scope && Number.isFinite(yaw) && Number.isFinite(pitch)) { p.scope.yaw = yaw; p.scope.pitch = clamp(pitch, -CFG.scopeDown, CFG.scopeUp); }
    return;
  }
  let m; try { m = JSON.parse(body); } catch (e) { return; }
  let p = byId.get(id);
  const cl = clients.get(id);

  if (m.t === 'open') {
    if (p) { p.connected = true; p.goneAt = 0; p.byeAt = 0; p.freeAt = 0; p.lastSync = ''; refreshLobby(); }
    else rawTo(id, '{"t":"hello?"}');
    return;
  }
  if (m.t === 'hello') {
    const name = String(m.name || '').replace(/[\u0000-\u001f]/g, '').trim().slice(0, 12);
    const kind = m.as === 'view' ? 'view' : 'pad';
    if (m.v !== BUILD) { turnAway(id, kind, m.v === undefined); return; }
    clients.set(id, { kind, name });
    if (kind === 'view') {
      rawTo(id, JSON.stringify({ t: 'welcome', v: BUILD, room: roomCodeNow, pad: padBase }));
      netWorld(id);
      refreshLobby();
      return;
    }
    const via = String(m.via || '').replace(/[^a-z0-9]/gi, '').slice(0, 16) || null;
    if (!p && turnedOut(id, m.back)) return;
    if (p) { p.connected = true; p.goneAt = 0; p.byeAt = 0; p.freeAt = 0; if (name) { p.name = name; p.tagName.textContent = name; } if (via) p.screen = via; p.lastSync = ''; refreshLobby(); netWorld(); return; }
    if (!seatFor(id, name || null, via)) rawTo(id, '{"t":"full"}');
    return;
  }
  if (m.t === 'seat') {           // a guest screen wants to play, not just watch
    if (p || !cl || turnedOut(id, m.back)) return;
    if (!seatFor(id, String(m.name || '').trim().slice(0, 12) || null, id)) rawTo(id, '{"t":"full"}');
    return;
  }
  if (m.t === 'need') { if (cl) netWorld(id); return; }
  if (m.t === 'bye' || m.t === 'close') {
    clients.delete(id);
    if (!p) { refreshLobby(); return; }
    p.connected = false; p.input.x = p.input.y = p.input.ax = p.input.ay = 0; p.input.f = false; p.input.lock = false;
    p.scope = null; p.mapT = 0;
    const now = performance.now();
    p.goneAt = now;
    // Closing the tab says goodbye, so the seat goes almost at once. A socket
    // that just died could be a phone switching cell, so that waits a little
    // longer - but it still frees the seat, because a shut tab looks the same.
    p.byeAt = m.t === 'bye' ? now : 0;
    p.freeAt = now + (m.t === 'bye' ? 2500 : 6000);
    refreshLobby();
    checkAbandoned();
    netWorld();
    return;
  }
  if (!p) return;
  if (m.t === 'ready') setReady(p);
  else if (m.t === 'spawn') spawnNow(p);
  else if (m.t === 'use') useAbility(p, String(m.k));
  // Artillery let go: the bearing and reach the ring was at.
  else if (m.t === 'lob') p.input.shot = { ax: clamp(m.x / 100, -1, 1) || 0, ay: clamp(m.y / 100, -1, 1) || 0 };
  // The strike map: open it, and call the jets in on a spot.
  else if (m.t === 'map') openMap(p, !!m.on, m.k);
  else if (m.t === 'call') callAirStrike(p, m.x, m.z);
  else if (m.t === 'scope') openScope(p, !!m.on);
  else if (m.t === 'weapon') pickGun(p, m.w);
  else if (m.t === 'team') pickSide(p, m.v);
  else if (m.t === 'name') { const n = String(m.name || '').trim().slice(0, 12); if (n) { p.name = n; p.tagName.textContent = n; refreshLobby(); netWorld(); } }
  // Mode, arena, length and the player list are the big screen's business.
  // A phone picks its gun and its side, and that is the whole of it.
}

// ---------------- Outgoing: phones ----------------
let syncT = 0, aimT = 0;
function syncPads(force) {
  if (ROLE !== 'host') return;
  if (!force && syncT > 0) return;
  syncT = 0.08;
  const ranked = phase === 'over' ? ranking() : null;
  // When the session is over the phones get the whole table, not just their own line.
  const board = ranked ? ranked.map(q => [q.name, q.color, q.kills, q.deaths, q.caps, q.team == null ? -1 : q.team]) : null;
  const d = modeDef();
  const left = phase === 'ready' ? readyLeft() : 0;
  // The sides to pick from and how many are on each, while there is a choice.
  const sides = match.teams && phase === 'ready' ? TEAMS.slice(0, match.teamCount).map((_, i) => sideCount(i)) : null;
  for (const p of players) {
    if (p.kind !== 'pad' || !p.connected) continue;
    const w = weaponOf(p);
    const ph = p.waiting ? 'waiting' : phase;
    const s = {
      t: 's', v: BUILD, phase: ph, name: p.name, color: p.color, hp: +Math.max(0, p.hp).toFixed(2), alive: p.alive,
      kills: p.kills, deaths: p.deaths, round, rounds: match.rounds, count: players.length,
      msg: phase === 'outro' ? outroMsg : '',
      rank: ranked ? ranked.indexOf(p) + 1 : 0, total: players.length, board,
      objcol: match.mode === 'ctf' ? 'caps' : match.mode === 'dom' ? 'zones' : '',
      mode: match.mode, teams: match.teams ? 1 : 0, team: p.team, sides, one: sides && oneSided() ? 1 : 0,
      sc: match.teams ? standing().s : null, target: match.target,
      wp: p.weapon, ct: w.charge, hint: w.hint,
      setup: setupOpen ? 1 : 0,
      ticking: (phase === 'play' || phase === 'lobby') && p.alive,
      act: { sh: p.shieldT > 0 || p.shieldHold, nx: p.next, fl: p.carrying != null ? 1 : 0, sk: p.strike ? 1 : 0, sp: Math.ceil(p.boostT) },
      // Out of the fight: whether they come back this round, whether the clock is
      // stopped while they choose, and whether they have only just joined.
      rsp: match.respawn ? 1 : 0, hold: p.hold ? 1 : 0, fresh: p.fresh ? 1 : 0, scope: p.scope ? 1 : 0,
      // The ready step: whether this player has pressed START, how many have not,
      // and how the last round went.
      go: p.ready ? 1 : 0, left, last: phase === 'ready' && round > 1 ? outroMsg : '', map: MAP ? MAP.name : '',
      rdy: Object.keys(AB).filter(k => p.cd[k] <= 0).join(''),
    };
    const str = JSON.stringify(s);
    if (str !== p.lastSync) {
      p.lastSync = str;
      s.ab = {}; for (const k in AB) s.ab[k] = [+p.cd[k].toFixed(2), AB[k].total];
      s.rt = +Math.max(0, p.respawnT).toFixed(2);
      rawTo(p.id, JSON.stringify(s));
    }
  }
}

// A tiny, fast channel just for the aim needle: where the turret actually points,
// where the hull points, how far the shot is charged and whether the gun is ready.
function syncAim(dt) {
  if (ROLE !== 'host') return;
  aimT -= dt;
  if (aimT > 0) return;
  aimT = 0.05;
  for (const p of players) {
    if (p.kind !== 'pad' || !p.connected) continue;
    const tr = Math.round(wrap(p.h + p.tr) * 100), hull = Math.round(p.h * 100);
    const ch = Math.round(p.charge * 100);
    const fl = (p.cool <= 0 ? 1 : 0) | (p.lockOn ? 2 : 0) | (p.aligned ? 4 : 0) | (p.charging ? 8 : 0);
    rawTo(p.id, `a,${tr},${hull},${ch},${fl},${Math.round(p.cool * 100)},${Math.round(p.elev * 1000)}`);
  }
}

// ---------------- Outgoing: the strike map ----------------
// The arena from above, once per arena, and then where everybody is.
const r1 = n => Math.round(n * 10) / 10;
function arenaPlan() {
  const area = q => [r1(q.x0), r1(q.z0), r1(q.x1), r1(q.z1)];
  const css = hex => '#' + new THREE.Color(hex).getHexString();
  // The ground's own colour, near enough: the average of what it is painted with.
  const mean = new THREE.Color(0), c = new THREE.Color();
  let n = 0;
  for (let x = -ARENA; x <= ARENA; x += 4) for (let z = -ARENA; z <= ARENA; z += 4) {
    if (edgeDist(x, z) > -2 || groundHeight(x, z) < CFG.floor) continue;
    MAP.paint(c, x, z, 0, edgeDist(x, z), 0.5);
    mean.add(c); n++;
  }
  mean.multiplyScalar(1 / Math.max(1, n));
  return {
    t: 'plan', k: MAP.key, n: MAP.name, a: ARENA, c: MAP.shape === 'circle' ? 1 : 0,
    col: { ground: css(mean), pit: MAP.water ? css(MAP.water[1]) : '#2a211c', deck: css(MAP.look.top), ramp: css(MAP.look.ramp), bridge: css(MAP.look.deck || 0x8a6a45) },
    pits: terrain.pits.map(area), isles: terrain.islands.map(area), bridges: terrain.bridges.map(area),
    decks: terrain.decks.map(q => [...area(q), r1(q.h)]), ramps: terrain.ramps.map(q => [...area(q), q.axis === 'x' ? 1 : 0, r1(q.h0), r1(q.h1)]),
    walls: obstacles.map(o => (o.type === 'box' ? [r1(o.x), r1(o.z), r1(o.hw), r1(o.hd), +o.rot.toFixed(3)] : [r1(o.x), r1(o.z), r1(o.r)])),
  };
}
function openMap(p, on, has) {
  p.mapT = 0;
  if (!on || !p.alive || phase !== 'play') return;
  if (has !== MAP.key) sendTo(p, arenaPlan());
  p.mapT = 0.001;                                 // due now
}
// Ten times a second while it is open: everyone still in it, me first.
function syncMaps(dt) {
  for (const p of players) {
    if (!p.mapT) continue;
    if (!p.alive || !p.connected || phase !== 'play') { p.mapT = 0; continue; }
    p.mapT -= dt;
    if (p.mapT > 0) continue;
    p.mapT = 0.1;
    const rows = tanksInRound.filter(q => q.alive).map(q => [r1(q.x), r1(q.z), +q.h.toFixed(2), q === p ? 0 : isEnemy(p, q) ? 2 : 1, q.color, q.name]);
    sendTo(p, { t: 'mp', r: rows.sort((a, b) => a[3] - b[3]), z: zones.map(z => [z.x, z.z, z.r, z.owner]), g: flagState.filter(f => f.state !== 'off').map(f => [r1(f.x), r1(f.z), f.team]) });
  }
}

// ---------------- Outgoing: guest screens and scopes ----------------
// Looking down the scope: the gun follows the phone's crosshair, starting from
// wherever it was already pointing. Coming out of it levels the barrel again.
function openScope(p, on) {
  if (!on) { p.scope = null; p.elev = 0; }
  else if (p.alive && weaponOf(p).elev && (phase === 'play' || phase === 'lobby')) {
    p.scope = { yaw: wrap(p.h + p.tr), pitch: p.elev };
    p.lockOn = null;
    netWorld(p.id);
  }
  syncPads(true);
}

// A page from before the last update speaks an older language: half its buttons
// would do nothing and nobody could say why. So it is not seated, and it is told.
function turnAway(id, kind, ancient) {
  clients.delete(id);
  rawTo(id, JSON.stringify({ t: 'old', v: BUILD }));
  if (!ancient) return;
  // Pages from before there were version numbers do not know that message, so
  // they are handed something they do know how to show.
  const color = '#ffd34d', blank = { mode: 'lastman', teams: 0, target: 0, round: 0, rounds: 0 };
  if (kind === 'pad') {
    rawTo(id, JSON.stringify({ t: 's', ...blank, phase: 'outro', msg: 'This controller is out of date. Close this tab, then scan the code again to join.', name: 'Out of date', color, hp: 1, alive: true, kills: 0, deaths: 0, wp: 'cannon', act: {}, rdy: '' }));
  } else {
    rawTo(id, JSON.stringify({ t: 'w', ...blank, v: 0, map: 'quarry', time: 0, phase: 'lobby', pl: [], own: [] }));
    rawTo(id, JSON.stringify({ t: 'f', v: 0, ph: 'lobby', cl: 0, rd: 0, k: [], s: [], st: [], c: [0, 0, 100], bn: ['Out of date', 'Reload this page to join', color] }));
  }
}

function netEvent(ev) { if (ROLE === 'host' && streamIds().length) { pendingEvents.push(ev); if (pendingEvents.length > 40) pendingEvents.shift(); } }

function netWorld(onlyId) {
  if (ROLE !== 'host') return;
  const ids = onlyId ? [onlyId] : streamIds();
  if (!ids.length) return;
  if (!onlyId) worldVer++;
  const base = {
    t: 'w', v: worldVer, map: MAP ? MAP.key : 'quarry', mode: match.mode, teams: match.teams ? 1 : 0, tc: match.teamCount,
    target: match.target, time: match.time, rounds: match.rounds, round, phase, one: oneSided() ? 1 : 0,
    pl: players.map(p => [p.name, p.color, p.team == null ? -1 : p.team, p.kind, p.screen || '', p.weapon, p.ready ? 1 : 0, p.waiting || !needsReady(p) ? 0 : 1, p.screen && p.screen === p.id ? 1 : 0]),
    last: phase === 'ready' && round > 1 ? outroMsg : '',
    fin: phase === 'over' ? players.map(p => [p.best || 0, p.shots, p.hits]) : 0,
  };
  for (const id of ids) {
    base.own = players.map((p, i) => (p.screen === id || p.id === id ? i : -1)).filter(i => i >= 0);
    rawTo(id, JSON.stringify(base));
  }
}

let frameT = 0;
function netFrame(dt) {
  if (ROLE !== 'host') return;
  const ids = streamIds();
  if (!ids.length) { pendingEvents.length = 0; return; }
  frameT -= dt;
  if (frameT > 0) return;
  frameT = 0.05;                      // 20 snapshots a second
  const r2 = n => Math.round(n * 100) / 100;
  const f = {
    t: 'f', v: worldVer, ph: phase, cl: r2(clock), rd: round,
    sc: match.teams ? score.slice(0, match.teamCount).map(r2) : null,
    bn: bannerNow,
    k: players.map(p => [r2(p.x), r2(p.y), r2(p.z), r2(p.h), r2(p.tr), r2(Math.max(0, p.hp)),
      (p.alive ? 1 : 0) | (p.shieldT > 0 || p.shieldHold ? 2 : 0) | (p.charging ? 4 : 0) | (p.carrying != null ? 8 : 0) | (p.waiting ? 16 : 0) | (p.group.visible ? 32 : 0) | (p.lockOn ? 64 : 0) | (p.boostT > 0 ? 128 : 0) | (p.strike ? 256 : 0) | (p.scope ? 512 : 0),
      r2(p.charge), r2(p.elev), r2(p.cool), p.alive || !match.respawn ? 0 : p.hold ? -1 : r2(Math.max(0.01, p.respawnT))]),
    s: shells.map(s => [r2(s.x), r2(s.y), r2(s.z), s.w.shellR * (s.big ? 1.8 : 1)]),
    st: players.map(p => [p.kills, p.deaths, p.caps, p.wins]),
    c: [r2(cam.x), r2(cam.z), r2(cam.d)],
  };
  if (zones.length) f.z = zones.map(z => [z.owner, r2(z.cap), z.capTeam, z.contest ? 1 : 0]);
  if (flagState.length) f.g = flagState.map(fl => [r2(fl.x), r2(fl.y), r2(fl.z), fl.state, fl.carrier ? players.indexOf(fl.carrier) : -1]);
  if (crates.length) f.d = crates.map(c => [r2(c.x), r2(c.h), r2(c.z), c.landed ? 1 : 0, PICKUP_KEYS.indexOf(c.kind)]);
  if (pendingEvents.length) { f.e = pendingEvents; pendingEvents = []; }
  const str = JSON.stringify(f);
  for (const id of ids) rawTo(id, str);
}
