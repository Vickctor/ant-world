# ADR-0102: Kapcsolható tetűevés, cukor- és fehérjejelölés, Építmények lap

- **Állapot:** Elfogadva
- **Dátum:** 2026-12-21

## Kontextus

Az élő játékban a Levéltetű-gondozásra beosztott 5 hangyából 0 dolgozott. Az ok: a mézharmat a modellben tiszta cukor (`food.ts`, Fischer et al. 2005), és amikor a cukor eléri a készletkamra helyének 95%-át (`StoreRoom.closed`, ADR-0056), a fejésnek 0 helye marad. A fejők ilyenkor a fészek körül keresgélnek, a sor pedig csak annyit írt: „5 keres”. A tulajdonos úgy tudta, hogy a fejés fehérjét is ad, és épp fehérjehiány volt (31%, 53 lárva).

A valóságban a Lasius-hangyák időnként megeszik a tetveik egy részét (Pontin 1958; Offenberg 2001). Offenberg kísérletében a *Lasius niger* nagyjából nyolcszor annyi *Aphis fabae* tetvet evett meg, ha más cukorforrása is volt. Ha viszont más zsákmányt kapott, az nem változtatott az evésen, vagyis a fehérjehiány a kísérletben nem növelte.

A kamrák kijelölése a Kolónia lapon, a tetűistálló és a kamrás fejlesztések a fejlesztési fában vannak, az M8 építményei pedig még sehol. Ami épül, nincs egy helyen.

## Döntés

A tulajdonos döntése (2026-12-21), egy lépésben (M5-02h):

1. **Kapcsolható tetűevés.** A Beosztás Levéltetű-gondozás sorában egy kapcsoló van, ami az egész kolóniára vonatkozik, és alapból ki van kapcsolva. Régi mentésben és új játékban is kikapcsolva indul. Bekapcsolva a fejők akkor visznek haza tetvet, ha a fehérjemérő a „gondot okoz” szint alatt van (35%, a HUD piros jelzése), és csak abból a telepből, amelyen 40-nél több tetű él (egy pitypang legfeljebb 60-at tart). Egy út egy tetű. A telep logisztikusan újra gyarapszik.
   - Egy tetű kb. 0,2 mg (vegyes korú telep, becslés), ennek ötöde fehérje, mint a játék rovarjainál: **0,04 mg fehérje tetűnként**. Ez szerény segítség: a 40 fölötti rész kb. 5 tetűt nő naponta egy növényen, a kezdeti fölösleg (20 tetű) kb. 0,8 mg.
   - Élőben a tetvet a hangya a rágójában viszi haza (ugyanaz a látvány, mint a tetűhordásnál, ADR-0052). Távollétben (`AwayWork`) a fejők idejéből előbb a tetűutak mennek, a maradék fej. A szabály mindkét helyen ugyanaz (`AphidPrey`).
   - Ha a cukorkamra tele van, de evésre van ok, a fejés munkája nyitva marad.
   - A biológiától eltérünk: Offenberg szerint a cukorbőség vált ki tetűevést, nem a fehérjehiány. A tulajdonos a fehérjehiányhoz kötötte, mert a játékosnak ez a vészmegoldás.
2. **A sor megmondja, miért állnak a fejők:** „0 dolgozik, 5 vár: tele a cukorkamra”. A súgó szerint a mézharmat cukor.
3. **Cukor- és fehérjejelölés** a HUD mérőinek ikonjaival és szóval az élelem-, a rovar- és a növénykártyán (telepkártyán). A növénykártya kiírja: „a mézharmat cukor”, és bekapcsolt tetűevésnél azt is, hogy a fölöslegből fehérjének is visznek.
4. **Új alsó lap: Építmények.**
   - Kamrák: a fióka-, készlet- és telelőkamra kijelölése, átkerül a Kolónia lapról.
   - Szabad ásás és a kihordott föld.
   - A tetűistálló és a fa építményszerű fejlesztései (Napkamra, Mély telelőkamra, Hulladékkamra, Párás fiókakamra, Tágasabb kamrák) ugyanazokkal a fejlesztésekkel (pont, szintek). A fában is megmaradnak, és a lapról is indíthatók.
   - Az M8 építményei (fedett út, védősánc, előretolt raktár, második bejárat) zárt kártyaként látszanak.
5. **Séma 52:** a játékos beosztása (`directives`) megkapja az `eatAphids` jelzőt; a régi mentésekben ez `false`.

## Következmények

- A fejők üresjárata érthető, és a játékosnak van eszköze a fehérjehiányra.
- A tetűevés csökkenti a telep mézharmatát, amíg 40 fölött eszik belőle. Az alapállás miatt a kalibráció és az egyensúly nem változik.
- A Kolónia lap rövidebb lesz, mert csak a beosztás és a kerti jelölések maradnak rajta. Az e2e tesztek a kamraeszközt az Építmények lapon keresik.
- Az M8 lépései a saját kártyájukat nyitják ki ezen a lapon.

## Elvetett lehetőségek

- **A mézharmatban aminosav is legyen:** csak nyomokban van benne, ezért nem oldaná meg a fehérjehiányt, és elfedné, hogy a fejés cukorforrás.
- **Telepenkénti kapcsoló:** több kattintás, és kevés a telep. A tulajdonos az egész kolóniás kapcsolót választotta.
- **A tetűistálló kivétele a fából:** elvetve, mert átírná az ADR-0094 fáját és a mentést. Két helyen ugyanaz a fejlesztés látszik.
