'use strict';
// Match flow: rounds, teams, respawns, and the objectives each mode runs on.

const match = {
  mode: 'lastman', mapKey: 'quarry', rounds: 5, target: 0, time: 0,
  teams: false, respawn: false,
};
let phase = 'lobby', phaseT = 0, round = 0, endDelay = -1, clock = 0, outroMsg = '';
const score = [0, 0];
let zones = [], flagState = [], objGroup = null;
let abandonT = -1;

function setPhase(ph, t = 0) { phase = ph; phaseT = t; syncPads(true); netWorld(); }
function modeDef() { return MODES[match.mode] || MODES.lastman; }

// ---------------- Objectives ----------------
function buildObjectives() {
  if (objGroup) { scene.remove(objGroup); objGroup.traverse(o => { if (o.geometry) o.geometry.dispose(); }); }
  objGroup = new THREE.Group(); scene.add(objGroup);
  zones = []; flagState = [];
  if (!MAP.zones) return;
  const z = MAP.zones;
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
      const z0 = { ...def, y, owner: -1, cap: 0, capTeam: -1, contest: false, effort: [1, 1], worth: [1, 1], tier: [0, 0], ring, fill, banner };
      zones.push(z0); paintZone(z0, 0);
    }
    rankZones(z.bases);
  }
  if (modeDef().needs === 'flags') {
    for (let t = 0; t < 2; t++) {
      const def = z.flags[t], y = groundHeight(def.x, def.z);
      const stand = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.8, 0.4, 16), std(0x55595e));
      stand.position.set(def.x, y + 0.2, def.z); stand.receiveShadow = true; objGroup.add(stand);
      const grp = new THREE.Group();
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 4, 6), std(0xe8eaec));
      pole.position.y = 2; grp.add(pole);
      const cloth = new THREE.Mesh(new THREE.BoxGeometry(2, 1.3, 0.08), new THREE.MeshBasicMaterial({ color: TEAMS[t].hex }));
      cloth.position.set(1, 3.2, 0); grp.add(cloth);
      objGroup.add(grp);
      flagState.push({ team: t, home: { x: def.x, z: def.z, y }, x: def.x, z: def.z, y, state: 'home', carrier: null, timer: 0, grp, cloth });
    }
  }
}

// Rank every zone by its distance to each base. Closest to you is tier 0 (quick
// to take, ordinary value), furthest is the last tier (slow, but worth double).
function rankZones(bases) {
  if (!bases) return;
  for (let t = 0; t < 2; t++) {
    zones.map((z, i) => [i, Math.hypot(z.x - bases[t].x, z.z - bases[t].z)])
      .sort((m, n) => m[1] - n[1])
      .forEach(([i], rank) => {
        const tier = Math.min(rank, ZONE_EFFORT.length - 1);
        zones[i].tier[t] = tier;
        zones[i].effort[t] = ZONE_EFFORT[tier];
        zones[i].worth[t] = ZONE_WORTH[tier];
      });
  }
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
    let a = 0, b = 0;
    for (const t of live) if (Math.hypot(t.x - z.x, t.z - z.z) < z.r && Math.abs(t.y - z.y) < 6) (t.team === 0 ? a++ : b++);
    z.contest = a > 0 && b > 0;
    const lead = a > b ? 0 : b > a ? 1 : -1;
    // Nobody pushing, or both sides even: the half-finished capture bleeds away
    // again, so progress on the ring always means someone is standing there now.
    if (lead < 0 && z.cap > 0 && z.owner !== z.capTeam) {
      z.cap = Math.max(0, z.cap - dt * 0.3);
      if (z.cap === 0) z.capTeam = -1;
    }
    if (lead >= 0) {
      // Extra tanks speed a capture up; distance from your own base slows it down.
      const rate = (0.42 + 0.13 * Math.min(3, Math.abs(a - b) - 1)) * dt / z.effort[lead];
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
    if (z.owner >= 0) score[z.owner] += ZONE_SCORE_RATE * w * dt;
  }
  // --- Capture the flag ---
  for (const f of flagState) {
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
    f.grp.position.set(f.x, f.state === 'carried' ? f.y : f.y, f.z);
    f.grp.rotation.y = f.state === 'carried' ? clock * 2 : Math.sin(clock * 0.7) * 0.3;
    f.grp.scale.setScalar(f.state === 'carried' ? 0.7 : 1);
  }
}

// ---------------- Supply drops ----------------
// Every so often a crate parachutes into the arena. Drive over it and one of your
// power-ups comes straight off cooldown, plus a little patch-up. It gives everyone
// a reason to leave cover and meet in the open.
let crates = [], dropT = 0, dropN = 0;

