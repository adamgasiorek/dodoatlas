/**
 * Jedyne wejście klienta po dane mapy.
 *
 * Dlaczego to istnieje, mimo że mapa dostaje dane już przy SSR:
 * przełącznik trybu demo zmienia poziom konta, a poziom konta zmienia
 * DOKŁADNOŚĆ. Gdyby przeglądarka miała przeliczać rozmycie sama, musiałaby
 * dostać dokładne współrzędne — czyli cały produkt byłby fikcją. Więc każda
 * zmiana poziomu i filtrów jedzie tutaj, serwer przelicza `widocznaLokalizacja()`
 * i zwraca wyłącznie to, co wolno pokazać.
 *
 * UWAGA (prototyp): endpoint bierze `poziom` z query stringa, więc każdy może
 * poprosić o poziom „płacący”. To jest CELOWE — to przełącznik demo. W produkcji
 * poziom pochodzi z sesji i ten parametr trzeba usunąć. Reguły ochrony gatunków
 * są odporne na tę furtkę: rozmycie chronionych jest wymuszone w kodzie.
 */

import { define } from "../../utils.ts";
import type { FiltryMapy, Grupa } from "../../types.ts";
import { czyPoziom } from "../../lib/precision.ts";
import { GRUPY } from "../../lib/kolory.ts";
import { UZYTKOWNIK } from "../../lib/dataset.ts";
import { DOMYSLNE_FILTRY, zbudujWidokMapy } from "../../lib/view.ts";

function czyGrupa(v: string): v is Grupa {
  return (GRUPY as string[]).includes(v);
}

function parsujSwiezosc(v: string | null): FiltryMapy["swiezoscDni"] {
  const n = Number(v);
  return n === 1 || n === 7 || n === 30 || n === 3650
    ? n
    : DOMYSLNE_FILTRY.swiezoscDni;
}

export const handler = define.handlers({
  GET(ctx) {
    const q = ctx.url.searchParams;

    const zPytania = q.get("poziom");
    const poziom = czyPoziom(zPytania) ? zPytania : ctx.state.poziom;

    const filtry: FiltryMapy = {
      grupy: (q.get("grupy") ?? "").split(",").filter(czyGrupa),
      swiezoscDni: parsujSwiezosc(q.get("swiezosc")),
      tylkoZdjecia: q.get("zdjecia") === "1",
      pokazFenologie: q.get("fenologia") !== "0",
    };

    const widok = zbudujWidokMapy(
      { poziom, handle: UZYTKOWNIK.handle },
      filtry,
    );

    return new Response(JSON.stringify(widok), {
      headers: {
        "content-type": "application/json; charset=utf-8",
        // Prototyp jest deterministyczny, ale odpowiedź zależy od poziomu konta
        // — niech nie wyląduje w cache współdzielonym.
        "cache-control": "no-store",
      },
    });
  },
});
