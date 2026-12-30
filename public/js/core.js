'use strict';
// Shared helpers, tuning tables and content definitions.
// Loaded first: every other file reads from here.

// Which version of the game this is. A phone and a big screen on different
// versions cannot be trusted to understand each other, so whichever is behind is
// turned away and told to reopen. Bump it, here and in PAGE_BUILD in pad.html,
// with every release that touches the phone page or the messages.
const BUILD = 12;

const $ = s => document.querySelector(s);
const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const wrap = a => { a = (a + Math.PI) % TAU; if (a < 0) a += TAU; return a - Math.PI; };
const rand = (a, b) => a + Math.random() * (b - a);
const smooth = t => t * t * (3 - 2 * t);
const c01 = t => clamp(t, 0, 1);
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
function hash3(x, y, z) { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); }
function noise2(x, z) { return Math.sin(x * 0.21) * Math.cos(z * 0.17) * 0.5 + Math.sin(x * 0.07 + z * 0.11) * 0.5; }
// What WebRTC is allowed to try when it looks for a path between two devices.
// PeerJS's own default is one STUN server and two relays on UDP 3478, which is
// fine on a home Wi-Fi and hopeless on mobile data: carrier NAT needs a relay,
// and plenty of carriers block that port. Same relays, but reachable over TCP
// and TLS 443 as well, which almost nothing blocks.
// Which ICE settings this browser will actually take. Safari is stricter about
// server URLs than Chrome is, and a config it rejects throws inside
// RTCPeerConnection - which takes the whole connection down rather than just
// costing us a relay. So offer the good one, fall back until one is accepted,
// and remember what worked.
const TURN_AUTH = { username: 'peerjs', credential: 'peerjsp' };
const RTC_TRIES = [
  { iceServers: [
      { urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] },
      { urls: ['turn:eu-0.turn.peerjs.com:3478', 'turn:us-0.turn.peerjs.com:3478',
               'turn:eu-0.turn.peerjs.com:3478?transport=tcp', 'turn:us-0.turn.peerjs.com:3478?transport=tcp',
               'turns:eu-0.turn.peerjs.com:5349', 'turns:us-0.turn.peerjs.com:5349'], ...TURN_AUTH },
    ] },
  { iceServers: [
      { urls: 'stun:stun.l.google.com:19302' },
      { urls: 'turn:eu-0.turn.peerjs.com:3478?transport=tcp', ...TURN_AUTH },
      { urls: 'turn:us-0.turn.peerjs.com:3478?transport=tcp', ...TURN_AUTH },
    ] },
  { iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] },
  {},
];
let _rtcPick = null;
function rtcConfig() {
  if (_rtcPick) return _rtcPick.cfg;
  if (!window.RTCPeerConnection) { _rtcPick = { cfg: {}, n: -1 }; return _rtcPick.cfg; }
  for (let i = 0; i < RTC_TRIES.length; i++) {
    try { const pc = new RTCPeerConnection(RTC_TRIES[i]); pc.close(); _rtcPick = { cfg: RTC_TRIES[i], n: i }; return _rtcPick.cfg; }
    catch (e) {}
  }
  _rtcPick = { cfg: {}, n: -2 };
  return _rtcPick.cfg;
}
function rtcPickName() { rtcConfig(); return _rtcPick.n; }

// What this phone's network actually allows, asked directly rather than
// guessed. No `srflx` candidate means the STUN servers cannot be reached; no
// `relay` means the TURN relays cannot. A link that never opens is one or the
// other, and they do not have the same answer.
function iceProbe(ms) {
  return new Promise(resolve => {
    if (!window.RTCPeerConnection) return resolve('no webrtc in this browser');
    let pc;
    try { pc = new RTCPeerConnection(rtcConfig()); }
    catch (e) { return resolve('config rejected: ' + (e && e.message)); }
    const kinds = [];
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      try { pc.close(); } catch (e) {}
      resolve(kinds.length ? kinds.join(' + ') : 'no candidates at all');
    };
    try {
      pc.createDataChannel('probe');
      pc.onicecandidate = e => {
        if (!e.candidate || !e.candidate.candidate) return finish();
        const m = /typ (\w+)/.exec(e.candidate.candidate);
        if (m && kinds.indexOf(m[1]) < 0) kinds.push(m[1]);
      };
      pc.createOffer().then(o => pc.setLocalDescription(o)).catch(e => { kinds.push('offer failed: ' + (e && e.message)); finish(); });
    } catch (e) { kinds.push('probe failed: ' + (e && e.message)); return finish(); }
    setTimeout(finish, ms || 7000);
  });
}

