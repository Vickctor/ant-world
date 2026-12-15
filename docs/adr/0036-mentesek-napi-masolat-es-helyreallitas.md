# ADR-0036: Mentések: napi másolat, csere előtti állapot, helyreállítás és fájl

- **Állapot:** Elfogadva (M2-04)
- **Dátum:** 2026-12-15

## Kontextus

A mentés váza az M0-11-ben készült el ([ADR-0018](0018-mentes-es-idougras.md)): boríték, ellenőrzőösszeg, migrációk, háromtagú gyűrű az IndexedDB-ben, 60 másodpercenkénti és elhagyáskori mentés, fülzár. A `SaveGame` tartalma azóta lépésről lépésre teljes lett: a 14-es séma már tartja a kertet, a szeletet, a jelöléseket, a levéltetveket, az időjárást, az utasításokat és a hurok maradékát. Az M2-04-ben tehát nem kellett új modellállapot és sémaváltás; a hiányzó rész a mentések kezelése volt.

A gyűrű három másolata legfeljebb néhány perccel tér el egymástól. Ha a böngésző törli a tárolót, vagy egy hiba mindhárom másolatot elrontja, a kolónia elveszik, és a játékosnak nincs módja egy régebbi állapotot visszahozni vagy a kolóniát egy másik gépre vinni. Az új kolónia (M2-03) is csak annyit ígért, hogy a régi utolsó mentése „egy ideig” megmarad.

A tulajdonos a lépés előtt három kérdéskörben döntött; ezek a döntések kötnek:

- napi másolat az utolsó öt napról;
- egy régebbi másolat bármikor, minden módban visszatölthető;
- import közben a futó kolónia nem vész el: csere előtti állapotként megmarad;
- az export óta, illetve a visszatöltött másolat óta eltelt idő távollétnek számít;
- ha a legújabb mentés nem töltődik be, a játék csendben a régebbi másolatból indul, egy halk sorral; helyreállító oldal csak akkor jön, ha percnél több veszne el;
- a tartós tárhelyet a játék magától kéri az új kolónia után, és később újra megpróbálja;
- ha a böngésző nem ígér tartós tárolást, a beállításokban egy halk sor exportot javasol;
- a mentések egy külön naplóoldalon vannak, a beállításokból nyílnak, és ugyanez az oldal a helyreállító oldal;
- csere előtti állapot minden cserénél keletkezik (új kolónia, import, visszatöltés), és a visszahozása csere;
- a visszatöltés és az import kétszer kér megerősítést („Kétszer, mint az új kolóniánál”);
- egy lépés, egy PR.

## Döntés

### 1. Másolatok: gyűrű, napi másolat, csere előtti állapot

Az adatbázis a 2-es verzióra lép; a régi gyűrű megmarad, csak két tár jön hozzá.

| Tár | Kulcs | Mi van benne | Mikor íródik |
| --- | --- | --- | --- |
| `saves` | gyűrűhely (0–2) | az utolsó 3 mentés | minden mentésnél, a legrégebbi helyére |
| `meta` | `ring` | a következő sorszám | a gyűrűvel együtt |
| `daily` | `ÉÉÉÉ-HH-NN` | a nap első mentése | a nap első mentésével, ugyanabban a tranzakcióban |
| `kept` | `previous` | a csere előtti állapot és az oka | cserekor |

- **Napi másolat:** a gép helyi napja szerint a nap első mentése. Az utolsó öt nap marad meg, amelyen a játék mentett; a hatodik napon a legrégebbi törlődik, ugyanabban a tranzakcióban. Ha a gép órája visszaugrik egy olyan napra, amely már kiesett volna, nem íródik másolat (`planDailyCopy`).
- **Csere előtti állapot:** egyetlen hely. Minden csere előtt ide kerül a futó játék friss mentése, az okával (`new-colony`, `import`, `restore`). Visszahozni csere: a mostani kerül a helyére.
- **Egy tranzakció:** a csere (a csere előtti állapot és a gyűrű új legfrissebb helye) egy tranzakció. Előbb a következő rekordot olvassuk ki, így a csere előtti állapot a saját helyére is visszahozható. Hiba esetén a tranzakció megszakad, és semmi nem változik.
- **Elhagyáskor is szinkron:** a gyűrű sorszámát és a tárolt napokat betöltéskor olvassuk be, így a `beforeunload` mentése a napi másolattal együtt is ugyanabban a feladatban indítja a kéréseit.

