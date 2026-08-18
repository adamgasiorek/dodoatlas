/**
 * ============================================================================
 *  JEDYNE MIEJSCE, W KTÓRYM DECYDUJE SIĘ, ILE UŻYTKOWNIK WIDZI
 * ============================================================================
 *
 * Dokładność lokalizacji jest w DodoAtlas walutą. Cała reguła siedzi w
 * `widocznaLokalizacja()` i nigdzie indziej. Chcesz zmienić model
 * monetyzacji albo politykę ochrony gatunków — zmieniasz ten plik.
 *
 * Kolejność priorytetów (pierwsza dopasowana reguła wygrywa):
 *
 *   1. gatunek chroniony      -> rozmycie wymuszone kodem, min. 5 km.
 *                                NADPISUJE WSZYSTKO PONIŻEJ, także prywatność
 *                                i poziom „płacący”.
 *   2. prywatne = true        -> widoczne tylko dla autora, pełna dokładność.
 *   3. poziom „gosc”          -> wyłącznie agregat gminny, zero pinezek.
 *   4. wspierajacy/placacy    -> okrąg o promieniu wybranym przez zgłaszającego,
 *                                `null` -> agregat gminny.
 *
 * Funkcja jest czysta i deterministyczna. Nie czyta zegara, nie losuje.
 */

import type {
  Gmina,
  Observation,
  Poziom,
  Species,
  WidocznaLokalizacja,
} from "../types.ts";
import { opisPromienia, przesunPunkt } from "./geo.ts";

/** Minimalne rozmycie dla gatunku chronionego, gdy gatunek nie podaje własnego. */
export const MIN_ROZMYCIE_CHRONIONE_M = 5000;

export interface KontekstWidzenia {
  /** Gmina zgłoszenia — potrzebna do trybu agregatu gminnego. */
  gmina: Gmina;
  /** Czy oglądający jest autorem zgłoszenia. */
  jestAutorem: boolean;
}

// ---------------------------------------------------------------------------
// Deterministyczne odchylenie środka okręgu
// ---------------------------------------------------------------------------