// A data channel hands back a string in one browser and an ArrayBuffer or a
// Blob in another. Everything on the wire here is text, so normalise it before
// anyone tries to read a character out of it.
function textOf(d, then) {
  if (typeof d === 'string') { then(d); return; }
  if (d && typeof d.arrayBuffer === 'function') {           // Blob
    d.arrayBuffer().then(ab => then(new TextDecoder().decode(ab))).catch(() => {});
    return;
  }
  try { then(new TextDecoder().decode(d)); } catch (e) { then(String(d)); }
}
function mmss(s) { s = Math.max(0, Math.ceil(s)); return `${(s / 60) | 0}:${String(s % 60).padStart(2, '0')}`; }

// Map decoration is placed with this seeded generator, so a guest screen that
// rebuilds the same map ends up with the same scenery as the host.
let _seed = 1;
function srand(s) { _seed = (s >>> 0) || 1; }
function mrand(a = 0, b = 1) { _seed = (_seed * 1664525 + 1013904223) >>> 0; return a + (_seed / 4294967296) * (b - a); }
function keySeed(k) { let h = 2166136261; for (let i = 0; i < k.length; i++) { h ^= k.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }

// ---------------- Tuning ----------------
const CFG = {
  arena: 70, deep: 50,       // half the width and half the depth of every arena
  tankR: 1.35, maxSpeed: 6.3, turnRate: 3.4, accelK: 7,
  g: 22, muzzleY: 1.32, muzzleFwd: 2.0,
  maxClimb: 0.95,            // tan of the steepest ground a tank can drive up (~44 deg). Ramps are ~0.4; rock faces are 6+
  climbDrag: 0.75,           // how much an uphill slope slows you down
  wallR: 1.15,               // how close the middle of a tank can get to a rock face or the water
  stepUp: 0.55,              // a lip taller than this is a wall: the only way up is a ramp
  kerb: 0.3,                 // a tank bumps straight over anything lower than this
  floor: -0.05,              // ground below this is water or a ravine: never driveable
  scopeUp: 26 * Math.PI / 180, scopeDown: 32 * Math.PI / 180,   // how far a barrel tilts while somebody is aiming down it
  steady: 0.055,             // from beside the barrel: it comes to rest on an enemy this close to the crosshair, in radians
  elevMax: 15 * Math.PI / 180,  // and without it: on the assist lock, or by hand from a keyboard
  respawn: 3, spawnShield: 2.2, // seconds until a destroyed tank goes back in by itself
  firstSpawn: 12,               // the same for somebody who has only just joined
  maxPlayers: 8,
  flagDrag: 0.85, aimAssist: 0.08,           // radians of magnetism toward a target under the reticle
  lockCone: 0.6,             // half-angle the assist lock searches in
};

// FFA colours, then one palette per team so friend and foe read at a glance.
const COLORS = [
  { name: 'Red', hex: '#e0483a' }, { name: 'Blue', hex: '#2f7de1' },
  { name: 'Yellow', hex: '#f0b429' }, { name: 'Green', hex: '#36b37e' },
  { name: 'Purple', hex: '#9b5de5' }, { name: 'Cyan', hex: '#19b9cc' },
  { name: 'Orange', hex: '#f0783c' }, { name: 'Pink', hex: '#e2576f' },
];
// Every palette stays inside its own hue: with four sides on the field, a yellow
// tank on the red team is a tank everybody shoots at.
const TEAMS = [
  { name: 'Crimson', hex: '#e8452f', pal: ['#e8452f', '#ff8a78', '#b52a1c', '#f0607c'] },
  { name: 'Azure', hex: '#2f7de1', pal: ['#2f7de1', '#7ab8ff', '#2450ad', '#35a7dc'] },
  { name: 'Jade', hex: '#27b36b', pal: ['#27b36b', '#7fe0a4', '#157a48', '#5cc9b0'] },
  { name: 'Amber', hex: '#f2b01e', pal: ['#f2b01e', '#ffdc73', '#c07f0a', '#e6c45a'] },
];
const MAX_TEAMS = TEAMS.length;

// CPU tanks are named rather than coloured, because team modes repaint them.
const BOT_NAMES = ['Rusty', 'Bolt', 'Mako', 'Pike', 'Vega', 'Crank', 'Nomad', 'Tusk', 'Ember', 'Flint', 'Scrap', 'Dozer'];

// `guns`: the numbers that pick a gun when two people share the keyboard.
const KB_SCHEMES = [
  { label: 'WASD + mouse', up: 'KeyW', down: 'KeyS', left: 'KeyA', right: 'KeyD', fire: ['Space'], lock: 'ShiftLeft', ab: { h: 'KeyQ' }, call: 'KeyE', mouse: true, raise: 'KeyR', lower: 'KeyF', guns: ['Digit1', 'Digit2', 'Digit3', 'Digit4'] },
  { label: 'Arrows + Enter', up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight', fire: ['Enter', 'NumpadEnter'], lock: 'ShiftRight', ab: { h: 'Slash' }, call: 'KeyL', mouse: false, raise: 'Quote', lower: 'Semicolon', guns: ['Digit7', 'Digit8', 'Digit9', 'Digit0'] },
];
// What is printed on a key. Keys are known by where they are, so that they are in reach on
// every keyboard; where the browser can tell, the name is the one on the keyboard at hand.
const KeyName = (() => {
  let printed = null, asked = false;
  const NAMES = { ShiftLeft: 'Shift', ShiftRight: 'Shift', ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', Slash: '/', Quote: "'", Semicolon: ';', Comma: ',', Period: '.' };
  function of(code) {
    if (!asked) {
      asked = true;
      try { if (navigator.keyboard && navigator.keyboard.getLayoutMap) navigator.keyboard.getLayoutMap().then(m => { printed = m; }, () => {}); } catch (e) {}
    }
    if (/\d$/.test(code)) return code.slice(-1);
    const own = printed && printed.get(code);
    return own ? own.toUpperCase() : NAMES[code] || code.replace(/^Key/, '');
  }
  return { of, cap: code => `<kbd>${esc(of(code))}</kbd>`, map: () => printed };       // `map` is another one once the browser has told
})();

// ---------------- Guns ----------------
// flat    : direct fire (press to shoot, hold to keep shooting) vs lobbed (hold to charge)
// charge  : seconds to a full charge; 0 means no charge stage at all
// v       : muzzle speed, or [min,max] across the charge
// grav    : gravity multiplier, so flat guns drop less
// dmg     : what a direct hit takes off, out of 1
// turret  : turret slew rate in rad/s
// rim     : how much of a direct hit is still left at the very edge of the blast (a fifth, unless it says so)
// pace    : how fast the tank that carries it is, against the others
// sight   : it can be aimed from close up: 'glass' is the sniper's scope, 'shoulder' is from beside the barrel
// aimed   : and what is different about the gun for as long as it is
//
// Reach is paid for in time. The closer a gun has to get, the faster it kills once it is
// there: from its first clean hit to the one that finishes the job the shotgun takes half
// a second, artillery a second and a half, the cannon a little longer, and the sniper,
// which can do it from anywhere, two and a half. Nobody is hurt by a shell of their own.
const WEAPONS = {
  // The three direct guns are stabilised: the shell leaves the barrel dead level
  // whatever the ground is doing, and the solid line on screen is exactly where
  // it goes. `dmg` is what a direct hit takes off and `v` x `life` is its reach.
  // The cannon and the shotgun are not weightless: they run dead flat for the
  // first `hang` of that flight and then sink `drop` metres, which is tuned to
  // put them on the dirt exactly as their range runs out. Only the sniper flies
  // truly flat, and it has no life limit - its round runs until it hits
  // something.
  cannon: {
    key: 'cannon', name: 'Cannon', badge: 'CANNON', tint: '#ffd34d',
    blurb: '25% a hit, hardly any reload. Aim along the barrel and it reaches 31 m.', hint: 'Line it up, then push out. Or tap Aim.',
    flat: true, charge: 0, v: 70, pitch: 0, grav: 0, tilt: 0, pellets: 1, spread: 0,
    dmg: 0.25, splash: 3.4, knock: 9, reload: 0.55, turret: 1.9, shellR: 1, trail: 0.014,
    life: 0.32, burst: true, hang: 0.25, drop: 1.45,
    sight: 'shoulder', aimed: { life: 0.42, pace: 0.8 },
  },
  shotgun: {
    key: 'shotgun', name: 'Shotgun', badge: 'SHOTGUN', tint: '#ff8a5c',
    blurb: '80% point blank and loaded again at once, on a faster tank. Nothing past 12 m.', hint: 'Get right on top of them.',
    flat: true, charge: 0, v: 52, pitch: 0, grav: 0, tilt: 0, pellets: 7, spread: 0.1,
    dmg: 0.8 / 7, splash: 2.8, knock: 2.4, reload: 0.45, turret: 2.6, pace: 1.15, shellR: 0.72, trail: 0.03,
    life: 0.237, burst: true, hang: 0.25, drop: 1.45,
    falloff: [2, 10, 0.25],   // measured from the muzzle: full bite to ~4 m, a quarter by 12 m
  },
  sniper: {
    key: 'sniper', name: 'Sniper', badge: 'SNIPER', tint: '#8eeaff',
    blurb: '60% a hit from any range, slow to reload. Has a scope.', hint: 'Tap Scope and look down the barrel.',
    flat: true, elev: true, charge: 0, v: 170, pitch: 0, grav: 0, tilt: 0, pellets: 1, spread: 0,
    dmg: 0.6, splash: 1.6, knock: 12, reload: 2.4, turret: 1.15, shellR: 0.85, trail: 0.008,
    life: 99,
    sight: 'glass', aimed: { pace: 0.6 },
  },
  artillery: {
    key: 'artillery', name: 'Artillery', badge: 'ARTILLERY', tint: '#c6a2ff',
    blurb: '50% a hit, over walls. Drag the circle where you want it.', hint: 'Drag to place, let go to fire.',
    flat: false, charge: 1.15, v: [12, 55.5], pitch: 0.62, grav: 3.2, tilt: 0.6, pellets: 1, spread: 0,
    dmg: 0.5, splash: 6, rim: 0.3, knock: 15, reload: 1.5, turret: 1.7, shellR: 1.15, trail: 0.016,
    life: 8,
  },
};
const WEAPON_KEYS = Object.keys(WEAPONS);
for (const w of Object.values(WEAPONS)) if (w.aimed) w.aimed = { ...w, ...w.aimed };
// Somebody's gun as it is this moment.
function weaponOf(p) { const w = WEAPONS[p && p.weapon] || WEAPONS.cannon; return p && p.scope && w.aimed || w; }
// A shell with `hang` runs dead level while it is carrying speed, then starts
// to sink: no weight at all for the first `hang` of its life, full weight after.
// The path has no kink at the handover - the shell is still falling at nothing
// when weight arrives, so a straight line eases into a fall. The pull is picked
// so it has sunk exactly `drop` metres as its range runs out, which is what
// puts it on the ground there and nowhere earlier.
function dropGrav(w) {
  const r = w.life * (1 - w.hang);
  return 2 * w.drop / (r * r);
}
function gravScale(w, age) {
  if (!w.hang) return 1;
  return age > w.hang * w.life ? 1 : 0;
}
function shellGrav(w) { return w.drop ? dropGrav(w) : CFG.g * w.grav; }
// How far below the barrel's own line a straight gun's shell is after so many metres.
function sinkAt(w, d) { const t = d / muzzleSpeed(w, 1) - w.hang * w.life; return w.drop && t > 0 ? dropGrav(w) * t * t / 2 : 0; }

function muzzleSpeed(w, charge) { return Array.isArray(w.v) ? lerp(w.v[0], w.v[1], charge) : w.v; }

// ---------------- Power-ups ----------------
// Everything falls out of the sky in a supply crate, so nobody has to choose a
// loadout - you just pick a gun and grab whatever lands. Repair has a button of
// its own, and so does the one pickup you aim yourself: the air strike.
const AB = { h: { total: 15 } };
const HEAL_AMOUNT = 0.5, SHIELD_BREAK = 0.3;
const BOOST = { time: 5, mul: 2 };            // the speed boost: seconds, and how much faster
// Quick shots: so many in a row that need no reload, and it takes a press for each. A
// stick that is pushed out to fire cannot be pressed, and nor can a CPU tank's trigger,
// so held down it goes on by itself after this many seconds.
const RAPID = { shots: 3, held: 0.35 };
// What a crate can hold. `does` is written on the crate, on the phone and on the
// screen the moment it is grabbed - nobody should have to learn a colour code.
const PICKUPS = [
  { key: 'shield', name: 'Shield', does: 'Blocks the next hit', tint: 0x5fd3f3, css: '#5fd3f3' },
  { key: 'kill', name: 'Kill Shot', does: 'Direct hit kills. Shields stop it', tint: 0xff3f34, css: '#ff5a4d' },
  { key: 'hole', name: 'Black Hole', does: 'Next shot tears open a black hole', tint: 0xffa531, css: '#ffb04a' },
  { key: 'rapid', name: 'Rapid Shot', does: 'Next 3 shots need no reload', tint: 0xff5fae, css: '#ff86c4' },
  { key: 'strike', name: 'Air Strike', does: 'Press CALL to open the target map', tint: 0xc77dff, css: '#c77dff' },
  { key: 'speed', name: 'Speed Boost', does: 'Twice as fast for 5 seconds', tint: 0xc6f53d, css: '#c6f53d' },
];
const PICKUP_KEYS = PICKUPS.map(p => p.key), pickupOf = key => PICKUPS.find(p => p.key === key) || PICKUPS[0];
// The two that arm the next shot. That shot is a single special shell from any gun,
// along the line the gun draws, and everybody can see who has one loaded.
const SPECIAL = ['kill', 'hole'];
// What comes down is drawn from a bag with these in it, and the bag is filled
// again when it is empty: a Kill Shot now and then, and never a run of them.
const DROP_BAG = ['shield', 'shield', 'speed', 'speed', 'strike', 'strike', 'rapid', 'rapid', 'hole', 'hole', 'kill'];
// The air strike: a circle on the map, and a heavy shell from each of two jets.
// What it takes off depends only on how much of the hull is inside the circle
// when they land, never on where in it they came down: all of it is a clean hit,
// half of it or more is splash, and less than half is a clip. Out of the whole
// health, for the two shells together.
const STRIKE_RADIUS = 6;
const STRIKE_HARM = { clean: 0.5, splash: 0.25, clip: 0.15 };
const STRIKE_KNOCK = { speed: 14, reach: 5 };  // and how hard, and how far out, each shell shoves

// ---------------- Game modes ----------------
// teams   : two, three or four sides instead of a free-for-all
// respawn : destroyed tanks come back instead of sitting out the round
// needs   : what it is played round: bases, capture points or flags
const MODES = {
  lastman: {
    key: 'lastman', name: 'Last Tank Standing', short: 'Last Standing',
    blurb: 'Free-for-all rounds. One life each, last tank alive wins the round.',
    teams: false, respawn: false, rounds: true, unit: 'rounds',
    lengths: [['3 rounds', 3], ['5 rounds', 5], ['7 rounds', 7], ['10 rounds', 10]],
  },
  tdm: {
    key: 'tdm', name: 'Team Deathmatch', short: 'Team DM',
    blurb: 'Endless respawns. First team to the kill target takes it.',
    teams: true, respawn: true, unit: 'kills', needs: 'bases',
    lengths: [['Short · 15', 15, 300], ['Normal · 25', 25, 480], ['Long · 40', 40, 720]],
  },
  dom: {
    key: 'dom', name: 'Domination', short: 'Domination',
    blurb: 'Capture points spread around the map. The one near your base falls fast, theirs takes real work - and pays double.',
    teams: true, respawn: true, unit: 'points', needs: 'zones',
    lengths: [['Short · 150', 150, 360], ['Normal · 250', 250, 540], ['Long · 400', 400, 780]],
  },
  ctf: {
    key: 'ctf', name: 'Capture the Flag', short: 'Capture Flag',
    blurb: 'Drive an enemy flag back to your stand. Yours has to be home for it to count.',
    teams: true, respawn: true, unit: 'captures', needs: 'flags',
    lengths: [['Short · 3', 3, 420], ['Normal · 5', 5, 600], ['Long · 7', 7, 900]],
  },
};
const MODE_KEYS = Object.keys(MODES);

// ---------------- Domination: distance decides difficulty ----------------
// Each zone is ranked by how far it sits from your own base, so the nearest one
// is a quick grab, the middle one is a fight, and the one in their back yard is
// slow to take - and worth twice as much once you are sitting on it.
const ZONE_EFFORT = [1, 1.9, 3];          // how much longer the capture bar takes
const ZONE_WORTH = [1, 1.5, 2];           // points per second multiplier while held
const ZONE_TIER = ['near', 'middle', 'deep'];
const ZONE_SCORE_RATE = 1.5;              // base points a second for one zone out of three

// ---------------- Supply drops ----------------
// `count` crates come down together, never more than `max` on the field at once.
// One that nobody has fetched `life` seconds after it landed moves on: it turns
// see-through for the last `fade` of them, and then comes down somewhere else.
const DROP = { first: 4.65, every: 6.65, count: 2, max: 6, fall: 9, high: 30, grab: 3.2, heal: 0.15, life: 30, fade: 3 };
// How solid a crate looks with this many seconds left (0: no hurry yet).
function crateAlpha(left) {
  if (!left || left >= DROP.fade) return 1;
  const t = DROP.fade - left;
  return lerp(1, 0.4 + 0.12 * Math.sin(t * 9), c01(t / 0.3)) * c01(left / 0.3);
}
