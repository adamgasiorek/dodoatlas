/**
 * Warstwa widokowa. SERVER-ONLY.
 *
 * To jest GRANICA. Na wejściu surowe `Observation` z dokładnymi współrzędnymi,
 * na wyjściu wyłącznie struktury z `types.ts` z sekcji „dane widokowe”, które
 * mają `lok` zamiast `lat`/`lng`. Żadna funkcja z tego pliku nie zwraca obiektu
 * zawierającego `observation.lat` / `observation.lng`.
 *
 * Handlery w `routes/` wołają tylko te funkcje i przekazują wynik do islandów.
 */

import type {
  AgregatGminy,
  FiltryMapy,
  Gmina,
  Grupa,
  KartaTygodnia,
  Observation,
  Poziom,
  PunktFenologii,
  PunktMapy,
  SekcjaTygodnia,
  Species,
  WidokMapy,
} from "../types.ts";
import { fotoPelna } from "./foto.ts";
import {
  FENOLOGIA,
  gatunek,
  GATUNKI,
  gmina,
  GMINY,
  HORYZONT_HISTORII_DNI,
  prawdopodobienstwoFenologiczne,
  UZYTKOWNIK,
  ZGLOSZENIA,
} from "./dataset.ts";
import { OPIS_GRUPY } from "./kolory.ts";
import {
  pokazujeIndywidualne,
  widocznaDlaWidza,
  widocznaLokalizacja,
} from "./precision.ts";
import {
  dniTemu,
  etykietaWzgledna,
  MIESIAC_TERAZ,
  nazwaMiesiaca,
} from "./time.ts";

/**
 * Kto patrzy. `handle` jest niezbędny do reguły prywatności — w prototypie
 * jest zawsze tym jednym użytkownikiem z `data/user.json`.
 */
export interface Widz {
  poziom: Poziom;
  handle: string | null;
}

export const DOMYSLNE_FILTRY: FiltryMapy = {
  grupy: [],
  swiezoscDni: 30,
  tylkoZdjecia: false,
  pokazFenologie: true,
};

// ---------------------------------------------------------------------------
// Mapa
// ---------------------------------------------------------------------------

function przejdzFiltry(
  o: Observation,
  sp: Species,
  filtry: FiltryMapy,
  horyzont: number,
): boolean {
  const dni = dniTemu(o.date);
  if (dni > Math.min(filtry.swiezoscDni, horyzont)) return false;
  if (filtry.tylkoZdjecia && o.photoUrl === null) return false;
  if (filtry.grupy.length > 0 && !filtry.grupy.includes(sp.grupa)) return false;
  return true;
}

function doPunktuMapy(o: Observation, widz: Widz): PunktMapy {
  const sp = gatunek(o.speciesId);
  const g = gmina(o.gmina);
  const jestAutorem = widz.handle !== null && o.authorHandle === widz.handle;

  const lok = widocznaLokalizacja(o, sp, widz.poziom, {
    gmina: g,
    jestAutorem,
  });

  return {
    zrodlo: "zgloszenie",
    id: o.id,
    speciesId: sp.id,
    nazwaPl: sp.nazwaPl,
    nazwaLac: sp.nazwaLac,
    grupa: sp.grupa,
    ikona: sp.ikona,
    chroniony: sp.chroniony,
    lok,
    dniTemu: dniTemu(o.date),
    dataEtykieta: etykietaWzgledna(o.date),
    gminaNazwa: g.nazwa,
    autor: jestAutorem ? "Ty" : o.authorHandle,
    photoUrl: o.photoUrl,
    typowanieUzytkownika: o.typowanieUzytkownika,
    potwierdzoneModelem: o.potwierdzoneModelem,
    pewnoscModelu: o.pewnoscModelu,
    wlasna: jestAutorem,
  };
}

