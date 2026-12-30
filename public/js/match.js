'use strict';
// Match flow: rounds, teams, respawns, and the objectives each mode runs on.

const match = {
  // Which game it is. That also says which guns there are.
  get mode() { return this.game; },
  set mode(k) { this.game = MODES[k] ? k : 'lastman'; gunsNow = gunsOf(this.game); },
  game: 'lastman', mapKey: 'quarry', rounds: 5, target: 0, time: 0,
  teams: false, teamCount: 2, respawn: false,
  seed: 1,                           // what is left to chance in a round, the same on every page
  extra: false,                      // the time is up and nobody is ahead: the next one decides it
  sideOf: new Map(),                 // phone id -> side, for anybody who drops out and comes back
};
let phase = 'lobby', phaseT = 0, round = 0, endDelay = -1, clock = 0, outroMsg = '';
const score = Array(MAX_TEAMS).fill(0);
let zones = [], flagState = [], objGroup = null;
let abandonT = -1;

function setPhase(ph, t = 0) { phase = ph; phaseT = t; syncPads(true); netWorld(); }
function modeDef() { return MODES[match.mode] || MODES.lastman; }
const sidesOf = mode => (MODES[mode] && MODES[mode].sides) || MAX_TEAMS;
// How a team game stands: every side's score, the best of them, and the one
// side holding it (-1 while it is shared).
function standing() {
  const s = score.slice(0, match.teamCount).map(Math.floor), top = Math.max(...s);
  return { s, top, win: s.filter(v => v === top).length > 1 ? -1 : s.indexOf(top) };
}
// "25 - 12" between two sides; with more of them each number needs its name.
function scoreLine() {
  const { s } = standing();
  return s.length === 2 ? s.join(' - ') : s.map((v, t) => `${TEAMS[t].name} ${v}`).join(' · ');
}

// Best first: what the table after a session is sorted by.
const RANK = ['kills', 'caps', '-deaths', 'wins'];
function ranking() {
  const by = modeDef().rank || RANK;
  const worth = (p, k) => (k[0] === '-' ? -(p[k.slice(1)] || 0) : p[k] || 0);
  return players.slice().sort((a, b) => {
    for (const k of by) { const d = worth(b, k) - worth(a, k); if (d) return d; }
    return (b.hits / (b.shots || 1)) - (a.hits / (a.shots || 1));
  });
}
// Who is ahead where everybody plays for themselves: null while it is shared, or nobody has anything.
function leader() {
  const k = modeDef().count || 'kills', [a, b] = tanksInRound.slice().sort((p, q) => (q[k] || 0) - (p[k] || 0));
  return a && a[k] > 0 && !(b && b[k] === a[k]) ? a : null;
}

// ---------------- Objectives ----------------
function buildObjectives() {
  if (objGroup) { scene.remove(objGroup); objGroup.traverse(o => { if (o.geometry) o.geometry.dispose(); }); }
  objGroup = new THREE.Group(); scene.add(objGroup);
  zones = []; flagState = [];
  setUpRules();
  const z = teamLayout();
  if (modeDef().needs === 'zones') {
    for (const def of z.points) {
      const y = groundHeight(def.x, def.z);
      const ring = new THREE.Mesh(drapedRing(def.x, def.z, def.r - 0.9, def.r, 72, 1, 0.09),
        new THREE.MeshBasicMaterial({ color: 0xffffff, vertexColors: true, transparent: true, opacity: 0.85, depthWrite: false, side: THREE.DoubleSide }));
      ring.position.set(def.x, 0, def.z); objGroup.add(ring);
      const fill = new THREE.Mesh(drapedRing(def.x, def.z, 0, def.r - 0.9, 48, 5, 0.06),
        new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.1, depthWrite: false, side: THREE.DoubleSide }));
      fill.position.set(def.x, 0, def.z); objGroup.add(fill);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 6, 7), std(0x4a4e53));
      pole.position.set(def.x, y + 3, def.z); pole.castShadow = true; objGroup.add(pole);
      const banner = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.5, 0.1), new THREE.MeshBasicMaterial({ color: 0xcfd6db }));
      banner.position.set(def.x + 1.2, y + 5, def.z); objGroup.add(banner);
      const z0 = { ...def, y, owner: -1, cap: 0, capTeam: -1, contest: false, effort: [], worth: [], tier: [], ring, fill, banner };
      zones.push(z0); paintZone(z0, 0);
    }
    rankZones(z);
  }
  if (modeDef().needs === 'flags') {
    z.flags.forEach((def, t) => {
      const y = groundHeight(def.x, def.z);
      const stand = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.8, 0.4, 16), std(0x55595e));
      stand.position.set(def.x, y + 0.2, def.z); stand.receiveShadow = true; objGroup.add(stand);
      const grp = new THREE.Group();
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 4, 6), std(0xe8eaec));
      pole.position.y = 2; grp.add(pole);
      const cloth = new THREE.Mesh(new THREE.BoxGeometry(2, 1.3, 0.08), new THREE.MeshBasicMaterial({ color: TEAMS[t].hex }));
      cloth.position.set(1, 3.2, 0); grp.add(cloth);
      objGroup.add(grp);
      flagState.push({ team: t, home: { x: def.x, z: def.z, y }, x: def.x, z: def.z, y, state: 'home', carrier: null, timer: 0, grp, cloth });
    });
  }
}

