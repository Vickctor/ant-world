# ADR-0014: Kerti jelenet – példányosított fű, mért keret

- **Állapot:** Elfogadva (az M0-07 mérése alapján)
- **Dátum:** 2026-12-13

## Kontextus

Az [ADR-0011](0011-szabadteri-szinter.md) az üvegfarm helyett szabadtéri színteret választott: egy kertfoltot a gyep szélén és egy váltható fészekszeletet. Az [ADR-0007](0007-renderer-es-3d-reteg.md) a rendererről és a 3D réteg gazdájáról a farmjelenet mérése alapján döntött, és kimondta, hogy új színtérnél újra kell mérni. A kertben új költségek jelennek meg:

- nagyobb, egyenetlen terep;
- sok fű;
- távolabbi, forgatható kamera;
- két nézet egy jelenetben.

Nyitott kérdések voltak:

1. Kitart-e a `WebGPURenderer` + TSL és a tiszta Three.js gazda a kerti jelenetben is?
2. Hogyan készüljön a fű, és mennyi fér el belőle?
3. Mekkora legyen a fűsűrűség minőségi fokozatonként?

### A mérés

- **Jelenet** (`/?spike=garden`):
  - 50 × 50 cm-es szintetikus magasságmezős terep:
    - 5 mm-es rács, 20 ezer háromszög;
    - hátul gyep, elöl csupasz föld, a bejárat körül kráterszerű kupac;
    - körülötte durva, a ködbe olvadó szegély;
  - fű: példányosított fűcsomók (a megoldás lent);
  - helyettesítő kellékek egyetlen rajzolási hívásban: 7 kő, 10 lehullott levél, egy magas növény a levéltetveknek és egy pitypang;
  - 300 vagy 1000 helyettesítő hangya a felszínen (ugyanaz a csonttáblás tömeg, mint az M0-05-ben); a talaj normálisára állnak, és kikerülik a köveket;
  - egy árnyékos fény (1024² árnyéktérkép, minden második képkockán frissül) és köd;
  - `GardenCameraRig`: keringés a talaj egy pontja körül; görgővel nagyítás, bal gombbal mozgatás, jobb gombbal vagy Shift + húzással forgatás;
  - gombnyomásra fészekszelet: 300 × 200 mm, 40 talajchunk, 300 hangya, `SliceCameraRig` ±30° billentéssel. Mindig csak az aktív nézet frissül és rajzolódik.
- **Gép és böngésző:** ugyanaz, mint az ADR-0007-ben:
  - MacBook Pro, Apple M5 Pro;
  - Google Chrome fej nélkül, a valódi GPU-n;
  - 1920 × 1080, pixelarány 1;
  - three.js 0.187.0.
- **Módszer** (`pnpm test:perf`, kimenet a `perf-results/` mappába):
  - **Időzítés:** változatonként 3 s bemelegítés és 8 s mérés, 4× CPU-lassítással. A kerti kamera közben lassan körbefordul (`&orbit`), így a fű minden képkockán újracsomagolódik; ez a legrosszabb eset.
  - **GPU:** telítéses mérés, `&repeat=64`, lassítás nélkül.
  - **A két backend képe:** egy-egy rögzített állókép (`&freeze`) összevetése mindkét nézetben.

### Eredmények

**Képkockaidő, 4× CPU-lassítással** (közepes fű, áttekintő kamera, keringéssel, ha nincs másképp jelölve):

| Hangya | Backend | Nézet / változat | CPU p50 / p95 / p99 (ms) | Látható fűcsomó | Rajzolási hívás | Akadás |
| ---: | --- | --- | --- | ---: | ---: | ---: |
| 300 | WebGPU | kert | 0,50 / 1,00 / 1,40 | 1576 | 6 | 0 |
| 300 | WebGL2 | kert | 0,30 / 0,90 / 1,20 | 1576 | 6 | 0 |
| 1000 | WebGPU | kert | 1,00 / 1,60 / 1,90 | 1577 | 8 | 0 |
| 1000 | WebGL2 | kert | 0,90 / 1,40 / 1,80 | 1576 | 8 | 0 |
| 300 | WebGPU | kert, sűrű fű | 1,00 / 1,50 / 1,80 | 3873 | 6 | 0 |
| 300 | WebGL2 | kert, sűrű fű | 0,80 / 1,20 / 1,50 | 3872 | 6 | 0 |
| 300 | WebGPU | kert, közeli kamera | 0,30 / 1,00 / 1,20 | 383 | 6 | 0 |
| 300 | WebGPU | fészekszelet | 0,30 / 1,00 / 1,20 | – | 43 | 0 |
| 300 | WebGL2 | fészekszelet | 0,30 / 1,00 / 1,30 | – | 42 | 0 |

