# ADR-0151: Olcsóbb alacsony szint

- **Állapot:** Elfogadva (a tulajdonos kérésére; a számok Claude javaslatai)
- **Dátum:** 2026-12-25

## Kontextus

Gyenge laptopon az alacsony szint is lassú volt. A mérés szerint ([ADR-0150](0150-gyenge-gepek.md)) az idő nagy részét a képpontok színezése viszi: egy növény vagy kavics képpontja kilenc textúraolvasást végzett csak a szemcséjéhez, a kéreg és a talaj zajt is számolt. A talaj és az aljnövényzet egy-egy nagy háló volt, ezért a képen kívüli részük is a videokártyára került.

## Döntés

- **Egyszerűbb anyagok az alacsony szinten:** a talaj a beolvasott földnek csak a színét kapja (domborzat, érdesség és vízfilm nélkül), a növények, kövek és fák szemcse és moha nélkül rajzolódnak.
- **A konzol mögötti rész nem rajzolódik**, ha nincs utóeffekt (1080p-n a vászon 23%-a). Hangya-módban a teljes vászon igen.
- **Minden szinten:** a talaj és az aljnövényzet közös csúcsokat használó csempékből áll (`tilesOf`; 40 cm, 50 cm, illetve 10 m), és a talaj a többi tömör dolog után rajzolódik, így amit takarnak, az nem kerül semmibe.
- **Ritkább aljnövényzet az alacsony szinten:** minden harmadik zöld levél kimarad, a többi 20%-kal szélesebb; a levelek, szárak és virágközepek durvább alakúak. Kb. 85 ezer háromszöggel kevesebb (−28%). Minden növény a helyén marad, a szilárd dolgok (kő, gally, moha) alakja nem változik, mert a játékos hangyája azokon jár.

## Mérés

Apple M5 Pro, Chrome, WebGL 2, 1080p-s ablak, egy rajzolás ideje ms-ban:

| Szint | Tisztás | Közelről | Erdő | Teljes erdő | Fészek |
| --- | --- | --- | --- | --- | --- |
| Alacsony, előtte | 1,47 | 0,66 | 1,60 | 0,87 | 0,23 |
| Alacsony, utána | 0,80 | 0,43 | 1,14 | 0,72 | 0,20 |
| Közepes, előtte | 6,31 | – | 3,71 | 5,07 | – |
| Közepes, utána | 6,24 | – | 3,02 | 2,95 | – |

Az „előtte” már az ADR-0150 képpontkeretével értendő; anélkül az alacsony szint a tisztáson 2,2 ms volt. WebGPU-n a tisztás 1,34-ről 0,75 ms-ra csökkent (kisebb csempékkel mérve).

## Következmények

- A rajzhívások száma nő (a tisztáson 27-ről 62-re, a teljes erdőnél 98-ról 162-re).
- Gyenge gépen nem mértük; az arányok ott eltérhetnek.

## Elvetett lehetőségek

- **Egész növények elhagyása:** a száruk a játékos hangyájának útjában áll, a virágok és páfrányok pedig kattinthatók; láthatatlan akadály vagy üres kattintás maradna utánuk.
- **25 cm-es csempék:** ugyanolyan gyors, de a teljes erdőnél 279 rajzhívás.
