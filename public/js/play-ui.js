'use strict';
// A phone that plays (play.html), or a computer that plays the same way: its pages and
// panels. The start page, the
// lobby, choosing a gun, being out of it, the table at the end. Which of them is
// up follows from how the match stands, looked at afresh every frame, so there is
// nothing to keep in step. The engine calls some of these functions by name, the
// way it calls the big screen's in ui.js.

// ---------------- Who and where ----------------
const Room = {
  as: '',                      // '' on the start page, 'host' running a game, 'guest' in somebody else's
  code: '', url: '',           // how the others get in, once it is open
  local: false,                // served from a PC on this Wi-Fi: one game, and no code
  tv: false,                   // somebody else's game, on a big screen
  warm: false,                 // driving around while the lobby waits
  own: false,                  // they have said already that they want the picture here
};
// Is it played with a mouse and keys (play-keys.js), or with thumbs? The page finds out
// before it draws anything. What only one of them is told is marked .ondesk or .onphone.
const atDesk = () => document.documentElement.classList.contains('desk');
// This player's own tank.
function mine() { return Room.as === 'host' ? players.find(p => p.kind === 'touch') : Room.as === 'guest' ? players.find(p => p.own) : undefined; }

// What this player wants, put to the game: straight to it on the phone that runs
// it, and as a message from everybody else's.
const Do = {
  put(msg, here) { const p = mine(); if (!p) return; if (Room.as === 'host') here(p); else View.sendInput(JSON.stringify(msg)); },
  ready() { Do.put({ t: 'ready' }, setReady); },
  spawn() { Do.put({ t: 'spawn' }, spawnNow); },
  // `ahead`: in the middle of a life it is for the next one, and it does not stop the clock when they are out.
  gun(w, ahead) { const p = mine(); if (p && Room.as === 'guest' && !(ahead && phase === 'play' && p.alive)) p.weapon = w; Do.put({ t: 'weapon', w, q: ahead ? 1 : undefined }, q => pickGun(q, w, ahead)); },
  side(v) { Do.put({ t: 'team', v }, p => pickSide(p, v)); },
  fix() { Do.put({ t: 'use', k: 'h' }, p => useAbility(p, 'h')); },
  call(x, z) { Do.put({ t: 'call', x: +x.toFixed(2), z: +z.toFixed(2) }, p => callAirStrike(p, x, z)); },
  scope(on) { Do.put({ t: 'scope', on: on ? 1 : 0 }, p => openScope(p, on)); },
};

const memo = {
  get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} },
};
const buzz = ms => { try { if (navigator.vibrate) navigator.vibrate(ms); } catch (e) {} };
const icon = name => `<svg><use href="#i-${name}"/></svg>`;
// Only what has changed is touched: most of this is asked for many times a second.
function put(el, html) { if (typeof el === 'string') el = $(el); if (el._was !== html) { el._was = html; el.innerHTML = html; } return el; }
function show(el, yes) { if (typeof el === 'string') el = $(el); if (el.hasAttribute('hidden') === !!yes) el.toggleAttribute('hidden', !yes); return el; }

// The part of the screen that is clear of the notch, the home bar and the round
// corners: how far in it starts on each side, and the size of the whole.
const Safe = { l: 12, t: 10, r: 12, b: 10, w: innerWidth, h: innerHeight };
{
  const probe = document.createElement('div');
  probe.style.cssText = 'position:absolute;visibility:hidden;pointer-events:none;left:var(--sl);top:var(--st);right:var(--sr);bottom:var(--sb)';
  document.body.append(probe);
  const measure = () => {
    const r = probe.getBoundingClientRect();
    Object.assign(Safe, { w: innerWidth, h: innerHeight, l: r.left, t: r.top, r: innerWidth - r.right, b: innerHeight - r.bottom });
  };
  measure();
  addEventListener('resize', measure);
}

// ---------------- Called by the engine ----------------
let setupOpen = false;                       // the controllers ask: is the host busy picking a match?
function serverMsg(t) { UI.line(t); }
function showStage() {}                      // UI.at() sees for itself
function showResults() { UI.stale(); }
function renderReady() { UI.stale(); }
function refreshLobby() { UI.stale(); syncPads(true); }
function renderScorebar() { Hud.stale(); }
function clearPopups() {}
function paintJoin(url, code) { Room.url = url || ''; Room.code = code || ''; UI.opened(url); }

let bannerNow = null, bannerTimer = 0;
function banner(t, s, color, dur) {
  if (!Room.as) return;                      // the battle behind the start page
  if (!bannerNow || bannerNow[0] !== t || bannerNow[1] !== (s || '')) {
    $('#bannerT').textContent = t; $('#bannerT').style.color = color || '#fff'; $('#bannerS').textContent = s || '';
    const el = $('#banner');
    el.hidden = false; el.style.animation = 'none'; void el.offsetWidth; el.style.animation = '';
  }
  bannerNow = [t, s || '', color || '#fff'];
  clearTimeout(bannerTimer);
  if (dur) bannerTimer = setTimeout(bannerOff, dur * 1000);
}
function bannerOff() { clearTimeout(bannerTimer); if (!bannerNow) return; bannerNow = null; $('#banner').hidden = true; }

