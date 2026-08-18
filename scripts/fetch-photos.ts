/**
 * Pobieranie PRAWDZIWYCH zdjęć gatunków — narzędzie build-time, nie runtime.
 *
 * Aplikacja nigdy tego nie importuje. Uruchamiasz ręcznie:
 *
 *   deno task foto
 *
 * Skąd zdjęcia: zdjęcie wiodące z artykułu Wikipedii dla nazwy łacińskiej
 * (pl → en → commons search). Wybór jest celowy: lead image w artykule
 * gatunkowym jest kuratorowany, więc oznaczenie gatunku jest wiarygodne,
 * a licencja zawsze wolna (CC / PD). Placeholdery SVG z `generate-mocks.ts`
 * zostają jako fallback dla gatunków bez dobrego zdjęcia.
 *
 * Co powstaje:
 *   static/foto/<id>.jpg        1400 px — karta pełnowymiarowa, hero
 *   static/foto/<id>-560.jpg     560 px — siatka kart, srcset
 *   data/photo-credits.json      autor + licencja + link, per plik
 *
 * ATRYBUCJA NIE JEST OPCJONALNA. CC BY-SA wymaga podania autora i licencji,
 * dlatego credits jadą do repo razem ze zdjęciami, a UI je pokazuje
 * (stopka `/` → „Zdjęcia i licencje”). Jeśli dodasz zdjęcie ręcznie, dopisz
 * je do credits sam.
 */

import { EKSTRA_FOTO, type WpisKredytu } from "../lib/foto.ts";

// Polityka UA Wikimedia: nazwa narzędzia + kontakt. Bez tego lecą 429/403.
const UA =
  "DodoAtlas-prototype/0.1 (lokalny prototyp, kontakt: dev@localhost) Deno/2";
const KATALOG = "static/foto";
const SZEROKOSC_PELNA = 1400;
const SZEROKOSC_KARTY = 560;

interface Gatunek {
  id: string;
  nazwaPl: string;
  nazwaLac: string;
}

/**
 * Gatunki, dla których lead image w Wikipedii jest ryciną botaniczną albo
 * zdjęciem słabej jakości. Tu wymuszamy konkretny plik z Commons.
 */
const NADPISANIA: Record<string, string> = {
  "kozlarz-babka": "Leccinum scabrum LC0108.jpg",
  "niecierpek-gruczolowaty": "Impatiens glandulifera1.jpg",
  // Rośliny: pl.wikipedia trzyma jako lead image tablice Köhlera z XIX w.
  // Rycina to nie zdjęcie z terenu — do rozpoznania gatunku w lesie bezużyteczna.
  "czosnek-niedzwiedzi": "Daslook (Allium ursinum) d.j.b 07.jpg",
  "przylaszczka-pospolita":
    "Hepatica nobilis flowers - blue and pink - Keila.jpg",
  "wrzos-zwyczajny": "Calluna vulgaris RF.jpg",
  "zawilec-gajowy": "Anemone nemorosa close up.jpg",
};

/**
 * Wikimedia odpowiada 429 przy szybkim strzelaniu. Dławik jest globalny
 * i celowo tępy — to narzędzie build-time, nikomu nie zależy na sekundach.
 */
const PRZERWA_MS = 900;
const spij = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Jedno wejście do sieci: dławik + wykładniczy backoff na 429/503.
 * Skrypt jest wznawialny (patrz `main`), więc pojedyncza porażka nie kasuje
 * dorobku poprzedniego uruchomienia.
 */
async function siec(url: string): Promise<Response> {
  let czekaj = 4000;
  for (let proba = 1; proba <= 5; proba++) {
    await spij(PRZERWA_MS);
    const res = await fetch(url, { headers: { "user-agent": UA } });
    if (res.ok) return res;
    if (res.status !== 429 && res.status !== 503) {
      throw new Error(`${res.status} ${res.statusText} — ${url}`);
    }
    await res.body?.cancel();
    console.log(
      `    … ${res.status}, czekam ${czekaj / 1000}s (próba ${proba}/5)`,
    );
    await spij(czekaj);
    czekaj *= 2;
  }
  throw new Error(`429 po pięciu próbach — ${url}`);
}

async function json(url: string): Promise<unknown> {
  return await (await siec(url)).json();
}

