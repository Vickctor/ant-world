# ADR-0007: Renderer és a 3D réteg gazdája

- **Állapot:** Javasolt – az M0-05 mérés után dől el
- **Dátum:** 2026-12-12

## Kontextus

Két összefüggő kérdés nyitott:

1. **Renderer:** a three.js `WebGPURenderer` automatikusan visszaesik WebGL2-re, és egyetlen árnyalónyelvet (TSL) használ mindkét backendre; viszont a dokumentációja még kísérletinek jelöli. A klasszikus `WebGLRenderer` kiforrott, de a TSL-t csak korlátozottan támogatja, és a GLSL-anyagok később nem vihetők át WebGPU-ra.
2. **A 3D réteg gazdája:** tiszta Three.js osztályok saját renderciklussal, vagy React Three Fiber. Az R3F most nagy verzióváltás előtt áll (v10 béta, drei alfa), a gltfjsx nem frissül. A teljesítménykritikus nézetosztályok (tömeg, talaj, kellékek) mindkét esetben imperatív Three.js-objektumok; a kérdés a jelenetgráf és a renderciklus kezelése.

A célgép egy 4–5 éves integrált grafikás laptop. Ilyen gép most nem áll rendelkezésre, ezért az első mérés a fejlesztőgépen fut, CPU-lassítással és szigorúbb küszöbökkel.

## Javasolt döntés (a mérésig)

- `WebGPURenderer` + TSL, automatikus WebGL2-visszaeséssel, a three.js pontos verzióra rögzítve.
- Tiszta Three.js nézetosztályok (`SceneRoot`, `RenderLoop`), React csak a DOM-felülethez.
- A rendererfüggő kód a `src/view3d/gfx` mappában; a `three/tsl` és a `three/webgpu` máshonnan nem importálható.

## A mérés (M0-05)

- Útvonal: `/?spike=crowd&n=300|1000&backend=webgpu|webgl2&host=plain|r3f`.
- Jelenet: helyettesítő hangyák csonttáblás TSL-anyaggal, 40 talajchunk, üveg, egy árnyékos fény.
- Mért értékek: CPU képkockaidő p50/p95/p99, GPU-idő, rajzolási hívások, betöltés utáni akadások, a két backend képének eltérése, csomagméret, valamint a gazdák esetén a kód mérete és olvashatósága.
- Ideiglenes küszöb (fejlesztőgép, Chrome 4× CPU-lassítás, 1080p, 300 hangya): CPU p95 ≤ 6 ms, GPU ≤ 2 ms, mindkét backenden.

## Visszalépési út

1. Ha a WebGL2-visszaesés lassú, de 30 fps fölött van: marad a terv, és gyengébb gépen automatikusan alacsony fokozat indul.
2. Ha a WebGPU-ág hibás: klasszikus `WebGLRenderer` ugyanazokkal a TSL-anyagokkal; csak a `RendererFactory` és a `PostPipeline` változik.
3. Végső esetben az anyagok GLSL-re írása.

## Döntés

*A mérés után ide kerül a végleges döntés, a mért számokkal.*
