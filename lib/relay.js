// The relay: passes messages between the screen that runs a game and everyone
// who joined it. Two things use it: server.js, for a game on one Wi-Fi with no
// internet, and api/relay.js, which runs on the website for phones whose
// network will not let them reach the big screen directly.
// Zero dependencies: this is a small WebSocket server (RFC 6455) and a room list.
//
//   client -> host   the host is sent       "<clientId>|<message>"
//   host -> client   the host sends         "<clientId>|<message>"
//                    or to several          "<id>,<id>,<id>|<message>"
//                    or to everyone         "*|<message>"
//                    a leading "~" means    "skip anyone who is falling behind"
//
// Voices have lines of their own, from one thread to another, past the screens that are busy
// drawing (public/js/voice-worker.js). The host has no part in those. Everybody goes by an
// address there, made from a secret only they know, so nobody can take somebody else's place:
//
//   voice -> voice   one of them sends      "<address>,<address>|<message>"
//                    and each is sent       "<address of who it is from>|<message>"
//
// Messages of the relay's own carry no client id when they go to the host:
//   {"t":"relay","i":<which copy of the relay>,"life":<seconds>,"ids":[...]}
// and a client is told {"t":"relay",...,"host":0|1}, {"t":"host"} and {"t":"nohost"}.
// A voice is told {"t":"relay",...,"me":<its own address>}.
'use strict';
const crypto = require('crypto');

const PING_EVERY = 20000;        // keeps the line open, and finds the ones that died quietly
const SILENT = 65000;
const BEHIND = 48 * 1024;        // this much still unsent and a live picture is only making it worse
const HOPELESS = 2 * 1024 * 1024;

// ---------------- WebSocket ----------------
function frame(text, opcode = 1) {
  const payload = Buffer.from(text);
  const len = payload.length;
  let header;
  if (len < 126) header = Buffer.from([0x80 | opcode, len]);
  else if (len < 65536) { header = Buffer.alloc(4); header[0] = 0x80 | opcode; header[1] = 126; header.writeUInt16BE(len, 2); }
  else { header = Buffer.alloc(10); header[0] = 0x80 | opcode; header[1] = 127; header.writeBigUInt64BE(BigInt(len), 2); }
  return Buffer.concat([header, payload]);
}

function refuse(socket, why) {
  try { socket.end(`HTTP/1.1 ${why}\r\nConnection: close\r\nContent-Length: 0\r\n\r\n`); } catch (e) {}
}