/** Nazwa pliku (bez prefiksu `File:`) zdjęcia wiodącego artykułu. */
async function plikZWikipedii(
  wiki: string,
  tytul: string,
): Promise<string | null> {
  const url =
    `https://${wiki}.wikipedia.org/w/api.php?action=query&format=json` +
    `&prop=pageimages&piprop=name&redirects=1&titles=${
      encodeURIComponent(tytul)
    }`;
  // deno-lint-ignore no-explicit-any
  const dane = await json(url) as any;
  const strony = dane?.query?.pages ?? {};
  for (const k of Object.keys(strony)) {
    const nazwa = strony[k]?.pageimage;
    if (typeof nazwa === "string" && nazwa.length > 0) return nazwa;
  }
  return null;
}

/** URL miniatury o zadanej szerokości + metadane licencyjne z Commons. */
async function zCommons(plik: string, szerokosc: number) {
  const url =
    "https://commons.wikimedia.org/w/api.php?action=query&format=json" +
    `&prop=imageinfo&iiprop=url|extmetadata|mime&iiurlwidth=${szerokosc}` +
    `&titles=${encodeURIComponent(`File:${plik}`)}`;
  // deno-lint-ignore no-explicit-any
  const dane = await json(url) as any;
  const strony = dane?.query?.pages ?? {};
  const pierwsza = strony[Object.keys(strony)[0]];
  const info = pierwsza?.imageinfo?.[0];
  if (!info) return null;

  const meta = info.extmetadata ?? {};
  const bezHtml = (s: string) =>
    s.replace(/<[^>]*>/g, "").replace(/\s+/g, " ").trim();

  return {
    url: (info.thumburl ?? info.url) as string,
    mime: (info.mime ?? "") as string,
    autor: meta.Artist?.value ? bezHtml(meta.Artist.value) : "nieznany autor",
    licencja: meta.LicenseShortName?.value
      ? bezHtml(meta.LicenseShortName.value)
      : "patrz strona pliku",
    zrodlo: info.descriptionurl as string,
  };
}

async function pobierzDo(url: string, sciezka: string) {
  const res = await siec(url);
  await Deno.writeFile(sciezka, new Uint8Array(await res.arrayBuffer()));
}

/**
 * Skalowanie i rekompresja przez `sips` (macOS), bez zależności npm.
 * Rekompresja nie jest kosmetyką: oryginały z Commons mają po 1–3 MB, a hero
 * na stronie głównej to LCP. Jakość 68 trzyma kadry pod ~200 kB.
 */
async function przeskaluj(cel: string, szerokosc: number, jakosc = 68) {
  const cmd = new Deno.Command("sips", {
    args: [
      "-Z",
      String(szerokosc),
      "-s",
      "format",
      "jpeg",
      "-s",
      "formatOptions",
      String(jakosc),
      cel,
    ],
    stdout: "null",
    stderr: "null",
  });
  const { success } = await cmd.output();
  if (!success) console.warn(`  ! sips nie przetworzył ${cel}`);
}

async function sips(args: string[]) {
  const { success } = await new Deno.Command("sips", {
    args,
    stdout: "null",
    stderr: "null",
  }).output();
  return success;
}

/**
 * Kadr pionowy 3:4 do tryptyku na stronie głównej.
 *
 * DLACZEGO OSOBNY PLIK, A NIE `object-cover` na wariancie 560 px: tryptyk
 * pokazuje zdjęcie w proporcji 3:4, a źródła z Commons są poziome (1400×1050).
 * Przy `srcset` przeglądarka dobiera kandydata po SZEROKOŚCI, więc na kadr
 * o szerokości 475 px brała plik 560 px — i rozciągała jego 420 px wysokości
 * na 633 px. Zdjęcie w hero było widocznie miękkie. Pionowy kadr wycięty
 * build-time rozwiązuje to bez oszukiwania atrybutu `sizes`.
 */
async function kadrPionowy(
  zrodlo: string,
  cel: string,
  wysokosc = 1200,
  jakosc = 70,
) {
  const szerokosc = Math.round((wysokosc * 3) / 4);
  await Deno.copyFile(zrodlo, cel);
  await sips(["--resampleHeight", String(wysokosc), cel]);
  await sips(["-c", String(wysokosc), String(szerokosc), cel]);
  await sips([
    "-s",
    "format",
    "jpeg",
    "-s",
    "formatOptions",
    String(jakosc),
    cel,
  ]);
}