function resetDrops() {
  for (const c of crates) { scene.remove(c.grp); c.grp.traverse(o => { if (o.geometry) o.geometry.dispose(); }); }
  clearPopups();
  crates = []; dropT = DROP.first; dropN = 0;
}
transientClears.push(() => resetDrops());

// A spot a tank can actually drive to: not in the water, not inside a wall.
function dropSpot() {
  const bases = MAP.zones && MAP.zones.bases;
  for (let tries = 0; tries < 60; tries++) {
    const r = ARENA * (0.15 + Math.random() * 0.6), a = Math.random() * TAU, x = Math.sin(a) * r, z = Math.cos(a) * r;
    if (bases && bases.some(b => Math.hypot(x - b.x, z - b.z) < 14)) continue;     // never right on top of a spawn
    const y = groundHeight(x, z);
    if (y < CFG.floor || wallPush(x, z, y) || voidPush(x, z)) continue;
    if (obstacles.some(o => o.top > y + 0.3 && o.base < y + 2 && insideObstacle(o, x, z, 1.4))) continue;
    return { x, y, z };
  }
  return { x: 0, y: Math.max(0, groundHeight(0, 0)), z: 0 };
}

function spawnDrop() {
  const { x, y, z } = dropSpot();
  const pick = PICKUPS[(Math.random() * PICKUPS.length) | 0];
  const { grp, box, chute, halo, beam, icon } = makeCrate(pick.key);
  grp.position.set(x, y + DROP.high, z);
  scene.add(grp);
  crates.push({ x, z, y, h: y + DROP.high, landed: false, kind: pick.key, grp, chute, halo, box, beam, icon });
  feedText(`${pick.name} drop inbound`, pick.css);
  sfxTone(0.5, 760, 540, 0.1, 'sine');
  netEvent({ e: 'd', k: PICKUP_KEYS.indexOf(pick.key) });
}

// What a crate does when you drive over it. Shield and speed start right away;
// a gun pickup arms your next shot; an air strike waits for you to place it.
// Nothing here costs a cooldown - you found it.
function applyPickup(p, kind) {
  const def = PICKUPS.find(q => q.key === kind) || PICKUPS[0];
  if (kind === 'shield') {
    p.shieldHold = true;
    emit(p.x, p.y + 1.2, p.z, { count: 16, color: [0x8eeaff, 0xffffff], size: 0.25, grow: 1.6, life: 0.5, speed: 5, up: 1 });
    sfxTone(0.35, 300, 900, 0.16, 'sine');
  } else if (kind === 'speed') {
    p.boostT = BOOST.time;                           // a second one starts the clock again
    sfxTone(0.45, 240, 1500, 0.14, 'sawtooth');
  } else if (kind === 'strike') {
    armStrike(p);                                    // the target ring appears mid-map
    if (p.ai) p.ai.strikeT = rand(0.7, 1.6);
    sfxTone(0.12, 660, 990, 0.14, 'square'); setTimeout(() => sfxTone(0.16, 990, 1320, 0.14, 'square'), 110);
  } else {
    p.next = kind;                                   // arms the next shot
    sfxTone(0.2, 420, 940, 0.16, 'square');
  }
  emit(p.x, p.y + 1.4, p.z, { count: 14, color: [def.tint, 0xffffff], size: 0.26, grow: 1.5, life: 0.6, speed: 4.5, up: 2.4 });
  return def;
}

function grabDrop(c, p) {
  const def = applyPickup(p, c.kind);
  p.hp = Math.min(1, p.hp + DROP.heal);
  crates.splice(crates.indexOf(c), 1);
  scene.remove(c.grp); c.grp.traverse(o => { if (o.geometry) o.geometry.dispose(); });
  emit(c.x, c.y + 0.8, c.z, { count: 22, color: [def.tint, 0xffffff, 0x9fe8a0], size: 0.3, grow: 2.2, life: 0.6, speed: 7, up: 3 });
  flash(c.x, c.y + 1.2, c.z, 2.2);
  sfxTone(0.3, 520, 1040, 0.16, 'triangle');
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
    if (dropT <= 0 && crates.length < DROP.max) { dropT = DROP.every; dropN++; spawnDrop(); }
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
        sfxTone(0.2, 180, 90, 0.14, 'square');
      }
    } else {
      c.halo.material.opacity = 0.3 + Math.abs(Math.sin(clock * 3)) * 0.35;
      c.box.position.y = 0.65 + Math.sin(clock * 2.2) * 0.07;
      c.icon.position.y = 2.3 + Math.sin(clock * 3) * 0.18;
      c.grp.rotation.y += dt * 0.35;
    }
    if (phase !== 'play') continue;
    for (const t of tanksInRound) {
      if (!t.alive) continue;
      if (Math.hypot(t.x - c.x, t.z - c.z) < DROP.grab && Math.abs(t.y - c.y) < 3) { grabDrop(c, t); break; }
    }
  }
}

