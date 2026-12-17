# ADR-0081: Telelés a legmelegebb kamrában és levéltetűtojások

- **Állapot:** Elfogadva (M4-02b)
- **Dátum:** 2026-12-17

## Kontextus

Az M4-02 ([ADR-0080](0080-talajho-es-teleles.md)) óta a fészek télen kihűl: a fiókák megállnak, a kolónia keveset eszik és lassabban öregszik. Két dolog maradt ki belőle:

- a dolgozók télen is ott pihennek, ahol nyáron, nem húzódnak össze a legmelegebb kamrában;
- a levéltetvek télen is élnek, és mézharmatot adnak.

A tulajdonos döntései (2026-12-17):

- **Kik gyűlnek:** csak azok a dolgozók, akiknek nincs dolguk.
- **Mikor:** ha a fészek 10 °C alá hűl, vagyis amikor a fiókák fejlődése és a petézés is megáll.
- **Zsúfoltság:** a túlzsúfolt telelőkamrában rosszabbul telelnek.
- **Hova:** ha van kiásott, telelőnek jelölt kamra, oda (több közül a melegebbe); ha nincs, a legmelegebb kamrába.
- **Mit lát a játékos:**
  - egyszer egy hírsort a tél elején és végén;
  - egy krónikasort;
  - a kamralapon a jelölést: „Itt telel a kolónia.”
- **Levéltetvek:**
  - a levegő hőmérséklete dönt, óráról órára;
  - a hidegben a telep tojásokká lesz, a meleg tavasz kikelti őket;
  - élőben és távollétben ugyanúgy;
  - a tavaszi telep nagysága az őszi telepétől függ.
- **Tetűtojások a fészekben:** a hangyák behordják őket, de ez később, külön lépésben jön (M4-02c).
- **A tojások a kertben:**
  - apró fekete pöttyök a növényen;
  - a számuk a növény lapján;
  - egy hírsor ősszel és tavasszal.
- **Növénylap:** menet közben derült ki, hogy a növényeknek még nincs lapjuk. A tulajdonos új, kis növénylapot választott: a pitypangra kattintva megmutatja a levéltetveket, a mézharmatot és télen a tojásokat.

## Döntés

### Évszakos talajhő

A `seasonSoilC` a talajhőnek csak az évi hulláma, napi hullám és időjárás nélkül. A `SoilOf.seasonSoilAt` adja ki.

- Így egy év alatt csak kétszer lépi át a 10 °C-ot, és nem kapcsolgat napról napra.
- 10 cm mélyen a tél kb. november 2-tól április 7-ig tart.
- A `soilTemperatureC` erre épül, értéke nem változott.

### Telelőkamra

A `ChamberWarmth` két új értéket ad:

- `winterC`: a kamrák legmelegebb évszakos talajhője;
- `winterZone`: a telelőnek jelölt kamrák közül a melegebb, ha van ilyen; különben a legmelegebb kamra.

A `WinterQuarters` (`domain/climate`) dolga:

- Gazdasági lépésenként (1 s) beállítja a `Colony.winterZone`-t és a `Colony.winterRoom`-ot. Ezek nem kerülnek a mentésbe, mert a talajhőből mindig újra kijönnek.
- **Tél van,** ha `winterC` 10 °C alatt van. A határ a `COLD_BALANCE.winter.belowC`.
- **Hely a kamrában:** üreg térfogata ÷ 60 mm³. Ugyanez a szám adja a fészek felnőtt-helyét (`COLONY_ROOM.cavityMm3PerAnt`).
- **Események:**
  - a tél elején `WinterBegan`, a végén `WinterEnded`;
  - ha a kolónia másik kamrába költözik, szintén `WinterBegan`, `moved: true`-val;
  - a betöltés utáni első leolvasás nem szól, ezért egy mentés nem hirdeti újra a telet.
- **Zsúfoltság:** a hideg megtakarítása (a kisebb étvágy és a lassabb öregedés) csak a kamrába férő hányadra jár:

  `étvágy = 1 − (1 − hideg étvágya) × min(1, hely ÷ dolgozók)`

  Ha kétszer annyian vannak, mint ahány hely van, csak fele annyit spórolnak.

### Gyülekezés élőben

- Az `NpcBrain` a dolog nélküli dolgozót a telelőkamra pontjára küldi (`LaborPlaces.chambers`), nem a szokásos pihenőhelyre.
- A `Lounging` télen végig szendergést mutat.
- A munkát kapó hangyák dolgoznak tovább, mert a döntés szerint csak a dolog nélküliek gyűlnek.
- Távollétben nincs kinek mozognia; a zsúfoltság ott is ugyanígy számít, mert a `RuleSystem` mindkét úton ugyanazt a `WinterQuarters`-t hívja.

### Levéltetvek télen

