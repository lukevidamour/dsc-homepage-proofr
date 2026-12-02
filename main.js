/* Data Storage Corporation homepage prototype
   Potting Shed, Dec 2026. Plain JS + GSAP/ScrollTrigger + Lenis: no framework, ports to Wix Headless as-is. */
(() => {
  'use strict';

  const root = document.documentElement;
  const reduceMQ = window.matchMedia('(prefers-reduced-motion: reduce)');
  const fineMQ = window.matchMedia('(hover: hover) and (pointer: fine)');
  const deskMQ = window.matchMedia('(min-width: 1120px)');
  const portraitMQ = window.matchMedia('(max-aspect-ratio: 1/1)');
  const reduce = reduceMQ.matches;
  root.classList.add('js');
  if (reduce) root.classList.add('reduced');

  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const hasGSAP = () => typeof window.gsap !== 'undefined' && typeof window.ScrollTrigger !== 'undefined';

  /* ------------------------------------------------------------------
     QUOTE
     PROTOTYPE ONLY: the regular-session close on 1 Dec 2026 (4:00 PM ET), from
     Nasdaq's historical data: $2.00, +0.06 (+3.09%) on the 30 Nov close of $1.94.
     (Luke's call, 2 Dec. The $1.73 / −13.44% seen earlier was a 51-share
     pre-market print at 4:00 AM ET, not a real move.)
     BUILD: the same Kaleidoscope (kscope.io) feed as investors.dtst.com, so both
     sites always show the same number. Colour is deliberately neutral: a down
     day must never paint the hero red.
  ------------------------------------------------------------------ */
  const QUOTE = { price: 2.00, change: 0.06, pct: 3.09, meta: 'Sample quote, close 1 Dec 2026' };

  function renderQuote() {
    const el = $('[data-quote]');
    if (!el) return;
    const up = QUOTE.change >= 0;
    el.classList.toggle('is-down', !up);
    $('[data-quote-delta]', el).textContent = Math.abs(QUOTE.change).toFixed(2);
    $('[data-quote-pct]', el).textContent = `(${Math.abs(QUOTE.pct).toFixed(2)}%)`;
    $('[data-quote-meta]', el).textContent = QUOTE.meta;
    $('.quote__arrow', el).textContent = up ? '▲' : '▼';
    const priceEl = $('[data-quote-price]', el);
    const target = `$${QUOTE.price.toFixed(2)}`;
    el.setAttribute('aria-label', `DTST on Nasdaq, ${target}, ${up ? 'up' : 'down'} ${Math.abs(QUOTE.change).toFixed(2)}, ${QUOTE.meta}. Opens stock information.`);
    // Each character rises into place once, staggered. A wrong number is never on screen,
    // not even for a frame (an odometer would flash $0.00 first: not for an investor audience).
    priceEl.textContent = '';
    [...target].forEach((ch, i) => {
      const cell = document.createElement('span'); cell.className = 'odo';
      const inner = document.createElement('span'); inner.className = 'odo__in'; inner.textContent = ch;
      inner.style.setProperty('--i', i);
      cell.appendChild(inner); priceEl.appendChild(cell);
    });
  }

  /* ------------------------------------------------------------------
     LINE SPLITTING for masked title reveals. Lines are measured, not guessed,
     and re-measured on resize because the designed <br>s switch per breakpoint.
  ------------------------------------------------------------------ */
  const splitStore = new Map();
  function splitLines(el) {
    if (!splitStore.has(el)) splitStore.set(el, el.innerHTML);
    el.innerHTML = splitStore.get(el);
    // Flatten to words, honouring only the designed <br>s visible at this breakpoint.
    // Words never break inside (so "AI-driven" and "business-critical," stay whole).
    // Words inside a highlight (.hl) are collected with a flag, so they keep their colour after splitting.
    const words = [[]];
    const walk = (node, hl) => node.childNodes.forEach(n => {
      if (n.nodeName === 'BR') { if (getComputedStyle(n).display !== 'none') words.push([]); return; }
      if (n.nodeType === 1) { walk(n, hl || n.classList.contains('hl')); return; }
      if (n.nodeType !== 3) return;
      const parts = n.textContent.split(/(\s+)/);
      parts.forEach(p => {
        if (!p) return;
        const seg = words[words.length - 1];
        if (/^\s+$/.test(p)) { seg.push(null); return; }          // a space: the next word starts fresh
        const last = seg[seg.length - 1];
        if (last && last !== null) last.t += p;                    // glued to the previous word (e.g. "critical,")
        else seg.push({ t: p, hl: hl });
      });
    });
    walk(el, false);
    const segs = words.map(seg => seg.filter(Boolean)).filter(seg => seg.length);
    el.textContent = '';
    segs.forEach((ws, si) => {
      ws.forEach((w, wi) => {
        const sp = document.createElement('span'); sp.className = 'w'; sp.textContent = w.t; if (w.hl) sp.dataset.hl = '1'; el.appendChild(sp);
        if (wi < ws.length - 1) el.appendChild(document.createTextNode(' '));
      });
      if (si < segs.length - 1) el.appendChild(document.createElement('br'));
    });
    const lines = [];
    let top = null;
    $$('.w', el).forEach(w => {
      const t = Math.round(w.offsetTop);
      if (top === null || Math.abs(t - top) > 4) { lines.push([]); top = t; }
      lines[lines.length - 1].push({ t: w.textContent, hl: !!w.dataset.hl });
    });
    // the heading is named once for assistive tech; the visual lines are hidden from it
    el.setAttribute('aria-label', lines.map(l => l.map(w => w.t).join(' ')).join(' '));
    el.innerHTML = '';
    lines.forEach((ws, i) => {
      const line = document.createElement('span'); line.className = 'line'; line.setAttribute('aria-hidden', 'true');
      const inner = document.createElement('span'); inner.className = 'line__in'; inner.style.setProperty('--li', i);
      ws.forEach((w, k) => {
        if (k) inner.appendChild(document.createTextNode(' '));
        if (w.hl) { const e = document.createElement('span'); e.className = 'hl'; e.textContent = w.t; inner.appendChild(e); }
        else inner.appendChild(document.createTextNode(w.t));
      });
      line.appendChild(inner); el.appendChild(line);
    });
    el.classList.add('is-split');
  }
  const splitAll = () => $$('[data-split]').forEach(splitLines);

  /* ------------------------------------------------------------------
     MOTION SWITCH: one control pauses the film and the field (WCAG 2.2.2).
  ------------------------------------------------------------------ */
  const motion = { paused: false };
  function setPaused(p) {
    motion.paused = p;
    root.classList.toggle('motion-paused', p);
    document.dispatchEvent(new CustomEvent('dsc:motion', { detail: { paused: p } }));
    $$('[data-motion-toggle]').forEach(b => { b.setAttribute('aria-pressed', String(p)); const l = $('.mt__label', b); if (l) l.textContent = p ? 'Play motion' : 'Pause motion'; });
    try { localStorage.setItem('dsc-motion-paused', p ? '1' : '0'); } catch (e) { /* storage may be blocked */ }
  }

  /* ------------------------------------------------------------------
     REEL: one stitched file, hard cuts, the chapter changes on the cut.
     Loaded after first paint so the poster (the first frame) arrives first.
  ------------------------------------------------------------------ */
  function initReel() {
    const v = $('[data-reel]');
    if (!v) return;
    const cuts = v.dataset.cuts.split(',').map(Number);
    const names = v.dataset.chapters.split('|');
    const focal = v.dataset.focal.split('|');
    const clips = (v.dataset.clips || v.dataset.cuts).split(',').map(Number);
    let curClip = -1;
    const clipAt = t => { let k = 0; for (let i = 0; i < clips.length; i++) if (t >= clips[i] - 0.02) k = i; return k; };
    function setClip(k) {
      if (k === curClip) return;
      curClip = k;
      // portrait screens: hold each shot's subject (hand-set per clip)
      v.style.objectPosition = portraitMQ.matches ? `${focal[k] ?? 50}% 50%` : '';
    }
    const label = $('[data-chapter-label]');
    const bars = $('[data-chapter-bars]');
    const toggle = $('[data-reel-toggle]');
    cuts.forEach(() => { const b = document.createElement('i'); b.innerHTML = '<b></b>'; bars.appendChild(b); });
    const barEls = $$('i', bars);
    let cur = -1, inView = true, ready = false, userPaused = false;

    const chapterAt = t => { let k = 0; for (let i = 0; i < cuts.length; i++) if (t >= cuts[i] - 0.02) k = i; return k; };
    function setChapter(k) {
      if (k === cur) return;
      cur = k;
      label.textContent = names[k];
      barEls.forEach((b, i) => { b.classList.toggle('is-done', i < k); b.classList.toggle('is-now', i === k); });
    }
    function tick() {
      if (ready && !v.paused) {
        const t = v.currentTime, k = chapterAt(t);
        setChapter(k);
        setClip(clipAt(t));
        const end = cuts[k + 1] ?? v.duration;
        const prog = Math.min(1, Math.max(0, (t - cuts[k]) / (end - cuts[k])));
        barEls[k] && barEls[k].style.setProperty('--p', prog.toFixed(4));
      }
      requestAnimationFrame(tick);
    }
    const play = () => { if (!ready || motion.paused || userPaused || !inView || reduce) return; v.play().catch(() => {}); };
    const pause = () => v.pause();
    setChapter(0);

    function load() {
      if (reduce) return; // reduced motion: the poster is the hero
      if (root.classList.contains('gated')) return; // behind the proof's password screen: don't pull 8 MB of film yet
      // phones and small tablets get the 960px file (3.5 MB rather than 8.1 MB)
      v.src = window.matchMedia('(max-width: 899px)').matches && v.dataset.srcSmall ? v.dataset.srcSmall : v.dataset.src;
      v.addEventListener('loadeddata', () => { ready = true; root.classList.add('reel-ready'); play(); }, { once: true });
      v.load();
      requestAnimationFrame(tick);
    }
    window.addEventListener('load', () => setTimeout(load, 200), { once: true });

    toggle.addEventListener('click', () => {
      userPaused = !userPaused;
      toggle.classList.toggle('is-paused', userPaused);
      toggle.setAttribute('aria-label', userPaused ? 'Play the film' : 'Pause the film');
      userPaused ? pause() : play();
    });
    if (reduce) { toggle.hidden = true; }
    new IntersectionObserver(([e]) => { inView = e.isIntersecting; inView ? play() : pause(); }, { threshold: 0.05 }).observe(v);
    document.addEventListener('dsc:motion', e => { e.detail.paused ? pause() : play(); });
    setClip(0);
    portraitMQ.addEventListener('change', () => { const k = curClip; curClip = -1; setClip(Math.max(0, k)); });
  }

  /* ------------------------------------------------------------------
     MENU (below 1120px)
  ------------------------------------------------------------------ */
  let lenis = null;
  function initMenu() {
    const btn = $('[data-menu-toggle]');
    const menu = $('[data-menu]');
    if (!btn || !menu) return;
    const label = $('.nav__toggle-label', btn);
    const close = () => {
      btn.setAttribute('aria-expanded', 'false'); label.textContent = 'Menu';
      root.classList.remove('menu-open');
      setTimeout(() => { if (!root.classList.contains('menu-open')) menu.hidden = true; }, 800);
      lenis && lenis.start();
    };
    const open = () => {
      menu.hidden = false;
      requestAnimationFrame(() => requestAnimationFrame(() => root.classList.add('menu-open')));
      btn.setAttribute('aria-expanded', 'true'); label.textContent = 'Close';
      lenis && lenis.stop();
      setTimeout(() => { const a = $('a', menu); a && a.focus({ preventScroll: true }); }, 400);
    };
    btn.addEventListener('click', () => (btn.getAttribute('aria-expanded') === 'true' ? close() : open()));
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && root.classList.contains('menu-open')) { close(); btn.focus(); } });
    $$('a', menu).forEach(a => a.addEventListener('click', close));
    deskMQ.addEventListener('change', e => { if (e.matches) close(); });
  }

  /* ------------------------------------------------------------------
     SMOOTH SCROLL (Lenis): inertial; off for reduced motion
  ------------------------------------------------------------------ */
  function initScroll() {
    if (reduce || typeof window.Lenis === 'undefined') return;
    lenis = new window.Lenis({ lerp: 0.09, wheelMultiplier: 0.95, smoothWheel: true });
    if (hasGSAP()) {
      lenis.on('scroll', ScrollTrigger.update);
      gsap.ticker.add(t => lenis.raf(t * 1000));
      gsap.ticker.lagSmoothing(0);
    } else {
      const raf = t => { lenis.raf(t); requestAnimationFrame(raf); };
      requestAnimationFrame(raf);
    }
    $$('a[href^="#"]').forEach(a => a.addEventListener('click', e => {
      const id = a.getAttribute('href');
      const t = id.length > 1 && $(id);
      if (!t) return;
      e.preventDefault();
      // land with air above the title (the nav tucks away on the way down)
      const air = id === '#top' ? 0 : -Math.round(Math.min(120, innerHeight * 0.12));
      lenis.scrollTo(t, { offset: air, duration: 1.8, easing: x => 1 - Math.pow(1 - x, 4) });
    }));
  }

  /* ------------------------------------------------------------------
     NAV: see-through over the film, solid ink after it; tucks away going
     down, returns going up.
  ------------------------------------------------------------------ */
  function initNav() {
    const nav = $('[data-nav]');
    const hero = $('[data-hero]');
    if (!nav || !hero) return;
    let lastY = -1;
    const update = y => {
      nav.classList.toggle('past-hero', y > hero.offsetHeight - nav.offsetHeight);
      if (lastY >= 0) {
        if (y > lastY + 3 && y > hero.offsetHeight * 0.7 && !root.classList.contains('menu-open')) nav.classList.add('is-hidden');
        if (y < lastY - 3 || y < 80) nav.classList.remove('is-hidden');
      }
      lastY = y;
    };
    // ScrollTrigger hears every kind of scroll (wheel via Lenis, hash links, restored positions)
    if (hasGSAP()) {
      ScrollTrigger.create({ start: 0, end: 'max', onUpdate: s => update(s.scroll()), onRefresh: s => update(s.scroll()) });
    } else addEventListener('scroll', () => update(scrollY), { passive: true });
    nav.addEventListener('focusin', () => nav.classList.remove('is-hidden'));
    update(window.scrollY);
  }

  /* ------------------------------------------------------------------
     ARRIVALS: each kind of thing arrives its own way, once, never replayed.
       titles: lines rise out of masks      [data-split]
       images: unveiled upwards             [data-unveil]
       keylines: drawn left to right        [data-rule]
       body copy: a quiet fade, no travel   [data-fade]
  ------------------------------------------------------------------ */
  function initArrivals() {
    const io = new IntersectionObserver(entries => {
      entries.forEach(e => { if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); } });
    }, { rootMargin: '0px 0px -10% 0px', threshold: 0.01 });
    $$('[data-split], [data-unveil], [data-rule], [data-fade]').forEach(el => { if (!el.closest('.hero')) io.observe(el); });
    $$('.needs, .proof, .people').forEach(list => $$('[data-rule], [data-unveil]', list).forEach((el, k) => el.style.setProperty('--d', `${k * 110}ms`)));
    $$('.vision__body').forEach(b => $$('[data-fade]', b).forEach((el, k) => el.style.setProperty('--d', `${k * 70}ms`)));
  }

  /* The statement: its words come up to full strength as you read down. */
  function initWords() {
    const el = $('[data-words]');
    if (!el) return;
    const text = el.textContent.trim();
    const hlEl = $('.hl', el), hlText = hlEl ? hlEl.textContent.trim() : '';
    const hlStart = hlText ? text.indexOf(hlText) : -1;
    // plain inline spans: a screen reader still reads the sentence as one. Words inside the highlight keep it.
    let pos = 0;
    el.innerHTML = text.split(/\s+/).map(w => {
      const at = text.indexOf(w, pos); pos = at + w.length;
      const inHl = hlStart >= 0 && at >= hlStart && at < hlStart + hlText.length;
      return `<span class="sw${inHl ? ' hl' : ''}">${w}</span>`;
    }).join(' ');
    if (reduce || !hasGSAP()) { el.classList.add('is-static'); return; }
    gsap.fromTo($$('.sw', el), { opacity: 0.14 }, {
      opacity: 1, ease: 'none', stagger: 0.12,
      scrollTrigger: { trigger: el, start: 'top 85%', end: 'bottom 50%', scrub: 0.8 }
    });
  }

  /* Lights down into Our focus, lights up again into Why DSC. */
  function initLighting() {
    if (reduce || !hasGSAP()) return;
    const focus = $('.focus'), why = $('.why');
    const ink = '#131620', paper = '#f4f4f2';
    // Quick and eased (round 3): the change is done while the new section fills only the bottom fifth of the screen,
    // so nothing ever sits on a muddy mid-grey (it used to take 40% of a screen).
    if (focus) gsap.fromTo(focus, { backgroundColor: paper }, { backgroundColor: ink, ease: 'power1.inOut', scrollTrigger: { trigger: focus, start: 'top 100%', end: 'top 80%', scrub: true } });
    if (why) gsap.fromTo(why, { backgroundColor: ink }, { backgroundColor: paper, ease: 'power1.inOut', scrollTrigger: { trigger: why, start: 'top 100%', end: 'top 80%', scrub: true } });
  }

  /* ------------------------------------------------------------------
     FOCUS: one pinned stage on desktop, picture and words together. The
     track beneath drives which area shows; the index fills as you read
     each area and jumps to one on click. On tablet and phone the areas sit
     in the flow with their own pictures, so this only keeps state.
  ------------------------------------------------------------------ */
  function initFocus() {
    const stage = $('[data-focus]');
    if (!stage) return;
    const imgs = $$('[data-focus-img]', stage), items = $$('[data-focus-item]', stage), go = $$('[data-focus-go]', stage);
    const pin = $('.focus__pin', stage), track = $('.focus__track', stage), fills = $$('.focus__index b', stage);
    const N = items.length, desktop = matchMedia('(min-width: 900px) and (min-height: 700px)');   // the same condition as the CSS stage
    let current = -1, ticking = false;
    const set = n => {
      if (n === current) return;
      const prev = current; current = n;
      imgs.forEach((im, k) => {
        im.classList.toggle('is-active', k === n);
        im.classList.toggle('is-prev', k === prev);
        im.style.zIndex = k === n ? 3 : k === prev ? 2 : 1;
      });
      items.forEach((it, k) => it.classList.toggle('is-current', k === n));
      go.forEach((b, k) => { b.classList.toggle('is-active', k === n); b.setAttribute('aria-pressed', k === n ? 'true' : 'false'); });
    };
    set(0);
    const pinTop = () => parseFloat(getComputedStyle(pin).top) || 0;
    // 0 when the stage pins, 1 when it lets go: the pinned scroll is exactly the track's height
    const progress = () => Math.min(1, Math.max(0, (pinTop() - stage.getBoundingClientRect().top) / track.offsetHeight));
    const update = () => {
      ticking = false;
      if (!desktop.matches || !track.offsetHeight) return;
      const p = progress();
      set(Math.min(N - 1, Math.floor(p * N)));
      fills.forEach((b, k) => b.style.setProperty('--p', Math.min(1, Math.max(0, p * N - k)).toFixed(3)));
    };
    addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, { passive: true });
    addEventListener('resize', update);
    update();
    // jump to an area: land a third of the way into its stretch of the track
    const jump = k => {
      const y = scrollY + stage.getBoundingClientRect().top - pinTop() + (k + 0.34) / N * track.offsetHeight;
      if (lenis) lenis.scrollTo(y, { duration: 1.4, easing: x => 1 - Math.pow(1 - x, 4) }); else scrollTo({ top: y, behavior: reduce ? 'auto' : 'smooth' });
    };
    go.forEach((b, k) => b.addEventListener('click', () => jump(k)));
    // a keyboard user tabbing into an area that isn't showing (the Nexxis link) is taken to it
    items.forEach((it, k) => it.addEventListener('focusin', () => { if (desktop.matches && current !== k) jump(k); }));
  }

  /* Subtle parallax on the large still. */
  function initParallax() {
    if (reduce || !hasGSAP()) return;
    $$('[data-parallax]').forEach(el => {
      gsap.fromTo(el, { yPercent: -5 }, { yPercent: 5, ease: 'none', scrollTrigger: { trigger: el.parentElement, start: 'top bottom', end: 'bottom top', scrub: true } });
    });
  }

  /* ------------------------------------------------------------------
     CURSOR: the square from the DSC logo in signal blue. Inverts and opens
     over anything clickable. Fine pointers only; never on touch.
  ------------------------------------------------------------------ */
  function initCursor() {
    const c = $('[data-cursor]');
    if (!c || !fineMQ.matches || reduce) { c && c.remove(); return; }
    root.classList.add('has-cursor');
    let x = innerWidth / 2, y = innerHeight / 2, cx = x, cy = y, shown = false;
    addEventListener('pointermove', e => {
      if (e.pointerType !== 'mouse') return;
      x = e.clientX; y = e.clientY;
      if (!shown) { cx = x; cy = y; shown = true; c.classList.add('is-on'); }
    }, { passive: true });
    document.documentElement.addEventListener('pointerleave', () => { c.classList.remove('is-on'); shown = false; });
    // Luke, 2 Dec: the neutral invert is for buttons and links only. Never over pictures (photos, film, the linked
    // portraits, the logo) and not over running text: there the pointer stays the small signal square.
    const hot = 'a, button, [role="button"], label, summary, input, select, textarea';
    const pictorial = 'img, picture, video, canvas, figure, svg';
    document.addEventListener('pointerover', e => {
      const h = !e.target.closest(pictorial) && e.target.closest(hot);
      c.classList.toggle('is-hot', !!h);
      c.classList.toggle('on-signal', !!h && h.matches('.btn--solid'));   // solid buttons are signal blue while hovered
      c.classList.toggle('is-field', !h && !!e.target.closest('[data-field-root]'));
    });
    const tick = () => {
      // the native pointer is hidden, so this square IS the pointer: ease only enough to feel physical (~6ms)
      cx += (x - cx) * 0.75; cy += (y - cy) * 0.75;
      c.style.translate = `${cx.toFixed(1)}px ${cy.toFixed(1)}px`;   // translate, not transform: the CSS scale stays independent
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  /* Button labels roll on hover: the label is duplicated once, the copy hidden from screen readers. */
  function initButtons() {
    $$('.btn').forEach(b => {
      const t = b.textContent.trim();
      b.innerHTML = `<span class="btn__t"><span>${t}</span><span aria-hidden="true">${t}</span></span>`;
    });
  }

  /* ------------------------------------------------------------------
     BOOT
  ------------------------------------------------------------------ */
  function boot() {
    if (hasGSAP()) gsap.registerPlugin(ScrollTrigger);
    initButtons();
    renderQuote();
    splitAll();
    initReel();
    initMenu();
    initScroll();
    initNav();
    initArrivals();
    initWords();
    initLighting();
    initFocus();
    initParallax();
    initCursor();
    $$('[data-motion-toggle]').forEach(b => b.addEventListener('click', () => setPaused(!motion.paused)));
    try { if (localStorage.getItem('dsc-motion-paused') === '1') setPaused(true); } catch (e) { /* ignore */ }

    // Fonts change line breaks: re-split once they're in, then bring the hero up.
    const ready = () => {
      splitAll();
      requestAnimationFrame(() => root.classList.add('is-loaded'));
      hasGSAP() && ScrollTrigger.refresh();
      // the logo sting plays once in the nav as the page arrives (never blocks: the hero is already up)
      const logo = $('.nav__logo'), svg = logo && $('svg.ls', logo);
      if (svg && window.DSCSting && !reduce) {
        setTimeout(() => { logo.classList.add('is-ready'); window.DSCSting.play(svg, { speed: 0.9 }); }, 450); // the plug arrives as the nav finishes fading up
        // The hero's ripple opens the page on its own beat (Luke, 2 Dec: "part of the opening"): it leaves the logo's
        // corner ~0.45s in, while the headline rises, rather than waiting ~1.5s for the logo to finish plugging in.
        setTimeout(() => document.dispatchEvent(new CustomEvent('dsc:ripple', { detail: { at: window.DSCSting.portAt(svg) } })), 450);
      } else if (logo) logo.classList.add('is-ready');
      // the footer logo (full colour) plugs in once, when it scrolls into view
      const foot = $$('.footer__logo').find(el => el.offsetParent !== null), fsvg = foot && $('svg.ls', foot);   // the visible footer route's logo
      if (fsvg && window.DSCSting && !reduce) {
        foot.classList.add('is-waiting');
        const io = new IntersectionObserver(([e]) => {
          if (!e.isIntersecting) return;
          io.disconnect();
          foot.classList.remove('is-waiting');
          window.DSCSting.play(fsvg, { speed: 1, from: -16, onComplete: () => foot.classList.add('is-ready') });
        }, { threshold: 0.9 });
        io.observe(foot);
      } else if (foot) foot.classList.add('is-ready');
    };
    (document.fonts && document.fonts.ready ? Promise.race([document.fonts.ready, new Promise(r => setTimeout(r, 1500))]) : Promise.resolve()).then(ready);
    let rw = innerWidth, t;
    addEventListener('resize', () => {
      clearTimeout(t);
      t = setTimeout(() => {
        if (Math.abs(innerWidth - rw) < 2) return;
        rw = innerWidth;
        const wasIn = new Set($$('[data-split].is-in'));
        splitAll();
        wasIn.forEach(el => el.classList.add('is-in'));
        hasGSAP() && ScrollTrigger.refresh();
      }, 180);
    });
    reduceMQ.addEventListener('change', () => location.reload());
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
