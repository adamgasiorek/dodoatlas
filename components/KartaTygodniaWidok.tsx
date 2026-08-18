/**
 * Karta gatunku na ekranie „Co teraz".
 *
 * NAJWAŻNIEJSZE W TYM PLIKU: dwa warianty muszą różnić się na pierwszy rzut
 * oka, bez czytania. To dwie różne obietnice i pomylenie ich jest w tym
 * produkcie najgorszym możliwym błędem UX.
 *
 *   potwierdzone → PRAWDZIWE zdjęcie, pełne tło, ciągła ramka, licznik sztuk
 *   prognoza     → brak zdjęcia, ukośne paski, PRZERYWANA ramka, desaturacja,
 *                  pasek prawdopodobieństwa zamiast liczby
 *
 * Dwa kształty (`wariant`), bo strona główna używa trzech różnych układów
 * sekcji i karta musi wejść w każdy bez przepisywania:
 *   `pion`   → siatka i pasek przewijany poziomo (zdjęcie na górze)
 *   `wiersz` → lista z liniami (zdjęcie po lewej, treść po prawej)
 */

import type { KartaTygodnia } from "../types.ts";
import {
  OdznakaChroniony,
  OdznakaGrupy,
  OdznakaPotwierdzone,
  OdznakaPrognoza,
  OdznakaSwieze,
  PasekPrawdopodobienstwa,
  PaskiPrognozy,
} from "./Odznaki.tsx";
import { Ikona } from "./Ikony.tsx";
import { fotoKarty, fotoSrcSet } from "../lib/foto.ts";
import { odmienZgloszenia } from "../lib/view.ts";

interface Props {
  karta: KartaTygodnia;
  wariant?: "pion" | "wiersz";
  /** Proporcja kadru w wariancie pionowym. */
  aspekt?: "4/3" | "3/4";
}

export function KartaTygodniaWidok(
  { karta, wariant = "pion", aspekt = "4/3" }: Props,
) {
  if (wariant === "wiersz") return <Wiersz karta={karta} />;
  return <Pion karta={karta} aspekt={aspekt} />;
}

function Pion(
  { karta, aspekt }: { karta: KartaTygodnia; aspekt: "4/3" | "3/4" },
) {
  const klasaAspektu = aspekt === "3/4" ? "aspect-[3/4]" : "aspect-[4/3]";

  if (karta.rodzaj === "potwierdzone") {
    const pilne = karta.najnowszeDniTemu <= 2;
    return (
      <article class="karta-potwierdzona flex h-full flex-col overflow-hidden rounded-karta">
        <div class={`kadr shrink-0 bg-papier-3 ${klasaAspektu}`}>
          {karta.photoUrl
            ? (
              <img
                src={fotoKarty(karta.speciesId)}
                srcset={fotoSrcSet(karta.speciesId)}
                sizes="(min-width: 1024px) 30vw, (min-width: 640px) 45vw, 90vw"
                alt={`${karta.nazwaPl}, zdjęcie gatunku`}
                width="560"
                height="420"
                class="h-full w-full object-cover"
                loading="lazy"
                decoding="async"
              />
            )
            : (
              <div class="grid h-full w-full place-items-center text-4xl">
                <span aria-hidden="true">{karta.ikona}</span>
              </div>
            )}
        </div>

        <div class="flex flex-1 flex-col p-4">
          <div class="flex items-start gap-2">
            <h3 class="tytul min-w-0 flex-1 text-[1.3rem]">{karta.nazwaPl}</h3>
            {pilne && <OdznakaSwieze />}
          </div>
          <p class="mt-0.5 truncate text-[0.8rem] italic text-atrament-slaby">
            {karta.nazwaLac}
          </p>

          <div class="mt-3 flex flex-wrap items-center gap-1.5">
            <OdznakaPotwierdzone />
            {karta.chroniony && <OdznakaChroniony />}
          </div>

          <p class="mt-auto pt-4 text-sm font-semibold text-atrament">
            {karta.liczba} {odmienZgloszenia(karta.liczba)}
            <span class="font-normal text-atrament-cichy">
              · najnowsze{" "}
            </span>
            <span class="text-akcent">{karta.najnowszaEtykieta}</span>
          </p>
          <p class="mt-0.5 truncate text-sm text-atrament-cichy">
            {karta.gdzie}
          </p>
        </div>
      </article>
    );
  }

  return (
    <article class="karta-prognoza flex h-full flex-col overflow-hidden rounded-karta">
      <PaskiPrognozy
        ikona={karta.ikona}
        class={`shrink-0 rounded-none border-0 border-b border-dashed ${klasaAspektu}`}
      />

      <div class="flex flex-1 flex-col p-4">
        <h3 class="tytul text-[1.3rem] text-atrament/85">{karta.nazwaPl}</h3>
        <p class="mt-0.5 truncate text-[0.8rem] italic text-atrament-slaby">
          {karta.nazwaLac}
        </p>

        <div class="mt-3 flex flex-wrap items-center gap-1.5">
          <OdznakaPrognoza />
          <OdznakaGrupy grupa={karta.grupa} />
          {karta.chroniony && <OdznakaChroniony />}
        </div>

        <div class="mt-4">
          <PasekPrawdopodobienstwa wartosc={karta.prawdopodobnosc} />
        </div>

        <p class="mt-2.5 text-[0.8rem] leading-relaxed text-atrament-cichy">
          {karta.uzasadnienie}
        </p>
        {karta.modyfikatorPogodowy && (
          <p class="mt-1.5 flex items-start gap-1.5 text-[0.8rem] leading-relaxed text-atrament-cichy">
            <Ikona nazwa="pogoda" rozmiar={14} class="mt-0.5 shrink-0" />
            {karta.modyfikatorPogodowy}
          </p>
        )}
        <p class="mt-auto pt-3 text-[0.8rem] font-semibold text-akcent">
          Nikt jeszcze nie zgłosił. Możesz być pierwszy.
        </p>
      </div>
    </article>
  );
}

