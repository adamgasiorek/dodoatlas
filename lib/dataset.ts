/**
 * Dostęp do mocków. SERVER-ONLY.
 *
 * Ten plik importuje `data/observations.json`, czyli DOKŁADNE współrzędne.
 * Nie wolno go zaimportować z `islands/` — wciągnąłby cały zbiór do bundla
 * klienckiego i wyłożył wszystkie miejscówki. Importuj go wyłącznie
 * z handlerów w `routes/` i z `lib/view.ts`.
 */

import creditsJson from "../data/photo-credits.json" with { type: "json" };
import gminyJson from "../data/gminy.json" with { type: "json" };
import observationsJson from "../data/observations.json" with { type: "json" };
import phenologyJson from "../data/phenology.json" with { type: "json" };
import speciesJson from "../data/species.json" with { type: "json" };
import userJson from "../data/user.json" with { type: "json" };

import type {
  Gmina,
  Observation,
  PhenologyEntry,
  Species,
  User,
} from "../types.ts";
import type { WpisKredytu } from "./foto.ts";
import { dniTemu, MIESIAC_TERAZ } from "./time.ts";

export const GATUNKI = speciesJson as Species[];
export const ZGLOSZENIA = observationsJson as Observation[];
export const FENOLOGIA = phenologyJson as PhenologyEntry[];
export const GMINY = gminyJson as Gmina[];
export const UZYTKOWNIK = userJson as User;

/**
 * Autorzy i licencje zdjęć z `static/foto/`. Zdjęcia są na CC BY / CC BY-SA,
 * więc atrybucja jest WARUNKIEM użycia, nie ozdobą — stopka strony głównej
 * musi je wypisać. Generowane przez `deno task foto`.
 */
export const KREDYTY_FOTO = creditsJson as Record<string, WpisKredytu>;

/** Lista do stopki: unikalni autorzy z licencjami, alfabetycznie. */
export function autorzyZdjec(): Array<{ autor: string; licencje: string[] }> {
  const wg = new Map<string, Set<string>>();
  for (const w of Object.values(KREDYTY_FOTO)) {
    const zbior = wg.get(w.autor) ?? new Set<string>();
    zbior.add(w.licencja);
    wg.set(w.autor, zbior);
  }
  return [...wg.entries()]
    .map(([autor, l]) => ({ autor, licencje: [...l].sort() }))
    .sort((a, b) => a.autor.localeCompare(b.autor, "pl"));
}

const gatunekById = new Map(GATUNKI.map((s) => [s.id, s]));
const gminaBySlug = new Map(GMINY.map((g) => [g.slug, g]));
const fenologiaById = new Map(FENOLOGIA.map((p) => [p.speciesId, p]));

export function gatunek(id: string): Species {
  const s = gatunekById.get(id);
  if (!s) throw new Error(`Nieznany gatunek: ${id}`);
  return s;
}

export function gmina(slug: string): Gmina {
  const g = gminaBySlug.get(slug);
  if (!g) throw new Error(`Nieznana gmina: ${slug}`);
  return g;
}

export function gminaOpcjonalnie(slug: string): Gmina | undefined {
  return gminaBySlug.get(slug);
}

export function fenologia(speciesId: string): PhenologyEntry | undefined {
  return fenologiaById.get(speciesId);
}

/**
 * Prawdopodobieństwo "powinno być" dla danego gatunku w danym miesiącu,
 * z uwzględnieniem modyfikatora pogodowego. Wynik przycięty do 0-1.
 */
export function prawdopodobienstwoFenologiczne(
  speciesId: string,
  miesiac = MIESIAC_TERAZ,
): { wartosc: number; modyfikator: string | null } {
  const p = fenologiaById.get(speciesId);
  if (!p) return { wartosc: 0, modyfikator: null };
  const bazowe = p.prawdopodobnosc[(miesiac - 1 + 12) % 12] ?? 0;
  const mnoznik = p.modyfikatorPogodowy?.mnoznik ?? 1;
  return {
    wartosc: Math.min(1, Math.max(0, Number((bazowe * mnoznik).toFixed(3)))),
    modyfikator: bazowe > 0 ? p.modyfikatorPogodowy?.opis ?? null : null,
  };
}

// Kolory grup żyją w `lib/kolory.ts`, bo są potrzebne też w islandach.
export { GRUPY, OPIS_GRUPY } from "./kolory.ts";

// ---------------------------------------------------------------------------
// Horyzont historii — jedyna różnica między „wspierający” i „płacący”
// ---------------------------------------------------------------------------

/**
 * Specyfikacja daje „wspierającemu” i „płacącemu” identyczną dokładność
 * (reguła 4), przez co trzecia pozycja przełącznika demo nie zmieniałaby nic.
 * Dokładności nie ruszam — zamiast tego różnicuję ZASIĘG HISTORII, co jest
 * osobną osią i nie miesza się z regułami z `precision.ts`.
 *
 * Chcesz to wyłączyć: ustaw wszystkim 3650.
 */
export const HORYZONT_HISTORII_DNI: Record<string, number> = {
  gosc: 30,
  wspierajacy: 30,
  placacy: 3650,
};

/** Zgłoszenia w zasięgu danego poziomu konta, najświeższe pierwsze. */
export function zgloszeniaWZasiegu(poziom: string): Observation[] {
  const horyzont = HORYZONT_HISTORII_DNI[poziom] ?? 30;
  return ZGLOSZENIA.filter((o) => dniTemu(o.date) <= horyzont);
}