function agreguj(
  zgloszenia: Array<{ o: Observation; sp: Species }>,
): AgregatGminy[] {
  const wg = new Map<string, Array<{ o: Observation; sp: Species }>>();
  for (const x of zgloszenia) {
    const lista = wg.get(x.o.gmina) ?? [];
    lista.push(x);
    wg.set(x.o.gmina, lista);
  }

  const out: AgregatGminy[] = [];
  for (const [slug, lista] of wg) {
    const g = gmina(slug);
    const najnowsze = Math.min(...lista.map((x) => dniTemu(x.o.date)));

    const liczniki = new Map<string, number>();
    for (const x of lista) {
      liczniki.set(x.sp.id, (liczniki.get(x.sp.id) ?? 0) + 1);
    }
    const topGatunki = [...liczniki.entries()]
      .sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))
      .slice(0, 3)
      .map(([id, liczba]) => {
        const sp = gatunek(id);
        return { speciesId: id, nazwaPl: sp.nazwaPl, ikona: sp.ikona, liczba };
      });

    // Sortowanie malejąco po liczbie zgłoszeń, nie kolejność napotkania:
    // `grupy[0]` jest grupą wiodącą gminy i z niej bierze się ikona
    // na poligonie oraz kolor obrysu (lib/mapa-warstwy.ts).
    const licznikGrup = new Map<Grupa, number>();
    for (const x of lista) {
      licznikGrup.set(x.sp.grupa, (licznikGrup.get(x.sp.grupa) ?? 0) + 1);
    }
    const grupy = [...licznikGrup.entries()]
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .map(([g]) => g);

    out.push({
      zrodlo: "agregat",
      slug,
      nazwa: g.nazwa,
      lat: g.lat,
      lng: g.lng,
      promienM: g.promienM,
      liczba: lista.length,
      najnowszeDniTemu: najnowsze,
      etykieta: `gmina ${g.nazwa} — ${lista.length} ${
        odmienZgloszenia(lista.length)
      }, najnowsze ${
        etykietaWzgledna(
          lista.reduce((a, b) => (a.o.date > b.o.date ? a : b)).o.date,
        )
      }`,
      grupy,
      topGatunki,
    });
  }

  return out.sort((a, b) => b.liczba - a.liczba);
}

export function odmienZgloszenia(n: number): string {
  if (n === 1) return "zgłoszenie";
  const ost = n % 10;
  const dwie = n % 100;
  if (ost >= 2 && ost <= 4 && !(dwie >= 12 && dwie <= 14)) return "zgłoszenia";
  return "zgłoszeń";
}

/**
 * Warstwa „powinno być”: gatunki, które według fenologii powinny teraz
 * występować, ale nie mają świeżego zgłoszenia w danej gminie.
 *
 * To odpowiedź na „dlaczego mapa nie jest pusta na zimnym starcie”. Zawsze
 * na poziomie gminy — prognoza nie ma prawa udawać punktu.
 */
function warstwaFenologii(
  filtry: FiltryMapy,
  potwierdzone: Array<{ o: Observation; sp: Species }>,
): PunktFenologii[] {
  if (!filtry.pokazFenologie) return [];

  const maSwieze = new Set(
    potwierdzone
      .filter((x) => dniTemu(x.o.date) <= 21)
      .map((x) => `${x.o.gmina}:${x.sp.id}`),
  );

  const out: PunktFenologii[] = [];
  for (const g of GMINY) {
    const kandydaci = FENOLOGIA
      .map((p) => ({ p, sp: gatunek(p.speciesId) }))
      .filter(({ sp }) =>
        filtry.grupy.length === 0 || filtry.grupy.includes(sp.grupa)
      )
      .map(({ sp }) => ({ sp, ...prawdopodobienstwoFenologiczne(sp.id) }))
      .filter(({ sp, wartosc }) =>
        wartosc >= 0.45 && !maSwieze.has(`${g.slug}:${sp.id}`)
      )
      .sort((a, b) => b.wartosc - a.wartosc)
      // maks. 2 prognozy na gminę — inaczej prognoza zagłusza dane
      .slice(0, 2);

    for (const { sp, wartosc, modyfikator } of kandydaci) {
      out.push({
        zrodlo: "fenologia",
        id: `fen-${g.slug}-${sp.id}`,
        speciesId: sp.id,
        nazwaPl: sp.nazwaPl,
        nazwaLac: sp.nazwaLac,
        grupa: sp.grupa,
        ikona: sp.ikona,
        chroniony: sp.chroniony,
        gminaSlug: g.slug,
        gminaNazwa: g.nazwa,
        lat: g.lat,
        lng: g.lng,
        promienM: Math.round(g.promienM * 0.82),
        prawdopodobnosc: wartosc,
        modyfikatorPogodowy: modyfikator,
        etykieta: `powinno być w gminie ${g.nazwa} — brak świeżego zgłoszenia`,
      });
    }
  }
  return out;
}

