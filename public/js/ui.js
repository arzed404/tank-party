'use strict';
// Everything on the big screen that is DOM rather than 3D: lobby, setup, HUD, results.

function serverMsg(t) { $('#serverMsg').textContent = t; $('#serverMsg').hidden = !t; }
// Which of the three is up: the lobby, the score line of a match, or the table after it.
function showStage(what) {
  $('#lobby').hidden = what !== 'lobby'; $('#results').hidden = what !== 'results'; $('#hud').hidden = what !== 'match';
}
// How to get in. No address yet: the room is still opening. (null: no network at all.)
function paintJoin(url, code) {
  if (url === null) { $('#padUrl').insertAdjacentHTML('afterend', '<p class="note warn">No Wi-Fi network found. Connect this PC to Wi-Fi so phones can reach it.</p>'); return; }
  $('#padUrl').textContent = url || 'Opening a room...';
  if (!url) return;
  const qr = qrcode(0, 'M'); qr.addData(url); qr.make();
  $('#qrBox').innerHTML = qr.createSvgTag({ cellSize: 8, margin: 2, scalable: true });
  $('#roomCode').textContent = code || '';
  $('#roomRow').hidden = !code;
  $('#screenHint').textContent = code
    ? 'Friends far away can join too. The link opens on phones, laptops and TVs.'
    : 'Another laptop or TV on this Wi-Fi can join too: open the same address on it.';
}

let bannerTimer = 0, bannerNow = null;
function banner(t, s, color, dur) {
  bannerNow = [t, s || '', color || '#fff'];
  $('#bannerT').textContent = t; $('#bannerT').style.color = color || '#fff';
  $('#bannerS').textContent = s || ''; $('#banner').hidden = false;
  clearTimeout(bannerTimer);
  if (dur) bannerTimer = setTimeout(bannerOff, dur * 1000);
}
function bannerOff() { clearTimeout(bannerTimer); bannerNow = null; $('#banner').hidden = true; }

// An air strike is on its way: whose it is, but not where. A strip under the
// score that is gone when the shells are down.
let raidT = 0;
function raid(p) {
  const by = match.teams ? TEAMS[p.team] : { name: p.name, hex: p.color }, el = $('#raid');
  el.querySelector('span').innerHTML = `from <i style="color:${by.hex}">${esc(by.name)}</i>`;
  el.hidden = false; el.style.animation = 'none'; void el.offsetWidth; el.style.animation = '';
  clearTimeout(raidT); raidT = setTimeout(() => { el.hidden = true; }, 2600);
  sfxSiren();
}

function feedText(text, color) {
  const el = document.createElement('div'); el.className = 'kf';
  el.textContent = text; el.style.color = color || '#fff';
  $('#feed').prepend(el);
  setTimeout(() => el.remove(), 4500);
}
function feed(killer, victim, friendly) {
  const el = document.createElement('div'); el.className = 'kf';
  if (killer && killer !== victim) {
    el.innerHTML = `<span style="color:${killer.color}">${esc(killer.name)}</span><span class="v">${friendly ? 'team-killed' : 'destroyed'}</span><span style="color:${victim.color}">${esc(victim.name)}</span>`;
  } else el.innerHTML = `<span style="color:${victim.color}">${esc(victim.name)}</span><span class="v">blew themselves up</span>`;
  $('#feed').prepend(el);
  setTimeout(() => el.remove(), 4500);
  renderScorebar();
}

