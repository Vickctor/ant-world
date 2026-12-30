# ADR-0055: Fészeképítész és kamrajelölés

- **Állapot:** Elfogadva (M3-02)
- **Dátum:** 2026-12-16

## Kontextus

Az M3-01-ben a játékos téglalapot húzott a szeletben, és a hangyák kiásták. A kiásott üregnek nem volt szerepe. Ebben a lépésben a játékos kamrát jelöl egy céllal, és a kész kamrát a kolónia használja is. A tulajdonos döntései (2026-12-16):

- Cél, aztán egy kattintás: a játékos megmondja, mire lesz a kamra, és egy pontra kattint. A kamra alakját az építész tervezi.
- Három cél: fiókakamra, készletkamra, telelőkamra. A telelőnek az M4-ig nincs hatása. A felület egy rövid mondattal mondja meg, mire való.
- Célonként rögzített méret.
- A járat a legközelebbi meglévő üregtől indul.
- Rossz helyre nem jön létre jelölés, a játékos rövid indoklást kap. Az építész nem keres helyette másik helyet.
- Az M3-01 szabad téglalapja beolvad: a felületről eltűnik. A mentett téglalapokat még kiássák.
- Több azonos célú kamránál az újat is használja a kolónia.
- A kolónia csak javasol új kamrát, hírsorban. Ez az M3-02c férőhelyére épül, ezért külön lépés (M3-02d).

## Döntés

### Az építész

- Új parancs: `MarkChamber {purpose, x, y}` (a kattintott voxel). A `NestArchitect.box` a célból adja a méretet (fél szélesség × fél magasság, voxelben: fióka 6 × 3, készlet 6 × 2, telelő 5 × 2), a középpont a kattintás.
- A `NestArchitect.check` sorban ezt nézi, és az első hibával utasít el:
  1. a fészken kívül: `outside-nest`;
  2. kevesebb mint 3 voxel föld marad fölötte: `too-shallow`;
  3. már 6 jelölés vagy 16 zóna van: `too-many`;
  4. 2 voxelnél közelebb van egy üreghez vagy másik jelöléshez: `too-close`;
  5. a kamra több mint negyede kő: `stony`;
  6. a mennyezet nem bírná: `unstable`.
- A `StabilityRule` (`vaultHolds`) tiszta függvény: a kamra fölötti talajsor leggyengébb anyaga dönt. Egy anyag `maxSpanDry` voxelnyi lapos mennyezetet bír, a boltíves ennek 2,5-szeresét (`vaultFactor`). Így 13 voxel széles fiókakamra vályogba és agyagba ásható, homokba nem.
- A jelölés az M3-01 sorába kerül (`NestDigging`), `purpose` mezővel. A cél nélküli jelölés téglalap, a célos az abba írt ellipszis (`inMark`). A `DigPlan` ugyanúgy ássa: előbb a járatot a legközelebbi üregtől, aztán a kamrát.

### A kamrából zóna lesz

- Az új `NestZones` a fészek zónáinak egyetlen, csak bővülő listája: a tervrajz kamrái, utánuk a kiásottak. Egy zóna azonosítója a helye a listában, így a fiókák és a királynő zónái nem tolódnak el.
- Amikor egy célos jelölés elkészült, a `DigPlan` felveszi zónának, és a `NestZones` szól a követőinek:
  - a nedvességmezőnek (`addZoneCells`);
  - a fiókák helyének (`BroodSiting`): az új fiókakamra is jelölt, a meglévő nedvességszabály választ;
  - a fiókák lekérdezésének és a nézetnek: a szelet újraosztja a fiókakupacokat;
  - a hangyák helyeinek (`ZoneGrowth`): pihenőhely, raktár, dajkahelyek. A padló csak akkor járható, amikor a navigáció már látja a kiásott voxeleket, ezért a zóna addig vár, másodpercenként ellenőrizve.
- A készletkamrák padlója közös lista, az élelemhordók mindegyikbe visznek.

### Mentés

- 27-es séma, `V26_TO_V27`: a jelölések `purpose: null`-t kapnak, a `world.zones` a kiásott kamrák listája (üres). Az állapot-hash része.

### Felület

- A munkamegosztás panelen „Új kamra a fészekben”, három célgombbal. Bekapcsolva a kamra ellipszise követi az egeret, a kattintás kijelöli, Esc vagy a „Mégse” kilép.
- Az elutasítás oka a panelen látszik. A jelölések listája a kamra nevével mutatja a haladást.

### Közben javítva

- A `DigPlan` a már kész, de még a listán lévő helyhez tovább ásatta a járat sávját, amíg a következő másodpercben le nem került. Kész helyhez most nem tervez járatot.

## Következmények

- A kamra férőhelye és zsúfoltsága még nem számít: a fiókák a nedvesség szerint választanak kamrát, nem aszerint, hogy melyik van tele. A férőhely az M3-02c-ben jön, akkor töltik a hangyák a közelebbi, még nem teli kamrát.
- A homokrétegbe (kb. 88–152 mm mélyen) egyik kamra sem ásható. *(Felülírta: [ADR-0161](0161-kamra-a-nedves-homokban.md), a nedves homok elbírja.)* A kezdő fészek ottani fiókakamrája a tervrajz része, a szabály nem vonatkozik rá.
- Távollétben továbbra sem ásnak (M3-03).

## Elvetett lehetőségek

- **A legközelebbi jó hely felajánlása:** kényelmesebb, de a tulajdonos szerint a játékos válasszon újra.
- **Három méret:** több döntés, kevés haszonnal, amíg nincs férőhely.
