# Hangyavilág – útmutató Claude-nak

Valós idejű, low-poly 3D hangyakolónia-játék asztali böngészőre és fektetett tabletre (PWA), magyar felülettel: egy kerti kolónia a felszínen és egy váltható fészekszeletben, valós évszakokkal. Hobbiprojekt: a kódot és a Blender-szkripteket Claude írja, lépésenként, a tulajdonos átvételével.

Olvasd el munka előtt:

- [docs/PLAN.md](docs/PLAN.md): a játék és a döntések
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md): rétegek, interfészek, szimuláció, teljesítménykeret
- [docs/ASSETS.md](docs/ASSETS.md): Blender-pipeline és renderelés
- [docs/MILESTONES.md](docs/MILESTONES.md): a lépések és a „mikor kész” lista
- [docs/REALISM.md](docs/REALISM.md): a realisztikus látvány lépései (MR)
- [docs/KNOWN_ISSUES.md](docs/KNOWN_ISSUES.md): a 0.1.0 ismert hibái és hiányai
- [docs/adr/](docs/adr/): elfogadott döntések; ezeket ne írd felül szó nélkül

## Munkamód

- Egyszerre egy lépés a `docs/MILESTONES.md`-ből (az MR lépések a `docs/REALISM.md`-ben; ezek ágai és PR-jei a gyűjtőágra mennek, nem a `main`-re), saját ágon: `m<mérföldkő>-<sorszám>-<rövid-név>` (pl. `m1-04-needs`).
- A lépés végén PR a `.github/pull_request_template.md` szerint. Nem merge-elsz; a következő lépést csak a tulajdonos átvétele után kezded.
- Ha egy lépés túl nagynak bizonyul, bontsd ketté, és frissítsd a `MILESTONES.md`-t.
- Döntés vagy irányváltás esetén ADR a `docs/adr` mappába (sablon: `0000-sablon.md`), és a doksik frissítése ugyanabban a PR-ben.
- Mielőtt késznek mondasz egy lépést: futtasd a teszteket és a buildet, nyisd meg a játékot a beépített böngészőben, és készíts képernyőképet. Amit nem tudtál ellenőrizni, írd bele a PR-be.

## Nyelv

- Kód, azonosítók, kommentek, commit-üzenetek: **angol**.
- Dokumentáció, ADR, PR-leírás: **magyar**.
- Felületi szöveg csak a `src/ui/i18n` fájlokban; a modell kódokat és paramétereket ad, soha nem kész szöveget.

## Architektúra-szabályok (röviden)

- Függőségi irány: `ui` / `view3d` → `application` → `domain`; az `infrastructure` a portokat valósítja meg; a `meshing` semmit nem importál; az `app/GameContainer` szerel össze mindent.
- A `domain` tiszta és determinisztikus: nincs DOM, React, Three.js, `Date`, `Math.random`, `performance`, `setTimeout`. Időt a `TimeKeeper`-től, véletlent a seedelt `Rng`-től kap.
- A nézetek csak a `SimulationPort`-ot és a modell típusait (`import type`) látják; élő modellobjektumot nem tartanak.
- A játékos akciói szerializálható `Command` adatok; a modell a tick határán alkalmazza őket.
- Az eseménybusz csak diszkrét tényeket visz; a folytonos értékeket a prezenterek kérdezik le (≤ 4 Hz).
- A szabályok lépésméret-függetlenek (ugyanaz a kód fut élőben és távollétben); minden szabályhoz teszt.
- Élő és távolléti munka között csak a `LaborModel` különbözik.
- A `VoxelGrid.set` az egyetlen módosítási kapu a fészek talajához, a `SurfaceTerrain.raise` a felszínéhez.
- A véletlen világ (élelem, időjárás) a fali idő réseihez kötött, seedelt húzás: élőben és távollétben ugyanaz történik.
- A `three/tsl` és a `three/webgpu` csak a `src/view3d/gfx` alatt importálható; a Three.js a `gfx/three.ts` kapun át.

## Kódszabályok

