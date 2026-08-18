/**
 * Przełącznik trybu podglądu — przycisk przypięty w prawym dolnym rogu.
 *
 * To jest gwóźdź prototypu: bez niego demo nie pokazuje niczego, co odróżnia
 * DodoAtlas od kolejnej mapy z pinezkami. Jedno kliknięcie ma pokazać, że
 * dokładność lokalizacji jest tu produktem.
 *
 * DLACZEGO PRZYCISK, A NIE PASEK NA GÓRZE: pasek zjadał wysokość na każdym
 * ekranie (na mapie najbardziej), a treść zaczynała się dopiero pod dwoma
 * warstwami chromu. Przycisk w rogu jest pod kciukiem, nie zabiera miejsca
 * i wygląda na to, czym jest — na przełączniku demo, nie na elemencie marki.
 *
 * Pierwszy wybór to odpowiedź na pytanie „publiczny czy zalogowany”, bo tak
 * ta różnica wygląda z zewnątrz. Dopiero w środku grupy „zalogowany” siedzą
 * dwa poziomy wsparcia, bo one zmieniają dokładność, a nie fakt zalogowania.
 *
 * Mechanika bez zmian:
 *  - zapisuje wybór w ciasteczku (żeby serwer renderował spójnie na każdym ekranie),
 *  - podnosi `poziomSygnal`, na który reaguje `MapaIsland` — bez przeładowania,
 *  - na ekranach renderowanych wyłącznie serwerowo robi jawny reload
 *    (`przeladujPoZmianie`), bo tam nie ma czego odświeżać reaktywnie.
 */

import { useEffect, useRef } from "preact/hooks";
import { useSignal } from "@preact/signals";
import type { Poziom } from "../types.ts";
import { poziomSygnal, zapiszPoziomWCiasteczku } from "../lib/stan.ts";
import { Ikona } from "../components/Ikony.tsx";

const POZIOMY: Array<{
  id: Poziom;
  etykieta: string;
  skrot: string;
  grupa: "publiczny" | "zalogowany";
}> = [
  {
    id: "gosc",
    etykieta: "gość",
    skrot: "agregaty gminne",
    grupa: "publiczny",
  },
  {
    id: "wspierajacy",
    etykieta: "wspierający",
    skrot: "okręgi rozmycia",
    grupa: "zalogowany",
  },
  {
    id: "placacy",
    etykieta: "płacący",
    skrot: "okręgi + pełna historia",
    grupa: "zalogowany",
  },
];

const GRUPY = [
  {
    klucz: "publiczny" as const,
    tytul: "Publiczny",
    opis: "tak serwis wygląda bez konta",
  },
  {
    klucz: "zalogowany" as const,
    tytul: "Zalogowany",
    opis: "dokładność zależy od poziomu wsparcia",
  },
];

interface Props {
  poziom: Poziom;
  przeladujPoZmianie: boolean;
}

