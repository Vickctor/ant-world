# ADR-0163: A hangyák ahhoz érnek hozzá, amit esznek

- **Állapot:** Elfogadva
- **Dátum:** 2026-12-30

## Kontextus

A tulajdonos jelezte, hogy a tócsából ivó hangyák messze állnak a víztől, és közelről sem látszik, hogy esznek. Három oka volt:

- A modell egy kör szélére állította a hangyát, a rajzolt tócsa viszont szabálytalan (irányonként 9–16 mm), és a nézet a fogyással kisebbre is rajzolta. A modell köre nem zsugorodott vele.
- A rágó hegye csak 1,6 mm-rel van a hangya közepe előtt, a megállóhely ennél 1 mm-rel kijjebb esett.
- Falatvágás közben a hangya az álló klipet játszotta.

## Döntés

- **A rajzolt körvonal a mérce.** Az asset-pipeline minden élelemmodell körvonalát kiméri a hangya fejmagasságában, 24 irányban és hat méretben (`src/content/foodOutlines.gen.ts`). A modell (`foodRim`) és a nézet ugyanazzal a mérettel (`drawnSize`) számol, így a kettő fogyás közben is egyezik. Az `assets:check` szól, ha a körvonal elavult.
- **Helyek körben (`FoodPlaces`).** Minden hangyának van egy kedvelt oldala; a közeli oldalra érkezik, és a perem mentén a hozzá legközelebbi szabad helyig sétál. Ha minden hely foglalt, közelebb állnak egymáshoz. A mentésbe semmi nem kerül: a hely abból adódik, hol áll a hangya.
- **Két új klip a dolgozónak:** `bite` (három harapás, majd rángatás) és `drink` (lehajtott fej, szürcsölés, pumpáló potroh). Ivás közben a potroh fokozatosan telik. Az, hogy egy élelem folyik-e, a `carry` mezőjéből jön.
- **A nagy gyümölcs és termés kicsit a talajba süpped,** hogy a hangya az oldalát elérje, és ne tűnjön el alatta. A tócsa a talajt követi, így emelkedő nem takarja a partját.
- **Levéltetűnél** a fejő hangya egy valóban ott ülő tetű mellé megy, és felé fordul (`AphidPlaces`).

## Következmények

- A séma nem változik, a régi mentések betöltődnek. Az egy falathoz szükséges idő és az egyszerre evők száma sem változott.
- Új élelemmodellnél az `assets:build` a körvonalat is újraírja; a generált fájlt commitolni kell.
- A darab a megmaradt mennyiséggel arányosan zsugorodik, legfeljebb az eredeti méret 30%-áig.

## Elvetett lehetőségek

- **Kisebb sugár a balansztáblában:** a szabálytalan alakoknál továbbra is rés vagy átfedés lenne.
- **Harapásnyomok a modellen:** minden fajtához külön modell kellene, a zsugorodás már mutatja a fogyást.
