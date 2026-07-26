/**
 * map-escolas.js
 * Choropleth map: Nº de escolas catalogadas criadas pola emigración
 * nos distintos partidos xudiciais. Fonte: Antón Costa.
 *
 * Data from scan of original book figure. Districts use SEDE names
 * matching partidos_comprimido.geojson (CODPRO 15/27/32/36).
 *
 * TO ADJUST VALUES: Edit the `schools` property in SCHOOL_DATA below.
 * Colors will recalculate automatically from the new max value.
 *
 * NOTES ON HISTORICAL vs. GeoJSON DISTRICTS:
 *   - "Meira" (23 in scan) is not a separate district in this GeoJSON;
 *     the value is NOT merged into Vilalba — Vilalba keeps its own count (20).
 *   - "Ribadeo" (24 in scan) is not a separate district in this GeoJSON;
 *     the value is NOT merged into Mondoñedo — Mondoñedo keeps its own count (3).
 *   - "Pontedeume" (11 in scan) is not a separate district in this GeoJSON;
 *     the value is NOT merged into Betanzos — Betanzos keeps its own count (27).
 *   - If you obtain a historical GeoJSON with those three districts, add keys:
 *     'Meira': { schools: 23 }, 'Ribadeo': { schools: 24 }, 'Pontedeume': { schools: 11 }
 */