function onScore(p, kind) {
  if (!match.teams) return;
  if (kind === 'kill' && match.mode === 'tdm') score[p.team]++;
}

// ---------------- Teams ----------------
function assignTeams() {
  if (!match.teams) {
    players.forEach((p, i) => { p.team = null; recolor(p, COLORS[p.colorIdx % COLORS.length].hex); });
    return;
  }
  // Keep anyone who picked a side, then balance the rest.
  const fixed = players.filter(p => p.teamWanted != null);
  const rest = players.filter(p => p.teamWanted == null);
  const count = [0, 0];
  for (const p of fixed) { p.team = p.teamWanted; count[p.team]++; }
  for (const p of rest) { const t = count[0] <= count[1] ? 0 : 1; p.team = t; count[t]++; }
  const seen = [0, 0];
  for (const p of players) recolor(p, TEAMS[p.team].pal[seen[p.team]++ % 4]);
}

// ---------------- Session flow ----------------
function canStart() { return players.length >= 2; }

function startSession(cfg) {
  if (!canStart()) return;
  initAudio();
  Object.assign(match, {
    mode: cfg.mode, mapKey: cfg.map, rounds: cfg.rounds || 5, target: cfg.target || 0, time: cfg.time || 0,
    teams: !!MODES[cfg.mode].teams, respawn: !!MODES[cfg.mode].respawn,
  });
  score[0] = score[1] = 0;
  // Remember whether anyone joined by phone: a CPU-only session has nobody to lose.
  match.hadPads = players.filter(p => p.kind === 'pad').length;
  for (const p of players) { p.kills = p.deaths = p.wins = p.shots = p.hits = p.caps = p.streak = p.best = 0; p.waiting = false; p.carrying = null; }
  match.lowClock = false; match.matchPoint = false;
  assignTeams();
  round = 0; match.mixStart = (Math.random() * MAPS.length) | 0;
  $('#lobby').hidden = true; $('#results').hidden = true; $('#hud').hidden = false;
  document.activeElement?.blur();
  nextRound();
}

function roundMapKey() {
  if (match.mapKey !== 'mix') return match.mapKey;
  const pool = mapsFor(match.mode);
  return pool[(match.mixStart + round - 1) % pool.length].key;
}

