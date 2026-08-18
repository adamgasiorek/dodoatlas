/**
 * `/region/[gmina]` — publiczna strona gminy, kanał SEO.
 *
 * Nieznany slug → 404 przez `HttpError`, a nie przez pustą stronę. Pusta strona
 * z kodem 200 to dla wyszukiwarki gorsze niż uczciwy 404.
 */

import { HttpError, page } from "fresh";
import { Head } from "fresh/runtime";
import { define } from "../../utils.ts";
import { Uklad } from "../../components/Uklad.tsx";
import { WidokRegionuStrona } from "../../components/WidokRegionuStrona.tsx";
import { zbudujWidokRegionu } from "../../lib/view.ts";
import { dataDlugo, FIXED_NOW } from "../../lib/time.ts";

export const handler = define.handlers({
  GET(ctx) {
    const widok = zbudujWidokRegionu(ctx.params.gmina);
    if (!widok) throw new HttpError(404);
    return page({ widok, poziom: ctx.state.poziom });
  },
});

export default define.page<typeof handler>(function Gmina({ data }) {
  const { widok } = data;
  const opis =
    `Co teraz w przyrodzie w ${widok.nazwa} — ${widok.liczbaZgloszen} ` +
    `zgłoszeń z ostatnich 30 dni, aktualizacja ${widok.aktualizacjaEtykieta}.`;

  return (
    <Uklad poziom={data.poziom} przeladujPoZmianie aktywny="region">
      <Head>
        <title>Co teraz w przyrodzie — {widok.nazwa} | DodoAtlas</title>
        <meta name="description" content={opis} />
        <link rel="canonical" href={`/region/${widok.slug}`} />
        <meta
          property="og:title"
          content={`Co teraz w przyrodzie — ${widok.nazwa}`}
        />
        <meta property="og:description" content={opis} />
        <meta property="og:type" content="website" />
      </Head>

      <WidokRegionuStrona widok={widok} />

      <p class="mt-6 text-center text-xs text-las-700">
        Dane demonstracyjne, stan zamrożony na {dataDlugo(FIXED_NOW)}.
      </p>
    </Uklad>
  );
});