### 2. Két új port, a régi változatlan

- A `SaveRepository` (`load`, `save`) nem változik; a tesztek hamis tárolói ugyanazok maradnak.
- A `SaveArchive` (`list`, `replace`, `exportFile`, `readFile`, `rawFile`) a másolatok és a fájl portja. Az `IndexedDbSaveRepository` mindkettőt megvalósítja.
- A `StoragePersistence` (`persisted`, `persist`) a `navigator.storage` köré épül; ahol nincs ilyen, `false`.
- A másolatok azonosítója szöveg: `ring:12`, `daily:2026-12-15`, `previous`. A felület ezt adja vissza, a jelentését csak a tároló ismeri.

### 3. A mentések oldala

- A `SavesController` (alkalmazásréteg) végzi a műveleteket, a `SavesPresenter` adja a nézetmodellt. A futó játékból a `SaveService` látszik (`saveNow`, `stop`, `resume`, `current`).
- **Csere menete:** mentés most → a `SaveService` megáll → a futó játék friss másolata → `archive.replace` → újratöltés. Ha a csere nem sikerül, a mentés folytatódik, és az oldal hibát mutat. Az újratöltés után a játék a gyűrű új legfrissebb helyéről indul, a megszokott betöltési úton.
- **Mit kínál:** játék közben a napi másolatokat és a csere előtti állapotot. A gyűrű régebbi másolatai csak a helyreállító oldalon jelennek meg, mert játék közben néhány perccel régebbi állapotot visszatölteni nincs értelme.
- **Egy sor:** milyen másolat, mikor készült („ma 14:02”, „tegnap 08:11”, „dec. 12., 18:40”), a kolónia neve, módja, a dolgozók és a fiókák száma; a csere előtti állapotnál az is, miért került oda. A királynő nélküli kolóniánál ezt is kiírja.
- **Megerősítés:** a visszatöltés, az import és a csere előtti állapot visszahozása a gomb után két kérdést tesz fel. Az első megmondja, hogy a mostani kolónia csere előtti állapotként megmarad; a második, hogy a kolónia a mentés pillanatából folytatja, és az azóta eltelt idő távollét. Az új kolónia gombja (M2-03) változatlanul egy kérdés után indul.
- **Fájl:** az export a `SaveService.current()` másolatát írja ki (a hurok maradékával, [ADR-0033](0033-tavollet-szaballyal-meretkorlat-es-a-hurok-maradeka.md)), neve `hangyavilag-<kolónia>-ÉÉÉÉ-HH-NN-ÓÓPP.hvsave` ékezet nélkül. Az import előbb beolvas és ellenőriz; az oldal megmutatja, mi van a fájlban, és csak a kétszeri igen után cserél. A hibás fájl oka egy sorban jelenik meg, és nem változik semmi.
- **A beállításokban** egy sor mondja, mikor mentett utoljára a játék, és tartós-e a tárolás; alatta a „Mentések…” gomb.

### 4. Betöltési hiba és helyreállító oldal

- Ha a legújabb mentés nem töltődik be, de a gyűrű egy régebbi másolata igen, a játék abból indul. A kolónia kártyája alatt egy halk sor szól róla, 60 másodpercig. Legfeljebb néhány perc veszik el.
- Ha a gyűrű egyik másolata sem töltődik be, a játék nem indul el, és nem ír semmit. A helyreállító oldal ugyanaz a mentések oldal, más fejléccel: felsorolja a hibákat, és kínálja a napi másolatokat, a csere előtti állapotot, az importot és az új kolóniát. A sérült másolatok nyers formában letölthetők, hogy később meg lehessen nézni őket.
- Ha a legújabb mentés **újabb** az alkalmazásnál, az oldal csak újratöltést kér, és semmit nem enged visszatölteni: egy frissebb build a saját mentését be tudja olvasni, egy cserével viszont elveszne.
- A `StartNotice` csak a betöltést és a másik fület jelzi; a „nem betölthető mentés” üzenet helyére a helyreállító oldal lépett.

