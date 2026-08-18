import { App, staticFiles } from "fresh";
import { COOKIE_POZIOM, define, type State } from "./utils.ts";
import { czyPoziom } from "./lib/precision.ts";

export const app = new App<State>();

app.use(staticFiles());

/**
 * Odczyt poziomu konta z ciasteczka.
 *
 * To jedyne wejście dla przełącznika trybu demo do renderowania po stronie
 * serwera. Dzięki temu każdy ekran (także te bez islandów) respektuje wybrany
 * poziom, a rozmywanie danych i tak dzieje się wyłącznie na serwerze.
 */
const poziomZCiasteczka = define.middleware((ctx) => {
  const ciacho = ctx.req.headers.get("cookie") ?? "";
  const wpis = ciacho
    .split(";")
    .map((c) => c.trim())
    .find((c) => c.startsWith(`${COOKIE_POZIOM}=`));
  const wartosc = wpis?.slice(COOKIE_POZIOM.length + 1);

  ctx.state.poziom = czyPoziom(wartosc) ? wartosc : "gosc";
  return ctx.next();
});

app.use(poziomZCiasteczka);

app.fsRoutes();
