# Hangyavilág

Asztali böngészőre szánt, telepíthető (PWA) játék: valós időben gondozott, aranyos low-poly 3D hangyakolónia egy íróasztalon álló üvegfarmban. A hangyák maguk ássák a fészküket, a kolónia akkor is él, amikor a játék zárva van, és az MVP után hangyaként is bejárhatod a járatokat.

**Állapot:** tervezés kész, a fejlesztés az M0 mérföldkővel indul. Még nincs futtatható kód.

## Dokumentáció

- [Játékterv](docs/PLAN.md): játékmenet, döntések, kockázatok
- [Architektúra](docs/ARCHITECTURE.md): MVC rétegek, szimuláció, mentés, teljesítménykeret
- [Assetek és renderelés](docs/ASSETS.md): szkriptelt Blender-pipeline, hangyamodell, tömegrajzolás
- [Ütemterv](docs/MILESTONES.md): 41 lépés az MVP-ig
- [Döntésnapló](docs/adr/README.md)

## Technológia

TypeScript 7 · Vite 8 · React 19 (felület) · three.js (3D, WebGPU WebGL2-visszaeséssel) · Vitest · Playwright · Biome · IndexedDB · Blender 5.3 (szkriptelt assetek)

## Futtatás

Az M0-02 lépés után:

```bash
pnpm install
```

```bash
pnpm dev
```

## Jogok

Minden jog fenntartva. A kód megtekinthető, de licenc hiányában nem használható fel.
