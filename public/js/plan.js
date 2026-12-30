'use strict';
// The arena from above, painted from the plan the game makes of it (arenaPlan in
// net.js). Shared by the strike map on a controller and by both maps on a phone
// that plays: the little round one and the strike map.

// Paint it into a canvas of its own: `k` pixels to a metre, the middle of the
// arena at (ox, oy). It never changes, so it is done once per arena and size, and
// again only if the browser loses what is on it, which it does when the graphics
// card stops.
function paintPlan(cv, plan, k, ox, oy, dpr = 1) {
  const c = cv.getContext('2d'), { a, b, col } = plan;
  if (!cv.again) cv.addEventListener('contextrestored', () => cv.again());
  cv.again = () => paintPlan(cv, plan, k, ox, oy, dpr);
  const X = x => ox + x * k, Y = z => oy + z * k;
  const box = ([x0, z0, x1, z1], fill) => { c.fillStyle = fill; c.fillRect(X(x0), Y(z0), (x1 - x0) * k, (z1 - z0) * k); };
  const outline = () => { c.beginPath(); c.rect(X(-a), Y(-b), 2 * a * k, 2 * b * k); };
  c.clearRect(0, 0, cv.width, cv.height);
  c.save();
  outline();
  c.fillStyle = col.ground; c.fill(); c.clip();
  for (const q of plan.pits) box(q, col.pit);
  for (const q of plan.isles) box(q, col.ground);
  // Lakes and streams: their outlines, islands and all.
  c.beginPath();
  for (const p of plan.shore) { for (let i = 0; i < p.length; i += 2) c[i ? 'lineTo' : 'moveTo'](X(p[i] / 10), Y(p[i + 1] / 10)); c.closePath(); }
  c.fillStyle = col.pit; c.fill('evenodd');
  c.fillStyle = 'rgba(8,12,16,.42)'; c.fillRect(0, 0, cv.width, cv.height);                // so the markers stand out
  for (const q of plan.bridges) box(q, col.bridge);
  for (const [x0, z0, x1, z1, along, h0, h1] of plan.ramps) {
    box([x0, z0, x1, z1], col.ramp);
    // Lighter towards the top end.
    const up = h1 > h0, fade = along ? c.createLinearGradient(X(up ? x0 : x1), 0, X(up ? x1 : x0), 0) : c.createLinearGradient(0, Y(up ? z0 : z1), 0, Y(up ? z1 : z0));
    fade.addColorStop(0, 'rgba(8,12,16,.45)'); fade.addColorStop(1, 'rgba(255,255,255,.12)');
    box([x0, z0, x1, z1], fade);
  }
  c.lineWidth = Math.max(1, 0.28 * k);
  for (const [x0, z0, x1, z1] of plan.decks) {
    c.save();
    c.shadowColor = 'rgba(0,0,0,.65)'; c.shadowBlur = 1.2 * k; c.shadowOffsetX = 0.4 * k; c.shadowOffsetY = 0.7 * k;
    box([x0, z0, x1, z1], col.deck);
    c.restore();
    c.strokeStyle = 'rgba(255,255,255,.55)'; c.strokeRect(X(x0), Y(z0), (x1 - x0) * k, (z1 - z0) * k);
  }
  c.fillStyle = '#12181d'; c.strokeStyle = 'rgba(255,255,255,.22)'; c.lineWidth = Math.max(1, 0.16 * k);
  for (const [x, z, w, d, rot] of plan.walls) {
    c.beginPath();
    if (d === undefined) c.arc(X(x), Y(z), w * k, 0, TAU);
    else { c.save(); c.translate(X(x), Y(z)); c.rotate(-rot); c.rect(-w * k, -d * k, 2 * w * k, 2 * d * k); c.restore(); }
    c.fill(); c.stroke();
  }
  c.restore();
  c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = 1.5 * dpr;
  outline(); c.stroke();
}

