# ADR-0179: Egy szám egy jelentéssel: készletek, fejlesztések, küldetések

- **Állapot:** Elfogadva
- **Dátum:** 2027-01-01

## Kontextus

A tulajdonos jelezte, hogy több panel ellentmondásosnak tűnik:

- A konzol sávja azt mutatta, hány napra elég az étel, a „Fészek” lap sávja pedig azt, mennyire van tele a kamra. Mindkettő „cukor, százalék” volt, két különböző számmal.
- A fejlesztés „Elkezdhető” volt akkor is, ha nem volt rá pont vagy alapanyag, és nem látszott, miből lesz pont.
- A „két osztag kint 10 percig” küldetés az őrhelyeket nem számolta, és a legrövidebb megszakítás is nullázta az időt.
- A farkaspók közelről beleolvadt a talajba.

## Döntés

- **Készlet:** ételről százalékot és sávot csak a konzol mutat (meddig elég). A fészekben mindenhol mg áll, és az, hogy mennyi fér még el. A tele kamra csak akkor kap figyelmeztetést, ha az egész fészekben kevés a hely.
- **Fejlesztés:** „Elkezdhető” csak az, aminek minden feltétele, pontja és alapanyaga megvan; a többinél az első hiányzó dolog áll. Az oldal tetején látszik, mi kezdhető el most, és miből szerezhető pont.
- **Küldetés:** kint lévő csoport az osztag és a jelölt őrhely is, ha van ott hangya; a bejárat őrsége nem. Megszakadáskor az idő megáll, és onnan folytatódik. Az aranyos futrinka is számít a futóbogaras küldetésbe.
- **Farkaspók:** pirosan lüktető gyűrű van körülötte, és a tűje közelről sem halványul el. Hangyaszemből egyik sem látszik.

A mentési séma nem változik: a megállított idő a küldetés meglévő `count` és `since` mezőjében fér el.

## Következmények

- Új panelen ételhez csak mg vagy „meddig elég” írható, kamratelítettség százalékban nem.
- Az időhöz kötött küldetések könnyebbek, mert nem kell egyben teljesíteni őket.

## Elvetett lehetőségek

- Mindkét sáv megtartása jobb felirattal: a két százalék így is összekeverhető.
- Külön küldetés az őrhelyekre: a játékos ugyanazt érti „őrségen”, ezért egy szabály jobb.
