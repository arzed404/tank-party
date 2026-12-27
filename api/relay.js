// The relay on the website: /api/relay. Phones and guest screens come here when
// their network will not let them reach the game directly, and so does the screen
// that runs the game, for as long as somebody needs it to.
//
// It is a Vercel Function that hands over an http.Server, which is how one
// answers WebSockets. The platform ends every connection when the function has
// run for `maxDuration` (vercel.json), so both ends are told how long they have.
'use strict';
const http = require('http');
const { createRelay } = require('../lib/relay.js');

const relay = createRelay({ life: Number(process.env.RELAY_LIFE) || 300 });

const server = http.createServer((req, res) => {
  res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify({ relay: relay.id, rooms: relay.rooms.size }));
});

server.on('upgrade', (req, socket, head) => {
  // Only for pages of this same site.
  let from = '';
  try { from = new URL(req.headers.origin).host; } catch (e) {}
  if (from !== (req.headers['x-forwarded-host'] || req.headers.host)) {
    socket.end('HTTP/1.1 403 Forbidden\r\nConnection: close\r\nContent-Length: 0\r\n\r\n');
    return;
  }
  relay.connect(req, socket, head);
});

module.exports = server;
