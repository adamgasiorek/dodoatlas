/**
 * `/mapa` — główny ekran.
 *
 * Handler robi CAŁE rozmywanie i filtrowanie po stronie serwera i przekazuje
 * do islandu wyłącznie `WidokMapy`. Dokładne `lat`/`lng` ze `data/observations.json`
 * nie opuszczają tego procesu.
 */

import { page } from "fresh";
import { define } from "../utils.ts";
import { Uklad } from "../components/Uklad.tsx";
import MapaIsland from "../islands/MapaIsland.tsx";
import { UZYTKOWNIK } from "../lib/dataset.ts";
import { DOMYSLNE_FILTRY, zbudujWidokMapy } from "../lib/view.ts";

export const handler = define.handlers({
  GET(ctx) {
    const widok = zbudujWidokMapy(
      { poziom: ctx.state.poziom, handle: UZYTKOWNIK.handle },
      DOMYSLNE_FILTRY,
    );
    return page({ widok, filtry: DOMYSLNE_FILTRY, poziom: ctx.state.poziom });
  },
});

export default define.page<typeof handler>(function Mapa({ data }) {
  return (
    <Uklad
      poziom={data.poziom}
      przeladujPoZmianie={false}
      aktywny="mapa"
      bezPaddingu
    >
      <MapaIsland
        widokStartowy={data.widok}
        filtryStartowe={data.filtry}
        poziom={data.poziom}
      />
    </Uklad>
  );
});
