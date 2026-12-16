# ADR-0046: A kolónia teljes munkamegosztása hat csúszkával, vészhelyzetben a tartalék segít

- **Állapot:** Elfogadva (M2-07f); a százalékok helyett egész hangyák: [ADR-0062](0062-munkamegosztas-egesz-hangyakkal.md)
- **Dátum:** 2026-12-15

## Kontextus

Az ADR-0026 csúszkái csak a kinti munkát osztották fel (gyűjtés, fejés, takarítás). Hogy hányan mennek ki, azt a játékos nem láthatta és nem állíthatta: a dolgozók negyede-fele, a készletek és a talált élelem szerint (ADR-0024), a dajkák annyian, amennyi kell (ADR-0032), a többi pihent. A 2026-12-15-i javítás után a panel már megmutatta, hol vannak a dolgozók („12 dolgozóból most 4 van kint…”). A tulajdonos ezután ezt kérte: „minden legyen állítható, a kolóniát teljes egészében arányában tudja a játékos irányítani”.

A tulajdonos válaszai:

1. **Egy csoport, hat csúszka**, együtt 100%: gyűjtés, fejés, takarítás, felderítés, dajkálás, pihenés (tartalék).
2. **A kor csak a sorrendet adja:** a darabszámot a játékos állítja. A legidősebbek mennek ki, a legfiatalabbak dajkálnak.
3. **Vészhelyzetben segítség, de csak sürgős szinten, és csak a tartalékból.** A játékos aránya nem változik, és a panel megmondja, mi történik.
4. **Éjjel és esőben** a mostani szabály marad: esőben senki nem megy ki, éjjel kevesebben.
5. **Munka nélkül:** a gyűjtők és a fejők felderítenek, a takarítók pihennek.
6. **Alapbeosztás:** gyűjtés 15, fejés 10, takarítás 5, felderítés 5, dajkálás 35, tartalék 30.
7. **A tartalék kevesebbet eszik, és tovább él.**

A tartalékról a forrás jó: a Temnothorax rugatulus kolóniáiban a dolgozók nagy része tétlen, és ők pótolják az elvesztett aktív dolgozókat (Charbonneau, Sasaki és Dornhaus 2017, *PLOS ONE*). Hogy a tétlenek anyagcseréje kisebb-e, arról vegyesek az eredmények: a kolóniaszintű légzésmérések nem adnak egyértelmű választ.

## Döntés

### A beosztás (`WorkShares`, `CrewPlan`)

- **Hat munka** (`SHARE_KINDS`): `forage`, `tend`, `clean`, `scout` kint, `nurse` és `reserve` bent. A `WorkShares` hat egész százalékot tart, összesen 100-at. A csúszkák együtt mozognak, mint eddig (`rebalanceShares`).
- **Darabszám:** a `CrewPlan` a W dolgozót a legnagyobb maradék módszerével osztja szét (`apportion`). A nem nulla arány legalább egy hangyát kap, attól véve, amelyiknek kettő vagy több jut (az ADR-0026 kiegészítésének szabálya, most a hat munkára).
- **Napszak:** a kinti négy munka összegét az éjszakai arány szorozza (legalább egy hangya). Esőben, a déli pihenőben és bent maradáskor senki nem megy ki. A bent tartottak pihennek. A dajkálás éjjel és esőben is megy.
- **Kor:** a `WorkerOrder` sorrendje marad: a kimenők a legidősebbek, a dajkák a legfiatalabbak.
- **Munka nélkül:** a gyűjtő és a fejő hely, amelyhez nincs kiírt munka, felderítésre megy. A takarító hely ilyenkor üres marad, a hangya bent pihen.
- **Felesleges dajkák:** ha a beosztás több dajkát ad, mint amennyit a fiókák és a királynő kívánnak (ADR-0032 igénye), a többlet a kamrák padlóján vár. Nem tolong a királynő körül, és nem nyalogat egyetlen petét tizenheten. A távolléti munka ugyanígy számol (`AwayNursing`), így a kalibráció egyezik.
- Ugyanaz a terv szolgálja az élő hangyákat (`LaborAllocator`) és a távolléti munkát (`ThroughputLabor`, `AwayRoster`). A terv foglalás nélkül, csak a bemenetek változásakor számolódik újra.

### Vészhelyzet (`helpOf`)