// How hard a point is depends on whose side you are on. The easy one is tier 0
// (quick to take, ordinary value), and the far ones are the last tier (slow,
// but worth double). Nearest is easiest unless the layout says otherwise.
function rankZones(layout) {
  layout.bases.forEach((b, t) => {
    const far = i => Math.hypot(zones[i].x - b.x, zones[i].z - b.z);
    const order = layout.order ? layout.order[t] : zones.map((z, i) => i).sort((m, n) => far(m) - far(n));
    order.forEach((i, rank) => {
      const tier = Math.min(rank, ZONE_EFFORT.length - 1);
      zones[i].tier[t] = tier;
      zones[i].effort[t] = ZONE_EFFORT[tier];
      zones[i].worth[t] = ZONE_WORTH[tier];
    });
  });
}

function dropFlagOf(p, visible) {
  if (p.carrying == null) return;
  const f = flagState[p.carrying];
  p.carrying = null;
  if (!f) return;
  f.state = 'dropped'; f.carrier = null; f.timer = 22;
  f.x = p.x; f.z = p.z; f.y = groundHeight(p.x, p.z);
  if (visible) feedText(`${TEAMS[f.team].name} flag is loose`, TEAMS[f.team].hex);
}
function returnFlag(f) { f.state = 'home'; f.carrier = null; f.timer = 0; f.x = f.home.x; f.z = f.home.z; f.y = f.home.y; }

// The look of one capture point, driven entirely by owner/cap/capTeam - so a
// guest screen paints exactly the same thing from the streamed numbers.
// The ring fills round with the colour of whoever is taking it: you can watch
// your side eat into theirs, and you know how long you still have to stand there.
const NEUTRAL = '#cfd6db';
function paintZone(z, clock) {
  const owned = z.owner >= 0 ? TEAMS[z.owner].hex : NEUTRAL;
  const taking = z.capTeam >= 0 && z.cap > 0 && z.capTeam !== z.owner;
  sweepRing(z.ring, taking ? z.cap : 1, taking ? TEAMS[z.capTeam].hex : owned, owned);
  z.ring.material.opacity = taking ? 0.95 : 0.7;
  z.fill.material.color.set(owned);
  z.fill.material.opacity = 0.08 + (z.owner >= 0 ? 0.16 : z.cap * 0.14) + (z.contest ? Math.abs(Math.sin(clock * 6)) * 0.1 : 0);
  z.banner.material.color.set(taking ? TEAMS[z.capTeam].hex : owned);
}

