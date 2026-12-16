# ADR-0072: Az ellenfelek nehézsége és az osztag esélye a kertben

- **Állapot:** Elfogadva (MS-09b)
- **Dátum:** 2026-12-16

## Kontextus

A vadászat esélyét ([ADR-0066](0066-vadaszat-osztagokkal.md)) eddig csak az új osztag tervezője és a már elküldött osztag kártyája mutatta. Aki kijelölt osztaggal egy rovarra mutatott, a kattintás előtt nem látta, mire vállalkozik. Az sem látszott, melyik rovar milyen kemény ellenfél.

A tulajdonos döntései (2026-12-16):

- kijelölt osztaggal egy rovarra mutatva **mondat és tanács** jelenik meg: mekkora az esély, és ha kevés, hány hangya kellene;
- a nehézséget **hangyarágók és egy becenév** jelölik, négy szinten;
- a jelölés **kattintásra** látszik, osztaggal és anélkül is; a kert egyébként nyugodt marad.

## Döntés

| Szint | Jel | Becenév | Rovar |
| --- | --- | --- | --- |
| könnyű | 1 rágó | Könnyű falat | hernyó, poloskalárva |
| közepes | 2 rágó | Kemény dió | kis futóbogár |
| nehéz | 3 rágó | Keserű ellenfél | katicalárva |
| félelmetes | 4 rágó | A kert réme | farkaspók |

- **A szint a fajta állandó tulajdonsága** (`HUNT_BALANCE.kinds[…].rank`), nem függ az osztagtól. Teszt őrzi, hogy sorrendje a kellő létszámét kövesse. A rágók száma szín nélkül is olvasható.
- **Az esély ugyanaz a becslés**, mint a csúszkánál (`huntOdds`), az osztag mostani létszámával. A tanácsolt létszám (`antsForGoodOdds`) az a legkisebb szám, amelytől a becslés „jó esély”. Csak „kevés” és „kockázatos” esélynél jelenik meg. A póknál a jó esély az elűzésre vonatkozik, ezért ott a mondat is ezt mondja.
- **Melyik rovar jelölt:** a kijelölt osztag zsákmánya, különben a tervezett vadászaté, különben az, amelyiknek a kártyája nyitva van. Ha az egér is ezen áll, a két címke egy lesz. A szint a rovar kártyáján is ott van.
- **A címke a rovarral mozog.** A `FoePresenter` mondja meg, mi áll rajta (legfeljebb 4 Hz, és azonnal, ha a mutató vagy a kijelölés változik). A helyét a `PreyLayer` képkockánként egy `ScreenAnchor`-on át adja, React-renderelés nélkül. A kattintást átengedi.
- **Álló egér:** a rovar elmegy az egér alól, ezért a `FoePointer` 0,2 másodpercenként újra megnézi, mi van alatta.

## Következmények

- Mentés, szimuláció és távollét nem változik; a séma marad.
- Új ellenfélnél (MS-12) a `rank` kitöltése kötelező.
- A tanács konkrét létszámot mond. Ez több, mint az ADR-0066 egyszavas becslése, de százalék továbbra sincs.

## Elvetett lehetőségek

- **Állandó jelölés minden rovaron**, és jelölés puszta rámutatásra: a tulajdonos a kattintást választotta.
- **Viaszpecsét vagy színes gyűrű a földön:** a tulajdonos a rágókat választotta; a gyűrű csak színnel különböztetne.
- **Az osztaghoz mért nehézség:** ugyanaz a rovar hol könnyű, hol nehéz lenne; ezt már az esély mondja meg.