/** Buduje cały bezpieczny payload mapy dla danego widza i filtrów. */
export function zbudujWidokMapy(widz: Widz, filtry: FiltryMapy): WidokMapy {
  const horyzont = HORYZONT_HISTORII_DNI[widz.poziom] ?? 30;

  const dopasowane = ZGLOSZENIA
    .filter((o) => widocznaDlaWidza(o, widz.handle))
    .map((o) => ({ o, sp: gatunek(o.speciesId) }))
    .filter(({ o, sp }) => przejdzFiltry(o, sp, filtry, horyzont));

  const indywidualne = pokazujeIndywidualne(widz.poziom);

  // Gość: ZERO pojedynczych zgłoszeń. Reguła 3 mówi „bez pojedynczych pinezek”
  // i dotyczy to także własnych prywatnych miejscówek — kto jest gościem, ten
  // nie ma konta, więc nie ma też prywatnego dziennika na tej mapie. Własne
  // miejscówki z dokładnym punktem są na `/moje`, gdzie poziom bierze się
  // z konta użytkownika, a nie z przełącznika demo.
  const doPunktow = indywidualne ? dopasowane : [];

  const punkty = doPunktow.map(({ o }) => doPunktuMapy(o, widz));

  // Do agregatów wchodzi wszystko, czego nie pokazujemy indywidualnie,
  // plus wszystko, co i tak zwinęło się do gminy (blurRadiusM === null).
  const idPunktow = new Set(doPunktow.map((x) => x.o.id));
  const doAgregatu = dopasowane.filter((x) =>
    !idPunktow.has(x.o.id) ||
    punkty.find((p) => p.id === x.o.id)?.lok.tryb === "gmina"
  );
  const agregaty = agreguj(doAgregatu);

  // Zgłoszenia, które wylądowały w trybie „gmina”, nie mają czego rysować
  // indywidualnie — zostają tylko w agregacie.
  const punktyDoRysowania = punkty.filter((p) => p.lok.tryb !== "gmina");

  return {
    poziom: widz.poziom,
    tryb: indywidualne ? "punkty" : "gmina",
    punkty: punktyDoRysowania,
    agregaty,
    fenologia: warstwaFenologii(filtry, dopasowane),
    licznik: {
      dopasowane: dopasowane.length,
      widoczneIndywidualnie: punktyDoRysowania.length,
      zwinieteDoGmin: dopasowane.length - punktyDoRysowania.length,
      chronione: dopasowane.filter((x) => x.sp.chroniony).length,
    },
  };
}

// ---------------------------------------------------------------------------
// Ekran „Co teraz”
// ---------------------------------------------------------------------------

function kartaPotwierdzona(
  speciesId: string,
  lista: Observation[],
  widz: Widz,
): KartaTygodnia {
  const sp = gatunek(speciesId);
  const najnowsze = lista.reduce((a, b) => (a.date > b.date ? a : b));
  const gminy = [...new Set(lista.map((o) => gmina(o.gmina).nazwa))].sort();
  const zeZdjeciem = lista.find((o) => o.photoUrl !== null);

  // Gość nie dostaje listy gmin z dokładnością do miejscowości — dostaje skalę.
  const gdzie = widz.poziom === "gosc"
    ? `${gminy.length === 1 ? "gmina" : "gminy"}: ${
      gminy.slice(0, 2).join(", ")
    }${gminy.length > 2 ? ` +${gminy.length - 2}` : ""}`
    : gminy.slice(0, 3).join(", ") +
      (gminy.length > 3 ? ` +${gminy.length - 3}` : "");

  return {
    rodzaj: "potwierdzone",
    speciesId,
    nazwaPl: sp.nazwaPl,
    nazwaLac: sp.nazwaLac,
    grupa: sp.grupa,
    ikona: sp.ikona,
    chroniony: sp.chroniony,
    liczba: lista.length,
    najnowszeDniTemu: dniTemu(najnowsze.date),
    najnowszaEtykieta: etykietaWzgledna(najnowsze.date),
    photoUrl: zeZdjeciem?.photoUrl ?? null,
    gdzie,
    gminy,
  };
}

function kartaPrognozy(sp: Species, uzasadnienie: string): KartaTygodnia {
  const { wartosc, modyfikator } = prawdopodobienstwoFenologiczne(sp.id);
  return {
    rodzaj: "prognoza",
    speciesId: sp.id,
    nazwaPl: sp.nazwaPl,
    nazwaLac: sp.nazwaLac,
    grupa: sp.grupa,
    ikona: sp.ikona,
    chroniony: sp.chroniony,
    prawdopodobnosc: wartosc,
    modyfikatorPogodowy: modyfikator,
    uzasadnienie,
  };
}

