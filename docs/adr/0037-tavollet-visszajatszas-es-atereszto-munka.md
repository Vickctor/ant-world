# ADR-0037: Távollét: rövid résnél élő visszajátszás, hosszúnál áteresztő munka fajtánként becsült útidővel

- **Állapot:** Elfogadva (M2-05)
- **Dátum:** 2026-12-15

## Kontextus

Az M2-05 a távollétet hozza: amíg a játék zárva van vagy a fül a háttérben áll, a kolónia él tovább, és megnyitáskor a játék kiszámolja, mi történt. Az ADR-0033 rögzítette az elvet: ahol a hely nem számít, ott szabály dönt, és élőben meg távollétben ugyanaz a kód fut. Ahol a tér számít (gyűjtés, levéltetű-gondozás, takarítás, áthordás), ott a sétáló hangyák az igazság, és a távolléti párjuk a kolónia mért útidejéből (`TripStats`) számol.

A kényszerek:

- **Elfogadási feltételek:** a kalibrációs teszt ±25%-on belül; 72 óra kiszámítása ≤ 150 ms; élőben és távollétben ugyanaz az időjárás és az élelem.
- **A tulajdonos döntései** (2026-12-15):
  - a rövid rést élőben pótolja a játék, 2 percig;
  - utána a hangyák a munkájuk helyén állnak.
- **Az M2-03 öröksége:** a módonkénti korlát (gyerek 24 óra, normál 3 nap, valósághű nincs), és az, hogy az életrajzok távollétben is nőjenek.
- **Mérések az első változaton:**
  - A `TripStats` átlaga a fajtákat összemossa: egy alma vagy mézharmat begyben kb. 130 s-os út, egy keksz harapás kb. 50 s. A 150 hangyás kolónia így 110–136%-ot hozott, a 10–50 hangyás 45–84%-ot.
  - A sétáló felderítő az első harapást maga hozza haza, és csak utána toboroz. A kezdő változat ezt kihagyta, ez okozta a kis kolóniák lemaradását.
  - A felderítés ideje a távolságtól függ. Az élő felderítők 10 négyórás futásban (20–150 dolgozó) a kert 104 véletlen darabjából:
    - a 120 mm-en belülieket kb. 1 perc alatt találták meg (medián);
    - a 120–160 mm-eseket kb. 1,5 perc alatt;
    - a 160–200 mm-eseket kb. 3 perc alatt, és ezek egy részét soha.
  - Ötször annyi felderítő csak kb. kétszer olyan gyors, mert az útjaik átfedik egymást. Az első változat minden darabot ugyanannyi felderítőidő után talált meg, és háromszor annyi `FoodFound`-ot adott, mint az élő játék. Élőben a kis darabot a felderítő egyben hazaviszi, és erről nincs `FoodFound`, csak `FoodEaten`.

## Döntés

### 1. A rés: visszajátszás vagy távollét

A `CatchUpGapPolicy` kapja a rést a `GameLoop`-tól, a hidegindítástól és a debug panel előreugrásától egyaránt. A rés a modell fali idejétől a gép órájáig tart. A `planCatchUp` dönt a módról:

- **Visszajátszás (`replay`), 2 percig:** élő, 20 ms-os lépések; az események a felület buszára mennek, mintha a játékos végig nézte volna.
- **Távollét (`away`), 2 perc fölött:**
  - A korláton túli részt a kolónia **pihenve** tölti, a rés elején (`Simulation.rest`). Ilyenkor a kolónia órái állnak, a kert ideje, időjárása, élelme és levéltetvei viszont mennek.
  - Utána következik a megélt rész, `max(5 perc, megélt idő / 8640)` hosszú lépésekben (`Simulation.stepAway`). Minden rendszer egyszer fut, a saját legutóbbi futása óta eltelt idővel (`SystemScheduler.runAway`). A sétáló hangyák rendszere (`npc`) helyett a `ThroughputLabor` dolgozik.
  - Az események az `AwayJournal`-ba mennek. Az M2-05-ben még csak a fajtájuk számlálódik (`AwayTally`), az M2-06 összefoglalója ebből készül.
