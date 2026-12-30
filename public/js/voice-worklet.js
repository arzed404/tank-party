'use strict';
// The half of the voice chat that runs on the sound thread, where a busy moment in
// the game cannot make it stutter. One end listens to the microphone and picks out
// the talking (`Ear`), the other plays what everybody else said (`Mouth`). Speech
// travels in pieces of 40 ms at 48 kHz. Turning those into packets and back is the
// work of voice-worker.js, which is wired straight to both ends.

const RATE = 48000, HOP = 960, PIECE = HOP * 2;             // 20 ms, and the 40 of a piece
const COUNT = 1e6;                                           // pieces are numbered, and after eleven hours the numbers begin again
const dB = power => 10 * Math.log10(power + 1e-9);
const within = (v, a, b) => (v < a ? a : v > b ? b : v);

// Is this somebody talking? Decided 50 times a second, from how loud it is and whether
// there is a voice in it. Three things must not be mistaken for it. The noise of the
// room is the least there has been for a while. A finger on the glass, a fan or a bang
// has no hum in it, and a vowel does. And what is played here, or by the screen in front
// of this phone, comes back in through the microphone: on most phones hardly, for the
// browser takes it out, with earphones not at all, and in some rooms a lot.
//
// So the two are compared, by how loud they are in four bands of pitch (`Look`), over the
// last seconds and at every distance up to 0.8 s. An echo is as alike as nothing else is.
// That tells how much later it comes (`lag`) and how much of it there is (`leak`), and
// whoever talks over it has to be louder than that. If the others have talked for a few
// seconds and nothing of the kind has shown up, there is none (`clean`), and nobody here is
// held up because of it. The noise of the game is only known by how loud it is. It cannot
// be mistaken for a word, but words have to be louder than what comes back of it as well.
const HOLD = 45;                                             // so long it stays open after a word: 0.9 s, and half of that while others are heard here
const LATE = 40, SPAN = 100, KEPT = 160, BANDS = 4;          // within 0.8 s; two seconds of the microphone, three of what was played
class Gate {
  constructor(old) {
    this.mic = new Float32Array(SPAN).fill(-36); this.out = new Float32Array(KEPT).fill(-90); this.noise = new Float32Array(KEPT).fill(-90);
    this.micB = new Float32Array(SPAN * BANDS).fill(-60); this.outB = new Float32Array(KEPT * BANDS).fill(-60);
    this.m = new Float64Array(BANDS); this.mm = new Float64Array(BANDS);
    for (const k of ['o', 'oo', 'mo']) this[k] = new Float64Array(LATE * BANDS);
    this.lag = old ? old.lag : -1; this.leak = old ? old.leak : -24; this.clean = !!old && old.clean; this.most = old ? old.most : 0; this.quiet = [0, 0]; this.loudly = 0; this.speech = old ? old.speech : -26;
    this.din = old ? old.din : -30; this.gm = this.gmm = this.gn = this.gnn = this.gmn = this.some = 0;
    this.tail = this.roar = -90; this.seen = this.talk = 0; this.n = KEPT; this.hits = this.hums = this.long = this.hold = 0; this.alike = 0;
    this.bar = -25; this.open = false; this.shared = false;
  }
  said(back) { return this.mic[(this.n - back + SPAN * 4) % SPAN]; }
  played(back) { return this.out[(this.n - back + KEPT) % KEPT]; }

