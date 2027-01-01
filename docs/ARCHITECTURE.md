# Hangyavilág – architektúra

2026-12-12, a szabadtéri irányhoz igazítva 2026-12-13 · a [PLAN.md](PLAN.md) technikai párja

Ez a dokumentum írja le, hogyan épül fel a kód. A játékszabályok a [PLAN.md](PLAN.md), a modellek és a renderelés részletei az [ASSETS.md](ASSETS.md), a lépések a [MILESTONES.md](MILESTONES.md) fájlban vannak. A kódban minden azonosító és komment angol; ez a leírás magyar.

## Célok

1. **Tisztaság:** a játékszabályok egy helyen, keretrendszertől függetlenül élnek, és gyorsan tesztelhetők.
2. **Bővíthetőség:** a hangya-mód, a játékos-ásás, a beomlás, a ragadozók, a rivális kolónia, a kertbővítés, az új fajok és a felhős mentés új osztályként érkezzen, ne újraírásként.
3. **Teljesítmény:** 60 fps 300 hangyával közepes minőségen átlagos játékos PC-n, alacsonyon integrált grafikás laptopon ([REALISM.md](REALISM.md); ott van a számszerű keret is).
4. **Megbízhatóság:** a valós idejű, napokig futó kolónia ne vesszen el, és a távollét kiszámítása legyen igazságos.

## Rétegek

A felépítés MVC: a **modell** a `domain`, a **nézet** a `view3d` és a `ui`, a **vezérlő** az `application`. A vezérlőoldalon prezenterek is vannak: ezek a modellből a nézetnek szánt, egyszerű adatokat (view model) állítanak elő.

| Réteg | Mappa | Feladata | Mit nem tehet |
| --- | --- | --- | --- |
| Modell | `src/domain` | Játékszabályok és szimuláció: kolónia, hangyák, kert, talaj, navigáció, idő, évszak, időjárás, parancsok, mentési forma | Nem importál DOM-ot, Reactot, Three.js-t; nem használ `Date`, `Math.random`, `performance`, `setTimeout` hívást |
| Vezérlő | `src/application` | `SimulationPort`, `GameLoop`, `TimeKeeper`, vezérlők, prezenterek, `SaveService`, `AudioDirector`, portok (interfészek) | Nem rajzol, nem tart saját játékállapotot |
| Nézet – 3D | `src/view3d` | Three.js nézetosztályok, anyagok, kamera, fények, kijelölés | Nincs játékszabály; élő modellobjektumot nem tart, csak pillanatképet és view modelt |
| Nézet – UI | `src/ui` | React HUD, képernyők, fordítások, stílus | Ugyanaz |
| Infrastruktúra | `src/infrastructure` | A portok megvalósításai: IndexedDB, worker, hang, bemenet, assetbetöltés, óra, PWA | – |
| Hálózó | `src/meshing` | Tiszta `surfaceNets()` typed array-eken; a worker és a tesztek is ezt hívják | Semmit nem importál |
| Tartalom | `src/content` | Adatok: fajprofilok, egyensúlyi számok, éghajlat, fejlesztések, névlista, tervrajzok | Csak adat, nincs logika |
| Összeszerelés | `src/app` | `GameContainer` (composition root), belépési pont, debug panel | – |

```mermaid
flowchart TB
  UI["ui · React HUD és képernyők"]
  V3["view3d · Three.js nézetosztályok"]
  APP["application · SimulationPort, GameLoop,<br/>vezérlők, prezenterek, portok"]
  DOM["domain · tiszta, determinisztikus modell"]
  INF["infrastructure · IndexedDB, worker,<br/>hang, bemenet, assetek, óra"]
  MESH["meshing · surfaceNets()"]
  CNT["content · adatok"]
  GC["app · GameContainer"]
  UI -- "parancs, lekérdezés" --> APP
  V3 -- "pillanatkép, lekérdezés" --> APP
  APP --> DOM
  INF -. "megvalósítja a portokat" .-> APP
  INF --> MESH
  DOM --> CNT
  GC --> UI & V3 & APP & INF
```

### Függőségi szabályok

| Mappa | Ebből importálhat |
| --- | --- |
| `domain` | `domain`, `content` |
| `meshing` | semmiből |
| `content` | semmiből (csak adat) |
| `application` | `domain`, `content` |
| `infrastructure` | `application`, `domain`, `meshing`, `content` |
| `view3d` | `application`; a `domain`-ből csak `import type` |
| `ui` | `application`; a `domain`-ből csak `import type` |
| `app` | bármiből |

Külső csomagok:

| Csomag | Hol használható |
| --- | --- |
| bármilyen külső csomag | a `domain`, `meshing`, `content` és `application` rétegben semmilyen |
| `three` | csak a `view3d`-ben, és ott is csak a `view3d/gfx/three.ts` kapun át (az addonok, pl. a `GLTFLoader`, a `view3d/gfx` más fájljaiban) |
| `react`, `react-dom`, `zustand` | `ui`, `app` |
| `idb` | `infrastructure` |
| `uqr` | `ui` (a másik eszköz QR-kódja, ADR-0169) |
| `@fontsource/alegreya`, `@fontsource/alegreya-sans` | `ui` (a konzol betűi helyi fájlból, ADR-0105) |
| `@gltf-transform/*`, `meshoptimizer` | csak a `tools/` alatt (asset-build); a `src` alatt sehol |
| `fake-indexeddb` | csak a `tests/` alatt (az IndexedDB a Node-ban); a `src` alatt sehol |
| Node beépített modulok (`node:*`) | sehol a `src` alatt |

A nézetek a modellből csak típusokat (pillanatkép-szerkezet, DTO-k) látnak, és minden mást a `SimulationPort`-on keresztül érnek el. Így a teljes szimuláció később egy egységként áttehető egy Web Workerbe, a nézetek módosítása nélkül.

Rétegek közötti importnál aliast használunk (`@domain/core/units`, `@application/SimulationPort`…); rétegen belül relatív importot. Az aliasok egyetlen forrása a `tsconfig.base.json`; a Vite és a Vitest onnan olvassa be őket.

A szabályokat három, egymást kiegészítő eszköz kényszeríti ki:

1. **Fordító:** a `tsconfig.domain.json` a `domain`, `meshing` és `content` mappát `lib: ["ES2024"]` és `types: []` beállítással fordítja, így ott a DOM- és Node-API-k le sem fordulnak. (A `tsconfig.json` a böngészős kódot, a `tsconfig.node.json` a teszteket és a konfigurációs fájlokat ellenőrzi.)
2. **Architektúra-teszt** (`tests/arch`): az `oxc-parser` segítségével beolvassa az összes importot (a csak típust importálókat külön jelölve), és ellenőrzi a fenti két táblázatot. A tiszta rétegekben az AST alapján tiltott globális neveket is keres (`Math.random`, `Date`, `performance`, időzítők, `window`, `document`, `navigator`, `localStorage`, `indexedDB`, `fetch`, `crypto`…). A szabályok saját, mintafájlos tesztet is kapnak.
3. **Biome:** `noRestrictedImports` és `noRestrictedGlobals` mappánkénti felülírásokkal; a `three` és alcsomagjai csak a `view3d/gfx` alatt importálhatók.

## Mappaszerkezet

```
hangyavilag/
  docs/                     PLAN, ARCHITECTURE, ASSETS, MILESTONES, adr/
  assets-src/               Blender-receptek és nyers kimenet (lásd ASSETS.md)
  tools/
    assets/                 cli doctor gen build check blender paths sourceManifest optimize
                            codegen bakeAnim adopt exportAdopted; az ellenőrzés: validate (belépő),
                            contract, validateProp, validateCreature (+ creatureSkinning, creatureClips,
                            creatureFeet), gltfChecks, validateImage, imageSize
    calibrate.ts            az élő és a távolléti munka összehangolása
    balance.ts              egy nyári hét módonként, a napi görbével (M2-09, ADR-0050)
  public/
    assets/                 a 2. asset-fázis kimenete (gitignore)
    icons/                  PWA-ikonok
  src/
    domain/
      core/                 egységtípusok (SimMs, BioMs, EpochMs, Mg, Mm), azonosítók, Rng, SeededRng,
                            RngStreams, drawRng (seedelt húzás egy időréshez), DomainEvent, EventBus, StateHasher, hash, basisQuaternion
      time/                 GameClock, TimePolicy, TimeController, GamePhase, timeCommandHandlers,
                            DayCycle, DaySystem, dayCommandHandlers, Calendar (port, FixedOffsetCalendar)
      climate/              Weather, WeatherChain, Moisture, MoistureField, MoistureRules, ClimateSystem,
                            weatherCommandHandlers (M1-09), ThermalResponse (M2-01), SnowCover (M4-01b),
                            Cold, ChamberWarmth (M4-02), WinterQuarters (M4-02b);
                            a talajhő a time/SoilTemperature-ben
      species/              SpeciesProfile (az adatok a content/species alatt: lasiusNiger)
      difficulty/           DifficultyPolicy (M2-03; a három mód adata a content/balance/difficulty alatt)
      colony/               Colony, Queen, Ant, Population, NameGenerator, startingColony (M1-02), Stores,
                            NeedsEvaluator, WorkShares, Waste (M1-10), Brood, Hatchery (M2-01), AntLife,
                            Hardship, Corpses, Departed (M2-03), ColonyRecord (M2-06), NestRoom (a fészek helye,
                            M2-07), favouriteCommandHandlers (M2-07d); később Rationing
      rules/                Rule, RuleSystem, Metabolism, Hydration (M1-09), Spoilage (M1-10), QueenLaying,
                            BroodDevelopment, nestTemperature (M2-01), BroodSiting (M2-02), Privation,
                            PrivationPace, Aging, CorpseDecay (M2-03); később Mold
      labor/                WorkKind, JobBoard (+ Job), DemandPlanner, LaborAllocator, CrewPlan, apportion,
                            helpOf (M2-07f), LaborModel, AgentLabor,
                            AntAgents (a hangyák munkaállapota), NpcBrain, ColonyLabor (a mentett munka),
                            LaborSystems, LaborActivities, TripStats, WorldOps, TendingSwitch (M2-05), laborWorld
                            (a beosztó világa) és WorkerOrder (a kimenők sorrendje, M2-06b)
        places/             laborGraphs, laborPlaces, ZoneGrowth: a gráfok és a helyek, ahová a hangyák járnak
        away/               a távolléti munka (M2-05): ThroughputLabor, AwayStep, AwayCrew, AwayRoster,
                            AwayDiscovery, AwayWork, AwayDigging, AwayNursing, AwayTrips, DeedTally, AgentReseater
        brain/              az NpcBrain megbízásai (M2-02b): Errand, BrainKit (közös mozdulatok), BrainContext,
                            LaborPlaces, Lounging, Scouting, Foraging, FoodPlaces
                            (hely a falat szélén, M8-19), AphidPlaces, Delivery, Tending, Cleaning, Nursing,
                            BroodCarrying, Rallying (MS-05), Hunting (MS-09)
      squad/                Squad, Squads, SquadRecruits, SquadSystem, squadCommandHandlers (az osztagok, MS-05b)
      guard/                Post, Guards, GuardSystem, guardCommandHandlers, parseSavedGuard (az őrhelyek, MS-10)
      entrance/             EntranceSeal, SealSystem, sealCommandHandlers, parseSavedSeal (a bejárat lezárása, MS-07),
                            BroodRescue, RescueDepth, RescueSystem, rescue, EntranceWatch, AutoSealSystem,
                            rescueCommandHandlers (fiókamentés és önműködő zárás, MS-07b)
      story/                Story, StorySystem (a kert-mesélő), Feast, FeastSystem, FloodSystem, storyCommandHandlers, parseSavedStory
                            (a nagy események, M5-03); a Storm a climate/ alatt van
      trail/                Trail, Trails, TrailSystem, trailPath, trailCommandHandlers (a feromonutak, MS-06)
      prey/                 PreyVisits (ki mikor jön), PreyHerd, PreyMotion, PreyArrivals, PreySystem,
                            AphidHunt, AntsNear, preySnapshot (az élő rovarok, MS-08)
      hunt/                 HuntSystem, Struggle (a küzdelem), HuntEnding, HuntBalance (huntOdds), preyMeat (MS-09)
      spider/               SpiderSystem, SpiderVisits (mikor jön), LoneAnts (kire megy), SpiderBite (MS-11)
      web/                  WebWatch, WebSystem (a hálószövő pók), WebRoutes (a tetvekhez vezető utak), webCommandHandlers, parseSavedWeb (M7-06)
      wilds/                Wilds, WildSystem (a különleges erdőrészek), perils (mikor él egy hely veszélye), Passages (átjárók és a hozzájuk vezető utak), wildCommandHandlers, parseSavedWilds (M7-07, M7-08)
      bird/                 BirdVisits (mikor jön a madár), BirdScript (mit csinál), BirdVisit (típusok), birdCommandHandlers (MV-01); BirdSystem (csípések, veszteség, elejtett falat), BeakAim (mit ér el a csőr), BirdWatch (mentett állapot) (MV-02)
      missions/             Mission (típusok), MissionLog, MissionDealer, MissionCounter (az eseményekből),
                            MissionSystem, missionCommandHandlers (a rövid küldetések, MS-22a)
      agents/               Locomotion, RouteFollower (célra vezetés), AntActivity, WanderSystem (csak a
                            mérőjelenet kóborlása); később AntBrain, PlayerBrain
      world/                World, Region (RegionId, Portal), SurfaceTerrain, SurfaceNav, GardenBlueprint,
                            GardenGround (a tervrajzból terep, borítás, akadályok), Zone (kamrák célja → zónák),
                            Habitat, HabitatBlueprint, PlantStem (+ PlantWay, aphidSeats), Item, FoodItem, SurfaceFood (a kert élelme), foodRim (a rajzolt széle),
                            GardenSight, SightSystem (mit láttak a hangyák, MS-04),
                            FoodSpawner (résenkénti húzás), FoodSystem, AphidColony, MarkRegistry
      soil/                 VoxelGrid, SoilMaterial, VoxelChangeLog, ChunkLayout, NestBlueprint,
                            soilCommandHandlers, GranularSettler, StabilityRule
      nav/                  squareGrid (a rácsgráfok közös szomszédsága), NavGraph, NavSpace, Adjacency, DistanceField (+ FieldBuilder), Pathfinder, Occupancy
      nest/                 NestArchitect, DigPlan, NestStart (érintetlen talaj vagy kész fészek, M3-04)
      progress/             a bélyegzők (M2-07, ADR-0041): Stamp, MilestoneTracker, MilestoneSystem,
                            progressCommandHandlers (SeeStamps), parseSavedProgress; a megfigyelések (M2-07b,
                            ADR-0042): Observation, ObservationLog, ObservationDealer, ObservationSystem,
                            observationCommandHandlers, parseSavedObservations
      projects/             a fejlesztések (M2-08, ADR-0049): Upgrade (azonosítók, területek, árak a
                            content/balance/upgrades-ből), ColonyProjects (épülő és kész fejlesztések, a lárvák
                            táplálása; a kolónián, mentve), SurplusLedger (a Többlet), ProjectWork (szabály),
                            projectCommandHandlers (StartProject)
      notes/                a döntési jegyzetek eltolása (M2-06b, ADR-0039): NoteOption, TemporaryDirectives,
                            DirectiveLens, NoteOccasions, ShiftSystem, noteCommandHandlers, parseSavedShift
      journal/              a kolónia naplója (M2-06): AbsenceRecord (a legutóbbi távollét összefoglalója),
                            Chronicle, journalCommandHandlers (SeeAbsence), parseSavedChronicle; a krónika
                            (M2-07c, ADR-0043): ChronicleEntry, ChronicleLog, ChronicleScribe, ChronicleRecorder,
                            ChronicleSystem, ChronicleWatch, DailySeries, parseSavedStory; a királynő sorai (M2-07d, ADR-0044);
                            a mérők szintjei (M2-07e, ADR-0045): GaugeWatch, GaugeSystem
      sim/                  Simulation, SimState, SimSystem, SystemScheduler, timing, Command, CommandHandler,
                            CommandProcessor, RenderSnapshot,
                            GameConfig, SaveGame, serialize, hydrate, hashState, ashoreSave, parseSaveGame (+ saveFields,
                            parseSavedColony, parseSavedWorld, parseSavedLabor)
    application/
      ports/                SaveRepository, SaveArchive, StoragePersistence (M2-04), WallClock, FrameScheduler, MeshingService, AudioPort, TabLock, ContentRepository,
                            SceneViews (a kert ↔ szelet váltás, ahogy a HUD látja), SettingsStore (a gép beállításai), ProfileStore (a játékos neve és képe)
      controllers/          Controller (közös alap: `onChange`), CardController (egy kattintott dolog adatlapja),
                            oneToolAtATime (egyszerre egy eszköz), ColonyController, SaveController, SettingsController, DebugController, ViewController,
                            SelectionController (a kijelölt hangya, követés, átnevezés; M1-03)
      presenters/           Presenter, PresenterScheduler, ViewModelSource, keepSame (a változatlan részek megtartása),
                            Told (egy ideig látszó hír), HudPresenter, DebugPresenter, ViewPresenter,
                            SettingsPresenter, AntCardPresenter, DeparturesPresenter (halálhír-sorok, M2-03),
                            LossesDebugPresenter, CatchUpPresenter és AwayDebugPresenter (M2-05),
                            AwaySummaryPresenter és ColonyClosingPresenter (M2-06), DecisionNotePresenter (M2-06b),
                            StampsPresenter és StampNoticePresenter (M2-07), UpgradesPresenter,
                            SavesPresenter (M2-04)
      saves/                SavesController (a mentések oldalának műveletei), saveSummary (M2-04)
      queries/              a port válaszai területenként (colonyAnswers, laborAnswers, BroodAnswers; M2-03;
                            journalAnswers: a kolónia élete a lezáró oldalnak, M2-06; weatherAnswers;
                            upgradeAnswers: a Többlet és a fejlesztések, M2-08)
      loop/                 GameLoop, TimeKeeper, GapPolicy, DiscardGapPolicy (a mérőjelenetnek), FrameStats, SampleWindow, FrameLog (ADR-0156), PerfGovernor (MR-07), DrawRhythm (MR-08), loopTiming
      catchup/              a rés pótlása (M2-05): CatchUpGapPolicy, CatchUpPlan, CatchUpRun, AwayDriver,
                            LocalAwayDriver, AwayJournal; AbsenceJournal és AbsenceLedgers (az összefoglaló, M2-06)
      notes/                noteOccasions (a döntési jegyzetek alkalmai a port válaszaiból, M2-06b)
      sim/                  TimedSystem (egy rendszer futásidejének mérése a panelnek)
      soil/                 SoilMeshSync (a változásnaplóból hálózási kérések, az eredmények a nézetnek)
      SimulationPort.ts (+ gardenInfo: a kert és a munka válaszai)  SimulationDriver.ts  LocalSimulationPort.ts
      SnapshotBuffer.ts  SaveService.ts
      audio/                AudioDirector, ambienceMix, MelodyWriter (M5-01, ADR-0084)
      newGame.ts (az új játék választása: nevek és mód, M2-03)
    meshing/                surfaceNets.ts, padding.ts
    infrastructure/
      persistence/          IndexedDbSaveRepository, SaveDatabase (gyűrű, napi másolatok, csere előtti állapot),
                            dailyCopies, BrowserStoragePersistence, SaveCodec (boríték,
                            migrációk, ellenőrzés), saveChecksum, saveFile (gzip exportfájl),
                            migrations/{Migration,runMigrations,index}
      workers/              meshing.worker.ts, meshJob, WorkerMeshingService, InlineMeshingService (tesztekhez)
      time/                 BrowserWallClock, BrowserCalendar (a gép időzónája; az M4-től debug dátumeltolással),
                            RafFrameScheduler
      settings/             LocalSettingsStore (a gép beállításai a localStorage-ban, M1-12), LocalProfileStore (a játékos neve és képe, MF-02a)
      cloud/                HttpCloudVault (a felhő a hálózaton), SaveSealer (titkosítás), LocalCloudAccountStore (a belépés), ADR-0169
      offline/              keepFiles (a public/sw.js service worker bejegyzése, ADR-0153)
      feedback/             BrowserMachine (a gép adatai a visszajelzéshez, ADR-0156)
      graphics/             GraphicsProbe (a gép grafikájának próbája az első induláskor, ADR-0150)
      audio/                WebAudioService, AmbienceSynth (a kert hangja), voices (rövid hangok), noise (M5-01)
      input/                InputMapper, KeyboardMouseSource
      content/              JsonContentRepository
      locks/                WebLocksTabLock
      pwa/                  (M5-től)
    view3d/
      gfx/                  three.ts (egyetlen import-kapu), filmLook.ts (a `?look=film` kapcsoló, ADR-0173), gltf.ts (GLTFLoader + meshopt), RendererFactory,
                            GpuTimer, BoneTableTexture, PostPipeline, QualityTier, nextDrawing (ismételt rajzolás a méréshez), tileableNoise, grainTexture,
                            materials/{PaletteMaterial,CrowdMaterial,SoilMaterial,GroundMaterial,GrassMaterial,…}
                            realistic/{CinematicPipeline,SkyLight,ScanMaps,project,GrainMaterial,NatureMaterial,surfaceTable,…} (utóeffektek, fényképezett környezeti fény, szkennelt felületek, növényanyag; MR-01, MR-02, MR-04)
      assets/               AssetLoader (interfész), GltfAssetLoader, AssetSource, HttpAssetSource,
                            PlaceholderFactory, propGeometry, creatureGeometry, RuntimeManifest,
                            AssetShowcase és CreatureShowcase (a nézegető sora),
                            assetIds.gen.ts (generált, commitolva)
      scene/                SceneRoot, RenderLoop, CameraRig (interfész), GardenCameraRig, SliceCameraRig,
                            ViewSwitcher (+ ViewPath), GardenViewPath, SliceViewPath, CameraDirector (nagyítás a
                            nézeteken át), LightingRig, ViewFocus (mit néz a kamera: ide feszül az árnyék), ForestHorizon, leafYear
      garden/               terrainMesh (GroundShape → háló), TerrainView, GrassField, TuftBatch, grassTuft, grassLod,
                            GardenDecorView (kövek, levelek, növények, assetenként egy háló), FoodView (az élelem,
                            fajtánként egy friss és egy romlott háló), FoodStir (a rángatott darabok, M8-26), GardenPropsView
                            (a mérőjelenet kellékei), MarkerView (a jelölések, M1-08), TrailView (a feromonutak, MS-06), PlantView, WeatherView,
                            MiddenView (a szemétdomb, M1-10), SeasonTint
      fx/                   SparkleView (a visszajelzések fénygyöngyei), sparkLook (M5-02, ADR-0085)
      crowd/                antRig (csontszerződés), antColors (színtábla), antParts, antMesh, antBuilds (a hangya
                            alakja kódból, négy szinten, MR-03, ADR-0115), placeholderAnt, syntheticClips,
                            AntCrowdView, SnapshotCrowdWriter (pillanatkép → példányok, kasztonkénti méret,
                            szintenként), CrowdLod (látógúla és részletességi szint hiszterézissel, M1-11),
                            RegionCrowd (egy régió hangyái egy modellel az asset-betöltőből, szintenként egy
                            hívás; a királynőnek saját, M2-01)
      nest/                 BroodView (a fiókák kupacai a fiókakamra alján, M2-01), StoresView (a készlet- és
                            kincskamrák tartalma), Heap, broodShapes (MR-03)
      shapes/               kódból készült formák: SurfaceMesh, loft, grain (morzsa, kavics), noise
      soil/                 SoilView (a fészekszelet), NestDetails (gyökerek, kavicsok), soilPalette, SlicePicker (képernyőpont → voxel)
      habitat/              PropInstances
      picking/              pickInstance (a rajzolt példányok vetítése, a mutatóhoz legközelebbi), SelectionHighlight,
                            GroundPicker (képernyőpont → kerti talajpont, M1-08)
    ui/
      components/           InfoCard és Fact (a kattintott dolgok adatlapja és sorai), Stamp, PostageStamp (M2-07), ikonok
      components/stampArt/  a bélyegek rajzai SVG-komponensként (M2-07): artParts, broodArt, sizeArt, gardenArt, timeArt
      screens/topbar/       TopBar, TopWeather (a felső sáv: kolónia, időjárás, idő, eszközök; ADR-0105)
      screens/console/      Console, MoundBar (az osztagok, őrhelyek, utak gombjai), ConsoleDock (a lapok gombjai), StoresPanel, WorkPanel, SelectionPanel (rétegek:
                            utasítás, kattintott dolog, a hangyabolyon választott, kolónia-összefoglaló), ColonySummary,
                            CommandGrid, Commands (a 3×3-as parancsrács), PanelCard, PromptCard (egy eszköz utasítása), IconWell, GameConsole (összeszerelés; ADR-0105)
      screens/              AlarmBanner, MissionsCard, ColonyPanel (a munka részletei és a jelölések), AntCard, AwaySummary, Journal, Settings,
                            NewGameDialog (M2-03), AntLifeStory (életrajz az adatlapon), DepartureNotices
                            (csendes sorok a kolónia kártyája alatt), StartNotice (betöltés, másik fül)
      screens/saves/        SavesPage, RestorePage, SaveCopyList, SaveFileSection, ConfirmTwice, SavesStatus
                            (a beállítások sora), SaveFallbackNotice, saveFiles (letöltés, fájlnév; M2-04)
      screens/upgrades/     UpgradesPage (egész oldal a felső sáv alatt; M2-08, ADR-0105)
      screens/actions/      useActionModels (a parancsok billentyűi), EventColumn és EventStrip (a jobb felső sarok:
                            a hírek és az események egysoros, kinyitható csíkként; ADR-0082, ADR-0105)
      screens/journal/      FieldJournal (a terepnapló lapokkal), StampsTab,
                            AwayTab („Amíg távol voltál”; M2-07), ColonyClosingPage (lezáró oldal),
                            absenceSentences, absenceNumbers (M2-06)
      hooks/                useViewModel (a prezenterek bekötése), useEscape, useKey (M2-07: J)
      stores/               zustand vanilla store-ok a felület saját állapotához, ha lesz ilyen (ADR-0010)
      i18n/                 hu.ts, t()
      styles/               tokens.css, paper.css, fonts.ts (Alegreya helyben; ADR-0105)
    content/
      species/              lasiusNiger.ts (napi táplálék kasztonként, forrásokkal; ADR-0022)
      soil/                 soilMaterials.ts: levegő, humusz, vályog, homok, agyag, kő (ásható, laza, áthidalás); a színük a nézet palettájában
      balance/              time.ts, navigation.ts, colony.ts (induló kolónia, tartalék, kóborlás), needs.ts
                            (a mérők skálája), difficulty.ts, mortality.ts, hud.ts (M2-03); később climate.ts, food.ts
      upgrades/             colonyTraits.ts; az M2-08-tól a fejlesztések adatai (anyag, munka, feltétel, hatás, forrás)
      missions/             missionBook.ts: a 12 rövid küldetés célja, feltétele és jutalma (MS-22a)
      observations/         observationBook.ts: a 15 megfigyelési feladat tevékenységkódokkal és feltételekkel (M2-07b)
      names/                antNames.ts (kedves szavak, nem anyakönyvezhető nevek; ADR-0020), colonyNames.ts (M2-03)
      blueprints/           gardenPatch.ts, nestSlice.ts
    app/
      GameContainer.ts  main.tsx (útvonalak)  startGame.tsx (fülzár, betöltés, mentési események)
      chooseGame.ts (melyik játék indul)  startScreens.tsx (a párbeszéd, az üzenetek és a helyreállító oldal)  newGameRequest.ts (új kolónia átadása az újratöltésen át)
      nameOffers.ts (ajánlott nevek)  GameScreen.tsx (a felület fája)  gameView.ts  (M2-03)
      gameOptions.ts  browserPlatform.ts  restoreWorld.ts (a világ a mentésből vagy újonnan)
      assembleSaves.ts (a mentések oldala, M2-04)
      assembleSimulation.ts (rendszerek, szabályok, parancsok, port)  assemblePresenters.ts (M2-02b)
      colonyLabor.ts (a kolónia munkája összeszerelve)  colonyWork.ts (a típusai)
      launchOptions.ts  appVersion.ts
      scene/                a játék 3D nézete (külön darab); az app része, mert a modell adatait (domain-értékek, content)
                            köti a `view3d` osztályaihoz, amit a `view3d` maga nem tehet meg:  GameView (renderer, assetek, hálózó worker),
                            GameScene (kert, szelet, váltás), GardenLayer, SliceLayer, SceneLight (fény, köd,
                            háttér), broodLayout, SelectionView (kijelölés, gyűrű, követő kamera),
                            GamePicture (renderer, utóeffektek, a kép ára), Lens (mélységélesség),
                            skyInTime (a környezeti fény betöltése), sceneFeedback, isOrdering,
                            GameCanvas (React-gazda), CameraInput (egér és egy ujj; két ujj: PinchGesture, ADR-0160; a mérőjelenet és a nézegető is ezt
                            használja), gardenDecor, grassPlacement, FeedbackFeed, FeedbackFx és
                            feedbackPlaces (a visszajelzések: események → fények, M5-02)
      debug/                külön darab, csak `/?debug` mellett töltődik: DebugPanel (időfolyam, órák, teljesítmény, állapot, mentés; csoportonként egy fájl),
                            saveBench (teljes méretű mentés mérése)
      viewer/               asset-nézegető (`/?viewer=props`): ViewerSession, ViewerPresenter, ViewerHost,
                            ViewerPanel, viewerOptions, viewerSlots
      spike/                mérőjelenet (`/?spike=garden`): SpikeSession, SpikeWorld (valódi szelet, navigáció,
                            kóborló hangyák), SpikeScene, SpikeMeter, PlainHost, procedurális kellékek
                            (a terep és a fű a játékéval közös)
  tests/
    arch/  domain/  application/  infrastructure/  scenario/  assets/  tools/  golden-saves/  e2e/
    support/                közös tesztsegédek (kézi óra és képkocka, mentés- és talajminták)
    perf/                   helyi teljesítménymérés valódi GPU-n (`pnpm test:perf`), a CI-ban nem fut
```