// ---------------- HUD ----------------
function renderScorebar() {
  const d = modeDef(), on = phase !== 'lobby';
  $('#roundTag').innerHTML = on && d.rounds ? `${d === MODES.lastman ? '' : `<span class="mt">${d.short}</span>`}<span class="${d === MODES.lastman ? 'mt' : 'rd'}">Round ${round} / ${match.rounds}</span>`
    : `<span class="mt">${d.short}</span>${match.time ? `<span class="clk" id="clk">${clockText()}</span>` : ''}`;
  if (match.teams && on) {
    const { s } = standing();
    $('#scorebar').classList.toggle('many', s.length > 2);
    $('#scorebar').innerHTML = s.map((v, t) =>
      `<div class="tsc" style="--tc:${TEAMS[t].hex}"><span class="tn">${TEAMS[t].name}</span><span class="tv">${v}</span><span class="tg">/ ${match.target}</span></div>`
    ).join(s.length === 2 ? '<span class="vs">vs</span>' : '');
  } else {
    $('#scorebar').classList.remove('many');
    // Whoever has turned, or has the bomb, has it next to the name.
    const sign = p => (!p.alive ? '' : p.undead ? `<span class="mi z">${modeIcon('zombie')}</span>` : p.bomb ? `<span class="mi b">${modeIcon('bomb')}</span>` : '');
    $('#scorebar').innerHTML = ranking().map(p => `<div class="sc ${p.alive || phase === 'intro' || phase === 'ready' ? '' : 'out'}"><span class="sw" style="background:${p.color}"></span>${esc(p.name)}${sign(p)}<span class="k">${p[d.count] || 0}</span></div>`).join('');
  }
  renderObjectives();
}
function renderObjectives() {
  const box = $('#objbar');
  if (phase === 'lobby' || phase === 'over') { box.hidden = true; return; }
  const own = rule().line && phase === 'play' ? rule().line() : [];         // what this game has to say
  if (own.length) {
    box.hidden = false;
    box.innerHTML = own.map(q => `<div class="zc ln ${q.hot ? 'con' : ''}" style="--zc:${q.c || 'var(--accent)'}"><span>${esc(q.t)}</span>${q.n === undefined ? '' : `<b>${q.n}</b>`}</div>`).join('');
  } else if (zones.length) {
    box.hidden = false;
    box.innerHTML = zones.map(z => {
      const col = z.owner >= 0 ? TEAMS[z.owner].hex : '#8d99a4';
      // Somebody standing on it beats somebody owning it: show the count.
      const taking = z.capTeam >= 0 && z.cap > 0 && z.capTeam !== z.owner;
      const pct = taking ? Math.round(z.cap * 100) : z.owner >= 0 ? 100 : 0;
      const bar = taking ? TEAMS[z.capTeam].hex : col;
      // While somebody holds it, show what it is paying them per second.
      const worth = z.owner >= 0 ? z.worth[z.owner] : 0;
      const mult = taking ? `<u style="background:${bar}">${pct}%</u>` : worth > 1 ? `<u>×${worth}</u>` : '';
      return `<div class="zc ${z.contest ? 'con' : ''}" style="--zc:${col}"><b>${z.name}</b>${mult}<i style="width:${pct}%;background:${bar}"></i></div>`;
    }).join('');
  } else if (flagState.length) {
    box.hidden = false;
    box.innerHTML = flagState.map(f => {
      const label = f.state === 'home' ? 'home' : f.state === 'off' ? 'nobody' : f.state === 'dropped' ? 'dropped' : esc(f.carrier ? f.carrier.name : 'taken');
      return `<div class="zc fl ${f.state}" style="--zc:${TEAMS[f.team].hex}"><b>${TEAMS[f.team].name}</b><span>${label}</span></div>`;
    }).join('');
  } else box.hidden = true;
}
function updateClock() {
  const el = document.getElementById('clk');
  if (!el) return;
  el.textContent = clockText();
  el.classList.toggle('hot', !!match.time && clock <= 30 && phase === 'play');
  el.classList.toggle('said', match.extra);
}

const _v3 = new THREE.Vector3();
// Put a DOM label at a spot in the world. Returns false if it is behind the camera.
function pin(el, x, y, z, lift = 0) {
  _v3.set(x, y, z).project(camera);
  if (_v3.z > 1) { el.style.display = 'none'; return false; }
  el.style.display = '';
  el.style.transform = `translate(${((_v3.x + 1) / 2 * innerWidth).toFixed(1)}px, ${((1 - _v3.y) / 2 * innerHeight - lift).toFixed(1)}px)`;
  return true;
}
function labelEl(cls, html) { const d = document.createElement('div'); d.className = cls; d.innerHTML = html; $('#labels').appendChild(d); return d; }

