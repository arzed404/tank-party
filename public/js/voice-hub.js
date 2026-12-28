'use strict';
// Voice chat, on the page that runs the game: who hears whom. What somebody says comes in
// as packets of 60 ms and goes out again to everybody who should hear it, just as it is.
// Nothing is unpacked here and nothing is kept.
//
// Everybody looking at one screen is in the same room, and hears the others in it without
// any help. So their voices are not played back to them, and when several of their phones
// hear somebody talk, only the one that hears them best is passed on. A screen with voice
// chat on plays the others to its whole room. The phones there are sent those voices as
// well, but only so that they can tell them from their owner's.

const VoiceHub = (() => {
  const HERE = '';                        // this page itself
  const TURN = 260, LOST = 700;           // ms: how long a phone stays the one for its room; and no packet for this long is a goodbye
  const LOUDER = 5;                       // dB: how much better another one has to hear to take over from it
  const MOST = 25, LONGEST = 600;         // packets a second, and characters in one: more than anybody's voice needs
  const voices = new Map();               // client id -> { id, n, mode, to, far, on, at, level, left, q }
  const turns = new Map();                // room -> the voice it is heard by just now
  const told = new Map();                 // client id -> the list as they last heard it
  let due = 0, clock = 0;

  // Everybody goes by a number. It stays theirs when they come back, or when this page does.
  const numbers = new Map();
  function numberOf(id) {
    if (!numbers.has(id)) {
      let n = 2166136261;
      for (const c of `${roomCodeNow}/${id}`) n = Math.imul(n ^ c.charCodeAt(0), 16777619) >>> 0;
      for (n %= 1e6; [...numbers.values()].includes(n);) n++;
      numbers.set(id, n);
    }
    return numbers.get(id);
  }

  // ---------------- Where they are ----------------
  // A room goes by the screen in it. A phone that plays on its own picture is one of its
  // own, and so is a controller whose owner says they are somewhere else.
  const controller = id => { const c = clients.get(id); return !!c && c.kind !== 'view'; };
  function roomOf(id) {
    if (id === HERE) return 'main';
    const v = voices.get(id), p = byId.get(id);
    return !controller(id) || (v && v.far) ? id : (p && p.screen) || 'main';
  }
  const crowd = room => players.filter(p => p.kind !== 'cpu' && (p.kind === 'pad' ? roomOf(p.id) : 'main') === room);
  const screenIn = room => voices.get(room === 'main' ? HERE : room);
  // The side a device is on. A screen is on one when everybody looking at it is.
  function sideOf(id) {
    const p = controller(id) && byId.get(id), at = p ? [p] : crowd(roomOf(id));
    return at.length && at.every(q => q.team === at[0].team) ? at[0].team : null;
  }
  const allowed = (v, id) => !match.teams || v.to !== 'team' || sideOf(v.id) == null || sideOf(v.id) === sideOf(id);

  // Who plays what `v` says, and who only has to know about it.
  function ears(v) {
    const play = [], know = [], room = roomOf(v.id);
    for (const w of voices.values()) {
      const there = roomOf(w.id);
      if (there === room) continue;
      const box = screenIn(there);
      if (box && box !== w && allowed(v, box.id)) { if (w.mode === 'talk') know.push(w.id); }
      else if (allowed(v, w.id)) play.push(w.id);
    }
    return [play, know];
  }
  // `sure`: it has to arrive. A packet of somebody's voice may be left out for whoever is far behind.
  function send(ids, text, sure) {
    if (ids.includes(HERE)) Voice.hear(text);
    ids = ids.filter(id => id !== HERE);
    if (sure) for (const id of ids) rawTo(id, text); else if (ids.length) castTo(ids, text);
  }

  // ---------------- What they say ----------------
  // v,<how loud, in dB from 1>,<number>,<packet> - and with no loudness, they have stopped.
  function from(id, text) {
    const v = voices.get(id), a = text.split(','), data = a[3] || '', now = performance.now();
    if (!v || v.mode !== 'talk') return;
    v.q = +a[2] | 0;
    if (!(+a[1] > 0)) { stop(v); return; }
    const gap = now - v.at, level = Math.min(+a[1], 120);
    v.at = now; v.left = Math.min(MOST, v.left + gap * MOST / 1000) - 1;
    v.level = gap > TURN ? level : v.level + (level - v.level) * 0.4;
    if (v.left < 0) { v.left = 0; return; }
    if (data.length > LONGEST || !/^[A-Za-z0-9+/]+=*$/.test(data)) return;
    const room = roomOf(id), other = turns.get(room);
    if (other && other !== v && now - other.at < TURN && v.level < other.level + LOUDER) return;
    if (other && other !== v) stop(other);
    turns.set(room, v);
    const [play, know] = ears(v);
    send(play, `v,${v.n},${v.q},${data}`); send(know, `V,${v.n},${v.q},${data}`);
    if (!v.on) { v.on = true; mark(v); }
  }
  function stop(v) {
    for (const [room, w] of turns) if (w === v) turns.delete(room);
    if (!v.on) return;
    v.on = false;
    send([].concat(...ears(v)), `v,${v.n},${v.q},`, true);
    mark(v);
  }
  // Everybody is told who is talking. (That a team is at it is nobody else's business.)
  function mark(v) {
    const text = JSON.stringify({ t: 'vt', n: v.n, on: v.on ? 1 : 0 });
    send([HERE, ...clients.keys()].filter(id => !v.on || allowed(v, id)), text, true);
  }

  // ---------------- Who is in ----------------
  // m: off, listen or talk. to: all or team. far: a controller away from its screen.
  function set(id, m) {
    const mode = m.m === 'talk' || m.m === 'listen' ? m.m : 'off';
    let v = voices.get(id);
    if (removed.has(id) || (!v && mode === 'off')) return;
    if (!v) voices.set(id, v = { id, n: numberOf(id), on: false, at: 0, level: 0, left: MOST, q: 0 });
    stop(v);
    v.mode = mode; v.to = m.to === 'team' ? 'team' : 'all'; v.far = !!m.far && controller(id);
    if (mode === 'off') voices.delete(id);
    if (!clock) clock = setInterval(() => { const now = performance.now(); for (const q of voices.values()) if (q.on && now - q.at > LOST) stop(q); }, 200);
    touch();
  }
  function drop(id) {
    const v = voices.get(id);
    if (v) { stop(v); voices.delete(id); }
    told.delete(id);
    touch();
  }
  // They have (just) come in, and have not heard anything yet.
  function greet(id) { told.delete(id); touch(); }

  function nameOf(id) {
    const p = id === HERE ? players.find(q => q.kind === 'touch') : byId.get(id), c = clients.get(id);
    if (p) return [p.name, p.color, players.indexOf(p)];
    const at = crowd(roomOf(id)).map(q => q.name).join(', ');
    return [id === HERE ? 'Big screen' : c && c.hand ? 'Watching' : at ? `Screen of ${at}`.slice(0, 30) : 'A screen', '', -1];
  }
  // Names, sides and seats have changed, or somebody has turned it on or off: a list for
  // everybody, as it looks from where they are. Nobody is sent the one they already have.
  function touch() { if (!due && net.mode === 'online') due = setTimeout(list, 60); }
  function list() {
    due = 0;
    const rows = [...voices.values()].map(v => [v, [v.n, ...nameOf(v.id), v.mode === 'talk' ? 2 : 1, match.teams && v.to === 'team' ? 1 : 0]]);
    for (const id of [HERE, ...clients.keys()]) {
      if (!rows.length && !told.has(id)) continue;
      const room = roomOf(id), box = screenIn(room);
      const text = JSON.stringify({ t: 'vr', me: numberOf(id), tv: box && box.id !== id ? 1 : 0, tm: match.teams && sideOf(id) != null ? 1 : 0, l: rows.map(([v, r]) => [...r, v.id !== id && roomOf(v.id) === room ? 1 : 0]) });
      if (told.get(id) === text) continue;
      told.set(id, text);
      send([id], text, true);
    }
  }

  // For the person at this very page: what they say goes in here instead of down a line.
  const here = text => { if (text[0] === 'v') from(HERE, text); else set(HERE, JSON.parse(text)); };
  return { from, set, drop, greet, touch, here };
})();
