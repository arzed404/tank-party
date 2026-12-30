'use strict';
// Who draws the picture. Normally that is the graphics card, by way of three.js. But
// a card can stop. The browser then takes it away from the page, and after a second
// time within two minutes it does not give it back until the page is loaded again:
// all that is left is a white screen. So from the next frame on the processor draws
// instead (soft.js) and the game goes on. The card gets another chance once nothing
// is at stake, with less to do than before, or none for a while if it stopped twice.

const Picture = (() => {
  const KEY = 'tp_card';
  const SPARE = 7 * 864e5;              // for a week after it has stopped, a card is not worked as hard
  const REST = 30 * 6e4;                // and after two stops within this long it is left alone
  const MADE_UP = /swiftshader|llvmpipe|softpipe|basic render|software/i;      // the names of cards that are none
  const read = () => { try { const o = JSON.parse(localStorage.getItem(KEY)) || {}; return { off: !!o.off, name: String(o.name || ''), at: Array.isArray(o.at) ? o.at.filter(t => Date.now() - t < SPARE) : [] }; } catch (e) { return { off: false, name: '', at: [] }; } };
  let past = read();
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(past)); } catch (e) {} };
  const stops = ms => past.at.filter(t => Date.now() - t < ms).length;
  const plan = () => (past.off || stops(REST) > 1 ? 'soft' : stops(SPARE) ? 'light' : 'full');

  const heard = [];
  let input = null, take = null, now = null, how = '', gone = null, beat = 0, woke = 0, next = 0, tries = 0;

  // What the card calls itself, without everything the browser says around it.
  function nameOf(gl) {
    try {
      const ext = gl.getExtension('WEBGL_debug_renderer_info'), raw = String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER) || '');
      const inside = /^ANGLE \((.*)\)$/.exec(raw), parts = inside ? inside[1].split(', ') : [raw];
      return (parts[1] || parts[0]).replace(/^ANGLE Metal Renderer: /, '').replace(/\s*(\(0x[0-9a-f]+\)|Direct3D|OpenGL|vs_\d|\/PCIe|\/SSE2).*$/i, '').trim().slice(0, 60);
    } catch (e) { return ''; }
  }

  // A renderer of that kind, or null if the browser has none to give. A card that is
  // only made up by the processor does not count: soft.js is a good deal quicker.
  function start(kind) {
    if (kind === 'soft') return softRenderer();
    const light = kind === 'light', cv = now || gone || input.dataset.used ? document.createElement('canvas') : input;
    const want = { alpha: false, depth: true, stencil: true, antialias: !light, powerPreference: light ? 'low-power' : 'high-performance', failIfMajorPerformanceCaveat: true };
    let gl = null, r = null;
    input.dataset.used = '1';
    // Before three.js hears of it: what it is told it asks the browser to put right again.
    cv.addEventListener('webglcontextlost', e => {
      if (now !== r) return;
      const t = performance.now();
      // A page in the background, or a computer that was asleep, loses it all the time. That is not the card's fault.
      const real = !document.hidden && t - woke > 3000 && t - beat < 1500;
      gone = { r, how, t, real };
      next = t + 8000;
      if (!real) return;
      e.stopImmediatePropagation();
      past = read();
      if (!past.at.some(s => Math.abs(Date.now() - s) < 5000)) past.at.push(Date.now());      // (once for all the windows of this game)
      save();
    });
    cv.addEventListener('webglcontextrestored', () => {
      if (!gone || gone.r !== r) return;
      const was = gone.how; gone = null;
      if (now === r) say(''); else setTimeout(() => put(r, was, ''));                           // once three.js has put its own house in order
    });
    try {
      gl = cv.getContext('webgl2', want) || cv.getContext('webgl', want);
      if (!gl || gl.isContextLost()) return null;
      const name = nameOf(gl);
      if (MADE_UP.test(name)) return null;
      if (name && name !== past.name) { past.name = name; save(); }
      r = new THREE.WebGLRenderer({ canvas: cv, context: gl });
    } catch (e) { return null; }
    return r;
  }

  const say = why => { for (const f of heard) f(how, why); };
  // From now on this one draws. The first canvas stays where it is, seen or not: it is
  // what fingers and the mouse are on.
  function put(r, kind, why) {
    const old = now;
    now = r; how = kind;
    if (old && old !== r) {
      if (old.domElement !== input) old.domElement.remove();
      if (!gone || gone.r !== old) old.dispose();
    }
    if (r.domElement !== input) { r.domElement.className = 'pic'; input.before(r.domElement); }
    input.classList.toggle('blank', r.domElement !== input);
    take(r, kind);
    if (old) say(why);
  }

  // Once a frame. `quiet`: nobody would mind if the picture stood still for a moment.
  function tick(quiet) {
    const t = performance.now();
    if (t - beat > 1500) woke = t;
    beat = t;
    if (gone && now === gone.r) {
      // Gone while nobody was looking: it is mostly back in a moment.
      if (!gone.real && t < Math.max(gone.t, woke) + 600) return;
      const real = gone.real;
      put(softRenderer(), 'soft', real ? 'stopped' : '');
      if (real) gone = null;
      return;
    }
    if (quiet && how === 'soft' && t > next && plan() !== 'soft') back(t);
  }
  function back(t) {
    next = t + Math.min(120e3, 8e3 * 2 ** tries++);
    const kind = plan(), r = start(kind);
    if (!r) return false;
    tries = 0; gone = null;
    put(r, kind, 'back');
    return true;
  }

  return {
    // `f(renderer, kind)` is told whom to draw with, now and whenever that changes.
    open(canvas, f) {
      input = canvas; take = f;
      const kind = plan(), r = start(kind);
      if (r) put(r, kind, ''); else { next = performance.now() + 8000; put(softRenderer(), 'soft', ''); }
    },
    tick,
    on(f) { heard.push(f); },
    // As many dots for every point of the page as the card is asked for, however sharp the screen is.
    ratio: most => Math.max(0.5, Math.min(devicePixelRatio || 1, most, Math.sqrt((how === 'light' ? 1.8e6 : 3.7e6) / Math.max(1, innerWidth * innerHeight)))),
    kind: () => how,
    state: () => ({ on: how !== 'soft', off: past.off, name: past.name, stops: stops(864e5), rest: !past.off && stops(REST) > 1 }),
    // By hand, from the menu. On again means that what was is forgotten.
    set(on) {
      past = { ...read(), off: !on }; if (on) past.at = [];
      save(); tries = 0;
      if (on) return how !== 'soft' || back(performance.now());
      if (how !== 'soft') { gone = null; put(softRenderer(), 'soft', ''); }
      return true;
    },
  };
})();
