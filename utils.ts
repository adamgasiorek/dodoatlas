import { createDefine } from "fresh";
import type { Poziom } from "./types.ts";

/**
 * Stan współdzielony przez middleware, layouty i route'y.
 *
 * `poziom` jest ustawiany przez middleware z ciasteczka `dodo_poziom`
 * (patrz `main.ts`). To jest przełącznik trybu demo — w prawdziwym produkcie
 * poziom brałby się z sesji, a nie z ciasteczka, którym klient może dowolnie
 * kręcić. W prototypie to jest cecha, nie błąd: chcemy klikać poziomy.
 */
export interface State {
  poziom: Poziom;
}

export const define = createDefine<State>();

export const COOKIE_POZIOM = "dodo_poziom";
