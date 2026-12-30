import { useEffect, useMemo, useRef, useState } from "react";
import maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import {
  buildStyle,
  COUNTRY_BORDERS_LAYER,
  COUNTRY_NAMES_LAYER,
  RANGE_SOURCE,
} from "../map/style";
import { geoDistance, initials } from "../map/geo";
import { i18n } from "../i18n";
import { getAtlas, getRange } from "../api/atlas";
import { THEME as T, NEBULA, textOn, hexA } from "../map/theme";
import Starfield from "./Starfield";

const FEATURED_CODES = ["CR", "EN", "VU"];
const EMPTY_ARR = [];
const EMPTY_FC = { type: "FeatureCollection", features: [] };
const MIN_ZOOM = 1;   // full globe in frame, without "shrinking" the sphere into space
const MAX_ZOOM = 10;  // an atlas of ranges: no need for street-level zoom
const SPIN_MAX_ZOOM = 4;
const SPIN_DEG_PER_SEC = 360 / 480; // ~8 min per full rotation (slow)

// Button with a hover effect (inline styles do not support :hover).
function HButton({ base, hover, children, ...rest }) {
  const [h, setH] = useState(false);
  return (
    <button
      {...rest}
      style={{ ...base, ...(h && hover ? hover : null) }}
      onMouseEnter={() => setH(true)}
      onMouseLeave={() => setH(false)}
    >
      {children}
    </button>
  );
}

const IconInfo = (
  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
    <circle cx="12" cy="12" r="9" />
    <path d="M12 11v5" />
    <circle cx="12" cy="7.7" r="0.7" fill="currentColor" stroke="none" />
  </svg>
);
const IconGear = (
  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="12" cy="12" r="3.2" />
    <path d="M19.4 13c.1-.3.1-.7 0-1l2-1.6-2-3.4-2.4 1a7.6 7.6 0 00-1.7-1l-.4-2.6H8.9l-.4 2.6c-.6.2-1.2.6-1.7 1l-2.4-1-2 3.4 2 1.6c-.1.3-.1.7 0 1l-2 1.6 2 3.4 2.4-1c.5.4 1.1.8 1.7 1l.4 2.6h4.2l.4-2.6c.6-.2 1.2-.6 1.7-1l2.4 1 2-3.4z" />
  </svg>
);
const IconCenter = (
  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round">
    <circle cx="12" cy="12" r="7" />
    <path d="M12 2.5v3.5M12 18v3.5M2.5 12h3.5M18 12h3.5" />
    <circle cx="12" cy="12" r="1.7" fill="currentColor" stroke="none" />
  </svg>
);
const IconSearch = (
  <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
    <circle cx="11" cy="11" r="7" />
    <path d="M20.5 20.5l-3.4-3.4" />
  </svg>
);

