/**
 * Interaktywna otoczka `ShareCard` — rozwijanie i „kopiuj podpis”.
 * Sama karta jest statyczna (`components/ShareCard.tsx`).
 */

import { useSignal } from "@preact/signals";
import type { PunktMapy } from "../types.ts";
import { ShareCard } from "../components/ShareCard.tsx";

export default function KartaDoUdostepnienia({ punkt }: { punkt: PunktMapy }) {
  const otwarta = useSignal(false);
  const skopiowane = useSignal(false);

  const podpis =
    `${punkt.nazwaPl} (${punkt.nazwaLac}) — gmina ${punkt.gminaNazwa}, ` +
    `${punkt.dataEtykieta}. Bez dokładnej lokalizacji. #DodoAtlas`;

  async function kopiuj() {
    try {
      await navigator.clipboard.writeText(podpis);
      skopiowane.value = true;
      setTimeout(() => skopiowane.value = false, 2000);
    } catch {
      skopiowane.value = false;
    }
  }

  if (!otwarta.value) {
    return (
      <button
        type="button"
        onClick={() => otwarta.value = true}
        class="w-full rounded-xl bg-las-100 px-4 py-3 text-sm font-bold text-las-700"
      >
        Pokaż kartę do udostępnienia
      </button>
    );
  }

  return (
    <div class="space-y-2">
      <ShareCard
        nazwaPl={punkt.nazwaPl}
        nazwaLac={punkt.nazwaLac}
        grupa={punkt.grupa}
        ikona={punkt.ikona}
        chroniony={punkt.chroniony}
        photoUrl={punkt.photoUrl}
        gminaNazwa={punkt.gminaNazwa}
        kiedyEtykieta={punkt.dataEtykieta}
      />
      <div class="flex gap-2">
        <button
          type="button"
          onClick={kopiuj}
          class="flex-1 rounded-xl bg-las-600 px-3 py-2.5 text-sm font-bold text-white"
        >
          {skopiowane.value ? "✓ skopiowano podpis" : "Kopiuj podpis"}
        </button>
        <button
          type="button"
          onClick={() => otwarta.value = false}
          class="rounded-xl bg-las-100 px-3 py-2.5 text-sm font-bold text-las-700"
        >
          Ukryj
        </button>
      </div>
      <p class="text-xs leading-snug text-las-700">
        Karta celowo nie zawiera promienia ani współrzędnych — trafia do ludzi
        bez konta.
      </p>
    </div>
  );
}