/** Czy miesiąc `m` należy do sezonu gatunku (obsługuje sezony przez zimę). */
function wSezonie(sp: Species, m: number): boolean {
  return sp.sezonOd <= sp.sezonDo
    ? m >= sp.sezonOd && m <= sp.sezonDo
    : m >= sp.sezonOd || m <= sp.sezonDo;
}

export function zbudujSekcjeTygodnia(widz: Widz): SekcjaTygodnia[] {
  const widoczne = ZGLOSZENIA.filter((o) => widocznaDlaWidza(o, widz.handle));

  // --- 1. teraz potwierdzone (ostatnie 10 dni) ---------------------------
  const swieze = new Map<string, Observation[]>();
  for (const o of widoczne) {
    if (dniTemu(o.date) > 10) continue;
    const l = swieze.get(o.speciesId) ?? [];
    l.push(o);
    swieze.set(o.speciesId, l);
  }
  const teraz = [...swieze.entries()]
    .map(([id, lista]) => kartaPotwierdzona(id, lista, widz))
    .sort((a, b) => {
      if (a.rodzaj !== "potwierdzone" || b.rodzaj !== "potwierdzone") return 0;
      return b.liczba - a.liczba || a.najnowszeDniTemu - b.najnowszeDniTemu;
    });

  // --- 2. zniknie w ciągu 2 tygodni --------------------------------------
  // Presja czasu: sezon kończy się w tym miesiącu, a w następnym fenologia siada.
  const nastepny = MIESIAC_TERAZ === 12 ? 1 : MIESIAC_TERAZ + 1;
  const znika = GATUNKI
    .filter((sp) => wSezonie(sp, MIESIAC_TERAZ) && sp.sezonDo === MIESIAC_TERAZ)
    .map((sp) => {
      const teraz =
        prawdopodobienstwoFenologiczne(sp.id, MIESIAC_TERAZ).wartosc;
      const potem = prawdopodobienstwoFenologiczne(sp.id, nastepny).wartosc;
      return { sp, teraz, potem };
    })
    .sort((a, b) => b.teraz - a.teraz)
    .map(({ sp }) => {
      const lista = widoczne.filter((o) =>
        o.speciesId === sp.id && dniTemu(o.date) <= 30
      );
      if (lista.length > 0) return kartaPotwierdzona(sp.id, lista, widz);
      return kartaPrognozy(
        sp,
        `sezon kończy się w ${
          nazwaMiesiaca(MIESIAC_TERAZ)
        }u — zostało ok. 2 tygodni`,
      );
    });

  // --- 3. dopiero się zaczyna --------------------------------------------
  const zaczyna = GATUNKI
    .filter((sp) => {
      const t = prawdopodobienstwoFenologiczne(sp.id, MIESIAC_TERAZ).wartosc;
      const p = prawdopodobienstwoFenologiczne(sp.id, nastepny).wartosc;
      return p > t && p >= 0.35;
    })
    .sort((a, b) =>
      prawdopodobienstwoFenologiczne(b.id, nastepny).wartosc -
      prawdopodobienstwoFenologiczne(a.id, nastepny).wartosc
    )
    .slice(0, 6)
    .map((sp) => {
      const lista = widoczne.filter((o) =>
        o.speciesId === sp.id && dniTemu(o.date) <= 10
      );
      if (lista.length >= 2) return kartaPotwierdzona(sp.id, lista, widz);
      return kartaPrognozy(
        sp,
        `rośnie w ${
          nazwaMiesiaca(nastepny)
        }u — pierwsze zgłoszenia zwykle w tym tygodniu`,
      );
    });

  return [
    {
      klucz: "teraz",
      tytul: "Teraz, potwierdzone zdjęciem",
      podtytul: "ktoś to widział i sfotografował w ostatnich 10 dniach",
      karty: teraz,
    },
    {
      klucz: "znika",
      tytul: "Zniknie w ciągu 2 tygodni",
      podtytul: "sezon się domyka — albo teraz, albo za rok",
      karty: znika,
    },
    {
      klucz: "zaczyna",
      tytul: "Dopiero się zaczyna",
      podtytul: "prognoza z fenologii — warto sprawdzić jako pierwszy",
      karty: zaczyna,
    },
  ];
}