(function () {

  // ─── SCHOOL DATA ──────────────────────────────────────────────────────────
  // Key must match the SEDE field in the GeoJSON exactly.
  // Adjust `schools` freely — fill color updates automatically.
  const SCHOOL_DATA = {
    // ── A Coruña (CODPRO 15) ──────────────────────────────────────────────
    'Ferrol':           { schools: 20 },
    'Ortigueira':       { schools: 6  },
    'Betanzos':         { schools: 27 },
    'A Coruña':         { schools: 2  },
    'Carballo':         { schools: 3  },
    'Corcubión':        { schools: 5  },
    'Muros':            { schools: 5  },
    'Noia':             { schools: 6  },
    'Ordes':            { schools: 0  },
    'Padrón':           { schools: 5  },
    'Santiago de C.':   { schools: 2  },
    'Arzúa':            { schools: 0  },  // not in scan
    'Negreira':         { schools: 0  },  // not in scan
    'Ribeira':          { schools: 0  },  // not in scan
    // ── Lugo (CODPRO 27) ─────────────────────────────────────────────────
    'Viveiro':          { schools: 57 },  // highest in dataset
    'Vilalba':          { schools: 20 },
    'Mondoñedo':        { schools: 3  },
    'A Fonsagrada':     { schools: 2  },
    'Becerreá':         { schools: 2  },
    'Lugo':             { schools: 3  },
    'Sarria':           { schools: 8  },
    'Chantada':         { schools: 4  },
    'Monforte Lemos':   { schools: 2  },
    // ── Ourense (CODPRO 32) ──────────────────────────────────────────────
    'Carballiño':       { schools: 4  },  // "O Carbo" in scan
    'Celanova':         { schools: 3  },
    'Xinzo de Limia':   { schools: 0  },  // not in scan
    'Bande':            { schools: 0  },  // not in scan
    'Ribadavia':        { schools: 16 },
    'Ourense':          { schools: 1  },
    'Pobra de Trives':  { schools: 3  },  // "Pobra de Trives" in scan
    'Verín':            { schools: 3  },
    'Barco Valdeorras': { schools: 1  },
    // ── Pontevedra (CODPRO 36) ───────────────────────────────────────────
    'Cambados':         { schools: 8  },
    'Caldas de Reis':   { schools: 0  },  // not clearly legible in scan
    'Vilagarcía Arousa':{ schools: 0  },  // not in scan
    'A Estrada':        { schools: 13 },
    'Lalín':            { schools: 13 },
    'Pontevedra':       { schools: 3  },
    'Marín':            { schools: 0  },  // not in scan
    'Cangas':           { schools: 0  },  // not in scan
    'Redondela':        { schools: 4  },
    'Porriño':          { schools: 0  },  // not in scan
    'Ponteareas':       { schools: 0  },  // not in scan
    'Vigo':             { schools: 9  },
    'Tui':              { schools: 11 },
  };

  // ─── COLOR SCALE ──────────────────────────────────────────────────────────
  // Interpolates from near-black to the site accent green.
  // Districts with 0 schools get a distinct dark-gray.
  // COLOR_HIGH tracks --accent in styles.css, so restyling :root restyles the map.
  const COLOR_ZERO = '#1e1e1e';
  const COLOR_LOW  = '#0f1a17';   // very dark green-black for count=1
  const COLOR_HIGH = (getComputedStyle(document.documentElement)
                        .getPropertyValue('--accent') || '').trim() || '#6fae95';

  function hexToRgb(hex) {
    return [
      parseInt(hex.slice(1, 3), 16),
      parseInt(hex.slice(3, 5), 16),
      parseInt(hex.slice(5, 7), 16),
    ];
  }

  function interpolateColor(t) {
    const lo = hexToRgb(COLOR_LOW);
    const hi = hexToRgb(COLOR_HIGH);
    // Power curve so mid-range districts are visually distinct
    const p  = Math.pow(t, 0.55);
    const r  = Math.round(lo[0] + p * (hi[0] - lo[0]));
    const g  = Math.round(lo[1] + p * (hi[1] - lo[1]));
    const b  = Math.round(lo[2] + p * (hi[2] - lo[2]));
    return `rgb(${r},${g},${b})`;
  }

  const maxSchools = Math.max(
    ...Object.values(SCHOOL_DATA).map(d => d.schools)
  );

  function getColor(schools) {
    if (schools === 0) return COLOR_ZERO;
    return interpolateColor(schools / maxSchools);
  }

  // ─── PROJECTION ───────────────────────────────────────────────────────────
  // Equirectangular with cos(lat) stretch, scaled to fit SVG viewBox.
  const BOUNDS = { lonMin: -9.35, lonMax: -6.68, latMin: 41.75, latMax: 43.85 };
  const COS_LAT = Math.cos((42.8 * Math.PI) / 180);

  function project(lon, lat, W, H) {
    const lonSpan = (BOUNDS.lonMax - BOUNDS.lonMin) * COS_LAT;
    const latSpan = BOUNDS.latMax - BOUNDS.latMin;
    const aspect  = lonSpan / latSpan;

    let drawW = W, drawH = H, offX = 0, offY = 0;
    if (W / H > aspect) {
      drawW = H * aspect;
      offX  = (W - drawW) / 2;
    } else {
      drawH = W / aspect;
      offY  = (H - drawH) / 2;
    }

    const x = offX + ((lon - BOUNDS.lonMin) * COS_LAT / lonSpan) * drawW;
    const y = offY + ((BOUNDS.latMax - lat)  / latSpan) * drawH;
    return [x, y];
  }

  // ─── SVG PATH BUILDER ─────────────────────────────────────────────────────
  function ringToPath(ring, W, H) {
    return ring
      .map((c, i) => {
        const [x, y] = project(c[0], c[1], W, H);
        return (i === 0 ? 'M' : 'L') + x.toFixed(2) + ' ' + y.toFixed(2);
      })
      .join(' ') + ' Z';
  }

  function featureToD(feature, W, H) {
    const geom = feature.geometry;
    let d = '';
    if (geom.type === 'Polygon') {
      geom.coordinates.forEach(r => { d += ringToPath(r, W, H) + ' '; });
    } else if (geom.type === 'MultiPolygon') {
      geom.coordinates.forEach(poly =>
        poly.forEach(r => { d += ringToPath(r, W, H) + ' '; })
      );
    }
    return d.trim();
  }

  // ─── CENTROID ─────────────────────────────────────────────────────────────
  function ringCentroid(ring) {
    let cx = 0, cy = 0, area = 0;
    for (let i = 0; i < ring.length - 1; i++) {
      const [x0, y0] = ring[i];
      const [x1, y1] = ring[i + 1];
      const a = x0 * y1 - x1 * y0;
      area += a;
      cx   += (x0 + x1) * a;
      cy   += (y0 + y1) * a;
    }
    area /= 2;
    if (Math.abs(area) < 1e-10) {
      const lons = ring.map(c => c[0]);
      const lats = ring.map(c => c[1]);
      return [
        lons.reduce((a, b) => a + b, 0) / lons.length,
        lats.reduce((a, b) => a + b, 0) / lats.length,
      ];
    }
    return [cx / (6 * area), cy / (6 * area)];
  }

  function featureCentroid(feature) {
    const geom = feature.geometry;
    if (geom.type === 'Polygon') {
      return ringCentroid(geom.coordinates[0]);
    }
    // MultiPolygon: largest outer ring by point count
    let best = null, bestLen = 0;
    geom.coordinates.forEach(poly => {
      if (poly[0].length > bestLen) { best = poly[0]; bestLen = poly[0].length; }
    });
    return ringCentroid(best);
  }

  // ─── LIGHTEN FILL FOR HOVER ───────────────────────────────────────────────
  function lighten(fill, amt) {
    let r, g, b;
    if (fill.startsWith('#')) {
      [r, g, b] = hexToRgb(fill);
    } else {
      const m = fill.match(/rgb\((\d+),(\d+),(\d+)\)/);
      if (!m) return fill;
      [r, g, b] = [+m[1], +m[2], +m[3]];
    }
    return `rgb(${Math.min(255, Math.round(r + (255 - r) * amt))},${
      Math.min(255, Math.round(g + (255 - g) * amt))},${
      Math.min(255, Math.round(b + (255 - b) * amt))})`;
  }

  // ─── RENDER ───────────────────────────────────────────────────────────────
  function initMap(svgContainerId, geojsonPath) {
    const wrap = document.getElementById(svgContainerId);
    if (!wrap) return;

    const svgNS = 'http://www.w3.org/2000/svg';
    const W = 600, H = 640;  // extra height gives legend breathing room

    const svg = document.createElementNS(svgNS, 'svg');
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    svg.setAttribute('width', '100%');
    svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
    svg.style.display = 'block';
    wrap.appendChild(svg);

    // Gradient def (used by legend)
    const defs = document.createElementNS(svgNS, 'defs');
    const grad = document.createElementNS(svgNS, 'linearGradient');
    grad.setAttribute('id', 'escolas-ramp');
    [0, 0.25, 0.5, 0.75, 1].forEach(t => {
      const s = document.createElementNS(svgNS, 'stop');
      s.setAttribute('offset', `${t * 100}%`);
      s.setAttribute('stop-color', interpolateColor(t));
      grad.appendChild(s);
    });
    defs.appendChild(grad);
    svg.appendChild(defs);

    // Tooltip — appended to container so position: absolute works
    const container = wrap.closest('.chart-container') || wrap.parentElement;
    container.style.position = 'relative';
    const tooltip = document.createElement('div');
    tooltip.className = 'chart-tooltip';
    container.appendChild(tooltip);

    fetch(geojsonPath)
      .then(r => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json();
      })
      .then(geojson => {
        const galicia = geojson.features.filter(f =>
          ['15', '27', '32', '36'].includes(String(f.properties.CODPRO))
        );

        // ── Paths ────────────────────────────────────────────────────────
        galicia.forEach(feature => {
          const sede    = feature.properties.SEDE;
          const data    = SCHOOL_DATA[sede] || { schools: 0 };
          const schools = data.schools;
          const fill    = getColor(schools);
          const d       = featureToD(feature, W, H);

          const path = document.createElementNS(svgNS, 'path');
          path.setAttribute('d',            d);
          path.setAttribute('fill',         fill);
          path.setAttribute('stroke',       '#2a2a2a');
          path.setAttribute('stroke-width', '0.7');
          path.style.cursor     = 'pointer';
          path.style.transition = 'fill 0.12s';

          const hoverFill = schools === 0 ? '#2e2e2e' : lighten(fill, 0.22);

          function showTip(cx, cy) {
            const schoolLabel = schools === 1 ? '1 escola' : `${schools} escolas`;
            tooltip.innerHTML = `<strong>${sede}</strong><br>${schools === 0 ? '—' : schoolLabel}`;
            tooltip.style.opacity   = '1';
            tooltip.style.transform = '';
            const rect = container.getBoundingClientRect();
            let x = cx - rect.left + 14;
            let y = cy - rect.top  - 12;
            if (x + 155 > container.offsetWidth)  x -= 165;
            if (y + 48  > container.offsetHeight) y -= 52;
            if (y < 4) y = 4;
            tooltip.style.left = x + 'px';
            tooltip.style.top  = y + 'px';
          }

          path.addEventListener('mouseenter', () => path.setAttribute('fill', hoverFill));
          path.addEventListener('mouseleave', () => {
            path.setAttribute('fill', fill);
            tooltip.style.opacity = '0';
          });
          path.addEventListener('mousemove', e => showTip(e.clientX, e.clientY));

          // Touch
          path.addEventListener('touchstart', e => {
            e.preventDefault();
            const t0 = e.touches[0];
            showTip(t0.clientX, t0.clientY);
            // center it for small screens
            tooltip.style.left      = '50%';
            tooltip.style.top       = '8px';
            tooltip.style.transform = 'translateX(-50%)';
          }, { passive: false });
          path.addEventListener('touchend', () => {
            setTimeout(() => {
              tooltip.style.opacity   = '0';
              tooltip.style.transform = '';
            }, 2000);
          });

          svg.appendChild(path);

          // ── District count label ────────────────────────────────────
          if (schools > 0) {
            const [cLon, cLat] = featureCentroid(feature);
            const [cx, cy]     = project(cLon, cLat, W, H);

            const txt = document.createElementNS(svgNS, 'text');
            txt.setAttribute('x',              cx.toFixed(1));
            txt.setAttribute('y',              (cy + 3.5).toFixed(1));
            txt.setAttribute('text-anchor',    'middle');
            txt.setAttribute('font-family',    "'Space Mono', monospace");
            txt.setAttribute('font-size',      '12');
            txt.setAttribute('font-weight',    '700');
            // Dark text on bright fills, light on dark fills
            txt.setAttribute('fill',           schools >= 30 ? '#0a0a0a' : 'rgba(240,236,228,0.88)');
            txt.setAttribute('pointer-events', 'none');
            txt.textContent = String(schools);
            svg.appendChild(txt);
          }
        });

        // ── Legend ───────────────────────────────────────────────────────
        // To adjust: SWATCH_H = swatch height, FONT = label font size
        const SWATCH_H = 16;
        const FONT     = 12;
        // LY sits 50px below the bottom of the projected map area (~540px)
        const LX = 14, LY = 600;  // was 555
        const lg = document.createElementNS(svgNS, 'g');
        lg.setAttribute('transform', `translate(${LX},${LY})`);

        // Zero swatch
        const r0 = document.createElementNS(svgNS, 'rect');
        r0.setAttribute('width', '28');
        r0.setAttribute('height', String(SWATCH_H));
        r0.setAttribute('fill', COLOR_ZERO);
        r0.setAttribute('stroke', '#333');
        r0.setAttribute('stroke-width', '0.5');
        lg.appendChild(r0);
        // Label centered vertically on swatch
        const noData = document.documentElement.getAttribute('data-lang') === 'gl'
                        ? 'Sen datos' : 'No data';
        addText(lg, svgNS, 36, SWATCH_H * 0.76, noData, FONT, 'rgba(240,236,228,0.4)');

        // Gradient ramp
        const rRamp = document.createElementNS(svgNS, 'rect');
        rRamp.setAttribute('x', '110');
        rRamp.setAttribute('width', '120');
        rRamp.setAttribute('height', String(SWATCH_H));
        rRamp.setAttribute('fill', 'url(#escolas-ramp)');
        rRamp.setAttribute('stroke', '#333');
        rRamp.setAttribute('stroke-width', '0.5');
        lg.appendChild(rRamp);
        // Min / max labels below the ramp
        addText(lg, svgNS, 110, SWATCH_H + FONT + 3, '1',                FONT, 'rgba(240,236,228,0.4)');
        addText(lg, svgNS, 230, SWATCH_H + FONT + 3, String(maxSchools), FONT, 'rgba(240,236,228,0.4)', 'end');

        svg.appendChild(lg);
      })
      .catch(err => {
        console.error('map-escolas:', err);
        wrap.innerHTML = '<p style="font-family:monospace;font-size:0.65rem;color:rgba(240,236,228,0.35);padding:1rem 0;">Map unavailable — GeoJSON not found.</p>';
      });
  }

  function addText(parent, ns, x, y, str, size, fill, anchor) {
    const t = document.createElementNS(ns, 'text');
    t.setAttribute('x', x); t.setAttribute('y', y);
    t.setAttribute('font-family', "'Space Mono', monospace");
    t.setAttribute('font-size', size);
    t.setAttribute('fill', fill);
    if (anchor) t.setAttribute('text-anchor', anchor);
    t.textContent = str;
    parent.appendChild(t);
  }

  // ─── BOOT ─────────────────────────────────────────────────────────────────
  // The GeoJSON file must be served from the same origin.
  // Default path assumes it sits at the site root alongside index.html.
  // Change the second argument if you move it, e.g. 'assets/partidos_comprimido.geojson'
  function boot() {
    initMap('escolas-map-svg', 'partidos_comprimido.geojson');
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }

})();