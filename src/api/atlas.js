// Atlas data layer — source: Firestore (REST API).
// The rest of the app works with the domain objects (camelCase) returned here.
//
// Data model in Firestore (document id = id / code; fields keep the snake_case names):
//   species(id, group_id, iucn_code, sci_name, name_pl, name_en, desc_pl, desc_en, centroid, photo_url?)
//   groups(id, name_pl, name_en, sort)
//   statuses(code, name_pl, name_en, sort)
//   ranges(id, feature)   -- GeoJSON Feature as a JSON STRING (Firestore forbids nested arrays)
// Public read via firestore.rules, so no key or SDK is needed. Photos: static files
// on Firebase Hosting (public/photos/<id>.jpg → /photos/<id>.jpg).

const DB = `https://firestore.googleapis.com/v1/projects/${import.meta.env.VITE_FIREBASE_PROJECT_ID}/databases/(default)/documents`;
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

// --- Firestore REST client (plain fetch, no SDK) ---
// Typed Firestore value → plain JS value.
const fsValue = (v) =>
  "mapValue" in v ? fsFields(v.mapValue.fields)
  : "arrayValue" in v ? (v.arrayValue.values ?? []).map(fsValue)
  : "integerValue" in v ? Number(v.integerValue)
  : "nullValue" in v ? null
  : Object.values(v)[0];
const fsFields = (f = {}) =>
  Object.fromEntries(Object.entries(f).map(([k, v]) => [k, fsValue(v)]));

async function fsGet(path) {
  const res = await fetch(`${DB}/${path}`);
  if (!res.ok) throw new Error(`firestore: ${path} → ${res.status}`);
  return res.json();
}

// Whole collection (follows paging).
async function fsList(col, orderBy) {
  const rows = [];
  let token = "";
  do {
    const q = new URLSearchParams({ pageSize: "300" });
    if (orderBy) q.set("orderBy", orderBy);
    if (token) q.set("pageToken", token);
    const page = await fsGet(`${col}?${q}`);
    rows.push(...(page.documents ?? []).map((d) => fsFields(d.fields)));
    token = page.nextPageToken;
  } while (token);
  return rows;
}

export const getSpecies = async () => (await fsList("species")).map(mapSpecies);
export const getGroups = async () => (await fsList("groups", "sort")).map(mapGroup);
export const getStatuses = async () =>
  (await fsList("statuses", "sort")).map(mapStatus);

// Range geometry for a single species (GeoJSON Feature). Cached in memory.
export async function getRange(id) {
  if (rangeCache.has(id)) return rangeCache.get(id);
  const doc = await fsGet(`ranges/${encodeURIComponent(id)}`); // 404 → throws
  const feature = JSON.parse(fsFields(doc.fields).feature);
  rangeCache.set(id, feature);
  return feature;
}

// Convenience loader for the whole dictionary set + species index.
export async function getAtlas() {
  const [species, groups, statuses] = await Promise.all([
    getSpecies(),
    getGroups(),
    getStatuses(),
  ]);
  return { species, groups, statuses };
}