/** Warianty liczone lokalnie z pobranego pliku. Idempotentne. */
async function zrobWarianty(id: string) {
  const pelna = `${KATALOG}/${id}.jpg`;
  const karta = `${KATALOG}/${id}-560.jpg`;
  await Deno.copyFile(pelna, karta);
  await przeskaluj(karta, SZEROKOSC_KARTY);
  // Dwa rozmiary pionowego kadru: telefon nie ma po co ściągać 900 px.
  await kadrPionowy(pelna, `${KATALOG}/${id}-portret.jpg`, 1200);
  await kadrPionowy(pelna, `${KATALOG}/${id}-portret-480.jpg`, 640);
}

async function main() {
  await Deno.mkdir(KATALOG, { recursive: true });

  const gatunki: Gatunek[] = JSON.parse(
    await Deno.readTextFile("data/species.json"),
  );

  const zadania: Array<{ id: string; tytul: string; plik?: string }> = [
    ...gatunki.map((g) => ({
      id: g.id,
      tytul: g.nazwaLac,
      plik: NADPISANIA[g.id],
    })),
    ...EKSTRA_FOTO.map((e) => ({ id: e.id, tytul: e.opis, plik: e.plik })),
  ];

  // Wznawianie: co już mamy na dysku i w credits, tego nie ruszamy.
  // Dzięki temu 429 w połowie listy nie kosztuje ponownego pobierania.
  let credits: Record<string, WpisKredytu> = {};
  try {
    credits = JSON.parse(await Deno.readTextFile("data/photo-credits.json"));
  } catch { /* pierwsze uruchomienie */ }

  const braki: string[] = [];
  const juzJest = (id: string) => {
    if (!credits[id]) return false;
    try {
      Deno.statSync(`${KATALOG}/${id}.jpg`);
      Deno.statSync(`${KATALOG}/${id}-560.jpg`);
      return true;
    } catch {
      return false;
    }
  };

  for (const z of zadania) {
    if (juzJest(z.id)) {
      console.log(`  · ${z.id.padEnd(26)} już jest, pomijam`);
      continue;
    }
    let plik = z.plik ?? null;
    if (!plik) {
      plik = await plikZWikipedii("pl", z.tytul) ??
        await plikZWikipedii("en", z.tytul);
    }
    if (!plik) {
      braki.push(`${z.id} (brak lead image dla „${z.tytul}”)`);
      continue;
    }

    const info = await zCommons(plik, SZEROKOSC_PELNA);
    if (!info || !info.mime.startsWith("image/")) {
      braki.push(`${z.id} (${plik} — brak imageinfo)`);
      continue;
    }

    const pelna = `${KATALOG}/${z.id}.jpg`;
    await pobierzDo(info.url, pelna);
    await przeskaluj(pelna, SZEROKOSC_PELNA);

    credits[z.id] = {
      autor: info.autor,
      licencja: info.licencja,
      zrodlo: info.zrodlo,
      plik,
    };
    console.log(`  ✓ ${z.id.padEnd(26)} ${info.licencja} — ${info.autor}`);
  }

  // Warianty liczymy zawsze i lokalnie — nic tu nie idzie do sieci, więc
  // dodanie nowego kadru nie wymaga pobierania 27 plików od nowa.
  for (const id of Object.keys(credits)) {
    try {
      await zrobWarianty(id);
    } catch (e) {
      console.warn(`  ! warianty ${id}: ${(e as Error).message}`);
    }
  }
  console.log(`  warianty: -560.jpg (karty) i -portret.jpg (tryptyk)`);

  await Deno.writeTextFile(
    "data/photo-credits.json",
    JSON.stringify(credits, null, 2) + "\n",
  );

  console.log(`\n  ${Object.keys(credits).length} zdjęć w ${KATALOG}/`);
  console.log("  data/photo-credits.json — autorzy i licencje");
  if (braki.length > 0) {
    console.log(
      `\n  BRAKI (zostaje placeholder SVG):\n   - ${braki.join("\n   - ")}`,
    );
  }
}

await main();
