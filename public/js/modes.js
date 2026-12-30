'use strict';
// The games that are about something else than destroying each other. Each of them is a
// file of its own in modes/, and says there what is different about it. What a game does
// not mention goes on as ever.
//
// On every page:
//   build(), clear()     what it is played with goes up, and is taken away again
//   draw(dt)             once a frame: whatever of that moves
//   heard(ev)            something has happened (tellPages)
//   focus()              what a big screen keeps in the picture besides the tanks: [[x, y, z, r]]
//   stops(x, y, z)       is there something of it here that a shell would hit?
//   unpack(o)            what the page that runs the game says about it (pack)
//   show(b)              the same for what moves all the time (live), a moment late and smooth;
//   hear(b)              and once more, as it comes in
//   nudge(g, …)          what of it our own tank runs into, on a phone (play-own.js)
//   badge(p)             a word over somebody's tank: [text, colour]
//   note(p)              a short line for this player, right now: { t, hot, n } with a number to go with it
//   back(p)              how long until somebody who is down gets up by themselves, if they do
//   marks(me)            what a phone points out, as it does flags: [{ x, y, z, c, t, ic, near }]
//                        with a word and a sign, and `near`: closer than that it goes without saying
//   blips(me)            what goes on the little map: [{ x, z, c, kind }]
//   floor()              and what is left to stand on, where that is not for ever: [[x, z, size, hot]]
//   line(me)             what stands under the score: [{ t, c, n }], less what `me` is told anyway
//   aims()               what there is to shoot at besides tanks: [{ x, y, z, r }]
// And only on the page that runs the game:
//   starts(n, taken)     where tanks begin, or come back to
//   start()              the round has begun
//   step(dt)             once a frame while it is on
//   touch(a, b)          two tanks have run into each other
//   hit(t, owner, dmg)   what a shot does to a tank instead of harm
//   blast(b)             something went off: { x, y, z, by, reach, dir, owner, share }
//   died(t, killer)      somebody is out
//   left(t)              somebody leaves the game in the middle of it
//   over(), won()        is the round over, and who gets it: { win: [players], say }
//   deed                 what being out is called: [by somebody, by themselves]
//   busy()               a moment in which nothing is decided: a goal is being celebrated
//   decider              level when the time is up: { name, say, time }
//   pack(), live()       what the other pages have to know: now and then, and twenty times a second
//   firm(x, z)           may a crate come down here?
//   ai(p, dt, live)      how a CPU tank plays it. Where the fight goes on as ever it only needs
//   job(p, last)         where it is off to: { x, z, y, near, over() }, and
//   prey(t)              how many metres closer somebody seems who is worth it
const RULES = {}, NO_RULES = {};
// (One with an arena of its own is only on in there, whatever may be up behind a menu.)
const rule = () => { const own = modeDef().arena; return own && !(MAP && MAP.key === own) ? NO_RULES : RULES[match.mode] || NO_RULES; };
let ruled = NO_RULES;
function setUpRules() {
  if (ruled.clear) ruled.clear();
  openEdge = false;
  ruled = rule();
  if (ruled.build) ruled.build();
}
// Something the game has to say to every page, this one first (heard).
function tellPages(ev) { if (rule().heard) rule().heard(ev); netEvent({ e: 'm', ...ev }); }
// What it is called when somebody is out: at somebody's hands, and all by themselves. (A
// game that says so itself has no word for it.)
const deedOf = k => (k && k.undead ? ['caught', ''] : rule().deed || ['destroyed', 'blew themselves up']);
// Who is playing, as every page knows it.
const inRound = () => (tanksInRound.length ? tanksInRound : players);

// ---------------- Being thrown about ----------------
// Something throws a tank: here at once. A phone in somebody else's game works out for
// itself where its own tank is going, so it has to be told (sendShoves, once a frame).
// `skid` is how long its tracks have no hold afterwards.
function shove(t, vx, vz, skid = 0) {
  t.vx += vx; t.vz += vz;
  if (skid) t.skid = Math.max(t.skid || 0, skid);
  if (!t.hand) return;
  if (!t.thrown) t.thrown = [0, 0];
  t.thrown[0] += vx; t.thrown[1] += vz;
}
function sendShoves() {
  for (const p of tanksInRound) {
    const v = p.thrown;
    if (!v) continue;
    p.thrown = null;
    if (p.kind === 'pad' && Math.hypot(v[0], v[1]) > 0.6) sendTo(p, { t: 'shove', v: v.map(r1), k: +(p.skid || 0).toFixed(2) });
  }
}
// Away from a spot, the harder the closer.
function throwFrom(x, z, reach, speed, but) {
  for (const t of liveTanks()) {
    const dx = t.x - x, dz = t.z - z, d = Math.hypot(dx, dz) || 1;
    if (!t.alive || t === but || d > reach) continue;
    const v = speed * (1 - 0.7 * d / reach) / d;
    shove(t, dx * v, dz * v, 0.4);
    sendTo(t, { t: 'buzz', ms: 120 });
  }
}

// Where a round begins when everybody should be close to each other, within `reach` of the
// same spot, but not on top of each other. `taken` are tanks that are there already.
function closeStarts(n, taken, reach) {
  const all = NAV.starts, some = a => a[(Math.random() * a.length) | 0];
  let best = null, top = -1;
  for (let tries = 0; tries < 20; tries++) {
    const c = taken.length ? taken[0] : some(all), near = all.filter(s => Math.hypot(s.x - c.x, s.z - c.z) < reach), set = taken.map(q => ({ x: q.x, z: q.z }));
    if (near.length < n * 3) continue;
    while (set.length < n + taken.length) {
      let pick = some(near), far = -1;
      for (let i = 0; i < 24; i++) { const s = some(near), d = set.length ? Math.min(...set.map(q => Math.hypot(q.x - s.x, q.z - s.z))) : 1; if (d > far) { far = d; pick = s; } }
      set.push(pick);
    }
    const gap = Math.min(...set.map((a, i) => Math.min(99, ...set.slice(i + 1).map(b => Math.hypot(a.x - b.x, a.z - b.z)))));
    if (gap > top) { top = gap; best = set; }
  }
  return best ? best.slice(taken.length).map(q => ({ ...q, h: openWay(q.x, q.z) })) : scatterStarts(n, taken);
}

