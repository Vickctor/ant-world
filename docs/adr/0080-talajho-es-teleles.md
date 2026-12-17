# ADR-0080: Talajhő és telelés

- **Állapot:** Elfogadva (M4-02)
- **Dátum:** 2026-12-17

## Kontextus

Az M4-01 ([ADR-0078](0078-naptar-evszakok-es-kerti-ev.md)) óta van évszak és léghőmérséklet, az M4-01b ([ADR-0079](0079-evszakos-latvany-es-hotakaro.md)) óta látszik is a tél. A kolónia biológiája viszont még mindig nyári maradt:

- a fiókakamra hőmérsékletét egy nyári, időjárás szerinti táblázat adta (`nestTempC`, 17–28 °C);
- a hangyák télen is ugyanannyit ettek, ugyanúgy öregedtek, és kijártak a hóba.

Az [ADR-0013](0013-evszakok-es-teles.md) zárt képletű, mélység szerint csillapodó talajhőt és hőmérséklet-vezérelt telelést tervezett.

A tulajdonos döntései (2026-12-17):

- **fiókák a hidegben, módtól függően:**
  - gyerek- és normál módban minden fióka vár;
  - valósághű módban a pete és a báb a hidegben elpusztulhat, a lárva átteleli;
- a dolgozók a **legmelegebb kamrába** húzódnak; a királynő és a fiókák költöztetése a telelőkamrával jön (M4-03);
- **élethű fogyasztás:** a hőmérséklet szerint csökken, Q10-szerűen;
- a levéltetvek **tojásként telelnek**;
- a telelő hangyák **lassabban öregszenek**;
- a fészek hőmérséklete a **kamralapon és a HUD-on** is látszik;
- akit kint ér a fagy, **hazamegy, veszteség nélkül** (a téli veszélyek az M4-04-ben jönnek);
- a kinti munka **kb. 5 °C alatt** áll le: enyhébb a valódi kb. 10 °C-nál, hogy ősszel és tavasszal több maradjon a játékból.

A lépés túl nagynak bizonyult, ezért kettévált:

- **M4-02:** talajhő, kamrahő és az erre épülő szabályok;
- **M4-02b:** a dolgozók a legmelegebb kamrába gyűlnek, a levéltetvek tojásként telelnek.

## Döntés

**Talajhő** (`domain/time/SoilTemperature.ts`, `SoilOf`, `SeasonClock.soilAt`). A levegő évi és napi hullámát a mélység csillapítja és késlelteti: e^(−mélység / csillapítási mélység) a szorzó, és ugyanennyi radián a késés.

| Hullám | Csillapítási mélység | 10 cm-en |
| --- | --- | --- |
| Évi | 2,5 m | gyakorlatilag ugyanaz, mint a felszínen |
| Napi | 13 cm | kb. 45%, három órát késik |
| Időjárás eltolása | 26 cm | – |

- A talaj éves átlaga 1,5 °C-kal melegebb a levegőénél, évi ingása 95%-a a levegőének.
- 7 cm-en ez júliusban kb. 23 °C, januárban kb. 1,5 °C.
- Zárt képlet a kert idejéből, ezért élőben és távollétben ugyanaz, és nem kerül a mentésbe.
- Évszakok nélkül (tesztek, mérőjelenet) a régi nyári, időjárás szerinti táblázat marad (`summerSoilC`).

**Kamrahő** (`ChamberWarmth`): minden kamra a saját mélységének talajhőjét kapja. Ugyanaz a példány szolgálja ki a szabályokat és a munkát. Csak akkor számol újra, ha változott az idő, az időjárás vagy a kamrák száma.

**Szabályok:**

- **Fejlődés és petézés:** minden fiókacsoport a saját kamrája hőmérséklete szerint fejlődik; a napkamra 5 °C-kal melegebb. A királynő a saját kamrája szerint petézik. 10 °C alatt mindkettő megáll (a faj meglévő hőgörbéje).
- **Fogyasztás** (`Colony.appetite`, `appetiteAt`):
  - 20 °C fölött a nyári;
  - alatta 10 °C-onként harmadára esik (Q10 = 3), a legmelegebb kamra szerint;
  - 2 °C-on ez kb. a nyári hetede.
  - Az étel és a víz fogyását, valamint a készletek „ennyi napra elég” becslését is skálázza; a szintjelzők viszont a nyári fogyasztáshoz mérnek, hogy ne ugráljanak.
