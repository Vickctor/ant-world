# ADR-0058: Közzététel GitHub Pagesen

- **Állapot:** Elfogadva
- **Dátum:** 2026-12-16

(A 0056-os és a 0057-es sorszámot a készülő M3-02c és M3-02b használja.)

## Kontextus

A játékot eddig csak helyben, fejlesztői szerverrel lehetett elindítani. A tulajdonos azt kérte, hogy a GitHub-oldalról egy gombbal induljon. A README nem futtat szkriptet, ezért a gombnak egy közzétett oldalra kell mutatnia. A játék statikus, szerver nem kell hozzá, a repó pedig nyilvános.

## Döntés

- A játék a GitHub Pagesen él: `https://vickctor.github.io/ant-world/`. A README tetején gomb visz oda.
- A `.github/workflows/pages.yml` teszi ki, amikor a `main` ágra tolt commit CI-ja zöld. Pull requestből nem tesz ki semmit.
- A CI a lint, a típusellenőrzés, az assetek, a tesztek és a build. A Playwright füstteszt 2026-12-18 óta külön workflow (`smoke.yml`), és nem tartja vissza a közzétételt. A CI gépein nincs GPU, ezért a jelenetei olyan lassan futnak, hogy 2026-12-17 óta minden `main`-futás túllépte az időkorlátot, és semmi nem került ki. A füstteszt helyben dönt (`pnpm test:e2e`), a merge előtt. A tesztek 2026-12-22 óta három párhuzamos részben futnak (`--shard`), mert egyben 14 percig tartottak a 15 perces korlátból.
- A `pnpm build:pages` az `/ant-world/` alcímre épít. A kód az útvonalait az `import.meta.env.BASE_URL`-ből számolja, ezért a játékon nem kellett változtatni.

## Következmények

- A `main` minden változása a játékosokhoz kerül. Hibás kiadás után **nem állunk vissza** régebbi verzióra, mert az nem nyitja meg az újabb sémájú mentést: javított, újabb verzió kell.
- A mentés a böngészőben, címhez kötve él. Ha az oldal címe megváltozik, a kolóniák az új címen nem látszanak; előtte exportra kell figyelmeztetni.
- A `vickctor.github.io` alatti többi oldal ugyanazt a böngészőtárhelyet (origint) használja.
- A `/?debug` és a többi debug útvonal a közzétett oldalon is elérhető.

## Elvetett lehetőségek

- **Más tárhely (Cloudflare Pages, Netlify):** külön fiók és kulcs kellene, előny nélkül.
- **Közzététel kézzel vagy kiadási címkére:** több munka, és amíg egy ember fejleszti, nincs rá szükség.
