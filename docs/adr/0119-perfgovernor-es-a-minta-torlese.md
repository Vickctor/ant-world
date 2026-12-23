# ADR-0119: Lassú gépen magától egyszerűsödő kép, és a minta törlése

- **Állapot:** Elfogadva (MR-07; a tulajdonos átvételével)
- **Dátum:** 2026-12-23

## Kontextus

A realisztikus látvány a mérőgépen belefér a keretbe, de gyenge gépen nem tudtuk mérni. A minőségi szintet a játékos választja, és csak újratöltés után érvényes; aki nem találja meg, akadozó játékot látna. A mintajelenet (`/?sample=realistic`, ADR-0112) betöltötte a szerepét.

## Döntés

- **`PerfGovernor`** (`src/application/loop`): 90 képkocka középső idejét nézi. Ha kétszer egymás után 20 ms fölött van, egy fokozatot lép: 85%, majd 70% felbontás, végül az eggyel alacsonyabb szint képhatásai (repedésárnyék, mélységélesség, ragyogás, élsimítás).
  - **A játékos beállításához nem nyúl.** Az árnyék, a fű és a szőrös hangyák a jelenet építésekor dőlnek el, ezért csak a választott szinttel változnak; a beállítások oldala szól, ha a kép átmenetileg egyszerűbb.
  - Ha a teljes egyszerűsítés sem hoz 10%-ot (30 képkockás kijelző, elfoglalt processzor), mindent visszaad, és a lap újratöltéséig nem próbálkozik.
  - Egy jó perc után egy lépés felbontást visszaad; ha nem bírja a gép, kétszer annyit vár a következő próbáig.
  - Méréskor (`&repeat=`) nem fut. Nem a p95-öt nézi, mert azt egy-egy betöltés vagy mentés is elrontja.
- **A minta törölve** az anyagaival, tesztjeivel és a csak általa használt normáltérképekkel együtt. A leveles felvételek forrásként maradtak a `tools/art/surfaces` mappában (a levélatlasz készül belőlük), a játék nem tölti le őket.
- **A konzol képei a mostani modellekből:** a portrékat a `pnpm test:perf portraits` fényképezi kék háttér előtt (`&ground=blue`), a `portrait.py` vágja körbe; a talaj és a szegély a szkennelt földet kapja (`soil.py`).
- **A `NullPostPipeline` és a színpaletta marad:** az alacsony szint és a modellek festése használja.

## Következmények

- A képhatások váltása egyszeri kb. 0,1 s-os megakadás.
- Az első letöltés kb. 14 MB, a 15 MB-os kereten belül.
- A mérőjelenet (`/?spike`) megmaradt; a sorsáról a tulajdonos dönt.
