# Hangyavilág – ütemterv az MVP-ig

2026-12-12 · 41 lépés, 6 mérföldkő

Minden lépés egy ülésnyi munka, a végén kipróbálható állapottal. A sorrend kockázat-első: előbb a technikai mérések és az alapok, aztán a gondozási kör egy előre kiásott fészken, és csak utána az NPC-ásás és a kémcsöves alapítás, mert ezek a legtöbb rendszerre épülnek. Dátumot nem rendelünk hozzá, mert hobbiprojekt.

## Munkamód

1. Claude a lépést saját ágon készíti el (`m<mérföldkő>-<sorszám>-<rövid-név>`, pl. `m1-04-needs`).
2. Pull requestet nyit a [PR-sablon](../.github/pull_request_template.md) szerint: magyar összefoglaló, képernyőkép, „így próbáld ki” lista, és amit nem tudott ellenőrizni.
3. Te kipróbálod, és ha rendben van, merge-eled. Csak ezután kezdődik a következő lépés.
4. Ha menet közben kiderül, hogy egy lépés túl nagy, kettébontjuk, és ez a fájl frissül.

### Mikor kész egy lépés

- [ ] A CI zöld: Biome, típusellenőrzés, architektúra-teszt, egység- és forgatókönyvtesztek, build, füstteszt.
- [ ] Minden új modellosztálynak van egységtesztje; minden új szabálynak lépésméret-függetlenségi tesztje.
- [ ] A teljesítménykeret nem romlott (ahol a lépés érinti, a mért számok a PR-ben).
- [ ] Claude a beépített böngészőben futtatta, és képernyőképpel igazolta.
- [ ] Új felületi szöveg csak az `i18n`-ben van.
- [ ] Ha döntés született, van róla ADR; ha a terv változott, a doksik frissültek.
- [ ] Ebben a fájlban a lépés ki van pipálva.

## M0 – Alapok és kockázatcsökkentő mérések

A cél, hogy a legkockázatosabb technikai kérdésekre (renderer, tömegrajzolás, voxelháló, falon járás, mentés, Blender-szkriptelés) még a játékmenet előtt mért választ kapjunk.

- [x] **M0-01 Dokumentáció és repó** · `m0-01-docs`
  - Git, publikus GitHub repó; átírt `PLAN.md`; új `ARCHITECTURE.md`, `ASSETS.md`, `MILESTONES.md`, ADR-ek, `CLAUDE.md`, PR-sablon.
  - Kipróbálás: átolvasod a doksikat a GitHubon.
- [x] **M0-02 Eszközök és CI** · `m0-02-tooling`
  - Vite 8, TypeScript 7 (`strict`, külön DOM nélküli `domain` tsconfig), Biome, Vitest, Playwright, GitHub Actions, a mappaváz, rétegaliasok, az architektúra-teszt, az egységtípusok és egy füstteszt.
  - Elfogadás: egy szándékosan rossz import (pl. Three.js a `domain`-ben) bukó CI-t ad.
  - Kipróbálás: `pnpm dev` egy üres oldalt nyit; a PR-en zöld a CI.
- [x] **M0-03 Modellmag** · `m0-03-domain-core`
  - `Rng` (seedelt, forkolható) és elnevezett folyamok, debug időparancsok (`DebugSetBioScale`, `DebugSetPhase`), `EventBus`, `GameClock` (`simMs`, `bioMs`), `TimePolicy`, `SystemScheduler`, `Simulation`, parancssor és `CommandProcessor`, `stateHash`.
  - Elfogadás: azonos seed és parancssorozat két futásban azonos hash-t ad; az ütemező a megadott periódusokkal hívja a rendszereket.
  - Kipróbálás: `pnpm test`.
- [x] **M0-04 Alkalmazásváz** · `m0-04-app-shell`
  - `GameContainer`, `SimulationPort` + `LocalSimulationPort`, `GameLoop` (fix lépés, akkumulátor, réskezelés váza), `WallClock`, React HUD-váz, `i18n`, design tokenek, debug panel (időgyorsító, szünet, teljesítménykijelző).
  - Elfogadás: a debug panelen a szimulációs idő gyorsítható és megállítható; a HUD legfeljebb 4 Hz-en frissül.
  - Kipróbálás: `/?debug`.