// ---------------------------------------------------------------------------
// Region (strona publiczna, zawsze widok gościa)
// ---------------------------------------------------------------------------

export interface WierszRegionu {
  speciesId: string;
  nazwaPl: string;
  nazwaLac: string;
  grupa: Grupa;
  ikona: string;
  chroniony: boolean;
  liczba: number;
  najnowszaEtykieta: string;
  najnowszeDniTemu: number;
  gminy: string[];
  status: "potwierdzone" | "prognoza";
  prawdopodobnosc: number;
}

export interface WidokRegionu {
  slug: string;
  nazwa: string;
  typ: "powiat" | "gmina";
  lat: number;
  lng: number;
  agregaty: AgregatGminy[];
  wiersze: WierszRegionu[];
  aktualizacjaEtykieta: string;
  liczbaZgloszen: number;
  najnowszeEtykieta: string;
  tekst: string[];
  gminyLinki: Array<{ slug: string; nazwa: string; liczba: number }>;
}

const TEKST_POWIAT = [
  "Powiat wadowicki leży na styku Beskidu Małego, Pogórza Wielickiego i doliny Skawy. " +
  "Ta zmienność wysokości i podłoża daje bardzo różne terminy: to samo, co w dolinie Wieprzówki " +
  "pojawia się na początku sierpnia, w wyższych Rzykach potrafi wejść dwa tygodnie później.",
  "Najwięcej zgłoszeń pochodzi z lasów wokół Andrychowa i z doliny Wieprzówki — to najłatwiej " +
  "dostępne tereny, w dużej części w zasięgu komunikacji miejskiej i rowerowej. Południowa część " +
  "powiatu jest zgłoszeniowo pusta nie dlatego, że nic tam nie ma, ale dlatego, że rzadziej ktoś tam " +
  "zagląda z telefonem.",
  "Ta strona pokazuje agregaty na poziomie gmin. Dokładne okręgi — z promieniem, który wybrał sam " +
  "zgłaszający — są widoczne po zalogowaniu jako wspierający. Lokalizacje gatunków chronionych " +
  "pozostają zaciemnione dla wszystkich, niezależnie od konta.",
];

function tekstGminy(nazwa: string, liczba: number, grupy: Grupa[]): string[] {
  const opisGrup = grupy.map((g) => OPIS_GRUPY[g].nazwa).join(", ");
  return [
    `Gmina ${nazwa} ma w DodoAtlas ${liczba} ${
      odmienZgloszenia(liczba)
    } z ostatnich 30 dni. Zgłoszenia obejmują: ${
      opisGrup || "brak danych z tego okresu"
    }.`,
    "Poniższa tabela pokazuje, co zostało tu potwierdzone zdjęciem, a co według fenologii " +
    "powinno się teraz pojawić, ale nikt jeszcze nie zgłosił. Drugie jest zaproszeniem: " +
    "pierwsze zgłoszenie z takiego miejsca dostaje bonus punktowy.",
    "Widok publiczny pokazuje wyłącznie poziom gminy. Dokładność jest walutą tego serwisu — " +
    "otwierasz ją zgłoszeniami albo wsparciem.",
  ];
}

