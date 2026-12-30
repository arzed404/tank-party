'use strict';
// The picture on a phone that plays: the camera behind the tank, and the sky,
// shade and haze that only matter from down there.

// What a second screen watching this phone's game starts out on (net.js).
const cam = { x: 0, z: 0, d: 90, y: 0 };

// ---------------- Sky and shade ----------------
const Look = (() => {
  // Overhead, per arena. At the horizon the sky is the arena's own haze.
  const ZENITH = { quarry: 0x4a6f86, canyon: 0x5b8bb0, yard: 0x4c6377, atoll: 0x2f7fc4, highland: 0x55809c, dunes: 0x6494bb, works: 0x465a6c };
  const dome = new THREE.Mesh(new THREE.SphereGeometry(400, 24, 14), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false,
    uniforms: { haze: { value: new THREE.Color() }, top: { value: new THREE.Color() }, glow: { value: new THREE.Color() }, sun: { value: new THREE.Vector3(0, 1, 0) } },
    vertexShader: 'varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform vec3 haze, top, glow, sun; varying vec3 vDir;
      void main(){
        vec3 d = normalize(vDir);
        float up = smoothstep(0.0, 0.75, d.y), s = max(0.0, dot(d, sun));
        vec3 c = mix(haze, top, pow(up, 0.75));
        c += glow * (0.22 * pow(s, 5.0) + 0.35 * pow(s, 60.0) + smoothstep(0.9985, 0.9992, s) * 0.6);
        gl_FragColor = vec4(c, 1.0);
      }`,
  }));
  dome.renderOrder = -10; dome.frustumCulled = false; scene.add(dome);

  // Clouds: a few dozen flattened lumps, in clumps, going slowly round.
  const LUMPS = 66, clouds = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshLambertMaterial({ color: 0xffffff, transparent: true, opacity: 0.86, fog: false, depthWrite: false, flatShading: false }), LUMPS);
  clouds.frustumCulled = false; clouds.renderOrder = -9; scene.add(clouds);
  {
    const m = new THREE.Matrix4(), q = new THREE.Quaternion();
    let n = 0;
    for (let k = 0; k < 11; k++) {
      const a = k / 11 * TAU + hash3(k, 1, 2) * 0.4, r = 210 + hash3(k, 3, 1) * 110, y = 62 + hash3(k, 5, 5) * 58, big = 0.7 + hash3(k, 7, 2) * 0.7;
      for (let i = 0; i < 6; i++, n++) {
        const along = (i - 2.5) * 13 * big, s = (11 + hash3(k, i, 3) * 9) * big * (1 - Math.abs(i - 2.5) * 0.17);
        m.compose(new THREE.Vector3(Math.sin(a) * r + Math.cos(a) * along, y + hash3(i, k, 9) * 6 * big, Math.cos(a) * r - Math.sin(a) * along), q, new THREE.Vector3(s, s * 0.34, s * 0.8));
        clouds.setMatrixAt(n, m);
      }
    }
  }

  // A tank's shade on the ground, soft at the rim. The arena's own shadows are
  // drawn once and kept, so nothing that moves can be in them.
  const shadeMat = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const g = c.getContext('2d'), img = g.createImageData(64, 64);
    for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) {
      const u = Math.max(0, Math.abs(x - 31.5) / 32 - 0.42) / 0.58, v = Math.max(0, Math.abs(y - 31.5) / 32 - 0.5) / 0.5;
      img.data[(y * 64 + x) * 4 + 3] = 255 * smooth(c01(1 - Math.hypot(u, v)));
    }
    g.putImageData(img, 0, 0);
    return new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), color: 0x000000, transparent: true, opacity: 0.5, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  })();
  const shadeGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const shades = [];
  const _t = new THREE.Vector3(), _a = new THREE.Quaternion(), _b = new THREE.Quaternion();
  function underTanks() {
    while (shades.length < players.length) { const m = new THREE.Mesh(shadeGeo, shadeMat); m.renderOrder = 1; scene.add(m); shades.push(m); }
    shades.forEach((m, i) => {
      const p = players[i];
      m.visible = !!p && p.group.visible;
      if (!m.visible) return;
      const y = Math.max(groundHeight(p.x, p.z), p.y - 6), n = groundNormal(p.x, p.z), s = 1 + (p.y - y) * 0.1;
      m.position.set(p.x - sunDir.x * 0.35, y + 0.045, p.z - sunDir.z * 0.35);
      m.quaternion.copy(_a.setFromUnitVectors(UP3, _t.set(n.x, n.y, n.z))).multiply(_b.setFromAxisAngle(UP3, p.h));
      m.scale.set(3.9 * s, 1, 4.5 * s);
    });
  }

  const sunDir = new THREE.Vector3(0, 1, 0);
  let dressed = null, baked = null;
  function newArena() {
    dressed = MAP;
    const u = dome.material.uniforms, haze = new THREE.Color(MAP.sky);
    u.haze.value.copy(haze);
    u.top.value.setHex(ZENITH[MAP.key] || 0x4c6f88);
    u.glow.value.copy(sun.color).lerp(haze, 0.35);
    sunDir.copy(sun.position).normalize();
    // The sun you see hangs lower than the light that is thrown, or nobody ever would.
    u.sun.value.set(sunDir.x, 0.42, sunDir.z).normalize();
    clouds.material.color.copy(haze).lerp(new THREE.Color(0xffffff), 0.72);
    clouds.material.emissive.copy(haze).multiplyScalar(0.35);
    surround();
  }
  // Everything that stands still casts its shadow, once per arena and mode.
  function bake() {
    baked = objGroup;
    const moving = scene.children.filter(o => o.visible && !o.isLight && o !== mapGroup && o !== objGroup);
    for (const o of moving) o.visible = false;
    renderer.shadowMap.needsUpdate = true;
    renderer.render(scene, camera);
    for (const o of moving) o.visible = true;
  }
  // A phone may throw a page's graphics away while it is in the background. The rest
  // comes back by itself; the shadows have to be cast again.
  canvas.addEventListener('webglcontextrestored', () => { baked = null; });

  // How high whatever stands outside the arena reaches, over every metre of
  // ground: the camera may back out over it, but not into it.
  const OUT = 15;
  let tops = null, half = 0, side = 0;
  function surround() {
    half = ARENA + OUT; side = Math.ceil(half * 2) + 1;
    tops = new Float32Array(side * side).fill(-1e3);
    const mark = (x, z, r, y) => {
      if (Math.abs(x) - r > half || Math.abs(z) - r > half || edgeDist(x, z) < -r) return;
      for (let j = Math.max(0, Math.floor(z - r + half)); j <= Math.min(side - 1, Math.floor(z + r + half)); j++)
        for (let i = Math.max(0, Math.floor(x - r + half)); i <= Math.min(side - 1, Math.floor(x + r + half)); i++) if (y > tops[j * side + i]) tops[j * side + i] = y;
    };
    const v = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()], one = new THREE.Matrix4();
    for (const m of mapGroup.children) {
      if (!m.isMesh || m.userData.keep || m.material.transparent) continue;
      m.updateMatrix();
      if (!m.geometry.boundingBox) m.geometry.computeBoundingBox();
      if (m.isInstancedMesh) {
        for (let k = 0; k < m.count; k++) {
          m.getMatrixAt(k, one);
          const b = m.geometry.boundingBox.clone().applyMatrix4(one);
          mark((b.min.x + b.max.x) / 2, (b.min.z + b.max.z) / 2, Math.max(b.max.x - b.min.x, b.max.z - b.min.z) / 2, b.max.y);
        }
        continue;
      }
      const pos = m.geometry.attributes.position, idx = m.geometry.index, count = idx ? idx.count : pos.count;
      for (let t = 0; t + 2 < count; t += 3) {
        for (let k = 0; k < 3; k++) v[k].fromBufferAttribute(pos, idx ? idx.getX(t + k) : t + k).applyMatrix4(m.matrix);
        const [a, b, c] = v, x0 = Math.min(a.x, b.x, c.x), x1 = Math.max(a.x, b.x, c.x), z0 = Math.min(a.z, b.z, c.z), z1 = Math.max(a.z, b.z, c.z);
        if (Math.max(x1 - x0, z1 - z0) > 30) continue;                      // the ground of the place itself
        const x = (x0 + x1) / 2, z = (z0 + z1) / 2;
        if (edgeDist(x, z) > -1) mark(x, z, Math.max(x1 - x0, z1 - z0) / 2, Math.max(a.y, b.y, c.y));
      }
    }
  }
  function outsideTop(x, z) {
    const i = Math.floor(x + half), j = Math.floor(z + half);
    return i < 0 || j < 0 || i >= side || j >= side ? 1e3 : tops[j * side + i];
  }

  function update(dt) {
    if (dressed !== MAP) newArena();
    if (baked !== objGroup) bake();
    dome.position.copy(camera.position);
    clouds.position.set(camera.position.x, 0, camera.position.z);
    clouds.rotation.y += dt * 0.0035;
    underTanks();
  }
  return { update, outsideTop, sunDir };
})();

// ---------------- Camera ----------------
// One pose - a place, two angles and a lens - worked out afresh every frame by
// whichever way of looking is on. Changing from one to another is a short glide,
// except for the way you look yourself: that is never held up.
const Cam = (() => {
  const DEG = Math.PI / 180;
  const EYE = 1.75;                                     // the spot it turns about, over the tracks
  const LEVEL = 20 * DEG, LOW = 5 * DEG, HIGH = 44 * DEG;      // how far above the tank it looks from
  const LEAD = 9.5 * DEG;                               // and how far over the tank it looks
  const still = { x: 0, y: 40, z: 60, yaw: 0, pitch: -0.5, fov: 50 };
  const now = { ...still }, from = { ...still };
  const FAR = 10.8, TALL = 13;                          // how far back it hangs, on its side and held upright
  let way = '', t = 1, span = 1, ride = 0, orbit = 0.6, reach = 8, lift = 0, speedy = 0, hidden = null;
  const portrait = () => camera.aspect < 1;
  // As much across as fits, whichever way the phone is held.
  const lens = (land, port) => (portrait() ? port : clamp(land * clamp(1.9 / camera.aspect, 0.9, 1.25), 40, 72));

  // May the camera be here? Clear of the ground, of anything solid, and outside
  // the arena of whatever has been put there for looks.
  const PAD = 0.4;
  function clear(x, y, z) {
    if (y < groundHeight(x, z) + 0.5) return false;
    if (edgeDist(x, z) > 0.2) return y > Look.outsideTop(x, z) + 0.3;
    for (const o of oCells.get(cellKey(Math.floor(x / OGRID), Math.floor(z / OGRID))) || NO_OBSTACLES)
      if (y < o.top + PAD && y > o.base - 0.6 && insideObstacle(o, x, z, PAD)) return false;
    return true;
  }
  // How far back it can go from (x, y, z) before something is in the way.
  function room(x, y, z, yaw, el, want) {
    const c = Math.cos(el), sx = -Math.sin(yaw) * c, sz = -Math.cos(yaw) * c, sy = Math.sin(el);
    for (let d = 1.2; d < want; d += 0.3) if (!clear(x + sx * d, y + sy * d, z + sz * d)) return Math.max(1.2, d - 0.35);
    return want;
  }
  // Behind a tank: as far back as there is room for. With a wall at its back it
  // comes up over the tank, as long as that buys it more than it costs.
  const STEP = 7 * DEG, SIDES = [[0.1, 0.4], [0.22, 1.3], [0.42, 3.2]];
  function behind(p, yaw, el, dt, far, snap) {
    const y = ride + EYE;
    let best = 0, score = -1e9;
    for (let k = 0; k <= 7; k++) {
      const r = room(p.x, y, p.z, yaw, el + k * STEP, far), s = r - k * 0.5;
      if (s > score + 0.05) { score = s; best = k * STEP; }
      if (r >= far) break;                              // no higher one can do better
    }
    lift = snap ? best : lift + (best - lift) * (1 - Math.exp((best > lift ? -9 : -3) * dt));
    const e = el + lift, free = room(p.x, y, p.z, yaw, e, far);
    // A corner coming round from the side has it moving in before it gets there.
    let to = free;
    for (const [off, spare] of SIDES) for (const s of [-1, 1]) to = Math.min(to, room(p.x, y, p.z, yaw + s * off, e, far) + spare);
    const was = reach;
    reach = snap ? free : reach + (to - reach) * (1 - Math.exp((to < reach ? -9 : -3) * dt));
    // Something there already: in front of it, fast, but as a movement and not a cut.
    if (reach > free + 0.1) reach = Math.max(free + 0.1, was - 58 * dt);
    // Close up, the tank sinks to the foot of the picture and leaves the view free.
    const near = 1 - c01((reach - 3) / 5), c = Math.cos(e) * reach;
    return { x: p.x - Math.sin(yaw) * c, y: y + Math.sin(e) * reach + near * 0.35, z: p.z - Math.cos(yaw) * c, yaw, pitch: -(e - LEAD - near * 7 * DEG - lift * 0.35) };
  }
  // Looking at a spot from a spot.
  function at(x, y, z, tx, ty, tz) { return { x, y, z, yaw: Math.atan2(tx - x, tz - z), pitch: Math.atan2(ty - y, Math.hypot(tx - x, tz - z)) }; }

  const ways = {
    // Round the arena, before there is anything to follow.
    orbit(o, dt) {
      orbit += dt * 0.055;
      const r = ARENA * (portrait() ? 1.5 : 1.12), x = Math.sin(orbit) * r, z = Math.cos(orbit) * r;
      return { ...at(x, ARENA * 0.55 + 6, z, 0, portrait() ? -ARENA * 0.25 : 0, 0), fov: lens(46, 62) };
    },
    // Your own tank in front of you, while you choose what to put on it.
    front(o, dt) {
      const p = o.p, a = p.h + 0.62 + Math.sin(performance.now() / 4200) * 0.22, d = portrait() ? 9.2 : 7.4;
      const x = p.x + Math.sin(a) * d, z = p.z + Math.cos(a) * d, y = Math.max(p.y + 2.5, groundHeight(x, z) + 0.8, edgeDist(x, z) > 0 ? Look.outsideTop(x, z) + 0.4 : -9);
      const v = at(x, y, z, p.x, p.y + 1, p.z);
      return { ...v, pitch: v.pitch - (portrait() ? 13 : 7.5) * DEG, fov: lens(46, 58) };
    },
    chase(o, dt, snap) {
      const v = behind(o.p, o.yaw, clamp(o.el, LOW, HIGH), dt, portrait() ? TALL : FAR, snap);
      speedy += ((o.p.boostT > 0 && o.p.alive ? 1 : 0) - speedy) * (1 - Math.exp(-5 * dt));
      return { ...v, fov: lens(57, 74) + speedy * 7 };
    },
    // Up over the arena, to put the artillery's ring where it should go.
    lob(o) {
      const p = o.p, D = o.dist, back = 6.5 + D * 0.12, y = p.y + 9.5 + D * 0.3;
      let x = p.x - Math.sin(o.yaw) * back, z = p.z - Math.cos(o.yaw) * back, h = y;
      if (edgeDist(x, z) > 0) h = Math.max(h, Math.min(p.y + 26, Math.max(groundHeight(x, z), Look.outsideTop(x, z)) + 1.5));
      const f = D * 0.56, v = at(x, h, z, p.x + Math.sin(o.yaw) * f, p.y, p.z + Math.cos(o.yaw) * f);
      return { ...v, yaw: o.yaw, fov: lens(57, 72) };
    },
    // Straight down the barrel, or as far down it as a wall in front allows.
    scope(o) {
      const p = o.p, fx = Math.sin(o.yaw), fz = Math.cos(o.yaw), wall = muzzleBlock(p, o.yaw);
      const d = (wall ? Math.max(0, Math.hypot(wall.x - p.x, wall.z - p.z) - 0.5) : CFG.muzzleFwd) - o.kick * 0.25;
      // The shorter side of the picture takes in the same at every shape of screen, and twice the zoom is everything twice the size.
      return { x: p.x + fx * d, y: ride + CFG.muzzleY, z: p.z + fz * d, yaw: o.yaw, pitch: o.pitch + o.kick * o.kick * 0.03, fov: 2 * Math.atan(Math.tan(23 * DEG) / o.zoom / Math.min(1, camera.aspect)) / DEG };
    },
    // Round what is left of it.
    wreck(o, dt) {
      orbit += dt * 0.16;
      const p = o.p, d = portrait() ? 15 : 12;
      let e = 30 * DEG, free = room(p.x, p.y + 1.6, p.z, orbit, e, d);
      if (free < d * 0.7) { e = 52 * DEG; free = room(p.x, p.y + 1.6, p.z, orbit, e, d); }
      const x = p.x - Math.sin(orbit) * Math.cos(e) * free, z = p.z - Math.cos(orbit) * Math.cos(e) * free, v = at(x, p.y + 1.6 + Math.sin(e) * free, z, p.x, p.y + 1, p.z);
      return { ...v, pitch: v.pitch - (portrait() ? 11 : 5) * DEG, fov: lens(52, 66) };
    },
  };
  // How long the glide into each of them takes.
  const GLIDE = { orbit: 1.4, front: 0.9, chase: 0.42, lob: 0.34, scope: 0.2, wreck: 0.8 };

  // `o` says who and which way: { way, p, yaw, el, dist, pitch, zoom, kick }.
  // Somebody else's tank (`o.who` changes) is a cut away, not a flight across the map.
  let whose = null;
  function update(dt, o) {
    const cut = o.who !== whose && o.way === way && way !== 'orbit';
    whose = o.who;
    if (o.p) ride = cut || o.way !== way && way === 'orbit' ? o.p.y : ride + (o.p.y - ride) * (1 - Math.exp(-14 * dt));
    if (o.way !== way) {
      if (o.way === 'wreck') orbit = now.yaw;
      Object.assign(from, now);
      span = o.glide || GLIDE[o.way]; t = way ? 0 : 1;
      way = o.way;
      if (way === 'chase') { behind(o.p, o.yaw, clamp(o.el, LOW, HIGH), dt, portrait() ? TALL : FAR, true); }
    }
    const v = ways[way](o, dt, cut);
    t = cut ? 1 : Math.min(1, t + dt / span);
    const f = smooth(t);
    now.x = lerp(from.x, v.x, f); now.y = lerp(from.y, v.y, f); now.z = lerp(from.z, v.z, f);
    now.yaw = wrap(from.yaw + wrap(v.yaw - from.yaw) * f); now.pitch = lerp(from.pitch, v.pitch, f); now.fov = lerp(from.fov, v.fov, f);
    shakeAmt = Math.max(0, shakeAmt - dt * 2.4);
    const s = shakeAmt * (way === 'scope' ? 0.12 : 0.34), j = () => (Math.random() - 0.5) * s;
    camera.position.set(now.x + j(), now.y + j(), now.z + j());
    camera.rotation.set(now.pitch + j() * 0.03, now.yaw + Math.PI + j() * 0.03, 0, 'YXZ');
    const near = way === 'scope' && t > 0.6 ? 0.1 : 0.25;
    if (camera.fov !== now.fov || camera.near !== near) { camera.fov = now.fov; camera.near = near; camera.updateProjectionMatrix(); }
    camera.updateMatrixWorld();
    // In the scope our own tank would fill the picture; so it does with the camera squeezed right up to it.
    const gone = o.p && (way === 'scope' ? t > 0.55 : way === 'chase' && t > 0.5 && reach < 1.9) ? o.p : null;
    if (hidden && hidden !== gone) for (const part of hidden.group.children) if (part.isMesh ? part.material !== hidden.bubble.material && part !== hidden.teamRing : part === hidden.turret) part.visible = true;
    hidden = gone;
    if (gone) for (const part of gone.group.children) part.visible = false;
    const high = way === 'orbit' || way === 'lob' ? now.y : 0;
    scene.fog.near = 62 + high * 1.2; scene.fog.far = 285 + high * 1.5;
  }
  return { update, way: () => way, settled: () => t >= 1, pose: () => now, LEVEL, LOW, HIGH };
})();
