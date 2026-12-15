# ADR-0041: Bélyegzők a modellben, terepnapló a HUD-on, a létszámot a fészek helye korlátozza

- **Állapot:** Elfogadva
- **Dátum:** 2026-12-15

## Kontextus

Az M2-07 lépés a `docs/MILESTONES.md` szerint: `MilestoneTracker`, terepnapló képernyő bélyegzőkkel, és a kolónia mérete a létszámkorlát körül lassan telítődik. Kipróbálás: az első dolgozó kikelésekor bélyegzőt kapsz.

Eddig a létszámot a `COLONY_LIMITS` tartotta: a 300 hangya 80%-ától a petézés egyenesen csökkent, és a korlátnál megállt (M2-01, ADR-0031). Ez technikai korlát volt, nem a játék része.

A tulajdonos döntései (2026-12-15):

- **Négy bélyegzősor:**
  - Fiókák: az első pete, az első báb, az első kikelt dolgozó.
  - Létszám: 25, 50, 100, 200 és 300 dolgozó.
  - Kert: az első levéltetű-telep, az első mézharmat, az első hazahordott élelem fajtánként (rovar, mag, keksz, alma), az első átvészelt eső.
  - Idő a kertben: az első nap, hét és hónap.
- **A hiányzó bélyegző** szaggatott szélű üres hely, rajta a célja.
- **Értesítés:** csendes kártya a csendes hírek helyén, pecsételő animációval. 45 másodperc alatt elhalványul, kattintásra megnyílik a napló.
- **A napló helye:** könyv gomb a HUD-on a fogaskerék mellett, pöttyel, ha új bélyegző jött; a J billentyű is nyitja.
- **A napló lapjai:**
  - „Bélyegzők”;
  - „Amíg távol voltál”: a legutóbbi összefoglaló ide költözik a beállításokból.
  - Az M2-07b harmadik lapként hozza a megfigyeléseket.
- **Egy bélyegző részletei:** dátum és egy mondatnyi érdekesség, forrással.
- **Kinézet:** postai bélyeg, fogazott széllel, színes rajzzal és felirattal. Mindegyiknek saját rajza van; a létszámbélyegek címlete a létszám.
- **Távollét:**
  - az összefoglaló felsorolja a közben kapott bélyegzőket;
  - bezárása után egyetlen kártya jön: „N új bélyeg a naplóban”.
- **Létszám:**
  - a helyet a fészek üregei adják, mint a valóságban;
  - az M2 fészke rögzített (kb. 300), az M3 ásása növeli;
  - puha görbe lassítja a növekedést jóval a korlát előtt, így a korlátot csak megközelíti.
- **A hely látszik:**
  - 70% fölött a kolónia paneljén egy sor: „A fészek kezd megtelni: a királynő kevesebbet petézik.”;
  - a HUD a létszám mellett mutatja: „/ 300”.