// Every crate wears its name, so nobody drives over one blind.
const crateTags = [];
function updateCrateTags() {
  const list = ROLE === 'view' ? View.crates() : crates;
  while (crateTags.length < list.length) crateTags.push(labelEl('ctag', ''));
  crateTags.forEach((tag, i) => {
    const c = list[i];
    if (!c || !c.grp.visible || !c.grp.parent) { tag.style.display = 'none'; return; }
    const def = PICKUPS.find(q => q.key === c.kind) || PICKUPS[0];
    if (tag.dataset.k !== c.kind) { tag.dataset.k = c.kind; tag.style.setProperty('--c', def.css); tag.textContent = def.name; }
    pin(tag, c.grp.position.x, c.grp.position.y + 3.5, c.grp.position.z);
    tag.style.opacity = c.alpha === undefined || c.alpha === 1 ? '' : c.alpha;
  });
}

// What was just picked up, and what it does, floating over the tank.
const popups = [];
function popup(p, def) {
  for (let i = popups.length - 1; i >= 0; i--) if (popups[i].p === p) { popups[i].el.remove(); popups.splice(i, 1); }
  const does = def.key === 'strike' && Keys.here().includes(p) ? Keys.sayCall(p) : def.does;
  const node = labelEl('pop', `<b>${def.name}</b><span>${does}</span>`);
  node.style.setProperty('--c', def.css);
  popups.push({ p, el: node, t: performance.now() });
}
function clearPopups() { for (const q of popups) q.el.remove(); popups.length = 0; }
function updatePopups() {
  for (let i = popups.length - 1; i >= 0; i--) {
    const q = popups[i], age = (performance.now() - q.t) / 1000;
    if (age > 2.6 || !players.includes(q.p)) { q.el.remove(); popups.splice(i, 1); continue; }
    q.el.style.opacity = c01((2.6 - age) / 0.5);
    pin(q.el, q.p.x, q.p.y + 4.6, q.p.z, 30 + age * 8);
  }
}

function updateLabels() {
  updateCrateTags();
  updatePopups();
  for (const p of players) {
    const show = p.group.visible && p.alive && !p.waiting;
    if (!show) { p.tag.style.display = 'none'; continue; }
    if (!pin(p.tag, p.x, p.y + 3.1, p.z, 30)) continue;
    p.tagHp.style.width = (Math.max(0, p.hp) * 100).toFixed(0) + '%';
    p.tag.classList.toggle('whole', modeDef().heal === false);        // nobody gets hurt in this one
    p.tagCh.style.opacity = p.charging && !p.dragAim ? 1 : 0;       // a dragged ring has no charge to show
    p.tagChB.style.width = (p.charge * 100).toFixed(0) + '%';
    p.tag.classList.toggle('off', p.kind === 'pad' && !p.connected);
    const badge = phase === 'ready' && p.ready ? 'READY' : p.next ? pickupOf(p.next).name.toUpperCase() : p.rapid ? `RAPID ×${p.rapid}` : p.carrying != null ? 'FLAG' : p.strike ? 'STRIKE' : p.boostT > 0 ? 'BOOST' : (p.shieldHold || p.shieldT > 0) ? 'SHIELD' : p.lockOn ? 'LOCK' : '';
    // Before a round it matters who is ready; after that what the game itself says about them.
    const own = phase !== 'ready' && rule().badge ? rule().badge(p) : null, [text, color] = own || [badge, p.next || p.rapid ? pickupOf(p.next || 'rapid').css : ''];
    if (p.tagBadge.textContent !== text) p.tagBadge.textContent = text;
    if (p.tagBadge._c !== color) { p.tagBadge._c = color; p.tagBadge.style.color = color; }
  }
}

