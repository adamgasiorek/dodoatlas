/**
 * Typy domenowe DodoAtlas.
 *
 * Podział jest celowy i pilnowany w kodzie:
 *
 *  - typy "surowe" (Species, Observation, ...) opisują mocki w `data/` i ŻYJĄ WYŁĄCZNIE
 *    NA SERWERZE. Observation zawiera dokładne `lat`/`lng` i nie wolno go przekazać
 *    do islandu ani zserializować do HTML.
 *  - typy "widokowe" (PunktMapy, AgregatGminy, ...) to jedyne struktury, które
 *    trafiają do klienta. Nie mają pól z dokładną lokalizacją — mają `lok`,
 *    czyli wynik funkcji `widocznaLokalizacja()`.
 *
 * Jeśli dodajesz pole do typu widokowego, zadaj sobie pytanie: czy to nie jest
 * kanał wycieku lokalizacji?
 */

export type Grupa = "grzyby" | "rosliny" | "ptaki" | "owady" | "plazy";

export type Poziom = "gosc" | "wspierajacy" | "placacy";

/** Promień rozmycia wybrany przez zgłaszającego. `null` = pokaż tylko gminę. */
export type PromienRozmycia = 100 | 1000 | 5000 | null;

// ---------------------------------------------------------------------------
// Dane surowe (server-only)
// ---------------------------------------------------------------------------

export interface Species {
  id: string;
  nazwaPl: string;
  nazwaLac: string;
  grupa: Grupa;
  chroniony: boolean;
  /** Minimalne rozmycie wymuszone przez prawo/ochronę gatunku, w metrach. */
  wymuszoneRozmycieM: number | null;
  /** Miesiąc 1-12. */
  sezonOd: number;
  /** Miesiąc 1-12. */
  sezonDo: number;
  ikona: string;
}

export interface Observation {
  id: string;
  speciesId: string;
  /** DOKŁADNA szerokość. Nigdy nie serializuj do klienta. */
  lat: number;
  /** DOKŁADNA długość. Nigdy nie serializuj do klienta. */
  lng: number;
  blurRadiusM: PromienRozmycia;
  /** ISO, `YYYY-MM-DD`. */
  date: string;
  /** Slug gminy, klucz do `data/gminy.json`. */
  gmina: string;
  authorHandle: string;
  photoUrl: string | null;
  /** Nazwa gatunku wpisana przez zgłaszającego, zanim odezwał się model. */
  typowanieUzytkownika: string;
  potwierdzoneModelem: boolean;
  pewnoscModelu: number;
  prywatne: boolean;
}

export interface PhenologyEntry {
  speciesId: string;
  /** 12 wartości 0-1, indeks 0 = styczeń. */
  prawdopodobnosc: number[];
  modyfikatorPogodowy: { opis: string; mnoznik: number } | null;
}

export interface User {
  handle: string;
  punkty: number;
  /** ISO, `YYYY-MM-DD`. */
  punktyWygasajaDnia: string;
  poziom: Poziom;
  zgloszeniaLacznie: number;
  /** Id zgłoszeń prywatnych należących do tego użytkownika. */
  wlasneMiejscowki: string[];
}

export interface Gmina {
  slug: string;
  nazwa: string;
  lat: number;
  lng: number;
  /** Przybliżony promień gminy — wystarcza do agregatów, nie udajemy granic. */
  promienM: number;
}

// ---------------------------------------------------------------------------
// Dane widokowe (bezpieczne dla klienta)
// ---------------------------------------------------------------------------

export type TrybLokalizacji = "gmina" | "okrag" | "punkt";

export type PowodPrecyzji =
  /** Gatunek chroniony — rozmycie wymuszone kodem. */
  | "chroniony"
  /** Własna prywatna miejscówka autora. */
  | "wlasna-miejscowka"
  /** Poziom `gosc` — tylko agregat gminny. */
  | "poziom-gosc"
  /** Promień wybrany przez zgłaszającego. */
  | "wybor-autora"
  /** Zgłaszający nie podał promienia — zostaje gmina. */
  | "brak-promienia";

