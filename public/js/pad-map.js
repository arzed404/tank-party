'use strict';
// The air strike map on the phone. CALL turns the controller into a map of the
// arena with everybody on it, live, and the drive stick still there beside it.
// Put the mark down, press DROP, and the controls come back. Nothing about it
// shows on the big screen, so nobody knows where the jets are headed.

const StrikeMap = (() => {
  const box = $('#mapZone'), cv = $('#mapCv'), g = cv.getContext('2d');
  const dropBtn = $('#mapDrop'), hint = $('#mapHint');
  let on = false, plan = null, ground = null, mark = null, finger = null;
  let zones = [], flags = [];
  const tanks = new Map();                      // everyone still in it, gliding between updates
  let dpr = 1, k = 1, ox = 0, oy = 0;           // pixels to a metre, and where the middle of the arena is
  const X = x => ox + x * k, Y = z => oy + z * k;

  function open() {
    const s = state;
    if (on || s.phase !== 'play' || !s.alive || !s.act || !s.act.sk) return;
    aimStick.drop(); clearAim();                // that side of the controller is about to go
    on = true; mark = null; finger = null; tanks.clear();
    box.hidden = false; $('#pad').classList.add('mapping');
    raw(JSON.stringify({ t: 'map', on: 1, k: plan ? plan.k : '' }));
  }
  function close() {
    if (!on) return;
    on = false; finger = null;
    box.hidden = true; $('#pad').classList.remove('mapping');
    raw('{"t":"map","on":0}');
  }
  // Shot, out of time, or the jets are already on their way: back to the controls.
  function sync() { if (on && (state.phase !== 'play' || !state.alive || !state.act.sk)) close(); }

  function feed(m) {
    if (m.t === 'plan') { plan = m; ground = null; return; }
    zones = m.z || []; flags = m.g || [];
    const here = new Set();
    for (const [x, z, h, rel, color, name] of m.r) {
      const id = name + color, t = tanks.get(id);
      here.add(id);
      if (t) Object.assign(t, { tx: x, tz: z, th: h, rel });
      else tanks.set(id, { x, z, h, tx: x, tz: z, th: h, rel, color, name });
    }
    for (const id of tanks.keys()) if (!here.has(id)) tanks.delete(id);
  }

  // ---- picking the spot ----
  function put(e) {
    if (!plan) return;
    const r = cv.getBoundingClientRect(), lim = plan.a - CFG.tankR;
    let x = ((e.clientX - r.left) * dpr - ox) / k, z = ((e.clientY - r.top) * dpr - oy) / k;
    if (plan.c) { const d = Math.hypot(x, z); if (d > lim) { x *= lim / d; z *= lim / d; } }
    else { x = clamp(x, -lim, lim); z = clamp(z, -lim, lim); }
    if (!mark) buzz(10);
    mark = { x, z };
  }
  cv.addEventListener('pointerdown', e => {
    e.preventDefault();
    if (finger !== null) return;
    finger = e.pointerId; cv.setPointerCapture(finger); put(e);
  });
  cv.addEventListener('pointermove', e => { if (e.pointerId === finger) { e.preventDefault(); put(e); } });
  for (const type of ['pointerup', 'pointercancel']) cv.addEventListener(type, e => { if (e.pointerId === finger) finger = null; });
  dropBtn.addEventListener('click', () => {
    if (!on || !mark) return;
    raw(JSON.stringify({ t: 'call', x: +mark.x.toFixed(2), z: +mark.z.toFixed(2) }));
    buzz([30, 30, 30]);
    showPickup({ name: 'Jets inbound', does: 'Nobody else knows where', css: '#c77dff' });
    close();
  });
  $('#mapBack').addEventListener('click', () => { buzz(10); close(); });

  // ---- drawing ----
  function fit() {
    const w = Math.round(cv.clientWidth * (dpr = Math.min(devicePixelRatio || 1, 2))), h = Math.round(cv.clientHeight * dpr);
    if (!w || !h) return false;
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; ground = null; }
    if (plan) k = Math.min(w, h) / (2 * plan.a + 2.5);
    ox = w / 2; oy = h / 2;
    return true;
  }
  // The arena itself never changes, so it is painted once and kept.
  function paintGround() {
    ground = document.createElement('canvas');
    ground.width = cv.width; ground.height = cv.height;
    const c = ground.getContext('2d'), { a, col } = plan;
    const box = ([x0, z0, x1, z1], fill) => { c.fillStyle = fill; c.fillRect(X(x0), Y(z0), (x1 - x0) * k, (z1 - z0) * k); };
    c.save();
    c.beginPath();
    if (plan.c) c.arc(ox, oy, a * k, 0, TAU); else c.rect(X(-a), Y(-a), 2 * a * k, 2 * a * k);
    c.fillStyle = col.ground; c.fill(); c.clip();
    for (const q of plan.pits) box(q, col.pit);
    for (const q of plan.isles) box(q, col.ground);
    c.fillStyle = 'rgba(8,12,16,.42)'; c.fillRect(0, 0, ground.width, ground.height);      // so the markers stand out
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
    c.beginPath();
    if (plan.c) c.arc(ox, oy, a * k, 0, TAU); else c.rect(X(-a), Y(-a), 2 * a * k, 2 * a * k);
    c.stroke();
  }

  function drawTank(t) {
    const r = Math.max(1.9 * k, 6.5 * dpr), x = X(t.x), y = Y(t.z), foe = t.rel === 2;
    g.lineWidth = 2 * dpr;
    g.strokeStyle = foe ? '#ff4b3e' : t.rel ? 'rgba(255,255,255,.55)' : '#fff';
    g.beginPath(); g.arc(x, y, r * 1.45, 0, TAU); g.fillStyle = foe ? 'rgba(255,75,62,.22)' : 'rgba(255,255,255,.12)'; g.fill(); g.stroke();
    g.save();
    g.translate(x, y); g.rotate(Math.PI - t.h);           // the arrow is drawn pointing up the screen
    g.beginPath(); g.moveTo(0, -r); g.lineTo(r * 0.78, r * 0.8); g.lineTo(0, r * 0.42); g.lineTo(-r * 0.78, r * 0.8); g.closePath();
    g.fillStyle = t.rel ? t.color : '#fff'; g.fill();
    g.lineWidth = 1.2 * dpr; g.strokeStyle = '#0b1014'; g.stroke();
    g.restore();
    const below = y + r * 1.45 + 12 * dpr < cv.height;
    const label = t.rel ? t.name : 'You', ty = below ? y + r * 1.45 + 10 * dpr : y - r * 1.45 - 4 * dpr;
    g.font = `800 ${10.5 * dpr}px system-ui,sans-serif`; g.textAlign = 'center';
    const half = g.measureText(label).width / 2 + 2 * dpr, tx = clamp(x, half, cv.width - half);
    g.lineWidth = 3 * dpr; g.strokeStyle = 'rgba(8,12,16,.85)'; g.strokeText(label, tx, ty);
    g.fillStyle = foe ? '#ffb3ab' : '#fff'; g.fillText(label, tx, ty);
  }
  function drawMark(now) {
    const x = X(mark.x), y = Y(mark.z), r = STRIKE_RADIUS * k, throb = 0.5 + 0.5 * Math.sin(now / 160);
    g.beginPath(); g.arc(x, y, r, 0, TAU);
    g.fillStyle = `rgba(199,125,255,${0.2 + throb * 0.12})`; g.fill();
    g.lineWidth = 2.5 * dpr; g.strokeStyle = '#e3c2ff'; g.stroke();
    g.beginPath();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { g.moveTo(x + dx * r * 0.35, y + dy * r * 0.35); g.lineTo(x + dx * r * 1.3, y + dy * r * 1.3); }
    g.stroke();
    g.beginPath(); g.arc(x, y, 2.2 * dpr, 0, TAU); g.fillStyle = '#fff'; g.fill();
  }

  function tick(dt) {
    if (!on || !fit()) return;
    dropBtn.disabled = !mark;
    const say = !plan ? 'Getting the map...' : !mark ? 'Tap where the jets should drop' : 'Drag to move it. They land about two seconds after you press Drop.';
    if (hint.textContent !== say) hint.textContent = say;
    g.fillStyle = '#0d1216'; g.fillRect(0, 0, cv.width, cv.height);
    if (!plan) return;
    if (!ground) paintGround();
    g.drawImage(ground, 0, 0);
    for (const [x, z, r, owner] of zones) {
      const c = owner < 0 ? '#cfd6db' : TEAMS[owner].hex;
      g.beginPath(); g.arc(X(x), Y(z), r * k, 0, TAU);
      g.globalAlpha = 0.22; g.fillStyle = c; g.fill();
      g.globalAlpha = 0.9; g.lineWidth = 2 * dpr; g.strokeStyle = c; g.stroke(); g.globalAlpha = 1;
    }
    for (const [x, z, team] of flags) {
      const px = X(x), py = Y(z), u = Math.max(1.6 * k, 6 * dpr);
      g.lineWidth = 1.6 * dpr; g.strokeStyle = '#fff'; g.beginPath(); g.moveTo(px, py + u); g.lineTo(px, py - u); g.stroke();
      g.fillStyle = TEAMS[team].hex; g.beginPath(); g.moveTo(px, py - u); g.lineTo(px + u * 1.4, py - u * 0.45); g.lineTo(px, py + u * 0.1); g.closePath(); g.fill();
    }
    const a = 1 - Math.exp(-14 * dt);
    const list = [...tanks.values()].sort((m, n) => (m.rel || 3) - (n.rel || 3));      // mates, then enemies, then me on top
    for (const t of list) { t.x += (t.tx - t.x) * a; t.z += (t.tz - t.z) * a; t.h += wrap(t.th - t.h) * a; }
    for (const t of list.filter(t => t.rel === 1)) drawTank(t);
    if (mark) drawMark(performance.now());
    for (const t of list.filter(t => t.rel !== 1)) drawTank(t);
  }

  return { open, close, sync, feed, tick, isOpen: () => on };
})();
