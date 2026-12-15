# ADR-0032: Dajkálás a korgörbék szerint, fiókák két kamrában, áthordás a nedvesség szerint

- **Állapot:** Elfogadva (M2-02); a dajkák számát az M2-07f óta a játékos aránya adja: [ADR-0046](0046-a-kolonia-teljes-munkamegosztasa.md)
- **Dátum:** 2026-12-14

## Kontextus

Az M2-01 óta a királynő petézik, a fiókák fejlődnek, de a lárvák közvetlenül a készletből esznek, és minden fióka a királynő kamrájában fekszik. Az M2-02 hozza a dajkákat: a lárva- és a királynőetetést, a fiókák áthordását nedvesebb vagy szárazabb kamrába, és a kor szerinti munkamegosztást (`taskAffinity`) a játékos arányaival együtt. Az elfogadási feltétel: a fiatal dolgozók többnyire bent, az idősebbek többnyire kint dolgoznak.

A tulajdonos kérése a biológiáról továbbra is áll: a folyamatok több valós tényezőből együtt adódjanak, ne egyetlen szorzóból.

Ezekben kellett dönteni:

1. Ki dajkál, és hogyan fér össze a játékos kinti arányaival?
2. Hány dajka kell, és mi történik, ha kevesebb van?
3. Hol fekszenek a fiókák, és ki dönti el, hová kerülnek?
4. Mit ment a mentés, és mit lát a játékos?

## Döntés

### Korgörbék és munkamegosztás

- **`AGE_WORKS`:** a kinti munkák (`forage`, `tend`, `clean`) és a `nurse`. A faj adatlapja mindegyikhez logisztikus korgörbét ad. A szélesség előjeles: a negatív szélességű görbe a korral csökken.
- **Lasius niger:** a kinti munkák görbéje 30 napnál fél, 8 napos szélességgel nő. A dajkálásé a tükörképe (30 nap, −8): 4 naposan 0,96, 30 naposan 0,5, 54 naposan 0,05 (becslés, mint az ADR-0024-ben).
- **Sorrend (`LaborAllocator`):** a dolgozók a görbéik szerint rangsorolódnak.
  - Kint: a kinti munkára legkészebbek mennek, tehát a legidősebbek. Holtversenyben az idősebb, aztán a kisebb azonosító.
  - Bent: a dajkálásra legkészebbek (a legfiatalabbak) dajkálnak, annyian, amennyi kell. A többiek a fészekben pihennek.
  - A kinti arány elsőbbséget élvez: a dajkák a bent maradókból jönnek. A játékos arányai (`WorkShares`) továbbra is a kinti munkát osztják fel.
  - A dajkálás bent folyik, ezért esőben, éjjel és a déli pihenőben is megy.
  - A görbék értékét az elosztó egy biológiai időpontra egyszer számolja ki dolgozónként, előre lefoglalt tömbökbe. A rangsor ezeket hasonlítja össze, foglalás nélkül.
- **Napi ritmus:** a dajkakorú dolgozók (a dajkálásra legalább 0,5-ig készek, kb. egy hónapos korig) nem szunyókálnak éjjel és a déli pihenőben. Csak rövid sétákat tesznek, és ha dajka kell, azonnal munkába állnak. A gyűjtögetők tartják a napi ritmust.
  - Ezt a mézelő méhnél mérték: a dajkák éjjel-nappal dolgoznak, a gyűjtögetők napi ritmusban (Moore és mtsai. 1998). Hangyáknál hasonlót írtak le (Sharma és mtsai. 2004, *Camponotus compressus*); a Lasius nigerre ez becslés.

### Dajkaigény és ellátottság

- **Igény:** `⌈(peték × 0,2 + lárvák + bábok × 0,3) / 3⌉ + 2`.
  - Egy dajka három lárvát lát el. A pete és a báb kevesebb munka: csak tisztogatni kell.
  - A +2 a királynő saját dajkái; királynő nélkül elmarad.
