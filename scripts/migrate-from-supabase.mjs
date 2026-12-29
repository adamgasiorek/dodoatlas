// One-off migration Supabase → Firebase. Two steps:
//
//   node --env-file=.env scripts/migrate-from-supabase.mjs export
//     Reads the tables through PostgREST (publishable key) into migration/*.json and
//     downloads species photos into public/photos/<id>.jpg (served by Hosting).
//     Needs SUPABASE_URL + SUPABASE_KEY (or the old VITE_SUPABASE_*) and an UNPAUSED project.
//
//   GOOGLE_APPLICATION_CREDENTIALS=service-account.json \
//     node scripts/migrate-from-supabase.mjs import
//     Writes migration/*.json into Firestore (species, groups, statuses, ranges).
//     The key: Firebase Console → Project settings → Service accounts → Generate new private key.
import { mkdir, readFile, writeFile } from "node:fs/promises";

const TABLES = { species: "id", groups: "id", statuses: "code", ranges: "id" };
const OUT = "migration";
const step = process.argv[2];

if (step === "export") {
  const url = process.env.SUPABASE_URL ?? process.env.VITE_SUPABASE_URL;
  const key = process.env.SUPABASE_KEY ?? process.env.VITE_SUPABASE_ANON_KEY;
  if (!url || !key) throw new Error("missing SUPABASE_URL / SUPABASE_KEY");
  const get = async (path) => {
    const res = await fetch(`${url}/rest/v1/${path}`, {
      headers: { apikey: key, Authorization: `Bearer ${key}` },
    });
    if (!res.ok) throw new Error(`${path} → ${res.status} ${await res.text()}`);
    return res.json();
  };

  await mkdir(OUT, { recursive: true });
  await mkdir("public/photos", { recursive: true });
  const data = {};
  for (const t of Object.keys(TABLES)) {
    data[t] = await get(`${t}?select=*`);
    console.log(`${t}: ${data[t].length}`);
  }

  // Photos: Supabase-hosted ones move to Hosting (/photos/<id>.jpg, the app default);
  // an external photo_url (e.g. Wikimedia) stays as it is.
  const missing = [];
  for (const s of data.species) {
    const src = s.photo_url ?? `${url}/storage/v1/object/public/photos/${s.id}.jpg`;
    if (!src.startsWith(url)) continue;
    const res = await fetch(src);
    if (!res.ok) { missing.push(s.id); continue; }
    await writeFile(`public/photos/${s.id}.jpg`, Buffer.from(await res.arrayBuffer()));
    s.photo_url = null;
  }
  if (missing.length) console.warn(`no photo (${missing.length}): ${missing.join(", ")}`);

  for (const [t, rows] of Object.entries(data)) {
    await writeFile(`${OUT}/${t}.json`, JSON.stringify(rows, null, 2));
  }
  console.log(`saved to ${OUT}/ and public/photos/`);
} else if (step === "import") {
  const { initializeApp, applicationDefault } = await import("firebase-admin/app");
  const { getFirestore } = await import("firebase-admin/firestore");
  const rc = JSON.parse(await readFile(".firebaserc", "utf8"));
  initializeApp({ credential: applicationDefault(), projectId: rc.projects.default });
  const db = getFirestore();

  for (const [t, idField] of Object.entries(TABLES)) {
    const rows = JSON.parse(await readFile(`${OUT}/${t}.json`, "utf8"));
    const writer = db.bulkWriter();
    for (const r of rows) {
      // Firestore does not allow nested arrays (GeoJSON coordinates) → the Feature is a JSON string.
      const doc = t === "ranges" ? { id: r.id, feature: JSON.stringify(r.feature) } : r;
      writer.set(db.collection(t).doc(String(r[idField])), doc);
    }
    await writer.close();
    console.log(`${t}: ${rows.length} → Firestore`);
  }
} else {
  console.error("usage: migrate-from-supabase.mjs export | import");
  process.exit(1);
}
