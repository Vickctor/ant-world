# Hangyavilág – a realisztikus látvány terve

2026-12-22 · elfogadva ([ADR-0112](adr/0112-realisztikus-latvany-a-pwa-ban-mintajelenettel.md)) · a lépések jele: **MR**

A cél: az egész játék úgy nézzen ki, mint a (az MR-07-ben törölt) `/?sample=realistic` mintajelenet, akadás nélkül, three.js-szel, egyszerre élesítve. Közben kitakarítjuk azt, ami feleslegessé válik.

Játékszabály nem változik. A `domain`, az `application` és a mentés érintetlen marad; ha egy lépéshez mégis hozzá kellene nyúlni, az külön döntés.

## Új munkamenet indítása

1. Olvasd el a `CLAUDE.md`-t, ezt a fájlt és az ADR-0112-t.
2. Válts a **gyűjtőágra**: `claude/trusting-hawking-mmdh3l`. A minta, ez a terv és minden MR lépés itt gyűlik, a `main`-ben nincs benne.
3. Az első nem kipipált lépést csináld meg saját ágon, amely a gyűjtőágból indul. A PR célja is a gyűjtőág, nem a `main`. Várd meg az átvételt.

## Élesítés: egyszerre, a végén

A tulajdonos döntése (2026-12-22): a játékosok nem láthatnak vegyes, félig régi, félig új kinézetet.

- A nyilvános játék a `main`-ből készül ([ADR-0058](adr/0058-kozzetetel-github-pagesen.md)). Az MR-07 átvételéig a `main` a mostani látvánnyal fut tovább.
- A gyűjtőág egyetlen PR-rel kerül a `main`-be, amikor mind a hat lépés kész, a végső mérés jó, és a tulajdonos a teljes játékot átvette. **Előbb semmilyen rész nem mehet be.**
- Ha közben sürgős javítás megy a `main`-be, azt minden lépés elején be kell olvasztani a gyűjtőágba. Új játékelem ez idő alatt lehetőleg ne készüljön a `main`-en, mert annak a látványát kétszer kellene megcsinálni.
- A lépések közben a gyűjtőágon a kép vegyes lehet; ezt csak a tulajdonos látja, átvételkor.
- Az élesítés előtt egy régi mentés betöltését is ki kell próbálni az új látvánnyal.
- Az MR-01 ellenőrzi, hogy a CI és a füstteszt a gyűjtőágra nyitott PR-eken is lefut-e.

## Honnan indulunk

| Terület | Most | A mintában |
| --- | --- | --- |
| Talaj a kertben | csúcsszín × szürke szemcse (`GroundMaterial`) | két szkennelt talaj, normáltérképpel (`ScannedGardenMaterial`) |
| Talaj a fészekben | rétegszín-paletta × szemcse, voxelháló (`SoilMaterial`) | szkennelt föld magasságmezőn (`ScannedNestMaterial`) |
| Hangya | 1436 / 380 / 120 háromszög, lapos árnyalás | kb. 49 ezer / 7 ezer, szőr, fényes kitin |
| Növény, avar, kellék, rovar | közös színpaletta, lapos lapok | szkennelt levelek, áteső fény |
| Fény | nap + égbolt, napszak és időjárás szerint | rögzített nap + fényképezett környezet |
| Kép | `NullPostPipeline`, Neutral tónus | repedésárnyék, mélységélesség, ragyogás |

A mintából **nem** vihető át változtatás nélkül:

- **A járás.** A minta `AntPoser`-e képkockánként, hangyánként számol a CPU-n, és egy hangyát 18 külön részből rajzol. A játékban marad a csonttábla és a klipek (ásás, etetés, tetem és a többi); csak a háló és az anyag cserélődik.
- **A fészek.** A játékban a talaj ásható, 2 mm-es voxelekből áll, és csak 12 mm vastag. A részletet az anyagnak kell adnia, nem a hálónak.
- **A fény.** A mintáé állandó; a játékban követnie kell a napszakot, az évszakot és az időjárást.
- **A méret.** A minta 34 cm széles, a játék erdeje 20 m.

## Alapelvek

