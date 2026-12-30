'use strict';
// Voice chat, on the page that runs the game: who hears whom. What somebody says comes in
// as packets of 40 ms and goes out again to everybody who should hear it, just as it is.
// Nothing is unpacked here and nothing is kept.
//
// This page has a match to draw, though, and that can hold a packet up. So whoever talks is
// also told who is to hear it, and sends it to them directly as well (voice-worker.js).
// Whichever comes first is played.
//
// Everybody looking at one screen is in the same room, and hears the others in it without
// any help. So their voices are not played back to them, and when several of their phones
// hear somebody talk, only the one that hears them best is passed on. A screen with voice
// chat on plays the others to its whole room. The phones there are sent those voices as
// well, but only so that they can tell them from their owner's.
//
// People who play on a phone each can be in one room too. Nobody has to say so: their phones
// find out, and it is the same for them from then on.

const VoiceHub = (() => {
  const HERE = '';                        // this page itself
  const TURN = 260, LOST = 700;           // ms: how long a phone stays the one for its room; and no packet for this long is a goodbye
  const LOUDER = 5;                       // dB: how much better another one has to hear to take over from it
  const MOST = 40, LONGEST = 600;         // packets a second, and characters in one: more than anybody's voice needs
  const COUNT = 1e6;                      // the pieces of a voice are numbered, up to here (voice-worklet.js)
  const voices = new Map();               // client id -> { id, n, mode, to, far, way, on, out, at, level, left, q, end }
  const turns = new Map();                // room -> the voice it is heard by just now
  const pairs = new Map();                // '<number>/<number>' -> what the phones of those two have found out about each other
  const told = new Map();                 // client id -> the list as they last heard it
  const shown = new Map();                // client id -> who they send to directly, as they last heard it
  let due = 0, clock = 0, ticked = 0;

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
  function placeOf(id) {
    if (id === HERE) return 'main';
    const v = voices.get(id), p = byId.get(id);
    return !controller(id) || (v && v.far) ? id : (p && p.screen) || 'main';
  }
  // And two of those are one, when a phone in one of them hears somebody in the other through the air.
  const same = new Map();                 // place -> the room it is part of
  const roomOf = id => { const at = placeOf(id); return same.get(at) || at; };
  const keyOf = (v, w) => (v.n < w.n ? `${v.n}/${w.n}` : `${w.n}/${v.n}`);
  // In one room, and not told that they want to hear each other all the same.
  const together = (v, w) => roomOf(v.id) === roomOf(w.id) && !(pairs.size && placeOf(v.id) !== placeOf(w.id) && (pairs.get(keyOf(v, w)) || {}).apart);
  function join() {
    same.clear();
    for (const p of pairs.values()) {
      if (!p.near) continue;
      const [a, b] = p.ids.map(roomOf);
      if (a === b) continue;
      for (const at of [a, b, ...same.keys()]) if ((same.get(at) || at) === b) same.set(at, a);
    }
  }
  const crowd = place => players.filter(p => p.kind !== 'cpu' && (p.kind === 'pad' ? placeOf(p.id) : 'main') === place);
  const screenIn = place => voices.get(place === 'main' ? HERE : place);
  // The side a device is on. A screen is on one when everybody looking at it is.
  function sideOf(id) {
    const p = controller(id) && byId.get(id), at = p ? [p] : crowd(placeOf(id));
    return at.length && at.every(q => q.team === at[0].team) ? at[0].team : null;
  }
  const allowed = (v, id) => !match.teams || v.to !== 'team' || sideOf(v.id) == null || sideOf(v.id) === sideOf(id);

  // Who plays what `v` says, who only has to know about it, and who is in the same room, as far as
  // the phones know: they go on looking for it, and say so when it is not to be heard there any more.
  function ears(v) {
    const play = [], know = [], look = [], place = placeOf(v.id);
    for (const w of voices.values()) {
      const there = placeOf(w.id);
      if (together(v, w)) { if (there !== place && w.mode === 'talk') look.push(w.id); continue; }
      const box = screenIn(there);
      if (box && box !== w && allowed(v, box.id)) { if (w.mode === 'talk') know.push(w.id); }
      else if (allowed(v, w.id)) play.push(w.id);
    }
    return [play, know, look];
  }
  // `sure`: it has to arrive. A packet of somebody's voice may be left out for whoever is far behind.
  function send(ids, text, sure) {
    if (ids.includes(HERE)) Voice.hear(text);
    ids = ids.filter(id => id !== HERE);
    if (sure) for (const id of ids) rawTo(id, text); else if (ids.length) hurryTo(ids, text);
  }

  // ---------------- What they say ----------------
  // v,<how loud, in dB from 1>,<how>.<number>,<packet> - and with no loudness, they have stopped
  // before that number. `how` is for the listeners, except for the 2 in it: that may or may not
  // be somebody talking. It is passed on, but it is not their turn yet.
  function from(id, text) {
    const v = voices.get(id), a = text.split(','), [how, q] = (a[2] || '').split('.').map(Number), data = a[3] || '', now = performance.now();
    if (!v || v.mode !== 'talk' || !(q >= 0 && q < COUNT) || !(how >= 0 && how < 4)) return;
    if (!(+a[1] > 0)) { stop(v, q); return; }
    const gap = now - v.at, level = Math.min(+a[1], 120);
    v.at = now; v.left = Math.min(MOST * 1.5, v.left + gap * MOST / 1000) - 1;
    v.level = gap > TURN ? level : v.level + (level - v.level) * 0.3;
    if (v.left < 0) { v.left = 0; return; }
    if (data.length > LONGEST || !/^[A-Za-z0-9+/]+=*$/.test(data)) return;
    const room = roomOf(id), turn = turns.get(room), other = turn && turn !== v && together(v, turn) ? turn : null, sure = !(how & 2), past = (v.end - q + COUNT) % COUNT, late = v.end >= 0 && past > 0 && past < 50;   // (the end came past it on the way)
    if (other && now - other.at < TURN && (!sure || v.level < other.level + LOUDER)) return;
    if (sure && !late) { if (other) stop(other); turns.set(room, v); }
    const [play, know, look] = ears(v), said = `${v.n},${how}.${q},${data}`;
    send(play, 'v,' + said); send(know, 'V,' + said); send(look, `V,${v.n},${how | 4}.${q},${data}`);
    if (late) return;
    if (!v.out || (q - v.q + COUNT) % COUNT < 500) v.q = q;
    v.out = true;
    if (sure && !v.on) { v.on = true; mark(v); }
  }
  function stop(v, q = (v.q + 1) % COUNT) {
    for (const [room, w] of turns) if (w === v) turns.delete(room);
    if (v.out) { v.out = false; v.end = q; send([].concat(...ears(v)), `v,${v.n},0.${q},`, true); }
    if (v.on) { v.on = false; mark(v); }
  }
  // Somebody's phone has found the voice of `m.n` in what its own microphone hears. m.d: what it
  // has to add to that one's count to get its own, or nothing if it does not find it any more. Two
  // that come to the same, one adding what the other takes away, hear the same things at the same
  // time. The first moments after that show if it was so: nothing of the other one comes out of a
  // loudspeaker there now. (m.q: this was found without it.) m.apart: whoever is there says they
  // want to hear them all the same.
  const EVEN = 25, DAY = COUNT * 40, AFTER = 4e3, BARRED = 180e3;   // ms
  function near(id, m) {
    const a = voices.get(id), b = [...voices.values()].find(v => v.n === m.n), now = performance.now();
    if (!a || !b || a === b || placeOf(id) === placeOf(b.id)) return;
    const key = keyOf(a, b), told = p => p.near + 2 * p.apart;
    let p = pairs.get(key);
    if (!p) pairs.set(key, p = { ids: [a.id, b.id], near: false, apart: false, sure: 0, bar: 0, d: {} });
    const was = told(p);
    if (m.apart !== undefined) p.apart = !!m.apart;
    else {
      const d = Array.isArray(m.d) ? m.d.filter(Number.isFinite).slice(0, 3) : [];
      if (d.length) p.d[a.n] = d;
      if (p.near && !p.apart && m.q) {
        if (d.length) p.sure = now;
        else if (now - p.sure > AFTER) { p.near = false; if (!p.sure) p.bar = now + BARRED; p.d = {}; }
      } else if (!p.near && now > p.bar && d.some(x => (p.d[b.n] || []).some(y => Math.abs((x + y + DAY * 2.5) % DAY - DAY / 2) < EVEN))) { p.near = true; p.sure = 0; }
    }
    if (told(p) === was) return;
    for (const v of [a, b]) stop(v);
    join(); touch();
  }
  function forget(v) { let any = false; for (const [k, p] of pairs) if (p.ids.includes(v.id)) { pairs.delete(k); any = any || p.near; } if (any) join(); }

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
    if (!v) voices.set(id, v = { id, n: numberOf(id), on: false, out: false, at: 0, level: 0, left: MOST, q: 0, end: -1 });
    const to = m.to === 'team' ? 'team' : 'all', far = !!m.far && controller(id);
    if (v.mode !== mode || v.to !== to || v.far !== far) stop(v);
    v.mode = mode; v.to = to; v.far = far; v.way = /^[a-z0-9]{1,16}\.[a-z0-9]{1,16}$/.test(m.way) ? m.way : '';
    if (mode === 'off') { voices.delete(id); shown.delete(id); forget(v); }
    if (!clock) clock = setInterval(tick, 200);
    touch();
  }
  // Somebody's line went dead in the middle of a word. (After a pause of this page itself, what they said meanwhile is still to come in.)
  function tick() {
    const now = performance.now(), slept = now - ticked > 500;
    ticked = now;
    if (!slept) for (const v of voices.values()) if (v.out && now - v.at > LOST) stop(v);
  }
  function drop(id) {
    const v = voices.get(id);
    if (v) { stop(v); voices.delete(id); forget(v); }
    told.delete(id); shown.delete(id);
    touch();
  }
  // They have (just) come in, and have not heard anything yet.
  function greet(id) { told.delete(id); shown.delete(id); touch(); }

  function nameOf(id) {
    const p = id === HERE ? players.find(q => q.kind === 'touch') : byId.get(id), c = clients.get(id);
    if (p) return [p.name, p.color, players.indexOf(p)];
    const at = crowd(placeOf(id)).map(q => q.name).join(', ');
    return [id === HERE ? 'Big screen' : c && c.hand ? 'Watching' : at ? `Screen of ${at}`.slice(0, 30) : 'A screen', '', -1];
  }
  // Names, sides and seats have changed, or somebody has turned it on or off: a list for
  // everybody, as it looks from where they are. Nobody is sent the one they already have.
  function touch() { if (!due && net.mode === 'online') due = setTimeout(list, 60); }
  function list() {
    due = 0; join();
    const rows = [...voices.values()].map(v => [v, [v.n, ...nameOf(v.id), v.mode === 'talk' ? 2 : 1, match.teams && v.to === 'team' ? 1 : 0, v.way]]);
    for (const id of [HERE, ...clients.keys()]) {
      if (!rows.length && !told.has(id)) continue;
      const room = roomOf(id), place = placeOf(id), box = screenIn(place), me = voices.get(id);
      // 1: they look at the same screen. 2: found to be in the same room. 3: that too, but they want to hear each other.
      const near = v => (v === me || roomOf(v.id) !== room ? 0 : placeOf(v.id) === place ? 1 : me && !together(v, me) ? 3 : 2);
      const text = JSON.stringify({ t: 'vr', me: numberOf(id), tv: box && box.id !== id ? 1 : 0, tm: match.teams && sideOf(id) != null ? 1 : 0, l: rows.map(([v, r]) => [...r, near(v)]) });
      if (told.get(id) === text) continue;
      told.set(id, text);
      send([id], text, true);
    }
    // Who everybody may send to directly. Not where two phones in one room have to take turns.
    const ways = ids => ids.map(id => voices.get(id).way).filter(Boolean);
    for (const v of voices.values()) {
      const alone = v.mode === 'talk' && ![...voices.values()].some(w => w !== v && w.mode === 'talk' && together(v, w));
      const [p, k] = alone ? ears(v).slice(0, 2).map(ways) : [[], []], text = JSON.stringify({ t: 've', p, k });
      if (shown.get(v.id) === text || (!shown.has(v.id) && !p.length && !k.length)) continue;
      shown.set(v.id, text);
      send([v.id], text, true);
    }
  }

  // For the person at this very page: what they say goes in here instead of down a line.
  const here = text => { if (text[0] === 'v') from(HERE, text); else news(HERE, JSON.parse(text)); };
  const news = (id, m) => { if (m.t === 'vn') near(id, m); else set(id, m); };
  return { from, news, drop, greet, touch, here };
})();
