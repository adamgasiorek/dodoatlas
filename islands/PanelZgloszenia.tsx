/**
 * Panel dolny ze szczegółami zgłoszenia.
 *
 * Pokazuje trzy rzeczy, których nie ma żadna z istniejących map:
 *  1. DLACZEGO widzisz taką dokładność (`lok.powod` + `lok.etykieta`),
 *  2. typowanie użytkownika obok typowania modelu, oba jawnie,
 *  3. przy gatunku chronionym — spokojne, dumne wyjaśnienie zaciemnienia.
 *
 * Zero ocen konsumpcyjnych. Produkt odpowiada „co to jest i gdzie rośnie”.
 */

import type { PunktMapy } from "../types.ts";
import { opisPromienia } from "../lib/geo.ts";
import { OPIS_GRUPY } from "../lib/kolory.ts";
import { OdznakaChroniony, OdznakaGrupy } from "../components/Odznaki.tsx";
import KartaDoUdostepnienia from "./KartaDoUdostepnienia.tsx";

interface Props {
  punkt: PunktMapy;
  onZamknij: () => void;
}

export default function PanelZgloszenia({ punkt, onZamknij }: Props) {
  const zgodne =
    punkt.typowanieUzytkownika.toLowerCase() === punkt.nazwaPl.toLowerCase();

  return (
    // Telefon: arkusz wysuwany od dołu nad nawigacją. Desktop (lg): karta
    // przypięta w lewym dolnym rogu mapy — arkusz na całą szerokość 1400 px
    // zasłaniałby to, na co użytkownik właśnie kliknął.
    <div
      class="panel-dolny fixed inset-x-0 bottom-[3.5rem] z-50 mx-auto max-h-[72vh] max-w-3xl overflow-y-auto rounded-t-panel bg-papier-2 shadow-[0_-8px_30px_rgb(26_28_20/0.18)] lg:absolute lg:inset-x-auto lg:bottom-4 lg:left-4 lg:max-h-[calc(100%-2rem)] lg:w-[23rem] lg:rounded-panel lg:pb-0 lg:ring-1 lg:ring-linia"
      role="dialog"
      aria-label={`Szczegóły zgłoszenia: ${punkt.nazwaPl}`}
    >
      <div class="sticky top-0 flex items-start gap-3 border-b border-linia-slaba bg-papier-2 px-4 py-3">
        <div class="min-w-0 flex-1">
          <h3 class="truncate text-lg font-black leading-tight">
            <span aria-hidden="true">{punkt.ikona}</span> {punkt.nazwaPl}
          </h3>
          <p class="truncate text-sm italic text-las-700">{punkt.nazwaLac}</p>
        </div>
        <button
          type="button"
          onClick={onZamknij}
          class="shrink-0 rounded-full bg-papier-3 px-3 text-sm font-semibold"
          aria-label="Zamknij panel"
        >
          ✕
        </button>
      </div>

      <div class="space-y-3 px-4 py-3">
        <div class="flex flex-wrap items-center gap-1.5">
          <OdznakaGrupy grupa={punkt.grupa} />
          {punkt.chroniony && <OdznakaChroniony />}
          {punkt.wlasna && (
            <span class="rounded-full bg-atrament px-2 py-0.5 text-[11px] font-semibold text-papier">
              Twoja miejscówka
            </span>
          )}
        </div>

        {punkt.photoUrl
          ? (
            <img
              src={punkt.photoUrl}
              alt={`${punkt.nazwaPl} — zgłoszenie ${punkt.id}`}
              width="400"
              height="300"
              class="aspect-[4/3] w-full rounded-media object-cover"
            />
          )
          : (
            <div class="flex aspect-[4/3] w-full items-center justify-center rounded-media bg-papier-3 text-sm font-semibold text-atrament-cichy">
              zgłoszenie bez zdjęcia
            </div>
          )}

        {/* --- dokładność: sedno produktu, więc na wierzchu --- */}
        {punkt.chroniony
          ? <OdznakaChroniony pelna />
          : (
            <div class="rounded-karta bg-papier-3 p-3">
              <p class="flex items-center gap-2 text-sm font-bold text-las-900">
                <span aria-hidden="true">
                  {punkt.lok.tryb === "punkt" ? "📍" : "◯"}
                </span>
                {punkt.lok.tryb === "punkt"
                  ? "Dokładny punkt"
                  : `Okrąg ${opisPromienia(punkt.lok.promienM)}`}
              </p>
              <p class="mt-1 text-sm leading-snug text-las-700">
                {punkt.lok.etykieta}
              </p>
              {punkt.lok.tryb === "okrag" && (
                <p class="mt-1.5 text-xs leading-snug text-las-700">
                  Znalezisko jest gdzieś w tym okręgu — środek okręgu nie jest
                  miejscem znalezienia.
                </p>
              )}
            </div>
          )}

        <dl class="grid grid-cols-2 gap-x-3 gap-y-2 text-sm">
          <div>
            <dt class="text-xs font-semibold uppercase tracking-wide text-las-700">
              kiedy
            </dt>
            <dd class="font-bold">{punkt.dataEtykieta}</dd>
          </div>
          <div>
            <dt class="text-xs font-semibold uppercase tracking-wide text-las-700">
              gmina
            </dt>
            <dd class="font-bold">{punkt.gminaNazwa}</dd>
          </div>
          <div class="col-span-2">
            <dt class="text-xs font-semibold uppercase tracking-wide text-las-700">
              zgłaszający
            </dt>
            <dd class="font-bold">{punkt.autor}</dd>
          </div>
        </dl>

        {/* --- dwa typowania obok siebie --- */}
        <div class="rounded-karta border border-linia p-3">
          <p class="mb-2 text-xs font-bold uppercase tracking-wide text-las-700">
            oznaczenie
          </p>
          <div class="grid grid-cols-2 gap-2 text-sm">
            <div class="rounded-lg bg-las-50 p-2">
              <p class="text-xs font-semibold text-las-700">
                zgłaszający typował
              </p>
              <p class="font-bold">{punkt.typowanieUzytkownika}</p>
            </div>
            <div
              class="rounded-lg p-2"
              style={{ backgroundColor: `${OPIS_GRUPY[punkt.grupa].kolor}18` }}
            >
              <p class="text-xs font-semibold text-las-700">model</p>
              <p class="font-bold">{punkt.nazwaPl}</p>
              <p class="text-xs tabular-nums text-las-700">
                pewność {Math.round(punkt.pewnoscModelu * 100)}%
              </p>
            </div>
          </div>
          <p class="mt-2 text-xs leading-snug text-las-700">
            {punkt.potwierdzoneModelem
              ? "Model potwierdził typowanie zgłaszającego."
              : zgodne
              ? "Model nie potwierdził jednoznacznie — oznaczenie wymaga weryfikacji."
              : "Model wskazał inny gatunek niż zgłaszający. Pokazujemy oba — decyzja należy do Ciebie."}
          </p>
        </div>

        <KartaDoUdostepnienia punkt={punkt} />
      </div>
    </div>
  );
}
