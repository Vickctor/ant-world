# ADR-0042: Megfigyelések a terepnaplóban: kattintás bármelyik hangyára, napi utánpótlás és csere, forrásolt érdekességek

- **Állapot:** Elfogadva
- **Dátum:** 2026-12-15

## Kontextus

Az M2-07b lépés a `docs/MILESTONES.md` szerint egy „Megfigyelések” oldal a terepnaplóban, mindig 3 nyitott feladattal. A feladat kattintással teljesül: a játékos rákattint egy hangyára, amelyik épp azt csinálja. Jutalma egy érdekesség a témáról, két szövegszinten, forrással. Az [ADR-0034](0034-fejlesztesek-megfigyelesek-es-kerti-ev.md) 3. pontja rögzítette a keretet: külön oldal, `content/observations` tevékenységkódokkal, `RecordObservation` parancs, távolléti pár nélkül.

A hangyák tevékenységét a modell már tudja (`AntActivity`, M1-03 – M2-03): pihen, szunyókál, felderít, élelmet hord, levéltetvet fej, dajkál, fiókát cipel, hulladékot vagy tetemet visz ki. A „két szövegszint” beállítás még nincs meg (a `PLAN.md` az M5-re teszi).

A tulajdonos döntései (2026-12-15):

- **Teljesítés:** bármelyik kattintás számít. Ha a kijelölt hangya épp azt csinálja, amit a három nyitott feladat egyike kér, a feladat magától teljesül; előbb nem kell feladatot választani.
- **Segítség:** a feladat szövegében ott a helyszín („a fiókakamrában”, „a kertben, a növényeken”); a keresés a játékosé.
- **Készlet:** kb. 15 feladat a meglévő tevékenységekből. Csak az kerül elő, ami most lehetséges (bábok nélkül nincs bábcipelés), és a nyitott feladat megmarad akkor is, ha egy ideig nem látható.
- **Szövegszint:** mindig a rövid mondat látszik, a hosszabbat a „Bővebben” nyitja. Beállítás most nem kell.
- **Visszajelzés:** a hangyakártyán azonnal megjelenik a „Megfigyelted: …” sáv az érdekességgel, a napló gombján pötty.
- **Utánpótlás:** a teljesített helyére csak a következő kerti napon jön új.
- **Csere:** egy nyitott feladat lecserélhető, kerti naponta egyszer; a cserélt feladat később visszajöhet.
- **Bélyegzők:** három új bélyeg egy ötödik sorban („Megfigyelő”): az 1., az 5. és a 15. megfigyelés.

## Döntés

A megfigyelések állapota **a modellé** (`ObservationLog`, a mentés és az állapot-hash része). Új feladatot a modell oszt egy seedelt véletlen folyamból, a teljesítést a modell dönti el a tick határán, a hangya valódi tevékenységéből. A felület csak elküldi a kattintást, és megmutatja az eredményt.

### A modellben

- **Feladatok** (`content/observations/observationBook.ts`, 15 darab): minden feladat egy vagy több tevékenységkód, szükség esetén az étel fajtája (`food`), a cipelt fióka szakasza (`young`), vagy az, hogy a hangya kint legyen a kertben (`outside`). A tevékenységek a munka rövid lépéseit is magukban foglalják, hogy a hangyát el lehessen kapni: a teli beggyel a lárvákhoz tartó dajka már „etet”.
- **Mikor osztható ki egy feladat** (`needs`): van-e adott szakaszú fióka, ismert levéltetű-telep, tetem vagy hulladék a fészekben, illetve az adott étel a kertben. A mézharmathoz egy gondozott levéltetű-telep is elég.
- **A helyek** (`ObservationLog.slots`): három hely, mindegyikben egy nyitott feladat vagy semmi, és az a kerti nap (`fromDay`), amelytől az üres hely újra osztható. Teljesítéskor a hely kiürül, és a `fromDay` a következő nap lesz.
- **A kerti nap** a játékos helyi napja: éjfélkor vált, a böngésző naptárából (`Calendar`) számolva (`ObservationDealer.dayOf`). Élőben és a pótlásban ugyanaz, mert a fali időhöz kötött.
- **Osztás** (`ObservationSystem`, másodpercenként, a bélyegzők után): minden üres hely, amelynek eljött a napja, kap egyet azok közül, amelyek még nincsenek kész, nincsenek nyitva, és most lehetségesek. A húzás az `observations` nevű seedelt folyamból jön. Ha egy feladat sem lehetséges, a hely üres marad, és később újra próbálkozik.
- **Parancsok:**
  - `RecordObservation { antId }`: a modell megnézi a hangya tevékenységét (`AntActivities`), és ha valamelyik nyitott feladatnak megfelel, teljesíti. Más esetben csendben elutasítja (`no-change`), mert a legtöbb kattintás nem megfigyelés.
  - `SwapObservation { slot }`: a nyitott feladat helyére másikat húz; kerti naponta egyszer (különben `too-many`), és csak ha van másik lehetséges (különben `no-change`).
  - `SeeObservations`: a játékos elolvasta az újakat, a pötty eltűnik.
- **Esemény:** `ObservationMade { id, antId }`; ebből tudja a hangyakártya, hogy melyik hangyán teljesült.
- **Bélyegzők:** új `observer` sor, `observed` feltétellel: `observed1`, `observed5`, `observed15`. A `MilestoneSystem` a teljesített megfigyelések számát nézi.
- **Távolléti pár:** nincs, mert csak a játékos teljesítheti. Az osztás viszont távollétben is fut, így a visszatérő játékos már az aznapi feladatokat látja.

