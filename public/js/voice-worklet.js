'use strict';
// The half of the voice chat that runs on the sound thread, where a busy moment in
// the game cannot make it stutter. One end listens to the microphone and picks out
// the talking (`Ear`), the other plays what everybody else said (`Mouth`). Speech
// travels in pieces of 60 ms at 48 kHz. Turning those into packets and back is the
// work of voice-worker.js, which is wired straight to both ends.

const RATE = 48000, HOP = 960, PIECE = HOP * 3;             // 20 ms, and the 60 of a piece
const COUNT = 4096;                                          // pieces are numbered round and round
const dB = power => 10 * Math.log10(power + 1e-9);
const within = (v, a, b) => (v < a ? a : v > b ? b : v);

// Is this somebody talking? Decided 50 times a second, from how loud it is and whether
// there is a voice in it. Three things must not be mistaken for it. The noise of the
// room is the least there has been for a while. A finger on the glass, a fan or a bang
// has no hum in it, and a vowel does. And what is played here, or by the screen in front
// of this phone, comes back in through the microphone, on some phones hardly and in some
// rooms a lot. Its ups and downs give it away: they are those of what was played a moment
// before. They tell how much later it comes (`lag`) and how much of it there is (`leak`),
// and whoever talks over it has to be louder than that. With earphones it is nothing, and
// to begin with the browser is trusted to have taken most of it away.
const LATE = 40, SPAN = 100, KEPT = 160;                     // within 0.8 s; two seconds of the microphone, three of what was played
class Gate {
  constructor(old) {
    this.mic = new Float32Array(SPAN).fill(-36); this.out = new Float32Array(KEPT).fill(-90);
    this.m = this.mm = 0; this.o = new Float64Array(LATE); this.oo = new Float64Array(LATE); this.mo = new Float64Array(LATE);
    this.lag = old ? old.lag : -1; this.leak = old ? old.leak : -24; this.speech = old ? old.speech : -26;
    this.tail = -90; this.seen = 0; this.n = 200; this.hits = 0; this.hums = 0; this.long = 0; this.hold = 0; this.steady = 0;
    this.bar = -25; this.open = false; this.shared = false;
  }
  said(back) { return this.mic[(this.n - back + SPAN * 4) % SPAN]; }
  played(back) { return this.out[(this.n - back + KEPT) % KEPT]; }

