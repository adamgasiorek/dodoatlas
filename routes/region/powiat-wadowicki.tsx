/**
 * `/region/powiat-wadowicki` — publiczna strona powiatu, kanał SEO.
 *
 * Route statyczny, więc ma pierwszeństwo nad `[gmina].tsx` (Fresh dopasowuje
 * najpierw trasy statyczne).
 */

import { page } from "fresh";
import { Head } from "fresh/runtime";
import { define } from "../../utils.ts";
import { Uklad } from "../../components/Uklad.tsx";
import { WidokRegionuStrona } from "../../components/WidokRegionuStrona.tsx";
import { zbudujWidokRegionu } from "../../lib/view.ts";
import { dataDlugo, FIXED_NOW } from "../../lib/time.ts";

export const handler = define.handlers({
  GET(ctx) {
    const widok = zbudujWidokRegionu(null)!;
    return page({ widok, poziom: ctx.state.poziom });
  },
});

export default define.page<typeof handler>(function Powiat({ data }) {
  const { widok } = data;
  const opis =
    `Co teraz w przyrodzie w powiecie wadowickim — ${widok.liczbaZgloszen} ` +
    `zgłoszeń z ostatnich 30 dni, aktualizacja ${widok.aktualizacjaEtykieta}. ` +
    `Grzyby, rośliny, ptaki, owady i płazy w podziale na gminy.`;

  return (
    <Uklad poziom={data.poziom} przeladujPoZmianie aktywny="region">
      <Head>
        <title>Co teraz w przyrodzie — powiat wadowicki | DodoAtlas</title>
        <meta name="description" content={opis} />
        <link rel="canonical" href="/region/powiat-wadowicki" />
        <meta
          property="og:title"
          content="Co teraz w przyrodzie — powiat wadowicki"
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
