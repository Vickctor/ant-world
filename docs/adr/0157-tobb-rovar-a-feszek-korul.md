# ADR-0157: Több rovar a fészek körül

- **Állapot:** Elfogadva (a tulajdonos kérésére; a számok Claude javaslatai)
- **Dátum:** 2026-12-29

## Kontextus

Kevés a vadászható rovar. Időrésenként (75 kerti perc) egy jön, és a 2 × 2 m-es erdőben bárhol felbukkanhat, a hangyák viszont csak a fészek környékét járják. Mérve: 60 dolgozónál az idő 13–28%-ában látszott rovar, 10 dolgozónál 40 perc alatt egy sem.

## Döntés

- Minden időrés a saját rovarja mellé **két továbbit** hoz a fészek köré (`near`: a közepétől legfeljebb 24 cm-re, de nem a kupac mellé). Ha kijjebb kóborolnak, visszafordulnak.
- Csak a három szokásos fajta jön így: futóbogár, poloskalárva, hernyó. Katicalárva nem, hogy a levéltetvek ne fogyjanak jobban; ritka zsákmány sem, hogy ritka maradjon.
- Saját seedelt húzásból és saját azonosítókon (10–13) jönnek, a rés rovarjával együtt. A régi rovarok húzása nem változik, és a mentés sémája sem: egy régi kolóniánál a következő időréstől jönnek.
- Távollétben ott maradnak, ahol voltak, amíg el nem indulnak kifelé.
- Egyszerre 32 rovarnak van hely (eddig 16).
- A `HuntSystem` lépésenként egyszer nézi meg, harcol-e valaki; eddig minden rovarnál végigment az összes hangyán.

## Következmények

- 45 perces mérésekben, négy seeddel: 60 dolgozónál szinte mindig látszik rovar, átlagosan 2–6 egyszerre; 10 dolgozónál az idő 84–100%-ában.
- A vadászó játékos nyári hete az eddigi sávban marad (három seed). A teszt mostantól a legközelebbi rovarra vadászik.
- 72 óra távollét 300 dolgozóval 131 ms helyett 123 ms.
- A vadászatot ezután a szabad hangyák száma korlátozza: egy hernyóhoz kb. 8 kell.

## Elvetett lehetőségek

- **Rövidebb időrés:** a rovarok azonosítója és a mentett utolsó rés ehhez kötődik, a régi mentések elromlanának.
- **Tágabb kör** (30–40 cm): a rovarok nagy része a be nem járt részen maradt, feleannyi látszott.
