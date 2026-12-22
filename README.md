# Hangyavilág

[![Játék indítása](docs/images/play.svg)](https://vickctor.github.io/ant-world/)

Asztali böngészőben fut, telepítés nélkül. A kolónia a böngésződben tárolódik: a webhelyadatok törlése ezt is törli, ezért időnként mentsd fájlba (Beállítások → Mentések).

Asztali böngészőre szánt, telepíthető (PWA) játék: aranyos low-poly 3D hangyakolónia egy kertfoltban, a gyep szélén. Te vagy a kolónia akarata: eldöntöd, mire fordítsák az erejüket a hangyák, hol gyűjtsenek, hova ássanak, és hogyan vészeljék át a telet. Az élelem és az időjárás magától jön, az évszakok a valós naptárt követik, a föld alatti fészek egy metszetben látszik, és a kolónia akkor is él, amikor a játék zárva van. Az MVP után hangyaként is bejárhatod a kertet és a járatokat.

**Állapot:** MS, stratégia. Kész a kert valós idővel és időjárással, a fészekszelet, a gyűjtés, a levéltetvek, a fiókák és a királynő, a terepnapló, a fejlesztések, az ásás és a kamrajelölés, a gyorsítható idő, az irányítható osztagok és az élő rovarok. A hátralévő lépések az [ütemtervben](docs/MILESTONES.md) vannak.

## Dokumentáció

- [Játékterv](docs/PLAN.md): játékmenet, döntések, kockázatok
- [Architektúra](docs/ARCHITECTURE.md): MVC rétegek, szimuláció, mentés, teljesítménykeret
- [Assetek és renderelés](docs/ASSETS.md): szkriptelt Blender-pipeline, hangyamodell, tömegrajzolás
- [Ütemterv](docs/MILESTONES.md): a lépések az MVP-ig, és hogy hol tartunk
- [Unreal-változat terve](docs/UNREAL.md): fotorealisztikus nézet a meglévő mag fölött (elhalasztva; előbb a `/?sample=realistic` mintajelenet dönt)
- [Döntésnapló](docs/adr/README.md)

## Technológia

TypeScript 7 · Vite 8 · React 19 (felület) · three.js (3D, WebGPU WebGL2-visszaeséssel) · Vitest · Playwright · Biome · IndexedDB · Blender 5.3 (szkriptelt assetek)

## Futtatás

Kell hozzá Node 22.18+ és pnpm. A modellek újragenerálásához Blender 5.3 is (`brew install --cask blender`); a játék futtatásához nem kell, mert a nyers kimenet a repóban van.

```bash
pnpm install
```

```bash
pnpm dev
```

Minden ellenőrzés egyben (lint, típusok, tesztek, assetek, build):

```bash
pnpm check
```

A böngészős füstteszthez egyszer telepíteni kell a Playwright Chromiumát:

```bash
pnpm exec playwright install chromium
```

```bash
pnpm test:e2e
```

A modellek a `http://localhost:5173/?viewer=props` címen nézhetők meg. Újragenerálásuk Blenderrel:

```bash
pnpm assets:doctor
```

```bash
pnpm assets:gen
```

## Jogok

Minden jog fenntartva. A kód megtekinthető, de licenc hiányában nem használható fel.