function showResults() {
  const ranked = ranking(), [top, next] = ranked, d = modeDef();
  if (match.teams) {
    const { win } = standing();
    $('#resTitle').textContent = win < 0 ? 'Dead heat' : `${TEAMS[win].name} wins`;
    $('#resTitle').style.color = win < 0 ? '' : TEAMS[win].hex;
    $('#resSub').textContent = `${d.name} · ${scoreLine()} ${d.unit}`;
  } else {
    // What it was about is what they are sorted by first.
    const k = (d.rank || RANK)[0], best = (top && top[k]) || 0, shared = !!d.timed && !!next && next[k] === best;
    $('#resTitle').textContent = !best ? (d.timed ? 'Nobody got any' : d === MODES.lastman ? 'No kills this session' : 'Nobody takes it') : shared ? 'Dead heat' : `${top.name} takes it`;
    $('#resTitle').style.color = '';
    $('#resSub').textContent = d.timed ? `${d.name} · ${best} ${d.unit}` : `${d.name} · ${round} round${round === 1 ? '' : 's'}`;
  }
  $('#resHead').innerHTML = `<tr><th>#</th><th>Player</th>${match.teams ? '<th>Side</th>' : ''}${d.cols.map(c => `<th>${c[0]}</th>`).join('')}</tr>`;
  $('#resBody').innerHTML = ranked.map((p, i) => `
    <tr class="${i === 0 ? 'first' : ''}">
      <td class="rk">${i + 1}</td>
      <td><div class="pname"><span class="sw" style="background:${p.color}"></span>${esc(p.name)}${p.kind === 'cpu' ? ' <span class="kind">CPU</span>' : ''}</div></td>
      ${match.teams ? `<td style="color:${TEAMS[p.team].hex}">${TEAMS[p.team].name}</td>` : ''}
      ${d.cols.map((c, n) => `<td${n ? '' : ' class="kills"'}>${colOf(p, c[1])}</td>`).join('')}
    </tr>`).join('');
  $('#results').hidden = false;
}

// ---------------- Ready ----------------
// Before a round: who has pressed START and what they are bringing, side by side
// with their team in the team modes. Whoever plays at this screen's keyboard picks
// right here, with the keys written on what they do.
const gunButtons = (p, i) => { const caps = Keys.gunCaps(p); return `<div class="guns">${WEAPON_KEYS.map((k, n) => `<button type="button" data-i="${i}" data-gun="${k}" aria-pressed="${p.weapon === k}" style="--c:${gunsNow[k].tint}">
    <b>${caps[n]} ${gunsNow[k].name}</b><span>${gunsNow[k].blurb}</span></button>`).join('')}</div>`; };
