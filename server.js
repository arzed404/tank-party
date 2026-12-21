// Tank Party local server: serves the game and relays phone input to the big screen.
// Zero dependencies. Run: node server.js   (optional: PORT=9000 node server.js)
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');

const PORT = Number(process.env.PORT) || 8080;
const PUBLIC = path.join(__dirname, 'public');
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.png': 'image/png',
  '.svg': 'image/svg+xml', '.glb': 'model/gltf-binary', '.gltf': 'model/gltf+json',
};

// Pick the address phones on the same Wi-Fi can reach.
function lanAddress() {
  const skip = /(vEthernet|VirtualBox|VMware|WSL|Hyper-V|docker|vbox|utun|tailscale|zerotier|Loopback)/i;
  const candidates = [];
  for (const [name, list] of Object.entries(os.networkInterfaces())) {
    for (const a of list || []) {
      if (a.family !== 'IPv4' && a.family !== 4) continue;
      if (a.internal) continue;
      let score = 0;
      if (/^192\.168\./.test(a.address)) score += 3;
      else if (/^10\./.test(a.address)) score += 2;
      else if (/^172\.(1[6-9]|2\d|3[01])\./.test(a.address)) score += 1;
      if (/wi-?fi|wlan|wireless/i.test(name)) score += 2;
      if (skip.test(name)) score -= 10;
      candidates.push({ address: a.address, score });
    }
  }
  candidates.sort((a, b) => b.score - a.score);
  return candidates.length ? candidates[0].address : 'localhost';
}
const HOST_IP = process.env.HOST_IP || lanAddress();

// ---------- HTTP ----------
const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  let p = url.pathname;
  if (p === '/info') {
    res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    return res.end(JSON.stringify({ padUrl: `http://${HOST_IP}:${PORT}/pad`, ip: HOST_IP, port: PORT }));
  }
  if (p === '/') p = '/index.html';
  if (p === '/pad' || p === '/pad/') p = '/pad.html';
  const file = path.normalize(path.join(PUBLIC, p));
  if (!file.startsWith(PUBLIC)) { res.writeHead(403); return res.end(); }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404, { 'Content-Type': 'text/plain' }); return res.end('Not found'); }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    res.end(data);
  });
});

// ---------- Minimal WebSocket (RFC 6455) ----------
function wsAccept(req, socket) {
  const key = req.headers['sec-websocket-key'];
  if (!key) { socket.destroy(); return false; }
  const accept = crypto.createHash('sha1').update(key + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64');
  socket.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n' +
    `Sec-WebSocket-Accept: ${accept}\r\n\r\n`);
  socket.setNoDelay(true);          // no Nagle batching: send every input immediately
  socket.setKeepAlive(true, 5000);
  return true;
}

function frame(text, opcode = 1) {
  const payload = Buffer.from(text);
  const len = payload.length;
  let header;
  if (len < 126) { header = Buffer.from([0x80 | opcode, len]); }
  else if (len < 65536) { header = Buffer.alloc(4); header[0] = 0x80 | opcode; header[1] = 126; header.writeUInt16BE(len, 2); }
  else { header = Buffer.alloc(10); header[0] = 0x80 | opcode; header[1] = 127; header.writeBigUInt64BE(BigInt(len), 2); }
  return Buffer.concat([header, payload]);
}

function send(socket, text) {
  if (socket && !socket.destroyed && socket.writable) socket.write(frame(text));
}