// A tank: an arrowhead of radius `r`, `turn` radians clockwise from straight up.
function planArrow(g, x, y, r, turn, fill, dpr = 1) {
  g.save();
  g.translate(x, y); g.rotate(turn);
  g.beginPath(); g.moveTo(0, -r); g.lineTo(r * 0.78, r * 0.8); g.lineTo(0, r * 0.42); g.lineTo(-r * 0.78, r * 0.8); g.closePath();
  g.fillStyle = fill; g.fill();
  g.lineWidth = 1.2 * dpr; g.strokeStyle = '#0b1014'; g.stroke();
  g.restore();
}
function planFlag(g, x, y, u, color, dpr = 1) {
  g.lineWidth = 1.6 * dpr; g.strokeStyle = '#fff'; g.beginPath(); g.moveTo(x, y + u); g.lineTo(x, y - u); g.stroke();
  g.fillStyle = color; g.beginPath(); g.moveTo(x, y - u); g.lineTo(x + u * 1.4, y - u * 0.45); g.lineTo(x, y + u * 0.1); g.closePath(); g.fill();
}
function planZone(g, x, y, r, color, dpr = 1) {
  g.beginPath(); g.arc(x, y, r, 0, TAU);
  g.globalAlpha = 0.22; g.fillStyle = color; g.fill();
  g.globalAlpha = 0.9; g.lineWidth = 2 * dpr; g.strokeStyle = color; g.stroke(); g.globalAlpha = 1;
}
// What is left of a floor that falls apart, painted in metres: whoever calls this has set
// the canvas up for it. The slabs that are about to go glow.
function planFloor(g, rows, now) {
  const glow = 0.5 + 0.5 * Math.sin(now / 90);
  for (const [x, z, n, hot] of rows) { g.fillStyle = hot ? `rgb(${215 + 40 * glow | 0},${90 + 60 * glow | 0},52)` : '#8d8178'; g.fillRect(x + 0.14, z + 0.14, n - 0.28, n - 0.28); }
}
// Something the game is played with, or somebody it is about. `u` is about half the size of
// a tank; `along` is where east lies on the canvas and how many pixels a metre is, and
// `far` says that it is out of the map and only its direction is shown.
function planBlip(g, x, y, q, u, now, along, far) {
  const disc = (r, fill, line) => { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fillStyle = fill; g.fill(); if (line) { g.lineWidth = u * 0.32; g.strokeStyle = line; g.stroke(); } };
  if (q.kind === 'coin') disc(u * 0.55, q.c, '#4a3508');
  else if (q.kind === 'big') disc(u * 0.95, q.c, '#fff6d0');
  else if (q.kind === 'ball') { disc(u * 1.25, q.c, '#fff'); disc(u * 0.42, '#5b2a0a'); }
  else if (q.kind === 'crown') {
    g.beginPath(); for (const [i, [a, b]] of [[-1.1, -0.6], [-0.5, 0.05], [0, -1], [0.5, 0.05], [1.1, -0.6], [0.8, 0.8], [-0.8, 0.8]].entries()) g[i ? 'lineTo' : 'moveTo'](x + a * u, y + b * u - u * 1.7);
    g.closePath(); g.fillStyle = q.c; g.fill(); g.lineWidth = u * 0.25; g.strokeStyle = '#3a2a05'; g.stroke();
  } else if (q.kind === 'bomb') { const r = u * (1.5 + 0.5 * Math.sin(now / 110)); g.beginPath(); g.arc(x, y, r, 0, TAU); g.lineWidth = u * 0.5; g.strokeStyle = q.c; g.stroke(); disc(u * 0.8, q.c, '#fff'); }
  else if (q.kind === 'goal') {
    if (far) { disc(u * 0.9, q.c, '#fff'); return; }
    // As wide as it is, across the end of the rink.
    const [c, s, k] = along, h = q.w * k;
    g.beginPath(); g.moveTo(x - s * h, y + c * h); g.lineTo(x + s * h, y - c * h);
    g.lineCap = 'round'; g.lineWidth = u * 1.5; g.strokeStyle = '#fff'; g.stroke(); g.lineWidth = u * 0.95; g.strokeStyle = q.c; g.stroke(); g.lineCap = 'butt';
  } else disc(u * 0.95, q.c, '#0b1014');
}
// Where the jets are to drop: the circle they cover, breathing, with a cross.
function planMark(g, x, y, r, now, dpr = 1) {
  const throb = 0.5 + 0.5 * Math.sin(now / 160);
  g.beginPath(); g.arc(x, y, r, 0, TAU);
  g.fillStyle = `rgba(199,125,255,${0.2 + throb * 0.12})`; g.fill();
  g.lineWidth = 2.5 * dpr; g.strokeStyle = '#e3c2ff'; g.stroke();
  g.beginPath();
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { g.moveTo(x + dx * r * 0.35, y + dy * r * 0.35); g.lineTo(x + dx * r * 1.3, y + dy * r * 1.3); }
  g.stroke();
  g.beginPath(); g.arc(x, y, 2.2 * dpr, 0, TAU); g.fillStyle = '#fff'; g.fill();
}
