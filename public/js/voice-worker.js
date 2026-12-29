'use strict';
// Speech to packets and packets to speech, with the Opus codec (vendor/opus.wasm), in a
// thread that never waits for the game to be drawn. The microphone's pieces come in on
// one port and what was decoded goes out on another, straight from and to the sound
// thread (voice-worklet.js). Some browsers cannot give the sound thread a port. Both
// ends say hi on theirs, and if that does not arrive the page passes everything on.
//
// The packets travel two ways at once. One is by way of the page, down the line the game
// has anyway, to the page that runs the game and from there to the others (voice-hub.js).
// That always works, but each of those pages may be busy drawing just then. So there is a
// line of its own as well: from this thread to the relay on the website, and from there
// into this same thread of everybody else's. Whichever copy comes first is played.

const PIECE = 1920, LARGEST = 440;                           // 40 ms at 48 kHz; and bytes in a packet, at the most
const ENCODER = { 4002: 24000, 4004: 1103, 4006: 1, 4010: 4, 4024: 3001 };   // bits a second, up to 8 kHz, variable, effort, it is speech
const KEPT_BACK = 1, UNSURE = 2, IN_ROOM = 4, COUNT = 1e6;   // the first two and the last as in voice-worklet.js; and somebody in this very room, whom the phone does not play
let m = null, enc = 0, pcm = 0, packet = 0, plain = 0, mouth = null;

async function start({ codec, ear, out }) {
  const r = await fetch(codec);
  if (!r.ok) throw new Error('codec: ' + r.status);
  const none = () => 0;
  const { instance } = await WebAssembly.instantiate(await r.arrayBuffer(), { env: { emscripten_notify_memory_growth: none }, wasi_snapshot_preview1: { fd_seek: none, fd_write: none, fd_close: none, proc_exit: none } });
  m = instance.exports;
  if (m._initialize) m._initialize();
  pcm = m.malloc(PIECE * 2); packet = m.malloc(1500); plain = m.malloc(5760 * 2);
  enc = m.malloc(m.opus_encoder_get_size(1));
  if (m.opus_encoder_init(enc, 48000, 1, 2048) < 0) throw new Error('codec: no encoder');
  for (const k in ENCODER) m.opus_encoder_ctl_set(enc, +k, ENCODER[k]);
  if (!mouth) mouth = out;
}

// ---------------- Out ----------------
// A piece of what the person here said, or the news that they have stopped:
// <how loud, in dB from 1, or 0 at the end>,<how>.<number>,<packet>
function said(d) {
  const { pcm: s, q, level, hi, how } = d;
  if (hi) { postMessage({ hi: 'ear' }); return; }
  if (d.low) { around(d); return; }
  if (!m) return;
  if (!s) { tell(0, `0.${q},`); return; }
  air.sent[q & 127] = q;
  const to = new Int16Array(m.memory.buffer, pcm, PIECE);
  for (let i = 0; i < PIECE; i++) to[i] = s[i] * 32767;
  const n = m.opus_encode(enc, pcm, PIECE, packet, LARGEST);
  if (n < 1) return;
  let text = '';
  for (const c of new Uint8Array(m.memory.buffer, packet, n)) text += String.fromCharCode(c);
  tell(Math.max(1, Math.round(level + 91)), `${how}.${q},${btoa(text)}`);
}
function tell(loud, text) { fast(text); postMessage({ say: `${loud},${text}` }); }

