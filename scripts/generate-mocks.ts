/**
 * Generator mocków DodoAtlas — NARZĘDZIE BUILD-TIME, nie działa w runtime.
 *
 * Uruchom: deno task mocks
 *
 * Skrypt jest deterministyczny (seeded PRNG, stały FIXED_NOW), więc dwa
 * uruchomienia dają bajt w bajt te same pliki. Aplikacja czyta tylko
 * wygenerowane `data/*.json` — nigdy tego skryptu. To pozwala mieć realistyczny
 * rozkład 126 zgłoszeń bez `Math.random()` w renderze.
 *
 * Generuje też placeholdery zdjęć do `static/photos/*.svg`, żeby prototyp
 * nie robił żadnych zapytań do internetu po obrazki.
 */

import type {
  Gmina,
  Grupa,
  Observation,
  PhenologyEntry,
  PromienRozmycia,
  Species,
  User,
} from "../types.ts";
import { fotoPelna } from "../lib/foto.ts";

const FIXED_NOW = "2026-08-17";
const TERAZ = new Date(`${FIXED_NOW}T12:00:00Z`);

// --- deterministyczny PRNG (mulberry32) ------------------------------------

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const rnd = mulberry32(20260817);
const pick = <T>(xs: readonly T[]): T => xs[Math.floor(rnd() * xs.length)];
const between = (a: number, b: number) => a + rnd() * (b - a);
const intBetween = (a: number, b: number) => Math.floor(between(a, b + 1));

function daysAgoToIso(days: number): string {
  const d = new Date(TERAZ.getTime() - days * 86_400_000);
  return d.toISOString().slice(0, 10);
}

// --- gminy powiatu wadowickiego -------------------------------------------

const GMINY: Gmina[] = [
  {
    slug: "andrychow",
    nazwa: "Andrychów",
    lat: 49.8553,
    lng: 19.3406,
    promienM: 6500,
  },
  {
    slug: "wadowice",
    nazwa: "Wadowice",
    lat: 49.8833,
    lng: 19.4931,
    promienM: 6000,
  },
  {
    slug: "kalwaria-zebrzydowska",
    nazwa: "Kalwaria Zebrzydowska",
    lat: 49.8676,
    lng: 19.6759,
    promienM: 5800,
  },
  {
    slug: "wieprz",
    nazwa: "Wieprz",
    lat: 49.9002,
    lng: 19.3831,
    promienM: 5000,
  },
  {
    slug: "stryszow",
    nazwa: "Stryszów",
    lat: 49.8272,
    lng: 19.6301,
    promienM: 4800,
  },
  {
    slug: "mucharz",
    nazwa: "Mucharz",
    lat: 49.8284,
    lng: 19.5324,
    promienM: 4200,
  },
  {
    slug: "lanckorona",
    nazwa: "Lanckorona",
    lat: 49.8470,
    lng: 19.7192,
    promienM: 4200,
  },
  {
    slug: "tomice",
    nazwa: "Tomice",
    lat: 49.9114,
    lng: 19.5235,
    promienM: 3800,
  },
  {
    slug: "brzeznica",
    nazwa: "Brzeźnica",
    lat: 49.9851,
    lng: 19.6052,
    promienM: 5200,
  },
  {
    slug: "spytkowice",
    nazwa: "Spytkowice",
    lat: 50.0143,
    lng: 19.5312,
    promienM: 5000,
  },
];

const GMINA_BY_SLUG = new Map(GMINY.map((g) => [g.slug, g]));

/**
 * Dolina Wieprzówki — od Rzyk w Beskidzie Małym, przez Andrychów, do ujścia
 * pod Wadowicami. Tu ma być gęściej, bo tam ludzie realnie chodzą.
 */
