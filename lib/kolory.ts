/**
 * Kolory i etykiety grup gatunków — JEDNO ŹRÓDŁO PRAWDY dla mapy, legendy,
 * kart i odznak.
 *
 * Ten plik jest bezpieczny dla klienta (żadnych danych, tylko stałe), dlatego
 * jest osobno od `lib/dataset.ts`, którego do islandów importować nie wolno.
 */

import type { Grupa } from "../types.ts";

export const GRUPY: Grupa[] = ["grzyby", "rosliny", "ptaki", "owady", "plazy"];

/**
 * Kolory grup to KODOWANIE DANYCH (mapa, legenda, odznaki), nie akcenty marki.
 * Dlatego pięć osobnych barw jest tu w porządku, ale muszą:
 *  - dawać ≥ 4.5:1 kontrastu z białym tekstem odznaki,
 *  - być odróżnialne na kaflach mapy,
 *  - siedzieć w tej samej, przygaszonej temperaturze co paleta serwisu.
 * Poprzednie wartości (czysty błękit 1d4ed8, fiolet 7e22ce) były o dwa tony
 * zbyt nasycone i na kremowym papierze wyglądały jak wklejone z innej aplikacji.
 */
export const OPIS_GRUPY: Record<
  Grupa,
  { nazwa: string; kolor: string; ikona: string }
> = {
  grzyby: { nazwa: "grzyby", kolor: "#8f5522", ikona: "🍄" },
  rosliny: { nazwa: "rośliny", kolor: "#3a6431", ikona: "🌿" },
  ptaki: { nazwa: "ptaki", kolor: "#2b5271", ikona: "🐦" },
  owady: { nazwa: "owady", kolor: "#66396a", ikona: "🦋" },
  plazy: { nazwa: "płazy i inne", kolor: "#1c665e", ikona: "🐸" },
};

/**
 * Kategorie na stronie głównej.
 *
 * To NIE jest to samo co `GRUPY`. Grupy są kodowaniem danych (pięć barw na
 * mapie i odznakach), a kategorie są pytaniem, które użytkownik ma w głowie
 * wchodząc na stronę: „idę na grzyby czy na ptaki”. Dlatego ptaki, owady
 * i płazy schodzą tu do jednego „zwierzęta” — nikt nie wchodzi na stronę
 * z zamiarem „popatrzę na płazy i inne”.
 *
 * Piktogramy są emoji, bo to piktogramy TREŚCI, tak jak w `OPIS_GRUPY`
 * (patrz `components/Ikony.tsx` — interfejs używa ikon kreskowych).
 */
export const KATEGORIE_STRONY: Array<{
  id: string;
  etykieta: string;
  ikona: string;
  grupy: Grupa[] | null;
}> = [
  { id: "wszystko", etykieta: "Wszystko", ikona: "🌍", grupy: null },
  { id: "grzyby", etykieta: "Grzyby", ikona: "🍄", grupy: ["grzyby"] },
  { id: "rosliny", etykieta: "Rośliny", ikona: "🌿", grupy: ["rosliny"] },
  {
    id: "zwierzeta",
    etykieta: "Zwierzęta",
    ikona: "🐦",
    grupy: ["ptaki", "owady", "plazy"],
  },
];

export function kategoriaStrony(id: string | null) {
  return KATEGORIE_STRONY.find((k) => k.id === id) ?? KATEGORIE_STRONY[0];
}

export const OPCJE_SWIEZOSCI: Array<
  { dni: 1 | 7 | 30 | 3650; etykieta: string }
> = [
  { dni: 1, etykieta: "24 h" },
  { dni: 7, etykieta: "7 dni" },
  { dni: 30, etykieta: "30 dni" },
  { dni: 3650, etykieta: "wszystko" },
];
