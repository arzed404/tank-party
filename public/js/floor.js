'use strict';
// The floor of an arena. Whatever lies flat - roads, cobbles, markings, mud, grass, the
// boards of a house, the shade at the foot of a wall - is painted, not built: one picture
// of the whole place from straight above, laid over its ground, its decks, its ramps and
// its bridges. A map's `art` draws into it, in metres. To a graphics card that is one
// texture however much is on it, so an arena can be full of detail and stay cheap to draw.

const SKIRT = 8;                                   // metres of it that go on beyond the arena
const FLOOR = { w: (ARENA + SKIRT) * 2, d: (DEEP + SKIRT) * 2, px: matchMedia('(pointer: coarse)').matches ? 10 : 13 };
let floorDots = null;                              // the picture as numbers: { w, h, d }
let banks = [];                                    // where the ground stops and water or a ravine begins, piece by piece

// ---------------- Brushes ----------------
// Everything a map can paint with. Places and sizes are metres, x to the right and z down
// the picture; colours are numbers like 0x8a7a58.
function floorBrushes(g) {
  let seed = 7;
  const rnd = (a = 0, b = 1) => { seed = (seed * 1664525 + 1013904223) >>> 0; return a + seed / 4294967296 * (b - a); };
  const pick = list => list[(rnd() * list.length) | 0];
  const css = (c, a = 1) => (typeof c === 'string' ? c : `rgba(${c >> 16 & 255},${c >> 8 & 255},${c & 255},${a})`);
  // Through all of the points, round the corners on the way.
  function trace(pts, round = true) {
    g.beginPath(); g.moveTo(...pts[0]);
    for (let i = 1; i < pts.length - 1; i++) {
      const [x, z] = pts[i], [u, v] = pts[i + 1];
      if (round) g.quadraticCurveTo(x, z, (x + u) / 2, (z + v) / 2); else g.lineTo(x, z);
    }
    g.lineTo(...pts[pts.length - 1]);
  }
  // Evenly spread places along a line, with the way it goes there.
  function along(pts, gap, each) {
    let left = gap / 2;
    for (let i = 1; i < pts.length; i++) {
      const [ax, az] = pts[i - 1], [bx, bz] = pts[i], L = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / L, uz = (bz - az) / L;
      while (left < L) { each(ax + ux * left, az + uz * left, ux, uz); left += gap; }
      left -= L;
    }
  }
  const tile = (w, h, paint) => { const c = canvasOf(w, h); paint(c.getContext('2d'), w, h); return g.createPattern(c, 'repeat'); };
  const stones = new Map();
  const A = {
    g, rnd, pick, css, along,
    area(x0, z0, x1, z1, color, alpha = 1) { g.fillStyle = css(color, alpha); g.fillRect(x0, z0, x1 - x0, z1 - z0); return A; },
    // The same brushes in the frame of something that stands at an angle: `rot` as on a mesh.
    turned(x, z, rot, paint) { g.save(); g.translate(x, z); g.rotate(-rot); paint(A); g.restore(); return A; },
    // A line on the ground: a kerb, a road marking, a groove.
    line(pts, w, color, { alpha = 1, dash, round = false, cap = 'butt' } = {}) {
      g.strokeStyle = css(color, alpha); g.lineWidth = w; g.lineCap = cap; g.lineJoin = 'round'; g.setLineDash(dash || []);
      trace(pts, round); g.stroke(); g.setLineDash([]);
      return A;
    },
    // The same way, so far to the right of it.
    offset(pts, by) {
      return pts.map(([x, z], i) => { const [ax, az] = pts[Math.max(0, i - 1)], [bx, bz] = pts[Math.min(pts.length - 1, i + 1)], L = Math.hypot(bx - ax, bz - az) || 1; return [x - (bz - az) / L * by, z + (bx - ax) / L * by]; });
    },
    // A paved road with its kerbs.
    road(pts, w, color, { kerb, wide = 0.5, round = true, cap = 'butt', alpha = 1 } = {}) {
      if (kerb !== undefined) A.line(pts, w + wide * 2, kerb, { round, cap, alpha });
      return A.line(pts, w, color, { round, cap, alpha });
    },
    // A worn way through grass or sand: no hard edge, stones along it.
    path(pts, w, color, { alpha = 0.85, stones: n = 1.6 } = {}) {
      for (const [k, a] of [[1.5, 0.16], [1.24, 0.3], [1, 0.62], [0.62, 0.35]]) A.line(pts, w * k, color, { alpha: a * alpha, round: true, cap: 'round' });
      if (n) along(pts, 1 / n, (x, z, ux, uz) => { const v = rnd(-0.75, 0.75) * w, s = rnd(0.08, 0.3); A.dot(x - uz * v + rnd(-0.4, 0.4), z + ux * v + rnd(-0.4, 0.4), s, rnd() < 0.5 ? 0x000000 : 0xffffff, 0.16); });
      return A;
    },
    dot(x, z, r, color, alpha = 1) { g.fillStyle = css(color, alpha); g.beginPath(); g.arc(x, z, r, 0, TAU); g.fill(); return A; },
    ring(x, z, r, w, color, alpha = 1, a0 = 0, a1 = TAU) { g.strokeStyle = css(color, alpha); g.lineWidth = w; g.lineCap = 'butt'; g.beginPath(); g.arc(x, z, r, a0, a1); g.stroke(); return A; },
    shape(pts, color, alpha = 1) { g.fillStyle = css(color, alpha); g.beginPath(); pts.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](...p)); g.closePath(); g.fill(); return A; },
    // An uneven patch: moss, a snowdrift, spilt sand.
    blob(x, z, r, color, alpha = 0.5, { wide = 1, turn = 0, rough = 0.22 } = {}) {
      const n = 11, k = [];
      for (let i = 0; i < n; i++) k.push(1 + rnd(-rough, rough));
      for (const [s, a] of [[1.12, 0.35], [1, 0.65]]) {
        g.fillStyle = css(color, alpha * a); g.beginPath();
        for (let i = 0; i <= n; i++) {
          const at = j => { const q = (j % n) / n * TAU, R = r * s * k[j % n], u = Math.cos(q) * R * wide, v = Math.sin(q) * R; return [x + u * Math.cos(turn) - v * Math.sin(turn), z + u * Math.sin(turn) + v * Math.cos(turn)]; };
          const [a0, b0] = at(i), [a1, b1] = at(i + 1);
          if (!i) g.moveTo((a0 + a1) / 2, (b0 + b1) / 2); else g.quadraticCurveTo(a0, b0, (a0 + a1) / 2, (b0 + b1) / 2);
        }
        g.fill();
      }
      return A;
    },
    // Patches all over, wherever `ok` says, or round one place: { at: [x, z, how far] }.
    blobs(n, r0, r1, colors, alpha, ok, { at, ...o } = {}) {
      for (let i = 0; i < n; i++) { const x = at ? at[0] + rnd(-at[2], at[2]) : rnd(-ARENA - 4, ARENA + 4), z = at ? at[1] + rnd(-at[2], at[2]) : rnd(-DEEP - 4, DEEP + 4); if (!ok || ok(x, z)) A.blob(x, z, rnd(r0, r1), pick(colors), alpha * rnd(0.6, 1), { wide: rnd(0.8, 1.7), turn: rnd(0, 3), ...o }); }
      return A;
    },
    // Specks: gravel, petals, ash.
    specks(n, s0, s1, colors, alpha, ok, box = [-ARENA - 6, -DEEP - 6, ARENA + 6, DEEP + 6]) {
      for (const c of colors) {
        g.fillStyle = css(c, alpha);
        for (let i = 0; i < n / colors.length; i++) { const x = rnd(box[0], box[2]), z = rnd(box[1], box[3]), s = rnd(s0, s1); if (!ok || ok(x, z)) g.fillRect(x, z, s, s * rnd(0.6, 1.4)); }
      }
      return A;
    },
    // Blades of grass, all growing up the picture.
    grass(n, colors, ok, tall = 0.42, box = [-ARENA - 6, -DEEP - 6, ARENA + 6, DEEP + 6]) {
      g.lineWidth = 0.085; g.lineCap = 'butt'; g.setLineDash([]);
      for (const c of colors) for (let k = 0; k < 6; k++) {
        g.strokeStyle = css(c, rnd(0.35, 0.8)); g.beginPath();
        for (let i = 0; i < n / colors.length / 6; i++) {
          const x = rnd(box[0], box[2]), z = rnd(box[1], box[3]);
          if (ok && !ok(x, z)) continue;
          for (let b = -1; b <= 1; b++) { g.moveTo(x + b * 0.1, z); g.lineTo(x + b * 0.2 + rnd(-0.06, 0.06), z - rnd(0.6, 1) * tall); }
        }
        g.stroke();
      }
      return A;
    },
    // The print of two tracks.
    tracks(pts, color = 0x000000, alpha = 0.16, gauge = 1.9) {
      for (const s of [-1, 1]) { const side = A.offset(pts, gauge / 2 * s); A.line(side, 0.52, color, { alpha: alpha * 0.55, round: true }); A.line(side, 0.52, color, { alpha, round: true, dash: [0.16, 0.2] }); }
      return A;
    },
    // Paving in courses, every other one set off by half a stone. `shape` paints it onto
    // whatever the shape traces (in metres), `long` makes bricks of the stones.
    paving(x0, z0, x1, z1, { size = 0.62, long = 1, colors = [0x8d8a84, 0x7d7a75, 0x99958d], gap = 0x4e4b48, alpha = 1, shape } = {}) {
      const key = [size, long, gap, ...colors].join();
      let p = stones.get(key);
      if (!p) {
        const s = Math.max(4, Math.round(size * FLOOR.px)), w = Math.round(s * long), n = long > 1 ? 8 : 16, rows = 16;
        stones.set(key, p = tile(w * n, s * rows, c => {
          c.fillStyle = css(gap); c.fillRect(0, 0, w * n, s * rows);
          for (let j = 0; j < rows; j++) for (let i = 0; i < n; i++) {
            c.fillStyle = css(shade(pick(colors), rnd(0.88, 1.1)));
            const x = i * w + (j % 2) * w / 2;
            for (const q of [x, x - w * n]) c.fillRect(q + 0.5, j * s + 0.5, w - 1, s - 1);
          }
        }));
      }
      g.save(); g.beginPath();
      if (shape) shape(g); else g.rect(x0, z0, x1 - x0, z1 - z0);
      const m = g.getTransform();
      if (Math.abs(m.b) < 1e-6) g.setTransform(1, 0, 0, 1, 0, 0); else { const k = 1 / FLOOR.px; g.scale(k, k); }       // the stones keep their size in dots
      g.globalAlpha = alpha; g.fillStyle = p; g.fill();
      g.restore();
      return A;
    },
    // Big square slabs, or a chequered floor.
    slabs(x0, z0, x1, z1, size, a, b, { alpha = 1, line } = {}) {
      const nx = Math.max(1, Math.round((x1 - x0) / size)), nz = Math.max(1, Math.round((z1 - z0) / size)), w = (x1 - x0) / nx, d = (z1 - z0) / nz;
      for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) A.area(x0 + i * w, z0 + j * d, x0 + (i + 1) * w, z0 + (j + 1) * d, shade((i + j) % 2 ? a : b, rnd(0.94, 1.06)), alpha);
      if (line !== undefined) { for (let i = 0; i <= nx; i++) A.line([[x0 + i * w, z0], [x0 + i * w, z1]], 0.07, line, { alpha }); for (let j = 0; j <= nz; j++) A.line([[x0, z0 + j * d], [x1, z0 + j * d]], 0.07, line, { alpha }); }
      return A;
    },
    // Boards, running along 'x' or 'z'.
    boards(x0, z0, x1, z1, axis, color, wide = 0.55) {
      const flat = axis === 'x', from = flat ? z0 : x0, to = flat ? z1 : x1, n = Math.max(1, Math.round((to - from) / wide)), w = (to - from) / n;
      for (let i = 0; i < n; i++) {
        const t = from + i * w, c = shade(color, rnd(0.86, 1.1));
        if (flat) A.area(x0, t, x1, t + w, c); else A.area(t, z0, t + w, z1, c);
        const [a, b] = flat ? [x0, x1] : [z0, z1];
        for (let q = a + rnd(1, 4); q < b; q += rnd(2.5, 5)) if (flat) A.area(q, t, q + 0.08, t + w, 0x000000, 0.35); else A.area(t, q, t + w, q + 0.08, 0x000000, 0.35);      // where one ends and the next begins
        if (flat) A.area(x0, t, x1, t + 0.07, 0x000000, 0.35); else A.area(t, z0, t + 0.07, z1, 0x000000, 0.35);
      }
      return A;
    },
    // Oil, soot, the mark of a fire: dark in the middle, gone at the rim.
    stain(x, z, r, color = 0x000000, alpha = 0.4) {
      const f = g.createRadialGradient(x, z, 0, x, z, r);
      f.addColorStop(0, css(color, alpha)); f.addColorStop(0.55, css(color, alpha * 0.6)); f.addColorStop(1, css(color, 0));
      g.fillStyle = f; g.fillRect(x - r, z - r, r * 2, r * 2);
      return A;
    },
    puddle(x, z, r, sky = 0x9fb4c0) { A.blob(x, z, r * 1.25, 0x000000, 0.28); A.blob(x, z, r, sky, 0.5); return A.blob(x + r * 0.2, z - r * 0.2, r * 0.5, 0xffffff, 0.16); },
    crack(x, z, len, color = 0x000000, alpha = 0.45) {
      for (let k = 0; k < 3; k++) {
        let a = rnd(0, TAU), px = x, pz = z; const pts = [[x, z]];
        for (let i = 0; i < 5; i++) { a += rnd(-0.7, 0.7); px += Math.cos(a) * len / 5; pz += Math.sin(a) * len / 5; pts.push([px, pz]); }
        A.line(pts, rnd(0.06, 0.13), color, { alpha });
      }
      return A;
    },
    text(str, x, z, size, { color = 0xffffff, alpha = 0.8, turn = 0, font = 'Impact, "Arial Narrow", sans-serif' } = {}) {
      g.save(); g.translate(x, z); g.rotate(-turn); g.scale(size / 100, size / 100);
      g.font = `100px ${font}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = css(color, alpha); g.fillText(str, 0, 0);
      g.restore();
      return A;
    },
    // Hazard stripes in a box.
    stripes(x0, z0, x1, z1, a = 0xd9b23a, b = 0x23262a, wide = 0.7) {
      g.save(); g.beginPath(); g.rect(x0, z0, x1 - x0, z1 - z0); g.clip();
      A.area(x0, z0, x1, z1, b);
      const d = z1 - z0;
      g.fillStyle = css(a);
      for (let t = x0 - d; t < x1; t += wide * 2) { g.beginPath(); g.moveTo(t, z1); g.lineTo(t + d, z0); g.lineTo(t + d + wide, z0); g.lineTo(t + wide, z1); g.fill(); }
      g.restore();
      return A;
    },
    // Along every bank there is: wet sand, a quay's edge, foam.
    bank(w, color, alpha = 1, ok) {
      g.strokeStyle = css(color, alpha); g.lineWidth = w; g.lineCap = 'round'; g.setLineDash([]); g.beginPath();
      for (const [ax, az, bx, bz] of banks) if (!ok || ok((ax + bx) / 2, (az + bz) / 2)) { g.moveTo(ax, az); g.lineTo(bx, bz); }
      g.stroke();
      return A;
    },
    // Whatever is painted in `paint` only shows inside the shape.
    within(shape, paint) { g.save(); g.beginPath(); shape(g); g.clip(); paint(A); g.restore(); return A; },
  };
  return A;
}

// ---------------- The picture ----------------
// Paint that a map puts down while it is being built - floors, sleepers under a track -
// goes on after the roads. Each is a function that gets the brushes.
let floorLater = [];
const onFloor = paint => { floorLater.push(paint); };
const canvasOf = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

function paintFloor(def, wet) {
  const w = Math.round(FLOOR.w * FLOOR.px), h = Math.round(FLOOR.d * FLOOR.px), hw = FLOOR.w / 2, hd = FLOOR.d / 2;
  const g = canvasOf(w, h).getContext('2d', { willReadFrequently: true });
  // The colours of the land itself, one to a metre and blended.
  const lw = FLOOR.w, lh = FLOOR.d, low = canvasOf(lw, lh), lg = low.getContext('2d'), img = lg.createImageData(lw, lh), c = new THREE.Color();
  for (let j = 0; j < lh; j++) for (let i = 0; i < lw; i++) {
    const x = i + 0.5 - hw, z = j + 0.5 - hd, d = edgeDist(x, z);
    def.paint(c, x, z, rimAt(x, z), d, grainAt(x, z));
    img.data.set([c.r * 255, c.g * 255, c.b * 255, 255], (j * lw + i) * 4);
  }
  lg.putImageData(img, 0, 0);
  g.imageSmoothingQuality = 'high'; g.drawImage(low, 0, 0, w, h);
  g.setTransform(w / FLOOR.w, 0, 0, h / FLOOR.d, w / 2, h / 2);
  const A = floorBrushes(g);
  for (const k of terrain.decks) A.area(k.x0, k.z0, k.x1, k.z1, (k.look && k.look.top) || def.look.top);
  for (const r of terrain.ramps) A.area(r.x0, r.z0, r.x1, r.z1, (r.look && r.look.ramp) || def.look.ramp);
  if (def.art) def.art(A);
  for (const paint of floorLater) paint(A);
  floorLater = [];
  if (def.line) { const X = ARENA - 0.6, Z = DEEP - 0.6; A.line([[-X, -Z], [X, -Z], [X, Z], [-X, Z], [-X, -Z]], 0.3, def.line[0], { alpha: def.line[1] }); }      // where the arena ends
  // Down in the water and the ravines, and what leads across.
  if (wet.length) A.within(s => { for (const [pts] of wet) pts.forEach((p, i) => s[i ? 'lineTo' : 'moveTo'](...p)); }, () => {
    const most = wet.reduce((a, [, d]) => Math.max(a, d), 0);
    for (let j = 0; j < lh; j++) for (let i = 0; i < lw; i++) { const x = i + 0.5 - hw, z = j + 0.5 - hd; def.paint(c, x, z, -(pitDepth(x, z) || most), -9, 0.5); img.data.set([c.r * 255, c.g * 255, c.b * 255, 255], (j * lw + i) * 4); }
    lg.putImageData(img, 0, 0); g.drawImage(low, -hw, -hd, FLOOR.w, FLOOR.d);
    if (def.bed) def.bed(A);
  });
  paintStructures(A, def.look);
  // The shade at the foot of everything that stands.
  const soft = (alpha, wide, outline) => {
    const m = canvasOf(w >> 1, h >> 1), s = m.getContext('2d', { willReadFrequently: true }), k = m.width / FLOOR.w;
    s.shadowColor = '#000'; s.shadowBlur = wide * k * 2; s.shadowOffsetX = m.width * 2;       // drawn beside the picture, so that only the shade is on it
    s.setTransform(k, 0, 0, k, m.width / 2 - m.width * 2, m.height / 2);
    s.beginPath(); outline(s); s.fill();
    g.globalAlpha = alpha; g.drawImage(m, -hw, -hd, FLOOR.w, FLOOR.d); g.globalAlpha = 1;
  };
  const high = [...terrain.decks, ...terrain.ramps];
  if (high.length) {
    g.save(); g.beginPath();
    g.rect(-hw, -hd, FLOOR.w, FLOOR.d); for (const q of high) { g.rect(q.x0, q.z0, q.x1 - q.x0, q.z1 - q.z0); g.clip('evenodd'); g.beginPath(); g.rect(-hw, -hd, FLOOR.w, FLOOR.d); }
    soft(0.5, 1.1, s => { for (const q of high) s.rect(q.x0 - 0.2, q.z0 - 0.2, q.x1 - q.x0 + 0.4, q.z1 - q.z0 + 0.4); });
    g.restore();
  }
  soft(0.5, 0.75, s => {
    for (const o of obstacles) {
      if (o.base > groundHeight(o.x, o.z) + 0.4) continue;                                   // hangs over it
      if (o.type !== 'box') { s.moveTo(o.x + o.r + 0.15, o.z); s.arc(o.x, o.z, o.r + 0.15, 0, TAU); continue; }
      const a = o.hw + 0.15, b = o.hd + 0.15;
      [[-a, -b], [a, -b], [a, b], [-a, b]].forEach(([u, v], i) => s[i ? 'lineTo' : 'moveTo'](o.x + u * o.c + v * o.s, o.z - u * o.s + v * o.c));
      s.closePath();
    }
  });
  return { w, h, d: new Uint8Array(g.getImageData(0, 0, w, h).data.buffer) };
}
// What the floor comes to round (x, z): for whoever cannot lay a picture over it (soft.js).
function floorColor(x, z, out) {
  const { w, h, d } = floorDots, k = FLOOR.px;
  let r = 0, g = 0, b = 0, n = 0;
  for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) {
    const u = Math.round((x + FLOOR.w / 2 + i * 0.22) * k), v = Math.round((z + FLOOR.d / 2 + j * 0.22) * k);
    if (u < 0 || v < 0 || u >= w || v >= h) continue;
    const q = (v * w + u) * 4; r += d[q]; g += d[q + 1]; b += d[q + 2]; n++;
  }
  n = Math.max(1, n) * 255;
  return out.setRGB(r / n, g / n, b / n);
}

// Up close a dot of the picture is as wide as a hand, so there is something finer over it
// that fades with the distance: one small tile, again and again.
const GRAINS = {
  grass(g) { for (let i = 0; i < 2600; i++) { const v = (hash3(i, 1, 1) * 110 + 70) | 0, x = hash3(i, 2, 3) * 256, y = hash3(i, 5, 2) * 256; g.strokeStyle = `rgb(${v},${v},${v})`; wrapped(x, y, 12, (a, b) => { g.beginPath(); g.moveTo(a, b); g.lineTo(a + hash3(i, 3, 3) * 6 - 3, b - 5 - hash3(i, 4, 4) * 7); g.stroke(); }); } },
  sand(g) { dots(g, 9000, 0.6, 1.7, 88, 80); g.globalAlpha = 0.08; for (let i = 0; i < 16; i++) { g.strokeStyle = i % 2 ? '#fff' : '#000'; g.lineWidth = 5; g.beginPath(); for (let x = -8; x <= 264; x += 8) g.lineTo(x, i * 16 + 5 * Math.sin(x / 256 * TAU * 2)); g.stroke(); } },
  stone(g) { dots(g, 1500, 1.5, 6, 92, 72); dots(g, 5000, 0.5, 1.5, 80, 96); },
  hard(g) { dots(g, 12000, 0.5, 1.3, 96, 64); },                                              // asphalt, concrete, paving
};
function wrapped(x, y, r, draw) { for (const a of [0, -256, 256]) for (const b of [0, -256, 256]) if (x + a > -r && x + a < 256 + r && y + b > -r && y + b < 256 + r) draw(x + a, y + b); }
function dots(g, n, s0, s1, from, spread) { for (let i = 0; i < n; i++) { const v = (from + hash3(i, 7, n) * spread) | 0, s = lerp(s0, s1, hash3(i, 9, n)); g.fillStyle = `rgb(${v},${v},${v})`; wrapped(hash3(i, 11, n) * 256, hash3(i, 13, n) * 256, s, (a, b) => { g.beginPath(); g.arc(a, b, s, 0, TAU); g.fill(); }); } }
const grains = {};
const grainOf = kind => grains[kind] || (grains[kind] = (() => {
  const t = artMap(256, 256, g => { g.fillStyle = '#808080'; g.fillRect(0, 0, 256, 256); GRAINS[kind](g); });
  // Brought to the same middle grey, so that no kind makes the ground lighter or darker.
  const d = t.image.data; let sum = 0;
  for (let i = 0; i < d.length; i += 4) sum += d[i];
  const off = 128 - sum / (d.length / 4);
  for (let i = 0; i < d.length; i += 4) d[i] = d[i + 1] = d[i + 2] = clamp(d[i] + off, 0, 255);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4;
  return t;
})());
function floorMaterial(dots, kind) {
  const map = new THREE.DataTexture(dots.d, dots.w, dots.h, THREE.RGBAFormat), old = typeof WebGL2RenderingContext === 'undefined';       // an old browser only does without the smaller copies
  map.magFilter = THREE.LinearFilter; map.minFilter = old ? THREE.LinearFilter : THREE.LinearMipmapLinearFilter; map.generateMipmaps = !old; map.anisotropy = 4; map.needsUpdate = true;
  const m = new THREE.MeshStandardMaterial({ map, roughness: 0.95, flatShading: true });
  m.userData.own = true;                           // the picture goes when the arena does
  m.onBeforeCompile = s => {
    s.uniforms.grain = { value: grainOf(kind) }; s.uniforms.often = { value: new THREE.Vector2(FLOOR.w / 4, FLOOR.d / 4) };
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D grain; uniform vec2 often;')
      .replace('#include <map_fragment>', `#include <map_fragment>
        diffuseColor.rgb *= mix(1.0, 0.4 + 1.2 * texture2D(grain, vUv * often).r, 1.0 - smoothstep(14.0, 52.0, length(vViewPosition)));`);
  };
  return m;
}

// ---------------- The ground ----------------
// The floor, the scenery beyond it, and the holes cut in both.
const grainAt = (x, z) => noise2(x * 2.3, z * 2.3) * 0.5 + hash3(x, 0, z) * 0.5;
const rimAt = (x, z) => { const d = edgeDist(x, z); return d > 0 && terrain.rim ? terrain.rim(x, z, d) : 0; };
// Lines through all of it, exactly on the edges of every basin, so its sides come out straight.
function groundLines(a, b, half, step) {
  const far = ARENA + 150, edges = [], v = [], n = Math.round(half * 2 / step);
  for (const r of [...terrain.pits, ...terrain.islands]) edges.push(r[a], r[b]);
  for (let i = 0; i <= n; i++) v.push(-half + half * 2 * i / n);
  for (let t = half + 1.2; t < half + SKIRT - 0.5; t += 1.2) v.push(t, -t);
  for (let t = half + SKIRT, s = 1.8; t < far; t += s, s *= 1.3) v.push(t, -t);
  v.push(far, -far);
  const keep = v.filter(t => !edges.some(e => Math.abs(e - t) < 0.3) || Math.abs(Math.abs(t) - half - SKIRT) < 0.01);
  for (const e of edges) if (Math.abs(e) < far) keep.push(e);
  return [...new Set(keep.map(t => +t.toFixed(3)))].sort((m, n) => m - n);
}
// How high the drawn ground lies out there, which is rougher than `rim` asks for.
function slopeAt(x, z, xs, zs) {
  const find = (v, t) => { let a = 0, b = v.length - 2; while (a < b) { const m = (a + b + 1) >> 1; if (v[m] <= t) a = m; else b = m - 1; } return a; };
  const i = find(xs, x), j = find(zs, z), x0 = xs[i], x1 = xs[i + 1], z0 = zs[j], z1 = zs[j + 1], u = c01((x - x0) / (x1 - x0)), v = c01((z - z0) / (z1 - z0)), a = rimAt(x0, z0), d = rimAt(x1, z1);
  return u > v ? a + (rimAt(x1, z0) - a) * (u - v) + (d - a) * v : a + (rimAt(x0, z1) - a) * (v - u) + (d - a) * u;
}
// A piece of ground the shore may run through, cut along it. `each` gets the dry and the
// wet parts, `edge` the bank between them.
function cutShore(x0, z0, x1, z1, gap, whole, each, edge) {
  const n = Math.max(1, Math.ceil((x1 - x0) / gap)), m = Math.max(1, Math.ceil((z1 - z0) / gap)), v = [];
  const X = i => lerp(x0, x1, i / n), Z = j => lerp(z0, z1, j / m), at = (i, j) => v[j * (n + 1) + i], block = (a, b, c, d) => [[a, b], [a, d], [c, d], [c, b]];
  let wet = 0;
  for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) { const q = shoreAt(X(i), Z(j)); v.push(q); if (q > 0) wet++; }
  if (whole && (!wet || wet === v.length)) { each(block(x0, z0, x1, z1), wet > 0); return; }
  for (let j = 0; j < m; j++) for (let i = 0, from = 0; i < n; i++) {
    const s = [at(i, j), at(i, j + 1), at(i + 1, j + 1), at(i + 1, j)], up = s[0] > 0;
    if (s.every(q => q > 0 === up)) {                                                         // all of one sort: as many of those in one as there are
      const more = whole && i + 1 < n && [at(i + 2, j), at(i + 2, j + 1)].every(q => q > 0 === up);
      if (!more) { each(block(X(from), Z(j), X(i + 1), Z(j + 1)), up); from = i + 1; }
      continue;
    }
    from = i + 1;
    const p = block(X(i), Z(j), X(i + 1), Z(j + 1));
    for (const t of [[0, 1, 2], [0, 2, 3]]) {
      const dry = [], deep = [], cut = [];
      for (let k = 0; k < 3; k++) {
        const a = t[k], b = t[(k + 1) % 3], A = p[a], B = p[b];
        (s[a] > 0 ? deep : dry).push(A);
        if (s[a] > 0 !== s[b] > 0) { const f = s[a] / (s[a] - s[b]), M = [lerp(A[0], B[0], f), lerp(A[1], B[1], f)]; dry.push(M); deep.push(M); cut.push(M); }
      }
      if (dry.length > 2) each(dry, false);
      if (deep.length > 2) each(deep, true);
      if (cut.length === 2) edge(...cut);
    }
  }
}
// All of the land in pieces: `each` gets the corners, how deep it lies and whether it is
// part of the floor; `edge` the sides of every hole in it.
function landPieces(step, whole, each, edge) {
  const xs = groundLines('x0', 'x1', ARENA, step), zs = groundLines('z0', 'z1', DEEP, step), nx = xs.length - 1, nz = zs.length - 1, S = terrain.shore;
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const x0 = xs[i], x1 = xs[i + 1], z0 = zs[j], z1 = zs[j + 1], cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, inside = edgeDist(cx, cz) < SKIRT, d = basinDepth(cx, cz);
    if (!d && S) { cutShore(x0, z0, x1, z1, inside ? Math.min(step, 1.15) : 3, whole, (p, wet) => each(p, wet ? S.depth : 0, inside), (a, b) => edge(a, b, S.depth, 0)); continue; }
    each([[x0, z0], [x0, z1], [x1, z1], [x1, z0]], d, inside);
    if (!d) continue;
    for (const [a, b, ox, oz] of [[[x0, z0], [x0, z1], x0 - 0.1, cz], [[x1, z1], [x1, z0], x1 + 0.1, cz], [[x1, z0], [x0, z0], cx, z0 - 0.1], [[x0, z1], [x1, z1], cx, z1 + 0.1]]) { const next = pitDepth(ox, oz); if (next < d) edge(a, b, d, next); }
  }
}
const fanOut = (pts, each) => { for (let i = 2; i < pts.length; i++) { each(pts[0]); each(pts[i - 1]); each(pts[i]); } };
// Everything the painted picture lies on: the ground inside, the decks, the ramps and the
// bridges. `colored` is for a page that cannot lay a picture over it.
function floorGeometry(colored, land) {
  const pos = [], extra = [], c = new THREE.Color();
  const lay = (pts, y) => {
    if (colored) { let x = 0, z = 0; for (const p of pts) { x += p[0] / pts.length; z += p[1] / pts.length; } floorColor(x, z, c); }
    fanOut(pts, ([x, z]) => { pos.push(x, y(x, z), z); if (colored) extra.push(c.r, c.g, c.b); else extra.push((x + FLOOR.w / 2) / FLOOR.w, (z + FLOOR.d / 2) / FLOOR.d); });
  };
  const each = (pts, d) => lay(pts, d ? () => -d : rimAt);
  if (land) for (const [pts, d] of land) each(pts, d); else landPieces(1.5, false, (pts, d, inside) => { if (inside && (d || pts.every(p => edgeDist(...p) < 0.1))) each(pts, d); }, () => {});
  const plate = (q, y) => {
    const n = colored ? Math.ceil((q.x1 - q.x0) / 1.5) : 1, m = colored ? Math.ceil((q.z1 - q.z0) / 1.5) : 1, X = i => lerp(q.x0, q.x1, i / n), Z = j => lerp(q.z0, q.z1, j / m);
    for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) lay([[X(i), Z(j)], [X(i), Z(j + 1)], [X(i + 1), Z(j + 1)], [X(i + 1), Z(j)]], y);
  };
  for (const k of terrain.decks) plate(k, () => k.h);
  for (const r of terrain.ramps) plate(r, (x, z) => rampAt(r, x, z) + 0.01);
  for (const b of terrain.bridges) plate(b, () => b.h + 0.02);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute(colored ? 'color' : 'uv', new THREE.Float32BufferAttribute(extra, colored ? 3 : 2));
  if (!colored) g.computeVertexNormals();
  return g;
}
function buildGround(def) {
  const land = [], wet = [], sides = { pos: [], col: [] }, out = { pos: [], col: [] }, c = new THREE.Color();
  // Two colours run into each other on the way down; more than two lie in layers.
  const bank = [].concat(def.bank || 0x4a3f35).map(b => new THREE.Color(b)), layers = bank.length > 2 ? bank : [null];
  if (layers !== bank) { bank[1] = bank[1] || bank[0].clone().multiplyScalar(0.52); bank[0].multiplyScalar(1.15); }
  banks = [];
  // (A picture from above would be smeared down a cliff: those are painted corner by corner.)
  const steep = pts => { let lo = 1e9, hi = -1e9; for (const p of pts) { const y = rimAt(...p); lo = Math.min(lo, y); hi = Math.max(hi, y); } return hi - lo > 0.45; };
  landPieces(3.4, true, (pts, d, inside) => {
    if (inside && (d || !steep(pts))) { land.push([pts, d]); if (d) wet.push([pts, d]); return; }
    const tri = [];
    fanOut(pts, ([x, z]) => {                                                                 // one colour to a face, as on the rocks
      tri.push([x, d ? -d : rimAt(x, z), z]);
      if (tri.length < 3) return;
      const [X, Y, Z] = [0, 1, 2].map(k => (tri[0][k] + tri[1][k] + tri[2][k]) / 3);
      def.paint(c, X, Z, Y, edgeDist(X, Z), grainAt(X, Z));
      for (const p of tri) { out.pos.push(...p); out.col.push(c.r, c.g, c.b); }
      tri.length = 0;
    });
  }, (a, b, d, next) => {
    banks.push([...a, ...b]);
    const ya = next ? -next : rimAt(...a), yb = next ? -next : rimAt(...b);
    layers.forEach((only, i) => {
      const n = layers.length, y = (p, from, k) => lerp(from, -d, k && k < n ? k / n + (hash3(p[0] * 0.6, k, p[1] * 0.6) - 0.5) * 0.3 / n : k / n);
      for (const [p, from, k] of [[a, ya, i], [a, ya, i + 1], [b, yb, i + 1], [a, ya, i], [b, yb, i + 1], [b, yb, i]]) { const t = only || bank[k ? 1 : 0]; sides.pos.push(p[0], y(p, from, k), p[1]); sides.col.push(t.r, t.g, t.b); }
    });
  });
  floorDots = paintFloor(def, wet);
  const add = (geo, mat, shadow) => { const m = new THREE.Mesh(geo, mat); m.receiveShadow = shadow; m.userData.keep = true; mapGroup.add(m); return m; };
  add(floorGeometry(false, land), floorMaterial(floorDots, def.grain || 'stone'), true).userData.soft = () => floorGeometry(true);
  const plain = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, flatShading: true, side: THREE.DoubleSide });
  [sides, out].forEach((b, k) => {
    if (!b.pos.length) return;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(b.pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(b.col, 3));
    g.computeVertexNormals();
    add(g, plain, !k);                                                                        // the far scenery is outside the shadow map
  });
}

// ---------------- Decks, ramps and bridges ----------------
// Every raised edge gets a dark face and a bright lip, and every ramp is striped uphill:
// you should never have to guess what you can drive onto.
const wedgeGeo = (() => {                          // uphill is +x, one long, one high, one wide
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, 0, -0.5, -0.5, 0, 0.5, 0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 1, 0.5, 0.5, 1, -0.5], 3));
  g.setIndex([1, 2, 4, 3, 0, 5, 2, 3, 5, 2, 5, 4]);
  return g;
})();
// Every `gap` metres round a deck, with the way out from there - but not where a ramp or
// another deck leans against it.
function roundDeck(k, gap, each) {
  for (const [ax, az, bx, bz, ox, oz] of [[k.x0, k.z0, k.x1, k.z0, 0, -1], [k.x1, k.z1, k.x0, k.z1, 0, 1], [k.x0, k.z1, k.x0, k.z0, -1, 0], [k.x1, k.z0, k.x1, k.z1, 1, 0]]) {
    const L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(L / gap));
    for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, x = lerp(ax, bx, t), z = lerp(az, bz, t); if (groundHeight(x + ox * 0.6, z + oz * 0.6) < 0.35 && edgeDist(x, z) < SKIRT) each(x, z, ox, oz, L / n); }
  }
}
const FACES = {
  // Dressed stone: a dark joint every metre or so, so that height reads.
  course(k, s, w, d, h) { for (let y = h - 1.1; y > 0.3; y -= 1.1) block((k.x0 + k.x1) / 2, (k.z0 + k.z1) / 2, w + 0.1, 0.1, d + 0.1, s.band || s.trim, 0, y, false, 0); },
  // A crag: lumps of rock all along its foot.
  rock(k, s, w, d, h) {
    roundDeck(k, 1.5, (x, z, ox, oz, L) => {
      for (const [q, up] of [[0, mrand(0.55, 0.96)], [mrand(-0.4, 0.4), mrand(0.2, 0.55)]]) {
        const deep = up > 0.5 ? mrand(0.35, 0.7) : mrand(0.7, 1.05), m = block(x + oz * q * L, z + ox * q * L, L * mrand(0.8, 1.25), h * up, deep, shade(s.side, mrand(0.85, 1.35)), (ox ? Math.PI / 2 : 0) + mrand(-0.16, 0.16), 0, true, 0);
        m.rotation.z = mrand(-0.06, 0.06);
      }
    });
  },
  // Clay, with the ends of the beams that hold the terrace.
  adobe(k, s, w, d, h) {
    block((k.x0 + k.x1) / 2, (k.z0 + k.z1) / 2, w + 0.24, 0.5, d + 0.24, shade(s.side, 0.85), 0, 0, true, 0);
    roundDeck(k, 1.35, (x, z, ox, oz) => { const m = cyl(x + ox * 0.2, h - 0.62, z + oz * 0.2, 0.12, 0.12, 0.7, 0x5a3d26, 6); m.rotation.set(oz ? Math.PI / 2 : 0, 0, ox ? Math.PI / 2 : 0); if (mrand() < 0.3) block(x + ox * 0.02, z + oz * 0.02, ox ? 0.1 : 0.7, 0.4, oz ? 0.1 : 0.7, shade(s.side, mrand(0.7, 0.82)), 0, mrand(0.6, h - 1.3), false, 0); });
  },
  // Piles with planks between them.
  timber(k, s, w, d, h) {
    for (let y = 0.25; y < h - 0.3; y += 0.62) block((k.x0 + k.x1) / 2, (k.z0 + k.z1) / 2, w + 0.12, 0.42, d + 0.12, shade(s.side, 1.12), 0, y, false, 0);
    roundDeck(k, 2, (x, z, ox, oz) => block(x + ox * 0.14, z + oz * 0.14, 0.34, h + 0.02, 0.34, shade(s.side, 0.75), 0, 0, true, 0));
  },
  // Sheet piling.
  steel(k, s, w, d, h) { roundDeck(k, 0.9, (x, z, ox, oz) => block(x + ox * 0.05, z + oz * 0.05, ox ? 0.16 : 0.42, h - 0.15, oz ? 0.16 : 0.42, shade(s.side, 1.25), 0, 0, false, 0)); },
};
function buildStructures(look) {
  for (const k of terrain.decks) {
    const s = { ...look, ...k.look }, w = k.x1 - k.x0, d = k.z1 - k.z0, cx = (k.x0 + k.x1) / 2, cz = (k.z0 + k.z1) / 2, edge = 0.3;
    block(cx, cz, w, k.h - 0.12, d, s.side, 0, 0, true, 0);
    for (const o of [-1, 1]) { block(cx, cz + o * (d - edge + 0.12) / 2, w + 0.12, 0.17, edge, s.trim, 0, k.h - 0.18, false, 0); block(cx + o * (w - edge + 0.12) / 2, cz, edge, 0.17, d + 0.12, s.trim, 0, k.h - 0.18, false, 0); }
    FACES[s.face || 'course'](k, s, w, d, k.h);
  }
  for (const r of terrain.ramps) {
    const s = { ...look, ...r.look }, along = r.axis === 'x', up = r.h1 > r.h0, len = along ? r.x1 - r.x0 : r.z1 - r.z0, wid = along ? r.z1 - r.z0 : r.x1 - r.x0;
    const low = Math.min(r.h0, r.h1), m = addMesh(wedgeGeo, std(s.side), (r.x0 + r.x1) / 2, low, (r.z0 + r.z1) / 2);
    m.scale.set(len, Math.max(r.h0, r.h1) - low - 0.02, wid - 0.02); m.rotation.y = along ? (up ? 0 : Math.PI) : up ? -Math.PI / 2 : Math.PI / 2;
  }
  for (const b of terrain.bridges) {
    const s = { ...look, ...b.look }, along = b.axis === 'x', w = b.x1 - b.x0, d = b.z1 - b.z0, len = along ? w : d, wid = along ? d : w;
    const P = piece((b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2, along ? 0 : Math.PI / 2, b.h), kind = s.span || 'plank';
    // Rails stand only where there is something to fall into: on the bank they would be in
    // the way. On either side, from where to where.
    b.rails = [-1, 1].map(v => {
      let from = null, to = 0;
      for (let u = -len / 2; u <= len / 2; u += 0.25) if (groundHeight(...P.at(u, v * (wid / 2 + 0.5))) < CFG.floor) { if (from === null) from = u; to = u; }
      return from === null ? null : [Math.max(-len / 2, from - 0.6), Math.min(len / 2, to + 0.6)];
    });
    SPANS[kind](P, s, len, wid, b.rails);
  }
}
// What a bridge is made of, under and beside the way across. Its frame runs along it.
const SPANS = {
  plank(P, s, len, wid, rails) {
    const wood = s.deck || 0x8a6a45, rail = s.rail || 0x3a2c1e;
    P.box(0, 0, len, 0.3, wid, shade(wood, 0.7), -0.31);
    for (const v of [-1, 1]) {
      const at = v * (wid / 2 - 0.13), side = rails[(v + 1) / 2];
      P.box(0, v * wid * 0.36, len, 0.36, 0.3, shade(wood, 0.55), -0.62); for (const u of [-len / 4, len / 4]) P.box(u, at, 0.42, 7, 0.42, rail, -7.2, 0, false);
      if (!side) continue;
      const [a, b] = side, L = b - a, n = Math.max(1, Math.round(L / 2.2));
      for (let i = 0; i <= n; i++) P.box(a + 0.25 + (L - 0.5) * i / n, at, 0.22, 1.05, 0.22, rail, -0.2);
      P.box((a + b) / 2, at, L, 0.14, 0.13, rail, 0.72); P.box((a + b) / 2, at, L, 0.1, 0.09, rail, 0.36, 0, false);
    }
  },
  stone(P, s, len, wid, rails) {
    const stone = s.deck || 0x807c72, cap = s.rail || shade(stone, 1.25), n = Math.max(1, Math.round(len / 5)), bay = len / n;
    P.box(0, 0, len, 0.5, wid, shade(stone, 0.82), -0.51);
    for (const v of [-1, 1]) {
      const at = v * (wid / 2 - 0.2), side = rails[(v + 1) / 2];
      if (!side) continue;
      const mid = (side[0] + side[1]) / 2, L = side[1] - side[0];
      P.box(mid, at, L + 0.4, 0.62, 0.4, stone); P.box(mid, at, L + 0.5, 0.12, 0.52, cap, 0.62);
      for (const u of side) { P.box(u, at, 0.7, 1.05, 0.62, stone, -0.1); P.box(u, at, 0.86, 0.14, 0.78, cap, 0.95); }
    }
    for (let i = 1; i < n; i++) P.box(-len / 2 + bay * i, 0, 1.1, 6, wid, shade(stone, 0.72), -6.3);
    for (let i = 0; i < n; i++) for (const e of [-1, 1]) P.slab(-len / 2 + bay * (i + 0.5) + e * bay * 0.34, 0, bay * 0.3, 0.7, wid - 0.1, shade(stone, 0.75), -0.45, e * -0.6);
  },
  steel(P, s, len, wid, rails) {
    const steel = s.rail || 0x6f747b, tall = 1.5;
    P.box(0, 0, len, 0.26, wid, shade(steel, 0.6), -0.27);
    for (const v of [-1, 1]) {
      const at = v * (wid / 2 - 0.16), side = rails[(v + 1) / 2];
      for (const u of [-len * 0.3, len * 0.3]) P.box(u, at, 0.5, 6.4, 0.5, shade(steel, 0.8), -6.7, 0, false);
      if (!side) continue;
      const [from, to] = side, L = to - from, n = Math.max(2, Math.round(L / 2.4)), bay = L / n;
      P.box((from + to) / 2, at, L, 0.24, 0.2, steel, 0); P.box((from + to) / 2, at, L - bay * 0.6, 0.2, 0.2, steel, tall);
      for (let i = 0; i < n; i++) {
        const u0 = from + bay * i, u1 = u0 + bay, mid = (u0 + u1) / 2, low = P.at(mid, at), a = P.at(u0 + 0.08, at), b = P.at(u1 - 0.08, at), y = P.base;
        if (i) bar([a[0], y + tall + 0.1, a[1]], [low[0], y + 0.1, low[1]], 0.13, steel); else bar([a[0], y + 0.15, a[1]], [low[0], y + tall + 0.1, low[1]], 0.13, steel);
        if (i < n - 1) bar([low[0], y + 0.1, low[1]], [b[0], y + tall + 0.1, b[1]], 0.13, steel); else bar([low[0], y + tall + 0.1, low[1]], [b[0], y + 0.15, b[1]], 0.13, steel);
      }
    }
  },
  // A railway trestle: sleepers and rails, and a forest of legs.
  trestle(P, s, len, wid) {
    const wood = s.deck || 0x6a4a2e, n = Math.max(2, Math.round(len / 3));
    P.box(0, 0, len, 0.3, wid, shade(wood, 0.75), -0.31);
    for (const v of [-1, 1]) P.box(0, v * (wid / 2 - 0.12), len, 0.24, 0.24, wood, 0, 0, false);
    for (let i = 0; i <= n; i++) {
      const u = -len / 2 + 0.2 + (len - 0.4) * i / n;
      for (const v of [-1, 1]) { const a = P.at(u, v * wid * 0.3), b = P.at(u, v * wid * 0.62); bar([a[0], P.base - 0.3, a[1]], [b[0], P.base - 7, b[1]], 0.34, wood); }
      for (const y of [-2.4, -4.6]) P.box(u, 0, 0.2, 0.2, wid * 1.1, wood, y);
      if (i < n) for (const v of [-1, 1]) { const a = P.at(u, v * wid * 0.4), b = P.at(u + (len - 0.4) / n, v * wid * 0.4); bar([a[0], P.base - 0.5, a[1]], [b[0], P.base - 4.2, b[1]], 0.16, wood, 0.16, false); }
    }
  },
};
// A slab the water has left standing, with nothing to hold on to.
SPANS.rock = (P, s, len, wid) => {
  const c = s.deck || 0xa8643e;
  P.box(0, 0, len, 1, wid, shade(c, 0.8), -1.02); P.box(0, 0, len * 0.74, 0.7, wid * 0.8, shade(c, 0.66), -1.7);
  for (const v of [-1, 1]) for (let u = -len / 2 + 0.6; u < len / 2; u += 1.3) { P.ball(u, v * wid / 2, mrand(0.6, 0.9), shade(c, mrand(0.75, 1.05)), -mrand(0.6, 0.85), 0.72); P.ball(u * 1.04, v * wid * 0.4, mrand(0.7, 1.1), shade(c, mrand(0.6, 0.8)), -1.6 - Math.abs(u) * 0.32, 1.1); }
};
// A platform on piles, as broad as you like: a kerb round it and nothing to lean on.
SPANS.mole = (P, s, len, wid) => {
  const wood = s.deck || 0x8a6a45, rail = s.rail || 0x5a4028;
  P.box(0, 0, len, 0.28, wid, shade(wood, 0.7), -0.29); for (const v of [-1, 1]) P.box(0, v * (wid / 2 - 0.1), len, 0.2, 0.2, rail, 0, 0, false); for (const u of [-1, 1]) P.box(u * (len / 2 - 0.1), 0, 0.2, 0.2, wid, rail, 0, 0, false);
  for (let u = -len / 2 + 0.6; u < len / 2; u += 3.2) for (const v of [-1, 1]) { P.tube(u, v * (wid / 2 - 0.3), 0.2, 0.24, 3.4, shade(rail, 0.85), -3, 7); P.tube(u, v * (wid / 2 - 0.3), 0.23, 0.23, 0.5, rail, 0, 7); }
};
// The tops of them, in the picture.
const SPAN_TOPS = {
  plank(A, b, s) { const d = s.deck || 0x8a6a45; A.boards(b.x0, b.z0, b.x1, b.z1, b.axis === 'x' ? 'z' : 'x', d, 0.46); },
  stone(A, b, s) { const d = s.deck || 0x807c72; A.paving(b.x0, b.z0, b.x1, b.z1, { size: 0.7, long: 1.5, colors: [d, shade(d, 0.9), shade(d, 1.1)], gap: shade(d, 0.6) }); },
  steel(A, b, s) { const d = s.deck || 0x646b72; A.slabs(b.x0, b.z0, b.x1, b.z1, 1.7, d, shade(d, 0.92), { line: shade(d, 0.6) }); A.specks((b.x1 - b.x0) * (b.z1 - b.z0) * 9, 0.06, 0.1, [shade(d, 1.35)], 0.5, null, [b.x0, b.z0, b.x1, b.z1]); },
  rock(A, b, s) { const d = s.deck || 0xa8643e, X = (b.x0 + b.x1) / 2, Z = (b.z0 + b.z1) / 2, r = Math.max(b.x1 - b.x0, b.z1 - b.z0) / 2; A.within(g => g.rect(b.x0, b.z0, b.x1 - b.x0, b.z1 - b.z0), () => { A.area(b.x0, b.z0, b.x1, b.z1, d); A.blobs(16, 0.5, 1.6, [shade(d, 1.12), shade(d, 0.88)], 0.6, null, { at: [X, Z, r] }); A.crack(X, Z, r * 0.8); }); },
  trestle(A, b, s) { SPAN_TOPS.plank(A, b, { deck: shade(s.deck || 0x6a4a2e, 0.95) }); },
  mole(A, b, s) { A.boards(b.x0, b.z0, b.x1, b.z1, b.axis === 'x' ? 'z' : 'x', s.deck || 0x8a6a45, 0.5); },
};
function paintStructures(A, look) {
  for (const b of terrain.bridges) {
    const s = { ...look, ...b.look }, along = b.axis === 'x', kind = s.span || 'plank';
    A.area(b.x0, b.z0, b.x1, b.z1, 0x000000);
    if (s.paint) s.paint(A, b, s); else SPAN_TOPS[kind](A, b, s);
    for (const q of [0, 1]) if (b.rails[q]) {                                          // the shade of its rails
      const [f, t] = b.rails[q], cx = (b.x0 + b.x1) / 2, cz = (b.z0 + b.z1) / 2;
      if (along) A.area(cx + f, q ? b.z1 - 0.5 : b.z0, cx + t, q ? b.z1 : b.z0 + 0.5, 0x000000, 0.28); else A.area(q ? b.x1 - 0.5 : b.x0, cz - t, q ? b.x1 : b.x0 + 0.5, cz - f, 0x000000, 0.28);
    }
  }
  for (const k of terrain.decks) { const s = { ...look, ...k.look }; A.g.strokeStyle = A.css(s.trim); A.g.lineWidth = 0.26; A.g.setLineDash([]); A.g.strokeRect(k.x0 + 0.13, k.z0 + 0.13, k.x1 - k.x0 - 0.26, k.z1 - k.z0 - 0.26); }
  for (const r of terrain.ramps) {
    const s = { ...look, ...r.look }, along = r.axis === 'x', up = r.h1 > r.h0, len = along ? r.x1 - r.x0 : r.z1 - r.z0, wid = along ? r.z1 - r.z0 : r.x1 - r.x0;
    // In its own frame: uphill is +x.
    A.turned((r.x0 + r.x1) / 2, (r.z0 + r.z1) / 2, along ? (up ? 0 : Math.PI) : up ? -Math.PI / 2 : Math.PI / 2, () => {
      const f = A.g.createLinearGradient(-len / 2, 0, len / 2, 0); f.addColorStop(0, 'rgba(0,0,0,.2)'); f.addColorStop(0.6, 'rgba(0,0,0,0)'); f.addColorStop(1, 'rgba(255,255,255,.1)');
      A.g.fillStyle = f; A.g.fillRect(-len / 2, -wid / 2, len, wid);
      for (let t = -len / 2 + 0.75; t < len / 2 - 0.5; t += 1.45) A.line([[t - 0.5, -wid * 0.33], [t + 0.42, 0], [t - 0.5, wid * 0.33]], 0.36, s.chevron, { alpha: 0.85 });
      for (const v of [-1, 1]) A.area(-len / 2, v * (wid / 2 - 0.14) - 0.14, len / 2, v * (wid / 2 - 0.14) + 0.14, s.trim);
    });
  }
}

// ---------------- Water, and what glows ----------------
// One sheet under the whole map: it shows wherever the ground is cut away, and as the sea
// round an island. Or only under a part of it, given as a box. `clear` is how much of the
// bottom it hides. Its ripples drift; lava creeps under its crust.
const sheets = {};
const RIPPLES = {
  water(g) {
    g.fillStyle = '#dcdcdc'; g.fillRect(0, 0, 256, 256); g.lineCap = 'round';
    for (let i = 0; i < 90; i++) { const x = hash3(i, 1, 4) * 256, y = hash3(i, 2, 4) * 256, l = 8 + hash3(i, 3, 4) * 26, up = i % 3; g.strokeStyle = up ? 'rgba(255,255,255,.55)' : 'rgba(150,165,175,.5)'; g.lineWidth = 1.5 + hash3(i, 4, 4) * 2.5; wrapped(x, y, 40, (a, b) => { g.beginPath(); g.moveTo(a - l, b); g.quadraticCurveTo(a, b - 6, a + l, b); g.stroke(); }); }
  },
  // Clear as glass, with cracks in it and frost on it. It does not move.
  ice(g) {
    g.fillStyle = '#d9e6ea'; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 40; i++) { const r = 10 + hash3(i, 3, 6) * 34; g.fillStyle = i % 3 ? 'rgba(255,255,255,.16)' : 'rgba(120,160,178,.2)'; wrapped(hash3(i, 1, 6) * 256, hash3(i, 2, 6) * 256, r, (a, b) => { g.beginPath(); g.ellipse(a, b, r, r * 0.6, i, 0, TAU); g.fill(); }); }
    for (let i = 0; i < 16; i++) {
      const x = hash3(i, 5, 6) * 256, y = hash3(i, 6, 6) * 256, n = 5, way = hash3(i, 7, 6) * TAU, l = 14 + hash3(i, 8, 6) * 18;
      for (const [w, c, o] of [[3, 'rgba(110,150,168,.5)', 1.5], [1.6, 'rgba(255,255,255,.9)', 0]]) { g.lineWidth = w; g.strokeStyle = c; wrapped(x, y, l * n, (a, b) => { g.beginPath(); g.moveTo(a, b + o); for (let k = 1; k <= n; k++) { const t = way + (hash3(i, k, 7) - 0.5) * 1.5; a += Math.cos(t) * l; b += Math.sin(t) * l; g.lineTo(a, b + o); } g.stroke(); }); }
    }
  },
  // Dark plates with the glow between them.
  lava(g) {
    const p = []; for (let i = 0; i < 26; i++) p.push([hash3(i, 1, 8) * 256, hash3(i, 2, 8) * 256]);
    const img = g.createImageData(256, 256);
    for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
      let a = 1e9, b = 1e9;
      for (const [u, v] of p) { let dx = Math.abs(x - u), dy = Math.abs(y - v); if (dx > 128) dx = 256 - dx; if (dy > 128) dy = 256 - dy; const d = Math.hypot(dx, dy); if (d < a) { b = a; a = d; } else if (d < b) b = d; }
      const k = c01(1 - (b - a) / 13), q = hash3(x >> 1, y >> 1, 3) * 0.12;
      img.data.set([255 * c01(0.46 + k * 0.6 - q), 255 * c01(0.09 + k * k * 0.75 - q * 0.4), 255 * c01(0.03 + k * k * k * 0.32), 255], (y * 256 + x) * 4);
    }
    g.putImageData(img, 0, 0);
  },
};
function buildWater([y, color, kind = 'water', box, clear = 0.88]) {
  const t = sheets[kind] || (sheets[kind] = artMap(256, 256, RIPPLES[kind])), hot = kind === 'lava', still = kind === 'ice', [x0, z0, x1, z1] = box || [-350, -350, 350, 350];
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4;
  const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0), uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (x1 - x0) / 16, uv.getY(i) * (z1 - z0) / 16);
  const mat = hot ? new THREE.MeshBasicMaterial({ color: 0xffffff, map: t }) : new THREE.MeshStandardMaterial({ color, map: t, transparent: true, opacity: still ? 0.94 : clear, roughness: still ? 0.5 : 0.25, metalness: 0.1 });
  const m = new THREE.Mesh(g, mat);
  if (hot) mat.userData.soft = new THREE.Color(color);                    // the colour it comes to, for a page without the picture
  m.rotation.x = -Math.PI / 2; m.position.set((x0 + x1) / 2, y, (z0 + z1) / 2); m.receiveShadow = !hot; m.userData.keep = true;
  if (!still) m.onBeforeRender = () => { const s = performance.now() / 1000; t.offset.set((s * (hot ? 0.006 : 0.012)) % 1, (s * (hot ? 0.004 : 0.02)) % 1); };
  mapGroup.add(m);
}
