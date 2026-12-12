# Hangyavilág – architektúra

2026-12-12 · a [PLAN.md](PLAN.md) technikai párja

Ez a dokumentum írja le, hogyan épül fel a kód. A játékszabályok a [PLAN.md](PLAN.md), a modellek és a renderelés részletei az [ASSETS.md](ASSETS.md), a lépések a [MILESTONES.md](MILESTONES.md) fájlban vannak. A kódban minden azonosító és komment angol; ez a leírás magyar.

## Célok

1. **Tisztaság:** a játékszabályok egy helyen, keretrendszertől függetlenül élnek, és gyorsan tesztelhetők.
2. **Bővíthetőség:** a hangya-mód, a játékos-ásás, a beomlás, az új fajok és a felhős mentés új osztályként érkezzen, ne újraírásként.
3. **Teljesítmény:** 60 fps 300 hangyával egy 4–5 éves integrált grafikás laptopon.
4. **Megbízhatóság:** a valós idejű, napokig futó kolónia ne vesszen el, és a távollét kiszámítása legyen igazságos.

## Rétegek

A felépítés MVC: a **modell** a `domain`, a **nézet** a `view3d` és a `ui`, a **vezérlő** az `application`. A vezérlőoldalon prezenterek is vannak: ezek a modellből a nézetnek szánt, egyszerű adatokat (view model) állítanak elő.

| Réteg | Mappa | Feladata | Mit nem tehet |
| --- | --- | --- | --- |
| Modell | `src/domain` | Játékszabályok és szimuláció: kolónia, hangyák, talaj, navigáció, idő, parancsok, mentési forma | Nem importál DOM-ot, Reactot, Three.js-t; nem használ `Date`, `Math.random`, `performance`, `setTimeout` hívást |
| Vezérlő | `src/application` | `SimulationPort`, `GameLoop`, `TimeKeeper`, vezérlők, prezenterek, `SaveService`, `AudioDirector`, portok (interfészek) | Nem rajzol, nem tart saját játékállapotot |
| Nézet – 3D | `src/view3d` | Three.js nézetosztályok, anyagok, kamera, fények, kijelölés | Nincs játékszabály; élő modellobjektumot nem tart, csak pillanatképet és view modelt |
| Nézet – UI | `src/ui` | React HUD, képernyők, fordítások, stílus | Ugyanaz |
| Infrastruktúra | `src/infrastructure` | A portok megvalósításai: IndexedDB, worker, hang, bemenet, assetbetöltés, óra, PWA | – |
| Hálózó | `src/meshing` | Tiszta `surfaceNets()` typed array-eken; a worker és a tesztek is ezt hívják | Semmit nem importál |
| Tartalom | `src/content` | Adatok: fajprofilok, egyensúlyi számok, névlista, tervrajzok | Csak adat, nincs logika |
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
| `three` | csak a `view3d`-ben, és ott is csak a `view3d/gfx/three.ts` kapun át |
| `react`, `react-dom`, `zustand` | `ui`, `app` |
| `idb` | `infrastructure` |
| `@react-three/fiber` | csak az `app` rétegben, az M0-05 mérőjelenet összehasonlító gazdájához; az M0-06 eltávolítja ([ADR-0007](adr/0007-renderer-es-3d-reteg.md)) |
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
    assets/                 blender.ts build.ts optimize.ts bake-anim.ts validate.ts codegen.ts
    calibrate.ts            az élő és a távolléti munka összehangolása
  public/
    assets/                 a 2. asset-fázis kimenete (gitignore)
    icons/                  PWA-ikonok
  src/
    domain/
      core/                 egységtípusok (SimMs, BioMs, EpochMs, Mg, Mm), azonosítók, Rng, SeededRng,
                            RngStreams, DomainEvent, EventBus, StateHasher, hash
      time/                 GameClock, TimePolicy, TimeController, GamePhase, timeCommandHandlers,
                            DayCycle, Calendar (port)
      species/              SpeciesProfile, LasiusNiger
      difficulty/           DifficultyPolicy, KidMode, NormalMode, RealisticMode
      colony/               Colony, Queen, Ant, Population, Brood, Stores, NeedsEvaluator, NameGenerator
      rules/                Rule, Metabolism, QueenLaying, BroodDevelopment, Mortality, Spoilage, Moisture, Mold
      labor/                Job, JobBoard, DemandPlanner, LaborAllocator, LaborModel, AgentLabor, ThroughputLabor, TripStats, WorldOps
      agents/               AntBrain, NpcBrain, actions/, Locomotion
      world/                World, Habitat, HabitatBlueprint, Zone, Portal, Item, Feeder, MoistureField
      soil/                 VoxelGrid, SoilMaterial, VoxelChangeLog, GranularSettler, StabilityRule
      nav/                  NavSpace, DistanceField, Pathfinder, Occupancy
      nest/                 NestArchitect, DigPlan
      progress/             MilestoneTracker (bélyegzők)
      sim/                  Simulation, SimState, SimSystem, SystemScheduler, timing, Command, CommandHandler,
                            CommandProcessor, CatchUpRun, AwayJournal, AgentReseater, RenderSnapshot,
                            SaveGame, serialize, hydrate
    application/
      ports/                SaveRepository, WallClock, FrameScheduler, MeshingService, AudioPort, TabLock, ContentRepository
      controllers/          CareController, ColonyController, SaveController, SettingsController, DebugController
      presenters/           Presenter, PresenterScheduler, ViewModelSource, HudPresenter, DebugPresenter,
                            AntCardPresenter, AwaySummaryPresenter, JournalPresenter
      loop/                 GameLoop, TimeKeeper, GapPolicy, DiscardGapPolicy (M2-05-ig), FrameStats, SampleWindow, loopTiming
      SimulationPort.ts  SimulationDriver.ts  LocalSimulationPort.ts  SaveService.ts  AudioDirector.ts
    meshing/                surfaceNets.ts, padding.ts
    infrastructure/
      persistence/          IndexedDbSaveRepository, SaveCodec, migrations/, ExportFile
      workers/              meshing.worker.ts, WorkerMeshingService
      time/                 BrowserWallClock, BrowserCalendar, RafFrameScheduler
      audio/                WebAudioService
      input/                InputMapper, KeyboardMouseSource
      content/              JsonContentRepository
      locks/                WebLocksTabLock
      pwa/                  (M5-től)
    view3d/
      gfx/                  three.ts (egyetlen import-kapu), RendererFactory, GpuTimer, BoneTableTexture,
                            PostPipeline, QualityTier, tileableNoise,
                            materials/{CrowdMaterial,SoilMaterial,GlassMaterial,…}
      assets/               AssetLoader (interfész), GltfAssetLoader, PlaceholderFactory
      scene/                SceneRoot, RenderLoop, FarmCameraRig, LightingRig
      crowd/                antRig (csontszerződés), placeholderAnt, syntheticClips, AntCrowdView, BroodView
      soil/                 SoilView
      habitat/              HabitatView, PropInstances
      picking/              Picker, SelectionHighlight
    ui/
      components/           Button, Meter, Card, Stamp, Dialog
      screens/              FarmHud, AntCard, AwaySummary, Journal, Settings, NewGame
      hooks/                useViewModel (a prezenterek bekötése)
      stores/               zustand vanilla store-ok a felület saját állapotához, ha lesz ilyen (ADR-0010)
      i18n/                 hu.ts, t()
      styles/               tokens.css, paper.css
    content/
      species/              lasius-niger.ts
      balance/              time.ts, metabolism.ts, labor.ts, difficulty.ts
      names/                hu-ant-names.ts
      blueprints/           glassFarm.ts, testTube.ts
    app/
      GameContainer.ts  main.tsx  launchOptions.ts
      debug/                DebugPanel (időfolyam, órák, teljesítmény, állapot), később asset-nézegető
      spike/                mérőjelenetek (`/?spike=crowd`: SpikeSession, SpikeScene, SpikeMeter, PlainHost, R3fHost)
  tests/
    arch/  domain/  scenario/  assets/  golden-saves/  e2e/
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
  // később: AntEclosed, AntDied, EggsLaid, FoodDelivered, ChamberDug, MoldAppeared, MilestoneReached…

