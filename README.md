# DodoAtlas — klikalny prototyp webowy

Żywa mapa przyrody odpowiadająca na pytanie „co teraz i gdzie koło mnie”.
Prototyp służy do **walidacji UX i mechaniki produktu**, nie do produkcji.
Wszystkie dane są zamockowane w plikach JSON. Zero bazy danych, zero
autoryzacji, zero integracji zewnętrznych (poza kaflami mapy).

Stack: **Fresh 2.3.3** (Vite) na Deno, Preact + `@preact/signals`, Tailwind 4,
MapLibre GL 6 + darmowe kafle OpenFreeMap.

---

## Uruchomienie

```bash
deno task dev
```

Aplikacja startuje na <http://localhost:5173>. Interfejs jest po polsku i
**mobile-first** — testuj przy szerokości ~375 px.

Pozostałe zadania:

```bash
deno task check    # deno fmt --check + deno lint + deno check (przechodzi na zielono)
deno task build    # build produkcyjny do _fresh/
deno task start    # serwowanie builda (deno serve -A _fresh/server.js)
deno task mocks    # REGENERACJA mocków w data/ i static/photos/
deno task foto     # POBRANIE zdjęć gatunków z Wikimedia Commons do static/foto/
```

---

## Ekrany

| Ścieżka                    | Co to jest                                                                         |
| -------------------------- | ---------------------------------------------------------------------------------- |
| `/`                        | Hero, „Ostatnio zgłoszone”, zaproszenie do zgłoszenia. Filtry: okolica i kategoria |
| `/?gmina=<slug>&co=<kat>`  | Ten sam ekran zawężony. `gmina=powiat` = cały powiat, `co` = kategoria przyrody    |
| `/mapa`                    | Główny ekran. MapLibre, okręgi rozmycia, panel filtrów, panel szczegółów           |
| `/region/powiat-wadowicki` | Publiczna strona powiatu — kanał SEO, zawsze widok gościa                          |
| `/region/[gmina]`          | To samo dla gminy (10 gmin, np. `/region/andrychow`). Nieznany slug → 404          |
| `/zglos`                   | Formularz zgłoszenia, 4 kroki, z podglądem „tak zobaczą to inni”                   |
| `/moje`                    | Mój dziennik: prywatne miejscówki, historia, punkty i data wygaśnięcia             |
| `/api/mapa`                | Jedyny endpoint danych dla mapy (patrz niżej — to nie jest przypadek)              |

---

## Gdzie leżą mocki

Wszystko w `data/`. To zwykłe pliki JSON, czytane **wyłącznie na serwerze**
przez `lib/dataset.ts`.

| Plik                      | Zawartość                                                                            |
| ------------------------- | ------------------------------------------------------------------------------------ |
| `data/species.json`       | 25 gatunków: grzyby, rośliny, ptaki, owady, płazy + 3 chronione                      |
| `data/observations.json`  | 126 zgłoszeń w powiecie wadowickim, z dokładnymi `lat`/`lng`                         |
| `data/phenology.json`     | Warstwa „powinno być”: prawdopodobieństwo per gatunek/miesiąc + modyfikator pogodowy |
| `data/user.json`          | Jeden użytkownik: punkty, data wygaśnięcia, poziom, prywatne miejscówki              |
| `data/gminy.json`         | 10 gmin: nazwa, centroid, przybliżony promień (nie udajemy granic)                   |
| `static/photos/*.svg`     | Placeholdery zdjęć — generowane lokalnie, fallback dla gatunków bez zdjęcia          |
| `static/foto/*.jpg`       | PRAWDZIWE zdjęcia gatunków z Wikimedia Commons (patrz „Zdjęcia i licencje”)          |
| `data/photo-credits.json` | Autor i licencja każdego zdjęcia — generowane przez `deno task foto`                 |

### Regeneracja mocków

`scripts/generate-mocks.ts` to narzędzie **build-time**, nie runtime. Aplikacja
nigdy go nie importuje. Generator jest w pełni deterministyczny (seeded PRNG
`mulberry32` + stały `FIXED_NOW`), więc dwa uruchomienia dają identyczne pliki.

```bash
deno task mocks
```