  // How alike are the two over the last seconds, and at which distance the most?
  compare(room) {
    const w = 0.013, at = this.n % SPAN * BANDS, m = this.m, mm = this.mm, { o, oo, mo } = this;
    for (let b = 0; b < BANDS; b++) {
      const x = this.micB[at + b] + 40;
      m[b] += w * (x - m[b]); mm[b] += w * (x * x - mm[b]);
      for (let l = 0; l < LATE; l++) { const i = l * BANDS + b, y = this.outB[(this.n - l + KEPT) % KEPT * BANDS + b] + 40; o[i] += w * (y - o[i]); oo[i] += w * (y * y - oo[i]); mo[i] += w * (x * y - mo[i]); }
    }
    if (this.played(0) > -45) this.talk++;
    if (++this.seen < 50 || this.n % 5) return;
    let best = 0, lag = 0, xx = 1;
    for (let b = 0; b < BANDS; b++) xx += mm[b] - m[b] * m[b];
    for (let l = 0; l < LATE; l++) { let xy = 0, yy = 1; for (let b = 0; b < BANDS; b++) { const i = l * BANDS + b; xy += mo[i] - m[b] * o[i]; yy += oo[i] - o[i] * o[i]; } const r = xy / Math.sqrt(xx * yy); if (r > best) { best = r; lag = l; } }
    this.alike = best;
    if (best > 0.6) {
      // That is it, then. How much of it there is: the middle one of the loud moments.
      const d = []; let top = -90;
      for (let i = 0; i < SPAN; i++) top = Math.max(top, this.played(i + lag));
      for (let i = 0; i < SPAN; i++) { const y = this.played(i + lag); if (y > top - 15 && y > -50) d.push(this.said(i) - y); }
      if (d.length > 9) { d.sort((a, b) => a - b); this.lag = lag; this.clean = false; this.talk = 0; this.most = 0; this.quiet = [0, 0]; this.leak += 0.35 * (within(d[d.length >> 1], -50, 15) - this.leak); }
    } else if (best < 0.45 && this.talk > (this.lag < 0 ? 100 : 300)) {
      // They have talked for a good while, and none of it came back that would be louder than the quietest moments here.
      this.lag = -1; this.leak = Math.max(Math.min(this.leak, this.most + 3), this.leak - 2, -50); this.clean = this.leak < -34;
    }
  }
  // And over the last half second: is the microphone only doing again what was played? As long as
  // nobody knows how much later that would be, there are forty distances to try, and one of them is
  // alike by chance: two people who begin to talk are, for a moment. So it takes a little more then.
  echoes(want) {
    if (this.clean) return false;
    const N = 26, from = this.lag < 0 ? 0 : Math.max(0, this.lag - 2), to = this.lag < 0 ? LATE - 1 : Math.min(LATE - 1, this.lag + 2);
    let best = 0, by = 0;
    for (let l = from; l <= to; l++) {
      let xy = 0, xx = N, yy = N, d = 0, w = 0;
      for (let b = 0; b < BANDS; b++) {
        let sx = 0, sy = 0, sxx = 0, syy = 0, sxy = 0;
        for (let i = 0; i < N; i++) { const x = this.micB[(this.n - i + SPAN * 4) % SPAN * BANDS + b], y = this.outB[(this.n - i - l + KEPT) % KEPT * BANDS + b]; sx += x; sy += y; sxx += x * x; syy += y * y; sxy += x * y; }
        xy += sxy - sx * sy / N; xx += sxx - sx * sx / N; yy += syy - sy * sy / N;
      }
      for (let i = 0; i < N; i++) { const y = this.played(i + l); if (y > -45) { d += this.said(i) - y; w++; } }
      const r = xy / Math.sqrt(xx * yy);
      if (r > best && w > 2) { best = r; by = d / w; }
    }
    if (best < want + (this.lag < 0 ? 0.09 : 0) || by > Math.min(15, this.most + 12)) return false;
    if (this.lag >= 0) this.leak += 0.5 * Math.max(0, by - this.leak);
    return true;
  }
  // How loud the game would be in the microphone by now. How much of it comes back is learned from
  // the two going up and down together, and from moments when there is less than there should be.
  bangs(mic, room) {
    if (this.shared && !this.some) this.din = Math.max(this.din, -18);   // a screen in the room: the browser knows nothing about what that plays
    const n = this.n, was = i => this.noise[(n - i + KEPT) % KEPT]; let loud = -90, least = 90, high = -90;
    for (let i = 0; i < 16; i++) { loud = Math.max(loud, was(i)); least = Math.min(least, was(i)); high = Math.max(high, this.said(i)); }
    this.roar = Math.max(loud, this.roar - 1.5);
    if (this.roar < -55) return -90;
    if (this.played(0) < -50 && loud > -50) {
      const w = Math.max(0.01, 1 / (++this.some + 9)), x = Math.max(mic, room + 3, -60) + 40, y = Math.max(was(5), -60) + 40;
      this.gm += w * (x - this.gm); this.gmm += w * (x * x - this.gmm); this.gn += w * (y - this.gn); this.gnn += w * (y * y - this.gnn); this.gmn += w * (x * y - this.gmn);
      if (n % 5 === 0 && this.some > 40 && (this.gmn - this.gm * this.gn) / Math.sqrt((this.gmm - this.gm * this.gm + 1) * (this.gnn - this.gn * this.gn + 1)) > 0.55) {
        // As much as in the middle one of the loud moments, if they are all about the same. Somebody talking is louder one time and quieter the next.
        const d = []; for (let i = 0; i < SPAN; i++) if (was(i + 5) > -45 && this.played(i) < -50) d.push(this.said(i) - was(i + 5));
        d.sort((a, b) => a - b);
        if (d.length > 24 && d[d.length * 3 >> 2] - d[d.length >> 2] < 9) this.din += 0.35 * (within(d[d.length >> 1], -50, 12) - this.din);
      }
    }
    const less = least + this.din - 4 - high;
    if (least > -45 && less > 0) this.din = Math.max(-50, this.din - 0.2 * less);
    return this.roar + (this.lag < 0 ? this.din : Math.max(this.din, this.leak - 3));   // the same loudspeaker, after all
  }
  hop(mic, out, noise, hum, micB, outB) {
    const n = ++this.n;
    this.mic[n % SPAN] = mic; this.out[n % KEPT] = out; this.noise[n % KEPT] = noise;
    let room = 0, loud = -90;
    for (let i = 0; i < SPAN; i++) room = Math.min(room, this.mic[i]);
    for (let b = 0; b < BANDS; b++) { this.micB[n % SPAN * BANDS + b] = Math.max(micB[b], room + 3, -60); this.outB[n % KEPT * BANDS + b] = Math.max(outB[b], -60); }
    for (let i = 0; i < LATE; i++) loud = Math.max(loud, this.played(i));
    const air = loud > -55;                                  // others are heard here, or were a moment ago

    let bar = Math.max(Math.min(room, -36) + 11, -50), stay = bar - 5;
    if (air) this.compare(room);
    // A loud moment of theirs, and nothing like it has come back in all the time it could have
    // taken: then there is less of it than was thought, or none, as with headphones on.
    const was = this.played(LATE - 1);
    if (was > -45) {
      let high = -90;
      for (let i = 0; i < LATE; i++) high = Math.max(high, this.said(i));
      const less = was + this.leak - 4 - high;
      if (less > 0) this.leak = Math.max(-50, this.leak - 0.2 * less);
      this.quiet[1] = Math.min(this.quiet[1], high - was);
      if (++this.loudly > 200) { this.loudly = 0; this.quiet = [this.quiet[1], 0]; }
      this.most = Math.min(...this.quiet);
    }
    // What would be back in the microphone by now, dying away as it does in a room.
    let back = loud;
    if (this.lag >= 0) {
      back = -90; for (let i = Math.max(0, this.lag - 4); i <= this.lag + 2; i++) back = Math.max(back, this.played(i));
      // It is never missing, either. A moment much quieter than it should be says there is less of it.
      const p = this.played(this.lag), least = Math.min(p, this.played(this.lag + 1), this.played(Math.max(0, this.lag - 1))) + this.leak - mic;
      if (p > -45 && mic < p + this.leak) this.leak -= 0.12;
      if (least + mic - this.leak > -45 && least > 8) this.leak -= 0.15 * (least - 8);
      this.leak = Math.max(this.leak, -50);
    }
    this.tail = Math.max(back, this.tail - 1.5);
    const echo = this.tail > -55 ? this.tail + this.leak : -90, game = this.bangs(mic, room);
    const ours = Math.max(echo, game) > -48;                 // what comes back is loud enough to be taken for a word
    bar = Math.max(bar, echo + 7, game + 9); stay = Math.max(stay, echo + 5, game + 4);
    this.bar = bar;

    const over = mic > bar;
    this.hits = (this.hits << 1 | (over ? 1 : 0)) & 65535;
    this.hums = (this.hums << 1 | (over && hum ? 1 : 0)) & 255;
    this.long = over ? this.long + 1 : Math.max(0, this.long - 3);
    // In front of a screen that plays the voices, somebody across the room is not the one to send.
    const far = this.shared && mic < this.speech - 13;
    if (far && over && hum && !air) this.speech -= 0.12;
    if (!this.open) {
      if (!far && ones(this.hits & 15) > 2 && (ones(this.hums) > 1 || this.long > (ours ? 45 : 7)) && !(air && ((ones(this.hits) < 6 && mic < echo + 14) || this.echoes(0.74)))) { this.open = true; this.hold = HOLD; }
    } else if (mic > stay && !(air && this.echoes(0.85))) this.hold = HOLD;
    else if (ours && this.hold > 22) this.hold = 22;
    else if (--this.hold <= 0) { this.open = false; this.hits = this.hums = this.long = 0; }

    if (this.open && mic > bar + 3) this.speech += (mic - this.speech) * (mic > this.speech ? 0.08 : 0.01);
    return this.open;
  }
  // Everybody about as loud as everybody else, whatever their phone makes of them.
  get gain() { return 10 ** (within(-17 - this.speech, -8, 18) / 20); }
}
const ones = v => { let n = 0; for (; v; v >>= 1) n += v & 1; return n; };

