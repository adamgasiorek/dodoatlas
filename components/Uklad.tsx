/**
 * Szkielet aplikacji: nagłówek, nawigacja, stopka, kontener treści.
 *
 * DWA UKŁADY NAWIGACJI, JEDNA LISTA POZYCJI:
 *  - < 768 px: nawigacja na dole ekranu, bo tam jest kciuk (i tam była zawsze),
 *  - ≥ 768 px: jeden pasek na górze, bo pasek na dole na desktopie to znak,
 *    że ktoś rozciągnął widok mobilny i nazwał to responsywnością.
 *
 * „Zgłoś" na desktopie wychodzi z listy linków i staje się przyciskiem akcji
 * po prawej. Etykieta jest ta sama co w treści („Zgłoś znalezisko"), bo dwie
 * nazwy na jedną intencję to dwa razy więcej myślenia dla użytkownika.
 */

import type { ComponentChildren } from "preact";
import type { Poziom } from "../types.ts";
import { Ikona, type NazwaIkony } from "./Ikony.tsx";
import { autorzyZdjec } from "../lib/dataset.ts";
import PasekDemo from "../islands/PasekDemo.tsx";

interface UkladProps {
  poziom: Poziom;
  /** `true` = zmiana poziomu przeładowuje stronę (ekrany renderowane serwerowo). */
  przeladujPoZmianie: boolean;
  aktywny: "teraz" | "mapa" | "zglos" | "moje" | "region";
  children: ComponentChildren;
  /** Mapa zarządza wysokością sama: bez paddingu i bez stopki. */
  bezPaddingu?: boolean;
  /** Treść na pełną szerokość okna (strona główna robi własne sekcje). */
  pelnaSzerokosc?: boolean;
}

const NAWIGACJA: Array<{
  klucz: UkladProps["aktywny"];
  href: string;
  ikona: NazwaIkony;
  etykieta: string;
}> = [
  { klucz: "teraz", href: "/", ikona: "kalendarz", etykieta: "Teraz" },
  { klucz: "mapa", href: "/mapa", ikona: "mapa", etykieta: "Mapa" },
  { klucz: "zglos", href: "/zglos", ikona: "plus", etykieta: "Zgłoś" },
  { klucz: "moje", href: "/moje", ikona: "plecak", etykieta: "Moje" },
  {
    klucz: "region",
    href: "/region/powiat-wadowicki",
    ikona: "pinezka",
    etykieta: "Region",
  },
];

export function Znak({ class: klasa = "" }: { class?: string }) {
  return (
    <a
      href="/"
      class={`flex items-center gap-2.5 ${klasa}`}
      aria-label="DodoAtlas - strona główna"
    >
      <img src="/dodo.svg" width="30" height="30" alt="" class="shrink-0" />
      <span class="tytul text-[1.3rem] leading-none md:text-[1.45rem]">
        Dodo<em class="text-akcent">Atlas</em>
      </span>
    </a>
  );
}

export function Naglowek({ aktywny }: { aktywny: UkladProps["aktywny"] }) {
  const linki = NAWIGACJA.filter((n) => n.klucz !== "zglos");

  return (
    <header class="sticky top-0 z-30 border-b border-linia bg-papier/90 backdrop-blur-md">
      <div class="mx-auto flex h-16 max-w-[1400px] items-center gap-8 px-4 md:h-[4.5rem] md:px-8">
        <Znak />

        {/* Desktop: jedna linia, zawsze. Mobile: nawigacja jest na dole. */}
        <nav class="ml-auto hidden md:block" aria-label="Nawigacja główna">
          <ul class="flex items-center gap-7">
            {linki.map((n) => {
              const czynny = n.klucz === aktywny;
              return (
                <li key={n.klucz}>
                  <a
                    href={n.href}
                    aria-current={czynny ? "page" : undefined}
                    class={`relative text-[0.72rem] font-semibold uppercase tracking-[0.14em] transition-colors after:absolute after:-bottom-1.5 after:left-0 after:h-px after:bg-akcent after:transition-all ${
                      czynny
                        ? "text-akcent after:w-full"
                        : "text-atrament-cichy after:w-0 hover:text-atrament hover:after:w-full"
                    }`}
                  >
                    {n.etykieta}
                  </a>
                </li>
              );
            })}
          </ul>
        </nav>

        <a
          href="/zglos"
          role="button"
          class="ml-auto flex items-center gap-2 rounded-full bg-akcent px-4 text-[0.78rem] font-semibold text-akcent-na transition-colors hover:bg-akcent-jasny md:ml-0 md:px-5 md:text-[0.82rem]"
        >
          <Ikona nazwa="plus" rozmiar={16} />
          <span class="hidden sm:inline">Zgłoś znalezisko</span>
          <span class="sm:hidden">Zgłoś</span>
        </a>
      </div>
    </header>
  );
}