interface EventSink { emit(e: DomainEvent): void }

interface Hashable { hashInto(h: StateHasher): void }   // minden állapotot hordozó modellrész
```

A modell eseményei kódokat és paramétereket hordoznak, soha nem kész szöveget; a magyar szöveget a `ui/i18n` állítja elő.

- **Véletlen:** seedelt xoshiro128** generátor, rendszerenként elnevezett folyammal (`state.rng.stream('npc')`). A rendszer a folyamot egyszer kéri el, és utána ugyanazt használja. Részletek: [ADR-0009](adr/0009-veletlen-es-allapot-hash.md).
- **Eseménybusz:** az `EventBus.emit` csak sorba állít. A busz tulajdonosa (élőben a `GameLoop`) a lépések után hívja a `flush`-t, és az események kibocsátási sorrendben érkeznek meg. A kezelőkben kibocsátott események ugyanabban a `flush`-ban mennek ki. Egy hibát dobó kezelő nem akasztja meg a többit: a többi kezelő és esemény is lefut, az első hibát a végén újradobja.
- **Állapot-hash:** a `Simulation.stateHash()` az óra, az időbeállítás, a véletlenfolyamok és az ütemező állapotából számol 32 bites ujjlenyomatot. Új modellrész csak `hashInto`-val és a hash-sorrendbe felvéve kerülhet be.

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
  habitat: HabitatId;
  cell: CellId; nextCell: CellId; progress: number;   // cellák közötti mozgás
  state: 'idle' | 'moving' | 'working' | 'resting';
  job: Job | null;
  carrying: Carried | null;              // szilárd falat a rágóban vagy folyadék a begyben
  cropFill: number;                      // 0..1, a nézet a potroh teltségeként mutatja
  brain: AntBrain;
}

interface Population {
  readonly agents: readonly Ant[];       // térben szimulált egyedek (MVP: legfeljebb kb. 300)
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

A **mérők nem tárolt értékek**: a `NeedsEvaluator` a készletekből, az itatóból, a nedvességmezőből és a hulladékból számolja őket. Így a mérő mindig azt mutatja, ami a farmban ténylegesen van, és nem csúszhat el a valóságtól.

```ts
interface NeedsEvaluator { evaluate(world: World): NeedsReport }
type NeedKind = 'sugar' | 'protein' | 'water' | 'humidity' | 'cleanliness';
interface NeedsReport { level(k: NeedKind): number; status(k: NeedKind): 'ok' | 'low' | 'critical' | 'excess' }
```

### Szabályok

A szabályok (`Rule`) rögzített sorrendben futnak, és csak a „főkönyvet” írják: készleteket, fiókákat, népességet, nedvességet, hulladékot. Mindegyik **lépésméret-független**: zárt képlettel vagy kockázati rátával (hazard rate) számol, így 300 db 1 másodperces lépés ugyanazt adja, mint egy 300 másodperces. Ez teszi lehetővé, hogy élőben és a távollét gyors kiszámításakor ugyanaz a kód fusson.

```ts
interface Rule { readonly id: RuleId; apply(ctx: RuleContext, dt: BioMs): void }
// Metabolism, QueenLaying, BroodDevelopment, Mortality, Spoilage, Moisture, Mold
```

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

interface DifficultyPolicy {
  readonly id: 'kid' | 'normal' | 'realistic';
  readonly consumptionScale: number;
  readonly developmentScale: number;
  readonly maxAwayMs: SimMs | null;      // gyerek: 24 óra, normál: 3 nap, realisztikus: nincs
  readonly antsCanDie: boolean;
  readonly colonyCanDie: 'never' | 'queenDeath' | 'always';
  hazardScale(cause: DeathCause): number;
  neglectEffect(level: number): { speed: number; laying: number };
}
```

