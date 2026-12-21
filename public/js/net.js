'use strict';
// Host networking. Phones and guest screens are both "clients": phones send
// input, guest screens receive a stream of the match and draw it themselves.

const PEER_PREFIX = 'tankparty-v2-';
const net = { mode: null, send: () => {} };
const clients = new Map();         // client id -> { kind, name }
let roomCodeNow = '', padBase = '';
let worldVer = 0, pendingEvents = [];

function rawTo(id, s) { if (ROLE !== 'view') net.send(id, s); }
function sendTo(p, obj) { if (p && p.kind === 'pad' && p.connected) rawTo(p.id, JSON.stringify(obj)); }
function markAllOffline() { for (const p of players) if (p.kind === 'pad') { p.connected = false; p.goneAt = performance.now(); } refreshLobby(); }
function viewerCount() { let n = 0; for (const c of clients.values()) if (c.kind === 'view') n++; return n; }
function viewerIds() { const a = []; for (const [id, c] of clients) if (c.kind === 'view') a.push(id); return a; }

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
    peer = new Peer(PEER_PREFIX + code, { debug: 1 });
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
      conn.on('data', d => onClientMsg(id, typeof d === 'string' ? d : String(d)));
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
function seatFor(id, name, screenId) {
  if (players.length >= CFG.maxPlayers) {
    const bot = players.slice().reverse().find(q => q.kind === 'cpu' || q.kind === 'kb');
    if (bot && phase === 'lobby') removePlayer(bot); else return null;
  }
  const p = makePlayer('pad', id, name, { screen: screenId || null });
  byId.set(id, p);
  if (phase !== 'lobby' && phase !== 'over') {
    if (match.respawn) {
      // Team modes respawn anyway, so a late joiner drops straight in.
      if (match.teams) {
        const a = players.filter(q => q.team === 0).length, b = players.filter(q => q.team === 1).length;
        p.team = a <= b ? 0 : 1;
        recolor(p, TEAMS[p.team].pal[(players.filter(q => q.team === p.team).length - 1) % 4]);
      }
      p.alive = false; p.hp = 0; p.respawnT = 0.8;
      tanksInRound.push(p);
    } else { p.waiting = true; p.alive = false; p.group.visible = false; }
  }
  sfxTone(0.12, 520, 880, 0.15, 'triangle');
  refreshLobby();
  netWorld();
  return p;
}

function onClientMsg(id, body) {
  const c0 = body.charCodeAt(0);
  if (c0 === 105) {               // 'i' = input: i,x,y,ax,ay,f,lock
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
    return;
  }
  if (c0 === 112) { rawTo(id, `{"t":"p","ts":${+body.slice(2) || 0}}`); return; }   // 'p' = ping echo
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
    clients.set(id, { kind, name });
    if (kind === 'view') {
      rawTo(id, JSON.stringify({ t: 'welcome', room: roomCodeNow, pad: padBase }));
      netWorld(id);
      refreshLobby();
      return;
    }
    const via = String(m.via || '').replace(/[^a-z0-9]/gi, '').slice(0, 16) || null;
    if (p) { p.connected = true; p.goneAt = 0; p.byeAt = 0; p.freeAt = 0; if (name) { p.name = name; p.tagName.textContent = name; } if (via) p.screen = via; p.lastSync = ''; refreshLobby(); netWorld(); return; }
    if (!seatFor(id, name || null, via)) rawTo(id, '{"t":"full"}');
    return;
  }
  if (m.t === 'seat') {           // a guest screen wants to play, not just watch
    if (p) return;
    if (!seatFor(id, String(m.name || '').trim().slice(0, 12) || null, id)) rawTo(id, '{"t":"full"}');
    return;
  }
  if (m.t === 'need') { netWorld(id); return; }
  if (m.t === 'bye' || m.t === 'close') {
    clients.delete(id);
    if (!p) { refreshLobby(); return; }
    p.connected = false; p.input.x = p.input.y = p.input.ax = p.input.ay = 0; p.input.f = false; p.input.lock = false;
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
  if (m.t === 'use') useAbility(p, String(m.k));
  else if (m.t === 'loadout') { if (OFFENSIVE[m.off] && !(phase === 'play' && p.alive)) { p.off = m.off; syncPads(true); } }
  else if (m.t === 'weapon') { if (WEAPONS[m.w] && !(phase === 'play' && p.alive)) { p.weapon = m.w; syncPads(true); } }
  else if (m.t === 'team') { if (phase === 'lobby' || phase === 'over') { p.teamWanted = m.v == null ? null : (+m.v ? 1 : 0); syncPads(true); } }
  else if (m.t === 'name') { const n = String(m.name || '').trim().slice(0, 12); if (n) { p.name = n; p.tagName.textContent = n; refreshLobby(); netWorld(); } }
  else if (m.t === 'start' || m.t === 'pick' || m.t === 'go' || m.t === 'back' || m.t === 'rm' || m.t === 'addcpu') {
    if (players.find(q => q.kind === 'pad' && q.connected) !== p) return;
    if (phase !== 'lobby' && phase !== 'over') return;
    if (m.t === 'start') openSetup();
    else if (m.t === 'pick' && setupOpen) { if (m.mode) choose('mode', m.mode); if (m.map) choose('map', m.map); if (m.len != null) choose('len', m.len); }
    else if (m.t === 'go' && setupOpen) goSetup();
    else if (m.t === 'back' && setupOpen) closeSetup();
    else if (m.t === 'rm') removeByColor(m.c);
    else if (m.t === 'addcpu' && players.length < CFG.maxPlayers) { makePlayer('cpu', null, null); refreshLobby(); netWorld(); }
  }
}

