'use strict';
// The air strike map on the phone. CALL turns the controller into a map of the
// arena with everybody on it, live, and the drive stick still there beside it.
// Put the mark down, press DROP, and the controls come back. Nothing about it
// shows on the big screen, so nobody knows where the jets are headed.

const StrikeMap = (() => {
  const box = $('#mapZone'), cv = $('#mapCv'), g = cv.getContext('2d');
  const dropBtn = $('#mapDrop'), hint = $('#mapHint');
  let on = false, plan = null, ground = null, mark = null, finger = null;
  let zones = [], flags = [], floor = null, things = [];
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
    zones = m.z || []; flags = m.g || []; floor = m.f; things = m.b || [];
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
    const r = cv.getBoundingClientRect(), lim = plan.a - CFG.tankR, deep = plan.b - CFG.tankR;
    let x = ((e.clientX - r.left) * dpr - ox) / k, z = ((e.clientY - r.top) * dpr - oy) / k;
    x = clamp(x, -lim, lim); z = clamp(z, -deep, deep);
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
    if (plan) k = Math.min(w / (2 * plan.a + 2.5), h / (2 * plan.b + 2.5));
    ox = w / 2; oy = h / 2;
    return true;
  }
  // The arena itself never changes, so it is painted once and kept.
  function paintGround() {
    ground = document.createElement('canvas');
    ground.width = cv.width; ground.height = cv.height;
    paintPlan(ground, plan, k, ox, oy, dpr);
  }

  function drawTank(t) {
    const r = Math.max(1.9 * k, 6.5 * dpr), x = X(t.x), y = Y(t.z), foe = t.rel === 2;
    g.lineWidth = 2 * dpr;
    g.strokeStyle = foe ? '#ff4b3e' : t.rel ? 'rgba(255,255,255,.55)' : '#fff';
    g.beginPath(); g.arc(x, y, r * 1.45, 0, TAU); g.fillStyle = foe ? 'rgba(255,75,62,.22)' : 'rgba(255,255,255,.12)'; g.fill(); g.stroke();
    planArrow(g, x, y, r, Math.PI - t.h, t.rel ? t.color : '#fff', dpr);
    const below = y + r * 1.45 + 12 * dpr < cv.height;
    const label = t.rel ? t.name : 'You', ty = below ? y + r * 1.45 + 10 * dpr : y - r * 1.45 - 4 * dpr;
    g.font = `800 ${10.5 * dpr}px system-ui,sans-serif`; g.textAlign = 'center';
    const half = g.measureText(label).width / 2 + 2 * dpr, tx = clamp(x, half, cv.width - half);
    g.lineWidth = 3 * dpr; g.strokeStyle = 'rgba(8,12,16,.85)'; g.strokeText(label, tx, ty);
    g.fillStyle = foe ? '#ffb3ab' : '#fff'; g.fillText(label, tx, ty);
  }
  function tick(dt) {
    if (!on || !fit()) return;
    dropBtn.disabled = !mark;
    const say = !plan ? 'Getting the map...' : !mark ? 'Tap where the jets should drop' : MODES[state.mode].hit === 'push' ? 'Drag to move it. Whoever is inside goes flying.' : 'Drag to move it. Anyone fully inside loses half their health.';
    if (hint.textContent !== say) hint.textContent = say;
    g.fillStyle = '#0d1216'; g.fillRect(0, 0, cv.width, cv.height);
    if (!plan) return;
    if (!ground) paintGround();
    g.drawImage(ground, 0, 0);
    const now = performance.now();
    if (floor) { g.setTransform(k, 0, 0, k, ox, oy); planFloor(g, floor, now); g.setTransform(1, 0, 0, 1, 0, 0); }
    for (const q of things) planBlip(g, X(q.x), Y(q.z), q, Math.max(0.8 * k, 4 * dpr), now, [1, 0, k], false);
    for (const [x, z, r, owner] of zones) planZone(g, X(x), Y(z), r * k, owner < 0 ? '#cfd6db' : TEAMS[owner].hex, dpr);
    for (const [x, z, team] of flags) planFlag(g, X(x), Y(z), Math.max(1.6 * k, 6 * dpr), TEAMS[team].hex, dpr);
    const a = 1 - Math.exp(-14 * dt);
    const list = [...tanks.values()].sort((m, n) => (m.rel || 3) - (n.rel || 3));      // mates, then enemies, then me on top
    for (const t of list) { t.x += (t.tx - t.x) * a; t.z += (t.tz - t.z) * a; t.h += wrap(t.th - t.h) * a; }
    for (const t of list.filter(t => t.rel === 1)) drawTank(t);
    if (mark) planMark(g, X(mark.x), Y(mark.z), STRIKE_RADIUS * k, now, dpr);
    for (const t of list.filter(t => t.rel !== 1)) drawTank(t);
  }

  return { open, close, sync, feed, tick, isOpen: () => on };
})();