Az `AphidCold` (`domain/world`) intézi. Az `AphidSystem` évszakokkal minden kerti órát külön lép, a levegő órás hőmérsékletével (`SeasonClock.airAt`). Ugyanez fut élőben, betöltés után és távollétben; az időjárás-előzményen túli órák derültnek számítanak, mint eddig.

| Mi | Szabály | Szám |
| --- | --- | --- |
| Növekedés és mézharmat | a levegő szerint, lineárisan | 5 °C alatt 0, 12 °C-tól teljes |
| Pusztulás és tojásrakás | nyárközéptől február végéig (172. naptól az 59. napig), minden 10 °C alatti órában | napi 1 (e-alapú ráta), minden elpusztult tetű 0,5 tojást hagy |
| Kihalás | ha 0,5-nél kevesebb tetű marad | a létszám 0, csak a tojások maradnak (`AphidEggsLaid`) |
| Kikelés | márciustól nyárközépig az első 12 °C fölötti órában | a tojások fele, de legalább 2 tetű (`AphidsHatched`) |

- Az év két fele azért kell, hogy egy enyhe őszi nap ne keltse ki a frissen rakott tojásokat, és egy hideg tavaszi éjszaka ne rakasson újakat.
- A tavaszi telep így az őszi telep nagyságát követi.

### Mentés: 46-os séma

- A `world.aphids[].eggs` a telelő tojások száma.
- A `V45_TO_V46` minden telepnek 0 tojást ír.
- A telep létszáma 0 is lehet, de csak akkor, ha van tojása.
- Az állapot-hashbe a tojás csak akkor kerül, ha több mint 0.
- Új aranymentés: `v46` (november végi kert, tojással).

### Kijelzés

- **Hírsor:** a `SeasonNewsPresenter` egyszerre egy sort mutat a HUD hírei között (`SeasonNotice`):
  - „Hideg lett a fészekben…” és a tavaszi párja;
  - a tetvek tojásai ősszel, a kikelés tavasszal;
  - több növény ugyanazon eseményéből csak egy sor lesz, és magától elhalványul.
- **Krónika:** `winterBegan` és `winterEnded` sor az évszakok között, saját rajzzal.
- **Kamralap:**
  - „Itt telel a kolónia.”;
  - „Telelők: n / hely”;
  - túlzsúfoltságnál egy figyelmeztető sor.
- **Növénylap** (`PlantController`, `PlantPresenter`, `PlantCard`, `PlantPointer`):
  - a pitypangra kattintva nyílik, Esc zárja;
  - mutatja a tetvek számát, a váró mézharmatot és a telelő tojásokat;
  - amit még egy felderítő sem látott, azt nem árulja el (MS-04).
- **Tojások a 3D-ben:** az `AphidEggView` apró fekete golyókat rajzol oda, ahol a tetvek ültek; tojásonként egyet, ismert növényen, egy rajzolási hívással.

### Saját döntéseim

- a levéltetvek összes száma a fenti táblázatban;
- hogy a telet az évszakos (napi hullám nélküli) talajhő dönti el;
- hogy a hely a meglévő 60 mm³-es felnőtt-helyből jön;
- a hírsor 45 másodperce (a távozók hírsoráé).

## Forrás

- A *Lasius niger* télen a fészek mélyén, sűrűn összehúzódva, nyugalomban telel (Seifert: *The Ants of Central and North Europe*, 2018). A zsúfoltság rontó hatása becslés.
- A levéltetvek többsége (például az *Aphis fabae*) ősszel ivaros nemzedéket hoz, és tojásként telel; a tojások tavasszal kelnek, a fejlődési küszöb kb. 4–6 °C (Dixon: *Aphid Ecology*, 1998). A számok becslések.
- A fekete kertihangya behordja a tetűtojásokat a fészekbe, és ott gondozza őket. Ez az M4-02c lépés lesz.

## Egyszerűsítések

- A tetvek a pitypangon telelnek, nem egy fás gazdanövényen.
- A tojások télen nem fogynak (nincs ragadozó, gomba vagy fagy); az elvesztett rész a kikelés felében van benne.
- Egy télen indított, friss kert élő tetvekkel kezd, és a hidegben fogynak tojásokká.
- A kerti évben a hideg órák valós (fali) időben telnek, ezért egy gyorsított ősz alatt a telep lassabban hal ki, mint valós naptárral.

## Következmények

- **Nyári egyensúly:** nem változott. A `pnpm balance` 7. napi létszámai ugyanazok, mint a main ágon: normál módban 132, 141 és 144, gyerekmódban 188, 205 és 215. Nyáron az órás levegő a 12 °C-os határ felett marad.
- **Teljesítmény:**
  - Évszakokkal az `AphidSystem` óránként lép, a távollét hosszával arányosan: három nap 72 lépés növényenként.
  - A tojásokat csak a telep változásakor rajzolja újra.
- **E2E:** öt régebbi e2e teszt a main ágon is elbukik: directives, guards, squads és a két hunt. Nem ez a lépés okozza; külön javításra vár.
