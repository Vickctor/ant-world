# ADR-0062: Munkamegosztás egész hangyákkal, szabad hangyákból

- **Állapot:** Elfogadva (MS-01b, pontosítva: MS-01c; részben felülírja: [ADR-0026](0026-munkamegosztas-es-jelolesek.md), [ADR-0046](0046-a-kolonia-teljes-munkamegosztasa.md))
- **Dátum:** 2026-12-16

## Kontextus

A munkamegosztás százalékos csúszkáin az egyik mozgatása a többit is átállította, és kis kolóniában a százalékból nem látszott, hány hangyát jelent. A tulajdonos képernyőképén a gyűjtés 17% volt 0 hangyával, a levéltetű-gondozás 13% 2 hangyával. Ennek két oka volt:

- a gyűjtők és a gondozók felderítenek, amíg nincs ismert élelem vagy telep, és a panel ilyenkor a felderítőkhöz számolta őket;
- kevés hangyánál a kerekítés is torzított.

A tulajdonos döntései (2026-12-16):

- a hangyák darabszámmal oszthatók be, csak az elérhető létszámból; a többi munka magától nem változik;
- a be nem osztott hangyák szabadok: pihennek, és belőlük lehet beosztani;
- a beállítás dönti el, mivel osztasz: nyilakkal vagy beírva darabszámot (Shift: tízzel), vagy csúszkával százalékot; egyszerre csak az egyik látszik (pontosítva az MS-01c-ben: az MS-01b-ben mindkettő ott volt minden sorban, és a százalék csak a kijelzést váltotta);
- az újonnan kikelt dolgozók a beosztás arányában állnak be, a szabadokat is beleértve;
- ha dolgozók pusztulnak el, előbb a szabadok pótolják őket, utána a legnagyobb csoport fogy.

## Döntés

- **A `WorkShares` két táblát tart.** A `crew` az egész hangyák száma munkánként, a `ratio` a játékos legutóbbi beosztása, amelyet a növekedés követ. A szabad hangyák a `reserve` (a korábbi tartalék).
- **`AssignWorkers {kind, count}`** váltja a `SetWorkShares` parancsot. A modell a beosztott és a szabad hangyák összegénél vágja le a számot. A különbözet a szabadokhoz kerül vagy tőlük jön.
- **`CrewSystem`** másodpercenként a létszámhoz igazítja a beosztást (`fitCrew`). Növekedéskor egyesével, a Sainte-Laguë-osztók szerint oszt, így egy kikelt dolgozó soha nem vesz el hangyát más munkától. A hosszú távolléti lépés ugyanoda jut, mint a sok rövid. Veszteség után a `ratio` megmarad, ezért a visszanövő kolónia visszakapja a beosztását.
- **Az első kiosztás** (új játék, régi mentés) a legnagyobb maradék szerint történik. Az ásók a szabadok részéből kerülnek ki, legalább egy, hogy a többi munka létszáma ne függjön az ásástól.
- **Két vezérlés, egy modell.** A csúszka egy foka egy hangya, a felirata a kolónia százaléka. Így százalékban is csak olyan érték állítható be, amelyhez van egész hangya, és a csúszka is megáll a szabadok számánál.
- **A panel** nagy számmal a beosztottakat mutatja, mellette kicsiben, hogy most hányan dolgoznak. A munka nélküli gyűjtők és gondozók a saját sorukban „keres” felirattal látszanak.
- **Egyetlen gondozó is átviszi a tetveket.** Az új telep fejése csak akkor lesz munka, ha már nem kell több tetvet átvinni. Korábban az egyetlen gondozó az első áttett tetű mellett maradt.
- **Mentés:** 29-es séma, `directives.crew`. A `V28_TO_V29` `null`-t ír, és a betöltött kolónia az első lépésben számolja ki a létszámot.

## Mérés

Az alapág (MS-01) és ez a lépés, az alapértelmezett beosztással:

- `pnpm calibrate`: a távolléti és az élő gyűjtés aránya mindkettőn 1,029; a soronkénti értékek azonosak.
- `pnpm balance`: a hét végi létszám normál módban mindhárom seeden azonos (143, 154, 156), gyerekmódban 221 / 235 / 233 a korábbi 221 / 233 / 234 helyett.

## Következmények

- Egy 0-ra állított munka 0 marad, akármekkorára nő a kolónia.
- Nagy kolóniában a csúszka egy képpontja több hangyát jelent; a pontos szám a nyilas módban állítható.
- A sürgős helyzetben segítő hangyák ezentúl a szabadok; ha nincs szabad hangya, nincs, aki kimenjen.

## Elvetett lehetőségek

- **Százalék a modellben, darabszám a felületen:** a kerekítés miatt a beállított szám létszámváltozáskor elugrana.
- **Az újak mind szabadok lesznek:** gyorsan növő kolóniában folyton osztani kellene, és távollétben sokan tétlenek maradnának.
