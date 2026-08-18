/**
 * Stan współdzielony MIĘDZY ISLANDAMI (klient).
 *
 * Ten plik trafia do bundla przeglądarki — trzymaj go czystym z danych.
 * Żadnych importów z `lib/dataset.ts`, `lib/view.ts` ani z `data/`.
 */

import { signal } from "@preact/signals";
import type { Poziom } from "../types.ts";

/**
 * Aktualny poziom konta w trybie demo — KANAŁ MIĘDZY ISLANDAMI, TYLKO KLIENT.
 *
 * NIE CZYTAJ TEGO W RENDERZE (ani wprost, ani przez `useComputed`).
 * To jest zmienna na poziomie modułu, więc na serwerze jest WSPÓLNA DLA
 * WSZYSTKICH ŻĄDAŃ i zawsze ma wartość początkową. Odczyt w renderze daje
 * SSR niezgodny z ciasteczkiem użytkownika i miganie po hydracji (pasek demo
 * pokazywał „gość”, a podpis pod nim „płacący”).
 *
 * Poprawny wzorzec: każdy island renderuje z propa `poziom` (serwer wyliczył
 * go z ciasteczka), a na zmiany reaguje przez `poziomSygnal.subscribe(...)`
 * w `useEffect`.
 */
export const poziomSygnal = signal<Poziom>("gosc");

export const COOKIE_POZIOM = "dodo_poziom";

export function zapiszPoziomWCiasteczku(poziom: Poziom) {
  // 12 h wystarcza na sesję demo; brak `Secure`, bo prototyp chodzi po http.
  document.cookie =
    `${COOKIE_POZIOM}=${poziom}; path=/; max-age=43200; SameSite=Lax`;
}
