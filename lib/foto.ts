/**
 * Ścieżki do zdjęć — JEDNO ŹRÓDŁO PRAWDY dla generatora mocków, widoków i kart.
 *
 * Plik jest bezpieczny dla klienta (same stałe i czyste funkcje), więc mogą go
 * importować islandy. Autorzy i licencje NIE są tutaj — leżą w
 * `data/photo-credits.json` i czyta je `lib/dataset.ts` (server-only), żeby
 * bundle kliencki nie tuczył się metadanymi.
 *
 * Warianty każdego zdjęcia:
 *   `/foto/<id>.jpg`             1400 px poziomo — pełna szerokość, share card
 *   `/foto/<id>-560.jpg`          560 px poziomo — karty w siatce (domyślny)
 *   `/foto/<id>-portret.jpg`      900×1200 (3:4) — tryptyk na stronie głównej
 *   `/foto/<id>-portret-480.jpg`  480×640  (3:4) — ten sam kadr na telefon
 *
 * Pionowe kadry są WYCIĘTE build-time, a nie robione `object-cover` z wariantu
 * poziomego. Powód w `scripts/fetch-photos.ts`: `srcset` dobiera kandydata po
 * szerokości, więc w kadrze 3:4 przeglądarka brała plik za mały i rozciągała go.
 *
 * `null` w `photoUrl` zgłoszenia znaczy „bez zdjęcia” i to jest informacja
 * produktowa (filtr „tylko ze zdjęciem”), nie brak pliku.
 */

/** Zdjęcia niegatunkowe: krajobraz okolicy, tło sekcji. */
export const EKSTRA_FOTO: Array<{ id: string; plik: string; opis: string }> = [
  {
    id: "okolica-las",
    plik: "Beskid Mały Mountains (PL).jpg",
    opis: "Beskid Mały, poranna mgła nad leśną drogą",
  },
  {
    id: "okolica-panorama",
    plik: "Beskid Andrychowski panorama BŻ7.jpg",
    opis: "Panorama Beskidu Andrychowskiego",
  },
];

export interface WpisKredytu {
  autor: string;
  licencja: string;
  zrodlo: string;
  plik: string;
}

/** Duży kadr: hero, pełna szerokość, karta do udostępnienia. */
export function fotoPelna(id: string): string {
  return `/foto/${id}.jpg`;
}

/** Mały kadr do siatki kart — domyślny wybór w listach. */
export function fotoKarty(id: string): string {
  return `/foto/${id}-560.jpg`;
}

/** `srcset` dla kart: przeglądarka bierze 560 px, na retinie 1400 px. */
export function fotoSrcSet(id: string): string {
  return `${fotoKarty(id)} 560w, ${fotoPelna(id)} 1400w`;
}

/** Kadr pionowy 3:4 — tryptyk na stronie głównej. */
export function fotoPortret(id: string): string {
  return `/foto/${id}-portret.jpg`;
}

/** `srcset` pionowy: oba kandydaty mają tę samą proporcję, więc nie kłamie. */
export function fotoPortretSrcSet(id: string): string {
  return `/foto/${id}-portret-480.jpg 480w, ${fotoPortret(id)} 900w`;
}
