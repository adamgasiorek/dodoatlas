/**
 * Karta do udostępnienia.
 *
 * Kontekst produktowy: grupy na Facebooku są jednocześnie kanałem dystrybucji
 * i źródłem pierwszych zgłoszeń. Ta karta musi być WYRAŹNIE lepsza niż zwykły
 * post — czytelna w kanale, z datą i skalą, z logo, i BEZ dokładnej lokalizacji.
 *
 * Świadomie nie pokazujemy tu ani okręgu, ani promienia. Udostępnienie idzie
 * do ludzi bez konta, więc granicą jest gmina — nawet jeśli autor wybrał 100 m.
 * Karta ma zachęcać do wejścia po dokładność, a nie zastępować ją.
 *
 * Komponent statyczny (nie island) — renderuje się na serwerze.
 */

import type { Grupa } from "../types.ts";
import { OPIS_GRUPY } from "../lib/kolory.ts";

export interface ShareCardProps {
  nazwaPl: string;
  nazwaLac: string;
  grupa: Grupa;
  ikona: string;
  chroniony: boolean;
  photoUrl: string | null;
  gminaNazwa: string;
  kiedyEtykieta: string;
}

export function ShareCard(props: ShareCardProps) {
  const kolor = OPIS_GRUPY[props.grupa].kolor;

  return (
    <div
      class="overflow-hidden rounded-2xl bg-las-900 text-white shadow-lg"
      style={{ width: "100%", maxWidth: "420px" }}
    >
      <div class="relative">
        {props.photoUrl
          ? (
            <img
              src={props.photoUrl}
              alt={props.nazwaPl}
              width="420"
              height="315"
              class="aspect-[4/3] w-full object-cover"
            />
          )
          : (
            <div
              class="flex aspect-[4/3] w-full items-center justify-center"
              style={{ backgroundColor: kolor }}
            >
              <span class="text-6xl" aria-hidden="true">{props.ikona}</span>
            </div>
          )}

        {/* pasek u dołu zdjęcia: gmina + kiedy. Skala, nie miejsce. */}
        <div class="absolute inset-x-0 bottom-0 bg-gradient-to-t from-las-900 via-las-900/85 to-transparent px-4 pb-3 pt-10">
          <p class="text-2xl font-black leading-tight drop-shadow">
            {props.nazwaPl}
          </p>
          <p class="text-sm italic opacity-80">{props.nazwaLac}</p>
        </div>

        <span
          class="absolute left-3 top-3 rounded-full px-2.5 py-1 text-xs font-black text-white shadow"
          style={{ backgroundColor: kolor }}
        >
          {OPIS_GRUPY[props.grupa].ikona} {OPIS_GRUPY[props.grupa].nazwa}
        </span>

        {props.chroniony && (
          <span class="absolute right-3 top-3 rounded-full bg-amber-100 px-2.5 py-1 text-xs font-black text-amber-900 shadow">
            🛡️ chroniony
          </span>
        )}
      </div>

      <div class="flex items-center gap-3 px-4 py-3">
        <div class="min-w-0 flex-1">
          <p class="truncate text-base font-bold">
            gmina {props.gminaNazwa}
          </p>
          <p class="text-sm opacity-80">{props.kiedyEtykieta}</p>
        </div>
        <div class="flex shrink-0 items-center gap-1.5">
          <img
            src="/dodo.svg"
            width="26"
            height="26"
            alt=""
            class="brightness-0 invert"
          />
          <span class="text-sm font-black tracking-tight">
            Dodo<span class="text-las-200">Atlas</span>
          </span>
        </div>
      </div>

      <p class="border-t border-white/15 px-4 py-2 text-[11px] leading-snug opacity-70">
        Bez dokładnej lokalizacji. Dokładność widzą wspierający na dodoatlas.pl
      </p>
    </div>
  );
}