- Fájlonként egy fő osztály vagy komponens; nevesített exportok.
- Írás előtt nézd meg, van-e már rá közös darab: `Presenter.listen` és `keepSame` (nincs kézi összehasonlító), `Told`, `CardController`, `InfoCard`, `drawRng` (seedelt réshúzás), `squareGrid` (rácsgráfok), `tests/support`.
- Refaktorálásnál a viselkedés a mérce: az állapot-hash és a `golden-saves` nem változhat.
- Szigorú TypeScript, csak törölhető szintaxis: `enum`, `namespace`, paraméter-property helyett uniótípus és `as const`.
- Függőségek a konstruktorban; példányosítás csak a `GameContainer`-ben.
- Mágikus számok helyett `src/content` (fajadatok, egyensúly, tervrajzok).
- A tick és a képkocka útvonalán nincs allokáció, closure-létrehozás, `map`/`filter`.
- Méretkorlát (ADR-0033): fájl legfeljebb 400 sor, függvény legfeljebb 50 sor és 15-ös kognitív komplexitás. A Biome és a `tests/arch/sizeLimits.test.ts` őrzi; az adatfájlok (`src/content`, `src/ui/i18n`) és a tesztek kivételek. A régi túllépések listája (`tests/arch/sizeBaseline.ts`) csak fogyhat: amelyikhez hozzányúlsz, azt bontsd szét. Új `biome-ignore` a méretszabályokra nem kerülhet.
- Formázás és lint: Biome.

## Assetek

- A recept az igazság: a modellen paraméterátírással változtass, ne a `.blend` kézi szerkesztésével.
- Az `assets-src/blend/adopted` fájlokat és a kézi tulajdonú részeket soha ne írd felül; ütközésnél állj meg, és kérdezz.
- A Blender 5.x animációs API-ja csak a `hvart/anim/writer.py`, az export csak a `hvart/export.py` fájlban legyen.
- Generálás után nézd meg az előnézeti képlapot, mielőtt megmutatod.

## Parancsok

| Parancs | Mire |
| --- | --- |
| `pnpm dev` | Fejlesztői szerver |
| `pnpm lint` / `pnpm format` | Biome ellenőrzés / automatikus javítás |
| `pnpm typecheck` | TypeScript három konfigurációval: `tsconfig.json` (böngésző), `tsconfig.domain.json` (tiszta rétegek, DOM nélkül), `tsconfig.node.json` (tesztek, konfigurációk, `tools/`) |
| `pnpm test` | Vitest: egység-, forgatókönyv- és architektúra-tesztek (`tests/**/*.test.ts`) |
| `pnpm test:e2e` | Playwright füstteszt (`tests/e2e`); első futás előtt: `pnpm exec playwright install chromium` |
| `pnpm calibrate` | A távolléti munka összevetése az élő hangyákkal, 10–300 dolgozóval (`tools/calibrate.ts`, ADR-0037); kb. egy perc |
| `pnpm balance` | Egy nyári hét módonként, három seeddel, a napi létszám- és fehérjegörbével (`tools/balance.ts`, ADR-0050); kb. egy perc. `pnpm balance game`: teljes játék a nászrepülésig, módonként három kertben, az elsőben legalább egy kerti évig (ADR-0189); kb. fél óra |
| `pnpm test:perf` | Helyi renderelési mérés a telepített Chrome-mal, valódi GPU-n (`tests/perf`, ADR-0007, ADR-0014, ADR-0113); `gameView`: a játék szintenként és nézetenként, `looks`: képek öt fényben; `antEye`: képek hangyaszemből (M9-01); `bird`: a vörösbegy képei és ára (MV-01); `smallLife`: a kisállatok képei (MV-03); `beasts`: a hangyaleső és a katica képei (MV-04); `bigAnimals`: a varangy, a gyík, a sün és a mókus képei (MV-05); `foodWeb`: az állatok közös jelenetei és tíz perc megfigyelés (MV-06); `flight`: a szárnyasok és a nászrepülés képei (M6); `HV_CPU=4` négyszer lassabb processzorral mér; a CI-ban nem fut |
| `pnpm test:browsers` | A játék a telepített Firefoxban és Safari motorjában, képekkel a `perf-results`-ba (`tests/browsers`, ADR-0187); csak macOS-en, a CI-ban nem fut |
| `pnpm build` | Éles build |
| `pnpm build:pages` | Build a GitHub Pages alcímére (`/ant-world/`); a közzététel a `main` zöld CI-ja után magától fut (ADR-0058) |
| `pnpm check` | Lint + typecheck + test + assets:check + build egyben, PR előtt |
| `pnpm assets:doctor` | A Blender és a pipeline füsttesztje (Blender 5.3: `brew install --cask blender`) |
| `pnpm assets:gen [id…]` | Recept → nyers kimenet, előnézet, manifest (Blenderrel); azonosító nélkül az elavultak |
| `pnpm assets:status` / `assets:build` / `assets:check` | Állapot / optimalizálás a `public/assets`-be (a `dev` és a `build` előtt magától fut) / elavultság és szerződés (a CI is futtatja) |