Az [ADR-0040](0040-kronika-kiralyno-statisztika-vadaszat-es-kertreszek.md) (a PR #34 fogalmi döntései) az első évfordulót is az időbélyegzők közé teszi.

## Döntés

A bélyegző **a modellé**: szabály szerint jár, élőben és távollétben ugyanúgy, és a mentés része. A napló és a kártya **a felületé**. A létszám korlátja a fészek **üregeinek térfogatából** jön, és a petézés egy puha görbével lassul.

### A bélyegzők a modellben

- **Típusok:** a `domain/progress/Stamp` adja az azonosítókat, a sorokat és a feltételek típusait.
  - Feltételek: lerakott pete, bábozódás, kikelés, dolgozószám, ismert levéltetvek, megkóstolt élelem, véget ért eső, napok a kertben.
  - Hogy melyik bélyegzőt mi adja, az adat (`content/balance/stamps.ts`, `STAMP_BOOK`).
- **Tároló:** a `MilestoneTracker` a `SimState.progress`-ben él. Tartja:
  - a megszerzett bélyegzőket a kerti idővel;
  - hányat látott már a játékos;
  - a már megkóstolt élelemfajtákat;
  - hogy esett-e az előző lépésben;
  - mikor kezdődött a napló.
- **Rendszer:** a `MilestoneSystem` másodpercenként fut, a pótlás minden lépésében is. Végigmegy a könyvön, és kiadja, aminek a feltétele teljesül. Allokáció nélkül fut, mert egy újrahasznált tény-objektumon dolgozik.
  - Megszerzéskor `StampEarned { id }` esemény jön.
  - A `SeeStamps` parancs jelzi, hogy a játékos megnézte a bélyegzőket.
- **Élelem:** a `ColonyWorldOps` jelzi a kóstolást (`FoodTasting`), amikor egy hangya harap a falatból vagy mézharmatot szív. A távolléti munka ugyanezt a kaput használja.
- **Idő:** a bélyegző ideje percre kerekített kerti idő.
  - Oka: a lépések fali ideje a képkockák felosztásától függ, és egy betöltött játék egy képkockányit eltérhetne.
  - A percre kerekítéssel a mentés–betöltés utáni állapot-hash egyezik.
- **Mentés:** 17-es séma.
  - `progress.stamps`: `sinceWorldMs`, `earned` (`id`, `worldMs`), `seen`, `tasted`, `raining`.
  - `chronicle.lastAbsence.stamps`.
  - 16 → 17 migráció és arany mentés: egy 26 órás távollét után 8 bélyegzővel, amelyből 7 a távollétben jött.
  - Az állapot-hash része a `progress`.
- **Távollét:** az `AbsenceJournal` gyűjti a `StampEarned` eseményeket, és az `AbsenceRecord.stamps` tartja őket.

### A könyv

Tizennyolc bélyegző:

- **Fiókák:**
  - az első pete;
  - az első báb;
  - az első dolgozó (amikor a kolónia első kikelt dolgozója megjelenik).
- **Létszám:** 25, 50, 100 és 200 dolgozó, a kolónia eddigi csúcsa szerint (`ColonyRecord.peakWorkers`).
- **Kert:**
  - levéltetű-telep (a felderítők megtalálják);
  - mézharmat;
  - rovar, mag, keksz és alma: az első falat az adott fajtából;
  - átvészelt eső: az eső véget ér, és a kolóniának van dolgozója.
- **Idő a kertben:** 1, 7, 30 és 365 nap, a napló kezdete óta, kerti időben.

### A fészek helye

- **A hely:** a `NestRoom` a fészek üregeinek térfogatából számolja.
  - A kezdő fészek 2251 levegővoxel × 8 mm³ = 18 008 mm³.
  - Hangyánként (felnőtt vagy fióka) 60 mm³-rel ez 300 hely.
  - A felső határ a technikai korlát (`COLONY_LIMITS.maxAnts`, 300).
  - Ha a talaj változik (`VoxelGrid.version`), újraszámolja, így az M3 ásása több helyet ad.
- **A petézés tényezője:** 1 − telítettség², ahol a telítettség = (felnőttek + fiókák) ÷ hely. Félig telve 0,75, 70%-nál 0,51, 90%-nál 0,19, teli fészeknél 0.
  - Ez váltja a korábbi, 80%-tól egyenesen csökkenő tényezőt.
  - A görbe kitevője adat (`COLONY_ROOM`).
- **Megjelenés:**
  - a HUD-on „13 / 300 hangya”, a súgóban, hogy a hely a hangyáké és a fiókáké együtt;
  - a kolónia paneljén a fenti sor 70% fölött;
  - a debug panelen „Hely a fészekben: foglalt / hely”.
- **Kapcsolat az M3-02c-vel:** az [ADR-0040](0040-kronika-kiralyno-statisztika-vadaszat-es-kertreszek.md) M3-02c lépése a zsúfolt fiókakamrát külön tényezőként hozza. Ez a mostani, egész fészekre szóló helyre épül.

### A felület

- **A terepnapló (`FieldJournal`):** a fogaskerék melletti könyv vagy a J billentyű nyitja.
  - A könyvön piros pötty jelzi, ha új bélyegző jött.
  - Két lapja van: „Bélyegzők” és „Amíg távol voltál”.
- **Az összefoglaló új helye:**
  - Egy új összefoglaló a naplót a saját lapján nyitja meg.
  - Ha a játékos elhagyja a lapot vagy bezárja a naplót, az összefoglaló olvasottnak számít, és a `SeeAbsence` erről szól.
  - A beállítások „Újra elolvasom” sora és az `AwaySummaryPresenter.reopen` megszűnt; a legutóbbi összefoglaló a napló lapján marad a következő távollétig.
- **A bélyegzők lapja (`StampsPresenter`):**
  - négy sor;
  - a megszerzett bélyeg postai bélyegként látszik, saját rajzzal és felirattal, a létszámbélyegeken címlettel;
  - a hiányzó szaggatott üres hely, rajta a célja;
  - „új” jelet kap, ami a legutóbbi nézés óta jött.
  - Egy bélyegre kattintva:
    - a dátum és a napló hányadik napja (naptár szerint);
    - az érdekesség egy mondatban, forrással;
    - hiányzó bélyegnél a cél.
  - A lap megnyitása `SeeStamps`-et küld.
- **A kártya (`StampNoticePresenter`):** élőben azonnal jön, a legutóbbi bélyeg „lepecsételődik” rajta. 45 másodperc alatt elhalványul, és eltűnik, ha a játékos megnézte a bélyegzőket.
  - A pótlás és a nyitott összefoglaló alatt vár.
  - Utána egyetlen kártya mondja: „N új bélyeg a naplóban”.
  - A betöltéskor már meglévő bélyegek nem hírek: róluk a könyv pöttye szól.
- **Rajzok:** a 18 rajz SVG-komponens (`ui/components/stampArt`), lapos, naplóstílusú illusztráció. Nem a Blender-pipeline része, mert nem 3D asset.
- **Szövegek:** a nevek, a célok, az érdekességek és a források a `src/ui/i18n/huStamps.ts`-ben vannak.

### Az érdekességek ellenőrzése

Minden mondatot a megnevezett cikkel vetettem össze. Ahol a közismert szám nem állta meg a helyét, a cikk számát írtam:

- **A királynő kora:** a gyakran idézett 28¾ év nem jön ki a feljegyzés saját dátumaiból (1931. augusztus – 1950. április), ami kb. 19 év (Jaimes-Nino és Oettler 2025). A bélyegen „csaknem 19 év” áll.
- **A kolónia mérete:** a megbízható felső érték kb. 10 000 dolgozó (Collingwood 1979), nem 40 000.
- **Petétől dolgozóig:** 23 °C-on kb. 6 hét (Konu és mtsai 2023). A Wikipédia 8–10 hete forrás nélküli.

A Wikipédia forrás nélküli állításai közül egyik sem került a bélyegekre. Az AntWiki automatikus lekérést nem engedett, ezért nem forrás.

### Amit javasoltam, és a tulajdonos nem döntötte el külön

- **A 300-as létszámbélyeg kimarad az M2-ből.** A hely a felnőtteket és a fiókákat együtt számolja, a puha görbe pedig csak megközelíti a 300-at. Így 300 dolgozó a rögzített fészekben elérhetetlen; az M3 nagyobb fészkével jön vissza.
- **Az élelembélyeg az első falatnál jár, nem a hazaérkezéskor.** A harapás a látható pillanat, és távollétben ugyanaz a kapu. A mézharmat a levéltetvektől vagy egy fűbe csöppent cseppből is jár.
- **Régi mentés:** a napló a betöltés utáni első lépéssel kezdődik. Ami bizonyítható, az azonnal jár: kikelt dolgozó, eddigi csúcslétszám, ismert levéltetvek, meglévő fiókák.
- **Az időbélyegek** a napló kezdete óta eltelt kerti időt számolják.
- **A bélyegző ideje** percre pontos.

## Következmények

- **Új bélyegző:**
  - egy sor a `STAMP_BOOK`-ban és egy azonosító a `STAMP_IDS`-ben;
  - szövegek a `huStamps`-ben és egy rajz.
  - A régi mentések érvényesek maradnak, mert azonosító csak hozzájön.
- **Létszám:** a kolónia a fiókákkal együtt közelít a 300-hoz, a dolgozók száma ennél kevesebb marad. A debug „300 dolgozós új játék” így 301 / 300-zal indul; ez csak a debug útvonal.
- **Távollét:** a bélyegzők a pótlásban is járnak, közös kóddal. Az összefoglaló sorolja fel őket.
- **Fejlesztések:** az M2-08 fejlesztési kapui a `MilestoneTracker.has`-szal kérdezhetik a bélyegzőket.
- **Krónika:** az M2-07c a `StampEarned` eseményből veszi a bélyegzők sorait.
- **Felület:** a terepnapló a helye a további lapoknak: megfigyelések (M2-07b), krónika (M2-07c), királynő (M2-07d), statisztika (M2-07e).

## Elvetett lehetőségek

- **Bélyegző a felületen, a mentés nélkül:** egy újratöltés után elveszne. Távollétben a felület nem fut, ezért ott nem is járna.
- **Bélyegző a hazaérkezéskor:** a hangya harapása után még percekig úton van, és egy elhagyott falat nem érne célba. Az első falat a természetes „első”.
- **Kemény korlát a hely határán:** a tulajdonos puha görbét kért. A régi, egyenesen csökkenő tényező a korlát előtt hirtelen megállította volna a növekedést.
- **A hely a dolgozók száma szerint:** a fiókák is helyet foglalnak, a valóságban is.
- **Modális ablak az új bélyegzőről:** a tulajdonos a csendes kártyát választotta.
- **Rasztergrafika a Blenderből:** a bélyegek lapos 2D rajzok. Az SVG éles minden méretben, és egy komponensként tartható karban.