// An air strike is on its way: whether it is meant for you, but never where. Your
// own needs no telling.
let raidT = 0;
function raid(p) {
  const me = mine();
  if (!Room.as || !me || p === me) return;
  const foe = isEnemy(p, me), el = $('#raid');
  el.classList.toggle('ours', !foe);
  el.querySelector('b').textContent = foe ? 'Enemy air strike inbound' : 'Friendly air strike inbound';
  el.querySelector('span').textContent = foe ? 'Keep moving' : `Called by ${p.name}`;
  el.hidden = false; el.style.animation = 'none'; void el.offsetWidth; el.style.animation = '';
  clearTimeout(raidT); raidT = setTimeout(() => { el.hidden = true; }, 2600);
  if (foe && me.alive) buzz([140, 60, 140]);
  sfxSiren();
}

// The feed is short lines in a corner of a small screen. Crates coming down and
// being picked up can be seen, so they are left out.
function feedText(text, color) {
  if (!Room.as || / inbound$| picked up | is on \d+$/.test(text)) return;
  for (const z of zones) text = text.replace(` ${z.name}`, ` ${zoneLetter(z)} · ${z.name}`);
  feedLine(`<b style="color:${color || '#fff'}">${esc(text)}</b>`);
}
function feed(killer, victim, friendly) {
  if (!Room.as) return;
  const name = p => `<b style="color:${p.color}">${esc(p.name)}</b>`;
  if (killer && killer !== victim) feedLine(name(killer) + (friendly ? ' <span>own side</span>' : '') + icon('kill') + name(victim)); else if (deedOf()[1]) feedLine(icon('kill') + name(victim));
  if (victim === mine()) UI.fell(killer && killer !== victim ? killer : null);
  else if (killer && killer === mine() && !friendly && !UI.sheet()) UI.toast(match.mode === 'edge' ? 'Knocked off' : killer.undead ? 'Caught' : 'Destroyed', victim.name, victim.color, 1.6);
  Hud.stale();
}
function feedLine(html) {
  const el = document.createElement('div'); el.innerHTML = html;
  $('#feed').prepend(el);
  setTimeout(() => el.remove(), 4600);
}
const zoneLetter = z => 'ABCDEF'[zones.indexOf(z)] || '';

// Something out of a crate. Only your own is worth a line across the screen, and
// not over the menu.
function popup(p, def) {
  if (p === mine() && !UI.sheet()) UI.toast(def.name, def.key === 'strike' ? (atDesk() ? `Press ${KeyName.of(KB_SCHEMES[0].call)} when you want it` : 'Tap the jet when you want it') : def.does, def.css, 2.4, def.key);
}