// ---------------- What the game does to driving ----------------
const SLOW = { to: 0.5, most: 2.5 };                    // hit in the Ticking Bomb: how much speed is left, and for how long at most
const UNDEAD_PACE = 1.18, BOMB_PACE = 1.55;
// How fast a tank can go, against what it does otherwise. A phone knows all of this about
// its own tank as well.
function paceBy(p) { return (MAP.pace || 1) * (p.slowT > 0 ? SLOW.to : 1) * (p.undead ? UNDEAD_PACE : 1) * (p.bomb ? BOMB_PACE : 1); }
// And how firmly it is on the ground: how quickly it gets to the speed it wants. On ice
// not very, in the air not at all.
function gripOf(p) { return p.leapT > 0 || (openEdge && p.y < -0.3) ? 0.3 : (MAP.grip || CFG.accelK) * (p.skid > 0 ? 0.24 : 1); }
// Is it being thrown, faster than it could ever drive? Then the edge does not stop it.
const topSpeed = p => CFG.maxSpeed * (weaponOf(p).pace || 1) * (p.boostT > 0 ? BOOST.mul : 1) * paceBy(p);
const flung = p => openEdge && (p.y < -0.3 || p.skid > 0 || Math.hypot(p.vx, p.vz) > topSpeed(p) * 1.15);
function wearOff(p, dt) { for (const k of ['skid', 'slowT', 'leapT']) if (p[k] > 0) p[k] = Math.max(0, p[k] - dt); }

// Close to the edge a tank leans out over it, and once it is over it goes down head first.
const _tip = new THREE.Vector3(), _tipQ = new THREE.Quaternion();
function tipOver(p) {
  let x = 0, z = 0;
  if (p.y < -0.3) { const l = Math.hypot(p.tipX || 0, p.tipZ || 0), v = Math.hypot(p.vx, p.vz), k = Math.min(1.45, 0.3 - p.y * 0.26); if (l > 0.02) { x = p.tipX / l * k; z = p.tipZ / l * k; } else if (v > 0.1) { x = p.vx / v * k; z = p.vz / v * k; } }
  else for (let i = 0; i < 8; i++) { const a = i * TAU / 8, u = Math.sin(a), v = Math.cos(a); if (isVoid(p.x + u * 1.45, p.z + v * 1.45)) { x += u * 0.065; z += v * 0.065; } }
  p.tipX = lerp(p.tipX || 0, x, 0.2); p.tipZ = lerp(p.tipZ || 0, z, 0.2);
  const by = Math.hypot(p.tipX, p.tipZ);
  if (by > 0.004) p.group.quaternion.premultiply(_tipQ.setFromAxisAngle(_tip.set(p.tipZ / by, 0, -p.tipX / by), by));
}

// ---------------- Things to build with ----------------
// A number that hangs in the air and always faces whoever is looking.
const DIGITS = [];
function digitMap(n) {
  return DIGITS[n] || (DIGITS[n] = artMap(64, 96, g => {
    g.font = '900 92px "Arial Black", Impact, Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.lineJoin = 'round'; g.lineWidth = 12; g.strokeStyle = 'rgba(20,6,4,.9)'; g.fillStyle = '#fff';
    g.strokeText(n, 32, 52, 58); g.fillText(n, 32, 52, 58);
  }));
}
function makeNumber(size) {
  const g = new THREE.Group(), two = [0, 1].map(() => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: digitMap(0), transparent: true, depthWrite: false, depthTest: false, fog: false }));
    s.scale.set(size * 0.62, size, 1); s.renderOrder = 8; g.add(s);
    return s;
  });
  let shown = -1;
  g.userData.set = (n, color) => {
    if (n !== shown) {
      shown = n;
      const text = String(clamp(n, 0, 99));
      two.forEach((s, i) => { s.visible = i < text.length; if (s.visible) s.material.map = digitMap(+text[i]); s.center.set(text.length < 2 ? 0.5 : i ? 0.06 : 0.94, 0.5); });
    }
    for (const s of two) s.material.color.set(color);
  };
  g.userData.drop = () => { scene.remove(g); for (const s of two) s.material.dispose(); };
  scene.add(g);
  return g;
}
// The soft shade under something round that moves, on the pages that look on from down there.
const roundShade = (() => {
  let geo = null, mat = null;
  return () => {
    if (!geo) {
      const map = artMap(64, 64, g => { const f = g.createRadialGradient(32, 32, 0, 32, 32, 32); f.addColorStop(0, 'rgba(255,255,255,1)'); f.addColorStop(0.45, 'rgba(255,255,255,.75)'); f.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = f; g.fillRect(0, 0, 64, 64); });
      mat = new THREE.MeshBasicMaterial({ map, color: 0x000000, transparent: true, opacity: 0.5, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
      geo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    }
    const m = new THREE.Mesh(geo, mat); m.renderOrder = 1; scene.add(m);
    return m;
  };
})();
// Paper in the air, in these colours.
function confetti(x, y, z, colors, n = 40) {
  emit(x, y, z, { count: n, color: colors, size: 0.2, grow: 0.9, life: 1.9, speed: 9, up: 11, gravity: 10, opacity: 0.95 });
}