  // How alike are the two over the last seconds, and at which distance the most?
  compare(mic, room) {
    const w = 0.013, x = Math.max(mic, room + 3, -60) + 40;
    this.m += w * (x - this.m); this.mm += w * (x * x - this.mm);
    for (let l = 0; l < LATE; l++) { const y = Math.max(this.played(l), -60) + 40; this.o[l] += w * (y - this.o[l]); this.oo[l] += w * (y * y - this.oo[l]); this.mo[l] += w * (x * y - this.mo[l]); }
    if (++this.seen < 60 || this.n % 5) return;
    let best = 0, at = 0;
    for (let l = 0; l < LATE; l++) { const r = (this.mo[l] - this.m * this.o[l]) / Math.sqrt((this.mm - this.m * this.m + 1) * (this.oo[l] - this.o[l] * this.o[l] + 1)); if (r > best) { best = r; at = l; } }
    if (best > 0.65) {
      // That is it, then. How much of it there is: the middle one of the loud moments.
      const d = []; let top = -90;
      for (let i = 0; i < SPAN; i++) top = Math.max(top, this.played(i + at));
      for (let i = 0; i < SPAN; i++) { const y = this.played(i + at); if (y > top - 15 && y > -50) d.push(this.said(i) - y); }
      if (d.length > 9) { d.sort((a, b) => a - b); this.lag = at; this.leak += 0.35 * (within(d[d.length >> 1], -50, 15) - this.leak); }
    } else if (best < 0.4 && this.seen > 120 && this.leak > this.m - this.o[0] - 8) this.leak -= 0.6;   // somebody is talking, and it is not what is played
  }
  // And over the last half second: is the microphone only doing again what was played?
  echoes(want) {
    const N = 26, from = this.lag < 0 ? 0 : Math.max(0, this.lag - 2), to = this.lag < 0 ? LATE - 1 : Math.min(LATE - 1, this.lag + 2);
    let best = 0, by = 0;
    for (let l = from; l <= to; l++) {
      let a = 0, b = 0, aa = 0, bb = 0, ab = 0, d = 0, w = 0;
      for (let i = 0; i < N; i++) { const x = Math.max(this.said(i), -60), y = Math.max(this.played(i + l), -60); a += x; b += y; aa += x * x; bb += y * y; ab += x * y; if (y > -45) { d += x - y; w++; } }
      const r = (ab - a * b / N) / Math.sqrt((aa - a * a / N + N) * (bb - b * b / N + N));
      if (r > best && w > 2) { best = r; by = d / w; }
    }
    if (best < want || by > 15) return false;
    if (this.lag >= 0) this.leak += 0.5 * Math.max(0, by - this.leak);
    return true;
  }
  hop(mic, out, hum) {
    const n = ++this.n;
    this.mic[n % SPAN] = mic; this.out[n % KEPT] = out;
    let room = 0, near = -90, loud = -90, now = -90;
    for (let i = 0; i < SPAN; i++) room = Math.min(room, this.mic[i]);
    for (let i = 0; i < 10; i++) near = Math.max(near, this.said(i));
    for (let i = 0; i < LATE; i++) loud = Math.max(loud, this.played(i));
    for (let i = 0; i < 5; i++) now = Math.max(now, this.played(i));
    const air = loud > -55;                                  // something is played, or was a moment ago

    let bar = Math.max(Math.min(room, -36) + 11, -50), stay = bar - 5;
    if (air) this.compare(mic, room);
    // A loud moment of theirs, and nothing like it has come back in all the time it could have
    // taken: then there is less of it than was thought, or none, as with headphones on.
    const was = this.played(LATE - 1);
    if (was > -45) {
      let high = -90;
      for (let i = 0; i < LATE; i++) high = Math.max(high, this.said(i));
      const less = was + this.leak - 4 - high;
      if (less > 0) this.leak = Math.max(-50, this.leak - 0.2 * less);
    }
    // What would be back in the microphone by now, dying away as it does in a room.
    let back = loud;
    if (this.lag >= 0) { back = -90; for (let i = Math.max(0, this.lag - 4); i <= this.lag + 2; i++) back = Math.max(back, this.played(i)); }
    this.tail = Math.max(back, this.tail - 1.5);
    if (this.lag < 0) {
      // Not known yet. Learn from the quieter third: that is what comes back alone, without anybody talking.
      this.steady = now > -55 && now > loud - 12 ? this.steady + 1 : 0;
      if (this.steady > 15) this.leak = within(this.leak + (near - loud > this.leak ? 0.12 : -0.23), -50, 12);
    } else {
      // It is never missing, either. A moment much quieter than it should be says there is less of it.
      const p = this.played(this.lag), least = Math.min(p, this.played(this.lag + 1), this.played(Math.max(0, this.lag - 1))) + this.leak - mic;
      if (p > -45 && mic < p + this.leak) this.leak -= 0.12;
      if (least + mic - this.leak > -45 && least > 8) this.leak -= 0.15 * (least - 8);
      this.leak = Math.max(this.leak, -50);
    }
    if (this.tail > -55) { bar = Math.max(bar, this.tail + this.leak + 7); stay = Math.max(stay, this.tail + this.leak + 5); }
    this.bar = bar;

    const over = mic > bar;
    this.hits = (this.hits << 1 | (over ? 1 : 0)) & 65535;
    this.hums = (this.hums << 1 | (over && hum ? 1 : 0)) & 255;
    this.long = over ? this.long + 1 : Math.max(0, this.long - 3);
    // In front of a screen that plays the voices, somebody across the room is not the one to send.
    const far = this.shared && mic < this.speech - 13;
    if (far && over && hum && !air) this.speech -= 0.12;
    if (!this.open) {
      if (!far && ones(this.hits & 15) > 2 && (ones(this.hums) > 1 || this.long > 45) && !(air && ((ones(this.hits) < 6 && mic < this.tail + this.leak + 14) || this.echoes(0.8)))) { this.open = true; this.hold = 22; }
    } else if (mic > stay && !(air && this.echoes(0.9))) this.hold = 22;
    else if (--this.hold <= 0) { this.open = false; this.hits = this.hums = this.long = 0; }

    if (this.open && mic > bar + 3) this.speech += (mic - this.speech) * (mic > this.speech ? 0.08 : 0.01);
    return this.open;
  }
  // Everybody about as loud as everybody else, whatever their phone makes of them.
  get gain() { return 10 ** (within(-17 - this.speech, -8, 18) / 20); }
}
const ones = v => { let n = 0; for (; v; v >>= 1) n += v & 1; return n; };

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

