# ADR-0184: Vezetett bevezető naplójegyzetekkel

- **Állapot:** Javaslat (a jegyzetek sorrendjét és szövegét Claude javasolta, a tulajdonos még nem nézte át)
- **Dátum:** 2027-01-01

## Kontextus

Az M11-01 olyan bevezetőt kér, amely a kezdő évszakhoz igazodik, két szövegszinten. A játék tele van lapokkal és parancsokkal, egy új játékos ma segítség nélkül kapja meg őket.

## Döntés

- **Egy jegyzet egyszerre**, bal felül, a küldetések helyén; a küldetések a bevezető után jelennek meg.
- **Öt kezdés:** nyár, alapítás, ősz, tél, tavasz (`src/content/guide.ts`); a játék fázisa és évszaka választ.
- **Semmit nem tart fel:** minden jegyzet átugorható, visszalapozható, az egész elrakható. A jegyzet észreveszi, ha a játékos megtette, amit kér, de nem lapoz helyette.
- **A kért gomb világít** (`data-guide` a dokumentumon); a „Kevesebb mozgás” mellett a keret áll.
- **A haladás a géphez tartozik**, nem a mentéshez (`DeviceSettings.guide`, `guideSeen`): a mentés sémája nem változik. Aki egyszer végigment rajta vagy elrakta, annál új kolóniánál nem indul újra magától; a Beállításokból elindítható.
- **Szövegszint:** gyerekmódban az egyszerű, máskülönben a részletes szöveg.

## Következmények

- Meglévő kolóniánál a bevezető nem jelenik meg magától.
- Az alapítás ideje továbbra is áll zárt játéknál; a már élő kolónia ideje a bevezető alatt is telik.
- Az M6-02 a nászrepülés jegyzetével egészíti ki.

## Elvetett lehetőségek

- A játék megállítása a jegyzetek alatt: a hangyák élete a legjobb bevezető.
- Haladás a mentésben: sémaváltás olyasmiért, ami a játékosé, nem a kolóniáé.