// ---------------- Pages ----------------
const UI = (() => {
  const GUN_LINE = { cannon: 'Quick, with an aim', shotgun: 'Deadly up close', sniper: 'Has a scope', artillery: 'Fires over walls' };
  // And in the games where they do something else.
  const GUN_SAYS = {
    ball: { cannon: 'Quick, firm kicks', shotgun: 'Hardest from right behind it', sniper: 'A free kick from anywhere', artillery: 'Lobs it over everybody' },
    bomb: { cannon: 'Slows them, again and again', shotgun: 'Stops them up close', sniper: 'Slows them from anywhere', artillery: 'Slows a whole crowd' },
    edge: { cannon: 'Shove after shove', shotgun: 'Throws them far, up close', sniper: 'One huge shove', artillery: 'Throws them your way' },
  };
  const ON = {                               // what is up when
    '#start': ['start'], '#wait': ['wait'], '#ask': ['ask'], '#lobby': ['lobby'], '#ready': ['ready'], '#out': ['out'], '#watch': ['watch'], '#over': ['over'],
    '#hud': ['warm', 'play', 'dead', 'out', 'watch'], '#touch': ['warm', 'play'], '#warmOut': ['warm'],
  };
  let was = '', since = 0, due = 0, outFor = 0, by = null, sheet = '', noted = false;

  function at() {
    if (!Room.as) return 'start';
    if (offer) return 'ask';
    const p = mine();
    if (!p || !MAP) return 'wait';
    if (phase === 'lobby') return Room.warm ? 'warm' : 'lobby';
    if (phase === 'over') return 'over';
    if (p.waiting) return 'watch';
    if (phase === 'ready') return 'ready';
    if (p.alive) return 'play';
    if (p.fresh && match.respawn) return 'out';
    // Long enough to see it happen, or until they get up again where that comes by itself.
    if (outFor < 1.2 || (rule().back && phase === 'play' && rule().back(p) != null)) return 'dead';
    return match.respawn ? (phase === 'play' ? 'out' : 'dead') : 'watch';
  }

  function update(dt) {
    const p = mine();
    outFor = p && !p.alive ? outFor + dt : 0;
    if (p && p.alive) by = null;
    const now = at();
    if (now !== was) {
      was = now; since = performance.now();
      document.body.dataset.at = now;
      for (const id in ON) show(id, ON[id].includes(now));
      if (sheet === 'setup' && now !== 'lobby' && now !== 'over') close();
      if (sheet === 'menu' && !ON['#hud'].includes(now)) close();
      if (now === 'lobby' || now === 'over' || now === 'ready') { Room.warm = false; $('#feed').textContent = ''; }
      if (now === 'start' && atDesk() && !nameIn.value) nameIn.focus({ preventScroll: true });      // there a keyboard is not in the way
      due = 0;
    }
    if ((due -= dt) <= 0) { due = 0.12; paint(now); }
  }
  function paint(now) {
    if (now === 'lobby') paintLobby();
    else if (now === 'ready') paintReady();
    else if (now === 'out') paintOut();
    else if (now === 'watch') paintWatch();
    else if (now === 'over') paintOver();
    if (sheet === 'setup') paintSetup();
    if (sheet === 'menu') paintMenu();
  }

  // Who is running this game, in words.
  const boss = () => { const p = players.find(q => q.kind === 'touch'); return p ? p.name : 'the big screen'; };
  const own = n => esc(n) + (/s$/i.test(n) ? "'" : "'s");
  // Everybody, with what this phone knows about each of them.
  function crew() {
    const host = Room.as === 'host', seen = host ? null : View.roster();
    return players.map((p, i) => ({
      p, i, me: p === mine(), cpu: p.kind === 'cpu', boss: p.kind === 'touch',
      here: host ? isHere(p) || p.kind === 'cpu' : p.kind === 'cpu' || seen[i].needs || p.waiting,
      needs: host ? needsReady(p) && !p.waiting : seen[i].needs, ready: p.ready,
    }));
  }

  // ---- the start page ----
  const nameIn = $('#name'), codeIn = $('#code');
  nameIn.value = memo.get('tp_name') || '';
  const keepName = () => { const n = nameIn.value.replace(/\s+/g, ' ').trim().slice(0, 12); if (n) memo.set('tp_name', n); return n || 'Player'; };
  nameIn.addEventListener('change', keepName);
  // Asked in: with the code of a room, or (at home) to the only game there is.
  function startWith(code, asked) {
    codeIn.value = code || '';
    show('#pick', !code); show('#codeForm', !!code);
    if (code) put('#tagline', `You are invited to room <b>${esc(code)}</b>`);
    if (!asked) return;
    put('#tagline', 'You are invited to a game'); show('#hostBtn', false);
    $('#joinBtn').textContent = 'Join the game'; $('#joinBtn').classList.add('main');
  }
  function startMsg(t) { $('#startMsg').textContent = t || ''; }
  $('#hostBtn').addEventListener('click', () => Play.host(keepName()));
  $('#joinBtn').addEventListener('click', () => {
    if (Room.local) { Play.join('', keepName()); return; }
    show('#pick', false); show('#codeForm', true); codeIn.focus();
  });
  $('#codeBack').addEventListener('click', () => { startMsg(''); show('#codeForm', false); show('#pick', true); });
  codeIn.addEventListener('input', () => { startMsg(''); const v = cleanCode(codeIn.value).slice(0, 5); if (v !== codeIn.value) codeIn.value = v; });
  codeIn.addEventListener('paste', e => {                                    // the whole link will do
    const t = (e.clipboardData && e.clipboardData.getData('text')) || '', m = /room=([a-z0-9]+)/i.exec(t);
    if (m) { e.preventDefault(); codeIn.value = cleanCode(m[1]).slice(0, 5); }
  });
  $('#codeForm').addEventListener('submit', e => {
    e.preventDefault();
    const code = cleanCode(codeIn.value);
    if (code.length !== 5) { startMsg('A room code is five letters and numbers.'); codeIn.focus(); return; }
    codeIn.blur();
    Play.join(code, keepName());
  });
  nameIn.addEventListener('keydown', e => {
    if (e.key !== 'Enter') return;
    e.preventDefault(); nameIn.blur();
    if (!atDesk()) return;
    // There Enter goes on to the next thing.
    if (!$('#codeForm').hidden) { if (codeIn.value) $('#codeForm').requestSubmit(); else codeIn.focus(); }
    else if ($('#hostBtn').hidden) $('#joinBtn').click();
    else $('#hostBtn').focus();
  });
  // The keyboard takes the lower half: what is being typed moves up out of its way.
  for (const el of [nameIn, codeIn]) {
    el.addEventListener('focus', () => document.body.classList.toggle('typing', !atDesk()));
    el.addEventListener('blur', () => setTimeout(() => { if (![nameIn, codeIn].includes(document.activeElement)) { document.body.classList.remove('typing'); scrollTo(0, 0); } }, 60));
  }

  // An iPhone has no full screen for a page in the browser, only for one kept on the home screen.
  show('#homeTip', /iPhone|iPod/.test(navigator.userAgent) && !navigator.standalone && !document.documentElement.requestFullscreen);

  // ---- on the way in ----
  function waiting(title) { $('#waitT').textContent = title; $('#waitS').textContent = ''; }
  $('#waitNo').addEventListener('click', () => Play.quit());
  // Found it. A game on a big screen can be played two ways, and it is for whoever
  // holds the phone to say which. One that runs on a phone leaves nothing to ask.
  let offer = null;
  function found(m, go) {
    Room.tv = !!m.tv;
    if (m.tv && !Room.own) { offer = go; put('#askS', Room.code ? `Room <b>${esc(Room.code)}</b> is on a big screen` : 'This game is on a big screen'); return; }
    if (m.by) $('#waitT').innerHTML = `Joining ${own(m.by)} game`;
    Play.settled(); go();
  }
  $('#askPad').addEventListener('click', () => { buzz(10); Play.asPad(); });
  $('#askHere').addEventListener('click', () => { const go = offer; if (!go) return; buzz(10); offer = null; Play.settled(); go(); });
  $('#askNo').addEventListener('click', () => Play.quit());
  function status(t) {
    if (at() === 'ask') return;                  // no line to the game is needed to make up one's mind
    if (at() === 'wait') $('#waitS').textContent = t || '';
    else line(t);
  }
  function line(t) { if (!Room.as) t = ''; $('#line').textContent = t || ''; show('#line', !!t); }

  // ---- the lobby ----
  let qrOf = '';
  function opened(url) {
    show('#qr', !!url);
    if (url && url !== qrOf) {
      qrOf = url;
      const qr = qrcode(0, 'M'); qr.addData(url); qr.make();
      $('#qr').innerHTML = qr.createSvgTag({ cellSize: 4, margin: 2, scalable: true });
    }
    if (url === null) line('No Wi-Fi network found. Nobody else can reach this game.');
    stale();
  }
  function paintLobby() {
    const host = Room.as === 'host', rows = crew(), full = rows.length >= CFG.maxPlayers;
    put('#lobT', host ? 'Your game' : Room.tv ? 'On the big screen' : `${own(boss())} game`);
    $('#lobOut').textContent = host ? 'Close' : 'Leave';
    put('#codeK', Room.code ? 'Room code' : Room.url ? 'Scan to join' : '');
    put('#roomCode', esc(Room.code));
    put('#inviteS', !Room.url ? 'Opening a room...' : Room.code ? `Scan it, or type the code at ${esc(location.host)}` : `Same Wi-Fi: ${esc(Room.url.replace(/^https?:\/\/|\?join$/g, ''))}`);
    show('#invite .row', !!Room.url);
    put('#count', `${rows.length} / ${CFG.maxPlayers}`);
    put('#slots', rows.map(r => `<li class="${r.here ? '' : 'off '}${r.me ? 'me' : r.cpu ? 'cpu' : ''}" style="--c:${r.p.color}"><b>${esc(r.p.name)}</b>${r.me ? '<small>you</small>' : ''}${r.here ? '' : '<small>away</small>'}${r.boss ? icon('crown') : r.cpu ? icon('cpu') : r.me ? '' : icon(r.p.desk ? 'screen' : 'phone')}${host && !r.me ? `<button type="button" data-rm="${r.p.colorIdx}" aria-label="Remove ${esc(r.p.name)}">${icon('x')}</button>` : ''}</li>`).join('')
      + (host && !full ? `<li class="add"><button type="button" data-cpu="1">${icon('plus')}CPU tank</button></li>` : ''));
    paintMatch(host ? choice() : View.nextUp());
    const go = $('#goBtn');
    go.disabled = !canStart();
    put('#goHint', !host ? (Room.tv ? 'The match is picked on the big screen' : `Waiting for ${esc(boss())} to start`) : canStart() ? '' : '<span class="long">Invite somebody, or add a CPU tank</span><span class="short">Needs one more tank</span>');
  }
  // [mode, arena, length, teams]: what is going to be played.
  function paintMatch(m) {
    const mode = m && MODES[m[0]], map = m && (m[1] === 'mix' ? MIX : mapByKey(m[1]));
    show('#matchBtn', !!mode && !!map);
    if (!mode || !map) return;
    put('#mMode', mode.name); put('#mMap', map.name);
    put('#mLen', `${mode.teams ? `${m[3]} teams · ` : ''}${lengthName(mode, m[2])}`);
    art($('#matchBtn .art'), map.key);
  }
  const lengthName = (mode, i) => { const l = mode.lengths[i] || mode.lengths[1]; return mode.rounds || mode.timed ? l[0] : `first to ${l[1]} ${mode.unit}`; };
  const art = (el, key) => { const v = `url(img/arena-${key}.webp)`; if (el._art !== v) { el._art = v; el.style.backgroundImage = v; } };
  $('#slots').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    buzz(10);
    if (b.dataset.cpu) { if (players.length < CFG.maxPlayers) { makePlayer('cpu', null, null); refreshLobby(); netWorld(); } return; }
    const p = players.find(q => q.colorIdx === +b.dataset.rm);
    if (!p) return;
    if (p.kind === 'cpu') { kick(p); return; }
    note({ t: `Remove ${p.name}?`, s: 'They go back to the start page.', go: ['Remove', () => kick(p)], no: ['Keep', () => {}] });
  });
  $('#matchBtn').addEventListener('click', () => { if (Room.as === 'host') openSetup(); });
  $('#goBtn').addEventListener('click', () => { if (canStart()) { buzz(20); Play.goFull(); begin(); } });
  $('#warmBtn').addEventListener('click', () => { Room.warm = true; Play.goFull(); });
  const home = () => { Room.warm = false; };
  $('#warmOut').addEventListener('click', home);
  $('#lobOut').addEventListener('click', () => {
    if (Room.as === 'host' && players.some(p => p.kind === 'pad')) note({ t: 'Close the game?', s: 'Everybody in it is sent home.', go: ['Close it', () => Play.quit()], no: ['Stay', () => {}] });
    else Play.quit();
  });
  $('#shareBtn').addEventListener('click', share); $('#meShare').addEventListener('click', share);
  $('#copyBtn').addEventListener('click', copy);
  async function share() {
    if (!navigator.share || atDesk()) { copy(); return; }
    try { await navigator.share({ title: 'Tank Party', text: Room.code ? `Tank battle! Room code ${Room.code}` : 'Tank battle!', url: Room.url }); }
    catch (e) { if (e.name !== 'AbortError') copy(); }
  }
  async function copy() {
    let ok = false;
    try { await navigator.clipboard.writeText(Room.url); ok = true; } catch (e) {
      const t = document.createElement('textarea');
      t.value = Room.url; t.style.cssText = 'position:fixed;opacity:0'; document.body.append(t); t.select();
      try { ok = document.execCommand('copy'); } catch (err) {}
      t.remove();
    }
    toast(ok ? 'Link copied' : 'Could not copy', ok ? 'Paste it to your friends' : Room.url, '#ffd34d', 2.2);
  }

  // ---- setting up a match ----
  // Whatever was played last is still there, so a rematch is one press.
  const pick = { mode: 'lastman', map: MAPS[0].key, len: [1, 1, 1, 1], teams: 2 };
  try { const m = JSON.parse(memo.get('tp_match') || '{}'); for (const k in pick) if (typeof m[k] === typeof pick[k]) pick[k] = m[k]; } catch (e) {}
  const lenOf = () => { const n = pick.len[MODE_KEYS.indexOf(pick.mode)]; return clamp(n == null ? 1 : n | 0, 0, MODES[pick.mode].lengths.length - 1); };
  function settle() {
    if (!MODES[pick.mode]) pick.mode = 'lastman';
    if (pick.map !== 'mix' && !MAPS.some(m => m.key === pick.map)) pick.map = MAPS[0].key;
    if (!(pick.teams >= 2 && pick.teams <= MAX_TEAMS)) pick.teams = 2;
  }
  const teamsNow = () => clamp(pick.teams, 2, clamp(players.length, 2, sidesOf(pick.mode)));
  // Some games have an arena of their own. The one that was picked is kept for the others.
  const arenaNow = () => MODES[pick.mode].arena || pick.map;
  const choice = () => { settle(); return [pick.mode, arenaNow(), lenOf(), teamsNow()]; };
  function openSetup() { settle(); sheet = 'setup'; setupOpen = true; $('#setup').hidden = false; paintSetup(); showMap(); }
  // In a long row it may be far along.
  function showMap() { $('#mapCards [aria-pressed=true]').scrollIntoView({ inline: 'center', block: 'nearest' }); }
  function close() { sheet = ''; setupOpen = false; $('#setup').hidden = $('#menu').hidden = true; }
  function paintSetup() {
    const mode = MODES[pick.mode], own = mode.arena ? mapByKey(mode.arena) : null, most = Math.min(MAX_TEAMS, players.length);
    // Both are put up once, so that nothing blinks with every touch.
    const modes = $('#modeCards'), maps = $('#mapCards');
    put('#modeHint', `<b>${sidesIn(mode)}</b>${MODES[pick.mode].line}`);
    if (!modes.firstChild) modes.innerHTML = MODE_KEYS.map(k => `<button type="button" data-mode="${k}">${modeIcon(k)}<b>${MODES[k].name}</b></button>`).join('');
    for (const b of modes.children) b.setAttribute('aria-pressed', pick.mode === b.dataset.mode);
    show(maps, !own); show('#mapOwn', !!own);
    if (own) put('#mapOwn', `<i style="background-image:url(img/arena-${own.key}.webp)"></i><p><b>${own.name}</b><span>${own.blurb}.</span></p>`);
    if (!maps.firstChild) maps.innerHTML = [...MAPS, MIX].map(m => `<button type="button" class="map" data-map="${m.key}"><span class="art" style="background-image:url(img/arena-${m.key}.webp)"></span><b>${m.name}</b>${m === MIX ? '<span>A new one every round</span>' : ''}</button>`).join('');
    for (const b of maps.children) b.setAttribute('aria-pressed', pick.map === b.dataset.map);
    put('#lenK', mode.rounds ? 'Rounds' : mode.timed ? 'Time' : `First to (${mode.unit})`);
    put('#lenSeg', mode.lengths.map((l, i) => `<button type="button" data-len="${i}" aria-pressed="${lenOf() === i}">${mode.rounds ? l[1] : mode.timed ? `${l[2] / 60}<small>min</small>` : `${l[1]}<small>${mmss(l[2])}</small>`}</button>`).join(''));
    show('#teamRow', mode.teams && sidesOf(pick.mode) > 2);
    put('#teamSeg', [2, 3, 4].map(n => `<button type="button" data-teams="${n}" aria-pressed="${teamsNow() === n}" ${n > Math.max(2, most) ? 'disabled' : ''}>${TEAMS.slice(0, n).map(t => `<i style="background:${t.hex}"></i>`).join('')}</button>`).join(''));
    put('#teamHint', most < MAX_TEAMS ? `Add ${most < 3 ? 'tanks for 3 or 4 teams' : 'a tank for 4 teams'}` : 'Everybody picks a side before it starts');
  }
  $('#setup').addEventListener('click', e => {
    const b = e.target.closest('button[data-mode],button[data-map],button[data-len],button[data-teams]'); if (!b) return;
    const d = b.dataset;
    if (d.mode) pick.mode = d.mode; else if (d.map) pick.map = d.map; else if (d.len) pick.len[MODE_KEYS.indexOf(pick.mode)] = +d.len; else pick.teams = +d.teams;
    settle(); memo.set('tp_match', JSON.stringify(pick));
    buzz(8); paintSetup(); netWorld();
    if (d.mode) showMap();
    if ((d.mode || d.map) && was === 'lobby') Play.preview(arenaNow());
  });
  $('#setupDone').addEventListener('click', close);
  function begin() {
    const [mode, map, len, teams] = choice(), m = MODES[mode], l = m.lengths[len];
    close();
    startSession({ mode, map, teams, rounds: m.rounds ? l[1] : 1, target: m.rounds ? 0 : l[1], time: m.rounds ? 0 : l[2] });
  }

  // ---- before a round ----
  const pct = w => Math.round(w.dmg * w.pellets * 100) + '%';
  const range = w => { const r = gunReach(w); return r > 200 ? 'Any' : Math.round(r) + ' m'; };
  // What a shot is worth in the game that is on: what it takes off somebody, for how long it
  // slows them down, or how hard it kicks and shoves next to the other three.
  const pips = v => `<span class="pips">${[1, 2, 3, 4, 5].map(n => `<i${n <= Math.max(1, Math.round(v * 5)) ? ' class="on"' : ''}></i>`).join('')}</span>`;
  function worth(w) {
    const { hit, needs } = modeDef(), k = needs === 'ball' ? 'kick' : 'knock', all = q => q[k] * q.pellets;
    if (hit === 'slow') return ['Slows', Math.min(SLOW.most, w.dmg * w.pellets * BOMB.slow).toFixed(1) + ' s'];
    if (hit === 'push') return [k === 'kick' ? 'Kick' : 'Shove', pips(all(w) / Math.max(...WEAPON_KEYS.map(q => all(gunsNow[q]))))];
    return ['Hit', pct(w)];
  }
  const guns = now => WEAPON_KEYS.map((k, i) => {
    const w = gunsNow[k], [what, much] = worth(w);
    return `<button type="button" class="gun" data-gun="${k}" aria-pressed="${now === k}" style="--c:${w.tint}"><b><kbd>${i + 1}</kbd>${w.name}</b><p>${(GUN_SAYS[match.mode] || GUN_LINE)[k]}</p>
      <dl><div><dt>${what}</dt><dd>${much}</dd></div><div><dt>Range</dt><dd>${range(w)}</dd></div><div><dt>Reload</dt><dd>${w.reload.toFixed(1)} s</dd></div></dl></button>`;
  }).join('');
  function paintReady() {
    const me = mine(), rows = crew(), d = modeDef(), host = Room.as === 'host';
    const stuck = host ? oneSided() : View.oneSided(), left = rows.filter(r => r.needs && !r.ready), last = host ? (round > 1 ? outroMsg : '') : View.lastResult();
    const other = match.mode !== 'lastman' && d.rounds;       // which of the games it is, before the first round
    put('#rLast', last ? esc(last) : other ? modeIcon(match.mode) + d.name : '');
    put('#rT', d.rounds ? `Round ${round} of ${match.rounds}` : d.name);
    $('#rS').className = stuck ? 'warn' : '';
    put('#rS', stuck ? `Everybody is on ${TEAMS[me.team].name}. Somebody has to switch.`
      : me.ready ? (left.length ? `Waiting for ${left.length === 1 ? esc(left[0].p.name) : left.length + ' players'}` : 'Here we go')
        : `${round < 2 && MODE_KEYS.indexOf(match.mode) > 3 ? MODES[match.mode].line : MAP.name + '.'} ${match.teams ? 'Pick a side and a gun' : 'Pick your gun'}, then Start.`);
    const list = rows.slice().sort((a, b) => (a.p.team || 0) - (b.p.team || 0));
    put('#rWho', list.map(r => `<li style="--c:${r.p.color}">${r.cpu || r.ready ? icon('check') : '<span class="dots">···</span>'}<b>${esc(r.p.name)}</b><span>${WEAPONS[r.p.weapon].name}</span></li>`).join(''));
    put('#rSides', !match.teams ? '' : TEAMS.slice(0, match.teamCount).map((t, n) => `<button type="button" data-side="${n}" aria-pressed="${me.team === n}" style="--c:${t.hex}">${t.name} <small>${sideCount(n)}</small></button>`).join(''));
    put('#rGuns', guns(me.weapon));
    const go = $('#rGo');
    go.disabled = me.ready; put(go, me.ready ? icon('check') + 'Ready' : 'Start<kbd>Space</kbd>');
    show('#rForce', host && me.ready && left.length > 0 && !stuck);
    put('#rForce', `Go without ${left.length === 1 ? esc(left[0].p.name) : 'them'}`);
  }
  $('#ready').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    buzz(12);
    if (b.dataset.gun) Do.gun(b.dataset.gun);
    else if (b.dataset.side) Do.side(+b.dataset.side);
    else if (b.id === 'rGo') { Play.goFull(); Do.ready(); }
    else if (b.id === 'rForce') forceStart();
    stale();
  });

  // ---- out of it ----
  function fell(killer) { by = killer; }
  // What has become of them, with a name to it if somebody did it.
  function fate() {
    const [did, alone] = fateIn(match.mode);
    return by ? `${did} <span style="color:${by.color}">${esc(by.name)}</span>` : alone;
  }
  function paintOut() {
    const me = mine();
    put('#oT', me.fresh ? 'Pick a gun and drop in' : fate());
    put('#oGuns', guns(me.weapon));
    put('#oGo b', me.hold ? '' : String(Math.max(1, Math.ceil(me.respawnT))));
  }
  $('#out').addEventListener('pointerdown', e => {             // on the way down: this one is always in a hurry
    const b = e.target.closest('button'); if (!b) return;
    e.preventDefault(); buzz(15);
    if (atDesk() && performance.now() - since < 350) return;   // that click was still meant for the gun
    if (b.dataset.gun) Do.gun(b.dataset.gun); else Do.spawn();
    stale();
  });

  // ---- watching ----
  let eye = null;
  // Somebody still in it, for a player who is not.
  function watched() {
    const live = tanksInRound.filter(t => t.alive && t.group.visible);
    if (!live.includes(eye)) eye = by && live.includes(by) ? by : live.find(t => match.teams && t.team === mine().team) || live[0] || null;
    return eye;
  }
  function nextEye(step) {
    const live = tanksInRound.filter(t => t.alive && t.group.visible);
    if (live.length) eye = live[(live.indexOf(watched()) + step + live.length) % live.length];
    stale();
  }
  $('#wPrev').addEventListener('click', () => nextEye(-1)); $('#wNext').addEventListener('click', () => nextEye(1));
  function paintWatch() {
    const q = watched();
    show('#watch .who', !!q);
    if (q) { put('#wN', esc(q.name)); $('#wN').style.color = q.color; }
    put('#wS', mine().waiting ? 'You are in from the next round' : `${fate()}. Back next round.`);
  }

  // ---- after it ----
  const heads = cols => cols.map(c => `<th>${COL_SHORT[c[0]] || c[0]}</th>`).join(''), cells = (p, cols) => cols.map(c => `<td>${colOf(p, c[1])}</td>`).join('');
  function paintOver() {
    const host = Room.as === 'host', ranked = ranking(), [top, next] = ranked, me = mine(), d = modeDef();
    let title, color = '';
    if (match.teams) { const { win } = standing(); title = win < 0 ? 'Dead heat' : `${TEAMS[win].name} wins`; color = win < 0 ? '' : TEAMS[win].hex; put('#ovS', `${d.name} · ${scoreLine()}`); }
    else {
      // What they are sorted by first is what it was about.
      const k = (d.rank || RANK)[0], best = (top && top[k]) || 0, shared = !!d.timed && !!next && next[k] === best;
      title = !best ? (d.timed ? 'Nobody got any' : match.mode === 'lastman' ? 'Nobody got one' : 'Nobody wins') : shared ? 'Dead heat' : top === me ? 'You win' : `${top.name} wins`;
      color = !best || shared ? '' : top === me ? 'var(--accent)' : top.color;
      put('#ovS', d.timed ? `${d.name} · ${best} ${d.unit}` : `${d.name} · ${round} round${round === 1 ? '' : 's'}`);
    }
    put('#ovT', esc(title)); $('#ovT').style.color = color;
    put('#ovH', `<tr><th>Player</th>${heads(d.cols)}</tr>`);
    put('#ovB', ranked.map(p => `<tr class="${p === me ? 'me' : ''}" style="--c:${p.color}"><td>${esc(p.name)}</td>${cells(p, d.cols)}</tr>`).join(''));
    $('#ovOut').textContent = host ? 'Lobby' : 'Leave';
    show('#ovGo', host); $('#ovGo').textContent = 'Play again'; $('#ovGo').disabled = !canStart();
    put('#ovW', host ? '' : Room.tv ? 'The next match is started on the big screen' : `Waiting for ${esc(boss())}`);
  }
  $('#ovOut').addEventListener('click', () => { if (Room.as === 'host') toLobby(); else Play.quit(); });
  $('#ovGo').addEventListener('click', () => { buzz(20); begin(); });

  // ---- the menu ----
  // A thumb and a mouse each have a speed of their own.
  const sens = $('#sens');
  const Opt = { sens: clamp(+memo.get('tp_sens') || 100, 50, 180), mouse: clamp(+memo.get('tp_mouse') || 100, 20, 300), mute: memo.get('tp_mute') === '1' };
  const speed = () => (atDesk() ? Opt.mouse : Opt.sens);
  function paintMenu() {
    const host = Room.as === 'host', d = modeDef(), lobby = phase === 'lobby';
    put('#meT', lobby ? 'Menu' : d.rounds ? `Round ${round} of ${match.rounds}` : d.name);
    paintSens(); show('#meVoice', canTalk());
    put('#muteBtn', Opt.mute ? icon('mute') + 'Off' : icon('sound') + 'On');
    paintCard();
    show('#meCode', !!Room.url); put('#meCode span', Room.code ? `Room code <b>${esc(Room.code)}</b>` : 'Room for one more?');
    const two = d.cols.slice(0, 2);
    put('#meTable', lobby ? '' : `<tr><th>Player</th>${heads(two)}</tr>` + ranking().map(p => `<tr class="${p === mine() ? 'me' : ''}" style="--c:${p.color}"><td>${esc(p.name)}</td>${cells(p, two)}</tr>`).join(''));
    $('#menu').classList.toggle('bare', lobby);
    $('#meOut').textContent = lobby ? (host ? 'Close the game' : 'Leave the game') : host ? 'End the match' : 'Leave the game';
  }
  // The graphics card: what it is called, and whether it has let us down. On a phone only if it has.
  function paintCard() {
    const c = Picture.state(), n = c.stops, often = n > 2 ? `${n} times` : ['', 'once', 'twice'][n];
    show('#meCard', atDesk() || !!n || c.off);
    put('#meCard small', esc(c.off ? 'Off: a simpler picture, drawn without it' : n ? `Stopped ${often} today${c.rest ? '. It rests for half an hour' : c.on ? ', so it has less to do now' : ''}` : c.on ? c.name : 'This browser has none to offer'));
    put('#cardBtn', c.on ? 'On' : 'Off');
  }
  $('#cardBtn').addEventListener('click', () => {
    const on = !Picture.state().on;
    if (!Picture.set(on)) toast('Not available', 'Load the page again and it may be', '#ffb04a', 3);
    paintMenu();
  });
  function menu() { if (sheet || !ON['#hud'].includes(was)) return; sheet = 'menu'; $('#menu').hidden = false; $('#toast').hidden = true; paintMenu(); }
  $('#menuBtn').addEventListener('click', menu);
  $('#meGo').addEventListener('click', close);
  function paintSens() {
    const [low, high] = atDesk() ? [20, 300] : [50, 180];
    if (+sens.min !== low) { sens.min = low; sens.max = high; }
    if (+sens.value !== speed()) sens.value = speed();
    $('#sensN').textContent = speed() + '%';
  }
  sens.addEventListener('input', () => { const v = +sens.value; if (atDesk()) memo.set('tp_mouse', Opt.mouse = v); else memo.set('tp_sens', Opt.sens = v); paintSens(); });
  $('#muteBtn').addEventListener('click', () => { Opt.mute = !Opt.mute; memo.set('tp_mute', Opt.mute ? '1' : '0'); hush(); paintMenu(); });
  function hush() { muted = Opt.mute; if (muted) players.forEach(stopTone); }
  $('#meOut').addEventListener('click', () => {
    close();
    if (Room.as === 'host' && phase !== 'lobby') { if (phase !== 'over') endSession(); return; }
    Play.quit();
  });

  // ---- voice chat ----
  // The button is over the picture and on every page round a match. In the lobby of a phone
  // held upright there is no room for it at the top, so it is with the players there.
  Voice.mount($('#hud'), { cls: 'air' });
  Voice.mount($('#ready .title'), { cls: 'air left' });
  Voice.mount($('#lobby .tools'), { cls: 'tool flat', first: true });
  Voice.mount($('#crew'), { cls: 'tool tall' });
  Voice.mount($('#over .tools'), { cls: 'tool', first: true });
  // With the pointer held for aiming, the one over the picture cannot be clicked.
  const inMenu = Voice.mount($('#meVoice'), { cls: 'tool', label: true });
  const canTalk = () => !inMenu.hidden;

  // ---- a word ----
  // One question or one piece of news, over everything else.
  let onGo = null, onNo = null;
  function note({ t, s, go, no }) {
    noted = true;
    $('#nT').textContent = t; $('#nS').textContent = s || '';
    $('#nGo').textContent = go[0]; onGo = go[1];
    show('#nNo', !!no); $('#nNo').textContent = no ? no[0] : ''; onNo = no ? no[1] : null;
    $('#note').hidden = false;
  }
  function answer(f) { noted = false; $('#note').hidden = true; if (f) f(); }
  const reply = yes => { if (noted) $(yes || $('#nNo').hidden ? '#nGo' : '#nNo').click(); };
  $('#nGo').addEventListener('click', () => answer(onGo)); $('#nNo').addEventListener('click', () => answer(onNo));
  // Something happened to this phone in somebody else's game.
  let done = false;                             // out of that game: whatever else comes in is old news
  function news(what, v) {
    if (what === 'nap') { if (!done) line(v ? `${Room.tv ? 'The big screen' : own(boss()) + ' game'} is in the background. The match goes on when it is back.` : ''); return; }
    if (what === 'nohost') { status(Room.local ? 'Nobody is hosting on this network yet. Still looking...' : 'The host is out of reach. Still trying...'); return; }
    done = true; line('');
    if (what === 'end') note({ t: 'Game closed', s: 'Whoever was hosting has ended the session.', go: ['OK', () => Play.quit()] });
    else if (what === 'full') note({ t: 'The game is full', s: `${CFG.maxPlayers} tanks is as many as it takes.`, go: ['OK', () => Play.quit()] });
    else if (what === 'kick') note({ t: 'You were removed', s: 'The host took you off the list.', go: ['OK', () => Play.quit()] });
    else if (what === 'old') {
      note(v > BUILD ? { t: 'New version', s: 'The game has been updated since you opened this page.', go: ['Reload', () => Play.again()] }
        : { t: 'Their game is older', s: 'The host opened theirs before the last update. Ask them to reload it, then join again.', go: ['OK', () => Play.quit()] });
    }
  }
  // A line near the bottom, gone by itself.
  let toastT = 0;
  function toast(title, text, color, secs, ic) {
    const el = $('#toast');
    el.innerHTML = `${ic ? icon({ shield: 'shield', kill: 'kill', hole: 'hole', rapid: 'rapid', strike: 'jet', speed: 'speed' }[ic] || 'check') : ''}<b>${esc(title)}</b>${text ? `<span>${esc(text)}</span>` : ''}`;
    el.style.setProperty('--c', color || '#ffd34d');
    el.hidden = false; el.style.animation = 'none'; void el.offsetWidth; el.style.animation = '';
    clearTimeout(toastT); toastT = setTimeout(() => { el.hidden = true; }, (secs || 2) * 1000);
  }

  function stale() { due = 0; }
  return {
    at, update, stale, line, status, waiting, found, opened, startWith, startMsg, choice, fell, watched, news, note, toast, hush, close,
    menu, home, reply, nextEye, canTalk, noted: () => noted, age: () => performance.now() - since,      // for the keys
    busy: () => !!sheet || noted, sheet: () => sheet, sens: () => speed() / 100, killer: () => by, now: () => was,
  };
})();

