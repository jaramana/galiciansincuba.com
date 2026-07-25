/* ============================================================================
   THE GALICIANS IN CUBA — scripts.js

   1. Language        (EN / GL, persisted; html[data-lang] drives the CSS)
   2. Hamburger overlay
   3. Sticky scenes   (pin background, cross-fade frames as panels scroll)
   4. Scroll reveal
   5. Active nav link
   6. Charts          (canvas: passage prices, slave trade, introductions)
   7. Escolas map     (see map-escolas.js — loads partidos_comprimido.geojson
                       over HTTP; it will not render from a file:// preview)
   ========================================================================== */

/* ============================================================
   1. LANGUAGE
   ============================================================ */
(function () {
  var LANGS = ['en', 'gl'];
  var STORE = 'galicians-lang';

  // osgalegosencuba.com, if it is ever pointed here, defaults to Galician
  var defaultLang = /osgalegos/.test(location.hostname) ? 'gl' : 'en';
  var saved;
  try { saved = localStorage.getItem(STORE); } catch (e) { saved = null; }

  function setLang(lang) {
    if (LANGS.indexOf(lang) < 0) lang = 'en';
    document.documentElement.setAttribute('data-lang', lang);
    document.documentElement.setAttribute('lang', lang);
    try { localStorage.setItem(STORE, lang); } catch (e) {}
    document.querySelectorAll('.lang-toggle button').forEach(function (btn) {
      btn.classList.toggle('active', btn.getAttribute('data-lang') === lang);
    });
    // charts carry translated tooltips and are redrawn on switch
    window.dispatchEvent(new Event('langchange'));
  }

  document.querySelectorAll('.lang-toggle button').forEach(function (btn) {
    btn.addEventListener('click', function () {
      setLang(btn.getAttribute('data-lang'));
    });
  });

  setLang(saved || defaultLang);
})();

/* ============================================================
   2. HAMBURGER OVERLAY
   ============================================================ */
(function () {
  var hamburger = document.querySelector('.hamburger');
  var overlay   = document.querySelector('.nav-overlay');
  if (!hamburger || !overlay) return;

  function close() {
    overlay.classList.remove('open');
    hamburger.classList.remove('open');
    document.body.style.overflow = '';
  }

  hamburger.addEventListener('click', function () {
    var open = overlay.classList.toggle('open');
    hamburger.classList.toggle('open', open);
    document.body.style.overflow = open ? 'hidden' : '';
  });

  overlay.querySelectorAll('a').forEach(function (link) {
    link.addEventListener('click', close);
  });

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') close();
  });
})();

/* ============================================================
   3. STICKY SCENES
   Each panel names the frame it wants via data-frame. As a panel
   passes the middle of the viewport its frame becomes the active
   one; every frame up to it stays opaque so the cross-fade never
   flashes through to the black backdrop.
   ============================================================ */
(function () {
  var scenes = [].map.call(document.querySelectorAll('.sticky-scene'), function (scene) {
    return {
      el:     scene,
      frames: [].slice.call(scene.querySelectorAll('.frames img')),
      panels: [].slice.call(scene.querySelectorAll('.sticky-panels > .sticky-panel'))
    };
  }).filter(function (s) { return s.panels.length; });

  if (!scenes.length) return;

  function update() {
    var mid = window.innerHeight * 0.5;

    scenes.forEach(function (scene) {
      var current = 0;

      scene.panels.forEach(function (panel, i) {
        var box = panel.getBoundingClientRect();
        if (box.top <= mid) {
          current = parseInt(panel.getAttribute('data-frame'), 10);
          if (isNaN(current)) current = i;
        }
      });

      scene.el.setAttribute('data-frame', current);
      scene.frames.forEach(function (img, i) {
        img.classList.toggle('is-active', i <= current);
      });
    });
  }

  var ticking = false;
  function onScroll() {
    if (ticking) return;
    ticking = true;
    window.requestAnimationFrame(function () {
      update();
      ticking = false;
    });
  }

  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll);
  update();
})();

/* ============================================================
   4. SCROLL REVEAL
   ============================================================ */
(function () {
  var els = document.querySelectorAll('.reveal');
  if (!els.length) return;

  if (!('IntersectionObserver' in window)) {
    els.forEach(function (el) { el.classList.add('visible'); });
    return;
  }

  var observer = new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      if (entry.isIntersecting) {
        entry.target.classList.add('visible');
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: 0.07 });

  els.forEach(function (el) { observer.observe(el); });
})();

/* ============================================================
   5. ACTIVE NAV LINK
   ============================================================ */
