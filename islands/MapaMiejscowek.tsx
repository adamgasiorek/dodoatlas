/**
 * Mapa prywatnych miejscówek na `/moje`.
 *
 * Tu i tylko tu rysujemy pinezki, a nie okręgi — to własne dane użytkownika
 * w trybie `punkt`. `PunktMapy.lok.tryb === "punkt"` jest wynikiem reguły 2
 * z `lib/precision.ts`, więc dokładność została przyznana na serwerze,
 * a nie założona tutaj.
 */

import { useEffect, useRef } from "preact/hooks";
import { useSignal } from "@preact/signals";
// Import tylko typu — biblioteka ładuje się dynamicznie w useEffect.
import type { Map as MapaLibre } from "maplibre-gl";
import type { PunktMapy } from "../types.ts";
import { OPIS_GRUPY } from "../lib/kolory.ts";

const STYL_MAPY = "https://tiles.openfreemap.org/styles/liberty";

export default function MapaMiejscowek({ punkty }: { punkty: PunktMapy[] }) {
  const kontener = useRef<HTMLDivElement | null>(null);
  const mapa = useRef<MapaLibre | null>(null);
  const gotowa = useSignal(false);

  useEffect(() => {
    let zniszczona = false;
    (async () => {
      if (!kontener.current || punkty.length === 0) return;
      const maplibre = await import("maplibre-gl");
      if (zniszczona) return;

      const m = new maplibre.Map({
        container: kontener.current,
        style: STYL_MAPY,
        center: [punkty[0].lok.lng, punkty[0].lok.lat],
        zoom: 11,
        attributionControl: { compact: true },
      });

      m.addControl(
        new maplibre.NavigationControl({ showCompass: false }),
        "top-right",
      );

      m.on("load", () => {
        if (zniszczona) return;

        m.addSource("miejscowki", {
          type: "geojson",
          data: {
            type: "FeatureCollection",
            features: punkty.map((p) => ({
              type: "Feature" as const,
              geometry: {
                type: "Point" as const,
                coordinates: [p.lok.lng, p.lok.lat],
              },
              properties: {
                podpis: p.nazwaPl,
                kolor: OPIS_GRUPY[p.grupa].kolor,
              },
            })),
          },
        });

        m.addLayer({
          id: "miejscowki-punkt",
          type: "circle",
          source: "miejscowki",
          paint: {
            "circle-radius": 8,
            "circle-color": ["get", "kolor"],
            "circle-stroke-color": "#162813",
            "circle-stroke-width": 3,
          },
        });
        m.addLayer({
          id: "miejscowki-podpis",
          type: "symbol",
          source: "miejscowki",
          layout: {
            // Bez emoji i z jawnym fontem — OpenFreeMap nie serwuje glifów
            // emoji ani domyślnego stacku stylu Liberty.
            "text-field": ["get", "podpis"],
            "text-font": ["Noto Sans Bold"],
            "text-size": 12,
            "text-offset": [0, 1.5],
            "text-anchor": "top",
            "text-allow-overlap": false,
          },
          paint: {
            "text-color": "#162813",
            "text-halo-color": "#ffffff",
            "text-halo-width": 2,
          },
        });

        // dopasuj do wszystkich miejscówek
        if (punkty.length > 1) {
          const lngs = punkty.map((p) => p.lok.lng);
          const lats = punkty.map((p) => p.lok.lat);
          m.fitBounds(
            [
              [Math.min(...lngs), Math.min(...lats)],
              [Math.max(...lngs), Math.max(...lats)],
            ],
            { padding: 56, maxZoom: 13, duration: 0 },
          );
        }

        gotowa.value = true;
      });

      mapa.current = m;
    })();

    return () => {
      zniszczona = true;
      mapa.current?.remove();
      mapa.current = null;
    };
  }, []);

  if (punkty.length === 0) {
    return (
      <div class="rounded-2xl bg-white p-4 text-sm text-las-700 ring-1 ring-las-200">
        Nie masz jeszcze prywatnych miejscówek. Przy zgłoszeniu włącz
        przełącznik „prywatna miejscówka”, żeby zapisać punkt tylko dla siebie.
      </div>
    );
  }

  return (
    <div class="relative overflow-hidden rounded-2xl ring-1 ring-las-200">
      <div
        ref={kontener}
        class="h-72 w-full bg-las-100"
        aria-label="Mapa moich miejscówek"
      />
      {!gotowa.value && (
        <div class="pointer-events-none absolute inset-0 grid place-items-center">
          <span class="rounded-full bg-white/90 px-3 py-1 text-xs font-semibold text-las-700">
            ładuję mapę…
          </span>
        </div>
      )}
    </div>
  );
}