- [x] **M0-05 Mérés: renderer és 3D réteg** · `m0-05-render-spike`
  - TSL-alapú tömeganyag csonttáblával, TypeScriptben generált helyettesítő hangyával (32 csontos elrendezés, szintetikus `walk` klip); 40 talajchunk kb. 5 ezer háromszöggel, szemcsetextúrával és takarással; üveglap; egy árnyékos fény; mérőpanel (p50/p95/p99, GPU-idő, rajzolási hívások).
  - Útvonal: `/?spike=crowd&n=300|1000&backend=webgpu|webgl2&host=plain|r3f`. A `plain` és az `r3f` gazda ugyanazokat a nézetosztályokat használja.
  - Elfogadás (ideiglenes, a fejlesztőgépen, a Chrome 4× CPU-lassításával): 300 hangyánál a CPU képkockaidő p95 ≤ 6 ms és a GPU ≤ 2 ms 1080p-n mindkét backenden; nincs 50 ms feletti akadás a betöltés után; a két backend képe legfeljebb 1%-ban tér el. A valódi gyenge gépes kapu az M5-05.
  - Kimenet: [ADR-0007](adr/0007-renderer-es-3d-reteg.md) a mért számokkal: renderer és a 3D réteg gazdája.
  - Kipróbálás: megnyitod a mérőoldalt, megnézed a számokat, elolvasod az ADR-t, és jóváhagyod a döntést.
  - Eredmény: `WebGPURenderer` + TSL WebGL2-visszaeséssel, tiszta Three.js osztályokkal; minden feltétel teljesült. A mérés újrafuttatása: `pnpm test:perf`.
- [ ] **M0-06 Mérés: voxel és háló** · `m0-06-voxel-spike`
  - Elsőként: az M0-05 R3F-gazdájának és a `@react-three/fiber` függőségnek az eltávolítása ([ADR-0007](adr/0007-renderer-es-3d-reteg.md)).
  - `VoxelGrid`, `SoilMaterial`, `VoxelChangeLog`, tiszta `surfaceNets()`, `WorkerMeshingService` átadható pufferekkel, `SoilView` egy kézzel rajzolt fészekkel az üvegfarm méretében.
  - Elfogadás: a háló zárt (teszt); chunkonként ≤ 1,5 ms a workerben; egy voxel módosítása után csak az érintett chunk(ok) hálózódnak újra.
  - Kipróbálás: a debug panelen voxeleket törölsz, és a járat azonnal változik.
- [ ] **M0-07 Mérés: navigáció és mozgás** · `m0-07-nav-spike`
  - `NavSpace` felületi pontokkal és normálisokkal, `DistanceField`, `Pathfinder`, `Locomotion`, `RenderSnapshot` → `AntCrowdView` interpolációval; 50–300 kóborló helyettesítő hangya.
  - Elfogadás: a hangyák padlón, falon és mennyezeten is járnak, a fordulók simák; az NPC-tick 300 hangyánál átlag ≤ 2 ms; egy távolságmező ≤ 1 ms.
  - Kipróbálás: nézed a kóborló hangyákat a kézzel rajzolt fészekben.
- [ ] **M0-08 Blender-pipeline** · `m0-08-asset-pipeline`
  - Blender 5.3 telepítése (a `brew install --cask blender` parancsot te futtatod); `assets:doctor`; a `hvart` könyvtár alapjai; paletta; az első kellékek (mézcsepp, tücsök, lisztkukac, földgolyó, hulladék); `assets:build`, `assets:check`; `AssetLoader` + `PlaceholderFactory`; asset-nézegető.
  - Elfogadás: `pnpm assets:doctor` zöld; a CI jelzi az elavult receptet; hiányzó assetnél helyettesítő jelenik meg.
  - Kipróbálás: `/?viewer=props`.
- [ ] **M0-09 Hangyamodell v1** · `m0-09-ant-model`
  - `AntSpec`, testrész-generátor, `RigBuilder`, háromtámaszú járás IK-val, `idle` és `walk` klip, három részletességi szint, előnézeti képlap; `bake-anim.ts`; a tömeganyag a valódi csonttáblával.
  - Elfogadás: a szerződéstesztek zöldek (nevek, háromszögkeret, hurkolódás, legalább három láb a földön, talpcsúszás < 2%).
  - Kipróbálás: **jóváhagyod a stílust** a `/?viewer=ant_worker` oldalon, valós méretben is.
- [ ] **M0-10 Mérés: mentés és időugrás** · `m0-10-save-spike`
  - `SaveGame` v1, `SaveCodec`, `IndexedDbSaveRepository`, migrációs lánc váza egy arany mentéssel, `WebLocksTabLock`, a `TimeKeeper` rés- és óraugrás-felismerése.
  - Elfogadás: Playwright-teszt `page.clock` segítségével: újratöltés után ugyanaz az állapot; a gép órájának visszaállítása nem ad jóváírást; két fülből csak egy szimulál.
  - Kipróbálás: újratöltöd az oldalt, megnyitod két fülön.