export default function BaseMap() {
  const containerRef = useRef(null);
  const markerLayerRef = useRef(null);
  const mapRef = useRef(null);
  const styleReadyRef = useRef(false);
  const rangeTokenRef = useRef(0);
  const spinRef = useRef({ interacting: false, raf: 0, prev: 0, resumeT: 0 });

  const [lang, setLang] = useState("pl");
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState(null);
  const [groupSel, setGroupSel] = useState(() => new Set());
  const [statusSel, setStatusSel] = useState(() => new Set());
  const [openChip, setOpenChip] = useState(null); // 'group' | 'status' | 'featured'
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [infoOpen, setInfoOpen] = useState(false);
  const [mapLayers, setMapLayers] = useState({ borders: true, names: false, ranges: true });
  const [narrow, setNarrow] = useState(() => (typeof window !== "undefined" ? window.innerWidth < 1040 : false));

  useEffect(() => {
    const onResize = () => setNarrow(window.innerWidth < 1040);
    onResize();
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  // ---------- data from the API (src/api/atlas.js) ----------
  const [atlas, setAtlas] = useState(null); // { species, groups, statuses } | null
  useEffect(() => {
    let alive = true;
    getAtlas()
      .then((d) => { if (alive) setAtlas(d); })
      .catch((e) => console.error("[ładowanie atlasu]", e));
    return () => { alive = false; };
  }, []);

  const species = atlas?.species ?? EMPTY_ARR;
  const groups = atlas?.groups ?? EMPTY_ARR;
  const statuses = atlas?.statuses ?? EMPTY_ARR;
  const SPECIES_BY_ID = useMemo(() => Object.fromEntries(species.map((s) => [s.id, s])), [species]);
  const GROUP_INDEX = useMemo(() => Object.fromEntries(groups.map((g, i) => [g.id, i])), [groups]);

  // Once data loads, select all groups (default is "show everything").
  const groupInit = useRef(false);
  useEffect(() => {
    if (!groupInit.current && groups.length) {
      setGroupSel(new Set(groups.map((g) => g.id)));
      groupInit.current = true;
    }
  }, [groups]);

  const txt = i18n[lang];
  const nm = (s) => (lang === "pl" ? s.pl : s.en);
  const q = search.trim().toLowerCase();
  const showResults = q.length > 0;
  const showDetail = !showResults && !!selectedId;
  const showBody = showResults || showDetail;

  const statusMatch = (code) => statusSel.size === 0 || statusSel.has(code);

  // Species visible on the map (markers) — group + status filter.
  const visibleSpecies = useMemo(
    () =>
      species
        .filter((s) => groupSel.has(s.group) && statusMatch(s.iucn))
        .map((s) => ({
          id: s.id,
          group: s.group,
          iucn: s.iucn,
          color: T.group[s.group],
          centroid: s.centroid,
          mk: initials(nm(s)),
          photo: s.photo,
        })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [species, groupSel, statusSel, lang],
  );

  // ---------- map initialization (globe + OpenFreeMap basemap) ----------
  useEffect(() => {
    const map = new maplibregl.Map({
      container: containerRef.current,
      style: buildStyle(),
      center: [18, 12],
      zoom: 1.8,
      minZoom: MIN_ZOOM,
      maxZoom: MAX_ZOOM,
      attributionControl: false,
    });
    mapRef.current = map;
    map.addControl(new maplibregl.AttributionControl({ compact: true }), "bottom-right");

    if (import.meta.env.DEV) {
      window.__map = map;
      map.on("error", (e) => console.error("[błąd mapy]", e.error?.message ?? e));
    }

    map.on("style.load", () => {
      map.setProjection({ type: "globe" });
      // Dark "space" around the globe: sky-color blends into the container's
      // starry background (the canvas is transparent outside the sphere), the
      // horizon gives the atmospheric glow; the blend fades out as it reaches
      // the flat map. A bright, cool atmospheric glow around the sphere (like a
      // halo in the reference); sky-color nearly black so it merges with the
      // canvas's starry background.
      map.setSky({
        "sky-color": "#020308",
        "horizon-color": "#9fd8ff",
        "fog-color": "#eaf7ff",
        "sky-horizon-blend": 0.5,
        "horizon-fog-blend": 0.5,
        "fog-ground-blend": 0.7,
        "atmosphere-blend": ["interpolate", ["linear"], ["zoom"], 0, 1, 6, 0.3, 8, 0],
      });
      styleReadyRef.current = true;
      applyLayerToggles();
      applyRange();
      renderMarkers();
    });

    map.on("move", renderMarkers);
    map.on("zoom", renderMarkers);

    // Slow auto-rotation: a tiny setCenter every frame (rAF). setCenter is
    // instantaneous and does NOT create an animation that competes with gestures,
    // so drag/zoom stay responsive. We spin only when: no interaction, nothing
    // selected, zoom < SPIN_MAX_ZOOM. The `interacting` flag is set by gesture
    // events AND by our own camera animations (fitBounds/easeTo emit zoomstart) —
    // setCenter does not emit them, so there is no self-locking. After a gesture
    // we resume with a delay so as not to fight the inertia.
    const spin = spinRef.current;
    const step = (t) => {
      const prev = spin.prev || t;
      spin.prev = t;
      const dt = (t - prev) / 1000;
      if (
        !spin.interacting && dt > 0 && dt < 0.25 &&
        !viewRef.current.selectedId && map.getZoom() < SPIN_MAX_ZOOM
      ) {
        const c = map.getCenter();
        c.lng -= SPIN_DEG_PER_SEC * dt;
        map.setCenter(c);
      }
      spin.raf = requestAnimationFrame(step);
    };
    spin.raf = requestAnimationFrame(step);
    const beginInteract = () => { spin.interacting = true; clearTimeout(spin.resumeT); };
    const endInteract = () => {
      clearTimeout(spin.resumeT);
      spin.resumeT = setTimeout(() => { spin.interacting = false; }, 400);
    };
    const BEGIN = ["mousedown", "touchstart", "dragstart", "zoomstart", "rotatestart", "pitchstart"];
    const END = ["mouseup", "touchend", "dragend", "zoomend", "rotateend", "pitchend"];
    BEGIN.forEach((e) => map.on(e, beginInteract));
    END.forEach((e) => map.on(e, endInteract));

    // The container can measure as 0 when the map is created (layout still in
    // progress) — MapLibre then falls back to a default 400×300. Force a resize.
    const resize = () => map.resize();
    requestAnimationFrame(resize);
    const ro = new ResizeObserver(resize);
    ro.observe(containerRef.current);

    return () => {
      cancelAnimationFrame(spin.raf);
      clearTimeout(spin.resumeT);
      ro.disconnect();
      mapRef.current = null;
      styleReadyRef.current = false;
      map.remove();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Zoom limits also on the existing instance (dev/HMR does not recreate the map,
  // so changing the constructor options alone would not apply without a full reload).
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    map.setMinZoom(MIN_ZOOM);
    map.setMaxZoom(MAX_ZOOM);
  }, []);

  // Scroll-zoom over a marker: markers have pointer-events:auto (for clicks), so they
  // capture 'wheel' and the zoom never reaches the map. We forward the event from the
  // marker layer to the map container → zoom works normally (to the cursor), over both.
  useEffect(() => {
    const layer = markerLayerRef.current;
    if (!layer) return;
    const onWheel = (e) => {
      const map = mapRef.current;
      if (!map) return;
      e.preventDefault();
      map.getCanvasContainer().dispatchEvent(
        new WheelEvent("wheel", {
          deltaX: e.deltaX, deltaY: e.deltaY, deltaZ: e.deltaZ, deltaMode: e.deltaMode,
          clientX: e.clientX, clientY: e.clientY, ctrlKey: e.ctrlKey,
          bubbles: true, cancelable: true,
        }),
      );
    };
    layer.addEventListener("wheel", onWheel, { passive: false });
    return () => layer.removeEventListener("wheel", onWheel);
  }, []);

  // ---------- layer toggles (borders / names) ----------
  const applyLayerToggles = () => {
    const map = mapRef.current;
    if (!map || !styleReadyRef.current || !map.getLayer(COUNTRY_BORDERS_LAYER)) return;
    map.setLayoutProperty(COUNTRY_BORDERS_LAYER, "visibility", mapLayers.borders ? "visible" : "none");
    map.setLayoutProperty(COUNTRY_NAMES_LAYER, "visibility", mapLayers.names ? "visible" : "none");
  };
  useEffect(applyLayerToggles, [mapLayers.borders, mapLayers.names]);

  // ---------- range of the selected species ----------
  const applyRange = () => {
    const map = mapRef.current;
    if (!map || !styleReadyRef.current) return;
    const src = map.getSource(RANGE_SOURCE);
    if (!src) return;
    const id = mapLayers.ranges ? selectedId : null;
    const token = ++rangeTokenRef.current;
    if (!id) { src.setData(EMPTY_FC); return; }
    const sp = SPECIES_BY_ID[id];
    // geometry fetched per species from the API (/api/ranges/<id>)
    getRange(id)
      .then((feat) => {
        if (token !== rangeTokenRef.current) return; // race — the newer selection wins
        const map2 = mapRef.current;
        const src2 = map2 && map2.getSource(RANGE_SOURCE);
        if (!src2) return;
        src2.setData({
          type: "FeatureCollection",
          features: [{ ...feat, properties: { ...feat.properties, color: T.group[sp?.group], selected: true } }],
        });
      })
      .catch((e) => console.error("[zasięg]", e));
  };
  useEffect(applyRange, [selectedId, mapLayers.ranges, atlas]);

  // ---------- framing the globe on a species range ----------
  // Selecting a species → fit the view so the WHOLE range polygon is visible
  // (with padding for the detail panel on the left). Fallback: center on the centroid.
  const featureBounds = (feat) => {
    let w = Infinity, s = Infinity, e = -Infinity, n = -Infinity;
    const geom = feat?.geometry;
    const polys =
      geom?.type === "MultiPolygon" ? geom.coordinates
      : geom?.type === "Polygon" ? [geom.coordinates]
      : [];
    for (const poly of polys) {
      for (const ring of poly) {
        for (const [lng, lat] of ring) {
          if (lng < w) w = lng;
          if (lng > e) e = lng;
          if (lat < s) s = lat;
          if (lat > n) n = lat;
        }
      }
    }
    return Number.isFinite(w) ? [[w, s], [e, n]] : null;
  };
  const focusOn = (id) => {
    const map = mapRef.current;
    if (!map) return;
    const fallback = () => {
      const c = SPECIES_BY_ID[id]?.centroid;
      if (c) map.flyTo({ center: c, duration: 750, essential: true });
    };
    getRange(id)
      .then((feat) => {
        const b = featureBounds(feat);
        if (!b) return fallback();
        const vw = map.getContainer().clientWidth;
        // the detail panel covers the left side — give it more padding there
        const left = narrow ? Math.min(vw * 0.4, 190) : 510;
        map.fitBounds(b, {
          padding: { top: narrow ? 130 : 40, bottom: 40, right: 40, left },
          maxZoom: 6,
          duration: 800,
          essential: true,
        });
      })
      .catch(fallback);
  };
  // auto-center when the detail panel opens
  useEffect(() => {
    if (selectedId) focusOn(selectedId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId]);

  // ---------- markers on the globe ----------
  const viewRef = useRef({});
  viewRef.current = { visibleSpecies, selectedId, ranges: mapLayers.ranges };

  const renderMarkers = () => {
    const map = mapRef.current;
    const layer = markerLayerRef.current;
    if (!map || !layer) return;
    layer.replaceChildren();
    const v = viewRef.current;
    if (!v.ranges) return;

    const center = map.getCenter();
    const cc = [center.lng, center.lat];
    const rect = map.getContainer().getBoundingClientRect();
    const W = rect.width, H = rect.height;

    const pts = [];
    for (const sp of v.visibleSpecies) {
      const c = sp.centroid;
      // Always cull points behind the horizon (angularly from the center). Also
      // needed at high zoom / in the globe→flat-map transition zone, because the
      // far hemisphere can get projected onto the visible disc and markers from
      // the other side of Earth "leak" through (e.g. Australia over Africa).
      if (geoDistance(cc, c) > 1.5) continue;
      const p = map.project(c);
      if (!p || Number.isNaN(p.x) || Number.isNaN(p.y)) continue;
      if (p.x < -60 || p.y < -60 || p.x > W + 60 || p.y > H + 60) continue;
      pts.push({ ...sp, x: p.x, y: p.y });
    }

    // cluster grouping (58px radius) — as in the original
    const R = 58, clusters = [];
    for (const p of pts) {
      let best = null, bd = R * R;
      for (const cl of clusters) {
        const dx = cl.x - p.x, dy = cl.y - p.y, dd = dx * dx + dy * dy;
        if (dd < bd) { bd = dd; best = cl; }
      }
      if (best) {
        best.items.push(p); best.sx += p.x; best.sy += p.y;
        best.x = best.sx / best.items.length; best.y = best.sy / best.items.length;
      } else {
        clusters.push({ items: [p], sx: p.x, sy: p.y, x: p.x, y: p.y });
      }
    }

    for (const cl of clusters) {
      if (cl.items.length === 1) {
        layer.appendChild(singleMarker(cl.items[0], cl.items[0].id === v.selectedId));
      } else {
        layer.appendChild(clusterMarker(cl));
      }
    }
  };

  const singleMarker = (p, sel) => {
    const wrap = document.createElement("div");
    Object.assign(wrap.style, {
      position: "absolute", left: p.x + "px", top: p.y + "px",
      transform: "translate(-50%,-50%)", pointerEvents: "auto", cursor: "pointer",
    });
    const d = sel ? 56 : 50;
    // marker outline = IUCN conservation status color (T.status palette from the legend)
    const scol = T.status[p.iucn] || T.faint;
    const dot = document.createElement("div");
    Object.assign(dot.style, {
      width: d + "px", height: d + "px", borderRadius: "50%", background: "#fff",
      border: (sel ? 3 : 2) + "px solid " + scol, boxSizing: "border-box",
      display: "flex", alignItems: "center", justifyContent: "center",
      color: scol, fontFamily: T.fontMono, fontWeight: 800, fontSize: "10px",
      boxShadow: "0 2px 6px rgba(0,0,0,0.3)", overflow: "hidden",
    });
    if (p.photo) {
      // the species photo fills the marker (circular crop via overflow:hidden)
      Object.assign(dot.style, { background: `center/cover no-repeat url(${p.photo})` });
    } else {
      dot.textContent = p.mk;
    }
    wrap.appendChild(dot);
    wrap.addEventListener("click", (e) => { e.stopPropagation(); selectFromGlobe(p.id); });
    return wrap;
  };

  const clusterMarker = (cl) => {
    const n = cl.items.length, big = n >= 10;
    const r = 25, col = big ? "#e6c93f" : "#66bfe0"; // fixed size = same as single markers (50px)
    const wrap = document.createElement("div");
    Object.assign(wrap.style, {
      position: "absolute", left: cl.x + "px", top: cl.y + "px",
      transform: "translate(-50%,-50%)", pointerEvents: "auto", cursor: "pointer",
      width: r * 2 + "px", height: r * 2 + "px", borderRadius: "50%",
      background: col, border: "2.5px solid #fff", boxSizing: "border-box",
      display: "flex", alignItems: "center", justifyContent: "center",
      color: big ? "#3a300f" : "#fff", fontFamily: T.fontMono, fontWeight: 800,
      fontSize: (big ? 15 : 13) + "px", boxShadow: "0 2px 8px rgba(0,0,0,0.32)",
    });
    wrap.textContent = String(n);
    // click → zoom into the cluster until it breaks apart into smaller clusters/markers
    wrap.addEventListener("click", (e) => {
      e.stopPropagation();
      expandCluster(cl);
    });
    return wrap;
  };

  // Clicking a cluster zooms so its markers separate: fitBounds to the bbox of
  // the members' centroids (padding + zoom cap). When members share (nearly) the
  // same centroid, the bbox is zero — then we just zoom in one step (zoom cannot
  // separate identical points, but the camera does not hang, thanks to the cap).
  const CLUSTER_MAX_ZOOM = 6;
  const expandCluster = (cl) => {
    const map = mapRef.current;
    if (!map) return;
    let west = Infinity, south = Infinity, east = -Infinity, north = -Infinity;
    for (const { centroid } of cl.items) {
      const [lng, lat] = centroid;
      if (lng < west) west = lng;
      if (lng > east) east = lng;
      if (lat < south) south = lat;
      if (lat > north) north = lat;
    }
    const center = [(west + east) / 2, (south + north) / 2];
    if (east - west < 0.05 && north - south < 0.05) {
      map.easeTo({ center, zoom: Math.min(map.getZoom() + 2, CLUSTER_MAX_ZOOM), duration: 600, essential: true });
      return;
    }
    map.fitBounds([[west, south], [east, north]], {
      padding: 140, maxZoom: CLUSTER_MAX_ZOOM, duration: 700, essential: true,
    });
  };

  // redraw markers when the filter / selection / ranges layer changes
  useEffect(() => {
    renderMarkers();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visibleSpecies, selectedId, mapLayers.ranges]);

  // ---------- handlers ----------
  const selectFromGlobe = (id) => { setSearch(""); setSelectedId(id); };
  const pick = (id) => {
    const sp = SPECIES_BY_ID[id];
    if (sp) setGroupSel((prev) => new Set(prev).add(sp.group));
    setSearch("");
    setSelectedId(id);
  };
  const toggleSetVal = (setter, val) =>
    setter((prev) => {
      const n = new Set(prev);
      n.has(val) ? n.delete(val) : n.add(val);
      return n;
    });
  const toggleGroup = (id) => toggleSetVal(setGroupSel, id);
  const toggleStatus = (code) => toggleSetVal(setStatusSel, code);
  const applyPreset = (codes) =>
    setStatusSel((prev) => {
      const active = codes.length === prev.size && codes.every((c) => prev.has(c));
      return active ? new Set() : new Set(codes);
    });
  const toggleChip = (k) => { setOpenChip((c) => (c === k ? null : k)); setSettingsOpen(false); };
  const toggleLayer = (k) => setMapLayers((s) => ({ ...s, [k]: !s[k] }));

  // ---------- derived UI data ----------
  const searchResults = useMemo(() => {
    if (!q) return [];
    const match = (s) =>
      s.pl.toLowerCase().includes(q) ||
      s.en.toLowerCase().includes(q) ||
      s.sci.toLowerCase().includes(q);
    return species
      .filter(match)
      .sort((a, b) => GROUP_INDEX[a.group] - GROUP_INDEX[b.group] || nm(a).localeCompare(nm(b)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, lang, species]);

  const selGroups = groups.filter((g) => groupSel.has(g.id));
  const familyText =
    selGroups.length === 0
      ? "—"
      : selGroups.length <= 2
        ? selGroups.map(nm).join(", ")
        : nm(selGroups[0]) + " +" + (selGroups.length - 1);
  const featuredActive =
    FEATURED_CODES.length === statusSel.size && FEATURED_CODES.every((c) => statusSel.has(c));

  const selSp = selectedId ? SPECIES_BY_ID[selectedId] : null;

  const st = useMemo(() => makeStyles(showDetail, narrow), [showDetail, narrow]);

  const dropChip = (active) => ({
    display: "inline-flex", alignItems: "center", gap: "8px", whiteSpace: "nowrap",
    flex: "0 0 auto", borderRadius: "999px", padding: "10px 15px", fontSize: "13px",
    fontWeight: 600, fontFamily: T.fontBody, cursor: "pointer", background: T.cardBg,
    color: active ? T.accent : T.text, border: "1px solid " + (active ? T.accentBorder : T.chipBorder),
    boxShadow: "0 2px 8px rgba(15,25,20,0.16)",
  });
  const chev = (open) => ({ fontSize: "10px", opacity: 0.7, transition: "transform .18s ease", transform: open ? "rotate(180deg)" : "none" });
  const popRow = (active) => ({
    display: "flex", alignItems: "center", gap: "10px", width: "100%", textAlign: "left",
    border: "none", background: active ? T.rowActiveBg : "transparent", color: T.text,
    borderRadius: T.radiusSm + "px", padding: "8px 9px", fontSize: "13px",
    fontFamily: T.fontBody, fontWeight: 500, cursor: "pointer", whiteSpace: "nowrap",
  });
  const popCheck = (active) => ({
    width: "17px", height: "17px", flex: "0 0 auto", borderRadius: "5px",
    border: "1.5px solid " + (active ? T.accent : T.faint), background: active ? T.accent : "transparent",
    color: T.accentText, display: "flex", alignItems: "center", justifyContent: "center",
    fontSize: "10px", fontWeight: 800,
  });
  const swTrack = (on) => ({ width: "42px", height: "24px", flex: "0 0 auto", borderRadius: "999px", background: on ? T.accent : hexA(T.faint, 0.4), position: "relative", transition: "background .16s ease" });
  const swKnob = (on) => ({ position: "absolute", top: "2px", left: on ? "20px" : "2px", width: "20px", height: "20px", borderRadius: "50%", background: "#fff", boxShadow: "0 1px 3px rgba(0,0,0,0.32)", transition: "left .16s ease" });
  const langOpt = (active) => ({ flex: 1, border: "1px solid " + (active ? T.accentBorder : T.chipBorder), background: active ? T.accentSoftBg : T.chipBg, color: active ? T.accent : T.text, borderRadius: T.radiusSm + "px", padding: "11px", fontSize: "13px", fontWeight: 700, fontFamily: T.fontBody, cursor: "pointer" });

  const closePops = () => { setOpenChip(null); };

  // A pointer press (not hover alone!) pauses the globe's rotation and resumes it
  // ~1.2s later. This way, at the moment of a click the marker is not rebuilt under
  // the cursor (which "ate" clicks), while the globe keeps spinning on hover.
  const nudgeSpinPause = () => {
    const s = spinRef.current;
    s.interacting = true;
    clearTimeout(s.resumeT);
    s.resumeT = setTimeout(() => { s.interacting = false; }, 1200);
  };

  return (
    <div style={st.app} onClick={closePops} onPointerDown={nudgeSpinPause}>
      <Starfield />
      <div ref={containerRef} style={st.globeBox} />
      <div ref={markerLayerRef} style={st.markerLayer} />

      {/* --- search panel + results / details --- */}
      <div style={st.shell} onClick={(e) => e.stopPropagation()}>
        <div style={st.searchRow}>
          <span style={st.searchLogo}>◐</span>
          <span style={st.searchWord}>Dodo Atlas</span>
          <span style={st.searchSep} />
          <input
            style={st.searchInput}
            placeholder={txt.search}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          {search.length > 0 && (
            <button style={st.searchClear} onClick={() => setSearch("")}>✕</button>
          )}
          <span style={st.searchBtn}>{IconSearch}</span>
        </div>

        {showBody && (
          <>
            <div style={st.shellDivider} />
            <div style={st.shellBody} className="dodo-scroll">
              {showDetail && selSp && (
                <DetailPanel
                  st={st}
                  sp={selSp}
                  groups={groups}
                  statuses={statuses}
                  lang={lang}
                  txt={txt}
                  nm={nm}
                  image={selSp.photo}
                  onClose={() => setSelectedId(null)}
                  onCenter={() => focusOn(selSp.id)}
                />
              )}
              {showResults && (
                <div style={st.bodyPad}>
                  {searchResults.length > 0 ? (
                    searchResults.map((s) => {
                      const color = T.group[s.group], scol = T.status[s.iucn];
                      return (
                        <HButton
                          key={s.id}
                          base={{ display: "flex", alignItems: "center", gap: "11px", width: "100%", textAlign: "left", border: "none", background: "transparent", color: T.text, borderRadius: T.radiusSm + "px", padding: "9px", cursor: "pointer" }}
                          hover={{ background: T.rowHoverBg }}
                          onMouseDown={() => pick(s.id)}
                        >
                          <span style={{ flex: "0 0 auto", width: "32px", height: "32px", borderRadius: "9px", background: hexA(color, 0.2), border: "1px solid " + hexA(color, 0.55), color, display: "flex", alignItems: "center", justifyContent: "center", fontSize: "10.5px", fontWeight: 700, fontFamily: T.fontMono }}>
                            {initials(nm(s))}
                          </span>
                          <span style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column" }}>
                            <span style={{ fontSize: "14px", fontWeight: 600, color: T.text, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{nm(s)}</span>
                            <span style={{ fontStyle: "italic", fontSize: "11.5px", color: T.muted, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{s.sci}</span>
                          </span>
                          <span style={{ flex: "0 0 auto", fontFamily: T.fontMono, fontSize: "9.5px", fontWeight: 700, color: scol, background: hexA(scol, 0.16), border: "1px solid " + hexA(scol, 0.45), borderRadius: "4px", padding: "2px 5px" }}>{s.iucn}</span>
                        </HButton>
                      );
                    })
                  ) : (
                    <div style={st.dropEmpty}>{txt.resultsNone}</div>
                  )}
                </div>
              )}
            </div>
          </>
        )}
      </div>

      {/* --- filter chips --- */}
      <div style={st.chipRow} onClick={(e) => e.stopPropagation()}>
        <div style={st.chipCtrl}>
          <HButton base={dropChip(groupSel.size > 0)} hover={st.ctrlHover} onClick={() => toggleChip("group")}>
            <span style={st.chipKey}>{txt.family}</span>
            <span style={st.chipVal}>{familyText}</span>
            <span style={chev(openChip === "group")}>▾</span>
          </HButton>
          {openChip === "group" && (
            <div style={st.pop}>
              {groups.map((g) => {
                const active = groupSel.has(g.id);
                return (
                  <HButton key={g.id} base={popRow(active)} hover={{ background: T.rowHoverBg }} onClick={() => toggleGroup(g.id)}>
                    <span style={popCheck(active)}>{active ? "✓" : ""}</span>
                    <span style={{ width: "10px", height: "10px", borderRadius: "50%", background: T.group[g.id], flex: "0 0 auto" }} />
                    <span style={{ flex: 1 }}>{nm(g)}</span>
                  </HButton>
                );
              })}
            </div>
          )}
        </div>

        <div style={st.chipCtrl}>
          <HButton base={dropChip(statusSel.size > 0)} hover={st.ctrlHover} onClick={() => toggleChip("status")}>
            <span>{txt.statusThreat}</span>
            {statusSel.size > 0 && <span style={st.chipCount}>{statusSel.size}</span>}
            <span style={chev(openChip === "status")}>▾</span>
          </HButton>
          {openChip === "status" && (
            <div style={st.pop}>
              {statuses.map((s) => {
                const active = statusSel.has(s.code);
                return (
                  <HButton key={s.code} base={popRow(active)} hover={{ background: T.rowHoverBg }} onClick={() => toggleStatus(s.code)}>
                    <span style={popCheck(active)}>{active ? "✓" : ""}</span>
                    <span style={{ width: "10px", height: "10px", borderRadius: "3px", background: T.status[s.code], flex: "0 0 auto" }} />
                    <span style={{ flex: 1 }}>{nm(s)}</span>
                    <span style={{ fontFamily: T.fontMono, fontSize: "10.5px", color: T.muted }}>{s.code}</span>
                  </HButton>
                );
              })}
            </div>
          )}
        </div>

        <div style={st.chipCtrl}>
          <HButton base={dropChip(featuredActive)} hover={st.ctrlHover} onClick={() => toggleChip("featured")}>
            <span style={st.chipKey}>{txt.other}</span>
            <span style={st.chipVal}>{txt.featured}</span>
            <span style={chev(openChip === "featured")}>▾</span>
          </HButton>
          {openChip === "featured" && (
            <div style={st.pop}>
              <HButton base={popRow(featuredActive)} hover={{ background: T.rowHoverBg }} onClick={() => applyPreset(FEATURED_CODES)}>
                <span style={popCheck(featuredActive)}>{featuredActive ? "✓" : ""}</span>
                <span style={{ flex: 1 }}>{txt.featured}</span>
              </HButton>
            </div>
          )}
        </div>
      </div>

      {/* --- top-right buttons --- */}
      <div style={st.topRight} onClick={(e) => e.stopPropagation()}>
        <HButton base={infoOpen ? st.iconBtnActive : st.iconBtn} hover={st.ctrlHover} title={txt.about} onClick={() => { setInfoOpen((v) => !v); setSettingsOpen(false); setOpenChip(null); }}>
          {IconInfo}
        </HButton>
        <HButton base={settingsOpen ? st.iconBtnActive : st.iconBtn} hover={st.ctrlHover} title={txt.settings} onClick={() => { setSettingsOpen((v) => !v); setInfoOpen(false); setOpenChip(null); }}>
          {IconGear}
        </HButton>
      </div>

      {/* --- modal: about --- */}
      {infoOpen && (
        <div style={st.modalBackdrop} onClick={() => setInfoOpen(false)}>
          <div style={st.modal} onClick={(e) => e.stopPropagation()}>
            <div style={st.modalHead}>
              <span style={st.modalIcon}>{IconInfo}</span>
              <div style={st.modalTitleCol}><div style={st.modalTitle}>{txt.about}</div></div>
              <HButton base={st.modalClose} hover={st.closeHover} onClick={() => setInfoOpen(false)}>✕</HButton>
            </div>
            <div style={st.modalBody}>
              <div style={st.infoText}>{txt.aboutText}</div>
              <div style={st.modalDivider} />
              <div style={st.modalSecLabel}>{txt.statusH}</div>
              {statuses.map((s) => (
                <div key={s.code} style={st.infoRow2}>
                  <span style={{ width: "12px", height: "12px", borderRadius: "3px", flex: "0 0 auto", background: T.status[s.code] }} />
                  <span style={{ fontFamily: T.fontMono, fontSize: "11px", fontWeight: 700, color: T.muted, width: "24px", flex: "0 0 auto" }}>{s.code}</span>
                  <span style={{ fontSize: "13px", color: T.text }}>{nm(s)}</span>
                </div>
              ))}
              <div style={st.modalDivider} />
              <div style={st.infoNote}>{txt.approx}</div>
              <div style={st.infoNote}>
                <a href="https://github.com/adamgasiorek/dodoatlas#credits" style={{ color: "inherit" }}>{txt.rangeCredits}</a>
              </div>
              <div style={st.infoNote}>
                <a href="https://github.com/adamgasiorek/dodoatlas/blob/main/PHOTOS.md" style={{ color: "inherit" }}>{txt.photoCredits}</a>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* --- modal: map settings --- */}
      {settingsOpen && (
        <div style={st.modalBackdrop} onClick={() => setSettingsOpen(false)}>
          <div style={st.modal} onClick={(e) => e.stopPropagation()}>
            <div style={st.modalHead}>
              <span style={st.modalIcon}>{IconGear}</span>
              <div style={st.modalTitleCol}><div style={st.modalTitle}>{txt.settingsTitle}</div></div>
              <HButton base={st.modalClose} hover={st.closeHover} onClick={() => setSettingsOpen(false)}>✕</HButton>
            </div>
            <div style={st.modalBody}>
              <div style={st.modalSecLabel}>{txt.mapLayers}</div>
              {[["borders", txt.borders], ["names", txt.names], ["ranges", txt.ranges]].map(([k, label]) => (
                <HButton
                  key={k}
                  base={{ display: "flex", alignItems: "center", gap: "12px", width: "100%", textAlign: "left", border: "none", background: "transparent", color: T.text, borderRadius: T.radiusSm + "px", padding: "12px 10px", fontSize: "14px", fontFamily: T.fontBody, fontWeight: 500, cursor: "pointer" }}
                  hover={{ background: T.rowHoverBg }}
                  onClick={() => toggleLayer(k)}
                >
                  <span style={{ flex: 1 }}>{label}</span>
                  <span style={swTrack(mapLayers[k])}><span style={swKnob(mapLayers[k])} /></span>
                </HButton>
              ))}
              <div style={st.modalDivider} />
              <div style={st.modalSecLabel}>{txt.lang}</div>
              <div style={st.langSeg}>
                <button style={langOpt(lang === "pl")} onClick={() => setLang("pl")}>Polski</button>
                <button style={langOpt(lang === "en")} onClick={() => setLang("en")}>English</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ---------- species detail panel ----------
function DetailPanel({ st, sp, groups, statuses, lang, txt, nm, image, onClose, onCenter }) {
  const scol = T.status[sp.iucn], gcol = T.group[sp.group];
  const stc = statuses.find((s) => s.code === sp.iucn);
  const gLabel = nm(groups.find((g) => g.id === sp.group));
  const desc = lang === "pl" ? sp.descPl : sp.descEn;

  return (
    <>
      <div style={st.detailImgWrap}>
        <div
          style={{
            position: "absolute", inset: 0,
            background: image ? `center/cover no-repeat url(${image})` : T.chipBg,
          }}
        />
        <div style={st.detailScrim} />
        <button style={st.detailBack} onClick={onClose} title={txt.close}>✕</button>
      </div>
      <div style={st.detailBody}>
        <div style={st.detailName}>{nm(sp)}</div>
        <div style={st.detailSub}>{sp.sci + "  ·  " + gLabel}</div>
        <div style={st.detailStatusRow}>
          <span style={{ display: "inline-flex", alignItems: "center", gap: "7px", fontSize: "13px", fontWeight: 700, color: textOn(scol), background: scol, borderRadius: "999px", padding: "4px 12px 4px 10px" }}>
            <span style={{ width: "8px", height: "8px", borderRadius: "50%", background: "rgba(255,255,255,0.9)" }} />
            {nm(stc)}
          </span>
          <span style={st.detailIucn}>{sp.iucn + " · IUCN"}</span>
        </div>
        <div style={st.detailActions}>
          <HButton base={st.centerFull} hover={st.centerFullHover} onClick={onCenter}>
            {IconCenter}
            <span>{txt.center}</span>
          </HButton>
        </div>
        <div style={st.detailDivider} />
        <div style={st.detailDesc}>{desc}</div>
        <div style={st.infoRow}>
          <span style={st.infoIcon}>◐</span>
          <span style={st.infoLabel}>{txt.family}</span>
          <span style={{ display: "inline-flex", alignItems: "center", gap: "6px", fontSize: "12.5px", fontWeight: 600, color: T.text, background: hexA(gcol, 0.16), border: "1px solid " + hexA(gcol, 0.5), borderRadius: "999px", padding: "3px 10px 3px 8px", marginLeft: "auto" }}>
            <span style={{ width: "8px", height: "8px", borderRadius: "50%", background: gcol }} />
            {gLabel}
          </span>
        </div>
        <div style={st.infoRow}>
          <span style={st.infoIcon}>◍</span>
          <span style={st.infoLabel}>{txt.rangeLbl}</span>
          <span style={st.infoVal}>{txt.approx}</span>
        </div>
      </div>
    </>
  );
}

// ---------- styles (port of the project's s_ objects) ----------
function makeStyles(showDetail, narrow) {
  const rr = T.radius, rs = T.radiusSm;
  const iconBtn = { width: "46px", height: "46px", borderRadius: "50%", border: "1px solid " + T.chipBorder, background: T.cardBg, color: T.text, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", boxShadow: "0 3px 12px rgba(15,25,20,0.18)" };
  const shell = {
    position: "absolute", top: "16px", left: "16px", width: "min(474px, calc(100% - 32px))",
    maxHeight: "calc(100% - 32px)", display: "flex", flexDirection: "column", zIndex: 16,
    background: "rgba(247,242,233,0.93)", border: "1px solid " + T.cardBorder, borderRadius: "22px",
    boxShadow: "0 12px 34px rgba(15,25,20,0.26)", backdropFilter: "blur(16px)",
    WebkitBackdropFilter: "blur(16px)", overflow: "hidden",
  };
  if (showDetail) shell.bottom = "16px";
  return {
    app: {
      position: "absolute", inset: 0, overflow: "hidden",
      backgroundColor: "#03060f",
      // dark "space" + a subtle nebula (stars are drawn by <Starfield/> on a canvas)
      backgroundImage: `${NEBULA}, radial-gradient(150% 120% at 50% 42%, #0b1a30 0%, #060d1c 46%, #03060f 100%)`,
      color: T.text, fontFamily: T.fontBody, fontSize: "14px",
    },
    globeBox: { position: "absolute", inset: 0, zIndex: 1 },
    markerLayer: { position: "absolute", inset: 0, zIndex: 3, pointerEvents: "none", overflow: "hidden" },

    shell,
    searchRow: { flex: "0 0 auto", display: "flex", alignItems: "center", gap: "9px", padding: "0 7px 0 14px", height: "50px" },
    searchLogo: { flex: "0 0 auto", width: "30px", height: "30px", borderRadius: "9px", background: T.logoBg, color: T.logoColor, display: "flex", alignItems: "center", justifyContent: "center", fontSize: "18px" },
    searchWord: { flex: "0 0 auto", fontFamily: T.fontHead, fontWeight: 700, fontSize: "17px", letterSpacing: "-0.01em", color: T.brandColor, whiteSpace: "nowrap" },
    searchSep: { flex: "0 0 auto", width: "1px", height: "26px", background: T.chipBorder, margin: "0 3px" },
    searchInput: { flex: 1, minWidth: 0, border: "none", outline: "none", background: "transparent", color: T.inputText, fontSize: "15px", fontFamily: T.fontBody, fontWeight: 500 },
    searchClear: { flex: "0 0 auto", width: "34px", height: "34px", borderRadius: "50%", border: "none", background: "transparent", color: T.muted, cursor: "pointer", fontSize: "13px" },
    searchBtn: { flex: "0 0 auto", width: "38px", height: "38px", borderRadius: "50%", background: T.accent, color: T.accentText, display: "flex", alignItems: "center", justifyContent: "center", boxShadow: "0 3px 10px " + hexA(T.accent, 0.4) },
    shellDivider: { flex: "0 0 auto", height: "1px", background: T.panelBorder },
    shellBody: { flex: 1, minHeight: 0, overflowY: "auto" },
    bodyPad: { padding: "8px 12px 14px" },
    dropEmpty: { padding: "22px 12px", textAlign: "center", color: T.muted, fontSize: "13px" },

    detailImgWrap: { position: "relative", width: "100%", aspectRatio: "4 / 3", background: T.chipBg },
    detailScrim: { position: "absolute", top: 0, left: 0, right: 0, height: "70px", background: "linear-gradient(rgba(0,0,0,0.3), rgba(0,0,0,0))", pointerEvents: "none" },
    detailBack: { position: "absolute", top: "12px", right: "12px", width: "34px", height: "34px", borderRadius: "50%", border: "none", cursor: "pointer", background: "rgba(0,0,0,0.5)", color: "#fff", fontSize: "13px", lineHeight: 1, display: "flex", alignItems: "center", justifyContent: "center" },
    detailBody: { padding: "16px 18px 22px" },
    detailName: { fontFamily: T.fontHead, fontWeight: 700, fontSize: "25px", lineHeight: 1.08, letterSpacing: "-0.01em", color: T.brandColor },
    detailSub: { fontSize: "13.5px", color: T.muted, marginTop: "4px" },
    detailStatusRow: { display: "flex", alignItems: "center", gap: "9px", margin: "13px 0 4px" },
    detailIucn: { fontFamily: T.fontMono, fontSize: "11px", color: T.muted, letterSpacing: "0.04em" },
    detailActions: { margin: "16px 0 4px" },
    centerFull: { width: "100%", display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "9px", cursor: "pointer", borderRadius: rs + "px", padding: "12px", fontSize: "13.5px", fontWeight: 700, fontFamily: T.fontBody, background: T.accent, color: T.accentText, border: "none", boxShadow: "0 4px 14px " + hexA(T.accent, 0.4) },
    centerFullHover: { filter: "brightness(1.05)" },
    detailDivider: { height: "1px", background: T.panelBorder, margin: "18px 0" },
    detailDesc: { fontSize: "14px", lineHeight: 1.55, color: T.text },
    infoRow: { display: "flex", alignItems: "center", gap: "10px", marginTop: "13px", fontSize: "13px" },
    infoIcon: { flex: "0 0 auto", width: "22px", textAlign: "center", color: T.muted, fontSize: "14px" },
    infoLabel: { color: T.muted, minWidth: "58px" },
    infoVal: { color: T.text, fontWeight: 500 },

    chipRow: narrow
      ? { position: "absolute", top: "82px", left: "16px", right: "16px", display: "flex", alignItems: "center", gap: "9px", zIndex: 6, flexWrap: "wrap" }
      : { position: "absolute", top: "20px", left: "502px", right: "124px", display: "flex", alignItems: "center", gap: "9px", zIndex: 6, flexWrap: "wrap" },
    chipCtrl: { position: "relative", flex: "0 0 auto" },
    chipKey: { color: T.muted, fontWeight: 600 },
    chipVal: { fontWeight: 700, color: T.brandColor },
    chipCount: { fontFamily: T.fontMono, fontSize: "10.5px", fontWeight: 800, background: "rgba(255,255,255,0.28)", borderRadius: "999px", minWidth: "17px", height: "17px", display: "inline-flex", alignItems: "center", justifyContent: "center", padding: "0 4px" },
    ctrlHover: { boxShadow: "0 5px 14px rgba(15,25,20,0.24)", transform: "translateY(-1px)" },
    pop: { position: "absolute", top: "calc(100% + 8px)", left: 0, minWidth: "224px", background: T.cardBg, border: "1px solid " + T.cardBorder, borderRadius: rr + 2 + "px", boxShadow: T.cardShadow, padding: "8px", display: "flex", flexDirection: "column", gap: "2px", zIndex: 9, animation: "dodoPop .16s ease" },

    topRight: { position: "absolute", top: "16px", right: "16px", display: "flex", gap: "9px", zIndex: 7 },
    iconBtn,
    iconBtnActive: { ...iconBtn, background: T.accentSoftBg, border: "1px solid " + T.accentBorder, color: T.accent },

    modalBackdrop: { position: "absolute", inset: 0, zIndex: 20, background: "rgba(8,18,14,0.36)", backdropFilter: "blur(3px)", WebkitBackdropFilter: "blur(3px)", display: "flex", alignItems: "center", justifyContent: "center", animation: "dodoFade .18s ease" },
    modal: { width: "392px", maxWidth: "88%", maxHeight: "84%", overflowY: "auto", background: T.cardBg, border: "1px solid " + T.cardBorder, borderRadius: rr + 6 + "px", boxShadow: T.cardShadow, animation: "dodoPop .2s ease" },
    modalHead: { display: "flex", alignItems: "center", gap: "12px", padding: "17px 18px", borderBottom: "1px solid " + T.panelBorder },
    modalIcon: { width: "38px", height: "38px", flex: "0 0 auto", borderRadius: rr + "px", background: T.accentSoftBg, color: T.accent, display: "flex", alignItems: "center", justifyContent: "center" },
    modalTitleCol: { flex: 1, minWidth: 0 },
    modalTitle: { fontFamily: T.fontHead, fontWeight: 700, fontSize: "17px", color: T.brandColor, lineHeight: 1.1 },
    modalClose: { flex: "0 0 auto", width: "32px", height: "32px", borderRadius: "999px", border: "1px solid " + T.chipBorder, background: T.chipBg, color: T.muted, cursor: "pointer", fontSize: "12px" },
    closeHover: { background: T.chipHoverBg, color: T.text },
    modalBody: { padding: "14px 16px 18px" },
    modalSecLabel: { fontFamily: T.fontMono, fontSize: "10px", fontWeight: 600, letterSpacing: "0.12em", textTransform: "uppercase", color: T.muted, margin: "10px 6px 8px" },
    langSeg: { display: "flex", gap: "7px", padding: "0 6px 4px" },
    modalDivider: { height: "1px", background: T.panelBorder, margin: "14px 6px 2px" },
    infoText: { fontSize: "14px", lineHeight: 1.55, color: T.text, padding: "2px 6px 6px" },
    infoRow2: { display: "flex", alignItems: "center", gap: "11px", padding: "5px 6px" },
    infoNote: { fontSize: "12px", color: T.muted, padding: "4px 6px 2px" },
  };
}