// How loud is it in four bands of pitch? (8000 samples a second.)
const FILTERS = [[250, 1], [700, 1.2], [1500, 1.4], [2900, 1.6]].map(([f, q]) => { const w = 2 * Math.PI * f / 8000, a = Math.sin(w) / (2 * q); return [a / (1 + a), -2 * Math.cos(w) / (1 + a), (1 - a) / (1 + a)]; });
class Look {
  constructor() { this.s = new Float64Array(BANDS * 4); this.sum = new Float64Array(BANDS); this.db = new Float32Array(BANDS); this.n = 0; }
  put(v) {
    const s = this.s; this.n++;
    for (let b = 0, i = 0; b < BANDS; b++, i += 4) { const f = FILTERS[b], y = f[0] * (v - s[i + 1]) - f[1] * s[i + 2] - f[2] * s[i + 3]; s[i + 1] = s[i]; s[i] = v; s[i + 3] = s[i + 2]; s[i + 2] = y; this.sum[b] += y * y; }
  }
  read() { for (let b = 0; b < BANDS; b++) { this.db[b] = dB(this.sum[b] / this.n); this.sum[b] = 0; } this.n = 0; return this.db; }
}

// Is there a voice in the last 40 ms of `x`? (8000 samples a second.) Then it repeats
// itself, somewhere between 64 and 450 times a second.
function hums(x) {
  const N = 320, at = x.length - N;
  let e = 1e-9, was = 1, before = 1, f = 1e-9;
  for (let i = at; i < x.length; i++) e += x[i] * x[i];
  for (let i = at - 15; i < x.length - 15; i++) f += x[i] * x[i];
  for (let lag = 16; lag <= 125; lag++) {
    let sum = 0;
    for (let i = at; i < x.length; i++) sum += x[i] * x[i - lag];
    f += x[at - lag] * x[at - lag] - x[at - lag + N] * x[at - lag + N];
    const r = sum / Math.sqrt(e * f);
    if (was > 0.6 && was > before && was >= r && lag > 17) return true;
    before = was; was = r;
  }
  return false;
}

