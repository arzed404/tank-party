'use strict';
// The two maps on a phone that plays: the little round one in the corner, turned
// so that up is where you look, and the big one an air strike is called in from.

// The arena as a plan, made afresh for each one.
const thePlan = (() => {
  let plan = null, of = null;
  return () => { if (of !== MAP) { of = MAP; plan = arenaPlan(); } return plan; };
})();
const FONT = '"Saira Condensed","Arial Narrow",sans-serif';
const sideHex = i => (i < 0 || i == null ? '#cfd6db' : TEAMS[i].hex);

// ---------------- The round one ----------------
const Radar = (() => {
  const RANGE = 32;                             // metres from the middle to the rim
  const cv = $('#radar'), g = cv.getContext('2d');
  let ground = null, of = null, due = 0, dpr = 1, k = 1;

  function fit() {
    const w = cv.clientWidth, d = Math.min(devicePixelRatio || 1, 3), n = Math.round(w * d);
    if (!n) return false;
    if (cv.width !== n || of !== thePlan()) {
      cv.width = cv.height = n; dpr = d; k = (n / 2 - 2 * d) / RANGE; of = thePlan();
      ground = document.createElement('canvas');
      ground.width = ground.height = Math.ceil((2 * of.a + 4) * k);
      paintPlan(ground, of, k, ground.width / 2, ground.height / 2, d);
    }
    return true;
  }
  // `at` is whose surroundings these are, and `yaw` the way they are looking.
  function draw(dt, at, yaw) {
    if ((due -= dt) > 0 || !fit()) return;
    due = 1 / 24;
    const R = cv.width / 2, turn = yaw - Math.PI, c = Math.cos(turn), s = Math.sin(turn), rim = R - 2 * dpr;
    const spot = (x, z) => { const dx = (x - at.x) * k, dz = (z - at.z) * k; return [R + dx * c - dz * s, R + dx * s + dz * c]; };
    // Out past the rim something that matters is held at it.
    const kept = (x, z, inset) => { let [a, b] = spot(x, z); const d = Math.hypot(a - R, b - R), m = rim - inset * dpr; if (d > m) { a = R + (a - R) * m / d; b = R + (b - R) * m / d; } return [a, b, d > m]; };
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height);
    g.save();
    g.beginPath(); g.arc(R, R, rim, 0, TAU); g.fillStyle = 'rgba(9,14,18,.62)'; g.fill(); g.clip();
    g.globalAlpha = 0.86;
    g.translate(R, R); g.rotate(turn); g.drawImage(ground, -at.x * k - ground.width / 2, -at.z * k - ground.height / 2);
    const now = performance.now(), { floor, blips } = rule(), east = [c, s, k];
    if (floor) { g.scale(k, k); g.translate(-at.x, -at.z); planFloor(g, floor(), now); }
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1;
    // What the picture on the screen takes in.
    const half = Math.atan(Math.tan(camera.fov * Math.PI / 360) * camera.aspect);
    const cone = g.createRadialGradient(R, R, 0, R, R, rim); cone.addColorStop(0, 'rgba(255,255,255,.26)'); cone.addColorStop(1, 'rgba(255,255,255,.03)');
    g.beginPath(); g.moveTo(R, R); g.arc(R, R, rim, -Math.PI / 2 - half, -Math.PI / 2 + half); g.closePath(); g.fillStyle = cone; g.fill();
    for (const z of zones) { const [x, y] = spot(z.x, z.z); planZone(g, x, y, z.r * k, sideHex(z.owner), dpr * 0.8); }
    for (const c of Hud.cratesNow()) {
      const [x, y] = spot(c.x, c.z), u = 2.6 * dpr;
      if (Math.hypot(x - R, y - R) > rim) continue;
      g.fillStyle = '#0b1014'; g.fillRect(x - u - dpr, y - u - dpr, 2 * (u + dpr), 2 * (u + dpr)); g.fillStyle = (PICKUPS.find(q => q.key === c.kind) || PICKUPS[0]).css; g.fillRect(x - u, y - u, 2 * u, 2 * u);
    }
    const me = mine(), extra = blips && phase !== 'lobby' ? blips(at) : [], under = q => q.kind === 'coin' || q.kind === 'big' || q.kind === 'goal' || q.kind === 'bomb';
    const blip = q => { const small = q.kind === 'coin' || q.kind === 'big', [x, y, out] = small ? [...spot(q.x, q.z), false] : kept(q.x, q.z, 6); planBlip(g, x, y, q, 3.6 * dpr, now, east, out); };
    for (const q of extra) if (under(q)) blip(q);
    for (const p of tanksInRound.length ? tanksInRound : players) {
      if (p === at || !p.alive || !p.group.visible) continue;
      const foe = me ? isEnemy(me, p) : true;
      if (foe && !Hud.knows(p)) continue;
      const [x, y, out] = foe ? [...spot(p.x, p.z), false] : kept(p.x, p.z, 5);
      planArrow(g, x, y, (foe ? 5.6 : 5) * dpr * (out ? 0.75 : 1), yaw - p.h, foe ? '#ff4b38' : p.color, dpr * 0.8);
    }
    for (const f of flagState) { if (f.state === 'off') continue; const [x, y] = kept(f.x, f.z, 7); planFlag(g, x, y, 5 * dpr, TEAMS[f.team].hex, dpr * 0.8); }
    for (const z of zones) {
      const [x, y] = kept(z.x, z.z, 7);
      g.font = `800 ${11 * dpr}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.lineWidth = 3 * dpr; g.strokeStyle = 'rgba(9,14,18,.9)'; g.strokeText(zoneLetter(z), x, y); g.fillStyle = z.owner < 0 ? '#fff' : sideHex(z.owner); g.fillText(zoneLetter(z), x, y);
    }
    for (const q of extra) if (!under(q)) blip(q);
    planArrow(g, R, R, 6 * dpr, yaw - at.h, '#fff', dpr);
    g.restore();
    g.beginPath(); g.arc(R, R, rim, 0, TAU); g.lineWidth = 1.5 * dpr; g.strokeStyle = 'rgba(255,255,255,.38)'; g.stroke();
  }
  return { draw };
})();

// ---------------- The strike map ----------------
// Everybody who is still in it, live, for whoever picked the strike up. It is
// turned the way you were looking, as near as a quarter turn, so the stick beside
// it still drives where you push it. An arena that is wider than it is deep lies
// along the screen, for the size of it, and is only turned half round.
const Plan = (() => {
  const box = $('#plan'), cv = $('#plan canvas'), g = cv.getContext('2d'), tip = $('#planTip');
  let on = false, ground = null, painted = '', of = null, size = '', turn = 0, dpr = 1, k = 1, ox = 0, oy = 0, wideHalf = 1, mark = null, finger = null;
  const at = (x, z) => { const c = Math.cos(turn), s = Math.sin(turn); return [ox + (x * c - z * s) * k, oy + (x * s + z * c) * k]; };

  function open() {
    const p = mine();
    if (on || !p || !p.strike || !p.alive || phase !== 'play') return;
    on = true; finger = null; mark = { x: 0, z: 0 };
    size = '';                                   // laid out afresh, by where they are looking now
    document.body.classList.add('planning'); show(box, true);
  }
  function close() {
    if (!on) return;
    on = false; finger = null;
    document.body.classList.remove('planning'); show(box, false);
  }
  // Between the stick on the left and the buttons on the right; upright, above both. There
  // is no stick at a computer.
  function fit() {
    const w = cv.clientWidth, h = cv.clientHeight, d = Math.min(devicePixelRatio || 1, 2);
    if (!w || !h) return false;
    const key = `${w} ${h} ${d}`;
    if (size === key && of === thePlan()) return true;
    size = key; of = thePlan(); dpr = d; cv.width = Math.round(w * d); cv.height = Math.round(h * d);
    const wide = w > h, long = of.a > of.b * 1.05, step = long ? Math.PI : Math.PI / 2, from = long && !wide ? Math.PI / 2 : 0;
    turn = from + Math.round((Eye.yaw - Math.PI - from) / step) * step;
    const on = Math.round(turn / (Math.PI / 2)) % 2 !== 0;      // on its side?
    const x0 = Safe.l + (wide && !atDesk() ? 128 : 0), x1 = w - Safe.r - (wide ? 208 : 0), y0 = wide ? 8 : Safe.t, y1 = wide ? h - 8 : h - Safe.b - 190;
    wideHalf = on ? of.b : of.a;
    k = Math.min((x1 - x0) / (2 * wideHalf + 1), (y1 - y0) / (2 * (on ? of.a : of.b) + 1)) * d; ox = (x0 + x1) / 2 * d; oy = (y0 + y1) / 2 * d;
    if (painted === MAP.key + k) return true;
    painted = MAP.key + k;
    ground = document.createElement('canvas'); ground.width = ground.height = Math.ceil((2 * of.a + 4) * k);
    paintPlan(ground, of, k, ground.width / 2, ground.height / 2, d);
    return true;
  }
  // A way across the screen as one across the arena.
  function across(x, y) { const c = Math.cos(turn), s = Math.sin(turn); return [(x * c + y * s) * dpr / k, (y * c - x * s) * dpr / k]; }
  function put(e) { mark = clampSpot(...across(e.clientX - ox / dpr, e.clientY - oy / dpr)); }
  // With a mouse that is held on to, the circle is the pointer.
  function nudge(dx, dy) { const [x, z] = across(dx, dy); mark = clampSpot(mark.x + x, mark.z + z); }
  function send() {
    if (!on) return;
    Do.call(mark.x, mark.z); buzz([30, 30, 30]);
    UI.toast('Jets inbound', 'Nobody else knows where', '#c98bff', 2);
    close();
  }
  cv.addEventListener('pointerdown', e => {
    if (atDesk() && e.pointerType === 'mouse') return;
    // Beside the map it is still the drive stick.
    if (Safe.w > Safe.h && e.clientX * dpr < ox - wideHalf * k && Thumbs.stickFree()) { Thumbs.take(e, cv, 'stick'); return; }
    e.preventDefault();
    if (finger !== null) return;
    finger = e.pointerId; try { cv.setPointerCapture(finger); } catch (err) {}
    put(e); buzz(10);
  });
  cv.addEventListener('pointermove', e => { if (e.pointerId === finger) put(e); });
  for (const type of ['pointerup', 'pointercancel']) cv.addEventListener(type, e => { if (e.pointerId === finger) finger = null; });
  $('#drop').addEventListener('click', send);
  $('#planBack').addEventListener('click', () => { buzz(10); close(); });

  // Every tank first, and the names on top of them all.
  const spots = [], written = [];
  function tank(p, me, foe) {
    const [x, y] = at(p.x, p.z), r = Math.max(1.8 * k, 7 * dpr);
    g.beginPath(); g.arc(x, y, r * 1.4, 0, TAU);
    g.fillStyle = foe ? 'rgba(255,75,56,.24)' : 'rgba(255,255,255,.14)'; g.fill();
    g.lineWidth = 2 * dpr; g.strokeStyle = foe ? '#ff4b38' : p === me ? '#fff' : 'rgba(255,255,255,.55)'; g.stroke();
    planArrow(g, x, y, r, turn + Math.PI - p.h, p === me ? '#fff' : p.color, dpr);
    spots.push([p, x, y, r]);
  }
  function label(p, me, foe) {
    const [x, y] = at(p.x, p.z), r = Math.max(1.8 * k, 7 * dpr);
    // The name goes under it, or over it, or - in a crowd - nowhere.
    const name = p === me ? 'You' : p.name, gap = r * 1.4 + 9 * dpr;
    g.font = `800 ${13 * dpr}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    const wide = g.measureText(name).width + 6 * dpr, high = 14 * dpr;
    const free = [y + gap, y - gap].filter(v => v > high / 2 && v < cv.height - high / 2 && !written.some(q => Math.abs(q[0] - x) < (q[2] + wide) / 2 && Math.abs(q[1] - v) < high));
    if (!free.length) return;
    const ty = free.find(v => !spots.some(q => q[0] !== p && Math.abs(q[1] - x) < wide / 2 + q[3] && Math.abs(q[2] - v) < high / 2 + q[3])) || free[0];
    written.push([x, ty, wide]);
    g.lineWidth = 3.5 * dpr; g.strokeStyle = 'rgba(8,12,16,.9)'; g.strokeText(name, x, ty); g.fillStyle = foe ? '#ffb3a8' : '#fff'; g.fillText(name, x, ty);
  }
  function tick() {
    if (!on) return;
    const me = mine();
    if (!me || !me.alive || !me.strike || phase !== 'play' || UI.now() !== 'play') { close(); return; }
    if (!fit()) return;
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height);
    const now = performance.now(), { floor, blips } = rule();
    g.translate(ox, oy); g.rotate(turn); g.drawImage(ground, -ground.width / 2, -ground.height / 2);
    if (floor) { g.scale(k, k); planFloor(g, floor(), now); }
    g.setTransform(1, 0, 0, 1, 0, 0);
    if (blips) for (const q of blips(me)) { const [x, y] = at(q.x, q.z); planBlip(g, x, y, q, Math.max(0.8 * k, 4 * dpr), now, [Math.cos(turn), Math.sin(turn), k], false); }
    for (const z of zones) { const [x, y] = at(z.x, z.z); planZone(g, x, y, z.r * k, sideHex(z.owner), dpr); }
    for (const f of flagState) if (f.state !== 'off') { const [x, y] = at(f.x, f.z); planFlag(g, x, y, Math.max(1.6 * k, 8 * dpr), TEAMS[f.team].hex, dpr); }
    const live = tanksInRound.filter(p => p.alive && p.group.visible), foes = live.filter(p => isEnemy(me, p));
    written.length = 0;
    const [x, y] = at(mark.x, mark.z);
    planMark(g, x, y, STRIKE_RADIUS * k, now, dpr);
    const mates = live.filter(p => p !== me && !foes.includes(p));
    spots.length = 0;
    for (const p of mates) tank(p, me, false);
    for (const p of foes) tank(p, me, true);
    tank(me, me, false);
    for (const p of foes) label(p, me, true);
    label(me, me, false);
    for (const p of mates) label(p, me, false);
    const caught = foes.filter(p => hullInside(p, mark.x, mark.z, STRIKE_RADIUS) > 0).length;
    put2(caught ? `${caught === 1 ? 'One tank' : caught + ' tanks'} in the circle` : atDesk() ? 'Move the circle with the mouse' : 'Tap the map to move the circle');
  }
  const put2 = t => { if (tip.textContent !== t) tip.textContent = t; };
  return { open, close, tick, isOpen: () => on, yaw: () => turn + Math.PI, put, nudge, send };
})();
