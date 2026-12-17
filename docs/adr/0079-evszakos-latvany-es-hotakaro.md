# ADR-0079: Évszakos látvány és hótakaró

- **Állapot:** Elfogadva (M4-01b)
- **Dátum:** 2026-12-17

## Kontextus

Az M4-01 ([ADR-0078](0078-naptar-evszakok-es-kerti-ev.md)) adta az évet: a naptárat, az évszakot, a léghőmérsékletet és a havazást. A kert viszont még mindig nyáriként látszott. Az [ADR-0074](0074-hangyaev-evszakok-elore-es-az-elemzes-iranyai.md) óta tudjuk, hogy az évszakos látványhoz évszakos színszűrő és aranyóra is tartozik. A [docs/ASSETS.md](../ASSETS.md) évszakos palettasorokat, valamint dér- és hóréteget tervezett.

A tulajdonos döntései (2026-12-17):

- a hó a talajon **modellbeli hóvastagság**: havazáskor nő, fagypont felett lassan elolvad; ugyanaz élőben és távollétben, és a mentésbe kerül (a beázó olvadékvíz az M4-04);
- **dér hideg hajnalokon**, ha éjjel 0 °C körül vagy alatta van; napkeltével felszárad;
- a növények **csak a színüket váltják**, a modellek maradnak;
- a színszűrő **enyhe**: a hangyák és az élelem jól olvashatók maradnak;
- az évszakok **napról napra keverednek**, nem egyszerre váltanak;
- **aranyóra**: napkelte és napnyugta körül meleg fény és hosszabb árnyék, télen rövidebb és halványabb;
- a hó a **fészekszeletben** is látszik, vékony fehér sávként a tetején;
- a hó **már most lassítja a kinti járást**.

## Döntés

- **Hóvastagság** (`domain/climate/SnowCover.ts`, a `Moisture` része, `world.moisture.snowMm`):
  - A `ClimateSystem` a nedvességgel együtt tízperces résenként lépteti, a rés időjárásával és a rés közepének léghőmérsékletével. Így a hosszú lépés és az élő játék ugyanazokat a réseket dolgozza fel (teszt).
  - A levegőt a `SeasonClock.airAt` adja (az új `AirOf` interfész; évszakok nélkül `ALWAYS_SUMMER`, 20 °C).
  - Számok (`MOISTURE_BALANCE.snow`): havazáskor 8 mm óránként (egy négyórás havazás kb. 3 cm), legfeljebb 20 cm. Olvadás: 1,2 mm fokonként és óránként fagypont felett, esőben plusz 4 mm óránként. Két-három fok mellett kb. egy nap alatt olvad el.
- **Lassítás:** a hangyák kint a hó mélységével arányosan lassabban járnak, 3 cm-től a tempójuk 45%-ával (`snowPace`).
  - Élőben a `BrainContext.outdoorPace` adja: az `NpcBrain` a fészken kívül ezt használja, nem a `pace`-t.
  - Távollétben az `AwayStep.outdoorPace`: a gyűjtő-, a fejő- és a takarítóutakra hat, az ásásra nem.
- **Mentés:** 44-es séma. A `V43_TO_V44` minden régi kertnek 0 mm havat ad.
- **Lekérdezés:** a `MoistureInfo.snowMm` (az interfész a `queries/MoistureInfo.ts`-be költözött), és a `SeasonInfo.yearDay`: az év napja a nap törtrészével, a folyamatos keveréshez.
- **Látvány** (`view3d`):
  - `seasonLook.ts`, tiszta függvények:
    - négy kulcs az évszakok közepén (január 16., április 15., július 16., október 16.), napról napra simán keverve, az év fordulóján is. Egy kulcs: a növények zöldjének célszíne és aránya, a fény színezése és az aranyóra ereje;
    - `frostOf`: a harmat 3 °C alatt dérré fagy, −1 °C-ra teljesen; kemény fagyban (−1 °C alatt) egész nap halvány zúzmara marad;
    - `snowCoverOf`: 12 mm-re fehér a talaj.
  - `SeasonLook` (`gfx`): néhány uniform, amelyen a talaj, a fű és a kert kellékei (kövek, levelek, növények) osztoznak.
    - A **zöldek** a színárnyalat szerint fordulnak: ahol a zöld erősebb a vörösnél és a kéknél, ott a szín az évszak zöldje felé keveredik, a fényessége marad.
    - A **dér** a felfelé néző felületeket sápasztja, a **hó** fehérre fedi őket (a normális szerint).
    - A fűszálak tövét a hó betemeti, a csúcsuk kilátszik.
    - A kellékek anyaga a paletta anyagának évszakos másolata (`dress`). Az élelem, a levéltetvek és a hangyák anyaga változatlan, hogy olvashatók maradjanak.
  - **Színszűrő és aranyóra** a fényben (`gardenDaylight`, `SeasonGrade`):
    - a nap, az égbolt, a talaj fénye és a köd enyhe évszakos színezést kap (±3–6%);
    - az aranyóra a napmagasság −2° és 16° közötti sávjában (csúcs 5°-nál) melegíti a napfényt, az égboltot és a ködöt. Ereje nyáron 1, télen 0,55, borult időben kisebb.
  - **Hulló hó:** a `WeatherView` második rétege rövid, fehér, lassan hulló és ingó pelyhekkel (3200 pehely, egy rajzolás, csak havazáskor).
  - **Szelet:** a `SoilMaterial` a szelet tetején 4 mm-es fehér sávot fest a hó takarásával arányosan.

**Saját döntéseim**, amikről a tulajdonost nem kérdeztük:

- a hó és a lassítás számai;
- a palettasorok helyett **árnyalat szerinti zöldfordítás** a shaderben. Nem kell hozzá új palettasor a Blender-pipeline-ban, és a fű, a talaj és a kellékek ugyanazt kapják;
- a színszűrő a **fényben** van, nem külön utóeffekt-menetben (LUT): olcsóbb, és nem kell hozzá a `PostPipeline`; a hatása enyhe;
- a négy kulcs színei, a dér és a hó küszöbei;
- hogy az élelem és a levéltetvek nem kapnak évszakos színt és havat.

## Forrás

- A friss hó vízegyenértéke kb. a tizede; a hóolvadás „fok-nap” modellje (kb. 3–5 mm víz fokonként és naponta) itt mélységre átszámolva. Becslés, kerekítve.
- A hangyák hóban alig mozognak. A valódi ok a hideg (ez az M4-02); a lassítás most a hó mélységét veszi figyelembe.

**Egyszerűsítés:**

- A hó nem ad vizet a talajnak, és nem szigetel (M4-02, M4-04).
- A hó egyenletesen fedi a kertet: kövek alatt, fű között és a bolyon is ugyanannyi.
- A növények nem hullatják a levelüket, és nem száradnak el (később, külön modellváltozatokkal).

## Következmények

- Az M4-01 krónikasora és időjárása most látható is: a kert havas, a fű ősszel sárgul.
- A tél most már lassítja a kolónia kinti munkáját. Egy-két napos olvadásig a gyűjtés lassabb, ezért a téli élelem még kevesebb.
- Az [ADR-0078](0078-naptar-evszakok-es-kerti-ev.md) egyszerűsítései közül a „hó nem marad meg a talajon” már nem áll: a hó megmarad, és fagypont felett olvad.
- A [docs/ASSETS.md](../ASSETS.md) tervezett palettasorai helyett a shader fordítja a zöldeket; a 9–15. palettasor továbbra is tartalék.
