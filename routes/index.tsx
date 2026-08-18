/**
 * `/` — strona główna.
 *
 * JEDNO PYTANIE, JEDNA ODPOWIEDŹ: „co teraz widać w przyrodzie koło mnie”.
 * Dlatego strona ma dokładnie dwie sekcje treści (ostatnio zgłoszone
 * + zaproszenie do zgłoszenia) i dwa filtry, które tę odpowiedź zawężają:
 * miejscowość i kategoria. Karty tygodnia (teraz / zniknie za 2 tyg. /
 * dopiero się zaczyna) żyją na `/mapa` i na stronach regionów — na stronie
 * głównej były trzecią, czwartą i piątą listą do przewinięcia.
 *
 * Oba filtry są w adresie URL (`?gmina=`, `?co=`), więc:
 *  - działają bez JavaScriptu (to zwykłe linki),
 *  - da się je zabookmarkować i wysłać komuś,
 *  - serwer renderuje gotowy stan, bez migotania po hydracji.
 */

import { page } from "fresh";
import { define } from "../utils.ts";
import { Uklad } from "../components/Uklad.tsx";
import { Ikona } from "../components/Ikony.tsx";
import { GMINY, UZYTKOWNIK } from "../lib/dataset.ts";
import { ostatnieZgloszenia, wykrytaGmina } from "../lib/view.ts";
import { kategoriaStrony, KATEGORIE_STRONY } from "../lib/kolory.ts";
import { fotoPortret, fotoPortretSrcSet } from "../lib/foto.ts";
import { dataDlugo, FIXED_NOW } from "../lib/time.ts";

/** Wartość `?gmina=` znaczy „cały powiat”, gdy nie pasuje do żadnej gminy. */
const CALY_POWIAT = "powiat";

/** Ile kafli w pasie „Ostatnio zgłoszone”. Dwa rzędy po cztery na desktopie. */
const ILE_KAFLI = 8;

export const handler = define.handlers({
  GET(ctx) {
    const widz = { poziom: ctx.state.poziom, handle: UZYTKOWNIK.handle };

    // Miejscowość: z adresu, jeśli podana, inaczej „wykryta z lokalizacji”.
    const zAdresu = ctx.url.searchParams.get("gmina");
    const znana = GMINY.find((g) => g.slug === zAdresu);
    const calyPowiat = zAdresu === CALY_POWIAT;
    const miejsce = calyPowiat
      ? { slug: CALY_POWIAT, nazwa: "cały powiat wadowicki", wykryta: false }
      : znana
      ? { slug: znana.slug, nazwa: znana.nazwa, wykryta: false }
      : { ...wykrytaGmina(), wykryta: true };

    const kategoria = kategoriaStrony(ctx.url.searchParams.get("co"));

    return page({
      poziom: ctx.state.poziom,
      miejsce,
      kategoria: kategoria.id,
      ostatnie: ostatnieZgloszenia(
        widz,
        ILE_KAFLI,
        calyPowiat ? null : miejsce.slug,
        kategoria.grupy,
      ),
      gminy: GMINY.map((g) => ({ slug: g.slug, nazwa: g.nazwa })),
    });
  },
});

