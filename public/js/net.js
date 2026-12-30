'use strict';
// Host networking. Phones and guest screens are both "clients": phones send
// input, guest screens receive a stream of the match and draw it themselves. A
// phone looking down its sniper scope gets that same stream while it does, and
// somebody playing on their own phone (`hand`), or in the same way on a computer
// (`desk`), is a guest screen with a seat.

// net.send: to one of them. net.cast: the same words to several, which anyone who
// is falling behind may miss - there is another picture of the match right after.
// net.hurry: the same, for what is no use to anybody when it is late.
const net = { mode: null, send: () => {}, cast: (ids, s) => { for (const id of ids) net.send(id, s); }, hurry: (ids, s) => net.cast(ids, s) };
const clients = new Map();         // client id -> { kind, name }
// Where the controllers of this room open, and where people it invites are sent:
// the same page, unless the game is running on a phone and there is no big screen.
let roomCodeNow = '', padBase = '', joinPath = '/pad';
let worldVer = 0, pendingEvents = [];
// The match a phone that hosts has lined up, for the others to see while they
// wait: [mode, arena, length, teams]. A big screen has its own page for that.
let nextUp = () => 0;

function rawTo(id, s) { if (ROLE === 'host') net.send(id, s); }
function castTo(ids, s) { if (ROLE === 'host') net.cast(ids, s); }
function hurryTo(ids, s) { if (ROLE === 'host') net.hurry(ids, s); }
// News for one player alone. Whoever is playing on this very page is told directly.
let tellMe = () => {};
function sendTo(p, obj) { if (p && p.kind === 'touch') tellMe(obj); else if (p && p.kind === 'pad' && p.connected) rawTo(p.id, JSON.stringify(obj)); }
function markAllOffline() { for (const p of players) if (p.kind === 'pad') { p.connected = false; p.goneAt = performance.now(); } refreshLobby(); }
// Closing the big screen ends the session for everyone. Without this the phones
// are left holding a controller for a game that is not there any more, retrying
// into the dark; a guest screen is left watching a frozen arena.
function announceEnd() { tellAll({ t: 'end' }); }
function tellAll(obj) {
  if (ROLE !== 'host') return;
  const s = JSON.stringify(obj);
  try {
    if (net.mode === 'local') net.send('*', s);
    else for (const id of links.keys()) rawTo(id, s);
  } catch (e) {}
}
addEventListener('pagehide', e => { if (!e.persisted) announceEnd(); });
addEventListener('beforeunload', announceEnd);
// A browser stops a game whose tab is in the background, and everybody's match
// with it. They are told that it is only asleep, and when it is back.
document.addEventListener('visibilitychange', () => tellAll({ t: 'nap', on: document.hidden ? 1 : 0 }));

function viewerCount() { let n = 0; for (const c of clients.values()) if (c.kind === 'view' && !c.hand) n++; return n; }
// Everyone who needs the match streamed: the extra screens, and any open scope.
const scoped = p => p.kind === 'pad' && p.connected && !!p.scope && p.screen !== p.id;
function streamIds() { const a = []; for (const [id, c] of clients) if (c.kind === 'view') a.push(id); for (const p of players) if (scoped(p)) a.push(p.id); return a; }

async function initNet() {
  if (location.protocol === 'file:') { serverMsg('Start the server first: run  node server.js  in this folder, then open http://localhost:8080'); return; }
  const { info } = await findMode();
  if (info && info.padUrl) startLocal(info); else startOnline();
}

// The room is open. `url` is the address of its controllers.
function showJoin(url, code) {
  padBase = url; roomCodeNow = code || '';
  paintJoin(joinPath === '/pad' ? url : url.replace(/\/pad\b/, joinPath) + (code ? '' : '?join'), roomCodeNow);
}
const roomUrl = code => `${location.origin}/pad?room=${code}`;

// Something only this tab knows, so that nobody else can take over its room.
function hostKey() {
  let k = null;
  try { k = sessionStorage.getItem('tp_key'); } catch (e) {}
  if (!k) { k = Math.random().toString(36).slice(2, 12) + Math.random().toString(36).slice(2, 12); try { sessionStorage.setItem('tp_key', k); } catch (e) {} }
  return k;
}

