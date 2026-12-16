# ADR-0026: Munkamegosztás kvótákkal, gyűjtő- és kerülendő helyek a kertben

- **Állapot:** Elfogadva (M1-08); a csúszkák az M2-07f óta a teljes kolóniát osztják fel: [ADR-0046](0046-a-kolonia-teljes-munkamegosztasa.md), az MS-01b óta egész hangyákkal: [ADR-0062](0062-munkamegosztas-egesz-hangyakkal.md)
- **Dátum:** 2026-12-13

## Kontextus

A játékos a kolónia akarata ([ADR-0012](0012-a-jatekos-szerepe-es-a-fejlodes.md)): nem visz ételt, hanem megmondja, mire figyeljenek a hangyák. Az M1-08 hozza el az első két eszközt:

- a kint dolgozók munkamegosztását;
- a jelöléseket a kertben: „gyűjtsetek itt” és „ezt kerüljétek”.

Az M1-06 és az M1-07 munkarendszere megvan ([ADR-0024](0024-gyujtes-es-behordas.md), [ADR-0025](0025-leveltetu-telep-es-a-noveny.md)):

- a kint dolgozók létszáma a legidősebbekből jön (`outsideCap`);
- két munkafajta van: a behordás (`forage`) és a levéltetű-gondozás (`tend`);
- a felderítők mindkettőt keresik.

Ezekben kellett dönteni:

1. Mit jelent egy arány: szorzót a pontszámban, vagy kvótát?
2. Mi lesz a felderítéssel, és mi lesz a fel nem használt kvótával?
3. Mit tesz egy gyűjtő- és egy kerülendő hely?
4. Hogyan kerülik ki a hangyák a jelölt helyet?
5. Hogyan marad determinisztikus a mentés és a betöltés?
6. Hogyan látszik és hogyan kezelhető mindez?

A tulajdonos döntései:

- Arányok: „Csúszkák, együtt 100%”. Egy csúszka mozgatása arányosan igazítja a többit, és látszik, hány hangya végzi az egyes munkákat.
- Kerülendő hely: „Nem gyűjtenek, ki is kerülik”. A bejárat környéke nem jelölhető.

## Döntés

- **Arányok (`WorkShares`):**
  - Egész százalékok munkafajtánként, összegük 100 (`SHARE_TOTAL`). Most két fajta van: `forage` és `tend`. Új játékban 50–50 (`DIRECTIVES_BALANCE.defaultShares`).
  - A `SetWorkShares` parancs csak ellenőriz: minden fajta szerepel, 0 és 100 közötti egész, az összeg 100. Ha nem, `invalid-value`; ha ugyanaz, `no-change`.
  - Az arányos igazítás a felület dolga (`rebalanceShares` az `application` rétegben): a mozgatott csúszka megkapja az értékét, a többiek a maradékon a régi arányuk szerint osztoznak, a legnagyobb maradék módszerével. A modellbe mindig a kész táblázat megy.
- **Kvóta, nem szorzó:**
  - A kint dolgozók létszámából (`outsideCap`) minden munkafajta legfeljebb a saját részét kapja (`WorkShares.quotas`, legnagyobb maradék, döntetlennél a korábbi fajta). Az M1-10 óta az első felderítő nélkül számolva ([ADR-0028](0028-hulladek-es-takaritas.md)).
  - Kvótán felül nem kap munkát senki abból a fajtából. Ami 0%, azt nem végzik.
  - A fel nem használt kvóta a fészekben marad, nem megy át a másik munkára. A játékos azt kapja, amit kért.
  - A hazaérő hangya csak akkor kér újra ugyanabból a munkából, ha a kvóta engedi (`keeps`, önmagát nem számolva).
- **Felderítés arány nélkül:**
  - A felderítés nem munkafajta, mert mindkettőt keresi: élelmet és levéltetveket is.
  - Az első felderítő mindig kimegy, ha legalább ketten mehetnek ki.
  - Ha nincs olyan kiírt munka, amit az arányok engednek, mindenki felderít, aki kint van (`scoutsWanted` = a kint dolgozók létszáma). Így 100% gyűjtésnél is keresik a következő élelmet.