1. **Minden lépés után játszható a gyűjtőág.** Amit egy lépés kivált, azt ugyanaz a lépés törli is. Nincs „régi/új látvány” kapcsoló.
2. **Az olvashatóság előbbre való, mint a szépség.** A hangyák, a jelölések, az utak és a kamrák éjjel, esőben és távolról is látszanak. A járatok falának fényessége legalább 0,30, a hangyáké legfeljebb 0,08 marad. Ezt az ASSETS.md írja elő, és a `tests/e2e/readability.spec.ts` őrzi.
3. **A mélységélesség csak közelről működik.** Irányítás közben, áttekintő nézetben semmi nem életlen.
4. **Mérés minden lépésben,** valódi GPU-n (`pnpm test:perf`). Ha a felhőben nincs GPU, a PR-be bekerül, hogy a tulajdonosnak kell mérnie.
5. **Csak CC0 licencű szkennelt anyag,** a forrása felsorolva.

## Teljesítménykeret

Az MR-01 mérése alapján véglegesítve (2026-12-22). A „mérőgép” a tulajdonos Apple M5 Pro gépe: a lépések ott mérnek, ezért ott is van korlát. **Átlagos játékos PC-n és integrált grafikás laptopon még senki nem mért;** a célgépek oszlopa cél, nem eredmény.

| Szint | Célgép | Cél | Háromszög (árnyékkal) | GPU-idő a célgépen | GPU-idő a mérőgépen, 1080p |
| --- | --- | --- | --- | --- | --- |
| Alacsony | integrált grafikás laptop | 60 kép/s, 1080p, utóeffekt nélkül | ≤ 1 millió | ≤ 12 ms | ≤ 2,5 ms |
| Közepes | átlagos játékos PC (RTX 3060 osztály) | 60 kép/s, 1080p | ≤ 3 millió | ≤ 10 ms | ≤ 6 ms |
| Magas | kicsit erősebb gép | 60 kép/s, 1440p | ≤ 4 millió | ≤ 12 ms | ≤ 8 ms |

- Rajzolási hívás: ≤ 180 nézetenként (a felderített erdő már most 161, a minta 175).
- Textúra a videómemóriában, a képpufferekkel együtt: ≤ 300 MB közepesen, ≤ 400 MB magason.
- Első letöltés: legfeljebb 15 MB, a látvány ne tartsa fel az indulást.
- **Eltérés a mostani céltól:** a [PLAN.md](PLAN.md) szerint eddig a *közepes* szintnek kellett integrált laptopon 60 kép/s-sal futnia. Ez az *alacsony* szintre kerül, a tulajdonos átlagos vagy kicsit erősebb gépekre szóló kérése alapján.

### Az MR-01 mért számai

`pnpm test:perf gameView`, WebGPU, 1080p, 300 hangya. A GPU-idő felső korlát ([ADR-0113](adr/0113-fenykepezett-feny-es-valodi-kepmeres.md)).

| | GPU-idő | Háromszög | Hívás | Textúra |
| --- | --- | --- | --- | --- |
| Játék, alacsony: előtte → utána | 0,2–0,8 → 0,2–1,1 ms | 0,07–0,66 millió | 20–87 | 28 → 37 MB |
| Játék, közepes: előtte → utána | 0,3–1,1 → 0,9–3,3 ms | 0,07–0,83 millió | 28–98 → 41–110 | 36 → 220 MB |
| Játék, magas: előtte → utána | 0,3–1,2 → 1,3–6,6 ms | 0,07–0,85 millió | 41–110 (utána) | 60 → 318 MB |
| Játék, közepes, sűrű kijelzőn (1,5-szeres felbontás), utána | 1,9–4,9 ms | 0,07–0,83 millió | 41–110 | 286 MB |
| Minta, alacsony | 1,2–2,2 ms | 2,1–2,8 millió | 150 | 93 MB |
| Minta, közepes | 4,7–6,0 ms | 2,7–3,5 millió | 173–175 | 240 MB |
| Minta, magas | 8,5–9,7 ms | 3,2–3,9 millió | – | 337 MB |