function updateObjectives(dt) {
  if (phase !== 'play') return;
  const live = tanksInRound.filter(t => t.alive);
  // --- Domination ---
  for (const z of zones) {
    const here = TEAMS.map((_, t) => [0, t]);
    for (const t of live) if (Math.hypot(t.x - z.x, t.z - z.z) < z.r && Math.abs(t.y - z.y) < 6) here[t.team][0]++;
    const [most, next] = here.sort((a, b) => b[0] - a[0]);
    z.contest = next[0] > 0;
    const lead = most[0] > next[0] ? most[1] : -1;
    // Nobody pushing, or the best two sides even: the half-finished capture bleeds
    // away again, so progress on the ring always means someone is standing there now.
    if (lead < 0 && z.cap > 0 && z.owner !== z.capTeam) {
      z.cap = Math.max(0, z.cap - dt * 0.3);
      if (z.cap === 0) z.capTeam = -1;
    }
    if (lead >= 0) {
      // Extra tanks speed a capture up; distance from your own base slows it down.
      const rate = (0.42 + 0.13 * Math.min(3, most[0] - next[0] - 1)) * dt / z.effort[lead];
      if (z.capTeam !== lead && z.cap > 0) { z.cap = Math.max(0, z.cap - rate * 1.4); if (z.cap === 0) z.capTeam = lead; }
      else { z.capTeam = lead; z.cap = Math.min(1, z.cap + rate); }
      if (z.cap >= 1 && z.owner !== lead) {
        z.owner = lead; z.cap = 1;
        const worth = z.worth[lead];
        // No full-screen shout for this: the ring filling up already said it
        // was coming, and the chip at the top says who holds it now.
        feedText(`${TEAMS[lead].name} holds ${z.name}${worth > 1 ? ` · ×${worth} points` : ''}`, TEAMS[lead].hex);
        sfxTone(0.3, 420, 900, 0.16, 'triangle');
        for (const t of live) if (t.team === lead && Math.hypot(t.x - z.x, t.z - z.z) < z.r) { t.caps++; sendTo(t, { t: 'buzz', ms: 120 }); }
      }
      if (z.owner >= 0 && z.owner !== lead && z.cap < 1) z.owner = -1;
    }
    paintZone(z, clock);
    const w = z.owner >= 0 ? z.worth[z.owner] : 1;
    z.banner.scale.x = w; z.banner.position.x = z.x + 1.2 * w;   // a long streamer = a zone paying double
    if (z.owner >= 0) score[z.owner] += ZONE_SCORE_RATE * 3 / zones.length * w * dt;
  }
  // --- Capture the flag ---
  for (const f of flagState) {
    // A side with nobody left on it has no flag to steal.
    if (!tanksInRound.some(t => t.team === f.team)) {
      if (f.carrier) f.carrier.carrying = null;
      returnFlag(f); f.state = 'off';
    } else if (f.state === 'off') f.state = 'home';
    f.grp.visible = f.state !== 'off';
    if (!f.grp.visible) continue;
    if (f.state === 'carried' && f.carrier) {
      const c = f.carrier;
      f.x = c.x; f.z = c.z; f.y = c.y + 1.9;
    } else if (f.state === 'dropped') {
      f.timer -= dt;
      if (f.timer <= 0) { returnFlag(f); feedText(`${TEAMS[f.team].name} flag is home`, TEAMS[f.team].hex); }
    }
    for (const t of live) {
      const d = Math.hypot(t.x - f.x, t.z - f.z);
      if (d > 2.6) continue;
      if (t.team === f.team) {
        if (f.state === 'dropped') { returnFlag(f); feedText(`${t.name} saved the flag`, TEAMS[f.team].hex); sfxTone(0.22, 700, 1100, 0.14, 'triangle'); }
        else if (f.state === 'home' && t.carrying != null) {
          // Carrying the enemy flag home with your own flag on its stand: that is a capture.
          const en = flagState[t.carrying];
          en.state = 'home'; en.carrier = null; en.x = en.home.x; en.z = en.home.z; en.y = en.home.y;
          t.carrying = null; t.caps++;
          score[t.team]++;
          feedText(`${t.name} captured the ${TEAMS[en.team].name} flag`, t.color);
          sfxTone(0.5, 500, 1200, 0.2, 'triangle');
          sendTo(t, { t: 'buzz', ms: [60, 40, 120] });
          syncPads(true);
        }
      } else if (f.state !== 'carried' && t.carrying == null) {
        f.state = 'carried'; f.carrier = t; t.carrying = f.team;
        feedText(`${t.name} took the ${TEAMS[f.team].name} flag`, t.color);
        sfxTone(0.3, 300, 800, 0.16, 'square');
        syncPads(true);
      }
    }
    f.grp.position.set(f.x, f.y, f.z);
    f.grp.rotation.y = f.state === 'carried' ? clock * 2 : Math.sin(clock * 0.7) * 0.3;
    f.grp.scale.setScalar(f.state === 'carried' ? 0.7 : 1);
  }
}

// ---------------- Supply drops ----------------
// Every few seconds a pair of crates parachutes into the arena. Drive over one
// and you get what is painted on it, plus a little patch-up. It gives everyone a
// reason to leave cover and meet in the open. One that is left lying there goes
// up again and comes down in another place.
let crates = [], dropT = 0;
// How often and how many: some games have fewer of them.
const dropsNow = () => ({ ...DROP, ...modeDef().drop });

function resetDrops() {
  for (const c of crates.slice()) removeCrate(c);
  clearPopups();
  crates = []; dropT = dropsNow().first;
}
transientClears.push(() => resetDrops());

// Any of the places nav.js found clear, away from the bases, the objectives and
// the crates already out. A good share of them come down on the raised decks.
function dropSpot(from) {
  const keep = crates.map(c => [c.x, c.z, 10]);
  if (from) keep.push([from.x, from.z, ARENA * 0.6]);          // a crate that moves on really goes somewhere else
  if (match.teams) for (const b of teamLayout().bases) { keep.push([b.x, b.z, 14]); for (const [x, z] of b.posts) keep.push([x, z, 9]); }
  for (const z of zones) keep.push([z.x, z.z, 3]);
  for (const f of flagState) keep.push([f.home.x, f.home.z, 5]);
  let free = NAV.drops.filter(s => keep.every(([x, z, d]) => Math.hypot(s.x - x, s.z - z) >= d));
  if (rule().firm) free = free.filter(s => rule().firm(s.x, s.z));
  const up = free.filter(s => s.y > 1);
  if (up.length && Math.random() < 0.35) free = up;
  return free[(Math.random() * free.length) | 0];
}

