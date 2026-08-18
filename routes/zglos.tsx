/**
 * `/zglos` — formularz zgłoszenia.
 *
 * Handler dostarcza tylko listy pomocnicze (opcje zdjęć, nazwy gatunków).
 * Nic wrażliwego — pozycja zgłaszającego jest w prototypie zamockowana
 * w islandzie, bo to jego własna lokalizacja.
 */

import { page } from "fresh";
import { define } from "../utils.ts";
import { Uklad } from "../components/Uklad.tsx";
import ZgloszenieWizard from "../islands/ZgloszenieWizard.tsx";
import { nazwyGatunkow, opcjeZdjec } from "../lib/view.ts";

export const handler = define.handlers({
  GET(ctx) {
    return page({
      opcje: opcjeZdjec(),
      nazwy: nazwyGatunkow(),
      poziom: ctx.state.poziom,
    });
  },
});

export default define.page<typeof handler>(function Zglos({ data }) {
  return (
    <Uklad poziom={data.poziom} przeladujPoZmianie aktywny="zglos">
      <header class="mb-4">
        <h1 class="text-2xl font-black leading-tight">Zgłoś znalezisko</h1>
        <p class="mt-1 text-sm leading-snug text-las-700">
          Cztery kroki. Najważniejszy jest trzeci — tam decydujesz, ile ze
          swojej miejscówki oddajesz innym.
        </p>
      </header>

      <ZgloszenieWizard opcjeZdjec={data.opcje} nazwy={data.nazwy} />
    </Uklad>
  );
});