- **Az MR-02 után** (szkennelt talaj, morzsák): alacsony 0,2 ms a fészekben; közepes 1,1–3,9 ms, 252 MB; magas 1,2–7,3 ms, 350 MB; legfeljebb 168 hívás.
- **Az MR-03 után** (hangyák, fiókák, készletek): alacsony 0,3–1,0 ms, 63 MB; közepes 1,2–4,2 ms, 252 MB; magas 1,6–7,3 ms, 350 MB; a legközelebbi fészeknézet, szőrös hangyákkal: 0,4 / 2,1 / 4,2 ms.
- **Az MR-04 után** (fű, avar, tárgyak, növényanyag): alacsony 0,3–1,7 ms, 79 MB; közepes 1,2–4,2 ms, 268 MB; magas 1,6–7,4 ms, 366 MB; legfeljebb 1,1 M háromszög és 159 hívás.
- **Az MR-05 után** (erdő, évszakok, háttér): alacsony 0,2–1,7 ms, 76 MB; közepes 1,3–4,6 ms, 265 MB; magas 1,7–7,8 ms, 363 MB; legfeljebb 170 hívás.
- **Az MR-06 után** (rovarok, víz, derült időben mérve): közepes 2,0 ms az egész erdőre, 265 MB; magas 1,7–7,6 ms, 363 MB.
- **Végső mérés (MR-07),** GPU: WebGPU-n alacsony 0,2–2,1 ms, közepes 1,1–4,3 ms, magas 1,6–7,6 ms; WebGL 2-n 0,3–2,9, 1,8–6,3 és 2,2–8,0 ms. Első letöltés kb. 14 MB.
- **Az MR-08 után** az első letöltés kb. 11 MB; a rajzolás ára alig változott (közepes, a tisztáson és közelről kb. 4 ms).
- **A közepes szint a mérőgépen belefér:** a minta teljes részletessége is 6 ms alatt marad.
- **A magas szint a mintáéval nem férne be** 1440p-ben (1,8-szor annyi képpont): az új anyagoknak ott a mintánál olcsóbbnak kell lenniük.
- A közepes és a magas szinten a közeli kertnézet a legdrágább; ott a mélységélesség is fut.

## A lépések

Hét lépés: a tulajdonos hatot kért (az első terv tizenkettő volt), az MR-06 zárása pedig külön lépés lett, MR-07. Egy lépésen belül a félkövér részek külön commitok, ebben a sorrendben; ha egy lépés nem fér el egy munkamenetben, a részek határán lehet megállni.

Sorrend: először a mérés és a fény, mert minden anyag ezek alapján áll be. Utána az, ami a legtöbb képernyőt tölti ki: talaj, fészek, hangya, növényzet.

- [x] **MR-01 Mérés, takarítás, fény** · `mr-01-light`
  - **Mérés és takarítás**
    - A mostani játék és a minta mérése a tulajdonos gépén: képkockaidő, GPU, háromszög, hívás, nézetenként és szintenként. A fenti keret véglegesítése. A minta jelenti az első valódi adatot arról, belefér-e a közepes szint.
    - `tests/perf/gameView.perf.ts` legyen a fő mérés; ez a valódi játékot méri.
    - Takarítás: lásd a „Takarítás” rész első oszlopát.
    - Kipróbálni, hogy a Blender 5.3 telepíthető-e a felhős környezetbe (`pnpm assets:doctor`). A letöltőoldal elérhető, a telepítést nem próbáltuk. Ha nem megy, az MR-04, MR-05 és MR-06 modelljei csak a tulajdonos gépén generálhatók.
    - Kész: a mért számok a PR-ben; e rész végén a játék képe még változatlan.
    - Eredmény: a CI és a füstteszt a gyűjtőágra nyitott PR-eken is lefut (a `pull_request` eseménynek nincs ágszűrője). A felhős Blender-telepítést nem próbáltuk, mert ez a lépés helyi munkamenetben készült; az első felhős modelles lépés elején kell.
  - **Fény és kép**
    - A `CinematicPipeline` a játékba, a `RENDER_QUALITY` szintjeihez kötve. Mélységélesség csak közeli kameránál.
    - Környezeti fény: a fényképezett égbolt a napszakhoz, évszakhoz és időjáráshoz igazítva (erősség, árnyalat); éjjelre külön, sötét változat. A `SceneLight` és a `daylight.ts` marad a gazdája.
    - Egy tónusleképezés mindenhol. A minta ACES-t használ, a játék Neutralt: képen összevetni, egyet választani.
    - Az árnyéktérkép a kamera által látott részre feszül, hogy közelről is éles legyen.
    - A `GameScene.ts` és a `GameView.ts` 390 soros, közel a 400-as korláthoz: a fény és a kép bekötése külön osztályba kerül.
    - Kész: hajnal, dél, éjfél, eső és hó képe a kertben és a fészekben, és egy új olvashatósági ellenőrzés, amely a kirajzolt képen méri a falak és a hangyák fényességét.
    - Eredmény: Neutral tónus, fényképezett környezeti fény, `tests/e2e/readability.spec.ts` ([ADR-0113](adr/0113-fenykepezett-feny-es-valodi-kepmeres.md)); képek: `pnpm test:perf looks`.