// ---------------- In ----------------
// Everything comes more than once, by one way and the other. It is played once, and in the
// order it was said. A piece that is missing gets a moment to turn up after all, and then the
// codec makes one up from those around it.
const WAIT = 60;
const people = new Map(), came = { n: 0 };                   // who -> { dec, last, open, held, t, came }
function heard(d) {
  let p = people.get(d.who);
  if (!p) people.set(d.who, p = { dec: 0, last: -1, open: false, held: new Map(), t: 0, came: [0, 0] });   // came: first by way of the page, or by the line of its own
  if (p.last >= 0) { const at = Math.ceil(p.last / 2); d.q = at + ((d.q - at) % COUNT + COUNT * 1.5) % COUNT - COUNT / 2; }   // the numbers begin again after a million
  const k = d.data ? d.q * 2 : d.q * 2 - 1;                  // the end comes before the piece with its number: that was not sent, or not yet
  if (k <= p.last || p.held.has(k)) return;
  p.came[d.own ? 1 : 0]++;
  if (++came.n % 50 === 0) postMessage({ came: [...people].map(([who, p]) => [who, Math.round(100 * p.came[1] / (p.came[0] + p.came[1]))]) });
  d.at = performance.now(); p.held.set(k, d);
  next(p, false);
}
function next(p, late) {
  while (p.held.size) {
    const k = Math.min(...p.held.keys()), d = p.held.get(k), gap = p.open ? d.q - p.last / 2 - 1 : 0;
    if (gap > 0 && !late && p.held.size < 5) { if (!p.t) p.t = setTimeout(() => { p.t = 0; next(p, true); }, WAIT); return; }
    late = false;
    p.held.delete(k);
    if (gap > 0 && gap < 4) for (let q = d.q - gap; q < d.q; q++) play(p, { who: d.who, q, hush: d.hush, how: KEPT_BACK | (d.how & UNSURE) }, '');
    p.last = k; p.open = !!d.data;
    if (d.data) { try { play(p, d, atob(d.data)); } catch (e) {} } else if (!p.away) mouth.postMessage({ who: d.who, pcm: null, q: d.q });   // (not a packet at all: nothing to play)
  }
  clearTimeout(p.t); p.t = 0;
}
// `hush`: it is not to be heard here, the screen in this room plays it.
function play(p, { who, q, hush, how, at }, text) {
  if (!p.dec) { p.dec = m.malloc(m.opus_decoder_get_size(1)); m.opus_decoder_init(p.dec, 48000, 1); }
  if (text.length > 1500) return;
  const to = new Uint8Array(m.memory.buffer, packet, text.length);
  for (let i = 0; i < text.length; i++) to[i] = text.charCodeAt(i);
  const n = m.opus_decode(p.dec, text ? packet : 0, text.length, plain, PIECE, 0);
  if (n !== PIECE) return;
  const s = new Float32Array(n), from = new Int16Array(m.memory.buffer, plain, n);
  for (let i = 0; i < n; i++) s[i] = from[i] / 32768;
  const inRoom = !!(how & IN_ROOM);
  if (at) overheard(who, p, q, s, at, inRoom);
  if (inRoom && !p.away) mouth.postMessage({ who, pcm: null, q });
  p.away = inRoom;
  if (!inRoom) mouth.postMessage({ who, pcm: s, q, hush, how }, [s.buffer]);
}
function gone(who) {
  const p = people.get(who);
  if (p) { clearTimeout(p.t); if (p.dec) m.free(p.dec); }
  people.delete(who); mouth.postMessage({ gone: who });
}

