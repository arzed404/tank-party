'use strict';
// Everything laid over the picture on a phone that plays: the sight, who is who,
// what was hit and from where, the state of the tank, the score, and the way to
// whatever the mode is about. All of it is thin and out of the middle, and none
// of it says more than this player could know: an enemy has no name and no dot
// on the map until they have been in plain sight, or have given themselves away.

const Hud = (() => {
  const _v = new THREE.Vector3(), at = { x: 0, y: 0, deep: 0, vx: 0, vy: 0 };
  // Where a spot in the arena is on the screen, and how far in front of the camera
  // (minus: behind it). vx and vy are which way it is from the middle of the view.
  function onScreen(x, y, z) {
    _v.set(x, y, z).applyMatrix4(camera.matrixWorldInverse);
    at.deep = -_v.z; at.vx = _v.x; at.vy = -_v.y;
    _v.applyMatrix4(camera.projectionMatrix);
    at.x = (_v.x + 1) / 2 * Safe.w; at.y = (1 - _v.y) / 2 * Safe.h;
    return at;
  }
  const inPicture = pad => at.deep > 0.3 && at.x > -pad && at.x < Safe.w + pad && at.y > -pad && at.y < Safe.h + pad;
  const move = (el, x, y) => { el.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; };
  const restart = (el, cls) => { el.classList.remove('hit', 'down', cls); void el.getBoundingClientRect(); el.classList.add(cls); };
  const label = (cls, html = '') => { const el = document.createElement('div'); el.className = cls; el.innerHTML = html; $('#labels').append(el); return el; };

  // ---------------- Who has been seen ----------------
  const about = new WeakMap();                  // tank -> { due, seen, last, heard, cool }
  const know = p => { let k = about.get(p); if (!k) about.set(p, k = { due: Math.random() * 0.12, seen: false, last: -9, heard: -9, cool: 0 }); return k; };
  function lookOut(dt, t) {
    const c = camera.position, me = mine();
    for (const p of players) {
      const k = know(p);
      // A gun going off nearby gives its owner away for a moment.
      if (p.cool > k.cool + 0.25 && me && Math.hypot(p.x - me.x, p.z - me.z) < 46) k.heard = t;
      k.cool = p.cool;
      if ((k.due -= dt) > 0) continue;
      k.due = 0.12;
      onScreen(p.x, p.y + 1.2, p.z);
      k.seen = p.group.visible && p.alive && inPicture(20) && (!lineBlocked(c.x, c.y, c.z, p.x, p.y + 1.75, p.z) || !lineBlocked(c.x, c.y, c.z, p.x, p.y + 0.9, p.z));
      if (k.seen) k.last = t;
    }
  }
  const knows = p => { const k = about.get(p), t = performance.now() / 1000; return !!k && (t - k.last < 1.6 || t - k.heard < 2.2); };

  // ---------------- Names over tanks ----------------
  // Two that would be on top of each other are stacked, the nearer one lowest.
  const placed = [], byDepth = [];
  function names(me, some) {
    placed.length = byDepth.length = 0;
    $('#labels').classList.toggle('whole', modeDef().heal === false);        // nobody gets hurt in this one
    const c = camera.position;
    for (const p of players) { p.away = Math.hypot(p.x - c.x, p.z - c.z); byDepth.push(p); }
    byDepth.sort((a, b) => a.away - b.away);
    for (const p of byDepth) {
      const el = p.tag, mate = match.teams && me && p.team === me.team;
      let yes = some && p !== me && p.alive && p.group.visible && !p.waiting && !Thumbs.scoped();
      if (yes) { onScreen(p.x, p.y + 2.75, p.z); yes = inPicture(40); }
      if (el._on !== yes) { el._on = yes; el.style.display = yes ? '' : 'none'; }
      if (!yes) continue;
      const o = mate ? '0.85' : know(p).seen ? '1' : '0', wide = 10 + Math.max(44, el._n === p.name ? el._w : 0);
      if (el._n !== p.name) { el._n = p.name; el._w = p.tagName.offsetWidth; }
      if (el._o !== o) { el._o = o; el.style.opacity = o; }
      let y = at.y;
      if (o !== '0') {
        for (const q of placed) if (Math.abs(q.x - at.x) < (q.wide + wide) / 2 && y > q.y - 20 && y < q.y + 20) y = q.y - 20;
        placed.push({ x: at.x, y, wide });
      }
      move(el, at.x, y);
      const v = Math.round(Math.max(0, p.hp) * 100) + '%', c = mate ? p.color : '#fff';
      if (el._v !== v) { el._v = v; p.tagHp.style.width = v; }
      if (el._c !== c) { el._c = c; p.tagName.style.color = c; }
      // Somebody with a special shell loaded is worth knowing about, and so is what the game says about them.
      const a = p.next || (p.rapid ? 'rapid' : null), own = rule().badge && phase !== 'lobby' ? rule().badge(p) : null;
      const [has, tint] = own || (a ? [pickupOf(a).name + (p.next ? '' : ` ×${p.rapid}`), pickupOf(a).css] : ['', '']);
      if (el._a !== has) { el._a = has; el.classList.toggle('armed', !!has); p.tagBadge.textContent = has; p.tagBadge.style.color = tint; }
    }
  }

  // ---------------- How far out the artillery's ring is ----------------
  const far = label('far', '<i></i>');
  function ringTag(me) {
    const yes = !!me && Thumbs.lobbing();
    show(far, yes);
    if (!yes) return;
    const x = me.x + Math.sin(Eye.yaw) * Eye.dist, z = me.z + Math.cos(Eye.yaw) * Eye.dist;
    onScreen(x, groundHeight(x, z) + 0.2, z);
    // Just clear of the near side of it.
    const wide = WEAPONS.artillery.splash * Safe.h / 2 / Math.tan(camera.fov * Math.PI / 360) / Math.max(6, at.deep);
    move(far, at.x, at.y + clamp(wide * 0.62, 10, 90) + 13);
    put(far.firstElementChild, me.cool > 0.05 ? `${me.cool.toFixed(1)}s` : `${Math.round(Eye.dist)} m`);
    far.style.color = me.cool > 0.05 ? '#ffd34d' : '';
  }

  // ---------------- The sight ----------------
  const cross = $('#sight'), glass = $('#glass'), readWho = $('#glass .read b'), readAt = $('#glass .read span');
  let foe = false, sy = 0, shown = false;
  const onBall = e => rule().aims().some(q => (e.x - q.x) ** 2 + (e.y - q.y) ** 2 + (e.z - q.z) ** 2 < (q.r + 0.7) ** 2);
  // Quick shots left: that many pips under the crosshair.
  const quick = (el, me) => { const n = String(me.rapid || 0); if (el.dataset.quick !== n) el.dataset.quick = n; };
  function aim(me, dt) {
    const w = me && weaponOf(me), live = !!me && me.alive && (phase === 'play' || phase === 'lobby') && (UI.now() === 'play' || UI.now() === 'warm') && !Plan.isOpen();
    let q = null;
    if (live && Thumbs.scoped()) {
      const hit = predictShot(me); q = hit.hitTank;
      const c = camera.position, deg = Math.round(Eye.pitch * 180 / Math.PI);
      put(readWho, q ? esc(q.name) : ''); readWho.style.color = q ? q.color : '';
      put(readAt, `${Math.round(Math.hypot(hit.x - c.x, hit.y - c.y, hit.z - c.z))} m${deg ? ` · ${deg > 0 ? '+' : ''}${deg}°` : ''}`);
      foe = q ? isEnemy(me, q) : !!rule().aims && onBall(hit);
      glass.classList.toggle('foe', foe);
      quick(glass, me);
    }
    const on = live && !Thumbs.scoped() && w.flat && me.beam.visible;
    show(cross, on || (live && w && !w.flat && performance.now() - marked < 700));
    if (on) {
      q = me.sighted; foe = q ? isEnemy(me, q) : !!rule().aims && onBall(me.beamEnd);
      onScreen(me.beamEnd.x, me.beamEnd.y, me.beamEnd.z);
      // How far away it lands jumps about as the gun goes over things; the sight glides.
      sy = shown ? sy + (at.y - sy) * (1 - Math.exp(-26 * dt)) : at.y;
      move(cross, at.x, sy);
      cross.classList.toggle('foe', foe); cross.classList.toggle('mate', !!q && !foe);
      const cool = me.cool > 0.02;
      cross.classList.toggle('cool', cool);
      quick(cross, me);
      if (cool) cross.style.setProperty('--p', (c01(1 - me.cool / w.reload) * 100).toFixed(1));
    } else if (!live || !Thumbs.scoped()) foe = false;
    cross.classList.toggle('bare', !on);
    shown = on;
  }

  // ---------------- What our shots did ----------------
  const numbers = [];
  let marked = -9e9;
  function landed(rows, kill) {
    let any = false;
    for (const [i, dmg, down] of rows) {
      const p = players[i];
      if (!p) continue;
      any = true;
      if (!dmg && !down) continue;                      // where nobody is hurt there is nothing to count
      // A volley of pellets adds up to one number.
      let n = numbers.find(q => q.p === p && q.t < 0.35);
      if (!n) {
        if (numbers.length > 7) numbers.shift().el.remove();
        numbers.push(n = { p, t: 0, sum: 0, el: label('dmg'), x: p.x, y: p.y + 2.2, z: p.z });
      }
      n.sum += dmg; n.el.classList.toggle('kill', !!down || n.el.classList.contains('kill'));
      n.el.innerHTML = `<i>${Math.min(100, n.sum)}</i>`; n.t = 0;
    }
    // With nobody on the list it was the ball.
    const ball = !rows.length && rule().aims && rule().aims()[0];
    if (!any && !ball) return;
    marked = performance.now();
    if (!Thumbs.scoped() && !shown) { const p = ball || players[rows[0][0]]; onScreen(p.x, p.y + (ball ? 0 : 1.2), p.z); move(cross, at.x, at.y); }
    restart(Thumbs.scoped() ? glass : cross, kill ? 'down' : 'hit');
    if (kill) { sfxTone(0.09, 990, 990, 0.12, 'triangle'); sfxTone(0.2, 1480, 1480, 0.13, 'triangle', 0.08); } else sfxTone(0.06, 1250, 1100, 0.12, 'triangle');
  }
  // Something of ours: it goes up from where we got it.
  function gain(text, x, y, z) {
    const n = { p: null, t: 0, sum: 0, el: label('dmg gain', `<i>${text}</i>`), x, y, z };
    if (numbers.length > 9) numbers.shift().el.remove();
    numbers.push(n);
    roseT = performance.now();
  }
  function floatNumbers(dt) {
    for (let i = numbers.length - 1; i >= 0; i--) {
      const n = numbers[i];
      n.t += dt;
      if (n.t > 0.85) { n.el.remove(); numbers.splice(i, 1); continue; }
      onScreen(n.x, n.y, n.z);
      n.el.style.visibility = inPicture(30) ? '' : 'hidden';
      move(n.el, at.x, at.y);
    }
  }

  // ---------------- What theirs did ----------------
  // An arc on the side a hit came from, which stays put while you turn to face it.
  const arcs = [], hurt = $('#hurt');
  function struck(by, shield) {
    if (!shield && modeDef().heal !== false) restart(hurt, 'on');
    if (!by) return;
    const g = document.createElementNS('http://www.w3.org/2000/svg', 'g'), a = 21 * Math.PI / 180, x = Math.sin(a) * 90, y = -Math.cos(a) * 90;
    const d = `M${-x} ${y}A90 90 0 0 1 ${x} ${y}`;
    g.innerHTML = `<path class="edge" d="${d}"/><path d="${d}"/>`;
    if (shield) g.style.stroke = '#8eeaff';
    $('#arcs').append(g); arcs.push({ g, by, t: 0 });
    if (arcs.length > 4) arcs.shift().g.remove();
  }
  function turnArcs(me, dt) {
    for (let i = arcs.length - 1; i >= 0; i--) {
      const a = arcs[i];
      a.t += dt;
      if (a.t > 1.5 || !me) { a.g.remove(); arcs.splice(i, 1); continue; }
      a.g.setAttribute('transform', `rotate(${((Eye.yaw - Math.atan2(a.by[0] - me.x, a.by[1] - me.z)) * 180 / Math.PI).toFixed(1)})`);
    }
  }

  // ---------------- The state of the tank ----------------
  const vital = $('#vital'), bars = $('#vital .hp'), says = $('#say');
  // One line about how things stand for this player, where the game has one.
  function told(me, at0) {
    const q = me && phase === 'play' && (at0 === 'play' || at0 === 'dead') && rule().note ? rule().note(me) : null;
    show(says, !!q);
    if (q) { put(says, esc(q.t) + (q.n === undefined ? '' : `<b>${q.n}</b>`)); says.classList.toggle('hot', !!q.hot); }
    return !!q;
  }
  function health(me) {
    const v = Math.max(0, me.hp), n = Math.ceil(v * 100 - 1e-6);
    if (bars._v !== n) { bars._v = n; bars.style.setProperty('--v', v.toFixed(3)); put('#hpNum', String(n)); }
    vital.classList.toggle('mid', v < 0.65 && v >= 0.35); vital.classList.toggle('low', v < 0.35);
    hurt.classList.toggle('low', v < 0.3 && me.alive && phase === 'play');
    const c = [], chip = (css, ic, text) => c.push(`<span style="--c:${css}">${ic[0] === '<' ? ic : icon(ic)}${text}</span>`);
    if (me.undead) chip('#9be35a', modeIcon('zombie'), 'Zombie');
    if (me.shieldHold) chip('#5fd3f3', 'shield', 'Shield');
    if (me.next) chip(pickupOf(me.next).css, me.next, pickupOf(me.next).name);
    if (me.rapid) chip(pickupOf('rapid').css, 'rapid', `Rapid ×${me.rapid}`);
    if (me.boostT > 0) chip('#c6f53d', 'speed', `${Math.max(1, Math.ceil(Room.as === 'host' ? me.boostT : me.boostLeft || 1))}s`);
    if (me.carrying != null && TEAMS[me.carrying]) chip(TEAMS[me.carrying].hex, 'flag', 'Bring it home');
    put('#chips', c.join(''));
  }

  // ---------------- The score ----------------
  let scoreDue = 0, roseT = -1e9;
  // The clock, and what it is called when it has run out and nobody is ahead.
  const clk = more => `<div class="t${phase === 'play' && (match.extra || clock <= 30) && match.time ? ' hot' : ''}">${match.time ? clockText() : ''}${match.extra ? '' : `<small>${more}</small>`}</div>`;
  function tally(me) {
    const d = modeDef();
    let html = '', objs = '';
    if (phase === 'lobby') html = '<div class="t"><small>Warm-up</small></div>';
    else if (d.timed) {
      // Ours, the clock, and whoever has the most of the others.
      const all = ranking(), rival = all.find(p => p !== me && tanksInRound.includes(p)), top = leader(), n = p => p[d.count] || 0;
      const box = (p, cls, name) => `<div class="s${cls}" style="--c:${p.color}">${p === top ? icon('crown') : name ? '' : modeIcon(match.mode)}${name ? `<small>${esc(p.name)}</small>` : ''}${n(p)}</div>`;
      html = (me ? box(me, ` me${performance.now() - roseT < 420 ? ' up' : ''}`) : '') + clk('left') + (rival ? box(rival, '', true) : '');
    } else if (!match.teams) {
      // Whoever has turned, or has the bomb, is not a mark like the rest.
      const mark = p => (!p.alive || !(p.undead || p.bomb) ? `<i class="p${p.alive ? '' : ' out'}" style="--c:${p.color}"></i>`
        : `<i class="m${p.bomb ? ' con' : ''}" style="--c:${p.undead ? '#9be35a' : p.color}">${modeIcon(p.undead ? 'zombie' : 'bomb')}</i>`);
      html = `<div class="t"><small>Round</small>${round}<small>of ${match.rounds}</small></div>` + tanksInRound.map(mark).join('');
    } else {
      const { s } = standing(), left = Math.ceil(match.teamCount / 2);
      const box = t => `<div class="s${me && me.team === t ? ' me' : ''}" style="--c:${TEAMS[t].hex}">${s[t]}</div>`;
      const all = s.map((_, t) => t);
      html = all.slice(0, left).map(box).join('')
        + clk(`to ${match.target}`)
        + all.slice(left).map(box).join('');
      objs = zones.map(z => {
        const taking = z.capTeam >= 0 && z.capTeam !== z.owner && z.cap > 0;
        return `<div class="${z.contest || taking ? 'con' : ''}" style="--c:${taking ? TEAMS[z.capTeam].hex : sideHex(z.owner)}"><i style="width:${z.owner >= 0 && !taking ? 100 : Math.round(z.cap * 20) * 5}%"></i><b>${zoneLetter(z)}</b></div>`;
      }).join('');
      if (flagState.length) objs = flagState.filter(f => f.state !== 'off').map(f => `<div class="fl${f.state === 'carried' ? ' con' : ''}" style="--c:${TEAMS[f.team].hex}">${icon('flag')}${f.state === 'home' ? '' : `<b>${f.state === 'carried' ? (f.carrier ? esc(f.carrier.name) : 'taken') : 'down'}</b>`}</div>`).join('');
    }
    // What the game itself has to say, in a word.
    if (rule().line && phase === 'play') objs = rule().line(me).map(q => `<div class="ln${q.hot ? ' con' : ''}" style="--c:${q.c || '#ffd34d'}">${esc(q.t)}${q.n === undefined ? '' : `<b>${q.n}</b>`}</div>`).join('');
    put('#score', html); put('#objs', objs);
    $('#score').classList.toggle('many', match.teams && match.teamCount > 2);
  }

  // ---------------- The way to things ----------------
  // Points and flags have a marker over them. When they are out of the picture it
  // waits at the edge, on the side they are on.
  const goals = [], SIGN = {
    ball: modeIcon('ball'), coin: modeIcon('gold'), bomb: modeIcon('bomb'), zombie: modeIcon('zombie'), crown: icon('crown'), goal: icon('goal'), ram: icon('ram'), prey: icon('scope'),
  };
  function wanted(me) {
    const out = [], carrying = me && me.carrying != null;
    for (const z of zones) out.push({ x: z.x, y: z.y + 6.6, z: z.z, c: sideHex(z.owner), t: `<b>${zoneLetter(z)}</b>`, con: z.contest });
    for (const f of flagState) {
      if (f.state === 'off' || (me && f.carrier === me)) continue;
      const own = me && f.team === me.team;
      if (own && f.state === 'home' && !carrying) continue;             // nothing to do there
      out.push({ x: f.x, y: f.y + (f.state === 'carried' ? 2.4 : 5.4), z: f.z, c: TEAMS[f.team].hex, t: icon('flag'), con: own && f.state !== 'home' });
    }
    if (rule().marks) for (const q of rule().marks(me)) out.push({ ...q, t: SIGN[q.ic] || '', word: q.t });
    return out;
  }
  function pointers(me) {
    const list = me && (phase === 'play' || phase === 'intro') && !Thumbs.scoped() && !Thumbs.lobbing() ? wanted(me) : [];
    while (goals.length < list.length) goals.push(label('goal', '<div></div><small></small><u></u>'));
    goals.forEach((el, i) => {
      const q = list[i];
      show(el, !!q);
      if (!q) return;
      const [box, far, tip] = el.children, d = Math.hypot(q.x - me.x, q.z - me.z);
      onScreen(q.x, q.y, q.z);
      const cx = Safe.w / 2, cy = Safe.h / 2, rx = cx - Math.max(Safe.l, Safe.r) - 34, ry = cy - 84;
      let x = at.x - cx, y = at.y - cy, edge = at.deep < 0.5;
      if (edge) { const l = Math.hypot(at.vx, at.vy) || 1; x = at.vx / l * 9e3; y = at.vy / l * 9e3; if (y < 0) y *= 0.2; }
      const over = Math.hypot(x / rx, y / ry);
      if (over > 1) { x /= over; y /= over; edge = true; }
      move(el, cx + x, cy + y);
      el.classList.toggle('edge', edge); el.classList.toggle('con', !!q.con);
      if (edge) tip.style.transform = `rotate(${Math.atan2(y, x).toFixed(3)}rad)`;
      if (el._c !== q.c) { el._c = q.c; el.style.setProperty('--c', q.c); }
      put(box, q.t); put(far, q.word ? `<b>${q.word}</b> ${Math.round(d)}` : `${Math.round(d)}`);
      // Out of the way of what is being aimed at, and gone where it can be seen without.
      const o = !edge && d < q.near ? '0' : !edge && Math.hypot(x, y) < 60 ? '0.35' : d < 9 && !edge ? '0.5' : '1';
      if (el._o !== o) { el._o = o; el.style.opacity = o; }
    });
  }

  // ---------------- Crates ----------------
  // What is in the nearest few that can be seen from here.
  const cratesNow = () => (Room.as === 'guest'
    ? View.crates().filter(c => c.grp.visible).map(c => ({ kind: c.kind, x: c.grp.position.x, y: c.grp.position.y, z: c.grp.position.z, landed: c.halo.visible, alpha: c.alpha }))
    : crates.map(c => ({ kind: c.kind, x: c.x, y: c.h, z: c.z, landed: c.landed, alpha: c.alpha })));
  const tags = [];
  let lying = [], crateDue = 0;
  function cargo(me, dt) {
    if ((crateDue -= dt) <= 0) {
      crateDue = 0.2;
      const c = camera.position;
      lying = !me || phase !== 'play' ? [] : cratesNow().map(q => ({ ...q, d: Math.hypot(q.x - me.x, q.z - me.z) })).filter(q => q.d < 30 && !lineBlocked(c.x, c.y, c.z, q.x, q.y + 2, q.z)).sort((a, b) => a.d - b.d).slice(0, 3);
    }
    while (tags.length < lying.length) tags.push(label('crate', '<i></i>'));
    tags.forEach((el, i) => {
      const q = lying[i];
      let yes = !!q && !Thumbs.scoped() && !Thumbs.lobbing();
      if (yes) { onScreen(q.x, q.y + 3.1, q.z); yes = inPicture(30); }
      show(el, yes);
      if (!yes) return;
      const def = PICKUPS.find(k => k.key === q.kind) || PICKUPS[0];
      move(el, at.x, at.y);
      if (el._c !== def.css) { el._c = def.css; el.style.setProperty('--c', def.css); }
      put(el.firstElementChild, def.name);
      const o = String(q.alpha == null ? 1 : Math.round(q.alpha * 10) / 10);
      if (el._o !== o) { el._o = o; el.style.opacity = o; }
    });
  }

  // ---------------- Every frame ----------------
  // `from` is whoever's surroundings are being looked at: our own tank, or the one being watched.
  function update(dt, from, yaw) {
    const me = mine(), at0 = UI.now(), t = performance.now() / 1000, driving = at0 === 'play' || at0 === 'warm';
    lookOut(dt, t); names(me, driving || ['dead', 'out', 'watch'].includes(at0)); ringTag(me); aim(me, dt); floatNumbers(dt); turnArcs(driving ? me : null, dt);
    pointers(driving || at0 === 'watch' ? from : null);
    cargo(driving ? me : null, dt);
    const word = told(me, at0);
    show(vital, !!me && (driving || word)); show(hurt, driving && !!me);
    vital.classList.toggle('bare', !driving || modeDef().heal === false);
    if (me && driving) health(me); else if (word) put('#chips', '');
    const hudOn = !!from && ['warm', 'play', 'dead', 'out', 'watch'].includes(at0);
    show('#radar', hudOn && at0 !== 'out');
    if (hudOn) {
      if (at0 !== 'out' && !Thumbs.scoped() && !Plan.isOpen()) Radar.draw(dt, from, yaw);
      if ((scoreDue -= dt) <= 0) { scoreDue = 0.15; tally(me); }
    }
  }
  return { update, stale() { scoreDue = 0; }, landed, struck, gain, knows, onFoe: () => foe, cratesNow };
})();
