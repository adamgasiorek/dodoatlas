import { THEME } from "./theme";

// Map basemap: OpenFreeMap (https://openfreemap.org) — free vector tiles in the
// OpenMapTiles schema, no key, no limits. We host nothing ourselves: tiles, glyphs
// and the Natural Earth raster (shaded relief for the low-zoom globe) all come
// from tiles.openfreemap.org. The layers below are our own, small style on top
// of that schema (OpenMapTiles layer/field names: water, landcover, boundary, place…).
const OFM = "https://tiles.openfreemap.org";
const FONT = ["Noto Sans Regular"];

const GREEN = "#bdd69e"; // ONE shared green for all vegetation (forest, grass, farmland, parks)
const C = {
  earth: "#efe9d8", // warm base land, not a "washed-out grey"
  water: "#2e76ae", // deep blue water
  sand: "#e7dfc9",
  ice: "#f4f6f6",
  border: "#a6a197",
  road: "#ffffff",
  label: "#5c5a55",
  halo: "#ffffff",
};

// Smaller country-name font, scaled by zoom and country rank (OpenMapTiles
// `rank`: 1 = largest countries).
const COUNTRY_NAMES_TEXT_SIZE = [
  "interpolate",
  ["linear"],
  ["zoom"],
  2,
  ["case", ["<=", ["get", "rank"], 2], 9, 6],
  6,
  ["case", ["<=", ["get", "rank"], 3], 13, 8],
  8,
  ["case", ["<=", ["get", "rank"], 4], 15, 9],
];
const NAME = ["coalesce", ["get", "name:pl"], ["get", "name:latin"], ["get", "name"]];

// Layers toggled from the UI (Map settings). The UI controls them via
// setLayoutProperty("visibility").
export const COUNTRY_BORDERS_LAYER = "boundaries_country";
export const COUNTRY_NAMES_LAYER = "places_country";

// Species range layer (fill + outline). A single GeoJSON source updated
// dynamically by BaseMap: setData() with the selected species' range (or an
// empty FeatureCollection). Color comes from the feature's `color` property (group color).
export const RANGE_SOURCE = "atlas-range";
export const RANGE_FILL_LAYER = "atlas-range-fill";
export const RANGE_OUTLINE_LAYER = "atlas-range-outline";

const EMPTY_FC = { type: "FeatureCollection", features: [] };
const omt = (layer) => ({ source: "openmaptiles", "source-layer": layer });