### A felületen

- **A napló harmadik lapja** („Megfigyelések”): a nyitott feladatok („Keress egy hangyát, amelyik lárvát etet.” és „Hol: a fiókakamrában”), mindegyiken „Másikat kérek” gombbal. A teljesített hely szaggatott kerete: „Holnap új feladat érkezik ide.” Alatta a megfigyelések, a legújabb elöl, rövid névvel, idővel, az érdekességgel, a „Bővebben” gombbal és a forrással.
- **A hangyakártya:** kattintás után a „Megfigyelted: …” sáv ugyanazzal az érdekességgel; addig látszik, amíg a kártya ennél a hangyánál marad.
- **A könyv pöttye** új bélyegzőnél és új megfigyelésnél is megjelenik.
- **Szövegek:** `src/ui/i18n/huObservations.ts` (feladat, hely, rövid név, rövid és hosszú érdekesség, forrás).

### Az érdekességek ellenőrzése

A 15 érdekesség és a három új bélyeg érdekessége a megnevezett cikkek alapján készült; minden szövegnél ott a forrás, folyóirattal és oldalszámmal.

- **A fekete kerti hangyáról** (*Lasius niger*) szól a királynő illatanyaga (Holman és mtsai 2010), a levéltetvek elfogyasztása (Offenberg 2001), a nem teli begy (Mailleux és mtsai 2009), a poloskalárvák elejtése (Bulgarini és mtsai 2021), a magok toborzás nélküli gyűjtése (Servigne és Detrain 2008), a felderítés (Koch és Czaczkes 2021), a „vécésarok” (Czaczkes és mtsai 2015) és az emlékezet a nyommal szemben (Grüter és mtsai 2011).
- **Rokon fajokról** szól a lárvák kéregetése (*Formica fusca*), a dolgozói peték elpusztítása (*Camponotus floridanus*), a bábok napi költöztetése (*Camponotus mus*), a kor szerinti munkamegosztás (*Camponotus fellah*), a pihenő dolgozók (*Temnothorax rugatulus*), az alvás (*Solenopsis invicta*), a tetemek távolra vitele (*Myrmica rubra*), az ivás és a gyűjtés (*Pogonomyrmex barbatus*) és a csápfésű (*Camponotus japonicus*). Ezeknél a rövid mondat „Egy rokon fajnál…” kezdetű, a forrás pedig megnevezi a fajt. Ahol nem találtunk ellenőrizhető *Lasius niger*-adatot, ott a rokon faj ellenőrzött adata került a helyére.
- **Huber (1810):** a genfi természettudós könyve a megfigyelő hangyafigyelés egyik első leírása (`observed5`).
- **Rokon fajok nevei:** csak latinul szerepelnek, mert a magyar nevüket nem tudtuk megbízhatóan ellenőrizni.
- **Alvás:** az alvásos cikk (Cassill és mtsai 2009) nem talált nappal–éjszaka különbséget. A szöveg ezért nem állítja, hogy a hangyák éjjel alszanak; a feladat helyszíne („éjjel vagy a déli pihenőben”) a játék saját napszakára utal.

### Mentés

18-as séma: `progress.observations` (`slots`, `made`, `seen`, `swapDay`). A 17 → 18 migráció üres naplót ad, ezért egy régi játék első három feladatát a betöltés utáni első lépés osztja ki. Az arany mentés (`tests/golden-saves/v18.hvsave`) két teljesített megfigyelést és egy aznapi cserét tartalmaz.

## Következmények

- **Új tennivaló minden alkalomra:** a játékosnak oka van ránézni a hangyákra, és megtudja, mit csinálnak és miért. Ez a „Tudtad?” kártyák és a későbbi lexikon első része.
- **Az M2 fészkében** nincs külön királynőkamra: a királynő a fiókakamrában él, ezért a feladat helye „a királynő mellett, a fiókakamrában”.
- **Bővítés:**
  - új feladat egy sor a `observationBook.ts`-ben, egy szövegcsomag a `huObservations.ts`-ben (forrással), és ha kell, egy új `ObservationNeed`;
  - az M3 ásása és az M4 tele újabb feladatokat hozhat (ás, telel), ugyanígy;
  - a szövegek teljességét a `tests/ui/i18n/huObservations.test.ts` őrzi: van-e minden feladathoz forrás, és a rokon fajos tény megnevezi-e a fajt.
- **Kattintás:** minden kattintás egy élő hangyára `RecordObservation` parancsot küld. Ha nem talál, csendben elutasítják; a mentés ettől nem változik.
- **Szövegszint:** amikor az M5 behozza a beállítást, a rövid és a hosszú szöveg megfeleltethető az „egyszerű” és a „részletes” szintnek.

## Elvetett lehetőségek

- **Előbb kiválasztani a feladatot, és csak az teljesülhet:** célzottabb, de egy lépéssel több, és gyereknek nehezebb.
- **„Megfigyeltem” gomb a hangyakártyán:** még egy kattintás, és a felfedezés öröme elvész.
- **„Mutasd” gomb, amely a kamerát a helyszínre viszi:** a tulajdonos a keresést a játékosra hagyta.
- **Azonnali utánpótlás vagy valós naponta egy feladat:** a tulajdonos a kerti napot választotta. Így a készlet tovább tart, és a napnak ritmusa van.
- **Korlátlan csere:** a feladatok elveszítenék a súlyukat.
- **Szövegszint-beállítás most:** a rövid szöveg és a „Bővebben” beállítás nélkül is két szintet ad.
