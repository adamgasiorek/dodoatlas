# Dodo Atlas

Interactive atlas of animal ranges on a 3D globe — Vite + React + MapLibre GL.
Species (family / IUCN status filters, search, PL/EN i18n) on an OpenFreeMap vector
basemap, with the selected species' range drawn on the sphere.

Live: <https://dodoatlas.com>

## Running

```
nvm use && npm install && npm run dev      →  http://localhost:5173
```

**Node 22.19+** (`.nvmrc`). No account or `.env` needed: `npm run dev` creates a local
SQLite copy of the database (in `.wrangler/`) and runs the API next to Vite. `npm test` checks the API.

## Architecture

Everything is on Cloudflare (free plan) + OpenFreeMap for the map:

- **Data** → D1 (SQLite): `species`, `groups`, `statuses`, `ranges` tables, defined in
  [migrations/](migrations).
- **API** → a Worker, [worker/index.js](worker/index.js): `GET /api/atlas` and
  `GET /api/ranges/<id>`, plus the password-protected `PUT /api/admin/species/<id>`. Client: [src/api/atlas.js](src/api/atlas.js).
- **Admin** → [/admin](https://dodoatlas.com/admin), a species editor
  ([src/admin.jsx](src/admin.jsx)). Login `admin` plus the `ADMIN_PASSWORD` Worker secret; it stays off
  until that secret is set (at least 16 characters). Locally: `cp .dev.vars.example .dev.vars`.
- **App and photos** → static files on the same Worker; `public/photos/<id>.jpg`
  (a species' `photo_url` overrides it).
- **Map basemap** → [OpenFreeMap](https://openfreemap.org): free vector tiles (OpenMapTiles
  schema), fonts and a Natural Earth relief raster, no key and nothing hosted by us. Our own
  style on top: [src/map/style.js](src/map/style.js).

Schema or data changes: add a new numbered file to `migrations/`; never edit one that has
already been deployed. Species edited in the admin live only in the deployed database, not in
`migrations/0002_seed.sql`; D1 Time Travel can restore any minute of the last 7 days.

## CI and deploying

Every push runs lint, tests and the build on GitHub Actions
([.github/workflows/ci.yml](.github/workflows/ci.yml)). A push to `main` then deploys: it creates
the D1 database if it is missing, applies new migrations and uploads the app.

Deploying needs one repository secret, `CLOUDFLARE_API_TOKEN`: a Cloudflare token made from the
*Edit Cloudflare Workers* template plus the *Account → D1 → Edit* permission. Until it is set,
pushes to `main` only build.

By hand: `npx wrangler login`, then `npm run deploy`.

## Credits

© OpenFreeMap © OpenMapTiles © OpenStreetMap, Natural Earth — shown in the map footer.

- **Ranges:** [iNaturalist Open Range Maps](https://www.inaturalist.org/pages/range_maps),
  [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), cleaned and simplified. They are modelled from
  sightings, so still approximate. Six species keep a hand-drawn outline; see
  [the migration](migrations/0003_inaturalist_ranges.sql).
