# Os Galegos en Cuba — galiciansincuba.com

A visual essay on Galician emigration to Cuba, built on Xan Fraga Rodríguez,
*Emigración e Historia Contemporánea. Galiza-Cuba* (A Coruña: AS-PG, 1994).

Companion site to [arabsincuba.com](https://arabsincuba.com) — same structure
and typography, different accent colour.

## Structure

- `index.html` — the full single-page site, English and Galician
- `styles.css` — styles; design tokens live in `:root` at the top
- `scripts.js` — language toggle, sticky scenes, scroll reveal, canvas charts
- `map-escolas.js` + `partidos_comprimido.geojson` — the judicial-district
  choropleth of emigrant-funded schools
- `assets/` — images and media

## Local preview

`map-escolas.js` fetches the GeoJSON, which browsers block over `file://`.
Serve the folder instead:

```bash
python3 -m http.server 8000
```

Everything else, including the sticky scenes and the canvas charts, works
from a plain file open.

## Hosting

Served via GitHub Pages from the repository root on the custom domain
`galiciansincuba.com` (see `CNAME`).

## Notes

- Bump the `?v=N` query strings on `styles.css` / `scripts.js` in `index.html`
  when you edit them, or cached copies will be served.
- Unused images, the book scans and the pre-restructure draft live in
  `../source-archive/`, deliberately outside this repository.
- Galician translation review notes: `../claude/GALICIAN-REVIEW.md`.