export function NawigacjaDolna(
  { aktywny }: { aktywny: UkladProps["aktywny"] },
) {
  return (
    <nav
      class="fixed inset-x-0 bottom-0 z-40 border-t border-linia bg-papier-2 md:hidden"
      style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
      aria-label="Nawigacja główna"
    >
      <ul class="mx-auto flex max-w-3xl">
        {NAWIGACJA.map((n) => {
          const czynny = n.klucz === aktywny;
          return (
            <li key={n.klucz} class="flex-1">
              <a
                href={n.href}
                aria-current={czynny ? "page" : undefined}
                class={`flex min-h-[3.5rem] flex-col items-center justify-center gap-1 text-[11px] font-semibold ${
                  czynny ? "text-akcent" : "text-atrament-slaby"
                }`}
              >
                <Ikona nazwa={n.ikona} rozmiar={21} />
                {n.etykieta}
              </a>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/**
 * Stopka. Atrybucja zdjęć NIE jest tu dekoracją — zdjęcia są na licencjach
 * CC BY / CC BY-SA, które wymagają podania autora. Dlatego lista autorów
 * jedzie w `<details>`: obowiązek spełniony, a układ nie zamienia się
 * w bibliografię.
 */
export function Stopka() {
  const autorzy = autorzyZdjec();

  return (
    <footer class="mt-20 border-t border-linia bg-papier-2">
      <div class="mx-auto max-w-[1400px] px-4 py-12 md:px-8 md:py-16">
        <div class="grid gap-10 md:grid-cols-[1.4fr_1fr_1fr]">
          <div>
            <Znak />
            <p class="mt-4 max-w-[38ch] text-sm leading-relaxed text-atrament-cichy">
              Żywa mapa przyrody powiatu wadowickiego. Odpowiada na jedno
              pytanie: co teraz i gdzie koło mnie.
            </p>
          </div>

          <nav aria-label="Ekrany serwisu">
            <h2 class="nadtytul">Serwis</h2>
            <ul class="mt-4 space-y-2.5 text-sm">
              {NAWIGACJA.map((n) => (
                <li key={n.klucz}>
                  <a
                    href={n.href}
                    class="text-atrament-cichy transition-colors hover:text-akcent"
                  >
                    {n.etykieta}
                  </a>
                </li>
              ))}
            </ul>
          </nav>

          <div>
            <h2 class="nadtytul">Dane i zdjęcia</h2>
            <p class="mt-4 text-sm leading-relaxed text-atrament-cichy">
              Prototyp na danych zamockowanych. Kafle mapy: OpenFreeMap,
              OpenStreetMap.
            </p>
            <details class="group mt-3 text-sm">
              <summary class="cursor-pointer text-atrament-cichy transition-colors hover:text-akcent">
                Autorzy zdjęć ({autorzy.length})
              </summary>
              <ul class="mt-3 space-y-1.5 text-xs leading-relaxed text-atrament-slaby">
                {autorzy.map((a) => (
                  <li key={a.autor}>
                    {a.autor}
                    <span class="text-atrament-slaby/80">
                      · {a.licencje.join(", ")}
                    </span>
                  </li>
                ))}
              </ul>
              <p class="mt-3 text-xs leading-relaxed text-atrament-slaby">
                Zdjęcia gatunków pochodzą z Wikimedia Commons na licencjach CC
                BY, CC BY-SA i CC0.
              </p>
            </details>
          </div>
        </div>

        <p class="mt-12 border-t border-linia-slaba pt-6 text-xs text-atrament-slaby">
          DodoAtlas · prototyp do walidacji UX. Zero bazy danych, zero
          autoryzacji, dane wygenerowane lokalnie.
        </p>
      </div>
    </footer>
  );
}

export function Uklad(
  {
    poziom,
    przeladujPoZmianie,
    aktywny,
    children,
    bezPaddingu,
    pelnaSzerokosc,
  }: UkladProps,
) {
  const klasaMain = bezPaddingu
    ? ""
    : pelnaSzerokosc
    ? "pb-4"
    : "mx-auto max-w-3xl px-4 py-6 md:px-6 md:py-10";

  return (
    <div class="flex min-h-[100dvh] flex-col">
      <Naglowek aktywny={aktywny} />
      <PasekDemo poziom={poziom} przeladujPoZmianie={przeladujPoZmianie} />
      <main class={`flex-1 ${klasaMain}`}>{children}</main>
      {!bezPaddingu && <Stopka />}
      <NawigacjaDolna aktywny={aktywny} />
    </div>
  );
}

export function Sekcja(
  { tytul, podtytul, children, akcja }: {
    tytul: string;
    podtytul?: string;
    children: ComponentChildren;
    akcja?: ComponentChildren;
  },
) {
  return (
    <section class="mb-12">
      <div class="mb-4 flex items-end justify-between gap-4 border-b border-linia pb-3">
        <div>
          <h2 class="tytul text-[1.6rem] md:text-[2rem]">{tytul}</h2>
          {podtytul && (
            <p class="mt-1 text-sm leading-snug text-atrament-cichy">
              {podtytul}
            </p>
          )}
        </div>
        {akcja}
      </div>
      {children}
    </section>
  );
}