Tam zmieniasz: listę gatunków, liczbę i rozkład zgłoszeń (`PLAN`), wagi gmin
(`WAGI`), gęstość w dolinie Wieprzówki (`KORYTARZ_WIEPRZOWKI`), krzywe
fenologiczne i modyfikatory pogodowe.

### Zdjęcia i licencje

`scripts/fetch-photos.ts` (`deno task foto`) to drugie narzędzie **build-time**.
Dla każdego gatunku bierze zdjęcie wiodące z artykułu Wikipedii dla nazwy
łacińskiej (pl, potem en), a metadane licencyjne z Wikimedia Commons. Skrypt
jest **wznawialny** — co jest już w `data/photo-credits.json` i na dysku, tego
nie pobiera ponownie (Commons odpowiada 429 przy szybkim strzelaniu).

Warianty każdego zdjęcia, liczone lokalnie przez `sips`:

| Plik                   | Rozmiar         | Gdzie używany                           |
| ---------------------- | --------------- | --------------------------------------- |
| `<id>.jpg`             | 1400 px poziomo | pełna szerokość, karta do udostępnienia |
| `<id>-560.jpg`         | 560 px poziomo  | karty w siatkach (domyślny wybór)       |
| `<id>-portret.jpg`     | 900×1200        | pas „Ostatnio zgłoszone" na `/`         |
| `<id>-portret-480.jpg` | 480×640         | ten sam pas na telefonie                |

Kadry pionowe są **wycięte build-time**, nie robione `object-cover` z wariantu
poziomego: `srcset` dobiera kandydata po szerokości, więc w kadrze 3:4
przeglądarka brała plik 560 px i rozciągała jego 420 px wysokości na 633 px.

⚠️ **Atrybucja jest warunkiem licencji, nie ozdobą.** Zdjęcia są na CC BY, CC
BY-SA i CC0. Autorzy i licencje jadą w `data/photo-credits.json` i są wypisane w
stopce (`components/Uklad.tsx` → `Stopka`). Dokładając zdjęcie ręcznie, dopisz
je do credits. Nie usuwaj listy ze stopki.

Gatunki, dla których lead image w Wikipedii jest XIX-wieczną ryciną (rośliny:
czosnek niedźwiedzi, przylaszczka, wrzos, zawilec) mają w skrypcie ręczne
`NADPISANIA` na konkretny plik z Commons. Rycina nie pomaga rozpoznać gatunku w
lesie, więc to nie kwestia gustu.

Runtime jest bez zmian: aplikacja czyta **wyłącznie pliki lokalne**, zero
zapytań do internetu poza kaflami mapy.

### Kroje pisma

Hostowane lokalnie w `static/fonts/` (Playfair Display do nagłówków, Geist do
tekstu). Podzbiór **latin-ext jest obowiązkowy** — bez niego „ż”, „ś”, „ą” lecą
na krój zapasowy i nagłówek rozjeżdża się w połowie wyrazu. Żadnego `<link>` do
Google Fonts w produkcji.

### Zamrożony czas

`lib/time.ts` eksportuje `FIXED_NOW = "2026-08-17"`. **W kodzie nie ma
`Math.random()` ani `Date.now()`** — prototyp renderuje się bajt w bajt
identycznie przy każdym odświeżeniu (sprawdzone: patrz sekcja „Co
zweryfikowałem”). Chcesz przesunąć „dziś” — zmień `FIXED_NOW` **i** przegeneruj
mocki (ta sama stała jest w generatorze).

---

## System wizualny — JEDNO MIEJSCE

Wszystkie tokeny siedzą w `assets/styles.css`, w bloku `:root` (jasny) i
`@media (prefers-color-scheme: dark)` (ciemny). Tailwind dostaje je przez
`@theme` jako `bg-papier`, `text-atrament`, `bg-akcent` itd.

| Chcę zmienić                         | Gdzie                                                  |
| ------------------------------------ | ------------------------------------------------------ |
| Papier, atrament, akcent, linie      | `:root` w `assets/styles.css`                          |
| Motyw ciemny                         | blok `prefers-color-scheme: dark` w tym samym pliku    |
| Promienie narożników                 | `--radius-karta` / `--radius-panel` / `--radius-media` |
| Kroje pisma                          | `--font-sans`, `--font-display` + `@font-face` wyżej   |
| Kolory grup gatunków (mapa, odznaki) | `OPIS_GRUPY` w `lib/kolory.ts`                         |
| Ikony interfejsu                     | `components/Ikony.tsx` (wklejone z Phosphor, MIT)      |