// Finishes the handshake and turns the socket into { send, close, onText, onClose }.
function openSocket(req, socket, head, limits) {
  const key = req.headers['sec-websocket-key'];
  if (!key) { refuse(socket, '400 Bad Request'); return null; }
  const accept = crypto.createHash('sha1').update(key + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64');
  socket.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n' +
    `Sec-WebSocket-Accept: ${accept}\r\n\r\n`);
  if (socket.setTimeout) socket.setTimeout(0);
  if (socket.setNoDelay) socket.setNoDelay(true);        // no batching: every input goes out at once
  if (socket.setKeepAlive) socket.setKeepAlive(true, 5000);

  const line = { onText() {}, onClose() {}, heard: Date.now(), closed: false };
  const usable = () => !line.closed && !socket.destroyed && socket.writable;
  line.write = (bytes, skippable) => {
    if (!usable()) return;
    if (skippable && socket.writableLength > BEHIND) return;
    if (socket.writableLength > HOPELESS) { line.close(1008); return; }
    socket.write(bytes);
  };
  line.send = text => line.write(frame(text));
  line.close = code => {
    if (line.closed) return;
    if (usable()) { const b = Buffer.alloc(2); b.writeUInt16BE(code || 1000); try { socket.write(frame(b, 8)); } catch (e) {} }
    try { socket.end(); } catch (e) {}
    const t = setTimeout(() => socket.destroy(), 2000);
    if (t.unref) t.unref();
    done();
  };

  const done = () => {
    if (line.closed) return;
    line.closed = true;
    clearInterval(pinger);
    line.onClose();
  };
  const pinger = setInterval(() => {
    if (Date.now() - line.heard > SILENT) { line.close(1001); return; }
    if (usable()) socket.write(frame('', 9));
  }, PING_EVERY);
  if (pinger.unref) pinger.unref();

  let buf = Buffer.alloc(0), fragments = [], held = 0;
  let second = 0, count = 0, bytes = 0;
  const tooMuch = n => {                                    // more than any game would ever send
    const now = Math.floor(Date.now() / 1000);
    if (now !== second) { second = now; count = 0; bytes = 0; }
    return ++count > limits.perSecond || (bytes += n) > limits.bytes;
  };
  const read = chunk => {
    line.heard = Date.now();
    buf = buf.length ? Buffer.concat([buf, chunk]) : chunk;
    while (!line.closed && buf.length >= 2) {
      const fin = (buf[0] & 0x80) !== 0, opcode = buf[0] & 0x0f, masked = (buf[1] & 0x80) !== 0;
      let len = buf[1] & 0x7f, off = 2;
      if (len === 126) { if (buf.length < 4) return; len = buf.readUInt16BE(2); off = 4; }
      else if (len === 127) { if (buf.length < 10) return; len = Number(buf.readBigUInt64BE(2)); off = 10; }
      if (held + len > limits.message) { line.close(1009); return; }
      const maskAt = off;
      if (masked) off += 4;
      if (buf.length < off + len) return;
      let payload = buf.subarray(off, off + len);
      if (masked) {
        const m = buf.subarray(maskAt, maskAt + 4);
        payload = Buffer.from(payload);
        for (let i = 0; i < payload.length; i++) payload[i] ^= m[i & 3];
      }
      buf = buf.subarray(off + len);
      if (opcode === 8) { line.close(1000); return; }
      if (opcode === 9) { if (usable()) socket.write(frame(payload, 10)); continue; }
      if (opcode !== 0 && opcode !== 1) continue;           // pongs, and nothing here is binary
      fragments.push(payload); held += len;
      if (!fin) continue;
      const text = (fragments.length > 1 ? Buffer.concat(fragments) : payload).toString('utf8');
      fragments = []; held = 0;
      if (tooMuch(text.length)) { line.close(1008); return; }
      line.onText(text);
    }
  };
  socket.on('data', read);
  socket.on('close', done);
  socket.on('end', () => { try { socket.end(); } catch (e) {} done(); });
  socket.on('error', done);
  if (head && head.length) process.nextTick(read, head);    // may already hold the first message
  return line;
}

// ---------------- Rooms ----------------
const clean = (s, n) => String(s || '').replace(/[^a-z0-9]/gi, '').slice(0, n);