// The two side keys step through the sides, so they are written on the outer ones.
function picker(p, many) {
  const i = players.indexOf(p), s = Keys.layout(p), n = match.teamCount;
  const sides = !match.teams ? '' : `<div class="pickside">${TEAMS.slice(0, n).map((t, v) =>
    `<button type="button" data-i="${i}" data-side="${v}" aria-pressed="${p.team === v}" style="--tc:${t.hex}">${v ? '' : Keys.cap(s.left)} ${t.name} ${v === n - 1 ? Keys.cap(s.right) : ''}</button>`).join('')}</div>`;
  return `<div class="pick ${many ? 'many' : ''}" style="--me:${p.color}">${many ? `<h3>${esc(p.name)}</h3>` : ''}${sides}${gunButtons(p, i)}
    <button class="btn go" type="button" data-i="${i}" data-go="1" ${p.ready ? 'disabled' : ''}>${p.ready ? '✓ Ready' : `Start ${Keys.cap(s.fire[0])}`}</button>
    ${many ? '' : `<p class="how">${Keys.how(p)}</p>`}</div>`;
}
let readyHtml = '';
function renderReady() {
  const box = $('#ready');
  document.body.classList.toggle('readying', phase === 'ready');
  if (phase !== 'ready') { box.hidden = true; readyHtml = ''; return; }
  const view = ROLE === 'view';
  const rows = view ? View.roster() : players.map(p => ({
    name: p.name, color: p.color, weapon: p.weapon, cpu: p.kind === 'cpu', team: p.team,
    needs: needsReady(p) && !p.waiting, ready: p.ready, own: false,
  }));
  const d = modeDef(), waiting = rows.filter(r => r.needs && !r.ready).length;
  const seats = Keys.here().filter(p => view || !p.waiting), stuck = view ? View.oneSided() : oneSided();
  const title = d.rounds ? `Round ${round} of ${match.rounds}` : d.name;
  const last = (view ? View.lastResult() : round > 1 ? outroMsg : '') || (d.rounds && d !== MODES.lastman ? d.name : '');
  const what = match.teams ? 'your side and your gun' : 'your gun';
  const hint = stuck ? `Everyone is on ${TEAMS[rows[0].team].name}. Somebody has to switch sides.`
    : view ? (seats.length ? `Pick ${what}, then press START.` : 'Waiting for the players to press START.')
      : seats.length && !players.some(p => p.kind === 'pad') ? `Pick ${what}, then press START.`
        : `Pick ${what} on your phone${seats.length ? ', or down here at the keyboard' : ''}, then press START.`;
  // Clicking somebody on the main screen moves them over, for a phone left on a table.
  const row = (r, i) => `<li class="${r.ready && r.needs ? 'ok' : ''}" ${match.teams && !view && !r.cpu ? `data-move="${i}" title="Click to move ${esc(r.name)} to the next side"` : ''}>
    <span class="sw" style="background:${r.color}"></span><b>${esc(r.name)}</b>
    <span class="gun" style="color:${WEAPONS[r.weapon].tint}">${WEAPONS[r.weapon].name}</span>
    <em>${r.cpu ? 'CPU' : !r.needs ? 'away' : r.ready ? '✓ ready' : 'choosing…'}</em></li>`;
  const list = !match.teams ? `<ul>${rows.map(row).join('')}</ul>`
    : `<div class="sides">${TEAMS.slice(0, match.teamCount).map((t, n) => `<div class="side" style="--tc:${t.hex}"><h3>${t.name}</h3>
      <ul>${rows.map((r, i) => (r.team === n ? row(r, i) : '')).join('') || '<li class="none">nobody yet</li>'}</ul></div>`).join('')}</div>`;
  const pickers = seats.map(p => picker(p, seats.length > 1)).join('');
  const html = `${last ? `<div class="eyebrow">${esc(last)}</div>` : ''}<h2>${title} <small>${MAP.name}</small></h2>
    ${round < 2 ? `<p class="about">${modeIcon(match.mode)}${d.blurb}</p>` : ''}<p class="note ${stuck ? 'warn' : ''}">${hint}</p>${list}${pickers}
    ${view ? '' : `<button class="btn ghost small" type="button" data-force="1" ${stuck ? 'disabled' : ''}>Start now${waiting ? ` without ${waiting}` : ''}</button>`}`;
  if (html !== readyHtml) { readyHtml = html; $('#readyPanel').innerHTML = html; $('#readyPanel').classList.toggle('keyed', seats.length > 0); }
  box.hidden = false;
}
// On the press, not the click: the panel may be redrawn before the button comes up.
// (A click without a press is somebody on the Tab and Enter keys.)
function onPress(el, act) {
  el.addEventListener('pointerdown', e => { const b = e.button === 0 && e.target.closest('button,[data-move]'); if (b && !b.disabled) { e.preventDefault(); initAudio(); act(b); } });
  el.addEventListener('click', e => { const b = !e.detail && e.target.closest('button'); if (b) { act(b); b.blur(); } });
}
onPress($('#readyPanel'), b => {
  if (b.dataset.force) { forceStart(); return; }
  if (b.dataset.move) { const p = players[+b.dataset.move]; if (p && p.team != null) pickSide(p, (p.team + 1) % match.teamCount); return; }
  const p = players[+b.dataset.i]; if (!p) return;
  if (b.dataset.gun) Keys.choose(p, b.dataset.gun); else if (b.dataset.side) Keys.side(p, +b.dataset.side); else Keys.ready(p);
});

