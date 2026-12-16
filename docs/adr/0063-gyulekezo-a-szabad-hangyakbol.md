# ADR-0063: Gyülekező a szabad hangyákból, és a vadászat előrehozása

- **Állapot:** Elfogadva (MS-05; részben felülírja: [ADR-0060](0060-strategiai-irany-a-kert-mint-ellenfel.md), a lépések sorrendje és a csapatméret; az egyetlen, egyórás gyülekezőt felülírja: [ADR-0064](0064-osztagok-a-szabad-hangyakbol.md))
- **Dátum:** 2026-12-16

## Kontextus

A tulajdonos szerint a játék nem elég interaktív. Mérés (három seed, egy kerti óra 20×-on, 100 dolgozó, játékosi beavatkozás nélkül): kb. 51 falat élelem bukkant fel, ezek 92%-a magától hazakerült, a játék egyszer kérdezett (a fehérjejegyzet), és egy hangya sem veszett el. A kolónia tehát a játékos nélkül is elvan.

A tulajdonos döntései (2026-12-16):

- a vadászat kerül előre, három külön kipróbálható lépésben: gyülekező, élő zsákmány, összecsapás;
- a gyülekezőre **csak szabad hangyák** mennek, egyetlen más munka létszáma sem csökken;
- a csapat mérete **pontos szám**, csúszkával (az ADR-0060 három fokozata helyett);
- a csapat addig marad kint, **amíg kész, de legfeljebb egy kerti óráig**; bármikor visszahívható, és eső előtt magától hazajön;
- a zsákmányok (MS-08): hernyó, poloskalárva, katicalárva, és termesz vagy kis bogár.

## Döntés

- **Egyszerre egy gyülekező fut** (`RallyCall`): hely vagy egy falat élelem, 25 mm sugarú kör, határidő a kert órája szerint, és a tagok azonosítói. Egy új hívás a régi helyére lép.
- **A csapatot a kolónia választja** (`RallyCrew`): a szabadok kor szerint a kint dolgozó legöregebbek és a dajkáló legfiatalabbak között vannak. Közülük előbb az indul, aki már kint van, utána az öregebb.
- **Parancsok:** `CallRally {x, z, foodId, count}` és `EndRally`. A modell elutasítja a kerten kívüli, kerülendőnek jelölt vagy már elfogyott célt, és azt is, ha nincs szabad hangya, vagy az időjárás bent tartja őket.
- **Külön feladat (`rally`), de a gyűjtők fordulóival** (`Rallying`, `Foraging`). A gyűjtés kvótájába nem számít bele. A tagok a fészekből azonnal indulnak; aki épp segít valahol, a fordulója végén csatlakozik.
- **A gyülekező ételéhez annyian férnek, ahányan körbeállják** (`DemandPlanner`). Enélkül a munkahelyek száma korlátozná a csapatot, és a nagyobb nem lenne gyorsabb.
- **Egy puszta helyen** a tagok a körben járkálnak, és hazahordják, amit ott találnak.
- **A vége** (`RallySystem`): elfogyott az élelem, letelt az óra, esik vagy déli pihenő van, visszahívták őket, vagy nem maradt tag. A teher nem vész el.
- **Távolléti pár:** távollétben a kolónia nem tart fenn gyülekezőt; az első távolléti lépés lezárja.
- **Felület** (`RallyController`, `RallyPanel`): a kertben az élelemre kattintva, vagy a „Gyülekező” gombbal (G) és egy kattintással. A kártya előre megmutatja, hány szabad hangya van.
- **Mentés:** 30-as séma, `directives.rally`. A `V29_TO_V30` `null`-t ír. Az állapot-hash csak futó gyülekezővel változik.

## A lépések új sorrendje

1. Vadászat: MS-05, MS-08, MS-09.
2. Portyázó pók a „mindenki haza” riadóval: MS-11 és az MS-07 első fele.
3. Rövid küldetések: MS-22a (az MS-22-ből kiemelve).
4. Felderítés és feromonút: MS-04, MS-06.
5. Őrség és a többi riadó (MS-10, MS-07), majd a nagyobb kert és az építés.

Cél: 20×-on 5–10 percenként legyen egy valódi döntés. Ezt minden csomag után ugyanazzal a méréssel ellenőrizzük.

## Mérés

60 dolgozó, 15 szabad hangya, egy leejtett almaszelet, három seed:

| Csapat | Elfogyott az almából 10 perc alatt | Teljesen elfogyott |
| --- | --- | --- |
| nincs gyülekező | 7–8% | 90 perc alatt sem |
| 5 hangya | 11% | egyszer 87 perc alatt, kétszer 90 perc alatt sem |
| mind a 15 szabad | 18–19% | 49–51 perc alatt |

## Következmények

- A szabad hangyáknak értelmük lett: aki mindenkit beoszt, nem tud csapatot küldeni.
- A gyülekező tagjai dolgozóként esznek, nem pihenőként (`ReserveCount`).
- A `lost` ok (senki nem talált oda) és az elhullott tagok kezelése az összecsapást (MS-09) is kiszolgálja.
- Arra, hogy a *Lasius niger* hernyóra vadászna, nem találtunk terepi forrást. Poloskalárvára laboratóriumi adat van (Bulgarini és mtsai, 2021). A hernyó a játék kedvéért egyszerűsítés lesz; az MS-08 ezt jelölje.

## Elvetett lehetőségek

- **Más munkától is elvenni hangyát:** a tulajdonos elvetette; az MS-01b lényege, hogy a beosztás magától nem változik.
- **Három csapatméret:** kevésbé pontos, és a munkamegosztás is pontos számokkal dolgozik.
- **Új munkafajta a munkamegosztásban:** egy rövid, célzott parancshoz nem illik állandó létszám.
