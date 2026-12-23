# ADR-0086: Hadiköd a kertben, egyelőre vastag felhő nélkül

- **Állapot:** Elfogadva
- **Dátum:** 2026-12-18
- **Lépés:** M5-02b

## Kontextus

Az MS-04 ([ADR-0069](0069-felderites-es-rejtett-elelem.md)) óta a rég nem járt terepen halvány fátyol feküdt, a látott élelem és rovar pedig akkor is látszott, ha már senki nem volt mellette; a pók mindig látszott. A tulajdonos az Age of Empires mintájára valódi hadiködöt kért: előbb vastag köd a soha nem járt terepen, utána halvány köd ott, ahol most nem jár senki, alatta a statikus dolgok látszanak, a dinamikusak nem.

A tulajdonos döntései (2026-12-18):

- **Bejárt, de most nincs ott hangya:** halvány köd, a mostaninál kicsit erősebb. A statikus dolgok (talaj, fű, kövek, levelek, növények) látszanak, a dinamikusak (élelem, rovarok, levéltetvek, a pók) nem.
- **Mikor ül vissza:** kb. 5 kerti perccel azután, hogy az utolsó hangya elment.
- **A kolónia tudása nem változik:** az élelemről továbbra is csak felderítő hozhat hírt; amiről tud, az a ködben is látszik.
- **Kezdés:** a bejárat 10 cm-es köre ismert. Parancs vakon is adható.
- **A vastag felhő egyelőre kimarad.** Elkészült (gomolygó, mozgó, oldalról is tömör, kanyargó szélű felhő, alatta elrejtett fű és kövek), de szoftveres rajzolásnál nagyon lassított: a vadászat e2e tesztje 1,1 perc helyett 5 perc alatt sem futott le. A tulajdonos döntése: „hagyjuk a felhőt, egyelőre vegyük ki az egész játékból”. A nagy kert (M7) mérése után térhet vissza, olcsóbb formában.

## Döntés

- **`GardenSight`:** a `walked` tömb jelentése bővül, séma nélkül.
  - 1 alatti érték: a négyzet még nincs bejárva. Élőben 0; távollétben a felderítés haladása (0 … 1, egy átlagos megtalálási idő alatt telik meg, lépésmérettől függetlenül).
  - Legalább 1: az utolsó bejárás kerti ideje, mint eddig. Az `explored(k)`, az `inSight(k, now)` és a `squareAt(x, z)` innen olvas.
  - A `clearness` 0 a bejáratlan négyzeten, és a `clearMs` (5 kerti perc) után a `fadeMs` (6 perc) alatt halványul. A bejártak kora távollétben legfeljebb `awayAgeMs` (8 óra).
  - Az `isShown` a pókot sem mutatja kivétel nélkül; a riasztás továbbra is megnevezi. **Módosítva (2026-12-23):** a pók újra mindig látszik, a ködben is. A figyelmeztetés „Megmutatom” gombja különben nem tudta hova vinni a kamerát, és a játékos azt látta, hogy a gomb nem működik.
- **`SightAnswers`:** a `Food` a most látott és a kolónia által ismert élelmet adja; az `Aphids` telepenként `seen` jelzőt kap a növény töve alapján. A `Sight` válasz `explored` mezője a felhő visszatéréséig nem rajzol semmit.
- **Nézet:** a `GardenVeil` ereje 0,34-ről 0,45-re nőtt; a levéltetvek és a petéik csak `known && seen` esetén látszanak.
- **Debug:** a hívott rovart (`DebugCallPrey`) a kolónia látja, hogy a fejlesztő és a teszt rákattinthasson.

## Következmények

- A mentés sémája nem változik; az arany mentések mind betöltődnek, a bejárt négyzeteik bejártak maradnak (teszt). A sight előtti mentések kertje egészen bejárt.
- A szabályok továbbra sem olvassák a `GardenSight`-ot; a köd csak a nézetet és a lekérdezéseket érinti.
- A rovarok és a pók felbukkanása most a hangyák jelenlététől függ.
- A vastag felhő tanulsága a nagy kerthez: átlátszó, egymásra rakott rétegek az egész kert fölött szoftveres rajzolásnál túl drágák; ha visszatér, csak a bejáratlan csempéken, kevés réteggel vagy kisebb felbontásban rajzolódjon.