// ---------------- Back in ----------------
// Somebody playing on this screen's own keyboard is out: their guns, the SPAWN
// button and the clock that presses it for them. Phones have the same thing.
let spawnHtml = '';
function renderSpawn() {
  const box = $('#spawn'), view = ROLE === 'view';
  const out = phase !== 'play' ? [] : players.filter(p => (view ? p.mouse && !p.alive && p.respawnT : p.kind === 'kb' && canSpawn(p)));
  const html = out.map(p => {
    const i = players.indexOf(p);
    return `<div class="panel" style="--tc:${p.color}"><h3>${esc(p.name)} <small>Pick a gun, then drive back in</small></h3>${gunButtons(p, i)}
      <button class="btn go" type="button" data-i="${i}" data-spawn="1">Spawn ${Keys.cap(Keys.layout(p).fire[0])} <b data-left="${i}"></b></button></div>`;
  }).join('');
  if (html !== spawnHtml) { spawnHtml = html; box.innerHTML = html; }
  box.hidden = !out.length;
  document.body.classList.toggle('spawning', !!out.length);
  for (const p of out) {
    const el = box.querySelector(`[data-left="${players.indexOf(p)}"]`), left = p.hold ? '' : String(Math.max(1, Math.ceil(p.respawnT)));
    if (el && el.textContent !== left) el.textContent = left;
  }
}
onPress($('#spawn'), b => { const p = players[+b.dataset.i]; if (p) { if (b.dataset.gun) Keys.choose(p, b.dataset.gun); else Keys.spawn(p); } });

// ---------------- Lobby ----------------
function refreshLobby() {
  $('#countTag').textContent = `${players.length} / ${CFG.maxPlayers}`;
  let html = '';
  for (let i = 0; i < CFG.maxPlayers; i++) {
    const p = players[i];
    if (!p) { html += `<div class="slot empty">Open: scan to join</div>`; continue; }
    const kind = p.kind === 'pad' ? (p.connected ? (p.desk ? 'Own computer' : p.hand ? 'Own phone' : p.screen ? 'Remote screen' : 'Phone') : 'Phone (offline)') : p.kind === 'cpu' ? 'CPU' : KB_SCHEMES[p.kbScheme].label;
    html += `<div class="slot"><span class="sw" style="background:${p.color}"></span><span class="nm">${esc(p.name)}</span><span class="kind">${kind}</span><button class="x" data-rm="${p.colorIdx}" type="button" aria-label="Remove ${esc(p.name)}">✕</button></div>`;
  }
  $('#slots').innerHTML = html;
  if (setupOpen) renderSetup();
  if (phase === 'ready') renderReady();
  $('#startBtn').disabled = !canStart();
  $('#addCpu').disabled = players.length >= CFG.maxPlayers;
  $('#addKb').disabled = players.length >= CFG.maxPlayers || players.filter(p => p.kind === 'kb').length >= 2;
  $('#views').hidden = players.some(p => p.kind === 'kb');      // whoever plays here with the mouse clicks all over the arena
  const n = players.filter(p => p.kind === 'pad' && p.connected).length;
  $('#screenCount').textContent = viewerCount() ? `${viewerCount()} extra screen${viewerCount() === 1 ? '' : 's'} watching` : '';
  syncPads(true);
}

// The cross next to a name takes anybody off the list: a CPU tank, a keyboard,
// or a person, whose phone goes back to its join page.
function removeByColor(c) { const q = players.find(x => x.colorIdx === +c); if (q) kick(q); }
$('#slots').addEventListener('click', e => { const b = e.target.closest('[data-rm]'); if (b) removeByColor(b.dataset.rm); });
$('#addCpu').addEventListener('click', () => { initAudio(); if (players.length < CFG.maxPlayers) { makePlayer('cpu', null, null); refreshLobby(); } });
$('#addKb').addEventListener('click', () => {
  initAudio();
  const used = players.filter(p => p.kind === 'kb').map(p => p.kbScheme);
  const scheme = used.includes(0) ? 1 : 0;
  const p = makePlayer('kb', null, null); p.kbScheme = scheme; p.name = scheme ? 'Arrows' : 'Keyboard'; p.tagName.textContent = p.name;
  refreshLobby();
});

// ---------------- Session setup ----------------
// Nothing is preselected: mode, arena and length are always a deliberate choice.
let setupOpen = false;
const pick = { mode: null, map: null, len: null, teams: 2 };

function openSetup() {
  if (!canStart()) return;
  initAudio();
  setupOpen = true; pick.mode = null; pick.map = null; pick.len = null;
  renderSetup(); $('#setup').hidden = false; syncPads(true);
}
function closeSetup() { setupOpen = false; $('#setup').hidden = true; syncPads(true); }