- **Jelölések (`MarkRegistry`, a világ része):**
  - Kör alakú területek a kertben: fajta (`gather` vagy `avoid`), középpont (x, z mm), sugár 15–60 mm (a panelről 30 mm). Egyszerre legfeljebb 8.
  - Az azonosítók nőnek (`nextId`), törlés után sem ismétlődnek.
  - `MarkSurface { kind, x, z, radiusMm }` és `ClearMark { markId }`. Elutasítás: `outside-garden` (a középpont a kertfolton kívül), `near-entrance` (a kerülendő hely széle 40 mm-nél közelebb a bejárat közepéhez), `too-many`, `not-found`, `invalid-value`.
- **Gyűjtőhely:**
  - A munkák pontszáma háromszoros, ha a célja a jelölésben van (`gatherBoost`).
  - A járőröző felderítő első útpontja egy véletlen gyűjtőhelyre esik (a sugár 70%-án belül), így az ottani élelmet hamarabb megtalálják.
- **Kerülendő hely:**
  - Oda nem kerül munka: a tervező törli a behordást és a gondozást, ha a célja a jelölésben van, az elosztó nem ad ilyet, a felderítő nem veszi észre az ottani élelmet és növényt, a toborzás nem hív oda.
  - Aki már úton van oda, visszafordul (`#stillWanted`).
  - A kertben a cellákba lépésnek költsége lesz. A `NavGraph` kap egy cellánkénti `cellCost` táblát (most csak a felszínen). A kerülendő hely cellái 40-et kapnak egy egyenes lépés 10-es költsége mellé, így a hangyák kerülnek, hacsak a kerülő nem kb. ötször hosszabb.
  - Ez nem fal: aki bent van, kijut, és ha nincs más út, átmegy rajta. A bejáratot így nem lehet elzárni.
- **A költség az útkeresésben:**
  - A `FieldBuilder` a lépés költségéhez hozzáadja a célcella költségét (legfeljebb 48), a Dial-sor ezért 64 vödrös lett (eddig 16).
  - A `nextStep` a szomszédok között a távolság és a belépési költség összegét hasonlítja.
  - A látóvonal nem vág át drágább cellán, mint ahonnan indul.
  - Ha a jelölések változnak, a felszín költségei újraíródnak, és a `Pathfinder.forget` eldobja a felszín mezőit.
  - A felderítő, akinek az útpontja egy új kerülendő helyre esik, újat választ. Betöltés után az első igazításnál ez nem történik meg, így a betöltött játék lépésről lépésre egyezik a meg nem szakítottal.
- **Mentés (7-es séma):**
  - Új a `directives.workShares` és a `world.marks` (`nextId`, a jelölések).
  - A 6 → 7 migráció mindkettőhöz `null`-t ír: betöltéskor 50–50 és nincs jelölés.
  - Arany mentés: `tests/golden-saves/v7.hvsave`, 65–35-ös aránnyal és két jelöléssel.
- **Kezelés és látvány:**
  - Az `Irányítás` gomb a bal alsó sarokban nyitja a panelt (`ColonyPanel`): két csúszka 5%-os lépéssel (az M1-10 óta három, 1%-os lépéssel, [ADR-0028](0028-hulladek-es-takaritas.md)), mellettük hány hangya végzi most; a felderítők száma; két jelölőeszköz; a jelölések listája törléssel.
  - Bekapcsolt eszköznél a kertben célkereszt a kurzor, és egy gyűrű mutatja, hova kerül a jelölés. Kattintásra lekerül, az eszköz kikapcsol. Esc-re is kikapcsol. Az elutasítás oka a panelen látszik.
  - A talajpont a kamera sugarából jön (`GroundPicker`): 1 mm-es lépésekkel a talaj magassági sávjában, a talaj alá lépésnél felezéssel.
  - A `MarkerView` a jelöléseket a talajra fekteti: halvány korong és élénk perem, zöld a gyűjtőhely, piros a kerülendő. Fajtánként egy korong- és egy peremháló, így legfeljebb négy rajzolási hívás, plusz egy az előnézetnek. A perem mélységteszt nélkül rajzolódik, a fű mögül is látszik.
  - A port két új kérdést kap: `Directives` és `Marks`, verzió szerint gyorsítótárazva.