- **Ellátottság (`care`):** dajkák / igény, legfeljebb 1.
  - Az NPC lépés végén számolódik, a dajkák száma szerint (`census`). Az NPC a gazdaság előtt fut, így a szabályok mindig frisset látnak. Nincs mentve, mert minden lépés újraszámolja.
- **Hatása:**
  - **Lárvák:** annyi élelmet kapnak a készletből, amennyit a dajkák odahordanak: az igényük × `care`. A `fed` legfeljebb ennyi, így kevés dajkával lassabban nőnek.
  - **Petézés:** új tényező, a „dajkálás”. 60% ellátottságtól 1, alatta egyenletesen 0,25-ig csökken. Enyhébb, mint a lárváké, mert a dajkák a királynőt etetik elsőként.
  - A meglévő „dajkák terhe” tényező (pete és lárva dolgozónként) a panelen „terhelés” néven marad.

### A dajka munkája

A `NpcBrain` új feladata a `nurse`. Egy kör:

1. **Áthordás**, ha van rossz kamrában fekvő fióka, és a hordozók kevesebben vannak a dajkák felénél (legalább egy):
   - a dajka odamegy, és felvesz egy csomag petét (6) vagy egy lárvát vagy bábot (3 s);
   - átviszi a szakasz kamrájába, és lerakja (3 s).
   - A fióka a lerakáskor kerül át. Ha a dajka feladja, vagy közben mentés történik, semmi nem vész el.
2. **Etetés**, ha van cukor vagy fehérje:
   - a dajka a készletkamrában teleszívja a begyét (8 s);
   - aztán a királynőhöz megy, ha neki kettőnél kevesebb dajkája van (15 s);
   - különben a legtöbb lárvát tartó kamrába (20 s), lárva híján a petékhez, aztán a bábokhoz.
   - Üres készletnél is tisztogatja a fiókákat, és a királynő mellett marad.
3. A kör végén újra kérdezi az elosztót, és addig dajkál, amíg kell.

A töltés, az etetés, a felvétel és a lerakás a meglévő `feed` klippel rajzolódik (fej lefelé). A főkönyvet a dajkák száma alakítja (`care`), nem a begy tartalma: a lárvák étele a `BroodDevelopment` szabályban marad, lépésméret-függetlenül.

### Fiókák két kamrában

- **Két fiókakamra:**
  - a meglévő mély kamra (104 mm, itt él a királynő);
  - a szelet eddig cél nélküli, sekély kamrája (36 mm), amely most fiókakamra lett. A sekély talaj hamarabb szárad ki és ázik át.
  - A kamra minden fészekben ki van ásva, ezért a régi mentések fészkei is jók. A tervrajzban a sekély kamra a végére került, így a zónák sorszáma nem változott (készlet 0, mély 1, sekély 2).
- **`Brood`:**
  - Minden kohorsz egy zónában fekszik (`zone`). A peték a királynő kamrájába rakódnak.
  - Minden szakasznak van kijelölt kamrája (`sites`).
  - Áthordáskor a kohorsz egy része átkerül. Ha a célzónában van ugyanilyen szakaszú és rakási idejű kohorsz, összeolvadnak (az előrehaladás súlyozott átlagával).
- **`BroodSiting` szabály** (a `QueenLaying` előtt): szakaszonként a kamrák nedvessége szerint választ.
  - **Pete és lárva:** a legnedvesebb kamra, amely nem túl nedves (≤ 0,6), mert könnyen kiszáradnak.
  - **Báb:** a legszárazabb kamra, amely nem túl száraz (≥ 0,25). A gubóban jobban bírja, és ott nem penészedik.
  - A hangyák a fiókákat a fészek hő- és nedvességkülönbségei szerint hordják (Hölldobler és Wilson 1990); a szakaszonkénti szabály egyszerűsítés és becslés.
  - Csak akkor vált, ha a másik kamra legalább 0,02-vel jobb, vagy a mostani nem megfelelő. Így a dajkák nem hordják ide-oda a fiókákat minden zápornál.
  - Első alkalommal minden szakasz a királynő kamrájába kerül. Időjárás nélkül vagy egy kamrával a fiókák ott maradnak.
