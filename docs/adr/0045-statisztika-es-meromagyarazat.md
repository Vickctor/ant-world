# ADR-0045: Statisztika és mérőmagyarázat

- **Állapot:** Elfogadva
- **Dátum:** 2026-12-15

## Kontextus

Az M2-07e lépés a terepnapló „Statisztika” oldala és a kolónia kártyáján lévő öt mérő magyarázata. Az [ADR-0040](0040-kronika-kiralyno-statisztika-vadaszat-es-kertreszek.md) rögzítette a keretet:

- négy-öt naplóstílusú grafikon, három időtávval;
- pontos érték egy pontra mutatva;
- trendmondat, és ahol van értelme, becslésként megfogalmazott előrejelzés;
- a mérőknek négy szintje van, a küszöbök adatként;
- a magyarázat elmondja, mit lát a napló, mióta tart, mivel járhat, mi lehet az oka és mit tehetsz;
- egy tartós baj egyszer szól.

A napi adatsort az [ADR-0043](0043-kronika-sorai-es-a-napi-adatsor.md) óta a krónika gyűjti.

A tulajdonos döntései (2026-12-15):

- **A magyarázat helye:** kis buborék a mérő alatt, amely nem takarja el a játékot.
- **Szintváltás:** pötty a mérőn és egy rövid hírsor a kolónia kártyáján, szintváltásonként egyszer.
- **Előrejelzések:** mind a négy kért: a készletek kifogyása, a létszám 30 nap múlva, a kikelés a következő napokban, és az időjárás.
- **Gyerekmód:** ugyanazok a grafikonok, rövidebb, egyszerűbb mondatokkal.

## Döntés

### A mérők szintjei a modellben

- **Négy szint** (`GAUGE_LEVELS`): rendben, figyelendő, gondot okoz, sürgős.
  - A küszöbök a `content/balance/gauges.ts`-ben vannak: figyelendő 50 alatt, gondot okoz 35 alatt, sürgős 15 alatt.
  - Az utóbbi kettő a mérők eddigi „fogyóban” és „kritikus” határa.
- **Visszalépés:** a jobb szintre csak a határ fölött 5 ponttal lép vissza a mérő. Így egy határon billegő készlet nem villog két szint között.
- **Nyilvántartás:**
  - A szintet és a kezdetét a `GaugeWatch` tartja, a krónika része (`Chronicle.gauges`).
  - A `GaugeSystem` másodpercenként olvassa le az öt mérőt, ugyanazzal a számítással, amit a kártya mutat. Élőben és távollétben ugyanúgy fut.
- **Miért a modellben:** így a „mióta tart” és az „egyszer szól” mentés, betöltés és távollét után is igaz marad.
- **Az első leolvasás nem hír:** egy új játék vagy egy régebbi mentés első leolvasását a napló ismertnek veszi.
- **Állapot-hash és mentés:**
  - A hash-ben a szintek és a „rosszabbodott” jelzés vannak benne, a kezdetük nincs, mert az a kert órájához kötött (mint a `ChronicleWatch` napja).
  - Új, 21-es séma: `chronicle.gauges` (üres a legelső leolvasás előtt). A `V20_TO_V21` üres listát ad, és új golden save is készült.

### A magyarázat a felületen

- **Port:** új lekérdezés, a `Gauges`. Ugyanazt az objektumot adja vissza, amíg egyik szint sem változik.
- **Prezenter** (`GaugesPresenter`):
  - Mérőnként a szint, a kezdete, a pötty, a lehetséges okok és a tanácsok.
  - **Hír:** a legújabb, rosszabb szintre váltott, még meg nem nyitott mérő.
  - **Megnyitás:** a mérő buborékjának megnyitása eloltja a pöttyét és a hírét. Ezt az állapotot a prezenter tartja, a mentésbe nem kerül; betöltés után a régi szintek nem hírek.
- **Okok** (`gaugeCauses.ts`), mindegyik egy feltétel a meglévő adatokból:
  - eső (a gyűjtők bent várják ki);
  - déli pihenő;
  - éjszaka;
  - mostanában nem hoztak haza élelmet;
  - kevés a gyűjtő, a levéltetű-gondozó vagy a takarító;
  - több a lárva, mint a dolgozó;
  - száraz idő.
  - Az első három az, amit a modell maga csinál; a többi „lehetséges ok” jelölést kap. A határok a `GAUGE_BALANCE.causes` adatai.
