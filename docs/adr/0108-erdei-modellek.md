# ADR-0108: Erdei modellek: nagy fák, aljzat és lombárnyék

- **Állapot:** Elfogadva
- **Dátum:** 2026-12-22

## Kontextus

A nagy erdő (M7-01 – M7-02) fái, rönkjei és avarja eddig kódból rajzolt helyettesítők voltak. A tulajdonos döntései (2026-12-22): részletes, de low-poly modellek; erdeifenyő, tölgy, bükk és nyír; a törzs kinyúlik a képből, a lombnak csak az árnyéka látszik; az aljzaton fajonkénti avar, korhadó rönkök, tuskók, letört ágak és mohás gyökerek legyenek. Az M7-03 egy lépésnek túl nagy volt, ezért három részre bomlik (a: fák és aljzat, b: bokrok és kis fák, c: évszakok, szél, áttetszőség).

## Döntés

- **Modellek.** Három recept: `forest_trees.py` (négy törzs gyökérzettel), `forest_deadwood.py` (két rönk, tuskó, két ág), `forest_litter.py` (négyféle avar, fenyőtoboz). A közös kéreg- és mohaeszközök a `meshgen/wood.py`-ban vannak. A törzs 800 mm magas, ezért a szerződés mérethatára 120 mm-ről 900 mm-re nőtt.
- **Az erdő helyei nem változnak.** A fák, rönkök és bokrok ott állnak, ahol eddig, és a mentés sémája sem változik. A 2 m-es erdő két fája fenyő és tölgy marad, így a gyanta és a makk is. A 20 m-es erdő fáinak fajtáját a fa saját seedje adja (`bigTreeSpecies`); a bükk és a nyír csak kinézet.
- **Sütés a talajra.** A `bakeModels` a helyeket egy hálóba süti, és minden csúcsot a talaj magasságára emel, így a gyökér, a rönk és az avar követi a lejtőt. A törzs 300 mm fölötti részét 1,8 m-ig nyújtja.
- **A törzs teteje elhalványul.** A `ForestMaterial` 1,05 és 1,7 m között pontonként ritkítja, így messziről sem látszik levágott csonk. Az anyag a közös palettát használja, az évszak színeivel, dérrel, hóval és az erdő fátylával.
- **Részletesség távolság szerint.** A 20 m-es erdő fái és rönkjei 2,5 m-es négyzetenként egy hálóban vannak: a kamerához 2,4 m-en belül teljes, 5,5 m-ig egyszerűbb, azon túl a legegyszerűbb alakban. Képkockánként legfeljebb egy négyzet készül újra. Az avar és az ágak csak ott látszanak, ahol épp hangya jár, az aljnövényzettel együtt.
- **Díszek.** A tuskó a rönkök 45%-ának a végén áll, a rönk meglévő akadálykörén belül. Az ágak, az avar és a tobozok nem akadályok.
- **Lombárnyék.** A `CanopyShade` a talaj és a fű színét sötétíti a nagy fák körül (a törzs sugarának kilencszereséig): két, lassan ringó mintavétel egy ismétlődő zajból. Derült nappal erős, borúban és éjjel eltűnik, a „Kevesebb mozgás” megállítja. Nem valódi árnyék: az árnyéktérkép csak a tisztást fedi, lomb pedig nincs a jelenetben.
- **A mérőjelenet** (`?spike=garden`) a régi helyettesítőket rajzolja (`standInWood.ts`), hogy a korábbi számai összevethetők maradjanak.

## Mérés

`pnpm test:perf gameView`: az igazi játék, 100 hangya, 1920 × 1080, WebGPU, medián / p95 ms. A GPU-idő az utolsó beküldéstől a munka végéig tart, ezért kevés várakozás is van benne; két változat összevetésére való.

| Nézet | CPU előtte | CPU utána | GPU előtte | GPU utána |
| --- | --- | --- | --- | --- |
| Tisztás | 2,4 / 4,1 | 2,5 / 4,5 | 4,7 / 5,0 | 4,6 / 4,9 |
| 2 m-es erdő | 2,2 / 4,4 | 2,5 / 4,4 | 5,0 / 5,9 | 5,3 / 6,1 |
| Egész erdő | 2,0 / 4,3 | 2,6 / 4,7 | 4,8 / 5,6 | 4,8 / 5,7 |

A medián mindenhol a 6 + 6 ms-os kereten belül van; a 2 m-es erdő GPU p95-je 6,1 ms.

## Következmények

- A hangyák a nagy fák alacsony, külső gyökerein továbbra is átmennek: az akadály a törzs köre.
- Az M7-03b és az M7-03c ugyanezt a sütést és anyagot használja; a hozzájuk kellő palettaszínek már megvannak.
