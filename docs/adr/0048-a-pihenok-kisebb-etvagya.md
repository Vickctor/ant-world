# ADR-0048: A pihenő tartalék a rendes adag 40%-át eszi

- **Állapot:** Elfogadva (M2-07g)
- **Dátum:** 2026-12-15

## Kontextus

Az [ADR-0046](0046-a-kolonia-teljes-munkamegosztasa.md) óta a játékos a kolónia egy részét pihenő tartaléknak állíthatja. A tulajdonos azt kérte, hogy a tartalék kevesebbet egyen és tovább éljen. A hosszabb élet már igaz (a kinti idő koptat, `outsideWear`); a kisebb étvágy ebben a lépésben jön. A tulajdonos döntése: a pihenők **60%-kal kevesebbet** esznek, mint a dolgozók.

A forrásokról:

- A fajadat dolgozónkénti fogyasztása (0,025 mg cukor naponta) a kolónia vegyes átlaga, nagyjából a nyugalmi anyagcsere kétszerese (Mason és mtsai. 2015 alapján becsülve, [ADR-0022](0022-keszletek-es-merok.md)). A nyugalmi érték ennek kb. 40–50%-a, ami közel áll a tulajdonos választásához.
- A tétlen dolgozók tartalékként viselkednek, és pótolják az elvesztett aktív dolgozókat (Charbonneau, Sasaki és Dornhaus 2017, *Temnothorax rugatulus*).
- Hogy a tétlen dolgozók anyagcseréje kisebb-e, arra a kolóniaszintű légzésmérések nem adnak egyértelmű választ. A 40% ezért **becslés**, és az adatfájl így is jelöli.

## Döntés

- **Fajadat:** `restingAppetite: 0.4` (`content/species/lasiusNiger.ts`): a pihenő dolgozó a rendes adag ennyiedét eszi. A `SpeciesProfile.colonyNeed` és a `dailyUse` egy `resting` számot is kap, és ennyi dolgozó adagjából levonja a 60%-ot.
- **Kik pihennek:** a tartalék aránya a dolgozókból, egész hangyákban, a beosztás szerint, amelyhez a kolónia most igazodik (egy döntési jegyzet eltolását is beleértve). Ha a tartalék kint segít (sürgős mérő vagy mozgósítás), senki nem pihen, és mindenki rendesen eszik. Az éjszaka vagy eső miatt bent tartott kinti dolgozók nem számítanak pihenőnek: ők a munkájukra várnak.
- **Egy helyen számolva:** a `RuleSystem` minden lépés elején megkérdezi a `ReserveCount`-ot, és a kolónián hagyja (`colony.restingWorkers`). A szám az állapotból jön, nem abból, mit csinálnak a hangyák, ezért élőben és távollétben ugyanaz, és a gazdaság (amely a munka előtt fut) nem marad le egy lépéssel. Nincs mentve: a következő lépés újra kiszámolja.
- **Szabályok:** a `Metabolism` (cukor, fehérje) és a `Hydration` (víz) a kisebb igénnyel számol.
- **Mérők:** a szint továbbra is a rendesen dolgozó kolónia fogyasztásához mér, így a csúszkák mozgatásától nem ugrik. A „kb. ennyi idő múlva fogy el” becslés (HUD, Statisztika) a valódi, kisebb fogyasztással számol. A teli készlet (kezdőkészlet, harmat, romlás) mércéje sem változik.
- **Felület:** a pihenés soránál a magyarázat kiegészül: „kevesebbet esznek”.

## Következmények

- Nagyobb tartalékkal a készletek tovább tartanak, de kevesebben dolgoznak; a játékosnak valódi választása van.
- A kalibráció (élő és távolléti fél óra) a tűrésen belül maradt, mert ugyanaz a szabály fut mindkettőben.
- Az `M2-09` kiegyensúlyozásnál a módok hetes görbéi már ezzel a fogyasztással készülnek.

## Elvetett lehetőségek

- **A ténylegesen pihenő hangyák száma (a hangyák feladatából):** élőben és távollétben eltérne, és egy lépéssel késne.
- **Az éjszaka bent tartottak is pihenőnek számítanak:** valószerű lenne, de a fogyasztás napszakonként ingadozna, és a becslés nehezebben érthető.
- **A mérő szintje is a kisebb fogyasztáshoz mér:** a csúszka mozgatására a mérő ugrana, holott a készlet nem változott.