Reguły, które trzymają ten wygląd w kupie:

- **Jeden akcent.** Zieleń lasu i nic więcej. Żółte i czerwone odznaki zniknęły:
  ochrona gatunku jest komunikowana „spokojnie i wprost” (patrz „Twarde
  zasady”), a alarmowy amber mówił coś innego niż reguła w kodzie.
- **Jeden zestaw promieni.** Interaktywne = pigułka, powierzchnie = 14 px
  (największe 20 px), zdjęcie w karcie = 10 px, zdjęcie na pełnej szerokości =
  ostre krawędzie.
- **Stare nazwy `las-*` zostają** i są przemapowane na nową paletę. Dzięki temu
  ekrany, których nie przepisano komponent po komponencie (`/moje`, `/zglos`,
  `/region/*`), mówią tym samym kolorem.
- **Emoji gatunków (`🍄`, `🐦`) to treść**, nie ikony interfejsu — są niezależne
  od języka i czytelne w słońcu. Interfejs używa `Ikony.tsx`.
- **Ruch jest oszczędny i tylko w dwóch miejscach**: kaskadowe wejście hero oraz
  reakcje na kursor i dotyk. Odsłanianie sekcji przy przewijaniu
  (`animation-timeline: view()`) zostało **świadomie odrzucone** — nie udało się
  ustawić zakresu, który zawsze KOŃCZY przebieg, a cena błędu to treść czytana
  przy `opacity` bliskim zera. Uzasadnienie w komentarzu w `assets/styles.css`.

### Strona główna: jedno pytanie, dwie sekcje

`/` odpowiada na „co teraz widać w przyrodzie koło mnie” i ma dokładnie dwie
sekcje treści: **Ostatnio zgłoszone** i **zaproszenie do zgłoszenia**. Zawężają
ją dwa filtry, oba trzymane w adresie URL:

| Filtr     | Parametr        | Uwagi                                                                      |
| --------- | --------------- | -------------------------------------------------------------------------- |
| Okolica   | `?gmina=<slug>` | domyślnie gmina najbliższa `MOJA_POZYCJA` (`lib/view.ts` → `wykrytaGmina`) |
| Kategoria | `?co=<id>`      | `KATEGORIE_STRONY` w `lib/kolory.ts`                                       |

Filtry są linkami, nie islandem: działają bez JavaScriptu, da się je wysłać i
zabookmarkować, a serwer renderuje gotowy stan bez migotania po hydracji.

**Kategorie nie są tym samym co grupy gatunków.** `GRUPY` to kodowanie danych
(pięć barw na mapie), a `KATEGORIE_STRONY` to pytanie użytkownika: „idę na
grzyby czy na ptaki”. Dlatego ptaki, owady i płazy schodzą do jednego
„zwierzęta” — nikt nie wchodzi na stronę z zamiarem „popatrzę na płazy i inne”.

Karty tygodnia (teraz / zniknie za 2 tyg. / dopiero się zaczyna) **zniknęły ze
strony głównej** — były na niej trzecią, czwartą i piątą listą do przewinięcia.
Kod (`zbudujSekcjeTygodnia`, `components/KartaTygodniaWidok.tsx`) na razie
został, ale nie jest przez nic renderowany.

### Responsywność: dwa układy, jedna lista pozycji

- `< 768 px` — nawigacja na dole (tam jest kciuk), treść w jednej kolumnie.
- `≥ 768 px` — jeden pasek nawigacji na górze (maks. 4.5 rem), treść w siatce do
  1400 px.
- `/mapa` `≥ 1024 px` — panel sterowania **obok** mapy, nie na niej: kategorie z
  licznikami, świeżość, legenda. Panel szczegółów zgłoszenia przypina się w
  lewym dolnym rogu mapy zamiast wysuwać się na całą szerokość.
- Przełącznik trybu demo to **przycisk w prawym dolnym rogu**, nie pasek na
  górze. Pasek zjadał wysokość na każdym ekranie, najbardziej na mapie.

---

## Jak zmieniać reguły dokładności — JEDNO MIEJSCE