// Microphone in, pieces of speech out: say(samples, number, loudness, how), and with no
// samples when that was all for now. Nothing leaves while nobody is talking.
//
// It takes a moment to be sure that somebody is, and by then the word has begun. So whatever
// might be the start of one is sent at once, marked as not sure yet (UNSURE). The others keep
// it waiting, which they do with everything for a little while, and play it once a piece comes
// that is. If none does, it was a tap on the glass, and nobody ever hears it.
const KEPT_BACK = 1, UNSURE = 2;                             // how: from before that even, and so late for no fault of the line; and that
class Ear {
  constructor(rate, say) {
    this.say = say; this.step = rate / RATE; this.at = 0;
    this.a = this.b = this.c = this.d = 0;                   // the last four samples, to draw a curve through
    const w = Math.tan(Math.PI * 80 / rate), q = 1 / (1 + Math.SQRT2 * w + w * w);   // rumble is below 80 Hz, voices above
    this.f = [q, 2 * (w * w - 1) * q, (1 - Math.SQRT2 * w + w * w) * q]; this.x1 = this.x2 = this.y1 = this.y2 = 0;
    this.low = new Float32Array(480); this.six = this.sir = 0; this.k6 = 0; this.kl = 320;   // the same at 8000 a second
    this.looks = [new Look(), new Look()];                   // at that, and at what is played
    this.q = 0; this.sending = false; this.maybe = false;
    this.game = 0; this.gameFor = 0;
    this.reset();
  }
  reset() {
    if (this.sending || this.maybe) this.say(null, this.q + 1, 0, 0);
    this.gate = new Gate(this.gate); this.piece = new Float32Array(PIECE); this.past = [];
    this.k = this.sum = this.ref = 0; this.g = this.gate.gain; this.level = -90;
    this.sending = this.maybe = this.heard = this.loud = false; this.tries = this.still = this.cool = 0;
  }
  // The microphone was off for this many samples. The numbers go on, so that everybody knows how long it was.
  skip(n) { this.off = (this.off || 0) + n / this.step; while (this.off >= PIECE) { this.off -= PIECE; this.q = (this.q + 1) % COUNT; } }
  push(mic, out) {
    const f = this.f;
    for (let i = 0; i < mic.length; i++) {
      const x = mic[i], y = f[0] * (x - 2 * this.x1 + this.x2) - f[1] * this.y1 - f[2] * this.y2;
      this.x2 = this.x1; this.x1 = x; this.y2 = this.y1; this.y1 = y;
      this.a = this.b; this.b = this.c; this.c = this.d; this.d = y;
      while (this.at < 1) { this.put(curve(this.a, this.b, this.c, this.d, this.at), out ? out[i] : 0); this.at += this.step; }
      this.at -= 1;
    }
  }
  put(v, r) {
    this.piece[this.k++] = v; this.sum += v * v; this.ref += r * r;
    this.six += v; this.sir += r;
    if (++this.k6 === 6) { this.low[this.kl++] = this.six / 6; this.looks[0].put(this.six / 6); this.looks[1].put(this.sir / 6); this.six = this.sir = this.k6 = 0; }
    if (this.k % HOP) return;
    const level = dB(this.sum / HOP), g = this.gate, up = level > g.bar - 6;
    // The game's own bangs come out of the same loudspeaker as the voices.
    if (this.gameFor > 0) this.gameFor--; else this.game = 0;
    this.heard = g.hop(level, dB(this.ref / HOP), dB(this.game), !g.open && up && hums(this.low), this.looks[0].read(), this.looks[1].read()) || this.heard;
    this.loud = this.loud || up;
    if (this.air) this.air(this.low.subarray(320), ((this.q + 1) * PIECE + this.k) / 48, this.game);
    this.low.copyWithin(0, 160); this.kl = 320;
    this.level = Math.max(this.level, level); this.sum = this.ref = 0;
    // As loud as everybody else, but slowly: nobody should hear it being done.
    const to = this.g + within(g.gain - this.g, -0.02 * this.g, 0.006 * this.g), d = (to - this.g) / HOP;
    for (let i = this.k - HOP, a = this.g; i < this.k; i++) this.piece[i] = soft(this.piece[i] * (a += d));
    this.g = to;
    if (this.k === PIECE) this.finish();
  }
  finish() {
    const q = this.q = (this.q + 1) % COUNT, one = { pcm: this.piece, q, level: this.level };
    if (this.heard) {
      if (!this.sending && !this.maybe) this.before(0);
      this.sending = true; this.maybe = false;
      this.say(one.pcm, q, one.level, 0);
    } else if (this.sending) { this.sending = false; this.say(null, q, 0, 0); this.keep(one); }
    else if (this.maybe) {
      this.still = this.loud ? 0 : this.still + 1;
      if (this.still < 4 && ++this.tries < 12) this.say(one.pcm, q, one.level, UNSURE);
      else { this.maybe = false; this.cool = this.still < 4 ? 12 : 0; this.say(null, q, 0, 0); this.keep(one); }   // a noise that goes on is not tried again at once
    } else if (this.loud && --this.cool < 0) {
      this.before(UNSURE); this.maybe = true; this.tries = this.still = 0;
      this.say(one.pcm, q, one.level, UNSURE);
    } else this.keep(one);
    this.piece = this.spare || new Float32Array(PIECE); this.spare = null;
    this.heard = this.loud = false; this.k = 0; this.level = -90;
  }
  // Two pieces are always at hand: a word begins with less than what gives it away.
  keep(one) { this.past.push(one); if (this.past.length > 2) this.spare = this.past.shift().pcm; }
  before(how) { for (const p of this.past) this.say(p.pcm, p.q, p.level, KEPT_BACK | how); this.past = []; }
}
const curve = (a, b, c, d, t) => b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
const soft = v => { const m = Math.abs(v); return m < 0.7 ? v : Math.sign(v) * (0.7 + 0.29 * Math.tanh((m - 0.7) / 0.29)); };

