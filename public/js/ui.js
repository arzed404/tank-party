'use strict';
// Everything on the big screen that is DOM rather than 3D: lobby, setup, HUD, results.

function serverMsg(t) { $('#serverMsg').textContent = t; $('#serverMsg').hidden = !t; }

let bannerTimer = 0, bannerNow = null;
function banner(t, s, color, dur) {
  bannerNow = [t, s || '', color || '#fff'];
  $('#bannerT').textContent = t; $('#bannerT').style.color = color || '#fff';
  $('#bannerS').textContent = s || ''; $('#banner').hidden = false;
  clearTimeout(bannerTimer);
  if (dur) bannerTimer = setTimeout(bannerOff, dur * 1000);
}
function bannerOff() { clearTimeout(bannerTimer); bannerNow = null; $('#banner').hidden = true; }

function feedText(html, color) {
  const el = document.createElement('div'); el.className = 'kf';
  el.innerHTML = `<span style="color:${color || '#fff'}">${html}</span>`;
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
  const d = modeDef();
  if (match.teams && phase !== 'lobby') {
    $('#roundTag').innerHTML = `<span class="mt">${d.short}</span>` + (match.time ? `<span class="clk" id="clk">${mmss(clock)}</span>` : '');
    $('#scorebar').innerHTML = [0, 1].map(t =>
      `<div class="tsc" style="--tc:${TEAMS[t].hex}"><span class="tn">${TEAMS[t].name}</span><span class="tv">${Math.floor(score[t])}</span><span class="tg">/ ${match.target}</span></div>`
    ).join('<span class="vs">vs</span>');
  } else {
    $('#roundTag').innerHTML = `<span class="mt">Round ${round} / ${match.rounds}</span>`;
    $('#scorebar').innerHTML = ranking().map(p => `<div class="sc ${p.alive || phase === 'intro' ? '' : 'out'}"><span class="sw" style="background:${p.color}"></span>${esc(p.name)}<span class="k">${p.kills}</span></div>`).join('');
  }
  renderObjectives();
}
function renderObjectives() {
  const box = $('#objbar');
  if (phase === 'lobby' || phase === 'over' || !match.teams) { box.hidden = true; return; }
  if (zones.length) {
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
      const label = f.state === 'home' ? 'home' : f.state === 'dropped' ? 'dropped' : esc(f.carrier ? f.carrier.name : 'taken');
      return `<div class="zc fl ${f.state}" style="--zc:${TEAMS[f.team].hex}"><b>${TEAMS[f.team].name}</b><span>${label}</span></div>`;
    }).join('');
  } else box.hidden = true;
}
function updateClock() {
  const el = document.getElementById('clk');
  if (!el) return;
  el.textContent = mmss(clock);
  el.classList.toggle('hot', !!match.time && clock <= 30 && phase === 'play');
}

const _v3 = new THREE.Vector3();
function updateLabels() {
  const w = innerWidth, h = innerHeight;
  for (const p of players) {
    const show = p.group.visible && p.alive && !p.waiting;
    if (!show) { p.tag.style.display = 'none'; continue; }
    _v3.set(p.x, p.y + 3.1, p.z).project(camera);
    if (_v3.z > 1) { p.tag.style.display = 'none'; continue; }
    p.tag.style.display = '';
    p.tag.style.transform = `translate(${((_v3.x + 1) / 2 * w).toFixed(1)}px, ${((1 - _v3.y) / 2 * h - 30).toFixed(1)}px)`;
    p.tagHp.style.width = (Math.max(0, p.hp) * 100).toFixed(0) + '%';
    p.tagCh.style.opacity = p.charging ? 1 : 0;
    p.tagChB.style.width = (p.charge * 100).toFixed(0) + '%';
    p.tag.classList.toggle('off', p.kind === 'pad' && !p.connected);
    const badge = p.carrying != null ? 'FLAG' : p.next ? OFFENSIVE[p.next].badge : p.rapidT > 0 ? 'RAPID' : (p.shieldHold || p.shieldT > 0) ? 'SHIELD' : p.lockOn ? 'LOCK' : '';
    if (p.tagBadge.textContent !== badge) p.tagBadge.textContent = badge;
  }
}

function ranking() {
  return players.slice().sort((a, b) =>
    (match.teams ? 0 : 0) || b.kills - a.kills || b.caps - a.caps || a.deaths - b.deaths || b.wins - a.wins || (b.hits / (b.shots || 1)) - (a.hits / (a.shots || 1)));
}

