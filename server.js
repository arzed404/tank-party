// Tank Party local server: serves the game and relays phone input to the big screen.
// Zero dependencies. Run: node server.js   (optional: PORT=9000 node server.js)
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { createRelay } = require('./lib/relay.js');

const PORT = Number(process.env.PORT) || 8080;
const PUBLIC = path.join(__dirname, 'public');
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.png': 'image/png',
  '.svg': 'image/svg+xml', '.webp': 'image/webp', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json',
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
  else if (/^\/\w+\/?$/.test(p)) p = p.replace(/\/?$/, '.html');             // /pad and /play, as on the website
  const file = path.normalize(path.join(PUBLIC, p));
  if (!file.startsWith(PUBLIC)) { res.writeHead(403); return res.end(); }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404, { 'Content-Type': 'text/plain' }); return res.end('Not found'); }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    res.end(data);
  });
});

// ---------- Relay ----------
// Phones and extra screens talk to the big screen through this server.
const relay = createRelay({ single: true, log: m => console.log(m) });
server.on('upgrade', (req, socket, head) => {
  if (new URL(req.url, 'http://x').pathname !== '/ws') { socket.destroy(); return; }
  relay.connect(req, socket, head);
});

server.listen(PORT, '0.0.0.0', () => {
  console.log('');
  console.log('  Tank Party is running.');
  console.log(`  Big screen:  http://localhost:${PORT}`);
  console.log(`  Phones join: http://${HOST_IP}:${PORT}/pad  (or scan the QR code on the screen)`);
  console.log(`  No screen:   http://${HOST_IP}:${PORT}/play  (a phone or computer hosts, everybody plays on their own)`);
  console.log(`  Extra screen: http://${HOST_IP}:${PORT}/?join`);
  console.log('');
  console.log('  If phones cannot connect, allow Node.js through Windows Firewall on Private networks,');
  console.log('  and make sure the phones are on the same Wi-Fi as this PC.');
  console.log('');
});