// Full MapLibre style. Roads and labels (other than country names) are off by
// default (animal atlas); country names are hidden until enabled in Settings.
export function buildStyle({ roads = false, labels = false } = {}) {
  const base = [
    { id: "background", type: "background", paint: { "background-color": C.earth } },
    // Natural Earth shaded relief — gives the globe its vegetation/desert tint at
    // low zoom; fades out as OSM landcover takes over.
    {
      id: "natural_earth",
      type: "raster",
      source: "ne2_shaded",
      maxzoom: 7,
      paint: { "raster-opacity": ["interpolate", ["linear"], ["zoom"], 0, 0.55, 6, 0.15] },
    },
    {
      id: "landcover",
      type: "fill",
      ...omt("landcover"),
      paint: {
        "fill-antialias": false,
        "fill-color": [
          "match",
          ["get", "class"],
          ["wood", "grass", "farmland", "wetland"], GREEN,
          "sand", C.sand,
          "ice", C.ice,
          C.earth,
        ],
      },
    },
    { id: "park", type: "fill", ...omt("park"), paint: { "fill-color": GREEN } },
    {
      id: "water",
      type: "fill",
      ...omt("water"),
      filter: ["!=", ["get", "brunnel"], "tunnel"],
      paint: { "fill-color": C.water },
    },
    {
      id: "waterway",
      type: "line",
      ...omt("waterway"),
      filter: ["==", ["get", "class"], "river"],
      paint: { "line-color": C.water, "line-width": ["interpolate", ["linear"], ["zoom"], 4, 0.5, 10, 2] },
    },
    {
      id: COUNTRY_BORDERS_LAYER,
      type: "line",
      ...omt("boundary"),
      filter: ["all", ["==", ["get", "admin_level"], 2], ["!=", ["get", "maritime"], 1]],
      layout: { "line-join": "round" },
      paint: {
        "line-color": C.border,
        "line-width": ["interpolate", ["linear"], ["zoom"], 1, 0.6, 6, 1.4],
      },
    },
  ];

  const roadLayers = [
    {
      id: "roads_major",
      type: "line",
      ...omt("transportation"),
      filter: ["match", ["get", "class"], ["motorway", "trunk", "primary", "secondary"], true, false],
      layout: { "line-join": "round", "line-cap": "round" },
      paint: { "line-color": C.road, "line-width": ["interpolate", ["linear"], ["zoom"], 5, 0.5, 10, 2] },
    },
  ];

  const labelText = (size) => ({
    "text-field": NAME,
    "text-font": FONT,
    "text-size": size,
    "text-max-width": 7,
  });
  const labelPaint = { "text-color": C.label, "text-halo-color": C.halo, "text-halo-width": 1.2 };
  const labelLayers = [
    {
      id: "water_name",
      type: "symbol",
      ...omt("water_name"),
      layout: labelText(11),
      paint: { ...labelPaint, "text-color": "#e8f1f8", "text-halo-color": C.water },
    },
    {
      id: "places_locality",
      type: "symbol",
      ...omt("place"),
      filter: ["match", ["get", "class"], ["city", "town"], true, false],
      layout: labelText(["interpolate", ["linear"], ["zoom"], 4, 9, 10, 14]),
      paint: labelPaint,
    },
  ];

  // Species range layers — drawn over land, water and borders, below the labels
  // so country names stay legible on top.
  const rangeLayers = [
    {
      id: RANGE_FILL_LAYER,
      type: "fill",
      source: RANGE_SOURCE,
      paint: {
        "fill-color": ["coalesce", ["get", "color"], THEME.accent],
        "fill-opacity": ["case", ["==", ["get", "selected"], true], 0.5, 0.32],
      },
    },
    {
      id: RANGE_OUTLINE_LAYER,
      type: "line",
      source: RANGE_SOURCE,
      layout: { "line-join": "round" },
      paint: {
        "line-color": ["coalesce", ["get", "color"], THEME.accent],
        "line-width": ["case", ["==", ["get", "selected"], true], 2.4, 1.4],
        "line-opacity": 0.9,
      },
    },
  ];

  const countryNames = {
    id: COUNTRY_NAMES_LAYER,
    type: "symbol",
    ...omt("place"),
    filter: ["==", ["get", "class"], "country"],
    layout: { ...labelText(COUNTRY_NAMES_TEXT_SIZE), visibility: "none" },
    paint: labelPaint,
  };

  return {
    version: 8,
    glyphs: `${OFM}/fonts/{fontstack}/{range}.pbf`,
    sources: {
      openmaptiles: {
        type: "vector",
        url: `${OFM}/planet`, // TileJSON carries the OpenFreeMap/OpenMapTiles/OSM attribution
      },
      ne2_shaded: {
        type: "raster",
        tiles: [`${OFM}/natural_earth/ne2sr/{z}/{x}/{y}.png`],
        tileSize: 256,
        maxzoom: 6,
        attribution: '<a href="https://www.naturalearthdata.com">Natural Earth</a>',
      },
      // species ranges — dynamic GeoJSON updated from BaseMap
      [RANGE_SOURCE]: { type: "geojson", data: EMPTY_FC },
    },
    layers: [
      ...base,
      ...(roads ? roadLayers : []),
      ...rangeLayers,
      ...(labels ? labelLayers : []),
      countryNames,
    ],
  };
}