// What one person said, on its way to the loudspeaker. Packets come in fits and starts: phones
// are busy drawing, and lines stall. So everything is played a little later than it could be,
// by as much as packets have been late lately (`target`). That changes all the time, and the
// time is lost or made up for without anybody hearing it. Between words there is nothing to
// hear anyway. And a voice repeats itself, from one beat of the vocal cords to the next, so with
// one beat more or less it is a little slower or faster and still has the same pitch. If there
// is nothing left to play in the middle of a word, the last beat goes on, and dies away.
//
// All of it is counted in samples since the microphone was switched on, over there. `r` is
// what is played next, `w` is how far it has arrived, and `t` is now.
const LONG = 96000, BLOCK = 240, FADE = 240;                 // two seconds are kept, and looked at 5 ms at a time
const QUICKEST = 120, SLOWEST = 720;                         // the beats of a voice: from 400 to 66 a second
const MOST = 0.4 * RATE, STUCK = 0.6 * RATE;                 // the most that is kept in hand; and so far behind, the rest is given up
const FIX = new Float32Array(80), MOVE = new Float32Array(80 + SLOWEST / 6);
class Queue {
  constructor() {
    this.buf = new Float32Array(LONG); this.calm = new Uint8Array(LONG / BLOCK);
    this.now = 'quiet'; this.r = this.w = 0; this.stop = -1; this.sure = false; this.later = [];
    this.t = this.came = this.since = 0; this.hush = false; this.top = -12;
    // How late were the last packets, and when was that? And how often was the latest one of
    // half a second how late, in steps of 10 ms? To begin with that is a guess.
    this.late = new Float64Array(128); this.at = new Float64Array(128).fill(-1e12); this.k = 0; this.base = 0;
    this.often = new Float64Array(64).fill(1 / 12, 0, 12); this.worst = this.some = this.seen = 0;
    this.target = PIECE + 0.12 * RATE;
    // The next few milliseconds, ready to go, and the last four samples of them.
    this.seg = new Float32Array(SLOWEST + 480); this.n = this.i = 0; this.x = new Float32Array(4); this.p = 1;
    this.vol = 0; this.wait = 0; this.quick = false;
    this.beat = SLOWEST; this.loop = new Float32Array(SLOWEST); this.ph = 0; this.g = 0; this.dying = 0; this.edge = 0;
    this.dry = this.made = this.cut = 0;                     // for the curious: how often it ran dry, and how much was made up or left out
  }