(function () {
  var links = [].slice.call(document.querySelectorAll('.nav-links a[href^="#"]'));
  if (!links.length) return;

  var sections = links.map(function (link) {
    return { link: link, el: document.querySelector(link.getAttribute('href')) };
  }).filter(function (s) { return s.el; });

  function update() {
    var pos = window.scrollY + window.innerHeight * 0.35;
    var active = null;

    sections.forEach(function (item) {
      if (item.el.offsetTop <= pos) active = item;
    });

    sections.forEach(function (item) {
      item.link.classList.toggle('active', item === active);
    });
  }

  var ticking = false;
  window.addEventListener('scroll', function () {
    if (ticking) return;
    ticking = true;
    window.requestAnimationFrame(function () { update(); ticking = false; });
  }, { passive: true });
  update();
})();

/* ============================================================
   6. CHARTS
   Drawn on canvas so they stay crisp on retina. Colours are read
   from the CSS custom properties, so restyling the site by editing
   :root restyles the charts too.
   ============================================================ */
(function () {
  var css = getComputedStyle(document.documentElement);
  var ACCENT = (css.getPropertyValue('--accent') || '#6fae95').trim();
  var DIM    = 'rgba(154, 167, 159, 0.5)';   /* --text-dim, faded */
  var GRID   = 'rgba(255, 255, 255, 0.05)';
  var LABEL  = 'rgba(231, 233, 227, 0.38)';

  function lang() {
    return document.documentElement.getAttribute('data-lang') === 'gl' ? 'gl' : 'en';
  }

  /* tooltips are position:fixed, so they take viewport coordinates */
  function showTip(tip, e, text) {
    tip.textContent = text;
    tip.style.opacity = '1';
    tip.style.left = (e.clientX + 14) + 'px';
    tip.style.top  = (e.clientY - 34) + 'px';
  }

  function sizeCanvas(canvas, ctx, ratio) {
    var W = canvas.offsetWidth;
    var H = Math.round(W * (ratio || 0.55));
    var dpr = window.devicePixelRatio || 1;
    canvas.width  = W * dpr;
    canvas.height = H * dpr;
    canvas.style.height = H + 'px';
    ctx.scale(dpr, dpr);            /* setting .width resets the transform */
    return { W: W, H: H };
  }

  function gridAndTicks(ctx, W, PAD, chartW, chartH, ticks, max) {
    ctx.font        = (W * 0.018) + 'px "Space Mono", monospace';
    ctx.fillStyle   = LABEL;
    ctx.strokeStyle = GRID;
    ctx.lineWidth   = 1;
    ctx.textAlign   = 'right';
    ticks.forEach(function (t) {
      var y = PAD.top + chartH - (t / max) * chartH;
      ctx.beginPath();
      ctx.moveTo(PAD.left, y);
      ctx.lineTo(PAD.left + chartW, y);
      ctx.stroke();
      ctx.fillText(t.toLocaleString(), PAD.left - 8, y + 4);
    });
  }

  /* ---------- paired bar chart (used twice) ---------- */
  function barChart(opts) {
    var canvas  = document.getElementById(opts.canvas);
    var tooltip = document.getElementById(opts.tooltip);
    if (!canvas || !tooltip) return;

    var ctx  = canvas.getContext('2d');
    var PAD  = opts.pad || { top: 20, right: 20, bottom: 40, left: 52 };
    var MAX  = opts.max;
    var data = opts.data;

    function draw() {
      var size = sizeCanvas(canvas, ctx);
      var W = size.W, H = size.H;
      var chartW = W - PAD.left - PAD.right;
      var chartH = H - PAD.top - PAD.bottom;

      gridAndTicks(ctx, W, PAD, chartW, chartH, opts.ticks, MAX);

      var groupW = chartW / data.length;
      var barW   = groupW * 0.28;
      var gap    = groupW * 0.06;

      data.forEach(function (d, i) {
        var x = PAD.left + i * groupW + groupW * 0.12;

        var hA = (d[opts.keyA] / MAX) * chartH;
        ctx.fillStyle = DIM;
        ctx.fillRect(x, PAD.top + chartH - hA, barW, hA);

        var hB = (d[opts.keyB] / MAX) * chartH;
        ctx.fillStyle = ACCENT;
        ctx.fillRect(x + barW + gap, PAD.top + chartH - hB, barW, hB);

        ctx.fillStyle = LABEL;
        ctx.textAlign = 'center';
        ctx.font      = (W * 0.016) + 'px "Space Mono", monospace';
        ctx.fillText(d.year, x + barW + gap / 2, PAD.top + chartH + 18);
      });

      canvas._regions = data.map(function (d, i) {
        return {
          d: d,
          x: PAD.left + i * groupW + groupW * 0.12,
          barW: barW, gap: gap, chartH: chartH
        };
      });
    }

    draw();
    window.addEventListener('resize', draw);

    canvas.addEventListener('mousemove', function (e) {
      var rect = canvas.getBoundingClientRect();
      var mx = e.clientX - rect.left;
      var my = e.clientY - rect.top;
      var found = null;
      var L = lang();

      (canvas._regions || []).forEach(function (r) {
        var yBase = PAD.top + r.chartH;
        var x1A = r.x, x2A = r.x + r.barW;
        var x1B = r.x + r.barW + r.gap, x2B = x1B + r.barW;

        if (mx >= x1A && mx <= x2A) {
          var hA = (r.d[opts.keyA] / MAX) * r.chartH;
          if (my >= yBase - hA && my <= yBase) {
            found = { year: r.d.year, label: opts.labelA[L], val: r.d[opts.keyA] };
          }
        }
        if (mx >= x1B && mx <= x2B) {
          var hB = (r.d[opts.keyB] / MAX) * r.chartH;
          if (my >= yBase - hB && my <= yBase) {
            found = { year: r.d.year, label: opts.labelB[L], val: r.d[opts.keyB] };
          }
        }
      });

      if (found) {
        showTip(tooltip, e, found.year + ' · ' + found.label + ': ' +
                            opts.format(found.val, L));
      } else {
        tooltip.style.opacity = '0';
      }
    });

    canvas.addEventListener('mouseleave', function () { tooltip.style.opacity = '0'; });
  }

  /* ---------- CHART 1 — passage prices to Havana, in pesetas ---------- */
  barChart({
    canvas: 'passageChart',
    tooltip: 'passageTooltip',
    max: 650,
    ticks: [0, 100, 200, 300, 400, 500, 600],
    keyA: 'canarias', keyB: 'galiza',
    labelA: { en: 'From Canarias', gl: 'Desde Canarias' },
    labelB: { en: 'From Galicia',  gl: 'Desde Galiza' },
    format: function (v) { return v + ' ptas.'; },
    data: [
      { year: 1855, canarias: 120, galiza: 140 },
      { year: 1860, canarias:  80, galiza: 140 },
      { year: 1862, canarias: 170, galiza: 250 },
      { year: 1876, canarias:  95, galiza: 175 },
      { year: 1879, canarias:  90, galiza: 170 },
      { year: 1880, canarias:  80, galiza: 175 },
      { year: 1900, canarias:  80, galiza: 170 },
      { year: 1906, canarias:  80, galiza: 190 },
      { year: 1912, canarias:  95, galiza: 205 },
      { year: 1914, canarias: 160, galiza: 215 },
      { year: 1920, canarias: 390, galiza: 490 },
      { year: 1922, canarias: 475, galiza: 585 }
    ]
  });

  /* ---------- CHART 2 — Galician slaving voyages, 1816–1820 ---------- */
  barChart({
    canvas: 'slaveTradeChart',
    tooltip: 'slaveTradeTooltip',
    max: 3000,
    ticks: [0, 500, 1000, 1500, 2000, 2500, 3000],
    pad: { top: 20, right: 20, bottom: 40, left: 58 },
    keyA: 'toneladas', keyB: 'escravos',
    labelA: { en: 'Tonnage',         gl: 'Toneladas' },
    labelB: { en: 'People enslaved', gl: 'Persoas escravizadas' },
    format: function (v) { return v.toLocaleString(); },
    data: [
      { year: 1816, toneladas: 2000, escravos: 2600 },
      { year: 1817, toneladas:  600, escravos:  700 },
      { year: 1818, toneladas: 1350, escravos: 1680 },
      { year: 1819, toneladas:  750, escravos: 1000 },
      { year: 1820, toneladas:  730, escravos:  960 }
    ]
  });

  /* ---------- CHART 3 — enslaved people landed in Cuba, 1821–1852 ---------- */
  (function () {
    var canvas  = document.getElementById('introChart');
    var tooltip = document.getElementById('introTooltip');
    if (!canvas || !tooltip) return;

    var ctx = canvas.getContext('2d');
    var PAD = { top: 20, right: 20, bottom: 40, left: 48 };
    var MAX = 25;
    var data = [
      { year: 1821, galician:  4, spanish: 1 }, { year: 1822, galician:  2, spanish: 1 },
      { year: 1824, galician:  6, spanish: 1 }, { year: 1825, galician:  2, spanish: 1 },
      { year: 1827, galician:  2, spanish: 1 }, { year: 1828, galician: 11, spanish: 1 },
      { year: 1830, galician: 13, spanish: 1 }, { year: 1831, galician: 13, spanish: 1 },
      { year: 1833, galician: 13, spanish: 2 }, { year: 1834, galician: 14, spanish: 2 },
      { year: 1836, galician: 16, spanish: 1 }, { year: 1839, galician: 23, spanish: 1 },
      { year: 1840, galician: 20, spanish: 1 }, { year: 1841, galician: 23, spanish: 1 },
      { year: 1842, galician: 19, spanish: 4 }, { year: 1843, galician: 18, spanish: 1 },
      { year: 1845, galician: 13, spanish: 2 }, { year: 1846, galician:  9, spanish: 2 },
      { year: 1848, galician:  2, spanish: 2 }, { year: 1849, galician:  2, spanish: 2 },
      { year: 1850, galician:  4, spanish: 2 }, { year: 1851, galician:  8, spanish: 4 },
      { year: 1852, galician:  5, spanish: 5 }
    ];

    function draw() {
      var size = sizeCanvas(canvas, ctx);
      var W = size.W, H = size.H;
      var chartW = W - PAD.left - PAD.right;
      var chartH = H - PAD.top - PAD.bottom;

      gridAndTicks(ctx, W, PAD, chartW, chartH, [0, 5, 10, 15, 20, 25], MAX);

      var minYear = data[0].year;
      var maxYear = data[data.length - 1].year;
      var xPos = function (yr)  { return PAD.left + ((yr - minYear) / (maxYear - minYear)) * chartW; };
      var yPos = function (val) { return PAD.top + chartH - (val / MAX) * chartH; };

      ctx.fillStyle = LABEL;
      ctx.textAlign = 'center';
      ctx.font      = (W * 0.016) + 'px "Space Mono", monospace';
      [1821, 1824, 1827, 1830, 1833, 1836, 1839, 1842, 1845, 1848, 1851].forEach(function (yr) {
        ctx.fillText(yr, xPos(yr), PAD.top + chartH + 18);
      });

      function line(key, color, dashed) {
        ctx.beginPath();
        ctx.strokeStyle = color;
        ctx.lineWidth = 1.5;
        ctx.setLineDash(dashed ? [4, 4] : []);
        data.forEach(function (d, i) {
          var x = xPos(d.year), y = yPos(d[key]);
          if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        });
        ctx.stroke();
        ctx.setLineDash([]);
      }

      function dots(key, color, filled) {
        data.forEach(function (d) {
          ctx.beginPath();
          ctx.arc(xPos(d.year), yPos(d[key]), W * 0.005, 0, Math.PI * 2);
          if (filled) { ctx.fillStyle = color; ctx.fill(); }
          else { ctx.strokeStyle = color; ctx.lineWidth = 1.5; ctx.stroke(); }
        });
      }

      line('spanish',  DIM,    true);
      line('galician', ACCENT, false);
      dots('spanish',  DIM,    false);
      dots('galician', ACCENT, true);

      canvas._points = data.map(function (d) {
        return { d: d, x: xPos(d.year), gy: yPos(d.galician), sy: yPos(d.spanish) };
      });
    }

    draw();
    window.addEventListener('resize', draw);

    canvas.addEventListener('mousemove', function (e) {
      var rect = canvas.getBoundingClientRect();
      var mx = e.clientX - rect.left;
      var my = e.clientY - rect.top;
      var W  = canvas.offsetWidth;          /* was referenced out of scope before */
      var hit = W * 0.02;
      var L = lang();
      var found = null;

      (canvas._points || []).forEach(function (p) {
        if (Math.hypot(mx - p.x, my - p.gy) < hit) {
          found = {
            year: p.d.year, val: p.d.galician,
            label: L === 'gl' ? 'Compañías galegas' : 'Galician companies'
          };
        } else if (Math.hypot(mx - p.x, my - p.sy) < hit) {
          found = {
            year: p.d.year, val: p.d.spanish,
            label: L === 'gl' ? 'Outras compañías españolas' : 'Other Spanish companies'
          };
        }
      });

      if (found) {
        showTip(tooltip, e, found.year + ' · ' + found.label + ': ' +
                            (found.val * 1000).toLocaleString());
      } else {
        tooltip.style.opacity = '0';
      }
    });

    canvas.addEventListener('mouseleave', function () { tooltip.style.opacity = '0'; });
  })();
})();
