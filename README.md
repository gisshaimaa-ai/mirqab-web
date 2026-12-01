# المِرقاب | Al Mirqab — GeoAI wadi monitoring for the UAE

Static web platform (HTML/CSS/JS + MapLibre) with **Ghaith**, an AI assistant served by a Vercel function (Google Gemini).

- `index.html`, `css/`, `js/` – the website
- `data/` – map layers (GeoJSON) and results
- `api/ghaith.js` – Ghaith backend (reads `GEMINI_API_KEY` from Vercel environment variables; the key never reaches the browser)
- `api/_knowledge.js` – verified project facts. Ghaith answers only from these facts and from map context.

## Deploy (Vercel)
1. Import this GitHub repo in Vercel (Framework preset: **Other**, no build command).
2. Settings → Environment Variables → `GEMINI_API_KEY` = your key from Google AI Studio. Optional: `GEMINI_MODEL`.
3. Redeploy.

## Credits
Contains modified Copernicus Sentinel data and Copernicus DEM (ESA). Boundaries: geoBoundaries (CC BY 4.0). RF-DETR (Roboflow, Apache-2.0).
Basemaps: Esri World Imagery; © OpenStreetMap contributors © CARTO. Terrain tiles: Mapzen / AWS Open Data.
Team: Shaimaa & Sarah, National Space Academy (Courses 2 & 3). UN Water Conference 2026, Abu Dhabi.
