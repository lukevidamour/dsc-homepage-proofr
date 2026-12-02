/* DSC logo sting: "plugging in"  (v2, 2 Dec 2026, after Luke: "look like the indent of the D is plugging in")
   The story is in the artwork. The notch in the D's stem is a channel through the stem into the D's hollow (a port),
   and the small square sits exactly in line with it, flush against the stem (a plug). So the sting is a connection:
     1. Dormant. The logo is there but unpowered: the D dim, the wordmark barely lit, like an unlit display.
     2. Approach. The plug slides in from the left, a hair out of line, and slows as it nears the port.
     3. Align. It corrects onto the port's axis, then holds for a beat (you line a connector up before you push).
     4. Seat. A short, decisive push. On contact: a tiny compression (the click) and the D takes the knock.
     5. Connect. A pulse of signal blue runs through the port into the D, and the D powers up.
     6. Power flows left to right through the letters (each lights blue, then settles white), then CORPORATION.
     7. The plug cools from signal blue to white. The last frame is the real logo, untouched.
   Full-screen version only: the camera starts close on the port and pulls back to the lockup as the name powers on.
   Rules: no bounce, no wiggle, no flash. One click. Needs GSAP. Honours prefers-reduced-motion (shows the logo).
   Previous version (the piece pushed out of a whole D): _dev/versions/logo-sting-v1-push-out.js */