// ---------------- Outgoing: phones ----------------
let syncT = 0, aimT = 0;
function syncPads(force) {
  if (ROLE === 'view') return;
  if (!force && syncT > 0) return;
  syncT = 0.08;
  const vip = players.find(q => q.kind === 'pad' && q.connected);
  const ranked = phase === 'over' ? ranking() : null;
  // When the session is over the phones get the whole table, not just their own line.
  const board = ranked ? ranked.map(q => [q.name, q.color, q.kills, q.deaths, q.caps, q.team == null ? -1 : q.team]) : null;
  const d = modeDef();
  const setup = setupOpen ? {
    mode: pick.mode, map: pick.map, len: pick.len,
    modes: MODE_KEYS.map(k => [k, MODES[k].short]),
    maps: (pick.mode ? [...mapsFor(pick.mode), MIX] : MAPS).map(x => [x.key, x.name]),
    lens: pick.mode ? MODES[pick.mode].lengths.map(l => l[0]) : [],
    pl: players.map(q => [q.colorIdx, q.name, q.kind, q.color]),
  } : null;
  for (const p of players) {
    if (p.kind !== 'pad' || !p.connected) continue;
    const w = weaponOf(p);
    const ph = p.waiting ? 'waiting' : phase;
    const s = {
      t: 's', phase: ph, name: p.name, color: p.color, hp: +Math.max(0, p.hp).toFixed(2), alive: p.alive,
      kills: p.kills, deaths: p.deaths, round, rounds: match.rounds, count: players.length,
      vip: p === vip, canStart: canStart(), msg: phase === 'outro' ? outroMsg : '',
      rank: ranked ? ranked.indexOf(p) + 1 : 0, total: players.length, board,
      objcol: match.mode === 'ctf' ? 'caps' : match.mode === 'dom' ? 'zones' : '',
      mode: match.mode, teams: match.teams ? 1 : 0, team: p.team, want: p.teamWanted ?? null,
      sc: match.teams ? [Math.floor(score[0]), Math.floor(score[1])] : null, target: match.target,
      wp: p.weapon, ct: w.charge, nf: w.needFull ? 1 : 0, hint: w.hint,
      off: p.off, setup,
      ticking: (phase === 'play' || phase === 'lobby') && p.alive,
      act: { sh: p.shieldT > 0, nx: p.next, rp: p.rapidT > 0, fl: p.carrying != null ? 1 : 0 },
      rdy: Object.keys(AB).filter(k => p.cd[k] <= 0).join(''),
    };
    const str = JSON.stringify(s);
    if (str !== p.lastSync) {
      p.lastSync = str;
      s.ab = {}; for (const k in AB) s.ab[k] = [+p.cd[k].toFixed(2), AB[k].total];
      rawTo(p.id, JSON.stringify(s));
    }
  }
}