Cała mechanika „dokładność lokalizacji jako waluta” siedzi w
**`lib/precision.ts`**, w funkcji `widocznaLokalizacja()`. Nigdzie indziej nie
ma decyzji o tym, ile użytkownik widzi.

```ts
widocznaLokalizacja(observation, species, viewerPoziom, { gmina, jestAutorem })
  → { tryb: "gmina" | "okrag" | "punkt", lat, lng, promienM, etykieta, powod }
```

Reguły, pierwsza dopasowana wygrywa:

1. **Gatunek chroniony** → rozmycie wymuszone kodem,
   `max(5 km, wymuszoneRozmycieM)`. Nadpisuje wszystko poniżej, także prywatność
   i poziom „płacący”.
2. **`prywatne: true`** → tylko dla autora, pełna dokładność, `tryb: "punkt"`.
3. **Poziom `gosc`** → wyłącznie agregat gminny, zero pinezek.
4. **`wspierajacy` / `placacy`** → okrąg o promieniu wybranym przez
   zgłaszającego; `blurRadiusM === null` → agregat gminny.

Powiązane pokrętła w tym samym pliku / obok:

| Chcę zmienić                             | Gdzie                                                                  |
| ---------------------------------------- | ---------------------------------------------------------------------- |
| Minimalne rozmycie gatunków chronionych  | `MIN_ROZMYCIE_CHRONIONE_M` w `lib/precision.ts`                        |
| Rozmycie konkretnego gatunku             | `wymuszoneRozmycieM` w `data/species.json`                             |
| Odchylenie środka okręgu                 | `odchylonySrodek()` w `lib/precision.ts` (frakcja 0.35–0.80 promienia) |
| Który poziom widzi pojedyncze zgłoszenia | `pokazujeIndywidualne()` w `lib/precision.ts`                          |
| Zasięg historii per poziom               | `HORYZONT_HISTORII_DNI` w `lib/dataset.ts`                             |
| Opisy poziomów w UI                      | `OPIS_POZIOMU` w `lib/precision.ts`                                    |

### Dlaczego środek okręgu jest przesunięty

Okrąg narysowany **wokół prawdziwego punktu to rozmycie pozorne** — wystarczy
policzyć centroid poligonu i masz miejscówkę z metrową dokładnością. Dlatego
`odchylonySrodek()` przesuwa środek o 35–80 % promienia w kierunku wyliczonym z
hasha `observation.id` (FNV-1a). Skutki:

- środek **nigdy** nie jest miejscem znalezienia,
- prawdziwy punkt **zawsze** zostaje wewnątrz okręgu (offset ≤ 0.8 R), więc
  okrąg nie kłamie,
- pozycja jest deterministyczna, więc nie skacze między renderami (skakanie
  pozwoliłoby uśrednić przeskoki i odzyskać prawdę).

⚠️ **W produkcji seed hasha musi być sekretem serwera**, inaczej znając algorytm
i `id` można odwrócić przesunięcie. W prototypie seedem jest samo `id`.

---

## Architektura bezpieczeństwa lokalizacji

Podział plików jest podziałem odpowiedzialności, nie kosmetyką:

```
data/*.json          dokładne współrzędne          SERVER-ONLY
lib/dataset.ts       wczytanie mocków              SERVER-ONLY
lib/precision.ts     reguły dokładności            czysta funkcja, bez I/O
lib/view.ts          GRANICA: Observation → PunktMapy   SERVER-ONLY
routes/**            handlery, wołają tylko lib/view.ts
islands/**           dostają WYŁĄCZNIE dane widokowe (z `lok`, bez lat/lng)
lib/kolory.ts        stałe wspólne dla serwera i klienta (zero danych)
lib/stan.ts          sygnał między islandami — TYLKO KLIENT
```

Typy widokowe (`PunktMapy`, `AgregatGminy`, …) **nie mają** pól `lat`/`lng` na
swoim poziomie — mają `lok`, czyli wynik `widocznaLokalizacja()`. To jest punkt
kontrolny: jeśli dodajesz pole do typu widokowego, zapytaj, czy to nie kanał
wycieku.

