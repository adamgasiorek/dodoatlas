/**
 * `/zglos` — formularz zgłoszenia, 4 kroki, obsługiwalny jedną ręką.
 *
 * Krok 3 (suwak promienia z podglądem „tak zobaczą to inni”) jest w tym
 * formularzu najważniejszy. Cała reszta to standardowy flow zgłoszeniowy;
 * tam użytkownik podejmuje decyzję, która JEST produktem — ile ze swojego
 * znaleziska oddaje innym. Musi to rozumieć bez czytania regulaminu, dlatego
 * decyzja ma natychmiastowy podgląd graficzny.
 *
 * Zgłoszenie nie jest nigdzie zapisywane — prototyp nie ma bazy.
 */

import { useSignal } from "@preact/signals";
import type { PromienRozmycia } from "../types.ts";
import type { OpcjaZdjecia } from "../lib/view.ts";
import { opisPromienia } from "../lib/geo.ts";
import { OPIS_GRUPY } from "../lib/kolory.ts";
import { ShareCard } from "../components/ShareCard.tsx";
import MiniMapaPodgladu from "./MiniMapaPodgladu.tsx";

/** Mock „obecnej pozycji” — dolina Wieprzówki pod Andrychowem. */
const MOJA_POZYCJA = { lat: 49.8461, lng: 19.3372 };
const MOJA_GMINA = {
  slug: "andrychow",
  nazwa: "Andrychów",
  lat: 49.8553,
  lng: 19.3406,
  promienM: 6500,
};

/** Identyfikator zastępczy — seed odchylenia środka okręgu. */
const SEED_ZGLOSZENIA = "obs-nowe-demo";

const KROKI = ["Zdjęcie", "Co to jest", "Dokładność", "Prywatność"] as const;

const OPCJE_PROMIENIA: Array<
  { wartosc: PromienRozmycia; etykieta: string; opis: string }
> = [
  {
    wartosc: 100,
    etykieta: "100 m",
    opis: "praktycznie miejscówka — inni trafią pod właściwe drzewo",
  },
  {
    wartosc: 1000,
    etykieta: "1 km",
    opis: "właściwy las i właściwe zbocze, ale nie konkretne miejsce",
  },
  {
    wartosc: 5000,
    etykieta: "5 km",
    opis: "kierunek i pasmo — informacja, że warto tam pojechać",
  },
  {
    wartosc: null,
    etykieta: "tylko gmina",
    opis: "sam fakt, że w gminie coś jest. Zero wskazówki gdzie",
  },
];

interface Props {
  opcjeZdjec: OpcjaZdjecia[];
  nazwy: Array<{ id: string; nazwaPl: string; ikona: string }>;
}

type StanModelu =
  | { faza: "brak" }
  | { faza: "analiza" }
  | { faza: "gotowe"; typuje: string; pewnosc: number };

