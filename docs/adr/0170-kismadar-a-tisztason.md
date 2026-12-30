# ADR-0170: A kismadár kódból készül, a látogatásait nem mentjük

- **Állapot:** Elfogadva
- **Dátum:** 2026-12-30

## Kontextus

Az MV-01 ([ADR-0167](0167-eleven-erdo.md)) egy vörösbegyet hoz a tisztásra. A kamera egészen közel mehet hozzá, a hangyák 4 mm-esek, a madár 14 cm-es. Az MV-02-ben ugyanez a madár már eszik és veszélyes, ezért a modellnek tudnia kell, mikor hova csíp. A régi mentéseknek változatlanul be kell töltődniük.

## Döntés

- **A madár TypeScript-kódból épül**, nem Blenderből: egy csontvázas háló tollakkal, egy rajzolási hívással (`view3d/bird`, kb. 28 000 háromszög). A mozdulatai az idő tiszta függvényei (`BirdMoves`).
- **A látogatás seedelt húzás** a kert idejének 6 perces réseiből (`BirdVisits`), nappal, résenként 75% eséllyel. Az egész forgatókönyv (leszállás, ugrások, csípések, tollászkodás, elrepülés) egyszerre készül el a modellben (`BirdScript`). Nincs mit menteni, a sémaszám marad.
- **A nézet a szimulált időből rajzol**: szünetben a madár is áll, gyorsításkor ő is gyorsabb.
- **A kamera magától nem mozdul.** Ha a madár nincs a képen, a kép szélén kattintható jel mutatja, merre van.
- **A növények kinyílnak előtte**: a lyuk, amelyen át a kamera a nézett helyre lát, a közeli madárhoz igazodik.

## Következmények

- Az MV-02 ugyanazokra a csípésekre építhet, amelyeket a játékos lát.
- A madár élőben és távollétben ugyanakkor jön; a távolléti hatása az MV-02 dolga.
- A madár alakját a kódban kell módosítani, a Blender-pipeline nem látja.

## Elvetett lehetőségek

- **Blender-modell és kulcskockás animáció:** a csőrnek a modell által kijelölt pontot kell érnie, változó terepen; ezt kódból egyszerűbb pontosan tartani.
- **Mentett madárállapot:** új sémaszám és migráció lenne, játékbeli haszon nélkül.