const KORYTARZ_WIEPRZOWKI: Array<{ lat: number; lng: number; gmina: string }> =
  [
    { lat: 49.7921, lng: 19.3305, gmina: "andrychow" },
    { lat: 49.8104, lng: 19.3288, gmina: "andrychow" },
    { lat: 49.8302, lng: 19.3341, gmina: "andrychow" },
    { lat: 49.8553, lng: 19.3406, gmina: "andrychow" },
    { lat: 49.8712, lng: 19.3608, gmina: "wieprz" },
    { lat: 49.8901, lng: 19.3902, gmina: "wieprz" },
    { lat: 49.8975, lng: 19.4285, gmina: "wieprz" },
    { lat: 49.8862, lng: 19.4661, gmina: "wadowice" },
  ];

/** Wagi gmin — Andrychów i okolice dostają najwięcej. */
const WAGI: Array<[string, number]> = [
  ["andrychow", 30],
  ["wieprz", 13],
  ["wadowice", 15],
  ["kalwaria-zebrzydowska", 8],
  ["stryszow", 7],
  ["mucharz", 6],
  ["lanckorona", 6],
  ["tomice", 6],
  ["brzeznica", 5],
  ["spytkowice", 5],
];
const WAGI_SUMA = WAGI.reduce((s, [, w]) => s + w, 0);

function losujGmine(): Gmina {
  let t = rnd() * WAGI_SUMA;
  for (const [slug, w] of WAGI) {
    t -= w;
    if (t <= 0) return GMINA_BY_SLUG.get(slug)!;
  }
  return GMINY[0];
}

/**
 * Losuje punkt: z prawdopodobieństwem 40% w korytarzu Wieprzówki,
 * inaczej w losowej gminie wg wag. Rozrzut jest w metrach przeliczonych na stopnie.
 */
function losujPozycje(): { lat: number; lng: number; gmina: string } {
  if (rnd() < 0.4) {
    const anchor = pick(KORYTARZ_WIEPRZOWKI);
    return {
      ...przesun(anchor.lat, anchor.lng, between(0, 2200)),
      gmina: anchor.gmina,
    };
  }
  const g = losujGmine();
  // sqrt daje równomierne pokrycie koła, nie zbitkę w centrum
  const r = Math.sqrt(rnd()) * g.promienM * 0.85;
  return { ...przesun(g.lat, g.lng, r), gmina: g.slug };
}

function przesun(lat: number, lng: number, metry: number) {
  const kat = rnd() * Math.PI * 2;
  const dLat = (metry * Math.sin(kat)) / 111_320;
  const dLng = (metry * Math.cos(kat)) /
    (111_320 * Math.cos((lat * Math.PI) / 180));
  return {
    lat: Number((lat + dLat).toFixed(6)),
    lng: Number((lng + dLng).toFixed(6)),
  };
}

// --- gatunki ---------------------------------------------------------------