### 5. Mentés parancs után

A `LocalSimulationPort` minden elküldött parancsról szól. A `SaveService` az utolsó parancs után 1 másodperccel ment (`COMMAND_SAVE_DELAY_MS`); egy gyors sorozatból csak az utolsó után. A 60 másodperces mentés és az elhagyáskori mentés változatlan.

### 6. Tartós tárhely

Minden indulás után, ha a böngésző még nem tárolja tartósan a mentéseket, a játék kéri a `navigator.storage.persist()` hívással. Az új kolónia is indulás, így az első kérés az alapítás után jön; ha a böngésző nemet mond, a következő indulásnál újra próbálja. A beállítások sora mutatja az eredményt, és tartósság nélkül exportot javasol.

### 7. Távollét

Az import és a visszatöltés óta eltelt idő távollét: a betöltés a mentés fali idejétől folytatódik, mint egy bezárt fül után. Az M2-05-ig a `DiscardGapPolicy` ezt a rést eldobja, így a visszahozott kolónia pótlás nélkül folytatódik.

### 8. Ami a tulajdonos döntésein túl az én javaslatom

- a parancs utáni 1 másodperces késleltetés;
- a halk sor 60 másodperces ideje;
- egy sor tartalma és a fájl neve;
- a „kétszer” értelmezése: a gomb után két kérdés (az új kolónia gombjánál a gomb után egy van, az nem változott);
- az újabb buildből származó mentés csak letölthető;
- a gyűrű régebbi másolatai csak a helyreállító oldalon látszanak;
- a debug panel „új kolónia” gombja is megtartja a csere előtti állapotot.

## Következmények

- A futás közbeni mentés–betöltés ugyanoda vezet, mint a megszakítatlan futás, a fájlon át is: a `tests/scenario/saveResume.test.ts` egy forgalmas kolóniát ment el futás közben, és a megszakítatlannal együtt léptetve 90 másodpercig, később kiadott parancsokkal is, ugyanazt a hash-t kapja.
- Az új kolónia régi állapota nem szorul ki a gyűrűből: a csere előtti helyen marad a következő cseréig.
- Egy kolónia legfeljebb kb. 3 + 5 + 1 másolatot foglal; a mostani mérettel (kb. 0,5 MB mentésenként) ez kb. 5 MB.
- Csak egy csere előtti hely van: két csere egymás után az elsőt felülírja. Ezért kér a visszatöltés és az import két megerősítést, és ezért marad a napi másolat.
- A felhős mentés (M10) a `SaveArchive` mellé új portként érkezhet, a másolatok azonosítóival.
- **Ismert korlát:** a `persist()` viselkedését csak Chromiumban teszteltük; a Firefox engedélyt kér, a Safari a saját szabályai szerint dönt. Ez az M5-04 füsttesztjébe kerül.

## Elvetett lehetőségek

- **Napi másolat naptári napokra, kihagyás nélkül:** a játékos napjai nem folyamatosak; öt naptári nap egy hosszabb szünet alatt mind üres lenne, és kiszorítaná a valódi másolatokat.
- **Több csere előtti hely:** a döntések egyet kértek, és a napi másolatok fedik a régebbi állapotokat.
- **A helyreállító oldal minden betöltési hibánál:** a gyűrű másolatai között percek vannak; ezért megállítani a játékot több kárt okoz, mint a csendes visszalépés.
- **Új mentési séma a másolatoknak:** a másolat ugyanaz a boríték, csak más tárban; a formátumon nem kellett változtatni.
- **A `SaveRepository` bővítése:** minden hamis tároló a tesztekben megváltozott volna, pedig a legtöbb csak betölt és ment.
- **A futó játék cseréje újratöltés nélkül:** a nézetek, a hurok és a hálózó worker újraépítése sok új út lenne; az újratöltés a már tesztelt betöltési utat használja.