// Microphone in, pieces of speech out: say(samples, number, loudness), and with no
// samples when that was all for now. Nothing leaves while nobody is talking.
class Ear {
  constructor(rate, say) {
    this.say = say; this.step = rate / RATE; this.at = 0;
    this.a = this.b = this.c = this.d = 0;                   // the last four samples, to draw a curve through
    const w = Math.tan(Math.PI * 110 / rate), q = 1 / (1 + Math.SQRT2 * w + w * w);   // thumps are below 110 Hz, voices above
    this.f = [q, 2 * (w * w - 1) * q, (1 - Math.SQRT2 * w + w * w) * q]; this.x1 = this.x2 = this.y1 = this.y2 = 0;
    this.low = new Float32Array(480); this.six = 0; this.k6 = 0; this.kl = 320;   // the same at 8000 a second
    this.q = 0; this.sending = false;
    this.game = 0; this.gameFor = 0;
    this.reset();
  }
  reset() {
    if (this.sending) this.say(null, this.q, 0);
    this.gate = new Gate(this.gate); this.piece = new Float32Array(PIECE); this.past = [];
    this.k = this.sum = this.ref = 0; this.g = this.gate.gain; this.level = -90;
    this.sending = this.heard = false;
  }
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
    this.six += v;
    if (++this.k6 === 6) { this.low[this.kl++] = this.six / 6; this.six = this.k6 = 0; }
    if (this.k % HOP) return;
    const level = dB(this.sum / HOP), g = this.gate;
    // The game's own bangs come out of the same loudspeaker as the voices.
    if (this.gameFor > 0) this.gameFor--; else this.game = 0;
    this.heard = g.hop(level, dB(this.ref / HOP + this.game), !g.open && level > g.bar - 6 && hums(this.low)) || this.heard;
    this.low.copyWithin(0, 160); this.kl = 320;
    this.level = Math.max(this.level, level); this.sum = this.ref = 0;
    const to = this.g + within(g.gain - this.g, -0.02 * this.g, 0.02 * this.g), d = (to - this.g) / HOP;
    for (let i = this.k - HOP, a = this.g; i < this.k; i++) this.piece[i] = soft(this.piece[i] * (a += d));
    this.g = to;
    if (this.k === PIECE) this.finish();
  }
  finish() {
    const on = this.heard, q = this.q = (this.q + 1) % COUNT, one = { pcm: this.piece, q, level: this.level };
    if (on) {
      // It is a vowel that opens the gate. What the word began with is in the pieces before it.
      if (!this.sending) {
        let k = this.past.length - 1;
        while (k > 0 && this.past[k].level > this.gate.bar - 7) k--;
        for (; k >= 0 && k < this.past.length; k++) this.say(this.past[k].pcm, this.past[k].q, this.past[k].level);
        this.past = [];
      }
      this.say(one.pcm, q, one.level); this.piece = new Float32Array(PIECE);
    } else {
      if (this.sending) this.say(null, q, 0);
      this.past.push(one);
      this.piece = this.past.length > 4 ? this.past.shift().pcm : new Float32Array(PIECE);
    }
    this.sending = on; this.heard = false; this.k = 0; this.level = -90;
  }
}
const curve = (a, b, c, d, t) => b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
const soft = v => { const m = Math.abs(v); return m < 0.7 ? v : Math.sign(v) * (0.7 + 0.29 * Math.tanh((m - 0.7) / 0.29)); };

// What one person said, waiting for its turn. A connection delivers in fits and starts,
// so a little is kept in hand: more on a line that has run dry before, less on one that
// never does. Being behind is made up for by leaving out the quiet between the words, and
// by playing a touch faster.
const SOON = 0.05 * RATE, LATEST = 0.35 * RATE, STUCK = 0.8 * RATE, EDGE = 0.005 * RATE;
class Queue {
  constructor() {
    this.buf = new Float32Array(HOP * 200); this.gaps = new Uint8Array(200); this.w = 0; this.r = 0; this.behind = false;
    this.now = 'quiet'; this.depth = SOON * 1.4; this.wait = 0; this.speed = 1; this.g = 0;
    this.last = -1; this.over = true; this.low = 1e9; this.left = 0; this.dry = 0; this.hush = false;
  }
  write(pcm, n) {
    const b = this.buf, L = b.length;
    for (let i = 0, sum = 0; i < n; i++) {
      const v = b[(this.w + i) % L] = pcm ? pcm[i] : 0;
      sum += v * v;
      if ((this.w + i) % HOP === HOP - 1) { this.gaps[((this.w + i) % L) / HOP | 0] = dB(sum / HOP) < -40 ? 1 : 0; sum = 0; }
    }
    this.w += n;
  }
  add(pcm, q) {
    // A pause while the last words are still being played is a part of what was said.
    if (this.now !== 'quiet') { const gap = (q - this.last - 1 + COUNT) % COUNT; if (gap && gap < 14) this.write(null, gap * PIECE); }
    this.last = q; this.over = false;
    if (this.now === 'quiet') { this.r = this.w; this.now = 'filling'; this.depth = Math.max(SOON, this.depth * 0.97); this.wait = this.hush ? 0 : this.depth; }
    this.write(pcm, pcm.length);
    // The line was stuck and everything came at once: skip to the end of it.
    if (this.w - this.r > STUCK) { this.r = this.w - this.depth - PIECE; this.g = 0; }
  }
  end(q) { this.over = true; this.last = q; }
  // Adds `n` samples to `out`, at `step` of ours for each of theirs. True while there is a voice.
  mix(out, n, step) {
    if (this.now === 'quiet') return false;
    if (this.now === 'filling') {
      this.wait -= n * step;
      if (this.wait > 0 && !this.over) return false;
      this.now = 'talking'; this.low = 1e9; this.left = 0; this.speed = 1; this.behind = false;
    }
    this.low = Math.min(this.low, this.w - this.r);
    if ((this.left += n * step) > RATE * 0.7) {
      this.behind = this.low > this.depth + 0.08 * RATE;
      this.speed = this.low > 0.2 * RATE ? 1.07 : this.low > this.depth + 0.03 * RATE ? 1.025 : this.low < 0.012 * RATE ? 0.985 : 1;
      this.left = 0; this.low = 1e9;
    }
    const b = this.buf, L = b.length, d = step * this.speed;
    for (let i = 0; i < n; i++) {
      const have = this.w - this.r;
      if (have < 3) {
        if (this.over) this.now = 'quiet';
        else { this.now = 'filling'; this.dry++; this.depth = Math.min(LATEST, this.depth * 1.5); this.wait = this.depth; }
        this.g = 0; break;
      }
      // No clicks: it comes up at the start, and down where there is nothing after it.
      this.g += within((have < EDGE + 3 ? 0 : 1) - this.g, -1 / EDGE, 1 / EDGE);
      const p = Math.floor(this.r), t = this.r - p;
      out[i] += this.g * curve(b[(p + L - 1) % L], b[p % L], b[(p + 1) % L], b[(p + 2) % L], t);
      const hop = Math.floor(this.r / HOP);
      this.r += d;
      if (this.behind && Math.floor(this.r / HOP) !== hop) while (this.gaps[(hop + 1) % 200] && this.gaps[Math.floor(this.r / HOP) % 200] && this.w - this.r > this.depth + PIECE) this.r += HOP;
    }
    return true;
  }
}

