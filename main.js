/* ============================================================================
   Chasing Flow — "Laminar"
   Flow is what remains when the noise settles.

   One number runs the page: T, the noise. It starts at 1, movement stirs it
   (a flick of the page, the stone, a tap in the stream, leaving and coming
   back), stillness lets it drain to 0.
     · Figures — bundles of streamlines (hero: with a stone; footer: at rest).
     · Rules   — every hairline is a single streamline. It arrives disturbed,
                 settles into a crisp device-pixel line, and slips around the
                 pointer. Section rules carry one slow tracer.
   Vanilla JS, no dependencies. One requestAnimationFrame loop: full rate while
   something is disturbed, ~30 fps while only the calm stream drifts, stopped
   when nothing on screen moves or the tab is hidden.
   ============================================================================ */

(function () {
  'use strict';

  var root = document.documentElement;
  var mm = window.matchMedia ? function (q) { return window.matchMedia(q); } : null;
  var rmq = mm ? mm('(prefers-reduced-motion: reduce)') : null;
  var reduced = !!(rmq && rmq.matches);
  var hasIO = 'IntersectionObserver' in window;

  function each(sel, fn, ctx) { Array.prototype.forEach.call((ctx || document).querySelectorAll(sel), fn); }
  function onMQ(q, fn) {
    if (!q) return;
    if (q.addEventListener) q.addEventListener('change', fn);
    else if (q.addListener) q.addListener(fn);
  }
  function offMQ(q, fn) {
    if (q.removeEventListener) q.removeEventListener('change', fn);
    else if (q.removeListener) q.removeListener(fn);
  }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

  // --- contact form: AJAX submit to Web3Forms -----------------------------------
  // Posts in-page so the visitor never leaves. The <form> action/method stay as a
  // no-JS fallback. The inbox address lives in a Web3Forms access key, never in
  // the page source.
  var cform = document.getElementById('contactForm');
  if (cform) {
    var cstatus = cform.querySelector('.contact-status');
    var csend = cform.querySelector('.contact-send');
    var setStatus = function (msg, state) {
      if (!cstatus) return;
      cstatus.textContent = msg || '';
      if (state) cstatus.setAttribute('data-state', state);
      else cstatus.removeAttribute('data-state');
    };
    cform.addEventListener('submit', function (e) {
      e.preventDefault();
      var hp = cform.elements.botcheck;
      if (hp && hp.checked) return; // honeypot tripped — drop it, say nothing
      // a message of nothing but spaces is no message: let the browser say so
      var msg = cform.elements.message;
      if (msg && !msg.value.trim()) { msg.value = ''; if (cform.reportValidity) cform.reportValidity(); else msg.focus(); return; }
      var data = {};
      new FormData(cform).forEach(function (v, k) { data[k] = v; });
      // a disabled button drops keyboard focus to <body>: remember it, and hand it back
      var hadFocus = csend && document.activeElement === csend;
      if (csend) csend.disabled = true;
      setStatus('Sending…');
      // a request that hangs is given up after 20 s, so the visitor can try again
      var ac = window.AbortController ? new AbortController() : null;
      var timer = ac ? setTimeout(function () { ac.abort(); }, 20000) : 0;
      var release = function () {
        clearTimeout(timer);
        if (!csend) return;
        csend.disabled = false;
        if (hadFocus && (!document.activeElement || document.activeElement === document.body)) csend.focus({ preventScroll: true });
      };
      fetch('https://api.web3forms.com/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
        body: JSON.stringify(data),
        signal: ac ? ac.signal : undefined
      })
        .then(function (r) { return r.json().catch(function () { return {}; }); })
        .then(function (res) {
          release();
          if (res && res.success) {
            cform.reset();
            setStatus('Thanks, your message was sent. We’ll reply by email.', 'ok');
          } else {
            setStatus((res && res.message) || 'Something went wrong. Please try again in a moment.', 'error');
          }
        })
        .catch(function () {
          release();
          setStatus('Could not send. Please check your connection and try again.', 'error');
        });
    });
  }

  // --- reveals ----------------------------------------------------------------------
  // Words rise out of a mask, one after the other. The full sentence stays in the
  // accessibility tree once; the split copy is presentation only.
  var late = !/\bjs\b/.test(root.className);   // the failsafe in <head> has already shown the page: do not hide it again
  var animate = !reduced && hasIO && !late;

  function split(el) {
    var text = el.textContent.replace(/\s+/g, ' ').trim();
    var sr = document.createElement('span');
    sr.className = 'sr';
    sr.textContent = text;
    var vis = document.createElement('span');
    vis.setAttribute('aria-hidden', 'true');
    text.split(' ').forEach(function (word, i, all) {
      var w = document.createElement('span');
      w.className = 'w';
      var wi = document.createElement('span');
      wi.className = 'wi';
      wi.style.setProperty('--i', i);
      wi.textContent = word;
      w.appendChild(wi);
      vis.appendChild(w);
      if (i < all.length - 1) vis.appendChild(document.createTextNode(' '));
    });
    el.textContent = '';
    el.appendChild(sr);
    el.appendChild(vis);
  }

  if (animate) {
    each('[data-split]', split);
    var revealIO = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        en.target.classList.add('in');
        // a strip in view fetches all of its frames, instead of one per swipe
        each('img[loading="lazy"]', function (im) { im.loading = 'eager'; }, en.target);
        revealIO.unobserve(en.target);
      });
    }, { threshold: 0.01, rootMargin: '0px 0px -5% 0px' });
    var started = false;
    var startReveals = function () {
      if (started) return;
      started = true;
      each('[data-split], [data-reveal], .strip', function (el) {
        // the first screen does not wait to be scrolled to
        if (el.closest('.hero')) el.classList.add('in');
        else revealIO.observe(el);
      });
    };
    // hold the first reveal until the typeface is in, but never for long
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(startReveals);
    setTimeout(startReveals, 900);
  } else {
    each('[data-split], [data-reveal], .strip', function (el) { el.classList.add('in'); });
  }
  root.classList.add('js');
  root.classList.add('ready');

  // --- header: a hairline once the page has moved; the noise once the hero has gone --
  var headEl = document.querySelector('.head');
  var heroRead = document.querySelector('.hero .readout') || document.querySelector('.hero');
  var pastY = 1e9, flagScrolled = false, flagPast = false;
  function measureHead() {
    if (!heroRead) return;
    var r = heroRead.getBoundingClientRect();
    var hh = headEl ? headEl.offsetHeight : 0;
    pastY = r.height ? r.bottom + window.pageYOffset - hh : 1e9;
  }
  function headFlags() {
    var y = window.pageYOffset, a = y > 2, b = y > pastY;
    if (a !== flagScrolled) { flagScrolled = a; root.classList.toggle('scrolled', a); }
    if (b !== flagPast) { flagPast = b; root.classList.toggle('past-hero', b); }
  }
  measureHead();
  headFlags();
  window.addEventListener('scroll', headFlags, { passive: true });

  // --- screenshot strips: one caption line that follows the tile in view --------------
  function makeRoll(parent, cls) {
    var r = document.createElement('span'), a = document.createElement('span'), b = document.createElement('span');
    r.className = 'roll' + (cls ? ' ' + cls : '');
    a.className = 'roll-a';
    b.className = 'roll-b';
    r.appendChild(a); r.appendChild(b);
    parent.appendChild(r);
    return { a: a, b: b, text: null };
  }
  var ROLL = { duration: 560, easing: 'cubic-bezier(.16,1,.3,1)' };
  function roll(r, text, dir) {
    if (r.text === text) return;
    var prev = r.text;
    r.text = text;
    r.a.textContent = text;
    if (prev === null || reduced || !r.a.animate) return;
    r.b.textContent = prev;
    var from = dir > 0 ? '105%' : '-105%', to = dir > 0 ? '-105%' : '105%';
    r.a.animate([{ transform: 'translateY(' + from + ')' }, { transform: 'translateY(0)' }], ROLL);
    r.b.animate([{ transform: 'translateY(0)', visibility: 'visible' }, { transform: 'translateY(' + to + ')', visibility: 'visible' }], ROLL);
  }
  var strips = [];
  each('.app', function (app) {
    var strip = app.querySelector('.strip'), cap = app.querySelector('[data-cap]');
    if (!strip || !cap) return;
    var tiles = strip.querySelectorAll('.tile'), n = tiles.length;
    if (!n) return;
    var pad = function (v) { return (v < 10 ? '0' : '') + v; };
    var no = document.createElement('span');
    no.className = 'shot-cap-no';
    var rNo = makeRoll(no);
    no.appendChild(document.createTextNode(' / ' + pad(n)));
    cap.appendChild(no);
    var rTitle = makeRoll(cap, 'shot-cap-t');
    var idx = -1, hovering = false;
    var show = function (i) {
      if (i === idx) return;
      var dir = i > idx ? 1 : -1;
      idx = i;
      roll(rNo, pad(i + 1), dir);
      roll(rTitle, tiles[i].getAttribute('data-title') || '', dir);
    };
    var fromScroll = function () {
      var max = strip.scrollWidth - strip.clientWidth;
      if (max <= 1 || n < 2) return 0;
      var sl = strip.scrollLeft;
      if (sl >= max - 2) return n - 1;
      var stepW = tiles[1].offsetLeft - tiles[0].offsetLeft;
      return clamp(Math.round(sl / (stepW || 1)), 0, n - 1);
    };
    show(0);
    strip.addEventListener('scroll', function () { if (!hovering) show(fromScroll()); }, { passive: true });
    Array.prototype.forEach.call(tiles, function (t, i) {
      t.addEventListener('pointerenter', function (e) { if (e.pointerType !== 'touch') { hovering = true; show(i); } });
    });
    strip.addEventListener('pointerleave', function () { hovering = false; show(fromScroll()); });
    // keyboard: the strip takes focus only while it actually scrolls
    strips.push(function () {
      if (strip.scrollWidth > strip.clientWidth + 1) strip.setAttribute('tabindex', '0');
      else strip.removeAttribute('tabindex');
      if (!hovering) show(fromScroll());
    });
  });
  function fitStrips() { for (var i = 0; i < strips.length; i++) strips[i](); }
  fitStrips();

  // --- the stream -------------------------------------------------------------------
  var probe = document.createElement('canvas');
  if (!probe.getContext || !probe.getContext('2d')) {
    // the page is complete without it: plain rules, no readouts
    root.classList.add('static');
    window.addEventListener('resize', function () { measureHead(); headFlags(); fitStrips(); });
    return;
  }

  var DPR = 1;
  var BUDGET = 9e6;            // backing-store pixels, all canvases together
  var PAD = 22;                // how far a figure's canvas reaches past its band
  var RULE_H = 32, RULE_MID = 16;
  var H = 1 / 120;             // fixed physics step

  var INK = '16,17,16', inkCache = {};
  function readInk() {
    var v = getComputedStyle(root).getPropertyValue('--ink-rgb');
    if (v && v.trim()) INK = v.replace(/\s+/g, '');
    inkCache = {};
  }
  // colour strings are cached per alpha step, so the draw loop allocates nothing
  function ink(a) {
    var k = Math.round(clamp(a, 0, 1) * 100);
    return inkCache[k] || (inkCache[k] = 'rgba(' + INK + ',' + (k / 100) + ')');
  }
  function easeOut(t) { t = clamp(t, 0, 1); var u = 1 - t; return 1 - u * u * u * u; }

  // seeded random, so the drawing is the same drawing on every visit
  var seed = 20261;
  function rnd() {
    seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
    var t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  // 2D simplex noise, −1…1
  var P = new Uint8Array(512);
  (function () {
    var p = new Uint8Array(256), i, j, t;
    for (i = 0; i < 256; i++) p[i] = i;
    for (i = 255; i > 0; i--) { j = (rnd() * (i + 1)) | 0; t = p[i]; p[i] = p[j]; p[j] = t; }
    for (i = 0; i < 512; i++) P[i] = p[i & 255];
  })();
  var GX = [1, -1, 1, -1, 1, -1, 0, 0], GY = [1, 1, -1, -1, 0, 0, 1, -1];
  var F2 = 0.5 * (Math.sqrt(3) - 1), G2 = (3 - Math.sqrt(3)) / 6;
  function noise(x, y) {
    var s = (x + y) * F2, i = Math.floor(x + s), j = Math.floor(y + s);
    var t = (i + j) * G2, x0 = x - i + t, y0 = y - j + t;
    var i1 = x0 > y0 ? 1 : 0, j1 = 1 - i1;
    var x1 = x0 - i1 + G2, y1 = y0 - j1 + G2, x2 = x0 - 1 + 2 * G2, y2 = y0 - 1 + 2 * G2;
    var ii = i & 255, jj = j & 255, n = 0, a, g;
    a = 0.5 - x0 * x0 - y0 * y0;
    if (a > 0) { g = P[ii + P[jj]] & 7; a *= a; n += a * a * (GX[g] * x0 + GY[g] * y0); }
    a = 0.5 - x1 * x1 - y1 * y1;
    if (a > 0) { g = P[ii + i1 + P[jj + j1]] & 7; a *= a; n += a * a * (GX[g] * x1 + GY[g] * y1); }
    a = 0.5 - x2 * x2 - y2 * y2;
    if (a > 0) { g = P[ii + 1 + P[jj + 1]] & 7; a *= a; n += a * a * (GX[g] * x2 + GY[g] * y2); }
    return 70 * n;
  }

  // shared state
  var T = reduced ? 0 : 1;          // the noise
  var surge = 0;                    // a level T is being lifted to (tap, coming back to the tab)
  var hold = 1.1;                   // the first moment stays loud, so the settling is seen from the top
  var clock = 0;
  var ptr = { x: -1e4, y: -1e4, on: false, touch: false };
  var figures = [], rules = [], streams = [];

  // ── Figure: a bundle of streamlines ───────────────────────────────────────────────
  function Figure(canvas, kind) {
    this.c = canvas;
    this.ctx = canvas.getContext('2d');
    this.hero = kind === 'hero';
    this.host = canvas.parentNode;
    this.band = this.host.querySelector('[data-band]');
    this.visible = !hasIO;
    this.w = 0; this.bh = 0; this.top = -1; this.dpr = 0; this.n = 0; this.m = 0; this.h = 0;
    this.lw = 0; this.lbh = 0; this.ltop = 0;
    this.docTop = 0; this.docLeft = 0;
    this.age = 0; this.hot = 0;
    this.p1 = rnd() * 50; this.p2 = rnd() * 50; this.p3 = rnd() * 50; this.pw = 0;
    this.stone = { x: 0, y: 0, vx: 0, vy: 0, tx: 0, ty: 0, hx: 0, hy: 0, r: 0, held: false, set: false };
    this.stir = 0;
    this.drops = [{ x: 0, y: 0, t: -1 }, { x: 0, y: 0, t: -1 }, { x: 0, y: 0, t: -1 }];
  }

  Figure.prototype.layout = function (sx, sy) {
    var hr = this.host.getBoundingClientRect(), b = this.band.getBoundingClientRect();
    this.lw = Math.round(hr.width);
    this.lbh = Math.max(0, Math.round(b.height));
    this.ltop = Math.round(b.top - hr.top) - PAD;
    this.docTop = hr.top + sy + this.ltop;
    this.docLeft = hr.left + sx;
  };
  Figure.prototype.area = function () { return this.lw * (this.lbh + 2 * PAD); };

  Figure.prototype.resize = function (dpr) {
    var w = this.lw, bh = this.lbh, h = bh + 2 * PAD;
    if (this.ltop !== this.top) { this.top = this.ltop; this.c.style.top = this.top + 'px'; }
    if (w === this.w && bh === this.bh && dpr === this.dpr) return;
    this.w = w; this.bh = bh; this.h = h; this.dpr = dpr;
    this.c.style.height = h + 'px';
    this.c.width = Math.max(1, Math.round(w * dpr));
    this.c.height = Math.max(1, Math.round(h * dpr));
    if (!w || bh < 20) { this.n = 0; return; }

    var hero = this.hero, small = w < 700, i, u;
    var sp = hero ? (small ? 7.5 : 8.5) : (small ? 8 : 9);
    var n = Math.max(5, Math.round(bh / sp) + 1);
    this.step = small ? 5 : w > 1700 ? 8 : 6;
    this.m = Math.ceil(w / this.step) + 2;
    var m = this.m;
    this.wk = new Float32Array(m);       // wake, per column
    this.pn = new Float32Array(m);       // pinch, per column
    this.S = new Float32Array(n * m);    // stone displacement, eased over time
    this.Y = new Float32Array(n * m);    // this frame's lines
    this.jm = new Int16Array(n);         // how far each line is plotted
    if (n !== this.n) {
      this.n = n;
      this.dl = new Float32Array(n);
      this.cls = new Uint8Array(n);
      this.tr = [];
      var nextIdx = 2 + ((rnd() * 3) | 0);
      for (i = 0; i < n; i++) {
        this.dl[i] = rnd() * 0.75;
        // weights: faint at the banks, hair, medium, and a dark index line every few layers
        if (i < 2 || i > n - 3) this.cls[i] = 0;
        else if (i === nextIdx) { this.cls[i] = 3; nextIdx += 4 + ((rnd() * 4) | 0); }
        else this.cls[i] = rnd() < 0.3 ? 2 : 1;
        this.tr.push({ x: rnd() * (w + 400) - 200, len: 26 + rnd() * 96, k: 0.8 + rnd() * 0.4, on: rnd() < 0.4 });
      }
    }
    // layers sit closer together mid-stream and open out towards the banks
    var k = hero ? 0.4 : 0.24, c = hero ? 0.47 : 0.5, TAU = 6.2832;
    this.y0 = new Float32Array(n);
    this.env = new Float32Array(n);
    for (i = 0; i < n; i++) {
      u = i / (n - 1);
      this.y0[i] = PAD + bh * (u - k / TAU * (Math.sin(TAU * (u - c)) + Math.sin(TAU * c)));
      this.env[i] = Math.pow(Math.sin(Math.PI * u), 0.8);   // the banks stay calm, so nothing runs into the type
    }

    // the stone: small, low in the band, right of centre
    var st = this.stone;
    st.R = hero ? clamp(Math.min(small ? 10 : clamp(w * 0.0105, 11, 17), bh * 0.055), 8, 17) : (small ? 8 : 11);
    st.pr = st.R + (small ? 3 : 4);                       // how far the nearest layers stand off
    var ty = PAD + bh * 0.66, row = 0;
    for (i = 0; i < n - 1; i++) if (this.y0[i] <= ty) row = i;
    st.hx = Math.round(w * (small ? 0.66 : 0.68));
    st.hy = (this.y0[row] + this.y0[Math.min(n - 1, row + 1)]) / 2;
    if (!st.set || !st.held) { st.x = st.hx; st.y = st.hy; st.vx = st.vy = 0; st.set = true; }
    st.tx = st.x; st.ty = st.y;

    var hi = dpr >= 1.5;
    this.lineW = Math.max(1 / dpr, 0.5);
    this.alpha = hi ? [0.26, 0.42, 0.62, 0.95] : [0.15, 0.25, 0.4, 0.68];
  };

  // a tap: a ring spreads from the point, overshoots and drains
  Figure.prototype.drop = function (cx, cy) {
    if (reduced || !this.n) return;
    var x = cx - (this.docLeft - window.pageXOffset), y = cy - (this.docTop - window.pageYOffset);
    var i, d = this.drops[0];
    for (i = 0; i < this.drops.length; i++) {
      if (this.drops[i].t < 0) { d = this.drops[i]; break; }
      if (this.drops[i].t > d.t) d = this.drops[i];   // none free: reuse the oldest
    }
    d.x = x; d.y = clamp(y, PAD, PAD + this.bh); d.t = 0;
    surge = Math.max(surge, Math.min(1, T + 0.16));
    wake();
  };

  // the stone is a spring towards the pointer (or towards home), stepped at a fixed rate
  Figure.prototype.advance = function () {
    var st = this.stone;
    if (!this.hero) return;
    var k = st.held ? 150 : 15, c = st.held ? 21 : 6.6;
    st.vx += ((st.tx - st.x) * k - st.vx * c) * H;
    st.vy += ((st.ty - st.y) * k - st.vy * c) * H;
    st.x += st.vx * H;
    st.y += st.vy * H;
  };

  // returns 0 nothing changed · 1 only the calm drift · 2 disturbed
  Figure.prototype.draw = function (dt, Tg, sx, sy, still, steps) {
    var ctx = this.ctx, w = this.w, h = this.h, n = this.n, m = this.m, step = this.step;
    if (!n || !w) return 0;
    var hero = this.hero, st = this.stone, small = w < 700;
    var bh = this.bh, bt = PAD, bb = PAD + bh, mid = (bt + bb) / 2;
    var Te = hero ? Tg : Tg * 0.3;
    var i, j, x, y, d, k, s, base, lively = false;

    // ── the stone: follows the pointer through the band, drifts home when left alone
    var px = ptr.x - (this.docLeft - sx), py = ptr.y - (this.docTop - sy);
    var inside = !still && ptr.on && px >= 0 && px <= w && py > bt - 8 && py < bb + 8;
    this.stir = 0;
    if (hero) {
      if (still) { st.x = st.hx; st.y = st.hy; st.vx = st.vy = 0; }
      else {
        st.held = inside;
        st.tx = inside ? px : st.hx;
        st.ty = inside ? clamp(py, bt + st.pr, bb - st.pr) : st.hy;
        for (i = 0; i < steps; i++) this.advance();
        var sp = Math.sqrt(st.vx * st.vx + st.vy * st.vy);
        if (inside && sp > 3) this.stir = Math.min(0.5, sp / 5200);
        if (sp > 3 || Math.abs(st.tx - st.x) + Math.abs(st.ty - st.y) > 0.6) { lively = true; this.hot = 0.9; }
      }
      st.r = st.pr;
    } else {
      if (inside) {
        if (st.r < 1) { st.x = px; st.y = py; }
        if (Math.abs(px - st.x) + Math.abs(py - st.y) > 0.6) this.hot = 0.9;
        k = 1 - Math.exp(-dt * 16);
        st.x += (px - st.x) * k; st.y += (py - st.y) * k;
      }
      st.r += ((inside ? st.pr : 0) - st.r) * (still ? 1 : 1 - Math.exp(-dt * 7));
      if (st.r > 0.3 && st.r < st.pr - 0.3) lively = true;
    }
    if (this.hot > 0) { this.hot -= dt; lively = true; }   // the parting eases for a moment after the stone stops

    // ── phases: everything drifts downstream, faster when stirred
    this.age += dt;
    this.p1 += dt * 24 * (1 + 1.6 * Te);
    this.p2 += dt * 58 * (1 + 1.2 * Te);
    this.p3 += dt * 140;
    this.pw += dt * 1.5 * (1 + 2 * Te);

    var L1 = clamp(w * 0.66, 380, 940), L2 = small ? 150 : 215, L3 = 36;
    var f1 = 1 / L1, f2 = 1 / L2, f3 = 1 / L3, f0 = 1 / (L1 * 1.7), fp = 1 / (L1 * 0.8);
    var g1 = 1 / (hero ? 330 : 500), g2 = 1 / 64, g0 = 1 / 58;
    var o1 = this.p1 * f1, o2 = this.p2 * f2, o3 = this.p3 * f3, o0 = this.p1 * f0 * 0.6 + 40, op = this.p1 * fp * 0.5 + 11;
    var e1 = clock * 0.035, e2 = clock * 0.2, e3 = clock * 1.4;

    // at rest the bundle still breathes, leans and pinches a little: a drawing, not ruled paper
    var breath = hero ? clamp(bh * 0.036, 7, 15) : 2.6;
    var A0 = hero ? (small ? 4 : 5.5) : 1.4;
    var PIN = hero ? 0.11 : 0.05;
    var A1t = Te * (hero ? Math.min(64, bh * 0.17) : bh * 0.1);
    var A2t = Math.pow(Te, 1.5) * (hero ? Math.min(26, bh * 0.075) : 9);
    var A3t = Math.pow(Te, 2.3) * (hero ? 4.4 : 3);
    if (Te > 0.002) lively = true;

    // ── per column: the pinch, and the wake that snakes downstream of the stone
    var cx = st.x, cy = st.y, r = st.r, R = st.pr, on = r > 0.5;
    var Aw = (hero ? 0.26 * R : 0.2 * R) * (r / R) + 9 * Te * (r / R), Lw = R * 15, kw = 6.2832 / (R * 6.5), dx;
    var pn = this.pn, wk = this.wk;
    for (j = 0; j < m; j++) {
      x = j * step;
      pn[j] = PIN * noise(x * fp - op, 3.3 + e1 * 0.6);
      dx = x - cx;
      wk[j] = on && dx > 0 ? Aw * Math.min(1, dx / (R * 2.2)) * Math.exp(-dx / Lw) * Math.sin(kw * dx - this.pw) : 0;
    }

    // ── drops
    var drops = this.drops, nd = 0, dr, d0 = null, d1 = null, d2 = null;
    for (i = 0; i < drops.length; i++) {
      dr = drops[i];
      if (dr.t < 0) continue;
      dr.t += dt;
      if (dr.t > 2.6) { dr.t = -1; continue; }
      dr.R = (hero ? 210 : 150) * (1 - Math.exp(-dr.t * 2.3));
      dr.W = 14 + 20 * dr.t;
      dr.A = (hero ? 17 : 11) * Math.exp(-dr.t * 1.7) * Math.min(1, dr.t * 14);
      if (nd === 0) d0 = dr; else if (nd === 1) d1 = dr; else d2 = dr;
      nd++;
    }
    if (nd) lively = true;

    var a = still ? 1 : 1 - Math.exp(-dt * 11);
    var S = this.S, Y = this.Y, Y0 = this.y0, env = this.env, JM = this.jm;
    var iw = 1 / (2.2 * R), il = 1 / (2.4 * R), Lu = 1.15 * R, LdA = 5.2 * R, LdB = 8.5 * R;
    var sig = 1 / (2 * 9 * R * R);
    var y0, e, a1, a2, a3, a0, pin, ya, yb, yc, gv, sg, near, t, tt, wd, q, B, ds, Ld, jA, yd, rr, uu;
    var yMin = 1.5, yMax = h - 1.5;
    jA = on ? Math.max(0, Math.floor((cx - 9 * R) / step)) : m;

    for (i = 0; i < n; i++) {
      y0 = Y0[i]; base = i * m; e = env[i];
      a1 = breath * (0.4 + 0.6 * e) + A1t * e;
      a0 = A0 * (0.4 + 0.6 * e);
      a2 = A2t * e; a3 = A3t * e;
      pin = (y0 - mid) * e;
      ya = y0 * g1 + e1; yb = y0 * g2 - e2; yc = i * 7.31 + e3;

      // a streamline passes the stone on one side only: decide it where the stone is
      near = false; sg = 1; gv = 0;
      if (on) {
        y = y0 + a1 * noise(cx * f1 - o1, ya) + a0 * noise(cx * f0 - o0, y0 * g0 + e1) + pin * PIN * noise(cx * fp - op, 3.3 + e1 * 0.6);
        if (a2 > 0.08) y += a2 * noise(cx * f2 - o2 + 17.3, yb);
        d = y - cy;
        sg = d < 0 ? -1 : 1;
        near = d * sg < 11 * R;
        gv = Math.exp(-d * d * sig);
        Ld = sg > 0 ? LdB : LdA;      // the wake closes later below than above: not an eye
      }

      for (j = 0; j < m; j++) {
        x = j * step;
        y = y0 + a1 * noise(x * f1 - o1, ya) + a0 * noise(x * f0 - o0, y0 * g0 + e1) + pin * pn[j];
        if (a2 > 0.08) y += a2 * noise(x * f2 - o2 + 17.3, yb);
        if (a3 > 0.08) y += a3 * noise(x * f3 - o3, yc);
        ds = 0;
        if (near && j >= jA) {
          dx = x - cx;
          t = sg * (y - cy); tt = t > 0 ? t : 0;
          wd = 1 + tt * iw;                              // further layers detour wider and gentler
          if (dx < 0) { q = dx / (Lu * wd); B = q > -3 ? Math.exp(-q * q) : 0; }   // blunt and short upstream
          else { q = dx / (Ld * wd); B = 1 / (1 + q * q); }                        // a long taper downstream
          ds = sg * B * (r * Math.exp(-tt * il) + (t < 0 ? -t : 0));
        }
        ds += wk[j] * gv;
        s = S[base + j]; s += (ds - s) * a; S[base + j] = s;
        y += s;
        if (nd) {
          dx = x - d0.x; yd = y0 - d0.y; rr = Math.sqrt(dx * dx + yd * yd) + 0.01; uu = (rr - d0.R) / d0.W;
          if (uu > -4 && uu < 3) y += d0.A * (Math.exp(-uu * uu) - 0.6 * Math.exp(-(uu + 1.6) * (uu + 1.6))) * yd / rr;
          if (nd > 1) {
            dx = x - d1.x; yd = y0 - d1.y; rr = Math.sqrt(dx * dx + yd * yd) + 0.01; uu = (rr - d1.R) / d1.W;
            if (uu > -4 && uu < 3) y += d1.A * (Math.exp(-uu * uu) - 0.6 * Math.exp(-(uu + 1.6) * (uu + 1.6))) * yd / rr;
            if (nd > 2) {
              dx = x - d2.x; yd = y0 - d2.y; rr = Math.sqrt(dx * dx + yd * yd) + 0.01; uu = (rr - d2.R) / d2.W;
              if (uu > -4 && uu < 3) y += d2.A * (Math.exp(-uu * uu) - 0.6 * Math.exp(-(uu + 1.6) * (uu + 1.6))) * yd / rr;
            }
          }
        }
        Y[base + j] = y < yMin ? yMin : y > yMax ? yMax : y;
      }
      // the line is plotted in from the left
      JM[i] = still ? m - 1 : Math.floor(easeOut((this.age - this.dl[i]) / 1.7) * (m - 1));
    }
    if (!still && this.age < 2.6) lively = true;

    // ── ink: four weights, one path each
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'butt';
    var cls = this.cls, g, jm, lw = this.lineW;
    for (g = 0; g < 4; g++) {
      ctx.beginPath();
      for (i = 0; i < n; i++) {
        if (cls[i] !== g) continue;
        jm = JM[i];
        if (jm < 1) continue;
        base = i * m;
        ctx.moveTo(0, Y[base]);
        for (j = 1; j <= jm; j++) ctx.lineTo(j * step, Y[base + j]);
      }
      ctx.lineWidth = g === 3 ? lw * 1.2 : lw;
      ctx.strokeStyle = ink(this.alpha[g]);
      ctx.stroke();
    }

    // ── tracers: short darker strokes carried by a layer; layers mid-stream run faster.
    //    Each fades in over four steps, so there is no gradient to build per frame.
    var U = (hero ? 44 : 30) * (1 + 2.6 * Te), tr, xa, xb, ja, jb, fa, fb, xe, seg;
    if (!still) {
      for (i = 0; i < n; i++) {
        tr = this.tr[i];
        if (!tr.on) continue;
        d = (Y0[i] - mid) / (bh / 2 + 1);
        tr.x += U * tr.k * (0.4 + 0.6 * (1 - d * d)) * dt;
        if (tr.x - tr.len > w + 10) { tr.x = -rnd() * 240; tr.len = 26 + rnd() * 96; }
      }
    }
    ctx.lineWidth = lw * 1.5;
    for (seg = 0; seg < 4; seg++) {
      ctx.beginPath();
      for (i = 0; i < n; i++) {
        tr = this.tr[i];
        if (!tr.on) continue;
        xe = JM[i] * step;
        xa = tr.x - tr.len * (1 - seg / 4); xb = tr.x - tr.len * (1 - (seg + 1) / 4);
        if (xb > xe) xb = xe;
        if (xa < 0) xa = 0;
        if (xb - xa < 1) continue;
        base = i * m;
        ja = xa / step; jb = xb / step; fa = Math.floor(ja); fb = Math.floor(jb);
        if (fb >= m - 1) { fb = m - 2; jb = m - 1; }
        if (fa > fb) continue;
        ctx.moveTo(xa, Y[base + fa] + (Y[base + fa + 1] - Y[base + fa]) * (ja - fa));
        for (j = fa + 1; j <= fb; j++) ctx.lineTo(j * step, Y[base + j]);
        ctx.lineTo(xb, Y[base + fb] + (Y[base + fb + 1] - Y[base + fb]) * (jb - fb));
      }
      ctx.strokeStyle = ink(0.14 + seg * 0.26);
      ctx.stroke();
    }

    if (hero) {
      var grow = still ? 1 : easeOut((this.age - 0.5) / 1.2);
      if (grow > 0) {
        ctx.fillStyle = ink(1);
        ctx.beginPath();
        if (ctx.ellipse) ctx.ellipse(st.x, st.y, st.R * 1.08 * grow, st.R * 0.9 * grow, -0.22, 0, 6.2832);
        else ctx.arc(st.x, st.y, st.R * grow, 0, 6.2832);
        ctx.fill();
      }
    }
    return still ? 0 : lively ? 2 : 1;
  };

  // ── Rule: a hairline that is really a streamline ──────────────────────────────────
  // Drawn in device pixels: at rest it is exactly one device pixel, on the pixel grid.
  function Rule(host) {
    var c = document.createElement('canvas');
    c.setAttribute('aria-hidden', 'true');
    host.appendChild(c);
    host.classList.add('is-live');
    this.host = host;
    this.c = c;
    this.ctx = c.getContext('2d');
    this.section = host.getAttribute('data-rule') === 'section';
    this.w = 0; this.lw = 0; this.dpr = 0; this.m = 0;
    this.docTop = 0; this.docLeft = 0;
    this.seed = rnd() * 400;
    this.visible = !hasIO; this.shown = !hasIO;
    this.p = 0; this.local = hasIO ? 0 : 0.6; this.ink = 0; this.inkT = 0;
    this.side = 0; this.energy = 0; this.rest = 0; this.lx = 0; this.ly = 0; this.clean = false;
    // a section's rule carries one slow tracer
    this.tr = this.section ? { x: -rnd() * 500, len: 0, k: 0.7 + rnd() * 0.3, v: 34 + rnd() * 10, wait: 0 } : null;
    var self = this, owner = host.closest ? host.closest('[data-ink]') : null;
    this.field = !!(owner && owner.classList.contains('field'));
    if (owner) {
      owner.classList.add('has-live-rule');
      var on = function () { self.inkT = 1; self.clean = false; wake(); };
      var off = function () { self.inkT = owner.matches(':focus-within') ? 1 : 0; self.clean = false; wake(); };
      owner.addEventListener('pointerenter', function (e) { if (e.pointerType !== 'touch') on(); });
      owner.addEventListener('pointerleave', off);
      owner.addEventListener('focusin', on);
      owner.addEventListener('focusout', function () { setTimeout(off, 0); });
      // typing is a small disturbance
      owner.addEventListener('input', function () { self.local = Math.min(0.5, self.local + 0.16); self.clean = false; wake(); });
    }
  }

  Rule.prototype.layout = function (sx, sy) {
    var r = this.host.getBoundingClientRect();
    this.lw = Math.round(r.width);
    this.docTop = r.top + sy - RULE_MID;
    this.docLeft = r.left + sx;
  };
  Rule.prototype.area = function () { return this.lw * RULE_H; };

  Rule.prototype.resize = function (dpr) {
    var w = this.lw;
    if (w === this.w && dpr === this.dpr) return;
    this.w = w; this.dpr = dpr;
    this.c.width = Math.max(1, Math.round(w * dpr));
    this.c.height = Math.max(1, Math.round(RULE_H * dpr));
    this.step = 6;
    this.m = Math.ceil(w / this.step) + 2;
    this.disp = new Float32Array(this.m);
    this.vel = new Float32Array(this.m);
    this.tgt = new Float32Array(this.m);
    if (this.tr) this.tr.len = Math.min(220, w * 0.26) * this.tr.k;
    this.clean = false;
  };

  // returns 0 clean · 1 only the tracer moves (or is due back) · 2 disturbed
  Rule.prototype.draw = function (dt, Tg, sx, sy, still, steps) {
    if (!this.shown || !this.w) return 0;
    var w = this.w, m = this.m, step = this.step, dpr = this.dpr, tr = this.tr;
    if (this.p < 1) this.p = Math.min(1, this.p + dt / 1.6);
    this.local *= Math.exp(-dt / 0.5);
    var dInk = this.inkT - this.ink;
    this.ink += dInk * (1 - Math.exp(-dt * 7));
    if (Math.abs(dInk) < 0.004) this.ink = this.inkT;

    // the pointer is a stone: the line bows away from it, and slips over when pushed too far
    var px = ptr.x - (this.docLeft - sx), py = ptr.y - (this.docTop - sy);
    var R = 12, SG = 40, d = RULE_MID - py;
    var near = ptr.on && !ptr.touch && px > -80 && px < w + 80 && Math.abs(d) < 46, was = this.side;
    if (near) {
      if (!this.side) this.side = d >= 0 ? 1 : -1;
      else if (this.side * -d > R * 0.6) this.side = -this.side;
    } else this.side = 0;
    // the pointer moved (or the page moved under it): the springs have work to do. A pointer
    // at rest holds its bow without keeping the loop awake.
    if (this.side !== was || (near && (px !== this.lx || py !== this.ly))) this.rest = 1;
    this.lx = px; this.ly = py;

    // a scroll shivers the line, a little: never more than about three pixels
    var A1 = Math.min(2.3, Tg * 2.4) + this.local * 6, A2 = Math.min(0.8, Tg * 0.9) + this.local * 2.2;
    var noisy = A1 > 0.04;
    var moving = noisy || this.p < 1 || this.ink !== this.inkT || this.rest > 0.02;

    var tracing = false, waiting = false;
    if (tr) {
      if (tr.wait > 0) { tr.wait -= dt; waiting = true; }
      else {
        tr.x += tr.v * dt;
        tracing = true;
        if (tr.x - tr.len > w) { tr.x = 0; tr.wait = 3 + rnd() * 6; tr.len = Math.min(220, w * 0.26) * (0.7 + rnd() * 0.3); tracing = false; waiting = true; }
      }
    }
    if (!moving && !tracing && this.clean) return waiting ? 1 : 0;   // the pause between two passes keeps the clock running

    var ctx = this.ctx, j, i, x, y, dx, pen, acc, e = 0, rs = 0, q;
    var side = this.side, disp = this.disp, vel = this.vel, tgt = this.tgt;

    // springs, at a fixed step: the same line at 60 and at 120 Hz
    if (side || this.energy > 0.02) {
      // a bell under the pointer, at most 9px high: the rest of the line stays where it is
      pen = side * (py - RULE_MID) + R;
      var amp = side * Math.min(9, 0.5 * (pen + Math.sqrt(pen * pen + 20)));
      for (j = 0; j < m; j++) {
        if (side) {
          dx = j * step - px;
          tgt[j] = amp * Math.exp(-dx * dx / (2 * SG * SG));
        } else tgt[j] = 0;
      }
      for (i = 0; i < steps; i++) {
        for (j = 0; j < m; j++) {
          acc = (tgt[j] - disp[j]) * 260 - vel[j] * 25;
          vel[j] += acc * H;
          disp[j] += vel[j] * H;
        }
      }
      for (j = 0; j < m; j++) {
        if (disp[j] > e) e = disp[j]; else if (-disp[j] > e) e = -disp[j];
        if (vel[j] * 0.02 > e) e = vel[j] * 0.02; else if (-vel[j] * 0.02 > e) e = -vel[j] * 0.02;
        q = tgt[j] - disp[j]; if (q < 0) q = -q; if (q > rs) rs = q;   // how far the springs still are from rest
        q = vel[j] * 0.02; if (q < 0) q = -q; if (q > rs) rs = q;
      }
      if (!side && e <= 0.02) { for (j = 0; j < m; j++) { disp[j] = 0; vel[j] = 0; } e = 0; }
    }
    this.energy = e;
    this.rest = rs;
    var straight = !noisy && e === 0;

    // device-pixel geometry
    var hair = 1;                                                   // one device pixel
    var heavy = this.field ? Math.max(2, Math.round(1.5 * dpr)) : (dpr >= 1.75 ? 2 : 1);
    var lwd = Math.round(hair + this.ink * (heavy - hair));
    var yc = Math.floor(RULE_MID * dpr) + (lwd % 2 ? 0.5 : 0);
    var baseA = this.section ? Math.min(0.62, 0.3 * dpr) : Math.min(0.48, 0.2 * dpr);
    var jm = Math.floor(easeOut(this.p) * (m - 1));
    var xe = Math.min(w, jm * step) * dpr;
    var o1 = clock * 0.16 + this.seed, o2 = clock * 0.55 - this.seed, lim = (RULE_MID - 1.5) * dpr;

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this.c.width, this.c.height);
    ctx.lineWidth = lwd;
    ctx.strokeStyle = ink(baseA + (0.95 - baseA) * this.ink);
    ctx.beginPath();
    if (straight) { ctx.moveTo(0, yc); ctx.lineTo(xe, yc); }
    else {
      for (j = 0; j <= jm; j++) {
        x = j * step;
        y = disp[j];
        if (noisy) y += A1 * noise(x / 520 - o1, this.seed) + A2 * noise(x / 130 - o2, this.seed + 9);
        y = clamp(y * dpr, -lim, lim);
        this.tgt[j] = y;                                            // kept for the tracer below
        if (j === 0) ctx.moveTo(0, yc + y); else ctx.lineTo(x * dpr, yc + y);
      }
    }
    ctx.stroke();

    if (tracing) {
      // six steps of ink along the same line, darkest at the head
      var seg, xa, xb, ja, jb, fa, fb, a0 = baseA + (0.95 - baseA) * this.ink;
      for (seg = 0; seg < 6; seg++) {
        xa = Math.max(0, tr.x - tr.len * (1 - seg / 6));
        xb = Math.min(xe / dpr, tr.x - tr.len * (1 - (seg + 1) / 6));
        if (xb - xa < 0.5) continue;
        ctx.strokeStyle = ink(a0 + (0.86 - a0) * (seg + 1) / 6);
        ctx.beginPath();
        if (straight) { ctx.moveTo(Math.round(xa * dpr), yc); ctx.lineTo(Math.round(xb * dpr), yc); }
        else {
          ja = xa / step; jb = xb / step; fa = Math.floor(ja); fb = Math.min(jm - 1, Math.floor(jb));
          if (fa > fb) continue;
          ctx.moveTo(xa * dpr, yc + tgt[fa] + (tgt[fa + 1] - tgt[fa]) * (ja - fa));
          for (j = fa + 1; j <= fb; j++) ctx.lineTo(j * step * dpr, yc + tgt[j]);
          ctx.lineTo(xb * dpr, yc + tgt[fb] + (tgt[fb + 1] - tgt[fb]) * Math.min(1, jb - fb));
        }
        ctx.stroke();
      }
    }
    this.clean = !moving && !tracing;
    return moving ? 2 : tracing || waiting ? 1 : 0;
  };

  // ── set-up ────────────────────────────────────────────────────────────────────────
  readInk();
  each('canvas[data-stream]', function (c) { figures.push(new Figure(c, c.getAttribute('data-stream'))); });
  each('[data-rule]', function (el) { rules.push(new Rule(el)); });
  streams = figures.concat(rules);

  var noiseEls = document.querySelectorAll('[data-noise]');
  var stateEls = document.querySelectorAll('[data-state]');
  var shownNoise = '', shownState = '';
  function readout() {
    var a = T.toFixed(2), i;
    var b = T > 0.5 ? 'Turbulent' : T > 0.012 ? 'Settling' : 'Laminar';
    if (a !== shownNoise) { shownNoise = a; for (i = 0; i < noiseEls.length; i++) noiseEls[i].textContent = a; }
    if (b !== shownState) { shownState = b; for (i = 0; i < stateEls.length; i++) stateEls[i].textContent = b; }
  }

  // Measure everything, then share out the pixel budget: rules stay at the full device
  // ratio (they are small, and must be crisp); the figures take what is left.
  var needMeasure = true, figDPR = 1, seenDPR = 0;
  function measureAll() {
    var sx = window.pageXOffset, sy = window.pageYOffset, i, used = 0, area = 0;
    needMeasure = false;
    seenDPR = window.devicePixelRatio || 1;
    DPR = clamp(seenDPR, 1, 3);
    for (i = 0; i < streams.length; i++) streams[i].layout(sx, sy);
    for (i = 0; i < rules.length; i++) used += rules[i].area() * DPR * DPR;
    for (i = 0; i < figures.length; i++) area += figures[i].area();
    figDPR = area > 0 ? Math.min(DPR, Math.sqrt(Math.max(BUDGET * 0.35, BUDGET - used) / area)) : DPR;
    if (figDPR < 1) figDPR = 1;
    for (i = 0; i < rules.length; i++) rules[i].resize(DPR);
    for (i = 0; i < figures.length; i++) figures[i].resize(figDPR);
    measureHead();
    headFlags();
    fitStrips();
  }

  // ── the loop ──────────────────────────────────────────────────────────────────────
  var running = false, raf = 0, stillRaf = 0, last = 0, acc = 0, calm = false;
  var lastSy = window.pageYOffset, vS = 0, hiddenAt = 0;

  // reduced motion: one calm, static plate (noise 0.00), redrawn only when it has to be
  function drawStill() {
    stillRaf = 0;
    if (!reduced) return;
    measureAll();
    var sx = window.pageXOffset, sy = window.pageYOffset;
    for (var i = 0; i < figures.length; i++) figures[i].draw(0, 0, sx, sy, true, 0);
  }

  // a reading scroll barely registers; a flick clearly does
  function stirOf(v) {
    return v < 800 ? 0.03 * v / 800 : Math.min(0.8, 0.03 + (v - 800) / 5200);
  }

  function frame(now) {
    raf = 0;
    if (reduced || document.hidden) { running = false; return; }
    var el = now - last;
    if (calm && el < 30) { raf = requestAnimationFrame(frame); return; }   // ~30 fps while calm
    var dt = Math.min(0.1, Math.max(0.001, el / 1000));
    last = now;
    clock += dt;
    if ((window.devicePixelRatio || 1) !== seenDPR) redrawAll();   // belt and braces for the listener above
    if (needMeasure) measureAll();

    var sx = window.pageXOffset, sy = window.pageYOffset;
    var v = Math.abs(sy - lastSy) / dt;
    lastSy = sy;
    vS += (v - vS) * (1 - Math.exp(-dt * 16));
    if (vS < 0.5) vS = 0;

    // movement stirs, stillness settles
    var stir = stirOf(vS), i, s, st, status = 0;
    for (i = 0; i < figures.length; i++) if (figures[i].visible && figures[i].stir > stir) stir = figures[i].stir;
    if (surge > 0) {
      T += (surge - T) * (1 - Math.exp(-dt * 9));
      if (T > surge - 0.03) surge = 0;
    } else if (stir > T) T += (stir - T) * (1 - Math.exp(-dt * 6));
    else if (hold > 0) hold -= dt;
    else T = Math.max(0, T - (T * 0.44 + 0.03) * dt);

    // fixed physics steps for this frame
    var steps = 0;
    acc += dt;
    while (acc >= H && steps < 14) { acc -= H; steps++; }
    if (acc > H) acc = 0;

    for (i = 0; i < streams.length; i++) {
      s = streams[i];
      if (!s.visible) continue;
      st = s.draw(dt, T, sx, sy, false, steps);
      if (st > status) status = st;
    }
    readout();

    calm = status < 2 && T <= 0 && vS === 0;
    if ((status > 0 || T > 0 || vS > 0 || surge > 0) && !document.hidden) raf = requestAnimationFrame(frame);
    else running = false;
  }

  function wake() {
    calm = false;
    if (reduced) {
      if (needMeasure && !stillRaf) stillRaf = requestAnimationFrame(drawStill);
      return;
    }
    if (running || document.hidden) return;
    running = true;
    last = performance.now();
    lastSy = window.pageYOffset;
    acc = 0;
    raf = requestAnimationFrame(frame);
  }
  function stop() {
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    running = false;
  }
  function redrawAll() {
    for (var i = 0; i < figures.length; i++) figures[i].dpr = 0;   // forces a rebuild
    for (i = 0; i < rules.length; i++) rules[i].clean = false;
    needMeasure = true;
    wake();
  }
  function remeasure() {
    needMeasure = true;
    for (var i = 0; i < rules.length; i++) rules[i].clean = false;
    wake();
  }

  if (hasIO) {
    var streamIO = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        var s = en.target.__stream;
        if (!s) return;
        s.visible = en.isIntersecting;
        if (en.isIntersecting && s instanceof Rule) {
          s.clean = false;
          if (!s.shown) { s.shown = true; s.local = 0.6; }
        }
      });
      wake();
    }, { rootMargin: '40px 0px 40px 0px' });
    streams.forEach(function (s) { s.c.__stream = s; streamIO.observe(s.c); });
  }

  window.addEventListener('resize', remeasure);
  window.addEventListener('load', remeasure);
  window.addEventListener('orientationchange', remeasure);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(remeasure);
  if ('ResizeObserver' in window) new ResizeObserver(remeasure).observe(document.body);

  // zoom, or a move to another display: recompute the device ratio and the hairline with it
  var dprQ = null;                 // kept, so the listener is never collected
  function dprChanged() {
    if (dprQ) offMQ(dprQ, dprChanged);
    watchDPR();
    redrawAll();
  }
  function watchDPR() {
    if (!mm) return;
    dprQ = mm('(resolution: ' + (window.devicePixelRatio || 1) + 'dppx)');
    onMQ(dprQ, dprChanged);
  }
  watchDPR();

  window.addEventListener('scroll', wake, { passive: true });
  // a reveal slides its block 14px: a rule inside it is measured again once it has landed
  document.addEventListener('transitionend', function (e) {
    var t = e.target;
    if (e.propertyName === 'transform' && t.hasAttribute && t.hasAttribute('data-reveal') && t.querySelector('[data-rule]')) remeasure();
  });

  // a mouse (or pen) is a stone wherever it goes
  window.addEventListener('pointermove', function (e) {
    if (e.pointerType === 'touch') return;
    ptr.x = e.clientX; ptr.y = e.clientY; ptr.on = true; ptr.touch = false;
    wake();
  }, { passive: true });
  root.addEventListener('pointerleave', function (e) {
    if (e.pointerType === 'touch') return;
    ptr.on = false; wake();
  });
  window.addEventListener('blur', function () { ptr.on = false; wake(); });

  // A finger is not: scrolling over a figure scrolls the page (touch-action: pan-y) and
  // moves nothing. Only a deliberate sideways drag inside the band takes the stone, and
  // a tap drops a ring into the stream.
  figures.forEach(function (f) {
    var b = f.band, id = null, x0 = 0, y0 = 0, t0 = 0, drag = false;
    b.addEventListener('pointerdown', function (e) {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      id = e.pointerId; x0 = e.clientX; y0 = e.clientY; t0 = e.timeStamp; drag = false;
    });
    b.addEventListener('pointermove', function (e) {
      if (e.pointerType !== 'touch' || e.pointerId !== id) return;
      var dx = e.clientX - x0, dy = e.clientY - y0;
      if (!drag && Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy) * 1.2) {
        drag = true;
        try { b.setPointerCapture(id); } catch (err) { /* not capturable: fine */ }
      }
      if (drag) { ptr.x = e.clientX; ptr.y = e.clientY; ptr.on = true; ptr.touch = true; wake(); }
    });
    var end = function (e) {
      if (e.pointerId !== id) return;
      var dx = e.clientX - x0, dy = e.clientY - y0;
      if (e.type === 'pointerup' && !drag && dx * dx + dy * dy < 100 && e.timeStamp - t0 < 600) f.drop(e.clientX, e.clientY);
      if (e.pointerType === 'touch') { ptr.on = false; ptr.touch = false; }
      id = null; drag = false;
      wake();
    };
    b.addEventListener('pointerup', end);
    b.addEventListener('pointercancel', end);
  });

  // leaving is noise: coming back after more than a second stirs the stream again
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) { hiddenAt = Date.now(); stop(); return; }
    if (!reduced && hiddenAt && Date.now() - hiddenAt > 1000) surge = 1;
    hiddenAt = 0;
    wake();
  });

  onMQ(rmq, function (e) {
    reduced = !!e.matches;
    if (reduced) { stop(); T = 0; surge = 0; vS = 0; readout(); }
    redrawAll();
  });
  if (mm) onMQ(mm('(prefers-color-scheme: dark)'), function () { readInk(); redrawAll(); });

  readout();
  needMeasure = true;
  wake();
})();
