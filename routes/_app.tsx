import { define } from "../utils.ts";

export default define.page(function App({ Component }) {
  return (
    <html lang="pl">
      <head>
        <meta charset="utf-8" />
        {/* mobile-first: brak zoomu-blokady, bo w słońcu ludzie powiększają */}
        <meta
          name="viewport"
          content="width=device-width, initial-scale=1.0, viewport-fit=cover"
        />
        {/* Pasek przeglądarki idzie za motywem strony, nie odwrotnie. */}
        <meta
          name="theme-color"
          content="#faf5e9"
          media="(prefers-color-scheme: light)"
        />
        <meta
          name="theme-color"
          content="#14170f"
          media="(prefers-color-scheme: dark)"
        />
        {
          /*
          Krój nagłówkowy jest w pierwszym ekranie, więc jego podzbiór łaciński
          ładujemy z wyprzedzeniem. Bez tego H1 przeskakuje z fallbacku
          i psuje CLS. Reszta podzbiorów leci normalnym trybem `swap`.
        */
        }
        <link
          rel="preload"
          href="/fonts/playfair-latin.woff2"
          as="font"
          type="font/woff2"
          crossorigin="anonymous"
        />
        <link
          rel="preload"
          href="/fonts/geist-latin.woff2"
          as="font"
          type="font/woff2"
          crossorigin="anonymous"
        />
        <link rel="icon" href="/dodo.svg" type="image/svg+xml" />
        <title>DodoAtlas — żywa mapa przyrody</title>
      </head>
      <body>
        <Component />
      </body>
    </html>
  );
});
