# Hangyavilág

Asztali böngészőre szánt, telepíthető (PWA) játék: valós időben gondozott, aranyos low-poly 3D hangyakolónia egy íróasztalon álló üvegfarmban. A hangyák maguk ássák a fészküket, a kolónia akkor is él, amikor a játék zárva van, és az MVP után hangyaként is bejárhatod a járatokat.

**Állapot:** M0 – alapok és mérések. Kész az eszközlánc, a szimulációs mag és az alkalmazásváz (HUD-váz, debug panel a `/?debug` címen); a 3D farm még nincs.

## Dokumentáció

- [Játékterv](docs/PLAN.md): játékmenet, döntések, kockázatok
- [Architektúra](docs/ARCHITECTURE.md): MVC rétegek, szimuláció, mentés, teljesítménykeret
- [Assetek és renderelés](docs/ASSETS.md): szkriptelt Blender-pipeline, hangyamodell, tömegrajzolás
- [Ütemterv](docs/MILESTONES.md): 41 lépés az MVP-ig
- [Döntésnapló](docs/adr/README.md)

## Technológia

TypeScript 7 · Vite 8 · React 19 (felület) · three.js (3D, WebGPU WebGL2-visszaeséssel) · Vitest · Playwright · Biome · IndexedDB · Blender 5.3 (szkriptelt assetek)

## Futtatás

Kell hozzá Node 22.12+ és pnpm.

```bash
pnpm install
```

```bash
pnpm dev
```

Minden ellenőrzés egyben (lint, típusok, tesztek, build):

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

## Jogok

Minden jog fenntartva. A kód megtekinthető, de licenc hiányában nem használható fel.