function nextRound() {
  round++;
  clearTransient();
  for (const p of players) { p.waiting = false; p.carrying = null; p.streak = 0; }
  match.lowClock = false;
  loadMap(roundMapKey());
  buildObjectives();      // the arena may already have been loaded, so the mode's objectives go in now
  tanksInRound = players.slice();
  if (match.teams) {
    const idx = [0, 0];
    tanksInRound.forEach(p => { placeAtSpawn(p, idx[p.team]++, 0); resetTank(p); });
  } else {
    // Spawns are listed in opposite pairs, so whichever pair a duel gets, the two
    // start facing each other across the map.
    const rot = 2 * ((Math.random() * 4) | 0), flip = (Math.random() * 2) | 0;
    tanksInRound.forEach((p, i) => { p.slot = ((i ^ flip) + rot) % MAP.spawns.length; placeAtSpawn(p, p.slot, 0); resetTank(p); });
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
  if (!readyLeft()) startRound();          // nobody to wait for
}

// ---------------- Ready ----------------
// Every person in the round presses START: phones, screens and keyboards. Bots
// are always ready, and a phone that has dropped off is not waited for.
const needsReady = p => (p.kind === 'pad' && p.connected) || p.kind === 'kb';
const readyLeft = () => players.filter(p => needsReady(p) && !p.ready && !p.waiting).length;
// Someone who turns up while the round is still waiting to start is simply in it.
function joinBeforeStart(p) {
  if (match.teams) {
    const a = tanksInRound.filter(q => q.team === 0).length, b = tanksInRound.filter(q => q.team === 1).length;
    p.team = a <= b ? 0 : 1;
    recolor(p, TEAMS[p.team].pal[Math.min(a, b) % 4]);
    placeAtSpawn(p, Math.min(a, b), 0);
  } else {
    let slot = 0;
    while (slot < 7 && tanksInRound.some(q => q.slot === slot)) slot++;
    p.slot = slot;
    placeAtSpawn(p, slot, 0);
  }
  resetTank(p);
  p.ready = false;
  tanksInRound.push(p);
}
// The button on the big screen, for when someone has wandered off.
function forceStart() {
  if (phase !== 'ready') return;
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
  if (d.rounds) banner(`Round ${round}`, `of ${match.rounds} · ${MAP.name}`);
  else banner(d.name, `${MAP.name} · first to ${match.target} ${d.unit}`);
  renderReady();
  renderScorebar();
}

function finishRound() {
  const alive = tanksInRound.filter(t => t.alive);
  if (alive.length === 1) { alive[0].wins++; outroMsg = `${alive[0].name} wins the round`; banner(alive[0].name, 'wins the round', alive[0].color); }
  else { outroMsg = 'Draw'; banner('Draw', 'Nobody survived'); }
  setPhase('outro', 3.2);
  renderScorebar();
}

function finishMatch(reason) {
  const a = Math.floor(score[0]), b = Math.floor(score[1]);
  const win = a === b ? -1 : a > b ? 0 : 1;
  outroMsg = win < 0 ? 'Draw' : `${TEAMS[win].name} wins`;
  if (win < 0) banner('Draw', reason || '');
  else banner(`${TEAMS[win].name} wins`, `${a} - ${b}`, TEAMS[win].hex);
  for (const p of players) if (p.team === win) p.wins++;
  setPhase('outro', 3.6);
  renderScorebar();
}

function endSession() {
  for (const p of players) { p.charging = false; p.aimRing.visible = false; p.aimDot.visible = false; p.loadRing.visible = false; p.guide.count = 0; p.strikeAim = null; if (p.strikeMark) p.strikeMark.visible = false; stopTone(p); }
  setPhase('over');
  bannerOff();
  renderReady();
  $('#hud').hidden = true;
  showResults();
  syncPads(true);
}

function toLobby() {
  $('#results').hidden = true; $('#hud').hidden = true; $('#lobby').hidden = false; bannerOff();
  tanksInRound = [];
  score[0] = score[1] = 0;
  match.teams = false; match.respawn = false; match.mode = 'lastman';
  for (const p of players) { p.team = null; p.carrying = null; recolor(p, COLORS[p.colorIdx % COLORS.length].hex); }
  if (match.mapKey !== 'mix') loadMap(match.mapKey);
  players.forEach((p, i) => { placeAtSpawn(p, i, CFG.maxPlayers); resetTank(p); });
  setPhase('lobby');
  renderReady();
  refreshLobby();
}

function respawnTick(dt) {
  if (!match.respawn || phase !== 'play') return;
  for (const p of tanksInRound) {
    if (p.alive || p.waiting) continue;
    if (p.respawnT > 0) {
      p.respawnT -= dt;
      if (p.respawnT <= 0) {
        const mates = tanksInRound.filter(t => t.team === p.team).indexOf(p);
        placeAtSpawn(p, Math.max(0, mates), tanksInRound.length);
        resetTank(p);
        p.shieldT = CFG.spawnShield;
        emit(p.x, p.y + 1, p.z, { count: 16, color: [0xffffff, 0x8eeaff], size: 0.3, grow: 2, life: 0.5, speed: 6, up: 2 });
        sendTo(p, { t: 'buzz', ms: 60 });
        syncPads(true);
      }
    }
  }
}

function updateFlow(dt) {
  if (phase === 'ready') {
    if (!readyLeft() && (players.some(needsReady) || !match.hadPads)) startRound();
  } else if (phase === 'intro') {
    phaseT -= dt;
    if (phaseT <= 0) { setPhase('play'); bannerOff(); }
  } else if (phase === 'play') {
    clock += match.time ? -dt : dt;
    tension();
    if (modeDef().rounds) {
      const alive = tanksInRound.filter(t => t.alive).length;
      if (alive <= 1 && endDelay < 0) endDelay = 1.3;
      if (endDelay >= 0) { endDelay -= dt; if (endDelay < 0) finishRound(); }
    } else {
      if (Math.floor(score[0]) >= match.target || Math.floor(score[1]) >= match.target) finishMatch();
      else if (match.time && clock <= 0) finishMatch('Time');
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
    const humans = players.filter(p => (p.kind === 'pad' && p.connected) || p.kind === 'kb').length;
    if (humans === 0) {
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
  const t = Math.floor(score[0]) >= edge ? 0 : Math.floor(score[1]) >= edge ? 1 : -1;
  if (t < 0) return;
  match.matchPoint = true;
  const d = modeDef();
  banner('Match point', `${TEAMS[t].name} needs ${Math.max(1, match.target - Math.floor(score[t]))} more ${d.unit}`, TEAMS[t].hex, 2);
  sfxTone(0.7, 420, 680, 0.14, 'triangle');
  for (const p of players) if (p.kind === 'pad' && p.connected) sendTo(p, { t: 'buzz', ms: p.team === t ? [40, 30, 40] : 200 });
}

// Called whenever a seat disappears, so an empty lobby does not sit in a dead match.
function checkAbandoned() {
  if (phase === 'lobby' || !match.hadPads) return;
  const humans = players.filter(p => (p.kind === 'pad' && p.connected) || p.kind === 'kb').length;
  if (humans === 0) abandonT = 0.1;
}