Új faj vagy nehézség új osztály és új adatfájl, nem újabb `if`-ág.

## Idő és szimulációs ciklus

### Órák

| Óra | Forrás | Mire való |
| --- | --- | --- |
| Fali óra | `WallClock.nowEpochMs()` (infrastruktúra) | Távollét mérése, napszak |
| Monoton óra | `WallClock.monotonicMs()` | Képkockák közötti idő |
| Szimulációs idő (`simMs`) | `GameClock` | Mozgás; élőben 1:1 a valós idővel |
| Biológiai idő (`bioMs`) | `GameClock`, `bioMs += bioScale × dt` | Minden szabály (fejlődés, fogyasztás, elhullás) |

A gyorsítás **a biológiát skálázza, nem a mozgást**. Az alapítás alatt a `bioScale` kb. 200 (60 biológiai óra kb. 18 perc alatt), a királynő közben normál sebességgel mozog. Normál tempóban a `bioScale` a faj és a nehézség adataiból jön úgy, hogy petétől dolgozóig 2–3 valós nap teljen el.

```ts
interface TimePolicy { readonly bioScale: number; readonly offline: 'frozen' | 'simulated' }
// GamePhase: 'founding' (bioScale ≈ 200, offline: frozen) | 'relocation' (frozen) | 'established' (simulated)
// A fázisonkénti értékek a content/balance/time.ts-ben vannak.

class TimeController implements TimePolicy {   // az aktuális fázis és a hatályos szabály
  readonly phase: GamePhase;
  readonly bioScaleOverride: number | null;    // debug időgyorsító; amíg be van állítva, felülírja a fázisét
}

class GameClock { tick; simMs; bioMs; wallMs; advance(dtSim: SimMs, bioScale: number, wall: EpochMs): void }

interface Calendar { localMinuteOfDay(at: EpochMs): number }   // port; a domain nem ismeri az időzónát
```

A domain sosem olvassa az órát: a `TimeKeeper` adja át neki a lépés idejét és a fali időbélyeget, a napszakot pedig a `Calendar` porton keresztül kérdezi.

### Ütemező

A `Simulation` 20 ms-os alaplépéssel halad. A rendszereknek saját periódusuk van, és minden érték másodpercre vetített, nem „tickenkénti”:

| Rendszer | Periódus |
| --- | --- |
| NPC-hangyák (döntés + mozgás) | 100 ms |
| Gazdaság (szabályok, mérők, munkaigény) | 1000 ms |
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
- Egy tickben az esedékes rendszerek a regisztráció sorrendjében futnak.
- A `dtBio` az előző futás óta ténylegesen eltelt biológiai idő. Akkor is pontos, ha közben megváltozott a `bioScale`.
- A `Simulation` semmit nem olvas magától: a lépés fali idejét, a seedet és a parancsokat kívülről kapja. Élőben a `GameLoop` lépteti, távollét után a `CatchUpRun`, tesztben a teszt.

### Képkocka

```
minden képkocka:
  wallDt, perfDt kiolvasása
  ha wallDt < −1 s            → visszaugrott a gép órája: újrahorgonyzás, nincs jóváírás
  ha perfDt > 1,5 s vagy wallDt − perfDt > 5 s → „rés” (rejtett fül, alvó gép): GapPolicy
  különben acc += min(perfDt, 250 ms) × sebesség
  legfeljebb 3 × sebesség alaplépés; a teljes lépésnyi maradék is rés (GapPolicy), a tört rész marad
  események kézbesítése (EventBus.flush), képkocka-statisztika, prezenterek (≤ 4 Hz)
  renderelés alpha = acc / lépésméret interpolációval
```

- A képkockánkénti mérést a `TimeKeeper` végzi, az eredményt mezőkben adja vissza, így a képkocka útvonalán nincs allokáció. A `GameLoop` lépteti a szimulációt a `SimulationDriver`-en keresztül.
- Egy képkocka minden lépése a képkocka fali idejét kapja. A domain a fali időt csak napszakra és távollétre használja, ehhez ez elég pontos.
- A rést az M2-05-ig a `DiscardGapPolicy` kezeli: eldobja, de számolja, és a debug panel mutatja. Utána a `CatchUpRun` szimulálja le, a fázis `offline` szabályát és a nehézségi korlátot betartva.
- **Szünet és sebesség** csak debug célra van: szünetben a képkockák és a HUD futnak tovább, de lépés nem történik. A sorba állított parancsok a következő lépésnél (például „Léptetés”) érvényesülnek.
- **Hibák:** ha egy szimulációs lépés kivételt dob, a ciklus megáll, és egyszer jelez (`onFatal`), mert az állapot onnantól gyanús. Ha egy eseménykezelő dob kivételt, a ciklus fut tovább (`onHandlerError`).

### Réskezelés és távollét

A hidegindítás és a háttérből visszatérő fül ugyanazt az ágat használja:

1. `gap = max(0, most − lastSimulatedWall)`.
2. `effective = min(gap, difficulty.maxAwayMs)`; a maradék „pihenés”, és az összefoglaló ezt ki is mondja.
3. `stepMs = max(5 perc, effective / 8640)`, így a lépésszám még egy hónapnyi távollétnél is korlátos.
4. Minden lépés megkapja a saját fali időbélyegét, így az éjszakai lassulás helyesen összegződik.
5. A futás időszeletekben történik (6 ms-os szeletek, 100 ms felett haladásjelzővel); kihalásnál korán megáll.
6. Utána az `AgentReseater` a munkaelosztás szerint újra elhelyezi a hangyákat, a `DemandPlanner` pedig újra kiírja a feladatokat.

Az alapítás és a költözés alatt a távolléti idő **nem telik** (`offline: 'frozen'`): a bevezető megvárja a játékost.

