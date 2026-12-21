'use strict';
// Shared helpers, tuning tables and content definitions.
// Loaded first: every other file reads from here.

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
function mmss(s) { s = Math.max(0, Math.ceil(s)); return `${(s / 60) | 0}:${String(s % 60).padStart(2, '0')}`; }

// Map decoration is placed with this seeded generator, so a guest screen that
// rebuilds the same map ends up with the same scenery as the host.
let _seed = 1;
function srand(s) { _seed = (s >>> 0) || 1; }
function mrand(a = 0, b = 1) { _seed = (_seed * 1664525 + 1013904223) >>> 0; return a + (_seed / 4294967296) * (b - a); }
function keySeed(k) { let h = 2166136261; for (let i = 0; i < k.length; i++) { h ^= k.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }

// ---------------- Tuning ----------------
const CFG = {
  arena: 30,                 // default half-size; each map can override
  tankR: 1.35, maxSpeed: 9, turnRate: 3.4, accelK: 7,
  g: 22, muzzleY: 1.32, muzzleFwd: 2.0,
  maxClimb: 0.95,            // tan of the steepest slope a tank can drive up (~44 deg)
  climbDrag: 0.75,           // how much an uphill slope slows you down
  respawn: 3.2, spawnShield: 2.2,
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
const TEAMS = [
  { name: 'Crimson', hex: '#e0483a', dim: '#7d2a22', pal: ['#e0483a', '#f0783c', '#f0b429', '#e2576f'] },
  { name: 'Azure', hex: '#2f7de1', dim: '#1d4a85', pal: ['#2f7de1', '#19b9cc', '#36b37e', '#9b5de5'] },
];

// CPU tanks are named rather than coloured, because team modes repaint them.
const BOT_NAMES = ['Rusty', 'Bolt', 'Mako', 'Pike', 'Vega', 'Crank', 'Nomad', 'Tusk', 'Ember', 'Flint', 'Scrap', 'Dozer'];

const KB_SCHEMES = [
  { label: 'WASD + mouse', up: 'KeyW', down: 'KeyS', left: 'KeyA', right: 'KeyD', fire: ['Space'], lock: 'ShiftLeft', ab: { h: 'KeyQ', s: 'KeyE', o: 'KeyR' }, mouse: true },
  { label: 'Arrows + Enter', up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight', fire: ['Enter', 'NumpadEnter'], lock: 'ShiftRight', ab: { h: 'Comma', s: 'Period', o: 'Slash' }, mouse: false },
];

// ---------------- Guns ----------------
// flat    : direct fire (press to shoot, hold to keep shooting) vs lobbed (hold to charge)
// charge  : seconds to a full charge; 0 means no charge stage at all
// v       : muzzle speed, or [min,max] across the charge
// grav    : gravity multiplier, so flat guns drop less
// dmg     : damage at the centre of the blast; crit multiplies a direct hit
// turret  : turret slew rate in rad/s
const WEAPONS = {
  cannon: {
    key: 'cannon', name: 'Cannon', badge: 'CANNON', tint: '#ffd34d',
    blurb: 'Flat, fast shell. The all-rounder.', hint: 'Tap to fire. Hold to keep firing.',
    flat: true, charge: 0, v: 46, pitch: 0.055, grav: 0.5, pellets: 1, spread: 0,
    dmg: 0.26, crit: 1.3, splash: 2.6, knock: 9, reload: 0.9, turret: 3.1, shellR: 1, trail: 0.02, life: 3,
  },
  shotgun: {
    key: 'shotgun', name: 'Shotgun', badge: 'SHOTGUN', tint: '#ff8a5c',
    blurb: 'Seven pellets. Brutal up close, thin at range.', hint: 'Get close. Tap to fire.',
    flat: true, charge: 0, v: 33, pitch: 0.075, grav: 0.85, pellets: 7, spread: 0.12,
    dmg: 0.085, crit: 1.6, splash: 1.4, knock: 4, reload: 1.1, turret: 3.9, shellR: 0.72, trail: 0.05, life: 2,
    falloff: [11, 26, 0.3],  // full damage to 11 m, down to 30% at 26 m
  },
  sniper: {
    key: 'sniper', name: 'Sniper', badge: 'SNIPER', tint: '#8eeaff',
    blurb: 'Steady up, then one heavy hit from far away.', hint: 'Hold to steady, release to fire.',
    flat: true, charge: 0.7, needFull: true, v: 92, pitch: 0.014, grav: 0.22, pellets: 1, spread: 0,
    dmg: 0.3, crit: 1.85, splash: 1.7, knock: 12, reload: 2, turret: 1.9, steady: 0.4, shellR: 0.85, trail: 0.012, life: 4,
  },
  artillery: {
    key: 'artillery', name: 'Artillery', badge: 'ARTILLERY', tint: '#c6a2ff',
    blurb: 'Lobs over walls. Hold to throw it further.', hint: 'Hold to charge, release to fire.',
    flat: false, charge: 1.15, v: [11, 31], pitch: 0.62, grav: 1, pellets: 1, spread: 0,
    dmg: 0.26, crit: 1.25, splash: 5.2, knock: 15, reload: 1.25, turret: 2.6, shellR: 1.15, trail: 0.025, life: 8,
  },
};
const WEAPON_KEYS = Object.keys(WEAPONS);
const weaponOf = p => WEAPONS[p && p.weapon] || WEAPONS.cannon;
function muzzleSpeed(w, charge) { return Array.isArray(w.v) ? lerp(w.v[0], w.v[1], charge) : w.v; }

// ---------------- Power-ups ----------------
const AB = { h: { total: 15 }, s: { total: 30 }, o: { total: 20 } };
const HEAL_AMOUNT = 0.5, SHIELD_TIME = 4, RAPID_TIME = 6;
const OFFENSIVE = {
  triple: { name: 'Triple Shot', badge: 'x3' },
  big: { name: 'Heavy Shell', badge: 'HEAVY' },
  rapid: { name: 'Rapid Fire', badge: 'RAPID' },
};

// ---------------- Game modes ----------------
// teams   : two sides instead of a free-for-all
// respawn : destroyed tanks come back instead of sitting out the round
// needs   : map features a mode cannot run without
const MODES = {
  lastman: {
    key: 'lastman', name: 'Last Tank Standing', short: 'Last Standing',
    blurb: 'Free-for-all rounds. One life each, last tank alive wins the round.',
    teams: false, respawn: false, rounds: true, unit: 'rounds',
    lengths: [['3 rounds', 3], ['5 rounds', 5], ['7 rounds', 7], ['10 rounds', 10]],
  },
  tdm: {
    key: 'tdm', name: 'Team Deathmatch', short: 'Team DM',
    blurb: 'Two teams, endless respawns. First team to the kill target takes it.',
    teams: true, respawn: true, unit: 'kills', needs: 'bases',
    lengths: [['Short · 15', 15, 300], ['Normal · 25', 25, 480], ['Long · 40', 40, 720]],
  },
  dom: {
    key: 'dom', name: 'Domination', short: 'Domination',
    blurb: 'Three points spread around the map. The one near your base falls fast, theirs takes real work - and pays double.',
    teams: true, respawn: true, unit: 'points', needs: 'zones',
    lengths: [['Short · 150', 150, 360], ['Normal · 250', 250, 540], ['Long · 400', 400, 780]],
  },
  ctf: {
    key: 'ctf', name: 'Capture the Flag', short: 'Capture Flag',
    blurb: 'Drive their flag back to your stand. Yours has to be home for it to count.',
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
const ZONE_SCORE_RATE = 1.5;              // base points a second for one zone

// ---------------- Supply drops ----------------
const DROP = { first: 20, every: 26, fall: 9, high: 30, grab: 3.2, heal: 0.3 };
