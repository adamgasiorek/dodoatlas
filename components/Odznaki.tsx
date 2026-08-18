/**
 * Odznaki i sygnały wizualne. Komponenty statyczne, zero interaktywności.
 *
 * Zasada: „potwierdzone zdjęciem" i „powinno być" muszą różnić się KSZTAŁTEM
 * i FAKTURĄ, nie tylko tekstem — użytkownik w słońcu nie czyta etykiet.
 *
 * DLACZEGO ZERO ŻÓŁTEGO I CZERWONEGO: paleta ma jeden akcent (zieleń).
 * Ochrona gatunku nie jest ostrzeżeniem — produkt komunikuje ją „spokojnie
 * i wprost", jako argument wiarygodności. Alarmowy amber mówił coś innego niż
 * reguła zapisana w README, więc odznaka jest teraz monochromatyczna:
 * tarcza plus atrament na piasku.
 */

import type { Grupa } from "../types.ts";
import { OPIS_GRUPY } from "../lib/kolory.ts";
import { Ikona } from "./Ikony.tsx";

export function OdznakaGrupy({ grupa }: { grupa: Grupa }) {
  const g = OPIS_GRUPY[grupa];
  return (
    <span
      class="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold text-white"
      style={{ backgroundColor: g.kolor }}
    >
      <span aria-hidden="true">{g.ikona}</span>
      {g.nazwa}
    </span>
  );
}

/** Solidna, wypełniona — dane od człowieka ze zdjęciem. */
export function OdznakaPotwierdzone() {
  return (
    <span class="inline-flex items-center gap-1.5 rounded-full bg-akcent px-2.5 py-1 text-[11px] font-semibold text-akcent-na">
      <Ikona nazwa="aparat" rozmiar={13} />
      potwierdzone zdjęciem
    </span>
  );
}

/** Przerywana, przezroczysta — prognoza, nie obserwacja. */
export function OdznakaPrognoza() {
  return (
    <span class="inline-flex items-center gap-1.5 rounded-full border border-dashed border-akcent px-2.5 py-1 text-[11px] font-semibold text-akcent">
      <Ikona nazwa="okragPrzerywany" rozmiar={13} />
      powinno być
    </span>
  );
}

/** Świeże znalezisko — pełny atrament, bo to najmocniejszy sygnał na karcie. */
export function OdznakaSwieze() {
  return (
    <span class="shrink-0 rounded-full bg-atrament px-2 py-0.5 text-[11px] font-semibold text-papier">
      świeże
    </span>
  );
}

/**
 * Ochrona gatunku. Ton spokojny i pewny — to argument wiarygodności serwisu,
 * a nie ograniczenie, za które przepraszamy.
 */
export function OdznakaChroniony({ pelna = false }: { pelna?: boolean }) {
  if (!pelna) {
    return (
      <span class="inline-flex items-center gap-1.5 rounded-full bg-papier-3 px-2.5 py-1 text-[11px] font-semibold text-atrament ring-1 ring-linia">
        <Ikona nazwa="tarcza" rozmiar={13} />
        gatunek chroniony
      </span>
    );
  }
  return (
    <div class="rounded-karta bg-papier-3 p-4 ring-1 ring-linia">
      <p class="flex items-center gap-2 text-sm font-semibold text-atrament">
        <Ikona nazwa="tarcza" rozmiar={17} />
        Lokalizacja zaciemniona: gatunek chroniony
      </p>
      <p class="mt-1.5 text-sm leading-relaxed text-atrament-cichy">
        Rozmycie jest wymuszone przez serwis i nie da się go wyłączyć: ani
        kontem, ani decyzją zgłaszającego. Dzięki temu ta baza może istnieć
        publicznie.
      </p>
    </div>
  );
}

export function PaskiPrognozy(
  { ikona, class: klasa = "" }: { ikona: string; class?: string },
) {
  return (
    <div
      class={`prognoza-tlo flex items-center justify-center rounded-media border border-dashed border-linia ${klasa}`}
      aria-hidden="true"
    >
      <span class="text-3xl opacity-45 grayscale">{ikona}</span>
    </div>
  );
}

/** Pasek prawdopodobieństwa fenologicznego. */
export function PasekPrawdopodobienstwa({ wartosc }: { wartosc: number }) {
  const proc = Math.round(wartosc * 100);
  return (
    <div class="flex items-center gap-2.5">
      <div
        class="h-1 flex-1 overflow-hidden rounded-full bg-linia"
        role="img"
        aria-label={`prawdopodobieństwo ${proc} procent`}
      >
        <div
          class="h-full rounded-full bg-akcent"
          style={{ width: `${proc}%` }}
        />
      </div>
      <span class="w-9 text-right text-xs font-semibold tabular-nums text-atrament-cichy">
        {proc}%
      </span>
    </div>
  );
}