  // ---------------- In ----------------
  add(pcm, q, how) { this.learn(this.t - q * PIECE - PIECE, how & KEPT_BACK); this.came = this.t; this.place(pcm, q, how); }
  end(q) { this.place(null, q, 0); }
  // `late` by itself says nothing, the clocks are not the same. The quickest of the last few seconds sets the time.
  learn(late, early) {
    const k = this.k = (this.k + 1) % 128;
    this.late[k] = late; this.at[k] = this.t;
    let base = late;
    for (let i = 0; i < 128; i++) if (this.t - this.at[i] < 5 * RATE && this.late[i] < base) base = this.late[i];
    this.base = base;
    if (early) return;
    this.worst = Math.max(this.worst, late - base);
    if (++this.some < 12) return;
    const keep = Math.min(0.97, 1 - 1 / (this.seen++ + 4)), o = this.often;
    for (let i = 0; i < 64; i++) o[i] *= keep;
    o[Math.min(63, Math.floor(this.worst / 480))] += 1 - keep;
    this.worst = this.some = 0;
    let sum = 0, i = 63;
    while (i > 0 && (sum += o[i]) < 0.05) i--;
    this.target = Math.min(MOST, PIECE + (i + 1) * 480);
  }
  // Behind the others. When they stopped and started again, the new words wait until the old ones are over.
  place(pcm, q, how) {
    const from = q * PIECE, b = this.buf;
    if (this.later.length || (pcm && this.now !== 'quiet' && (this.stop >= 0 ? from >= this.stop : from > this.w))) {
      if (this.stop < 0) this.stop = this.w;
      if (this.later.length < 75) this.later.push([pcm, q, how]);
      // Something was lost on the way, and that before it was sure that this is a word. Now it is. Or it was nothing.
      if (!this.sure) { if (!pcm) this.over(); else if (!(how & UNSURE)) this.sure = true; }
      return;
    }
    if (!pcm) {
      if (this.now === 'quiet' || from < this.w) return;
      if (this.sure) this.stop = from; else this.over();     // it was nothing
      return;
    }
    if (this.now === 'quiet') {
      this.now = 'waiting'; this.since = this.t; this.r = this.w = from; this.stop = -1; this.sure = false; this.wait = 0; this.vol = 0;
      for (let i = from - SLOWEST * 3; i < from; i++) b[(i + LONG) % LONG] = 0;
    } else if (from < this.w) return;                        // had it already
    b.set(pcm, from % LONG); this.w = from + PIECE;
    for (let p = from % LONG, e = p + PIECE; p < e; p += BLOCK) { let sum = 0; for (let i = p; i < p + BLOCK; i++) sum += b[i] * b[i]; const l = dB(sum / BLOCK); this.top = Math.max(l, this.top - 0.02, -30); this.calm[p / BLOCK] = l < this.top - 28 ? 1 : 0; }
    if (this.w - this.r > LONG - PIECE * 2) { this.cut += PIECE; this.r += PIECE; this.vol = 0; }
    if (!(how & UNSURE)) this.sure = true;
  }
  over() {
    this.now = 'quiet';
    const l = this.later; this.later = [];
    for (const [pcm, q, how] of l) this.place(pcm, q, how);
  }