// The next one out of the bag, but never two of the same thing at once.
let dropBag = [];
function drawKind(sent) {
  const all = modeDef().bag || DROP_BAG;
  if (!dropBag.length) {
    dropBag = all.slice();
    for (let i = dropBag.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [dropBag[i], dropBag[j]] = [dropBag[j], dropBag[i]]; }
  }
  const i = dropBag.findIndex(k => !sent.some(d => d.key === k));
  return i < 0 ? all.find(k => !sent.some(d => d.key === k)) : dropBag.splice(i, 1)[0];
}
function spawnDrops() {
  const sent = [], { count, max } = dropsNow();
  for (let i = 0; i < count && crates.length < max; i++) {
    const at = dropSpot(); if (!at) break;
    const def = pickupOf(drawKind(sent));
    dropCrate(at, def.key);
    sent.push(def);
  }
  if (sent.length) announceDrop(sent);
}
function dropCrate(at, kind) {
  const c = makeCrate(kind);
  c.grp.position.set(at.x, at.y + DROP.high, at.z);
  scene.add(c.grp);
  crates.push(Object.assign(c, { x: at.x, z: at.z, y: at.y, h: at.y + DROP.high, landed: false, left: DROP.life }));
}
function removeCrate(c) {
  crates.splice(crates.indexOf(c), 1);
  scene.remove(c.grp); c.grp.traverse(o => { if (o.geometry) o.geometry.dispose(); });
}
// Nobody came for it: gone from here, and on its way down somewhere else.
function moveCrate(c) {
  const at = dropSpot(c) || dropSpot();
  emit(c.x, c.y + 0.9, c.z, { count: 10, color: [0xffffff, 0xc9cdc8], size: 0.28, grow: 1.8, life: 0.5, speed: 2.5, up: 2.5, opacity: 0.6 });
  removeCrate(c);
  if (!at) return;
  dropCrate(at, c.kind);
  announceDrop([pickupOf(c.kind)]);
}
function announceDrop(defs) {
  dropNews(defs);
  netEvent({ e: 'd', k: defs.map(d => PICKUP_KEYS.indexOf(d.key)) });
}
function dropNews(defs) {
  feedText(`${defs.map(d => d.name).join(' + ')} inbound`, defs[0].css);
  sfxTone(0.5, 760, 540, 0.1, 'sine');
}

// What a crate does when you drive over it. Shield and speed start right away;
// a gun pickup arms your next shot; an air strike waits until you call it in.
// Nothing here costs a cooldown - you found it.
function applyPickup(p, kind) {
  const def = pickupOf(kind);
  if (kind === 'shield') {
    p.shieldHold = true;
    emit(p.x, p.y + 1.2, p.z, { count: 16, color: [0x8eeaff, 0xffffff], size: 0.25, grow: 1.6, life: 0.5, speed: 5, up: 1 });
    sfxTone(0.35, 300, 900, 0.16, 'sine');
  } else if (kind === 'speed') {
    p.boostT = BOOST.time;                           // a second one starts the clock again
    sfxTone(0.45, 240, 1500, 0.14, 'sawtooth');
  } else if (kind === 'strike') {
    p.strike = true;                                 // held until they press CALL
    if (p.ai) p.ai.strikeT = rand(1, 3);
    sfxTone(0.12, 660, 990, 0.14, 'square'); sfxTone(0.16, 990, 1320, 0.14, 'square', 0.11);
  } else if (kind === 'rapid') {
    p.rapid = RAPID.shots; p.cool = 0;               // loaded there and then, and three times over
    for (let i = 0; i < RAPID.shots; i++) { sfxTone(0.06, 520 + i * 260, 420 + i * 260, 0.16, 'square', i * 0.09); sfxTone(0.05, 1800, 900, 0.07, 'triangle', i * 0.09); }
  } else {
    p.next = kind;                                   // arms the next shot, in place of anything armed before
    if (kind === 'kill') { sfxTone(0.16, 300, 300, 0.16, 'square'); sfxTone(0.3, 450, 900, 0.16, 'square', 0.14); }
    else { sfxTone(0.5, 90, 340, 0.24, 'sine'); sfxTone(0.5, 180, 640, 0.1, 'triangle'); }
  }
  emit(p.x, p.y + 1.4, p.z, { count: 14, color: [def.tint, 0xffffff], size: 0.26, grow: 1.5, life: 0.6, speed: 4.5, up: 2.4 });
  return def;
}

function grabDrop(c, p) {
  soundAt(p.x, p.z);
  const def = applyPickup(p, c.kind);
  p.hp = Math.min(1, p.hp + DROP.heal);
  removeCrate(c);
  emit(c.x, c.y + 0.8, c.z, { count: 22, color: [def.tint, 0xffffff, 0x9fe8a0], size: 0.3, grow: 2.2, life: 0.6, speed: 7, up: 3 });
  flash(c.x, c.y + 1.2, c.z, 2.2);
  sfxTone(0.3, 520, 1040, 0.16, 'triangle');
  soundAt();
  feedText(`${p.name} picked up ${def.name}`, def.css);
  // Say what it was: over the tank, on their phone, and on any other screen.
  popup(p, def);
  sendTo(p, { t: 'buzz', ms: [40, 30, 40] });
  sendTo(p, { t: 'got', k: PICKUP_KEYS.indexOf(def.key) });
  netEvent({ e: 'g', i: players.indexOf(p), k: PICKUP_KEYS.indexOf(def.key) });
  syncPads(true);
}

