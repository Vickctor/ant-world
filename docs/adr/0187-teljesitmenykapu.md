# ADR-0187: Teljesítménykapu: a fokozatok maradnak, három böngésző

- **Állapot:** Javaslat (a gyenge gépes mérés a tulajdonosé)
- **Dátum:** 2027-01-01

## Kontextus

Az M11-04 a minőségi fokozatok véglegesítését, a valódi gyenge gépes mérést, valamint a Safari és a Firefox próbáját kéri. Gyenge gép nincs kéznél.

## Mért számok

Apple M5 Pro, Chrome, 1080p, 300 hangya; a tíz nézet legrosszabbika, képkockaidő ms-ban (átlag / p95). A lassított körben a processzor négyszer lassabb, a videokártya nem.

| Fokozat | Teljes sebesség | 4× lassabb processzor | GPU, teljes sebesség |
| --- | --- | --- | --- |
| alacsony | 1,2 / 1,5 | 3,0 / 4,4 | ≤ 1,3 |
| egyszerű | 1,2 / 2,6 | 3,6 / 6,0 | ≤ 1,4 |
| közepes | 5,7 / 7,4 | 7,2 / 9,2 | ≤ 5,7 |
| magas | 8,5 / 9,8 | 7,6 / 12,3 | ≤ 8,6 |

A 60 kép/s kerete 16,7 ms. Safari motorja (WebGPU): 60 kép/s, a böngésző felső határa. Firefox 150 (WebGL 2): 110 fölött. Mindkettő közepes fokozaton, hibaüzenet nélkül.

## Döntés

- A négy fokozat és a `PerfGovernor` küszöbei **nem változnak**.
- A processzor négyszeres lassítás mellett is belefér. Gyenge gépen a videokártya a szűk keresztmetszet: egy háromszor lassabb kártyán a közepes már nem éri el a 60 kép/s-ot. Ilyenkor a `PerfGovernor` lép vissza az egyszerűre, amelynek a GPU-ideje a közepes negyede.
- `pnpm test:browsers`: a telepített Firefox és Safari motorja helyben, a CI-n kívül. `HV_CPU=4 pnpm test:perf`: a lassított kör.

## Következmények

- A valódi gyenge gép mérése nyitott, az M11-06 átvételéhez tartozik. A Beállítások visszajelzése minden számot kiír hozzá.

## Elvetett lehetőségek

- **Alacsonyabb alapfokozat találgatásból:** a jó gépeken rontaná a képet, a gyengén a `PerfGovernor` úgyis lép.
- **A Safari saját vezérlése (`safaridriver`):** a gép biztonsági beállítását kellene átírni hozzá.
