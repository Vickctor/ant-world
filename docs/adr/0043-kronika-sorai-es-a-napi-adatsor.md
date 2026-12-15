# ADR-0043: A krónika sorai, napi korlátja és a napi adatsor

- **Állapot:** Elfogadva
- **Dátum:** 2026-12-15

## Kontextus

Az M2-07c lépés a `docs/MILESTONES.md` szerint a kolónia krónikája és a napi adatsor. Az [ADR-0040](0040-kronika-kiralyno-statisztika-vadaszat-es-kertreszek.md) rögzítette a keretet: a `Chronicle` a fontos eseményeket kóddal és paraméterekkel tartja, szöveg csak az `i18n`-ben van; kerti naponként egy összesített sor készül; mindkettő a közös eseményekből és a nap határán, élőben és távollétben ugyanúgy.

A `Chronicle` eddig csak a legutóbbi távollét összefoglalóját tartotta (M2-06). A kerti napot az M2-07b óta az `ObservationDealer.dayOf` adja, a játékos helyi naptárából.

A tulajdonos döntései (2026-12-15):

- **Események, széles kör:** bélyegzők; ismerős hangya halála vagy búcsúja; az ínség kezdete és vége (éhség és szomjúság); nagy eső, szárazság és kánikula; lakoma (keksz vagy alma); új levéltetű-telep; létszámcsúcs.
- **Napi korlát:** legfeljebb 5 sor egy kerti napra. A többit az „és még N kisebb esemény” sor számolja. A fontossági sorrend elején a veszteségek állnak, utánuk az ínség, aztán a bélyegzők.
- **Megjelenés:** új „Krónika” lap a terepnaplóban. Naponként csoportosít, a legújabb nap van felül. Minden sornak saját rajzolt ikonja van, a lap kategóriánként szűrhető. A sor egy rövid mondat, a „Bővebben” nyitja a hosszabbat; az ismerős hangya sora a kártyájára visz.
- **Napi adatsor:** a teljes történet megmarad, nincs ritkítás.

## Döntés

### A modellben

- **Sorok** (`ChronicleEntry`): fajta (`kind`), kategória (`category`), percre kerekített kerti idő (`worldMs`), kerti nap (`day`), és ha kell, az érintett hangya (`antId`, `name`), egy kódparaméter (`param`: bélyeg, halálok, hiány vagy étel) és egy szám (`count`: a létszámcsúcs).
  - Fajták fontossági sorrendben: `farewell`, `famineBegan`, `famineEnded`, `stamp`, `feast`, `peak`, `rain`, `drought`, `heat`, `aphids`.
  - Kategóriák a szűréshez: szaporodás, kolónia, kert és időjárás, élelem, veszteség, évszak és idő. A bélyeg kategóriája a bélyeg sorából jön (például a „Létszám” sor bélyege a kolóniáé).
- **Napló** (`ChronicleLog`): időrendben tartja a sorokat, és kerti naponként legfeljebb ötöt (`CHRONICLE_BALANCE.perDay`).
  - Egy telt napon az új sor csak akkor kerül be, ha fontosabb a nap legkevésbé fontos soránál; ilyenkor az a sor adja át a helyét (ha több ilyen van, a legkésőbbi).
  - Minden kimaradt sort a nap rejtett számlálója (`hidden`) számol. A `version` minden sorral nő, a port ebből tudja, hogy változott.
- **Írnok** (`ChronicleScribe`): percre kerekít, kiszámolja a kerti napot és a kategóriát.
  - A `writeOnce` csak akkor ír, ha a nap még nem tartalmaz azonos fajtájú és paraméterű sort. Így egy kerti napon egyszer szerepel a lakoma egy ételfajtából, az eső vagy a levéltetű-telep; korábban egy esős napon a kekszmorzsák öt sort is elvittek.
- **Rögzítő** (`ChronicleRecorder`): egy `EventSink`, amelyet a `Simulation` az élő busz és a távolléti napló elé tesz. Így ugyanaz az esemény élőben és távollétben is ugyanazt a sort írja.
  - Bélyeg (`StampEarned`), ismerős hangya távozása (`AntDeparted`, névvel és okkal), időjárás-váltás esőre, szárazságra vagy kánikulára, elfogyott keksz vagy alma (`FoodEaten`), és levéltetű-telep (`AphidsFound`).
  - A kikeléseket, a távozásokat és a behordott falatokat csak megszámolja a napi sorhoz.