- **Tanácsok:** mérőnként rögzített lista, csak olyasmi, amit a játékos tényleg megtehet: munkamegosztás, gyűjtőhely kijelölése, és vízből a várakozás.
- **Kiegészítés (MS-01d, 2026-12-16):** a buborék rendben lévő mérőnél is elmondja, mitől változik a mérő, és hogyan hathat rá a játékos.
  - A víznél és a páratartalomnál sem csak a várakozás a tanács: a mélyebb kamrában nedvesebb a föld; derült és borult időben a kint járók harmatot isznak; szárazságban és kánikulában (ilyenkor nincs harmat) a pihenők kevesebbet isznak; eső után vízcseppek gyűjthetők.
  - Öt esőmentes nap mérve (egy seed, távolléti munkával, alapbeosztással): végig derült időben az új kolónia vízjelzője 22-re csökken, mélyebb készlet- és fiókakamrával 35-re. Végig tartó szárazságban a harmadik napra kiürül; a mélyebb kamrák ezt csak késleltetik. A harmat és a pihenés hatása néhány pont, ezért a szöveg is „kicsit” segítséget ígér.
- **„Mivel járhat”:** mérőnként egy mondat. Gyerekmódban külön mondat, mert ott senki nem pusztul el.
- **Megjelenés:**
  - Az egész mérő gomb; a buborék a kártyán, a mérők alatt nyílik.
  - A figyelendő szint számát mézszín jelzi.
  - Az új szintet piros pötty és egy hírsor jelzi, amely kattintásra a buborékot nyitja.

### A Statisztika lap

- **Új lap a terepnaplóban** (`StatsPresenter`, `StatsTab`), öt grafikonnal:
  - létszám;
  - fiókák szakaszonként;
  - a három készlet mg-ban;
  - kikelés és elhullás oszlopokban;
  - eső percekben.
- **A pontok:** a napi adatsor egész napjai, utolsóként a folyó nap eddigi értékeivel. A Krónika lekérdezése ezért a mai nap számlálóit is visszaadja (`today`).
- **Időtávok:** 7 nap, 30 nap, a teljes történet.
- **Megjelenés:**
  - Tollrajzszerű vonalak a napló vonalas papírján, jelmagyarázat, a legnagyobb érték, az első és az utolsó nap.
  - Egy pontra mutatva a nap pontos értékei látszanak.
- **Trendmondatok** (`statsSentences.ts`): csak azt mondják, ami a pontokból következik, okot nem.
  - Létszám és fiókák: nőtt, csökkent vagy alig változott (a kezdőérték 5%-án belül).
  - Készletek: melyik fogyott legalább 20%-kal.
  - Kikelés és elhullás: összesen hány.
  - Eső: hány napon esett.
- **Előrejelzések,** mindegyik „kb.”-bal és „(becslés)” jelöléssel:
  - **Létszám 30 nap múlva:** a legalább 3 napos meredekségből, vagy ha az kevesebb, a mostani fiókákból (azok addigra mind kikelnek). A fészek férőhelye a felső határ, ±15%.
  - **Kikelés:** a mostani fiókák, és a pete–dolgozó fejlődési idő (44 biológiai nap) kerti napokban.
  - **Készletek:** amelyik a mai fogyással a leghamarabb elfogy, és mikor.
  - **Időjárás:** az előrejelzés első esős, illetve száraz vagy kánikulás órája.
- **Gyerekmód:** ugyanazok a grafikonok, külön, rövidebb mondatokkal (`trendKid`, `forecastKid`).
- **Szövegek:** `src/ui/i18n/huGauges.ts` és `huStats.ts`. A prezenterek kódot és számokat adnak.

## Eltérés

- **Ikon helyett pötty:** a négy szintnek nincs külön ikonja. A szintet a buborék neve, a mérő színe és az új szint pöttye mutatja. A színek a mérők eddigi színei: a figyelendő szint csak a számot színezi mézszínre, a sáv addig zöld marad.
- **„Mióta tart”:** a kert idejében, órával (vagy 20 óránál régebbi kezdetnél dátummal) mondja meg, nem időtartamként. Így a buborék nem frissül percenként.

## Következmények

- A mérők szintjei és a napi adatsor együtt adják a későbbi lépések jelzéseinek alapját. Például az M3-02c zsúfoltsága új okként kerülhet a magyarázatba, egy feltétellel a `gaugeCauses.ts`-ben.
- Egy új mérőhöz a `NEED_KINDS`, a küszöbök és a magyarázat szövegei együtt bővülnek, és új séma kell a `GaugeWatch` miatt.
- Az előrejelzések egyszerű, átlátható becslések. Ha a játékban félrevezetőnek bizonyulnak, a `STATS_BALANCE` számai hangolhatók.