## M1 – Élő farm (kész fészekkel, gondozási kör)

A gondozási kör egy előre kiásott fészken készül el; az ásás az M3-ban jön.

- [ ] **M1-01 Farm-jelenet** · `m1-01-farm-scene`
  - Üvegfarm tervrajzból (talaj, zónák: aréna, fiókakamra, készletkamra, szemétdomb), keret, üveg, asztal, elmosott háttér; `FarmCameraRig` (mozgatás, nagyítás, ±30° billentés, határokkal); a keret, asztal és üveg assetjei.
  - Kipróbálás: mozgatod, nagyítod, billented a kamerát; nem lehet „elveszni”.
- [ ] **M1-02 Kolónia** · `m1-02-colony`
  - `Colony`, `Queen`, `Ant`, `Population`, `NameGenerator` magyar névlistával; induló állapot: királynő + 12 dolgozó; a hangyák a zónáikban kóborolnak.
  - Kipróbálás: a királynő a fiókakamrában, a dolgozók a fészekben mozognak.
- [ ] **M1-03 Kijelölés és adatlap** · `m1-03-selection`
  - `Picker` (interpolált pozíciókon, ≥ 14 px sugár), kiemelés, `AntCardPresenter`, naplóstílusú adatlap (név, kor, kaszt, feladat), `RenameAnt` parancs.
  - Kipróbálás: rákattintasz egy hangyára, megnyílik az adatlapja, átnevezed.
- [ ] **M1-04 Készletek és mérők** · `m1-04-needs`
  - `Stores`, `NeedsEvaluator`, `Metabolism` szabály, a Lasius niger fajprofil forrásokkal, `HudPresenter`, öt mérő ikonnal és színnel.
  - Elfogadás: a lépésméret-függetlenségi teszt zöld.
  - Kipróbálás: időgyorsítással a cukor- és fehérjemérő csökken.
- [ ] **M1-05 Etetés I** · `m1-05-feeding`
  - `DropFood` parancs, ételtárgyak az arénában (mézcsepp, tücsök, lisztkukac), `CareController`, akciósáv a HUD-on.
  - Kipróbálás: ételt teszel az arénába, és megjelenik.
- [ ] **M1-06 Munka I: behordás** · `m1-06-hauling`
  - `JobBoard`, `DemandPlanner`, `LaborAllocator` (hasznossági pontszám), `NpcBrain` akciókkal, `WorldOps`, `TripStats`; szilárd falat a rágóban, folyadék a begyben (potrohteltség); `carry_walk` és `feed` klip.
  - Elfogadás: a mérők csak a beérkezett étellel nőnek; egy munkára legfeljebb annyi hangya megy, ahány férőhelye van.
  - Kipróbálás: a dolgozók megtalálják, darabolják és behordják az ételt.
- [ ] **M1-07 Víz és páratartalom** · `m1-07-water`
  - Itató (vattadugós kémcső) és `RefillWater`, ivás; `MoistureField` (szétterjedés, párolgás) és `MoistenNest` pipettával; nedves folt a talajon.
  - Kipróbálás: feltöltöd az itatót, a hangyák isznak belőle; a fészekre csepegtetsz, a folt szétterjed és kiszárad.
- [ ] **M1-08 Hulladék és takarítás** · `m1-08-waste`
  - `Spoilage` szabály, ételmaradék megromlása, hulladék kihordása a szemétdombra, `CleanArena` parancs, tisztaságmérő.
  - Kipróbálás: túl sok ételt adsz, a maradék megromlik; a hangyák kihordják; te kitakarítasz.
- [ ] **M1-09 Tömeg és részletesség** · `m1-09-crowd`
  - `Occupancy`, sávtartás, holtpontmentes áthaladás; nagyítás szerinti részletességi szint hiszterézissel; látható példányok tömörítése; debug-parancs a létszám felhúzására.
  - Elfogadás: 300 hangyánál tartja a teljesítménykeretet; 10 perc alatt nincs beragadt hangya (forgatókönyvteszt).
  - Kipróbálás: a debug panelen 300 hangyára állítod a kolóniát.
- [ ] **M1-10 Napszak** · `m1-10-day-night`
  - `Calendar` port, `DayCycle`, `LightingRig` hat kulcsállással, `rest` klip; Beállítások v1: napszakkövetés kapcsoló, minőségi fokozat.
  - Elfogadás: a fények mindig az órát követik; a kapcsoló csak a viselkedésre hat.
  - Kipróbálás: a debug panelen átállítod a napszakot, ki-be kapcsolod a követést.