- [x] **MR-02 Talaj a kertben és a fészekben** · `mr-02-soil`
  - **Kert**
    - Textúrák a rendes asset-útra: `public/sample` helyett `assets-src/scans` + `assets:build` (hash-elt fájlnév, manifest, forráslista). KTX2 csak akkor, ha a mért videómemória indokolja.
    - `GroundMaterial`: a szkennelt anyag a csúcsszín helyére; megmarad a nedvesség, a hadiköd fátyla, a dér és a hó. A távoli terepen egyetlen vetítés, három helyett.
    - Morzsák és kavicsok a kupacon (`MoundPelletsView`) és a tisztáson, csak a kamera közelében.
  - **Fészek**
    - `SoilMaterial`: a négy talajréteg ugyanabból a szkennelt földből, színben és szemcsében eltérve; a járatok fala simább és világosabb. Megmarad a nedvesség és a hósáv.
    - Gyökerek és kövek a metszetben, ásáskor eltűnnek onnan, ahol a talaj elfogyott.
    - Kész: ásás közben nincs villanás, a chunkok határa nem látszik, a kamrák és jelölések jól olvashatók.
  - Eredmény: a szkennelt kép a részletet adja, a színt továbbra is a játék ([ADR-0114](adr/0114-szkennelt-talaj-az-asset-uton.md)). KTX2 nem kellett.
- [x] **MR-03 Hangyák és fiókák** · `mr-03-ants`
  - **Hangya**
    - A minta hangyahálója a játék csontvázára: a részek a csontokhoz rendelve, nyugalmi pózban, a klipek változatlanok. Egy hangyatömeg = szintenként egy rajzolási hívás marad.
    - `CrowdMaterial`: a `ChitinMaterial` fénye és áteső fénye; a kinézetsor, a világosságszórás, a teli begy és a cipelt tárgy megmarad.
    - Négy szint: szőrös közeli (legfeljebb 10 hangya), kb. 7 ezer, kb. 1500 és kb. 350 háromszög. A `CrowdLod.levelOf` függvényt közben fel kell bontani (ADR-0033).
    - A királynő és a tetem ugyanígy; a legközelebbi zoomhatár (`gardenFraming.ts`, most 40 mm) csökkentése, hogy a részlet látsszon.
    - Kész: `/?viewer=ant_worker` minden klippel, csúszás nélkül; 300 hangya a kereten belül.
  - **Fiókák**
    - Pete, lárva, báb a minta alakjaival és áteső fénnyel; készlet-, hulladék- és kincskamra, cipelt darabok. A `BroodView` bontása.
  - Eredmény: a hangya alakja kódból épül a játék csontvázára ([ADR-0115](adr/0115-hangya-alakja-kodbol.md)). Külön hulladékkamra a játékban nincs: a még ki nem hordott hulladék a készletkamrában látszik, ahol a modell is tartja. A kerti szemétdomb új anyaga az MR-04 tárgyaival jön.
- [x] **MR-04 Fű, avar, tárgyak, évszakok** · `mr-04-meadow`
  - **Fű**
    - Hajló, ribás, áteső fényű fűszálak a `GrassMaterial`-ban; a letaposás, a szél, a harmat, a dér és a hó megmarad. Távolabb egyszerűbb csomók.
    - A `SeasonLook` most a színpalettából dönti el, mi növény. Ezt a szkennelt anyagokhoz is alkalmassá kell tenni; erre épül az avar és az MR-05.
  - **Avar és tárgyak**
    - Szkennelt levelek az avarhoz; kő, magvak, almaszelet, tetem, jelölőzászlók új anyaggal, sima árnyalással.
  - Eredmény: minden kellék egy közös, levél- és kéregképes anyagot kap ([ADR-0116](adr/0116-kozos-novenyanyag-levelatlasszal.md)). Az avar levelei az ambientCG CC0 képeiből készültek, a kéreg számított. A fák, bokrok és rönkök modellje is itt újult meg, mert ugyanaz az anyag festi őket.
