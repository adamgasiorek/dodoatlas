/**
 * Główny ekran: mapa MapLibre + OpenFreeMap.
 *
 * KONTRAKT BEZPIECZEŃSTWA TEGO ISLANDU:
 * dostaje wyłącznie `WidokMapy`, czyli dane po przejściu przez
 * `lib/precision.ts` na serwerze. Nie importuje `lib/dataset.ts` ani niczego
 * z `data/`. Zmiana poziomu konta NIE jest tu wyliczana — leci do
 * `/api/mapa`, serwer przelicza rozmycia i zwraca nowy bezpieczny payload.
 * Dlatego przeglądarka nigdy nie ma w pamięci dokładnych współrzędnych
 * rozmytego zgłoszenia.
 *
 * Mapa jest ładowana wyłącznie po stronie klienta (dynamiczny import
 * `maplibre-gl` w `useEffect`) — biblioteka dotyka `window` i nie przetrwałaby SSR.
 */

import { useEffect, useRef } from "preact/hooks";
import { useComputed, useSignal } from "@preact/signals";
import type {
  FiltryMapy,
  Grupa,
  Poziom,
  PunktMapy,
  WidokMapy,
} from "../types.ts";
// Import TYLKO TYPU — esbuild go usuwa, więc nie wciąga maplibre-gl do bundla
// synchronicznie. Sama biblioteka leci dynamicznym importem w useEffect.
import type {
  GeoJSONSource,
  Map as MapaLibre,
  MapMouseEvent,
} from "maplibre-gl";
import { poziomSygnal } from "../lib/stan.ts";
import { GRUPY, OPCJE_SWIEZOSCI, OPIS_GRUPY } from "../lib/kolory.ts";
import {
  type Kolekcja,
  zrodloAgregaty,
  zrodloEtykietyAgregatow,
  zrodloFenologia,
  zrodloFenologiaZnaczniki,
  zrodloOkregi,
  zrodloZnaczniki,
} from "../lib/mapa-warstwy.ts";
import { Ikona } from "../components/Ikony.tsx";
import PanelZgloszenia from "./PanelZgloszenia.tsx";

const STYL_MAPY = "https://tiles.openfreemap.org/styles/liberty";
const SRODEK: [number, number] = [19.45, 49.885];

interface Props {
  widokStartowy: WidokMapy;
  filtryStartowe: FiltryMapy;
  poziom: Poziom;
}

/** Zbiór warstw, które dorzucamy do stylu bazowego. */
const ID = {
  okregi: "dodo-okregi",
  okregiObrys: "dodo-okregi-obrys",
  znaczniki: "dodo-znaczniki",
  znacznikiIkona: "dodo-znaczniki-ikona",
  agregaty: "dodo-agregaty",
  agregatyObrys: "dodo-agregaty-obrys",
  agregatyPodpis: "dodo-agregaty-podpis",
  fenologia: "dodo-fenologia",
  fenologiaPodpis: "dodo-fenologia-podpis",
  ikonyGrup: "dodo-ikony-grup",
  ikonyAgregatow: "dodo-ikony-agregatow",
  ikonyFenologii: "dodo-ikony-fenologii",
} as const;

/** Prefiks sprite'ów grup w atlasie MapLibre. */
const IKONA_GRUPY = "dodo-grupa-";

/**
 * Emoji grupy jako sprite mapy.
 *
 * Serwer kafli OpenFreeMap nie ma glifów emoji, więc `text-field` z emoji
 * kończy się serią 404 i pustym miejscem na mapie (dlatego podpisy warstw są
 * bez emoji). Kanwa przeglądarki emoji ma — więc rysujemy krążek w kolorze
 * grupy z emoji w środku i rejestrujemy go przez `addImage`. Dzięki temu widać
 * NA poligonie, co tam było, bez czytania legendy.
 */