const SPECIES: Species[] = [
  // grzyby
  s(
    "borowik-szlachetny",
    "borowik szlachetny",
    "Boletus edulis",
    "grzyby",
    7,
    10,
    "🟤",
  ),
  s(
    "podgrzybek-brunatny",
    "podgrzybek brunatny",
    "Imleria badia",
    "grzyby",
    7,
    11,
    "🍄",
  ),
  // Nazwa potoczna. Twarda zasada zakazuje w interfejsie słownictwa
  // konsumpcyjnego, a „kurka” jest i tak tym, czego ludzie realnie używają.
  // Nazwy łacińskie zostają nietknięte (binomia to identyfikatory, nie oceny).
  s(
    "pieprznik-kurka",
    "pieprznik (kurka)",
    "Cantharellus cibarius",
    "grzyby",
    6,
    10,
    "🟡",
  ),
  s(
    "maslak-zwyczajny",
    "maślak zwyczajny",
    "Suillus luteus",
    "grzyby",
    8,
    11,
    "🟠",
  ),
  s(
    "kozlarz-babka",
    "koźlarz babka",
    "Leccinum scabrum",
    "grzyby",
    6,
    10,
    "🩶",
  ),
  s(
    "muchomor-czerwony",
    "muchomor czerwony",
    "Amanita muscaria",
    "grzyby",
    8,
    11,
    "🔴",
  ),
  // rośliny
  s(
    "zawilec-gajowy",
    "zawilec gajowy",
    "Anemone nemorosa",
    "rosliny",
    3,
    5,
    "🤍",
  ),
  s(
    "przylaszczka-pospolita",
    "przylaszczka pospolita",
    "Hepatica nobilis",
    "rosliny",
    3,
    4,
    "💙",
  ),
  s(
    "wrzos-zwyczajny",
    "wrzos zwyczajny",
    "Calluna vulgaris",
    "rosliny",
    7,
    10,
    "💜",
  ),
  s(
    "czosnek-niedzwiedzi",
    "czosnek niedźwiedzi",
    "Allium ursinum",
    "rosliny",
    4,
    5,
    "🌿",
  ),
  s(
    "niecierpek-gruczolowaty",
    "niecierpek gruczołowaty",
    "Impatiens glandulifera",
    "rosliny",
    7,
    9,
    "🌺",
  ),
  // ptaki
  s("bocian-bialy", "bocian biały", "Ciconia ciconia", "ptaki", 3, 8, "🕊️"),
  s("jerzyk", "jerzyk", "Apus apus", "ptaki", 4, 8, "🐦"),
  s("zuraw", "żuraw", "Grus grus", "ptaki", 3, 11, "🦆"),
  s(
    "dzieciol-duzy",
    "dzięcioł duży",
    "Dendrocopos major",
    "ptaki",
    1,
    12,
    "🪶",
  ),
  s("kos", "kos", "Turdus merula", "ptaki", 1, 12, "🐤"),
  // owady
  s("paz-krolowej", "paź królowej", "Papilio machaon", "owady", 5, 9, "🦋"),
  s(
    "modraszek-ikar",
    "modraszek ikar",
    "Polyommatus icarus",
    "owady",
    5,
    9,
    "🔵",
  ),
  s(
    "wazka-plaskobrzucha",
    "ważka płaskobrzucha",
    "Libellula depressa",
    "owady",
    5,
    8,
    "🪰",
  ),
  s(
    "trzmiel-ziemny",
    "trzmiel ziemny",
    "Bombus terrestris",
    "owady",
    3,
    10,
    "🐝",
  ),
  // płazy
  s("zaba-trawna", "żaba trawna", "Rana temporaria", "plazy", 3, 10, "🐸"),
  s("ropucha-szara", "ropucha szara", "Bufo bufo", "plazy", 3, 10, "🫒"),
  // chronione — rozmycie wymuszone kodem, nie ustawieniem
  s(
    "kruszczyk-blotny",
    "kruszczyk błotny",
    "Epipactis palustris",
    "rosliny",
    6,
    8,
    "🌸",
    5000,
  ),
  s(
    "bocian-czarny",
    "bocian czarny",
    "Ciconia nigra",
    "ptaki",
    4,
    8,
    "🖤",
    10000,
  ),
  s(
    "nietoperz-nocek-duzy",
    "nocek duży",
    "Myotis myotis",
    "plazy",
    4,
    10,
    "🦇",
    8000,
  ),
];

function s(
  id: string,
  nazwaPl: string,
  nazwaLac: string,
  grupa: Grupa,
  sezonOd: number,
  sezonDo: number,
  ikona: string,
  wymuszoneRozmycieM: number | null = null,
): Species {
  return {
    id,
    nazwaPl,
    nazwaLac,
    grupa,
    chroniony: wymuszoneRozmycieM !== null,
    wymuszoneRozmycieM,
    sezonOd,
    sezonDo,
    ikona,
  };
}

const SPECIES_BY_ID = new Map(SPECIES.map((x) => [x.id, x]));

// --- plan zgłoszeń --------------------------------------------------------