- Minden változat egyenletes 60 képkocka/s-mal futott.
- Lassítás nélkül 300 hangyánál a CPU p95 1,0 ms (WebGPU) és 0,8 ms (WebGL2).
- A rajzolási hívások száma 6, illetve 8 azokon a képkockákon, ahol az árnyéktérkép is frissül.

**GPU-költség telítéssel, fűsűrűség-sorozat** (300 hangya, áttekintő kamera, keringés nélkül):

| Fű | Csomó/dm² | Látható csomó | WebGPU / jelenetrajzolás | WebGL2 / jelenetrajzolás |
| --- | ---: | ---: | ---: | ---: |
| nincs | 0 | 0 | 0,38 ms | 0,69 ms |
| ritka | 50 | 628 | 0,46 ms | 0,78 ms |
| **közepes** | **120** | **1506** | **0,52 ms** | **0,88 ms** |
| sűrű | 300 | 3735 | ≤ 0,65 ms | ≤ 1,08 ms |

| Változat | WebGPU | WebGL2 |
| --- | ---: | ---: |
| 1000 hangya, közepes fű | ≤ 0,66 ms | 1,00 ms |
| Fészekszelet, 300 hangya | 0,44 ms | 0,77 ms |

A „≤” jel felső becslést jelent. Telített GPU-nál a Chrome a parancspuffer áramlásszabályozásával a JavaScriptet is visszafogja, ezért ilyenkor a CPU-idő megközelíti a képkockaidőt. A képkockaidő / 64 ilyenkor is felső korlátja egy rajzolás GPU-költségének. A mérés nélküli CPU-idők (fent) mutatják, hogy a valódi JavaScript-munka 2 ms alatt van.

**Egyéb mért értékek:**

- **Háromszög a fő menetben:**
  - kb. 167 ezer: 300 hangya, közepes fű;
  - kb. 215 ezer: sűrű fű.
  - A keret 300 ezer.
  - A közepes fű 32 ezret tesz ki: egy csomó 21 háromszög.
  - Az árnyékos képkockán a számláló az árnyékmenetet is beleszámolja.
- **A két backend képe** (az eltérés a pixelek arányában):

  | Nézet | 24/255-nél jobban eltérő | Az egypixeles élcsúszásokon túl |
  | --- | ---: | ---: |
  | Kert | 1,43% | 0,30% |
  | Fészekszelet | 0,41% | 0,15% |

  A két kép szemre azonos. A nyers eltérés a fűszálak élein szórt, egyes pixelekből áll: a vékony szálak raszterizálása és az élsimítás feloldása backendenként kicsit más. Az élhibatűrő arányban egy pixel csak akkor számít eltérőnek, ha a másik kép 3 × 3-as környezetében sincs hozzá 24/255-ön belüli pixel, mindkét irányból vizsgálva. Ez kiszűri az egypixeles csúszást, de a hiányzó tárgyat vagy a rossz színt nem.
- **Csomagméret** (éles build, tömörítetlen / gzip):

  | Darab | Méret |
  | --- | --- |
  | A játék belépési pontja | 244 KB / 78 KB |
  | A mérőjelenet darabja: three.js, nézetosztályok, kerti jelenet | 861 KB / 237 KB |

  Az R3F-gazda és a `@react-three/fiber` függőség kikerült (ADR-0007, átmenet).

**Az elfogadási feltételek** (fejlesztőgép, 1080p, 300 hangya, közepes fű, mindkét backend):

| Feltétel | Mért | Eredmény |
| --- | --- | --- |
| CPU p95 ≤ 6 ms, 4× lassítással | ≤ 1,0 ms | teljesül |
| GPU ≤ 3 ms | 0,52 ms (WebGPU) és 0,88 ms (WebGL2) jelenetrajzolásonként | teljesül |
| Nincs 50 ms feletti akadás | 0 | teljesül |
| A két kép eltérése ≤ 1% | 0,30% az élcsúszásokon túl; nyersen 1,43% | teljesül, pontosított szabállyal (lásd a Döntésnél) |

## Döntés

**Az ADR-0007 döntése marad.** A `WebGPURenderer` + TSL WebGL2-visszaeséssel és a tiszta Three.js gazda a kerti jelenetben is bőven a keretben van. A WebGPU itt is kb. 1,7× gyorsabb a GPU-n.

**A fű: példányosított fűcsomók egyetlen rajzolási hívásban.**

- **Geometria:**
  - egy csomó 7 kifelé hajló, elvékonyodó szál, szálanként 3 háromszög;
  - a normálisok felfelé dőlnek, így a csomó lágy tömegként kap fényt, nem kártyaként.