export function zbudujWidokRegionu(
  slugGminy: string | null,
): WidokRegionu | null {
  // Strona publiczna zawsze pokazuje widok gościa — to jest kanał SEO,
  // a nie miejsce na sprzedawanie dokładności przez URL.
  const widz: Widz = { poziom: "gosc", handle: null };
  const filtry: FiltryMapy = { ...DOMYSLNE_FILTRY, swiezoscDni: 30 };

  if (slugGminy !== null) {
    let g;
    try {
      g = gmina(slugGminy);
    } catch {
      return null;
    }
    const widok = zbudujWidokMapy(widz, filtry);
    const agregat = widok.agregaty.find((a) => a.slug === g.slug);
    const wiersze = wierszeRegionu([g.slug]);
    const wszystkie = ZGLOSZENIA.filter((o) =>
      o.gmina === g.slug && dniTemu(o.date) <= 30
    );
    const najnowsze = wszystkie.length > 0
      ? wszystkie.reduce((a, b) => (a.date > b.date ? a : b)).date
      : null;

    return {
      slug: g.slug,
      nazwa: `gmina ${g.nazwa}`,
      typ: "gmina",
      lat: g.lat,
      lng: g.lng,
      agregaty: agregat ? [agregat] : [],
      wiersze,
      aktualizacjaEtykieta: etykietaWzgledna(najnowsze ?? "2026-01-01"),
      liczbaZgloszen: wszystkie.length,
      najnowszeEtykieta: najnowsze
        ? etykietaWzgledna(najnowsze)
        : "brak danych",
      tekst: tekstGminy(g.nazwa, wszystkie.length, agregat?.grupy ?? []),
      gminyLinki: [],
    };
  }

  const widok = zbudujWidokMapy(widz, filtry);
  const wszystkie = ZGLOSZENIA.filter((o) => dniTemu(o.date) <= 30);
  const najnowsze = wszystkie.reduce((a, b) => (a.date > b.date ? a : b)).date;

  return {
    slug: "powiat-wadowicki",
    nazwa: "powiat wadowicki",
    typ: "powiat",
    lat: 49.885,
    lng: 19.52,
    agregaty: widok.agregaty,
    wiersze: wierszeRegionu(GMINY.map((g) => g.slug)),
    aktualizacjaEtykieta: etykietaWzgledna(najnowsze),
    liczbaZgloszen: wszystkie.length,
    najnowszeEtykieta: etykietaWzgledna(najnowsze),
    tekst: TEKST_POWIAT,
    gminyLinki: GMINY
      .map((g) => ({
        slug: g.slug,
        nazwa: g.nazwa,
        liczba: wszystkie.filter((o) => o.gmina === g.slug).length,
      }))
      .sort((a, b) => b.liczba - a.liczba),
  };
}

/** Tabela „co teraz” — potwierdzone i prognozy razem, potwierdzone najpierw. */
function wierszeRegionu(slugi: string[]): WierszRegionu[] {
  const zakres = new Set(slugi);
  const wZakresie = ZGLOSZENIA.filter(
    (o) => zakres.has(o.gmina) && !o.prywatne && dniTemu(o.date) <= 30,
  );

  const wg = new Map<string, Observation[]>();
  for (const o of wZakresie) {
    const l = wg.get(o.speciesId) ?? [];
    l.push(o);
    wg.set(o.speciesId, l);
  }

  const potwierdzone: WierszRegionu[] = [...wg.entries()].map(([id, lista]) => {
    const sp = gatunek(id);
    const najnowsze = lista.reduce((a, b) => (a.date > b.date ? a : b));
    return {
      speciesId: id,
      nazwaPl: sp.nazwaPl,
      nazwaLac: sp.nazwaLac,
      grupa: sp.grupa,
      ikona: sp.ikona,
      chroniony: sp.chroniony,
      liczba: lista.length,
      najnowszaEtykieta: etykietaWzgledna(najnowsze.date),
      najnowszeDniTemu: dniTemu(najnowsze.date),
      gminy: [...new Set(lista.map((o) => gmina(o.gmina).nazwa))].sort(),
      status: "potwierdzone",
      prawdopodobnosc: prawdopodobienstwoFenologiczne(id).wartosc,
    };
  });

  const maPotwierdzenie = new Set(potwierdzone.map((w) => w.speciesId));
  const prognozy: WierszRegionu[] = GATUNKI
    .filter((sp) => !maPotwierdzenie.has(sp.id))
    .map((sp) => ({ sp, p: prawdopodobienstwoFenologiczne(sp.id).wartosc }))
    .filter(({ p }) => p >= 0.4)
    .sort((a, b) => b.p - a.p)
    .map(({ sp, p }) => ({
      speciesId: sp.id,
      nazwaPl: sp.nazwaPl,
      nazwaLac: sp.nazwaLac,
      grupa: sp.grupa,
      ikona: sp.ikona,
      chroniony: sp.chroniony,
      liczba: 0,
      najnowszaEtykieta: "brak zgłoszeń",
      najnowszeDniTemu: 9999,
      gminy: [],
      status: "prognoza",
      prawdopodobnosc: p,
    }));

  return [
    ...potwierdzone.sort((a, b) =>
      a.najnowszeDniTemu - b.najnowszeDniTemu || b.liczba - a.liczba
    ),
    ...prognozy,
  ];
}

// ---------------------------------------------------------------------------
// Ekran „Moje”
// ---------------------------------------------------------------------------

