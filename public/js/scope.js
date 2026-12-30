'use strict';
// The picture on a controller while somebody aims down their gun. The phone page opens
// this page in a frame with ?scope on the end, hands on the stream it gets from the big
// screen, and says where they are looking. All that is drawn here is the world: straight
// down the sniper's barrel, where the middle of the picture is where the shell goes, or
// over the cannon's right shoulder, with the red line along it. The rim, the crosshair
// and the buttons are the phone page's (pad-scope.js).

const Scope = (() => {
  const WIDE = 46 * Math.PI / 180;             // how much the shorter side of the picture takes in, zoomed right out
  let awake = false, current = false, yaw = 0, pitch = 0, zoom = 1, kick = 0, baked = null, lensOf = '';
  let seen = { live: false, range: 0, who: '', color: '', foe: false, x: 0.5, y: 0.5 };
  const me = () => players.find(p => p.own), glass = p => weaponOf(p).sight === 'glass', _at = new THREE.Vector3();

  function fit() {
    if (!innerWidth || !innerHeight) return;   // tucked away: it has no size yet
    resize();
    camera.near = 0.1; lensOf = '';
    lens();
  }
  // Twice the zoom is everything twice the size.
  function lens() {
    camera.fov = 2 * Math.atan(Math.tan(WIDE / 2) / zoom / Math.min(1, camera.aspect)) * 180 / Math.PI;
    camera.updateProjectionMatrix();
  }

  // The arena casts its shadows once and they are kept, so a phone only ever pays
  // for them when the arena changes. Nothing that moves is in them.
  function bake() {
    baked = MAP;
    if (renderer.isSoft) return;
    for (const p of players) p.group.visible = false;
    scene.fog.near = ARENA * 1.1; scene.fog.far = ARENA * 4 + 60;
    renderer.shadowMap.needsUpdate = true;
    renderer.render(scene, camera);
  }
  // Another one draws from now on, or the same one has lost everything it had.
  Picture.on(() => { baked = null; if (MAP && current) bake(); });

  // One message of the stream, exactly as the big screen sent it.
  function feed(data) {
    View.feed(data);
    if (data.startsWith('{"t":"f"')) current = true;
    if (MAP && MAP !== baked) bake();
  }

  // Our own shot: the kick of the gun, and no fireball in the lens.
  function own(ev) {
    const p = me();
    if (!p || Math.hypot(ev.x - p.x, ev.z - p.z) > CFG.muzzleFwd + 0.8) return false;
    if (!reduceMotion) kick = 1;
    return glass(p);
  }

  function draw(dt) {
    if (!awake || !current || !MAP || !camera.aspect) return;
    View.apply(dt);
    updateStrikes(dt); updateHoles(dt); if (rule().draw) rule().draw(dt); updateParticles(dt); updateScorch(dt);
    flashLight.intensity = Math.max(0, flashLight.intensity - dt * 18);
    for (const q of players) { q.guide.count = 0; q.chev.visible = false; }
    const p = me();
    seen.live = !!p && p.alive;
    if (!seen.live) return;
    p.scope = p;                                // from when the button was pressed, not from when word of it is back
    kick = Math.max(0, kick - dt * 3.2);
    const inside = glass(p), by = heldGun(p, yaw, pitch);
    p.tr = wrap(by.yaw - p.h); p.elev = by.pitch;
    p.group.visible = !inside;
    let hit;
    if (inside) {
      // Down the barrel, or as far down it as a wall in front allows.
      const fx = Math.sin(yaw), fz = Math.cos(yaw), wall = muzzleBlock(p, yaw);
      const reach = wall ? Math.max(0, Math.hypot(wall.x - p.x, wall.z - p.z) - 0.5) : CFG.muzzleFwd;
      camera.position.set(p.x + fx * (reach - kick * 0.25), p.y + CFG.muzzleY, p.z + fz * (reach - kick * 0.25));
      camera.rotation.set(pitch + kick * kick * 0.03, yaw + Math.PI, 0, 'YXZ');
      if (lensOf !== 'glass') { lensOf = 'glass'; lens(); }
      hit = predictShot(p);
    } else {
      poseTank(p); updateAimGuide(p, true);
      const v = shoulderView(p, p.y, yaw, pitch, kick);
      camera.position.set(v.x, v.y, v.z); camera.rotation.set(v.pitch, v.yaw + Math.PI, 0, 'YXZ');
      if (camera.fov !== v.fov || lensOf !== 'shoulder') { lensOf = 'shoulder'; camera.fov = v.fov; camera.updateProjectionMatrix(); }
      camera.updateMatrixWorld();
      hit = { x: p.beamEnd.x, y: p.beamEnd.y, z: p.beamEnd.z, hitTank: p.sighted };
      _at.copy(p.beamEnd).project(camera); seen.x = (_at.x + 1) / 2; seen.y = (1 - _at.y) / 2;
    }
    shadeTanks();
    const q = hit.hitTank;
    seen.range = Math.hypot(hit.x - camera.position.x, hit.y - camera.position.y, hit.z - camera.position.z);
    seen.who = q ? q.name : ''; seen.color = q ? q.color : ''; seen.foe = !!q && isEnemy(p, q);
    renderer.render(scene, camera);
  }

  if (ROLE === 'scope') { addEventListener('resize', fit); fit(); }
  return {
    feed, own, draw,
    map: () => MAP && MAP.name,
    // The phone holds the crosshair and the zoom. Gives back what is under it.
    look(y, p, z) {
      yaw = y; pitch = p;
      if (z !== zoom) { zoom = z; lensOf = ''; }
      return seen;
    },
    // Opened or put away. What it last saw is out of date by the next time.
    awake: () => awake,
    wake(on) { awake = on; current = false; kick = 0; seen.live = false; View.forget(); if (on) fit(); },
  };
})();
// The phone page reaches in from outside the frame, where a const cannot be seen.
if (ROLE === 'scope') window.Scope = Scope;
