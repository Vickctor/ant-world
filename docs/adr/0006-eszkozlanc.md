# ADR-0006: Eszközlánc

- **Állapot:** Elfogadva
- **Dátum:** 2026-12-12

## Kontextus

A cél a „legoptimálisabb infrastruktúra”: gyors fejlesztés, szigorú típusosság, kevés függőség és hosszú távon karbantartható eszközök. A verziókat 2026-12-12-én ellenőriztük; a telepítéskor újra megnézzük őket.

## Döntés

| Terület | Választás |
| --- | --- |
| Csomagkezelő | pnpm |
| Build | Vite 8 (Rolldown) |
| Nyelv | TypeScript 7 (natív fordító), `strict`, csak törölhető szintaxis |
| Lint és formázás | Biome 2 |
| Felület | React 19, zustand 5 (vanilla store-ok), CSS Modules, CSS-változós tokenek |
| 3D | three.js, pontos verzióra rögzítve (a renderer: [ADR-0007](0007-renderer-es-3d-reteg.md)) |
| Tesztek | Vitest 5, Playwright |
| Mentés | IndexedDB az `idb` csomaggal |
| PWA | vite-plugin-pwa (az M5-től) |
| Assetek | `@gltf-transform/core` és `cli`; Draco, KTX2 és gltfjsx nélkül |
| Worker | Natív module worker, `postMessage`, átadható pufferek; Comlink nélkül |

## Következmények

- A typescript-eslint nem fut TypeScript 7-en, ezért a lint Biome-mal megy; a típusalapú lintszabályok egy része így kimarad, ezt a szigorú `tsconfig` és az architektúra-teszt pótolja.
- A three.js pontos verzióra van rögzítve; frissítéskor az M0-05 mérőjelenet a regressziós teszt.
- Kevés futásidejű függőség: three, react, react-dom, zustand, idb.

## Elvetett lehetőségek

- **ESLint + typescript-eslint + Prettier:** a TypeScript 7 miatt csak egy régi TypeScript mellékpéldánnyal működne.
- **oxlint típusalapú szabályokkal:** ígéretes, de a formázója még béta; később újranézhető.
- **Comlink:** kényelmes, de a fejlesztése lelassult, és a típusos üzenetprotokoll elég.
- **gltfjsx:** két éve nem frissült, és React Three Fiber nélkül nincs rá szükség.
