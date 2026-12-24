# ADR-0134: Téli események, penész és karantén

- **Állapot:** Javaslat (a döntéseket és a számokat Claude javasolta, a tulajdonos még nem nézte át)
- **Dátum:** 2026-12-23

## Kontextus

Az M10-03 a telet teszi eseményessé, és a túl nedves vagy szemetes fészeknek következményt ad.

## Döntés

- **Téli esemény:** télen a mesélő lakoma helyett olvadásos napot, fagyhullámot vagy olvadékvizet hoz (6 kerti óra). Olvadáskor a fogyasztás ×1,3; fagyban nyitott bejáratnál ×1,25, lezártnál ×1,05; az olvadékvíz esőként nedvesíti a talajt, nyitott bejáratnál be is folyik.
- **Penész:** elázott kamrában (nedvesség ≥ 0,8) vagy felgyűlt hulladéknál (≥ 0,8 mg hangyánként, de legalább 25 mg) indul, logisztikusan nő, és a fehérjekészletből táplálkozik. A hulladék része, ezért a takarítók hordják ki, élőben és távollétben egyformán.
- **Karantén:** kapcsoló; a penész fele olyan gyorsan terjed, a kolónia 10%-kal lassabban jár ([ADR-0074](0074-hangyaev-evszakok-elore-es-az-elemzes-iranyai.md); Stroeymeyt és mtsai., 2018 egyszerűsítése).
- A penész a készletkamra padlóján zöldesfehér csomókként látszik (kódból rajzolt, nem Blender-asset).
- Mentés: 63-as séma (`mouldMg`, `quarantine`, `story.winter`).

## Következmények

- A penész nem öl hangyát vagy fiókát; az ára a megevett fehérje.
- A karanténba vonulás nem látszik külön a hangyákon.