export default function ZgloszenieWizard({ opcjeZdjec, nazwy }: Props) {
  const krok = useSignal(0);
  const zdjecie = useSignal<OpcjaZdjecia | null>(null);
  const typowanie = useSignal("");
  const model = useSignal<StanModelu>({ faza: "brak" });
  const promien = useSignal<PromienRozmycia>(1000);
  const prywatne = useSignal(false);
  const zapisane = useSignal(false);

  const kolor = zdjecie.value
    ? OPIS_GRUPY[zdjecie.value.grupa].kolor
    : "#4a7c3f";

  function wybierzZdjecie(o: OpcjaZdjecia) {
    zdjecie.value = o;
    model.value = { faza: "brak" };
    // gatunek chroniony i tak zostanie rozmyty przez serwer — nie udajemy wyboru
    krok.value = 1;
  }

  /** Mock modelu: stała odpowiedź po 800 ms. Zero prawdziwego rozpoznawania. */
  function uruchomModel() {
    const o = zdjecie.value;
    if (!o) return;
    model.value = { faza: "analiza" };
    setTimeout(() => {
      model.value = {
        faza: "gotowe",
        typuje: o.modelTypuje,
        pewnosc: o.modelPewnosc,
      };
    }, 800);
  }

  const zgodne = model.value.faza === "gotowe" &&
    typowanie.value.trim().toLowerCase() === model.value.typuje.toLowerCase();

  if (zapisane.value && zdjecie.value) {
    return (
      <PodsumowanieZapisu
        zdjecie={zdjecie.value}
        promien={promien.value}
        prywatne={prywatne.value}
        onNowe={() => {
          krok.value = 0;
          zdjecie.value = null;
          typowanie.value = "";
          model.value = { faza: "brak" };
          promien.value = 1000;
          prywatne.value = false;
          zapisane.value = false;
        }}
      />
    );
  }

  return (
    <div>
      {/* --- pasek kroków --- */}
      <ol class="mb-4 flex gap-1.5" aria-label="Kroki formularza">
        {KROKI.map((k, i) => (
          <li key={k} class="flex-1">
            <div
              class={`h-1.5 rounded-full ${
                i <= krok.value ? "bg-las-600" : "bg-las-200"
              }`}
            />
            <p
              class={`mt-1 text-[11px] font-bold ${
                i === krok.value ? "text-las-900" : "text-las-700/70"
              }`}
            >
              {i + 1}. {k}
            </p>
          </li>
        ))}
      </ol>

      {/* ================= KROK 1: zdjęcie ================= */}
      {krok.value === 0 && (
        <section>
          <h2 class="text-xl font-black">Wybierz zdjęcie</h2>
          <p class="mt-1 text-sm leading-snug text-las-700">
            W prototypie wybierasz z gotowych zdjęć demonstracyjnych — prawdziwy
            upload jest poza zakresem.
          </p>
          <div class="mt-3 grid grid-cols-2 gap-2.5">
            {opcjeZdjec.map((o) => (
              <button
                key={o.speciesId}
                type="button"
                onClick={() => wybierzZdjecie(o)}
                class="overflow-hidden rounded-2xl bg-white text-left ring-1 ring-las-200 active:scale-[0.98]"
              >
                <img
                  src={o.photoUrl}
                  alt={o.nazwaPl}
                  width="200"
                  height="150"
                  class="aspect-[4/3] w-full object-cover"
                />
                <p class="px-2.5 py-2 text-xs font-bold leading-tight">
                  <span aria-hidden="true">{o.ikona}</span> {o.nazwaPl}
                </p>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* ================= KROK 2: typowanie + model ================= */}
      {krok.value === 1 && zdjecie.value && (
        <section>
          <h2 class="text-xl font-black">Co to jest?</h2>
          <p class="mt-1 text-sm leading-snug text-las-700">
            Najpierw Twoje typowanie. Potem pokażemy, co typuje model — obok
            siebie, bez nadpisywania Twojej odpowiedzi.
          </p>

          <img
            src={zdjecie.value.photoUrl}
            alt="Wybrane zdjęcie"
            width="400"
            height="300"
            class="mt-3 aspect-[4/3] w-full rounded-xl object-cover"
          />

          <label class="mt-3 block">
            <span class="text-sm font-bold">Twoje typowanie</span>
            <input
              type="text"
              value={typowanie.value}
              onInput={(e) =>
                typowanie.value = (e.target as HTMLInputElement).value}
              list="lista-gatunkow"
              placeholder="np. kurka, wrzos, jakiś motyl…"
              enterkeyhint="done"
              class="mt-1 w-full rounded-xl border-2 border-las-200 bg-white px-3 py-3 text-base font-semibold outline-none focus:border-las-500"
            />
            <datalist id="lista-gatunkow">
              {nazwy.map((n) => <option key={n.id} value={n.nazwaPl} />)}
            </datalist>
            <span class="mt-1 block text-xs text-las-700">
              Nie musisz znać nazwy. „coś czerwonego na pniu” to też odpowiedź.
            </span>
          </label>

          {model.value.faza === "brak" && (
            <button
              type="button"
              onClick={uruchomModel}
              disabled={typowanie.value.trim().length === 0}
              class="mt-3 w-full rounded-xl bg-las-900 px-4 py-3.5 text-base font-black text-white disabled:opacity-40"
            >
              Sprawdź, co typuje model
            </button>
          )}

          {model.value.faza === "analiza" && (
            <p class="mt-3 flex items-center justify-center gap-2 rounded-xl bg-las-100 px-4 py-3.5 text-sm font-bold text-las-700">
              <span class="inline-block h-3.5 w-3.5 animate-spin rounded-full border-2 border-las-500 border-t-transparent" />
              model analizuje zdjęcie…
            </p>
          )}

          {model.value.faza === "gotowe" && (
            <>
              <div class="mt-3 grid grid-cols-2 gap-2">
                <div class="rounded-xl bg-white p-3 ring-1 ring-las-200">
                  <p class="text-xs font-bold uppercase tracking-wide text-las-700">
                    Ty typujesz
                  </p>
                  <p class="mt-0.5 text-base font-black leading-tight">
                    {typowanie.value}
                  </p>
                </div>
                <div
                  class="rounded-xl p-3 ring-1 ring-las-200"
                  style={{ backgroundColor: `${kolor}18` }}
                >
                  <p class="text-xs font-bold uppercase tracking-wide text-las-700">
                    Model typuje
                  </p>
                  <p class="mt-0.5 text-base font-black leading-tight">
                    {model.value.typuje}
                  </p>
                  <p class="text-xs font-semibold tabular-nums text-las-700">
                    pewność {Math.round(model.value.pewnosc * 100)}%
                  </p>
                </div>
              </div>

              <p class="mt-2 rounded-xl bg-las-100 p-3 text-sm leading-snug">
                {zgodne
                  ? "Zgadzacie się. Zgłoszenie pójdzie jako potwierdzone."
                  : "Różnicie się. Zapiszemy oba typowania — inni zobaczą, że oznaczenie jest niepewne."}
              </p>

              {zdjecie.value.chroniony && (
                <div class="mt-2 rounded-xl bg-amber-50 p-3 ring-1 ring-amber-300">
                  <p class="text-sm font-bold text-amber-900">
                    🛡️ To gatunek chroniony
                  </p>
                  <p class="mt-1 text-sm leading-snug text-amber-900/90">
                    Lokalizacja zostanie zaciemniona automatycznie, niezależnie
                    od tego, co wybierzesz w następnym kroku. Dziękujemy za
                    zgłoszenie — takie dane są najcenniejsze i właśnie dlatego
                    traktujemy je ostrożnie.
                  </p>
                </div>
              )}

              <div class="mt-3 flex gap-2">
                <button
                  type="button"
                  onClick={() => krok.value = 0}
                  class="rounded-xl bg-las-100 px-4 py-3.5 text-sm font-bold text-las-700"
                >
                  Wróć
                </button>
                <button
                  type="button"
                  onClick={() => krok.value = 2}
                  class="flex-1 rounded-xl bg-las-600 px-4 py-3.5 text-base font-black text-white"
                >
                  Dalej: dokładność
                </button>
              </div>
            </>
          )}
        </section>
      )}

      {/* ================= KROK 3: promień rozmycia ================= */}
      {krok.value === 2 && zdjecie.value && (
        <section>
          <h2 class="text-xl font-black">Ile chcesz pokazać?</h2>
          <p class="mt-1 text-sm leading-snug text-las-700">
            To Twoja decyzja i możesz ją podjąć osobno dla każdego zgłoszenia.
            Podgląd pokazuje dokładnie to, co zobaczą inni.
          </p>

          <div class="mt-4">
            <input
              type="range"
              min="0"
              max="3"
              step="1"
              value={String(
                OPCJE_PROMIENIA.findIndex((o) => o.wartosc === promien.value),
              )}
              onInput={(e) => {
                const i = Number((e.target as HTMLInputElement).value);
                promien.value = OPCJE_PROMIENIA[i].wartosc;
              }}
              class="suwak-promienia"
              aria-label="Promień rozmycia lokalizacji"
              aria-valuetext={OPCJE_PROMIENIA.find((o) =>
                o.wartosc === promien.value
              )?.etykieta}
            />
            <div class="flex justify-between px-0.5 text-[11px] font-bold text-las-700">
              {OPCJE_PROMIENIA.map((o) => (
                <span
                  key={o.etykieta}
                  class={o.wartosc === promien.value ? "text-las-900" : ""}
                >
                  {o.etykieta}
                </span>
              ))}
            </div>
          </div>

          <div class="mt-3 rounded-xl bg-white p-3 ring-1 ring-las-200">
            <p class="text-lg font-black">
              {OPCJE_PROMIENIA.find((o) => o.wartosc === promien.value)
                ?.etykieta}
            </p>
            <p class="mt-0.5 text-sm leading-snug text-las-700">
              {OPCJE_PROMIENIA.find((o) => o.wartosc === promien.value)?.opis}
            </p>
          </div>

          <p class="mt-3 mb-1.5 text-sm font-black">Tak zobaczą to inni</p>
          <MiniMapaPodgladu
            lat={MOJA_POZYCJA.lat}
            lng={MOJA_POZYCJA.lng}
            promienM={promien.value}
            seed={SEED_ZGLOSZENIA}
            gminaLat={MOJA_GMINA.lat}
            gminaLng={MOJA_GMINA.lng}
            gminaPromienM={MOJA_GMINA.promienM}
            kolor={kolor}
          />
          <p class="mt-1.5 text-xs leading-snug text-las-700">
            Środek okręgu nie jest Twoją pozycją — jest celowo przesunięty, żeby
            nie dało się go odczytać jako miejscówki. Twoje znalezisko zawsze
            zostaje wewnątrz okręgu.
          </p>

          {zdjecie.value.chroniony && (
            <p class="mt-2 rounded-xl bg-amber-50 p-3 text-sm leading-snug text-amber-900 ring-1 ring-amber-300">
              🛡️ Dla tego gatunku Twój wybór zostanie nadpisany rozmyciem
              ochronnym (min. 5 km). Ten podgląd pokazuje ustawienie, nie efekt
              końcowy.
            </p>
          )}

          <div class="mt-3 flex gap-2">
            <button
              type="button"
              onClick={() => krok.value = 1}
              class="rounded-xl bg-las-100 px-4 py-3.5 text-sm font-bold text-las-700"
            >
              Wróć
            </button>
            <button
              type="button"
              onClick={() => krok.value = 3}
              class="flex-1 rounded-xl bg-las-600 px-4 py-3.5 text-base font-black text-white"
            >
              Dalej
            </button>
          </div>
        </section>
      )}

      {/* ================= KROK 4: prywatność ================= */}
      {krok.value === 3 && zdjecie.value && (
        <section>
          <h2 class="text-xl font-black">Prywatna miejscówka?</h2>
          <p class="mt-1 text-sm leading-snug text-las-700">
            Prywatne zgłoszenie zostaje tylko u Ciebie, z pełną dokładnością.
            Nie trafia na wspólną mapę i nie liczy się do punktów.
          </p>

          <button
            type="button"
            onClick={() => prywatne.value = !prywatne.value}
            aria-pressed={prywatne.value}
            class={`mt-3 flex w-full items-center gap-3 rounded-2xl p-4 text-left ring-1 transition-colors ${
              prywatne.value
                ? "bg-las-900 text-white ring-transparent"
                : "bg-white ring-las-200"
            }`}
          >
            <span
              class={`grid h-12 w-12 shrink-0 place-items-center rounded-xl text-2xl ${
                prywatne.value ? "bg-white/15" : "bg-las-100"
              }`}
              aria-hidden="true"
            >
              {prywatne.value ? "🔒" : "🌍"}
            </span>
            <span class="flex-1">
              <span class="block text-base font-black">
                {prywatne.value ? "Tylko dla mnie" : "Widoczne dla innych"}
              </span>
              <span
                class={`block text-sm leading-snug ${
                  prywatne.value ? "opacity-85" : "text-las-700"
                }`}
              >
                {prywatne.value
                  ? "zapisane w Twoim dzienniku, dokładny punkt"
                  : `okrąg ${
                    promien.value === null
                      ? "na poziomie gminy"
                      : opisPromienia(promien.value)
                  }, +12 pkt`}
              </span>
            </span>
            <span
              class={`h-7 w-12 shrink-0 rounded-full p-1 ${
                prywatne.value ? "bg-white/30" : "bg-las-200"
              }`}
              aria-hidden="true"
            >
              <span
                class={`block h-5 w-5 rounded-full bg-white transition-transform ${
                  prywatne.value ? "translate-x-5" : ""
                }`}
              />
            </span>
          </button>

          <dl class="mt-4 space-y-1.5 rounded-2xl bg-white p-4 text-sm ring-1 ring-las-200">
            <div class="flex justify-between gap-3">
              <dt class="text-las-700">gatunek</dt>
              <dd class="text-right font-bold">
                {zdjecie.value.nazwaPl}
                {zdjecie.value.chroniony && " 🛡️"}
              </dd>
            </div>
            <div class="flex justify-between gap-3">
              <dt class="text-las-700">Twoje typowanie</dt>
              <dd class="text-right font-bold">{typowanie.value || "—"}</dd>
            </div>
            <div class="flex justify-between gap-3">
              <dt class="text-las-700">dokładność dla innych</dt>
              <dd class="text-right font-bold">
                {prywatne.value
                  ? "nikt nie zobaczy"
                  : zdjecie.value.chroniony
                  ? "5 km (ochronne)"
                  : promien.value === null
                  ? "tylko gmina"
                  : opisPromienia(promien.value)}
              </dd>
            </div>
            <div class="flex justify-between gap-3">
              <dt class="text-las-700">gmina</dt>
              <dd class="text-right font-bold">{MOJA_GMINA.nazwa}</dd>
            </div>
          </dl>

          <div class="mt-3 flex gap-2">
            <button
              type="button"
              onClick={() => krok.value = 2}
              class="rounded-xl bg-las-100 px-4 py-3.5 text-sm font-bold text-las-700"
            >
              Wróć
            </button>
            <button
              type="button"
              onClick={() => zapisane.value = true}
              class="flex-1 rounded-xl bg-las-600 px-4 py-3.5 text-base font-black text-white"
            >
              Zapisz zgłoszenie
            </button>
          </div>
          <p class="mt-2 text-center text-xs text-las-700">
            Prototyp nic nie zapisuje — nie ma bazy danych.
          </p>
        </section>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------

function PodsumowanieZapisu(
  { zdjecie, promien, prywatne, onNowe }: {
    zdjecie: OpcjaZdjecia;
    promien: PromienRozmycia;
    prywatne: boolean;
    onNowe: () => void;
  },
) {
  const punkty = prywatne ? 0 : 12;
  const bonus = prywatne ? 0 : 8;

  return (
    <div>
      <div class="rounded-2xl bg-las-600 p-4 text-white">
        <p class="text-3xl font-black">Zapisane ✓</p>
        <p class="mt-1 text-sm opacity-95">
          {prywatne
            ? "Zgłoszenie wylądowało w Twoim dzienniku. Widzisz je tylko Ty."
            : "Zgłoszenie jest już na wspólnej mapie."}
        </p>
      </div>

      {/* --- karta punktów --- */}
      <div class="mt-3 rounded-2xl bg-white p-4 ring-1 ring-las-200">
        <p class="text-xs font-bold uppercase tracking-wide text-las-700">
          punkty
        </p>
        {prywatne
          ? (
            <p class="mt-1 text-sm leading-snug">
              Prywatne miejscówki nie dają punktów — nie zasilają wspólnej mapy.
              To uczciwy układ w obie strony.
            </p>
          )
          : (
            <>
              <p class="mt-0.5 text-4xl font-black tabular-nums text-las-600">
                +{punkty + bonus}
              </p>
              <ul class="mt-2 space-y-1 text-sm">
                <li class="flex justify-between">
                  <span class="text-las-700">zgłoszenie ze zdjęciem</span>
                  <span class="font-bold tabular-nums">+{punkty} pkt</span>
                </li>
                <li class="flex justify-between">
                  <span class="text-las-700">obszar bez danych</span>
                  <span class="font-bold tabular-nums">+{bonus} pkt</span>
                </li>
              </ul>
              <p class="mt-2 rounded-xl bg-las-100 p-2.5 text-xs leading-snug">
                Bonus za obszar bez danych jest wtedy, gdy w promieniu 3 km nie
                ma świeżego zgłoszenia tego gatunku. Tak nagradzamy zapełnianie
                białych plam, a nie dziesiąte zdjęcie tej samej kurki.
              </p>
              <p class="mt-2 text-sm font-bold">
                Dokładność aktywna do 12.11.2026 · jeszcze 2 zgłoszenia
                przedłużają o miesiąc
              </p>
            </>
          )}
      </div>

      {/* --- karta do udostępnienia --- */}
      {!prywatne && (
        <div class="mt-4">
          <p class="mb-2 text-sm font-black">Karta do udostępnienia</p>
          <ShareCard
            nazwaPl={zdjecie.nazwaPl}
            nazwaLac={zdjecie.nazwaLac}
            grupa={zdjecie.grupa}
            ikona={zdjecie.ikona}
            chroniony={zdjecie.chroniony}
            photoUrl={zdjecie.photoUrl}
            gminaNazwa={MOJA_GMINA.nazwa}
            kiedyEtykieta="dziś"
          />
          <p class="mt-1.5 text-xs leading-snug text-las-700">
            Karta nie zawiera dokładnej lokalizacji ani promienia — możesz ją
            wrzucić do grupy na Facebooku bez ujawniania miejscówki
            {promien !== null && !zdjecie.chroniony &&
              ` (Twoje ustawienie ${
                opisPromienia(promien)
              } dotyczy tylko mapy)`}.
          </p>
        </div>
      )}

      <div class="mt-4 flex flex-col gap-2">
        <a
          href="/mapa"
          role="button"
          class="flex items-center justify-center rounded-xl bg-las-900 px-4 py-3.5 text-base font-black text-white"
        >
          Zobacz na mapie
        </a>
        <a
          href="/moje"
          role="button"
          class="flex items-center justify-center rounded-xl bg-white px-4 py-3.5 text-base font-black text-las-700 ring-1 ring-las-200"
        >
          Mój dziennik
        </a>
        <button
          type="button"
          onClick={onNowe}
          class="rounded-xl px-4 py-3 text-sm font-bold text-las-700 underline"
        >
          Zgłoś kolejne
        </button>
      </div>
    </div>
  );
}