  // ---------------- Out ----------------
  // Adds `n` samples to `out`, at `step` of ours for each of theirs. True while there is a voice.
  mix(out, n, step) {
    if (this.now === 'quiet') return false;
    const x = this.x;
    for (let i = 0; i < n; i++) {
      for (; this.p >= 1; this.p--) {
        if (this.i >= this.n) { this.i = 0; this.make(); }
        x[0] = x[1]; x[1] = x[2]; x[2] = x[3]; x[3] = this.seg[this.i++];
      }
      out[i] += curve(x[0], x[1], x[2], x[3], this.p);
      this.p += step;
    }
    return this.now === 'talking' || (this.now === 'holding' && this.g > 0);
  }
  make() {
    const have = this.w - this.r, over = this.t - this.r - this.base - (this.hush ? 0 : this.target);   // later than it has to be, by this much
    if (this.now === 'quiet') { this.none(); return; }
    if (this.now === 'waiting') {
      if (!this.sure && this.t - this.since > RATE) this.over();
      if (!this.sure || (over < 0 && this.stop < 0)) { this.none(); return; }
      this.now = 'talking';
      // The quiet before the first sound does not have to be played if it is late.
      this.r += within(Math.floor(over / BLOCK), 0, Math.max(0, this.ahead() - 2)) * BLOCK;
      this.take(BLOCK); return;
    }
    if (this.now === 'holding') { if (have > FADE) this.back(); else this.hold(); return; }
    if (have <= 0) {
      if (this.stop >= 0 && this.r >= this.stop) { this.over(); this.none(); } else { this.begin(); this.hold(); }
      return;
    }
    // The line was stuck and everything came at once: on to what is being said now.
    if (over > STUCK && have > FADE * 4) { const far = Math.min(have - FADE * 3, Math.floor(over)); this.cut += far; this.jump(far); return; }
    this.wait -= this.n;
    if (this.wait <= 0 && have > SLOWEST + 480 && (over > 480 || over < -480)) {
      const calm = this.ahead();
      if (calm > 5) { this.jump(over > 0 ? Math.min(Math.floor(over), (calm - 3) * BLOCK) : -Math.min(Math.floor(-over), FADE)); return; }
      this.quick = over > (this.quick ? 0.06 : 0.1) * RATE;
      if (this.quick || over < -0.02 * RATE) {
        const way = over > 0 ? 1 : -1, [far, like] = this.find(this.r, way, 480);
        if (like > (over > 0.25 * RATE ? 0.6 : 0.85)) { this.jump(way * far); this.wait = (over > 0.25 * RATE ? 0.02 : 0.05) * RATE; return; }
        this.wait = 480;                                     // no beat to be found just here
      }
    }
    this.take(Math.min(BLOCK, have));
  }
  none() { this.seg.fill(0, 0, 48); this.n = 48; }
  // How many quiet blocks are there from here on?
  ahead() { let n = 0; for (let p = Math.floor(this.r / BLOCK) * BLOCK; p + BLOCK * 2 <= this.w && this.calm[p % LONG / BLOCK]; p += BLOCK) n++; return n; }
  // Just as it is, and no clicks: it comes up at the start, and goes down where it ends.
  take(n) {
    const b = this.buf, s = this.seg, last = this.stop >= 0 && this.r + n >= this.stop;
    for (let i = 0; i < n; i++) { this.vol = last ? Math.max(0, this.vol - 1 / n) : Math.min(1, this.vol + 1 / FADE); s[i] = b[(this.r + i) % LONG] * this.vol; }
    this.r += n; this.n = n;
  }
  // `far` ahead of here, or back: one turns into the other on the way.
  jump(far) {
    const b = this.buf, s = this.seg, n = within(Math.abs(far), FADE, 480);
    for (let i = 0; i < n; i++) { const f = i / n; s[i] = b[(this.r + i) % LONG] * (1 - f) + b[(this.r + far + i + LONG) % LONG] * f; }
    this.r += far + n; this.n = n;
  }
  // Nothing left, in the middle of a word: its last beat, over and over, for as long as anybody would believe it.
  begin() {
    const b = this.buf, r = this.r + LONG, [far, like] = this.find(this.r - 480, -1, 480), L = this.beat = like > 0.5 ? far : SLOWEST;
    for (let i = 0; i < L; i++) { const f = Math.max(0, (i - L + 96) / 96); this.loop[i] = b[(r - L + i) % LONG] * (1 - f) + b[(r - L * 2 + i) % LONG] * f; }
    this.edge = b[(r - 1) % LONG] - b[(r - L - 1) % LONG];
    this.dying = 1 / ((like > 0.5 ? 0.12 : 0.04) * RATE);
    this.ph = 0; this.g = this.vol; this.now = 'holding'; this.dry++;
  }
  hold() {
    if (this.g <= 0) {
      if ((this.stop >= 0 && this.w >= this.stop) || this.t - this.came > RATE) this.over();
      this.none(); return;
    }
    for (let i = 0; i < 48; i++) this.seg[i] = this.more() + this.edge * (1 - i / 48);
    this.edge = 0; this.n = 48; this.made += 48;
  }
  more() { const v = this.g * this.loop[this.ph]; this.ph = (this.ph + 1) % this.beat; this.g = Math.max(0, this.g - this.dying); return v; }
  // There it is again. The beat goes on until it fits what comes now.
  back() {
    const b = this.buf, s = this.seg;
    let at = 0;
    if (this.g > 0.05) for (let d = 0, best = -1e9; d < this.beat; d += 4) { let sum = 0; for (let i = 0; i < FADE; i += 4) sum += this.loop[(this.ph + d + i) % this.beat] * b[(this.r + i) % LONG]; if (sum > best) { best = sum; at = d; } }
    for (let i = 0; i < at; i++) s[i] = this.more();
    for (let i = 0; i < FADE; i++) { const f = i / FADE; s[at + i] = this.more() * (1 - f) + b[(this.r + i) % LONG] * f; }
    this.r += FADE; this.n = at + FADE; this.made += at; this.vol = 1; this.now = 'talking'; this.wait = 960;
  }
  // How far on from `at` (or back) does it sound the most like this again, and how much alike?
  // First roughly, at 8000 samples a second, and then to the sample.
  find(at, way, n) {
    const b = this.buf, N = n / 6, lo = QUICKEST / 6, hi = SLOWEST / 6, a = FIX, c = MOVE;
    const thin = (from, to, len) => { for (let i = 0, p = from + LONG; i < len; i++) { let v = 0; for (let j = 0; j < 6; j++) v += b[p++ % LONG]; to[i] = v; } };
    thin(at, a, N); thin(way > 0 ? at : at - SLOWEST, c, N + hi);
    let aa = 1e-6, like = -1, far = lo;
    for (let i = 0; i < N; i++) aa += a[i] * a[i];
    for (let l = lo; l <= hi; l++) {
      const o = way > 0 ? l : hi - l; let ab = 0, cc = 1e-6;
      for (let i = 0; i < N; i++) { const v = c[o + i]; ab += a[i] * v; cc += v * v; }
      const r = ab / Math.sqrt(aa * cc); if (r > like) { like = r; far = l; }
    }
    const mid = far * 6; let best = -1e9;
    for (let l = Math.max(QUICKEST, mid - 5); l <= Math.min(SLOWEST, mid + 5); l++) {
      let ab = 0, cc = 1e-6;
      for (let i = 0; i < n; i += 3) { const v = b[(at + way * l + i + LONG) % LONG]; ab += b[(at + i + LONG) % LONG] * v; cc += v * v; }
      const r = ab / Math.sqrt(cc); if (r > best) { best = r; far = l; }
    }
    return [far, like];
  }
}