// ---------------- Who is in this very room? ----------------
// Two phones in one room are no use to each other: what comes out of the one goes into the
// other and round again, and their owners hear each other anyway. The voices give it away.
// Both microphones hear them at the same moment, and both number what they hear. So now and
// then a second of what somebody said is looked for in what was heard here around that time.
// Then this phone can say "what they call 5000, I call 7100", and once the other has found
// something from here, it says "what they call 7300, I call 5200". That adds up only if both
// have heard it through the air, so the page that runs the game knows (voice-hub.js). From then
// on their packets come marked IN_ROOM: they are not played, only looked for, for people walk.
const LONG = 16384, TAKE = 8000, EARLY = 900;                // 8 samples are a millisecond: so many are looked at, for so many; and it was heard up to so many ms before it came in
const SEEN = 8.5, CLEAR = 12;                                // how far it has to stand out to count when it is found there again, and to count at once. By chance it has never been more than 11.
const air = { pcm: new Float32Array(32768), end: 0, from: 0, off: 0, least: least(), sent: new Float64Array(128).fill(-1) };
// The least of the last few seconds: what it takes when nothing holds it up.
function least() { let a = 1e12, b = 1e12, t = 0; return v => { const now = performance.now(); if (now - t > 4000) { a = now - t > 9000 ? 1e12 : b; b = 1e12; t = now; } b = Math.min(b, v); return Math.min(a, b); }; }
const seeker = () => ({ low: new Float32Array(64 * 320), had: new Float64Array(64).fill(-1), loud: new Float32Array(64), top: 0, last: 0, least: least(), base: 0, wait: 30, looks: 0, hits: [], known: [], told: 0, missed: 0, quiet: 0, sure: false });
// A bit of what the microphone hears. It ended at `at`, by this phone's own count.
function around({ low, at }) {
  const end = Math.round(at * 8), n = low.length;
  if (Math.abs(end - n - air.end) > 8) air.from = end - n;   // it has been off
  for (let i = 0; i < n; i++) air.pcm[(end - n + i) & 32767] = low[i];
  air.end = end; air.off = air.least(performance.now() - at);
}
// 40 ms of somebody else. Is it time to have a look?
function overheard(who, p, q, s, at, inRoom) {
  const f = p.find || (p.find = seeker());
  f.base = f.least(at - (q + 1) * 40);
  if (!inRoom) f.quiet = 0; else if (!f.quiet) { f.quiet = at; f.sure = false; f.missed = 0; f.wait = 12; }
  let e = 0; const k = q & 63;
  for (let i = 0, o = k * 320; i < PIECE; i += 6) { const v = (s[i] + s[i + 1] + s[i + 2] + s[i + 3] + s[i + 4] + s[i + 5]) / 6; f.low[o++] = v; e += v * v; }
  f.had[k] = q; f.loud[k] = e; f.top = Math.max(e, f.top * 0.998); f.last = at;
  if (--f.wait >= 0) return;
  // What the microphone heard around then: 7 of their pieces later that is all here.
  const last = q - 7, first = last - TAKE / 320 + 1, t = first * 40 + f.base, from = Math.round((t - air.off - EARLY) * 8);
  if (from < air.from || from < air.end - 32768 || from + LONG > air.end || (f.quiet && t - EARLY < f.quiet + 300)) return;
  let loud = 0; for (let n = first; n <= last; n++) if (f.had[n & 63] === n && f.loud[n & 63] > f.top * 0.02) loud++;
  if (loud < 14) return;
  const heard = new Float64Array(LONG); for (let i = 0; i < LONG; i++) heard[i] = air.pcm[(from + i) & 32767];
  const mine = find(wordsOf(f, first * 40, TAKE), heard).map(([i, v]) => [(from + i) / 8 - first * 40, v]);
  f.wait = f.sure && !f.missed ? 25 : ++f.looks > 60 && !f.quiet ? 50 : 12;   // less often, once that is known or there never is anything
  // If it is only what somebody else has said before that comes out of a loudspeaker there, then the same is to be heard here.
  if (mine.length) for (const [w, o] of people) if (w !== who && o.find && at - o.find.last < 3000 && find(wordsOf(f, first * 40, TAKE), wordsOf(o.find, t - 1020 - o.find.base, LONG)).length) return;
  const known = mine.filter(([d, v]) => v > CLEAR || f.hits.some(b => Math.abs(b - d) < 6)).map(m => m[0]);
  f.hits.push(...mine.map(m => m[0])); while (f.hits.length > 12) f.hits.shift();
  if (known.length) {
    f.missed = 0; if (f.quiet) f.sure = true;
    if (known.some(d => !f.known.some(b => Math.abs(b - d) < 10)) || at - f.told > 4000) { f.known = known; f.told = at; postMessage({ near: who, d: known.map(Math.round), q: f.quiet ? 1 : 0 }); }
  } else if (f.quiet) {
    // They were talking, and it is not to be heard here. That says a lot, unless somebody was talking here as well just then.
    let busy = 0; for (let n = first + Math.round(f.known[0] / 40), i = 0; i < TAKE / 320; i++) { const own = ((n + i) % COUNT + COUNT) % COUNT; if (air.sent[own & 127] === own) busy++; }
    if ((f.missed += busy > 6 ? 1 : 3) >= 12) { f.missed = 0; f.sure = false; postMessage({ near: who, d: [], q: 1 }); }
  }
}
// Their voice from `ms` on by their own count, and nothing where there is none of it.
function wordsOf(f, ms, n) {
  const x = new Float64Array(LONG), from = Math.round(ms * 8);
  for (let i = 0; i < n; i++) { const at = from + i, q = Math.floor(at / 320), k = q & 63; if (f.had[k] === q) x[i] = f.low[k * 320 + at - q * 320]; }
  return x;
}
// Where in `b` is `a`? Both are taken apart into their tones, and of those only the shifts are
// compared, not how loud they are. The clearest places first: [sample, how clear].
function find(a, b) {
  fft(a, b);                                                 // both in one go: they come apart again below
  const re = new Float64Array(LONG), im = new Float64Array(LONG);
  for (let k = 400; k < 7000; k++) {                         // 200 to 3400 Hz
    const n = LONG - k, xr = a[k] + a[n], xi = b[k] - b[n], yr = b[k] + b[n], yi = a[n] - a[k], r = yr * xr + yi * xi, i = yi * xr - yr * xi, m = Math.sqrt(r * r + i * i) + 1e-12;
    re[k] = r / m; im[k] = -i / m;                           // (turned round, so that the same way leads back)
  }
  fft(re, im);
  const n = LONG - TAKE, at = []; let sum = 0;
  for (let i = 0; i < n; i++) sum += re[i] * re[i];
  const one = Math.sqrt(sum / n);
  for (;;) {
    let best = -1;
    for (let i = 0; i < n; i++) if (re[i] > SEEN * one && (best < 0 || re[i] > re[best]) && !at.some(a => Math.abs(i - a[0]) < 80)) best = i;
    if (best < 0 || at.push([best, re[best] / one]) > 2) return at;
  }
}
const COS = new Float64Array(LONG / 2), SIN = new Float64Array(LONG / 2);
for (let i = 0; i < LONG / 2; i++) { COS[i] = Math.cos(2 * Math.PI * i / LONG); SIN[i] = Math.sin(2 * Math.PI * i / LONG); }
function fft(re, im) {                                       // two steps at once, four values each
  for (let i = 1, j = 0; i < LONG; i++) { let bit = LONG >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit; if (i < j) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
  for (let n = 4; n <= LONG; n <<= 2) {
    const h = n >> 2, step = LONG / n;
    for (let o = 0; o < LONG; o += n) for (let k = 0, w = 0; k < h; k++, w += step) {
      const a = o + k, b = a + h, c = b + h, d = c + h, c1 = COS[w], s1 = SIN[w], c2 = COS[2 * w], s2 = SIN[2 * w];
      let x = re[b] * c2 + im[b] * s2, y = im[b] * c2 - re[b] * s2;
      const ar = re[a] + x, ai = im[a] + y, br = re[a] - x, bi = im[a] - y;
      x = re[d] * c2 + im[d] * s2; y = im[d] * c2 - re[d] * s2;
      const cr = re[c] + x, ci = im[c] + y, dr = re[c] - x, di = im[c] - y;
      x = cr * c1 + ci * s1; y = ci * c1 - cr * s1; re[a] = ar + x; im[a] = ai + y; re[c] = ar - x; im[c] = ai - y;
      x = dr * c1 + di * s1; y = di * c1 - dr * s1; re[b] = br + y; im[b] = bi - x; re[d] = br - y; im[d] = bi + x;
    }
  }
}

// ---------------- The line of its own ----------------
// Everybody on it has an address there, <which copy of the relay>.<theirs>. The page that runs
// the game tells who has which, and who is to hear the person here (`ears`): p play it, and
// k only have to know about it.
let url = '', ws = null, dialing = null, tries = 0, timer = 0, ears = { p: [], k: [] }, to = ['', ''], names = new Map();
let others = [], goal = '', moves = 0, going = 0;
function dial() {
  clearTimeout(timer);
  if (!url || dialing) return;
  let s;
  try { s = dialing = new WebSocket(url); } catch (e) { url = ''; return; }
  const limit = setTimeout(() => s.close(), 8000);
  s.onmessage = ({ data: text }) => {
    if (text[0] !== '{') { straight(s, text); return; }
    const d = JSON.parse(text), old = ws;
    if (d.t !== 'relay' || dialing !== s) return;
    clearTimeout(limit);
    dialing = null; tries = 0; ws = s; s.i = d.i; aim(); meet();
    if (old) setTimeout(() => old.close(), 2000);            // there may be something on its way yet
    if (d.life) timer = setTimeout(() => { moves = 0; dial(); }, d.life * (700 + Math.random() * 120));   // the website cuts it off after a while
    postMessage({ way: `${d.i}.${d.me}` });
  };
  s.onclose = () => {
    clearTimeout(limit);
    if (dialing === s) dialing = null; else if (ws === s) { ws = null; postMessage({ way: '' }); } else return;
    if (!dialing) { clearTimeout(timer); timer = setTimeout(dial, Math.min(30e3, 800 * 2 ** tries++)); }
  };
}
// They can only meet at one and the same copy of the relay, and now and then the website is
// running two. Then everybody goes to where most of them are, by dialing until they get there.
function meet() {
  if (!ws || dialing || going) return;
  const n = { [ws.i]: 1 };
  for (const a of others) { const i = a.split('.')[0]; n[i] = (n[i] || 0) + 1; }
  const best = Object.keys(n).sort((a, b) => n[b] - n[a] || (a < b ? -1 : 1))[0];
  if (best !== goal) { goal = best; moves = 0; }
  if (best === ws.i) moves = 0; else if (++moves < 8) going = setTimeout(() => { going = 0; dial(); }, 200 + Math.random() * 800);
}
// Those of them that are at the same copy of the relay. The others get it the other way.
function aim() { to = [ears.p, ears.k].map(l => ws ? l.filter(a => a.startsWith(ws.i + '.')).map(a => a.slice(ws.i.length + 1)).join(',') : ''); }
function fast(text) {
  if (!ws || ws.readyState !== 1) return;
  if (ws.bufferedAmount > 16e3) { if (!dialing) dial(); return; }   // nothing gets through any more
  if (to[0]) ws.send(`${to[0]}|v,${text}`);
  if (to[1]) ws.send(`${to[1]}|V,${text}`);
}
// <address of who it is from>|v,<how>.<number>,<packet>
function straight(s, text) {
  const bar = text.indexOf('|'), who = names.get(`${s.i}.${text.slice(0, bar)}`), a = text.slice(bar + 1).split(',');
  if (who === undefined || a.length < 3 || !m) return;
  const [how, q] = a[1].split('.');
  if (+q >= 0) heard({ who, q: +q, how: +how || 0, data: a[2], hush: a[0] === 'V', own: true });
}

onmessage = e => {
  const d = e.data;
  if (d.start) {
    const { ear, out } = d.start;
    if (ear) ear.onmessage = e => said(e.data);
    if (out) out.onmessage = () => postMessage({ hi: 'mouth' });
    start(d.start).then(() => postMessage({ ready: 1 }), err => postMessage({ fail: String((err && err.message) || err) }));
  } else if (d.round) mouth = { postMessage: (play, give) => postMessage({ play }, give || []) };
  else if (d.said) said(d.said);
  else if (d.line !== undefined) { if (d.line && d.line === url && ws && !d.again) return; url = d.line; tries = 0; if (url) dial(); else { clearTimeout(timer); for (const s of [ws, dialing]) if (s) s.close(); } }
  else if (d.names) { names = new Map(d.names); ears = d.ears; others = d.others || []; aim(); meet(); }
  else if (!m) return;
  else if (d.gone !== undefined) gone(d.gone);
  else heard(d);
};
