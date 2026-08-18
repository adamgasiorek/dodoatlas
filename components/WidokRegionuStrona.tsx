/**
 * Wspólny widok stron regionalnych (powiat i gmina).
 *
 * To jest test kanału dystrybucji: strona ma wyglądać jak wynik, który Google
 * pokaże na „gdzie na grzyby powiat wadowicki”. Przewagą nad artykułem-evergreenem
 * jest ŚWIEŻOŚĆ, więc data aktualizacji jest wyeksponowana, a nie schowana w stopce.
 *
 * Strona jest zawsze w widoku gościa — to publiczny kanał, nie miejsce na
 * sprzedawanie dokładności przez URL.
 */

import type { WidokRegionu } from "../lib/view.ts";
import { odmienZgloszenia } from "../lib/view.ts";
import { OPIS_GRUPY } from "../lib/kolory.ts";
import { dataDlugo, FIXED_NOW } from "../lib/time.ts";
import { OdznakaChroniony, PasekPrawdopodobienstwa } from "./Odznaki.tsx";
import { Sekcja } from "./Uklad.tsx";

export function WidokRegionuStrona({ widok }: { widok: WidokRegionu }) {
  const potwierdzone = widok.wiersze.filter((w) => w.status === "potwierdzone");
  const prognozy = widok.wiersze.filter((w) => w.status === "prognoza");

  return (
    <>
      <nav aria-label="Ścieżka" class="mb-2 text-xs font-semibold text-las-700">
        <a href="/" class="underline">DodoAtlas</a>
        {" › "}
        {widok.typ === "gmina"
          ? (
            <>
              <a href="/region/powiat-wadowicki" class="underline">
                powiat wadowicki
              </a>
              {` › ${widok.nazwa}`}
            </>
          )
          : "powiat wadowicki"}
      </nav>

      <header class="mb-4">
        <h1 class="text-2xl font-black leading-tight">
          Co teraz w przyrodzie — {widok.nazwa}
        </h1>
        {/* Świeżość na wierzchu: to nasza jedyna przewaga nad artykułem z 2019 r. */}
        <div class="mt-2 flex flex-wrap items-center gap-2">
          <span class="inline-flex items-center gap-1.5 rounded-full bg-las-600 px-3 py-1 text-xs font-black text-white">
            <span class="h-2 w-2 rounded-full bg-white" aria-hidden="true" />
            aktualizacja: {widok.aktualizacjaEtykieta}
          </span>
          <span class="text-xs font-semibold text-las-700">
            stan na {dataDlugo(FIXED_NOW)}
          </span>
        </div>
        <p class="mt-2 text-sm font-bold text-las-900">
          {widok.liczbaZgloszen} {odmienZgloszenia(widok.liczbaZgloszen)}{" "}
          z ostatnich 30 dni
          {widok.typ === "powiat" && ` w ${widok.gminyLinki.length} gminach`}
        </p>
        {
          /* Przełącznik trybu demo świadomie NIE działa na tym ekranie — trzeba
            to powiedzieć wprost, inaczej wygląda jak zepsuty. */
        }
        <p class="mt-2 rounded-xl bg-white p-2.5 text-xs leading-snug text-las-700 ring-1 ring-las-200">
          <strong class="text-las-900">To strona publiczna.</strong>{" "}
          Zawsze pokazuje widok gościa — agregaty gminne — niezależnie od
          poziomu ustawionego w pasku trybu demo. Dokładności nie otwiera adres
          URL.
        </p>
      </header>

      {/* --- agregaty gminne --- */}
      <Sekcja
        tytul={widok.typ === "powiat"
          ? "Gminy — gdzie coś się dzieje"
          : "Podsumowanie gminy"}
        podtytul="widok publiczny pokazuje wyłącznie poziom gminy"
      >
        <div class="space-y-2">
          {widok.agregaty.length === 0 && (
            <p class="rounded-xl bg-white p-3 text-sm text-las-700 ring-1 ring-las-200">
              Brak zgłoszeń z ostatnich 30 dni.
            </p>
          )}
          {widok.agregaty.map((a) => (
            <div
              key={a.slug}
              class="rounded-2xl bg-white p-3 ring-1 ring-las-200"
            >
              <div class="flex items-baseline gap-2">
                <h3 class="flex-1 text-base font-black">gmina {a.nazwa}</h3>
                <span class="text-xl font-black tabular-nums text-las-600">
                  {a.liczba}
                </span>
              </div>
              <p class="text-sm text-las-700">
                najnowsze zgłoszenie:{" "}
                <strong class="text-las-900">
                  {a.najnowszeDniTemu === 0
                    ? "dziś"
                    : a.najnowszeDniTemu === 1
                    ? "wczoraj"
                    : `${a.najnowszeDniTemu} dni temu`}
                </strong>
              </p>
              <ul class="mt-1.5 flex flex-wrap gap-1.5">
                {a.topGatunki.map((t) => (
                  <li
                    key={t.speciesId}
                    class="rounded-full bg-las-100 px-2 py-0.5 text-xs font-semibold"
                  >
                    <span aria-hidden="true">{t.ikona}</span> {t.nazwaPl}{" "}
                    {t.liczba}×
                  </li>
                ))}
              </ul>
              {widok.typ === "powiat" && (
                <a
                  href={`/region/${a.slug}`}
                  class="mt-2 inline-block text-sm font-bold text-las-600 underline"
                >
                  Zobacz gminę {a.nazwa}
                </a>
              )}
            </div>
          ))}
        </div>
      </Sekcja>

      {/* --- tabela „co teraz” --- */}
      <Sekcja
        tytul="Co teraz"
        podtytul="potwierdzone zdjęciem, a niżej — co powinno być, ale nikt nie zgłosił"
      >
        <div class="overflow-x-auto rounded-2xl bg-white ring-1 ring-las-200">
          <table class="w-full text-sm">
            <thead>
              <tr class="border-b border-las-200 text-left text-xs uppercase tracking-wide text-las-700">
                <th scope="col" class="px-3 py-2">gatunek</th>
                <th scope="col" class="px-3 py-2">status</th>
                <th scope="col" class="px-3 py-2 text-right">zgłoszeń</th>
                <th scope="col" class="px-3 py-2">ostatnio</th>
              </tr>
            </thead>
            <tbody>
              {potwierdzone.map((w) => (
                <tr
                  key={w.speciesId}
                  class="border-b border-las-100 last:border-0"
                >
                  <th scope="row" class="px-3 py-2 text-left font-bold">
                    <span aria-hidden="true">{w.ikona}</span> {w.nazwaPl}
                    <span class="block text-xs font-normal italic text-las-700">
                      {w.nazwaLac}
                    </span>
                    {w.chroniony && (
                      <span class="mt-1 inline-block">
                        <OdznakaChroniony />
                      </span>
                    )}
                  </th>
                  <td class="px-3 py-2">
                    <span class="inline-flex items-center gap-1 rounded-full bg-las-600 px-2 py-0.5 text-xs font-bold text-white">
                      ✓ potwierdzone
                    </span>
                  </td>
                  <td class="px-3 py-2 text-right font-bold tabular-nums">
                    {w.liczba}
                  </td>
                  <td class="px-3 py-2 whitespace-nowrap font-semibold">
                    {w.najnowszaEtykieta}
                  </td>
                </tr>
              ))}
              {prognozy.map((w) => (
                <tr
                  key={w.speciesId}
                  class="prognoza-tlo border-b border-las-100 last:border-0"
                >
                  <th
                    scope="row"
                    class="px-3 py-2 text-left font-bold text-las-900/75"
                  >
                    <span aria-hidden="true" class="grayscale">{w.ikona}</span>
                    {" "}
                    {w.nazwaPl}
                    <span class="block text-xs font-normal italic text-las-700">
                      {w.nazwaLac}
                    </span>
                  </th>
                  <td class="px-3 py-2">
                    <span class="inline-flex items-center gap-1 rounded-full border-2 border-dashed border-las-500 px-2 py-0.5 text-xs font-bold text-las-700">
                      ◌ powinno być
                    </span>
                    <span class="mt-1 block w-24">
                      <PasekPrawdopodobienstwa wartosc={w.prawdopodobnosc} />
                    </span>
                  </td>
                  <td class="px-3 py-2 text-right font-bold tabular-nums text-las-700">
                    —
                  </td>
                  <td class="px-3 py-2 whitespace-nowrap text-las-700">
                    brak zgłoszeń
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p class="mt-2 text-xs leading-snug text-las-700">
          Wiersze z przerywaną ramką to prognoza z danych fenologicznych, nie
          obserwacja. Pierwsze zgłoszenie takiego gatunku w tym rejonie dostaje
          bonus punktowy.
        </p>
      </Sekcja>

      {/* --- tekst regionalny --- */}
      <Sekcja tytul={`O regionie — ${widok.nazwa}`}>
        <div class="space-y-3 rounded-2xl bg-white p-4 text-sm leading-relaxed ring-1 ring-las-200">
          {widok.tekst.map((p, i) => <p key={i}>{p}</p>)}
        </div>
      </Sekcja>

      {/* --- linki do gmin (SEO wewnętrzne) --- */}
      {widok.gminyLinki.length > 0 && (
        <Sekcja tytul="Gminy powiatu wadowickiego">
          <ul class="flex flex-wrap gap-2">
            {widok.gminyLinki.map((g) => (
              <li key={g.slug}>
                <a
                  href={`/region/${g.slug}`}
                  class="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-2 text-sm font-semibold ring-1 ring-las-200"
                >
                  {g.nazwa}
                  <span class="rounded-full bg-las-100 px-1.5 text-xs font-bold tabular-nums">
                    {g.liczba}
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </Sekcja>
      )}

      {/* --- grupy gatunków, żeby było widać, że to nie serwis o grzybach --- */}
      <Sekcja tytul="Co obejmuje DodoAtlas">
        <ul class="flex flex-wrap gap-2">
          {Object.entries(OPIS_GRUPY).map(([klucz, g]) => (
            <li
              key={klucz}
              class="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-bold text-white"
              style={{ backgroundColor: g.kolor }}
            >
              <span aria-hidden="true">{g.ikona}</span>
              {g.nazwa}
            </li>
          ))}
        </ul>
      </Sekcja>

      {/* --- zaproszenie --- */}
      <div class="rounded-2xl bg-las-900 p-4 text-white">
        <p class="text-base font-black">Chcesz zobaczyć dokładniej?</p>
        <p class="mt-1 text-sm leading-snug opacity-90">
          Ta strona pokazuje gminy. Okręgi z promieniem wybranym przez
          zgłaszających widzą wspierający. Dokładność otwierają dwie drogi:
          własne zgłoszenia albo wsparcie serwisu.
        </p>
        <div class="mt-3 flex flex-col gap-2 sm:flex-row">
          <a
            href="/zglos"
            role="button"
            class="flex flex-1 items-center justify-center rounded-xl bg-white px-4 py-3 text-sm font-black text-las-900"
          >
            Zgłoś znalezisko
          </a>
          <a
            href="/mapa"
            role="button"
            class="flex flex-1 items-center justify-center rounded-xl bg-las-600 px-4 py-3 text-sm font-black text-white"
          >
            Otwórz mapę
          </a>
        </div>
        <p class="mt-2 text-xs leading-snug opacity-80">
          Lokalizacje gatunków chronionych pozostają zaciemnione na każdym
          poziomie konta — tego nie da się kupić.
        </p>
      </div>
    </>
  );
}