A távollét alatt a szimuláció eseményei nem a felület eseménybuszára mennek (nincs hang, nincs felugró ablak), hanem egy `AwayJournal`-ba. Ebből és a főkönyv előtte–utána különbségéből készül az „Amíg távol voltál…” összefoglaló, kódok és paraméterek formájában. 15 percnél hosszabb távollét vagy fontos esemény esetén jelenik meg.

**Szünet:** a megalapozott kolóniánál nincs valódi szünet, a megnyitott ablakok sem állítják meg az időt; csak a „befagyasztott” fázisok és a debug panel.

## Munka: élőben és távollétben

A legkényesebb kérdés, hogy a távollét gyors kiszámítása ugyanoda vezessen, mint ha a játékos végig nézte volna. Ezért a két mód között egyetlen, szűk varrat van:

| Rész | Élőben | Távollétben |
| --- | --- | --- |
| Szabályok (`Rule`) | közös | közös |
| `DemandPlanner`: milyen munka kell (behordás, etetés, takarítás, ásás) | közös | közös |
| `LaborAllocator`: hány dolgozó melyik munkára | közös | közös |
| `WorldOps`: a fizikai hatások egyetlen kapuja | közös | közös |
| **`LaborModel`: a munka végrehajtása** | `AgentLabor`: a hangyák tényleg odasétálnak | `ThroughputLabor`: dolgozók × teher ÷ útidő |

```ts
interface LaborModel { step(dt: SimMs, ctx: LaborContext): void }

interface WorldOps {   // az NPC-k, a statisztikai munka és később a játékos is ezen át hat a világra
  takeFromItem(item: ItemId, mg: Mg): Mg;
  depositToStore(r: Resource, mg: Mg): void;
  feedBrood(zone: ZoneId, r: Resource, mg: Mg): void;
  feedQueen(r: Resource, mg: Mg): void;
  drink(ml: number): number;
  removeWaste(mg: Mg): void;
  dig(h: HabitatId, cell: CellId): SoilMaterialId | null;
  deposit(h: HabitatId, near: CellId, m: SoilMaterialId): CellId;
}

interface TripStats {   // mentésbe kerül
  record(kind: JobKind, ms: SimMs): void;
  meanTripMs(kind: JobKind): SimMs;     // mozgóátlag az élő játékból
}
```

Az útidő nem hangolt állandó: a `TripStats` a kolónia saját élő játékából méri (mozgóátlag), és ha még nincs adat, a `Pathfinder` távolságából becsül. Egy **kalibrációs teszt** 10, 50, 150 és 300 hangyás kolóniákon fél órát futtat mindkét módban ugyanabból a mentésből, és elvárja, hogy a behordott mennyiség ±25%-on, a mérők és a fiókák ±10%-on belül egyezzenek. A `tools/calibrate.ts` az eltérésből újraszámolja a hatékonysági tényezőket.

## NPC-hangyák

- **Feladatválasztás:** csak tétlen hangya választ, hasznossági pontszám alapján: `igény(munka) × faj.taskAffinity(munka, kor, kaszt) ÷ (1 + távolság)`. Ez egyetlen görbéből adja a kor szerinti munkamegosztást (fiatal dajka → idős gyűjtögető). Tickenként legfeljebb 20 hangya tervez újra.
- **Végrehajtás:** egy munka akciók sorozata (`MoveTo`, `PickUp`, `Drop`, `Dig`, `Feed`, `Drink`, `Wait`), amit egy négyállapotú gép (`idle`, `moving`, `working`, `resting`) hajt végre. Viselkedésfára nincs szükség.
- **Munkahelyek:** a munkáknak férőhelye (`slots`) van, így nem rohan 50 hangya ugyanarra a morzsára.
- **Agy:** az `AntBrain` stratégia. Az MVP-ben minden hangyának `NpcBrain` jut; a hangya-módban a játékos hangyája `PlayerBrain`-t kap, ami ugyanazokat az akciókat és ugyanazt a `WorldOps`-ot használja.

```ts
interface AntBrain { think(ant: Ant, ctx: AgentContext): void }

interface Job {
  readonly id: JobId; readonly kind: JobKind;      // 'haul' | 'nurse' | 'feedQueen' | 'clean' | 'dig' | 'moveBrood' | 'drink'
  readonly from: Goal; readonly to: Goal;
  readonly slots: number; taken: number; readonly priority: number;
  steps(): readonly Action[];
}

interface JobBoard {
  post(spec: JobSpec): Job; cancel(id: JobId): void;
  demand(kind: JobKind): number;
  claimBest(ant: Ant, affinity: AffinityFn, dist: DistanceQuery): Job | null;
  release(job: Job, ant: Ant, outcome: 'done' | 'aborted'): void;
}
```

## Világ, talaj és navigáció

### Élőhelyek

Egyetlen, voxelalapú `Habitat` típus van; a kémcső és az üvegfarm csak **tervrajzban** (`HabitatBlueprint`) különbözik. Az élőhelyeket `Portal`-ok kötik össze (a kémcső szája az arénában), így a költözés és a későbbi formikárium-modulok ugyanarra a mechanizmusra épülnek.

```ts
interface Habitat {
  readonly id: HabitatId;
  readonly grid: VoxelGrid;
  readonly nav: NavSpace;
  readonly moisture: MoistureField;
  readonly zones: ZoneRegistry;          // fiókakamra, készletkamra, szemétdomb, aréna, itató
  readonly items: ItemRegistry;          // ételek, földgolyók, hulladék, tetemek
  readonly portals: readonly Portal[];
}
```

### Méretek

| Elem | Érték |
| --- | --- |
| Voxel | 2 mm (paraméter, nem beégetett állandó) |
| Üvegfarm | 150 × 100 × 6 voxel = 300 × 200 × 12 mm |
| Talaj | y = 72-ig; fölötte 56 mm aréna |
| Chunk | 32 × 32 × 6 voxel, összesen 20; a hálózó 34 × 34 × 8-as, kitöltött ablakot kap |
| Járat | kb. 2 × 2 voxel keresztmetszet |
| Kamra | kb. 12 × 6 × 4 voxel |
| Kémcső | 75 × 8 × 8 voxel (150 × 16 mm) |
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

