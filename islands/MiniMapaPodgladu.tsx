/**
 * Mini-mapa „tak zobaczą to inni”.
 *
 * Pokazuje jednocześnie:
 *  - gdzie NAPRAWDĘ jesteś (mała czarna kropka — Twoja informacja, o niej wiesz),
 *  - okrąg, który zobaczą inni, z deterministycznie odchylonym środkiem.
 *
 * Liczenie po stronie klienta jest tu w porządku, bo to WŁASNE zgłoszenie
 * użytkownika — on i tak zna dokładny punkt. Dla cudzych zgłoszeń rozmycie
 * liczy wyłącznie serwer (`routes/api/mapa.ts`).
 */

import { useEffect, useRef } from "preact/hooks";
import { useSignal } from "@preact/signals";
// Import tylko typu — biblioteka ładuje się dynamicznie w useEffect.
import type { GeoJSONSource, Map as MapaLibre } from "maplibre-gl";
import { okragPoligon } from "../lib/geo.ts";
import { odchylonySrodek } from "../lib/precision.ts";

interface Props {
  lat: number;
  lng: number;
  /** `null` = tylko gmina, wtedy rysujemy okrąg gminy. */
  promienM: number | null;
  /** Zastępczy identyfikator zgłoszenia — seed odchylenia środka. */
  seed: string;
  gminaLat: number;
  gminaLng: number;
  gminaPromienM: number;
  kolor: string;
}

const STYL_MAPY = "https://tiles.openfreemap.org/styles/liberty";

export default function MiniMapaPodgladu(props: Props) {
  const kontener = useRef<HTMLDivElement | null>(null);
  const mapa = useRef<MapaLibre | null>(null);
  const gotowa = useSignal(false);

  useEffect(() => {
    let zniszczona = false;
    (async () => {
      if (!kontener.current) return;
      const maplibre = await import("maplibre-gl");
      if (zniszczona) return;

      const m = new maplibre.Map({
        container: kontener.current,
        style: STYL_MAPY,
        center: [props.lng, props.lat],
        zoom: 12,
        attributionControl: { compact: true },
        // podgląd jest ilustracją, nie narzędziem nawigacji
        interactive: false,
      });

      m.on("load", () => {
        if (zniszczona) return;
        m.addSource("podglad", { type: "geojson", data: pustaKolekcja() });
        m.addLayer({
          id: "podglad-fill",
          type: "fill",
          source: "podglad",
          paint: { "fill-color": props.kolor, "fill-opacity": 0.25 },
        });
        m.addLayer({
          id: "podglad-line",
          type: "line",
          source: "podglad",
          paint: { "line-color": props.kolor, "line-width": 2 },
        });
        m.addSource("prawda", {
          type: "geojson",
          data: {
            type: "Feature",
            geometry: { type: "Point", coordinates: [props.lng, props.lat] },
            properties: {},
          },
        });
        m.addLayer({
          id: "prawda-punkt",
          type: "circle",
          source: "prawda",
          paint: {
            "circle-radius": 5,
            "circle-color": "#162813",
            "circle-stroke-color": "#ffffff",
            "circle-stroke-width": 2,
          },
        });
        gotowa.value = true;
        odswiez(m);
      });

      mapa.current = m;
    })();

    return () => {
      zniszczona = true;
      mapa.current?.remove();
      mapa.current = null;
    };
  }, []);

  function odswiez(m: MapaLibre) {
    const okrag = props.promienM === null
      ? okragPoligon(props.gminaLat, props.gminaLng, props.gminaPromienM, 56)
      : (() => {
        const s = odchylonySrodek(
          props.seed,
          props.lat,
          props.lng,
          props.promienM,
        );
        return okragPoligon(s.lat, s.lng, props.promienM);
      })();

    (m.getSource("podglad") as GeoJSONSource | undefined)?.setData({
      type: "Feature",
      geometry: okrag,
      properties: {},
    });

    // dopasuj widok do okręgu
    const wsp = okrag.coordinates[0];
    const lngs = wsp.map((c) => c[0]);
    const lats = wsp.map((c) => c[1]);
    m.fitBounds(
      [
        [Math.min(...lngs), Math.min(...lats)],
        [Math.max(...lngs), Math.max(...lats)],
      ],
      { padding: 24, duration: 300 },
    );
  }

  useEffect(() => {
    if (gotowa.value && mapa.current) odswiez(mapa.current);
  }, [props.promienM, gotowa.value]);

  return (
    <div class="relative overflow-hidden rounded-xl ring-1 ring-las-200">
      <div
        ref={kontener}
        class="h-52 w-full bg-las-100"
        aria-label="Podgląd widoczności"
      />
      {!gotowa.value && (
        <div class="pointer-events-none absolute inset-0 grid place-items-center">
          <span class="rounded-full bg-white/90 px-3 py-1 text-xs font-semibold text-las-700">
            ładuję podgląd…
          </span>
        </div>
      )}
      <div class="flex items-center gap-3 border-t border-las-200 bg-white px-3 py-2 text-[11px] font-semibold">
        <span class="flex items-center gap-1.5">
          <span class="h-2.5 w-2.5 rounded-full bg-las-900 ring-2 ring-white" />
          Twoja pozycja (widzisz tylko Ty)
        </span>
        <span class="flex items-center gap-1.5">
          <span
            class="h-2.5 w-2.5 rounded-full"
            style={{ backgroundColor: props.kolor, opacity: 0.5 }}
          />
          co zobaczą inni
        </span>
      </div>
    </div>
  );
}

function pustaKolekcja() {
  return { type: "FeatureCollection" as const, features: [] };
}
