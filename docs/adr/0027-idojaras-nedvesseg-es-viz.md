# ADR-0027: Időjárás Markov-lánccal, nedvességmezők, víz és páratartalom

- **Állapot:** Elfogadva (M1-09)
- **Dátum:** 2026-12-13

## Kontextus

A kert eddig mindig derült volt. A [PLAN](../PLAN.md) szerint az időjárás véletlenszerűen váltakozik, és hat a hangyákra, az élelemre és a fészekre. A víz- és a páratartalom-jelző is az időjárással jön ([ADR-0022](0022-keszletek-es-merok.md)). Az ARCHITECTURE már rögzítette, hogy az időjárás a kert idejének egyórás réseihez kötött, seedelt húzás ([ADR-0023](0023-veletlen-elelem-es-a-kert-ideje.md)).

Ezekben kellett dönteni:

1. Milyen gyakori az eső, a szárazság és a hőség, amíg nincsenek évszakok (M4)?
2. Hogyan nedvesedik és szárad a talaj a kertben és a fészekszeletben, lépésméret-függetlenül?
3. Honnan van vize a kolóniának, és mit mutat a víz- és a páratartalom-jelző?
4. Mit csinálnak a hangyák esőben?
5. Mi lesz esőben az élelemmel?
6. Mit lát a játékos?

A tulajdonos döntései:

- Eső: „Nyári átlag”. Nagyjából minden harmadik napon egy rövid zápor, hetente egy-egy száraz és forró időszak.
- Esőben: „Hazamennek”. A kinti munka szünetel, a kint lévők hazamennek.
- Víz: „Cseppek és nedves föld”. A hangyák az esőcseppeket a begyükben hordják haza, és a nedves fészekföldből isznak. A vízjelző azt mutatja, hány napra elég a készlet.
- HUD: „Mostani + előrejelzés”. A mostani időjárás és a következő hat óra.

## Döntés

- **Időjárás (`Weather`, `WeatherChain`):**
  - Öt fajta: derült, borult, eső, szárazság (napos, száraz levegő) és kánikula. A fagy és a havazás az évszakokkal jön (M4).
  - Markov-lánc a kert idejének egyórás résein (`content/balance/weather.ts`). Minden óra a saját folyamából húz (`hash(seed, óra)`), és csak az előző órától függ. Így ugyanaz az óra ugyanazt az időjárást hozza élőben, betöltés után és hosszú lépésben is.
  - A lánc hosszú távú megoszlása (teszt ellenőrzi): derült 53%, borult 26%, szárazság 13%, kánikula 6%, eső 2,6%. Átlagosan napi 0,31 zápor, egyenként kb. 2 óra; szárazság hetente kb. egyszer, kb. 20 óra; kánikula hetente kb. egyszer, kb. 10 óra.
  - A `Weather` a mostani fajtát, a kezdetét és az utolsó 96 óra fajtáit tartja (gyűrű). Az élelem és a nedvesség ebből nézi meg egy később feldolgozott rés időjárását.
  - Hosszú távollét után csak az utolsó 72 órát húzza, előtte a lánc elölről indul.
  - Az előrejelzés pontos: a lánc ugyanazokkal a húzásokkal számolja előre a következő hat órát, így az előrejelzett időjárás meg is jön.
  - `DebugSetWeather { kind | null }`: a debug panel rögzíthet egy fajtát; amíg rögzítve van, az előrejelzés is azt mutatja. `null` visszaadja a láncnak.
- **Nedvesség (`Moisture`, `MoistureRules`):**
  - Két durva mező, 0 (porszáraz) … 1 (átázott):
    - a kert talaja: 25 × 25 cella, 20 mm-es;
    - a fészekszelet: 30 × 20 cella, 10 mm-es (5 × 5 voxel), a sorok felülről lefelé.
  - Tízperces résekben lép, mindegyik a saját órájának időjárásával. Az időjárás egy résen belül állandó, ezért élőben, betöltés után és egy hosszú lépésben ugyanaz a mező jön ki (teszt).
  - **Kert:** az eső 1 felé áztatja a talajt (óránként 1,2-es ütemmel), a párolgás 0 felé szárítja, időjárásonként más ütemmel (kánikulában a leggyorsabban). A kő, a levél és a fű takarja a cellát: kevesebb eső éri, és lassabban szárad.
  - **Fészek:** a felső sor a fölötte lévő kertcellából szív vizet, ha az nedvesebb. A szántóföldi vízkapacitás (0,45) fölötti víz lefelé szivárog. Minden cella kiegyenlítődik a szomszédaival. Az alsó sor a mély talaj nedvességéhez (0,38) tart, a felső sor kicsit a kerttel együtt szárad.
  - A kamrák nedvessége a zónájuk cellái alapján számolódik (`chamber`).
  - Hosszú távollét után csak az utolsó három nap réseit dolgozza fel.
- **Víz:**
  - A `Stores` harmadik erőforrása a víz (mg), a cukor és a fehérje mellett. A faj adatlapján dolgozónként napi 0,05 mg, a királynőnek 0,2 mg (becslés).
  - A `Hydration` szabály nettó ütemmel számol, így lépésméret-független:
    - `nettó = napi igény × (talajból felvehető × arány − fogyasztás[időjárás]) × napok`;
    - az `arány` a fiókakamra és a raktár átlagos nedvességéből jön: 0,25 alatt 0, 0,45 fölött 1;
    - a nedves földből legfeljebb a napi igény másfélszerese vehető fel;
    - a fogyasztás kánikulában 1,8-szoros, szárazságban 1,4-szeres, esőben 0,8-szoros.
  - Ha a nettó negatív, a készletből fogy; ha pozitív, a készlet csak a tele szintig (40 nap) nő.
  - **Esőcseppek:** esős résben nem jön szokásos élelem. Helyette résenként legfeljebb két 4 mg-os csepp jelenik meg a csupasz talajon (70% eséllyel), amit a hangyák a begyükben hordanak haza. A cseppek a rés két legfelső azonosítóját kapják. Ha a debug panelről ledobott élelem már elvitte az azonosítót, a csepp elmarad.
  - A gyűjtés pontszámában a víz is számít: a tárgy víztartalma a vízjelző sürgősségével.