function updateDrops(dt) {
  if (phase === 'play') {
    dropT -= dt;
    const { every, max } = dropsNow();
    if (dropT <= 0 && crates.length < max) { dropT = every; spawnDrops(); }
  }
  for (const c of crates.slice()) {
    if (!c.landed) {
      c.h = Math.max(c.y, c.h - DROP.fall * dt);
      c.grp.position.y = c.h;
      c.grp.rotation.y += dt * 0.6;
      c.icon.rotation.y += dt * 1.2;
      if (c.h <= c.y + 0.001) {
        c.landed = true; c.chute.visible = false; c.halo.visible = true; c.beam.visible = true;
        emit(c.x, c.y + 0.2, c.z, { count: 10, color: [0xc9cdc8, 0xffd34d], size: 0.35, grow: 2.4, life: 0.6, speed: 4, up: 1.2 });
        soundAt(c.x, c.z); sfxTone(0.2, 180, 90, 0.14, 'square'); soundAt();
      }
    } else {
      if (phase === 'play') c.left -= dt;
      if (c.left <= 0 || groundHeight(c.x, c.z) < c.y - 0.5) { moveCrate(c); continue; }       // nobody came for it, or what it lay on is gone
      setCrateAlpha(c, crateAlpha(c.left));
      c.halo.material.opacity = (0.3 + Math.abs(Math.sin(clock * 3)) * 0.35) * c.alpha;
      c.box.position.y = 0.65 + Math.sin(clock * 2.2) * 0.07;
      c.icon.position.y = 2.3 + Math.sin(clock * 3) * 0.18;
      c.grp.rotation.y += dt * 0.35;
    }
    if (phase !== 'play') continue;
    for (const t of tanksInRound) {
      if (!t.alive || t.undead) continue;
      // Waiting underneath works too: it is caught as it comes down to the turret.
      if (Math.hypot(t.x - c.x, t.z - c.z) < DROP.grab && Math.abs(t.y - c.y) < 3 && c.h - t.y < 2.8) { grabDrop(c, t); break; }
    }
  }
}

function onScore(p, kind) {
  if (!match.teams) return;
  if (kind === 'kill' && match.mode === 'tdm') score[p.team]++;
}

// ---------------- Teams ----------------
const sideCount = t => players.filter(p => p.team === t).length;
function smallestSide() {
  let best = 0;
  for (let t = 1; t < match.teamCount; t++) if (sideCount(t) < sideCount(best)) best = t;
  return best;
}
const wantedSide = p => (p.teamWanted != null && p.teamWanted < match.teamCount ? p.teamWanted : null);
const sidePaint = (t, i) => TEAMS[t].pal[i % TEAMS[t].pal.length];

// Everybody onto a side: people where they last chose to be, then the people who
// have not chosen yet, and last the CPU tanks, wherever a side is short.
function settleSides() {
  const people = players.filter(p => p.kind !== 'cpu'), bots = players.filter(p => p.kind === 'cpu');
  for (const p of bots) p.team = null;
  for (const p of people) if (p.team == null) p.team = wantedSide(p);
  for (const p of [...people, ...bots]) if (p.team == null) p.team = smallestSide();
  const seen = TEAMS.map(() => 0);
  for (const p of players) recolor(p, sidePaint(p.team, seen[p.team]++));
}
function assignTeams() {
  for (const p of players) p.team = null;
  if (match.teams) settleSides();
  else for (const p of players) recolor(p, COLORS[p.colorIdx % COLORS.length].hex);
}
// Side by side at their own base, facing the fight.
function lineUp() {
  const n = TEAMS.map(() => 0);
  for (const p of tanksInRound) { placeAtSpawn(p, n[p.team]++, 0); resetTank(p); }
}
// A team game needs somebody on the other side.
const oneSided = () => match.teams && players.length > 1 && players.every(p => p.team === players[0].team);

// Somebody picked a side. That is open for as long as the match waits for START:
// they cross over there and then, and the CPU tanks even things up. Once it is
// under way the sides are settled, and being destroyed only offers another gun.
function pickSide(p, v) {
  if (phase !== 'ready' || !match.teams || !Number.isInteger(v) || v < 0 || v >= match.teamCount) return;
  p.teamWanted = v;                               // and where they start out next time
  if (v !== p.team) { p.team = v; settleSides(); lineUp(); }
  syncPads(true); netWorld(); renderScorebar(); renderReady();
}

