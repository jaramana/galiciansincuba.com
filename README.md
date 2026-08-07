# Os Galegos en Cuba — galiciansincuba.com

A visual essay on Galician emigration to Cuba, based on Xan Fraga Rodríguez,
*Emigración e Historia Contemporánea. Galiza-Cuba* (A Coruña: AS-PG, 1994).

## Background

This site is a companion to [arabsincuba.com](https://arabsincuba.com). Both
sites share the same structure and typography, with a different accent
colour for each.

The site tells the history of Galician emigration to Cuba, in English and
Galician.

## Tools used

Vanilla HTML, CSS, and JavaScript. Claude for development.

## Repository layout

- `index.html` — the full single-page site, in English and Galician
- `styles.css` — styles. Design tokens live in `:root` at the top.
- `scripts.js` — language toggle, sticky scenes, scroll reveal, canvas charts
- `map-escolas.js` + `partidos_comprimido.geojson` — the judicial-district
  choropleth of emigrant-funded schools
- `assets/` — images and media

## Usage

`map-escolas.js` fetches the GeoJSON file, which browsers block over
`file://`. Serve the folder instead:

```bash
python3 -m http.server 8000
```

Everything else, including the sticky scenes and the canvas charts, works
from a plain file open.

Bump the `?v=N` query strings on `styles.css` and `scripts.js` in
`index.html` after editing them. Otherwise browsers may serve a cached copy.

## Hosting

Served via GitHub Pages from the repository root, on the custom domain
`galiciansincuba.com` (see `CNAME`).

## Notes

Unused images, the book scans, and the pre-restructure draft live in
`../source-archive/`, deliberately outside this repository. Galician
translation review notes are in `../claude/GALICIAN-REVIEW.md`.
