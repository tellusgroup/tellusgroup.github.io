/* Tellus Group Software: hero section sketch, index preview, scroll reveal. No dependencies. */
(function () {
  'use strict';
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var css = getComputedStyle(document.documentElement);
  function token(name) { return css.getPropertyValue(name).trim(); }

  /* ---------- hero: a soil section that meshes itself ---------- */
  var cv = document.getElementById('section');
  var nameEl = document.getElementById('stage-name');
  var infoEl = document.getElementById('stage-info');
  var replay = document.getElementById('replay');
  if (cv && cv.getContext) {
    var ctx = cv.getContext('2d');
    var C = { line: token('--line'), strong: token('--line-strong'), ink: token('--ink'), muted: token('--ink-subtle'), accent: token('--accent'), surface: token('--surface') };
    var W = 0, H = 0, NX = 0, NY = 0, t0 = 0, raf = 0, lastStage = '';
    var DUR = 9000;

    function size() {
      var r = cv.getBoundingClientRect();
      var dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = r.width; H = r.height;
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      NX = Math.max(14, Math.round(W / 34));
      NY = Math.max(6, Math.round(H * 0.56 / 30));
    }
    function clamp(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }
    function ease(x) { x = clamp(x); return 1 - Math.pow(1 - x, 3); }
    function ph(p, a, b) { return ease((p - a) / (b - a)); }

    // geometry in section coordinates: x in 0..1, depth z in 0..1 below the ground surface
    function ground(x) { return H * 0.36 + Math.sin(x * 5.2) * H * 0.006; }
    function settle(x, z, load) {
      var bowl = Math.exp(-Math.pow((x - 0.64) / 0.2, 2));
      return load * bowl * Math.pow(1 - z, 1.6);
    }
    function node(i, j, load) {
      var x = i / NX, z = j / NY;
      var gy = ground(x), bottom = H - 2;
      var s = settle(x, z, load);
      var heave = load * 0.18 * Math.exp(-Math.pow((x - 0.64) / 0.42, 2)) * (x - 0.64) * (1 - z);
      return { x: x * W + heave * W * 0.16, y: gy + (bottom - gy) * z + s * H * 0.085, s: s };
    }

    function draw(p) {
      ctx.clearRect(0, 0, W, H);
      var pLayers = ph(p, 0.0, 0.2), pMesh = ph(p, 0.16, 0.5), pLift1 = ph(p, 0.48, 0.66), pLift2 = ph(p, 0.68, 0.86);
      var load = 0.55 * pLift1 + 0.45 * pLift2;
      var i, j, a, b, c, d;

      // contours first, as filled triangles
      if (load > 0) {
        for (j = 0; j < NY; j++) for (i = 0; i < NX; i++) {
          a = node(i, j, load); b = node(i + 1, j, load); c = node(i, j + 1, load); d = node(i + 1, j + 1, load);
          tri(a, b, c, (a.s + b.s + c.s) / 3); tri(b, d, c, (b.s + d.s + c.s) / 3);
        }
      }
      // mesh, revealed left to right
      ctx.lineWidth = 1; ctx.strokeStyle = C.strong; ctx.globalAlpha = 0.75;
      ctx.beginPath();
      var cut = pMesh * (NX + 1);
      for (j = 0; j <= NY; j++) for (i = 0; i < NX; i++) {
        if (i + 1 > cut) continue;
        a = node(i, j, load); b = node(i + 1, j, load);
        ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y);
        if (j < NY) {
          c = node(i, j + 1, load); d = node(i + 1, j + 1, load);
          ctx.moveTo(a.x, a.y); ctx.lineTo(c.x, c.y);
          ctx.moveTo(b.x, b.y); ctx.lineTo(c.x, c.y);
          if (i + 1 === NX) { ctx.moveTo(b.x, b.y); ctx.lineTo(d.x, d.y); }
        }
      }
      ctx.stroke(); ctx.globalAlpha = 1;

      // layer boundaries on mesh rows, drawn as the first step
      var rows = [0, Math.round(NY * 0.34), Math.round(NY * 0.7)];
      ctx.strokeStyle = C.ink; ctx.lineWidth = 1.5;
      rows.forEach(function (r, k) {
        var upto = Math.floor(clamp(pLayers * 1.3 - k * 0.15) * NX);
        ctx.beginPath();
        for (i = 0; i <= upto; i++) { a = node(i, r, load); if (i === 0) ctx.moveTo(a.x, a.y); else ctx.lineTo(a.x, a.y); }
        ctx.stroke();
      });

      // embankment in two lifts, sitting on the settled surface
      if (pLift1 > 0) lift(0.47, 0.81, 0.11, pLift1, load, 0);
      if (pLift2 > 0) lift(0.53, 0.75, 0.085, pLift2, load, 0.11);

      // dimension tick for the largest settlement
      if (load > 0.05) {
        var top = node(Math.round(NX * 0.64), 0, load), ref = node(Math.round(NX * 0.64), 0, 0);
        ctx.strokeStyle = C.accent; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(W * 0.9, ref.y); ctx.lineTo(W * 0.94, ref.y); ctx.moveTo(W * 0.9, top.y); ctx.lineTo(W * 0.94, top.y);
        ctx.moveTo(W * 0.92, ref.y); ctx.lineTo(W * 0.92, top.y); ctx.stroke();
      }

      var stage = p < 0.16 ? 'Layers' : p < 0.48 ? 'Mesh' : p < 0.67 ? 'Lift 1' : p < 0.87 ? 'Lift 2' : 'Settled';
      if (stage !== lastStage) {
        lastStage = stage; nameEl.textContent = stage;
        infoEl.textContent = stage === 'Layers' ? '3 soil layers' : (NX * NY * 2) + ' triangles';
      }
    }
    function tri(a, b, c, s) {
      if (s < 0.02) return;
      ctx.globalAlpha = Math.min(0.85, s * 1.25);
      ctx.fillStyle = C.accent;
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.lineTo(c.x, c.y); ctx.closePath(); ctx.fill();
      ctx.globalAlpha = 1;
    }
    function lift(x0, x1, h, grow, load, base) {
      var n = 24, k, x, g, pts = [];
      for (k = 0; k <= n; k++) {
        x = x0 + (x1 - x0) * k / n;
        g = ground(x) + settle(x, 0, load) * H * 0.085 - base * H;
        pts.push([x * W, g]);
      }
      var slope = (x1 - x0) * 0.16 * W, hh = h * H * grow;
      ctx.beginPath();
      ctx.moveTo(pts[0][0], pts[0][1]);
      for (k = 1; k <= n; k++) ctx.lineTo(pts[k][0], pts[k][1]);
      ctx.lineTo(pts[n][0] - slope, pts[n][1] - hh);
      ctx.lineTo(pts[0][0] + slope, pts[0][1] - hh);
      ctx.closePath();
      ctx.fillStyle = C.surface; ctx.fill();
      ctx.strokeStyle = C.ink; ctx.lineWidth = 1.5; ctx.stroke();
    }

    function frame(now) {
      if (!t0) t0 = now;
      var p = (now - t0) / DUR;
      draw(Math.min(p, 1));
      if (p < 1) raf = requestAnimationFrame(frame); else raf = 0;
    }
    function play() {
      cancelAnimationFrame(raf); t0 = 0; lastStage = '';
      if (reduce) draw(1); else raf = requestAnimationFrame(frame);
    }
    size(); draw(1);
    var seen = false;
    if ('IntersectionObserver' in window && !reduce) {
      new IntersectionObserver(function (es, o) {
        if (es[0].isIntersecting && !seen) { seen = true; play(); o.disconnect(); }
      }, { threshold: 0.25 }).observe(cv);
    }
    var rt;
    window.addEventListener('resize', function () {
      clearTimeout(rt);
      rt = setTimeout(function () { size(); if (!raf) { lastStage = ''; draw(1); } }, 120);
    });
    if (replay) replay.addEventListener('click', play);
  }

  /* ---------- index: preview pane follows hover and focus ---------- */
  var frameEl = document.getElementById('preview-frame');
  var rows = Array.prototype.slice.call(document.querySelectorAll('.row[data-key]'));
  if (frameEl && rows.length) {
    var imgs = {}, pName = document.getElementById('preview-name'), pNo = document.getElementById('preview-no');
    var wide = window.matchMedia('(min-width: 65rem)');
    function ensure(key) {
      if (imgs[key]) return imgs[key];
      var im = new Image(); im.alt = ''; im.src = 'img/' + key + '.jpg';
      frameEl.appendChild(im); imgs[key] = im; return im;
    }
    function show(row) {
      if (!wide.matches) return;
      var key = row.getAttribute('data-key'), im = ensure(key);
      rows.forEach(function (r) { r.classList.toggle('is-on', r === row); });
      Object.keys(imgs).forEach(function (k) { imgs[k].classList.toggle('is-on', k === key); });
      pName.textContent = row.querySelector('.name').textContent;
      pNo.textContent = row.querySelector('.no').textContent + ' / ' + rows.length;
      void im.offsetWidth;
    }
    rows.forEach(function (r) {
      r.addEventListener('mouseenter', function () { show(r); });
      r.addEventListener('focus', function () { show(r); });
    });
    function init() { if (wide.matches) show(rows[0]); else rows.forEach(function (r) { r.classList.remove('is-on'); }); }
    init();
    if (wide.addEventListener) wide.addEventListener('change', init);
  }

  /* ---------- reveal on scroll ---------- */
  var rv = Array.prototype.slice.call(document.querySelectorAll('.rv'));
  if (!('IntersectionObserver' in window) || reduce) {
    rv.forEach(function (el) { el.classList.add('in'); });
  } else {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
    }, { rootMargin: '0px 0px -8% 0px' });
    rv.forEach(function (el) { io.observe(el); });
  }

  /* ---------- nav: mark the section in view ---------- */
  var links = Array.prototype.slice.call(document.querySelectorAll('.nav a'));
  if ('IntersectionObserver' in window && links.length) {
    var so = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (!e.isIntersecting) return;
        links.forEach(function (l) {
          if (l.getAttribute('href') === '#' + e.target.id) l.setAttribute('aria-current', 'true');
          else l.removeAttribute('aria-current');
        });
      });
    }, { rootMargin: '-40% 0px -55% 0px' });
    ['together', 'programs', 'method', 'evidence', 'contact'].forEach(function (id) {
      var s = document.getElementById(id); if (s) so.observe(s);
    });
  }
})();