// Everybody at once. `hush`: the screen in front of this phone is playing that voice, so
// the phone does not. It only has to know what is in the air, for its microphone's sake.
class Mouth {
  constructor(rate) { this.step = RATE / rate; this.people = new Map(); }
  add(who, pcm, q, hush) {
    let p = this.people.get(who);
    if (!p) this.people.set(who, p = new Queue());
    if (pcm) { p.hush = !!hush; p.add(pcm, q); } else p.end(q);
  }
  // `out` is for the loudspeaker, `air` is that and the rest.
  mix(out, air) {
    out.fill(0); if (air) air.fill(0);
    let any = false, more = false;
    for (const p of this.people.values()) {
      if (!p.hush) any = p.mix(out, out.length, this.step) || any;
      else if (air) more = p.mix(air, air.length, this.step) || more;
    }
    if (any) for (let i = 0; i < out.length; i++) out[i] = soft(out[i]);
    if (air && any) for (let i = 0; i < out.length; i++) air[i] += out[i];
    return any || more;
  }
}

if (typeof registerProcessor === 'function') {
  // Input 0 is the microphone, input 1 what is being played. The output is silence:
  // a browser only runs what leads somewhere.
  registerProcessor('tp-ear', class extends AudioWorkletProcessor {
    constructor() {
      super();
      this.live = true; this.on = false; this.to = null; this.was = false; this.shared = false;
      this.ear = new Ear(sampleRate, (pcm, q, level) => { if (this.to) this.to.postMessage({ pcm, q, level }, pcm ? [pcm.buffer] : []); });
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
    tell() { const now = this.on && this.ear.sending; if (now !== this.was) { this.was = now; this.port.postMessage(now); } }
    process(inp) {
      const mic = inp[0] && inp[0][0];
      if (this.on && mic) { this.ear.gate.shared = this.shared; this.ear.push(mic, inp[1] && inp[1][0]); this.tell(); }
      return this.live;
    }
  });
  // Output 0 is for the loudspeaker, output 1 for the ear: everything that is in the air.
  registerProcessor('tp-mouth', class extends AudioWorkletProcessor {
    constructor() {
      super();
      this.live = true; this.mouth = new Mouth(sampleRate);
      const heard = e => { const d = e.data; if (d.gone !== undefined) this.mouth.people.delete(d.gone); else this.mouth.add(d.who, d.pcm, d.q, d.hush); };
      this.port.onmessage = e => {
        const d = e.data;
        if (d.from) { d.from.onmessage = heard; d.from.postMessage({ hi: 1 }); }
        else if (d.bye) this.live = false;
        else heard(e);
      };
    }
    process(inp, out) {
      this.mouth.mix(out[0][0], out[1] && out[1][0]);
      return this.live;
    }
  });
}
if (typeof module !== 'undefined') module.exports = { Gate, Ear, Queue, Mouth, hums, RATE, PIECE, HOP };
