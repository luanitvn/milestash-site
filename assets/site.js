/* Milestash site motion. The HTML already shows the final state of everything, so this file only adds motion
   (and nothing at all under prefers-reduced-motion), plus the legal-page table of contents highlight.
   No network, no storage, no third parties. */
(function () {
  'use strict';

  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  var hasIO = 'IntersectionObserver' in window;
  function still() { return reduce.matches; }
  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function onReduceChange(fn) {
    if (reduce.addEventListener) reduce.addEventListener('change', fn); else if (reduce.addListener) reduce.addListener(fn);
  }
  function easeInOut(t) { return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; }
  function easeOut(t) { return 1 - Math.pow(1 - t, 3); }

  /* ---------- header border once the page scrolls ---------- */
  var top = $('header.top');
  if (top) {
    var mark = function () { top.classList.toggle('scrolled', window.scrollY > 8); };
    mark();
    window.addEventListener('scroll', mark, { passive: true });
  }

  /* ---------- staggered reveals ---------- */
  var reveals = $$('.reveal');
  if (hasIO) {
    var revealIO = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { e.target.classList.add('in'); revealIO.unobserve(e.target); }
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0 });
    reveals.forEach(function (el) { revealIO.observe(el); });
  } else {
    reveals.forEach(function (el) { el.classList.add('in'); });
  }

  /* ---------- [data-play]: CSS animations and JS loops run only while on screen ---------- */
  var watchers = [];
  var playIO = hasIO ? new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      e.target.classList.toggle('play', e.isIntersecting);
      watchers.forEach(function (w) { if (w.el === e.target) w.cb(e.isIntersecting); });
    });
  }, { threshold: 0.12 }) : null;
  function watch(el, cb) {
    if (cb) watchers.push({ el: el, cb: cb });
    if (playIO) playIO.observe(el); else { el.classList.add('play'); if (cb) cb(true); }
  }

  /* ---------- mechanical odometer: drums of 0-9 then 0, a drum turns only while the one below goes 9 -> 0 ---------- */
  function makeOdo(odo) {
    return $$('.cell', odo).map(function (cell) {
      var strip = document.createElement('span');
      strip.className = 'strip';
      strip.setAttribute('aria-hidden', 'true');
      strip.innerHTML = '<b>0</b><b>1</b><b>2</b><b>3</b><b>4</b><b>5</b><b>6</b><b>7</b><b>8</b><b>9</b><b>0</b>';
      var final = Number(cell.textContent.trim());
      cell.textContent = '';
      cell.appendChild(strip);
      return { strip: strip, i: Number(cell.getAttribute('data-pow')) + 1, final: final };
    });
  }
  function setOdo(drums, tenths) {
    drums.forEach(function (d) {
      var m = Math.pow(10, d.i);
      var pos;
      if (d.i === 0) {
        pos = tenths % 10;
      } else {
        pos = Math.floor(tenths / m) % 10;
        var carry = (tenths % m) - (m - 1);
        if (carry > 0) pos += carry;
      }
      d.strip.style.setProperty('--p', pos.toFixed(3));
    });
  }

  /* ---------- hero: the demo trip ---------- */
  function hero() {
    var stage = $('.stage');
    if (!stage) return;
    var path = $('.route', stage);
    var lines = $$('.route, .route-glow', stage);
    var car = $('.car', stage);
    var money = $('[data-money]', stage);
    var startWrap = $('.start-wrap', stage);
    var start = $('.start', stage);
    var drums = makeOdo($('.odo', stage));
    var total = path.getTotalLength();
    var MILES = Number(stage.getAttribute('data-miles')) || 14.2;
    var RATE = Number(stage.getAttribute('data-rate')) || 0.7;
    var T = { idle: 2200, press: 420, drive: 6200, saved: 3600 };
    var phase = 'idle', clock = T.idle - 1000, last = 0, raf = 0, visible = false;

    function setState(s) {
      stage.classList.remove('is-idle', 'is-rec', 'is-saved');
      stage.classList.add(s);
    }
    function draw(p) {
      lines.forEach(function (l) { l.style.strokeDashoffset = String(1 - p); });
      var pt = path.getPointAtLength(p * total);
      car.setAttribute('transform', 'translate(' + pt.x.toFixed(1) + ' ' + pt.y.toFixed(1) + ')');
      setOdo(drums, MILES * 10 * p);
      money.textContent = '+$' + (MILES * RATE * p).toFixed(2);
    }
    function enter(next) {
      phase = next;
      clock = 0;
      if (next === 'idle') { setState('is-idle'); draw(0); }
      if (next === 'press') { setState('is-idle'); start.classList.add('press'); }
      if (next === 'drive') { start.classList.remove('press'); setState('is-rec'); }
      if (next === 'saved') { draw(1); setState('is-saved'); }
    }
    function step() {
      if (phase === 'idle' && clock >= T.idle) enter('press');
      else if (phase === 'press' && clock >= T.press) enter('drive');
      else if (phase === 'drive') {
        if (clock >= T.drive) enter('saved'); else draw(easeInOut(clock / T.drive));
      } else if (phase === 'saved' && clock >= T.saved) enter('idle');
    }
    function tick(now) {
      raf = 0;
      if (!visible || document.hidden || still()) { last = 0; return; }
      var dt = last ? Math.min(now - last, 100) : 0;
      last = now;
      clock += dt;
      step();
      raf = window.requestAnimationFrame(tick);
    }
    function resume() {
      if (!raf && visible && !document.hidden && !still()) { last = 0; raf = window.requestAnimationFrame(tick); }
    }
    function settle() { // reduced motion: the finished trip, no loop, START is decoration again
      if (raf) { window.cancelAnimationFrame(raf); raf = 0; }
      start.classList.remove('press');
      draw(1);
      setState('is-saved');
      startWrap.setAttribute('aria-hidden', 'true');
      start.removeAttribute('role');
      start.removeAttribute('tabindex');
      start.removeAttribute('aria-label');
    }
    function arm() {
      startWrap.removeAttribute('aria-hidden');
      start.setAttribute('role', 'button');
      start.setAttribute('tabindex', '0');
      start.setAttribute('aria-label', 'Replay the demo trip');
      enter('idle');
      clock = T.idle - 1000;
      resume();
    }
    function replay() {
      if (still()) return;
      enter('press');
      resume();
    }
    start.addEventListener('click', replay);
    start.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); replay(); }
    });
    document.addEventListener('visibilitychange', resume);
    onReduceChange(function () { if (still()) settle(); else arm(); });
    watch(stage, function (on) { visible = on; resume(); });
    if (still()) settle(); else arm();
  }

  /* ---------- how it works: phone screens follow the steps ---------- */
  function phone() {
    var how = $('.how');
    if (!how) return;
    var screens = $$('.scr', how);
    var steps = $$('.step', how);
    var buttons = steps.map(function (s) { return $('button', s); });
    var recOdo = $('.scr .odo', how);
    var recDrums = recOdo ? makeOdo(recOdo) : null;
    var recFinal = recOdo ? Number(recOdo.getAttribute('data-tenths')) : 0;
    var rollRaf = 0;
    var idx = 0;

    if (recDrums) setOdo(recDrums, recFinal);

    function roll() {
      if (!recDrums) return;
      if (rollRaf) window.cancelAnimationFrame(rollRaf);
      if (still()) { setOdo(recDrums, recFinal); return; }
      var from = recFinal - 14, t0 = 0;
      function frame(now) {
        if (!t0) t0 = now;
        var t = Math.min((now - t0) / 2600, 1);
        setOdo(recDrums, from + 14 * easeOut(t));
        rollRaf = t < 1 ? window.requestAnimationFrame(frame) : 0;
      }
      rollRaf = window.requestAnimationFrame(frame);
    }
    function show(n) {
      var prev = idx;
      idx = (n + screens.length) % screens.length;
      screens.forEach(function (s, k) {
        s.classList.toggle('on', k === idx);
        s.classList.toggle('off', k === prev && k !== idx);
      });
      steps.forEach(function (s, k) {
        s.classList.remove('on');
        buttons[k].setAttribute('aria-pressed', k === idx ? 'true' : 'false');
      });
      void steps[idx].offsetWidth; // restart the progress bar animation
      steps[idx].classList.add('on');
      if (screens[idx].contains(recOdo)) roll();
    }
    buttons.forEach(function (b, k) { b.addEventListener('click', function () { show(k); }); });
    steps.forEach(function (s, k) {
      var bar = $('.bar i', s);
      if (bar) bar.addEventListener('animationend', function () { if (k === idx) show(idx + 1); });
    });
    show(0);
    watch(how, function (on) { if (on && screens[idx].contains(recOdo)) roll(); });
  }

  /* ---------- numbers count up once they enter the viewport ---------- */
  function counters() {
    var els = $$('[data-count]');
    if (!els.length) return;
    function run(el) {
      var to = Number(el.getAttribute('data-count'));
      var dec = Number(el.getAttribute('data-dec') || 0);
      var pre = el.getAttribute('data-prefix') || '';
      var fmt = function (v) {
        return pre + v.toLocaleString('en-US', { minimumFractionDigits: dec, maximumFractionDigits: dec });
      };
      if (still()) { el.textContent = fmt(to); return; }
      var t0 = 0;
      function frame(now) {
        if (!t0) t0 = now;
        var t = Math.min((now - t0) / 1800, 1);
        el.textContent = fmt(to * easeOut(t));
        if (t < 1) window.requestAnimationFrame(frame);
      }
      el.textContent = fmt(0);
      window.requestAnimationFrame(frame);
    }
    if (!hasIO || still()) return; // the HTML already holds the final numbers
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { io.unobserve(e.target); run(e.target); }
      });
    }, { threshold: 0.5 });
    els.forEach(function (el) { io.observe(el); });
  }

  /* ---------- legal pages: table of contents follows the section in view ---------- */
  function toc() {
    var box = $('.toc');
    if (!box) return;
    var det = $('details', box);
    var wide = window.matchMedia('(min-width: 960px)');
    var links = $$('a[href^="#"]', box);
    if (det && !wide.matches) det.open = false;
    links.forEach(function (a) {
      a.addEventListener('click', function () { if (det && !wide.matches) det.open = false; });
    });
    if (!hasIO) return;
    var byId = {};
    links.forEach(function (a) { byId[a.getAttribute('href').slice(1)] = a; });
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        links.forEach(function (a) { a.classList.remove('on'); a.removeAttribute('aria-current'); });
        var a = byId[e.target.id];
        if (a) { a.classList.add('on'); a.setAttribute('aria-current', 'location'); }
      });
    }, { rootMargin: '-80px 0px -70% 0px' });
    Object.keys(byId).forEach(function (id) { var s = document.getElementById(id); if (s) io.observe(s); });
  }

  hero();
  phone();
  counters();
  toc();
  $$('[data-play]').forEach(function (el) {
    if (!watchers.some(function (w) { return w.el === el; })) watch(el);
  });
})();