- **A korlát** a `DifficultyPolicy.maxAwayMs`-ből jön (`content/balance/difficulty.ts`).
- **Nincs pótlás**, és a rés elvész, ha a fázis „befagyasztott” (leszállás, alapítás), vagy a modell még egyet sem lépett.
- **Időszeletek:** képkockánként 8 ms. Amíg a pótlás tart, a hurok nem lép élőben, és a mentés vár. 100 ms után haladásjelző jelenik meg („Utolérjük a kertet”). Ha közben újabb rés jön (a gép elaludt), az utána következik. A pótlás alatt eltelt néhány száz ms-ot a mozgásidő elveszti, a fali idő nem.
- **A végén:**
  - a levéltetvek gondozása visszakerül a sétáló hangyákra (`TendingSwitch`);
  - az `AgentReseater` a munkájuk helyére teszi a hangyákat;
  - új pillanatkép készül, és a játék azonnal ment.

A lépéshatárokat nem kell a véletlen világ réseihez igazítani. Az időjárás, az élelem és a levéltetvek a kert idejének rögzített réseiből húznak (ADR-0023), és egy lépés a közben lezárult összes rést sorban feldolgozza. Ezért az 5 perces lépés ugyanazt kapja, mint a 20 ms-os. Ezt egy forgatókönyvteszt is ellenőrzi.

### 2. Az áteresztő munka (`ThroughputLabor`)

Egy lépésben:

1. **Legénység:** a dolgozók a kor szerint rangsorolva (`AwayCrew`), mint az élő elosztóban. A kint dolgozók felső határa az elosztóé (`outsideCap`); esőben nulla.
2. **Beosztás:** az `AwayRoster` a játékos arányaiból kvótát ad a három munkának. A munkákat az élő pontszám szerint tölti fel (igény × vonzás ÷ (1 + távolság / skála)). Egy munkán legfeljebb annyian dolgoznak, amennyit a férőhelyei egyszerre elbírnak (férőhely × út ÷ a helyben töltött idő). A maradék felderít, legalább egy.
3. **Felderítés (`AwayDiscovery`):**
   - Minden még ismeretlen darab és levéltetű-telep gyűjti a keresést (idő × √felderítők, gyűjtőhelyen többet).
   - Egy darabnak `2,5 perc × (1 + (d / 150 mm)^6)` keresés kell átlagosan (d: a bejárattól mért távolság). Ezt még a szerencséje szorozza: egy exponenciális húzás az azonosítójából, így ugyanaz a darab minden pótlásban ugyanakkor kerül elő.
   - A megtaláló az első harapást maga hozza (`firstLoad`). Ha maradt a darabból, kiíródik a munka, és jön a `FoodFound`, mint élőben (`announce`); a levéltetveknél az `AphidsFound`.
   - A lépés hátralévő részében már a darabon dolgoznak.
4. **Munka (`AwayWork`):**
   - **Behordás:** dolgozók × idő × hatékonyság ÷ útidő fuvar, a `WorldOps`-on át. A falat ehetetlen része hulladék lesz a fészekben, mint élőben. Akinek elfogyott a munkája, egy másik behordást segít (`topUp`).
   - **Levéltetű-gondozás:** a fejők a telep mézharmatából töltenek. Egy fejő addig marad, amíg megtelik a begye, legfeljebb az élő út felső határáig; ebből jön a fejőutak száma.
   - **Takarítás:** előbb a tetemek, aztán a hulladék.
5. **Dajkálás (`AwayNursing`):** a dajkák száma szabály (`Brood.setNursing`, közös kód). Az etetések száma a dajkák körideje szerint nő. A rossz kamrában lévő fiókákat csomagokban hordják át.
6. **Életrajzok (`DeedTally`):** a fuvarok, fejőutak, etetések és takarítóutak egészei sorban a munka hangyáihoz kerülnek, a tört rész a következő lépésre vár. A kint töltött idő koptat (M2-03), és gyerekmódban a búcsúzó hangya elmegy.

### 3. Az útidő fajtánként, részekből becsülve (az ADR-0033 pontosítása)

Az `AwayTrips` a `TripStats` mért átlaga helyett a részekből számol:

| Út | Részek |
| --- | --- |
| Behordás | odaút + harapás vagy ivás (begy: 80 s) + terhelten vissza + lerakás |
| Levéltetű-gondozás | odaút + felmászás + egy kör fejés + vissza + lerakás |
| Takarítás | a fészekbeli út + felvétel + terhelten a szemétdombra + ürítés + vissza |

- A sebesség a faj átlagos sebessége, éhesen és szomjasan lassabb (mint élőben).
- A távolság a bejárattól a helyig mért út, kerülővel.
- A `TripStats` megmarad az élő játéknak, a távollét nem kérdez tőle.

A beosztás felső határa is ebből jön: egy munkán annyian dolgozhatnak, ahány dolgozót a férőhelyei egy út alatt kiszolgálnak.

### 4. Kalibráció

