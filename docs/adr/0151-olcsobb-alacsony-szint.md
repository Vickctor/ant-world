# ADR-0151: Olcsóbb alacsony szint

- **Állapot:** Elfogadva (a tulajdonos kérésére; a számok Claude javaslatai)
- **Dátum:** 2026-12-25

## Kontextus

Gyenge laptopon az alacsony szint is lassú volt. A mérés szerint ([ADR-0150](0150-gyenge-gepek.md)) az idő nagy részét a képpontok színezése viszi: egy növény vagy kavics képpontja kilenc textúraolvasást végzett csak a szemcséjéhez, a kéreg és a talaj zajt is számolt. A talaj és az aljnövényzet egy-egy nagy háló volt, ezért a képen kívüli részük is a videokártyára került.

## Döntés

- **Egyszerűbb anyagok az alacsony szinten:** a talaj a beolvasott földnek csak a színét kapja (domborzat, érdesség és vízfilm nélkül), a növények, kövek és fák szemcse és moha nélkül rajzolódnak.
- **A konzol mögötti rész nem rajzolódik**, ha nincs utóeffekt (1080p-n a vászon 23%-a). Hangya-módban a teljes vászon igen.
- **Minden szinten:** a talaj és az aljnövényzet közös csúcsokat használó csempékből áll (`tilesOf`; 40 cm, 50 cm, illetve 10 m), és a talaj a többi tömör dolog után rajzolódik, így amit takarnak, az nem kerül semmibe.
- Az aljnövényzet sűrűsége nem változik: a fentiek után a ritkítás a látványból venne el.

## Mérés

Apple M5 Pro, Chrome, WebGL 2, 1080p-s ablak, egy rajzolás ideje ms-ban:

| Szint | Tisztás | Közelről | Erdő | Teljes erdő | Fészek |
| --- | --- | --- | --- | --- | --- |
| Alacsony, előtte | 1,47 | 0,66 | 1,60 | 0,87 | 0,23 |
| Alacsony, utána | 0,83 | 0,43 | 1,15 | 0,75 | 0,17 |
| Közepes, előtte | 6,31 | – | 3,71 | 5,07 | – |
| Közepes, utána | 6,24 | – | 3,02 | 2,95 | – |

Az „előtte” már az ADR-0150 képpontkeretével értendő; anélkül az alacsony szint a tisztáson 2,2 ms volt. WebGPU-n a tisztás 1,34-ről 0,75 ms-ra csökkent (kisebb csempékkel mérve).

## Következmények

- A rajzhívások száma nő (a tisztáson 27-ről 62-re, a teljes erdőnél 98-ról 162-re).
- Gyenge gépen nem mértük; az arányok ott eltérhetnek.

## Elvetett lehetőségek

- **25 cm-es csempék:** ugyanolyan gyors, de a teljes erdőnél 279 rajzhívás.