function startLocal(info) {
  net.mode = 'local';
  showJoin(info.padUrl, '');
  if (info.ip === 'localhost') paintJoin(null);
  let ws = null;
  net.send = (id, s) => { if (ws && ws.readyState === 1) ws.send(id + '|' + s); };
  net.cast = (ids, s) => { if (ws && ws.readyState === 1 && ids.length) ws.send(`~${ids.join(',')}|${s}`); };
  const connect = () => {
    ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws?role=host&key=${hostKey()}`);
    ws.onopen = () => { serverMsg(''); markAllOffline(); };
    ws.onmessage = e => {
      const d = e.data, bar = d.indexOf('|');
      if (d[0] === '{') { for (const id of JSON.parse(d).ids || []) onClientMsg(id, '{"t":"open"}'); return; }
      if (bar > 0) onClientMsg(d.slice(0, bar), d.slice(bar + 1));
    };
    ws.onclose = e => {
      if (e.code === 4001) { serverMsg('The game has been opened in another tab. Close this one, or reload it to take over.'); return; }
      serverMsg('Lost connection to the server. Retrying...'); setTimeout(connect, 1000);
    };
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

// Over the internet. Everyone is reached by a direct link where that works, and
// through the relay on this website where it does not (see link.js for the other
// end of both). The relay is only used while somebody may need it: it has a
// monthly allowance, and a game nobody is stuck outside of has no use for it.
const links = new Map();            // client id -> { direct, lane, relay, use }
function startOnline() {
  net.mode = 'online';
  const code = { now: roomCode(false) };
  Voice.up(VoiceHub.here, { room: () => code.now });
  const live = l => (l && l.use === 'direct' && l.direct && l.direct.open ? 'direct' : l && l.relay ? 'relay' : l && l.direct && l.direct.open ? 'direct' : '');
  const linkOf = id => { let l = links.get(id); if (!l) links.set(id, l = { direct: null, lane: null, relay: null, use: '' }); return l; };
  net.send = (id, s) => {
    const l = links.get(id), way = live(l);
    if (way === 'direct') { try { l.direct.send(s); } catch (e) {} } else if (way === 'relay' && l.relay.readyState === 1) l.relay.send(`${id}|${s}`);
  };
  // One upload for everybody on the relay, however many they are.
  net.cast = (ids, s) => {
    const by = new Map();
    for (const id of ids) {
      const l = links.get(id), way = live(l);
      if (way === 'direct') { const dc = l.direct.dataChannel; if (!dc || dc.bufferedAmount < 48e3) { try { l.direct.send(s); } catch (e) {} } }
      else if (way === 'relay') { if (!by.has(l.relay)) by.set(l.relay, []); by.get(l.relay).push(id); }
    }
    for (const [ws, list] of by) if (ws.readyState === 1 && ws.bufferedAmount < 96e3) ws.send(`~${list.join(',')}|${s}`);
  };
  net.hurry = (ids, s) => {
    const rest = ids.filter(id => { const l = links.get(id); return live(l) !== 'direct' || !l.lane || !l.lane.send(s); });
    if (rest.length) net.cast(rest, s);
  };
  // Somebody's line opened or closed. With two of them, the newer is the one in use.
  const opened = (id, way, what) => { const l = linkOf(id); l[way] = what; l.use = way; onClientMsg(id, '{"t":"open"}'); };
  const closed = (id, way, what) => {
    const l = links.get(id);
    if (!l || l[way] !== what) return;
    l[way] = null;
    if (live(l)) { l.use = live(l); return; }
    links.delete(id);
    onClientMsg(id, '{"t":"close"}');
  };

  // ---- the relay ----
  // Which copies of the relay this screen is connected to. It is one, unless the
  // website happens to be running two and somebody came in through the other.
  const socks = new Map();
  let dialing = null, fails = 0, notBefore = 0, needUntil = 0, usedAt = performance.now(), off = false, matchmaking = false;
  const needRelay = secs => { needUntil = Math.max(needUntil, performance.now() + secs * 1000); checkRelay(); };
  function relayWanted() {
    const now = performance.now();
    if (off) return false;
    if (now < needUntil) return true;
    for (const l of links.values()) if (l.relay) return true;
    if (now - usedAt > 10 * 60e3) return false;               // a tab somebody forgot about
    // Without the matchmaking server it is the only way in. And around the time
    // people join, it is already there when their phone looks for it.
    return !matchmaking || (!document.hidden && phase !== 'play');
  }
  function checkRelay() {
    const want = relayWanted();
    if (want && !socks.size && !dialing && performance.now() > notBefore) dialRelay();
    if (!want && socks.size) for (const ws of [...socks.values()]) { drop(ws); try { ws.close(); } catch (e) {} }
  }
  function dialRelay() {
    let ws;
    try { ws = new WebSocket(relayUrl({ role: 'host', room: code.now, key: hostKey() })); } catch (e) { off = true; return; }
    dialing = ws;
    ws.onmessage = e => {
      const d = e.data;
      if (d[0] === '{') { greeted(ws, JSON.parse(d)); return; }
      const bar = d.indexOf('|');
      if (bar < 1) return;
      const id = d.slice(0, bar), body = d.slice(bar + 1);
      if (body === '{"t":"open"}') opened(id, 'relay', ws);
      else if (body === '{"t":"close"}') { closed(id, 'relay', ws); needRelay(120); }
      else { if (!links.has(id)) opened(id, 'relay', ws); onClientMsg(id, body); }
    };
    ws.onclose = () => {
      if (dialing === ws) { dialing = null; fails++; notBefore = performance.now() + Math.min(30000, 700 * 2 ** fails); }
      else if (ws.tag) needRelay(20);
      drop(ws);
    };
  }
  function greeted(ws, m) {
    if (m.t === 'taken') { off = true; ws.onclose = null; dialing = null; return; }
    if (m.t !== 'relay') return;
    if (dialing === ws) dialing = null;
    fails = 0;
    const old = socks.get(m.i);
    ws.tag = m.i; socks.set(m.i, ws);
    // The same people as a moment ago, on a newer connection: nothing to announce.
    const here = new Set(m.ids || []);
    if (old) for (const [id, l] of [...links]) if (l.relay === old) { if (here.has(id)) { l.relay = ws; here.delete(id); } else closed(id, 'relay', old); }
    if (old) { old.onclose = old.onmessage = null; clearTimeout(old.next); try { old.close(); } catch (e) {} }
    for (const id of here) opened(id, 'relay', ws);
    // The website ends every connection after a few minutes, so the next one is
    // open before this one goes.
    if (m.life) ws.next = setTimeout(() => { if (relayWanted()) dialRelay(); }, m.life * 1000 * 0.8);
  }
  function drop(ws) {
    clearTimeout(ws.next);
    if (socks.get(ws.tag) === ws) socks.delete(ws.tag);
    for (const [id, l] of [...links]) if (l.relay === ws) closed(id, 'relay', ws);
  }
  // Somebody is waiting at a copy of the relay we are not connected to: dial
  // until we land on that one.
  function goTo(tag, tries = 0) {
    if (off || tries > 5 || socks.has(tag)) return;
    if (!dialing) dialRelay();
    setTimeout(() => goTo(tag, tries + 1), 900);
  }
  setInterval(checkRelay, 1000);
  for (const ev of ['pointerdown', 'keydown']) addEventListener(ev, () => { usedAt = performance.now(); });

  // ---- direct links ----
  if (!window.Peer) { showJoin(roomUrl(code.now), code.now); checkRelay(); return; }
  paintJoin('');
  let peer = null, retryT = 0;
  const open = () => {
    peer = new Peer(PEER_PREFIX + code.now, { debug: 1, config: rtcConfig() });
    peer.on('open', () => { matchmaking = true; serverMsg(''); showJoin(roomUrl(code.now), code.now); });
    peer.on('connection', conn => {
      const meta = conn.metadata || {}, id = String(meta.id || '').replace(/[^a-z0-9]/gi, '').slice(0, 16);
      if (!id) { conn.close(); return; }
      usedAt = performance.now();
      // They found us, but that is no promise that the link will open. If it has
      // not in a moment, or this phone knows it will not, meet them at the relay.
      if (meta.relay) { needRelay(60); if (typeof meta.relay === 'string') goTo(meta.relay); }
      else setTimeout(() => { if (!conn.open) needRelay(60); }, 1300);
      conn.on('open', () => {
        const l = linkOf(id), old = l.direct;
        l.lane = makeLane(conn, m => onClientMsg(id, m));
        opened(id, 'direct', conn);
        if (old && old !== conn) { try { old.close(); } catch (e) {} }
      });
      conn.on('data', d => textOf(d, m => onClientMsg(id, m)));
      const gone = () => closed(id, 'direct', conn);
      conn.on('close', gone);
      conn.on('error', gone);
    });
    peer.on('disconnected', () => { matchmaking = false; setTimeout(() => { if (!peer.destroyed && peer.disconnected) peer.reconnect(); }, 1500); });
    peer.on('error', err => {
      if (err.type === 'unavailable-id') { code.now = roomCode(true); peer.destroy(); open(); return; }
      if (['network', 'server-error', 'socket-error', 'socket-closed'].includes(err.type)) {
        matchmaking = false;
        // The room still opens: whoever comes in through the relay gets in.
        if (!roomCodeNow) showJoin(roomUrl(code.now), code.now);
        checkRelay();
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
  if (p.kind === 'pad') { removed.add(p.id); sendTo(p, { t: 'kick' }); VoiceHub.drop(p.id); }
  removePlayer(p);
  netWorld();
}
// `back` is a controller picking up where it left off, not a person joining.
function turnedOut(id, back) {
  if (back && removed.has(id)) { rawTo(id, '{"t":"kick"}'); return true; }
  removed.delete(id);
  return false;
}
function seatFor(id, name, screenId, hand) {
  if (players.length >= CFG.maxPlayers) {
    const bot = players.slice().reverse().find(q => q.kind === 'cpu' || q.kind === 'kb');
    if (bot && phase === 'lobby') removePlayer(bot); else return null;
  }
  const p = makePlayer('pad', id, name, { screen: screenId || null, hand });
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
    if (f && !p.input.f) p.input.tap++;
    if (lk && !p.input.lock) p.input.lockTap = true;
    p.input.f = f;
    p.input.lock = lk;
    if (a[7] !== undefined) p.input.elev = clamp(+a[7] / 10 * Math.PI / 180 || 0, -CFG.elevMax, CFG.elevMax);
    return;
  }
  if (c0 === 106) {               // 'j' = input from a phone that plays: j,x,y,heading,f,how far out the artillery ring is
    const p = byId.get(id); if (!p) return;
    const a = body.split(','), q = p.input, yaw = +a[3] / 1000, f = a[4] === '1';
    q.x = clamp(+a[1] / 100, -1, 1) || 0; q.y = clamp(+a[2] / 100, -1, 1) || 0;
    if (Number.isFinite(yaw)) q.yaw = wrap(yaw);
    q.reach = clamp(+a[5] / 10, 0, 99) || 0;
    if (f && !q.f) q.tap++;
    q.f = f;
    return;
  }
  if (c0 === 112) { rawTo(id, `{"t":"p","ts":${+body.slice(2) || 0}}`); return; }   // 'p' = ping echo
  if (c0 === 122) {               // 'z' = the scope's crosshair: heading and tilt in thousandths of a radian
    const p = byId.get(id), a = body.split(','), yaw = +a[1] / 1000, pitch = +a[2] / 1000;
    if (p && p.scope && Number.isFinite(yaw) && Number.isFinite(pitch)) { p.scope.yaw = yaw; p.scope.pitch = clamp(pitch, -CFG.scopeDown, CFG.scopeUp); }
    return;
  }
  if (c0 === 118) { VoiceHub.from(id, body); return; }        // 'v' = a bit of what they are saying
  let m; try { m = JSON.parse(body); } catch (e) { return; }
  let p = byId.get(id);
  const cl = clients.get(id);

  // Somebody at the door who has not said yet how they want to play: what sort of
  // game is this? The answer takes no seat, and nobody else hears of it.
  if (m.t === 'who') {
    const boss = players.find(q => q.kind === 'touch');
    rawTo(id, JSON.stringify({ t: 'here', v: BUILD, tv: joinPath === '/pad' ? 1 : 0, by: boss ? boss.name : '' }));
    return;
  }
  if (m.t === 'open') {
    if (p) { p.connected = true; p.goneAt = 0; p.byeAt = 0; p.freeAt = 0; p.lastSync = ''; refreshLobby(); }
    else rawTo(id, '{"t":"hello?"}');
    return;
  }
  if (m.t === 'hello') {
    const name = String(m.name || '').replace(/[\u0000-\u001f]/g, '').trim().slice(0, 12);
    const kind = m.as === 'view' ? 'view' : 'pad';
    if (m.v !== BUILD) { turnAway(id, kind, m.v === undefined); return; }
    // A controller needs a screen to look at. This game has none, unless somebody
    // brought one along, so they are asked to play on their phone like the rest.
    if (kind === 'pad' && joinPath !== '/pad' && !m.via && !p) { rawTo(id, '{"t":"play"}'); return; }
    clients.set(id, { kind, name, hand: +m.hand || 0 });         // 1: a phone, 2: a computer
    VoiceHub.greet(id);
    if (kind === 'view') {
      rawTo(id, JSON.stringify({ t: 'welcome', v: BUILD, room: roomCodeNow, pad: padBase, tv: joinPath === '/pad' ? 1 : 0 }));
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
    if (!seatFor(id, String(m.name || '').trim().slice(0, 12) || null, id, cl.hand)) rawTo(id, '{"t":"full"}');
    return;
  }
  if (m.t === 'need') { if (cl) netWorld(id); return; }
  if (m.t === 'vc' || m.t === 'vn') { if (cl) VoiceHub.news(id, m); return; }
  if (m.t === 'bye' || m.t === 'close') {
    clients.delete(id);
    VoiceHub.drop(id);
    if (!p) { refreshLobby(); return; }
    p.connected = false; p.input.x = p.input.y = p.input.ax = p.input.ay = 0; p.input.f = false; p.input.lock = false;
    p.scope = null; p.mapT = 0;
    const now = performance.now();
    p.goneAt = now;
    // Closing the tab says goodbye, so the seat goes almost at once. A socket
    // that just died could be a phone switching cell, so that waits a little
    // longer - but it still frees the seat, because a shut tab looks the same.
    // (The line closing after a goodbye is not news.)
    // A phone that plays may only be reloading its page, which takes it longer
    // than it takes a controller; `quit` is somebody who pressed Leave.
    if (m.t === 'bye') { p.byeAt = p.byeAt || now; if (m.quit) p.byeAt = -1e9; }
    p.freeAt = p.byeAt ? p.byeAt + (p.hand ? 5000 : 2500) : now + 6000;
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
  else if (m.t === 'lob') p.input.shot = m.d === undefined ? { ax: clamp(m.x / 100, -1, 1) || 0, ay: clamp(m.y / 100, -1, 1) || 0 } : { ang: +m.a / 1000 || 0, dist: clamp(+m.d / 10, 0, 99) || 0 };
  // The strike map: open it, and call the jets in on a spot.
  else if (m.t === 'map') openMap(p, !!m.on, m.k);
  else if (m.t === 'call') callAirStrike(p, m.x, m.z);
  else if (m.t === 'scope') openScope(p, !!m.on);
  else if (m.t === 'weapon') pickGun(p, m.w, !!m.q);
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
  const d = modeDef(), { note, back } = rule(), on = phase === 'play';
  const board = ranked ? ranked.map(q => [q.name, q.color, ...d.cols.map(c => colOf(q, c[1]))]) : null;
  const left = phase === 'ready' ? readyLeft() : 0;
  // The sides to pick from and how many are on each, while there is a choice.
  const sides = match.teams && phase === 'ready' ? TEAMS.slice(0, match.teamCount).map((_, i) => sideCount(i)) : null;
  for (const p of players) {
    if (p.kind !== 'pad' || !p.connected) continue;
    const w = weaponOf(p);
    const ph = p.waiting ? 'waiting' : phase;
    const s = {
      t: 's', v: BUILD, phase: ph, name: p.name, color: p.color, hp: +Math.max(0, p.hp).toFixed(2), alive: p.alive,
      n: p[d.count], deaths: p.deaths, round, rounds: match.rounds, count: players.length,
      msg: phase === 'outro' ? outroMsg : '',
      rank: ranked ? ranked.indexOf(p) + 1 : 0, total: players.length, board,
      mode: match.mode, teams: match.teams ? 1 : 0, team: p.team, sides, one: sides && oneSided() ? 1 : 0,
      sc: match.teams ? standing().s : null, target: match.target,
      wp: p.weapon, hint: w.hint, un: p.undead ? 1 : 0, bm: p.bomb ? 1 : 0, sl: p.slowT > 0 ? 1 : 0,
      // How things stand for them, in a line; whether a repair is any use; whether they get
      // up again by themselves; and what they had on them when they were destroyed.
      nt: on && note ? note(p) : null, fx: mendable(p) ? 1 : 0, bk: on && back && back(p) != null ? 1 : 0, ls: !p.alive && p.spilt || 0,
      setup: setupOpen ? 1 : 0,
      ticking: (phase === 'play' || phase === 'lobby') && p.alive,
      act: { sh: p.shieldT > 0 || p.shieldHold, nx: p.next, rp: p.rapid, fl: p.carrying != null ? 1 : 0, sk: p.strike ? 1 : 0, sp: Math.ceil(p.boostT) },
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
    if (p.kind !== 'pad' || !p.connected || p.screen === p.id) continue;      // a screen has it in its stream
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
  // The ground's own colour, near enough: the average of what there is of it.
  const mean = new THREE.Color(0), c = new THREE.Color();
  let n = 0;
  for (let x = 4 - ARENA; x < ARENA; x += 4) for (let z = 4 - DEEP; z < DEEP; z += 4) if (Math.abs(groundHeight(x, z)) < 0.05) { mean.add(floorColor(x, z, c)); n++; }
  mean.multiplyScalar(1 / Math.max(1, n));
  const deep = MAP.water ? MAP.water[0] : null, wet = deep ? css(deep[2] === 'lava' ? 0xe0561c : deep[1]) : '#2a211c';
  return {
    t: 'plan', k: MAP.key, n: MAP.name, a: ARENA, b: DEEP,
    col: { ground: css(mean), pit: wet, deck: css(MAP.look.top), ramp: css(MAP.look.ramp), bridge: css(MAP.look.deck || 0x8a6a45) },
    pits: terrain.pits.map(area), isles: terrain.islands.map(area), bridges: terrain.bridges.map(area), shore: shoreLoops(),
    decks: terrain.decks.map(q => [...area(q), r1(q.h)]), ramps: terrain.ramps.map(q => [...area(q), q.axis === 'x' ? 1 : 0, r1(q.h0), r1(q.h1)]),
    walls: obstacles.filter(o => o.br > 0.42).map(o => (o.type === 'box' ? [r1(o.x), r1(o.z), r1(o.hw), r1(o.hd), +o.rot.toFixed(3)] : [r1(o.x), r1(o.z), r1(o.r)])),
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
    const { floor, blips } = rule(), at = q => ({ ...q, x: r1(q.x), z: r1(q.z), y: undefined });
    const rows = tanksInRound.filter(q => q.alive).map(q => [r1(q.x), r1(q.z), +q.h.toFixed(2), q === p ? 0 : isEnemy(p, q) ? 2 : 1, q.color, q.name]);
    sendTo(p, { t: 'mp', r: rows.sort((a, b) => a[3] - b[3]), z: zones.map(z => [z.x, z.z, z.r, z.owner]), g: flagState.filter(f => f.state !== 'off').map(f => [r1(f.x), r1(f.z), f.team]), f: floor ? floor() : undefined, b: blips ? blips(p).map(at) : undefined });
  }
}

// ---------------- Outgoing: guest screens and scopes ----------------
// Aiming down the gun, through the scope or from beside the barrel: it follows the
// phone's crosshair, starting from wherever it was already pointing. Coming out of it
// levels the barrel again.
function openScope(p, on) {
  if (!on) { p.scope = null; p.elev = 0; }
  else if (p.alive && weaponOf(p).sight && (phase === 'play' || phase === 'lobby')) {
    p.scope = { yaw: wrap(p.h + p.tr), pitch: weaponOf(p).elev ? p.elev : 0 };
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
  VoiceHub.touch();
  const ids = onlyId ? [onlyId] : streamIds();
  if (!ids.length) return;
  if (!onlyId) worldVer++;
  const base = {
    t: 'w', v: worldVer, map: MAP ? MAP.key : 'quarry', mode: match.mode, teams: match.teams ? 1 : 0, tc: match.teamCount,
    target: match.target, time: match.time, rounds: match.rounds, round, phase, one: oneSided() ? 1 : 0,
    pl: players.map(p => [p.name, p.color, p.team == null ? -1 : p.team, p.kind, p.screen || '', p.weapon, p.ready ? 1 : 0, p.waiting || !needsReady(p) ? 0 : 1, p.screen && p.screen === p.id ? 1 : 0, p.desk ? 1 : 0]),
    last: phase === 'ready' && round > 1 ? outroMsg : '', nx: phase === 'lobby' || phase === 'over' ? nextUp() : 0,
    fin: phase === 'over' ? players.map(p => [p.best || 0, p.shots, p.hits]) : 0, seed: match.seed,
  };
  for (const id of ids) {
    base.own = players.map((p, i) => (p.screen === id || p.id === id ? i : -1)).filter(i => i >= 0);
    rawTo(id, JSON.stringify(base));
  }
}

let frameT = 0;
// What only changes now and then - scores, points, flags, crates, the shout
// across the screen - is sent when it does, and repeated twice a second for
// anybody who missed it. (0: there is none.) Whoever is watching keeps the last
// of each. On a phone's data, and on the relay's allowance, that is a third off.
const slow = {}, SLOW_AGAIN = 10;
let slowTurn = 0;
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
    k: players.map(p => [r2(p.x), r2(p.y), r2(p.z), r2(p.h), r2(p.tr), r2(Math.max(0, p.hp)),
      (p.alive ? 1 : 0) | (p.shieldT > 0 || p.shieldHold ? 2 : 0) | (p.charging ? 4 : 0) | (p.carrying != null ? 8 : 0) | (p.waiting ? 16 : 0) | (p.group.visible ? 32 : 0) | (p.lockOn ? 64 : 0) | (p.boostT > 0 ? 128 : 0) | (p.strike ? 256 : 0) | (p.scope ? 512 : 0) | (p.laser ? 1024 : 0) | (p.next ? 2048 << SPECIAL.indexOf(p.next) : 0) | p.rapid << 13
      | (p.undead ? 32768 : 0) | (p.slowT > 0 ? 65536 : 0) | (p.bomb ? 131072 : 0) | (p.leapT > 0 ? 262144 : 0),
      r2(p.charge), r2(p.elev), r2(p.cool), p.alive || !match.respawn ? 0 : p.hold ? -1 : r2(Math.max(0.01, p.respawnT))]),
    s: shells.map(s => [r2(s.x), r2(s.y), r2(s.z), shellSize(s.w, s.kind), players.indexOf(s.owner), ...(s.kind ? [SPECIAL.indexOf(s.kind) + 1] : [])]),
    b: rule().live ? rule().live() : undefined,
  };
  const now = {
    sc: match.teams ? score.slice(0, match.teamCount).map(r2) : 0,
    bn: bannerNow || 0,
    st: players.map(p => [p.kills, p.deaths, p.caps, p.wins]),
    c: [Math.round(cam.x), Math.round(cam.z), Math.round(cam.d)],
    z: zones.length ? zones.map(z => [z.owner, r2(z.cap), z.capTeam, z.contest ? 1 : 0]) : 0,
    o: rule().pack ? rule().pack() : 0,
    g: flagState.length ? flagState.map(fl => [r2(fl.x), r2(fl.y), r2(fl.z), fl.state, fl.carrier ? players.indexOf(fl.carrier) : -1]) : 0,
    d: crates.length ? crates.map(c => [r2(c.x), r2(c.h), r2(c.z), c.landed ? 1 : 0, PICKUP_KEYS.indexOf(c.kind), ...(c.left < DROP.fade ? [r2(c.left)] : [])]) : 0,
  };
  const all = ++slowTurn % SLOW_AGAIN === 0;
  for (const k in now) {
    const s = JSON.stringify(now[k]);
    if (all || s !== slow[k]) { slow[k] = s; f[k] = now[k]; }
  }
  if (pendingEvents.length) { f.e = pendingEvents; pendingEvents = []; }
  castTo(ids, JSON.stringify(f));
}
