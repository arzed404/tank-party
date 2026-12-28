'use strict';
// Speech to packets and packets to speech, with the Opus codec (vendor/opus.wasm). It
// has a thread of its own so that the game never waits for it. The microphone's pieces
// come in on one port and what was decoded goes out on another, straight from and to
// the sound thread (voice-worklet.js); only the finished packets pass through the page.
// Some browsers cannot give the sound thread a port. Both ends say hi on theirs, and if
// that does not arrive the page passes everything on instead.

const PIECE = 2880;                                          // 60 ms at 48 kHz
const ENCODER = { 4002: 16000, 4004: 1103, 4006: 1, 4010: 4, 4024: 3001 };   // bits a second, up to 8 kHz, variable, effort, it is speech
let m = null, enc = 0, pcm = 0, packet = 0, plain = 0, mouth = null;
const people = new Map();                                    // who -> their decoder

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

// A piece of what the person here said, or the news that they have stopped.
function said({ pcm: s, q, level, hi }) {
  if (hi) { postMessage({ hi: 'ear' }); return; }
  if (!m) return;
  if (!s) { postMessage({ say: `0,${q},` }); return; }
  const to = new Int16Array(m.memory.buffer, pcm, PIECE);
  for (let i = 0; i < PIECE; i++) to[i] = s[i] * 32767;
  const n = m.opus_encode(enc, pcm, PIECE, packet, 1500);
  if (n < 1) return;
  let text = '';
  for (const c of new Uint8Array(m.memory.buffer, packet, n)) text += String.fromCharCode(c);
  postMessage({ say: `${Math.max(1, Math.round(level + 91))},${q},${btoa(text)}` });
}

// A packet from somebody else, or the news that they have stopped. (`hush`: it is not to be
// heard here, the screen in this room plays it.)
function heard({ who, q, data, hush }) {
  if (!data) { mouth.postMessage({ who, pcm: null, q }); return; }
  let dec = people.get(who);
  if (!dec) { dec = m.malloc(m.opus_decoder_get_size(1)); m.opus_decoder_init(dec, 48000, 1); people.set(who, dec); }
  const text = atob(data);
  if (text.length > 1500) return;
  const to = new Uint8Array(m.memory.buffer, packet, text.length);
  for (let i = 0; i < text.length; i++) to[i] = text.charCodeAt(i);
  const n = m.opus_decode(dec, packet, text.length, plain, 5760, 0);
  if (n < 1) return;
  const s = new Float32Array(n), from = new Int16Array(m.memory.buffer, plain, n);
  for (let i = 0; i < n; i++) s[i] = from[i] / 32768;
  mouth.postMessage({ who, pcm: s, q, hush }, [s.buffer]);
}
function gone(who) { const dec = people.get(who); if (dec) m.free(dec); people.delete(who); mouth.postMessage({ gone: who }); }

onmessage = e => {
  const d = e.data;
  if (d.start) {
    const { ear, out } = d.start;
    if (ear) ear.onmessage = e => said(e.data);
    if (out) out.onmessage = () => postMessage({ hi: 'mouth' });
    start(d.start).then(() => postMessage({ ready: 1 }), err => postMessage({ fail: String((err && err.message) || err) }));
  } else if (d.round) mouth = { postMessage: (play, give) => postMessage({ play }, give || []) };
  else if (d.said) said(d.said);
  else if (!m) return;
  else if (d.gone !== undefined) gone(d.gone);
  else { try { heard(d); } catch (err) {} }                   // not a packet at all: nothing to play
};
