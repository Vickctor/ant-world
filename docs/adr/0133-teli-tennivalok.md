# ADR-0133: Téli tennivalók

- **Állapot:** Javaslat (a döntéseket és a számokat Claude javasolta, a tulajdonos még nem nézte át)
- **Dátum:** 2026-12-23

## Kontextus

Az M10-02 a télre való felkészülést adja a játékos kezébe: telelőkamra, lezárt bejárat, adagolás és megőrzött készlet.

## Döntés

- **Telelőkamra:** a kamra lapján jelölhető ki (a kincskamra kivételével). Téli hidegben oda megy a dolgozó, a királynő és minden fióka. Jelölés nélkül a legmelegebb kamra marad, a korábbi szabályok szerint; a telelőnek ásott kamra a jelölt kamrához hasonlóan viselkedik.
- **Lezárás:** az ősszel vagy télen lezárt bejárat tavasszal magától kinyílik. A téli lezárás 10%-kal csökkenti a fogyasztást.
- **Adagolás** (`SetRation`): teljes / takarékos / szűk; étel ×1 / 0,8 / 0,6, peterakás ×1 / 0,6 / 0,25, járás ×1 / 0,95 / 0,85 (becslések). A vizet nem érinti.
- **Zárolt készlet:** ősszel és télen a többlet számításához megtartandó készlet a kétszerese.
- Mentés: 62-es séma (`ration`, `winterChoice`, a lezárásnál `forWinter`); a régi kolónia teljes adagot eszik, és nincs jelölt kamrája.

## Következmények

- Ősszel kevesebb fejlesztésre való többlet képződik.
- A szűk adag lassítja a kolónia növekedését; ez a játékos döntése, bármikor visszaállítható.
