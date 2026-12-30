# 🦤 Dodo Atlas

[![CI](https://github.com/adamgasiorek/dodoatlas/actions/workflows/ci.yml/badge.svg)](https://github.com/adamgasiorek/dodoatlas/actions/workflows/ci.yml)

**An interactive atlas of animal ranges on a 3D globe.** Try it at **[dodoatlas.com](https://dodoatlas.com)**.

- 🌍 50 species with their approximate ranges drawn on the globe
- 🔎 Search, plus filters by animal group and IUCN conservation status
- 🇵🇱 🇬🇧 Polish and English
- ✏️ A password-protected species editor

Built with React, Vite and MapLibre GL. Runs on Cloudflare Workers and D1.

## Quick start

You need **Node 22.19+** (see [.nvmrc](.nvmrc)), but no account, API key or `.env`.

```bash
nvm use
npm install
npm run dev
```

Open <http://localhost:5173>. The first run creates a local SQLite copy of the database in `.wrangler/`.

| Command | What it does |
| --- | --- |
| `npm run dev` | App and API with live reload |
| `npm test` | API tests against the local database |
| `npm run lint` | oxlint |
| `npm run build` | Production build |
| `npm run deploy` | Build, migrate the database and deploy |

## How it works

| Part | Where |
| --- | --- |
| **App** | React, in [src/](src). API client: [src/api/atlas.js](src/api/atlas.js) |
| **API** | A Cloudflare Worker, [worker/index.js](worker/index.js) |
| **Data** | D1 (SQLite): `species`, `groups`, `statuses` and `ranges`, defined in [migrations/](migrations) |
| **Photos** | `public/photos/<id>.jpg`, unless the species has its own `photo_url` |
| **Map** | [OpenFreeMap](https://openfreemap.org) vector tiles with our own style, [src/map/style.js](src/map/style.js) |

| Endpoint | Access |
| --- | --- |
| `GET /api/atlas` | Public: species, groups and statuses |
| `GET /api/ranges/<id>` | Public: one species' range as GeoJSON |
| `PUT /api/admin/species/<id>` | Admin only: edits a species |

**Changing the schema or data:** add a new numbered file to `migrations/`; never edit one that has
already been deployed. Edits made in the admin live only in the deployed database, not in
`migrations/0002_seed.sql`. D1 Time Travel can restore any minute of the last 7 days.

## Admin

The species editor ([src/admin.jsx](src/admin.jsx)) is at `/admin`. The login is `admin` and the
password is the `ADMIN_PASSWORD` Worker secret. To try it locally:

```bash
cp .dev.vars.example .dev.vars
```

In production, set a long random password. Never reuse the one from `.dev.vars.example`, which is public:

```bash
npx wrangler secret put ADMIN_PASSWORD
```

## Security

- No secrets in the repository: they live in Cloudflare Worker secrets and GitHub Actions secrets.
  `.env*` and `.dev.vars` are git-ignored.
- The admin stays off until `ADMIN_PASSWORD` has at least 16 characters, and it only accepts logins over HTTPS.
- There is no limit on login attempts, so the password has to be random, not just long.
- The Worker checks every edit before saving it, and all SQL values are bound parameters.

Found a vulnerability? Please report it
[privately](https://github.com/adamgasiorek/dodoatlas/security/advisories/new), not in a public issue.

## Deploying

Every push runs lint, tests and the build ([ci.yml](.github/workflows/ci.yml)). A push to `main` then
deploys: it creates the D1 database if it is missing, applies new migrations and uploads the app.

This needs one repository secret, `CLOUDFLARE_API_TOKEN`: a Cloudflare token made from the
*Edit Cloudflare Workers* template plus the *Account → D1 → Edit* permission. Without it, pushes to
`main` only build. To deploy by hand, run `npx wrangler login` and then `npm run deploy`.

## Credits

- **Map:** © [OpenFreeMap](https://openfreemap.org) © [OpenMapTiles](https://www.openmaptiles.org/)
  © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors, [Natural Earth](https://www.naturalearthdata.com)
- **Ranges:** [iNaturalist Open Range Maps](https://www.inaturalist.org/pages/range_maps),
  [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), cleaned and simplified. They are modelled from
  sightings, so still approximate. Six species keep a hand-drawn outline; see
  [the migration](migrations/0003_inaturalist_ranges.sql).
- **Photos:** Wikimedia Commons; authors and licences are listed in [PHOTOS.md](PHOTOS.md)