// ---------------- Session flow ----------------
function canStart() { return players.length >= 2; }

function startSession(cfg) {
  if (!canStart()) return;
  initAudio();
  Object.assign(match, {
    mode: cfg.mode, mapKey: MODES[cfg.mode].arena ? match.mapKey : cfg.map, rounds: cfg.rounds || 5, target: cfg.target || 0, time: cfg.time || 0,
    teams: !!MODES[cfg.mode].teams, respawn: !!MODES[cfg.mode].respawn,
    teamCount: clamp(cfg.teams || 2, 2, Math.min(sidesOf(cfg.mode), players.length)),
  });
  score.fill(0); dropBag = [];
  // Remember whether anyone joined by phone: a CPU-only session has nobody to lose.
  match.hadPads = players.filter(p => p.kind === 'pad').length;
  for (const p of players) { p.kills = p.deaths = p.wins = p.shots = p.hits = p.caps = p.streak = p.best = 0; p.waiting = false; p.carrying = null; }
  match.lowClock = false; match.matchPoint = false; match.extra = false;
  match.sideOf = new Map(); match.first = new Map();
  assignTeams();
  round = 0; match.mixStart = (Math.random() * MAPS.length) | 0;
  showStage('match');
  document.activeElement?.blur();
  nextRound();
}

function roundMapKey() {
  if (modeDef().arena) return modeDef().arena;
  if (match.mapKey !== 'mix') return mapByKey(match.mapKey) ? match.mapKey : MAPS[0].key;
  return MAPS[(match.mixStart + round - 1) % MAPS.length].key;
}

function nextRound() {
  round++;
  clearTransient();
  for (const p of players) { p.waiting = false; p.carrying = null; p.streak = 0; }
  match.lowClock = false; match.seed = (Math.random() * 1e6) | 0;
  loadMap(roundMapKey());
  buildObjectives();      // the arena may already have been loaded, so the mode's objectives go in now
  tanksInRound = players.slice();
  if (match.teams) lineUp();
  else {
    const at = startSpots(tanksInRound.length);
    tanksInRound.forEach((p, i) => { placeAt(p, at[i]); resetTank(p); });
  }
  for (const p of tanksInRound) for (const k in AB) p.cd[k] = AB[k].total;
  endDelay = -1;
  clock = 0;
  if (match.time) clock = match.time;
  // Nothing moves until everyone has pressed START. That is also the moment to
  // change gun, the winners of the last round included.
  for (const p of players) p.ready = false;
  bannerOff();
  setPhase('ready');
  renderScorebar();
  renderReady();
  if (!readyLeft() && !oneSided()) startRound();          // nobody to wait for
}

// ---------------- Ready ----------------
// Every person in the round presses START: phones, screens and keyboards. Bots
// are always ready, and a phone that has dropped off is not waited for.
const isHere = p => (p.kind === 'pad' ? p.connected : p.kind !== 'cpu');
const needsReady = isHere;
const readyLeft = () => players.filter(p => needsReady(p) && !p.ready && !p.waiting).length;
// Someone who turns up while the round is still waiting to start is simply in it.
function joinBeforeStart(p) {
  p.ready = false;
  tanksInRound.push(p);
  if (match.teams) { settleSides(); lineUp(); return; }
  placeAt(p, startSpots(1, tanksInRound.filter(q => q !== p))[0]);
  resetTank(p);
}
// The time that is left - or what it is called when it has run out and nobody is ahead.
const clockText = () => (match.extra && rule().decider ? rule().decider.name : mmss(clock));
// Where a free-for-all begins, and where somebody comes back to: all over the arena,
// unless the game has its own idea of it.
const startSpots = (n, taken = []) => (rule().starts ? rule().starts(n, taken) : scatterStarts(n, taken));
// Someone who turns up in the middle of a match with respawns gets a moment to
// pick a gun, and drives in when they press SPAWN or it runs out. The sides are
// settled by then, so they go where there are fewest, unless it is somebody who
// dropped out and is back: they go to the side they were on.
function joinLate(p) {
  if (match.teams) {
    const t = match.sideOf.get(p.id) ?? smallestSide();
    recolor(p, sidePaint(t, sideCount(t)));
    p.team = t;
  }
  p.alive = false; p.hp = 0; p.group.visible = false;
  p.fresh = true; p.hold = false; p.outT = 1; p.respawnT = CFG.firstSpawn;
  tanksInRound.push(p);
}
// The button on the big screen, for when someone has wandered off.
function forceStart() {
  if (phase !== 'ready' || oneSided()) return;
  for (const p of players) if (needsReady(p)) p.ready = true;
  startRound();
}
function setReady(p) {
  if (phase !== 'ready' || p.ready) return;
  p.ready = true;
  sfxTone(0.12, 620, 990, 0.14, 'triangle');
  sendTo(p, { t: 'buzz', ms: 40 });
  syncPads(true); netWorld(); renderReady();
}
function startRound() {
  if (phase !== 'ready') return;
  setPhase('intro', 3);
  const d = modeDef();
  if (d.rounds) banner(`Round ${round}`, `of ${match.rounds} · ${rule().brief || MAP.name}`);
  else banner(d.name, `${MAP.name} · ${aimOf(match.mode, match.target, match.time)}`);
  renderReady();
  renderScorebar();
}

