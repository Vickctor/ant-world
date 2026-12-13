# ADR-0007: Renderer és a 3D réteg gazdája

- **Állapot:** Elfogadva (az M0-05 mérése alapján; a kerti jelenetre megerősítette és a mérést kiegészítette: [ADR-0014](0014-kerti-jelenet-es-fu.md))
- **Dátum:** 2026-12-12

## Kontextus

Két összefüggő kérdés volt nyitva:

1. **Renderer:** a three.js `WebGPURenderer` automatikusan visszaesik WebGL2-re, és egyetlen árnyalónyelvet (TSL) használ mindkét backendre, de a dokumentációja még kísérletinek jelöli. A klasszikus `WebGLRenderer` kiforrott, viszont a TSL-t csak korlátozottan támogatja, és a GLSL-anyagok később nem vihetők át WebGPU-ra.
2. **A 3D réteg gazdája:** tiszta Three.js osztályok saját renderciklussal, vagy React Three Fiber (R3F). A teljesítménykritikus nézetosztályok (tömeg, talaj, kellékek) mindkét esetben imperatív Three.js-objektumok; a kérdés csak a jelenetgráf és a renderciklus kezelése.

A célgép egy 4–5 éves, integrált grafikás laptop. Ilyen gép most nincs, ezért a mérés a fejlesztőgépen futott, CPU-lassítással és szigorúbb küszöbökkel. A valódi gyenge gépes kapu az M5-05.

### A mérés

- **Jelenet** (`/?spike=crowd`):
  - helyettesítő hangyák egyetlen rajzolási hívásban, csonttáblás TSL-anyaggal (kb. 360 háromszög hangyánként, `walk` és `idle` klip áttűnéssel);
  - 40 talajchunk szemcsetextúrával és takarással (alapból 1750, terheléses próbában 5000 háromszög chunkonként);
  - üveglap, fakeret, asztal;
  - egy árnyékos fény (1024² árnyéktérkép, minden második képkockán frissül).
- **Gép és böngésző:**
  - MacBook Pro, Apple M5 Pro (16 GPU-mag), macOS 27.2;
  - Google Chrome 158, fej nélküli módban, a valódi GPU-n;
  - 1920 × 1080, pixelarány 1;
  - three.js 0.187.0.
- **Módszer** (`pnpm test:perf`, a kimenet a `perf-results/` mappába kerül):
  - változatonként 3 s bemelegítés, utána 8 s mérés;
  - a CPU-t a Chrome DevTools-protokollal 4× lassítjuk.

### Eredmények

**Képkockaidő, 4× CPU-lassítással.** A CPU-idő a képkocka teljes JavaScript-munkája: szimulált hangyák, feltöltés, rajzolási parancsok. A GPU-oszlop a three.js időbélyegeit mutatja; ezek nem megbízhatók, lásd lent.

| Hangya | Backend | Gazda | Talaj/chunk | CPU p50 / p95 / p99 (ms) | GPU-időbélyeg p50 / p95 (ms) | Akadás |
| ---: | --- | --- | ---: | --- | --- | ---: |
| 300 | WebGPU | sima | 1750 | 1,10 / 1,60 / 1,90 | 4,92 / 6,20 | 0 |
| 300 | WebGL2 | sima | 1750 | 1,10 / 1,50 / 1,80 | 4,24 / 10,21 | 0 |
| 300 | WebGPU | R3F | 1750 | 1,20 / 1,70 / 2,00 | 4,67 / 6,49 | 0 |
| 300 | WebGL2 | R3F | 1750 | 1,40 / 1,90 / 2,30 | 4,28 / 10,41 | 0 |
| 1000 | WebGPU | sima | 1750 | 1,30 / 1,90 / 2,10 | 4,96 / 8,19 | 0 |
| 1000 | WebGL2 | sima | 1750 | 1,30 / 1,80 / 2,00 | 6,21 / 12,58 | 0 |
| 300 | WebGPU | sima | 5000 | 1,10 / 1,60 / 2,00 | 6,64 / 8,77 | 0 |
| 300 | WebGL2 | sima | 5000 | 1,10 / 1,60 / 1,90 | 9,62 / 13,90 | 0 |

