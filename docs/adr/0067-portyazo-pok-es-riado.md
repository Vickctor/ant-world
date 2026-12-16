# ADR-0067: Portyázó pók és a „Mindenki haza” riadó

- **Állapot:** Elfogadva (MS-11)
- **Dátum:** 2026-12-16

## Kontextus

A kertben eddig semmi nem veszélyeztette a kinti hangyákat, így a játékosnak nem volt mit megvédenie. Az osztagok ([ADR-0064](0064-osztagok-a-szabad-hangyakbol.md)) és a küzdelem szabálya ([ADR-0066](0066-vadaszat-osztagokkal.md)) már megvan.

A tulajdonos döntései (2026-12-16):

- a pók **naponta egyszer** jön, 1–2 kerti órára;
- ha a játékos nem tesz semmit, normál módban **1–3 hangya** vész el látogatásonként, valósághűben kb. a duplája, kis kolóniánál kevesebb; gyerekmódban senki nem hal meg;
- egy nagy osztag **elűzi**, és utána egy ideig nem jön vissza; nagyon sok hangya ritkán meg is öli; a kis osztag hangyákat veszít;
- a „Mindenki haza” riadó az **osztagokat is hazahívja**.

## Döntés

- **A pók az ötödik rovarfajta** (`spider` a `PREY_KINDS` végén), így a járása, a kártyája, a kijelölése és a vadászat változtatás nélkül működik vele. A rovarok sorsolásában a súlya 0: saját rendszere hozza.
- **Érkezés** (`SpiderSystem`, `SpiderVisits`): a kert minden napjára seedelt húzás adja a percet 8 és 21 óra között. Új játékban és régi mentésben a következő napon jön az első. A szabály élőben és távollétben ugyanaz.
- **Vadászat:** az érkezése után 5 percig csak nézelődik, ez a játékos ideje. Utána a 70 mm-en belüli legközelebbi **magányos** dolgozóra ront. Nem bántja azt, akinek 14 mm-en belül kettőnél több társa van, aki a bejárat közelében jár, vagy aki sérülten hazafelé tart. Amit elkap, azt helyben megeszi: a hangyából nem marad tetem. Tíz perc múlva éhes újra.
- **Étvágy:** 1–3 hangya látogatásonként, szorozva a mód `huntToll` értékével, de legfeljebb a dolgozók 4%-a (valósághűben 8%-a).
- **Gyerekmódban**, és amikor a kolónia az utolsó dolgozóinál tart (`DifficultyPolicy.spares`), a hangya csak megijed: hazamegy, és 30 kerti percig pihen.
- **Elűzés:** a `Struggle` három új, fajtánként megadható értéket kap (`holdAt`, `nerve`, `odds`). A pók 12 hangya alatt nem ijed meg, és harap. Afölött annál hamarabb elfut, minél többen vannak, és csak tömeg tudja lefogni. Elűzés után 2, megölés után 4 nap a szünet. A megölt pók 3 mg fehérje. Az esélyszó nála az elűzésre vonatkozik.
- **Riadó** (`SetAlarm`): a `TemporaryDirectives` tartja, és ugyanaz a kapu (`DirectiveLens.stayIn` → `Shelter`) viszi haza a hangyákat, mint az esőben. Ezért élőben és távollétben is működik, és az osztagokra is igaz. Legfeljebb egy kerti óráig tart, utána magától véget ér. Ára, hogy közben nem jön élelem, és osztag sem támadhat.
- **Távolléti pár:** aki nem nézi, annál a pók legfeljebb egy hangyát visz el látogatásonként (valósághűben kettőt), a királynőt soha.
- **Felület:** figyelmeztetés az osztagok fölött „Megmutatom” gombbal, ami a kamerát felülről a pókra viszi; mellette a riadó gombja (H billentyű). A pók érkezésekor a játék 1×-re lassít. Krónikasor mondja el, mi lett a látogatás vége.
- **Mentés:** 34-es séma. A rovarok `meals`, `mealUntil`, `hungryAt` mezői, a `world.prey.spiderDay`, a `directives.alarm`, és a távollét összegzésében a pók áldozatai.

**Saját döntéseim**, amikről a tulajdonost nem kérdeztük: az öt perc türelmi idő, a 8–21 óra közötti érkezés, a szünetek hossza, és hogy a pók a csapatban járókat elkerüli.

## Mérés

Egy-egy látogatás a teljes játékkal, a játékos nem tesz semmit:

| Kolónia | Mód | Elkapott hangyák |
| --- | --- | --- |
| 100 dolgozó | normál | 2 / 3 / 2 / 1 |
| 100 dolgozó | valósághű | 4 / 6 |
| 30 dolgozó | normál | 1 / 1 |

Osztag a pók ellen (200 dolgozó, három-három seed): 8 hangya mindig feladta, 3 hangya veszteséggel; 20 és 35 hangya mindig elűzte, veszteség nélkül.

Maga a küzdelem, 400–400 futás, normál mód, visszavonulás nélkül:

| Csapat | 12 | 16 | 20 | 30 | 40 | 50 |
| --- | --- | --- | --- | --- | --- | --- |
| megöli | 0% | 0% | 0% | 1% | 9% | 29% |
| átlagos veszteség | 4,4 | 0,8 | 0,5 | 0,3 | 0,2 | 0,2 |

`pnpm balance`, normál mód, három seed, a pók ellen semmit sem tevő játékossal: a 7. napon 138 / 148 / 153 hangya, a pók előtt ([ADR-0066](0066-vadaszat-osztagokkal.md)) 143 / 154 / 152. A pók tehát érezhető, de nem roppantja meg a kolóniát.

## Források és egyszerűsítések

- Vadászat: a *Pardosa* farkaspókok idejük nagy részében lesben állnak, de gyakran váltanak helyet („sit-and-move”) ([Wetter, Wernisch és Toft, 2012](https://doi.org/10.5431/aramit4308), Arachnologische Mitteilungen 43).
- **Egyszerűsítés:** nem találtunk mérést arra, hogy a farkaspók *Lasius niger* dolgozókra vadászna; a hangya ritkán a farkaspók fő zsákmánya. A játék pókja a kert általános ragadozóját játssza el.
- **Egyszerűsítés:** a napi látogatás, a napszak, az étvágy és az elűzéshez kellő létszám a játék saját száma. A megijedő hangya a gyerekmód kedvéért van.

## Következmények

- Az őrök (MS-10) később a türelmi időt hosszabbíthatják meg, a további riadók (MS-07) ugyanerre a kapura köthetők.
- Az MS-12 hálószövő pókja a `SpiderBite`-ot és a csontvázat újra használhatja.

## Elvetett lehetőségek

- **Külön lényfajta a rovarok mellett:** a járást, a képet, a kártyát és a vadászatot is meg kellett volna kettőzni.
- **A pók a rovarok sorsolásában:** nem lenne naponta pontosan egy, és elvenné a zsákmány helyét.