- [x] **MR-05 Fák, bokrok, távoli erdő** · `mr-05-forest`
  - Kéreg, moha és lomb szkennelt anyaggal, áteső fénnyel; a közeli, középső és távoli szint egymásba olvad. Új háttér a festett sövény helyére.
  - Magába olvasztja az M7-03c lépést (évszakok, szél, áttetszőség).
  - Eredmény: őszi szín, lombhullás, szél, áttetsző takarás, átúsztatott szintek, ködbe vesző háttér és barna erdőtalaj ([ADR-0117](adr/0117-evszakos-erdo-es-kodbe-veszo-hatter.md)). A törzsek és a lomb anyaga az MR-04-ben készült el. A moha és a kéreg számított, nem szkennelt kép.
- [x] **MR-06 Rovarok, időjárás** · `mr-06-insects`
  - **Rovarok, pók, levéltetvek**
    - A receptek részletesebb, simán árnyalt hálót adnak, rovaronként saját kitinnel; a csontváz és a klipek maradnak. Az elejtett példányok ugyanabból készülnek.
  - **Időjárás és víz**
    - Eső, hó, tócsa, harmatcsepp, hólepel az új fényben. A sűrű eső nem fedi el a hangyákat.
  - Eredmény: szőrös, barázdált közeli rovarmodellek saját kitinnel, átlátszó víz, áttetsző eső gyűrűkkel, foltokban olvadó hó ([ADR-0118](adr/0118-rovarhejak-es-viz.md)). A harmat a fűhegyek csillogása maradt.
- [x] **MR-07 Felület és zárás** · `mr-07-finish`
  - A naplóstílusú felület marad; az új 3D-hez a jelölések, a kijelölés és a kis képek (hangyaportré, minimap) igazodnak.
  - A `PerfGovernor` előrehozva az M11-ből: ha a gép lassú, előbb a felbontás, aztán a minőségi szint csökken.
  - Végső mérés mindkét háttérrel, Safari és Firefox próba, a maradék régi látvány törlése, a minta törlése.
  - Teljes átvétel, utána az élesítő PR a `main`-be.
  - Eredmény: `PerfGovernor`, új portrék és konzoltalaj, a minta törölve ([ADR-0119](adr/0119-perfgovernor-es-a-minta-torlese.md)). A Safari motorjában (WebKit) a játék hibátlanul, 60 képkocka/s-mal futott; a Firefoxot a fejlesztőkörnyezet nem engedte elindítani, ezt kézzel kell kipróbálni.
- [x] **MR-08 Sima futás** · `mr-08-smooth`
  - Előkészített anyagok, kis darabokra bontott betöltés, kikapcsolható takarékos rajzolás, a `PerfGovernor` és az árnyéktérkép javítása ([ADR-0120](adr/0120-akadasmentes-inditas-es-takarekos-rajzolas.md)).
  - Eredmény a mérőgépen (közepes szint, 300 hangya, 60 Hz): a képkockák közti leghosszabb szünet 67–233 ms-ról legfeljebb egy-egy kihagyott képre (33 ms) csökkent húzás, közelítés, nézetváltás és eső közben. A játék helyben 0,83–0,94 s alatt kész (előtte 0,91–0,95), 25 Mbit/s-os hálózaton 2,3 s alatt (előtte 2,4).
- [ ] **MR-09 Filmes kinézet** · `mr-09-film-look`
  - A film hangyája, talaja, növényei és fényei a `?look=film` kapcsolóval ([ADR-0173](adr/0173-filmes-kinezet.md)); nélküle a játék kinézete változatlan.
  - Eredmény (közepes szint): a tisztás 4%-kal olcsóbb, a közeli nézetek és az erdő 3–6%-kal, a teljes fészek 18%-kal drágább a megszokottnál.
  - Hátra: a tulajdonos dönt, mikor legyen ez az alapértelmezett; előtte a többi szint, a WebGL 2 és a hangyaszem mérése.

Utána folytatódik a [MILESTONES.md](MILESTONES.md) sorrendje, az M8-01b (katonák) lépéssel (kész).