- **Rendszer** (`ChronicleSystem`, másodpercenként, a többi rendszer után):
  - A kerti nap határán napi sort ír: dolgozók, peték, lárvák, bábok, a három készlet, kikeltek, elhullottak, behordott falatok és az eső percei. Egy átaludt nap sora a lezáráskori állapotot kapja, számlálók nélkül.
  - Az ínség kezdete akkor kerül a krónikába, ha a hiány fél napja tart (`famineBeginDays`), a vége akkor, amikor megszűnt. Mindkét sor hiányonként (éhség, szomjúság) külön jön.
  - Létszámcsúcs akkor kerül a krónikába, ha a csúcslétszám átlép egy határt (10, 40, 75, 150, 250, 300).
  - Az első futáskor a meglévő ínséget és az elért határokat ismertnek veszi, és nem ír róluk; így egy betöltött régi mentés nem kezdődik hamis sorokkal.
- **Az állapot-hash** a sorok fajtáját, idejét, hangyáját, paraméterét és számát, a napi sorok számait és a figyelő számlálóit tartalmazza. Nem tartalmazza:
  - a kerti napot: a naptártól függ, és a nappali és az éjszakai naptár ugyanarra a hash-re fut (`day.test`);
  - az esőperceket és a figyelő fali idejét: a gép órájától függenek, amikor a rendszer futott.
- **Mentés (19-es séma):** a `chronicle` mellé kerül a `entries`, a `hidden`, a `series` és a `watch`. Egy régebbi mentés üres történettel töltődik be (`V18_TO_V19`); a figyelő az első futáskor indul.

### A felületen

- **Port:** `Chronicle` lekérdezés (`ChronicleAnswers`); ugyanazt az objektumot adja vissza, amíg a napló verziója és a napi sorok száma nem változik.
- **Prezenter** (`ChroniclePresenter`): naponként csoportosít, a legújabb nap van felül, és megadja a nap rejtett sorainak számát.
- **Krónika lap** (`ChronicleTab`):
  - Szűrőgombok kategóriánként. Napi fejléc dátummal, alatta a sorok ikonnal, órával, rövid mondattal és „Bővebben” gombbal.
  - Ha a sornak hangyája van, „Megnézem” gomb is jár hozzá: becsukja a naplót, és kijelöli a hangyát (egy eltávozottnál az emlékkártyáját nyitja).
  - Az „és még N kisebb esemény” sor csak szűretlen nézetben látszik.
- **Ikonok** (`ChronicleIcon`): saját, kis SVG-rajzok a bélyegek színeivel, hogy egy olvasni még nem tudó gyerek is lássa, mi történt.
- **Szövegek:** `src/ui/i18n/huChronicle.ts`. A mondatok csak azt mondják, amit a szimuláció rögzített, és a hangyáknak nem tulajdonítanak érzéseket.

## Eltérés a lépés leírásától

- **„Elsők”:** a bélyegek fedik le (első pete, báb, dolgozó, a 25–200 dolgozó, az élelemfajták), külön sorfajta nem kell.
- **Időbélyegek:** az első hónap (`month`) és az első évforduló (`year`) már az M2-07-ben bélyeg lett; itt nincs teendő.
- **A királynő állapotváltozása** a királynő oldalával együtt az M2-07d-ben jön.
- **Kikelés:** nem kerül a krónikába, mert túl gyakori (egy közepes kolóniában naponta tucatnyi). A kikeltek száma a napi sorba megy, az első dolgozót a bélyeg mondja el. A kipróbálásban a hangya kártyájára egy ismerős hangya búcsúsoráról lehet ugrani.

## Következmények

- Egy év krónikája a legrosszabb esetben, napi öt névvel írt sorral és egy napi sorral, kb. 310 kB tömörítetlen JSON (forgatókönyv-teszt). Ez a voxelrács mellett kicsi; ha mégis sok lesz, a régi napok sorai később ritkíthatók.
- A grafikonok (M2-07e) a napi adatsorból dolgoznak; a gyűjtés most indul, hogy a korai történet megmaradjon.
- Az M2-07d a kedvencek fontosabb sorait és a királynő eseményeit ugyanebbe a naplóba írja.
- Új sorfajta felvétele: a `CHRONICLE_KINDS` lista (fontossági sorrendben), egy kategória, egy ikon és a két szöveg. A `huChronicle` tesztje ellenőrzi, hogy minden fajtának van szövege.