/** [speciesId, ile, najświeższe dni temu, najstarsze dni temu] */
const PLAN: Array<[string, number, number, number]> = [
  // szczyt sezonu — to jest powód, dla którego ktoś dziś otwiera apkę
  ["pieprznik-kurka", 18, 2, 10],
  ["podgrzybek-brunatny", 16, 1, 10],
  ["borowik-szlachetny", 5, 0, 2],
  ["kozlarz-babka", 7, 3, 14],
  ["maslak-zwyczajny", 5, 1, 6],
  ["muchomor-czerwony", 4, 1, 12],
  // rośliny kwitnące teraz
  ["wrzos-zwyczajny", 9, 0, 14],
  ["niecierpek-gruczolowaty", 4, 2, 20],
  // owady
  ["paz-krolowej", 4, 3, 30],
  ["modraszek-ikar", 5, 1, 25],
  ["wazka-plaskobrzucha", 3, 12, 40],
  ["trzmiel-ziemny", 4, 1, 30],
  // płazy
  ["zaba-trawna", 3, 20, 60],
  ["ropucha-szara", 3, 100, 150],
  // ptaki — głównie wiosna, czyli materiał historyczny
  ["bocian-bialy", 6, 40, 150],
  ["jerzyk", 4, 20, 110],
  ["zuraw", 3, 90, 160],
  ["dzieciol-duzy", 4, 5, 170],
  ["kos", 4, 2, 160],
  // rośliny wiosenne — historyczne
  ["zawilec-gajowy", 3, 130, 160],
  ["przylaszczka-pospolita", 2, 145, 165],
  ["czosnek-niedzwiedzi", 3, 115, 140],
  // Chronione. Część MUSI być świeża, inaczej przy domyślnych filtrach
  // (30 dni) rozmycie ochronne — czyli flagowa reguła produktu — jest
  // w demo niewidoczne.
  ["kruszczyk-blotny", 3, 4, 18],
  ["nietoperz-nocek-duzy", 2, 8, 26],
  ["bocian-czarny", 2, 60, 110],
];

const HANDLE = [
  "@mchowiec",
  "@kurka_w_lesie",
  "@ptasznik_wadowice",
  "@ala_z_lanckorony",
  "@stary_borowik",
  "@rowerem_po_beskidzie",
  "@lesna_sowa",
  "@wieprzowka",
  "@zosia_i_pies",
  "@beskid_maly_2019",
];

const MOJ_HANDLE = "@ty";

/** Zgłoszenia, które mają być prywatnymi miejscówkami użytkownika. */
const PRYWATNE_PLAN = new Set([
  "pieprznik-kurka#0",
  "pieprznik-kurka#7",
  "borowik-szlachetny#1",
  "podgrzybek-brunatny#3",
  "kozlarz-babka#2",
  "wrzos-zwyczajny#5",
  // celowo: prywatne + chronione. Reguła ochrony ma wygrać z regułą prywatności.
  "kruszczyk-blotny#1",
]);

/** Typowania niezgodne z gatunkiem — żeby porównanie "ja vs model" miało sens. */
const POMYLKI: Record<string, string> = {
  "podgrzybek-brunatny": "borowik szlachetny",
  "kozlarz-babka": "podgrzybek",
  "muchomor-czerwony": "czerwony grzyb, nie wiem",
  "modraszek-ikar": "jakiś niebieski motyl",
  "ropucha-szara": "żaba",
  "niecierpek-gruczolowaty": "łubin",
  "kruszczyk-blotny": "storczyk, chyba",
  "nietoperz-nocek-duzy": "nietoperz",
};

function losujPromien(): PromienRozmycia {
  const t = rnd();
  if (t < 0.25) return 100;
  if (t < 0.65) return 1000;
  if (t < 0.85) return 5000;
  return null;
}

const observations: Observation[] = [];
const wlasneMiejscowki: string[] = [];