## M2 – Kolónia és idő

- [ ] **M2-01 Fiókák és életciklus** · `m2-01-brood`
  - `Brood` kohorszokkal, `QueenLaying`, `BroodDevelopment`; pete, lárva, báb kellékek; királynőmodell `lay` klippel; kikeléskor új, névvel ellátott dolgozó.
  - Elfogadás: normál módban petétől dolgozóig 2–3 valós nap (forgatókönyvteszt).
  - Kipróbálás: időgyorsítással nézed, ahogy egy petéből dolgozó lesz.
- [ ] **M2-02 Dajkálás és munkamegosztás** · `m2-02-nursing`
  - Lárva- és királynőetetés, fiókák áthordása nedvesebb vagy szárazabb kamrába, a `taskAffinity` korgörbéje.
  - Elfogadás: a fiatal dolgozók többnyire bent, az idősebbek többnyire kint dolgoznak (forgatókönyvteszt).
  - Kipróbálás: az adatlapokon követed, ki mit csinál.
- [ ] **M2-03 Nehézség és elhullás** · `m2-03-difficulty`
  - Három `DifficultyPolicy`, `Mortality` (öregség, éhezés, szomjazás), tetemek kihordása (`dead` klip), új játék párbeszéd (kolónia neve, királynő neve, nehézség).
  - Elfogadás: gyerekmódban egy hónap elhanyagolás után sincs elhullás; normál módban éhezésnél van.
  - Kipróbálás: új játékot indítasz gyerekmódban és normál módban.
- [ ] **M2-04 Mentés** · `m2-04-save`
  - A teljes `SaveGame`, automatikus mentés (60 s, parancs után, háttérbe kerüléskor), 3 + napi másolat, helyreállító képernyő, export és import, `navigator.storage.persist()`.
  - Elfogadás: a futás közbeni mentés–betöltés ugyanoda vezet, mint a megszakítatlan futás (forgatókönyvteszt).
  - Kipróbálás: bezárod és megnyitod; exportálsz, majd importálsz.
- [ ] **M2-05 Távollét** · `m2-05-catch-up`
  - `ThroughputLabor`, `CatchUpRun` időszeletelve, haladásjelző, `AgentReseater`, nehézség szerinti korlát, kalibrációs teszt és `tools/calibrate.ts`.
  - Elfogadás: a kalibrációs teszt ±25%-on belül; 72 óra kiszámítása ≤ 150 ms.
  - Kipróbálás: a debug panelen 8 órát ugrasz előre; hihető állapot fogad.
- [ ] **M2-06 „Amíg távol voltál”** · `m2-06-away-summary`
  - `AwayJournal`, `AwaySummaryPresenter`, naplóoldal-összefoglaló (kikelt, elpusztult, elfogyott, „pihent” idő).
  - Kipróbálás: előreugrasz az időben, és az összefoglaló felsorolja, mi történt.
- [ ] **M2-07 Bélyegzők** · `m2-07-milestones`
  - `MilestoneTracker`, terepnapló képernyő bélyegzőkkel; a kolónia mérete kb. 300 körül lassan telítődik.
  - Kipróbálás: az első dolgozó kikelésekor bélyegzőt kapsz.
- [ ] **M2-08 Kiegyensúlyozás I** · `m2-08-balance`
  - Forgatókönyvtesztek módonként egy szimulált hétre; a `content/balance` hangolása.
  - Elfogadás: a várt létszámgörbe módonként egy hét alatt a tűréshatáron belül.
  - Kipróbálás: a debug panelen egy hetet futtatsz, és megnézed a létszámot.

## M3 – Ásó kolónia

- [ ] **M3-01 Ásás és lerakás** · `m3-01-digging`
  - `WorldOps.dig` és `deposit`, `GranularSettler`, földgolyó cipelése, `dig` klip, újrahálózás ásás közben.
  - Kipróbálás: debug-paranccsal kijelölsz egy helyet, és a hangyák kiássák.
- [ ] **M3-02 Fészeképítész** · `m3-02-architect`
  - `NestArchitect`, `DigPlan`, `StabilityRule` mint korlát; az új járatokból és kamrákból zónák lesznek.
  - Elfogadás: az invariánsok tesztje zöld (összefüggő, stabil, minden üreg az elülső üveghez ér).
  - Kipróbálás: a kolónia növekedésével új járatok és kamrák készülnek.