function sprajtGrupy(
  emoji: string,
  kolor: string,
  // 56 px przy `pixelRatio: 2` daje 28 px logicznych. Mniej (44) było już
  // nieczytelne na mapie w skali powiatu — emoji zamieniało się w plamkę.
  rozmiar = 56,
): ImageData | null {
  const c = document.createElement("canvas");
  c.width = rozmiar;
  c.height = rozmiar;
  const ctx = c.getContext("2d");
  if (!ctx) return null;

  const r = rozmiar / 2;
  ctx.beginPath();
  ctx.arc(r, r, r - 2, 0, Math.PI * 2);
  ctx.fillStyle = kolor;
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = "#fffdf6";
  ctx.stroke();

  ctx.font = `${
    Math.round(rozmiar * 0.5)
  }px system-ui, "Apple Color Emoji", sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(emoji, r, r + 1);

  return ctx.getImageData(0, 0, rozmiar, rozmiar);
}

export default function MapaIsland(
  { widokStartowy, filtryStartowe, poziom }: Props,
) {
  const kontener = useRef<HTMLDivElement | null>(null);
  const mapa = useRef<MapaLibre | null>(null);
  const gotowa = useSignal(false);
  const blad = useSignal<string | null>(null);
  const ladowanie = useSignal(false);

  const widok = useSignal<WidokMapy>(widokStartowy);
  const filtry = useSignal<FiltryMapy>(filtryStartowe);
  const wybrane = useSignal<PunktMapy | null>(null);
  const wybranyAgregat = useSignal<string | null>(null);
  const legendaOtwarta = useSignal(false);

  // Poziom renderujemy z propa (serwer wyliczył go z ciasteczka), a na zmiany
  // z paska demo reagujemy przez subskrypcję. Odczyt `poziomSygnal` w renderze
  // byłby błędem — to zmienna modułowa, wspólna dla żądań SSR (lib/stan.ts).
  const aktualnyPoziom = useSignal<Poziom>(poziom);

  useEffect(() => {
    // WAŻNA KOLEJNOŚĆ: najpierw wyrównaj sygnał modułowy do wartości z serwera.
    // `subscribe()` wywołuje callback natychmiast z wartością bieżącą, a ta po
    // świeżym wejściu na stronę to domyślne „gosc” — bez tej linii pierwsze
    // wywołanie nadpisałoby poprawny poziom z ciasteczka i przeładowało mapę
    // jako widok gościa.
    poziomSygnal.value = poziom;
    return poziomSygnal.subscribe((nowy) => {
      if (nowy === aktualnyPoziom.value) return;
      aktualnyPoziom.value = nowy;
      odswiez(nowy, filtry.value);
    });
  }, []);

  // --- pobranie nowego widoku z serwera ----------------------------------
  // Wszystko, co dotyczy dokładności, liczy serwer. Klient tylko prosi.
  async function odswiez(nowyPoziom: Poziom, nowefiltry: FiltryMapy) {
    ladowanie.value = true;
    try {
      const q = new URLSearchParams({
        poziom: nowyPoziom,
        swiezosc: String(nowefiltry.swiezoscDni),
        zdjecia: nowefiltry.tylkoZdjecia ? "1" : "0",
        fenologia: nowefiltry.pokazFenologie ? "1" : "0",
      });
      if (nowefiltry.grupy.length > 0) {
        q.set("grupy", nowefiltry.grupy.join(","));
      }

      const res = await fetch(`/api/mapa?${q}`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      widok.value = await res.json() as WidokMapy;
      wybrane.value = null;
      wybranyAgregat.value = null;
    } catch (e) {
      blad.value = `Nie udało się odświeżyć mapy: ${
        e instanceof Error ? e.message : String(e)
      }`;
    } finally {
      ladowanie.value = false;
    }
  }

  // --- inicjalizacja mapy ------------------------------------------------
  useEffect(() => {
    let zniszczona = false;

    (async () => {
      if (!kontener.current) return;
      try {
        const maplibre = await import("maplibre-gl");
        if (zniszczona) return;

        const m = new maplibre.Map({
          container: kontener.current,
          style: STYL_MAPY,
          center: SRODEK,
          zoom: 10.1,
          attributionControl: { compact: true },
        });

        m.addControl(
          new maplibre.NavigationControl({ showCompass: false }),
          "top-right",
        );
        m.addControl(
          new maplibre.GeolocateControl({ trackUserLocation: false }),
          "top-right",
        );
        m.addControl(
          new maplibre.ScaleControl({ maxWidth: 90, unit: "metric" }),
          "bottom-left",
        );

        m.on("load", () => {
          if (zniszczona) return;
          // Konfiguracja warstw w try/catch, bo wyjątek rzucony w handlerze
          // `load` MapLibre połyka po cichu. Bez tego jedna zła właściwość
          // stylu zostawia użytkownika z napisem „Ładuję mapę…” na zawsze
          // i bez śladu w konsoli.
          try {
            dodajIkonyGrup(m);
            dodajWarstwy(m);
            wpiszDane(m, widok.value);
            podepnijKlikanie(m);
            gotowa.value = true;
          } catch (e) {
            blad.value = `Mapa wczytana, ale warstwy danych nie: ${
              e instanceof Error ? e.message : String(e)
            }`;
          }
        });

        m.on("error", (e: { error?: { message?: string } }) => {
          // Brak kafli to nie powód, żeby wywalić cały ekran.
          console.warn("MapLibre:", e?.error?.message ?? e);
        });

        mapa.current = m;
      } catch (e) {
        blad.value = `Nie udało się załadować mapy: ${
          e instanceof Error ? e.message : String(e)
        }`;
      }
    })();

    return () => {
      zniszczona = true;
      mapa.current?.remove();
      mapa.current = null;
    };
  }, []);

  // --- przepisanie danych do źródeł po każdej zmianie widoku -------------
  const aktualnyWidok = widok.value;
  useEffect(() => {
    if (!gotowa.value || !mapa.current) return;
    wpiszDane(mapa.current, aktualnyWidok);
  }, [aktualnyWidok, gotowa.value]);

  // --- filtry ------------------------------------------------------------
  function przelaczGrupe(g: Grupa) {
    const obecne = filtry.value.grupy;
    const nowe = obecne.includes(g)
      ? obecne.filter((x) => x !== g)
      : [...obecne, g];
    const f = { ...filtry.value, grupy: nowe };
    filtry.value = f;
    odswiez(aktualnyPoziom.value, f);
  }

  function ustawSwiezosc(dni: FiltryMapy["swiezoscDni"]) {
    const f = { ...filtry.value, swiezoscDni: dni };
    filtry.value = f;
    odswiez(aktualnyPoziom.value, f);
  }

  function przelacz(pole: "tylkoZdjecia" | "pokazFenologie") {
    const f = { ...filtry.value, [pole]: !filtry.value[pole] };
    filtry.value = f;
    odswiez(aktualnyPoziom.value, f);
  }

  const trybGoscia = useComputed(() => widok.value.tryb === "gmina");
  const agregatWybrany = useComputed(() =>
    widok.value.agregaty.find((a) => a.slug === wybranyAgregat.value) ?? null
  );

  /**
   * Ile poligonów rysuje każda kategoria — na filtrach i w legendzie.
   *
   * Bez tej liczby filtr jest strzelaniem w ciemno: klikasz „owady” i nie
   * wiesz, czy pustka na mapie to skutek filtra, czy brak danych.
   *
   * W trybie gościa liczymy gminy, w których grupa JEST OBECNA, a nie te,
   * w których jest wiodąca. Wersja z wiodącą pokazywała „ptaki 0” przy dziesięciu
   * gminach pełnych ptaków — bo wszędzie wygrywały grzyby — i wyglądała
   * na zepsuty filtr.
   */
  const licznikiGrup = useComputed(() => {
    const out = new Map<Grupa, number>();
    for (const g of GRUPY) out.set(g, 0);
    if (widok.value.tryb === "gmina") {
      for (const a of widok.value.agregaty) {
        for (const g of a.grupy) out.set(g, (out.get(g) ?? 0) + 1);
      }
    } else {
      for (const p of widok.value.punkty) {
        out.set(p.grupa, (out.get(p.grupa) ?? 0) + 1);
      }
    }
    return out;
  });

  const maksGrupy = useComputed(() =>
    Math.max(1, ...[...licznikiGrup.value.values()])
  );

  // „wszystko” jest przywilejem płacącego — inaczej trzecia pozycja
  // przełącznika demo nie zmieniałaby nic (patrz HORYZONT_HISTORII_DNI).
  const historiaZablokowana = aktualnyPoziom.value !== "placacy";

  // -------------------------------------------------------------------------
  // Kawałki interfejsu.
  //
  // Są zdefiniowane jako funkcje wewnątrz islandu, bo domykają się na
  // sygnałach i handlerach. Dzięki temu ten sam filtr renderuje się raz
  // w panelu bocznym (desktop) i raz jako pigułki nad mapą (telefon), bez
  // kopiowania klas.
  // -------------------------------------------------------------------------

  /**
   * Kategorie z licznikiem poligonów. Zarazem legenda kolorów i filtr.
   *
   * Liczba jest tu najważniejsza: bez niej po kliknięciu „owady” nie wiadomo,
   * czy pusta mapa to skutek filtra, czy brak danych w okolicy. Słupek pokazuje
   * proporcję do najliczniejszej kategorii.
   */
  function Kategorie() {
    const puste = filtry.value.grupy.length === 0;
    return (
      <div>
        <div class="flex items-baseline justify-between gap-2">
          <h3 class="nadtytul">Kategorie</h3>
          {!puste && (
            <button
              type="button"
              onClick={() => {
                const f = { ...filtry.value, grupy: [] };
                filtry.value = f;
                odswiez(aktualnyPoziom.value, f);
              }}
              class="text-[0.72rem] font-semibold text-akcent hover:underline"
            >
              pokaż wszystkie
            </button>
          )}
        </div>

        <ul class="mt-2.5 space-y-0.5">
          {GRUPY.map((g) => {
            const wybrany = filtry.value.grupy.includes(g);
            const widoczna = puste || wybrany;
            const ile = licznikiGrup.value.get(g) ?? 0;
            return (
              <li key={g}>
                <button
                  type="button"
                  onClick={() => przelaczGrupe(g)}
                  aria-pressed={wybrany}
                  class={`flex w-full items-center gap-2.5 rounded-karta px-2 py-1.5 text-left transition-colors hover:bg-papier-3 ${
                    widoczna ? "" : "opacity-45"
                  }`}
                >
                  <span
                    class="grid h-6 w-6 shrink-0 place-items-center rounded-full text-[0.7rem]"
                    style={{ backgroundColor: OPIS_GRUPY[g].kolor }}
                    aria-hidden="true"
                  >
                    {OPIS_GRUPY[g].ikona}
                  </span>
                  <span class="min-w-0 flex-1">
                    <span class="flex items-baseline justify-between gap-2">
                      <span class="truncate text-[0.82rem] font-semibold text-atrament">
                        {OPIS_GRUPY[g].nazwa}
                      </span>
                      <span class="shrink-0 text-[0.78rem] tabular-nums text-atrament-cichy">
                        {ile}
                      </span>
                    </span>
                    <span class="mt-1 block h-[3px] w-full overflow-hidden rounded-full bg-linia-slaba">
                      <span
                        class="block h-full rounded-full"
                        style={{
                          width: `${
                            Math.round((ile / maksGrupy.value) * 100)
                          }%`,
                          backgroundColor: OPIS_GRUPY[g].kolor,
                        }}
                      />
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>

        <p class="mt-2.5 text-[0.72rem] leading-relaxed text-atrament-slaby">
          {trybGoscia.value
            ? "Liczby to gminy, w których ta kategoria ma zgłoszenia."
            : "Liczby to okręgi widoczne przy obecnych filtrach."}
        </p>
      </div>
    );
  }

  /** Świeżość i dwa przełączniki. Kolejność jak w pytaniu: kiedy, potem co. */
  function FiltryCzasu({ zwarty = false }: { zwarty?: boolean }) {
    return (
      <div class={zwarty ? "flex gap-1.5" : ""}>
        {!zwarty && <h3 class="nadtytul">Świeżość</h3>}
        <div
          class={`flex gap-1 rounded-full p-1 ${
            zwarty
              ? "shrink-0 bg-papier-2/95 shadow-sm ring-1 ring-linia"
              : "mt-2.5 bg-papier-3"
          }`}
        >
          {OPCJE_SWIEZOSCI.map((o) => {
            const zablokowana = o.dni === 3650 && historiaZablokowana;
            const czynny = filtry.value.swiezoscDni === o.dni;
            return (
              <button
                key={o.dni}
                type="button"
                disabled={zablokowana}
                onClick={() => ustawSwiezosc(o.dni)}
                aria-pressed={czynny}
                title={zablokowana
                  ? "Pełna historia, tylko dla płacących"
                  : undefined}
                class={`flex-1 rounded-full px-2.5 py-1 text-[0.78rem] font-semibold transition-colors ${
                  czynny
                    ? "bg-akcent text-akcent-na"
                    : "text-atrament-cichy hover:text-atrament"
                } ${zablokowana ? "cursor-not-allowed opacity-45" : ""}`}
              >
                {o.etykieta}
              </button>
            );
          })}
        </div>

        <div class={zwarty ? "flex shrink-0 gap-1.5" : "mt-3 space-y-1.5"}>
          <button
            type="button"
            onClick={() => przelacz("tylkoZdjecia")}
            aria-pressed={filtry.value.tylkoZdjecia}
            class={`flex items-center gap-2 rounded-full px-3 py-1.5 text-[0.78rem] font-semibold transition-colors ${
              zwarty ? "shrink-0 shadow-sm ring-1 ring-linia" : "w-full"
            } ${
              filtry.value.tylkoZdjecia
                ? "bg-akcent text-akcent-na"
                : zwarty
                ? "bg-papier-2/95 text-atrament"
                : "bg-papier-3 text-atrament-cichy hover:text-atrament"
            }`}
          >
            <Ikona nazwa="aparat" rozmiar={14} />
            tylko ze zdjęciem
          </button>

          <button
            type="button"
            onClick={() => przelacz("pokazFenologie")}
            aria-pressed={filtry.value.pokazFenologie}
            class={`flex items-center gap-2 rounded-full border border-dashed px-3 py-1.5 text-[0.78rem] font-semibold transition-colors ${
              zwarty ? "shrink-0 bg-papier-2/95 shadow-sm" : "w-full"
            } ${
              filtry.value.pokazFenologie
                ? "border-akcent text-akcent"
                : "border-linia text-atrament-slaby hover:text-atrament"
            }`}
          >
            <Ikona nazwa="okragPrzerywany" rozmiar={14} />
            powinno być
          </button>
        </div>
      </div>
    );
  }

  /** Co znaczą kształty. Kolory tłumaczy lista kategorii, więc tu ich nie ma. */
  function Legenda() {
    return (
      <div>
        <h3 class="nadtytul">Co widzisz na mapie</h3>
        <ul class="mt-2.5 space-y-2 text-[0.78rem] leading-snug text-atrament-cichy">
          <li class="flex items-center gap-2.5">
            <span class="h-3.5 w-3.5 shrink-0 rounded-full bg-akcent/25 ring-1 ring-akcent" />
            okrąg: zgłoszenie, promień wybrał autor
          </li>
          <li class="flex items-center gap-2.5">
            <span class="h-3.5 w-3.5 shrink-0 rounded-full border border-dashed border-akcent" />
            przerywany: prognoza, nie obserwacja
          </li>
          <li class="flex items-center gap-2.5">
            <span class="h-3.5 w-3.5 shrink-0 rounded-full bg-atrament" />
            kropka: Twoja prywatna miejscówka
          </li>
          <li class="flex items-center gap-2.5">
            <span class="h-3.5 w-3.5 shrink-0 rounded-full bg-akcent/25 ring-2 ring-white" />
            biały obrys: gatunek chroniony
          </li>
        </ul>
      </div>
    );
  }

  /** Licznik trafień. Jedno zdanie, bo to podpis pod mapą, nie raport. */
  function Licznik() {
    if (ladowanie.value) {
      return <p class="text-[0.8rem] font-semibold text-akcent">przeliczam…</p>;
    }
    return (
      <>
        <p class="text-[0.9rem] font-semibold text-atrament">
          {trybGoscia.value
            ? `${widok.value.agregaty.length} gmin ze zgłoszeniami`
            : `${widok.value.licznik.widoczneIndywidualnie} okręgów`}
        </p>
        <p class="mt-0.5 text-[0.78rem] leading-snug text-atrament-cichy">
          {widok.value.licznik.dopasowane} zgłoszeń w filtrze
          {widok.value.licznik.zwinieteDoGmin > 0 &&
            `, ${widok.value.licznik.zwinieteDoGmin} tylko na poziomie gminy`}
        </p>
      </>
    );
  }

  return (
    // Desktop: panel sterowania obok mapy, nie na niej. Telefon: mapa na cały
    // ekran, filtry jako pigułki na wierzchu — tam każdy piksel mapy się liczy.
    <div class="lg:flex lg:h-[calc(100dvh-4.5rem)]">
      <aside class="hidden w-[21rem] shrink-0 overflow-y-auto border-r border-linia bg-papier-2 lg:block">
        <div class="space-y-6 p-5">
          <div>
            <h2 class="tytul text-[1.6rem]">Mapa powiatu</h2>
            <div class="mt-1.5">
              <Licznik />
            </div>
          </div>

          <Kategorie />
          <div class="border-t border-linia-slaba pt-5">
            <FiltryCzasu />
          </div>
          <div class="border-t border-linia-slaba pt-5">
            <Legenda />
          </div>
        </div>
      </aside>

      <div class="relative flex-1">
        <div
          ref={kontener}
          // Telefon: ekran minus nagłówek (4 rem) minus dolna nawigacja
          // (4.5 rem). Desktop: pełna wysokość kolumny obok panelu.
          // `dvh`, bo pasek adresu na iOS się chowa.
          class="h-[calc(100dvh-8.5rem)] min-h-[320px] w-full bg-papier-3 md:h-[calc(100dvh-4.5rem)] lg:h-full"
          role="application"
          aria-label="Mapa zgłoszeń w powiecie wadowickim"
        />

        {!gotowa.value && !blad.value && (
          <div class="pointer-events-none absolute inset-0 grid place-items-center">
            <p class="rounded-full bg-papier-2/95 px-4 py-2 text-sm font-semibold text-atrament-cichy shadow-sm">
              Ładuję mapę…
            </p>
          </div>
        )}

        {blad.value && (
          <div class="absolute inset-x-3 top-3 z-20 rounded-karta bg-papier-2 p-3 text-sm font-semibold text-atrament ring-1 ring-akcent">
            {blad.value}
          </div>
        )}

        {/* --- telefon i tablet: filtry na mapie --- */}
        <div class="absolute inset-x-0 top-0 z-10 space-y-2 px-3 pt-3 lg:hidden">
          <div class="flex gap-1.5 overflow-x-auto pb-1">
            {GRUPY.map((g) => {
              const wybrany = filtry.value.grupy.includes(g);
              const widoczna = filtry.value.grupy.length === 0 || wybrany;
              const ile = licznikiGrup.value.get(g) ?? 0;
              return (
                <button
                  key={g}
                  type="button"
                  onClick={() => przelaczGrupe(g)}
                  aria-pressed={wybrany}
                  class={`flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-[0.78rem] font-semibold shadow-sm ring-1 transition-colors ${
                    wybrany
                      ? "text-white ring-transparent"
                      : "bg-papier-2/95 text-atrament ring-linia"
                  } ${widoczna ? "" : "opacity-55"}`}
                  style={wybrany
                    ? { backgroundColor: OPIS_GRUPY[g].kolor }
                    : undefined}
                >
                  <span aria-hidden="true">{OPIS_GRUPY[g].ikona}</span>
                  {OPIS_GRUPY[g].nazwa}
                  <span class="tabular-nums opacity-70">{ile}</span>
                </button>
              );
            })}
          </div>

          <div class="flex gap-1.5 overflow-x-auto pb-1">
            <FiltryCzasu zwarty />
          </div>
        </div>

        {/* --- telefon: licznik i legenda pod mapą --- */}
        <div class="pointer-events-none absolute inset-x-0 bottom-0 z-10 flex items-end justify-between gap-2 px-3 pb-3 lg:hidden">
          <div class="pointer-events-auto rounded-karta bg-papier-2/95 px-3 py-2 shadow-sm ring-1 ring-linia">
            <Licznik />
          </div>

          <div class="pointer-events-auto">
            <button
              type="button"
              onClick={() => legendaOtwarta.value = !legendaOtwarta.value}
              class="ml-auto flex rounded-full bg-papier-2/95 px-3 py-2 text-[0.78rem] font-semibold text-atrament shadow-sm ring-1 ring-linia"
              aria-expanded={legendaOtwarta.value}
            >
              legenda
            </button>
            {legendaOtwarta.value && (
              <div class="mt-2 w-64 rounded-panel bg-papier-2 p-4 shadow-lg ring-1 ring-linia">
                <Legenda />
              </div>
            )}
          </div>
        </div>

        {/* --- szczegóły: arkusz na telefonie, karta nad mapą na desktopie --- */}
        {wybrane.value && (
          <PanelZgloszenia
            punkt={wybrane.value}
            onZamknij={() => wybrane.value = null}
          />
        )}

        {agregatWybrany.value && (
          <div class="panel-dolny fixed inset-x-0 bottom-[3.5rem] z-50 mx-auto max-w-3xl rounded-t-panel bg-papier-2 p-4 shadow-[0_-8px_30px_rgb(26_28_20/0.18)] lg:absolute lg:inset-x-auto lg:bottom-4 lg:left-4 lg:w-[22rem] lg:rounded-panel lg:ring-1 lg:ring-linia">
            <div class="mb-2 flex items-start gap-3">
              <div class="flex-1">
                <h3 class="tytul text-[1.3rem]">
                  gmina {agregatWybrany.value.nazwa}
                </h3>
                <p class="mt-0.5 text-[0.82rem] leading-snug text-atrament-cichy">
                  {agregatWybrany.value.etykieta}
                </p>
              </div>
              <button
                type="button"
                onClick={() => wybranyAgregat.value = null}
                class="shrink-0 rounded-full bg-papier-3 px-3 text-sm font-semibold"
                aria-label="Zamknij"
              >
                ✕
              </button>
            </div>
            <ul class="mb-3 space-y-1 text-sm">
              {agregatWybrany.value.topGatunki.map((t) => (
                <li key={t.speciesId} class="flex items-center gap-2">
                  <span aria-hidden="true">{t.ikona}</span>
                  <span class="font-semibold">{t.nazwaPl}</span>
                  <span class="ml-auto tabular-nums text-atrament-cichy">
                    {t.liczba}×
                  </span>
                </li>
              ))}
            </ul>
            {trybGoscia.value && (
              <div class="rounded-karta bg-papier-3 p-3 text-sm">
                <p class="font-semibold text-atrament">
                  Widzisz sam obszar, nie miejsca.
                </p>
                <p class="mt-1 leading-snug text-atrament-cichy">
                  Pojedyncze okręgi z promieniem wybranym przez zgłaszających są
                  dostępne dla wspierających. Możesz też zgłosić własne
                  znalezisko. Trzy zgłoszenia otwierają dokładność na miesiąc.
                </p>
                <div class="mt-3 flex gap-2">
                  <a
                    href="/zglos"
                    role="button"
                    class="flex flex-1 items-center justify-center rounded-full bg-akcent px-3 text-sm font-semibold text-akcent-na"
                  >
                    Zgłoś znalezisko
                  </a>
                  <a
                    href={`/region/${agregatWybrany.value.slug}`}
                    role="button"
                    class="flex items-center justify-center rounded-full border border-linia px-3 text-sm font-semibold text-atrament"
                  >
                    Strona gminy
                  </a>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );

  // -------------------------------------------------------------------------
  // Warstwy MapLibre
  // -------------------------------------------------------------------------

  function dodajIkonyGrup(m: MapaLibre) {
    for (const g of GRUPY) {
      const dane = sprajtGrupy(OPIS_GRUPY[g].ikona, OPIS_GRUPY[g].kolor);
      if (!dane) continue;
      if (!m.hasImage(`${IKONA_GRUPY}${g}`)) {
        m.addImage(`${IKONA_GRUPY}${g}`, dane, { pixelRatio: 2 });
      }
    }
  }

  function dodajWarstwy(m: MapaLibre) {
    const puste = { type: "FeatureCollection", features: [] };
    for (
      const id of [
        "dodo-src-okregi",
        "dodo-src-znaczniki",
        "dodo-src-agregaty",
        "dodo-src-agregaty-podpis",
        "dodo-src-fenologia",
        "dodo-src-fenologia-podpis",
      ]
    ) {
      m.addSource(id, { type: "geojson", data: puste });
    }

    // --- agregaty gminne (widok gościa) ---
    m.addLayer({
      id: ID.agregaty,
      type: "fill",
      source: "dodo-src-agregaty",
      paint: { "fill-color": "#4a7c3f", "fill-opacity": 0.16 },
    });
    m.addLayer({
      id: ID.agregatyObrys,
      type: "line",
      source: "dodo-src-agregaty",
      paint: { "line-color": "#2d4d26", "line-width": 2, "line-opacity": 0.65 },
    });
    m.addLayer({
      id: ID.agregatyPodpis,
      type: "symbol",
      source: "dodo-src-agregaty-podpis",
      layout: {
        "text-field": ["get", "podpis"],
        // Ta rodzina JEST serwowana przez OpenFreeMap. Domyślny stack stylu
        // Liberty („Open Sans …”) nie jest — nie zostawiaj fontu domyślnego.
        "text-font": ["Noto Sans Bold"],
        "text-size": 13,
        "text-allow-overlap": true,
      },
      paint: {
        "text-color": "#162813",
        "text-halo-color": "#ffffff",
        "text-halo-width": 2,
      },
    });

    // --- fenologia „powinno być”: przerywany obrys, brak wypełnienia ---
    m.addLayer({
      id: ID.fenologia,
      type: "line",
      source: "dodo-src-fenologia",
      paint: {
        "line-color": ["get", "kolor"],
        "line-width": 2,
        "line-dasharray": [2, 2],
        "line-opacity": 0.75,
      },
    });
    // Podpis prognozy: sama nazwa gatunku, bez emoji. Serwer kafli nie ma
    // glifów emoji, a MapLibre wypisuje wtedy 404 do konsoli.
    m.addLayer({
      id: ID.fenologiaPodpis,
      type: "symbol",
      source: "dodo-src-fenologia-podpis",
      layout: {
        "text-field": ["get", "etykieta"],
        "text-font": ["Noto Sans Regular"],
        "text-size": 11,
        // promień odsunięcia jest per-feature, żeby dwie prognozy z tej samej
        // gminy nie zjadły się nawzajem w collision detection
        "text-variable-anchor": ["top", "bottom", "left", "right"],
        "text-radial-offset": ["get", "przesuniecie"],
        "text-allow-overlap": false,
        "text-optional": true,
      },
      paint: {
        "text-color": ["get", "kolor"],
        "text-halo-color": "#ffffff",
        "text-halo-width": 1.6,
        "text-opacity": 0.9,
      },
    });

    // --- okręgi rozmycia zgłoszeń ---
    m.addLayer({
      id: ID.okregi,
      type: "fill",
      source: "dodo-src-okregi",
      paint: {
        "fill-color": ["get", "kolor"],
        "fill-opacity": ["get", "alfa"],
      },
    });
    m.addLayer({
      id: ID.okregiObrys,
      type: "line",
      source: "dodo-src-okregi",
      paint: {
        "line-color": ["case", ["get", "chroniony"], "#ffffff", [
          "get",
          "kolor",
        ]],
        "line-width": ["case", ["get", "chroniony"], 3, 1.5],
        "line-opacity": 0.9,
      },
    });

    // --- znaczniki (środki okręgów / własne miejscówki) ---
    m.addLayer({
      id: ID.znaczniki,
      type: "circle",
      source: "dodo-src-znaczniki",
      paint: {
        // Mniejsza niż wcześniej: nad kropką siedzi teraz ikona grupy, a kropka
        // zostaje jako cel kliknięcia i jako sygnał na niskim zoomie.
        "circle-radius": ["case", ["get", "wlasna"], 7, 4],
        "circle-color": ["case", ["get", "wlasna"], "#162813", [
          "get",
          "kolor",
        ]],
        "circle-stroke-color": "#ffffff",
        "circle-stroke-width": 2,
      },
    });
    // --- ikona grupy NA poligonie ------------------------------------------
    // Kolor mówi „która grupa” tylko temu, kto zna legendę. Ikona mówi to
    // od razu. `icon-allow-overlap: false` zostawia MapLibre decyzję, które
    // ikony poświęcić przy 100 nachodzących okręgach — inaczej mapa zamienia
    // się w ścianę emoji.
    m.addLayer({
      id: ID.ikonyAgregatow,
      type: "symbol",
      source: "dodo-src-agregaty-podpis",
      layout: {
        "icon-image": ["concat", IKONA_GRUPY, ["get", "grupa"]],
        "icon-size": 0.8,
        "icon-offset": [0, -30],
        "icon-allow-overlap": true,
      },
    });
    m.addLayer({
      id: ID.ikonyFenologii,
      type: "symbol",
      source: "dodo-src-fenologia-podpis",
      layout: {
        "icon-image": ["concat", IKONA_GRUPY, ["get", "grupa"]],
        "icon-size": 0.55,
        "icon-allow-overlap": false,
        "icon-optional": true,
      },
      paint: { "icon-opacity": 0.75 },
    });
    m.addLayer({
      id: ID.ikonyGrup,
      type: "symbol",
      source: "dodo-src-znaczniki",
      layout: {
        "icon-image": ["concat", IKONA_GRUPY, ["get", "grupa"]],
        "icon-size": [
          "interpolate",
          ["linear"],
          ["zoom"],
          9,
          0.55,
          12,
          0.85,
          14,
          1,
        ],
        "icon-allow-overlap": false,
        "icon-padding": 1,
      },
    });

    // Nazwa gatunku pojawia się dopiero od zoomu 12 — niżej mapa byłaby ścianą
    // tekstu. Bez emoji: brak glifów na serwerze kafli = 404 w konsoli.
    m.addLayer({
      id: ID.znacznikiIkona,
      type: "symbol",
      source: "dodo-src-znaczniki",
      minzoom: 12,
      layout: {
        "text-field": ["get", "etykieta"],
        "text-font": ["Noto Sans Regular"],
        "text-size": 11,
        "text-variable-anchor": ["top", "bottom", "left", "right"],
        "text-radial-offset": 0.9,
        "text-allow-overlap": false,
        "text-optional": true,
      },
      paint: {
        "text-color": "#162813",
        "text-halo-color": "#ffffff",
        "text-halo-width": 1.6,
      },
    });
  }

  function wpiszDane(m: MapaLibre, w: WidokMapy) {
    // getSource() zwraca ogólny Source — setData ma dopiero GeoJSONSource.
    const set = (id: string, dane: Kolekcja) =>
      (m.getSource(id) as GeoJSONSource | undefined)?.setData(
        dane as unknown as Parameters<GeoJSONSource["setData"]>[0],
      );
    set("dodo-src-okregi", zrodloOkregi(w.punkty));
    set("dodo-src-znaczniki", zrodloZnaczniki(w.punkty));
    set("dodo-src-agregaty", zrodloAgregaty(w));
    set("dodo-src-agregaty-podpis", zrodloEtykietyAgregatow(w));
    set("dodo-src-fenologia", zrodloFenologia(w.fenologia));
    set("dodo-src-fenologia-podpis", zrodloFenologiaZnaczniki(w.fenologia));
  }

  function podepnijKlikanie(m: MapaLibre) {
    const klikalne = [
      ID.znaczniki,
      ID.znacznikiIkona,
      ID.ikonyGrup,
      ID.okregi,
    ];

    m.on("click", (e: MapMouseEvent) => {
      const trafione = m.queryRenderedFeatures(e.point, {
        layers: [
          ...klikalne,
          ID.agregaty,
          ID.agregatyPodpis,
          ID.ikonyAgregatow,
        ],
      });
      if (trafione.length === 0) {
        wybrane.value = null;
        wybranyAgregat.value = null;
        return;
      }

      const zgloszenie = trafione.find((f: { properties?: { id?: string } }) =>
        typeof f.properties?.id === "string" &&
        f.properties.id.startsWith("obs-")
      );
      if (zgloszenie) {
        const id = zgloszenie.properties.id as string;
        const p = widok.value.punkty.find((x) => x.id === id);
        if (p) {
          wybrane.value = p;
          wybranyAgregat.value = null;
          return;
        }
      }

      const agregat = trafione.find((f: { properties?: { slug?: string } }) =>
        typeof f.properties?.slug === "string"
      );
      if (agregat) {
        wybranyAgregat.value = agregat.properties.slug as string;
        wybrane.value = null;
      }
    });

    for (const warstwa of [...klikalne, ID.agregaty]) {
      m.on("mouseenter", warstwa, () => m.getCanvas().style.cursor = "pointer");
      m.on("mouseleave", warstwa, () => m.getCanvas().style.cursor = "");
    }
  }
}
