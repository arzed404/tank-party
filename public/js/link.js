'use strict';
// The way into a game, for everyone who joins one: controllers, guest screens and
// people playing on their phone.
//
//   local    the game runs from server.js on this Wi-Fi: one WebSocket to it
//   direct   a WebRTC link straight to the screen that runs the game. The fastest,
//            but plenty of Wi-Fi routers keep the devices on them apart, and
//            phones have started asking permission for it
//   relay    through this website (api/relay.js). It works wherever the page
//            itself loads, so it is what the others fall back to
//
// A direct link gets a head start. If it has not opened by then the relay is
// tried as well, whichever opens first is used, and a direct link that turns up
// late takes over. A device that needed the relay last time starts both at once.

const PEER_PREFIX = 'tankparty-v2-';
const relayUrl = q => `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/api/relay?${new URLSearchParams(q)}`;
const cleanCode = s => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);

// Is this page being served by server.js on somebody's own PC, or by the website?
async function findMode() {
  try {
    const r = await fetch('/info', { cache: 'no-store' });
    if (r.ok && (r.headers.get('content-type') || '').includes('json')) return { mode: 'local', info: await r.json() };
  } catch (e) {}
  return { mode: 'online', info: null };
}

// A second channel on a direct link, for what people say. The game's own channel delivers
// everything, and in order, so that one lost packet holds up all that come after it. A word
// is no use to anybody when it is late. This channel never waits for one. Instead every
// message brings the one before it along once more, so it takes two lost in a row to miss any.
const LANE = 77;                     // its number, the same at both ends: neither has to ask the other
function makeLane(conn, onText) {
  let dc = null, n = 0, last = '';
  try { dc = conn.peerConnection.createDataChannel('voice', { negotiated: true, id: LANE, ordered: false, maxRetransmits: 0 }); } catch (e) { return null; }
  // <number>|<message>|<the one before it>. Each is passed on once, and not always in order.
  const had = new Set();
  const pass = (k, text) => { if (!text || had.has(k)) return; had.add(k); if (had.size > 99) had.delete(had.values().next().value); onText(text); };
  dc.onmessage = e => textOf(e.data, t => { const [k, now, was] = t.split('|'); pass(k - 1, was); pass(+k, now); });
  return {
    // Did it take it? If not, there is still the other channel.
    send(text) {
      if (dc.readyState !== 'open') return false;
      if (dc.bufferedAmount < 8e3) { try { dc.send(`${++n}|${text}|${last}`); } catch (e) { return false; } last = text; }
      return true;
    },
  };
}