interface MoistureField {   // vékony farmnál 2D (150 × 100) oszlopmező, mélyebb élőhelynél durvább 3D
  at(c: CellId): number;
  add(c: CellId, amount: number): void;
  step(dt: BioMs): void;    // szétterjedés és párolgás exponenciális relaxációval, lépésméret-független
}
```

- Az adat élőhelyenként lapos, oszlopfolytonos `Uint8Array` (anyagazonosító). A simítás a hálózó dolga, ezért nincs külön sűrűségcsatorna.
- A chunkok csak a változáskövetéshez és a hálózó ablakaihoz kellenek.
- A nedvesség külön mező, így a változása nem igényel újrahálózást (a nézet egy kis textúrából sötétít).

### Ásás és földkupac

- A `NestArchitect` a kolónia állapotából rendezett ásási tervet (`DigPlan`) készít; a `DemandPlanner` a terv frontján ír ki ásási munkát.
- A `WorldOps.dig` egy voxelt vesz ki, és a hangya egy földgolyót visz. A `WorldOps.deposit` a `GranularSettler` segítségével gurítja nyugalmi helyzetbe a lerakott voxelt a felszíni kupacon; a térfogat megmarad.
- Az építész invariánsai (tesztelve): a fészek összefüggő, a `StabilityRule` szerint stabil, és **minden üreg az elülső üveghez ér**, különben a játékos nem látná.
- A `StabilityRule` tiszta függvény, amit az MVP-ben csak az építész használ korlátként. A beomlás bekapcsolásakor (MVP után) ezért a meglévő mentések fészkei nem omlanak össze.

### Navigáció

```ts
interface NavSpace {
  readonly version: number;
  isWalkable(c: CellId): boolean;
  neighbors(c: CellId, out: Int32Array): number;
  capacity(c: CellId): number;
  anchor(c: CellId, outPos: Float32Array, outUp: Float32Array): void;  // felületi pont és normális, mm-ben
  applyVoxelChange(c: CellId): void;
}

interface DistanceField { readonly navVersion: number; dist(c: CellId): number }  // 0xFFFF = elérhetetlen

interface Pathfinder {
  field(h: HabitatId, goal: Goal): DistanceField;     // gyorsítótárazott, lusta újraszámolás
  nextStep(from: CellId, f: DistanceField, tieBreak: number, occ: Occupancy): CellId;
  distance(h: HabitatId, a: Goal, b: Goal): number;
}
```

- **Járható cella:** levegővoxel legalább egy szilárd szomszéddal; 18-as szomszédság. Minden cellához egy felületi pont és normális tartozik: ebből jön a padlón, falon és mennyezeten járás fizika nélkül (a hangya a pontok között mozog, a „fel” irányát a normálisok között forgatja).
- **Üveg:** nem nyújt kapaszkodót (mint a valódi formikáriumok csúszásgátló bevonata), így a hangyák nem másznak ki az arénából. Tudatos egyszerűsítés.
- **Útkeresés:** közös célokra (zónák, tárgyak) távolságmező egész költségű Dijkstrával, kb. 16 elemű LRU-gyorsítótárban; egyedi célra A*. Egy mező kb. 8 ezer járható cellán 1 ms alatti, ezért szinkron fut a szimulációban, ami megőrzi a determinizmust.
- **Érvénytelenítés:** a `VoxelChangeLog` alapján helyi frissítés (27 cella), `nav.version` növelés; az elavult mezők tickenként legfeljebb kettesével épülnek újra. Az „elérhetetlen” önálló érték, mert a beomlásnál szükség lesz rá.
- **Torlódás:** cellánként legfeljebb 2 hangya (`Occupancy`). Ha a következő cella tele van, a hangya egyenlő távolságú szomszédot választ jobbra tartással, így a padló és a mennyezet sávvá válik; N tick várakozás után átfér, így nincs holtpont.

## Parancsok és események

A játékos minden akciója egy **szerializálható parancsadat**. A vezérlők sorba állítják, a `CommandProcessor` a következő tick határán validálja és alkalmazza. Így a parancsok naplózhatók, visszajátszhatók és tesztelhetők, a modell pedig mindig konzisztens állapotban változik. Visszavonás nincs; ahol kell, az egy újabb parancs.

```ts
type Command =
  | { type: 'DebugSetBioScale'; scale: number | null }   // M0-03: debug időgyorsító (null = kikapcsolás)
  | { type: 'DebugSetPhase'; phase: GamePhase }          // M0-03: debug fázisváltás
  | { type: 'DropFood'; food: FoodKind; mg: Mg; x: Mm }  // M1-től
  | { type: 'RefillWater' }
  | { type: 'MoistenNest'; cell: CellId; ml: number }
  | { type: 'CleanArena' }
  | { type: 'TreatMold'; patchId: MoldId }
  | { type: 'RenameAnt'; antId: AntId; name: string }
  | { type: 'ConfirmRelocation' };
  // hangya-mód: PlayerMove | PlayerDig | PlayerPlaceSoil | PlayerInteract

type RejectionCode = 'unknown-command' | 'invalid-value' | 'no-change';   // bővül a játékparancsokkal