function showResults() {
  const ranked = ranking();
  const top = ranked[0];
  const d = modeDef();
  if (match.teams) {
    const a = Math.floor(score[0]), b = Math.floor(score[1]);
    const win = a === b ? -1 : a > b ? 0 : 1;
    $('#resTitle').textContent = win < 0 ? 'Dead heat' : `${TEAMS[win].name} wins`;
    $('#resTitle').style.color = win < 0 ? '' : TEAMS[win].hex;
    $('#resSub').textContent = `${d.name} · ${a} - ${b} ${d.unit}`;
  } else {
    $('#resTitle').textContent = top && top.kills > 0 ? `${top.name} takes it` : 'No kills this session';
    $('#resTitle').style.color = '';
    $('#resSub').textContent = `Session over · ${round} round${round === 1 ? '' : 's'}`;
  }
  const objCol = match.mode === 'dom' || match.mode === 'ctf';
  $('#resHead').innerHTML = `<tr><th>#</th><th>Player</th>${match.teams ? '<th>Side</th>' : ''}<th>Kills</th><th>Deaths</th>${objCol ? `<th>${match.mode === 'ctf' ? 'Caps' : 'Zones'}</th>` : '<th>Rounds won</th>'}<th>Streak</th><th>Accuracy</th></tr>`;
  $('#resBody').innerHTML = ranked.map((p, i) => `
    <tr class="${i === 0 ? 'first' : ''}">
      <td class="rk">${i + 1}</td>
      <td><div class="pname"><span class="sw" style="background:${p.color}"></span>${esc(p.name)}${p.kind === 'cpu' ? ' <span class="kind">CPU</span>' : ''}</div></td>
      ${match.teams ? `<td style="color:${TEAMS[p.team].hex}">${TEAMS[p.team].name}</td>` : ''}
      <td class="kills">${p.kills}</td><td>${p.deaths}</td>
      <td>${objCol ? p.caps : p.wins}</td>
      <td>${p.best || 0}</td>
      <td>${p.shots ? Math.round(p.hits / p.shots * 100) + '%' : '-'}</td>
    </tr>`).join('');
  $('#results').hidden = false;
}

// ---------------- Lobby ----------------
function refreshLobby() {
  $('#countTag').textContent = `${players.length} / ${CFG.maxPlayers}`;
  let html = '';
  for (let i = 0; i < CFG.maxPlayers; i++) {
    const p = players[i];
    if (!p) { html += `<div class="slot empty">Open: scan to join</div>`; continue; }
    const kind = p.kind === 'pad' ? (p.connected ? (p.screen ? 'Remote screen' : 'Phone') : 'Phone (offline)') : p.kind === 'cpu' ? 'CPU' : KB_SCHEMES[p.kbScheme].label;
    html += `<div class="slot"><span class="sw" style="background:${p.color}"></span><span class="nm">${esc(p.name)}</span><span class="kind">${kind}</span>${p.kind !== 'pad' ? `<button class="x" data-rm="${i}" type="button" aria-label="Remove ${esc(p.name)}">✕</button>` : ''}</div>`;
  }
  $('#slots').innerHTML = html;
  if (setupOpen) renderSetup();
  $('#startBtn').disabled = !canStart();
  $('#addCpu').disabled = players.length >= CFG.maxPlayers;
  $('#addKb').disabled = players.length >= CFG.maxPlayers || players.filter(p => p.kind === 'kb').length >= 2;
  const n = players.filter(p => p.kind === 'pad' && p.connected).length;
  $('#screenCount').textContent = viewerCount() ? `${viewerCount()} extra screen${viewerCount() === 1 ? '' : 's'} watching` : '';
  syncPads(true);
}

$('#slots').addEventListener('click', e => { const b = e.target.closest('[data-rm]'); if (b) removePlayer(players[+b.dataset.rm]); });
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
const pick = { mode: null, map: null, len: null };

function openSetup() {
  if (!canStart()) return;
  initAudio();
  setupOpen = true; pick.mode = null; pick.map = null; pick.len = null;
  renderSetup(); $('#setup').hidden = false; syncPads(true);
}
function closeSetup() { setupOpen = false; $('#setup').hidden = true; syncPads(true); }

function choose(what, value) {
  if (what === 'mode' && MODES[value]) {
    pick.mode = value;
    if (pick.map && !mapsFor(value).some(m => m.key === pick.map) && pick.map !== 'mix') pick.map = null;
    pick.len = null;
  } else if (what === 'map') {
    const ok = value === 'mix' || (pick.mode && mapsFor(pick.mode).some(m => m.key === value));
    if (ok) {
      pick.map = value;
      if (value !== 'mix') { loadMap(value); if (phase === 'lobby') players.forEach((p, i) => { placeAtSpawn(p, i, CFG.maxPlayers); resetTank(p); }); }
    }
  } else if (what === 'len') {
    const n = +value;
    if (pick.mode && n >= 0 && n < MODES[pick.mode].lengths.length) pick.len = n;
  }
  renderSetup(); syncPads(true);
}

