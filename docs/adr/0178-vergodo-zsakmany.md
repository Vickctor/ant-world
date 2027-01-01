# ADR-0178: Vergődő zsákmány, rángatott falat

- **Állapot:** Elfogadva
- **Dátum:** 2027-01-01

## Kontextus

A tulajdonos kérése: amikor a hangyák leterítenek egy rovart, vagy falatot vágnak, látszódjon, hogy rágnak és mozognak, és a préda is próbáljon szabadulni. Eddig a harcoló hangya a szelíd etető klipet játszotta, a lefogott rovar mozdulatlanul állt, az elejtett rovar egy pillanat alatt élettelen tetemmé vált, az élelem pedig meg sem moccant.

## Döntés

- **Új klip a dolgozónak (`fight`):** belekapaszkodik, kétszer hátrafeszül fejrázva, aztán újra harap, és a potrohát maga alá hajlítva savat fecskendez.
- **Új klip minden zsákmánynak (`struggle`):** a hatlábúak és a pók rúgnak és csavarodnak, az összegömbölyödött hernyó és pajor szétcsapja a végeit.
- **Rohamokban vergődik:** a friss rovar az idő 90%-ában, a kifulladt 35%-ában. A pillanatképet író `preySnapshot` az életerőből és az időből számolja, a mentésbe semmi nem kerül.
- **A falat enged a rántásnak (`FoodStir`):** a könnyű darab hol az egyik, hol a másik harapó hangya felé mozdul; a most elejtett rovar még öt másodpercig rángatózik. Csak nézet: a modellben az élelem nem mozdul el. Egyszerre legfeljebb hat, a kamerához közeli darab mozog, csak ezek kerülnek ki az összesütött hálóból.
- **A tetem úgy fekszik, ahogy a rovar állt.** Eddig az azonosítójából kapott irányt, így elejtéskor átugrott egy másikba.

## Következmények

- A séma nem változik, a régi mentések betöltődnek; a harc esélyei és hossza ugyanazok.
- Új zsákmányfajnak `struggle` klip is kell, az `assets:check` számon kéri.
- A „Csökkentett mozgás” beállítás az élelem rángását kikapcsolja.

## Elvetett lehetőségek

- **A darab valódi elmozdítása a modellben:** a hangyák helyei és az útvonalak is vele mozdulnának, mentendő állapottal.
- **Külön haldokló állapot a modellben:** a tetem azonnal élelem, ezt a látvány kedvéért nem érdemes késleltetni.