Prywatność cudzych zgłoszeń załatwia **filtrowanie, nie rozmycie**
(`widocznaDlaWidza()`): zgłoszenie prywatne obcej osoby nie ma się rozmyć — ma
nie istnieć w zapytaniu. `widocznaLokalizacja()` rzuca wyjątkiem, jeśli mimo
wszystko takie zgłoszenie do niej dotrze.

### Dlaczego istnieje `/api/mapa`

Przełącznik trybu demo zmienia poziom konta, a poziom konta zmienia
**dokładność**. Gdyby przeglądarka przeliczała rozmycie sama, musiałaby dostać
dokładne współrzędne — i cały produkt byłby fikcją. Więc każda zmiana poziomu i
filtrów leci do `/api/mapa`, serwer przelicza `widocznaLokalizacja()` i oddaje
wyłącznie to, co wolno pokazać. Przeglądarka nigdy nie ma w pamięci dokładnych
współrzędnych rozmytego zgłoszenia.

Filtry (grupa, świeżość, tylko ze zdjęciem) też idą na serwer, choć są „tylko
wyświetlaniem” — bo dla gościa filtrowanie musi zadziałać **przed** agregacją do
gmin, a agregacja jest operacją serwerową.

---

## Co jest zamockowane, a co trzeba zbudować na serio

| Element               | Stan w prototypie                                | Co trzeba na produkcję                                                                                             |
| --------------------- | ------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------ |
| Baza danych           | brak — statyczny JSON                            | Postgres + PostGIS (zapytania „w promieniu”, agregaty po gminach)                                                  |
| Autoryzacja           | brak; poziom konta z ciasteczka `dodo_poziom`    | Sesje. **Usunąć parametr `?poziom=` z `/api/mapa`** — dziś klient może poprosić o dowolny poziom, i to jest celowe |
| Płatności             | brak                                             | Bramka + webhooki + stan subskrypcji jako źródło `poziom`                                                          |
| Upload zdjęć          | wybór z 6 gotowych SVG                           | Upload, EXIF **strip** (w tym GPS!), miniatury, moderacja                                                          |
| Rozpoznawanie gatunku | mock: stała odpowiedź po 800 ms                  | Prawdziwy model + progi pewności + ścieżka weryfikacji ludzkiej                                                    |
| Pozycja użytkownika   | stała `MOJA_POZYCJA` w `ZgloszenieWizard.tsx`    | Geolokalizacja (kontrolka MapLibre jest już podpięta) + ręczna korekta pinezki                                     |
| Zapis zgłoszenia      | nic nie zapisuje, stan tylko w islandzie         | POST, walidacja, rate limiting, antyspam                                                                           |
| Granice gmin          | centroid + promień                               | Prawdziwe poligony TERYT; agregacja przez `ST_Contains`                                                            |
| Fenologia             | krzywa sinusoidalna z sezonu + stały modyfikator | Model na danych historycznych + realne API pogodowe                                                                |
| Punkty i wygasanie    | liczby z `data/user.json`                        | Silnik punktów, harmonogram wygasania, bonus za obszary bez danych                                                 |
| Seed rozmycia         | `observation.id`                                 | Sekret serwerowy (patrz wyżej)                                                                                     |
| SEO                   | `<Head>` z title/description/canonical/OG        | Sitemapa, dane strukturalne, ISR/cache, prerender gmin                                                             |

Poza zakresem prototypu (świadomie nie ma): panel admina, testy E2E, PWA,
aplikacja mobilna, i18n.

---

## Twarde zasady wbudowane w kod

- **Zero ocen konsumpcyjnych.** Produkt odpowiada „co to jest i gdzie rośnie”. W
  żadnym pliku nie ma słowa o tym, czy coś wolno zjeść — ani w danych, ani w
  interfejsie, ani w identyfikatorach (dlatego `pieprznik-kurka`, nie
  `pieprznik-jadalny`). Nazwy łacińskie zostają nietknięte: binomium
  (`Boletus edulis`) jest identyfikatorem taksonomicznym, nie zaleceniem.
- **Gatunki chronione**: rozmycie wymuszone kodem, nie ustawieniem. Nie da się
  go wyłączyć ani kontem, ani decyzją zgłaszającego. W UI komunikowane spokojnie
  i wprost — to argument wiarygodności serwisu.
- **Determinizm renderu**: brak `Math.random()` i `Date.now()`.