- **Öregedés:** a hangyák ugyanilyen ütemben öregszenek. Az élettörténet `chillMs` mezője gyűjti a hideg miatt megspórolt időt, és ez levonódik a kopott korból.
- **Fiókák pusztulása** (`BroodChill`, csak valósághű módban, `coldKillsBrood`):
  - 5 °C alatti kamrában a peték és a bábok 8%-a pusztul el naponta, a legkorábbi csoportokkal kezdve;
  - a lárvák áttelelnek;
  - a töredéket a `Hardship.chilled` viszi tovább, mint a vízbefulladásnál, ezért nem számít a lépésméret;
  - az esemény neve `BroodChilled`.
- **Mozgás** (`WeatherPace`, élőben és távollétben ugyanaz):
  - kint a hó és a levegő hőmérséklete szerint, bent a legmelegebb kamra szerint;
  - 15 °C-tól teljes a tempó, 3 °C-ra 30%-ra lassul;
  - 5 °C alatti levegőben senki nem megy ki, és a kint lévők hazamennek (a `Shelter` és a távolléti munka is így kezeli).
- **Javítás:** élőben a kinti tempó az M4-01b óta nem vette figyelembe az éhség lassítását; most igen, mint távollétben.

**Mentés:** 45-ös séma. A `V44_TO_V45` minden hangya élettörténetébe `chillMs: 0`-t, a nélkülözésbe `chilled: 0`-t ír.

**Kijelzés:**

- a HUD a levegő mellett a királynő kamrájának hőmérsékletét is mutatja („fészek 4 °C”);
- 5 °C alatt „hideg” bélyeg jelzi, hogy senki nem megy ki;
- a kamralap a kamra saját mélységének hőmérsékletét mutatja (eddig az időjárás szerinti táblázatot).

**Saját döntéseim:**

- a talaj és a Q10 számai;
- a 20 °C-os nyári fogyasztási határ, hogy a nyári egyensúly ne mozduljon;
- a 3–15 °C-os mozgási sáv;
- 5 °C és 8% naponta a fiókák pusztulására;
- hogy a fogyasztás és az öregedés a legmelegebb kamra hőmérsékletét követi.

## Forrás

- A talajhő zárt képlete a hővezetés egyenletének periodikus megoldása (Hillel: *Introduction to Environmental Soil Physics*, 2004). A vályog hődiffúziója kb. 0,5 mm²/s; ebből jön a 13 cm-es napi és a 2,5 m-es évi csillapítási mélység. Becslés.
- A rovarok anyagcseréjének Q10-e 2–3. A fekete kertihangya télen kis fogyasztással, nyugalomban telel (Nielsen, 1972; becslés).
- A *Lasius niger* kb. 10 °C fölött jár ki, 15 °C alatt lassan. Az 5 °C-os határ a tulajdonos döntése.

## Következmények

- **Nyári egyensúly:** június elején a fészek 19–21 °C-os, nem 23, ezért kora nyáron lassabbak a fiókák. A `pnpm balance` nyári hetében a 7. napi létszám kb. 5–13%-kal kisebb, mint eddig (normál mód: 140 → 132, 149 → 141, 151 → 144), és belül van a határokon.
- **Kalibráció:** a tíz dolgozós kalibrációs futásban egy pete különbség most kerekítésnek számít (kevesebb a pete).
- **Napszak:** éjszaka is hűvösebb a fészek, ezért a „napszak kikapcsolva” teszt már nem várhat lépésről lépésre azonos éjszakát és nappalt.
- **Télen a kolónia nem gyűjt.** A téli készletre és a telelőkamrára az M4-03 téli tennivalói épülnek.
- **Az M4-02b-re vár:** a legmelegebb kamrába gyűlés és a levéltetvek tojásos telelése. Addig a tetvek télen is adnak mézharmatot, de a hangyák nem mennek ki érte.