- **Jelzők:**
  - **Víz:** hány napra elég a készlet a mostani fogyasztás mellett, mint a cukornál. A súgó szerint „Eső és nedves föld nélkül kb. … múlva fogy el”.
  - **Páratartalom:** a fiókakamra nedvessége a száraz (0,25) és a nedves (0,45) határ között, 0–100%. Kert nélkül (mérőjelenet) 100.
  - A `NeedsEvaluator` most négy jelzőt ad. A páratartalomnak még nincs következménye: a fiókák és a dajkálás (M2-01, M2-02) használják majd.
- **Behúzódás esőben:**
  - Az elosztó esőben senkit nem küld ki (`sheltering`); a kint lévők befejezik a lépésüket, és hazamennek.
  - A járőröző felderítő hazaindul, és a már kiadott kinti munka sem kell tovább (`#stillWanted`).
  - Ha elállt az eső, minden a megszokott módon folytatódik.
- **Élelem esőben:**
  - A földön lévő mézharmat a zápor kezdete után negyed órával lemosódik.
  - A keksz és az almaszelet fél óra múlva elázik, és megromlik.
  - Az eső után három óráig háromszor akkora eséllyel jön elhullott rovar.
- **A szimuláció sorrendje:** `climate` (időjárás és nedvesség) → a munka rendszerei → `economy` (szabályok, köztük a `Hydration`) → `garden` (élelem) → `herds` (levéltetvek). A `RuleContext` új mezője a `climate`: a mostani időjárás és a fészek nedvessége.
- **Mentés (8-as séma):**
  - Új a `world.weather` (rés, fajta, kezdet, rögzítés, előzmények) és a `world.moisture` (utolsó rés, a két mező), valamint a `world.colony.stores.water`.
  - A 7 → 8 migráció mindhárom helyére `null`-t ír. Betöltéskor az időjárás a lánc első órájától indul, a nedvesség a kezdőértékekről, a víz a kezdő tartalékról.
  - Arany mentés: `tests/golden-saves/v8.hvsave`, egy 25 órás esővel.
- **Port és felület:**
  - A port két új kérdést kap: `Weather` (fajta, kezdet, rögzítés, előrejelzés, behúzódás) és `Moisture` (a két mező `Float32Array` másolata, verzió szerint gyorsítótárazva).
  - A HUD a jelzők alatt mutatja az időjárást ikonnal és a kezdetével, rögzítésnél „rögzítve” címkével, mellette hat órás előrejelzés ikonokkal. Esőben a súgó szerint „A hangyák a fészekben várják ki”.
  - A debug panel „Időjárás” csoportja mutatja a talaj, a fiókakamra és a raktár nedvességét, és gombokkal rögzíthető bármelyik fajta.
- **Látvány:**
  - A nedvesség két kis adattextúrába kerül (RGBA8, lineáris szűrés). A talaj- és a földanyag ebből sötétíti a nedves részeket, újrahálózás nélkül.
  - Az eső 2400 vonalszakasz egy rajzolási hívásban; az esést a TSL csúcsárnyaló számolja. Változáskor 1,5 másodperc alatt jelenik meg, illetve tűnik el.
  - A `LightingRig` időjárásonként más hangulatra (fényerő, szín, köd) áll át, lassan.

## Következmények

- Egy kéthetes szárazság a páratartalmat kb. 25%-ra viszi le, egy eső visszahozza 100%-ra (szondával mérve, a hangolás után).
- A harmat és a déli pihenő a napszakkal jön (M1-12): a harmathoz napszak kell, a pihenőhöz a `rest` klip.
- A fiókák költöztetése a nedvesebb kamrába és a páratartalom hatása a fejlődésre az M2-01 és az M2-02 dolga.
- Az évszakok (M4) a lánc sorait cserélik az évszak súlyaira, és hozzák a fagyot és a havazást. A nedvességmezőhöz akkor jön az olvadékvíz.
- A túl sok víz és a penész kapcsolata az M5-01-gyel jön.
- A `ThroughputLabor`-nak (M2-05) is figyelembe kell vennie a behúzódást: esős órákban nincs kinti átbocsátás.
- A nedvességmező durva (1–2 cm-es cellák): kamránként elég, a járatok finom szerkezetét nem követi.

## Elvetett lehetőségek

- **A valódi időjárás egy időjárás-szolgáltatásból:** hálózatot, helyadatot kérne, és nem lenne determinisztikus.
- **Folytonos nedvességszimuláció voxelenként:** drága, és a kamrák szintjén nem ad többet.
- **Itató vagy nedvesítő gomb a játékosnak:** a kert vadon él, a játékos a kolónia akarata, nem gondozó ([ADR-0012](0012-a-jatekos-szerepe-es-a-fejlodes.md)).
- **Kint maradás esőben lassabb mozgással:** a tulajdonos a hazamenést választotta; egyszerűbb, és jobban látszik.
- **Eltérő előrejelzés (bizonytalanság):** a pontos előrejelzés egyszerűbb, és a játékos tervezhet vele.
