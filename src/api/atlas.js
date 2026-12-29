// Atlas data layer — source: our API (worker/index.js) over Cloudflare D1.
// The rest of the app works with the domain objects (camelCase) returned here.
// Tables: migrations/0001_schema.sql. Photos: static files, public/photos/<id>.jpg.

const PHOTOS_BASE = "/photos";

// --- row mapping (snake_case fields) → domain (camelCase) ---
const mapSpecies = (r) => ({
  id: r.id,
  group: r.group_id,
  iucn: r.iucn_code,
  sci: r.sci_name,
  pl: r.name_pl,
  en: r.name_en,
  descPl: r.desc_pl,
  descEn: r.desc_en,
  centroid: r.centroid,
  photo: r.photo_url ?? `${PHOTOS_BASE}/${r.id}.jpg`,
});
const mapGroup = (r) => ({ id: r.id, pl: r.name_pl, en: r.name_en });
const mapStatus = (r) => ({ code: r.code, pl: r.name_pl, en: r.name_en, order: r.sort });

const rangeCache = new Map();

export async function get(path) {
  const res = await fetch(`/api/${path}`);
  if (!res.ok) throw new Error(`api: ${path} → ${res.status}`);
  return res.json();
}

// Range geometry for a single species (GeoJSON Feature). Cached in memory.
export async function getRange(id) {
  if (rangeCache.has(id)) return rangeCache.get(id);
  const feature = await get(`ranges/${encodeURIComponent(id)}`); // 404 → throws
  rangeCache.set(id, feature);
  return feature;
}

// Convenience loader for the whole dictionary set + species index.
export async function getAtlas() {
  const { species, groups, statuses } = await get("atlas");
  return {
    species: species.map(mapSpecies),
    groups: groups.map(mapGroup),
    statuses: statuses.map(mapStatus),
  };
}
