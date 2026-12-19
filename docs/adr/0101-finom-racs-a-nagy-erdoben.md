# ADR-0101: Finom rács a nagy erdőben, kölcsönzött régiókkal

- **Állapot:** Elfogadva
- **Dátum:** 2026-12-19

## Kontextus

Az [ADR-0099](0099-rovarok-a-nagy-erdoben.md) után a nagy erdőben a hangyák a 10 cm-es durva rácson járnak. Cellaközéptől cellaközépig lépnek, ezért a kisebb köveken és a rönkök végén néha átvágnak. A 2 m-es erdő szélén a kijáratnál kb. 6 cm-t ugranak, mert a két rács kijárati cellái nem esnek egybe.

Az [ADR-0095](0095-20-meteres-erdo-merese.md) mérése szerint egy 50 cm-es régió 5 mm-es rácsa a mezejével együtt kb. 1 ms alatt betölthető. A tulajdonos (2026-12-19) a teljes finom rácsot választotta a durva rács pontosítása helyett.

## Döntés

- **Kölcsönzött rácsok (`FineForest`):** 24 darab 5 mm-es rács (`FineForestNav`, régiónként 100 × 100 cella).
  - Egy rácsot az a 50 cm-es régió kap meg, ahová egy hangya indul: felderítési pont, élelem, rovar.
  - A régió addig tartja a rácsot, amíg hangya áll rajta vagy oda tart. Ha 5 kerti percig egyik sem, a rács felszabadul.
  - A rácsok előre készülnek, ezért a betöltés nem foglal memóriát. Mért ideje kb. 0,5 ms, egy teljes mező rajta kb. 0,4 ms.
- **Régiók:** a 24 rács saját navigációs régió a durva rács után, a világ utolsó régiói. Hogy egy hangya a nagy erdőben van-e, azt ezért egy egyszerű összehasonlítás mondja meg (`inFar`, `onGround`).
- **Célok:** a `RouteFollower` a durva rácsra adott célt áthelyezi a régió finom rácsára (`GoalRefiner`), ha tudja.
  - Durva marad a cél, ha mind a 24 rács foglalt, vagy ha a célcella olyan zugban van, ahová a durva rácsról nem vezet út.
  - A rovarok továbbra is a durva rácson járnak.
- **Átjárók (`SubRegions`):** egy kölcsönzött régióba csak a durva rácsról lehet be- és kilépni, a régió szélén álló durva cellák közepén.
  - Ott a durva cella közepe egy finom cellára esik, ezért a hangya nem ugrik.
  - Belépéskor az az átjáró nyer, amelyen át a legrövidebb az út a hangyától a célig. Kilépéskor az, amelyen át a legrövidebb a következő célig.
  - A régión már bent álló hangya a talpa alatti finom cellára lép.
  - Az átjárók a rács összefüggő részeit (`componentOf`) is figyelik, ezért a hangya nem kerül olyan részbe, ahonnan nem éri el a célját.
- **Kijárat a 2 m-es erdőből:** a durva rács a 2 m-es erdő szélén belül, kijáratonként egy cellát megnyit. A finom átjáró ennek a cellának a közepén van, így ott sincs ugrás. Ha a cella közepe foglalt, a kijárat a szél mentén legfeljebb két cellát arrébb kerül.
- **Mentés (51-es séma):** a munka (`world.labor.fine`) rácsonként menti, melyik régiót tartja és mikor használták utoljára. Betöltéskor a rácsok a hangyák előtt állnak vissza, így a betöltött játék lépésről lépésre ugyanúgy megy tovább. A `v50ToV51` migráció üres listát ad: a régi mentés hangyái mind a durva rácson vannak.

## Következmények

- Ha egy hangya csak átmegy egy betöltött régión, és a célja máshol van, a durva rácson halad. Kerülgetni ott kezd, ahol a célja is van.
- 24-nél több régióban egyszerre járó hangya a durva rácson marad. Ez kb. 300 dolgozónál, sok felderítővel fordulhat elő.
- A rácsok mezői kb. 3 MB memóriát foglalnak (24 × 6 mező × 20 KB).
- A távolléti labor nem használ finom rácsot. A visszaültetett hangyák a durva rácsra kerülnek, a régiók 5 perc után felszabadulnak.
- A pók továbbra is csak a 2 m-es erdőben vadászik.