// Who a round goes to: the last one alive, or whoever the game says.
function finishRound() {
  const { win, say } = rule().won ? rule().won() : { win: tanksInRound.filter(t => t.alive), say: '' };
  for (const p of win) p.wins++;
  if (win.length === 1) { outroMsg = `${win[0].name} wins the round`; banner(win[0].name, say || 'wins the round', win[0].color); }
  else if (win.length) { outroMsg = `${win.map(p => p.name).join(' + ')} win the round`; banner(say || 'Survivors win', win.map(p => p.name).join(' · '), win[0].color); }
  else { outroMsg = 'Draw'; banner('Draw', say || 'Nobody survived'); }
  setPhase('outro', 3.2);
  renderScorebar();
}

function finishMatch(reason) {
  if (!match.teams) {
    const top = leader(), d = modeDef(), n = top && top[d.count];
    outroMsg = top ? `${top.name} wins` : 'Draw';
    if (top) { top.wins++; banner(`${top.name} wins`, `${n} ${n === 1 ? d.unit.replace(/s$/, '') : d.unit}`, top.color); } else banner('Draw', reason || 'Nobody is ahead');
    setPhase('outro', 3.6);
    renderScorebar();
    return;
  }
  const { win } = standing();
  outroMsg = win < 0 ? 'Draw' : `${TEAMS[win].name} wins`;
  if (win < 0) banner('Draw', reason || scoreLine());
  else banner(`${TEAMS[win].name} wins`, scoreLine(), TEAMS[win].hex);
  for (const p of players) if (p.team === win) p.wins++;
  setPhase('outro', 3.6);
  renderScorebar();
}

function endSession() {
  for (const p of players) {
    p.charging = false; p.strike = false; p.scope = null; p.mapT = 0; p.fresh = false; p.hold = false;
    p.aimRing.visible = false; p.aimDot.visible = false; p.loadRing.visible = false; p.guide.count = 0;
    p.undead = p.bomb = false; p.slowT = 0;
    stopTone(p);
  }
  setPhase('over');
  bannerOff();
  renderReady();
  showStage('results');
  showResults();
  syncPads(true);
}

function toLobby() {
  showStage('lobby'); bannerOff();
  tanksInRound = [];
  score.fill(0);
  match.teams = false; match.respawn = false; match.mode = 'lastman';
  for (const p of players) { p.team = null; p.carrying = null; recolor(p, COLORS[p.colorIdx % COLORS.length].hex); }
  // The arena stays, its flags and points do not. One that belongs to a single game is left.
  if (match.mapKey !== 'mix' && mapByKey(match.mapKey)) loadMap(match.mapKey); else if (MAP.only) loadMap(MAPS[0].key);
  buildObjectives();
  players.forEach((p, i) => { placeAtSpawn(p, i, CFG.maxPlayers); resetTank(p); });
  setPhase('lobby');
  renderReady();
  refreshLobby();
}

// ---------------- Respawns ----------------
// A destroyed tank goes back in by itself after a few seconds. Touching the gun
// picker stops that clock (`hold`): they are choosing, and press SPAWN when done.
function respawnTick(dt) {
  if (!match.respawn || phase !== 'play') return;
  for (const p of tanksInRound) {
    if (p.alive || p.waiting) continue;
    p.outT += dt;
    if (p.hold || p.respawnT <= 0) continue;
    p.respawnT -= dt;
    if (p.respawnT <= 0) spawnNow(p);
  }
}
const canSpawn = p => !p.alive && !p.waiting && match.respawn && phase === 'play' && tanksInRound.includes(p);
// Back at the camp or at another of their side's places, wherever is quietest:
// not under the gun of somebody who is waiting there, and never twice the same.
function returnSpot(p) {
  const live = tanksInRound.filter(t => t.alive), foes = live.filter(t => isEnemy(p, t));
  if (!match.teams) return startSpots(1, live)[0];
  const camp = NAV.spawns[match.teamCount][p.team];
  let best = camp[0], top = -1e9;
  for (const s of [...camp, ...camp.posts.flat()]) {
    if (live.some(t => Math.hypot(t.x - s.x, t.z - s.z) <= 3.4)) continue;
    const y = groundHeight(s.x, s.z) + 1;
    const near = Math.min(45, ...foes.map(t => Math.hypot(t.x - s.x, t.z - s.z)));
    let v = rand(0, 14) + near - (near < 15 ? 30 : 0);
    if (foes.some(t => !lineBlocked(t.x, t.y + CFG.muzzleY, t.z, s.x, y, s.z))) v -= 18;
    if (v > top) { top = v; best = s; }
  }
  return best;
}
function spawnNow(p) {
  if (!canSpawn(p)) return;
  placeAt(p, returnSpot(p));
  resetTank(p);
  p.shieldT = CFG.spawnShield;
  emit(p.x, p.y + 1, p.z, { count: 16, color: [0xffffff, 0x8eeaff], size: 0.3, grow: 2, life: 0.5, speed: 6, up: 2 });
  sendTo(p, { t: 'buzz', ms: 60 });
  syncPads(true);
}
// Any key press or tap that changes the gun. While they are out it also stops
// the clock, so nobody is thrown back in with the wrong one half chosen.
// `ahead`: a keyboard has the numbers at hand all the time, so there it can be done in
// advance. In the middle of a fight that is only a wish, for when they are next out, and
// then the clock runs on: they had made up their mind before.
function pickGun(p, w, ahead) {
  if (!WEAPON_KEYS.includes(w)) return;
  if (phase === 'play' && p.alive) { if (ahead) p.wish = w; return; }
  if (canSpawn(p) && !ahead) p.hold = true;
  p.weapon = w; p.wish = null;
  syncPads(true); netWorld(); renderReady();
}