Minden változat egyenletes 60 képkocka/s-mal futott (a fej nélküli Chrome-ban ez a felső korlát).

**GPU-költség telítéssel.** A jelenetet képkockánként 64-szer rajzoljuk (`&repeat=64`), amíg a képkockaszám le nem esik. A képkockaidő osztva 64-gyel adja egy jelenetrajzolás GPU-költségét. Lassítás nélkül mértük, és a CPU mindvégig 8 ms alatt maradt, tehát a GPU volt a szűk keresztmetszet.

| Hangya | Backend | Képkocka/s 64 rajzolással | GPU / jelenetrajzolás |
| ---: | --- | ---: | ---: |
| 300 | WebGPU | 32,3 | **0,48 ms** |
| 300 | WebGL2 | 17,8 | **0,88 ms** |
| 1000 | WebGPU | 23,9 | 0,65 ms |
| 1000 | WebGL2 | 14,2 | 1,10 ms |

**Miért nem az időbélyeg?** Nyolcszoros rajzolásnál az időbélyegek 54–65 ms-ot mutattak, a képkockaszám mégis 60 maradt. Ha a GPU tényleg ennyit dolgozna, legfeljebb kb. 17 képkocka/s jöhetne ki. Az időbélyegek tehát a ténylegesnél többszörösen nagyobb értéket adnak. Valószínűleg a gyengén terhelt GPU alacsony órajele és a menetek közötti üresjárat is beleszámít. A panel GPU-sora ezért csak tájékoztató; a mérvadó érték a telítéses mérés.

**Egyéb mért értékek:**

- **Rajzolási hívás:** 49, illetve 54 azokon a képkockákon, ahol az árnyéktérkép is frissül. A keret 50–60.
- **Háromszög a fő menetben:** 180 ezer 300 hangyánál. A keret 200 ezer. A számláló árnyékos képkockán 288 ezret mutat, mert az árnyékmenetet is beleszámolja.
- **Akadás:** a betöltés után egyetlen 50 ms-nál hosszabb képkockaköz sem volt, egyik változatban sem.
- **A két backend képe:** egy rögzített állóképen (`&freeze`) a pixelek 0,45%-a tér el 24/255-nél jobban. A küszöb 1%.
- **Csomagméret** (éles build, tömörítetlen / gzip):

  | Darab | Méret |
  | --- | --- |
  | Játék belépési pontja | 244 KB / 78 KB |
  | three.js és a nézetosztályok | 1021 KB / 280 KB |
  | Az R3F-gazda pluszban | 541 KB / 144 KB |

  A three.js külön darabban töltődik.
- **A gazdák kódja:** `PlainHost.tsx` 50 sor, `R3fHost.tsx` 49 sor. Minden más (jelenet, nézetek, mérés) közös.

**Az elfogadási feltételek** (fejlesztőgép, 4× CPU-lassítás, 1080p, 300 hangya, mindkét backend):

| Feltétel | Mért | Eredmény |
| --- | --- | --- |
| CPU p95 ≤ 6 ms | ≤ 1,9 ms | teljesül |
| GPU ≤ 2 ms | 0,48 ms (WebGPU) és 0,88 ms (WebGL2) jelenetrajzolásonként | teljesül |
| Nincs 50 ms feletti akadás | 0 | teljesül |
| A két kép eltérése ≤ 1% | 0,45% | teljesül |

## Döntés

**Renderer: `WebGPURenderer` + TSL**, automatikus WebGL2-visszaeséssel. A three.js pontos verzióra van rögzítve, ma 0.187.0.

- Mindkét backend bőven a keretben van.
- Ezen a gépen a WebGPU GPU-oldalon kb. 1,8× gyorsabb.
- A két backend képe gyakorlatilag azonos.
- Az anyagok egyetlen TSL-forrásból készülnek, így a visszaesés nem igényel külön árnyalókódot.

**A 3D réteg gazdája: tiszta Three.js osztályok.** A `SceneRoot` és a nézetosztályok, a renderciklust a meglévő `FrameScheduler` hajtja; React csak a DOM-felülethez kell.