interface CommandHandler<C extends Command> {
  validate(state: SimState, cmd: C): RejectionCode | null;   // nem változtat az állapoton
  apply(state: SimState, cmd: C, out: EventSink): void;
}
type CommandHandlers = { [K in Command['type']]: CommandHandler<CommandOf<K>> };   // hiányzó kezelő = fordítási hiba
```

A kezelők a saját területük mellett élnek (`time/timeCommandHandlers.ts`), a `GameContainer` fűzi össze őket egy `CommandHandlers` táblává. Egy ismeretlen típusú parancs `unknown-command` okkal utasítódik el, mert visszajátszásból vagy mentett naplóból is érkezhet parancs. Ez az `Object.prototype` kulcsaira (`constructor`, `toString`) is igaz.

Az **eseménybusz csak diszkrét tényeket** visz (kikelt, elpusztult, új kamra, penész, bélyegző). A folytonos értékeket (mérők, létszám) a prezenterek kérdezik le legfeljebb 4 Hz-en; így nem lehet eseményfolyammal „elcsúszott” állapot a felületen.

## A modell és a nézet kapcsolata

```ts
interface SimulationPort {
  send(cmd: Command): void;                          // elutasítás esetén CommandRejected esemény jön
  query<Q extends Query>(q: Q): QueryResult<Q>;      // M0-04: Time, StateHash; később ColonySummary, AntCard, Needs
  readonly snapshots: SnapshotBuffer;                // M0-07-től: előző és aktuális pillanatkép az interpolációhoz
  on<K extends DomainEvent['type']>(type: K, h: Handler<K>): Unsubscribe;
}
type Query = { type: 'Time' } | { type: 'StateHash' };  // szerializálható kérések

interface SimulationDriver {                          // csak a GameLoop (és később a CatchUpRun) látja
  readonly stepMs: number; step(wall: EpochMs): void; flushEvents(): void;
}
```

Az MVP-ben a `LocalSimulationPort` a fő szálon futtatja a szimulációt (300 hangyánál ez olcsó), és mindkét interfészt megvalósítja. Ha később kell, egy `WorkerSimulationPort` ugyanezt teszi workerben, a nézetek módosítása nélkül.

### Pillanatkép

A hangyák helyzete nem eseményként, hanem lapos, előre lefoglalt typed array pillanatképként megy át, tickenként egyszer:

```ts
interface RenderSnapshot {
  tick: number;
  antCount: number;
  antId: Uint32Array;
  antGen: Uint16Array;     // ha egy hely generációja változik, nem interpolálunk (új hangya)
  antPose: Float32Array;   // 7 elem / hangya: pozíció (mm) + kvaternió
  antVisual: Uint8Array;   // 4 elem / hangya: élőhely, kaszt, animációs klip, cipelt tárgy fajtája
  antCrop: Uint8Array;     // potroh teltsége
  itemCount: number; items: Float32Array;
  broodCount: number; brood: Float32Array;
}
```

A nézet a két utolsó pillanatkép között interpolál. **Kijelölés:** a nézet a látott, interpolált pozíciókon keres (térbeli hash, legalább 14 px találati sugár), így azt választod ki, amit látsz; a modell semmit nem tud a kameráról.

## A 3D nézet

- **Import-kapu:** a Three.js csak a `view3d/gfx/three.ts` fájlon keresztül importálható; a TSL-anyagok, a `RendererFactory`, a minőségi fokozatok és a `PostPipeline` a `view3d/gfx` alatt élnek. Így a rendererfüggő kód egyetlen mappában van.
- **Nézetosztályok:** `SceneRoot`, `RenderLoop`, `FarmCameraRig`, `AntCrowdView`, `BroodView`, `PropInstances`, `SoilView`, `HabitatView`, `LightingRig`, `Picker`, `SelectionHighlight`. Mindegyik a konstruktorában kapja meg a függőségeit (anyag, assetbetöltő, port), és `dispose()` metódussal takarít.
- **Renderer:** `WebGPURenderer` automatikus WebGL2-visszaeséssel, TSL-anyagokkal ([ADR-0007](adr/0007-renderer-es-3d-reteg.md)). Az M0-05 mérése szerint mindkét backend bőven a keretben van, és a képük gyakorlatilag azonos.
- **A 3D réteg gazdája:** tiszta Three.js osztályok (`SceneRoot`, `RenderLoop` és a nézetosztályok); a renderciklust a `FrameScheduler` hajtja. A React Three Fiber azonos teljesítmény és kódméret mellett csak nagyobb csomagot és szűkebb verziókorlátot hozott volna.
- **GPU-mérés:** a three.js GPU-időbélyegei gyengén terhelt GPU-n többszörösen túlbecsülnek, ezért a mérvadó a telítéses mérés (`/?spike=crowd&repeat=64`, `pnpm test:perf`). A panel GPU-sora csak tájékoztató.
- **Utóeffektek:** a `PostPipeline` az első naptól létezik (`NullPostPipeline`), a renderciklus mindig rajta keresztül rajzol; a tilt-shift és a ragyogás később csak egy új megvalósítás.
- A tömeg rajzolásának, a talaj megjelenítésének és a fényeknek a részletei az [ASSETS.md](ASSETS.md) fájlban vannak.

## A felület

- **React 19** csak a DOM-felülethez (HUD, kártyák, képernyők); a 3D vászonhoz nem nyúl.
- **Állapot:** a prezenterek keretrendszer nélküli, feliratkozható view modelt adnak (`subscribe(listener)` + `getSnapshot()`, a React `useSyncExternalStore` szerződése szerint). A közös `Presenter` alaposztály csak akkor ad új objektumot és csak akkor értesít, ha a view model ténylegesen megváltozott. A `PresenterScheduler` a játékciklus képkockáiból legfeljebb 4 Hz-en frissíti őket.
- **Bekötés:** a komponensek a `useViewModel(presenter)` hookkal iratkoznak fel, közvetlenül a `useSyncExternalStore`-ral. A zustand csak a felület saját állapotához jön, ha lesz ilyen (nyitott ablak, kijelölt hangya); lásd [ADR-0010](adr/0010-prezenterek-bekotese.md). Így az `application` nem függ sem a Reacttól, sem a zustandtól, és a játékállapot a modellben marad.
- **Akciók:** a komponensek a vezérlőket hívják (`CareController.dropFood(...)`), soha nem a modellt.
- **Fordítás:** `ui/i18n/hu.ts` típusos kulcsokkal; a `t('needs.sugar.low')` hiányzó kulcsnál fordítási hibát ad. Később egy `en.ts` hozzáadható.
- **Stílus:** CSS Modules és CSS-változós design tokenek (`styles/tokens.css`) a természetbúvár-napló stílushoz; ikonok SVG-ben.

## Infrastruktúra

### Mentés

```ts
interface SaveRepository {
  load(): Promise<LoadResult>;
  save(s: SaveGame): Promise<void>;                  // egy tranzakcióban írja és forgatja a másolatokat
  listBackups(): Promise<BackupInfo[]>;
  exportFile(s: SaveGame): Promise<Blob>;
  importFile(b: Blob): Promise<LoadResult>;
}

