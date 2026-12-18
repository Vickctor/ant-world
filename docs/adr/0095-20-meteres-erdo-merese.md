# ADR-0095: A 20 × 20 m-es erdő mérése: 50 cm-es régiók, 10 cm-es durva rács, tömör mentés

- **Állapot:** Elfogadva
- **Dátum:** 2026-12-18

## Kontextus

Az [ADR-0090](0090-harmat-fejlesztesi-fa-es-20-meteres-erdo.md) 20 × 20 m-es erdőt kér, három részletességi szinttel. Az 5 mm-es rács csak a betöltött régiókban él, másutt durva rács áll. A régiók méretét, a durva rács lépését és a mentés formáját az M7-02b mérése dönti el. Ha a keret nem tartható, a méret csökken, nem a részletesség.

A tulajdonos döntései (2026-12-18):

- a mérőjelenetben új, seedből rakott erdő legyen, a mostani helyettesítő modellekkel;
- három régióméretet mérjünk: 25 cm, 50 cm és 1 m;
- a durva rácsot 5 és 10 cm-es lépéssel mérjük;
- a keret a régi: CPU 6 ms, GPU 6 ms;
- felfedezve egy kb. 3 m-es kör a fészek körül, plusz néhány ösvény;
- a mentésbe csak az kerüljön, ami eltér a seedtől;
- a kamera az egész erdőt lássa egyszerre;
- a felfedezetlen rész talaj, nagy fák sziluettje és sötét fátyol.

## A mérőjelenet

A `/?spike=garden&size=2000&region=25|50|100` cím ezt mutatja:

- **Középen a 2 × 2 m-es erdő**, változatlan részlettel: ez a „most látott” szint, mert ott járnak a hangyák.
- **Körülötte 20 × 20 m-es erdő** (`layoutBigForest`), a 2 m-es erdő sűrűségével, plusz 0,12 nagy fa négyzetméterenként.
- **A régiók szintjét a `DetailMap` adja.** Most látott a közép, régen látott a 3 m-es kör és öt kanyargó ösvény foltjai, felfedezetlen a többi.
- **Felfedezetlen rész:** talaj, a nagy fák és a rönkök, sötét fátyol alatt.
- **Régen látott rész:** fák, csemeték, rönkök, bokrok és kövek, vékony fátyol alatt, fű és apró kellékek nélkül.
- **A talaj** 10 cm-es rácsú lap, a fátyol a csúcsok színében.

Mérés: `pnpm test:perf tests/perf/bigForest.perf.ts`, M5 Pro, headless Chrome, valódi GPU.

## Mért számok

Az áttekintő kép rajzolásának GPU-költsége telítéssel mérve (64 rajzolás egy képkockában):

| Jelenet | WebGPU | WebGL 2 | Háromszög |
| --- | --- | --- | --- |
| 2 × 2 m-es erdő, áttekintő (összevetésül) | 0,80 ms | 1,23 ms | 530 000 |
| 20 × 20 m, 25 cm-es régiók | 0,60 ms | 1,05 ms | 819 000 |
| 20 × 20 m, 50 cm-es régiók | 0,64 ms | 1,10 ms | 844 000 |
| 20 × 20 m, 1 m-es régiók | 0,73 ms | 1,17 ms | 874 000 |

Képkockaidő négyszer lassított CPU-val, forgó kamerával: CPU p95 1,1–1,3 ms, minden változatban.

Durva rács a 20 × 20 m-en:

| Lépés | Cella | Építés | Teljes távolságmező | Mező egy 2 m-re lévő célig | Méret |
| --- | --- | --- | --- | --- | --- |
| 5 cm | 160 000 | 5,8 ms | 5,2 ms | 0,20 ms | 2,0 MB |
| 10 cm | 40 000 | 0,9 ms | 1,3 ms | < 0,05 ms | 0,5 MB |

Régiók. A felfedezett terület 49–71 m², a régió méretétől függően:

| Régió | Betöltött / most / összes | Egy régió betöltése + mezeje | 5 mm-es rács mind / csak a most látott | Mentés JSON-ban | Mentés tömörítve |
| --- | --- | --- | --- | --- | --- |
| 25 cm | 788 / 64 / 6400 | 0,18 + 0,10 ms | 24 / 2,0 MB | 4,5 MB | 481 KB |
| 50 cm | 227 / 16 / 1600 | 0,57 + 0,37 ms | 28 / 2,0 MB | 5,1 MB | 554 KB |
| 1 m | 71 / 4 / 400 | 4,8 + 1,5 ms | 35 / 2,0 MB | 6,5 MB | 693 KB |

A távoli háló egyszeri építése 57–85 ms.

## Döntés

- **A 20 × 20 m-es méret marad.** A GPU-költség a 2 m-es erdőével egyezik, mert a távoli részeken kevés a részlet. A CPU bőven a keretben van. A gyengébb gépre számolt (kb. ötszörös) GPU-költség WebGL 2-n a 6 ms-os keret határán van, mint eddig is.
- **50 cm-es régiók.** Egy régió betöltése a mezejével együtt kb. 1 ms, ez belefér egy képkockába. A 25 cm-es régió kicsi, és négyszer annyi van belőle; az 1 m-es betöltése 6 ms, ami akadást okozna.
- **10 cm-es durva rács** a betöltetlen részeken. Rajta a teljes távolságmező 1,3 ms, a lusta mező egy közeli célig alig mérhető. Az 5 cm-es rács mezeje négyszer drágább.
- **5 mm-es rács csak a most látott régiókban**, ahol a hangyák járnak: ez kb. 2 MB. A régen látott régiók a durva rácson maradnak, mert az összes felfedezett régió finom rácsa 28 MB lenne.
- **A mentés csak az eltérést tartja a seedtől, tömörítve.** A felfedezett régiók látás- és nedvességrácsa cellánként egy-két bájt, base64-ben. JSON-számlistaként 5 MB lenne, tömörítve kb. 550 KB.

## Következmények

- Az M7-02c a játékba viszi:
  - a régiókat;
  - a durva rácsot;
  - a régiók betöltését és elengedését a hangyák körül;
  - a három szintet;
  - a tömör mentést (migrációval és golden save-vel).
- A mérőjelenet kódja (`src/app/spike/bigForest`) a régi mérésekhez hasonlóan megmarad, összevetésre.
- A 20 m-es áttekintőhöz a kamera hátsó vágósíkja kitolódik (a mérésben a talaj felének nyolcszorosa). A játék kamerája az M7-02d-ben kapja meg.
- Nyitott kérdés az M7-02c-re: a felfedezetlen erdő most csak fákból és rönkökből áll. Ha üresnek hat, olcsó csemete-sziluettek jöhetnek.