function choose(what, value) {
  if (what === 'mode' && MODES[value]) {
    pick.mode = value; pick.len = null; pick.teams = Math.min(pick.teams, sidesOf(value));
  } else if (what === 'map') {
    if (value === 'mix' || mapByKey(value)) {
      pick.map = value;
      if (value !== 'mix') { loadMap(value); if (phase === 'lobby') players.forEach((p, i) => { placeAtSpawn(p, i, CFG.maxPlayers); resetTank(p); }); }
    }
  } else if (what === 'teams') {
    if (+value >= 2 && +value <= Math.min(sidesOf(pick.mode), players.length)) pick.teams = +value;
  } else if (what === 'len') {
    const n = +value;
    if (pick.mode && n >= 0 && n < MODES[pick.mode].lengths.length) pick.len = n;
  }
  renderSetup(); syncPads(true);
}

// Some games have an arena of their own. Then there is nothing to pick.
const ownArena = () => (pick.mode && MODES[pick.mode].arena) || '';
// What there is in the arena under the pointer, or else in the one that is picked. And
// the same for the games.
function mapSays(key = pick.map) {
  const m = key === MIX.key ? MIX : mapByKey(key);
  $('#mapSays').textContent = ownArena() ? 'This one has an arena of its own.' : m ? m.blurb + '.' : '';
}
function modeSays(key = pick.mode) {
  const m = MODES[key];
  $('#modeSays').innerHTML = m ? `<b>${sidesIn(m)}</b>${m.blurb}` : '';
}
function renderSetup() {
  $('#setupPlayers').innerHTML = players.map(p => `<span class="chip"><span class="sw" style="background:${p.color}"></span>${esc(p.name)}
    <span class="kind">${p.kind === 'pad' ? (p.desk ? 'computer' : p.screen && !p.hand ? 'screen' : 'phone') : p.kind === 'cpu' ? 'CPU' : 'keys'}</span><button type="button" data-rmc="${p.colorIdx}" aria-label="Remove ${esc(p.name)}">✕</button></span>`).join('')
    + (players.length < CFG.maxPlayers ? '<span class="chip add"><button type="button" data-addcpu="1">+ CPU tank</button></span>' : '');

  // Both are put up once, so that nothing blinks or loses the keyboard with every click.
  const modes = $('#modeCards');
  if (!modes.firstChild) modes.innerHTML = MODE_KEYS.map(k => `<button class="mode" type="button" data-mode="${k}">${modeIcon(k)}<b>${MODES[k].name}</b></button>`).join('');
  for (const b of modes.children) b.setAttribute('aria-pressed', pick.mode === b.dataset.mode);
  modeSays();

  const maps = $('#mapCards'), own = ownArena(), only = $('#mapOwn');
  if (!maps.firstChild) maps.innerHTML = [...MAPS, MIX].map(m => `<button class="map" type="button" data-map="${m.key}" style="background-image:url(img/arena-${m.key}.webp)"><b>${m.name}</b></button>`).join('');
  for (const b of maps.children) { b.disabled = !pick.mode; b.setAttribute('aria-pressed', pick.map === b.dataset.map); }
  maps.hidden = !!own; only.hidden = !own;
  if (own && only.dataset.map !== own) { only.dataset.map = own; only.innerHTML = `<i style="background-image:url(img/arena-${own}.webp)"></i><div><b>${mapByKey(own).name}</b><span>${mapByKey(own).blurb}.</span></div>`; }
  mapSays();

  // Sides: as many as there are tanks to put on them.
  const sided = !!(pick.mode && MODES[pick.mode].teams), most = Math.min(MAX_TEAMS, players.length);
  if (pick.teams > Math.max(2, most)) pick.teams = 2;
  $('#teamRow').hidden = !sided || sidesOf(pick.mode) === 2;
  if (sided) {
    $('#teamSeg').innerHTML = [2, 3, 4].map(n => `<button type="button" data-teams="${n}" aria-pressed="${pick.teams === n}" ${n > most ? 'disabled' : ''}>
      ${TEAMS.slice(0, n).map(t => `<i style="background:${t.hex}"></i>`).join('')}${n} teams</button>`).join('');
    $('#teamHint').textContent = most < MAX_TEAMS ? `Add players or CPU tanks for ${most < 3 ? '3 or 4' : 'a 4th'}.` : 'Everyone picks a side on their phone before it starts.';
  }

  const lens = pick.mode ? MODES[pick.mode].lengths : [];
  $('#lenSeg').innerHTML = lens.map((l, i) => `<button type="button" data-len="${i}" aria-pressed="${pick.len === i}">${l[0]}</button>`).join('')
    || '<span class="note">Pick a mode first.</span>';
  $('#lenLabel').textContent = pick.mode ? (MODES[pick.mode].rounds ? 'Rounds' : MODES[pick.mode].timed ? 'Time' : `Score target (${MODES[pick.mode].unit})`) : 'Length';

  const ready = pick.mode && (own || pick.map) && pick.len != null;
  $('#goBtn').disabled = !ready || !canStart();
  $('#setupHint').textContent = !canStart() ? 'You need at least 2 players.'
    : !pick.mode ? 'Choose a mode.' : !own && !pick.map ? 'Choose an arena.' : pick.len == null ? 'Choose how long it runs.'
      : `${MODES[pick.mode].name}${sided ? ` · ${pick.teams} teams` : ''} · ${!own && pick.map === 'mix' ? 'Mixed arenas' : mapByKey(own || pick.map).name} · ${MODES[pick.mode].lengths[pick.len][0]}`;
}