for (const [speciesId, ile, minDni, maxDni] of PLAN) {
  const sp = SPECIES_BY_ID.get(speciesId)!;
  for (let i = 0; i < ile; i++) {
    const klucz = `${speciesId}#${i}`;
    const prywatne = PRYWATNE_PLAN.has(klucz);
    const pos = losujPozycje();
    const dni = intBetween(minDni, maxDni);

    // ~18% zgłoszeń bez zdjęcia — inaczej filtr "tylko potwierdzone zdjęciem" nic nie znaczy
    const maZdjecie = prywatne || rnd() > 0.18;
    // model myli się na tych, gdzie użytkownik też się wahał
    const pomylka = POMYLKI[speciesId];
    const uzytkownikSieMylil = pomylka !== undefined && rnd() < 0.55;

    observations.push({
      id: `obs-${String(observations.length + 1).padStart(3, "0")}`,
      speciesId,
      lat: pos.lat,
      lng: pos.lng,
      blurRadiusM: prywatne ? 100 : losujPromien(),
      date: daysAgoToIso(dni),
      gmina: pos.gmina,
      authorHandle: prywatne ? MOJ_HANDLE : pick(HANDLE),
      photoUrl: maZdjecie ? fotoPelna(speciesId) : null,
      typowanieUzytkownika: uzytkownikSieMylil ? pomylka : sp.nazwaPl,
      potwierdzoneModelem: maZdjecie && !uzytkownikSieMylil && rnd() > 0.12,
      pewnoscModelu: Number(between(maZdjecie ? 0.62 : 0.31, 0.985).toFixed(2)),
      prywatne,
    });

    if (prywatne) {
      wlasneMiejscowki.push(observations[observations.length - 1].id);
    }
  }
}

// Kilka zgłoszeń z ostatnich 24 h, żeby filtr świeżości "24 h" nie był pusty.
for (const id of ["obs-001", "obs-020", "obs-040"]) {
  const o = observations.find((x) => x.id === id);
  if (o) o.date = FIXED_NOW;
}

observations.sort((
  a,
  b,
) => (a.date < b.date ? 1 : a.date > b.date ? -1 : a.id < b.id ? -1 : 1));

// --- fenologia ------------------------------------------------------------

const MODYFIKATORY: Record<string, { opis: string; mnoznik: number }> = {
  "pieprznik-kurka": {
    opis: "wilgotno po opadach z 12.08 — sprzyja",
    mnoznik: 1.25,
  },
  "podgrzybek-brunatny": {
    opis: "wilgotno po opadach z 12.08 — sprzyja",
    mnoznik: 1.2,
  },
  "borowik-szlachetny": {
    opis: "noce jeszcze zbyt ciepłe — hamuje",
    mnoznik: 0.8,
  },
  "maslak-zwyczajny": {
    opis: "spadek temperatury nocą — sprzyja",
    mnoznik: 1.15,
  },
  "wrzos-zwyczajny": {
    opis: "słonecznie i sucho — pełnia kwitnienia",
    mnoznik: 1.1,
  },
  "kozlarz-babka": { opis: "wilgotno w dolinach — sprzyja", mnoznik: 1.1 },
  "muchomor-czerwony": {
    opis: "pierwsze chłodniejsze noce — sprzyja",
    mnoznik: 1.1,
  },
};

/**
 * Krzywa sezonowa: 0 poza sezonem, szczyt w środku sezonu.
 * To nie jest model naukowy, to wypełnienie pustej mapy sensownym kształtem.
 */