// Everybody at once. `hush`: the screen in front of this phone is playing that voice, so
// the phone does not. It only has to know what is in the air, for its microphone's sake.
class Mouth {
  constructor(rate) { this.step = RATE / rate; this.people = new Map(); this.t = 0; }
  add(who, pcm, q, hush, how = 0) {
    let p = this.people.get(who);
    if (!p) this.people.set(who, p = new Queue());
    p.t = this.t;
    if (pcm) { p.hush = !!hush; p.add(pcm, q, how); } else p.end(q);
  }
  // `out` is for the loudspeaker, `air` is that and the rest.
  mix(out, air) {
    out.fill(0); if (air) air.fill(0);
    let any = false, more = false;
    for (const p of this.people.values()) {
      p.t = this.t;
      if (!p.hush) any = p.mix(out, out.length, this.step) || any;
      else if (air) more = p.mix(air, air.length, this.step) || more;
    }
    this.t += out.length * this.step;
    if (any) for (let i = 0; i < out.length; i++) out[i] = soft(out[i]);
    if (air && any) for (let i = 0; i < out.length; i++) air[i] += out[i];
    return any || more;
  }
  // For the curious: who is played how much later than they could be, how often there was nothing
  // left to play, and how much was made up or left out because of that. In milliseconds.
  how() { return [...this.people].map(([who, p]) => [who, Math.round(p.target / 48), p.dry, Math.round(p.made / 48), Math.round(p.cut / 48)]); }
}

if (typeof registerProcessor === 'function') {
  // Input 0 is the microphone, input 1 what is being played. The output is silence:
  // a browser only runs what leads somewhere.
  registerProcessor('tp-ear', class extends AudioWorkletProcessor {
    constructor() {
      super();
      this.live = true; this.on = false; this.to = null; this.was = false; this.shared = false; this.n = this.sent = 0;
      this.ear = new Ear(sampleRate, (pcm, q, level, how) => { if (this.to) this.to.postMessage({ pcm, q, level, how }, pcm ? [pcm.buffer] : []); });
      this.ear.q = Math.floor(Date.now() / 1000 * RATE / PIECE) % COUNT;   // so that they go on where they were when the page is opened again
      // All that the microphone hears, at 8000 samples a second and 100 ms at a time, for voice-worker.js, which looks for people in this room.
      // Not what it hears while the game is loud: others hear that as well, wherever they are.
      this.low = new Float32Array(800); this.k = 0;
      this.ear.air = (low, at, game) => {
        if (game > 1e-5) this.low.fill(0, this.k, this.k + 160); else this.low.set(low, this.k);
        if ((this.k += 160) < 800) return;
        this.k = 0;
        if (this.to) { this.to.postMessage({ low: this.low, at }, [this.low.buffer]); this.low = new Float32Array(800); }
      };
      this.port.onmessage = e => {
        const d = e.data;
        if (d.to) { this.to = d.to; d.to.postMessage({ hi: 1 }); }
        if (d.round) this.to = this.port;                    // by way of the page, then
        if (d.on !== undefined && d.on !== this.on) { this.on = d.on; this.ear.reset(); this.tell(); }
        if (d.shared !== undefined) this.shared = d.shared;
        if (d.game !== undefined) { this.ear.game = d.game; this.ear.gameFor = 12; }
        if (d.bye) this.live = false;
      };
    }
    // For the curious: how much of the time it was sending, and what comes back out of the loudspeaker here: how much later, how loud, and if any.
    report() { const g = this.ear.gate; this.port.postMessage({ ear: { sent: Math.round(100 * this.sent / this.n), late: g.lag * 20, leak: Math.round(g.leak), clean: g.clean } }); }
    tell() { const now = this.on && this.ear.sending; if (now !== this.was) { this.was = now; this.port.postMessage(now); } }
    process(inp) {
      const mic = inp[0] && inp[0][0];
      if (this.on && mic) { this.ear.gate.shared = this.shared; this.ear.push(mic, inp[1] && inp[1][0]); this.tell(); if (this.was) this.sent++; if (++this.n % 700 === 0) this.report(); } else this.ear.skip(128);
      return this.live;
    }
  });
  // Output 0 is for the loudspeaker, output 1 for the ear: everything that is in the air.
  registerProcessor('tp-mouth', class extends AudioWorkletProcessor {
    constructor() {
      super();
      this.live = true; this.mouth = new Mouth(sampleRate); this.n = 0; this.told = true;
      this.off = this.least = 1e18; this.still = 0;          // by how much the clock on the wall is ahead of the sound
      const heard = e => { const d = e.data; if (d.gone !== undefined) this.mouth.people.delete(d.gone); else this.mouth.add(d.who, d.pcm, d.q, d.hush, d.how); };
      this.port.onmessage = e => {
        const d = e.data;
        if (d.from) { d.from.onmessage = heard; d.from.postMessage({ hi: 1 }); }
        else if (d.bye) this.live = false;
        else heard(e);
      };
    }
    process(inp, out) {
      if (this.mouth.mix(out[0][0], out[1] && out[1][0])) this.told = false;
      if (++this.n % 8 === 0) this.least = Math.min(this.least, Date.now() - currentTime * 1000);
      if (this.n % 700 === 0) {
        // The sound falls behind for good whenever the device could not keep up with it, and that is a crackle or a gap. (Seconds of it: the phone was put away.)
        const lost = this.least - this.off;
        if (this.n > 700 && lost > 4 && lost < 2000) this.still += lost;
        this.off = this.least; this.least = 1e18;
        if (!this.told) { this.told = true; this.port.postMessage({ how: this.mouth.how(), still: Math.round(this.still) }); }
      }
      return this.live;
    }
  });
}
if (typeof module !== 'undefined') module.exports = { Gate, Ear, Queue, Mouth, hums, RATE, PIECE, HOP };
