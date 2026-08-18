/**
 * Minimum geometrii potrzebne do rysowania okręgów rozmycia.
 *
 * MapLibre nie umie rysować `circle-radius` w metrach — `circle-radius` jest
 * w pikselach. Skoro różnica między 100 m i 5 km jest w tym produkcie CAŁĄ
 * treścią, okręgi generujemy jako prawdziwe poligony w stopniach. Wtedy
 * skalują się przy zoomie tak jak terenowa rzeczywistość.
 */

const METRY_NA_STOPIEN_LAT = 111_320;

export function metryNaStopienLng(lat: number): number {
  return METRY_NA_STOPIEN_LAT * Math.cos((lat * Math.PI) / 180);
}

/**
 * Przesuwa punkt o `metry` w kierunku `kat` (radiany, 0 = wschód).
 */
export function przesunPunkt(
  lat: number,
  lng: number,
  metry: number,
  kat: number,
): { lat: number; lng: number } {
  return {
    lat: lat + (metry * Math.sin(kat)) / METRY_NA_STOPIEN_LAT,
    lng: lng + (metry * Math.cos(kat)) / metryNaStopienLng(lat),
  };
}

export interface PoligonGeoJSON {
  type: "Polygon";
  coordinates: number[][][];
}

/** Okrąg o promieniu w metrach jako poligon GeoJSON ([lng, lat]). */
export function okragPoligon(
  lat: number,
  lng: number,
  promienM: number,
  kroki = 48,
): PoligonGeoJSON {
  const ring: number[][] = [];
  for (let i = 0; i <= kroki; i++) {
    const kat = (i / kroki) * Math.PI * 2;
    const p = przesunPunkt(lat, lng, promienM, kat);
    ring.push([Number(p.lng.toFixed(6)), Number(p.lat.toFixed(6))]);
  }
  return { type: "Polygon", coordinates: [ring] };
}

/** Czytelny opis promienia dla UI. */
export function opisPromienia(promienM: number): string {
  if (promienM <= 0) return "dokładny punkt";
  if (promienM < 1000) return `${promienM} m`;
  const km = promienM / 1000;
  return `${Number.isInteger(km) ? km : km.toFixed(1)} km`;
}