export default define.page<typeof handler>(function Teraz({ data }) {
  /** Link zachowujący drugi filtr — inaczej zmiana kategorii gubi miejscowość. */
  const link = (co: string) =>
    `/?gmina=${encodeURIComponent(data.miejsce.slug)}&co=${
      encodeURIComponent(co)
    }`;

  return (
    <Uklad
      poziom={data.poziom}
      przeladujPoZmianie
      aktywny="teraz"
      pelnaSzerokosc
    >
      {
        /* ---------------------------------------------------------------
          1. Hero. Nagłówek mówi, co użytkownik tu dostanie; pigułka pod nim
          mówi gdzie. Bez zdjęcia w tle — zdjęcia są treścią niżej i nie ma
          sensu konkurować z nimi dekoracją.
          --------------------------------------------------------------- */
      }
      <section class="mx-auto max-w-[1400px] px-4 pt-10 md:px-8 md:pt-16">
        <div class="mx-auto max-w-3xl text-center">
          <h1
            class="tytul wejscie-hero text-[2.6rem] sm:text-[3.4rem] md:text-[4.5rem] lg:text-[5rem]"
            style={{ "--opoznienie": "0ms" }}
          >
            Zobacz, co teraz<br />
            <em class="text-akcent">rośnie obok Ciebie</em>
          </h1>

          {
            /*
            Miejscowość pod nagłówkiem. Kropkowane podkreślenie to jedyny
            sygnał, że wartość jest zmienialna — bez niego wygląda jak zwykły
            tekst i nikt jej nie klika. `<details>` zamiast islandu: rozwijanie
            listy nie potrzebuje JavaScriptu, a wybór jest zwykłym linkiem.
          */
          }
          <details
            class="wejscie-hero group relative mt-5 inline-block text-left"
            style={{ "--opoznienie": "60ms" }}
          >
            <summary class="flex cursor-pointer list-none items-center justify-center gap-2 text-[0.95rem] text-atrament-cichy [&::-webkit-details-marker]:hidden">
              <span class="text-akcent">
                <Ikona nazwa="pinezka" rozmiar={16} />
              </span>
              <span class="border-b border-dashed border-atrament-slaby pb-0.5 font-semibold text-atrament group-open:border-akcent group-open:text-akcent">
                {data.miejsce.nazwa}
              </span>
              <span class="text-[0.78rem] text-atrament-slaby">
                {data.miejsce.wykryta ? "wykryto z lokalizacji" : "zmień"}
              </span>
            </summary>

            <div class="absolute left-1/2 top-full z-20 mt-3 w-64 -translate-x-1/2 rounded-panel border border-linia bg-papier-2 p-3 text-left shadow-[0_24px_60px_-24px_rgb(26_28_20/0.4)]">
              <p class="nadtytul px-1">Wybierz okolicę</p>
              <ul class="mt-2 max-h-64 space-y-0.5 overflow-y-auto">
                <li>
                  <a
                    href={`/?gmina=${CALY_POWIAT}&co=${data.kategoria}`}
                    class={`block rounded-karta px-3 py-2 text-sm transition-colors hover:bg-papier-3 ${
                      data.miejsce.slug === CALY_POWIAT
                        ? "bg-akcent text-akcent-na hover:bg-akcent"
                        : "text-atrament"
                    }`}
                  >
                    cały powiat wadowicki
                  </a>
                </li>
                {data.gminy.map((g) => (
                  <li key={g.slug}>
                    <a
                      href={`/?gmina=${g.slug}&co=${data.kategoria}`}
                      class={`block rounded-karta px-3 py-2 text-sm transition-colors hover:bg-papier-3 ${
                        data.miejsce.slug === g.slug
                          ? "bg-akcent text-akcent-na hover:bg-akcent"
                          : "text-atrament"
                      }`}
                    >
                      {g.nazwa}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          </details>

          <div
            class="wejscie-hero mt-9 flex flex-wrap items-center justify-center gap-3 md:mt-10"
            style={{ "--opoznienie": "140ms" }}
          >
            <a
              href="/mapa"
              role="button"
              class="flex items-center gap-2 rounded-full bg-akcent px-6 text-[0.9rem] font-semibold text-akcent-na transition-colors hover:bg-akcent-jasny"
            >
              <Ikona nazwa="mapa" rozmiar={17} />
              Otwórz mapę
            </a>
            <a
              href="/zglos"
              role="button"
              class="flex items-center gap-2 rounded-full border border-linia bg-papier-2 px-6 text-[0.9rem] font-semibold text-atrament transition-colors hover:border-akcent hover:text-akcent"
            >
              Zgłoś znalezisko
              <Ikona nazwa="strzalka" rozmiar={16} />
            </a>
          </div>
        </div>
      </section>

      {
        /* ---------------------------------------------------------------
          2. Kategorie. Pasek przewijany poziomo, aktywna pozycja podkreślona
          grubą kreską — ten sam wzorzec co u Airbnb, bo ludzie go już znają.
          Piktogram + słowo, nie sam piktogram: „🐦” bez podpisu znaczyłoby
          dla użytkownika „ptaki”, a kategoria obejmuje też owady i płazy.
          --------------------------------------------------------------- */
      }
      <nav
        class="mt-14 border-b border-linia md:mt-20"
        aria-label="Kategorie przyrody"
      >
        <ul class="mx-auto flex max-w-[1400px] gap-2 overflow-x-auto px-4 md:justify-center md:gap-4 md:px-8">
          {KATEGORIE_STRONY.map((k) => {
            const czynna = k.id === data.kategoria;
            return (
              <li key={k.id} class="shrink-0">
                <a
                  href={link(k.id)}
                  aria-current={czynna ? "page" : undefined}
                  class={`flex items-center gap-2.5 border-b-2 px-3 pb-3.5 pt-1.5 transition-colors ${
                    czynna
                      ? "border-atrament text-atrament"
                      : "border-transparent text-atrament-slaby hover:text-atrament"
                  }`}
                >
                  <span
                    class={`text-[1.85rem] leading-none transition-[filter] ${
                      czynna ? "" : "grayscale-[0.5] opacity-80"
                    }`}
                    aria-hidden="true"
                  >
                    {k.ikona}
                  </span>
                  <span
                    class={`text-[0.95rem] ${
                      czynna ? "font-semibold" : "font-medium"
                    }`}
                  >
                    {k.etykieta}
                  </span>
                </a>
              </li>
            );
          })}
        </ul>
      </nav>

      {
        /* ---------------------------------------------------------------
          3. Ostatnio zgłoszone. To jest treść tej strony, nie ozdoba:
          najświeższe zgłoszenia z wybranej okolicy i kategorii, jeden gatunek
          raz. Miejsce w podpisie pochodzi z reguł dokładności
          (`lok.etykieta`), nie z surowej gminy — gość zobaczy „gmina X”.
          --------------------------------------------------------------- */
      }
      <section class="mx-auto mt-10 max-w-[1400px] px-4 md:mt-14 md:px-8">
        <div class="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 class="tytul text-[2rem] md:text-[2.6rem]">
              Ostatnio zgłoszone
            </h2>
            <p class="mt-1.5 text-sm text-atrament-cichy">
              dane na {dataDlugo(FIXED_NOW)}
            </p>
          </div>
          <a
            href="/mapa"
            class="flex items-center gap-1.5 text-sm font-semibold text-atrament-cichy transition-colors hover:text-akcent"
          >
            Wszystko na mapie
            <Ikona nazwa="strzalka" rozmiar={15} />
          </a>
        </div>

        {data.ostatnie.length === 0
          ? (
            <div class="mt-8 rounded-panel border border-dashed border-linia bg-papier-2 p-8 text-center md:p-12">
              <p class="tytul text-[1.4rem]">
                Tu jeszcze nikt nic nie zgłosił
              </p>
              <p class="mx-auto mt-2 max-w-[44ch] leading-relaxed text-atrament-cichy">
                W tej okolicy i kategorii nie ma na razie żadnego zgłoszenia.
                Pierwsze może być Twoje.
              </p>
              <div class="mt-6 flex flex-wrap items-center justify-center gap-3">
                <a
                  href="/zglos"
                  role="button"
                  class="flex items-center gap-2 rounded-full bg-akcent px-6 text-[0.9rem] font-semibold text-akcent-na transition-colors hover:bg-akcent-jasny"
                >
                  <Ikona nazwa="plus" rozmiar={17} />
                  Zgłoś znalezisko
                </a>
                <a
                  href={`/?gmina=${CALY_POWIAT}&co=wszystko`}
                  class="text-sm font-semibold text-atrament-cichy transition-colors hover:text-akcent"
                >
                  Pokaż cały powiat
                </a>
              </div>
            </div>
          )
          : (
            <ul class="mt-7 grid grid-cols-2 gap-4 md:mt-9 md:grid-cols-4 md:gap-6">
              {data.ostatnie.map((o, i) => (
                <li
                  key={o.id}
                  class="wejscie-hero"
                  style={{ "--opoznienie": `${240 + i * 70}ms` }}
                >
                  <article>
                    <div class="kadr aspect-[3/4] rounded-media bg-papier-3">
                      {o.maZdjecie
                        ? (
                          <img
                            src={fotoPortret(o.speciesId)}
                            srcset={fotoPortretSrcSet(o.speciesId)}
                            sizes="(min-width: 768px) 24vw, 46vw"
                            alt={`${o.nazwaPl}, zdjęcie gatunku`}
                            width="900"
                            height="1200"
                            class="h-full w-full rounded-media object-cover"
                            loading={i < 4 ? "eager" : "lazy"}
                            decoding="async"
                          />
                        )
                        : (
                          <div class="prognoza-tlo grid h-full w-full place-items-center rounded-media">
                            <span
                              class="text-4xl opacity-45 grayscale"
                              aria-hidden="true"
                            >
                              {o.ikona}
                            </span>
                          </div>
                        )}
                    </div>
                    <h3 class="tytul mt-3 text-[1.1rem]">{o.nazwaPl}</h3>
                    <p class="mt-0.5 text-[0.8rem] italic text-atrament-slaby">
                      {o.nazwaLac}
                    </p>
                    <p class="mt-1.5 text-[0.82rem] leading-snug text-atrament-cichy">
                      {o.gdzie}
                    </p>
                    <p class="mt-0.5 text-[0.82rem] font-semibold text-akcent">
                      {o.kiedy}
                    </p>
                  </article>
                </li>
              ))}
            </ul>
          )}
      </section>

      {
        /* ---------------------------------------------------------------
          4. Domknięcie. Jedna akcja, jedna etykieta — ta sama co w pasku
          nawigacji i w hero.
          --------------------------------------------------------------- */
      }
      <section class="mx-auto mt-20 max-w-[1400px] px-4 md:mt-28 md:px-8">
        <div class="flex flex-col items-start gap-8 rounded-panel border border-linia bg-papier-2 p-8 md:flex-row md:items-center md:justify-between md:p-14">
          <div>
            <h2 class="tytul text-[2rem] md:text-[2.75rem]">
              Widziałeś coś, czego tu nie ma?
            </h2>
            <p class="mt-3 max-w-[48ch] leading-relaxed text-atrament-cichy">
              Zgłoszenie zajmuje minutę i sam decydujesz, z jaką dokładnością
              pokażemy je innym. Gatunki chronione serwis rozmywa sam.
            </p>
          </div>
          <a
            href="/zglos"
            role="button"
            class="flex shrink-0 items-center gap-2 rounded-full bg-akcent px-7 text-[0.95rem] font-semibold text-akcent-na transition-colors hover:bg-akcent-jasny"
          >
            <Ikona nazwa="plus" rozmiar={18} />
            Zgłoś znalezisko
          </a>
        </div>
      </section>
    </Uklad>
  );
});
