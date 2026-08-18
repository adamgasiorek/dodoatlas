/**
 * Budowa źródeł GeoJSON dla mapy. Kod kliencki — czysty, bez danych.
 *
 * Wejściem jest już przetworzony `WidokMapy` (bez dokładnych współrzędnych),
 * więc ten plik nie ma dostępu do niczego wrażliwego.
 */

import type { PunktFenologii, PunktMapy, WidokMapy } from "../types.ts";
import { okragPoligon } from "./geo.ts";
import { OPIS_GRUPY } from "./kolory.ts";

export interface Kolekcja {
  type: "FeatureCollection";
  features: Array<{
    type: "Feature";
    id?: number;
    geometry: unknown;
    properties: Record<string, unknown>;
  }>;
}

const pusta = (): Kolekcja => ({ type: "FeatureCollection", features: [] });

/** Okręgi rozmycia zgłoszeń (tryb `okrag`). */
export function zrodloOkregi(punkty: PunktMapy[]): Kolekcja {
  const fc = pusta();
  punkty.filter((p) => p.lok.tryb === "okrag").forEach((p, i) => {
    fc.features.push({
      type: "Feature",
      id: i + 1,
      geometry: okragPoligon(p.lok.lat, p.lok.lng, p.lok.promienM),
      properties: {
        id: p.id,
        grupa: p.grupa,
        kolor: OPIS_GRUPY[p.grupa].kolor,
        chroniony: p.chroniony,
        // świeższe = mocniej widoczne; to jedyny sygnał czasu na samej mapie
        alfa: p.dniTemu <= 2 ? 0.34 : p.dniTemu <= 7 ? 0.24 : 0.15,
      },
    });
  });
  return fc;
}

/** Środki okręgów — mała kropka do kliknięcia (bez emoji, patrz zrodloFenologiaZnaczniki). */
export function zrodloZnaczniki(punkty: PunktMapy[]): Kolekcja {
  const fc = pusta();
  punkty.forEach((p) => {
    fc.features.push({
      type: "Feature",
      geometry: { type: "Point", coordinates: [p.lok.lng, p.lok.lat] },
      properties: {
        id: p.id,
        grupa: p.grupa,
        kolor: OPIS_GRUPY[p.grupa].kolor,
        wlasna: p.lok.tryb === "punkt",
        chroniony: p.chroniony,
        etykieta: p.nazwaPl,
      },
    });
  });
  return fc;
}

/** Agregaty gminne — to widzi gość. */
export function zrodloAgregaty(widok: WidokMapy): Kolekcja {
  const fc = pusta();
  widok.agregaty.forEach((a) => {
    fc.features.push({
      type: "Feature",
      geometry: okragPoligon(a.lat, a.lng, a.promienM, 56),
      properties: {
        slug: a.slug,
        liczba: a.liczba,
        // Grupa wiodąca gminy — z niej bierze się ikona na poligonie.
        // `grupy` jest posortowane malejąco po liczbie zgłoszeń (lib/view.ts).
        grupa: a.grupy[0] ?? "rosliny",
        kolor: OPIS_GRUPY[a.grupy[0] ?? "rosliny"].kolor,
      },
    });
  });
  return fc;
}

export function zrodloEtykietyAgregatow(widok: WidokMapy): Kolekcja {
  const fc = pusta();
  widok.agregaty.forEach((a) => {
    fc.features.push({
      type: "Feature",
      geometry: { type: "Point", coordinates: [a.lng, a.lat] },
      properties: {
        slug: a.slug,
        podpis: `${a.nazwa}\n${a.liczba}`,
        liczba: a.liczba,
        grupa: a.grupy[0] ?? "rosliny",
      },
    });
  });
  return fc;
}

/** Warstwa „powinno być” — zawsze przerywana i pusta w środku. */
export function zrodloFenologia(fenologia: PunktFenologii[]): Kolekcja {
  const fc = pusta();
  fenologia.forEach((f) => {
    fc.features.push({
      type: "Feature",
      geometry: okragPoligon(f.lat, f.lng, f.promienM, 40),
      properties: {
        id: f.id,
        grupa: f.grupa,
        kolor: OPIS_GRUPY[f.grupa].kolor,
        prawdopodobnosc: f.prawdopodobnosc,
      },
    });
  });
  return fc;
}

export function zrodloFenologiaZnaczniki(
  fenologia: PunktFenologii[],
): Kolekcja {
  const fc = pusta();
  // Podpisy prognoz układamy w pionie wokół centroidu gminy, żeby dwie prognozy
  // z tej samej gminy nie nachodziły na siebie ani na podpis agregatu.
  const licznikGmin = new Map<string, number>();
  fenologia.forEach((f) => {
    const n = licznikGmin.get(f.gminaSlug) ?? 0;
    licznikGmin.set(f.gminaSlug, n + 1);
    fc.features.push({
      type: "Feature",
      geometry: { type: "Point", coordinates: [f.lng, f.lat] },
      properties: {
        id: f.id,
        // BEZ emoji: serwer kafli nie ma glifów emoji i MapLibre sypie
        // wtedy 404 w konsoli. Gatunek rozpoznajemy po kolorze grupy.
        etykieta: f.nazwaPl,
        grupa: f.grupa,
        kolor: OPIS_GRUPY[f.grupa].kolor,
        przesuniecie: 2.2 + n * 1.3,
      },
    });
  });
  return fc;
}