/** Wariant listowy: kadr po lewej, treść po prawej, bez pudełka. */
function Wiersz({ karta }: { karta: KartaTygodnia }) {
  if (karta.rodzaj === "potwierdzone") {
    return (
      <article class="flex gap-4 py-4">
        <div class="kadr h-20 w-20 shrink-0 overflow-hidden rounded-media bg-papier-3 sm:h-24 sm:w-24">
          {karta.photoUrl
            ? (
              <img
                src={fotoKarty(karta.speciesId)}
                alt={`${karta.nazwaPl}, zdjęcie gatunku`}
                width="120"
                height="120"
                class="h-full w-full object-cover"
                loading="lazy"
                decoding="async"
              />
            )
            : (
              <div class="grid h-full w-full place-items-center text-3xl">
                <span aria-hidden="true">{karta.ikona}</span>
              </div>
            )}
        </div>

        <div class="min-w-0 flex-1">
          <h3 class="tytul text-[1.15rem]">{karta.nazwaPl}</h3>
          <p class="truncate text-[0.78rem] italic text-atrament-slaby">
            {karta.nazwaLac}
          </p>
          <div class="mt-2 flex flex-wrap items-center gap-1.5">
            <OdznakaPotwierdzone />
            {karta.chroniony && <OdznakaChroniony />}
          </div>
          <p class="mt-2 text-sm text-atrament-cichy">
            <span class="font-semibold text-atrament">
              {karta.liczba} {odmienZgloszenia(karta.liczba)}
            </span>{" "}
            · najnowsze{" "}
            <span class="text-akcent">{karta.najnowszaEtykieta}</span>
          </p>
        </div>
      </article>
    );
  }

  return (
    <article class="flex gap-4 py-4">
      <PaskiPrognozy
        ikona={karta.ikona}
        class="h-20 w-20 shrink-0 sm:h-24 sm:w-24"
      />

      <div class="min-w-0 flex-1">
        <h3 class="tytul text-[1.15rem] text-atrament/85">{karta.nazwaPl}</h3>
        <p class="truncate text-[0.78rem] italic text-atrament-slaby">
          {karta.nazwaLac}
        </p>
        <div class="mt-2 flex flex-wrap items-center gap-1.5">
          <OdznakaPrognoza />
          <OdznakaGrupy grupa={karta.grupa} />
          {karta.chroniony && <OdznakaChroniony />}
        </div>
        <div class="mt-2.5 max-w-xs">
          <PasekPrawdopodobienstwa wartosc={karta.prawdopodobnosc} />
        </div>
        <p class="mt-2 text-[0.8rem] leading-relaxed text-atrament-cichy">
          {karta.uzasadnienie}
        </p>
      </div>
    </article>
  );
}