// id: this device's own id · role: 'pad' or 'client'
// onOpen(way, moved): there is a line to the game (moved: the same game, by another way)
// onText(text): something the game said · onDown(): the line went dead; it redials by itself
// say(text): what to tell the person while there is no line
function makeLink({ id, role, onOpen, onText, onDown = () => {}, say = () => {} }) {
  const HEAD_START = 2600;           // what a direct link gets to itself
  const DIRECT_LIMIT = 14000;        // and how long it may keep trying behind the relay's back
  const QUIET = 8000;                // nothing at all for this long: the line is dead, whatever it says
  let mode = '', room = '', want = false, way = '', tries = 0, began = 0, heardAt = 0, quiet = false;
  let ws = null;                                            // local
  let peer = null, direct = null, missing = false, knock = '';   // direct
  let relay = null, waiting = null, relayFails = 0;         // relay: the one in use, and one with nobody at the far end yet
  let lastErr = '';
  const calls = new Set();
  const now = () => performance.now();

  const T = {};
  const cancel = k => { clearTimeout(T[k]); delete T[k]; };
  const later = (k, ms, fn) => { cancel(k); T[k] = setTimeout(() => { delete T[k]; fn(); }, Math.max(0, ms)); };
  const note = s => { lastErr = String(s).slice(0, 140); };

  const usedRelay = () => { try { return Date.now() - (+localStorage.getItem('tp_relay') || 0) < 30 * 864e5; } catch (e) { return false; } };
  const remember = on => { try { if (on) localStorage.setItem('tp_relay', String(Date.now())); else localStorage.removeItem('tp_relay'); } catch (e) {} };

  // ---- the state of the line ----
  function start(m, code) { mode = m; room = code || ''; want = true; tries = 0; missing = quiet = false; clearInterval(T.tick); T.tick = setInterval(tick, 1000); begin(); }
  function begin() {
    if (!want || way) return;
    if (mode === 'local') { dialLocal(); return; }
    began = now(); missing = false;
    tell();
    dialDirect();
    later('relay', tries || usedRelay() ? 0 : HEAD_START, dialRelay);
  }
  function up(by) {
    const moved = !!way && way !== by;
    way = by; tries = 0; heardAt = now(); missing = false;
    cancel('again');
    if (by === 'direct') { ['relay', 'swap', 'look', 'direct'].forEach(cancel); remember(false); dropRelay(); }
    if (by === 'relay') { ['relay', 'look'].forEach(cancel); remember(true); later('direct', DIRECT_LIMIT - (now() - began), stopDirect); }
    onOpen(by, moved);
  }
  function down(by, why) {
    if (way !== by) return;
    way = '';
    if (why) note(why);
    if (!want) return;
    onDown();
    again();
  }
  function again() { if (want) later('again', tries++ ? Math.min(4000, 400 + tries * 500) : 150, begin); }
  function heard(text) { heardAt = now(); quiet = false; onText(text); }
  function tick() {
    if (!want) return;
    if (way && now() - heardAt > QUIET) {
      quiet = true;
      const by = way;
      if (by === 'local' && ws) { ws.onclose = null; ws.close(); ws = null; }
      if (by === 'direct' && direct) { const c = direct; direct = null; try { c.close(); } catch (e) {} }
      if (by === 'relay' && relay) { hangUp(relay); relay = null; }
      down(by, 'nothing heard for ' + QUIET / 1000 + ' s');
    }
    tell();
  }
  function tell() {
    if (way || !want) return;
    say(quiet ? 'The game is not answering. Its screen may be asleep or in the background.'
      : mode === 'local' ? (tries ? 'Reconnecting...' : 'Joining...')
      : missing ? `Room ${room} is not open. Check the code, and that the game is still running.`
      : waiting ? `Waiting for room ${room} to answer. Is the game open on its screen?`
      : now() - began > HEAD_START + 400 && relayFails < 2 ? 'This network blocks the direct way in. Going through the website instead...'
      : relayFails > 1 ? 'Cannot get through to the game yet. Still trying...'
      : tries ? 'Reconnecting...' : `Joining room ${room}...`);
  }

  // ---- local ----
  function dialLocal() {
    if (ws && ws.readyState < 2) return;
    tell();
    const s = ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws?role=${role}&id=${id}`);
    s.onopen = () => { if (ws === s) up('local'); };
    s.onmessage = e => { if (ws === s && !ofRelay(e.data, ['relay', 'host'])) heard(e.data); };
    s.onclose = () => {
      if (ws !== s) return;
      ws = null;
      if (way) down('local', 'socket closed'); else if (want) { onDown(); again(); }
    };
  }

  // ---- direct ----
  function dialDirect() {
    if (!want || way === 'direct') return;
    if (!window.Peer || !window.RTCPeerConnection) { note(window.Peer ? 'this browser has no WebRTC' : 'the connection library did not load'); return; }
    if (peer && !peer.destroyed) {
      if (peer.open) { call(); return; }
      if (!peer.disconnected) return;                        // on its way: it calls when it is open
    }
    stopPeer();
    const p = peer = new Peer({ debug: 1, config: rtcConfig() });
    // PeerJS has no event for "the handshake simply never happened".
    later('signal', 9000, () => { if (peer !== p || p.open) return; note('no answer from the matchmaking server in 9 s'); stopPeer(); if (!way) later('signal', 2500, dialDirect); });
    p.on('open', () => { if (peer === p) { cancel('signal'); call(); } });
    p.on('disconnected', () => setTimeout(() => { if (peer === p && !p.destroyed && p.disconnected) p.reconnect(); }, 1500));
    p.on('error', err => {
      if (peer !== p) return;
      const t = (err && err.type) || 'error';
      note(`${t}: ${(err && err.message) || ''}`);
      // Nobody by that name at the matchmaking server: a wrong code, or a game that closed.
      if (t === 'peer-unavailable') missing = !(relay || way);
      tell();
      if (!way) later('call', 2500, dialDirect);
    });
  }
  function call() {
    if (!want || way === 'direct' || !peer || !peer.open) return;
    while (calls.size > 2) end([...calls][0]);
    let c;
    // `relay` asks the game to come to the relay as well, and says which copy of it.
    try { c = peer.connect(PEER_PREFIX + room, { metadata: { id, relay: knock || (usedRelay() ? 1 : 0) }, serialization: 'raw', reliable: true }); } catch (e) { note(e && e.message); }
    if (!c) return;
    calls.add(c);
    const limit = setTimeout(() => { if (c.open) return; note('direct link did not open: ' + stuck(c)); end(c); if (!way) dialDirect(); }, 12000);
    const gone = why => { clearTimeout(limit); calls.delete(c); if (direct === c) { direct = null; down('direct', why); } };
    c.on('open', () => {
      clearTimeout(limit); calls.delete(c);
      if (!want) { end(c); return; }
      const old = direct;
      direct = c; c.lane = makeLane(c, heard);
      if (old) end(old);
      for (const other of [...calls]) end(other);
      up('direct');
    });
    c.on('data', d => textOf(d, heard));
    c.on('close', () => gone('direct link closed'));
    c.on('error', e => gone('direct link: ' + ((e && (e.type || e.message)) || 'error')));
  }
  const end = c => { calls.delete(c); try { c.close(); } catch (e) {} };
  const stuck = c => { const pc = c.peerConnection; return pc ? 'ice ' + pc.iceConnectionState : 'no answer'; };
  function stopPeer() { cancel('signal'); const p = peer; peer = null; if (p) { try { p.destroy(); } catch (e) {} } }
  function stopDirect() { if (way === 'direct') return; cancel('call'); for (const c of [...calls]) end(c); stopPeer(); }

  // ---- relay ----
  // What the relay itself says, rather than the game: { t: 'relay' | 'host' | 'nohost' }.
  function ofRelay(text, kinds) {
    if (text.length > 160) return null;
    const m = /^\{"t":"(relay|host|nohost)"/.exec(text);
    return m && kinds.includes(m[1]) ? JSON.parse(text) : null;
  }
  const hangUp = s => { s.onclose = null; s.onmessage = null; try { s.close(); } catch (e) {} };
  function dropRelay() { for (const s of [relay, waiting]) if (s) hangUp(s); relay = waiting = null; }
  function dialRelay() {
    if (!want || way === 'direct') return;
    let s;
    const fail = why => { relayFails++; note('relay: ' + why); if (want && !way) { tell(); later('relay', relayFails > 2 ? 9000 : 1500, dialRelay); } };
    try { s = new WebSocket(relayUrl({ role, room, id })); } catch (e) { fail(e.message); return; }
    let greeted = false;
    const limit = setTimeout(() => { if (!greeted) { hangUp(s); fail('no answer in 8 s'); } }, 8000);
    s.onmessage = e => {
      const m = ofRelay(e.data, ['relay', 'host', 'nohost']);
      if (!m) { if (s === relay) heard(e.data); return; }
      if (m.t === 'relay') {
        greeted = true; relayFails = 0; clearTimeout(limit);
        s.tag = m.i; s.life = m.life;
        if (way === 'direct' || !want) { hangUp(s); return; }
        if (m.host) take(s); else hold(s);
      } else if (m.t === 'host') { if (s === waiting) take(s); }
      else if (s === relay) { relay = null; hold(s); down('relay', 'the game left the relay'); }
    };
    s.onclose = () => {
      clearTimeout(limit);
      if (s === waiting) { waiting = null; if (!way) later('relay', 1200, dialRelay); }
      else if (s === relay) { relay = null; cancel('swap'); down('relay', 'relay closed'); }
      else if (!greeted) fail('would not open');
    };
  }
  // The game is at the far end: this is the line now. The website cuts every
  // connection off after a few minutes, so the next one is opened well before that.
  function take(s) {
    const old = relay;
    relay = s;
    if (waiting && waiting !== s) hangUp(waiting);
    waiting = null; knock = '';
    if (old && old !== s) hangUp(old);
    if (s.life) later('swap', s.life * 1000 * (0.7 + Math.random() * 0.12), dialRelay);
    if (way !== 'relay') up('relay');
  }
  // Nobody there yet. Ask the game to come, by way of the matchmaking server, and
  // look again shortly in case it is at another copy of the relay.
  function hold(s) {
    if (waiting && waiting !== s) hangUp(waiting);
    waiting = s; knock = s.tag;
    if (way !== 'direct') dialDirect();
    later('look', 4500, () => { if (waiting === s && way !== 'direct') dialRelay(); });
    tell();
  }

  // ---- for the page ----
  function send(text) {
    if (way === 'direct') { if (direct && direct.open) { try { direct.send(text); } catch (e) {} } return; }
    const s = way === 'relay' ? relay : way === 'local' ? ws : null;
    if (s && s.readyState === 1) s.send(text);
  }
  // Something that is of no use when it is late: what somebody here is saying.
  function hurry(text) { if (way !== 'direct' || !direct || !direct.lane || !direct.lane.send(text)) send(text); }
  // Hanging up for good. The goodbye that was just said gets a moment to leave.
  function close() {
    want = false; way = '';
    for (const k in T) { clearTimeout(T[k]); clearInterval(T[k]); delete T[k]; }
    const c = direct; direct = null;
    if (ws) { ws.onclose = null; ws.close(); ws = null; }
    dropRelay();
    for (const o of [...calls]) end(o);
    const p = peer; peer = null;
    setTimeout(() => { if (c) end(c); if (p) { try { p.destroy(); } catch (e) {} } }, 250);
  }
  // A phone that was asleep comes back with a dead line and no event to say so.
  function wake() {
    if (!want) return;
    const s = way === 'relay' ? relay : ws;
    if (way === 'direct' ? direct && direct.open : way && s && s.readyState === 1) { heardAt = Math.max(heardAt, now() - QUIET + 2500); return; }
    tries = 0;
    if (way) down(way, 'asleep'); else begin();
  }
  const info = () => [
    'link     ' + (way ? `up, ${way}` : want ? 'not up' : 'closed') + (tries ? `, try ${tries}` : ''),
    'direct   ' + (direct ? 'open' : peer ? (peer.open ? `matchmaking ok, ${calls.size ? 'calling (' + [...calls].map(stuck).join(', ') + ')' : 'idle'}` : 'reaching matchmaking') : 'off'),
    'relay    ' + (relay ? 'open ' + relay.tag : waiting ? 'open ' + waiting.tag + ', game not there' : relayFails ? `failed ${relayFails} times` : 'off'),
    'last     ' + (lastErr || 'nothing reported'),
  ];

  return { start, send, hurry, close, wake, info, get way() { return way; }, get wanted() { return want; }, get mode() { return mode; }, get quiet() { return quiet; } };
}
