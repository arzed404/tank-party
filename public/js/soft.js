'use strict';
// The picture without a graphics card. The same scene through the same camera as
// three.js would draw it, but worked out face by face on the processor: every face
// in one colour, no shadows, fewer pixels. It stands in for the card whenever that
// is out of action (picture.js), and it is quick enough to play a match with.
// It can do what this game's scenes are made of and nothing else: solid and
// see-through faces, small painted planes, sprites, and smoke as soft discs.

const softRenderer = (() => {
  const thumbs = matchMedia('(pointer: coarse)').matches;      // a phone, most likely: not as quick
  const NEAR = 0.1;                   // metres in front of the camera that are cut off
  const CELL = 14;                    // what never moves is filed by patches of ground this wide
  const LONG = 30;                    // a face longer than this is cut up, so the haze can grow along it
  const GAP = 11.5;                   // at least this many milliseconds from one picture to the next
  const v3 = new THREE.Vector3(), turn = new THREE.Matrix3(), one = new THREE.Matrix4(), full = new THREE.Matrix4();

  // ---------------- Shapes ----------------
  // The faces of a shape in its own space: corners, which way each looks, its colour
  // and where it lies on its texture. Kept for as long as the shape is.
  const known = new WeakMap();
  function facesOf(geo) {
    const at = geo.attributes, stamp = at.position.version + (at.color ? (at.color.version || 0) * 1e4 : 0);
    let f = known.get(geo);
    if (f && f.stamp === stamp) return f;
    const p = at.position, c = at.color, t = at.uv, ix = geo.index, n = (ix ? ix.count : p.count) / 3 | 0;
    const pos = [], col = c ? [] : null, uv = t ? [] : null, whole = c && c.normalized ? 765 : 3;
    const add = (A, B, C, tint) => {
      const ab = Math.hypot(A[0] - B[0], A[1] - B[1], A[2] - B[2]), bc = Math.hypot(B[0] - C[0], B[1] - C[1], B[2] - C[2]), ca = Math.hypot(C[0] - A[0], C[1] - A[1], C[2] - A[2]), most = Math.max(ab, bc, ca);
      if (most > LONG) {
        const mid = (P, Q) => P.map((v, i) => (v + Q[i]) / 2);
        if (most === ab) { const M = mid(A, B); add(A, M, C, tint); add(M, B, C, tint); } else if (most === bc) { const M = mid(B, C); add(A, B, M, tint); add(A, M, C, tint); } else { const M = mid(C, A); add(A, B, M, tint); add(M, B, C, tint); }
        return;
      }
      for (const q of [A, B, C]) { pos.push(q[0], q[1], q[2]); if (uv) uv.push(q[3], q[4]); }
      if (col) col.push(tint[0], tint[1], tint[2]);
    };
    for (let k = 0; k < n; k++) {
      const q = [], tint = [0, 0, 0];
      for (let j = 0; j < 3; j++) {
        const i = ix ? ix.getX(k * 3 + j) : k * 3 + j;
        q.push([p.getX(i), p.getY(i), p.getZ(i), t ? t.getX(i) : 0, t ? t.getY(i) : 0]);
        if (c) { tint[0] += c.getX(i) / whole; tint[1] += c.getY(i) / whole; tint[2] += c.getZ(i) / whole; }
      }
      add(q[0], q[1], q[2], tint);
    }
    const m = pos.length / 9, nor = new Float32Array(m * 3);
    for (let k = 0; k < m; k++) {
      const a = k * 9, ux = pos[a + 3] - pos[a], uy = pos[a + 4] - pos[a + 1], uz = pos[a + 5] - pos[a + 2], vx = pos[a + 6] - pos[a], vy = pos[a + 7] - pos[a + 1], vz = pos[a + 8] - pos[a + 2];
      const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx, l = Math.hypot(x, y, z) || 1;
      nor[k * 3] = x / l; nor[k * 3 + 1] = y / l; nor[k * 3 + 2] = z / l;
    }
    f = { stamp, n: m, pos: new Float32Array(pos), nor, col: col && new Float32Array(col), uv: uv && new Float32Array(uv) };
    known.set(geo, f);
    return f;
  }
  // A texture as plain numbers.
  const pictures = new WeakMap();
  function pixelsOf(map) {
    let t = pictures.get(map);
    if (t !== undefined) return t;
    const { data, width: w, height: h } = map.image || {};        // they are all made by artMap: numbers, from the bottom up
    pictures.set(map, t = data ? { w, h, d: data } : null);
    return t;
  }
  // How solid a puff is from its middle to its rim, by the square of the way out.
  const RIM = new Float32Array(33);
  for (let i = 0; i < 33; i++) { const k = c01(Math.sqrt(Math.max(0, 1 - i / 32)) / 0.85); RIM[i] = k * k * (3 - 2 * k); }

  return function make() {
    const cv = document.createElement('canvas'), g = cv.getContext('2d', { alpha: false, willReadFrequently: true });
    let W = 0, H = 0, hw = 0, hh = 0, img = null, px = null, zb = null;
    let wide = 1, high = 1, budget = thumbs ? 260e3 : 560e3, fits = budget, was = -1e9, spent = 0, drawn = 0;
    const most = thumbs ? 420e3 : 1.1e6, least = 90e3;

    function size() {
      const k = Math.min(1, Math.sqrt(budget / (wide * high))), w = Math.max(2, Math.round(wide * k)), h = Math.max(2, Math.round(high * k));
      if (w === W && h === H) return;
      W = cv.width = w; H = cv.height = h; hw = W / 2; hh = H / 2;
      img = g.createImageData(W, H); px = new Int32Array(img.data.buffer); zb = new Float32Array(W * H);
      was = -1e9;                       // an empty one: whatever comes next is drawn
    }

    // ---------------- Light and haze ----------------
    const L = { x: 0, y: 1, z: 0, s: [0, 0, 0], up: [0, 0, 0], dn: [0, 0, 0], lamp: null };
    let dome = null, fr = 0, fg = 0, fb = 0, f0 = 1e9, f1 = 0;
    function lights(scene) {
      L.s = [0, 0, 0]; L.up = [0, 0, 0]; L.dn = [0, 0, 0]; L.lamp = null;
      const add = (to, c, k) => { to[0] += c.r * k; to[1] += c.g * k; to[2] += c.b * k; };
      for (const o of scene.children) {
        if (!o.isLight || !o.visible) continue;
        if (o.isHemisphereLight) { add(L.up, o.color, o.intensity); add(L.dn, o.groundColor, o.intensity); }
        else if (o.isAmbientLight) { add(L.up, o.color, o.intensity); add(L.dn, o.color, o.intensity); }
        else if (o.isPointLight) { if (o.intensity > 0.03) L.lamp = o; }
        else if (o.isDirectionalLight && L.s[0] + L.s[1] + L.s[2] === 0) { v3.copy(o.position).sub(o.target.position).normalize(); L.x = v3.x; L.y = v3.y; L.z = v3.z; add(L.s, o.color, o.intensity); }
      }
    }
    // How much light falls on a face that looks along (x, y, z), one colour at a time.
    const lit = (x, y, z, k) => L.dn[k] + (L.up[k] - L.dn[k]) * (y * 0.5 + 0.5) + L.s[k] * Math.max(0, x * L.x + y * L.y + z * L.z);
    const dull = mat => 1 - 0.7 * (mat.metalness || 0);

    // ---------------- What never moves ----------------
    // In place in the world and lit once, near things findable without looking at the rest.
    let chunks = [], stamp = '';
    const painted = new THREE.MeshStandardMaterial({ vertexColors: true });
    function settle(still) {
      const cells = new Map();
      still.updateMatrixWorld(true);
      const add = (geo, mat, m, tint) => {
        const f = facesOf(geo), e = m.elements, q = turn.getNormalMatrix(m).elements, C = mat.userData.soft || mat.color, both = mat.side === THREE.DoubleSide, k0 = dull(mat), w = new Float32Array(9);
        for (let t = 0; t < f.n; t++) {
          for (let k = 0; k < 9; k += 3) {
            const x = f.pos[t * 9 + k], y = f.pos[t * 9 + k + 1], z = f.pos[t * 9 + k + 2];
            w[k] = e[0] * x + e[4] * y + e[8] * z + e[12]; w[k + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]; w[k + 2] = e[2] * x + e[6] * y + e[10] * z + e[14];
          }
          const a = f.nor[t * 3], b = f.nor[t * 3 + 1], c = f.nor[t * 3 + 2];
          let x = q[0] * a + q[3] * b + q[6] * c, y = q[1] * a + q[4] * b + q[7] * c, z = q[2] * a + q[5] * b + q[8] * c;
          const l = Math.hypot(x, y, z) || 1; x /= l; y /= l; z /= l;
          const key = Math.floor((w[0] + w[3] + w[6]) / 3 / CELL) * 4096 + Math.floor((w[2] + w[5] + w[8]) / 3 / CELL);
          let ch = cells.get(key);
          if (!ch) cells.set(key, ch = { P: [], N: [], B: [], C: [], D: [], box: new THREE.Box3() });
          ch.P.push(...w); ch.N.push(x, y, z, -(x * w[0] + y * w[1] + z * w[2]));
          for (let k = 0; k < 3; k++) {
            const own = (k === 0 ? C.r : k === 1 ? C.g : C.b) * (mat.vertexColors && f.col ? f.col[t * 3 + k] : 1) * (tint ? tint[k] : 1) * 255 * k0;
            ch.B.push(own);
            ch.C.push(mat.isMeshBasicMaterial ? own : own * lit(x, y, z, k));
            ch.D.push(!both ? -1 : mat.isMeshBasicMaterial ? own : own * lit(-x, -y, -z, k));
          }
          for (let k = 0; k < 9; k += 3) ch.box.expandByPoint(v3.set(w[k], w[k + 1], w[k + 2]));
        }
      };
      for (const o of still.children) {
        if (!o.isMesh || !o.visible || o.material.transparent) continue;
        if (o.userData.soft) { add(o.userData.soft(), painted, o.matrixWorld); continue; }        // the floor: its picture as the colours of smaller pieces
        if (!o.isInstancedMesh) { add(o.geometry, o.material, o.matrixWorld); continue; }
        const ic = o.instanceColor && o.instanceColor.array;
        for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, one); add(o.geometry, o.material, full.multiplyMatrices(o.matrixWorld, one), ic ? ic.slice(i * 3, i * 3 + 3) : null); }
      }
      chunks = [...cells.values()].map(c => ({ n: c.N.length / 4, P: new Float32Array(c.P), N: new Float32Array(c.N), B: new Float32Array(c.B), C: new Float32Array(c.C), D: new Float32Array(c.D), box: c.box, far: 0 }));
    }

    // ---------------- Onto the picture ----------------
    // A solid face, given as three corners in pixels with one over how deep each is.
    function fill(x0, y0, q0, x1, y1, q1, x2, y2, q2, c) {
      let t;
      if (y1 < y0) { t = x0; x0 = x1; x1 = t; t = y0; y0 = y1; y1 = t; t = q0; q0 = q1; q1 = t; }
      if (y2 < y0) { t = x0; x0 = x2; x2 = t; t = y0; y0 = y2; y2 = t; t = q0; q0 = q2; q2 = t; }
      if (y2 < y1) { t = x1; x1 = x2; x2 = t; t = y1; y1 = y2; y2 = t; t = q1; q1 = q2; q2 = t; }
      let top = Math.ceil(y0 - 0.5), end = Math.ceil(y2 - 0.5);
      if (top < 0) top = 0; if (end > H) end = H;
      if (top >= end) return;
      const area = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0);
      if (area > -1e-6 && area < 1e-6) return;
      const dx = ((q1 - q0) * (y2 - y0) - (q2 - q0) * (y1 - y0)) / area, dy = ((q2 - q0) * (x1 - x0) - (q1 - q0) * (x2 - x0)) / area;
      const ka = (x2 - x0) / (y2 - y0), kb = y1 > y0 ? (x1 - x0) / (y1 - y0) : 0, kc = y2 > y1 ? (x2 - x1) / (y2 - y1) : 0;
      for (let y = top; y < end; y++) {
        const yc = y + 0.5, a = x0 + (yc - y0) * ka, b = yc < y1 ? x0 + (yc - y0) * kb : x1 + (yc - y1) * kc;
        let l, r;
        if (a < b) { l = Math.ceil(a - 0.5); r = Math.ceil(b - 0.5); } else { l = Math.ceil(b - 0.5); r = Math.ceil(a - 0.5); }
        if (l < 0) l = 0; if (r > W) r = W;
        if (l >= r) continue;
        let q = q0 + (l + 0.5 - x0) * dx + (yc - y0) * dy;
        for (let i = y * W + l, e = y * W + r; i < e; i++, q += dx) if (q > zb[i]) { zb[i] = q; px[i] = c; }
      }
    }
    // A see-through one. What it is made of, and where it lies on its texture, is in `ink`.
    const ink = { r: 0, g: 0, b: 0, a: 1, add: false, over: false, lift: 1, tex: null };
    const X = new Float64Array(3), Y = new Float64Array(3), Q = new Float64Array(3), U = new Float64Array(3), V = new Float64Array(3), five = [X, Y, Q, U, V];
    const swap = (i, j) => { for (const s of five) { const t = s[i]; s[i] = s[j]; s[j] = t; } };
    function glaze() {
      if (Y[1] < Y[0]) swap(0, 1); if (Y[2] < Y[0]) swap(0, 2); if (Y[2] < Y[1]) swap(1, 2);
      const x0 = X[0], y0 = Y[0], x1 = X[1], y1 = Y[1], x2 = X[2], y2 = Y[2], top = Math.max(0, Math.ceil(y0 - 0.5)), end = Math.min(H, Math.ceil(y2 - 0.5));
      if (top >= end) return;
      const area = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0);
      if (Math.abs(area) < 1e-6) return;
      const { add, over, lift, tex } = ink, r = ink.r | 0, gr = ink.g | 0, b = ink.b | 0, a0 = ink.a * 256;
      const across = s => ((s[1] - s[0]) * (y2 - y0) - (s[2] - s[0]) * (y1 - y0)) / area, down = s => ((s[2] - s[0]) * (x1 - x0) - (s[1] - s[0]) * (x2 - x0)) / area;
      const qx = across(Q), qy = down(Q), ux = tex ? across(U) : 0, uy = tex ? down(U) : 0, vx = tex ? across(V) : 0, vy = tex ? down(V) : 0;
      const ka = (x2 - x0) / (y2 - y0), kb = y1 > y0 ? (x1 - x0) / (y1 - y0) : 0, kc = y2 > y1 ? (x2 - x1) / (y2 - y1) : 0;
      for (let y = top; y < end; y++) {
        const yc = y + 0.5, m = x0 + (yc - y0) * ka, n = yc < y1 ? x0 + (yc - y0) * kb : x1 + (yc - y1) * kc;
        const l = Math.max(0, Math.ceil(Math.min(m, n) - 0.5)), e = Math.min(W, Math.ceil(Math.max(m, n) - 0.5));
        if (l >= e) continue;
        const px0 = l + 0.5 - x0, py0 = yc - y0;
        let q = Q[0] + px0 * qx + py0 * qy, u = U[0] + px0 * ux + py0 * uy, v = V[0] + px0 * vx + py0 * vy;
        for (let i = y * W + l, z = y * W + e; i < z; i++, q += qx, u += ux, v += vx) {
          if (!over && q * lift <= zb[i]) continue;
          let R = r, G = gr, B = b, a = a0;
          if (tex) {
            let tx = (u / q * tex.w) | 0, ty = (v / q * tex.h) | 0;
            tx = tx < 0 ? 0 : tx >= tex.w ? tex.w - 1 : tx; ty = ty < 0 ? 0 : ty >= tex.h ? tex.h - 1 : ty;
            const k = (ty * tex.w + tx) * 4, d = tex.d; a = a * d[k + 3] / 255;
            if (a < 1) continue;
            R = R * d[k] >> 8; G = G * d[k + 1] >> 8; B = B * d[k + 2] >> 8;
          }
          const o = px[i], or = o & 255, og = o >> 8 & 255, ob = o >> 16 & 255;
          if (add) { R = or + (R * a >> 8); G = og + (G * a >> 8); B = ob + (B * a >> 8); if (R > 255) R = 255; if (G > 255) G = 255; if (B > 255) B = 255; }
          else { R = or + ((R - or) * a >> 8); G = og + ((G - og) * a >> 8); B = ob + ((B - ob) * a >> 8); }
          px[i] = 0xff000000 | B << 16 | G << 8 | R;
        }
      }
    }

    // ---------------- Through the camera ----------------
    const M = new THREE.Matrix4(), F = new THREE.Frustum(), e = M.elements;
    const behind = [];                // corners of a face the camera is in the middle of
    // The corners from where the camera sees them: across, up, how deep, and where on the texture.
    function corners(see, ax, ay, aw, au, av, bx, by, bw, bu, bv, cx, cy, cw, cu, cv2, c) {
      if (aw > NEAR && bw > NEAR && cw > NEAR) {
        const p = 1 / aw, q = 1 / bw, r = 1 / cw;
        if (!see) { fill(hw + ax * p * hw, hh - ay * p * hh, p, hw + bx * q * hw, hh - by * q * hh, q, hw + cx * r * hw, hh - cy * r * hh, r, c); return; }
        X[0] = hw + ax * p * hw; Y[0] = hh - ay * p * hh; Q[0] = p; U[0] = au * p; V[0] = av * p;
        X[1] = hw + bx * q * hw; Y[1] = hh - by * q * hh; Q[1] = q; U[1] = bu * q; V[1] = bv * q;
        X[2] = hw + cx * r * hw; Y[2] = hh - cy * r * hh; Q[2] = r; U[2] = cu * r; V[2] = cv2 * r;
        glaze();
        return;
      }
      const s = [[ax, ay, aw, au, av], [bx, by, bw, bu, bv], [cx, cy, cw, cu, cv2]];
      behind.length = 0;
      for (let i = 0; i < 3; i++) {
        const A = s[i], B = s[(i + 1) % 3], a = A[2] > NEAR, b = B[2] > NEAR;
        if (a) behind.push(A);
        if (a !== b) { const k = (NEAR - A[2]) / (B[2] - A[2]), m = A.map((v, j) => v + (B[j] - v) * k); m[2] = NEAR + 1e-5; behind.push(m); }
      }
      const cut = behind.slice();
      for (let i = 2; i < cut.length; i++) corners(see, ...cut[0], ...cut[i - 1], ...cut[i], c);
    }
    // A face in the world, `r g b` with the light on it. See-through ones have the rest in `ink`.
    function face(see, P, i, r, g, b, haze, T, j) {
      const ax = P[i], ay = P[i + 1], az = P[i + 2], bx = P[i + 3], by = P[i + 4], bz = P[i + 5], cx = P[i + 6], cy = P[i + 7], cz = P[i + 8];
      const aw = e[3] * ax + e[7] * ay + e[11] * az + e[15], bw = e[3] * bx + e[7] * by + e[11] * bz + e[15], cw = e[3] * cx + e[7] * cy + e[11] * cz + e[15];
      if (aw < NEAR && bw < NEAR && cw < NEAR) return;
      if (haze) {
        let k = ((aw + bw + cw) / 3 - f0) * f1;
        if (k > 0) { if (k > 1) k = 1; if (see && ink.add) { r *= 1 - k; g *= 1 - k; b *= 1 - k; } else { r += (fr - r) * k; g += (fg - g) * k; b += (fb - b) * k; } }
      }
      if (r > 255) r = 255; if (g > 255) g = 255; if (b > 255) b = 255;
      const X0 = e[0] * ax + e[4] * ay + e[8] * az + e[12], Y0 = e[1] * ax + e[5] * ay + e[9] * az + e[13], X1 = e[0] * bx + e[4] * by + e[8] * bz + e[12], Y1 = e[1] * bx + e[5] * by + e[9] * bz + e[13], X2 = e[0] * cx + e[4] * cy + e[8] * cz + e[12], Y2 = e[1] * cx + e[5] * cy + e[9] * cz + e[13];
      if (!see) { corners(false, X0, Y0, aw, 0, 0, X1, Y1, bw, 0, 0, X2, Y2, cw, 0, 0, 0xff000000 | b << 16 | g << 8 | r); return; }
      ink.r = r; ink.g = g; ink.b = b;
      if (T) corners(true, X0, Y0, aw, T[j], T[j + 1], X1, Y1, bw, T[j + 2], T[j + 3], X2, Y2, cw, T[j + 4], T[j + 5], 0);
      else corners(true, X0, Y0, aw, 0, 0, X1, Y1, bw, 0, 0, X2, Y2, cw, 0, 0, 0);
    }
    // Light from an explosion, on a face at P[i] that looks along (x, y, z).
    const glow = [0, 0, 0];
    function lamp(P, i, x, y, z) {
      const o = L.lamp, lx = o.position.x - P[i], ly = o.position.y - P[i + 1], lz = o.position.z - P[i + 2], d = Math.sqrt(lx * lx + ly * ly + lz * lz) || 1, k = 1 - d / o.distance, n = (x * lx + y * ly + z * lz) / d;
      if (k <= 0 || n <= 0) return false;
      const s = k * k * n * o.intensity;
      glow[0] = o.color.r * s; glow[1] = o.color.g * s; glow[2] = o.color.b * s;
      return true;
    }

    // ---------------- Whatever moves ----------------
    const w = new Float32Array(9), T6 = new Float32Array(6);
    function shape(o, m, see, tint, E) {
      const mat = o.material, f = facesOf(o.geometry), q = m.elements, u = turn.getNormalMatrix(m).elements, C = mat.color, plain = mat.isMeshBasicMaterial, side = mat.side, haze = mat.fog !== false, own = mat.vertexColors && f.col, k0 = dull(mat), hot = mat.emissive && mat.emissiveIntensity ? mat.emissive : null;
      const range = o.geometry.drawRange, from = range.start / 3 | 0, to = Math.min(f.n, from + (range.count === Infinity ? f.n : range.count / 3 | 0));
      const tex = see && mat.map && f.uv && mat.map.wrapS === THREE.ClampToEdgeWrapping ? pixelsOf(mat.map) : null;
      let t = null;
      if (tex) { if (mat.map.matrixAutoUpdate) mat.map.updateMatrix(); t = mat.map.matrix.elements; }
      if (see) ink.tex = tex;
      for (let k = from; k < to; k++) {
        const at = k * 9, P = f.pos;
        for (let j = 0; j < 9; j += 3) {
          const x = P[at + j], y = P[at + j + 1], z = P[at + j + 2];
          w[j] = q[0] * x + q[4] * y + q[8] * z + q[12]; w[j + 1] = q[1] * x + q[5] * y + q[9] * z + q[13]; w[j + 2] = q[2] * x + q[6] * y + q[10] * z + q[14];
        }
        const a = f.nor[k * 3], b = f.nor[k * 3 + 1], c = f.nor[k * 3 + 2];
        let x = u[0] * a + u[3] * b + u[6] * c, y = u[1] * a + u[4] * b + u[7] * c, z = u[2] * a + u[5] * b + u[8] * c;
        const facing = x * (E.x - w[0]) + y * (E.y - w[1]) + z * (E.z - w[2]);
        if (side === THREE.FrontSide ? facing <= 0 : side === THREE.BackSide && facing >= 0) continue;
        let r = C.r * 255, g = C.g * 255, bl = C.b * 255;
        if (own) { r *= own[k * 3]; g *= own[k * 3 + 1]; bl *= own[k * 3 + 2]; }
        if (tint) { r *= tint[0]; g *= tint[1]; bl *= tint[2]; }
        if (!plain) {
          const l = (facing < 0 ? -1 : 1) / (Math.sqrt(x * x + y * y + z * z) || 1); x *= l; y *= l; z *= l;
          r *= k0; g *= k0; bl *= k0;
          const near = L.lamp && lamp(w, 0, x, y, z);
          r *= lit(x, y, z, 0) + (near ? glow[0] : 0); g *= lit(x, y, z, 1) + (near ? glow[1] : 0); bl *= lit(x, y, z, 2) + (near ? glow[2] : 0);
          if (hot) { const h = mat.emissiveIntensity * 255; r += hot.r * h; g += hot.g * h; bl += hot.b * h; }
        }
        if (tex) for (let j = 0; j < 6; j += 2) { const s = f.uv[k * 6 + j], v = f.uv[k * 6 + j + 1]; T6[j] = t[0] * s + t[3] * v + t[6]; T6[j + 1] = t[1] * s + t[4] * v + t[7]; }
        face(see, w, 0, r, g, bl, haze, tex ? T6 : null, 0);
      }
    }
    // A picture that always looks straight at the camera.
    const SQUARE = [[-1, -1], [1, -1], [1, 1], [-1, 1]], flat = new Float32Array(18), FLAT = new Float32Array([0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1]);
    function sprite(o, eye) {
      const mat = o.material, m = o.matrixWorld.elements, c = eye.elements, sx = Math.hypot(m[0], m[1], m[2]) / 2, sy = Math.hypot(m[4], m[5], m[6]) / 2, cs = Math.cos(mat.rotation || 0), sn = Math.sin(mat.rotation || 0);
      const p = SQUARE.map(([a, b]) => { const x = a * sx, y = b * sy, r = x * cs - y * sn, u = x * sn + y * cs; return [m[12] + c[0] * r + c[4] * u, m[13] + c[1] * r + c[5] * u, m[14] + c[2] * r + c[6] * u]; });
      [0, 1, 2, 0, 2, 3].forEach((k, i) => flat.set(p[k], i * 3));
      ink.tex = mat.map ? pixelsOf(mat.map) : null;
      const C = mat.color;
      for (const i of [0, 1]) face(true, flat, i * 9, C.r * 255, C.g * 255, C.b * 255, mat.fog !== false, FLAT, i * 6);
    }
    // Smoke, dust and sparks: a disc each. `lens` is pixels to a metre at one metre.
    function puffs(o, lens) {
      const m = o.instanceMatrix.array, c = o.instanceColor.array, solid = o.geometry.attributes.solid.array, soft = o.userData.soft;
      for (let k = 0; k < o.count; k++) {
        const i = k * 16, x = m[i + 12], y = m[i + 13], z = m[i + 14], d = e[3] * x + e[7] * y + e[11] * z + e[15], s = Math.hypot(m[i], m[i + 1], m[i + 2]);
        if (d < NEAR + s * 0.4) continue;
        const a = solid[k], R = s / d * lens, cx = hw + (e[0] * x + e[4] * y + e[8] * z + e[12]) / d * hw, cy = hh - (e[1] * x + e[5] * y + e[9] * z + e[13]) / d * hh, q = 1 / Math.max(NEAR, d - s * 0.5);
        if (a < 0.02 || R < 0.3 || cx + R < 0 || cx - R > W || cy + R < 0 || cy - R > H) continue;
        const f = clamp((d - f0) * f1, 0, 1), r = Math.min(255, lerp(c[k * 3] * 255, fr, f)) | 0, g = Math.min(255, lerp(c[k * 3 + 1] * 255, fg, f)) | 0, b = Math.min(255, lerp(c[k * 3 + 2] * 255, fb, f)) | 0;
        const rr = R * R, scale = 32 / rr, a0 = a * 256;
        for (let yy = Math.max(0, Math.ceil(cy - R - 0.5)), end = Math.min(H, Math.ceil(cy + R - 0.5)); yy < end; yy++) {
          const dy = yy + 0.5 - cy, half = Math.sqrt(Math.max(0, rr - dy * dy)), l = Math.max(0, Math.ceil(cx - half - 0.5)), z = Math.min(W, Math.ceil(cx + half - 0.5));
          for (let i = yy * W + l, dx = l + 0.5 - cx, n = yy * W + z; i < n; i++, dx++) {
            if (q <= zb[i]) continue;
            const v = soft ? a0 * RIM[(dx * dx + dy * dy) * scale | 0] : a0, p = px[i], pr = p & 255, pg = p >> 8 & 255, pb = p >> 16 & 255;
            px[i] = 0xff000000 | (pb + ((b - pb) * v >> 8)) << 16 | (pg + ((g - pg) * v >> 8)) << 8 | (pr + ((r - pr) * v >> 8));
          }
        }
      }
    }

    // ---------------- One picture ----------------
    const seen = [], glass = [];
    function gather(o, still, E) {
      if (!o.visible) return;
      if ((o.isMesh || o.isSprite) && o !== dome) {
        const mat = o.material;
        if (mat.transparent) { if (mat.opacity > 0.01 && !(o.isInstancedMesh && !o.count)) { const m = o.matrixWorld.elements; o._deep = e[3] * m[12] + e[7] * m[13] + e[11] * m[14] + e[15]; glass.push(o); } }
        else if (o.parent !== still) each(o, false, E);
      }
      for (const c of o.children) gather(c, still, E);
    }
    // A thing, or every one of them if there are many alike.
    const tone = [1, 1, 1];
    function each(o, see, E) {
      if (!o.isInstancedMesh) {
        if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
        if (F.intersectsObject(o)) shape(o, o.matrixWorld, see, null, E);
        return;
      }
      const c = o.instanceColor && o.instanceColor.array;
      for (let i = 0; i < o.count; i++) {
        o.getMatrixAt(i, one);
        if (c) { tone[0] = c[i * 3]; tone[1] = c[i * 3 + 1]; tone[2] = c[i * 3 + 2]; }
        shape(o, full.multiplyMatrices(o.matrixWorld, one), see, c ? tone : null, E);
      }
    }
    // The sky, a row at a time: one colour, or the haze and the blue of the dome there is
    // over the arena from down among the tanks.
    const near2 = new THREE.Color();
    function sky(scene, camera) {
      const bg = scene.background && scene.background.isColor ? scene.background : near2.setHex(0x0a0f13), u = dome && dome.visible ? dome.material.uniforms : null;
      if (!u) { px.fill(0xff000000 | bg.b * 255 << 16 | bg.g * 255 << 8 | bg.r * 255); return; }
      const c = camera.matrixWorld.elements, tall = 1 / camera.projectionMatrix.elements[5], a = u.haze.value, b = u.top.value;
      for (let y = 0; y < H; y++) {
        const t = (1 - (y + 0.5) / hh) * tall, dx = -c[8] + c[4] * t, dy = -c[9] + c[5] * t, dz = -c[10] + c[6] * t, s = c01(dy / Math.hypot(dx, dy, dz) / 0.75), k = Math.pow(s * s * (3 - 2 * s), 0.75);
        px.fill(0xff000000 | lerp(a.b, b.b, k) * 255 << 16 | lerp(a.g, b.g, k) * 255 << 8 | lerp(a.r, b.r, k) * 255, y * W, y * W + W);
      }
    }
    function render(scene, camera) {
      const t0 = performance.now();
      if (fits !== budget) { budget = fits; size(); }
      if (!W || t0 - was < me.gap) return;
      was = t0;
      const still = scene.userData.still || null, fog = scene.fog;
      scene.updateMatrixWorld(); if (!camera.parent) camera.updateMatrixWorld();
      lights(scene);
      if (still) {
        const kids = still.children, now = kids.length + ':' + (kids.length ? kids[0].id + ':' + kids[kids.length - 1].id : '');
        if (now !== stamp) { stamp = now; settle(still); }
      }
      dome = scene.children.find(o => o.material && o.material.uniforms && o.material.uniforms.haze) || null;
      M.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); F.setFromProjectionMatrix(M);
      if (fog) { fr = fog.color.r * 255; fg = fog.color.g * 255; fb = fog.color.b * 255; f0 = fog.near; f1 = 1 / Math.max(1, fog.far - fog.near); } else { f0 = 1e9; f1 = 0; }
      const E = v3.setFromMatrixPosition(camera.matrixWorld).clone();
      sky(scene, camera); zb.fill(0);

      // The nearest first: what is hidden behind it costs next to nothing.
      seen.length = glass.length = 0;
      for (const c of chunks) if (F.intersectsBox(c.box)) { c.far = c.box.distanceToPoint(E); seen.push(c); }
      seen.sort((a, b) => a.far - b.far);
      for (const c of seen) {
        const { P, N, B, C, D } = c, by = L.lamp && c.box.distanceToPoint(L.lamp.position) < L.lamp.distance;
        for (let t = 0; t < c.n; t++) {
          const j = t * 4, k = t * 3, front = N[j] * E.x + N[j + 1] * E.y + N[j + 2] * E.z + N[j + 3] > 0;
          if (!front && D[k] < 0) continue;
          const S = front ? C : D;
          let r = S[k], g = S[k + 1], b = S[k + 2];
          if (by) { const s = front ? 1 : -1; if (lamp(P, t * 9, N[j] * s, N[j + 1] * s, N[j + 2] * s)) { r += B[k] * glow[0]; g += B[k + 1] * glow[1]; b += B[k + 2] * glow[2]; } }
          face(false, P, t * 9, r, g, b, true, null, 0);
        }
      }
      gather(scene, still, E);
      // See-through things over them, the farthest first.
      glass.sort((a, b) => a.renderOrder - b.renderOrder || b._deep - a._deep);
      const lens = hh * camera.projectionMatrix.elements[5];
      for (const o of glass) {
        const mat = o.material;
        ink.a = mat.opacity; ink.add = mat.blending === THREE.AdditiveBlending; ink.over = !mat.depthTest; ink.lift = mat.polygonOffset ? 1 - mat.polygonOffsetFactor * 0.002 : 1.0004; ink.tex = null;
        if (o.isSprite) sprite(o, camera.matrixWorld);
        else if (o.geometry.attributes.solid) puffs(o, lens);
        else each(o, true, E);
      }
      g.putImageData(img, 0, 0);

      // As sharp as it can be without falling behind.
      spent += performance.now() - t0; me.info.render.frame++;
      if (++drawn < 30) return;
      const ms = spent / drawn; spent = drawn = 0; me.took = ms;
      const next = clamp(ms > 11 ? budget * 0.78 : ms < 6.5 ? budget * 1.12 : budget, least, most);
      if (Math.abs(next - budget) > budget * 0.02) fits = next;      // from the next one on: a canvas is blank once its size changes
    }
    const me = {
      isSoft: true, domElement: cv, gap: GAP, took: 0, render, shadowMap: {}, info: { memory: { geometries: 0, textures: 0 }, programs: [], render: { frame: 0, calls: 0, triangles: 0 } },
      setSize(w, h) { wide = Math.max(1, w); high = Math.max(1, h); size(); },
      setPixelRatio() {}, getPixelRatio: () => W / wide, dispose() {},
    };
    return me;
  };
})();