---

## Co zweryfikowałem, i jak

Skrypty weryfikacyjne były jednorazowe (nie ma tu frameworka testowego —
prototyp), ale wyniki są odtwarzalne:

- **Brak wycieku współrzędnych.** Dla każdej lokalizacji wyemitowanej przez
  `/api/mapa` i przez SSR policzyłem odległość do prawdziwego punktu danego
  zgłoszenia. Wynik: 99/99 okręgów ma środek w przedziale 35–80 % promienia od
  prawdy, zero naruszeń; minimalne odchylenie 38 m (przy promieniu 100 m). Żaden
  środek okręgu nie jest miejscem znalezienia.
- **Dokładne pary `lat`+`lng` w źródle stron.** Jedyne trafienia to 4 własne
  prywatne miejscówki na `/mapa` i `/moje` — czyli reguła 2 (autor widzi swoje
  dokładnie). Zero cudzych. Na `/`, `/zglos` i stronach regionalnych: zero
  jakichkolwiek.
- **Bundle kliencki po `deno task build`**: 17 plików, 1.19 M znaków, **zero**
  współrzędnych ze `data/observations.json`, brak `authorHandle`, brak
  `blurRadiusM`. Dane nie wchodzą do przeglądarki.
- **Chronione rozmyte na każdym poziomie**, w tym `placacy`: 7/7 zgłoszeń
  `tryb: "okrag"`, promień ≥ 5 km (kruszczyk 5 km, nocek 8 km, bocian czarny 10
  km). W tym `obs-121` — zgłoszenie **prywatne i chronione**: ochrona nadpisuje
  prywatność, autor również widzi je rozmyte.
- **Przełącznik demo bez przeładowania**: po kliknięciu `navigation` entries
  pozostaje `1`, leci dokładnie jedno `GET /api/mapa?poziom=…`, licznik
  przechodzi z „10 gmin ze zgłoszeniami / 90 tylko na poziomie gminy” na „74
  okręgów / 16 na poziomie gminy”.
- **Determinizm**: dwa kolejne żądania każdej strony dają identyczny HTML po
  pominięciu `nonce` CSP (Fresh generuje go per żądanie — to nie jest nasz
  render).
- **Konsola**: bez błędów. Zostają dwa ostrzeżenia nie z naszego kodu —
  `highway-shield-*` z samego stylu OpenFreeMap Liberty oraz brak geolokalizacji
  w kontekście nie-HTTPS (na telefonie po https kontrolka działa).
- `deno task check` (fmt + lint + typecheck) i `deno task build` przechodzą.

---

## Znane ograniczenia prototypu

- **Mapa startuje wolno.** Na dużym oknie MapLibre potrzebuje kilku sekund,
  zanim wyśle zdarzenie `load` i pojawią się warstwy danych. Do tego czasu widać
  „Ładuję mapę…”. Warstwy są konfigurowane w `try/catch`, więc błąd stylu
  pokazuje komunikat, a nie wieczne ładowanie.
- **Em-dash w treści ekranów, których nie przepisano.** `/moje`, `/zglos` i
  `/region/*` zachowały oryginalną interpunkcję. Strona główna, mapa, karty i
  odznaki są już bez myślnika.
- `/moje` i `/zglos` zostały tylko przemalowane paletą, bez przebudowy układu na
  desktopie — nadal są jedną kolumną 768 px na środku ekranu.
- Przy poziomie `placacy` i filtrze „wszystko” mapa pokazuje ~105 nachodzących
  na siebie okręgów. Realistyczne dla 126 zgłoszeń na małym powiecie, ale
  czytelność siada — produkcyjnie potrzebny clustering albo warstwa gęstości.
- `maplibre-gl` trafia też do bundla serwerowego (1.3 MB). Nie wykonuje się przy
  SSR (dynamiczny import w `useEffect`), ale waży w buildzie.
- Przełącznik trybu demo na ekranach renderowanych serwerowo (`/`, `/moje`,
  `/region/*`) robi jawny `location.reload()`. Reaktywnie, bez przeładowania,
  działa `/mapa` — czyli tam, gdzie o to chodzi. Strony regionalne dodatkowo
  mówią wprost, że przełącznik ich nie dotyczy (zawsze widok gościa).
