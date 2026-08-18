/**
 * Czas w prototypie jest ZAMROŻONY.
 *
 * `Date.now()` i `new Date()` bez argumentu są w tym projekcie zabronione —
 * prototyp musi wyglądać identycznie przy każdym odświeżeniu i w każdym demo.
 * Cała arytmetyka dat idzie przez `FIXED_NOW`.
 */

export const FIXED_NOW = "2026-08-17";

/** Południe UTC, żeby przesunięcia strefowe nie przeskakiwały dnia. */
export const TERAZ = new Date(`${FIXED_NOW}T12:00:00Z`);

/** Miesiąc 1-12 dla zamrożonego "teraz". */
export const MIESIAC_TERAZ = TERAZ.getUTCMonth() + 1;

const MIESIACE_MIANOWNIK = [
  "styczeń",
  "luty",
  "marzec",
  "kwiecień",
  "maj",
  "czerwiec",
  "lipiec",
  "sierpień",
  "wrzesień",
  "październik",
  "listopad",
  "grudzień",
];

const MIESIACE_DOPELNIACZ = [
  "stycznia",
  "lutego",
  "marca",
  "kwietnia",
  "maja",
  "czerwca",
  "lipca",
  "sierpnia",
  "września",
  "października",
  "listopada",
  "grudnia",
];

export function nazwaMiesiaca(m: number): string {
  return MIESIACE_MIANOWNIK[(m - 1 + 12) % 12];
}

export function dniTemu(dataIso: string): number {
  const d = new Date(`${dataIso}T12:00:00Z`);
  return Math.round((TERAZ.getTime() - d.getTime()) / 86_400_000);
}

/** Polska odmiana "dni" — 1 dzień, 2 dni, 22 dni. */
function dniSlowo(n: number): string {
  return n === 1 ? "dzień" : "dni";
}

/** "dziś", "wczoraj", "3 dni temu", "2 tygodnie temu", "w maju". */
export function etykietaWzgledna(dataIso: string): string {
  const n = dniTemu(dataIso);
  if (n <= 0) return "dziś";
  if (n === 1) return "wczoraj";
  if (n < 7) return `${n} dni temu`;
  if (n < 14) return "tydzień temu";
  if (n < 31) return `${Math.round(n / 7)} tygodnie temu`;
  const d = new Date(`${dataIso}T12:00:00Z`);
  return `w ${MIESIACE_DOPELNIACZ[d.getUTCMonth()]}`;
}

/** "17 sierpnia 2026" */
export function dataDlugo(dataIso: string): string {
  const d = new Date(`${dataIso}T12:00:00Z`);
  return `${d.getUTCDate()} ${
    MIESIACE_DOPELNIACZ[d.getUTCMonth()]
  } ${d.getUTCFullYear()}`;
}

/** "12.11.2026" */
export function dataKrotko(dataIso: string): string {
  const d = new Date(`${dataIso}T12:00:00Z`);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${p(d.getUTCDate())}.${p(d.getUTCMonth() + 1)}.${d.getUTCFullYear()}`;
}

export function ileDniDo(dataIso: string): number {
  const d = new Date(`${dataIso}T12:00:00Z`);
  return Math.round((d.getTime() - TERAZ.getTime()) / 86_400_000);
}

export { dniSlowo };
