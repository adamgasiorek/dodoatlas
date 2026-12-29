# Dodo Atlas

Interactive atlas of animal ranges on a 3D globe — Vite + React + MapLibre GL.
Species (family / IUCN status filters, search, PL/EN i18n) on an OpenFreeMap vector
basemap, with the selected species' range drawn on the sphere.

## Running

```
npm install && npm run dev      →  http://localhost:5173
```

Requires a `.env` with `VITE_FIREBASE_PROJECT_ID` (template: `.env.example`) — without it the
app has no data source. **Node 20.19+** (Vite 8).

## Architecture

Everything is on Firebase (free Spark plan) + OpenFreeMap for the map; the app is a static build:

- **Data** → Firestore: `species`, `groups`, `statuses`, `ranges` collections
  (public read-only via [firestore.rules](firestore.rules); `ranges.feature` is the GeoJSON
  Feature as a JSON string, because Firestore forbids nested arrays). Client:
  [src/api/atlas.js](src/api/atlas.js) (plain `fetch` to the Firestore REST API, no SDK).
- **Photos** → Firebase Hosting, `public/photos/<id>.jpg` (a species' `photo_url` overrides it).
- **Map basemap** → [OpenFreeMap](https://openfreemap.org): free vector tiles (OpenMapTiles
  schema), fonts and a Natural Earth relief raster, no key and nothing hosted by us. Our own
  style on top: [src/map/style.js](src/map/style.js).
- **Hosting** → Firebase Hosting; **auto-deploy** via GitHub Actions on push to `main`
  (secrets: `FIREBASE_PROJECT_ID`, `FIREBASE_SERVICE_ACCOUNT`).
- **MCP** → [.mcp.json](.mcp.json) registers the Firebase MCP server for Claude Code
  (uses the `firebase login` session).

Data changes: Firebase Console → Firestore (or through the MCP). The species seed (to
rebuild the data from scratch) lives in [src/map/atlasData.js](src/map/atlasData.js).

## One-off migration from Supabase

1. `npx firebase-tools login`, then in the Firebase Console create the Firestore database
   (Build → Firestore → Create database, Native mode, region e.g. `eur3`).
2. `npx firebase-tools deploy --only firestore:rules`
3. Unpause the Supabase project, put `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` in `.env`
   and run `node --env-file=.env scripts/migrate-from-supabase.mjs export`
   (→ `migration/*.json` + `public/photos/`; commit both — public data — to import on another machine).
4. Firebase Console → Project settings → Service accounts → *Generate new private key* →
   save it as `service-account.json` (git-ignored), then
   `GOOGLE_APPLICATION_CREDENTIALS=service-account.json node scripts/migrate-from-supabase.mjs import`
5. Check `npm run dev`, commit `public/photos/`, push → CI deploys. Delete the service-account
   key afterwards (Console → IAM → Service accounts → Keys).

## Attribution

© OpenFreeMap © OpenMapTiles © OpenStreetMap, Natural Earth — shown in the map footer.