## A modell

### Alaptípusok

Az időt és a mennyiségeket márkázott (branded) számtípusok jelölik, hogy a szimulációs és a biológiai idő, illetve a milligramm és a milliméter ne keveredhessen össze.

```ts
type SimMs = number & { readonly __unit: 'SimMs' };     // mozgásidő, élőben 1:1 a valós idővel
type BioMs = number & { readonly __unit: 'BioMs' };     // biológiai idő, ezt skálázza a gyorsítás
type EpochMs = number & { readonly __unit: 'EpochMs' }; // fali óra
type Mg = number & { readonly __unit: 'Mg' };
type Mm = number & { readonly __unit: 'Mm' };

interface Rng {
  float(): number; int(maxExclusive: number): number; chance(p: number): boolean;
  fork(label: string): Rng;            // független alfolyam: csak a seedtől és a névtől függ
  state(): RngState; restore(s: RngState): void;
}
type RngState = { seed: number; words: [number, number, number, number] };  // JSON-ban menthető

class RngStreams { stream(name: string): Rng; states(): Record<string, RngState>; restore(...): void }

type DomainEvent =
  | { type: 'PhaseChanged'; from: GamePhase; to: GamePhase }
  | { type: 'CommandRejected'; command: string; reason: RejectionCode }   // ismeretlen típus is lehet
  | { type: 'FoodAppeared' | 'FoodSpoiled'; id: number; kind: FoodKind }  // M1-05
  | { type: 'FoodGone'; id: number; kind: FoodKind; spoiled: boolean }    // M1-05
  // később: AntEclosed, AntDied, EggsLaid, FoodDelivered, WeatherChanged, ChamberDug,
  //         MoldAppeared, MilestoneReached, UpgradeBought…

interface EventSink { emit(e: DomainEvent): void }

interface Hashable { hashInto(h: StateHasher): void }   // minden állapotot hordozó modellrész
```

A modell eseményei kódokat és paramétereket hordoznak, soha nem kész szöveget; a magyar szöveget a `ui/i18n` állítja elő.

- **Véletlen:** seedelt xoshiro128** generátor, rendszerenként elnevezett folyammal (`state.rng.stream('npc')`). A rendszer a folyamot egyszer kéri el, és utána ugyanazt használja. Részletek: [ADR-0009](adr/0009-veletlen-es-allapot-hash.md).
- **Eseménybusz:** az `EventBus.emit` csak sorba állít. A busz tulajdonosa (élőben a `GameLoop`) a lépések után hívja a `flush`-t, és az események kibocsátási sorrendben érkeznek meg. A kezelőkben kibocsátott események ugyanabban a `flush`-ban mennek ki. Egy hibát dobó kezelő nem akasztja meg a többit: a többi kezelő és esemény is lefut, az első hibát a végén újradobja.
- **Állapot-hash:** a `Simulation.stateHash()` az óra, az időbeállítás, a véletlenfolyamok, az ütemező, a fészek talaja és a kolónia állapotából számol 32 bites ujjlenyomatot. Új modellrész csak `hashInto`-val és a hash-sorrendbe (`sim/hashState.ts`) felvéve kerülhet be.

### Kolónia

```ts
interface Colony {
  readonly species: SpeciesProfile;
  readonly queen: Queen | null;
  readonly population: Population;
  readonly brood: Brood;
  readonly stores: Stores;
  readonly stats: ColonyStats;           // élettartam-statisztikák az összefoglalóhoz és a bélyegzőkhöz
}

interface Ant {
  readonly id: AntId;
  readonly caste: Caste;                 // 'worker' | 'queen' (később 'major', 'alate')
  readonly bornAt: BioMs;
  name: string;
  region: RegionRef;                     // felszín, fészekszelet vagy növényszár
  cell: CellId; nextCell: CellId; progress: number;   // cellák közötti mozgás a régió rácsán
  state: 'idle' | 'moving' | 'working' | 'resting';
  job: Job | null;
  carrying: Carried | null;              // szilárd falat a rágóban vagy folyadék a begyben
  cropFill: number;                      // 0..1, a nézet a potroh teltségeként mutatja
  brain: AntBrain;
}

interface Population {
  readonly agents: readonly Ant[];       // térben szimulált egyedek (legfeljebb 1000)
  readonly cohorts: readonly AntCohort[]; // később: egyszerűsített háttérnépesség ezres kolóniához
  countBy(caste: Caste): number;
}

interface Brood {                        // a fiókák kohorszokban élnek, nem egyedenként
  cohorts(): readonly BroodCohort[];     // { stage, count, progress, fedRatio, zoneId }
  add(stage: BroodStage, count: number, zone: ZoneId): void;
}

interface Stores {
  amount(r: Resource): Mg;               // 'sugar' | 'protein'
  deposit(r: Resource, mg: Mg): void;
  withdraw(r: Resource, mg: Mg): Mg;
}
```

**Az M1-02 óta** ([ADR-0020](adr/0020-kolonia-es-nevek.md)):

- Az `Ant` az identitás: azonosító, kaszt, kikelés, név (`rename`). A hely és a mozgás a `Locomotion` szerkezet-tömbjeiben van, a hangya sorszáma szerint. A fenti terv `region`, `cell`, `state`, `job` mezői az M1-06-tal, a munkával kerülnek a modellbe.
- A `Queen` az `Ant` alosztálya, a kamrájával (a fiókakamra zónája).
- A `Population` növekvő, újra nem kiosztott azonosítókat ad.
- A `Colony` a `SimState` része, és a hash-ben is benne van. A mentésben a `world.colony` tartja (2-es séma).
- A hangyák helye az M1-06-ig nem modellállapot: nem mentjük, nincs a hash-ben, és saját seedelt folyamból húz.
- A nevek kedves magyar szavak a `content/names` alól; anyakönyvezhető utónév nem lehet köztük.
- A nézet a port `Colony` lekérdezéséből kap sima adatot (`AntInfo`), élő hangyát nem.

A **mérők nem tárolt értékek**: a `NeedsEvaluator` a készletekből, a dolgozók ellátottságából, a nedvességmezőkből és a hulladékból számolja őket. Így a mérő mindig azt mutatja, ami a kertben és a fészekben ténylegesen van, és nem csúszhat el a valóságtól. A játékos nem tölti fel őket közvetlenül, csak a döntéseivel hat rájuk ([ADR-0012](adr/0012-a-jatekos-szerepe-es-a-fejlodes.md)).

```ts
interface NeedsEvaluator { evaluate(world: World): NeedsReport }
type NeedKind = 'sugar' | 'protein' | 'water' | 'humidity' | 'cleanliness';
interface NeedsReport { level(k: NeedKind): number; status(k: NeedKind): 'ok' | 'low' | 'critical' | 'excess' }
```

**Az M1-04 óta** ([ADR-0022](adr/0022-keszletek-es-merok.md)):

- A `Colony` része a `Stores`: cukor és fehérje mg-ban, a fészekben és a dolgozók begyében együtt. A mentésben a `world.colony.stores` tartja (3-as séma); egy régebbi kolónia betöltéskor a kezdő tartalékot kapja.
- A `NeedsEvaluator` most a kolóniát kapja, és rekordot ad (`{ sugar, protein }`): mindegyik mérő azt mutatja, hány biológiai napra elég a készlet a mai fogyasztás mellett, a `content/balance/needs` skáláján (tele: 40 nap, két valós nap a normál tempóban). A víz és a páratartalom az M1-09-ben, a tisztaság az M1-10-ben jön; a „túl sok” állapot a penésszel (M5-01).
- A port `Needs` lekérdezése adja a HUD-nak; a `HudPresenter` egész százalékra kerekít, és kiszámolja, mennyi valós idő múlva fogy el a készlet a mostani tempóban.

**Az M1-09 óta** ([ADR-0027](adr/0027-idojaras-nedvesseg-es-viz.md)):

- A `Stores` harmadik erőforrása a víz (`'sugar' | 'protein' | 'water'`); a mentésben a `world.colony.stores.water` (8-as séma).
- A `NeedsEvaluator` négy jelzőt ad: `sugar`, `protein`, `water` (hány napra elég) és `humidity`. A páratartalom a fiókakamra nedvessége a száraz és a nedves határ között (`evaluate(colony, broodMoisture)`), kert nélkül 100.

**Az M1-10 óta** ([ADR-0028](adr/0028-hulladek-es-takaritas.md)):

- A `Colony` része a `Waste`: a fészekben lévő és a szemétdombra kihordott hulladék mg-ban (`nestMg`, `middenMg`). A mentésben a `world.colony.waste` tartja (9-es séma).
- Az ötödik jelző a `cleanliness`: 100 tiszta fészeknél, 0, ha hangyánként `dirtyMgPerAnt` hulladék van a fészekben (`cleanlinessOf`). Az elosztó ebből számolja a takarítás igényét.

**Az M2-01 óta** ([ADR-0031](adr/0031-fiokak-es-petezes.md)):

- A `Colony` része a `Brood`: legfeljebb 128 kohorsz (`stage`, `count`, `progress`, `startedAt`), a petézés tört részével (`layCredit`). A mentésben a `world.colony.brood` tartja (11-es séma). A fenti terv `zoneId` mezője az M2-02-vel jött (lásd lent); a `fedRatio` helyett a lárvák ellátottsága a dajkák számából adódik.
- A `Hatchery` (`ColonyHatchery`) csinál a kész bábból dolgozót: a következő azonosítóval, a seedelt névfolyam szabad nevével és `AntHatched` eseménnyel. Legfeljebb a munka tömbjeinek méretéig (`COLONY_LIMITS`, 300); ha nincs hely, a báb vár.
- A `Population` a kikelt hangyákat a végére fűzi. A munka (`AgentLabor`) minden lépés elején átveszi őket, ezért a tömbök előre a határig foglaltak, és a `count` mutatja a használt részt.

**Az M2-02 óta** ([ADR-0032](adr/0032-dajkalas-es-munkamegosztas.md)):

- Minden kohorsz egy zónában fekszik (`zone`), és minden szakasznak van kijelölt kamrája (`sites`, −1: még nincs). A peték a királynő kamrájába rakódnak. A `move` a legrégebbi kohorszoktól hord át, és a célzóna azonos szakaszú, azonos rakási idejű kohorszával összeolvaszt. A mentésben 12-es séma.
- A `Brood` tartja a dajkák számát, az igényt és az ellátottságot (`care` = dajkák / igény, legfeljebb 1). Ezeket az NPC lépés végén a `NpcBrain.census` írja; nincsenek mentve és a hash-ben sincsenek, mert minden lépés újraszámolja őket, mielőtt a szabályok olvasnák.

**Az M2-03 óta** ([ADR-0035](adr/0035-nehezseg-elhullas-tetemek-es-uj-jatek.md)):

- Az `Ant` része az életrajza (`AntLife`: hazahordott falat, fejőút, etetés, takarítóút, kint töltött idő, három „első”), az `ismerős` jelzője (átnevezték, kijelölték vagy követték; `MeetAnt` parancs) és a búcsú jelzője (`leaving`). A `Queen` erőnléte a `condition` (0–1).
- A `Colony` három új főkönyve: a `Hardship` (az éhség, a szomjúság és a fehérjehiány órája, az elhullás és a fiókaevés tört része), a `Corpses` (a tetemek: ki, mikor, mekkora tömeg, hol fekszik; a hely nélkülit az `AgentLabor` teszi le) és a `Departed` (legfeljebb 60 megemlékezett hangya az életrajzával és az okkal).
- A `Colony.lose(ant, cause, now, massMg, events)` az elhullás és a búcsú egyetlen kapuja. A `Population.version` minden be- és kilépésnél nő; a `Population.oldest(caste)` a legidősebbet adja.
- A mentésben a `world.colony` tartja őket (14-es séma); a `GameConfig` a seed mellett a nehézséget és a kolónia nevét is hordozza, és az állapot-hash része.

### Szabályok

A szabályok (`Rule`) rögzített sorrendben futnak, és csak a „főkönyvet” írják: készleteket, fiókákat, népességet, nedvességet, hulladékot. Mindegyik **lépésméret-független**: zárt képlettel vagy kockázati rátával (hazard rate) számol, így 300 db 1 másodperces lépés ugyanazt adja, mint egy 300 másodperces. Ez teszi lehetővé, hogy élőben és a távollét gyors kiszámításakor ugyanaz a kód fusson.

```ts
interface Rule { readonly id: RuleId; apply(ctx: RuleContext, dt: BioMs): void }
// Metabolism, QueenLaying, BroodDevelopment, Mortality, Spoilage, Moisture, Mold, AphidGrowth
```

**Az M1-04 óta:** a `RuleSystem` (`economy`, 1 s-os periódus) futtatja a szabályokat a legutóbbi futás óta eltelt biológiai idővel; a `RuleContext` a kolónia és a faj. Az első szabály a `Metabolism`: minden hangya a faja napi cukor- és fehérjeigényét veszi ki a készletből, az idővel arányosan, üres készletnél megállva. A lépésméret-függetlenséget a `tests/domain/rules` tesztjei őrzik (300 × 1 s = 1 × 300 s, egy nap másodpercenként = egy lépés, kiürülés közben is). Ha egy mentésből hiányzik egy azóta hozzáadott rendszer, az a mentés órájától indul, nem nulláról, így nem számolja fel a játék teljes múltját.

**Az M1-09 óta:** a `RuleContext` új mezője a `climate` (`{ weather, nestMoisture }`, a mérőjelenetben `null`): a `RuleSystem` minden futáskor kitölti a mostani időjárásból és a fiókakamra meg a raktár átlagos nedvességéből. A második szabály a `Hydration`: nettó ütemmel számol (a nedves földből felvehető víz mínusz az időjárás szerinti fogyasztás), így a víz is lépésméret-független. A `Metabolism` most csak a cukrot és a fehérjét viszi.

**Az M1-10 óta:** a harmadik szabály a `Spoilage`: a romló készlet (most csak a fehérje) tele jelzőn felüli része felezési idővel megromlik, és hulladék lesz a fészekben. Egy lépésen belül a tele szint állandó, a fölösleg exponenciálisan csökken, így ez is lépésméret-független.

**Az M2-01 óta** ([ADR-0031](adr/0031-fiokak-es-petezes.md)):

- A negyedik szabály a `QueenLaying`. A napi peteszám a létszám telítődő görbéjének és nyolc 0–1 közötti tényezőnek a szorzata: a királynő kora, a fehérje, a cukor és a víz jelzője, a fiókakamra páratartalma és melege, a dajkák terhe és a hely. A tört pete a `Brood.layCredit`-ben megy tovább.
- Az ötödik a `BroodDevelopment`. A kohorszok a faj szakaszidejével haladnak a fiókakamra melege szerint (`ThermalResponse`). A lárvák a fejlődésükkel arányosan esznek fehérjét és cukrot, és csak annyit fejlődnek, amennyit ettek. A kész báb a `Hatchery`-n át kel ki.
- A `RuleContext` új mezői: `bioMs` (a petézés a királynő korához) és `events` (a kikelés eseményeihez). A `ClimateNow` új mezője a `broodMoisture`.
- A fiókakamra hőmérséklete (`nestTemperature`) az M4-ig az időjárásból jön (`content/balance/brood`), kert nélkül a faj referenciája.

**Az M2-02 óta** ([ADR-0032](adr/0032-dajkalas-es-munkamegosztas.md)):

- A szabályok sorrendje: `Metabolism`, `Hydration`, `Spoilage`, `BroodSiting`, `QueenLaying`, `BroodDevelopment` (az M2-03 óta kiegészítve, lásd lent).
- A `BroodSiting` szakaszonként kamrát választ a fiókakamrák nedvessége szerint: a petéknek és a lárváknak a legnedvesebbet, amely nem túl nedves, a bábnak a legszárazabbat, amely nem túl száraz, hiszterézissel. Csak választ; a fiókákat a dajkák hordják át.
- A `QueenLaying` kilencedik tényezője a dajkálás (`care`); a `BroodDevelopment` a lárvák igényének csak a `care`-szeresét veszi ki a készletből.
- A `ClimateNow` új mezője a `zoneMoisture` (zónánként); a `broodMoisture` mostantól a peték és a lárvák kamráinak a számukkal súlyozott nedvessége (`MoistureRules.nursery`).

**Az M2-03 óta** ([ADR-0035](adr/0035-nehezseg-elhullas-tetemek-es-uj-jatek.md)):

- A szabályok sorrendje: `Metabolism`, `Hydration`, `Privation`, `Spoilage`, `BroodSiting`, `QueenLaying`, `BroodDevelopment`, `Aging`, `CorpseDecay`. A `RuleContext` új mezője a `difficulty` (`DifficultyPolicy`).
- A `Metabolism` és a `Hydration` a mód fogyasztási szorzójával számol, és minden lépésben megmondja, a szükséglet mekkora részét nem tudta kiadni (`Hardship.short`). A `Privation` ebből vezeti az éhség, a szomjúság és a fehérjehiány óráját; a türelem után fiókaevés, a dolgozók várható értékes elhullása (a tört rész a főkönyvben megy tovább) és a királynő gyengülése következik. A `PrivationPace` ugyanebből adja a hangyák lassulását.
- Az `Aging` hangyánként élettartamot számol a faj Weibull-görbéjéből és egy seedelt szerencséből (nem tárolt érték), a kopott kor a kor plusz a kint töltött idő. A `CorpseDecay` a kerti tetemeket tünteti el, a fészek tetemkorlátját tartja.
- **A halál egyetlen kapuja a `Colony.lose`.** A szabályok a főkönyvből vesznek el (`Population`, `Corpses`, `Departed`); a hangyák tömbjeit az `AgentLabor` igazítja utána a `Population` verziószáma alapján (`removeSlot`), a tick elején és a döntések után. A `QueenLaying` tizedik tényezője a királynő erőnléte (`Queen.condition`).

**Az M2-07 óta** ([ADR-0041](adr/0041-belyegzok-terepnaplo-es-a-feszek-helye.md)): a `QueenLaying` helytényezője a fészek üregeiből jön (`NestRoom`). A hely az üregek térfogata hangyánként 60 mm³-rel (a kezdő fészekben 300), legfeljebb a technikai korlát (`COLONY_LIMITS.maxAnts`). A tényező 1 − telítettség², ahol a telítettség az M3-02c óta csak a kifejlett hangyák a helyhez mérve (a fiókáknak a `BroodChambers` ad helyet). A `NestRoom` a `VoxelGrid.version` változásakor számol újra, így az M3 ásása több helyet ad.

**Az M2-07g óta** ([ADR-0048](adr/0048-a-pihenok-kisebb-etvagya.md)): a `RuleSystem` a szabályok előtt a `RestingCount`-tól (`labor/ReserveCount`) megkérdezi, hány dolgozó pihen tartalékként, és a kolónián hagyja (`colony.restingWorkers`, nem mentett). A `SpeciesProfile.colonyNeed` és `dailyUse` ennyi dolgozó adagjából levonja a pihenők megtakarítását (`restingAppetite`, 0,4); a `Metabolism`, a `Hydration` és a mérők kifogyásbecslése így számol, a mérők szintje a teljes fogyasztáshoz mér.

**Az M2-08 óta** ([ADR-0049](adr/0049-tobblet-es-fejlesztesek.md)): a `ProjectWork` a `Spoilage` után fut. A készülő fejlesztés a dolgozók idejének egy részéből halad, az anyagát a Többletből veszi (`SurplusLedger`, 20 napi teljes fogyasztás fölött), és a kész fejlesztés után a királynő plusz adagját is kiadja. A `BroodDevelopment` a bőven etetett lárváknak több fehérjét ad, és vezeti a táplálás mozgóátlagát; a `ColonyHatchery` ebből adja a kikelő dolgozó méretét (`Ant.size`). A méret a teherbírás szorzója: élőben hangyánként, távollétben a dolgozók átlagával (`Colony.workerSize`).