- **Példányadat:** 8 float csomónként: hely, elforgatás, magasság, szélesség, szárazság, szélfázis.
- **Szél:** a TSL csúcsárnyalóban, két szinuszból, a szálmagasság négyzetével, így a tő helyben marad.
- **Láthatóság és ritkítás:** a CPU csak a kamera mozdulásakor csomagolja újra a látható csomókat a példánypufferbe, allokáció nélkül.
  - Látógúla-vágás.
  - 600 mm-ig minden csomó látszik. Távolabb a megtartott arány 600 / távolság, legalább 35%. Minden csomónak rögzített sorszáma (rangja) van, így mindig ugyanazok esnek ki.
  - A kieső csomók a küszöb előtt zsugorodnak, nem pattannak el. A megmaradók legfeljebb 1,6-szor szélesebbek lesznek, hogy kitöltsék a hézagot.
- **Anyag:** kétoldalas, árnyékot kap, de nem vet (közepes fokozat).

**Fűsűrűség fokozatonként** (csomó/dm² a gyepen):

| Fokozat | Sűrűség |
| --- | ---: |
| Alacsony | 50 |
| Közepes | 120 |
| Magas | 300 |

A sűrű fű CPU-n és GPU-n is elfér a fejlesztőgépen. A közepes a célgép alapértéke, mert WebGL2-n a fű jelenetrajzolásonként kb. 0,2 ms-ot tesz hozzá.

**A mérés szabályainak pontosítása:**

- **Képösszevetés:** a két backend képének elfogadási szabálya mostantól az élhibatűrő arány (≤ 1%). A nyers arányt a mérés továbbra is kiírja és elmenti. A panelt a képkivágás előtt elrejtjük, mert a saját számait és a backend nevét mutatja.
- **GPU-becslés:** a telítéses mérés minden változatnál ad értéket. Ha a CPU-idő megközelíti a képkockaidőt, az érték felső becslés.

## Következmények

- **three.js-frissítés:** a `pnpm test:perf` újrafuttatása után ennek az ADR-nek a számaihoz kell mérni.
- **Becslés a célgépre:** egy 4–5 éves integrált GPU durván 5–10× lassabb. Ez nem mért adat.
  - Közepes fűvel, 300 hangyával: kb. 2,6–5,2 ms (WebGPU), illetve 4,4–8,8 ms (WebGL2).
  - WebGL2-n tehát a 8 ms-os GPU-keret szélét érheti. Erre szolgál az alacsony fokozat (árnyék nélkül, 50 csomó/dm²) és a `PerfGovernor` (M5-04).
- **A hangyatömeg a legdrágább tétel**, nem a fű. 1000 hangya az árnyékmenettel együtt kb. 780 ezer háromszög. A közeli részletességi szintek és az árnyékot vető helyettes (M1-11) ezért fontosabbak, mint a fű további ritkítása.
- **CPU-költség:** a fű újracsomagolása sűrű fűnél, keringő kamerával is belefér 4× lassítással a CPU p95 1,5 ms-ba. GPU-s vágásra (compute) nincs szükség, és a WebGL2-visszaesésben nem is volna.
- **Kód:**
  - **Kamerák és nézetváltás:** a `GardenCameraRig`, a `SliceCameraRig` és a `ViewSwitcher` első változata a `view3d/scene` alatt van, a közös `CameraRig` interfésszel.
  - **Fű:** a `GrassField`, a `grassTuft` és a `grassLod` a `view3d/garden` alatt.
  - **A végleges `SurfaceTerrain`** (M1-01) erre épül.
  - **A szintetikus terep, a kellékek és a felszíni hangyák** a mérőjelenet részei (`app/spike`).
- **Ami nincs benne a mérésben:**
  - a nézetváltás kameraútja; most azonnali a váltás;
  - a valódi Blender-assetek: terep, fű, növények, kerti háttér (M0-09, M1-01);
  - a valódi hangyamodell (M0-10) és a hangyák részletességi szintjei (M1-11);
  - az időjárás (M1-09), a napszak (M1-12) és az évszakos színezés (M4-01).

  A teljes képkockát az M5-04 ellenőrzi.

## Elvetett lehetőségek

- **Egyedi fűszálak példányosítva:** ugyanilyen sűrű gyephez nagyságrenddel több példány és háromszög kellene. A low-poly stílusban a csomó olvashatóbb.
- **Alfa-tesztelt fűkártyák:** kevesebb háromszög, de több átfedő rajzolás, és az alfa-élek backendenként jobban eltérnek. A stilizált, lapos árnyalású világba sem illik.
- **GPU-s vágás és ritkítás compute árnyalóval:** a WebGL2-visszaesésben nincs compute, a CPU-s csomagolás pedig bőven belefér a keretbe.
- **A fű árnyékot vet közepes fokozaton:** a sok kis árnyék drága és zajos. A magas fokozaton később kipróbálható.
- **A nyers pixeleltérés megtartása 1%-os küszöbbel:** a sok vékony fűszál miatt a raszterizálás apró különbségei szemre azonos képnél is átlépik. Ez a szabály a valódi hibát (hiányzó tárgy, rossz szín) nem fogja jobban, csak a füvet bünteti.