function krzywa(sp: Species): number[] {
  const out = new Array(12).fill(0);
  const miesiace: number[] = [];
  let m = sp.sezonOd;
  for (let i = 0; i < 12; i++) {
    miesiace.push(m);
    if (m === sp.sezonDo) break;
    m = m === 12 ? 1 : m + 1;
  }
  const n = miesiace.length;
  miesiace.forEach((mm, i) => {
    if (n === 1) {
      out[mm - 1] = 0.8;
      return;
    }
    // sinus po długości sezonu — brzegi niskie, środek wysoki
    const faza = (i + 0.5) / n;
    const v = Math.sin(faza * Math.PI);
    out[mm - 1] = Number((0.18 + v * 0.72).toFixed(2));
  });
  return out;
}

const phenology: PhenologyEntry[] = SPECIES.map((sp) => ({
  speciesId: sp.id,
  prawdopodobnosc: krzywa(sp),
  modyfikatorPogodowy: MODYFIKATORY[sp.id] ?? null,
}));

// --- użytkownik -----------------------------------------------------------

const user: User = {
  handle: MOJ_HANDLE,
  punkty: 148,
  punktyWygasajaDnia: "2026-11-12",
  poziom: "wspierajacy",
  zgloszeniaLacznie: 23,
  wlasneMiejscowki,
};

// --- placeholdery zdjęć ---------------------------------------------------

const TLO: Record<Grupa, [string, string]> = {
  grzyby: ["#3f2d1c", "#8a5a2b"],
  rosliny: ["#14361f", "#3f7d3f"],
  ptaki: ["#152a45", "#33628f"],
  owady: ["#2d1a3d", "#6b4394"],
  plazy: ["#10312e", "#2f7a6a"],
};

function photoSvg(sp: Species): string {
  const [a, b] = TLO[sp.grupa];
  const seed = mulberry32(
    [...sp.id].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7),
  );
  // kilka nieregularnych plam, żeby to nie wyglądało jak pusty prostokąt
  const plamy = Array.from({ length: 7 }, () => {
    const cx = Math.round(seed() * 400);
    const cy = Math.round(seed() * 300);
    const r = Math.round(30 + seed() * 90);
    const o = (0.06 + seed() * 0.12).toFixed(2);
    return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="#ffffff" opacity="${o}"/>`;
  }).join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300" width="400" height="300" role="img" aria-label="${sp.nazwaPl} — zdjęcie demonstracyjne">
  <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/>
  </linearGradient></defs>
  <rect width="400" height="300" fill="url(#g)"/>
  ${plamy}
  <text x="200" y="150" font-size="86" text-anchor="middle" dominant-baseline="central">${sp.ikona}</text>
  <text x="200" y="238" font-size="19" font-family="system-ui, sans-serif" font-weight="600" fill="#ffffff" text-anchor="middle">${sp.nazwaPl}</text>
  <text x="200" y="262" font-size="13" font-family="system-ui, sans-serif" fill="#ffffff" opacity="0.72" text-anchor="middle">zdjęcie demonstracyjne</text>
</svg>
`;
}

// --- zapis ----------------------------------------------------------------

async function zapiszJson(sciezka: string, dane: unknown) {
  await Deno.writeTextFile(sciezka, JSON.stringify(dane, null, 2) + "\n");
  console.log(`  ${sciezka}`);
}

await Deno.mkdir("data", { recursive: true });
await Deno.mkdir("static/photos", { recursive: true });

console.log("Generowanie mocków (FIXED_NOW =", FIXED_NOW, ")");
await zapiszJson("data/species.json", SPECIES);
await zapiszJson("data/observations.json", observations);
await zapiszJson("data/phenology.json", phenology);
await zapiszJson("data/user.json", user);
await zapiszJson("data/gminy.json", GMINY);

for (const sp of SPECIES) {
  await Deno.writeTextFile(`static/photos/${sp.id}.svg`, photoSvg(sp));
}
console.log(`  static/photos/*.svg (${SPECIES.length} plików)`);

console.log(
  `\nGotowe: ${SPECIES.length} gatunków, ${observations.length} zgłoszeń, ` +
    `${wlasneMiejscowki.length} prywatnych miejscówek, ${GMINY.length} gmin.`,
);
