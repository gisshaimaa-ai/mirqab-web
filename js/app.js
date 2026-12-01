/* Al Mirqab front-end: language, sections, charts and the map workspace. */
(function () {
  "use strict";

  const state = { lang: "ar", data: {}, available: {}, map: null, heroMap: null, base: "sat", minConf: 0.3 };
  try { const s = localStorage.getItem("mirqab_lang"); if (s === "ar" || s === "en") state.lang = s; } catch (e) {}
  window.MIRQAB = state;

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const T = () => window.I18N[state.lang];
  const get = (obj, path) => path.split(".").reduce((o, k) => (o ? o[k] : undefined), obj);
  const icons = () => { if (window.lucide) window.lucide.createIcons(); };
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

  // ---------------------------------------------------------------- data
  const FILES = {
    fuj: "data/fujairah_wadis.geojson",
    borders: "data/emirates.geojson",
    uae: "data/uae_wadis.geojson",
    ai: "data/ai_wadis.geojson",
    aiSummary: "data/ai_summary.json",
    s2meta: "data/s2_fujairah.json",
  };
  async function loadData() {
    await Promise.all(Object.entries(FILES).map(async ([k, url]) => {
      try {
        const r = await fetch(url, { cache: "no-cache" });
        if (!r.ok) throw new Error(r.status);
        state.data[k] = await r.json();
        state.available[k] = true;
      } catch (e) { state.available[k] = false; }
    }));
    state.available.s2 = !!state.available.s2meta;
  }

  // ---------------------------------------------------------------- language
  function applyLang() {
    const t = T();
    document.documentElement.lang = state.lang;
    document.documentElement.dir = t.dir;
    $$("[data-i18n]").forEach((el) => { const v = get(t, el.dataset.i18n); if (typeof v === "string") el.textContent = v; });
    $$("[data-i18n-title]").forEach((el) => { const v = get(t, el.dataset.i18nTitle); if (v) { el.title = v; el.setAttribute("aria-label", v); } });
    $("#langBtn").textContent = t.lang_btn;
    $$("[data-missing]").forEach((el) => { el.textContent = state.available[el.dataset.missing] ? "" : (state.lang === "ar" ? "قريباً" : "soon"); el.title = t.layer_missing; });
    renderKPIs(); renderHud(); renderJumps(); renderMetrics(); renderConf(); renderFindings();
    renderUAE(); renderPipeline(); renderWho(); renderData(); renderWorlds();
    icons();
    document.dispatchEvent(new CustomEvent("mirqab:lang", { detail: state.lang }));
  }

  // ---------------------------------------------------------------- sections
  function renderKPIs() {
    $("#kpiBand").innerHTML = T().kpi.map((k) =>
      `<div class="kpi reveal"><div class="v"><bdi>${esc(k.v)}</bdi><small>${esc(k.u)}</small></div><p>${esc(k.l)}</p></div>`).join("");
    observe();
  }
  function renderHud() {
    const ai = state.data.aiSummary;
    const rows = [
      ["TERRAIN WADIS · 30 m", state.data.fuj ? state.data.fuj.features.length : "—"],
      ["AI DETECTIONS", ai ? ai.detections : "—"],
      ["MEAN CONFIDENCE", ai && ai.conf_mean != null ? ai.conf_mean.toFixed(2) : "—"],
      ["S2 SCENES (MEDIAN)", "24"],
      ["TEST · PRECISION", "0.60"],
    ];
    $("#hudRows").innerHTML = rows.map(([k, v]) => `<div><span>${k}</span><b>${v}</b></div>`).join("");
  }
  const PLACES = {
    fuj: [56.22, 25.33, 9.4], masafi: [56.16, 25.30, 11.2], hatta: [56.12, 24.80, 11],
    ain: [55.78, 24.08, 10.2], rak: [56.05, 25.72, 10], uae: [54.9, 24.4, 6.4],
  };
  function renderJumps() {
    const p = T().places;
    $("#jumpChips").innerHTML = Object.keys(PLACES).map((k) => `<button type="button" class="chip" data-jump="${k}">${esc(p[k])}</button>`).join("");
    $$("#jumpChips .chip").forEach((b) => b.addEventListener("click", () => {
      const [lng, lat, z] = PLACES[b.dataset.jump];
      if (state.map) state.map.flyTo({ center: [lng, lat], zoom: z, speed: 1.2, essential: true });
    }));
  }
  const RESULTS = [ // precision, recall, f1 on the hand-drawn test set
    [0.45, 0.40, 0.43], [0.60, 0.38, 0.47], [0.45, 0.48, 0.46], [0.57, 0.37, 0.45], [0.61, 0.36, 0.45],
  ];
  function renderMetrics() {
    const t = T();
    const legend = `<figcaption class="chart-legend"><span><i class="c-p"></i>${esc(t.metric_p)}</span><span><i class="c-r"></i>${esc(t.metric_r)}</span><span><i class="c-f"></i>${esc(t.metric_f)}</span></figcaption>`;
    const rows = t.methods.map((m, i) => {
      const [p, r, f] = RESULTS[i];
      const bar = (v, c) => `<div class="bar"><div class="t"><i class="${c}" style="width:${(v * 100).toFixed(1)}%"></i></div><b>${v.toFixed(2)}</b></div>`;
      return `<div class="mrow ${i === 1 ? "best" : ""}"><div class="name">${esc(m)}${i === 1 ? `<em>★ ${esc(t.best)}</em>` : ""}</div><div class="bars">${bar(p, "c-p")}${bar(r, "c-r")}${bar(f, "c-f")}</div></div>`;
    }).join("");
    $("#metricChart").innerHTML = legend + rows;
  }
  function confColor(v) { return v >= 0.6 ? "#3FCF8E" : v >= 0.4 ? "#E5E36B" : "#E9A83B"; }
  function renderConf() {
    const s = state.data.aiSummary;
    if (!s || !s.conf_hist) {
      $("#confHist").innerHTML = `<div class="pending"><i data-lucide="hourglass"></i><span>${esc(T().conf_pending)}</span></div>`;
      return;
    }
    const keys = Object.keys(s.conf_hist), max = Math.max(1, ...keys.map((k) => s.conf_hist[k]));
    $("#confHist").innerHTML =
      `<div class="hist">${keys.map((k) => `<div><b>${s.conf_hist[k]}</b><i style="height:${(s.conf_hist[k] / max) * 100}%;background:${confColor(parseFloat(k.split("-")[1]) - 0.01)}"></i></div>`).join("")}</div>` +
      `<div class="hist-x">${keys.map((k) => `<span>${k}</span>`).join("")}</div>`;
  }
  function renderFindings() { $("#findings").innerHTML = T().findings.map((f) => `<li class="reveal">${esc(f)}</li>`).join(""); observe(); }
  function renderUAE() {
    const t = T(), max = 255;
    $("#uaeBars").innerHTML = t.emirates.map(([n, km, w]) =>
      `<div class="urow"><div class="n">${esc(n)}<small>${esc(w)}</small></div><div class="t"><i style="width:${(km / max) * 100}%"></i></div><b>${km} ${esc(t.km)}</b></div>`).join("");
  }
  const STEP_ICONS = ["satellite", "mountain", "tags", "scan-search", "check-check"];
  function renderPipeline() {
    $("#pipeline").innerHTML = T().steps.map(([h, p], i) =>
      `<li class="reveal"><span class="dot"><i data-lucide="${STEP_ICONS[i]}"></i></span><h4>${esc(h)}</h4><p>${esc(p)}</p></li>`).join("");
    observe();
  }
  function renderWho() { $("#who").innerHTML = T().who.map(([ic, h, p]) => `<div><i data-lucide="${ic}"></i><h4>${esc(h)}</h4><p>${esc(p)}</p></div>`).join(""); }
  function renderData() { $("#dataTable").innerHTML = T().data_rows.map(([a, b]) => `<dt>${esc(a)}</dt><dd>${esc(b)}</dd>`).join(""); }
  function renderWorlds() {
    $("#orbit").innerHTML = T().worlds.map(([n, l, p, c]) =>
      `<div class="world reveal"><div class="planet" style="background:radial-gradient(circle at 32% 30%, ${c}, ${c}99 45%, #0b1520 100%)"></div><h4>${esc(n)}</h4><span class="liq">${esc(l)}</span><p>${esc(p)}</p></div>`).join("");
    observe();
  }

  // ---------------------------------------------------------------- reveal on scroll
  let io = null;
  function observe() {
    if (!("IntersectionObserver" in window)) { $$(".reveal").forEach((e) => e.classList.add("in")); return; }
    io = io || new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }), { threshold: 0.12 });
    $$(".reveal:not(.in)").forEach((e) => io.observe(e));
    setTimeout(() => $$(".reveal").forEach((e) => e.classList.add("in")), 2500);
  }

  // ---------------------------------------------------------------- map
  const ESRI = "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}";
  const CARTO = ["a", "b", "c"].map((s) => `https://${s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}@2x.png`);
  function baseStyle() {
    return {
      version: 8,
      sources: {
        sat: { type: "raster", tiles: [ESRI], tileSize: 256, maxzoom: 18, attribution: "Imagery © Esri, Maxar, Earthstar Geographics" },
        dark: { type: "raster", tiles: CARTO, tileSize: 256, attribution: "© OpenStreetMap contributors © CARTO" },
        dem: { type: "raster-dem", tiles: ["https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png"], tileSize: 256, encoding: "terrarium", maxzoom: 14, attribution: "Terrain tiles: Mapzen / AWS Open Data" },
      },
      layers: [
        { id: "bg", type: "background", paint: { "background-color": "#061420" } },
        { id: "sat", type: "raster", source: "sat", paint: { "raster-saturation": -0.15, "raster-contrast": 0.05 } },
        { id: "dark", type: "raster", source: "dark", layout: { visibility: "none" } },
      ],
    };
  }
  const WADI_WIDTH = ["interpolate", ["linear"], ["zoom"], 7, ["*", 0.35, ["get", "order"]], 12, ["*", 1.4, ["get", "order"]]];
  function addWadiLayers(map, id, data, before) {
    map.addSource(id, { type: "geojson", data });
    map.addLayer({ id: id + "-glow", type: "line", source: id, layout: { "line-cap": "round", "line-join": "round" },
      paint: { "line-color": "#1FB5C4", "line-opacity": 0.45, "line-blur": 3, "line-width": ["*", 2.6, WADI_WIDTH] } }, before);
    map.addLayer({ id: id + "-core", type: "line", source: id, layout: { "line-cap": "round", "line-join": "round" },
      paint: { "line-color": ["interpolate", ["linear"], ["get", "order"], 1, "#5FD3E0", 4, "#A8F3F8", 6, "#FFFFFF"], "line-width": WADI_WIDTH } }, before);
  }

  function initHeroMap() {
    if (!window.maplibregl || !state.data.fuj) return;
    try {
      const m = new maplibregl.Map({ container: "heroMap", style: baseStyle(), center: [56.22, 25.33], zoom: 9.6, pitch: 52, bearing: -18,
        interactive: false, attributionControl: { compact: true } });
      state.heroMap = m;
      m.on("load", () => {
        addWadiLayers(m, "fujh", state.data.fuj);
        let b = -18;
        const spin = () => { b += 0.03; m.setBearing(b); requestAnimationFrame(spin); };
        if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) requestAnimationFrame(spin);
      });
    } catch (e) { console.warn("hero map", e); }
  }

  function initMap() {
    const box = $("#map-canvas");
    if (!window.maplibregl) { box.innerHTML = `<div class="map-fallback">Map library could not load. Check your internet connection.</div>`; return; }
    const map = new maplibregl.Map({ container: box, style: baseStyle(), center: [56.22, 25.33], zoom: 9.2, pitch: 30, maxPitch: 75,
      attributionControl: { compact: true }, cooperativeGestures: window.matchMedia("(max-width: 720px)").matches });
    state.map = map;
    map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), state.lang === "ar" ? "top-left" : "top-right");
    map.addControl(new maplibregl.ScaleControl({ unit: "metric" }), "bottom-right");

    map.on("load", () => {
      const d = state.data;
      if (state.available.s2) {
        const [w, s, e, n] = d.s2meta.bounds;
        map.addSource("s2", { type: "image", url: "data/s2_fujairah.jpg", coordinates: [[w, n], [e, n], [e, s], [w, s]] });
        map.addLayer({ id: "s2", type: "raster", source: "s2", paint: { "raster-opacity": 0.92 }, layout: { visibility: "none" } });
      }
      if (d.borders) {
        map.addSource("borders", { type: "geojson", data: d.borders });
        map.addLayer({ id: "borders", type: "line", source: "borders", paint: { "line-color": "#E08A52", "line-width": 1.3, "line-dasharray": [3, 2], "line-opacity": 0.85 } });
      }
      if (d.uae) addWadiLayers(map, "uae", d.uae);
      if (d.fuj) addWadiLayers(map, "fuj", d.fuj);
      if (d.ai) {
        map.addSource("ai", { type: "geojson", data: d.ai });
        const col = ["interpolate", ["linear"], ["get", "conf"], 0.2, "#E9A83B", 0.5, "#E5E36B", 0.8, "#3FCF8E"];
        map.addLayer({ id: "ai-fill", type: "fill", source: "ai", paint: { "fill-color": col, "fill-opacity": 0.55 } });
        map.addLayer({ id: "ai-line", type: "line", source: "ai", paint: { "line-color": col, "line-width": 1.6 } });
        setConf(state.minConf);
      }
      bindLayerControls();
      bindPopups();
    });
    map.on("mousemove", (e) => { $("#coords").textContent = `${e.lngLat.lat.toFixed(4)}°N  ${e.lngLat.lng.toFixed(4)}°E`; });
  }

  const LAYER_IDS = { ai: ["ai-fill", "ai-line"], fuj: ["fuj-glow", "fuj-core"], uae: ["uae-glow", "uae-core"], s2: ["s2"], borders: ["borders"] };
  function setVis(key, on) {
    const m = state.map; if (!m) return;
    if (key === "terrain3d") {
      if (on) { m.setTerrain({ source: "dem", exaggeration: 1.8 }); m.easeTo({ pitch: 62, duration: 900 }); }
      else { m.setTerrain(null); m.easeTo({ pitch: 30, duration: 700 }); }
      return;
    }
    (LAYER_IDS[key] || []).forEach((id) => { if (m.getLayer(id)) m.setLayoutProperty(id, "visibility", on ? "visible" : "none"); });
  }
  function setConf(v) {
    state.minConf = v;
    $("#confVal").textContent = Number(v).toFixed(2);
    const m = state.map;
    ["ai-fill", "ai-line"].forEach((id) => { if (m && m.getLayer(id)) m.setFilter(id, [">=", ["get", "conf"], Number(v)]); });
  }
  function bindLayerControls() {
    $$("[data-layer]").forEach((cb) => {
      const k = cb.dataset.layer;
      if (k !== "terrain3d" && LAYER_IDS[k] && !LAYER_IDS[k].some((id) => state.map.getLayer(id))) { cb.checked = false; cb.disabled = true; cb.closest(".tgl").style.opacity = 0.45; }
      setVis(k, cb.checked && !cb.disabled);
      cb.addEventListener("change", () => setVis(k, cb.checked));
    });
    if (!state.available.ai) $("#confRow").style.display = "none";
    $("#confSlider").addEventListener("input", (e) => setConf(e.target.value));
    $$("#baseSeg button").forEach((b) => b.addEventListener("click", () => {
      $$("#baseSeg button").forEach((x) => x.classList.toggle("on", x === b));
      const sat = b.dataset.base === "sat";
      state.map.setLayoutProperty("sat", "visibility", sat ? "visible" : "none");
      state.map.setLayoutProperty("dark", "visibility", sat ? "none" : "visible");
    }));
  }

  function lineKm(geom) {
    const R = 6371, rad = Math.PI / 180;
    const lines = geom.type === "LineString" ? [geom.coordinates] : geom.coordinates;
    let km = 0;
    lines.forEach((ln) => { for (let i = 1; i < ln.length; i++) {
      const [x1, y1] = ln[i - 1], [x2, y2] = ln[i];
      const a = Math.sin((y2 - y1) * rad / 2) ** 2 + Math.cos(y1 * rad) * Math.cos(y2 * rad) * Math.sin((x2 - x1) * rad / 2) ** 2;
      km += 2 * R * Math.asin(Math.sqrt(a));
    } });
    return km;
  }
  function bindPopups() {
    const m = state.map;
    const clickable = ["ai-fill", "fuj-core", "uae-core"].filter((id) => m.getLayer(id));
    clickable.forEach((id) => {
      m.on("mouseenter", id, () => (m.getCanvas().style.cursor = "pointer"));
      m.on("mouseleave", id, () => (m.getCanvas().style.cursor = ""));
    });
    m.on("click", (e) => {
      const f = m.queryRenderedFeatures(e.point, { layers: clickable })[0];
      if (!f) return;
      const t = T();
      let html, ctx;
      if (f.layer.id === "ai-fill") {
        const c = Number(f.properties.conf), a = Number(f.properties.area_ha);
        html = `<div class="pop"><h4>${esc(t.lyr_ai)}</h4>
          <div class="row"><span>${esc(t.pop_conf)}</span><b>${c.toFixed(2)}</b></div>
          <div class="bar"><i style="width:${c * 100}%;background:${confColor(c)}"></i></div>
          <div class="row"><span>${esc(t.pop_area)}</span><b>${isFinite(a) ? a.toFixed(1) + " ha" : "—"}</b></div>
          <p class="src">${esc(t.pop_src_ai)}</p><button type="button" data-explain><i data-lucide="message-circle"></i>${esc(t.pop_explain)}</button></div>`;
        ctx = { layer: "AI detection (RF-DETR v1)", confidence: c, area_ha: a, lat: +e.lngLat.lat.toFixed(4), lng: +e.lngLat.lng.toFixed(4) };
      } else {
        const o = Number(f.properties.order), km = lineKm(f.geometry);
        const src = state.data[f.layer.id.startsWith("fuj") ? "fuj" : "uae"];
        html = `<div class="pop"><h4>${esc(f.layer.id.startsWith("fuj") ? t.lyr_fuj : t.lyr_uae)}</h4>
          <div class="row"><span>${esc(t.pop_order)}</span><b>${o}</b></div>
          <div class="row"><span>${state.lang === "ar" ? "طول المقطع" : "Segment length"}</span><b>${km.toFixed(2)} km</b></div>
          <p class="src">${esc(t.pop_src_terrain)}</p><button type="button" data-explain><i data-lucide="message-circle"></i>${esc(t.pop_explain)}</button></div>`;
        ctx = { layer: f.layer.id.startsWith("fuj") ? "Terrain wadi, Fujairah 30 m" : "Terrain wadi, UAE 90 m", strahler_order: o,
          segment_km: +km.toFixed(2), lat: +e.lngLat.lat.toFixed(4), lng: +e.lngLat.lng.toFixed(4), segments_in_layer: src ? src.features.length : null };
      }
      const pop = new maplibregl.Popup({ maxWidth: "280px" }).setLngLat(e.lngLat).setHTML(html).addTo(m);
      icons();
      const btn = pop.getElement().querySelector("[data-explain]");
      if (btn) btn.addEventListener("click", () => { if (window.Ghaith) window.Ghaith.explain(ctx); });
    });
  }

  // ---------------------------------------------------------------- nav
  function initNav() {
    $("#langBtn").addEventListener("click", () => {
      state.lang = state.lang === "ar" ? "en" : "ar";
      try { localStorage.setItem("mirqab_lang", state.lang); } catch (e) {}
      applyLang();
    });
    $("#menuBtn").addEventListener("click", () => $("#nav").classList.toggle("open"));
    $$("#nav a").forEach((a) => a.addEventListener("click", () => $("#nav").classList.remove("open")));
    const secs = $$("main section[id]");
    if ("IntersectionObserver" in window) {
      const nio = new IntersectionObserver((es) => es.forEach((e) => {
        if (e.isIntersecting) $$("#nav a").forEach((a) => a.classList.toggle("on", a.getAttribute("href") === "#" + e.target.id));
      }), { rootMargin: "-45% 0px -50% 0px" });
      secs.forEach((s) => nio.observe(s));
    }
  }

  // ---------------------------------------------------------------- start
  document.addEventListener("DOMContentLoaded", async () => {
    initNav();
    applyLang();
    await loadData();
    applyLang();
    initHeroMap();
    initMap();
  });
})();