- **A teszt** (`tests/scenario/calibration.test.ts`):
  - 10 perc élő bemelegítés után üres készletek, minden fajta élelemből egy darab a bejárat közelében és 20 mg hulladék;
  - utána ugyanabból a mentésből fél óra élőben és fél óra távollétként;
  - elvárás: a behordott élelem, a kihordott hulladék és az etetések ±25%-on, a fuvarok ±35%-on, a fiókák ±10%-on belül.
- **Futás:** a `pnpm test` két kolónián futtatja (10 és 50 dolgozó). A `pnpm calibrate` (`tools/calibrate.ts`) 10, 50, 150 és 300 dolgozón, három seeddel, és kiírja, mekkora hatékonyságnál lenne az átlag 1.
- **Eredmény** (2026-12-15, hatékonyság 0,95):
  - az élelem mind a 12 esetben az élő 0,92–1,09-szorosa;
  - a hulladék ±4%-on, az etetések ±15%-on, a fuvarok ±29%-on belül;
  - a fiókák azonosak.
- **Hosszabb távon:** a véletlen kerti élelemmel, 3 óra után.
  - Két kertben (60 dolgozó) a behordott cukor ±2%-on belül egyezik, a peték és a készletek azonosak.
  - A harmadikban (40 és 120 dolgozó) a peték és a készletek ugyanúgy egyeznek, de a távolléti modell egy 238 mm-re fekvő kekszet is megtalál. Élőben arra nincs járőrpont, és a felderítők négy óra alatt sem érik el.

### 5. A hangyák visszahelyezése (`AgentReseater`)

A pótlás végén a sétáló hangyák munkája szabályosan lezárul: a terhük a raktárba vagy a hulladékba kerül, a férőhelyeik felszabadulnak. Utána mindenki a helyére kerül:

- a gyűjtők a bejárat és a munkájuk helye között, véletlen ponton;
- a fejők a növénynél, a felderítők a járőrpontokon;
- a dajkák a fiókakamrában, a többiek otthon, a királynő a kamrájában.

Utána a sétáló hangyák a szokásos módon döntenek tovább.

## Következmények

- **Teljesítmény:** 72 óra 300 dolgozóval kb. 60 ms (Node, fejlesztői gép), a böngészőben 120 hangyával 37 ms, öt szeletben. A 2 perces visszajátszás 120 hangyánál kb. 120 ms.
- **Mentés:** nincs sémaváltás. A pótlás állapota (felderítési idő, tört életrajzi tételek) nem kerül a mentésbe. A pótlás alatt nincs mentés, utána azonnal van.
- **Új térbeli munkánál:** kell egy `AwayTrips`-rész, egy `AwayWork`-ág és egy sor a kalibrációs tesztben.
- **Gyengébb pontok:**
  - A fejőutak száma csak nagyságrendben egyezik az élővel. A mézharmat cukra viszont elhanyagolható, a készleteken nem látszik.
  - A felderítés csak a távolságot látja. Azt nem, hogy a kert 24 járőrpontja merre esik, és hol vannak kövek vagy fű: egy-egy távoli darabot távollétben megtalálnak, élőben nem.
  - A `FoodFound` darabszáma élőben és távollétben más lehet (élőben a hír csak akkor indul, ha a felderítő hazaérve még nincs munka a darabra). Az M2-06 összefoglalója ezért a felhasznált darabokat számolja, nem az eseményt.
- **A debug panel** „Távollét” csoportja 2 percet, 1 és 8 órát, 1 és 3 napot ugrik. Mutatja a rések számát, az eldobott időt, a legutóbbi pótlás módját, lépéseit, költségét és az eseményeit.

## Elvetett lehetőségek

- **A `TripStats` mért átlaga:** fajtánként keveredik, és az első utak előtt nincs adat. A 150 hangyás kolónián 110–136%-ot adott, a kis kolóniákon 45–84%-ot.
- **A hangyák gyorsított sétáltatása távollétben:** fél óra élőben 300 hangyával 2–5 s, így 72 óra percekig tartana.
- **Korlát nélküli távollét minden módban:** gyerekmódban egy hét után éhes, üres kolónia fogadna. A korlát utáni pihenés alatt a kert ideje megy, a kolóniáé áll.
- **Lépéshatárok a résekhez igazítva:** felesleges, mert a résekhez kötött húzás lépésméret-független.
- **Blokkoló számítás haladásjelző nélkül:** 3 nap belefér, de a 2 perces visszajátszás nagy kolónián fél másodpercnél is tovább tarthat. A szeletek alatt a kép él.
