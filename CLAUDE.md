# Hangyavilág – útmutató Claude-nak

Valós idejű, low-poly 3D hangyafarm-játék asztali böngészőre (PWA), magyar felülettel. Hobbiprojekt: a kódot és a Blender-szkripteket Claude írja, lépésenként, a tulajdonos átvételével.

Olvasd el munka előtt:

- [docs/PLAN.md](docs/PLAN.md): a játék és a döntések
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md): rétegek, interfészek, szimuláció, teljesítménykeret
- [docs/ASSETS.md](docs/ASSETS.md): Blender-pipeline és renderelés
- [docs/MILESTONES.md](docs/MILESTONES.md): a lépések és a „mikor kész” lista
- [docs/adr/](docs/adr/): elfogadott döntések; ezeket ne írd felül szó nélkül

## Munkamód

- Egyszerre egy lépés a `docs/MILESTONES.md`-ből, saját ágon: `m<mérföldkő>-<sorszám>-<rövid-név>` (pl. `m1-04-needs`).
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
- A `VoxelGrid.set` az egyetlen módosítási kapu a talajhoz.
- A `three/tsl` és a `three/webgpu` csak a `src/view3d/gfx` alatt importálható; a Three.js a `gfx/three.ts` kapun át.

## Kódszabályok

- Fájlonként egy fő osztály vagy komponens; nevesített exportok.
- Szigorú TypeScript, csak törölhető szintaxis: `enum`, `namespace`, paraméter-property helyett uniótípus és `as const`.
- Függőségek a konstruktorban; példányosítás csak a `GameContainer`-ben.
- Mágikus számok helyett `src/content` (fajadatok, egyensúly, tervrajzok).
- A tick és a képkocka útvonalán nincs allokáció, closure-létrehozás, `map`/`filter`.
- Formázás és lint: Biome.

## Assetek

- A recept az igazság: a modellen paraméterátírással változtass, ne a `.blend` kézi szerkesztésével.
- Az `assets-src/blend/adopted` fájlokat és a kézi tulajdonú részeket soha ne írd felül; ütközésnél állj meg, és kérdezz.
- A Blender 5.x animációs API-ja csak a `hvart/anim/writer.py`, az export csak a `hvart/export.py` fájlban legyen.
- Generálás után nézd meg az előnézeti képlapot, mielőtt megmutatod.

## Parancsok

Az M0-02 lépéstől érvényesek:

| Parancs | Mire |
| --- | --- |
| `pnpm dev` | Fejlesztői szerver |
| `pnpm lint` / `pnpm format` | Biome |
| `pnpm typecheck` | TypeScript, a `domain` külön konfigurációval |
| `pnpm test` | Vitest: egység-, forgatókönyv-, architektúra- és asset-tesztek |
| `pnpm test:e2e` | Playwright füstteszt |
| `pnpm build` | Éles build |
| `pnpm assets:doctor` / `assets:gen` / `assets:build` / `assets:check` | Asset-pipeline (lásd ASSETS.md) |

Debug útvonalak: `/?debug` (időgyorsító, teljesítménykijelző), `/?spike=crowd…` (mérőjelenet), `/?viewer=<asset>` (asset-nézegető).

## Biztonság

A repó publikus: kulcs, jelszó, személyes adat nem kerülhet bele.
