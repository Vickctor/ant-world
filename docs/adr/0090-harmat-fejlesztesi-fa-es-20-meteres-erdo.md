# ADR-0090: Harmat legkésőbb harmadnaponta, fejlesztési fa szintekkel, 20 × 20 m-es pásztázható erdő

- **Állapot:** Elfogadva
- **Dátum:** 2026-12-18
- **Lépés:** tervezés az M7-02a közben; az M7-02b-t felülírja ([ADR-0088](0088-nagy-erdo.md) csempés 2 × 2 m-es terve helyett), az M10-06 Fejlesztési ágakat előrehozza és kibővíti, és új lépéseket szúr be

## Kontextus

A tulajdonos három észrevétele (2026-12-18):

1. **Vízhiány.** Ha napokig nem esik, a víz elfogy, és a boly kihal. Harmat most minden tiszta vagy borult reggelen van (`DAY_BALANCE.dew`), szárazságban és hőségben soha; a szárazság óránként 93–95%-os eséllyel marad (`WEATHER_BALANCE`), ezért napokig tarthat, és ilyenkor nincs vízforrás.
2. **Fejlesztések.** Hét fejlesztés van egy lapos listában (`UPGRADE_BALANCE`, M2-08, ADR-0049), és túl könnyű megszerezni őket. Több kell, fában, továbbfejleszthető szintekkel.
3. **Térkép.** Sokkal nagyobb, pásztázható terület kell, ahol a részletesség a felfedezéssel jön: a felfedezetlen erdő egyszerű, a felfedezett részletes, és idővel vékony fátyol ül vissza, alatta elég a kevésbé részletes kép.

## Döntés

### Harmat (M5-02d)

- A harmat esélyes és időjárásfüggő: borult, hűvös, szélcsendes éjjel után nagy, tiszta éjjel után közepes, szárazságban és hőségben kicsi az esélye.
- **Legfeljebb 3 nap szünet:** ha 3 kerti napja nem volt se eső, se harmat, a következő reggel biztosan harmatos (a reggeli harmat nem függ a szárazságtól ilyenkor).
- Egy harmatos reggel ugyanannyi vizet ad, mint most (`mgPerAntHour`); a víz így szűkösebb, gazdálkodni kell vele, de teljes kiszáradás nem jön.
- A húzás a fali idő réseihez kötött és seedelt, így élőben és távollétben ugyanaz történik; az időjárás-előrejelzés megmondja, ha harmat várható.

### Fejlesztési fa (M5-04, M5-05; az M10-06 helyett)

- **Kb. 25–30 fejlesztés 4–5 ágban** (dolgozók; királynő és fiókák; levéltetvek; fészek; felszín és harc), mindegyik 1–3 szinttel. Egy csomópont az előfeltételei után nyílik; a lap felnyitva fát mutat, a szintekkel.
- **Nehezebb megszerzés, négy eszközzel együtt:**
  - drágább többlet és munka, szintenként növekvő cukor-, fehérje- és munkaigénnyel;
  - **fejlesztési pont** küldetésekből (fő forrás), bélyegekből és megfigyelésekből, új erdőrészek felfedezéséből, vadászatból és a pók elűzéséből;
  - **feltételek:** létszám, évszak, felfedezett terület vagy esemény;
  - **ritka anyagok** az erdőből a magasabb szintekhez: gyanta (fenyők tövében), magvak elaioszómával, tűlevél és fapor, ritka rovar.
- **Régi mentések:** a már kész fejlesztés az új fában az 1. szintje lesz; semmi nem vész el (migráció, golden save).
- Két lépés: az M5-04 a fa, a szintek, a pontok és a feltételek; az M5-05 a ritka anyagok és a magasabb szintek, mert azokhoz a nagy erdő kell.

### 20 × 20 m-es erdő (M7-02b – M7-02d)

- **Méret:** 20 × 20 m, a mostani 2 × 2 m százszorosa. A kolónia évek alatt is csak egy részét járja be, de a széle elérhető. A régi kert és a 2 × 2 m-es erdő a közepén marad.
- **Három részletességi szint a felfedezés szerint:**
  - *felfedezetlen:* egyszerű erdő (formák, színek, nagy fák sziluettje) sötét fátyol alatt;
  - *most látott:* teljes részlet, fű, élelem, rovarok;
  - *régen látott:* vékony fátyol vissza, közepes részlet (formák, színek, nagy kellékek, fű nélkül).
- **Világmodell:** a 20 × 20 m-es terület 5 mm-es rácson 4000 × 4000 cella lenne, ez nem fér a keretbe. Az 5 mm-es rács csak a betöltött régiókban él; másutt durva rács áll (útkeresés, látás, nedvesség). A régiók méretét, a durva rács lépését és a mentés formáját az M7-02b mérése dönti el.
- **Kamera:** húzás egérrel, WASD és nyilak, áttekintő minitérkép a sarokban (kattintásra odaugrik).
- **Lépések:** M7-02b mérés, M7-02c a nagy erdő régiókkal és részletességi szintekkel, M7-02d pásztázás és minitérkép. Az ADR-0088 csempés 2 × 2 m-es M7-02b-je ebbe olvad.

### Sorrend

M7-02a (folyamatban) → M5-02d harmat → M5-04 fejlesztési fa I → M7-02b mérés → M7-02c nagy erdő → M7-02d pásztázás → M5-05 fejlesztési fa II → M7-03 – M7-05 → M5-03 → a többi az eddigi rendben.

## Következmények

- A víz szűkösebb, de a boly nem szárad ki magától; a `pnpm balance` görbéit a harmat lépésében újra kell nézni.
- A fejlesztések lassabban jönnek; az egyensúlyt a három nehézségi módban külön kell beállítani, gyerekmódban enyhébben.
- A 20 × 20 m-es világ a legnagyobb kockázat: a navigáció, a látás, a nedvesség, a mentés és minden nézet a régiókra épül. Előbb mérés, és ha a keret nem tartható, a méretet csökkentjük, nem a részletességet.
- A régi mentések továbbra is betöltődnek: minden lépés migrációval és golden save-vel jár.

## Elvetett lehetőségek

- **100 × 100 m:** 2500-szoros terület, a nagy része sosem lenne felfedezve; a 20 × 20 m ugyanazt az érzést adja jóval kisebb kockázattal.
- **Állandó harmat minden reggel:** túl könnyű lenne, a víz nem lenne gond.
- **Két részletességi szint:** a régen látott terület vagy túl drága, vagy túl üres lenne.
- **Csak drágább árak:** egy út a fejlesztésekhez egyhangú; a pontok, feltételek és anyagok a felfedezést és a harcot is jutalmazzák.
