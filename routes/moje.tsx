/**
 * `/moje` — mój dziennik.
 *
 * Ten ekran ma być użyteczny przy ZEROWEJ liczbie innych użytkowników. To jest
 * odpowiedź na „dlaczego ktokolwiek zgłasza do pustej mapy”: bo prywatny
 * dziennik miejscówek z dokładnym punktem ma wartość sam w sobie, niezależnie
 * od tego, czy ktoś jeszcze korzysta z serwisu. Wspólna mapa to efekt uboczny.
 */

import { page } from "fresh";
import { define } from "../utils.ts";
import { Sekcja, Uklad } from "../components/Uklad.tsx";
import MapaMiejscowek from "../islands/MapaMiejscowek.tsx";
import { zbudujWidokMoje, ZGLOSZEN_NA_MIESIAC } from "../lib/view.ts";
import { OPIS_POZIOMU } from "../lib/precision.ts";
import { dataKrotko } from "../lib/time.ts";
import { opisPromienia } from "../lib/geo.ts";
import { OdznakaChroniony, OdznakaGrupy } from "../components/Odznaki.tsx";

export const handler = define.handlers({
  GET(ctx) {
    return page({ moje: zbudujWidokMoje(), poziom: ctx.state.poziom });
  },
});

export default define.page<typeof handler>(function Moje({ data }) {
  const m = data.moje;

  return (
    <Uklad poziom={data.poziom} przeladujPoZmianie aktywny="moje">
      <header class="mb-4">
        <h1 class="text-2xl font-black leading-tight">Mój dziennik</h1>
        <p class="mt-1 text-sm leading-snug text-las-700">
          {m.handle} · konto {OPIS_POZIOMU[m.poziom].nazwa}
        </p>
      </header>

      {/* --- punkty i data wygaśnięcia: musi być jednoznaczne --- */}
      <div class="mb-6 rounded-2xl bg-las-900 p-4 text-white">
        <div class="flex items-end gap-3">
          <div>
            <p class="text-xs font-bold uppercase tracking-wide opacity-75">
              punkty
            </p>
            <p class="text-4xl font-black tabular-nums leading-none">
              {m.punkty}
            </p>
          </div>
          <p class="ml-auto text-right text-sm font-bold leading-snug">
            Dokładność aktywna do
            <br />
            <span class="text-lg">{dataKrotko(m.punktyWygasajaDnia)}</span>
          </p>
        </div>

        <div class="mt-3 h-2 overflow-hidden rounded-full bg-white/25">
          <div
            class="h-full rounded-full bg-white"
            style={{
              width: `${Math.min(100, (m.dniDoWygasniecia / 120) * 100)}%`,
            }}
          />
        </div>
        <p class="mt-2 text-sm leading-snug">
          Zostało <strong>{m.dniDoWygasniecia} dni</strong>. Jeszcze{" "}
          <strong>{m.zgloszenDoPrzedluzenia} zgłoszenia</strong>{" "}
          przedłużają o miesiąc.
        </p>
        <p class="mt-1.5 text-xs leading-snug opacity-80">
          Punkty nie kupują danych na zawsze — utrzymują dostęp do dokładności.
          Serwis żyje ze świeżych zgłoszeń, więc nagradza tych, którzy zgłaszają
          regularnie, a nie raz.
        </p>
        <a
          href="/zglos"
          role="button"
          class="mt-3 flex items-center justify-center rounded-xl bg-white px-4 py-3 text-sm font-black text-las-900"
        >
          Zgłoś i przedłuż
        </a>
      </div>

      {/* --- statystyki --- */}
      <div class="mb-6 grid grid-cols-2 gap-2">
        {m.statystyki.map((s) => (
          <div
            key={s.etykieta}
            class="rounded-2xl bg-white p-3 ring-1 ring-las-200"
          >
            <p class="text-2xl font-black tabular-nums leading-none text-las-600">
              {s.wartosc}
            </p>
            <p class="mt-1 text-xs font-semibold leading-snug text-las-700">
              {s.etykieta}
            </p>
          </div>
        ))}
      </div>

      {/* --- prywatne miejscówki --- */}
      <Sekcja
        tytul="Prywatne miejscówki"
        podtytul="dokładne punkty, widzisz je tylko Ty — nie trafiają na wspólną mapę"
      >
        <MapaMiejscowek punkty={m.miejscowki} />

        <ul class="mt-2.5 space-y-2">
          {m.miejscowki.map((p) => (
            <li
              key={p.id}
              class="flex items-start gap-3 rounded-2xl bg-white p-3 ring-1 ring-las-200"
            >
              <span class="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-las-100 text-xl">
                <span aria-hidden="true">{p.ikona}</span>
              </span>
              <div class="min-w-0 flex-1">
                <p class="text-sm font-black leading-tight">{p.nazwaPl}</p>
                <p class="text-xs text-las-700">
                  {p.gminaNazwa} · {p.dataEtykieta}
                </p>
                <p class="mt-1 text-xs font-bold text-las-600">
                  {p.lok.tryb === "punkt"
                    ? "📍 dokładny punkt"
                    : `◯ ${opisPromienia(p.lok.promienM)} — ${
                      p.lok.powod === "chroniony"
                        ? "rozmycie ochronne"
                        : "rozmyte"
                    }`}
                </p>
                {p.chroniony && (
                  <span class="mt-1 inline-block">
                    <OdznakaChroniony />
                  </span>
                )}
              </div>
            </li>
          ))}
        </ul>

        {m.miejscowki.some((p) => p.lok.powod === "chroniony") && (
          <p class="mt-2 rounded-xl bg-amber-50 p-3 text-xs leading-snug text-amber-900 ring-1 ring-amber-300">
            🛡️ Jedna z Twoich miejscówek dotyczy gatunku chronionego, więc jest
            rozmyta także dla Ciebie. Reguła ochronna działa przed regułą
            prywatności — także wtedy, gdy to Ty jesteś autorem.
          </p>
        )}
      </Sekcja>

      {/* --- historia --- */}
      <Sekcja
        tytul="Historia zgłoszeń"
        podtytul={`${m.historia.length} zgłoszeń w tym prototypie`}
      >
        <ul class="space-y-2">
          {m.historia.map((p) => (
            <li
              key={p.id}
              class="flex items-center gap-3 rounded-2xl bg-white p-3 ring-1 ring-las-200"
            >
              {p.photoUrl
                ? (
                  <img
                    src={p.photoUrl}
                    alt=""
                    width="56"
                    height="56"
                    class="h-14 w-14 shrink-0 rounded-xl object-cover"
                    loading="lazy"
                  />
                )
                : (
                  <span class="grid h-14 w-14 shrink-0 place-items-center rounded-xl bg-las-100 text-xl">
                    <span aria-hidden="true">{p.ikona}</span>
                  </span>
                )}
              <div class="min-w-0 flex-1">
                <p class="truncate text-sm font-black leading-tight">
                  {p.nazwaPl}
                </p>
                <p class="text-xs text-las-700">
                  {p.gminaNazwa} · {p.dataEtykieta}
                </p>
                <div class="mt-1 flex flex-wrap items-center gap-1">
                  <OdznakaGrupy grupa={p.grupa} />
                  {p.lok.tryb === "punkt" && (
                    <span class="rounded-full bg-las-900 px-2 py-0.5 text-[11px] font-bold text-white">
                      prywatna
                    </span>
                  )}
                </div>
              </div>
            </li>
          ))}
        </ul>
      </Sekcja>

      <div class="rounded-2xl bg-white p-4 text-sm leading-relaxed ring-1 ring-las-200">
        <p class="font-black">Dlaczego ten ekran istnieje</p>
        <p class="mt-1 text-las-700">
          Dziennik działa nawet wtedy, gdy nikt inny nie korzysta z serwisu.
          Prywatne miejscówki z dokładnym punktem, historia sezonów, własne
          zdjęcia — to ma wartość samo w sobie. Wspólna mapa jest tego skutkiem
          ubocznym, a nie warunkiem wstępnym.
        </p>
        <p class="mt-2 text-xs text-las-700">
          Prototyp: zgłoszenia pochodzą z mocków i nie da się ich edytować.
          Aktywnych zgłoszeń w bazie demo: {m.zgloszeniaLacznie},{"  "}
          minimum na przedłużenie: {ZGLOSZEN_NA_MIESIAC}/mies.
        </p>
      </div>
    </Uklad>
  );
});