function updateFlow(dt) {
  if (phase === 'ready') {
    if (!readyLeft() && !oneSided() && (players.some(needsReady) || !match.hadPads)) startRound();
  } else if (phase === 'intro') {
    phaseT -= dt;
    if (phaseT <= 0) { setPhase('play'); bannerOff(); if (rule().start) rule().start(); }
  } else if (phase === 'play') {
    const busy = !!rule().busy && rule().busy();                // a goal is celebrated first, and the clock stands still for it
    if (!busy) clock += match.time ? -dt : dt;
    tension();
    if (modeDef().rounds) {
      const over = rule().over ? rule().over() : tanksInRound.filter(t => t.alive).length <= 1;
      if (over && endDelay < 0) endDelay = 1.3;
      if (endDelay >= 0) { endDelay -= dt; if (endDelay < 0) finishRound(); }
    } else if (!busy) {
      const ahead = match.teams ? standing().win >= 0 : !!leader();
      if (match.target && standing().top >= match.target) finishMatch();
      else if (match.time && clock <= 0) {
        // Level when the time is up: with `decider` the next one wins it, if it comes in time.
        const d = rule().decider;
        if (ahead || !d || clock < -d.time) finishMatch('Time');
        else if (!match.extra) { match.extra = true; banner(d.name, d.say, '#ffd34d', 2.2); sfxTone(0.7, 420, 840, 0.16, 'triangle'); for (const p of players) sendTo(p, { t: 'buzz', ms: [80, 60, 160] }); }
      }
    }
  } else if (phase === 'outro') {
    phaseT -= dt;
    if (phaseT <= 0) {
      if (!modeDef().rounds || round >= match.rounds) endSession();
      else nextRound();
    }
  }
  // Everyone shut their tab: wind the session up and go back to the lobby.
  if (phase !== 'lobby' && phase !== 'over' && match.hadPads) {
    if (!players.some(isHere)) {
      abandonT = abandonT < 0 ? 2 : abandonT - dt;
      if (abandonT <= 0) { abandonT = -1; serverMsg('Everybody left. Back to the lobby.'); setTimeout(() => serverMsg(''), 4000); endSession(); toLobby(); }
    } else abandonT = -1;
  } else abandonT = -1;
}

// The last stretch of a match should feel like the last stretch: a shout when the
// clock gets short, and another when somebody is one good push from winning.
function tension() {
  if (match.time && clock <= 30 && !match.lowClock) {
    match.lowClock = true;
    banner('30 seconds', 'Make them count', '#ff9e3d', 1.6);
    sfxTone(0.6, 300, 300, 0.12, 'square');
  }
  if (match.matchPoint || !match.target) return;
  const edge = match.mode === 'dom' ? Math.max(1, Math.round(match.target * 0.9)) : match.target - 1;
  const { s, top } = standing(), t = s.indexOf(top);
  if (top < edge) return;
  match.matchPoint = true;
  const d = modeDef();
  const left = Math.max(1, match.target - top);
  banner('Match point', `${TEAMS[t].name} needs ${left} more ${left === 1 ? d.unit.replace(/s$/, '') : d.unit}`, TEAMS[t].hex, 2);
  sfxTone(0.7, 420, 680, 0.14, 'triangle');
  for (const p of players) sendTo(p, { t: 'buzz', ms: p.team === t ? [40, 30, 40] : 200 });
}

// Called whenever a seat disappears, so an empty lobby does not sit in a dead match.
function checkAbandoned() {
  if (phase === 'lobby' || !match.hadPads) return;
  if (!players.some(isHere)) abandonT = 0.1;
}