// ---------------- In somebody else's game ----------------
// What view.js tells this page, where a big screen would show its own panels.
const PhoneFace = {
  status(t) { UI.status(t); },
  ping() {},
  news(what, v) { UI.news(what, v); },
  here(m, go) { UI.found(m, go); },
  welcome(m) { Room.tv = !!m.tv; if (m.room) { Room.code = m.room; Room.url = `${location.origin}/play?room=${m.room}`; } UI.opened(Room.url); },
  seat(m) { heard(m); },
  world() { UI.stale(); Hud.stale(); },
  frame(m) { Own.hear(m); if (m.bn) banner(m.bn[0], m.bn[1], m.bn[2]); else bannerOff(); },
};
// News for this player alone: from the engine right here, or down the line.
function heard(m) {
  const p = mine();
  if (m.t === 'buzz') { buzz(m.ms); if (m.by !== undefined) Hud.struck(m.by, !!m.sh); }
  else if (m.t === 'hit') Hud.landed(m.r, !!m.k);
  else if (m.t === 'shove') Own.shoved(m);
  else if (m.t === 's' && p && Room.as === 'guest') {
    p.next = m.act.nx || null; p.shieldHold = !!m.act.sh; p.boostLeft = m.act.sp; p.fresh = !!m.fresh; p.hold = !!m.hold;
    if (m.ab) p.cd.h = m.ab.h[0];
    UI.stale();
  }
}