- **A fiókakamra nedvessége** a petézéshez és a fejlődéshez mostantól azoké a kamráké, ahol a peték és a lárvák fekszenek, a számukkal súlyozva (`MoistureRules.nursery`).

### Mentés, nézet, felület

- **Mentés:** 12-es séma.
  - Kohorszonként a `zone`, a fiókáknak a `sites`.
  - A 11 → 12 migráció minden kohorszot a királynő kamrájába tesz. A `sites` −1, és a szabály az első lépésben választ.
  - A cipelt fióka a hangya terheként mentődik (`load.kind`: `egg`, `larva`, `pupa`).
  - Új arany mentés: két kamrában fekvő fiókák, egy bábot cipelő és egy lerakó dajka.
- **Nézet:**
  - A `BroodView` minden fiókakamrában szakaszonként egy kupacot rajzol. A kupac helye ugyanaz, ahová a dajkák mennek (`BROOD_BALANCE.pileAt`).
  - A cipelt fióka a hangya rágójában látszik, saját színnel.
- **Adatlap:** új tevékenységek, például „élelemért megy a készletkamrába”, „eteti és tisztogatja a fiókákat a fiókakamrában”, „eteti a királynőt”, „bábot visz a szárazabb fiókakamrába”.
- **Debug:**
  - „Dajkák”: dajkák és igény, ellátottság.
  - „Fiókakamrák”: kamránként mélység, nedvesség, melyik szakasz helye, hány fióka fekszik ott.
  - A petézés tényezői közt a „dajkálás”.

## Következmények

- Az elfogadási feltételt forgatókönyvteszt méri. 40 dolgozóval, öt percen át:
  - az idősebb harmad ideje több mint felét kint tölti, a fiatalabb harmad kevesebb mint tizedét;
  - a fiatalabb harmad ideje több mint felében dajkál, az idősebb soha;
  - minden dajka fiatalabb minden kint dolgozónál.
- A dajkák száma mostantól korlátoz. Kis kolónia sok lárvával lassabban nevel, és a királynő is kevesebbet rak, ha a dajkák nem győzik.
- Szárazságban a dajkák a bábokat a sekély kamrába hordják, a peték és a lárvák a mélyben maradnak. Hosszú eső után fordítva. Ezt a debug panel „Fiókakamrák” sora mutatja.
- A futás közbeni mentés–betöltés egy cipelt bábbal is ugyanoda vezet, mint a megszakítatlan futás (forgatókönyvteszt).
- **Teljesítmény:** 300 dolgozóval, 70 fiókával és 16 dajkával fej nélkül képkockánként átlag 0,07 ms, p99 0,57 ms (fiókák nélkül 0,05 és 0,50 ms).
- A távolléti számítás (M2-05) a dajkák számát az elosztó sorrendjéből kapja majd, a `care` ugyanígy hat.

## Elvetett lehetőségek

- **Külön dajkaarány a játékos panelén:** a valóságban a kor dönt, és a dajkaigényt a fiókák szabják meg. A játékos a kinti munkát osztja, ami a dajkák számát közvetve alakítja.
- **A lárvák étele a dajkák begyén át:** minden etetés egy kis átutalás lenne a főkönyvben. Ez lépésméret-függővé tenné a lárvák növekedését, és a távolléti számításban nincsenek dajkák, akik sétálnának.
- **A fiókák egyedenként vagy kamránként külön tömbben:** a kohorsz és a zóna ugyanazt adja, kevesebb adattal.
- **Új kamra ásása a tervrajzba:** a régi mentések fészkéből hiányozna. A meglévő, cél nélküli sekély kamra ugyanezt adja.
- **A dajkák is szunyókálnak éjjel:** az új fiókák akár három percig ellátatlanok maradtak, és a valóságban a dajkák nem így viselkednek.