export interface WidocznaLokalizacja {
  tryb: TrybLokalizacji;
  lat: number;
  lng: number;
  /** 0 dla trybu `punkt`. */
  promienM: number;
  etykieta: string;
  powod: PowodPrecyzji;
}

/** Jedno zgłoszenie w formie, która może trafić do przeglądarki. */
export interface PunktMapy {
  zrodlo: "zgloszenie";
  id: string;
  speciesId: string;
  nazwaPl: string;
  nazwaLac: string;
  grupa: Grupa;
  ikona: string;
  chroniony: boolean;
  lok: WidocznaLokalizacja;
  dniTemu: number;
  dataEtykieta: string;
  gminaNazwa: string;
  autor: string;
  photoUrl: string | null;
  typowanieUzytkownika: string;
  potwierdzoneModelem: boolean;
  pewnoscModelu: number;
  /** Czy oglądający jest autorem. */
  wlasna: boolean;
}

/** Agregat gminny — to widzi gość zamiast pojedynczych zgłoszeń. */
export interface AgregatGminy {
  zrodlo: "agregat";
  slug: string;
  nazwa: string;
  lat: number;
  lng: number;
  promienM: number;
  liczba: number;
  najnowszeDniTemu: number | null;
  etykieta: string;
  grupy: Grupa[];
  topGatunki: Array<
    { speciesId: string; nazwaPl: string; ikona: string; liczba: number }
  >;
}

/**
 * Warstwa "powinno być" — z fenologii, nie ze zgłoszenia.
 * Zawsze na poziomie gminy, bo to prognoza, nie obserwacja.
 */
export interface PunktFenologii {
  zrodlo: "fenologia";
  id: string;
  speciesId: string;
  nazwaPl: string;
  nazwaLac: string;
  grupa: Grupa;
  ikona: string;
  chroniony: boolean;
  gminaSlug: string;
  gminaNazwa: string;
  lat: number;
  lng: number;
  promienM: number;
  prawdopodobnosc: number;
  modyfikatorPogodowy: string | null;
  etykieta: string;
}

export interface FiltryMapy {
  grupy: Grupa[];
  /** Świeżość w dniach. */
  swiezoscDni: 1 | 7 | 30 | 3650;
  tylkoZdjecia: boolean;
  pokazFenologie: boolean;
}

export interface WidokMapy {
  poziom: Poziom;
  /** `gmina` = gość widzi wyłącznie agregaty; `punkty` = widoczne pojedyncze zgłoszenia. */
  tryb: "gmina" | "punkty";
  punkty: PunktMapy[];
  agregaty: AgregatGminy[];
  fenologia: PunktFenologii[];
  licznik: {
    /** Ile zgłoszeń weszło do widoku (po filtrach). */
    dopasowane: number;
    /** Ile z nich pokazujemy jako pojedyncze okręgi/punkty. */
    widoczneIndywidualnie: number;
    /** Ile zwinęliśmy do agregatów gminnych. */
    zwinieteDoGmin: number;
    /** Ile ma wymuszone rozmycie ochronne. */
    chronione: number;
  };
}

/** Karta na ekranie "Co teraz". Dwie odmiany, bo to dwie różne obietnice. */
export type KartaTygodnia =
  | {
    rodzaj: "potwierdzone";
    speciesId: string;
    nazwaPl: string;
    nazwaLac: string;
    grupa: Grupa;
    ikona: string;
    chroniony: boolean;
    liczba: number;
    najnowszeDniTemu: number;
    najnowszaEtykieta: string;
    photoUrl: string | null;
    gdzie: string;
    gminy: string[];
  }
  | {
    rodzaj: "prognoza";
    speciesId: string;
    nazwaPl: string;
    nazwaLac: string;
    grupa: Grupa;
    ikona: string;
    chroniony: boolean;
    prawdopodobnosc: number;
    modyfikatorPogodowy: string | null;
    uzasadnienie: string;
  };

export interface SekcjaTygodnia {
  klucz: "teraz" | "znika" | "zaczyna";
  tytul: string;
  podtytul: string;
  karty: KartaTygodnia[];
}