- [ ] **M3-03 Földkupac és távolléti ásás** · `m3-03-mound`
  - Kupac a felszínen; az ásás a `ThroughputLabor`-ral a távollét alatt is halad.
  - Kipróbálás: egy időugrás után nagyobb a fészek és a kupac.
- [ ] **M3-04 Indulás érintetlen farmból** · `m3-04-fresh-farm`
  - A kolónia maga ássa ki az első kamráját egy érintetlen farmban; a kész fészkes indulás debug-opció marad.
  - Kipróbálás: új játék érintetlen farmmal.

## M4 – Alapítás és bevezető

- [ ] **M4-01 Kémcső és alapítás** · `m4-01-founding`
  - Kémcső tervrajz és modell, `founding` fázis kb. ×200 `bioScale`-lel és befagyasztott távolléttel, „gyorsítva” jelölés.
  - Elfogadás: 15–20 perc alatt kikelnek az első dolgozók (forgatókönyvteszt).
  - Kipróbálás: új játékot kezdesz, és végignézed az alapítást.
- [ ] **M4-02 Vezetett bevezető** · `m4-02-tutorial`
  - Naplójegyzetek lépésenként (elnevezés, „ne zavard a királynőt”, első etetés), két szövegszinten.
  - Kipróbálás: egy új játékban a bevezető végigvezet.
- [ ] **M4-03 Költözés** · `m4-03-relocation`
  - `ConfirmRelocation`, a kémcső az arénába kerül (`Portal`), a dolgozók kiássák az első kamrát, átviszik a fiókákat és a királynőt; utána `established` fázis normál tempóval.
  - Kipróbálás: az alapítás végén a kolónia átköltözik a farmba.

## M5 – Penész, hang, PWA, csiszolás → MVP

- [ ] **M5-01 Penész** · `m5-01-mold`
  - `Mold` szabály (romló étel és túl nedves talaj), foltok és terjedés, `TreatMold` parancs, penészfolt-asset.
  - Kipróbálás: túletetsz és túlöntözöl, penész nő, eltávolítod.
- [ ] **M5-02 Hang** · `m5-02-audio`
  - `AudioPort`, `WebAudioService`, `AudioDirector`, CC0 zene és effektek (a forrásokat te hagyod jóvá), külön hangerők, `CREDITS.md`.
  - Kipróbálás: zene szól, az etetésnek és a kikelésnek hangja van, a hangerő állítható.
- [ ] **M5-03 PWA** · `m5-03-pwa`
  - Manifest, ikonok, offline gyorsítótár, frissítési értesítés; a mentésformátum verziója és az alkalmazásverzió összehangolása.
  - Kipróbálás: telepíted Chrome-ból, és hálózat nélkül is elindul.
- [ ] **M5-04 Felület-csiszolás** · `m5-04-ui-polish`
  - Végleges naplóstílus, ikonkészlet, ékezetes betűtípus (te hagyod jóvá), billentyűzetes kezelés, egyszerű és részletes szövegszint.
  - Kipróbálás: végigkattintod az összes képernyőt.
- [ ] **M5-05 Teljesítménykapu** · `m5-05-perf-gate`
  - `PerfGovernor`, a fokozatok véglegesítése; mérés valódi gyenge gépen; Safari- és Firefox-füstteszt.
  - Elfogadás: 60 fps közepes fokozaton 300 hangyával a gyenge gépen, vagy a mért számok alapján módosított fokozatok.
  - Kipróbálás: a gyenge gépen megnyitod a játékot helyi hálózaton, és visszajelzed a kijelző számait.
- [ ] **M5-06 MVP-átvétel** · `m5-06-mvp`
  - Kiegyensúlyozás II, kéthetes gyorsított végigjátszás módonként, ismert hibák listája, `v0.1.0` címke.
  - Kipróbálás: az elejétől végigjátszod.

## Az MVP után

Ezeket akkor bontjuk egy ülésnyi lépésekre, amikor sorra kerülnek.

- **M6 Hangya-mód:** `PlayerBrain`, hátmögötti kamera ütközéssel, WASD és kattintásos irányítás, feladatok, feromonnyom és feromon-nézet.
- **M7 Ásás és beomlás:** játékos-ásás, a `StabilityRule` élesítése, figyelmeztetés, omladék, visszaépítés.
- **M8 Bővítés:** Messor és Camponotus, formikárium-modulok, mézcsepp-pénznem és bolt, dekorációk, lexikon, „Tudtad?” kártyák, további események.
- **M9 Csiszolás:** utóeffektek, szoba, játékvezérlő, felolvasás, felhős mentés, kiadás a viklab.hu alatt, ezres kolónia háttérszimulációval.