- Ha a cukor, a fehérje vagy a víz mérője **sürgős** szinten van (a krónika `GaugeWatch` szintje, a visszatérési sávval), a teljes tartalék kimegy gyűjteni. Ha csak a tisztaság sürgős, takarítani megy. A páratartalomhoz nincs munka: azt csak az eső tölti.
- A játékos aránya nem változik. A panelen egy sor mondja: „Sürgős az élelem: a pihenők is kimentek gyűjteni.” (takarításnál: „Sürgős a takarítás: a pihenők is hordják a hulladékot.”) Amint a mérő kilép a sürgős szintből, a tartalék visszajön.
- Élőben és távollétben ugyanaz történik, mert mindkettő a mentett mérőszintet olvassa.

### A döntési jegyzetek (ADR-0039 módosul)

- **Emelés:** a választott munka a **kinti** hangyák legalább 70%-át kapja (`⌈kint × 70 / 100⌉`). A dajkálás és a tartalék aránya nem változik; a többi kinti munka a maradékon osztozik, saját arányában.
- **Mozgósítás:** eddig a kinti felső korlát nőtt a feléig. Mostantól a teljes tartalék kimegy gyűjteni, mint vészhelyzetben. Az éjszakai arány megmarad.

### A panel

- Fent egy sor: „12 dolgozó: most 5 van kint, 4 dajkál, 3 pihen.”
- Alatta két csoport: **Kint** (gyűjtés, fejés, takarítás, felderítés) és **Bent** (dajkálás, pihenés, tartalék). Minden sor mutatja az arányt és azt, hány hangya végzi most. Rámutatva egy mondat magyarázza a munkát.
- Vészhelyzetben megjelenik a segítség sora.

### A mentés (22-es séma)

A `V21_TO_V22` a régi három arányt 30%-ra méretezi, a saját arányukban, legnagyobb maradékkal. A nem nulla régi arány legalább 1% marad. Mellé kerül a felderítés 5, a dajkálás 35 és a tartalék 30. A régi alap (40/40/20) így 12/12/6 lesz. Az átírás rögzített számokkal dolgozik, nem a mérlegből olvas: azt teszi, amit megírásakor tett.

### A tartalék hatása

- **Tovább él:** ez már igaz, külön szabály nélkül. Az öregedésben a kint töltött idő gyorsabban koptat: egy kinti nap kettőt számít (`outsideWear`, ADR-0035). A tartalék bent marad, így tovább él.
- **Kevesebbet eszik:** ez egy következő lépés (M2-07g). Érinti a mérők előrejelzését és a távolléti munkát is, és a forrás vegyes, ezért külön döntés kell róla.

## Következmények

- A játékos egyetlen helyen látja és állítja, hol van a kolónia minden dolgozója. Kevesebb a meglepetés: amit a panel mutat, az történik.
- Az ADR-0024 „negyed-fele” kinti korlátja és az ADR-0032 „annyi dajka, amennyi kell” szabálya megszűnik. Helyükre a játékos aránya lép. A készletek és a talált élelem már nem növeli magától a kimenők számát; ezt vészhelyzetben a tartalék pótolja.
- Rossz beosztással a kolónia szenvedhet (pl. 0% dajkálás mellett a fiókák nem fejlődnek). Ez szándékos; a mérők és a magyarázatuk (ADR-0045) mutatják az okot.
- A tesztek és a kalibráció az új alapbeosztáshoz igazodtak. A távolléti munka kalibrációja (10 és 50 dolgozó) a tűrésen belül van; a táplálék aránya 1,06–1,07.
- A régi mentések betöltéskor új beosztást kapnak; a játékos aránya a kinti munkák között megmarad.

## Elvetett lehetőségek

- **Két csoport (kint/bent arány, és a kintin belüli felosztás):** egyszerűbb a matematikája, de a tulajdonos egyetlen csoportot kért, amelyben minden munka egymás mellett látszik.
- **A kor szerinti automatikus beosztás megtartása, csak felülírással:** nem adja meg a „teljes egészében” irányítást.
- **Vészhelyzetben a játékos arányának átírása:** a játékos nem értené, miért mozdultak el a csúszkái. A tartalék segítsége külön sor, és magától véget ér.
- **Segítség már a „baj” szinten:** túl gyakran szólna bele; a tulajdonos csak a sürgős szintet kérte.
- **A felesleges dajkák is dolgozzanak:** élőben tizenheten nyalogatnának egy petét, és a távolléti munka nem egyezne az élővel.
