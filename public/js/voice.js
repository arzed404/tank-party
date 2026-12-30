'use strict';
// Voice chat on this device: the microphone button, the panel behind it, and the sound.
//
// It is off until somebody here turns it on, every time the page is opened. Until then no
// microphone is asked for, nothing is loaded and nobody is heard. One tap joins in with the
// microphone on. The next one mutes it, and the others can still be heard.
//
// None of the sound comes through this thread. The microphone goes to the sound thread
// (voice-worklet.js), from there to the codec, which has a thread too (voice-worker.js),
// and what this page sees is finished packets. They travel down the line the game already
// has, to the page that runs it (voice-hub.js), and from there to the others. The codec's
// thread has a line of its own to the others besides, and plays whichever comes first.

const Voice = (() => {
  const able = !!(window.isSecureContext && navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.AudioContext && window.AudioWorkletNode && window.Worker && window.WebAssembly);
  const LET_GO = 15e3;                     // muted for this long, and the microphone is switched off altogether
  const LOUD = 0.55, LOW = 0.2;            // the game's own sound (fx.js), and that while somebody is talking

  let line = null, quick = null;           // text => { off it goes to the page that runs the game }; and the same for what is no use when it is late
  let codeOf = () => '';                   // the room everybody is in
  let way = '', ears = { p: [], k: [] };   // where the codec's own line can be reached, and whom it sends to (voice-worker.js)
  let mode = 'off';                        // off, listen, talk: what the person here wants
  let asking = false, live = false;        // the browser is asking about the microphone; what it hears is being sent
  let trouble = '', to = 'all', far = false, pad = false;
  let list = [], me = -1, box = false, sides = false;      // who is in, as the host tells it
  let talking = false;                     // the person here, right now
  const on = new Set(), hushed = new Set();                // others who are talking; and the ones this person does not want to hear

  // ---------------- The sound ----------------
  // The sound is started inside the tap that asked for it: phones allow it at no other time.
  let ctx = null, ear = null, mouth = null, worker = null, stream = null, src = null, letGo = 0, meter = 0, round = false;
  let played = [], still = 0, echo = null, short = new Map();   // for Details, at the bottom

  function open() {
    if (ctx) { wake(); return; }
    kind();
    const c = ctx = new AudioContext({ latencyHint: 'balanced' });
    wake();
    c.addEventListener('statechange', wake);               // a phone call takes the sound away for a while
    build(c).catch(e => { if (ctx === c) broken(e); });
  }
  function wake() { if (ctx && ctx.state !== 'running' && ctx.state !== 'closed' && !document.hidden) ctx.resume().catch(() => {}); }
  async function build(c) {
    await c.audioWorklet.addModule(`js/voice-worklet.js?v=${BUILD}`);
    if (ctx !== c) return;
    mouth = new AudioWorkletNode(c, 'tp-mouth', { numberOfInputs: 0, numberOfOutputs: 2, outputChannelCount: [1, 1] });
    ear = new AudioWorkletNode(c, 'tp-ear', { numberOfInputs: 2, numberOfOutputs: 1, outputChannelCount: [1] });
    mouth.connect(c.destination, 0); mouth.connect(ear, 1, 1); ear.connect(c.destination);
    const w = worker = new Worker(`js/voice-worker.js?v=${BUILD}`), m = mouth, codec = new URL('vendor/opus.wasm', location.href).href;
    const give = (to, what, pcm) => to.postMessage(what, pcm ? [pcm.buffer] : []), wired = new Set();
    // The two threads are wired straight to each other. Where that cannot be (some iPhones of
    // 2023) neither end says hi, and what they have for each other goes by way of this page.
    round = false;
    const wire = () => { if (ctx !== c || wired.size === 2 || round) return; round = true; ear.port.postMessage({ round: 1 }); w.postMessage({ round: 1 }); };
    ear.port.onmessage = ({ data: d }) => { if (d.ear) echo = d.ear; else if (typeof d === 'object') give(w, { said: d }, d.pcm); else { talking = d; duck(); paint(); } };
    m.port.onmessage = ({ data: d }) => { if (d.how) { played = d.how; still = d.still; } };
    w.onmessage = ({ data: d }) => {
      if (d.say) { if (line && live) (d.say.endsWith(',') ? line : quick)('v,' + d.say); }      // that they have stopped has to arrive
      else if (d.play) give(m.port, d.play, d.play.pcm);
      else if (d.way !== undefined) { way = d.way; say(); }
      else if (d.came) short = new Map(d.came);
      else if (d.near !== undefined) tell({ t: 'vn', n: d.near, d: d.d, q: d.q });              // heard somebody through the air
      else if (d.hi) wired.add(d.hi);
      else if (d.ready) setTimeout(wire, 1000);
      else if (d.fail && ctx === c) broken(d.fail);
    };
    w.onerror = e => { if (ctx === c) broken(e.message); };
    try {
      const a = new MessageChannel(), b = new MessageChannel();
      ear.port.postMessage({ to: a.port1 }, [a.port1]); m.port.postMessage({ from: b.port1 }, [b.port1]);
      w.postMessage({ start: { codec, ear: a.port2, out: b.port2 } }, [a.port2, b.port2]);
    } catch (e) { w.postMessage({ start: { codec } }); }
    plug(); own();
  }
  // The codec's own line: opened as soon as there is anybody to talk to who is not in this
  // room. It needs to know who is who there, and leaves out whom this person has muted.
  const secret = able ? [...crypto.getRandomValues(new Uint8Array(15))].map(b => b.toString(16).padStart(2, '0')).join('') : '';
  function own(again) {
    if (!worker) return;
    const away = list.filter(r => r.n !== me && !r.near);
    worker.postMessage({ names: away.filter(r => r.way && !hushed.has(r.n)).map(r => [r.way, r.n]), ears, others: list.filter(r => r.way && r.n !== me).map(r => r.way) });
    if (line && away.length && codeOf()) worker.postMessage({ line: relayUrl({ role: 'voice', room: codeOf(), id: secret }), again });
  }
  function broken(e) {
    console.warn('voice chat:', (e && e.message) || e);
    turn('off');
    trouble = 'Voice chat did not start. Check the connection, then try again.';
    openBox(); paint();
  }
  function shut() {
    unplug();
    if (ear) ear.port.postMessage({ bye: 1 });
    if (mouth) mouth.port.postMessage({ bye: 1 });
    if (worker) worker.terminate();
    if (ctx) ctx.close().catch(() => {});
    ctx = ear = mouth = worker = null; talking = false; way = ''; played = []; still = 0; echo = null;
    kind();
  }
  // An iPhone wants to know what the sound is for. Otherwise the voices are silent along with its ringer.
  function kind() { try { if (navigator.audioSession) navigator.audioSession.type = mode === 'off' ? 'auto' : mode === 'talk' || stream ? 'play-and-record' : 'playback'; } catch (e) {} }

  // ---------------- The microphone ----------------
  const WANTED = [{ echoCancellation: 'all', noiseSuppression: true, autoGainControl: true, channelCount: 1 }, { echoCancellation: true }, true];
  const WHY = {
    NotAllowedError: 'The microphone is blocked for this page. Allow it in the browser’s settings for this site, then tap the microphone again. Until then you can listen.',
    NotFoundError: 'No microphone found here. You can still listen.',
    NotReadableError: 'Something else is using the microphone. You can still listen.',
  };
  async function mic() {
    if (stream) { speak(); return; }
    if (asking) return;
    asking = true; kind(); paint();
    const c = ctx;
    let s = null, why = null;
    for (const audio of WANTED) {
      try { s = await navigator.mediaDevices.getUserMedia({ audio }); break; } catch (e) { why = e; }
      if (!/Type|Constrain/.test(why.name)) break;         // it is not how it was asked for
    }
    asking = false;
    if (ctx !== c || mode !== 'talk') {                    // they have changed their mind while it was asking
      if (s) s.getTracks().forEach(t => t.stop());
      if (ctx !== c && mode === 'talk') mic(); else paint();
      return;
    }
    if (!s) { trouble = WHY[why && why.name] || 'The microphone did not start. You can still listen.'; mode = 'listen'; kind(); speak(); openBox(); return; }
    stream = s;
    s.getAudioTracks()[0].addEventListener('ended', () => {
      if (stream !== s) return;
      unplug();
      if (document.hidden || mode !== 'talk') return;      // it is asked for again when the page is back
      trouble = 'The microphone stopped. Tap it to try again.'; mode = 'listen'; speak(); openBox();
    });
    wake(); plug(); speak();
  }
  function plug() { if (ctx && ear && stream && !src) { src = ctx.createMediaStreamSource(stream); src.connect(ear, 0, 0); speak(); } }
  function unplug() {
    clearTimeout(letGo);
    if (src) src.disconnect();
    if (stream) stream.getTracks().forEach(t => t.stop());
    src = stream = null;
    speak();
  }
  // Is what the microphone hears sent, as things stand? A page nobody is looking at keeps quiet.
  function speak() {
    const yes = mode === 'talk' && !!src && !document.hidden;
    if (stream) stream.getAudioTracks().forEach(t => { t.enabled = mode === 'talk' && !document.hidden; });
    if (yes !== live) {
      live = yes;
      if (ear) ear.port.postMessage({ on: yes });
      if (!yes) talking = false;
      clearInterval(meter); meter = yes ? setInterval(around, 45) : 0;
    }
    clearTimeout(letGo);
    if (stream && (mode !== 'talk' || document.hidden)) letGo = setTimeout(() => { unplug(); kind(); }, LET_GO);
    say(); duck(); paint();
  }
  // What the ear cannot know by itself: how loud the game is, which comes out of the same
  // loudspeaker as the voices, and whether there are others around with a microphone.
  let scan = null, wave = null;
  function around() {
    let sum = 0;
    if (typeof master !== 'undefined' && master && !muted) {
      if (!scan || scan.context !== actx) { scan = actx.createAnalyser(); scan.fftSize = 2048; wave = new Float32Array(2048); master.connect(scan); }
      scan.getFloatTimeDomainData(wave);
      for (const v of wave) sum += v * v / 2048;
    }
    ear.port.postMessage({ game: sum, shared: box || list.some(r => r.near) });
  }
  // While somebody is talking the game is turned down.
  let low = false;
  function duck() {
    const yes = mode !== 'off' && (talking || [...on].some(n => n !== me && !hushed.has(n)));
    if (yes === low || typeof master === 'undefined' || !master) return;
    low = yes;
    master.gain.setTargetAtTime(yes ? LOW : LOUD, actx.currentTime, yes ? 0.05 : 0.3);
  }
  document.addEventListener('visibilitychange', () => {
    if (mode === 'off') return;
    wake();
    if (mode === 'talk' && !document.hidden) mic(); else speak();
  });
  for (const type of ['pointerup', 'keydown']) addEventListener(type, wake);

  // ---------------- On and off ----------------
  function turn(next) {
    if (!able || !line) return;
    tip = '';
    if (next === 'off') { if (mode === 'off') return; mode = next; trouble = ''; shut(); say(); duck(); paint(); return; }
    mode = next; trouble = '';
    try { open(); } catch (e) { broken(e); return; }
    if (mode === 'talk') mic(); else { kind(); speak(); }
  }
  const tap = () => { if (!asking) turn(mode === 'talk' ? 'listen' : 'talk'); };

  // What the host has to know. Once the microphone is really on, that it is.
  let said = '';
  function say() {
    if (!line) return;
    const text = JSON.stringify({ t: 'vc', m: mode === 'off' ? 'off' : live ? 'talk' : 'listen', to, far: far ? 1 : 0, way: way || undefined });
    if (text === said || (mode === 'off' && !said)) return;
    said = mode === 'off' ? '' : text; line(text);
  }
  const tell = m => { if (line) line(JSON.stringify(m)); };
  // There is a line to the game, or there is one again: the page at its other end knows nothing yet.
  // room: () => its code. hurry: as `send`, for what is no use when it is late. controller: this
  // page is one, for a screen that may be in the same room or not.
  function up(send, { room = () => '', hurry = send, controller = false } = {}) { if (!able) return; line = send; quick = hurry; codeOf = room; pad = controller; said = ''; on.clear(); say(); own(true); marks(); paint(); }
  // It is gone for a moment, or it is over.
  function lost() { on.clear(); marks(); duck(); paint(); }
  function down() {
    if (!line) return;
    turn('off'); closeBox();
    line = quick = null; list = []; hushed.clear(); trouble = '';
    lost();
  }

  // ---------------- From the host ----------------
  // v,<who>,<how>.<number>,<packet>: play it. V: the screen in this room does, so only know about it.
  function hear(text) {
    if (text[0] === '{') { news(JSON.parse(text)); return; }
    if (mode === 'off' || !worker) return;
    const a = text.split(','), who = +a[1], [how, q] = (a[2] || '').split('.');
    if (+q >= 0 && !hushed.has(who)) worker.postMessage({ who, q: +q, how: +how, data: a[3] || '', hush: a[0] === 'V' });
  }
  const forget = n => { on.delete(n); if (worker) worker.postMessage({ gone: n }); };
  let hinted = false, tip = '', tipFor = 0;
  function hint(text) { tip = text; clearTimeout(tipFor); tipFor = setTimeout(() => { tip = ''; paint(); }, 8000); }
  const names = l => l.map(r => r.name).join(', ').replace(/, ([^,]*)$/, ' and $1');
  function news(m) {
    if (m.t === 'vt') { if (m.on) on.add(m.n); else on.delete(m.n); }
    else if (m.t === 've') { ears = { p: m.p, k: m.k }; own(); return; }
    else {
      const was = list;
      // room: 1 for whoever looks at the same screen, 2 and 3 for whoever the phones have found to be near by. 3 is played all the same.
      list = (m.l || []).map(([n, name, color, tank, state, team, way, room]) => ({ n, name, color, tank, state, team, way, found: room > 1, near: room === 1 || room === 2 }));
      me = m.me; box = !!m.tv; sides = !!m.tm;
      for (const r of was) if (!list.some(q => q.n === r.n)) forget(r.n);
      own();
      // The first time somebody else has it on, whoever has it off is told, right at the button.
      const other = list.find(r => r.n !== me && !r.near);
      if (other && line && mode === 'off' && !hinted) { hinted = true; hint(`${other.name} has voice chat on. Join in here.`); }
      const found = list.filter(r => r.found && r.near && !was.some(q => q.n === r.n && q.found));
      if (found.length && mode !== 'off') hint(`You and ${names(found)} are in the same room, so you are not played to each other.`);
    }
    marks(); duck(); paint();
  }
  // A mark by the name over the tank of whoever is talking.
  function marks() {
    if (typeof players === 'undefined') return;
    const hot = new Set(list.filter(r => on.has(r.n)).map(r => r.tank));
    players.forEach((p, i) => { if (p.tag) p.tag.classList.toggle('talks', hot.has(i)); });
  }

  // ---------------- The button ----------------
  const svg = d => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
  const MIC = svg('<path d="M12 2.4a3.3 3.3 0 0 0-3.3 3.3v5.8a3.3 3.3 0 0 0 6.6 0V5.7A3.3 3.3 0 0 0 12 2.4z"/><path class="o" d="M5.7 11.3a6.3 6.3 0 0 0 12.6 0M12 17.6v3.6"/><path class="cut b" d="M4 4l16 16"/><path class="cut" d="M4 4l16 16"/>');
  const CREW = svg('<path d="M9 4.2a3.7 3.7 0 1 1 0 7.4 3.7 3.7 0 0 1 0-7.4zM9 13.2c3.9 0 6.6 2 6.6 4.7v1.9H2.4v-1.9c0-2.7 2.7-4.7 6.6-4.7zM15.6 11.4a3.4 3.4 0 0 0 1.2-6.6 5.4 5.4 0 0 1-1.2 6.6zM17.6 19.8h4v-1.6c0-2.2-1.6-3.8-4.2-4.4 1.2 1.1 1.8 2.5 1.8 4.2z"/>');
  const SPEAKS = svg('<path d="M3 8.7h4.2L13 4v16l-5.8-4.7H3z"/><path class="o" d="M16.3 8.8a4.5 4.5 0 0 1 0 6.4M19 6a8.5 8.5 0 0 1 0 12"/>');
  const HUSHED = svg('<path d="M3 8.7h4.2L13 4v16l-5.8-4.7H3z"/><path class="o" d="M16.5 9.5l5 5M21.5 9.5l-5 5"/>');
  const DOES = { off: 'Turn on voice chat', asking: 'Waiting for the microphone', listen: 'Unmute your microphone', talk: 'Mute your microphone' };
  const WORD = { off: 'Voice chat', asking: 'Allow it...', listen: 'Muted', talk: 'Mic on' };

  // As many of them as a page has places for. `label`: with a word on it, where there is room.
  const spots = [];
  function mount(at, { label = false, first = false, cls = '' } = {}) {
    const el = document.createElement('span');
    el.className = `vc ${cls}`; el.hidden = true;
    el.innerHTML = `<button type="button" class="vcWho" aria-haspopup="dialog"></button><button type="button" class="vcMic">${MIC}${label ? '<span></span>' : ''}</button>`;
    const [who, btn] = el.children;
    btn.addEventListener('click', () => { btn.blur(); tap(); });
    who.addEventListener('click', () => { who.blur(); if (panel && !panel.hidden) closeBox(); else openBox(); });
    if (first) at.prepend(el); else at.append(el);
    spots.push(el); paint();
    return el;
  }

  let due = 0;
  function paint() { if (!due) due = requestAnimationFrame(draw); }
  const set = (el, html) => { if (el._was !== html) { el._was = html; el.innerHTML = html; } };
  const safe = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  function draw() {
    due = 0;
    const shown = able && !!line, now = asking ? 'asking' : mode;
    const heard = mode === 'off' ? [] : list.filter(r => r.n !== me && on.has(r.n) && !hushed.has(r.n));
    for (const el of spots) {
      el.hidden = !shown;
      if (!shown) continue;
      const [who, btn] = el.children, word = btn.querySelector('span');
      el.dataset.now = now; el.classList.toggle('hot', talking && live);
      if (tip) el.dataset.tip = tip; else delete el.dataset.tip;
      btn.setAttribute('aria-label', DOES[now]); btn.title = DOES[now] + (now === 'listen' || now === 'talk' ? ' (V)' : '');
      if (word) word.textContent = WORD[now];
      who.hidden = !list.length && mode === 'off' && !trouble;
      who.classList.toggle('talks', !!heard.length);
      set(who, heard.length ? `${SPEAKS}<b style="color:${heard[0].color || '#fff'}">${safe(heard[0].name)}</b>${heard.length > 1 ? `<i>+${heard.length - 1}</i>` : ''}` : `${CREW}<b>${list.length || 1}</b>`);
      who.setAttribute('aria-label', heard.length ? `${heard.map(r => r.name).join(', ')} talking. Voice chat options` : `${list.length} in voice chat. Options`);
    }
    if (panel && !panel.hidden) drawBox();
  }

  // ---------------- The panel ----------------
  let panel = null, more = false;
  setInterval(() => { if (more && panel && !panel.hidden) drawBox(); }, 1000);
  function makeBox() {
    panel = document.createElement('section');
    panel.id = 'voiceBox'; panel.hidden = true; panel.tabIndex = -1;
    panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-label', 'Voice chat');
    panel.innerHTML = `<header><h2>Voice chat</h2><button type="button" data-v="close" aria-label="Close">${svg('<path class="o" d="M5.5 5.5l13 13M18.5 5.5l-13 13"/>')}</button></header>
      <p class="state"></p><p class="tip"></p><p class="bad" role="alert"></p>
      <div class="rows"><div class="acts"></div><div class="to" role="group" aria-label="Who hears you"><button type="button" data-v="all">Everyone</button><button type="button" data-v="team">My team</button></div></div>
      <ul></ul>
      <label class="far"><input type="checkbox"><span>I am not in the same room as this game’s screen</span></label>
      <button type="button" class="more" data-v="more">Details</button><div class="facts"></div>`;
    document.body.append(panel);
    panel.addEventListener('click', e => {
      const b = e.target.closest('button');
      if (!b) return;
      b.blur();
      const v = b.dataset.v;
      if (v === 'close') closeBox();
      else if (v === 'all' || v === 'team') { to = v; say(); paint(); }
      else if (v === 'room') tell({ t: 'vn', n: +b.dataset.n, apart: +b.dataset.to });
      else if (v === 'who') { const n = +b.dataset.n; if (hushed.has(n)) hushed.delete(n); else { hushed.add(n); if (worker) worker.postMessage({ gone: n }); } own(); duck(); paint(); }
      else if (v === 'more') { more = !more; drawBox(); if (more) panel.scrollTop = 1e4; }
      else if (v === 'mic') tap();
      else turn(v);
    });
    panel.querySelector('input').addEventListener('change', e => { far = e.target.checked; say(); paint(); });
  }
  function openBox() { if (!line) return; if (!panel) makeBox(); panel.hidden = false; drawBox(); paint(); }
  function closeBox() { if (panel && !panel.hidden) { panel.hidden = true; trouble = ''; paint(); } }
  addEventListener('pointerdown', e => { if (panel && !panel.hidden && !e.target.closest('#voiceBox,.vc')) closeBox(); }, true);
  addEventListener('keydown', e => {
    if (e.code === 'Escape' && panel && !panel.hidden) closeBox();
    // Once it is on, a key does for the button.
    else if (e.code === 'KeyV' && mode !== 'off' && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey && !/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) tap();
  });

  function drawBox() {
    const $$ = q => panel.querySelector(q), others = list.filter(r => r.n !== me), away = others.filter(r => !r.near), here = others.filter(r => r.near && r.found);
    set($$('.state'), asking ? 'Your browser asks whether this page may use the microphone. Allow it to talk.'
      : mode === 'off' ? 'Off. You do not hear the others, and they do not hear you.'
      : mode === 'listen' ? 'Your microphone is muted. You still hear the others.'
      : !live ? 'Starting...' : to === 'team' && sides ? 'Your microphone is on. Your team hears you.' : 'Your microphone is on. Everybody in the voice chat hears you.');
    set($$('.bad'), safe(trouble));
    set($$('.acts'), mode === 'off' ? '<button type="button" class="main" data-v="talk">Turn on</button><button type="button" data-v="listen">Just listen</button>'
      : `<button type="button" class="main" data-v="mic">${mode === 'talk' ? 'Mute' : 'Unmute'}</button><button type="button" data-v="off">Turn off</button>`);
    $$('.to').hidden = !sides || mode === 'off';
    for (const b of panel.querySelectorAll('.to button')) b.setAttribute('aria-pressed', b.dataset.v === to);
    set($$('ul'), list.map(r => {
      const mine = r.n === me, no = hushed.has(r.n), hot = mine ? talking && live : on.has(r.n), off = no || (r.found && r.near);
      const does = no ? 'you muted them' : hot ? 'talking' : r.state === 2 ? 'mic on' : 'mic off';
      const what = r.found && !no ? `data-v="room" data-to="${off ? 1 : 0}"` : 'data-v="who"';
      return `<li class="${hot && !no ? 'on' : ''}" style="--c:${r.color || '#9fb0bb'}"><b>${safe(r.name)}</b><small>${mine ? 'you, ' : r.near || r.found ? 'same room, ' : ''}${does}${r.team ? ', to the team' : ''}</small>${mine || (r.near && !r.found) ? '' : `<button type="button" ${what} data-n="${r.n}" aria-pressed="${off}" aria-label="${off ? 'Hear' : 'Mute'} ${safe(r.name)}">${off ? HUSHED : SPEAKS}</button>`}</li>`;
    }).join(''));
    set($$('.tip'), mode === 'off' ? (others.length ? '' : 'Nobody has it on yet.')
      : !others.length ? 'Nobody else has it on yet. They turn it on with the microphone button on their own screen.'
      : here.length ? `${safe(names(here))} ${here.length > 1 ? 'are' : 'is'} in the same room as you, so you are not played to each other. Tap the loudspeaker to hear them all the same.`
      : box ? 'The screen in your room plays the voices, so they are not played here as well.'
      : !away.length ? 'Everybody here is in the same room as you, so they are not played to you.' : '');
    $$('.far').hidden = !pad || mode === 'off'; $$('.far input').checked = far;
    $$('.more').hidden = mode === 'off'; $$('.more').setAttribute('aria-expanded', more);
    $$('.facts').hidden = !more || mode === 'off';
    if (more) set($$('.facts'), info().split('\n').map(l => `<p><b>${l.slice(0, 9).trim()}</b><span>${safe(l.slice(9))}</span></p>`).join(''));
  }

  // Where does it come from, if it does not sound right? For the panel, and for Connection details
  // on a controller. The sound itself can stand still, when the device cannot keep up. What the
  // others say may arrive unevenly: then it is played later (`behind`), there is nothing left to play
  // now and then (`dry`), and some of it is made up or left out. `short` is how much of it came first
  // by the short way, past the page that runs the game. And something of it may come back out of the
  // loudspeaker here into the microphone.
  const near = () => names(list.filter(r => r.found && r.near));
  function info() {
    if (!able) return 'voice    not possible here';
    if (mode === 'off') return `voice    off, ${list.length} in${trouble ? `. ${trouble}` : ''}`;
    const l = [`voice    ${mode}, mic ${live ? 'on' : stream ? 'muted' : 'off'}, ${list.length} in${near() ? `, in this room: ${near()}` : ''}${trouble ? `. ${trouble}` : ''}`,
      `sound    ${ctx ? `${ctx.state} ${ctx.sampleRate}, ${Math.round(1000 * (ctx.outputLatency || ctx.baseLatency || 0))} ms to the loudspeaker` : 'none'}, stood still ${still} ms${round ? ', by way of the page' : ''}`,
      `line     ${way ? `its own (${way.split('.')[0]}) and that of the game` : 'only that of the game'}`];
    if (echo) l.push(`sends    ${echo.sent} % of the time, ${echo.clean ? 'no echo' : echo.late < 0 ? 'no echo found so far' : `echo after ${echo.late} ms at ${echo.leak} dB`}`);
    for (const [n, late, dry, made, cut] of played) l.push(`hears    ${(list.find(r => r.n === n) || { name: n }).name}: ${late} ms behind, ran dry ${dry} times, ${made} ms made up, ${cut} left out${short.has(n) ? `, ${short.get(n)} % by the short way` : ''}`);
    return l.join('\n');
  }
  return { able, mount, up, lost, down, hear, news, info, turn, mode: () => mode };
})();