export interface WidokMoje {
  handle: string;
  poziom: Poziom;
  punkty: number;
  punktyWygasajaDnia: string;
  dniDoWygasniecia: number;
  zgloszeniaLacznie: number;
  /** Ile zgłoszeń brakuje do przedłużenia o miesiąc. */
  zgloszenDoPrzedluzenia: number;
  miejscowki: PunktMapy[];
  historia: PunktMapy[];
  statystyki: Array<{ etykieta: string; wartosc: string }>;
}

export const ZGLOSZEN_NA_MIESIAC = 3;

export function zbudujWidokMoje(): WidokMoje {
  const widz: Widz = { poziom: UZYTKOWNIK.poziom, handle: UZYTKOWNIK.handle };

  const moje = ZGLOSZENIA.filter((o) => o.authorHandle === UZYTKOWNIK.handle);
  const miejscowki = moje.filter((o) => o.prywatne).map((o) =>
    doPunktuMapy(o, widz)
  );
  const historia = [...moje]
    .sort((a, b) => (a.date < b.date ? 1 : -1))
    .map((o) => doPunktuMapy(o, widz));

  const dniDo = Math.round(
    (new Date(`${UZYTKOWNIK.punktyWygasajaDnia}T12:00:00Z`).getTime() -
      new Date("2026-08-17T12:00:00Z").getTime()) / 86_400_000,
  );

  const grupyMoje = [...new Set(moje.map((o) => gatunek(o.speciesId).grupa))];
  const gminyMoje = [...new Set(moje.map((o) => o.gmina))];

  return {
    handle: UZYTKOWNIK.handle,
    poziom: UZYTKOWNIK.poziom,
    punkty: UZYTKOWNIK.punkty,
    punktyWygasajaDnia: UZYTKOWNIK.punktyWygasajaDnia,
    dniDoWygasniecia: dniDo,
    zgloszeniaLacznie: UZYTKOWNIK.zgloszeniaLacznie,
    zgloszenDoPrzedluzenia: ZGLOSZEN_NA_MIESIAC,
    miejscowki,
    historia,
    statystyki: [
      { etykieta: "prywatne miejscówki", wartosc: String(miejscowki.length) },
      { etykieta: "grupy gatunków", wartosc: String(grupyMoje.length) },
      { etykieta: "gminy", wartosc: String(gminyMoje.length) },
      {
        etykieta: "zgłoszenia łącznie",
        wartosc: String(UZYTKOWNIK.zgloszeniaLacznie),
      },
    ],
  };
}

// ---------------------------------------------------------------------------
// Dane pomocnicze dla formularza zgłoszenia
// ---------------------------------------------------------------------------

export interface OpcjaZdjecia {
  speciesId: string;
  nazwaPl: string;
  nazwaLac: string;
  grupa: Grupa;
  ikona: string;
  chroniony: boolean;
  photoUrl: string;
  /** Co „powie model” po analizie tego zdjęcia. */
  modelTypuje: string;
  modelPewnosc: number;
}

/**
 * Opcje zdjęć do kroku 1. Mock: użytkownik wybiera z gotowych placeholderów,
 * bo prawdziwy upload i prawdziwe rozpoznawanie są poza zakresem prototypu.
 */
export function opcjeZdjec(): OpcjaZdjecia[] {
  const wybrane = [
    "pieprznik-kurka",
    "podgrzybek-brunatny",
    "borowik-szlachetny",
    "wrzos-zwyczajny",
    "paz-krolowej",
    "kruszczyk-blotny",
  ];
  // Pewność jest stała per gatunek (hash z id), nie losowa.
  return wybrane.map((id) => {
    const sp = gatunek(id);
    const h = [...id].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 17);
    return {
      speciesId: sp.id,
      nazwaPl: sp.nazwaPl,
      nazwaLac: sp.nazwaLac,
      grupa: sp.grupa,
      ikona: sp.ikona,
      chroniony: sp.chroniony,
      photoUrl: fotoPelna(sp.id),
      modelTypuje: sp.nazwaPl,
      modelPewnosc: Number((0.78 + (h % 190) / 1000).toFixed(2)),
    };
  });
}

/** Podpowiedzi do pola „co to jest” w kroku 2. */
export function nazwyGatunkow(): Array<
  { id: string; nazwaPl: string; ikona: string }
> {
  return GATUNKI.map((s) => ({ id: s.id, nazwaPl: s.nazwaPl, ikona: s.ikona }));
}

// ---------------------------------------------------------------------------
// Strona główna: wykryta miejscowość + ostatnio zgłoszone
// ---------------------------------------------------------------------------