## Következmények

- Mért megoszlás (13 hangya, a 15–40. perc átlaga, három seed):

  | Gyűjtés aránya | Hordók | Fejők |
  | --- | --- | --- |
  | 90% | kb. 3 | 0–0,1 |
  | 50% | 1,4–2,0 | 1,0–1,6 |
  | 10% | 0 | 1,8–2,1 |

- A dajkálás (M2-02) és az ásás (M3) új munkafajta lesz a `WorkShares`-ben. Akkor a mentés is új sémát kap, és a csúszkák száma nő. A felderítés akkor sem kap arányt.
- A `ThroughputLabor` (M2-05) ugyanazokat a kvótákat használja.
- A kamrajelölés (M3) a jelölések harmadik fajtája lesz, a fészekben.
- A cellánkénti költség általános: az időjárás (M1-09) vagy a torlódás (M1-11) is használhatja.
- Kis kolóniánál a kvóta durva: 4 kint dolgozónál egy hangya 25%. Ez a létszámmal finomodik.

## Elvetett lehetőségek

- **Szorzó a pontszámban** (az ARCHITECTURE eddigi terve): a 0% nem jelentené, hogy „semmit”, és kevés munkánál alig tolná el a megoszlást.
- **A fel nem használt kvóta átadása a másik munkának:** a játékos nem azt látná, amit kért.
- **Arány a felderítésnek:** a felderítés mindkét munkát szolgálja, és nélküle egyik sem indul.
- **Fal a kerülendő hely körül:** bezárhatná a hangyákat, és elvághatná a bejáratot.
- **Cellánkénti jelölés a mentésben:** a kör elég, és a cellák belőle számolhatók.
- **Egyedi A\* minden hangyának:** a távolságmező a költséggel együtt is elég, és olcsóbb.

## Kiegészítés (2026-12-15): kis arány is kap egy hangyát, és látszik, hol a többi dolgozó

- **A gond:** kevés kinti hangyánál egy kis arány nullára kerekedett. 12 dolgozóból kb. 4 jár ki, egy felderít, így a csúszkák 3 hangyát osztanak. A 12%-os gyűjtésre 0 hangya jutott, pedig a panel szerint csak a 0%-ot nem végzik. A tulajdonos ezt hibának látta, és azt is kérdezte, miért csak 1–2 hangya dolgozik a 12-ből.
- **Új szabály:** a nem nulla arányú munka legalább egy hangyát kap, amíg egy másik munkának kettő vagy több jutna. Attól vesz el, amelyiknek a legtöbb jut. Ha ennyi hangya sincs kint, a nagyobb arányok kapják meg a helyeket, mint eddig. Megvalósítás: `WorkShares.quotas`.
- **Következmény:** kevés kinti hangyánál a 90% és az 50% közel ugyanazt adja (pl. 3 helyből 2 + 1). A „senki” csak a 0%. A fenti mért táblázat a régi szabályhoz készült; 10%-os gyűjtésnél most egy hangya hord.
- **A panel megmutatja, hol vannak a dolgozók:** „12 dolgozóból most 4 van kint. Bent 3 dajkálja a fiókákat és a királynőt, 5 pihen tartalékként.” A port `Labor` válasza ehhez a dolgozók és a dajkák számát is adja. Hogy hányan mennek ki, azt továbbra is az ADR-0024 és az ADR-0032 szabálya adja: a dolgozók negyede-fele, éjszaka kevesebb.