interface SaveGame {
  format: 'hangyavilag-save'; schemaVersion: number; appVersion: string; checksum: number;
  time: { simMs: number; bioMs: number; lastSimulatedWall: number; phase: GamePhase };
  config: { species: SpeciesId; difficulty: DifficultyId; seed: number; colonyName: string };
  rng: Record<string, RngState>;
  colony: { queen: QueenDTO | null; ants: AntDTO[]; brood: BroodCohortDTO[]; stores: StoresDTO;
            tripStats: Record<JobKind, number>; stats: ColonyStatsDTO };
  habitats: HabitatDTO[];          // voxelanyag Uint8Array-ként, nedvességmező, zónák, tárgyak, ásási terv, penész
  progress: { milestones: MilestoneId[] };
  journal: DomainEventDTO[];       // az utolsó távollét naplója
}

interface Migration { readonly from: number; readonly to: number; migrate(raw: unknown): unknown }
```

- **Tárolás:** IndexedDB (`idb`), a typed array-ek nyersen (kb. 180 KB voxel / farm). Az export gzip-pel tömörített fájl (`CompressionStream`).
- **Betöltés:** boríték → ellenőrzőösszeg → migrációs lánc → validálás (séma és invariánsok) → felépítés. Hiba esetén a biztonsági másolatok következnek, végül egy helyreállító képernyő „sérült mentés exportálása” gombbal. Automatikusan semmit nem törlünk; az alkalmazásnál újabb mentést nem töltünk be.
- **Automatikus mentés:** 60 másodpercenként, ha változott valami; 1 másodperccel minden játékosparancs után; amikor a fül háttérbe kerül (`visibilitychange`); a távollét kiszámítása után. A pillanatkép tick határán, szinkron készül, az írás aszinkron.
- **Másolatok:** az utolsó 3 mentés és napi egy.
- **Több fül:** a `TabLock` (Web Locks API) biztosítja, hogy egyszerre csak egy fül szimuláljon.
- **Tartósság:** az alapítás után `navigator.storage.persist()` kérés.
- **Migrációk:** `unknown` → `unknown` függvények, minden korábbi sémaverzióhoz arany mentésfájllal (`tests/golden-saves`).

### Worker és hálózás

```ts
interface MeshingService {                // nézetoldali port; a domain nem ismeri
  request(job: MeshJob): void;            // chunkonként a legutolsó kérés nyer
  onResult(cb: (r: MeshResult) => void): Unsubscribe;
}
interface MeshJob { habitat: HabitatId; chunk: ChunkId; version: number; dims: [number, number, number];
                    material: Uint8Array; voxelMm: number; smoothIterations: 0 | 1 | 2 }
interface MeshResult { habitat: HabitatId; chunk: ChunkId; version: number;
                       positions: Float32Array; normals: Int8Array; soil: Uint8Array; indices: Uint16Array }
