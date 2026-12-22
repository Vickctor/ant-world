# ADR-0109: Bokrok és kis fák: kilenc saját modell, évszak szerinti termés

- **Állapot:** Elfogadva
- **Dátum:** 2026-12-22

## Kontextus

Az M7-03a után az erdő bokrai és csemetéi még színes gömbök voltak, a fajok csak a kártyájukról derültek ki. A tulajdonos döntése (2026-12-22): mind a kilenc faj saját, részletes, de low-poly modellt kap. A 20 m-es erdőben ráadásul eddig csak négy faj állt: fenyő, tölgy, málna és mogyoró.

## Döntés

- **Modellek.** Két recept: `forest_bushes.py` (málna, szeder, áfonya, mogyoró, kökény) és `forest_saplings.py` (erdeifenyő, tölgy, vadalma, vadkörte). A közös levél-, ág- és termésrajzoló a `meshgen/foliage.py`. A levél nyitott, hajtott lap, amelyet a játék mindkét oldalról rajzol, így feleannyi háromszög, mint egy zárt lemez.
- **Ismertetőjelek.** Málna: felálló vesszők, hármas levél. Szeder: földig hajló, tüskés, vöröses indák. Áfonya: alacsony, sűrű, zöld hajtások. Mogyoró: egy tőről nyíló egyenes ágak, nagy kerek levelek. Kökény: fekete, kusza, tövises ágak, apró levelek. Fenyő: évenkénti ágörvök tűkkel. Tölgy: görbe törzs, karéjos levelek. Vadalma: kerek, tág korona. Vadkörte: keskeny, magas korona.
- **Termés csak a maga idejében.** A 2 m-es erdő növényein látszik a termés abban az évszakban, amelyikben érik (`FOREST_DETAIL.fruitSeasons`); teszt őrzi, hogy ez olyan évszak legyen, amikor hullik is. A termés ugyanabban a modellben van: a színét a paletta 0., 1. és 8–15. sorából kapja, a növény a 2–6. sorból, és a `bakeModels` a sor alapján hagyja ki. A 20 m-es erdő növényei a modellben nem teremnek, ezért azokon termés sem látszik.
- **Fajok a 20 m-es erdőben.** A növény fajtáját a saját seedje adja, a 2 m-es erdő arányaival. A régi véletlenhúzások megmaradtak, így semmi nem mozdult el. Ez csak kinézet, a mentés sémája nem változik.
- **Részletesség.** A 2 m-es erdő növényei mindig teljes alakban látszanak. A 20 m-esben ott jelennek meg, ahol már járt hangya: 1 m-en belül teljes, 3 m-ig egyszerűbb, azon túl a legegyszerűbb alakban, képkockánként legfeljebb egy négyzet sütésével. Ezt a `LodChunks` végzi, a nagy fákkal közösen.
- **Anyag.** A növények a `ForestMaterial` pontonkénti elhalványítása nélkül rajzolódnak, mert nem érnek fel addig. Az elhalványítással a felfedezett erdő távoli nézete kb. 3 ms-mal drágább volt.
- **Kattintás.** A bokrok kattintható hengere a faj magasságát követi (`BUSH_TALL`).
- **A mérőjelenet** (`?spike=garden`) a régi helyettesítőket rajzolja (`standInPlants.ts`), hogy a korábbi számai összevethetők maradjanak.

## Mérés

`pnpm test:perf gameView`, 1920 × 1080, WebGPU, medián / p95 ms. A mérés új nézetekkel bővült: a felfedezett erdő, 300 hangyával. A GPU-idő várakozást is tartalmaz, és futásról futásra több ms-ot szór: ugyanaz a változat ugyanabban a nézetben 3,8 és 6,2 ms közötti mediánt is adott.

| Nézet | CPU előtte | CPU utána | GPU előtte | GPU utána |
| --- | --- | --- | --- | --- |
| Tisztás | 1,6 / 3,3 | 1,3 / 2,3 | 4,6 / 9,1 | 3,8 / 9,0 |
| 2 m-es erdő | 2,0 / 3,4 | 1,2 / 2,4 | 3,3 / 8,3 | 7,7 / 12,6 |
| Egész erdő | 1,9 / 3,3 | 1,4 / 2,7 | 3,5 / 6,5 | 3,5 / 8,5 |
| Felfedezett, egész erdő | 1,7 / 3,1 | 1,7 / 3,1 | 6,2 / 9,1 | 4,0 / 9,4 |
| Felfedezett, közelről | 1,2 / 2,4 | 1,2 / 2,3 | 2,3 / 6,9 | 1,6 / 2,6 |

A 2 m-es erdő kiugró értéke miatt azt a nézetet a két változat között váltogatva háromszor-háromszor újramértük: a GPU-medián előtte 2,7 / 4,0 / 3,1, utána 3,4 / 3,4 / 4,5 ms; a leggyorsabb tizedé 2,3–2,4, illetve 2,6–2,7 ms. A növények tehát kb. 0,3 ms-ba kerülnek, és a medián a 6 + 6 ms-os kereten belül marad. A p95 mindkét változatban átlépi a 6 ms-ot.

## Következmények

- A tisztás vadalmafája a közeli nézetben eltakar egy darabot a talajból; az áttetszőség az M7-03c része.
- Ősszel a levelek színe már követi az évszakot, de télen is a növényen maradnak; a lombhullás és a szél szintén az M7-03c.