(function () {
  'use strict';
  var SIGNAL = '#009eed';
  // geometry from the live logo artwork (viewBox 0 0 265.106 58.351)
  var PORT = { x: 13.68, y: 16.31 };          // centre of the plug/port axis
  var SQ_W = 10.591;
  var LOGO = { cx: 132.55, cy: 29.18 };
  var DORMANT = { d: 0.26, type: 0.07 };

  function play(svg, opts) {
    opts = opts || {};
    var gsap = window.gsap;
    var all = svg.querySelector('.ls-all'), d = svg.querySelector('.ls-d'), sq = svg.querySelector('.ls-sq'),
        pulse = svg.querySelector('.ls-pulse'),
        letters = [].slice.call(svg.querySelectorAll('.ls-wm path')),
        corp = [].slice.call(svg.querySelectorAll('.ls-corp path'));
    var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!gsap || reduce || !all) { svg.classList.add('ls-done'); return null; }
    var full = !!opts.centered, k = opts.speed || 1;
    var ink = getComputedStyle(svg).color;    // the logo's own colour (GSAP can't tween 'currentColor')
    // each part powers up to its own colour: currentColor for the single-colour logo, or the artwork's own fill
    // (navy, blue, white) for the full-colour version in the footer
    var target = function (el) { var f = el.getAttribute('fill'); return (!f || f === 'currentColor') ? ink : f; };
    var parts = [all, d, sq].concat(letters, corp);

    gsap.killTweensOf(parts.concat(pulse ? [pulse] : []));
    svg.classList.remove('ls-done');
    svg.classList.add('ls-playing');
    var tl = gsap.timeline({ onComplete: function () {
      // hand back the untouched logo: no inline fills, opacities or transforms left behind
      gsap.set(parts, { clearProps: 'all' });
      if (pulse) gsap.set(pulse, { opacity: 0 });
      svg.classList.add('ls-done');
      opts.onComplete && opts.onComplete();
    } });

    // 1. dormant
    if (full) gsap.set(all, { svgOrigin: PORT.x + ' ' + PORT.y, scale: 2.7, x: LOGO.cx - PORT.x, y: LOGO.cy - PORT.y, opacity: 0 });
    else gsap.set(all, { opacity: 0 });
    gsap.set(d, { opacity: DORMANT.d, fill: target(d), x: 0 });
    gsap.set(letters.concat(corp), { opacity: DORMANT.type, fill: function (i, el) { return target(el); } });
    var from = opts.from != null ? opts.from : (full ? -38 : -30);   // how far out the plug starts (the footer mark uses less)
    gsap.set(sq, { attr: { x: 0, width: SQ_W }, x: from, y: 1.7, opacity: 0, fill: target(sq) });
    if (pulse) gsap.set(pulse, { attr: { x: 10.6, width: 2.4 }, opacity: 0 });

    var t = 0;
    tl.to(all, { opacity: 1, duration: 0.9 * k, ease: 'power2.out' }, t);
    t += (full ? 0.55 : 0.2) * k;
    // 2. approach: in from the left, slowing as it nears the port (stops a hair short)
    tl.to(sq, { opacity: 1, duration: 0.3 * k, ease: 'power1.out' }, t);
    tl.to(sq, { x: -4.2, duration: 1.05 * k, ease: 'expo.out' }, t);
    t += 0.95 * k;
    // 3. align onto the port's axis, then hold
    tl.to(sq, { y: 0, duration: 0.3 * k, ease: 'power2.inOut' }, t);
    t += 0.42 * k;
    // 4. seat: short and decisive, then the click
    tl.to(sq, { x: 0, duration: 0.15 * k, ease: 'power3.in' }, t);
    t += 0.15 * k;
    tl.to(sq, { keyframes: [                 // the back edge compresses, the front edge stays seated
      { attr: { x: 0.5, width: SQ_W - 0.5 }, duration: 0.06 * k, ease: 'power2.out' },
      { attr: { x: 0, width: SQ_W }, duration: 0.32 * k, ease: 'expo.out' }
    ] }, t);
    tl.to(d, { keyframes: [                  // the D takes the knock
      { x: 0.35, duration: 0.07 * k, ease: 'power2.out' },
      { x: 0, duration: 0.45 * k, ease: 'expo.out' }
    ] }, t);
    tl.to(sq, { fill: SIGNAL, duration: 0.08 * k, ease: 'none' }, t);
    // tell the page the moment it connects, and where the port is on screen (the hero's ripple starts there)
    if (opts.onConnect) tl.call(function () {
      var m = svg.getScreenCTM(), p = svg.createSVGPoint(); p.x = PORT.x; p.y = PORT.y;
      opts.onConnect(m ? p.matrixTransform(m) : null);
    }, null, t);
    // 5. connect: a pulse runs through the port into the D; the D powers up
    if (pulse) {
      tl.set(pulse, { opacity: 1 }, t + 0.04 * k);
      tl.to(pulse, { attr: { x: 18.2, width: 1.2 }, duration: 0.26 * k, ease: 'power2.in' }, t + 0.04 * k);
      tl.to(pulse, { opacity: 0, duration: 0.12 * k, ease: 'power1.out' }, t + 0.26 * k);
    }
    tl.to(d, { opacity: 1, fill: SIGNAL, duration: 0.22 * k, ease: 'power2.out' }, t + 0.24 * k);
    tl.to(d, { fill: target(d), duration: 0.7 * k, ease: 'power2.inOut' }, t + 0.5 * k);
    t += 0.42 * k;
    // full screen: the camera pulls back from the port to the lockup as the name powers on
    if (full) tl.to(all, { x: 0, y: 0, scale: 1, duration: 1.9 * k, ease: 'power3.inOut' }, t - 0.1 * k);
    // 6. power flows left to right through the letters, then CORPORATION
    var flow = t + (full ? 0.35 : 0) * k;
    tl.to(letters, { opacity: 1, duration: 0.3 * k, ease: 'power2.out', stagger: 0.055 * k }, flow);
    letters.forEach(function (l, i) {
      tl.to(l, { keyframes: [
        { fill: SIGNAL, duration: 0.12 * k, ease: 'none' },
        { fill: target(l), duration: 0.6 * k, ease: 'power2.inOut' }
      ] }, flow + i * 0.055 * k);
    });
    tl.to(corp, { opacity: 1, duration: 0.7 * k, ease: 'power2.out', stagger: 0.03 * k }, t + (full ? 1.15 : 0.6) * k);
    // 7. the plug cools: the last frame is the real logo
    tl.to(sq, { fill: target(sq), duration: 1.1 * k, ease: 'power2.inOut' }, t + (full ? 1.9 : 1.3) * k);
    return tl;
  }

  // where the port sits on screen (the hero's ripple leaves from here)
  function portAt(svg) { var m = svg.getScreenCTM(), p = svg.createSVGPoint(); p.x = PORT.x; p.y = PORT.y; return m ? p.matrixTransform(m) : null; }
  window.DSCSting = { play: play, portAt: portAt };
})();