Debug útvonalak (a megfelelő lépéstől; a `?debug` a kezdőképernyőt is átugorja): `/?debug` (szünet, sebesség, biológiai gyorsítás, a kert idejének gyorsítása, fázis, időjárás és napszak rögzítése, fiókák hozzáadása, a készletek kiürítése és a kijelölt hangya öregítése, előreugrás az időben (távollét, az M2-05-től), föld a bejárati kupacra (az M3-01b-től), élő rovar a kertbe (az MS-08-tól), vörösbegy a tisztásra (az MV-01-től), éhes vörösbegy, amely a hangyákra vadászik (az MV-02-től), kamera egy éppen kint lévő kisállathoz (az MV-03-tól), hangyaleső és katica hívása, kamera hozzájuk (az MV-04-től), varangy, gyík, sün és mókus hívása (az MV-05-től), szárnyasok a fészekbe, először fiatalon, másodszorra kifejletten (az M6-tól), minden rejtett dolog megmutatása (az MS-04-től), teljesítmény, állapot-hash; `&seed=42&phase=established` reprodukálható indításhoz, a mentés helyett új játékkal, `&ants=300` új játék ennyi dolgozóval (legfeljebb 1000), `&difficulty=kid|normal|realistic` új játék ebben a módban (az M2-03-tól; ezek párbeszéd és kolónianév nélkül indítanak), `&nest=ready` új játék a kész fészekkel érintetlen talaj helyett (az M3-04-től), `&year=real` új játék valós naptárral a kerti év helyett, `&date=2027-01-15` a dátum eltolása az év adott napjára, új és mentett játéknál is (az M4-01-től), `&scene=off` 3D nézet nélkül, `&repeat=1..64` képkockánként ennyiszer rajzolt jelenet a GPU-méréshez), `/?backend=webgl2` (a játék WebGL 2-vel), `/?look=film` (filmes kinézet, ADR-0173; más kapcsolókkal együtt is), `/?spike=garden&n=300&backend=webgpu|webgl2&view=garden|slice&grass=off|low|medium|high&cam=overview|close&outside=0..100&size=50|100|200&repeat=1&freeze&orbit` (mérőjelenet: kert és fészekszelet, valódi talajjal és navigáló hangyákkal; az `outside` a felszínen kezdő hangyák százaléka; a `size` a talaj oldala cm-ben, 100 és 200 cm-en a régi kert köré rakott helyettesítő erdővel (az M7-01-től), 2000 cm-en a 2 m-es erdő egy 20 m-es közepén, részletességi szintekkel, `&region=25|50|100` régiómérettel (az M7-02b-től); a szeletben kattintás ás, Shift + kattintás betemet), `/?viewer=<csoport vagy asset>` (asset-nézegető: `props`, `pebble`, `prey_beetle`; `&cam=game` valós méret, `&backend=webgl2`, `&ground=blue` kék háttér a képek kivágásához).

## Eszközök és konvenciók

- Node: a CI a 26-os LTS-t használja; helyben 22.18+ kell (a `tools/` TypeScript-szkriptjei fordítás nélkül futnak). pnpm: a `package.json` `packageManager` mezője szerinti verzió.
- Csomagverziók pontosan rögzítve (`pnpm add -E`); a three.js frissítése csak a `pnpm test:perf` újrafuttatásával és az ADR-0014 számainak összevetésével.
- Rétegek közötti import aliasszal (`@domain/…`, `@application/…`), rétegen belül relatívan. Az aliasok egyetlen forrása a `tsconfig.base.json` (kommentek nélkül, mert a Vite és az architektúra-teszt JSON-ként olvassa).
- Tesztek a `tests/` alatt, a `src` szerkezetét tükrözve (`tests/domain/core/units.test.ts`); típusszintű állításokhoz `expectTypeOf` (a `pnpm typecheck` ellenőrzi).
- Új külső csomag vagy új réteg-kapcsolat: előbb a `tests/arch/layers.ts` és az ARCHITECTURE.md táblázatai, utána a kód.

## Biztonság

A repó publikus: kulcs, jelszó, személyes adat nem kerülhet bele.