// single: one room and no codes, for the server on somebody's own PC.
// life:   how long a connection is allowed to last, in seconds. Both ends are
//         told, so they can open the next one before this one is cut off.
function createRelay({ single = false, life = 0, log = () => {}, maxRooms = 400, maxClients = 32 } = {}) {
  const me = crypto.randomBytes(3).toString('hex');          // which running copy of the relay this is
  const rooms = new Map();                                    // code -> { host, key, clients: Map(id -> line), voices: Map(address -> line) }

  const tidy = (code, room) => { if (!room.host && !room.clients.size && !room.voices.size && rooms.get(code) === room) rooms.delete(code); };
  const tellAll = (room, s) => { const f = frame(s); for (const c of room.clients.values()) c.write(f); };

  // A line that has been replaced. The other end hangs up by itself once the new
  // one is talking, so this only sweeps up after it.
  function retire(line, now) {
    line.onClose = () => {};
    if (now) { line.close(4001); return; }
    const t = setTimeout(() => line.close(1000), 3000);
    if (t.unref) t.unref();
  }

  // The screen running the game. A newer connection from the same screen takes
  // over from the one before it without anybody noticing.
  function joinHost(code, room, line, key) {
    const before = room.host, wasThere = !!before, prior = room.key;
    room.host = line; room.key = key;
    line.send(JSON.stringify({ t: 'relay', i: me, life, ids: [...room.clients.keys()] }));
    // (Two screens open at once on one PC: the older is told to stand down for good.)
    if (before) retire(before, prior !== key); else log('Main screen connected');
    if (!wasThere) tellAll(room, '{"t":"host"}');
    line.onText = msg => {
      const bar = msg.indexOf('|');
      if (bar < 1) return;
      let to = msg.slice(0, bar);
      const f = frame(msg.slice(bar + 1));
      const skippable = to[0] === '~';
      if (skippable) to = to.slice(1);
      if (to === '*') { for (const c of room.clients.values()) c.write(f, skippable); return; }
      for (const id of to.split(',')) { const c = room.clients.get(id); if (c) c.write(f, skippable); }
    };
    line.onClose = () => {
      if (room.host !== line) return;
      room.host = null;
      log('Main screen disconnected');
      tellAll(room, '{"t":"nohost"}');
      tidy(code, room);
    };
  }

  function joinClient(code, room, line, id) {
    const before = room.clients.get(id);
    room.clients.set(id, line);
    if (before) retire(before);
    line.send(JSON.stringify({ t: 'relay', i: me, life, host: room.host ? 1 : 0 }));
    if (room.host) room.host.send(`${id}|{"t":"open"}`);
    else if (single) line.send('{"t":"nohost"}');
    line.onText = msg => { if (room.host) room.host.send(`${id}|${msg}`); };
    line.onClose = () => {
      if (room.clients.get(id) !== line) return;
      room.clients.delete(id);
      if (room.host) room.host.send(`${id}|{"t":"close"}`);
      tidy(code, room);
    };
  }

  function joinVoice(code, room, line, at) {
    const before = room.voices.get(at);
    room.voices.set(at, line);
    if (before) retire(before);
    line.send(JSON.stringify({ t: 'relay', i: me, life, me: at }));
    line.onText = msg => {
      const bar = msg.indexOf('|');
      if (bar < 1) return;
      const f = frame(`${at}|${msg.slice(bar + 1)}`);
      for (const to of new Set(msg.slice(0, bar).split(','))) { const v = room.voices.get(to); if (v) v.write(f, true); }
    };
    line.onClose = () => { if (room.voices.get(at) === line) { room.voices.delete(at); tidy(code, room); } };
  }

  // One request to open a WebSocket: ?role=host&room=CODE&key=SECRET, or
  // ?role=pad|client|voice&room=CODE&id=ID. On a single-room server the code is left out.
  function connect(req, socket, head) {
    socket.on('error', () => {});
    let q;
    try { q = new URL(req.url, 'http://x').searchParams; } catch (e) { refuse(socket, '400 Bad Request'); return; }
    const role = q.get('role'), code = single ? '*' : clean(q.get('room'), 8).toUpperCase();
    const isVoice = role === 'voice', id = clean(q.get('id'), isVoice ? 40 : 16), key = clean(q.get('key'), 24), isHost = role === 'host';
    if (!code || (!isHost && (!['pad', 'client', 'view', 'voice'].includes(role) || id.length < (isVoice ? 16 : 1))) || (isHost && !single && !key)) { refuse(socket, '400 Bad Request'); return; }
    let room = rooms.get(code);
    if (!room && rooms.size >= maxRooms) { refuse(socket, '503 Service Unavailable'); return; }
    const at = isVoice ? crypto.createHash('sha256').update(id).digest('hex').slice(0, 12) : id, others = room && (isVoice ? room.voices : room.clients);
    if (room && !isHost && others.size >= maxClients && !others.has(at)) { refuse(socket, '503 Service Unavailable'); return; }
    // The host sends the whole match; a phone or a guest sends its own two thumbs.
    const line = openSocket(req, socket, head, isHost ? { message: 1 << 20, perSecond: 4000, bytes: 6 << 20 } : isVoice ? { message: 2048, perSecond: 160, bytes: 1 << 17 } : { message: 1 << 16, perSecond: 400, bytes: 1 << 18 });
    if (!line) return;
    if (!room) { room = { host: null, key: '', clients: new Map(), voices: new Map() }; rooms.set(code, room); }
    if (isVoice) { joinVoice(code, room, line, at); return; }
    if (!isHost) { joinClient(code, room, line, id); return; }
    // Somebody else's game is already using this code.
    if (room.host && !single && room.key !== key) { line.send('{"t":"taken"}'); line.close(1000); return; }
    joinHost(code, room, line, key);
  }

  return { connect, id: me, rooms };
}

module.exports = { createRelay };
