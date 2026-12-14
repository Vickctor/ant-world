# ADR-0033: Távollét szabállyal, ahol lehet; méretkorlát; a hurok maradéka a mentésben

- **Állapot:** Elfogadva (M2-02b)
- **Dátum:** 2026-12-14

## Kontextus

Az M2-02 után a tulajdonos megkérdezte, jó-e az irány, és később is könnyen fejleszthető lesz-e a játék. Az áttekintés öt aggályt talált:

1. **Élő és távolléti egyezés.** Az M2-05 `ThroughputLabor`-ja ugyanoda kell vezessen, mint a sétáló hangyák, de nem volt rögzítve, melyik munka hogyan kerül át, és minden új lépés növeli a távolsági párok számát.
2. **Nagy osztályok.** Az `NpcBrain` 1285 sor volt, egyetlen állapotgépben minden munkával. Hat másik fájl is 500 sor fölé nőtt, és sok függvény túl hosszú vagy túl bonyolult.
3. **Pontatlan mentés.** A futás közbeni mentés–betöltés nem vezetett pontosan ugyanoda, mint a megszakítatlan futás. A tesztek ezt csak szünettel és kézi léptetéssel kerülték meg.
4. Három egymásra épülő, még át nem vett PR (#24, #25, #26).
5. Még nem volt végigjátszás.

A tulajdonos az első hármat most kérte javítani, egy beszúrt lépésben (M2-02b). A negyedik és az ötödik az ő teendője.

## Döntés

### 1. Távollét: szabály, ahol lehet; hangyák, ahol a tér számít

- **Ahol a hely nem számít** (dajkálás, petézés, fejlődés, fogyasztás, párolgás, később az elhullás): a hatás **szabály** (`Rule`, lépésméret-független), a hangyák csak a létszámot adják. Élőben és távollétben ugyanaz a kód fut, így a két mód felépítésüknél fogva egyezik.
  - Példa: a dajkálás hatása az M2-02 óta a `Brood.care` (dajkák ÷ igény), amit a `BroodDevelopment` és a `QueenLaying` olvas. Távollétben a dajkák számát az elosztó adja, sétálni senkinek nem kell.
- **Ahol a tér számít** (gyűjtés, levéltetű-gondozás, takarítás, a fiókák áthordása; később az ásás): a hangyák az igazság. Az M2-05 `ThroughputLabor`-ja a kolónia saját, mért útidejéből (`TripStats`) számol, és a kalibrációs teszt veti össze a két módot (±25%).
- **Minden lépés leírja a távolléti párját.** Ha egy lépés új munkát vagy szabályt hoz, a MILESTONES-ban és a PR-ben megnevezi, melyik fajta: szabály (közös kód, külön teszt nem kell) vagy térbeli munka (mért útidő, a kalibrációs teszt egy sora).

| Munka | Élőben | Távollétben (M2-05) |
| --- | --- | --- |
| Gyűjtés | a gyűjtők odasétálnak, felveszik, hazaviszik | kint dolgozók × teher ÷ mért útidő, a kert résenkénti élelméből |
| Levéltetű-gondozás | a fejők felmásznak, körönként töltenek | ugyanígy; a mézharmat az `AphidSystem` szabálya (közös) |
| Takarítás | a takarítók kihordják a hulladékot | a fészekbeli hulladékból, mért útidővel |
| Dajkálás (etetés) | a dajkák a kamrák közt járnak | szabály: a dajkák száma → `care` (közös) |
| Áthordás | a dajkák egyenként hordják a kohorszokat | térbeli: dajkák × csomag ÷ mért áthordási idő |

### 2. Méretkorlát, gépi ellenőrzéssel

- **Korlátok:** fájl legfeljebb 400 sor, függvény legfeljebb 50 sor, a kognitív komplexitás legfeljebb 15.
  - A fájlkorlát a `src` és a `tools` kódjára vonatkozik. Az adatfájlok (`src/content`, `src/ui/i18n`) kivételek.
  - A függvénykorlátot a Biome őrzi (`noExcessiveLinesPerFunction`, `noExcessiveCognitiveComplexity`), a teszteken kívül mindenhol. React-komponensekre is vonatkozik: egy hosszú panel kisebb komponensekre bomlik.
- **`tests/arch/sizeLimits.test.ts`:**
  - ellenőrzi a fájlhosszt;
  - a régi túllépések listája (`tests/arch/sizeBaseline.ts`, `LONG_FILES`, 7 fájl) csak fogyhat: egy fájl nem nőhet a felvett hossza fölé, és ha 400 sor alá kerül, ki kell húzni;
  - a méretszabályok `biome-ignore` megjegyzéseit pontos számmal tartja (`SIZE_SUPPRESSIONS`, 63 megjegyzés 44 fájlban): újat nem lehet felvenni, és egy megszüntetett megjegyzés után a számot is csökkenteni kell;
  - ellenőrzi, hogy a Biome-szabályok a megadott korlátokkal be vannak kapcsolva.
- **Régi túllépések:** amelyikhez egy lépés hozzányúl, azt a lépés szétbontja.
- **Most szétbontva** (a legrosszabbak, ahogy a tulajdonos kérte):

| Fájl | Előtte | Utána | Hogyan |
| --- | --- | --- | --- |
| `NpcBrain` | 1285 | 246 | Megbízások (`Errand`): `Lounging`, `Scouting`, `Foraging`, `Delivery`, `Tending`, `Cleaning`, `Nursing`, `BroodCarrying`; közös mozdulatok a `BrainKit`-ben (`labor/brain/`) |
| `parseSaveGame` | 653 | 196 | Részenként: `saveFields`, `parseSavedColony`, `parseSavedWorld`, `parseSavedLabor` |
| `PlantStem` | 551 | 367 | Az útvonal felépítése a `PlantWay`-ben, a levéltetvek ülőhelyei az `aphidSeats`-ben |
| `GameContainer` | 528 | 209 | `restoreWorld`, `assembleSimulation`, `assemblePresenters`, `gameOptions`, `browserPlatform` |
| `GameScene` | 610 | 338 | `GardenLayer`, `SliceLayer`, `SceneLight`, `broodLayout` |
| `DebugPanel` | 665 | 55 | Csoportonként egy fájl, a hosszú csoportok kisebb komponensekre |

- **A viselkedés nem változott:** négy forgatókönyv (nappal minden munka; eső, majd éjszaka; szárazság ×600-as kerti idővel; 300 dolgozó) állapot-hashe 101 ellenőrzőponton bitre azonos az átalakítás előtt és után.
- **A megbízásminta:** az `NpcBrain` a hangya lépése szerint keresi ki a megbízást (`Errand`: `steps`, `walk`, `arrive`, `blocked`, `face`, `finish`). Új munka egy új megbízásosztály, az `NpcBrain` nem nő. Két megbízás nem kezelheti ugyanazt a lépést, ezt a konstruktor ellenőrzi.

### 3. A hurok maradéka a mentésben (13-as séma)

- **A hiba:** a `GameLoop` a képkockák idejét gyűjti (`accumulator`), és egész, 20 ms-os lépéseket tesz. A mentés pillanatában egy lépésnél kisebb maradék várt, de ez nem került a mentésbe. A betöltött játék ezért máskor lépett, és a lépések más fali időt kaptak, így az állapota már az első percben eltért a megszakítatlan futásétól: valós és ×600-as kerti idővel is.
- **A javítás:**
  - `SavedTime.pendingMs`: a mentéskor még el nem lépett idő (kisebb egy lépésnél, a beolvasás ellenőrzi).
  - A modell nem tud a hurokról: a `serialize(state, scheduler, pendingMs)` paraméterként kapja. A `SaveService` a huroktól kérdezi meg (`GameLoop.pendingMs`).
  - Betöltéskor a `GameLoop.resume(pendingMs)` folytatja.
  - A 12 → 13 migráció 0-t ad, ahogy eddig. Van 13-as arany mentés, 7 ms maradékkal.
- **Tesztek:**
  - A fiókás (cipelt báb, ×600) és a levéltetves betöltési teszt most szünet és kézi léptetés nélkül fut, képkockánként egymás mellett. Az állapot-hash tíz képkockánként egyezik.
  - A javítás nélkül mindkét teszt elbukik.
  - A két hamis óra ugyanarról a monoton időről indul. Különben a képkockák hossza a kivonáskor 10⁻¹² ms-nyit másként kerekít, és egyszer az egyik játék egy képkockával korábban lép. Valódi játékban ennek nincs jelentősége, mert a betöltés előtti szünet úgyis rés.

### 4. Sorszám

Az M2-02b beszúrt lépés; a későbbi lépések sorszáma nem változik.

## Következmények

- **Könnyebb lesz:**
  - Az M2-05-nek kész a terve: a szabályok közösek, csak a térbeli munkáknak kell távolléti párt írni és kalibrálni.
  - Új hangyamunka egy kis, önálló megbízásosztály.
  - A nagy fájlok nem nőnek tovább észrevétlenül.
- **Nehezebb lesz:** a 63 régi `biome-ignore` megmarad, amíg a fájljukhoz nem nyúlunk. A gyakran változó fájlokban (`LaborAllocator`, `Brood`, `ColonyLabor`) a következő lépések egy részét a szétbontás teszi ki.
- **Figyelni kell rá:**
  - A mentés csak azt a maradékot tartja, amit a hurok a mentés pillanatában ismer.
  - Más mentéskészítő (export, M2-04) is a `SaveService`-en át mentsen, különben 0 kerül a mentésbe.

## Elvetett lehetőségek

- **Távollétben is minden hangya lép, gyorsítva:**
  - a 72 óra ≤ 150 ms keret ezt nem engedi;
  - a lépésméret-függetlenséget is el kellene engedni.
- **Mindent szabállyal, térbeli munka nélkül:** a távolság és a jelölések hatása elveszne, a játékos irányítása távollétben nem számítana.
- **Méretkorlát csak irányelvként:** gépi ellenőrzés nélkül elkopna, ahogy az `NpcBrain` is 1285 sorra nőtt.
- **Minden régi túllépés javítása most:** nagy és kockázatos diff lett volna. A tulajdonos a legrosszabbakat kérte, a többi akkor jön, amikor hozzányúlunk.
- **A maradékot a modell órája (`GameClock`) tartja:** a modellnek nem kell tudnia a képkockákról, és a maradék a hash-be se kerüljön.
- **A tesztekben szünet és kézi léptetés marad:** eddig így volt, és éppen ez rejtette el a hibát.
