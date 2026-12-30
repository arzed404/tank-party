'use strict';
// One step of the match, for whichever page is running it: the big screen, or a
// phone that hosts a game of its own. And how a seat is driven when the person
// in it is somewhere else: on a controller, on another screen, or on a phone
// playing on its own picture.

// How this page's own players are steered: kind of player -> (p, dt) => controls.
const localSeats = {};

// "Go that way": off at once, whichever way the tank happens to be facing. Nobody waits
// for the hull. It comes round on the move, twice as fast as it turns by itself and by
// the shorter way about, so a tank may well be going backwards.
function steer(p, want, mag) {
  let diff = wrap(want - p.h);
  p.rev = Math.abs(diff) > (p.rev ? 1.35 : 1.8);
  if (p.rev) diff = wrap(diff + Math.PI);
  return { move: mag, way: want, turn: clamp(diff * 6, -2, 2) };
}
// Artillery off a stick: the direction is the bearing, and how far out is how far.
function stickLob(ax, ay) { return { ang: Math.atan2(ax, -ay), frac: c01((Math.hypot(ax, ay) - 0.2) / 0.8) }; }

// Everybody's {move, way, turn, aim, fire, lock, use}. Without a `way` they go where the hull points.
function controlFor(p, dt) {
  if (p.kind === 'cpu') return (rule().ai && phase === 'play' && rule().ai(p, dt, liveTanks())) || aiControl(p, dt);
  return localSeats[p.kind] ? localSeats[p.kind](p, dt) : seatControl(p);
}

// Tapped a moment before the shell is in: that press waits for it. On a phone the
// button says "loaded" and the thumb is already on its way down.
const allButLoaded = p => p.cool > 0 && p.cool < 0.25;

// A seat somewhere else. A press that arrived and let go since the last frame
// still counts, once - or, of quick shots, as often as it was pressed.
function seatControl(p) {
  const q = p.input, w = weaponOf(p);
  const tap = q.tap > 0, lock = q.lock || q.lockTap, shot = q.shot;
  if (q.yaw == null || !allButLoaded(p)) q.tap = p.rapid > 1 && q.tap > 1 ? q.tap - 1 : 0;
  q.lockTap = false; q.shot = null;
  const mag = Math.min(1, Math.hypot(q.x, q.y));
  const go = mag < 0.1 ? { move: 0, turn: 0 } : steer(p, Math.atan2(q.x, -q.y), mag);
  // Down the scope the gun is on the crosshair, and nowhere else.
  if (p.scope) return { ...go, aim: null, fire: q.f || tap, press: tap, lock: false };
  // Only a flat gun fires off a latched tap: a charged one is meant to be held,
  // so a stray tap there would launch a dud shell nobody asked for.
  const fire = q.f || (tap && !w.charge);
  let gun;
  if (q.yaw != null) {
    // Playing on their own picture: they say which way they are looking, and how
    // far out the artillery ring is.
    gun = w.charge ? { fire: false, aim: q.yaw, lob: q.f && q.reach ? { ang: q.yaw, dist: q.reach } : null, shot: shot && shot.dist ? shot : null }
      : { fire, aim: q.yaw };
  } else {
    // The aim dial sends how far it is pushed as well as which way, and that
    // distance is the turret's speed: barely out is a fine adjustment.
    const push = Math.min(1, Math.hypot(q.ax, q.ay));
    gun = w.charge ? { fire: false, aim: null, lob: q.f && push > 0.1 ? stickLob(q.ax, q.ay) : null, shot: shot && stickLob(shot.ax, shot.ay) }
      : { fire, aim: push > 0.12 ? Math.atan2(q.ax, -q.ay) : null };
    gun.rate = 0.26 + 0.74 * push;
  }
  return { ...go, ...gun, press: tap, lock, elev: q.elev };
}

// The match moves on by `dt`. `dress(p)` draws whatever this page shows of a
// tank's aim.
function stepMatch(dt, now, dress) {
  syncT -= dt;
  const active = phase === 'lobby' ? players : tanksInRound;
  const enabled = phase === 'play' || phase === 'lobby';
  for (const p of active) updateTank(p, dt, controlFor(p, dt), enabled);
  collide();
  updateShells(dt);
  updateStrikes(dt);
  updateHoles(dt);
  respawnTick(dt);
  updateObjectives(dt);
  if (rule().step && (phase === 'play' || phase === 'outro')) rule().step(dt);
  sendShoves();
  updateDrops(dt);
  for (const p of active) {
    poseTank(p);
    p.bubble.visible = p.alive && (p.shieldHold || (p.shieldT > 0 && (p.shieldT > 1 || Math.floor(p.shieldT * 10) % 2 === 0)));
    if (p.bubble.visible) p.bubble.scale.setScalar(1 + Math.sin(now / 90) * 0.03);
    p.teamRing.visible = match.teams && p.alive;
    if (match.teams && p.team != null) p.teamRing.material.color.set(TEAMS[p.team].hex);
    dress(p);
  }
  if (rule().draw) rule().draw(dt);
  for (const p of players) if (!active.includes(p)) { p.group.visible = false; p.aimRing.visible = false; p.aimDot.visible = false; p.loadRing.visible = false; p.guide.count = 0; }

  // Seats that went away. Closing the tab frees the slot within a couple of
  // seconds; a socket that simply died gets a few more in case the phone is
  // switching cell; a silent phone that never said anything gets the longest.
  for (const p of players.slice()) {
    if (p.kind !== 'pad' || p.connected) continue;
    if (p.freeAt && now > p.freeAt) { removePlayer(p); netWorld(); }
    else if (!p.freeAt && p.goneAt && now - p.goneAt > 20000) { removePlayer(p); netWorld(); }
  }
  updateFlow(dt);
}
// And everybody who is not looking at this page hears about it.
function sendMatch(dt) {
  syncPads(false);
  syncAim(dt);
  syncMaps(dt);
  netFrame(dt);
}