export default function PasekDemo({ poziom, przeladujPoZmianie }: Props) {
  // Stan lokalny inicjowany propem z serwera. Świadomie NIE czytamy tu
  // `poziomSygnal` — to zmienna modułowa, wspólna dla żądań na serwerze,
  // więc odczyt w renderze rozjeżdża SSR z ciasteczkiem (patrz `lib/stan.ts`).
  const wybrany = useSignal<Poziom>(poziom);
  const otwarty = useSignal(false);
  const aktualny = wybrany.value;

  const obudowa = useRef<HTMLDivElement>(null);
  const przelacznik = useRef<HTMLButtonElement>(null);

  // Wyrównanie sygnału modułowego do wartości z serwera po wejściu na stronę.
  useEffect(() => {
    poziomSygnal.value = poziom;
  }, [poziom]);

  // Zamykanie: Escape i klik poza panelem. Sprzątanie obowiązkowe, bo island
  // przy nawigacji klienckiej montuje się ponownie.
  useEffect(() => {
    function naKlawisz(e: KeyboardEvent) {
      if (e.key === "Escape" && otwarty.value) {
        otwarty.value = false;
        przelacznik.current?.focus();
      }
    }
    function naKlik(e: Event) {
      if (!otwarty.value) return;
      if (!obudowa.current?.contains(e.target as Node)) otwarty.value = false;
    }
    document.addEventListener("keydown", naKlawisz);
    document.addEventListener("pointerdown", naKlik);
    return () => {
      document.removeEventListener("keydown", naKlawisz);
      document.removeEventListener("pointerdown", naKlik);
    };
  }, []);

  function wybierz(nowy: Poziom) {
    otwarty.value = false;
    if (nowy === aktualny) return;
    zapiszPoziomWCiasteczku(nowy);
    wybrany.value = nowy;
    // publikacja dla pozostałych islandów (MapaIsland słucha i dociąga dane)
    poziomSygnal.value = nowy;
    if (przeladujPoZmianie) location.reload();
  }

  const biezacy = POZIOMY.find((p) => p.id === aktualny) ?? POZIOMY[0];

  return (
    <div
      ref={obudowa}
      class="fixed right-3 bottom-[calc(4.5rem+env(safe-area-inset-bottom)+0.75rem)] z-50 md:right-6 md:bottom-6"
    >
      {otwarty.value && (
        <div
          id="panel-trybu"
          role="group"
          aria-label="Tryb podglądu"
          class="absolute right-0 bottom-full mb-3 w-[19rem] max-w-[calc(100vw-1.5rem)] rounded-panel border border-linia bg-papier-2 p-4 shadow-[0_24px_60px_-24px_rgb(26_28_20/0.45)]"
        >
          <p class="nadtytul">Tryb podglądu</p>
          <p class="mt-2 text-[0.8rem] leading-relaxed text-atrament-cichy">
            Prototyp nie ma logowania. Tutaj wybierasz, czyimi oczami patrzysz
            na dane.
          </p>

          {GRUPY.map((g) => (
            <div key={g.klucz} class="mt-4">
              <h3 class="text-[0.8rem] font-semibold text-atrament">
                {g.tytul}
                <span class="ml-1.5 font-normal text-atrament-slaby">
                  {g.opis}
                </span>
              </h3>
              <div class="mt-2 space-y-1.5">
                {POZIOMY.filter((p) => p.grupa === g.klucz).map((p) => {
                  const czynny = p.id === aktualny;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => wybierz(p.id)}
                      aria-pressed={czynny}
                      class={`flex w-full items-center gap-2.5 rounded-karta px-3 py-2 text-left transition-colors ${
                        czynny
                          ? "bg-akcent text-akcent-na"
                          : "text-atrament hover:bg-papier-3"
                      }`}
                    >
                      <span
                        class={`grid h-4 w-4 shrink-0 place-items-center rounded-full border ${
                          czynny
                            ? "border-akcent-na bg-akcent-na/25"
                            : "border-linia"
                        }`}
                      >
                        {czynny && (
                          <span class="h-1.5 w-1.5 rounded-full bg-akcent-na" />
                        )}
                      </span>
                      <span class="min-w-0 flex-1">
                        <span class="block text-sm font-semibold">
                          {p.etykieta}
                        </span>
                        <span
                          class={`block text-[0.75rem] leading-snug ${
                            czynny ? "opacity-85" : "text-atrament-slaby"
                          }`}
                        >
                          {p.skrot}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}

          <p class="mt-4 border-t border-linia-slaba pt-3 text-[0.75rem] leading-relaxed text-atrament-slaby">
            Gatunki chronione zostają rozmyte na każdym poziomie, także
            płacącym.
          </p>
        </div>
      )}

      <button
        ref={przelacznik}
        type="button"
        onClick={() => (otwarty.value = !otwarty.value)}
        aria-expanded={otwarty.value}
        aria-controls="panel-trybu"
        class="flex items-center gap-2.5 rounded-full border border-linia bg-papier-2 pl-4 pr-3 shadow-[0_10px_30px_-12px_rgb(26_28_20/0.4)] transition-colors hover:border-akcent"
      >
        <span class="text-akcent">
          <Ikona nazwa="lornetka" rozmiar={18} />
        </span>
        <span class="text-left leading-tight">
          <span class="block text-[0.65rem] uppercase tracking-[0.14em] text-atrament-slaby">
            tryb demo
          </span>
          <span class="block text-[0.82rem] font-semibold text-atrament">
            {biezacy.grupa === "publiczny"
              ? "publiczny"
              : `zalogowany · ${biezacy.etykieta}`}
          </span>
        </span>
        <span
          class={`text-atrament-slaby transition-transform ${
            otwarty.value ? "-rotate-90" : "rotate-90"
          }`}
        >
          <Ikona nazwa="strzalka" rozmiar={14} />
        </span>
      </button>
    </div>
  );
}