// Parses incoming frames; calls onText for each complete text message.
function attachReader(socket, onText, onClose) {
  let buf = Buffer.alloc(0);
  let fragments = [];
  socket.on('data', chunk => {
    buf = buf.length ? Buffer.concat([buf, chunk]) : chunk;
    while (buf.length >= 2) {
      const fin = (buf[0] & 0x80) !== 0;
      const opcode = buf[0] & 0x0f;
      const masked = (buf[1] & 0x80) !== 0;
      let len = buf[1] & 0x7f;
      let off = 2;
      if (len === 126) { if (buf.length < 4) return; len = buf.readUInt16BE(2); off = 4; }
      else if (len === 127) { if (buf.length < 10) return; len = Number(buf.readBigUInt64BE(2)); off = 10; }
      if (len > 1 << 20) { socket.destroy(); return; }
      const maskOff = off;
      if (masked) off += 4;
      if (buf.length < off + len) return;
      let payload = buf.subarray(off, off + len);
      if (masked) {
        const m = buf.subarray(maskOff, maskOff + 4);
        payload = Buffer.from(payload);
        for (let i = 0; i < payload.length; i++) payload[i] ^= m[i & 3];
      }
      buf = buf.subarray(off + len);
      if (opcode === 8) { try { socket.write(frame('', 8)); } catch (e) {} socket.end(); return; }
      if (opcode === 9) { try { socket.write(Buffer.concat([Buffer.from([0x8a, payload.length]), payload])); } catch (e) {} continue; }
      if (opcode === 10) continue;
      if (opcode === 1 || opcode === 0) {
        fragments.push(payload);
        if (fin) { const msg = Buffer.concat(fragments).toString('utf8'); fragments = []; onText(msg); }
      }
    }
  });
  let closed = false;
  const done = () => { if (!closed) { closed = true; onClose(); } };
  socket.on('close', done);
  socket.on('end', done);
  socket.on('error', done);
}

// ---------- Relay ----------
// Host (the main screen) <-> server <-> clients (phones and extra screens).
// Client -> host:  server forwards "<clientId>|<message>"
// Host -> client:  host sends "<clientId>|<message>" or "*|<message>" for everyone
let host = null;
const pads = new Map(); // id -> socket

server.on('upgrade', (req, socket) => {
  const url = new URL(req.url, 'http://x');
  if (url.pathname !== '/ws') { socket.destroy(); return; }
  const role = url.searchParams.get('role');
  if (!wsAccept(req, socket)) return;

  if (role === 'host') {
    if (host) { try { host.end(); } catch (e) {} }
    host = socket;
    console.log('Main screen connected');
    for (const id of pads.keys()) send(host, `${id}|{"t":"open"}`);
    attachReader(socket, msg => {
      const bar = msg.indexOf('|');
      if (bar < 1) return;
      const to = msg.slice(0, bar), body = msg.slice(bar + 1);
      if (to === '*') { const f = frame(body); for (const s of pads.values()) if (s.writable) s.write(f); }
      else send(pads.get(to), body);
    }, () => {
      if (host === socket) { host = null; console.log('Main screen disconnected'); for (const s of pads.values()) send(s, '{"t":"nohost"}'); }
    });
    return;
  }

  // "pad" is a phone, "client"/"view" is another screen: the relay treats them alike.
  const id = (url.searchParams.get('id') || '').replace(/[^a-z0-9]/gi, '').slice(0, 16);
  if (!['pad', 'client', 'view'].includes(role) || !id) { socket.destroy(); return; }
  const old = pads.get(id);
  if (old && old !== socket) { try { old.destroy(); } catch (e) {} }
  pads.set(id, socket);
  if (host) send(host, `${id}|{"t":"open"}`); else send(socket, '{"t":"nohost"}');
  attachReader(socket, msg => {
    if (host) host.write(frame(`${id}|${msg}`));
  }, () => {
    if (pads.get(id) === socket) { pads.delete(id); send(host, `${id}|{"t":"close"}`); }
  });
});

server.listen(PORT, '0.0.0.0', () => {
  console.log('');
  console.log('  Tank Party is running.');
  console.log(`  Big screen:  http://localhost:${PORT}`);
  console.log(`  Phones join: http://${HOST_IP}:${PORT}/pad  (or scan the QR code on the screen)`);
  console.log(`  Extra screen: http://${HOST_IP}:${PORT}/?join`);
  console.log('');
  console.log('  If phones cannot connect, allow Node.js through Windows Firewall on Private networks,');
  console.log('  and make sure the phones are on the same Wi-Fi as this PC.');
  console.log('');
});