// A tiny, fast channel just for the aim needle: where the turret actually points,
// where the hull points, how far the shot is charged and whether the gun is ready.
function syncAim(dt) {
  if (ROLE === 'view') return;
  aimT -= dt;
  if (aimT > 0) return;
  aimT = 0.05;
  for (const p of players) {
    if (p.kind !== 'pad' || !p.connected) continue;
    const tr = Math.round(wrap(p.h + p.tr) * 100), hull = Math.round(p.h * 100);
    const ch = Math.round(p.charge * 100);
    const fl = (p.cool <= 0 ? 1 : 0) | (p.lockOn ? 2 : 0) | (p.aligned ? 4 : 0) | (p.charging ? 8 : 0);
    rawTo(p.id, `a,${tr},${hull},${ch},${fl},${Math.round(p.cool * 100)}`);
  }
}

// ---------------- Outgoing: guest screens ----------------
function netEvent(ev) { if (ROLE !== 'view' && viewerCount()) { pendingEvents.push(ev); if (pendingEvents.length > 40) pendingEvents.shift(); } }

function netWorld(onlyId) {
  if (ROLE === 'view') return;
  const ids = onlyId ? [onlyId] : viewerIds();
  if (!ids.length) return;
  if (!onlyId) worldVer++;
  const base = {
    t: 'w', v: worldVer, map: MAP ? MAP.key : 'quarry', mode: match.mode, teams: match.teams ? 1 : 0,
    target: match.target, time: match.time, rounds: match.rounds, round, phase,
    pl: players.map(p => [p.name, p.color, p.team == null ? -1 : p.team, p.kind, p.screen || '', p.weapon]),
  };
  for (const id of ids) {
    base.own = players.map((p, i) => (p.screen === id ? i : -1)).filter(i => i >= 0);
    rawTo(id, JSON.stringify(base));
  }
}

let frameT = 0;
function netFrame(dt) {
  if (ROLE === 'view') return;
  if (!viewerCount()) { pendingEvents.length = 0; return; }
  frameT -= dt;
  if (frameT > 0) return;
  frameT = 0.05;                      // 20 snapshots a second
  const r2 = n => Math.round(n * 100) / 100;
  const f = {
    t: 'f', v: worldVer, ph: phase, cl: r2(clock), rd: round,
    sc: match.teams ? [r2(score[0]), r2(score[1])] : null,
    bn: bannerNow,
    k: players.map(p => [r2(p.x), r2(p.y), r2(p.z), r2(p.h), r2(p.tr), r2(Math.max(0, p.hp)),
      (p.alive ? 1 : 0) | (p.shieldT > 0 ? 2 : 0) | (p.charging ? 4 : 0) | (p.carrying != null ? 8 : 0) | (p.waiting ? 16 : 0) | (p.group.visible ? 32 : 0) | (p.lockOn ? 64 : 0),
      r2(p.charge)]),
    s: shells.map(s => [r2(s.x), r2(s.y), r2(s.z), s.w.shellR * (s.big ? 1.8 : 1)]),
    st: players.map(p => [p.kills, p.deaths, p.caps, p.wins]),
    c: [r2(cam.x), r2(cam.z), r2(cam.d)],
  };
  if (zones.length) f.z = zones.map(z => [z.owner, r2(z.cap), z.capTeam, z.contest ? 1 : 0]);
  if (flagState.length) f.g = flagState.map(fl => [r2(fl.x), r2(fl.y), r2(fl.z), fl.state, fl.carrier ? players.indexOf(fl.carrier) : -1]);
  if (crates.length) f.d = crates.map(c => [r2(c.x), r2(c.h), r2(c.z), c.landed ? 1 : 0]);
  if (pendingEvents.length) { f.e = pendingEvents; pendingEvents = []; }
  const str = JSON.stringify(f);
  for (const id of viewerIds()) rawTo(id, str);
}