/** FNV-1a. Stabilny między renderami, procesami i wersjami Deno. */
function hash32(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/**
 * Odchyla środek okręgu od prawdziwych współrzędnych.
 *
 * DWA POWODY, DLA KTÓRYCH TO ISTNIEJE:
 *
 *  1. Środek okręgu narysowanego wokół prawdziwego punktu JEST prawdziwym
 *     punktem. Rozmycie bez odchylenia środka to rozmycie pozorne — wystarczy
 *     policzyć centroid poligonu i masz miejscówkę z metrową dokładnością.
 *  2. Odchylenie musi być deterministyczne, inaczej pozycja skacze między
 *     renderami i (a) wygląda na zepsutą, (b) po kilku odświeżeniach pozwala
 *     uśrednić przeskoki i odzyskać prawdziwy punkt.
 *
 * Odchylenie mieści się w 35–80% promienia: środek jest wyraźnie obok, ale
 * prawdziwe znalezisko zawsze zostaje WEWNĄTRZ okręgu, więc okrąg nie kłamie.
 */
export function odchylonySrodek(
  id: string,
  lat: number,
  lng: number,
  promienM: number,
): { lat: number; lng: number } {
  const hKat = hash32(`${id}:kat`);
  const hDyst = hash32(`${id}:dystans`);

  const kat = (hKat % 36_000) / 36_000 * Math.PI * 2;
  const frakcja = 0.35 + (hDyst % 10_000) / 10_000 * 0.45;

  const p = przesunPunkt(lat, lng, promienM * frakcja, kat);

  // Zaokrąglenie do ~1 m. Nie ma sensu publikować 6 miejsc po kropce
  // dla środka, który i tak jest fikcyjny.
  return {
    lat: Number(p.lat.toFixed(5)),
    lng: Number(p.lng.toFixed(5)),
  };
}

// ---------------------------------------------------------------------------
// Reguła główna
// ---------------------------------------------------------------------------

/**
 * Zwraca to i tylko to, co wolno pokazać oglądającemu.
 *
 * Odstępstwo od pierwotnej specyfikacji: funkcja przyjmuje czwarty argument
 * `ctx`. Bez centroidu gminy nie da się zwrócić trybu „gmina”, a bez
 * `jestAutorem` nie da się zrealizować reguły prywatności. Sygnatura
 * `(observation, species, viewerPoziom, ctx)` jest minimalnym rozszerzeniem.
 */
export function widocznaLokalizacja(
  observation: Observation,
  species: Species,
  viewerPoziom: Poziom,
  ctx: KontekstWidzenia,
): WidocznaLokalizacja {
  // --- 1. gatunek chroniony: rozmycie z kodu, nie z ustawienia ------------
  if (species.chroniony) {
    const promienM = Math.max(
      MIN_ROZMYCIE_CHRONIONE_M,
      species.wymuszoneRozmycieM ?? 0,
    );
    const srodek = odchylonySrodek(
      observation.id,
      observation.lat,
      observation.lng,
      promienM,
    );
    return {
      tryb: "okrag",
      lat: srodek.lat,
      lng: srodek.lng,
      promienM,
      etykieta: `lokalizacja zaciemniona — gatunek chroniony (${
        opisPromienia(promienM)
      })`,
      powod: "chroniony",
    };
  }

  // --- 2. prywatna miejscówka autora --------------------------------------
  if (observation.prywatne) {
    if (!ctx.jestAutorem) {
      throw new Error(
        `Zgłoszenie prywatne ${observation.id} nie powinno w ogóle wejść do widoku obcego użytkownika. ` +
          `Odfiltruj je w zapytaniu, nie licz na rozmycie.`,
      );
    }
    return {
      tryb: "punkt",
      lat: observation.lat,
      lng: observation.lng,
      promienM: 0,
      etykieta: "Twoja miejscówka — dokładna, widzisz ją tylko Ty",
      powod: "wlasna-miejscowka",
    };
  }

  // --- 3. gość: tylko agregat gminny --------------------------------------
  if (viewerPoziom === "gosc") {
    return {
      tryb: "gmina",
      lat: ctx.gmina.lat,
      lng: ctx.gmina.lng,
      promienM: ctx.gmina.promienM,
      etykieta:
        `gmina ${ctx.gmina.nazwa} — dokładność dostępna dla wspierających`,
      powod: "poziom-gosc",
    };
  }

  // --- 4. wspierający / płacący: promień wybrany przez zgłaszającego ------
  if (observation.blurRadiusM === null) {
    return {
      tryb: "gmina",
      lat: ctx.gmina.lat,
      lng: ctx.gmina.lng,
      promienM: ctx.gmina.promienM,
      etykieta:
        `gmina ${ctx.gmina.nazwa} — zgłaszający nie udostępnił promienia`,
      powod: "brak-promienia",
    };
  }

  const promienM = observation.blurRadiusM;
  const srodek = odchylonySrodek(
    observation.id,
    observation.lat,
    observation.lng,
    promienM,
  );
  return {
    tryb: "okrag",
    lat: srodek.lat,
    lng: srodek.lng,
    promienM,
    etykieta: `gdzieś w promieniu ${
      opisPromienia(promienM)
    } — dokładność wybrał zgłaszający`,
    powod: "wybor-autora",
  };
}

/**
 * Czy zgłoszenie w ogóle ma prawo pojawić się w tym widoku.
 *
 * Prywatność załatwiamy TU, nie rozmyciem. Zgłoszenie prywatne obcej osoby
 * nie ma się rozmyć — ma nie istnieć.
 */
export function widocznaDlaWidza(
  observation: Observation,
  widzHandle: string | null,
): boolean {
  if (!observation.prywatne) return true;
  return widzHandle !== null && observation.authorHandle === widzHandle;
}

/**
 * Czy w tym trybie widok pokazuje pojedyncze zgłoszenia.
 * Gość ma agregaty i nic więcej — nawet nie zna liczby pinezek.
 */
export function pokazujeIndywidualne(poziom: Poziom): boolean {
  return poziom !== "gosc";
}

/** Krótka etykieta poziomu do UI. */
export const OPIS_POZIOMU: Record<Poziom, { nazwa: string; opis: string }> = {
  gosc: {
    nazwa: "gość",
    opis: "tylko agregaty gminne — bez pojedynczych zgłoszeń",
  },
  wspierajacy: {
    nazwa: "wspierający",
    opis: "okręgi o promieniu wybranym przez zgłaszającego",
  },
  placacy: {
    nazwa: "płacący",
    opis: "okręgi o promieniu wybranym przez zgłaszającego + pełna historia",
  },
};

export const POZIOMY: Poziom[] = ["gosc", "wspierajacy", "placacy"];

export function czyPoziom(v: unknown): v is Poziom {
  return v === "gosc" || v === "wspierajacy" || v === "placacy";
}