function goSetup() {
  if (!(pick.mode && (ownArena() || pick.map) && pick.len != null) || !canStart()) return;
  const m = MODES[pick.mode], l = m.lengths[pick.len];
  closeSetup();
  startSession({ mode: pick.mode, map: ownArena() || pick.map, teams: pick.teams, rounds: m.rounds ? l[1] : 1, target: m.rounds ? 0 : l[1], time: m.rounds ? 0 : l[2] });
}

$('#setupPlayers').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.rmc != null) removeByColor(b.dataset.rmc);
  else if (b.dataset.addcpu && players.length < CFG.maxPlayers) { makePlayer('cpu', null, null); refreshLobby(); }
});
$('#modeCards').addEventListener('click', e => { const c = e.target.closest('[data-mode]'); if (c) choose('mode', c.dataset.mode); });
$('#mapCards').addEventListener('click', e => { const c = e.target.closest('[data-map]'); if (c && !c.disabled) choose('map', c.dataset.map); });
for (const [on, off] of [['pointerover', 'pointerleave'], ['focusin', 'focusout']]) {
  $('#mapCards').addEventListener(on, e => { const c = e.target.closest('[data-map]'); if (c && !c.disabled) mapSays(c.dataset.map); });
  $('#mapCards').addEventListener(off, () => mapSays());
  $('#modeCards').addEventListener(on, e => { const c = e.target.closest('[data-mode]'); if (c) modeSays(c.dataset.mode); });
  $('#modeCards').addEventListener(off, () => modeSays());
}
$('#teamSeg').addEventListener('click', e => { const b = e.target.closest('[data-teams]'); if (b && !b.disabled) choose('teams', b.dataset.teams); });
$('#lenSeg').addEventListener('click', e => { const b = e.target.closest('[data-len]'); if (b) choose('len', b.dataset.len); });
$('#goBtn').addEventListener('click', goSetup);
$('#setupBack').addEventListener('click', closeSetup);
$('#startBtn').addEventListener('click', openSetup);
$('#again').addEventListener('click', openSetup);
$('#toLobby').addEventListener('click', toLobby);
$('#endBtn').addEventListener('click', () => { if (phase !== 'over' && phase !== 'lobby') endSession(); });
$('#muteBtn').addEventListener('click', () => { muted = !muted; $('#muteBtn').textContent = muted ? 'Sound off' : 'Sound on'; if (muted) players.forEach(stopTone); else initAudio(); });

// Voice chat: its button in the lobby, and in the corner of everything else.
Voice.mount($('#lobVoice'), { cls: 'box', label: true, first: true });
Voice.mount($('#talk'), { cls: 'box', label: true });