function renderSetup() {
  $('#setupPlayers').innerHTML = players.map(p => `<span class="chip"><span class="sw" style="background:${p.color}"></span>${esc(p.name)}
    <span class="kind">${p.kind === 'pad' ? (p.screen ? 'screen' : 'phone') : p.kind === 'cpu' ? 'CPU' : 'keys'}</span>${p.kind === 'pad' ? '' : `<button type="button" data-rmc="${p.colorIdx}" aria-label="Remove ${esc(p.name)}">✕</button>`}</span>`).join('')
    + (players.length < CFG.maxPlayers ? '<span class="chip add"><button type="button" data-addcpu="1">+ CPU tank</button></span>' : '');

  $('#modeCards').innerHTML = MODE_KEYS.map(k => {
    const m = MODES[k];
    return `<button class="card mode" type="button" data-mode="${k}" aria-pressed="${pick.mode === k}">
      <b>${m.name}</b><span>${m.blurb}</span><em>${m.teams ? '2 teams · respawns' : 'free-for-all · one life'}</em></button>`;
  }).join('');

  const pool = pick.mode ? mapsFor(pick.mode) : MAPS;
  const mapList = pick.mode ? [...pool, MIX] : pool;
  $('#mapCards').innerHTML = mapList.map(m => `<button class="card" type="button" data-map="${m.key}" aria-pressed="${pick.map === m.key}" ${pick.mode ? '' : 'disabled'}>
    <i class="sw" style="background:linear-gradient(160deg,${m.card[0]} 0 38%,${m.card[1]} 38% 55%,${m.card[2]} 55%)"></i><b>${m.name}</b><span>${m.blurb}</span>${m.big ? '<em>big arena</em>' : ''}</button>`).join('');

  const lens = pick.mode ? MODES[pick.mode].lengths : [];
  $('#lenSeg').innerHTML = lens.map((l, i) => `<button type="button" data-len="${i}" aria-pressed="${pick.len === i}">${l[0]}</button>`).join('')
    || '<span class="note">Pick a mode first.</span>';
  $('#lenLabel').textContent = pick.mode ? (MODES[pick.mode].rounds ? 'Rounds' : `Score target (${MODES[pick.mode].unit})`) : 'Length';

  const ready = pick.mode && pick.map && pick.len != null;
  $('#goBtn').disabled = !ready || !canStart();
  $('#setupHint').textContent = !canStart() ? 'You need at least 2 players.'
    : !pick.mode ? 'Choose a mode.' : !pick.map ? 'Choose an arena.' : pick.len == null ? 'Choose how long it runs.'
      : `${MODES[pick.mode].name} · ${pick.map === 'mix' ? 'Mixed arenas' : mapByKey(pick.map).name} · ${MODES[pick.mode].lengths[pick.len][0]}`;
}

function goSetup() {
  if (!(pick.mode && pick.map && pick.len != null) || !canStart()) return;
  const m = MODES[pick.mode], l = m.lengths[pick.len];
  closeSetup();
  startSession({ mode: pick.mode, map: pick.map, rounds: m.rounds ? l[1] : 1, target: m.rounds ? 0 : l[1], time: m.rounds ? 0 : l[2] });
}
function removeByColor(c) { const q = players.find(x => x.colorIdx === +c && x.kind !== 'pad'); if (q) removePlayer(q); }

$('#setupPlayers').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.rmc != null) removeByColor(b.dataset.rmc);
  else if (b.dataset.addcpu && players.length < CFG.maxPlayers) { makePlayer('cpu', null, null); refreshLobby(); }
});
$('#modeCards').addEventListener('click', e => { const c = e.target.closest('[data-mode]'); if (c) choose('mode', c.dataset.mode); });
$('#mapCards').addEventListener('click', e => { const c = e.target.closest('[data-map]'); if (c && !c.disabled) choose('map', c.dataset.map); });
$('#lenSeg').addEventListener('click', e => { const b = e.target.closest('[data-len]'); if (b) choose('len', b.dataset.len); });
$('#goBtn').addEventListener('click', goSetup);
$('#setupBack').addEventListener('click', closeSetup);
$('#startBtn').addEventListener('click', openSetup);
$('#again').addEventListener('click', openSetup);
$('#toLobby').addEventListener('click', toLobby);
$('#endBtn').addEventListener('click', () => { if (phase !== 'over' && phase !== 'lobby') endSession(); });
$('#muteBtn').addEventListener('click', () => { muted = !muted; $('#muteBtn').textContent = muted ? 'Sound off' : 'Sound on'; if (muted) players.forEach(stopTone); else initAudio(); });