/**
 * Pozycja użytkownika. W prototypie stała — prawdziwa geolokalizacja jest poza
 * zakresem (kontrolka MapLibre na `/mapa` jest już podpięta). Ta sama wartość
 * co w `ZgloszenieWizard`, żeby „Twoja okolica” znaczyła na obu ekranach to samo.
 */
export const MOJA_POZYCJA = { lat: 49.8461, lng: 19.3372 };

/**
 * Gmina „wykryta z lokalizacji”: najbliższa centroidowi z `MOJA_POZYCJA`.
 * Liczone w stopniach z korektą na szerokość geograficzną — na dystansach
 * jednego powiatu to wystarcza, a nie ciągniemy za sobą pełnej geodezji.
 */
export function wykrytaGmina(): { slug: string; nazwa: string } {
  const najblizsza = GMINY.reduce((a, b) => {
    const d = (g: Gmina) => {
      const dLat = g.lat - MOJA_POZYCJA.lat;
      const dLng = (g.lng - MOJA_POZYCJA.lng) *
        Math.cos((MOJA_POZYCJA.lat * Math.PI) / 180);
      return dLat * dLat + dLng * dLng;
    };
    return d(a) <= d(b) ? a : b;
  });
  return { slug: najblizsza.slug, nazwa: najblizsza.nazwa };
}

export interface OstatnieZgloszenie {
  id: string;
  speciesId: string;
  nazwaPl: string;
  nazwaLac: string;
  grupa: Grupa;
  ikona: string;
  chroniony: boolean;
  maZdjecie: boolean;
  kiedy: string;
  /** Opis miejsca dokładnie taki, na jaki pozwala poziom widza. */
  gdzie: string;
}

/**
 * Ostatnio zgłoszone — lista pod nagłówkiem strony głównej.
 *
 * Miejsce bierzemy z `widocznaLokalizacja().etykieta`, a NIE z `o.gmina`.
 * To nie jest szczegół stylistyczny: etykieta jest jedynym opisem miejsca,
 * który przeszedł przez reguły dokładności, więc gość dostanie tu „gmina X”,
 * a nie sugestię, że zna punkt. Współrzędne nie opuszczają tej funkcji.
 */
export function ostatnieZgloszenia(
  widz: Widz,
  ile = 6,
  gminaSlug: string | null = null,
  grupy: Grupa[] | null = null,
): OstatnieZgloszenie[] {
  // Jeden gatunek raz. Bez tego pas zdjęć pokazuje trzy razy ten sam borowik
  // (126 zgłoszeń na 25 gatunków, więc powtórki w top 4 są regułą, nie wyjątkiem)
  // i wygląda jak błąd renderowania.
  const juzByl = new Set<string>();

  const kandydaci = ZGLOSZENIA
    .filter((o) => widocznaDlaWidza(o, widz.handle))
    .filter((o) => gminaSlug === null || o.gmina === gminaSlug)
    .filter((o) => grupy === null || grupy.includes(gatunek(o.speciesId).grupa))
    .slice()
    .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0))
    .filter((o) => {
      if (juzByl.has(o.speciesId)) return false;
      juzByl.add(o.speciesId);
      return true;
    });

  // Zgłoszenia ze zdjęciem idą pierwsze. Ta lista jest na stronie głównej
  // pasem zdjęć, a 18% zgłoszeń zdjęcia nie ma — bez tego sortowania trzy
  // z czterech kafli to pasiasty placeholder i sekcja nie robi swojej roboty.
  // Zdjęcia bez zdjęć nie wypadają z listy, tylko schodzą na koniec.
  return [
    ...kandydaci.filter((o) => o.photoUrl !== null),
    ...kandydaci.filter((o) => o.photoUrl === null),
  ]
    .slice(0, ile)
    .map((o) => {
      const sp = gatunek(o.speciesId);
      const lok = widocznaLokalizacja(o, sp, widz.poziom, {
        gmina: gmina(o.gmina),
        jestAutorem: o.authorHandle === widz.handle,
      });
      return {
        id: o.id,
        speciesId: sp.id,
        nazwaPl: sp.nazwaPl,
        nazwaLac: sp.nazwaLac,
        grupa: sp.grupa,
        ikona: sp.ikona,
        chroniony: sp.chroniony,
        maZdjecie: o.photoUrl !== null,
        kiedy: etykietaWzgledna(o.date),
        gdzie: lok.etykieta,
      };
    });
}
