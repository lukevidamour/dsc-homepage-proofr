/* The continuity field
   DSC's own device: the small square from the logo (10.6 × 6.8, so 1.55:1), repeated on a grid.
   - Ambient: now and then a short run of blocks is "written", and the same run is mirrored elsewhere a beat later
     (replication). Signal blue, then back to rest.
   - Pointer: blocks near the cursor drop offline (dim and shrink). Once the pointer moves on, each one recovers after
     a short, slightly random wait and flashes signal blue as it comes back. You can disrupt it; you can't break it.
   Rules kept here so nobody "improves" them away:
   - one block shape, one size, one pitch. Never rotated, never round, never a glow.
   - white at rest, signal blue only when something is happening. No other colours.
   - quieter behind the copy, fuller towards the edges: legibility from contrast, not effects.
   - draws only while on screen; a still under reduced motion or "Pause motion". */
(function () {
  'use strict';
  var RM = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var SIGNAL = [0, 158, 237], WHITE = [244, 244, 242];
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function easeOut(t) { return 1 - Math.pow(1 - t, 3); }
  // deterministic noise so the field looks the same on every visit
  function hash(i, j) { var h = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return h - Math.floor(h); }

  function Field(canvas) {
    var root = canvas.closest('[data-field-root]');
    var copy = root.querySelector('[data-field-copy]');
    var ctx = canvas.getContext('2d');
    var W = 0, H = 0, dpr = 1, px, py, bw, bh, cols, rows, ox, oy, R;
    var B = [], active = new Set(), pulses = [];
    var raf = 0, running = false, visible = false, paused = false, last = 0;
    var introAt = 0, nextPulse = 0, built = false;
    var ptr = { x: -1e4, y: -1e4, on: false };

    function build() {
      var r = root.getBoundingClientRect();
      var nw = Math.round(r.width), nh = Math.round(r.height);
      if (built && nw === W && nh === H) return;
      W = nw; H = nh; built = true;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
      canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      // one pitch per screen class; the block is always the logo's proportion
      if (W >= 1100) { px = 30; py = 26; bw = 11; } else if (W >= 700) { px = 26; py = 22; bw = 10; } else { px = 22; py = 19; bw = 9; }
      bh = Math.round(bw / 1.55 * 10) / 10;
      R = W >= 700 ? 120 : 80;
      cols = Math.floor((W - px) / px) + 1; rows = Math.floor((H - py) / py) + 1;
      ox = (W - (cols - 1) * px) / 2; oy = (H - (rows - 1) * py) / 2;

      var cr = copy.getBoundingClientRect();
      var ex = { x0: cr.left - r.left - px, x1: cr.right - r.left + px, y0: cr.top - r.top - py, y1: cr.bottom - r.top + py };
      var navGuard = 84;
      B = []; active.clear(); pulses = [];
      for (var j = 0; j < rows; j++) {
        for (var i = 0; i < cols; i++) {
          var x = ox + i * px, y = oy + j * py;
          var dx = Math.max(ex.x0 - x, 0, x - ex.x1), dy = Math.max(ex.y0 - y, 0, y - ex.y1);
          var away = clamp(Math.hypot(dx, dy) / (px * 7), 0, 1);
          var n = hash(i, j);
          var a = 0.035 + 0.12 * away;               // quiet behind the words, fuller at the edges
          if (n > 0.93) a *= 1.9;                   // a few "busy" blocks give it life
          a *= clamp(y / navGuard, 0.25, 1);       // nothing busy under the nav
          B.push({ x: x, y: y, i: i, j: j, a: a, down: 0, held: 0, wait: 380 + n * 520, heat: 0,
                   intro: (1 - x / W) * 900 + n * 260 });
        }
      }
      if (RM || paused) draw(performance.now(), true);
    }

    function idx(i, j) { return j * cols + i; }

    function disrupt(x, y, radius, now) {
      var i0 = Math.max(0, Math.floor((x - radius - ox) / px)), i1 = Math.min(cols - 1, Math.ceil((x + radius - ox) / px));
      var j0 = Math.max(0, Math.floor((y - radius - oy) / py)), j1 = Math.min(rows - 1, Math.ceil((y + radius - oy) / py));
      for (var j = j0; j <= j1; j++) for (var i = i0; i <= i1; i++) {
        var b = B[idx(i, j)];
        var d = Math.hypot(b.x - x, (b.y - y) * 1.15) / radius;
        if (d >= 1) continue;
        var v = easeOut(1 - d);
        if (v > b.down) b.down += (v - b.down) * 0.5;
        b.held = now;
        active.add(b);
      }
    }

    function spawnPulse(now) {
      // a run of 5 to 9 blocks, written left to right, then mirrored on another row a beat later
      var len = 5 + Math.floor(Math.random() * 5);
      var pick = function () {
        for (var k = 0; k < 24; k++) {
          var i = Math.floor(cols * (0.45 + Math.random() * 0.55)) - len, j = Math.floor(Math.random() * rows);
          if (i < 1) continue;
          var mid = B[idx(i + (len >> 1), j)];
          if (mid && mid.a > 0.1) return [i, j];
        }
        return null;
      };
      var a = pick(), b = pick();
      if (!a || !b || a[1] === b[1]) return;
      pulses.push({ i: a[0], j: a[1], len: len, t0: now, step: 46 });
      pulses.push({ i: b[0], j: b[1], len: len, t0: now + 260, step: 46 });
    }

    function draw(now, still) {
      ctx.clearRect(0, 0, W, H);
      var intro = still ? 1 : 0;
      var dt = Math.min(64, now - last || 16); last = now;

      if (!still) {
        // pointer
        if (ptr.on) disrupt(ptr.x, ptr.y, R, now);
        // pulses
        for (var p = pulses.length - 1; p >= 0; p--) {
          var pu = pulses[p], k = Math.floor((now - pu.t0) / pu.step);
          if (k < 0) continue;
          for (var s = 0; s <= Math.min(k, pu.len - 1); s++) {
            var bb = B[idx(pu.i + s, pu.j)];
            if (bb && !bb.lit) { bb.heat = Math.max(bb.heat, 0.9); bb.lit = pu; active.add(bb); }
          }
          if (k >= pu.len) { for (s = 0; s < pu.len; s++) { bb = B[idx(pu.i + s, pu.j)]; if (bb && bb.lit === pu) bb.lit = null; } pulses.splice(p, 1); }
        }
        if (now > nextPulse && now - introAt > 1800) { spawnPulse(now); nextPulse = now + 1500 + Math.random() * 1400; }
        // recovery and decay
        active.forEach(function (b) {
          if (b.down > 0 && now - b.held > b.wait) {
            b.down -= dt / 620;
            if (b.down <= 0) { b.down = 0; b.heat = 1; }      // back online: a blue flash
          }
          if (b.heat > 0 && !b.lit) b.heat = Math.max(0, b.heat - dt / 1200);
          if (b.down === 0 && b.heat === 0) active.delete(b);
        });
      }

      // rest layer (white)
      ctx.fillStyle = 'rgb(' + WHITE + ')';
      for (var n = 0; n < B.length; n++) {
        var b = B[n];
        var f = still ? 1 : clamp((now - introAt - b.intro) / 900, 0, 1);
        if (f <= 0) continue;
        var alpha = b.a * f * (1 - b.down * 0.94) * (1 - b.heat);
        if (alpha < 0.004) continue;
        var sc = 1 - 0.55 * b.down;
        ctx.globalAlpha = alpha;
        ctx.fillRect(b.x - bw * sc / 2, b.y - bh * sc / 2, bw * sc, bh * sc);
      }
      // signal layer (blue): only what's happening
      ctx.fillStyle = 'rgb(' + SIGNAL + ')';
      active.forEach(function (b) {
        if (b.heat <= 0) return;
        var sc = 1 - 0.55 * b.down;
        ctx.globalAlpha = Math.min(1, 0.15 + 0.85 * b.heat) * Math.max(b.a * 5, 0.55);
        ctx.fillRect(b.x - bw * sc / 2, b.y - bh * sc / 2, bw * sc, bh * sc);
      });
      ctx.globalAlpha = 1;
    }

    function loop(now) {
      if (!running) return;
      draw(now, false);
      raf = requestAnimationFrame(loop);
    }
    function start() {
      if (running || RM || paused || !visible) return;
      running = true; last = performance.now();
      if (!introAt) { introAt = last; nextPulse = last + 2200; }
      raf = requestAnimationFrame(loop);
    }
    function stop() { running = false; cancelAnimationFrame(raf); }

    // pointer: mouse moves; touch taps
    root.addEventListener('pointermove', function (e) {
      if (e.pointerType !== 'mouse') return;
      var r = canvas.getBoundingClientRect();
      ptr.x = e.clientX - r.left; ptr.y = e.clientY - r.top; ptr.on = true;
    }, { passive: true });
    root.addEventListener('pointerleave', function () { ptr.on = false; });
    root.addEventListener('pointerdown', function (e) {
      if (e.pointerType === 'mouse' || RM || paused) return;
      var r = canvas.getBoundingClientRect();
      disrupt(e.clientX - r.left, e.clientY - r.top, R * 1.3, performance.now());
    }, { passive: true });

    new IntersectionObserver(function (es) {
      visible = es[0].isIntersecting;
      visible ? start() : stop();
    }, { threshold: 0.02 }).observe(root);
    document.addEventListener('visibilitychange', function () { document.hidden ? stop() : start(); });
    document.addEventListener('dsc:motion', function (e) {
      paused = !!e.detail.paused;
      if (paused) { stop(); B.forEach(function (b) { b.down = 0; b.heat = 0; }); active.clear(); draw(performance.now(), true); }
      else start();
    });

    var busy = false, t;
    new ResizeObserver(function () {
      clearTimeout(t);
      t = setTimeout(function () { if (busy) return; busy = true; build(); busy = false; }, 120);
    }).observe(root);
    build();
    if (RM) draw(performance.now(), true);
  }

  /* ------------------------------------------------------------------
     Hero version (Luke, 2 Dec: "starts with a ripple of the blue rectangles over the hero film and then only comes
     in subtly as your mouse moves around the hero, classy, not overwhelming").
     - No resting grid over the film: blocks exist only when something happens.
     - The ripple: when the nav logo plugs in, the connection runs out from the logo's port across the film as one
       ring of signal-blue blocks, then clears. Once.
     - The trail: blocks near a moving cursor light faintly and fade behind it. Speed-sensitive, so a still cursor
       leaves nothing. Quieter over the words.
  ------------------------------------------------------------------ */
  function HeroField(canvas) {
    var root = canvas.closest('[data-hero]');
    var copy = root.querySelector('.hero__content');
    var ctx = canvas.getContext('2d');
    var W = 0, H = 0, dpr = 1, px, py, bw, bh, cols, rows, ox, oy;
    var B = [], active = new Set(), raf = 0, running = false, last = 0, visible = true, paused = false;
    var ripple = null, ex = null;
    var ptr = { x: -1e4, y: -1e4, px: -1e4, py: -1e4, on: false, t: 0 };
    var SIG = 'rgb(' + SIGNAL + ')';

    function build() {
      var r = root.getBoundingClientRect();
      W = Math.round(r.width); H = Math.round(r.height);
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
      canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (W >= 1100) { px = 30; py = 26; bw = 11; } else if (W >= 700) { px = 26; py = 22; bw = 10; } else { px = 22; py = 19; bw = 9; }
      bh = Math.round(bw / 1.55 * 10) / 10;
      cols = Math.floor((W - px) / px) + 1; rows = Math.floor((H - py) / py) + 1;
      ox = (W - (cols - 1) * px) / 2; oy = (H - (rows - 1) * py) / 2;
      var cr = copy.getBoundingClientRect();
      ex = { x0: cr.left - r.left - px, x1: cr.right - r.left + px, y0: cr.top - r.top - py, y1: cr.bottom - r.top + py };
      var foot = root.querySelector('.hero__foot'), fy = foot ? foot.getBoundingClientRect().top - r.top - py * 0.5 : H;   // the field stops at the instrument row's keyline
      B = []; active.clear();
      for (var j = 0; j < rows; j++) for (var i = 0; i < cols; i++) {
        var x = ox + i * px, y = oy + j * py;
        var dx = Math.max(ex.x0 - x, 0, x - ex.x1), dy = Math.max(ex.y0 - y, 0, y - ex.y1);
        var quiet = 0.35 + 0.65 * clamp(Math.hypot(dx, dy) / (px * 4), 0, 1);   // quieter over the words
        B.push({ x: x, y: y, q: y > fy ? 0 : quiet * (y < 84 ? 0.4 : 1), heat: 0 });
      }
    }

    function idxAt(i, j) { return j * cols + i; }

    function warm(x, y, radius, amount) {
      var i0 = Math.max(0, Math.floor((x - radius - ox) / px)), i1 = Math.min(cols - 1, Math.ceil((x + radius - ox) / px));
      var j0 = Math.max(0, Math.floor((y - radius - oy) / py)), j1 = Math.min(rows - 1, Math.ceil((y + radius - oy) / py));
      for (var j = j0; j <= j1; j++) for (var i = i0; i <= i1; i++) {
        var b = B[idxAt(i, j)], d = Math.hypot(b.x - x, b.y - y) / radius;
        if (d >= 1) continue;
        var v = amount * (1 - d) * (1 - d);
        if (v > b.heat) { b.heat = v; b.fast = false; active.add(b); }
      }
    }

    function frame(now) {
      if (!running) return;
      var dt = Math.min(64, now - last || 16); last = now;
      // ripple (Luke, 2 Dec: "a natural and classy ripple... not a flash"): a wave train, as when a stone drops in water.
      // A crest and two smaller rings behind it travel out from the logo's corner at an easing speed. Each block is not
      // switched on: it rises and falls with the wave as a ring passes over it, and swells a little at the crest. The
      // train grows out of the corner over its first moments, holds its height across the film and settles away at the end.
      var rip = 0, rr = 0;
      if (ripple) {
        var u = (now - ripple.t0) / ripple.dur;
        if (u >= 1) ripple = null;
        else {
          rr = ripple.reach * (1 - Math.pow(1 - u, 1.3));                          // ease-out: unhurried, settling
          var grow = clamp(u / 0.14, 0, 1); grow = grow * grow * (3 - 2 * grow);     // emerges, never pops
          var fall = clamp((u - 0.45) / 0.55, 0, 1); fall = fall * fall * (3 - 2 * fall);
          rip = ripple.peak * grow * (1 - fall);                                    // holds its height across the film, then settles away
        }
      }
      // cursor trail: only while moving, scaled by speed
      if (ptr.on) {
        var sp = Math.hypot(ptr.x - ptr.px, ptr.y - ptr.py);
        if (sp > 0.5) warm(ptr.x, ptr.y, W >= 700 ? 110 : 80, clamp(sp / 22, 0.12, 0.42));
        ptr.px = ptr.x; ptr.py = ptr.y;
      }
      ctx.clearRect(0, 0, W, H);
      ctx.fillStyle = SIG;
      active.forEach(function (b) {
        b.heat = Math.max(0, b.heat - dt / (b.fast ? 460 : 900));
        if (b.heat <= 0) active.delete(b);
      });
      if (rip > 0) {
        var lam = ripple.lam, sig = ripple.sig, lo = -3 * sig, hi = 2 * lam + 3 * sig;
        for (var n = 0; n < B.length; n++) {
          var b = B[n], d = Math.hypot(b.x - ripple.x, b.y - ripple.y), s = rr - d;   // s > 0: the crest has passed
          var w = 0;
          if (s > lo && s < hi) {
            for (var k = 0; k < 3; k++) { var z = (s - k * lam) / sig; w += RING[k] * Math.exp(-z * z); }
            w *= rip / Math.sqrt(1 + d / 1100);
          }
          dot(b, Math.max(w, b.heat) * b.q);
        }
      } else active.forEach(function (b) { dot(b, b.heat * b.q); });
      ctx.globalAlpha = 1;
      if (!ripple && !ptr.on && active.size === 0) { running = false; return; }   // rest: no frames when nothing happens
      raf = requestAnimationFrame(frame);
    }
    var RING = [1, 0.5, 0.22];   // crest, then two smaller trailing rings
    function dot(b, v) {
      if (v < 0.006) return;
      var k = 0.62 + 0.38 * Math.min(1, v / 0.36);   // the block swells toward the crest: a lift, not a light switching on
      var w = bw * k, h = bh * k;
      ctx.globalAlpha = v;
      ctx.fillRect(b.x - w / 2, b.y - h / 2, w, h);
    }
    function wake() { if (running || paused || RM || !visible) return; running = true; last = performance.now(); raf = requestAnimationFrame(frame); }

    root.addEventListener('pointermove', function (e) {
      if (e.pointerType !== 'mouse') return;
      var r = canvas.getBoundingClientRect();
      if (!ptr.on) { ptr.px = e.clientX - r.left; ptr.py = e.clientY - r.top; }
      ptr.x = e.clientX - r.left; ptr.y = e.clientY - r.top; ptr.on = true; wake();
    }, { passive: true });
    root.addEventListener('pointerleave', function () { ptr.on = false; });
    new IntersectionObserver(function (es) { visible = es[0].isIntersecting; if (!visible) { running = false; cancelAnimationFrame(raf); } }, { threshold: 0.02 }).observe(root);
    document.addEventListener('dsc:motion', function (e) { paused = !!e.detail.paused; if (paused) { running = false; active.clear(); ctx.clearRect(0, 0, W, H); } });
    // the ripple opens the page: main.js sends it ~0.45s after arrival, from the logo's port (while the headline rises)
    document.addEventListener('dsc:ripple', function (e) {
      if (RM || paused) return;
      var r = canvas.getBoundingClientRect();
      var at = e.detail && e.detail.at;
      var lam = px * 3.6, sig = px * 0.95;               // ring spacing and softness, in block pitches (scales with the grid)
      ripple = { x: at ? at.x - r.left : 40, y: at ? at.y - r.top : 40, t0: performance.now(), dur: 3000,
                 reach: Math.hypot(W, H) + 2 * lam + 3 * sig, lam: lam, sig: sig, peak: 0.75 };
      wake();
    });
    var t;
    new ResizeObserver(function () { clearTimeout(t); t = setTimeout(build, 120); }).observe(root);
    build();
  }

  function init() {
    document.querySelectorAll('[data-field]').forEach(function (c) { Field(c); });
    document.querySelectorAll('[data-hero-field]').forEach(function (c) { HeroField(c); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