A hőmérséklet minden biológiai ütemre hat (fejlődés, petézés, fogyasztás, aktivitás). Ezt nem minden szabály számolja külön: a `ThermalResponse` tiszta függvény egy közös szorzót ad a helyi hőmérsékletből (lásd [Évszak, időjárás és a véletlen világ](#évszak-időjárás-és-a-véletlen-világ)).

### Stratégiák

```ts
interface SpeciesProfile {
  readonly id: SpeciesId;
  broodDuration(stage: BroodStage): BioMs;
  layingRatePerDay(queenCondition: number, colonySize: number): number;
  consumption(who: Caste | BroodStage): ResourceRates;
  lifespanDays(c: Caste): { mean: number; shape: number };
  taskAffinity(kind: JobKind, ageDays: number, caste: Caste): number;  // kor szerinti munkamegosztás
  readonly walkMmPerS: number; readonly carryMg: Mg; readonly cropMg: Mg;
  readonly nest: NestStyle;
  readonly visual: { paletteRow: number; scale: number };
}

interface DifficultyPolicy {                 // M2-03 óta így; az adatok: content/balance/difficulty
  readonly id: 'kid' | 'normal' | 'realistic';
  readonly consumptionScale: number;         // gyerek: 0,5
  readonly oldAge: 'death' | 'farewell';     // gyerek: a nagyon öreg hangya elbúcsúzik
  readonly privationKills: boolean;
  readonly queenWeakens: boolean;
  readonly queenDies: boolean;               // csak valósághű módban
  readonly graceScale: number;               // a türelem szorzója
  readonly deathRateScale: number;
  readonly lastWorkers: number;              // ennyi dolgozó mindig megmarad
  spares(workers: number): boolean;
  // az M2-05-től: maxAwayMs (gyerek: 24 óra, normál: 3 nap, valósághű: nincs)
}
```

Új faj vagy nehézség új osztály és új adatfájl, nem újabb `if`-ág.

### Irányítás és fejlődés

A játékos a kolónia akarata ([ADR-0012](adr/0012-a-jatekos-szerepe-es-a-fejlodes.md)): nem tesz le ételt, nem tölt fel semmit, hanem súlyokat és célokat ad, amiket a hangyák a saját döntéseikben vesznek figyelembe.

```ts
type ShareTable = Readonly<Record<ShareKind, number>>;  // egész számok a teljes kolóniára: forage, tend, clean,
                                                        // dig, scout, nurse, guard, reserve (= a szabad hangyák)
class WorkShares {                                      // MS-01b, ADR-0062: ratio (az arány) + crew (egész hangyák)
  version: number; of(kind: ShareKind): number; quotas(cap: number, out: Int32Array): void;
  assign(kind: ShareKind, count: number, workers: number): boolean;  // a szabadokból, legfeljebb amennyi van
  fit(workers: number): void;                           // a CrewSystem hívja, ha változik a létszám
}
class CrewPlan {                                        // M2-07f, ADR-0046: a beosztás egész hangyákban
  outside: number; scouts: number; nurses: number; resting: number; helpers: number; work(k: number): number;
  update(workers: number, shares: WorkShares, conditions: CrewConditions): void;
}

interface MarkData {                      // felszíni jelölés (M1-08); a kamrajelölés az M3-ban jön
  readonly id: MarkId;
  readonly kind: 'gather' | 'avoid';      // később: 'chamber' purpose-szal ('brood' | 'store' | 'wintering')
  readonly x: Mm; readonly z: Mm; readonly radiusMm: Mm;
}

interface ColonyTraits {                  // a faj alapértékeinek szorzói, a kész fejlesztésekből számolva
  readonly maxPopulation: number; readonly carryScale: number; readonly speedScale: number;
  readonly broodScale: number; readonly forageScale: number; readonly digScale: number;
}   // a mezők az M2-08-ban a valósághű fejlesztésekhez igazodnak (ADR-0034)

interface ColonyProject {                 // egy épülő fejlesztés (M2-08, ADR-0034); mentett állapot
  readonly upgrade: UpgradeId;
  readonly materialLeftMg: Mg;            // amit a tartalékból még fel kell használnia
  readonly workLeft: number;              // hátralévő munka (hangya-másodperc vagy fuvar)
}

interface ReserveLedger {
  reserveNeed(): Mg;                      // előre látható szükséglet; ősszel a teleléshez szükséges mennyiség
  spendable(r: Resource): Mg;             // a készlet szükségleten felüli része: ebből lehet fejleszteni
}
```

- **Arányok** (M1-08, [ADR-0026](adr/0026-munkamegosztas-es-jelolesek.md)): a kint dolgozók létszámából minden munkafajta legfeljebb a saját részét kapja (kvóta, legnagyobb maradék). Ami 0%, azt nem végzik; a fel nem használt kvóta a fészekben marad. A felderítésnek nincs aránya. Az egyedi hangya a kvótán belül továbbra is maga választ.
- **Jelölések:** a „gyűjtsetek itt” jelölésen belüli munkák pontszáma háromszoros, és a felderítők arra is járnak. A „kerüljétek” területre nem kerül munka, és az útkeresés ott cellánkénti többletköltséggel számol (nem fal). A bejárat környéke nem jelölhető kerülendőnek. Legfeljebb 8 jelölés, 15–60 mm sugárral.
- **Osztagok** (MS-05b, [ADR-0064](adr/0064-osztagok-a-szabad-hangyakbol.md)): legfeljebb három `Squad`, tagjaik névvel ismertek, és csak a szabad hangyák közül kerülnek ki (`SquadRecruits`). Az `NpcBrain` a tagokat az elosztó előtt a `Rallying` megbízáshoz küldi, ha az osztag szolgálatban van (`onDuty`: nem esőben, éjjel csak éjjeli parancsra); a forduló a gyűjtőké. A `WorkerOrder` és a `CrewPlan` a tagokat kihagyja, élőben és távollétben ugyanúgy. Vadászathoz kinti dolgozók is kölcsönvehetők (M8-15, [ADR-0159](adr/0159-vadaszok-a-kinti-munkabol.md)): számukat a `LentWorkers` a létszámokból számolja, a `CrewPlan` a kinti munkákból vonja le, és a `SquadSystem` adja vissza őket. A `SquadSystem` a munka előtt zárja le, amelyik véget ért. Hogy mi tartja bent a hangyákat, azt a közös `Shelter` mondja meg.
- **Élő zsákmány** (MS-08, [ADR-0065](adr/0065-elo-zsakmany-a-kertben.md)): a kert órájának minden 75 perces rése egy rovart hoz (`PreyVisits`), darabszám-korlát nélkül, ezért élőben és távollétben ugyanazok jönnek. A `PreyMotion` a hangyák `Locomotion` és `RouteFollower` osztályával járatja őket; a hangyákat az `AntsNear` kapun át látja. A nézet külön `SnapshotBuffer`-ből rajzol. Az `AphidSystem` a katicalárvák fogyasztását az `AphidHunt`-tól kérdezi, és a lépést az érkezésüknél és távozásuknál kettéosztja.
- **Vadászat** (MS-09, [ADR-0066](adr/0066-vadaszat-osztagokkal.md)): az osztag célja rovar is lehet (`order.prey`). A `HuntSystem` a `SquadSystem` után, a munka előtt fut 100 ms-onként: az osztag helyét a rovarhoz igazítja, kimondja a támadást, és a rovart tartó hangyák (`STEP_FIGHT`) számával lépteti a `Struggle`-t. Ez seedelt küszöbökkel dolgozó Poisson-folyamat, ezért lépésméret-független. A `HuntEnding` zárja le: élelmet tesz le, hangyát vesz ki (halál vagy pihenés a `DifficultyPolicy` szerint), és `HuntEnded` eseményt küld. A járást a `Hunting` megbízás adja (`stalk → seize → fight`). Távolléti lépésben a vadászat véget ér.
- **Ellenfelek jelölése** (MS-09b, [ADR-0072](adr/0072-ellenfelek-jelolese-es-eselye.md)): a `FoePresenter` a kattintott rovar nehézségét (`QuarryBalance.rank`) és a mutatott rovar elleni esélyt adja (`huntOdds`, `antsForGoodOdds`). A rajzolt helyet a `PreyLayer.placeSigns` képkockánként egy `ScreenAnchor`-ba írja, és a `FoeSigns` címkéje React-renderelés nélkül mozog vele. Szabály és mentés nem változik. Az állandó tűket (M8-14, [ADR-0158](adr/0158-rovarok-jelolese.md)) a `PinMarks` rajzolja ugyanott, két példányosított hívással. A növényi élelem tűi (M8-18, [ADR-0162](adr/0162-novenyi-elelem-jelolese.md)) a `FoodPins`-ben vannak; hogy egy kattintás tűt, rovart, talajt vagy növényt ér, a `GardenPicks` dönti el.
- **Portyázó pók** (MS-11, [ADR-0067](adr/0067-portyazo-pok-es-riado.md)): a pók a `PreyHerd` tagja, de a `SpiderSystem` hozza be a kert napi órájához kötött, seedelt percben. Élőben minden 100 ms-ban a `LoneAnts`-tól kéri a legközelebbi magányos hangyát, és a `PreyMotion.rush` viszi oda; távollétben a lépés alatt esedékes fogásokat húzza ki. A `SpiderBite` dönt halál és ijedtség között. A vadászatok után, a munka előtt fut.
- **Riadó** (MS-11): a `TemporaryDirectives.alarmUntil`; a `DirectiveLens.stayIn` olvassa, ezért a `Shelter` élőben és távollétben is mindenkit bent tart. A `ShiftSystem` zárja le, ha letelt.
- A mentésben a `directives.workShares` és a `world.marks` tartja (7-es séma); egy döntési jegyzet futó eltolását a `directives.shift` (16-os séma).
- A fejlesztések adatként élnek (`content/upgrades`): anyag és munka, feltétel (bélyegző), hatás. A modell a faj értékeit mindig a `ColonyTraits` szorzóival együtt olvassa, így egy új fejlesztés új adatsor, nem új `if`-ág.
- **Valósághű fejlesztések** (M2-08, [ADR-0034](adr/0034-fejlesztesek-megfigyelesek-es-kerti-ev.md)): minden fejlesztés egy valódi hangyaviselkedés vagy építmény, és a hangyák idővel valósítják meg.
  - Megvalósítás ([ADR-0049](adr/0049-tobblet-es-fejlesztesek.md)): a fenti `ColonyProject` és `ReserveLedger` helyett `ColonyProjects` (haladás fejlesztésenként, 0 … 1) és `SurplusLedger` (`surplusMg`). Egyelőre nincs `ColonyTraits`: a három hatás a saját helyén kérdezi meg, kész-e a fejlesztés (`BroodDevelopment`, `QueenLaying` és `queenNurses`, `DemandPlanner.recruitFor`). Az építés most szabály; a térbeli munka az M2-08b-ben jön.
  - A `StartProject` parancs egy `ColonyProject`-et indít: a tartalékból anyagot, a dolgozóktól munkát kér, és halad. Az építés térbeli munka (távollétben a mért útidőből), a biológiai fejlesztés szabály.
  - A kész fejlesztés a `ColonyTraits`-en át hat, vagy az egyedeken: a bőven etetett lárvákból kikelő dolgozó mérete a kikeléskor dől el, és a hangya adata lesz.
- **Fejlesztési fa** (M5-04, [ADR-0094](adr/0094-fejlesztesi-fa.md)): 27 fejlesztés öt ágban, 1–3 szinttel. A `ColonyProjects` a kész szinteket (`levels`) és a következő szint haladását (`progress`) tartja; a `content/balance/upgrades` szintenkénti listáiból az `atLevel` adja a hatás értékét. A megnyitást az `upgradeGates` dönti el (szülő 1. szintje és egy feltétel: bélyeg, lezárt eső, létszám, évszak), az árat a `MissionLog` pontja (1 / 2 / 4) és a szintenként kétszeres többlet és munka. Az új hatások az `upgradeEffects.ts` és az `aphidUpgrades.ts` függvényein át a szabályokban hatnak (`DemandPlanner`, `TrailSystem`, `Scouting`, `BroodDevelopment`, `Privation`, `LaborAllocator`, `ChamberWarmth`, `NeedsEvaluator`, `MoistureRules`, `NestRoom`, `BroodChambers`, `Struggle`, `SpiderSystem`, `Guards`, `NpcBrain`, `AphidSystem`), ezért élőben és távollétben ugyanaz történik.
- **A hangyák fája** (M5-04b, [ADR-0128](adr/0128-hangyak-fejlesztesi-faja.md)): 35 további fejlesztés hat ágban (`content/balance/antUpgrades.ts`, `UPGRADE_TREES.ants`). A hatásuk egy-egy szám a `ColonyProjects.skills` objektumban (`AntSkills`), ami csak egy szint elkészültekor számolódik újra; az élő agy, a távolléti munka és a szabályok ezt olvassák. Új mentési séma nincs: a hiányzó fejlesztés 0. szintű.
- **Rövid küldetések** (MS-22a, [ADR-0068](adr/0068-rovid-kuldetesek.md)): három hely a `MissionLog`-ban, sorrendben vadászat, osztag, védelem. A `MissionCounter` (`EventTap`) a krónika rögzítője elé kötve olvassa az eseményeket (`HuntEnded`, `SquadTook`, `SpiderLeft`), élőben és távollétben ugyanúgy. Az M5-02g óta a hordás minden felvett falatnál lép (`SquadTook`), nem az osztag végén ([ADR-0100](adr/0100-egyseges-elelem-mertekegyseg.md)). A `MissionSystem` másodpercenként méri az időhöz kötött célokat (kezdőidőponttal, ezért lépésméret-független), kiadja a jutalmat, és a seedelt `missions` folyamból új küldetést oszt. Ha az élelemnek nincs hely a kertben, a küldetés megvárja. `SwapMission { slot }`: kerti óránként egy csere; `SpendPoint`: egy pont az épülő, többletből készülő fejlesztés negyede; `SeeMissions`: a pötty eltűnik. Az M8-27 óta a jelölt őrhely is kint lévő csoport (`groupsOut`), és megszakadáskor az idő megáll, nem nullázódik ([ADR-0179](adr/0179-egyertelmu-panelek.md)).
- **Felderítés** (MS-04, [ADR-0069](adr/0069-felderites-es-rejtett-elelem.md)): a `GardenSight` tartja, mit láttak a hangyák: a kert 20 mm-es négyzeteinek utolsó bejárását, a látott élelmet és rovarokat. A `SightSystem` másodpercenként frissíti, a rovarok lépése után. A szabályok nem olvassák, csak a nézet: a `Food` lekérdezés csak a látott élelmet adja (a `total` mindet), a `Prey` és a rovarok pillanatképe csak a látott rovart (az M5-02b óta a pókot is), a `Sight` pedig a terep tisztaságát, amiből a `GardenVeil` a talaj és a fű közös fátylát rajzolja. A munka nélküli gyűjtő és fejő (`TASK_SEARCH`) csak a bejárattól 100 mm-en belül keres.
  - **Hadiköd** (M5-02b, [ADR-0086](adr/0086-hadikod.md)): a `walked` 1 alatti értéke a bejáratlan négyzet (távollétben a keresés haladása). Ahol 5 kerti perce nem jár hangya, a `GardenVeil` erősebb halvány ködöt rajzol, és alatta a dinamikus dolgok (élelem, rovarok, pók, levéltetvek) nem látszanak; a `Food` a kolónia által ismert élelmet ott is adja. A vastag felhő egyelőre nincs.
  - **Részletességi szintek** (M7-02c3, [ADR-0103](adr/0103-reszletessegi-szintek-a-nagy-erdoben.md)): a 20 m-es erdőben a `ForestRegions.detail` régiónként adja, hogy felfedezetlen, régen vagy most látott-e. A `Sight` `far` mezőjéből a `ForestVeil` a fátylat, a `FarForestView` és a `FarGrass` (`src/app/scene/forest/far`) az aljnövényzetet és a fűfoltokat rajzolja. Az utolsó bejárás ideje nem kerül a mentésbe. Az M8-28 óta a bejárt régiók padlója hangya nélkül is megmarad, a nézett helyhez legközelebbi régiókban (`KnownRegions`); osztag, őrhely és gyűjtőjelölés az egész erdőbe küldhető ([ADR-0180](adr/0180-felderites-az-egesz-erdoben.md)).
  - **Erdei modellek** (M7-03a, [ADR-0108](adr/0108-erdei-modellek.md)): a `ForestLayer` fogja össze a 2 m-es és a 20 m-es erdő nézeteit. A `models/` alatti `bakeModels` a törzseket, rönköket és az avart a talajra süti; a `NearWoodView` a közeli, a `FarWoodView` a távoli fákat rajzolja, távolság szerinti részletességgel. A `CanopyShade` a lomb mozgó árnyékát teszi a talaj és a fű színére.
  - **Bokrok és kis fák** (M7-03b, [ADR-0109](adr/0109-bokrok-es-kis-fak.md)): a `NearPlantsView` a 2 m-es erdő növényeit rajzolja, évszak szerinti terméssel; a `FarPlantsView` a 20 m-esét, ahol már járt hangya. A távolság szerinti, négyzetenkénti sütés közös osztálya a `LodChunks` (a `FarWoodView` is ezt használja).
  - **Pásztázás és minitérkép** (M7-02d, [ADR-0104](adr/0104-pasztazas-es-minimap.md)): az erdei kamera az egész 20 m-es erdő fölött mozog. A `CameraKeys` a WASD-t és a nyilakat a `CameraInput` pásztázására fordítja. A `MinimapPresenter` 4 Hz-cel a `Sight`, a `Food`, a `Squads` válaszából és a két pillanatképből rajzolja a térképet. A kattintás a `CameraController` portján (`CameraFocus`) át a jelenet `CameraGlide`-jához jut.
- **Feromonút** (MS-06, [ADR-0070](adr/0070-feromonut.md)): legfeljebb három `Trail`, mindegyik a bejárattól induló vonal és egy erősség. A `TrailSystem` a munka előtt fut másodpercenként: szabad hangyákat küld a tervet lerakni (`SquadRecruits`; `TrailLaying` megbízás), és halványítja az élő utakat. Az `NpcBrain` a talpa alatti út szerint gyorsítja a hangyát, és ha élelmet visz, erősíti az utat. A `SurfaceNav` az úton kívüli cellákat drágítja, amíg van élő út; ezt az `AgentLabor` csak az utak változásakor frissíti. Az elosztó az út végénél lévő munkát többre értékeli. Távollétben az `awayTrails` adja a lerakást és a rövidebb útidőt.
- **Földmunka és fedett út** (M8-02, [ADR-0146](adr/0146-fedett-ut-a-kupac-foldjebol.md)): ami az erdőben földből épül, az egy `BuildSite` (`domain/works`); a `BuildSites` adja a következőt. A `LaborPlanSystem` egy `build` munkát tart fenn, amíg van mit építeni és van föld; a `Building` megbízás (távollétben az `AwayBuilding`) a `WorldOps.takeSoil`-lal veszi el a kupacról. A `Roof` az út teteje; a `dryWays` jelzi, hogy csak az eső tartja bent a hangyákat, és a `keptIn` dönti el, melyik hely érhető el ilyenkor.
- **Sánc és raktárak** (M8-03, [ADR-0147](adr/0147-vedosanc-es-eloretolt-raktar.md)): az `Earthworks` tartja őket (`EarthRing` = `BuildSite`), az `AllSites` fűzi össze az utak tetejével. A raktár készlete közönséges `FoodItem` (`depot` fajta, azonosítója a raktár helye), saját hordó munkával; a `DepotStore` dönti el, melyik élelem kerül oda, a `Depositing` megbízás teszi le (távollétben az `AwayWork`). A `RobberySystem` kerti naponta egyszer húz. A `keepsOut` csökkenti a befolyó esőt (`MoistureRules`, `FloodSystem`).
- **Második bejárat** (M8-04, [ADR-0148](adr/0148-masodik-bejarat.md)): a `NestDoors` (`Earthworks.doors`) a kijáratok listája; a `follow`-ra iratkozik fel a gráf (`Pathfinder.openDoor`), a kupac (`EntranceMound.openHole`), a nedvesség (`addShaftCells`) és a két ásás. Az aknát a `DigPlan` ásatja, és ő nyitja meg. Két ajtó közül a `nav/doorChoice` választ a teljes út hossza szerint.
- **Nagy kolónia** (M8-05, [ADR-0149](adr/0149-ezer-hangya.md)): 150 dolgozó fölött a `Lounging` a tétleneket a `settle` lépéssel szabad cellába állítja (`RouteFollower.sidestep`); a `ForageGrounds.grow` a növekedési szint szerint bővíti a kijelölt területet, a gyümölcsét a `GroundFood.drawFruit` húzza.
- **Őrség** (MS-10, [ADR-0071](adr/0071-orseg-es-orhelyek.md)): a `guard` arány létszámát a `GuardSystem` másodpercenként névre szóló őrökkel tölti fel, és egyenlően osztja el az őrhelyek (`Post`) között; kijelölt őrhely nélkül a bejáratnál állnak. Egy őrhely csapata `Squad` (100 + a hely száma), ezért a `Rallying`, a `Hunting` és a `HuntSystem` változatlanul viszi. A `Squads` tartja a `Guards`-ot: az osztagba hívott őr megőrzi a helyét, és nem számít a tartalékból kivettnek. Legalább 8 őr rátámad a 100 mm-en belüli pókra, és ott a `LoneAnts` nem ad neki áldozatot; a kevesebb `GuardsWarned` eseményt küld. Távollétben egy erős őrhely mellett a pók nem visz el senkit.
- **A bejárat lezárása** (MS-07, [ADR-0073](adr/0073-bejarat-lezarasa-es-beazo-eso.md)): a `TemporaryDirectives.seal` (`EntranceSeal`) négy fázisa: `open`, `closing`, `sealed`, `opening`. A `SealSystem` (a `ShiftSystem` után) tömi be a lyukat, amint mindenki bent van, legfeljebb 10 perc múlva, és nyitja ki az utolsó eső után egy órával (`autoOpenAt`, a `WeatherHistory`-ból). Amíg nincs nyitva, a `DirectiveLens.stayIn` mindenkit bent tart. Amíg esik és a lyuk nincs betömve, a `MoistureRules` a bejárat felőli sekély cellákba vizet enged (`inflow`). A 0,74 fölött átázott zónában a `BroodDevelopment` nem fejleszt, a `Waterlogging` pedig fiókát fojt meg (felezési idő × halálozási szorzó; a töredék a `Hardship.drowned`). A `LoneAnts` a nyitott, őrizetlen bejáratnál bárkit a póknak ad.
- **Fiókamentés és önműködő zárás** (MS-07b, [ADR-0075](adr/0075-fiokamentes-es-onmukodo-zaras.md)): a `TemporaryDirectives.rescue` (`BroodRescue`) a célkamrát és a fiókák régi helyét tartja. Amíg tart, a `RuleSystem` a `RuleContext.rescueTo`-val a `BroodSiting`-et a célkamrára állítja; élőben a fészekben lévő dolgozók a következő döntésüknél hordani kezdenek (`BrainContext.rescuing`, korlát nélküli `BroodCarrying`), a nem fiókakamrák is kapnak fiókahelyet (`LaborPlaces.rescue`); távollétben az `AwayNursing` a szabad dolgozókkal hord. A célt a `RescueDepth` adja (a befolyó víz határa alatti legmélyebb fiókakamra, ennek híján a legmélyebb kamra). A `RescueSystem` az eső után egy órával fejezi be. Az `AutoSealSystem` (a `SealSystem` előtt) a kész `autoSeal` fejlesztéssel, bekapcsolt kapcsolónál az `EntranceWatch` szerint (eső most vagy a következő órában, pók 70 mm-en belül) zár, sekély fiókáknál ment is, és a maga zárta bejáratot (`byColony`) nyitja. A fejlesztés kapuja a `rainSealed` jelző (`UpgradeGate`, `gateOpen`).
- **Nagy események** (M5-03a, [ADR-0127](adr/0127-kert-meselo-es-felhoszakadas.md)): a `StorySystem` az időjárás előtt fut, és 2–3 kerti naponta, seedelt húzással dönt. A felhőszakadást (`Weather.storm`) a `WeatherChain.drawn` esőként adja a láncba, ezért az előrejelzés, az `EntranceWatch` és a `MoistureRules` ugyanazt látja; a víz ilyenkor az `inflow.burst` szerint folyik. A `FloodSystem` az időjárás után, tízperces résenként számolja a megfulladt dolgozókat és az elázott készletet, a végén `CloudburstOver` eseményt küld. A kártyát és a hírt a `StormPresenter` adja; a gombjai a `SealEntrance` és a `RescueBrood` parancsot küldik.
- **Lakoma** (M5-03b, [ADR-0129](adr/0129-lakoma-es-veszteseg-magyarazatok.md)): a `StorySystem` a többi alkalmán a `FeastSystem.fall`-t hívja, amely a `FoodSpawner.drop`-pal ejt egy nagy darabot. A `FeastSystem` a rovarok előtt fut: a `PreyHerd.lure`-t a lakomára állítja (e körül jár a pók; nincs mentve), 40–80 perc múlva a `PreyVisits.callNear`-rel hívja a pókot, csak élőben, a végén `FeastOver` eseményt küld. A nézet a `Feast` lekérdezést látja; a `FeastPresenter` gombjai a `FormSquad`, a `PlacePost` és az `AssignWorkers` parancsot küldik. A nagy veszteségek magyarázatát a `chronicleSentences.lossReason` választja ki a krónikasorhoz.
- **Hálószövő pók** (M7-06, [ADR-0130](adr/0130-haloszovo-pok.md)): a `WebWatch` egy hálót tart. A `WebSystem` az NPC-ütemben fut: a `WebRoutes` saját távolságmezőjén talált út egy pontjára seedelt húzással szövi, élőben a szálakba lépő, távollétben a gyűjtő hangyát kapja el (`SpiderBite`), és a közelben őrző osztag erejével bontja. Eseményei: `WebSpun`, `WebGone`. A nézet a `Web` lekérdezést látja (`WebView`, minitérkép); a `WebPresenter` gombjai a `MarkSurface` és a `FormSquad` parancsot küldik.
- **Különleges erdőrészek** (M7-07, M7-08, [ADR-0131](adr/0131-kulonleges-erdoreszek.md)): a `Wilds` tartja, melyik átjárót találták meg és melyik nyitott; a helyek a `content/blueprints/wildPlaces.ts`-ben vannak. A `WildSystem` az NPC-ütemben fut: a járt négyzetekből megtalálja az átjárót, a fejlesztés első szintjénél nyit, réseként élelmet hoz (és hírt ad róla a `foodNews`-szal), és naponta korlátozva elkap egy gyűjtőt, amikor a hely veszélye él (`perilous`: százlábú, déli hőség, esővíz). A fejlesztés kapuja (`passage`) a `Passages.has`. Eseményei: `WildFound`, `WildOpened`, `WildStruck`. A talaj lassítása a `ForestAreas.paceAt`-ban van. A nézet a `Wilds` lekérdezést látja (`WildView`, minitérkép, Építmények lap).
- **Kismadár** (MV-01, [ADR-0170](adr/0170-kismadar-a-tisztason.md)): a `BirdVisits` a kert idejének réseiből húzza a látogatást a teljes forgatókönyvével; nincs mentett állapota. A nézet a `Bird` lekérdezést látja (`BirdLayer`, `view3d/bird`), és a szimulált időből rajzol; a jel és a hangok a `SightingController`-en mennek át. Hibakereséshez: `DebugCallBird`.
- **Éhes madár** (MV-02, [ADR-0171](adr/0171-az-ehes-madar.md)): a `BirdSystem` a vadászatok mellett, a munka előtt fut, és a látogatás minden pillanatát akkor számolja el, amikor a kert ideje átlép rajta. A csípés célját a `BeakAim` adja a szabálynak és a `BirdAim` lekérdezésen át a képnek is. Események: `BirdComing`, `BirdStruck`, `BirdLeft`. A mentett állapot a `BirdWatch`. Hibakereséshez: `DebugCallBird` `hungry` jelzővel.
- **Apró élet** (MV-03, [ADR-0174](adr/0174-apro-elet-az-erdoben.md)): csak a nézetben él. A `ForestLife` a `critterKinds` szerint oszt lakhelyet (`homes`), a `critterShares` dönti el, ki van itt az évnap, a fény és az időjárás szerint, a `CritterStage` fajonként egy rajzolással jeleníti meg. A hulló és sodródó dolgokat a `ForestAir` tartja (`FallingThings`, `GossamerView`, a felhőárnyék ereje a `CanopyShade`-ben). Hibakereséshez a `SightingController.lookForSmall` viszi oda a kamerát.
- **Lesben állók és katica** (MV-04, [ADR-0175](adr/0175-hangyaleso-es-katica.md)): az `AmbushSystem` az `AmbushWatch` listáját viszi; a fajonként eltérőt az `AmbushHabit` adja (`AntlionHabit`). Élőben a közel érő hangya az áldozat, távollétben a gyűjtők közül húz. A `LadybirdSystem` a `LadybirdWatch` szerint fogyasztja a tetveket, az őrök és osztagok erejétől elrepül. Események: `AmbushFound`, `AmbushStruck`, `AmbushGone`, `LadybirdCame`, `LadybirdLeft`. A nézet a `Beasts` lekérdezést látja (`BeastLayer`, `view3d/beast`, minitérkép); a `BeastPresenter` gombjai a `MarkSurface` és a `FormSquad` parancsot küldik. A vendégeket a `GardenGuests` fogja össze. Hibakereséshez: `DebugCallAmbush`, `DebugCallLadybird`.
- **Nagy állatok** (MV-05, [ADR-0176](adr/0176-nagy-allatok.md)): a varangy és a gyík lesben álló (`SitterHabit`, a helyüket a `LurkPlaces` adja). A sün és a mókus látogatását a `RoamVisits` előre megírja, a `RoamSystem` játssza le: hazaijeszti a közeli hangyákat, és a `FoodLeaver`rel élelmet hagy hátra (`RoamerCame`, `DebugCallRoamer`). A nézet: `app/scene/animal` (`SitterGuest`, `RoamerLayer`) és `view3d/animal` (`AnimalRig`, állatonként egy `…Shape` és egy `…Moves`). A képernyő széli jelölést minden vendégnek a `GuestMark` adja; a fű mozgását egyszerre egy állat kapja.
- **Tápláléklánc és meglesett jelenetek** (MV-06, [ADR-0177](adr/0177-taplaleklanc-es-meglesett-jelenetek.md)): a közös jelenetek csak a nézetben élnek (`app/scene/foodweb`: `WebCatch`, `CricketEscape`; a vörösbegy hernyója a `BirdLayer`-ben, a sün gilisztája a `RoamerLayer`-ben, mindegyik egy `PreyShown`; a szitakötő legye a `ForestLife`-ban, `hawkPreyAt`). Aki látható dolgot rajzol, a `glimpse`-szel beírja a `Glimpses`-be; a `SightingWatcher` ebből veszi észre, mit lát a játékos, és a `SightingsPresenter`-en át `NoteSighting` parancsot küld. A `SightingLog` tárolja, a `Sightings` lekérdezés adja a napló „Meglesve” lapjának; `SeeSightings`: a pötty eltűnik.
- **Gyűjtőterületek** (MJ-01, [ADR-0143](adr/0143-szukosseg-es-tet.md)): a `ForageGrounds` tartja 19 × 19 egyméteres terület fáradtságát és a választottat; a `WorldOps.takeFood` fárasztja, a `FoodSystem` résenként pihenteti. A `GroundFood` dönti el, megjön-e a szétszórt élelem, és húzza a választott terület sajátját. A `MarkRegistry` a választott területet gyűjtőjelölésként kezeli. Parancs: `ChooseGrounds`; lekérdezés: `Grounds`.
- **Növekedési szintek** (MJ-02, [ADR-0144](adr/0144-novekedesi-szintek.md)): a `GrowthLevels` (a `Colony.growth`) tartja az elért szintet és a régi kolónia méretét; a `QueenLaying` `growth` tényezője fogja vissza a petézést. Az igényeket a `growthNeeds` a zónákból, az őrségből és a gyűjtőterületből számolja. Parancs: `GrowUp`; lekérdezés: `Growth`.
- **Döntések belépéskor** (MJ-03, [ADR-0145](adr/0145-dontesek-belepeskor.md)): a `situationsAfter` a lekérdezésekből olvassa ki, mi vár döntésre a távollét után; a `ReturnPresenter` egyszer, az utánaszámolás végén kéri, és a válasz a szokásos parancsokat küldi. A modellben nincs új állapot.
- **Megfigyelések** (M2-07b, [ADR-0042](adr/0042-megfigyelesek-a-terepnaploban.md)): három hely a `ObservationLog`-ban, mindegyikben egy nyitott feladat a `content/observations` könyvéből. Az `ObservationSystem` (másodpercenként) az `ObservationDealer`-rel a seedelt `observations` folyamból osztja ki azt, ami most lehetséges (fióka, levéltetű, tetem, hulladék, étel a kertben). A teljesített hely a következő kerti napon (helyi éjfél, `Calendar`) kap újat. A `RecordObservation { antId }` parancsot a modell a tick határán ellenőrzi a hangya tevékenységén (`AntActivities`); a nézet csak elküldi a kattintást. `SwapObservation { slot }`: kerti naponta egy csere; `SeeObservations`: a pötty eltűnik. Esemény: `ObservationMade`. Az `ObservationsPresenter` a napló lapját, az `AntCardPresenter` a kártya „Megfigyelted” sávját adja.
- **Krónika és napi adatsor** (M2-07c, [ADR-0040](adr/0040-kronika-kiralyno-statisztika-vadaszat-es-kertreszek.md)): a `Chronicle` a kiemelt és a fontos eseményeket kóddal és paraméterekkel tartja (szöveg csak az `i18n`-ben), és kerti naponként egy összesített sort ment. Mindkettő a közös eseményekből és a nap határán készül, élőben és távollétben ugyanúgy; a nézetek a `SimulationPort`-on át kérdezik le. Megvalósítás ([ADR-0043](adr/0043-kronika-sorai-es-a-napi-adatsor.md)): a `ChronicleRecorder` a `Simulation` eseménynyelője elé tett `EventSink`, a `ChronicleSystem` a nap határát, az ínséget és a létszámcsúcsot figyeli, a `ChronicleLog` naponként legfeljebb 5 sort tart fontossági sorrendben. A kerti nap és a fali időtől függő mezők nincsenek az állapot-hash-ben.
- **Királynő-oldal, kedvencek, statisztika, mérőmagyarázat** (M2-07d, M2-07e): prezenterek a mentett adatokra. Új szabály csak a királynő öregedése (tényező a petézésben: valósághű módban a fajprofil görbéjéből, gyerek- és normál módban a mód látható görbéjéből, `DifficultyData.queenAgeing`, [ADR-0044](adr/0044-kiralyno-oldal-lathato-oregedes-es-kedvencek.md)) és az M3-02c zsúfoltsági tényezője; a mérők szintjei és küszöbei adatként élnek, a magyarázat okkódokat kap, nem kész szöveget. Megvalósítás ([ADR-0045](adr/0045-statisztika-es-meromagyarazat.md)): a szinteket a `GaugeWatch` tartja a krónikában (a `GaugeSystem` másodpercenként olvas, élőben és távollétben ugyanúgy), a port `Gauges` lekérdezése adja ki; a `GaugesPresenter` az okokat (`gaugeCauses.ts`), a `StatsPresenter` a grafikonokat, a trendmondatokat és a becsléseket (`statsSentences.ts`) kódként és számként adja.
- **Petézés üteme** (M8-01a, [ADR-0110](adr/0110-katonak-es-petezesi-utem.md)): a játékos iránya a `Rearing` a `Colony`-ban (`restrained`, `usual`, `plentiful`), a `SetLayingPace` parancs állítja. A `QueenLaying` `pace` tényezője ebből jön; a szokásos feletti petékért a szabály a készletből eteti a királynőt, és hiánynál a tényező 1 felé esik vissza. Élőben és távollétben ugyanaz fut. A választót a `QueenPresenter` adja a királynő lapjának.
- **Királynő-panel** (M8-21, [ADR-0165](adr/0165-a-kiralyno-panelje.md)): a `QueenRoaming` a szabályok közt az első; a királynő kamráját (`Queen.chamber`) a magból, a biológiai időrésből és a kamrák nedvességéből adja, mentett állapot nélkül. A `Privation` megmondja, mi gyengíti (`queen.trouble`). A `SetQueenFirst` és a `SetQueenEscort` parancs a `Rearing`-et állítja. A `QueenPresenter` a petézés fékjeit (`queenLimits.ts`) kódként és számként adja a `QueenPanel`-nek.
- **Fészek-áttekintő** (M8-22, [ADR-0168](adr/0168-a-feszek-attekintoje.md)): a `NestPresenter` a kamrák adataiból a `nestOverview.ts` tiszta függvényeivel ad mérőket, csoportokat és tanácsot a `NestPanel`-nek és a `ChamberSigns` feliratainak. A feliratokat a `ChamberSignPlacer` mozgatja képkockánként, és ő dönti el, melyikre kattintottak; azt, hogy melyik kamrának van felirata, a `ChamberController.hasSign` mondja meg; a kamera célját a `ChamberController.toShow` adja. Az ételt a fészekben mg-ban írjuk, százalékot csak a konzol ad ([ADR-0179](adr/0179-egyertelmu-panelek.md)).
- **Cukorbőség** (M8-25, [ADR-0172](adr/0172-cukorboseg.md)): a `SugarPlenty` szabály a `ProjectWork` után fut, mentett állapot nélkül. A cukor Többletéből adja a bőség mértékét (0 … 1), ennyivel eteti többet a kolóniát, és ebből jön a `QueenLaying` `plenty` tényezője és a `ProjectWork` gyorsítása. Ősszel és télen nulla. A `Chambers` lekérdezés `plenty` jelzője miatt a tele cukorkamra `plenty` állapotú, és nem jár érte új kamra javaslata.
- **Katonák** (M8-01b, [ADR-0110](adr/0110-katonak-es-petezesi-utem.md)): az irányt (`workers`, `few`, `many`) szintén a `Rearing` tartja, a `SetSoldierRearing` parancs állítja, a „Katonaiskola” fejlesztés nyitja. A `BroodDevelopment` a lárvakor felénél a `SoldierRearing` szabályt kérdezi, és a katonák külön csoportba kerülnek (`Brood.raiseSoldiers`), mert lassabban nőnek. A kaszt `worker` marad, az `Ant.soldier` jelöli; a harci erő az `Ant.strength`, az őrhelyé a `Post.strength`. A `SquadRecruits` a katonákat adja elsőként. A nézet a pillanatképben külön kasztkódot kap (`ANT_CASTE_SOLDIER`), ez adja a nagyobb méretet.
- **Döntési jegyzetek** (M2-06b, [ADR-0039](adr/0039-donesi-jegyzetek-es-ideiglenes-eltolas.md)): közelgő esőnél, sok lárvánál és kevés fehérjénél, sok hulladéknál a felület (`DecisionNotePresenter`) egy csendes jegyzetet nyit, legfeljebb egyet, két jegyzet között legalább egy kerti órával; 2 valós perc után válasz nélkül elmegy. A jegyzet nincs a modellben: válasz nélkül az állapot nem változik.
  - A válasz a `ChooseNote { option }` parancs. A `TemporaryDirectives` tartja az eltolást (kezdet, legkésőbbi vég, kerti időben; mentve, eltolás közben a hash része).
  - A munka a `DirectiveLens`-en át olvassa az arányt: a választott munka legalább 70%-ot kap (a többi arányosan csökken), a fejés a gyűjtéshez kerülhet, a pihenők kimehetnek (mozgósítás: az M2-07f óta a teljes tartalék kimegy gyűjteni), vagy mindenki bent maradhat. A játékos saját aránya közben nem változik; az `AssignWorkers` véget vet az eltolásnak.
  - A vége szabály (`ShiftSystem`): az eső kezdete, a fehérje vagy a tisztaság mérőjének visszatérése, legkésőbb 3 kerti óra. Élőben és távollétben ugyanaz a lencse és ugyanaz a szabály fut; távollétben nem nyílik jegyzet.
- **Élelem-mértékegység** (M5-02g, [ADR-0100](adr/0100-egyseges-elelem-mertekegyseg.md)): a fenti készletsáv 100%-a a `NeedLevel.fullMg`, vagyis amennyit egy ekkora dolgozó kolónia `fullBioDays` nap alatt eszik. Az élelemkártya, az osztag (`Squad.carried`, séma 50) és az „Amíg távol voltál” oldal mg-ja mellé ehhez mért % kerül (`application/presenters/storeShare.ts`).
- **Életrajz** (M2-03): a hangya számlálói (falatok, fejőutak, etetett fiókák) és „elsői” az `Ant` adatai, a mentés és a hash része. Távollétben a `ThroughputLabor` arányában nőnek.

## Idő és szimulációs ciklus

### Órák

| Óra | Forrás | Mire való |
| --- | --- | --- |
| Fali óra | `WallClock.nowEpochMs()` (infrastruktúra) | Távollét mérése, napszak, évszak |
| A kert ideje (`worldMs`) | `GameClock`, `worldMs += worldScale × (Δfali + előny)` | A véletlen világ résidői (élelem, az M1-09-től időjárás); 1×-en a fali idővel halad, gyorsításkor előrefut, szünetben áll ([ADR-0061](adr/0061-sebesseg-szunet-es-a-kert-oraja.md)); a debug világgyorsító is előreviszi ([ADR-0023](adr/0023-veletlen-elelem-es-a-kert-ideje.md)) |
| Monoton óra | `WallClock.monotonicMs()` | Képkockák közötti idő |
| Szimulációs idő (`simMs`) | `GameClock` | Mozgás; élőben 1:1 a valós idővel |
| Biológiai idő (`bioMs`) | `GameClock`, `bioMs += bioScale × dt` | Minden szabály (fejlődés, fogyasztás, elhullás) |

A gyorsítás **a biológiát skálázza, nem a mozgást**. Az alapítás alatt a `bioScale` kb. 200 (60 biológiai óra kb. 18 perc alatt), a királynő közben normál sebességgel mozog. Normál tempóban a `bioScale` a faj és a nehézség adataiból jön úgy, hogy meleg évszakban petétől dolgozóig 2–3 valós nap teljen el. Hidegben a `ThermalResponse` ezt tovább lassítja, egy küszöb alatt megállítja.

```ts
interface TimePolicy { readonly bioScale: number; readonly offline: 'frozen' | 'simulated' }
// GamePhase: 'landing' (a királynő leszáll és beássa magát; frozen) | 'founding' (bioScale ≈ 200, frozen)
//          | 'established' (simulated). A kódban az M0-07-ig a középső fázis még 'relocation'.
// A fázisonkénti értékek a content/balance/time.ts-ben vannak.

class TimeController implements TimePolicy {   // az aktuális fázis és a hatályos szabály
  readonly phase: GamePhase;
  readonly bioScaleOverride: number | null;    // debug időgyorsító; amíg be van állítva, felülírja a fázisét
  readonly worldScaleOverride: number | null;  // M1-05: debug világgyorsító (1–600) a kert idejének
}

class GameClock {
  tick; simMs; bioMs; wallMs; worldMs;
  advance(dtSim: SimMs, bioScale: number, wall: EpochMs, worldScale = 1): void;
}

interface Calendar {                     // port; a domain nem ismeri az időzónát
  minuteOfDay(at: EpochMs): number;      // a helyi óra perce, 0–1439
  daylightSavingMin(at: EpochMs): number; // a nyári időszámítás eltolása (0 vagy 60)
  dayOfYear(at: EpochMs): number;        // 0–365, helyi idő szerint (északi félteke)
}
```

- **Napszak** (M1-12, [ADR-0030](adr/0030-napszak-harmat-es-beallitasok.md)): a `DayCycle` a helyi órából napidőt számol (a nyári időszámítás nélkül), és abból a nap magasságát és irányát a kert szélességén (47,5°) és az év napján. Ebből jön a fázis (éjszaka, hajnal, nappal, alkony), az éjszakaiság (0–1), a harmat, a kiküldhetők aránya, a déli pihenő és a pihenés.
  - A `DaySystem` (`day`, másodpercenként, az időjárás után) frissíti, és a kint lévő hangyákat itatja a harmatból.
  - A viselkedés csak akkor követi a napszakot, ha a játékos be nem kapcsolta ki (`SetFollowDay`); a fények mindig követik.
  - A mentésben a `world.day` tartja (`follow` és a debug rögzítés, 10-es séma); a többi a kert órájából számolható.

A domain sosem olvassa az órát: a `TimeKeeper` adja át neki a lépés idejét és a fali időbélyeget, a napszakot és az év napját pedig a `Calendar` porton keresztül kérdezi. A debug dátumeltolás a `BrowserCalendar` megvalósításában él, a modell nem tud róla.

### Ütemező

A `Simulation` 20 ms-os alaplépéssel halad. A rendszereknek saját periódusuk van, és minden érték másodpercre vetített, nem „tickenkénti”:

| Rendszer | Periódus |
| --- | --- |
| NPC-hangyák (döntés + mozgás) | 100 ms |
| Gazdaság (szabályok, mérők, munkaigény) | 1000 ms |
| Időjárás és nedvesség, napszak, a kert élelme, a levéltetvek | 1000 ms |
| Később: a játékos hangyája | 20 ms |

Így a hangya-mód 20 ms-os, reszponzív mozgása új rendszerként jön, az ütemező átírása nélkül.

```ts
interface SimSystem { readonly id: string; readonly periodMs: number; update(ctx: SystemContext): void }
interface SystemContext {                // egyetlen, újrahasznált objektum: a rendszer nem tarthatja meg
  state: SimState; events: EventSink; tick; simMs; bioMs; wallMs;
  dtSim: SimMs; dtBio: BioMs;            // az előző futás óta eltelt idő
}

class Simulation {
  enqueue(cmd: Command): void;           // a következő lépés elején lép érvénybe
  step(wall: EpochMs): void;             // parancsok → óra (+20 ms) → esedékes rendszerek
  stateHash(): number;
}
```

- A periódusnak az alaplépés pozitív egész többszörösének kell lennie, a rendszerazonosítóknak egyedinek. Ezt az ütemező induláskor ellenőrzi.
- Egy tickben az esedékes rendszerek a regisztráció sorrendjében futnak. A játékban az M2-03 óta: `climate` → `day` → `economy` → a munka rendszerei → `garden` → `herds`. Az `economy` azért fut a munka előtt, hogy a szabályok által elvett hangya helye ugyanabban a tickben felszabaduljon ([ADR-0035](adr/0035-nehezseg-elhullas-tetemek-es-uj-jatek.md)).
- A `dtBio` az előző futás óta ténylegesen eltelt biológiai idő. Akkor is pontos, ha közben megváltozott a `bioScale`.
- A `Simulation` semmit nem olvas magától: a lépés fali idejét, a seedet és a parancsokat kívülről kapja. Élőben a `GameLoop` lépteti, távollét után a `CatchUpRun`, tesztben a teszt.

### Képkocka

```
minden képkocka:
  a gép órája és a monoton óra kiolvasása (machineDt, perfDt)
  ha machineDt < −1 s         → visszaugrott a gép órája: anomália, nincs jóváírás,
                                 a játékidő a monoton órával halad
  játékidő = max(előző játékidő + perfDt, a gép órája)          (sosem csökken)
  megéletlen = a gép órája − előző játékidő
  ha megéletlen > 0 és (perfDt > 1,5 s vagy megéletlen − perfDt > 5 s)
                              → „rés” (rejtett fül, alvó gép, zárt játék): élő rész =
                                min(perfDt, 250 ms, megéletlen), a többi a GapPolicy-é
  különben élő rész = perfDt
  acc += min(élő rész, 250 ms) × sebesség (a lassan rajzoló gép így lassul, de nem áll meg)
  legfeljebb 3 × sebesség alaplépés; a teljes lépésnyi maradék is rés (GapPolicy), a tört rész marad
  események kézbesítése (EventBus.flush), képkocka-statisztika, prezenterek (≤ 4 Hz)
  renderelés alpha = acc / lépésméret interpolációval
```

- A szimuláció a **játék fali idejét** kapja (`TimeKeeper.wallNow`), nem a gép óráját. Ami a gép óráján a játék által már megélt idő mögé esik, az nem ad jóváírást: az óra visszaállítása, majd helyreállítása nem nyer időt ([ADR-0018](adr/0018-mentes-es-idougras.md)).
- A képkockánkénti mérést a `TimeKeeper` végzi, az eredményt mezőkben adja vissza, így a képkocka útvonalán nincs allokáció. A `GameLoop` lépteti a szimulációt a `SimulationDriver`-en keresztül.
- 1×-en egy képkocka minden lépése a képkocka fali idejét kapja. Gyorsításkor mindegyik a sajátját, és a kert órája a lépés többi részével előrébb lép, így a lépések az 1×-esekkel azonosak.
- A mentés a még el nem lépett maradékot is tartja (`time.pendingMs`, 13-as séma, [ADR-0033](adr/0033-tavollet-szaballyal-meretkorlat-es-a-hurok-maradeka.md)). Betöltéskor a `GameLoop.resume` ezzel folytat, így a betöltött játék ugyanazokban a képkockákban lép, mint a meg nem szakított.
- A rést az M2-05 óta a `CatchUpGapPolicy` pótolja (lásd lent), a fázis `offline` szabályát és a nehézségi korlátot betartva. A `DiscardGapPolicy` (eldobja, de számolja) a mérőjeleneté maradt.
- **Szünet és sebesség** (MS-01, [ADR-0061](adr/0061-sebesseg-szunet-es-a-kert-oraja.md)): a HUD-ról állítható (`SpeedPresenter`), 1×, 5× vagy 20×. Szünetben a képkockák és a HUD futnak tovább, és a `SimulationDriver.hold` végrehajtja a parancsokat; a fali idő továbbmegy, minden más áll. 1× felett egy képkocka legfeljebb 10 ms-ig léptet. A sebesség nem mentett, és az állapot-hash a fali időt nem tartalmazza.
- **Hibák:** ha egy szimulációs lépés kivételt dob, a ciklus megáll, és egyszer jelez (`onFatal`), mert az állapot onnantól gyanús. Ha egy eseménykezelő dob kivételt, a ciklus fut tovább (`onHandlerError`).

### Réskezelés és távollét

A hidegindítás, a háttérből visszatérő fül és a debug panel előreugrása ugyanazt az ágat használja (M2-05, [ADR-0037](adr/0037-tavollet-visszajatszas-es-atereszto-munka.md)):

1. A `TimeKeeper` résnek látja a hosszú képkockát, és a `GameLoop` átadja a `GapPolicy`-nak (`CatchUpGapPolicy`). Hidegindításnál a `TimeKeeper.resumeFrom(a mentés fali ideje)` után az első képkocka adja a rést, így a betöltés és a visszatérő fül ugyanaz az ág.
2. A pótlandó idő a modell fali idejétől a gép órájáig tart. A `planCatchUp` dönt:
   - **2 percig visszajátszás:** élő, 20 ms-os lépések, az események a felület buszára mennek.
   - **Fölötte távollét:** a `DifficultyPolicy.maxAwayMs` korlátján túli részt a kolónia az elején pihenve tölti (`Simulation.rest`: csak a kert ideje, időjárása, élelme és levéltetvei mennek). A többi `max(5 perc, idő / 8640)` hosszú lépésekben fut (`Simulation.stepAway`), a `ThroughputLabor`-ral a sétáló hangyák helyett.
3. Minden lépés megkapja a saját fali időbélyegét, így az éjszakai lassulás, az évszak és a hőmérséklet helyesen összegződik. A véletlen világ résekhez kötött húzása miatt a lépéshatárt nem kell a résekhez igazítani: az 5 perces lépés ugyanazt kapja, mint a 20 ms-os.
4. A `CatchUpRun` 8 ms-os szeletekben fut, képkockánként egyben. 100 ms felett haladásjelző jelenik meg. Amíg tart, a hurok nem lép élőben, és a mentés vár.
5. Utána a levéltetvek gondozása visszakerül a sétáló hangyákra (`TendingSwitch`), az `AgentReseater` a munkájuk helyére teszi a hangyákat, és a játék azonnal ment.

A leszállás és az alapítás alatt a távolléti idő **nem telik** (`offline: 'frozen'`): a bevezető megvárja a játékost, a rés elvész.

Távollétben a szimuláció eseményei nem a felület eseménybuszára mennek (nincs hang, nincs felugró ablak), hanem egy `AwayJournal`-ba (M2-06, [ADR-0038](adr/0038-tavollet-osszefoglalo-es-lezaro-oldal.md)).

**A napló:** az `AbsenceJournal` a távollét elején a porton át rögzíti a kolónia állapotát (dolgozók, fiókák, a három készlet, az ismert levéltetvek, a fészek hulladéka és tetemei, a királynő ereje), a munka számlálóját (`WorkTally`) és az időjárás óráit (`Weather.hoursSeen`). Közben gyűjti az eseményeket: megjelent és elvitt élelemdarabok, felfedezett levéltetvek, kikeltek, elhullottak okonként, ismerősök, kihalás.

**Az összefoglaló:** a végén ezekből kódok és számok lesznek (`AbsenceRecord`). Akkor kerül a modellbe (`Simulation.recordAbsence`, `Chronicle`, a mentés része), ha a távollét legalább 15 perc, vagy ha fontos dolog történt: ismerős halála, a királynő gyengülése vagy halála, kihalás. A 2 percig tartó visszajátszásnak nincs összefoglalója; egy rövid, csendes távollét a korábbit érintetlenül hagyja.

**A lap:** az `AwaySummaryPresenter` a pótlás után megnyitja az olvasatlant, néhány mondattal (`ui/screens/journal/absenceSentences`) és az előtte–most számokkal. Bezáráskor a `SeeAbsence` parancs jelzi az olvasást, és a távollétben elhunyt ismerősök csendes sorai ekkor jönnek (`DeparturesPresenter.recall`). Az M2-07 óta a lap a terepnapló „Amíg távol voltál” lapja: az új összefoglaló ott nyitja meg a naplót, és a lap elhagyása vagy a napló bezárása az olvasás. A legutóbbi a következő összefoglalóig ott marad. Ha a kolónia kihalt, utána a lezáró oldal következik (`ColonyClosingPresenter`, `ColonyLife` lekérdezés, `ColonyRecord`).

**Szünet:** a megalapozott kolóniánál nincs valódi szünet, a megnyitott ablakok sem állítják meg az időt; csak a „befagyasztott” fázisok és a debug panel.

## Évszak, időjárás és a véletlen világ

A világ magától változik: az évszak a valós naptárt követi, az időjárás és az élelem véletlenszerűen jön ([ADR-0012](adr/0012-a-jatekos-szerepe-es-a-fejlodes.md), [ADR-0013](adr/0013-evszakok-es-teles.md)).

**Kerti év** (M4-01, [ADR-0034](adr/0034-fejlesztesek-megfigyelesek-es-kerti-ev.md), [ADR-0078](adr/0078-naptar-evszakok-es-kerti-ev.md)): új játéknál a valós naptár helyett választható, és az app alapértelmezése. A `SeasonClock` (`domain/time`) a játékos naptárát burkolja be: a napszak a gép órája, az év napja viszont a játék kezdete (`config.calendar.originMs`) óta eltelt fali időből jön (egy évszak 10 valós nap, a kezdés június 1.), plusz a debug eltolás (`world.season`). A `bioScale` nem változik. A választás a `config` része, játékonként rögzített; mivel az évszak a fali időből számolódik, élőben és távollétben ugyanaz. A `DaySystem` ezt a naptárat kapja, így a nappal hossza az évszakot követi; a `WeatherChain` és a `FoodSpawner` `SeasonOf`-ként kérdezi, a rés idejéből. A léghőmérséklet tiszta függvény (`airTemperatureC`); a `Season` lekérdezés adja a HUD-nak.

```ts
interface SeasonModel {                   // tiszta függvények az év napjából és a napszakból (content/balance/climate.ts)
  daylight(day: number): { sunriseMin: number; sunsetMin: number };
  sunElevation(day: number, minuteOfDay: number): number;
  airTempC(day: number, minuteOfDay: number): number;   // havi közép + napi ingás
  weights(day: number): SeasonWeights;                  // időjárás- és élelemesélyek
}

interface SoilOf {                        // zárt képlet: a felszíni hőhullám a mélységgel csillapodik és késik (M4-02)
  soilAt(depthMm: number, worldMs: number, weather: WeatherKind): number;
}

type ThermalResponse = (tempC: number) => number;   // aktivitási szorzó 0..1, Q10-szerű, küszöb alatt 0

type WeatherKind = 'clear' | 'overcast' | 'rain' | 'drought' | 'heat' | 'frost' | 'snow';
interface WeatherState { readonly kind: WeatherKind; readonly since: EpochMs; readonly wetness: number }
```

- **Résekhez kötött véletlen:** az időjárás (1 órás rések) és a véletlen élelem (10 perces rések) a kert idejének (`worldMs`, a fali időt követi) rögzített réseihez tartozik. Minden rés a saját folyamából húz (`hash(seed, résindex)`), így ugyanaz történik, akár élőben 1 másodperces, akár távollétben 5 perces lépésekkel jutunk át rajta. Egy lépés a közben lezárult összes rést sorban feldolgozza; amit egy rés hozott, az nem függhet attól, mi van már a világban.
- **Időjárás:** Markov-lánc a réseken, az évszak súlyaival. Az eső nedvesíti a felszín és a szelet felső rétegeit, elmossa a kint maradt élelmet, és behúzódásra készteti a hangyákat; a szárazság és a hőség párologtat.
- **Időjárás és nedvesség** (M1-09, [ADR-0027](adr/0027-idojaras-nedvesseg-es-viz.md)):
  - A `WeatherChain` a kert óráin húz (derült, borult, eső, szárazság, kánikula; a fagy és a hó az M4-gyel). Az évszakok súlyai addig egy nyári átlagot adó rögzített táblázat (`content/balance/weather.ts`).
  - A `Weather` a mostani fajtát, a kezdetét, a debug rögzítést és az utolsó 96 óra fajtáit tartja, hogy az élelem és a nedvesség egy később feldolgozott rés időjárását is lássa.
  - A `Moisture` két durva mező (`MoistureField`): a kert 25 × 25 cellája (20 mm) és a szelet 30 × 20 cellája (10 mm). A `MoistureRules` tízperces résekben lépteti őket, mindegyiket a saját órájának időjárásával.
  - A `ClimateSystem` (`climate`, másodpercenként) előbb az órákat húzza (`WeatherChanged`), aztán a lezárult nedvességréseket lépteti. Az élelem előtt fut, mert a `FoodSystem` a réseinek időjárását olvassa: esős résben szokásos élelem helyett esőcseppek jönnek, a földön lévő mézharmat lemosódik, a keksz és az alma elázik, eső után több a rovar.
  - Esőben (`WEATHER_BALANCE.shelter`) az `NpcSystem` behúzódást jelez: az elosztó senkit nem küld ki, a kint lévők hazamennek.
  - A mentésben a `world.weather` és a `world.moisture` tartja (8-as séma).
- **Élelem** (M1-05, [ADR-0023](adr/0023-veletlen-elelem-es-a-kert-ideje.md)):
  - A `FoodSpawner` résenként dönt arról, jelenik-e meg új élelem (40%), milyen fajta, mekkora és hol (a csupasz talaj szabad helyei közül; az évszak és az időjárás súlyai az M1-08-tól és az M1-09-től). Az új tárgy azonosítója a résből származik.
  - A `FoodSystem` (`food`, másodpercenként) húzza a lezárult réseket, és a `SurfaceFood` darabjait a megjelenéskor rögzített időkben romlottnak jelöli, majd kiveszi (`FoodAppeared`, `FoodSpoiled`, `FoodGone`).
  - Egy hosszú távollét után csak a legutóbbi 121 rést húzza: a régebbiek élelme addigra eltűnt volna.
  - A mentésben a `time.worldMs`, a `time.worldScaleOverride` és a `world.food` tartja (4-es séma).
- **Levéltetű-telep** (M1-07, [ADR-0025](adr/0025-leveltetu-telep-es-a-noveny.md)): az `AphidColony` egy növényhez kötött populáció logisztikus növekedéssel (az évszakfüggés és a tojásos telelés az M4-02b-ben, lásd lent). A mézharmat a létszám időintegrálja, a gondozottsággal (fejők ÷ igény, legfeljebb 1) kétszereződik; a váró mennyiség 2 mg-nál lecsöpög. Az `AphidSystem` a kert idejének egész perces réseiig lép, így élőben, betöltés után és távollétben ugyanaz jön ki. A mentésben a `world.aphids` tartja (6-os séma). Az M2-08b óta ([ADR-0051](adr/0051-uj-leveltetu-telep.md)) a kertben két pitypang áll; a második tetű nélkül indul. Az `aphidColony` fejlesztés elkészülte után a fejők egyenként hordanak át 6 tetűt az első telepről az első üres növényre, és legalább 4-et meghagynak (M2-08c, [ADR-0052](adr/0052-latszo-levelteto-hordas.md)). A szabály az `AphidMove`-é; élőben az `AphidCarrying` megbízás (`carryAphid` → `placeAphid`), távollétben az `AwayWork` hívja (`carryAphidShare`). Az M3-02b óta ([ADR-0057](adr/0057-tetuistallo-es-napkamra.md)) az eső lemossa a tetvek egy részét: az `AphidSystem` óránként lép, az óra időjárásával. A tetűistállót (`world/aphidBarn.ts`) élőben a `BarnBuilding` megbízás építi, távollétben az `AwayWork` a fejők fordulóiból; mindkettő az `addBarnSoil` kapun át. A burkot a port `Aphids` lekérdezése adja (`barn`), a `BarnView` rajzolja. A `Locomotion.move` a felszín törésénél (a növény tövénél) a következő cellába lépteti azt a hangyát, amelynek a lépését a `conform` visszatolná. Az M4-02b óta ([ADR-0081](adr/0081-teleles-a-legmelegebb-kamraban-es-tetutojasok.md)) évszakokkal minden óra a saját levegőjével lép: az `AphidCold` 5 és 12 °C között lassítja a növekedést és a mézharmatot, nyárközéptől február végéig a 10 °C alatti órák tojásokká fogyasztják a telepet, márciustól az első 12 °C fölötti óra kikelti a tojások felét. A tojásokat az `AphidEggView` rajzolja, a számukat a növénylap (`PlantPresenter`) mutatja.
- **Hőmérséklet** (M4-02, [ADR-0080](adr/0080-talajho-es-teleles.md)):
  - A talajhő zárt képlet (`soilTemperatureC`, `SeasonClock.soilAt`): a levegő évi és napi hulláma a mélységgel csillapodik és késik.
  - A `ChamberWarmth` minden kamrának a saját mélysége szerinti hőt adja; a `RuleSystem` ebből tölti a `ClimateNow.zoneC`-t, és a legmelegebb kamra szerint a `Colony.appetite`-et (Q10).
  - A fiókák és a királynő ütemét a saját kamrájuk hőmérséklete skálázza (a faj hőgörbéje). Az `appetite` skálázza a fogyasztást és az öregedést (`AntLife.chillMs`).
  - Valósághű módban a `BroodChill` 5 °C alatt petéket és bábokat öl.
  - A `WeatherPace` (élőben a `NpcSystem`, távollétben a `ThroughputLabor`) kint a hó és a levegő, bent a legmelegebb kamra szerint lassít. 5 °C alatti levegőben a `Shelter` mindenkit bent tart.
  - **Telelés** (M4-02b, [ADR-0081](adr/0081-teleles-a-legmelegebb-kamraban-es-tetutojasok.md)): a `ChamberWarmth` az évszakos talajhőből (`seasonSoilC`, napi hullám nélkül) a `winterZone`-t és a `winterC`-t is adja. A `WinterQuarters` 10 °C alatt beállítja a `Colony.winterZone`-t és a `winterRoom`-ot (nem mentett), szól a tél elejéről és végéről, és a hideg megtakarítását a kamrába férő hányadra szűkíti. Élőben a dolog nélküli dolgozók a telelőkamrába mennek (`LaborPlaces.chambers`).
- **Tél:** a `Rationing` szintje a fogyasztást és a kockázatot állítja; a lezárt bejárat (földdel eltömött `Portal`) csökkenti a hőveszteséget és a beszivárgást. A telelőkamra a kamrajelölésből és a fészeképítészből jön.

## Munka: élőben és távollétben

A legkényesebb kérdés, hogy a távollét gyors kiszámítása ugyanoda vezessen, mint ha a játékos végig nézte volna. Ezért a két mód között egyetlen, szűk varrat van:

| Rész | Élőben | Távollétben |
| --- | --- | --- |
| Szabályok (`Rule`) | közös | közös |
| `DemandPlanner`: milyen munka kell (behordás, levéltetű-gondozás, etetés, takarítás, ásás) | közös | közös |
| `LaborAllocator`: hány dolgozó melyik munkára, a játékos arányaival súlyozva | közös | közös |
| `WorldOps`: a fizikai hatások egyetlen kapuja | közös | közös |
| **`LaborModel`: a munka végrehajtása** | `AgentLabor`: a hangyák tényleg odasétálnak | `ThroughputLabor`: dolgozók × teher ÷ fajtánként becsült útidő |

```ts
interface LaborModel { step(ctx: BrainContext): void }   // colony, food, events, tick, simMs, dtMs, bioMs

interface WorldOps {   // az NPC-k, a statisztikai munka és később a játékos is ezen át hat a világra
  takeFood(item: number, freshMg: number, load: FoodLoad, events: EventSink): number;   // M1-06
  depositToStore(r: Resource, mg: Mg): void;                                            // M1-06
  milkAphids(plant: number, freshMg: number, load: FoodLoad): number;                   // M1-07
  // később:
  feedBrood(zone: ZoneId, r: Resource, mg: Mg): void;
  feedQueen(r: Resource, mg: Mg): void;
  drink(at: RegionPoint, ml: number): number;   // harmat, esőcsepp, nedves talaj
  removeWaste(mg: Mg): void;
  dig(h: HabitatId, cell: CellId): SoilMaterialId | null;
  deposit(near: PortalId, m: SoilMaterialId): void;   // a bejárat körüli kupacra; a bejárat eltömése is ez
}

interface TripStats {   // mentésbe kerül
  record(kind: JobKind, ms: number): void;
  meanTripMs(kind: JobKind): number | null;   // mozgóátlag az élő játékból; null az első út előtt
}
```

Az M1-06 óta (ADR-0024) ez működik:

- az `AgentLabor` és a közös `DemandPlanner`, `LaborAllocator` és `WorldOps`;
- a `TripStats` (súly `max(0,2, 1/(n + 1))`).

Az M1-07 óta (ADR-0025) a második munkafajta a levéltetű-gondozás (`tendAphids`, a `tend` munkaterület): a felderítő megtalálja a telepet, a fejők 30 másodperces körökben megtöltik a begyüket, és hazaviszik a mézharmatot. Az utak fajtánként külön átlagot kapnak.

Az M1-08 óta (ADR-0026) a játékos arányai kvótát adnak a két munkafajtának, a jelölések pedig a pontszámot és az útkeresést módosítják (lásd „Irányítás és fejlődés”).

Az M1-10 óta (ADR-0028) a harmadik munkafajta a takarítás (`cleanNest`, a `clean` munkaterület). A tervező akkor írja ki, ha hulladék van a fészekben. A takarító a raktárkamrából a szemétdombra hordja (`CARRY_WASTE`), a falat ehetetlen része pedig a gyűjtővel jön haza, és a fészekben hulladék lesz. A kvóták a kint dolgozók létszáma mínusz az első felderítő felett oszlanak el.

A munka modellállapot (`ColonyLabor`, 5-ös séma; a levéltetvekkel 6-os, az arányokkal és a jelölésekkel 7-es, a takarítással 9-es, a cipelt fiókával 12-es). Az elosztó nem tárol állapotot: minden döntést a modellből számol, amikor egy hangya kér, így a betöltött játék pontosan úgy folytatódik, mint a meg nem szakított. (A korgörbék értékei csak gyorsítótár, a biológiai időből bármikor újraszámolhatók.)

**Szabály, ahol lehet; hangyák, ahol a tér számít** ([ADR-0033](adr/0033-tavollet-szaballyal-meretkorlat-es-a-hurok-maradeka.md)):

- Ahol a hely nem számít (dajkálás, petézés, fejlődés, fogyasztás, párolgás, később az elhullás), a hatás szabály, és a hangyák csak a létszámot adják. Élőben és távollétben ugyanaz a kód fut. A dajkálás hatása például a `Brood.care`.
- Ahol a tér számít (gyűjtés, levéltetű-gondozás, takarítás, a fiókák áthordása, az M3-03 óta az ásás), a hangyák az igazság, és a `ThroughputLabor` a fajtánként becsült útidőkből számol (ADR-0037 pontosítja). A kalibrációs teszt ezeket veti össze.
- Minden lépés megnevezi, melyik fajta munkát vagy szabályt hoz, és mi a távolléti párja.

**A távolléti munka** (M2-05, [ADR-0037](adr/0037-tavollet-visszajatszas-es-atereszto-munka.md), `domain/labor/away`): a `ThroughputLabor` lépésenként:

- rangsorolja a dolgozókat (`AwayCrew`), és az elosztó felső határáig kiküldi őket;
- beosztja őket a munkákra a játékos arányai és az élő pontszám szerint (`AwayRoster`);
- a felderítők idejéből megtalálja az élelmet és a levéltetveket (`AwayDiscovery`); a fészek 100 mm-es körében a keresgélő gyűjtőkéből is (MS-04);
- elvégzi a behordást, a fejést, a takarítást és az M3-03 óta az ásást (`AwayWork`, `AwayDigging`), a dajkálást (`AwayNursing`), és az életrajzokba írja a tetteket (`DeedTally`).

Az útidőt fajtánként, a részekből becsüli (`AwayTrips`): út a faj sebességével, harapás vagy ivás, felmászás, lerakás. A `TripStats` mért átlaga ehhez nem jó, mert a fajtákat összemossa (alma kb. 130 s, keksz kb. 50 s). A `TripStats` az élő játéknak megmarad.

A **kalibrációs teszt** ugyanabból a mentésből fél órát futtat mindkét módban. Elvárja, hogy a behordott élelem, a kihordott hulladék és az etetések ±25%-on, a fuvarok ±35%-on, a fiókák ±10%-on belül egyezzenek. A `pnpm test` 10 és 50 dolgozón futtatja. A `pnpm calibrate` (`tools/calibrate.ts`) 10, 50, 150 és 300 dolgozón, három seeddel futtatja, és kiírja, mekkora hatékonyságnál lenne az átlag 1 (`content/balance/away.ts`).

A **nyári hét** (M2-09, [ADR-0050](adr/0050-kiegyensulyozas-egy-nyari-het.md), `tests/scenario/summerWeek.<mód>.test.ts`, a határok a `tests/support/summerWeekCheck.ts`-ben) egy új játékot futtat módonként hét napig: naponta negyedóra élőben, a többi távollétként, négyóránként ránézéssel. Elvárja, hogy a létszám a 7. napon a mód sávjában legyen, a fehérje és a cukor ritkán legyen üres, és a cukortöbblet ne szaladjon el. A `pnpm test` egy seedet, a `pnpm balance` (`tools/balance.ts`) hármat futtat, és kiírja a napi görbét. A hangolható számok a `content/balance` alatt vannak.

A **teljes játék** (M11-05, [ADR-0189](adr/0189-kiegyensulyozas-egy-teljes-jatek.md), `tests/scenario/wholeGame.<mód>.test.ts`) egy szimulált játékossal az alapítástól a nászrepülésig és legalább egy kerti évig fut, csak a `pnpm balance game` paranccsal.

## NPC-hangyák

- **Feladatválasztás:** csak tétlen hangya választ, hasznossági pontszám alapján: `igény(munka) × faj.workAffinity(munka, kor, kaszt) × arány(munka) ÷ (1 + távolság)`, ahol az arány a játékos munkamegosztása (M1-08). Ez egyetlen görbéből adja a kor szerinti munkamegosztást (fiatal dajka → idős gyűjtögető).
  - Hogy hányan mennek ki, hányan dajkálnak és hányan pihennek, a játékos arányai adják (`CrewPlan`, M2-07f, [ADR-0046](adr/0046-a-kolonia-teljes-munkamegosztasa.md); az M3-01 óta hét, az ásással, [ADR-0053](adr/0053-asas-a-kijelolt-helyen.md)). Éjjel kevesebben mennek ki, esőben senki; sürgős élelem- vagy tisztaságmérőnél a tartalék is kimegy (`helpOf`). Ez váltja az ADR-0024 „negyed-fele” korlátját.
  - Az M2-02 óta ([ADR-0032](adr/0032-dajkalas-es-munkamegosztas.md)) a sorrendet a faj korgörbéi adják (`AGE_WORKS`: a kinti munkák és a `nurse`, előjeles szélességgel). Kint a kinti munkára legkészebbek, bent a dajkálásra legkészebbek (a legfiatalabbak) dajkálnak, annyian, amennyit a beosztás ad; közülük annyian dolgoznak, amennyit a fiókák és a királynő kívánnak (`nursesWanted`), a többiek a kamrákban várnak. A görbék értékét az elosztó biológiai időpontonként egyszer számolja ki, előre lefoglalt tömbökbe.
  - A dajkakorú dolgozók (`keepsAwake`) éjjel és a déli pihenőben sem szunyókálnak.
  - Annyi felderítő jár kint, ahányat a játékos beosztott (MS-04); akinek nincs munkája, a fészek körül keresgél. Aki élelmet talál, mintát visz haza, és kiírja a munkát (toborzás).
- **Végrehajtás:** az `NpcBrain` egy négyállapotú gép (`idle`, `moving`, `working`, `resting`) feladattal (`nest`, `scout`, `haul`, `tend`) és lépéssel:
  - `wander`, `patrol`;
  - `toFood`, `approach`, `take`;
  - `toAphids`, `tend` (M1-07);
  - `toStore`, `unload`, `return`;
  - a dajka (`nurse`, M2-02): `toPantry`, `fill`, `toBrood`, `feed`, `toQueen`, `feedQueen`, és az áthordás: `fetchBrood`, `pickBrood`, `carryBrood`, `dropBrood`. A cipelt fióka a teher (`egg`, `larva`, `pupa`), és csak a lerakáskor kerül át a célkamrába.

  A célra a `RouteFollower` vezet a `Pathfinder` mezőin. Viselkedésfára nincs szükség. Később jönnek az újabb lépések: `Drink`, `Dig`.

  Az M2-02b óta minden munka egy megbízás (`Errand`, `labor/brain/`): a lépéseit sorolja fel, és megmondja, mi történik útközben (`walk`), megérkezéskor (`arrive`), elakadáskor (`blocked`), munka közben (`face`) és a munka végén (`finish`). Az `NpcBrain` csak dönt (`decide`) és a lépés szerint kikeresi a megbízást; a közös mozdulatok (célba indulás, pihenés, hazaindulás, megszakítás) a `BrainKit`-ben vannak. Új munka új megbízásosztály, az `NpcBrain` nem nő.
- **Munkahelyek:** a munkáknak férőhelye (`slots`) van, így nem rohan 50 hangya ugyanarra a morzsára.
  - A férőhely a perem körül elférő hangyák, a még hátralévő utak és 12 közül a legkisebb.
  - Aki megrakodott, felszabadítja a helyét; hazaérve újra kér.
- **Időjárás és hideg:** esőben a felszíni munkák szünetelnek, a kint lévők hazaindulnak; hidegben a `ThermalResponse` lassít, küszöb alatt a hangya pihen.
- **Agy:** az `AntBrain` stratégia. Az MVP-ben minden hangyának `NpcBrain` jut; a hangya-módban a játékos hangyája `PlayerBrain`-t kap, ami ugyanazokat az akciókat és ugyanazt a `WorldOps`-ot használja.

```ts
interface AntBrain { think(ant: Ant, ctx: AgentContext): void }

interface Job {   // M1-06: 'haul', M1-07: 'tendAphids', M1-10: 'cleanNest'; később 'dig' (a dajkálás nem munkahely: M2-02)
  readonly id: number; readonly kind: JobKind;
  readonly target: number;              // a darab (élelem) azonosítója, illetve a növény sorszáma
  readonly slots: number; readonly taken: number; readonly free: number;
}

interface JobBoard {
  post(kind: JobKind, target: number, slots: number): Job; cancel(id: number): void;
  find(kind: JobKind, target: number): Job | null; byId(id: number): Job | null;
  claim(job: Job): boolean; release(job: Job): void;
  recount(jobOf: Int32Array, count: number): void;   // betöltés után a hangyákból
}
```

## Világ, talaj és navigáció

### Élőhelyek

A világ régiókból áll, amelyeket `Portal`-ok kötnek össze ([ADR-0011](adr/0011-szabadteri-szinter.md)):

- **Felszín (`SurfaceTerrain`):** a kertfolt magasságmezője saját 2D navigációs ráccsal, akadályokkal (kő, sűrű fűcsomó) és tárgyakkal. A kiásott föld a bejárat körül emeli a magasságmezőt (kupac); a szemétdomb is a felszínen van.
- **Fészekszelet (`Habitat`):** a voxeles élőhely a bejárat alatt; a tervrajz (`HabitatBlueprint`) adja a méretét és a kezdő fészkét.
- **Növény (`PlantStem`, `PlantNav`, M1-07, [ADR-0025](adr/0025-leveltetu-telep-es-a-noveny.md)):** minden kerti növény saját régió (`REGION_PLANT + k`). Az út egydimenziós, 2 mm-es mintákkal: a talajon a járólevél csúcsáig, a levél főerén a tőig, majd a virágszár tengelyén a virágfej alá. A gráf 3 mm-es sorokból áll, soronként 4 sávval; a száron a sávok körbeérnek. A `conform` a levél lapjára vagy a szár palástjára illeszt, a „fel” irány a szárról kifelé mutat. Az alak a recept állandóiból jön (`content/blueprints/plantShapes.ts`, teszt veti össze a recepttel).

A `Portal` két régió egy-egy celláját köti össze (a bejárat: felszíni cella ↔ a szelet legfelső járatcellája; a növény töve: a járólevél csúcsához legközelebbi felszíni cella ↔ a növény első cellája). Eltömött portálon nem lehet átjutni. A későbbi kertbővítés és a rivális kolónia területe ugyanerre a mechanizmusra épül.

```ts
interface World {
  readonly surface: SurfaceTerrain;
  readonly nest: Habitat;                // az MVP-ben egy szelet
  readonly stems: readonly PlantStem[];
  readonly portals: PortalRegistry;
  readonly items: ItemRegistry;          // ételek, földgolyók, hulladék, tetemek (régió + hely)
  readonly marks: MarkRegistry;          // felszíni jelölések és kamrajelölések
  readonly aphids: readonly AphidColony[];
  readonly weather: WeatherState;
}

interface SurfaceTerrain {
  readonly sizeMm: Mm; readonly cellMm: Mm;          // 5 mm-es rács (ADR-0015)
  height(x: Mm, z: Mm): Mm;
  raise(cell: SurfaceCellId, mm: Mm): void;          // a felszín egyetlen módosítási kapuja (kupac)
  readonly nav: SurfaceNav;                          // 8-szomszédos rács, akadályokkal
  readonly moisture: MoistureField;                  // 2D mező
}

interface Habitat {
  readonly id: HabitatId;
  readonly grid: VoxelGrid;
  readonly nav: NavSpace;
  readonly moisture: MoistureField;
  readonly zones: ZoneRegistry;          // fiókakamra, készletkamra, telelőkamra
}
```

### Méretek

| Elem | Érték |
| --- | --- |
| Kertfolt | kb. 500 × 500 mm; a felszíni navigációs rács 5 mm-es, 100 × 100 cella ([ADR-0015](adr/0015-voxel-halo-es-navigacio.md)) |
| Erdő (az M7-02-tól) | 2000 × 2000 mm, a kertfolt a közepén tisztás; 5 mm-es rácson 400 × 400 cella. Az elrendezést a `ForestLayout` rakja ki a `FOREST` tervrajz seedjéből; a távolságmező lusta (csak addig terjed, ameddig kérdezik); a kupac változásakor csak a változott talajsáv íródik újra; a régiók és a részletességi szintek az M7-02c-ben ([ADR-0088](adr/0088-nagy-erdo.md), [ADR-0089](adr/0089-a-nagy-erdo-a-modellben.md), [ADR-0090](adr/0090-harmat-fejlesztesi-fa-es-20-meteres-erdo.md)) |
| Nagy erdő (az M7-02c1-től) | 20 000 × 20 000 mm a 2 m-es erdő körül: a `BigForest` a `BIG_FOREST` seedjéből rakja ki, enyhén hullámos talajon. A 10 cm-es rácsa (`CoarseForestNav`) az M7-02c2a óta a növények utáni navigációs régió, amelyen a felderítők kijutnak; a bejárt 50 cm-es régiókat a `GardenSight.far` (`ForestRegions`) tartja, hexában mentve (49-es séma); az M7-02c2b óta a bejárt régiók körüli 1 m-es sávban élelem esik (`ExploredBand`), a felderítők és a hordók a durva rácson is dolgoznak, és távollétben az `AwayExploring` ismeri meg a régiókat; az M7-02c2c1 óta rovarok is jönnek a sávba, a saját talajukon járnak (`PreyGround`), és a csapatok ott is vadásznak; az M7-02c2c2 óta a hangyák céljainál 24 kölcsönzött 5 mm-es rács (`FineForest`) áll, 5 kerti perc után felszabadul (51-es séma) ([ADR-0095](adr/0095-20-meteres-erdo-merese.md), [ADR-0096](adr/0096-a-20-meteres-erdo-a-jatekban.md), [ADR-0098](adr/0098-elelem-es-felfedezes-a-bejart-erdoben.md), [ADR-0099](adr/0099-rovarok-a-nagy-erdoben.md), [ADR-0101](adr/0101-finom-racs-a-nagy-erdoben.md)) |
| Voxel | 2 mm (paraméter, nem beégetett állandó) |
| Fészekszelet | 150 × 100 × 6 voxel = 300 mm széles, 200 mm mély, 12 mm vastag; rögzítve ([ADR-0015](adr/0015-voxel-halo-es-navigacio.md)) |
| Chunk | 32 × 32 × 6 voxel, a szeletben 20; a hálózó minden oldalon 3 voxellel kitöltött, 38 × 38 × 12-es ablakot kap (a simítás és a varratok miatt) |
| Járat | kb. 2 × 2 voxel keresztmetszet |
| Kamra | kb. 12 × 6 × 4 voxel |
| Stilizált hangya | kb. 6 mm hosszú |

### Voxelrács

```ts
interface VoxelGridView {
  readonly sx: number; readonly sy: number; readonly sz: number; readonly voxelMm: Mm;
  material(c: CellId): SoilMaterialId;
  isSolid(c: CellId): boolean;
  chunkVersion(ch: ChunkId): number;
  copyPadded(ch: ChunkId, out: Uint8Array): void;   // a hálózónak
}

interface VoxelGrid extends VoxelGridView {
  set(c: CellId, m: SoilMaterialId): void;          // az EGYETLEN módosítási kapu
  readonly changes: VoxelChangeLog;                 // ebből frissül a navigáció, a háló és a stabilitás
}

interface SoilMaterial {
  readonly id: SoilMaterialId; readonly diggable: boolean; readonly loose: boolean;
  readonly digWorkMs: SimMs;
  readonly maxSpanDry: number; readonly maxSpanWet: number;   // a beomlás-szabályhoz, már az MVP-ben
}

interface MoistureField {   // a vékony szeletben és a felszínen 2D mező, mélyebb élőhelynél durvább 3D
  at(c: CellId): number;
  add(c: CellId, amount: number): void;
  step(dt: BioMs): void;    // szétterjedés és párolgás exponenciális relaxációval, lépésméret-független
}
```

- Az adat élőhelyenként lapos, oszlopfolytonos `Uint8Array` (anyagazonosító). A simítás a hálózó dolga, ezért nincs külön sűrűségcsatorna.
- A chunkok csak a változáskövetéshez és a hálózó ablakaihoz kellenek.
- A nedvesség külön mező, így a változása nem igényel újrahálózást (a nézet egy kis textúrából sötétít).
- **Az M1-09 óta** a `MoistureField` sima rács (`cols`, `rows`, `Float64Array`), és a `MoistureRules` lépteti, a kert idejének tízperces réseiben, a rés időjárásával: az eredmény így is lépésméret-független, és a fenti `step(dt)` helyett az időjárástól függő, résenkénti lépés kell. A nézet a port `Moisture` kérdéséből kapja a két mezőt, és egy-egy RGBA8 textúrába tölti (`moistureTexture`).

### Ásás és földkupac

- **Az M3-01 óta** (ADR-0053) a játékos jelöli ki az ásnivaló helyeket (`MarkDig`, `ClearDigMark`); a `NestDigging` tartja őket sorrendben, a félig kiásott voxelekkel és a kupackészlettel együtt (mentve). A `DigPlan` ezekből és a rácsból adja a frontot: az első hely azon voxeleit, amelyek már üreggel érintkeznek. A `DemandPlanner` a front szerint ír ki `dig` munkát, a `Digging` errand ássa ki golyónként (egy voxel 15 golyó). Kijelölt hely nélkül az ásók a tartalékkal pihennek (`WorkShares.quotasIdleDig`).
- **Az M3-02 óta** (ADR-0055) a játékos célt választ, és egy pontra kattint (`MarkChamber`). A `NestArchitect` adja a kamra méretét, és indokolva elutasítja a rossz helyet. A kiásott kamra zóna lesz (`NestZones`, mentve), amit a nedvesség, a fiókák helye, a hangyák helyei (`ZoneGrowth`) és a nézet is követ. A kolónia magától nem ás; az M3-02d óta ([ADR-0059](adr/0059-javaslat-uj-kamrara.md)) egy hírsor javasol új kamrát, ha a fiókák vagy az élelem helye elfogy (`ChamberSuggestionPresenter`, csak nézet, nem mentett).
- **Az M3-02c óta** ([ADR-0056](adr/0056-kamrak-ferohelye-es-adatlapja.md)) a kamrák mérete számít. A `BroodChambers` mondja meg, hány fióka fér el, hová vigyék a dajkák a fölösleget, és mennyire lassul a petézés (`crowding`). A `StoreRoom` a cukor és a fehérje korlátja; teli raktárnál a `DemandPlanner` 0 férőhellyel várakoztatja a munkát. Élőben és távollétben ugyanaz a két osztály dönt. A port `Chambers` lekérdezése adja a kamra-adatlapot. Az M8-25b óta ([ADR-0181](adr/0181-a-kamrak-beallitasa.md)) egy készletkamra csak egyféle ételt is tarthat (`Zone.keeps`); a nem odavalót a `StoreClearing` szabály viszi át a többibe. A megváltoztatott kamra új objektum a `NestZones` listájában, ugyanazon a helyen. Az M8-23 óta ([ADR-0182](adr/0182-pihenokamra-es-atalakitas.md)) egy kamra célja is változhat: a `Zone.turning` alatt a `StoreClearing` és a dajkák kiürítik, majd a `ChamberTurning` szabály átállítja. Az M8-24 óta ([ADR-0183](adr/0183-kiralynokamra-es-hulladekkamra.md)) a `WasteSorting` a hulladékkamrába hordja a hulladékot (`Waste.apartMg`), a `QueenRoaming` pedig a saját kamrájában tartja a királynőt.
- **Az M3-02b óta** ([ADR-0057](adr/0057-tetuistallo-es-napkamra.md)) két fejlesztés földből épül. A napkamrát a `SunChamberWorks` jelöli ki a lapos kő alatt (`SUN_BOX`), a játékos kijelölései után, és a kiásott föld adja a készültségét. A `SunChamber` mondja meg, melyik zóna az, mennyivel melegebb, és mikor valók oda a bábok; a `BroodSiting`, a `BroodDevelopment` és a `ChamberAnswers` ezt kérdezi. A jelölést a `ClearDigMark` nem törli, a helyét a `NestArchitect` fenntartja.
- A `WorldOps.dig` egy golyót vesz ki (az utolsónál a voxel levegővé válik), és a hangya a felszínre viszi. Az M3-01b óta (ADR-0054) a `WorldOps.deposit(mm3, x, z)` ott teszi le, ahol a hangya áll: az `EntranceMound` a négy szomszédos mintára osztja (a bejárat 6 mm-es körére nem), a `SurfaceTerrain.raise` emeli a magasságmezőt, a `GranularSettler` a lejtőt a nyugalmi szög alatt tartja, a lyuk fölé csúszó földet kifelé viszi; a térfogat megmarad. A hordott földet a `SurfaceRaise` tartja (mentve); a `raise`, a `lower` (M8-02) és a `slide` az egyetlen írási kapu.
- **Az M3-03 óta** ([ADR-0076](adr/0076-tavolleti-asas.md)) távollétben is ásnak. Az `AwayDigging` lépésenként `ásók × idő × hatékonyság ÷ körút` golyót vesz ki ugyanabból a frontból, mint élőben (annyi voxelből, ahány ásó van), a `WorldOps.dig`-en át, és a `WorldOps.deposit`-tal a kupac gyűrűjének seedelt cellájára teszi. A körút (`AwayTrips.digMs`) a voxel mélysége és oldaltávolsága a bejárattól, kerülővel, plusz a kupacig. A kész hely `DigMarkDone` eseménye a rendeltetését viszi, ebből és a `WorkTally.soilMm3`-ból lesz az összefoglaló mondata; visszatéréskor az `AgentReseater` az ásókat a front mellé teszi.
- **Az M3-04 óta** ([ADR-0077](adr/0077-indulas-erintetlen-talajbol.md)) az új játék érintetlen talajban indul. A `startBlueprint(config.nest)` választja a tervrajzot:
  - a `FRESH_SLICE`-ban csak az akna és az alapítókamra van;
  - a `NEST_SLICE` a kész fészek.
  Az alapítókamra zónaszerepe a `founding`. Benne fiókák és élelem is van (`keepsBrood`, `keepsStores`), a helye fele-fele. Az új érintetlen talajú játék egy jelöléssel indul: az első fiókakamra az esővíz elérése alatt (`FRESH_SLICE.firstChamber`). A `GameContainer` alapértelmezése a kész fészek (tesztek, mérések); az app mindig megnevezi.
- A nézet saját `GardenGround`-ba tükrözi a `Mound` lekérdezést (`MoundMirror`): a felszíni háló helyben frissül, a fű a kupac alól eltűnik, a legutóbbi 300 golyó kis gömbként látszik (`MoundPelletsView`).
- A kamra oda kerül, ahová a játékos kattintott; ahol nem lehet, ott nem jön létre jelölés (a tulajdonos döntése, ADR-0055).
- Az építész invariánsai (tesztelve): a fészek összefüggő, a `StabilityRule` szerint stabil, és **minden üreg a metszetsíkhoz ér**, különben a játékos nem látná.
- A `StabilityRule` a laza talajt nedvesen méri, ezért a homokba is ásható kamra ([ADR-0161](adr/0161-kamra-a-nedves-homokban.md)). Tiszta függvény, amit az MVP-ben csak az építész használ korlátként. A beomlás bekapcsolásakor (MVP után) ezért a meglévő mentések fészkei nem omlanak össze.

### Navigáció

```ts
interface NavGraph {                     // a szelet (NavSpace), a felszín (SurfaceNav) és a növény (PlantNav) közös felülete
  readonly cellCount: number;
  readonly version: number;              // nő, ha a járhatóság vagy a költség változik
  readonly cellCost: Uint8Array | null;  // M1-08: a cellába lépés többletköltsége (legfeljebb 48), null = nincs
  readonly adjacency: Adjacency;         // cellánként egy bitmaszk: irány → cellaeltolás és lépésköltség
  isWalkable(c: CellId): boolean;
  neighbors(c: CellId, outCells: Int32Array, outCosts: Uint8Array): number;
  anchor(c: CellId, out: Float32Array, offset: number): void;   // felületi pont és „fel” irány, mm
  lineOfSight(a: CellId, b: CellId): boolean;                   // egyenes út két cella között (felszín)
  conform(pos: Float32Array, o: number, up: Float32Array, uo: number): boolean;  // folytonos talajra illeszt
}

class DistanceField { readonly dist: Uint16Array; goal: CellId; navVersion: number }  // 0xFFFF = elérhetetlen

interface Pathfinder {
  graph(r: RegionId): NavGraph;
  beginTick(): void;                                   // tickenként legfeljebb 2 elavult mező épül újra
  field(r: RegionId, goal: CellId): DistanceField;     // régiónként 16 elemű LRU-gyorsítótár
  portalBetween(from: RegionId, to: RegionId): { here: RegionCell; there: RegionCell; field: DistanceField } | null;
  nextStep(r: RegionId, from: CellId, f: DistanceField, tieBreak: number): CellId;   // -1 a célban
  lookahead(r: RegionId, from: CellId, f: DistanceField, tieBreak: number, steps: number): CellId;
  // később: distance(a, b) a TripStats becsléséhez, A* egyedi célra (az Occupancy az M1-11 óta a RouteFollower-ben)
}
```

- **Járható cella a szeletben:** levegővoxel, amelynek legalább egy lapszomszédja a rácson belüli talaj; 18-as szomszédság, az élszomszéd csak az él körül, levegőn át érhető el. Minden cellához egy felületi pont és egy „fel” irány tartozik (a szilárd szomszédok súlyozott normálisa): ebből jön a padlón, falon és mennyezeten járás fizika nélkül (a hangya a pontok között mozog, a „fel” irányát a normálisok között forgatja).
- **Metszetsík és kertszél:** a szelet elülső és hátsó síkja nem járható felület, a kertfolt szélét láthatatlan akadály zárja, így a hangyák nem hagyják el a színteret. Tudatos egyszerűsítés.
- **Felszín:** 5 mm-es, 8-szomszédos rács a magasságmezőn ([ADR-0015](adr/0015-voxel-halo-es-navigacio.md)); a kő és a növény szára akadály, a hangya fél testszélességnyi távolságot tart tőlük, és átlósan nem vág le sarkot. A hangya a cellák között nem a középpontokon, hanem egyenesen halad, ameddig a látóvonal engedi (legfeljebb 4 cellát előre), és a pozícióját folyamatosan a talajra illeszti (`conform`). A fűszálakat a hangyák az MVP-ben nem másszák meg.
- **Régiók között:** a `Pathfinder` régiónként tart gráfot; a portál két oldalára egy-egy mező épül (a portál felé), így a másik régióba tartó hangya előbb a portálhoz megy, ott átlép (a pillanatképben új generációval, a nézet nem interpolál át), majd a célja felé folytatja. Az M1-07 óta a régiók közti szélességi keresés első lépés-táblát ad: a fészekből a növényre a hangya a bejáraton át a kertbe, onnan a növény tövéhez megy (`portalBetween` a következő portál). Az M7-02c2a óta egy régiópárt több portál is összeköthet (a 2 m-es erdő 12 kijárata a nagy erdő 10 cm-es rácsához, `CoarseForestNav`); a `portalToward` közülük a célhoz legközelebbit adja. A durva rács nyílt talaj (`NavGraph.open`, az M7-02c2c1 óta): a célcellájához ért hangya a cellán belül egyenesen megy tovább a megállási pontjáig. Az M7-02c2c2 óta a kijárat a 2 m-es erdő szélén belüli, erre megnyitott durva cella közepén van, ugrás nélkül. A nagy erdő régiói közül 24 kölcsönözhet 5 mm-es rácsot (`FineForest`, `FineForestNav`); ezek a világ utolsó régiói, és csak a durva rácshoz kapcsolódnak (`SubRegions`). Ezeken a régiókon a `Pathfinder` a régió saját átjáróit adja: a régió szélén álló durva cellák közepét, illetve a régión már bent álló hangyának a talpa alatti finom cellát. A `RouteFollower` a durva rácsra adott célt a finom rácsra teszi át (`GoalRefiner`), ha van szabad rács ([ADR-0101](adr/0101-finom-racs-a-nagy-erdoben.md)).
- **Útkeresés:** közös célokra (zónák, tárgyak, portálok) távolságmező egész költségű (10 / 14) Dijkstrával, a célcella többletköltségével együtt. A sor 64 vödrös gyűrű (Dial-algoritmus), a szomszédok a gráf bitmaszkjaiból jönnek; egy mezőépítés nem foglal memóriát. Mért költség: a fészekben 0,1 ms, a felszínen 0,3 ms (ADR-0015), ezért szinkron fut a szimulációban, ami megőrzi a determinizmust. Egyedi célra később A* jöhet, ha kell.
- **Többletköltség** (M1-08, [ADR-0026](adr/0026-munkamegosztas-es-jelolesek.md)): a kerülendő hely cellái a felszínen 40-et kapnak. A `nextStep` a távolság és a belépési költség összegét hasonlítja, a látóvonal nem vág át drágább cellán. Ha a jelölések változnak, a `Pathfinder.forget` eldobja a felszín mezőit.
- **Érvénytelenítés:** a `NavSpace.sync()` a `VoxelChangeLog`-ból csak a változás körüli dobozt frissíti (járhatóság egy, szomszédsági maszk két voxel sugárban), és növeli a `version`-t; az elavult mezők tickenként legfeljebb kettesével épülnek újra, addig a régi mező vezet. Az „elérhetetlen” önálló érték, mert a beomlásnál szükség lesz rá.
- **Mozgás:** a `Locomotion` szerkezet-tömbös (SoA) tárban tartja a hangyák régióját, celláját, célját, sebességét és irányát. A haladási irányt legfeljebb 7 rad/s-mal, a „fel” irányt 9/s-os simítással forgatja, így a fordulók és a fal–mennyezet átmenetek simák. A pózt kvaternióként írja a pillanatképbe.
- **Torlódás** (M1-11, [ADR-0029](adr/0029-tomeg-es-reszletesseg.md)):
  - Cellánként legfeljebb 2 hangya (`Occupancy`). A hangya abban a cellában számít, ahová megy, vagy ahol áll; a `Locomotion` tartja karban. A mentés nem tartja, betöltéskor újraszámolódik.
  - Ha a kiszemelt cella tele van, a `RouteFollower` a mező következő celláját, aztán egy közelebb vivő, végül egy ugyanolyan távolságú szabad szomszédot választ, mindig a hangyához képest legjobbra esőt (előre × fel). Így a szembejövők falon és mennyezeten is két sávra válnak. Ha nincs szabad hely, a hangya áll.
  - 1,5 másodperces ablakonként egyszer, a saját pillanatában (hangyánként eltolva) a beszorult hangya a tele cellába is belép, így nincs holtpont. Az ablak a szimulációs órához kötött, ezért nincs mit menteni.
  - A célcella (kamraaljzat, bejárat, raktár) sosem tele. Szabad úton az egyenlő távolságú szomszédok közül továbbra is a hangyánként rögzített `tieBreak` választ.

## Parancsok és események

A játékos minden akciója egy **szerializálható parancsadat**. A vezérlők sorba állítják, a `CommandProcessor` a következő tick határán validálja és alkalmazza. Így a parancsok naplózhatók, visszajátszhatók és tesztelhetők, a modell pedig mindig konzisztens állapotban változik. Visszavonás nincs; ahol kell, az egy újabb parancs.

```ts
type Command =
  | { type: 'DebugSetBioScale'; scale: number | null }   // M0-03: debug időgyorsító (null = kikapcsolás)
  | { type: 'DebugSetPhase'; phase: GamePhase }          // M0-03: debug fázisváltás
  | { type: 'DebugSetWorldScale'; scale: number | null } // M1-05: debug világgyorsító a kert idejének
  | { type: 'DebugDig'; x: number; y: number; radius: number; depth: number; fill: boolean }
                                                         // M0-08: korong kiásása / betemetése a szeletben
  | { type: 'DebugSetWeather'; kind: WeatherKind | null } // M1-09: időjárás rögzítése (null = a lánc szerint)
  | { type: 'DebugAddWaste'; mg: number }                // M1-10: hulladék a fészekbe
  | { type: 'DebugSetTimeOfDay'; minute: number | null } // M1-12: a napszak rögzítése (null = a valós)
  | { type: 'DebugAddBrood'; stage: BroodStage; count: number } // M2-01: 1–100 fióka egy új kohorszba
  | { type: 'DebugEmptyStores' }                         // M2-03: a készletek kiürítése (éhség, szomjúság)
  | { type: 'DebugAgeAnt'; antId: AntId; days: number }  // M2-03: a hangya koptatása ennyi kinti nappal
  | { type: 'MeetAnt'; antId: AntId }                    // M2-03: a játékos kijelölte: ismerős lesz
  | { type: 'SetFollowDay'; follow: boolean }           // M1-12: a hangyák kövessék-e a napszakot
  | { type: 'RenameAnt'; antId: AntId; name: string }
  | { type: 'AssignWorkers'; kind: ShareKind; count: number }  // MS-01b: egész hangyák, a szabadokból
  | { type: 'MarkSurface'; kind: 'gather' | 'avoid'; x: Mm; z: Mm; radiusMm: Mm }   // M1-08: a kertben
  | { type: 'ClearMark'; markId: MarkId }
  | { type: 'FormSquad'; x: Mm; z: Mm; foodId: number | null; preyId?: number | null; count: number }   // MS-05b: osztag szabad hangyákból; MS-09: rovarra
  | { type: 'DrawTrail'; points: readonly number[] }       // MS-06: x, z, x, z … mm; a bejárathoz a modell köti
  | { type: 'ClearTrail'; slot: number }                   // MS-06
  | { type: 'CoverTrail'; slot: number }                   // M8-02
  | { type: 'BuildRampart' }                               // M8-03
  | { type: 'PlaceDepot'; x: Mm; z: Mm }                   // M8-03: előretolt raktár
  | { type: 'RemoveDepot'; slot: number }                  // M8-03
  | { type: 'MarkEntrance'; x: number }                    // M8-04, a szelet oszlopa
  | { type: 'PlacePost'; x: Mm; z: Mm }                    // MS-10: őrhely
  | { type: 'RemovePost'; slot: number }                   // MS-10
  | { type: 'SendSquad'; slot: number; x: Mm; z: Mm; foodId: number | null; preyId?: number | null }    // MS-05b: új cél
  | { type: 'DisbandSquad'; slot: number }             // MS-05b: feloszlatás
  | { type: 'DebugCallPrey'; kind: PreyKind }           // MS-08: csak a debug panelről
  | { type: 'DebugSeeGarden' }                         // MS-04: csak a debug panelről
  | { type: 'SetAlarm'; on: boolean }                  // MS-11: mindenki haza, vagy a riadó vége
  | { type: 'SwapMission'; slot: number }              // MS-22a: másik küldetés ugyanabból a fajtából
  | { type: 'SeeMissions' }                            // MS-22a: a játékos megnézte a küldetéseket
  | { type: 'SpendPoint' }                             // MS-22a: egy pont az épülő fejlesztésbe
  | { type: 'ChooseNote'; option: NoteOption }          // M2-06b: döntési jegyzet válasza (ADR-0039)
  | { type: 'SeeStamps' }                               // M2-07: a játékos megnézte a bélyegzőket (ADR-0041)
  | { type: 'RecordObservation'; antId: AntId }         // M2-07b: kattintás egy hangyára (ADR-0042)
  | { type: 'SwapObservation'; slot: number }           // M2-07b: kerti naponta egy csere
  | { type: 'SeeObservations' }                         // M2-07b: a játékos elolvasta az újakat
  | { type: 'StartProject'; upgrade: UpgradeId }        // M2-08: fejlesztés indítása (a BuyUpgrade helyett)
  | { type: 'MarkChamber'; purpose: ChamberPurpose; x: number; y: number }   // M3-tól
  | { type: 'SealEntrance'; sealed: boolean }           // MS-07: a bejárat lezárása vagy kinyitása
  | { type: 'RescueBrood'; on: boolean }                // MS-07b: fiókamentés indítása vagy leállítása
  | { type: 'SetAutoSeal'; on: boolean }                // MS-07b: a „Magától zár” kapcsoló (ADR-0075)
  | { type: 'SetRation'; level: RationLevel };          // M4-től
  // hangya-mód (ADR-0124): TakeAnt | ReleaseAnt | SteerAnt | AntAct | AntTrail; később ásás

type RejectionCode = 'unknown-command' | 'invalid-value' | 'no-change' | 'not-found'
  | 'too-many' | 'near-entrance' | 'outside-garden';   // bővül, pl. 'not-enough-reserve', 'locked'

interface CommandHandler<C extends Command> {
  validate(state: SimState, cmd: C): RejectionCode | null;   // nem változtat az állapoton
  apply(state: SimState, cmd: C, out: EventSink): void;
}
type CommandHandlers = { [K in Command['type']]: CommandHandler<CommandOf<K>> };   // hiányzó kezelő = fordítási hiba
```

A kezelők a saját területük mellett élnek (`time/timeCommandHandlers.ts`), a `GameContainer` fűzi össze őket egy `CommandHandlers` táblává. Egy ismeretlen típusú parancs `unknown-command` okkal utasítódik el, mert visszajátszásból vagy mentett naplóból is érkezhet parancs. Ez az `Object.prototype` kulcsaira (`constructor`, `toString`) is igaz.

Az M2-03 eseményei: `AntDeparted { antId, caste, cause, familiar }` (`cause`: `age`, `hunger`, `thirst`, `farewell`) és `ColonyEnded`. Az M2-07-é a `StampEarned { id }`: a felület kártyája és a távollét naplója ebből tud az új bélyegzőről.

Az **eseménybusz csak diszkrét tényeket** visz (kikelt, elpusztult, új élelem, időjárás-váltás, új kamra, penész, bélyegző). A folytonos értékeket (mérők, létszám) a prezenterek kérdezik le legfeljebb 4 Hz-en; így nem lehet eseményfolyammal „elcsúszott” állapot a felületen.

## A modell és a nézet kapcsolata

```ts
interface SimulationPort {
  send(cmd: Command): void;                          // elutasítás esetén CommandRejected esemény jön
  query<Q extends Query>(q: Q): QueryResult<Q>;      // Time, StateHash (M0-04), Colony (M1-02), Ant (M1-03), Needs (M1-04),
                                                     // Food (M1-05, verzió szerint gyorsítótárazva), Labor (M1-06),
                                                     // Aphids (M1-07, a telepek és az ülőhelyek, verzió szerint),
                                                     // Directives és Marks (M1-08, verzió szerint),
                                                     // Weather (M1-09: most, előrejelzés, behúzódás),
                                                     // Moisture (M1-09: a két mező másolata, verzió szerint),
                                                     // Waste (M1-10: a fészekben és a szemétdombon),
                                                     // Brood (M2-01: kohorszok, a petézés tényezői,
                                                     // a fejlődés, a létszám és a határa),
                                                     // Game (M2-03: seed, nehézség, a kolónia neve),
                                                     // Losses (M2-03: az ínség órái, tempó, tetemek, emlékek);
                                                     // az Ant az életrajzot is adja, és a megemlékezett,
                                                     // már eltűnt hangyáról is válaszol (`gone`)
  readonly snapshots: SnapshotBuffer | null;         // M0-08-tól: előző és aktuális pillanatkép az interpolációhoz
  on<K extends DomainEvent['type']>(type: K, h: Handler<K>): Unsubscribe;
}
type Query = { type: 'Time' } | { type: 'StateHash' };  // szerializálható kérések

interface SimulationDriver {                          // csak a GameLoop és a CatchUpRun látja
  readonly stepMs: number; step(wall: EpochMs, aheadMs?: number): void;
  hold(wall: EpochMs): void; flushEvents(): void;   // hold: szünet, csak a parancsok
}
```

Az MVP-ben a `LocalSimulationPort` a fő szálon futtatja a szimulációt (1000 hangyánál is olcsó: képkockánként átlag 0,22 ms), és mindkét interfészt megvalósítja. Ha később kell, egy `WorkerSimulationPort` ugyanezt teszi workerben, a nézetek módosítása nélkül.

### Pillanatkép

A hangyák helyzete nem eseményként, hanem lapos, előre lefoglalt typed array pillanatképként megy át, NPC-tickenként (100 ms) egyszer:

```ts
interface RenderSnapshot {
  tick: number;
  simMs: number;           // a szimulációs idő, amikor a pózok érvényesek
  antCount: number;
  antId: Uint32Array;
  antGen: Uint16Array;     // ha egy hely generációja változik, nem interpolálunk (új hangya)
  antPose: Float32Array;   // 7 elem / hangya: pozíció (mm) + kvaternió
  antVisual: Uint8Array;   // 4 elem / hangya: látott régió (a növény a felszínnel), kaszt, klip, cipelt falat (1 + élelemfajta, 0: semmi)
                           // klip: 0 idle, 1 walk, 2 carry_walk, 3 feed, 4 tend (M1-07; hiányzó klip helyett walk, illetve idle)
  antCrop: Uint8Array;     // a begy teltsége 0–255 (folyékony teher)
  // később: itemCount, items, broodCount, brood
}
```

A `SnapshotBuffer` (application) a két utolsó pillanatképet tartja: a szimuláció a régebbire ír, utána a kettő helyet cserél, így nincs másolás és foglalás. A nézet a két utolsó pillanatkép között interpolál, egy NPC-periódussal a szimuláció mögött (`blendNow(loop.alpha, stepMs)`): így mindig két ismert póz között van, és a 100 ms-os tick nem látszik. A `SnapshotCrowdWriter` régiónként csomagolja a tömeg példányait; régióváltásnál vagy új generációnál nem interpolál, a járásciklust a megtett út hajtja. Az M1-11 óta ([ADR-0029](adr/0029-tomeg-es-reszletesseg.md)) a `CrowdLod` dönti el hangyánként, hogy látszik-e (látógúla, 4 mm ráhagyással), és melyik részletességi szinten rajzolódik (a rajzolt hossz szerint, 60 és 18 px-nél, 15% hiszterézissel); a writer szintenként elölről tölti a puffereket. **Kijelölés** ([ADR-0021](adr/0021-kijeloles-es-kovetes.md)): a nézet a látott, interpolált pozíciókon keres. Az előző képkockában rajzolt példányokat vetíti a képernyőre, és a mutatóhoz legközelebbit választja: legalább 14 px sugárban, közelről a hangya rajzolt testén belül. Így azt választod ki, amit látsz. Pár száz hangyánál ez kattintásonként és egérmozdulatonként is olcsó, térbeli index nem kell. A modell semmit nem tud a kameráról.

## A 3D nézet

- **Import-kapu:** a Three.js csak a `view3d/gfx/three.ts` fájlon keresztül importálható; a TSL-anyagok, a `RendererFactory`, a minőségi fokozatok és a `PostPipeline` a `view3d/gfx` alatt élnek. Így a rendererfüggő kód egyetlen mappában van.
- **Nézetosztályok:** `SceneRoot`, `RenderLoop`, `GardenCameraRig`, `SliceCameraRig`, `ViewSwitcher`, `CameraDirector`, `ForestHorizon`, `GardenDecorView`, `TerrainView`, `GrassField`, `PlantView`, `WeatherView`, `MiddenView`, `AntCrowdView`, `BroodView`, `PropInstances`, `SoilView`, `LightingRig`, `SelectionHighlight`. Mindegyik a konstruktorában kapja meg a függőségeit (anyag, assetbetöltő, port), és `dispose()` metódussal takarít.
- **Újraépítés:** a lekérdezések `version` száma csak azt jelzi, hogy valami változhatott (például egy négyzet a látótérbe került). A hálót sütő nézet (`FoodView`, `AphidView`, `AphidEggView`) azt veti össze, ami látszik, és csak eltérésnél süt újra.
- **Két nézet:** a felszíni és a szeletnézet ugyanabban a `SceneRoot`-ban él. A `ViewSwitcher` kameraúttal vált (a kamera lebukik a bejáratra, a szeletben az aknatetőtől húzódik ki), és amit az adott nézet nem mutat, azt nem rajzolja. A `CameraDirector` a nagyítást viszi át a két nézet között: a bejáratra nagyítva lefelé, a teljes szeleten túl kinagyítva felfelé ([ADR-0019](adr/0019-kert-hatter-es-nezetvaltas.md)). A HUD gombja a `SceneViews` porton át vált. A felszín hálója egyszerű rács a magasságmezőből; csak a kupac környékén változik, ezért a fő szálon frissül.
- **Indulás:** a 3D nézet külön darabban töltődik a mentés betöltésével párhuzamosan; a játékciklus a bemelegítése (anyagfordítás, első kép) után indul, legfeljebb 8 másodperc várakozással, hogy a hosszú első képkocka ne számítson távollétnek.
- **Renderer:** `WebGPURenderer` automatikus WebGL2-visszaeséssel, TSL-anyagokkal ([ADR-0007](adr/0007-renderer-es-3d-reteg.md)). Az M0-05 mérése szerint mindkét backend bőven a keretben van, és a képük gyakorlatilag azonos; a kerti jelenetre az M0-07 mérése megerősítette ([ADR-0014](adr/0014-kerti-jelenet-es-fu.md)).
- **A 3D réteg gazdája:** tiszta Three.js osztályok (`SceneRoot`, `RenderLoop` és a nézetosztályok); a renderciklust a `FrameScheduler` hajtja. A React Three Fiber azonos teljesítmény és kódméret mellett csak nagyobb csomagot és szűkebb verziókorlátot hozott volna.
- **GPU-mérés:** a three.js GPU-időbélyegei gyengén terhelt GPU-n többszörösen túlbecsülnek, ezért a mérvadó a telítéses mérés (`/?spike=garden&repeat=64`, `pnpm test:perf`). A panel GPU-sora csak tájékoztató.
- **Utóeffektek:** a `PostPipeline` az első naptól létezik (`NullPostPipeline`), a renderciklus mindig rajta keresztül rajzol; a tilt-shift és a ragyogás később csak egy új megvalósítás.
- A tömeg rajzolásának, a talaj megjelenítésének és a fényeknek a részletei az [ASSETS.md](ASSETS.md) fájlban vannak.

## A felület

- **React 19** csak a DOM-felülethez (HUD, kártyák, képernyők); a 3D vászonhoz nem nyúl.
- **Állapot:** a prezenterek keretrendszer nélküli, feliratkozható view modelt adnak (`subscribe(listener)` + `getSnapshot()`, a React `useSyncExternalStore` szerződése szerint). A közös `Presenter` alaposztály csak akkor ad új objektumot és csak akkor értesít, ha a view model ténylegesen megváltozott, és a változatlan részeket is megtartja (`keepSame`), ezért a prezenter mindig új modellt épít, saját összehasonlítás nélkül. A port eseményeire a `listen(...)`-nel iratkozik fel; a `dispose()` ezeket engedi el. A `PresenterScheduler` a játékciklus képkockáiból legfeljebb 4 Hz-en frissíti őket, és a játék végén mindet lezárja.
- **Bekötés:** a komponensek a `useViewModel(presenter)` hookkal iratkoznak fel, közvetlenül a `useSyncExternalStore`-ral. A zustand csak a felület saját állapotához jön, ha lesz ilyen (nyitott ablak, kijelölt hangya); lásd [ADR-0010](adr/0010-prezenterek-bekotese.md). Így az `application` nem függ sem a Reacttól, sem a zustandtól, és a játékállapot a modellben marad.
- **Akciók:** a komponensek a vezérlőket hívják (`ColonyController.setShare(...)`, `.arm('avoid')`), soha nem a modellt. A vezérlő állapota (melyik jelölőeszköz van bekapcsolva) a felületé, nem a modellé.
- **Fordítás:** `ui/i18n/hu.ts` típusos kulcsokkal; a `t('needs.sugar.low')` hiányzó kulcsnál fordítási hibát ad. Később egy `en.ts` hozzáadható.
- **Stílus:** CSS Modules és CSS-változós design tokenek (`styles/tokens.css`) a természetbúvár-napló stílushoz; ikonok SVG-ben.
- **Beállítások** (M1-12, [ADR-0030](adr/0030-napszak-harmat-es-beallitasok.md)): a HUD fogaskereke nyitja. A `SettingsController` a kolónia beállítását parancsként küldi (napszakkövetés, a mentésben), a gépét a `SettingsStore` porton át menti (minőségi fokozat, és az M2-06b-től a döntési jegyzetek kapcsolója, `localStorage`). A fokozatot a 3D nézet induláskor olvassa, ezért egy váltás újratöltés után érvényes; a `SettingsPresenter` ezt jelzi.

## Infrastruktúra

### Mentés

A váz az M0-11-ben készült el, a döntések az [ADR-0018](adr/0018-mentes-es-idougras.md)-ban vannak. A másolatok, a mentések oldala, a fájl és a tartós tárhely az M2-04-ben jött ([ADR-0036](adr/0036-mentesek-napi-masolat-es-helyreallitas.md)).

```ts
// application/ports
interface SaveRepository {
  load(): Promise<LoadResult>;                       // a legújabb betölthető másolat
  save(game: SaveGame, savedAt: EpochMs): Promise<SaveWriteReport>;  // egy tranzakció: gyűrű + napi másolat
}
// M2-04: a másolatok és a fájl (az IndexedDbSaveRepository mindkettőt megvalósítja)
interface SaveArchive {
  list(): Promise<SaveCopy[]>;                       // 'latest' | 'recent' | 'daily' | 'previous'
  replace(change: Replacement): Promise<void>;       // a futó játék csere előtti állapot lesz, a következő a gyűrű élére kerül
  exportFile(save: TimedSave): Promise<Uint8Array>;
  readFile(bytes: Uint8Array): Promise<FileResult>;  // beolvas és ellenőriz, nem ír
  rawFile(id: string): Promise<Uint8Array | null>;   // egy sérült másolat nyersen
}
interface StoragePersistence { persisted(): Promise<boolean>; persist(): Promise<boolean> }
type SaveProblem = 'not-a-save' | 'newer' | 'corrupt' | 'invalid' | 'unreadable';
type LoadResult =
  | { kind: 'empty' }
  | { kind: 'loaded'; game: SaveGame; savedAt: EpochMs; copy: number; problems: SaveProblem[] }
  | { kind: 'failed'; problems: SaveProblem[] };   // nem indul el, nem ír semmit

interface TabLock { acquire(onWaiting: () => void): Promise<TabLease> }

// domain/sim: a modell tartalma, sima adat (typed array-ek nyersen)
interface SaveGame {                     // v1 (M0-11)
  config: { seed: number };              // M2-03-tól: species, difficulty, colonyName; M4-01-től: calendar ('real' | 'garden')
  time: { tick; simMs; bioMs; wallMs; phase: GamePhase; bioScaleOverride: number | null };
  rng: Record<string, RngState>;
  systems: Record<string, { simMs; bioMs }>;   // az ütemező: mikor futott utoljára
  world: { nest: { sx; sy; sz; voxelMm; outside; materials: Uint8Array } | null };
  // a 14-es sémáig hozzájött: world.colony (királynő, hangyák, fiókák, készletek, hulladék, életrajzok,
  // tetemek), world.food, world.aphids, world.marks, world.weather, world.moisture, world.day,
  // directives.workShares, time.pendingMs; a 15-ös sémától chronicle.lastAbsence (a legutóbbi távollét
  // összefoglalója) és world.colony.record (a legtöbb dolgozó, a kikeltek); később: progress (fejlesztések)
}

// infrastructure/persistence: a boríték a SaveCodec-é
interface StoredSave {
  format: 'hangyavilag-save'; schemaVersion: number; appVersion: string; savedAt: EpochMs;
  checksum: number; game: unknown;
}
interface Migration { readonly from: number; readonly to: number; migrate(raw: unknown): unknown }
```

- **Modell és tároló:** a `serialize(state, scheduler, pendingMs)` másol (a hurok maradékát a `SaveService` kérdezi meg a `GameLoop`-tól, 13-as séma), a `hydrate(save)` felépít (a rendszerek utolsó futását a hívó adja vissza a `scheduler.restoreTimings`-szel, mert egyes rendszerek a betöltött kolóniára épülnek), a `parseSaveGame(raw, materials)` ellenőrzi a típusokat és az invariánsokat. Mindhárom tiszta domainkód. A `Simulation.save()` a futó játékból ad mentést. Az anyagazonosítók a formátum részei: új anyag csak a végére kerülhet.
- **Tárolás:** IndexedDB (`idb`), `hangyavilag` adatbázis. A rekordok strukturált klónként mennek, a typed array-ek nyersen. Az exportfájl gzip: fejléc, JSON és 8 bájtra igazított typed array-ek (`CompressionStream`).
- **Betöltés:** boríték → ellenőrzőösszeg → migrációs lánc → `parseSaveGame` → `hydrate`. Hiba esetén a régebbi másolatok következnek. Ha egy régebbi másolatból indul, a kolónia kártyája alatt 60 másodpercig egy halk sor szól róla. Ha a gyűrű egyik másolata sem tölthető be, vagy a legújabb újabb az alkalmazásnál, a játék nem indul el, és a helyreállító oldal jön (`RestorePage`). Automatikusan semmit nem törlünk és nem írunk felül.
- **Automatikus mentés** (`SaveService`):
  - 60 másodpercenként, ha változott a tick;
  - amikor a fül rejtett lesz (`visibilitychange`), és amikor az oldalt elhagyják (`beforeunload`, `pagehide`);
  - 1 másodperccel a játékos utolsó parancsa után (`COMMAND_SAVE_DELAY_MS`, a `LocalSimulationPort.onSend` szól), az M2-05-től a távollét kiszámítása után.
  - A másolat a tick határán, szinkron készül, az írás aszinkron. Az írások nem fedik egymást.
- **Másolatok** (adatbázis 2-es verzió): az utolsó 3 mentés gyűrűben (`saves`, `meta`); a nap első mentése az utolsó öt mentett napról (`daily`, kulcs `ÉÉÉÉ-HH-NN`, ugyanabban a tranzakcióban); a csere előtti állapot az okával (`kept`). Az 1-es verziójú adatbázis gyűrűje megmarad.
- **Mentések oldala** (`SavesController`, `SavesPresenter`, `ui/screens/saves`): a beállításokból nyílik. Export és import fájlba, a napi másolatok és a csere előtti állapot visszatöltése, kétszeri megerősítéssel. A csere: mentés most → a `SaveService` megáll → a futó játék csere előtti állapot lesz → a következő a gyűrű élére kerül, egy tranzakcióban → újratöltés. Ugyanez az oldal más fejléccel a helyreállító oldal, ahol a gyűrű sérült másolatai nyersen letölthetők.
- **Több fül:** a `WebLocksTabLock` (`hangyavilag-colony` zár) biztosítja, hogy egyszerre csak egy fül szimuláljon. A második fül üzenetet mutat, és átveszi a játékot, amikor az első bezárul. A zárat nem vesszük el erővel.
- **Indítás** (`app/chooseGame`): a játékos által a futó játékból kért új kolónia (a futó előbb csere előtti állapot lesz), aztán a debug URL új játéka (`&seed=`, `&phase=`, `&ants=`, `&difficulty=`; párbeszéd és kolónianév nélkül), aztán a mentés a kezdőképernyőről (MF-02a, [ADR-0166](adr/0166-kezdokepernyo-es-profil.md); a `?debug` és a játék saját újratöltése, `app/straightOn`, átugorja), és mentés nélkül az új játék párbeszéd (M2-03). Az új kolónia a futó játék fölött újratöltéssel indul: a játék előbb ment, a választás a lap munkamenet-tárolójában várja meg a következő indulást (`app/newGameRequest`).
- **Felhő** ([ADR-0169](adr/0169-belepes-es-felhomentes.md)): az `application/cloud` szabályai a `CloudVault` és a `CloudAccountStore` porton át dolgoznak. A `CloudStart` induláskor eldönti, hogy az itteni vagy a felhőben lévő kolónia folytatódik; a `CloudSync` a már elmentett állapotot küldi fel, a `SaveService`-től függetlenül; a `CloudController` léptet be és ki. Az `app/cloud/browserCloud` köti össze őket a lappal; `?debug` címnél nincs felhő.
- **Tartósság:** minden indulás után, amíg a böngésző meg nem adja, `navigator.storage.persist()` kérés (`BrowserStoragePersistence`); így az első az új kolónia után jön. A beállítások sora mutatja az eredményt, és tartósság nélkül exportot javasol.
- **Bélyegzők** (17-es séma, M2-07): a `progress.stamps` tartja a megszerzetteket (azonosító és percre kerekített kerti idő), a látottak számát, a megkóstolt élelemfajtákat, az előző lépés esőjét és a napló kezdetét; a `chronicle.lastAbsence.stamps` a távollétben kapottakat. Egy régebbi mentés napló nélkül töltődik be: a napló az első lépéssel kezdődik, és ami bizonyítható (kikelt dolgozó, csúcslétszám, ismert levéltetvek, meglévő fiókák), azonnal jár.
- **Kamrák** (27-es séma, M3-02, [ADR-0055](adr/0055-feszekepitesz-es-kamrajeloles.md)): a jelölések `purpose` mezőt kapnak, a `world.zones` a kiásott kamrák listája a tervrajzéi után. A `V26_TO_V27` a régi jelöléseket cél nélküli téglalapnak veszi.
- **Földkupac** (26-os séma, M3-01b, [ADR-0054](adr/0054-foldkupac.md)): a `world.mound` a hordott föld nem nulla mintáit tartja (`[minta, mm]` párok), `null` = még semmi. A `V25_TO_V26` `null`-t ír; a régi `moundMm3` nem kerül a talajra.
- **Ásás** (25-ös séma, M3-01, [ADR-0053](adr/0053-asas-a-kijelolt-helyen.md)): a `world.digging` tartja a kijelölt helyeket, a félig kiásott voxeleket és a kupackészletet; a munkamegosztás hetedik aránya a `dig`, és a `labor.trips` is kap egy `dig` sort. A `V24_TO_V25` az ásást 0%-ra teszi, hogy a régi felosztás ne változzon.
- **A teljes munkamegosztás** (22-es séma, M2-07f, [ADR-0046](adr/0046-a-kolonia-teljes-munkamegosztasa.md)): a `directives.workShares` hat arányt tart. A `V21_TO_V22` a régi hármat 30%-ra méretezi, mellé felderítés 5, dajkálás 35, tartalék 30.
- **Beosztás egész hangyákban** (29-es séma, MS-01b, [ADR-0062](adr/0062-munkamegosztas-egesz-hangyakkal.md)): a `directives.crew` munkánként a beosztott hangyák száma, a `workShares` az arány, amelyet a növekedés követ. A `V28_TO_V29` `null`-t ír; az első lépés számolja ki.
- **Élő zsákmány** (32-es séma, MS-08, [ADR-0065](adr/0065-elo-zsakmany-a-kertben.md)): `world.prey`, az utolsó feldolgozott időrés és a kint lévő rovarok (látogatás, helyzet, útvonal, ijedtség). A `V31_TO_V32` `null`-t ír; az első lépés feltölti a kertet.
- **Vadászat** (33-as séma, MS-09, [ADR-0066](adr/0066-vadaszat-osztagokkal.md)): a rovar ereje, fáradtsága és sérülésszámlálói a `world.prey.items` elemeiben; az osztag `prey`, `sent`, `attacking`, `waitedMs` mezői és a pihenő hangyák (`hurt`) a `directives`-ben. A `V32_TO_V33` ép rovarokat, vadászat nélküli osztagokat és üres pihenőlistát ad.
- **Pók és riadó** (34-es séma, MS-11, [ADR-0067](adr/0067-portyazo-pok-es-riado.md)): a rovarok `meals`, `mealUntil`, `hungryAt` mezői, a `world.prey.spiderDay` (az utolsó nap, amelynek pókja már járt; elűzés után későbbi) és a `directives.alarm`. A `V33_TO_V34` jóllakatlan rovarokat, `null` napot és riadó nélküli beosztást ad.
- **Amit a kolónia látott** (36-os séma, MS-04, [ADR-0069](adr/0069-felderites-es-rejtett-elelem.md)): `world.sight`, a négyzetek utolsó bejárásának ideje (0: soha), a látott élelem és rovarok. Egy régebbi mentésben `null`: a játék betöltéskor az egész kertet ismertnek veszi. Az állapot-hashbe a látás időpontjai nem kerülnek, mert szabály nem olvassa őket.
- **Feromonutak** (37-es séma, MS-06, [ADR-0070](adr/0070-feromonut.md)): `directives.trails`, utanként a hely száma, a pontok, az erősség, a lerakott hossz és a lerakók. Egy régebbi mentésben nincs út. A 72-es sémától (M8-02) a tető golyói is (`roof`, `null`: nincs). Az állapot-hashbe csak akkor kerül, ha van.
- **Földművek** (73-as séma, M8-03, [ADR-0147](adr/0147-vedosanc-es-eloretolt-raktar.md)): `world.works`, a sánc golyói, a raktárak helye és golyói, és a legutóbbi rablás-húzás napja. Régebbi mentésben semmi sem épült. Az állapot-hashbe csak akkor kerül, ha van.
- **Második bejárat** (74-es séma, M8-04, [ADR-0148](adr/0148-masodik-bejarat.md)): `world.works.secondEntrance`, az akna oszlopa a szeletben; `null`, ha nincs. Az állapot-hashbe csak akkor kerül, ha van.
- **Nászrepülés** (84-es séma, M6, [ADR-0188](adr/0188-naszrepules.md)): `world.flight`, a nevelés kapcsolója, a bőség órái, a szárnyasok (létszám, fejlettség), a tartó kirepülés, az évek eredményei és a „nehéz évek”. Az `AlateSystem` nevel, a `SwarmSystem` repít. A `V83_TO_V84` üresen hozza létre; az állapot-hashbe csak akkor kerül, ha van benne valami.
- **Királynő-panel** (76-os séma, M8-21, [ADR-0165](adr/0165-a-kiralyno-panelje.md)): a `colony.rearing` új mezői a `queenFirst` és az `escort`; egy régebbi mentésben hamis és 0.
- **Ezer hangya** (75-ös séma, M8-05, [ADR-0149](adr/0149-ezer-hangya.md)): új mező nincs; a régi legfelső szintet elért kolónia `growth.settled` értéke legalább a mostani létszáma. A `ForageGrounds` bővítése a szintből adódik, nem mentjük.
- **Őrség** (38-as séma, MS-10, [ADR-0071](adr/0071-orseg-es-orhelyek.md)): `directives.guard`, az őrhelyek (hely, őrcsapat, melyik pókról szóltak vagy melyiket adták fel) és az osztagba hívott őrök; a `workShares` és a `crew` új `guard` mezője. A `V37_TO_V38` őrség nélküli beosztást ad. Az állapot-hashbe csak akkor kerül, ha van.
- **A bejárat** (39-es séma, MS-07, [ADR-0073](adr/0073-bejarat-lezarasa-es-beazo-eso.md)): `directives.seal` (fázis, kezdete, a tömés kezdete) és a `hardship.drowned`. A `V38_TO_V39` nyitott bejáratot és 0-t ad. Az állapot-hashbe csak akkor kerül, ha nincs nyitva.
- **Fiókamentés és önműködő zárás** (40-es séma, MS-07b, [ADR-0075](adr/0075-fiokamentes-es-onmukodo-zaras.md)): a `directives.seal` új jelzői (`byColony`, `autoOff`, `heldOff`, `rainSealed`), a `directives.rescue` (kezdet, cél, régi helyek szakaszonként, ki indította) és a `progress.autoSeal`. A `V39_TO_V40` hamis jelzőket, `null` mentést és 0-t ad. A bejárat akkor is a hashbe kerül, ha valamelyik jelzője áll; a mentés, ha tart.
- **Távolléti ásás** (41-es séma, M3-03, [ADR-0076](adr/0076-tavolleti-asas.md)): az életút `pellets` tette (a kihordott földgolyók), az utolsó távollét `dug` (a kész helyek rendeltetése sorrendben, `null` a sima helynél) és `soilMm3` mezője. A `V40_TO_V41` 0-t, üres listát és 0-t ad.
- **Fejlesztési szintek** (48-as séma, M5-04, [ADR-0094](adr/0094-fejlesztesi-fa.md)): a `projects.levels` fejlesztésenként a kész szint, a `projects.progress` a következő szint haladása. A `V47_TO_V48` a kész (1-es haladású) fejlesztést 1. szintre teszi, a félkész haladását megtartja; a `missions.points` megmarad.
- **Tetűtojások** (46-os séma, M4-02b, [ADR-0081](adr/0081-teleles-a-legmelegebb-kamraban-es-tetutojasok.md)): a `world.aphids[].eggs`, a telep telelő tojásai. A létszám csak tojással lehet 0. A `V45_TO_V46` minden telepnek 0 tojást ad; a hashbe csak a 0-nál több tojás kerül.
- **Nagy események** (57-es séma, M5-03a, [ADR-0127](adr/0127-kert-meselo-es-felhoszakadas.md)): a `world.story` (a következő esemény napja, a legutóbbi fajtája), a `world.weather.storm` (órák, enyhe-e, meddig számolt, a veszteségek) és a `departed.flood`. A `V56_TO_V57` `null`-t és 0-t ad. A hashbe csak akkor kerül, ha van.
- **Lakoma** (58-as séma, M5-03b, [ADR-0129](adr/0129-lakoma-es-veszteseg-magyarazatok.md)): a `world.story.feast` (az élelem, mettől meddig jó, mennyi volt és mennyit vittek el, mikor jön a pók). A `V57_TO_V58` `null`-t ad.
- **Hálószövő pók** (59-es séma, M7-06, [ADR-0130](adr/0130-haloszovo-pok.md)): a `world.webs` (a következő háló napja és sorszáma, az álló háló helye, kora, fogásai és bontottsága). A `V58_TO_V59` háló nélküli állapotot ad.
- **Különleges erdőrészek** (60-as séma, M7-07, [ADR-0131](adr/0131-kulonleges-erdoreszek.md)): a `world.wilds` (megtalálás és nyitás ideje, az utolsó élelemrés, a napi és távolléti veszteség) és a legutóbbi távollét `wild` halálai. A `V59_TO_V60` üres listát és 0-t ad.
- **Katonák** (56-os séma, M8-01b, [ADR-0110](adr/0110-katonak-es-petezesi-utem.md)): a hangyák és a fiókacsoportok `soldier` mezője, a `rearing.soldiers` és a `rearing.soldierCredit`, a `projects` `soldierRearing` kulcsa. A `V55_TO_V56` katonák nélküli kolóniát ad; amíg az irány a régi, a hash is az.
- **Hideg** (45-ös séma, M4-02, [ADR-0080](adr/0080-talajho-es-teleles.md)): a hangyák élettörténetében a `chillMs` (a hideg miatt megspórolt öregedés), a nélkülözésben a `chilled` (egy hidegben elpusztult fióka töredéke). A `V44_TO_V45` mindkettőt 0-ról indítja.
- **Hótakaró** (44-es séma, M4-01b, [ADR-0079](adr/0079-evszakos-latvany-es-hotakaro.md)): a `world.moisture.snowMm`. A `ClimateSystem` a nedvességgel együtt, résenként lépteti a rés időjárásával és levegőjével (`AirOf`); a kinti járást a `WeatherPace` lassítja (M4-02). A `V43_TO_V44` minden régi kertnek 0 mm havat ad.
- **Naptár és évszakok** (43-as séma, M4-01, [ADR-0078](adr/0078-naptar-evszakok-es-kerti-ev.md)): a `config.calendar` (`garden` vagy `real`, eredet) és a `world.season` (a debug eltolás). A `V42_TO_V43` minden régi mentésnek kerti évet ad a mentés pillanatától, és a távolléti időjárás-összesítőbe beírja a havazást (0).
- **Indulás érintetlen talajból** (42-es séma, M3-04, [ADR-0077](adr/0077-indulas-erintetlen-talajbol.md)): a `config.nest` (`fresh` vagy `ready`) mondja meg, melyik tervrajzból jönnek a fészek első zónái. A `V41_TO_V42` minden régi mentésnek `ready`-t ad.
- **Rövid küldetések** (35-ös séma, MS-22a, [ADR-0068](adr/0068-rovid-kuldetesek.md)): `progress.missions`, a három hely (küldetés, számláló, az állapot kezdete, az új osztás ideje), a legutóbbi teljesítettek, az összes és a látott száma, az utolsó csere ideje és a pontok. A `V34_TO_V35` üres helyeket ad; az első lépés kiosztja őket.
- **Osztagok** (31-es séma, MS-05b, [ADR-0064](adr/0064-osztagok-a-szabad-hangyakbol.md)): `directives.squads`, osztagonként a hely száma, a cél, a tagok, az éjjeli parancs jele és a terhek száma. A 30-as séma egyetlen gyülekezőjéből (`directives.rally`) a `V30_TO_V31` az 1. osztagot csinálja. Az állapot-hashbe csak akkor kerül, ha van osztag.
- **Tetűistálló és napkamra** (28-as séma, M3-02b, [ADR-0057](adr/0057-tetuistallo-es-napkamra.md)): a `projects.progress` két új mezője; egy régebbi mentésben mindkettő 0.
- **A mérők szintjei** (21-es séma, M2-07e, [ADR-0045](adr/0045-statisztika-es-meromagyarazat.md)): `chronicle.gauges`, a legelső leolvasás előtt üres. Egy régebbi mentés első lépése leolvassa a mérőket, és a szintjüket ismertnek veszi.
- **Kedvencek és a királynő a krónikában** (20-as séma, M2-07d, [ADR-0044](adr/0044-kiralyno-oldal-lathato-oregedes-es-kedvencek.md)): a hangyák és az emlékek `favourite` mezője, a `chronicle.watch.queenMark` és `queenWeak`. Egy régebbi mentésben senki sem kedvenc, és a krónika újra találkozik a királynővel.
- **Krónika** (19-es séma, M2-07c, [ADR-0043](adr/0043-kronika-sorai-es-a-napi-adatsor.md)): a `chronicle.entries` tartja a sorokat (fajta, kategória, percre kerekített kerti idő, kerti nap, hangya, paraméter, szám), a `chronicle.hidden` a napok kimaradt sorainak számát, a `chronicle.series` a napi sorokat, a `chronicle.watch` a futó nap számlálóit. Egy régebbi mentés üres történettel töltődik be.
- **Megfigyelések** (18-as séma, M2-07b): a `progress.observations` tartja a három helyet (feladat vagy üres, és a nap, amelytől újra osztható), a teljesítetteket (azonosító és percre kerekített kerti idő), a látottak számát és a csere napját. Egy régebbi mentés üres naplóval töltődik be; az első lépés kiosztja a feladatokat.
- **Migrációk:** `unknown` → `unknown` függvények a `migrations/index.ts`-ben. A `checkMigrationChain` teszt őrzi a lánc folytonosságát, és minden sémaverzióhoz van arany mentésfájl (`tests/golden-saves`).
- **Mért költség** (éles build, teljes méretű próbaadat, 487 KB): 0,6 ms másolás, 1,8 ms ellenőrzőösszeg, 0,7 ms írás; az exportfájl 302 KB.

### Worker és hálózás

```ts
interface MeshingService {                // nézetoldali port; a domain nem ismeri
  request(job: MeshJob): void;            // chunkonként a legutolsó kérés nyer
  onResult(cb: (r: MeshResult) => void): Unsubscribe;
}
interface MeshJob { key: ChunkId; version: number; material: Uint8Array;   // a kitöltött ablak anyagai
                    dims: [number, number, number]; origin: [number, number, number];
                    voxelMm: number; cutFaceZ: number; smoothIterations: 0 | 1 | 2 }
interface MeshResult { key: ChunkId; version: number; positions: Float32Array; normals: Float32Array;
                       soil: Uint8Array;            // csúcsonként 4 bájt: anyag, mélység a metszettől, takarás, tartalék
                       indices: Uint16Array; meshMs: number }
```

- A `SoilMeshSync` (application) a `VoxelChangeLog`-ból gyűjti az érintett chunkokat (azt a szomszédot is, amelynek a kitöltött ablaka eléri a változást, így a varratok egyeznek), képkockánként kéri az újrahálózásukat, és csak a még érvényes eredményt adja tovább a nézetnek.

- A hálózás az egyetlen, ami a modellből kifelé aszinkron: a nézet kér, a worker átadható pufferekkel (transferable) válaszol, az elavult verziót eldobjuk. A szimulációba aszinkron eredmény nem folyik vissza, így a determinizmus megmarad.
- Natív module worker (`new Worker(new URL(...), { type: 'module' })`), `postMessage` típusos üzenetekkel; Comlink és `SharedArrayBuffer` nélkül (utóbbihoz COOP/COEP fejlécek kellenének a tárhelyen).

### Hang, bemenet, assetek

- **Hang** (M5-01, [ADR-0084](adr/0084-hang-kodbol.md)): az `AudioPort` interfészt a `WebAudioService` valósítja meg; minden hangot kódból kelt, fájl nélkül, és az első kattintásra indul.
  - Az `AudioDirector` a prezenterek ütemén fut: az eseménybuszról veszély- és sikerhangot indít, valós idő szerint ritkítva.
  - A kert hangját (`ambienceMix`) a `Weather`, a `Day` és a `Season` válaszaiból, a nézetből és a kamera közelségéből (`SceneViews.closeness`) állítja.
  - A `MelodyWriter` dallamai rövid szünetekkel követik egymást, így halk zene szól végig ([ADR-0087](adr/0087-folyamatos-halk-zene-alapzaj-nelkul.md)); a kert alatt nincs folyamatos szél- vagy zümmögésréteg.
  - A zene és az effektek hangereje külön állítható, a némítás mindkettőt elnémítja; a gép beállításai között maradnak.
- **Visszajelzések** (M5-02, [ADR-0085](adr/0085-finom-visszajelzesek.md)): a `FeedbackFeed` a portról hallgatja a kikelést, a talált élelmet, a kész kamrát és a lerakott utat, és helyükkel együtt sorba teszi őket. A `FeedbackFx` képkockánként a `SparkleView` fénygyöngyeivel jeleníti meg őket, a fejő hangyák fölé pedig a pillanatképből tesz cseppet.
  - A „Kevesebb mozgás” beállítás (`calmMotion`) kioltja a fényeket, és a `data-motion="calm"` jellel a stíluslapok animációit is.
- **Bemenet:** a nézet és a vezérlők nem billentyűket, hanem játékműveleteket ismernek (`Pan`, `Zoom`, `Orbit`, `Tilt`, `Select`, `Mark`, `SwitchView`…). Az `InputMapper` fordítja a forrásokat műveletekké; az MVP-ben `KeyboardMouseSource` van, később `GamepadSource` és `PointClickSource` jön. A kiosztás konfigurációs fájlban él.
- **Assetek:** az `AssetLoader` Three.js-objektumokat ad vissza, ezért interfészestül a `view3d/assets` alatt él (megvalósítás: `GltfAssetLoader`, `PlaceholderFactory`). A lexikon és a szöveges tartalom JSON-jaihoz egy `ContentRepository` port tartozik (`application/ports`), megvalósítása az `infrastructure/content` alatt van. Hiányzó modellnél a betöltő helyettesítő formát ad, így a kód soha nem vár a grafikára. Részletek: [ASSETS.md](ASSETS.md).

## Teljesítménykeret

Célértékek közepes minőségen, integrált grafikás laptopon, kb. 1080p felbontáson. Az M0 mérései erősítik meg vagy írják felül őket; a kerti jelenet számai az [ADR-0014](adr/0014-kerti-jelenet-es-fu.md)-ben vannak.

| Tétel | Keret |
| --- | --- |
| Képkocka (16,6 ms) | szimuláció ≤ 1,5 ms átlagosan, pillanatkép + feltöltés ≤ 0,7 ms, Three.js CPU ≤ 2,5 ms, GPU ≤ 8 ms, UI ≤ 0,5 ms, tartalék kb. 3 ms |
| Rajzolási hívás | ≤ 60–80, nézetenként: felszínen terep kb. 4, fű 2–4, növények és kövek kb. 10, háttér 2–3, csapadék 1; szeletben talaj kb. 20; mindkettőben hangyák 1–2, fiókák és tárgyak 3–5 |
| Háromszög | ≤ 300 ezer (300 hangya × kb. 350, közeli részletes szint a legközelebbi kb. 30-nak; szelet ≤ 70 ezer; terep, fű és növények ≤ 120 ezer) |
| NPC-tick | átlag ≤ 2 ms, p99 ≤ 4 ms 300 hangyánál; gazdaság ≤ 0,3 ms |
| Távollét | 72 óra kiszámítása ≤ 150 ms (M2-05: 300 dolgozóval kb. 60 ms; `tests/scenario/catchUpPerf.test.ts`; a többi teszt után, egyedül fut, a CI-ban 600 ms-os kerettel) |
| Hálózás | ≤ 1,5 ms / chunk a workerben; képkockánként legfeljebb 2 chunk feltöltése |
| Felbontás | DPR-plafon fokozatonként 1,0 / 1,25 / 1,5; dinamikus felbontás 0,7–1,0 a képkockaidő mozgóátlaga alapján |
| Memória | heap < 120 MB; a tick és a képkocka útvonalán nincs allokáció (előre lefoglalt pufferek, objektumkészletek) |
| Csomag | induló JS ≤ 450 KB gzip; a Three.js és a 3D nézet külön darabban töltődik |

Az MR lépések idejére a rajzolási keretet (háromszög, hívás, GPU-idő, textúra) a [REALISM.md](REALISM.md) táblázata adja; a fenti három rajzolási sor a low-poly játéké volt. A mérés a `pnpm test:perf gameView`.

Ami a legtöbbet számít:

- a hangyatömeg egyetlen rajzolási hívás, CPU-oldali csontozás nélkül (lásd [ASSETS.md](ASSETS.md));
- a fű példányosított, sűrűsége fokozatonként állítható, és a kamerától távolodva ritkul;
- a nem látható nézet (felszín vagy szelet) nem rajzol;
- a HUD legfeljebb 4 Hz-en frissül, a React nem renderel képkockánként;
- az árnyéktérkép csak változáskor vagy alacsonyabb frekvenciával frissül;
- a `Ant` objektumok osztályok maradnak (300 egyednél ez olcsó és olvasható), csak a pillanatkép typed array.

## Tesztelés

| Szint | Eszköz | Mit fed le |
| --- | --- | --- |
| Egységteszt | Vitest (Node) | Szabályok, köztük a lépésméret-függetlenség (300 × 1 s ≈ 1 × 300 s, 2%-on belül); a véletlen világ résfüggetlensége (élőben és távollétben ugyanaz az időjárás és élelem); évszakmodell és talajhőmérséklet; navigáció a nyers erő módszerrel összevetve, régiókon át is; a háló zártsága; mentés: körút (a folytatás ugyanazt a hash-t adja), ellenőrzés, migrációs lánc, arany mentések, IndexedDB-gyűrű (`fake-indexeddb`); az építész invariánsai |
| Forgatókönyvteszt | Vitest, fej nélküli `Simulation`, kézi órával és kézi naptárral | A nyár végi alapítás 15–20 perc; gyerekmódban nincs elhullás; jó tartalékkal a kolónia átvészeli a szimulált telet; túl nedves fészek → penész; élő és távolléti mód egyezése, évszakváltáson át is; determinizmus (azonos seed és parancsok → azonos `stateHash`); a futás közbeni mentés–betöltés ugyanoda vezet, mint a megszakítatlan futás |
| Architektúra-teszt | Vitest | Importmátrix, tiltott tokenek a `domain`-ben |
| Asset-teszt | Vitest, `@gltf-transform/core` | A commitolt nyers kimenet a szerződés szerint (nevek, egységnyi transzformáció, talajra állított origó, méret, háromszögkeret, csökkenő LOD-ok), friss `sourceHash`, egyező `assetIds.gen.ts`; az optimalizált fájl a játék betöltőjén át ugyanazt a geometriát adja. Az M0-10-től: hurkolódó klipek, legalább három láb a földön |
| Füstteszt | Playwright | Indulás nem üres vászonnal, nézetváltás a felszín és a szelet között, munkamegosztás állítása, az óra +6 órával előreállítva → összefoglaló, offline PWA. A mentést és az időt a `page.clock` vezérli: újratöltés utáni állapot, mentés az oldal elhagyásakor, az óra visszaállítása nem ad jóváírást, két fülből csak egy szimulál. A fej nélküli böngésző a WebGL2-visszaesést is lefedi |

A debug panel (`/?debug`) az M0-04-től elérhető, mert többnapos ciklusokat másként nem lehet átvenni. Tudja:
- a szünetet és az egylépéses léptetést;
- a ciklus sebességét (1×, 5×, 20×, ugyanaz, mint a HUD-on);
- a biológiai gyorsítást (`DebugSetBioScale`, ×100–×10 000) és a fázisváltást;
- az időjárás kényszerítését (`DebugSetWeather`, az M1-től), a napszak rögzítését hajnalra, reggelre, délre, alkonyra vagy éjfélre (`DebugSetTimeOfDay`, M1-12) és a dátumeltolást (az M4-től);
- a fiókákat (M2-01): a petézés tényezőit, a kamra melegét, a lárvák ellátottságát, és öt pete, lárva vagy báb hozzáadását (`DebugAddBrood`);
- az órák, a képkockaidő, a szimulációs költség, a seed, az állapot-hash, az eldobott rések, az óra-visszaugrások (és hogy mennyivel jár a játékidő a gép órája előtt), valamint az utolsó elutasított parancs kijelzését;
- a mentést: honnan indult a játék (új vagy melyik másolat), a betöltött és az utolsó mentett állapot (lépés és hash), a mentés költsége és mérete, „Mentés most” gomb és teljes méretű mentésmérés (M0-11).

Reprodukálható munkamenethez: `/?debug&seed=42&phase=established`, az M4-től `&date=2027-01-15` is; a `seed`, a `phase` és a `date` csak debug módban érvényes. A `seed` vagy a `phase` új játékot indít, a mentést nem tölti be.

## Kódszabályok

- Egy fájl, egy fő osztály vagy komponens; nevesített exportok, alapértelmezett export nélkül.
- Szigorú TypeScript; csak törölhető szintaxis (`enum`, `namespace` és paraméter-property helyett uniótípusok és `as const` objektumok).
- A modell állapotát csak a saját metódusai változtathatják; kifelé csak olvasható nézet (`readonly`, `Readonly<>`) megy.
- Függőségek a konstruktorban (dependency injection); a példányok egyetlen helyen, a `GameContainer`-ben jönnek létre.
- Mágikus számok helyett konfiguráció: fajadatok, időtartamok, egyensúly a `content` alatt.
- A tick és a képkocka útvonalán nincs allokáció, closure-létrehozás vagy `Array.prototype.map/filter`.
- A felületi szöveg csak az `i18n`-ben él; a modell kódokat ad.
- Minden modellosztályhoz egységteszt; minden szabályhoz lépésméret-függetlenségi teszt.
- Méretkorlát ([ADR-0033](adr/0033-tavollet-szaballyal-meretkorlat-es-a-hurok-maradeka.md)): fájl legfeljebb 400 sor, függvény legfeljebb 50 sor és 15-ös kognitív komplexitás.
  - A függvényeket a Biome, a fájlokat a `tests/arch/sizeLimits.test.ts` őrzi. Az adatfájlok (`src/content`, `src/ui/i18n`) és a tesztek kivételek.
  - A régi túllépések listája (`tests/arch/sizeBaseline.ts`) csak fogyhat: amelyik fájlhoz egy lépés hozzányúl, azt szétbontja. Új `biome-ignore` a méretszabályokra nem kerülhet.
- Formázás és lint: Biome; a CI-ban hibára fut.
- Minden nagyobb döntés ADR a `docs/adr` mappában.

## Bővítési pontok

| Bővítés | Hova csatlakozik |
| --- | --- |
| Hangya-mód | `PlayerBrain` (`AntBrain`), 20 ms-os `PlayerMotion` rendszer, `TakeAnt`, `ReleaseAnt`, `SteerAnt`, `AntAct` parancsok, `AntCameraRig` a `view3d`-ben, `InputMapper` műveletek ([ADR-0124](adr/0124-hangya-mod-elorehozva.md)) |
| Játékos-ásás, beomlás | `PlayerDig` → `WorldOps.dig`; a `StabilityRule` élesítése a `VoxelChangeLog`-ra; `GranularSettler` az omladékhoz |
| Új faj | Új `SpeciesProfile` + adatfájl + palettasor; a csontváz közös |
| Kertbővítés | Új felszíni régió vagy nagyobb `SurfaceTerrain` + `Portal`; új levéltetű-telep egy új `PlantStem`-en. A kertrészt egy `ColonyProject` nyitja meg; amíg nem ismert, a nézet köddel takarja (ADR-0040) |
| Vadászat | Élő zsákmány mint mozgó `Item` résekhez kötött megjelenéssel; `hunt` munka toborzással; sérülés és lábadozás a hangya állapotában, módonkénti kockázat a `DifficultyPolicy`-ben (ADR-0040) |
| Utódlás | A nászrepülés után új kolónia egy leánykirálynővel; a régi krónika családfaként a mentésben (ADR-0040) |
| Ragadozók és védekezés | Új `SimSystem` résekhez kötött megjelenéssel; `guard` munka és arány; védekezési tényezők a `ColonyTraits`-ben. Elsőként a hangyaleső: tölcsér a felszíni terepen, a kerülendő jelöléssel kikerülhető (ADR-0034) |
| Nászrepülés | Új kaszt (szárnyas ivaros egyedek) a `Brood`-ban és a `Population`-ben, évszakhoz kötött esemény, a fejlesztések csúcsa (ADR-0034) |
| További fejlesztések | Új adatsor a `content/upgrades` alatt; új építményhez új `ColonyProject`-fajta és nézet |
| Rivális kolónia | Második `Colony` saját fészekkel és portállal, ugyanazzal a `LaborModel`-lel; versengés a közös tárgyakért |
| Online szomszédok | `NeighbourPort` és megvalósítása az `infrastructure/online` alatt; a határ szabályai a `domain/online`-ban, a szerver a `server/` mappában; minden hatás `ApplyOnlineEvent` parancsként érkezik ([ADR-0123](adr/0123-online-szomszedok.md), [ONLINE.md](ONLINE.md)) |
| Teljes évszakos átalakulás | Évszakos növényváltozatok az `AssetLoader`-ben a `SeasonTint` helyett |
| Realisztikusabb látvány | Új anyagok és minőségi fokozat a `view3d/gfx` alatt, effektek a `PostPipeline`-ban |
| Ezres kolónia | `Population.cohorts` statisztikai háttérnépesség; ugyanaz a `ThroughputLabor` |
| Felhős mentés | Új `SaveRepository` megvalósítás |
| Játékvezérlő | Új `GamepadSource` az `InputMapper`-ben |
| Szimuláció workerben | `WorkerSimulationPort` ugyanazzal az interfésszel |
| Utóeffektek | Új `PostPipeline` megvalósítás |
| Angol nyelv | `ui/i18n/en.ts` |