- Az R3F semmit nem gyorsít: a CPU-idők a mérési szóráson belül egyeznek.
- Kódot sem takarít meg: a gazda mindkét esetben kb. 50 sor, mert a jelenet a nézetosztályokban él.
- Közben ezeket hozná:
  - +144 KB gzip;
  - egy második React-reconciler;
  - szűk React-verziókorlát (`react` < 19.4);
  - közelgő nagy verzióváltás (v10).
- A deklaratív jelenetgráf és a drei segédei nekünk nem kellenek: a jelenetet a `SimulationPort` pillanatképei hajtják, rögzített ciklusban.

**Átmenet:** az R3F-gazda csak azért marad ebben a lépésben, hogy a döntést ki lehessen próbálni. Az M0-06 első feladata, hogy eltávolítsa az `R3fHost`-ot és a `@react-three/fiber` függőséget.

## Következmények

- **Árnyalókód:** a rendererfüggő kód továbbra is a `src/view3d/gfx` alatt van. A `three/tsl` és a `three/webgpu` máshonnan nem importálható.
- **Visszalépési út**, ha egy későbbi three.js-verzió WebGPU-ága hibás:
  1. klasszikus `WebGLRenderer` ugyanazokkal a TSL-anyagokkal; csak a `RendererFactory` és a `PostPipeline` változik;
  2. végső esetben GLSL-port.
- **three.js-frissítés** csak a `pnpm test:perf` újrafuttatásával és az ADR számainak összevetésével történhet.
- **GPU-mérés:**
  - a `&repeat=N` telítéses mérés a mérvadó;
  - a panel GPU-időbélyege csak tájékoztató;
  - a Playwright saját Chromiumja csak szoftveres WebGPU-t ad (SwiftShader), ezért a teljesítménymérés a telepített Chrome-ot használja, és nem fut a CI-ban;
  - a CI csak azt ellenőrzi, hogy a mérőjelenet mindkét gazdával elindul (`tests/e2e/spike.spec.ts`).
- **Becslés a célgépre:** egy 4–5 éves integrált GPU durván 5–10× lassabb az M5 Pro-nál. Ez nem mért adat.
  - A 300 hangyás jelenet így kb. 2,5–5 ms (WebGPU) vagy 4,5–9 ms (WebGL2) lenne.
  - WebGL2-n tehát a 8 ms-os GPU-keret széle közelébe érhet. Erre szolgál a közepes és az alacsony fokozat, valamint a `PerfGovernor` felbontáscsökkentése (M5-05).
- **Ha a színtér megváltozik** (például szabadtéri talaj növényzettel a farm helyett), a mérőjelenetet az új jelenet profiljára kell igazítani, és újra kell mérni. Ilyen jelenetben új költség lehet az áttetsző lombozat, a nagyobb terep és a távolabbi kamera. A renderer és a gazda kérdését ez várhatóan nem nyitja újra, mert a fő tételek (hangyatömeg, talajháló, kellékek, egy árnyékos fény) ugyanazok.
- **Ami nincs benne a mérésben:**
  - A telítéses mérésben az árnyéktérkép képkockánként legfeljebb egyszer frissül, ezért az árnyékmenet költsége nincs benne teljes súllyal.
  - A valódi talajháló, a valódi hangyamodell és a teljes képkocka ellenőrzése az M0-06, az M0-09, az M1-09 és az M5-05 lépésben következik.

## Elvetett lehetőségek

- **Klasszikus `WebGLRenderer` + GLSL:** kiforrott, de nincs WebGPU-útja, és a TSL-anyagokat csak részben futtatja. A mérés alapján nincs ok lemondani a WebGPU előnyéről.
- **Csak WebGPU, visszaesés nélkül:** Safari, Firefox és régebbi gépek egy része kimaradna, a visszaesés pedig semmibe nem kerül.
- **React Three Fiber gazda:** azonos teljesítmény és kódméret mellett nagyobb csomag, szűkebb verziókorlát és több mozgó alkatrész; lásd a döntésnél.