## Takarítás

A 2026-12-22-i felmérés alapján. Törlés előtt minden tételnél újra ellenőrizni kell, hogy tényleg nem használja semmi.

| MR-01-ben, azonnal | A lépésével együtt | A végén (MR-07) |
| --- | --- | --- |
| ✓ `src/ui/hooks/useLingering.ts`: senki nem importálta | ✓ `grainTexture` törölve, a `soilPalette` a rétegek kinézetét adja: MR-02 | ✓ `src/view3d/sample`, `src/app/sample` és a csak általuk használt anyagok: MR-07 |
| ✓ Csak a saját fájljukban használt exportok, pl. `grassPatch`, `sealSystem`, `normalise`, `MOUND_GROUND`: az `export` elhagyása | ✓ `placeholderAnt` a közös hálóépítőt használja; a `syntheticClips` marad, mert a helyettesítő hangya mozgását adja: MR-03 | `NullPostPipeline`: marad, az alacsony szint használja |
| `src/app/spike` (kb. 2300 sor) és tesztjei: javaslat a törlésére, mert a játék valódi mérése kiváltja. Vele megy a `DiscardGapPolicy`, a `TimedSystem` és a `GpuTimer`, ha a mérés nem veszi át | ✓ `BackdropMaterial`, `backdrop.py`: MR-05 | ✓ `createPaletteMaterial`; a színpaletta marad, a modellek festése |
| `LONG_FILES` üres listája maradhat, a `SIZE_SUPPRESSIONS` csak fogyhat | A kivételes hosszú függvények, amikor az adott fájl sorra kerül: ✓ `SnapshotCrowdWriter`, ✓ `CrowdLod`, ✓ `BroodView`, ✓ `AphidView`, ✓ `GardenDecorView`, ✓ `bakeCopies`, `pickInstance`, `GroundPicker` | ✓ Elavult szakaszok az ASSETS.md-ben |

- **Nem törlendő**, bár a kereső annak látja: `meshing.worker.ts` (URL-ből töltődik) és `InlineMeshingService` (a tesztek hálózója).
- **A mérőjelenet (`src/app/spike`) az MR-01-ben megmaradt,** mert a játék mérése nem mindent vált ki belőle: útkeresés, NPC-tick, hálózó worker, a 20 m-es erdő régiói és mentése, a két háttér képének egyezése. A törléséről a tulajdonos dönt; érinti az ADR-0014 és az ADR-0095 mérési módját.

## Kockázatok

| Kockázat | Mit teszünk |
| --- | --- |
| A közepes szint nem fér a keretbe átlagos gépen | Az MR-01 után derül ki, mielőtt a nagy munka elkezdődik. Sorrendben ezek esnek vissza: felbontás, repedésárnyék, fűsűrűség, árnyék |
| A részletes anyagok távolról vibrálnak | Mipmap, anizotrópia, távolabb egyszerűbb vetítés és gyengébb normáltérkép |
| Éjjel és esőben nem látszik a fekete hangya | Peremfény, a mostani fényminimumok, olvashatósági teszt |
| Félkész átmenet: szkennelt talajon low-poly bokrok | A sorrend a legnagyobb felületekkel kezd; ez csak a gyűjtőágon látszik, a játékosok a kész egészet kapják meg |
| A felhős munkamenetben nincs GPU | A kép ellenőrizhető (szoftveres WebGL 2 és WebGPU), a sebesség nem; azt a tulajdonos méri |

## Gyakorlati tudnivalók a felhős munkamenethez

- Szoftveres WebGPU-hoz ezek a Chromium-kapcsolók kellenek: `--enable-unsafe-webgpu --use-webgpu-adapter=swiftshader --use-angle=vulkan --enable-features=Vulkan --use-vulkan=swiftshader --disable-vulkan-surface --ignore-gpu-blocklist`. Más kombinációval a GPU-folyamat összeomlik, a régi jelenetekkel is.
- Képhez kis ablak és `&freeze=4` kell: egy közepes minőségű képkocka itt másodpercekig készül.
- A forgatókönyvtesztek kb. 10 percig futnak 4 magon, külön, a háttérben érdemes indítani őket. A `catchUpPerf` 150 ms-os keretét ez a gép a változtatások előtti kóddal sem tartotta (366–431 ms).