```

- A hálózás az egyetlen, ami a modellből kifelé aszinkron: a nézet kér, a worker átadható pufferekkel (transferable) válaszol, az elavult verziót eldobjuk. A szimulációba aszinkron eredmény nem folyik vissza, így a determinizmus megmarad.
- Natív module worker (`new Worker(new URL(...), { type: 'module' })`), `postMessage` típusos üzenetekkel; Comlink és `SharedArrayBuffer` nélkül (utóbbihoz COOP/COEP fejlécek kellenének a tárhelyen).

### Hang, bemenet, assetek

- **Hang:** `AudioPort` interfész, `WebAudioService` megvalósítás; az `AudioDirector` az eseménybuszra iratkozik fel, és zenét, effekteket indít. Zene és effektek külön hangerővel.
- **Bemenet:** a nézet és a vezérlők nem billentyűket, hanem játékműveleteket ismernek (`Pan`, `Zoom`, `Tilt`, `Select`, `Feed`…). Az `InputMapper` fordítja a forrásokat műveletekké; az MVP-ben `KeyboardMouseSource` van, később `GamepadSource` és `PointClickSource` jön. A kiosztás konfigurációs fájlban él.
- **Assetek:** az `AssetLoader` Three.js-objektumokat ad vissza, ezért interfészestül a `view3d/assets` alatt él (megvalósítás: `GltfAssetLoader`, `PlaceholderFactory`). A lexikon és a szöveges tartalom JSON-jaihoz egy `ContentRepository` port tartozik (`application/ports`), megvalósítása az `infrastructure/content` alatt van. Hiányzó modellnél a betöltő helyettesítő formát ad, így a kód soha nem vár a grafikára. Részletek: [ASSETS.md](ASSETS.md).

## Teljesítménykeret

Célértékek közepes minőségen, integrált grafikás laptopon, kb. 1080p felbontáson. Az M0 mérései erősítik meg vagy írják felül őket.

| Tétel | Keret |
| --- | --- |
| Képkocka (16,6 ms) | szimuláció ≤ 1,5 ms átlagosan, pillanatkép + feltöltés ≤ 0,7 ms, Three.js CPU ≤ 2,5 ms, GPU ≤ 8 ms, UI ≤ 0,5 ms, tartalék kb. 3 ms |
| Rajzolási hívás | ≤ 50–60 (talaj kb. 20, hangyák 1–2, fiókák és tárgyak 3–5, üveg és keret 4, asztal és háttér kb. 8) |
| Háromszög | ≤ 200 ezer (300 hangya × kb. 350, közeli részletes szint a legközelebbi kb. 30-nak, talaj ≤ 70 ezer) |
| NPC-tick | átlag ≤ 2 ms, p99 ≤ 4 ms 300 hangyánál; gazdaság ≤ 0,3 ms |
| Távollét | 72 óra kiszámítása ≤ 150 ms |
| Hálózás | ≤ 1,5 ms / chunk a workerben; képkockánként legfeljebb 2 chunk feltöltése |
| Felbontás | DPR-plafon fokozatonként 1,0 / 1,25 / 1,5; dinamikus felbontás 0,7–1,0 a képkockaidő mozgóátlaga alapján |
| Memória | heap < 120 MB; a tick és a képkocka útvonalán nincs allokáció (előre lefoglalt pufferek, objektumkészletek) |
| Csomag | induló JS ≤ 450 KB gzip; a Three.js és a 3D nézet külön darabban töltődik |

Ami a legtöbbet számít:

- a hangyatömeg egyetlen rajzolási hívás, CPU-oldali csontozás nélkül (lásd [ASSETS.md](ASSETS.md));
- a HUD legfeljebb 4 Hz-en frissül, a React nem renderel képkockánként;
- az árnyéktérkép csak változáskor vagy alacsonyabb frekvenciával frissül;
- a `Ant` objektumok osztályok maradnak (300 egyednél ez olcsó és olvasható), csak a pillanatkép typed array.

## Tesztelés

| Szint | Eszköz | Mit fed le |
| --- | --- | --- |
| Egységteszt | Vitest (Node) | Szabályok, köztük a lépésméret-függetlenség (300 × 1 s ≈ 1 × 300 s, 2%-on belül); navigáció a nyers erő módszerrel összevetve; a háló zártsága; migrációk; az építész invariánsai |
| Forgatókönyvteszt | Vitest, fej nélküli `Simulation`, kézi órával | Az alapítás 15–20 perc; gyerekmódban nincs elhullás; túletetés → penész; élő és távolléti mód egyezése; determinizmus (azonos seed és parancsok → azonos `stateHash`); a futás közbeni mentés–betöltés ugyanoda vezet, mint a megszakítatlan futás |
| Architektúra-teszt | Vitest | Importmátrix, tiltott tokenek a `domain`-ben |
| Asset-teszt | Vitest, `@gltf-transform/core` | Nevek, hierarchia, háromszögkeret, hurkolódó klipek, legalább három láb a földön |
| Füstteszt | Playwright | Indulás nem üres vászonnal, etetés, az óra +6 órával előreállítva → összefoglaló, újratöltés utáni állapot, offline PWA. A fej nélküli böngésző a WebGL2-visszaesést is lefedi |

A debug panel (`/?debug`) az M0-04-től elérhető, mert többnapos ciklusokat másként nem lehet átvenni. Tudja:
- a szünetet és az egylépéses léptetést;
- a ciklus sebességét (×1–×8, a mozgással együtt);
- a biológiai gyorsítást (`DebugSetBioScale`, ×100–×10 000) és a fázisváltást;
- az órák, a képkockaidő, a szimulációs költség, a seed, az állapot-hash, az eldobott rések és az utolsó elutasított parancs kijelzését.

A napszakállítás az M1-10-ben jön. Reprodukálható munkamenethez: `/?debug&seed=42&phase=established`; a `seed` és a `phase` csak debug módban érvényes.

## Kódszabályok

- Egy fájl, egy fő osztály vagy komponens; nevesített exportok, alapértelmezett export nélkül.
- Szigorú TypeScript; csak törölhető szintaxis (`enum`, `namespace` és paraméter-property helyett uniótípusok és `as const` objektumok).
- A modell állapotát csak a saját metódusai változtathatják; kifelé csak olvasható nézet (`readonly`, `Readonly<>`) megy.
- Függőségek a konstruktorban (dependency injection); a példányok egyetlen helyen, a `GameContainer`-ben jönnek létre.
- Mágikus számok helyett konfiguráció: fajadatok, időtartamok, egyensúly a `content` alatt.
- A tick és a képkocka útvonalán nincs allokáció, closure-létrehozás vagy `Array.prototype.map/filter`.
- A felületi szöveg csak az `i18n`-ben él; a modell kódokat ad.
- Minden modellosztályhoz egységteszt; minden szabályhoz lépésméret-függetlenségi teszt.
- Formázás és lint: Biome; a CI-ban hibára fut.
- Minden nagyobb döntés ADR a `docs/adr` mappában.

## Bővítési pontok

| Bővítés | Hova csatlakozik |
| --- | --- |
| Hangya-mód | `PlayerBrain` (`AntBrain`), 20 ms-os `PlayerMotion` rendszer, `Player*` parancsok, követő kamera a `view3d`-ben, `InputMapper` műveletek |
| Játékos-ásás, beomlás | `PlayerDig` → `WorldOps.dig`; a `StabilityRule` élesítése a `VoxelChangeLog`-ra; `GranularSettler` az omladékhoz |
| Új faj | Új `SpeciesProfile` + adatfájl + palettasor; a csontváz közös |
| Formikárium-modulok | Új `HabitatBlueprint` + `Portal`; gipszkamrák nem ásható anyaggal |
| Ezres kolónia | `Population.cohorts` statisztikai háttérnépesség; ugyanaz a `ThroughputLabor` |
| Felhős mentés | Új `SaveRepository` megvalósítás |
| Játékvezérlő | Új `GamepadSource` az `InputMapper`-ben |
| Szimuláció workerben | `WorkerSimulationPort` ugyanazzal az interfésszel |
| Utóeffektek | Új `PostPipeline` megvalósítás |
| Angol nyelv | `ui/i18n/en.ts` |
