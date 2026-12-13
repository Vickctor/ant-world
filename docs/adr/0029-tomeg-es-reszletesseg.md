# ADR-0029: Cellafoglaltság kitéréssel és sorra kerüléssel, részletességi szint a rajzolt méret szerint

- **Állapot:** Elfogadva (M1-11)
- **Dátum:** 2026-12-13

## Kontextus

Az MVP kb. 300 élő hangyára méretezett. Eddig a hangyák egymáson át jártak, és mind a legrészletesebb modellel rajzolódtak (300 × 1436 háromszög, kb. 430 ezer; a keret 200 ezer). Az ARCHITECTURE már rögzítette az irányt:

- cellánként legfeljebb 2 hangya;
- jobbra tartás, ha a következő cella tele van;
- várakozás után áthaladás, hogy ne legyen holtpont.

Az ASSETS a részletességi szinteket (1400 / 350 / 100 háromszög) és a látható példányok tömörítését írta elő.

Ezekben kellett dönteni:

1. Mit számol a foglaltság, és kell-e menteni?
2. Mit tesz a hangya tele cella előtt, és mikor halad át?
3. Hogyan lesz 300 hangya a játékban, amíg nincs szaporodás?
4. Mi alapján vált szintet a rajzolás, és hogyan nem villog?

## Döntés

- **Foglaltság (`Occupancy`, `domain/nav`):**
  - Régiónként és cellánként egy számláló. A hangya abban a cellában számít, ahová éppen megy, vagy ha áll, ahol áll. A `Locomotion` tartja karban (`place`, `setTarget`, `clearTarget`, `restore`).
  - Egy cellán legfeljebb 2 hangya (`NAVIGATION.crowd.cellCapacity`). A felszíni cella 5 mm, nagyjából egy hangya széles, így két hangya még elfér egymás mellett.
  - A foglaltság a hangyák cellájából számolható, ezért a mentés nem tartja, és nincs új séma.
- **Tele cella előtt (`RouteFollower`):**
  - Ha a kiszemelt cella tele van, a hangya sorban ezeket próbálja:
    1. a mező következő celláját;
    2. egy szabad szomszédot, amely közelebb visz;
    3. egy szabad szomszédot ugyanolyan távolságra (kitérés).
  - A 2. és a 3. lépésben a hangyához képest legjobbra esőt választja (előre × fel). Ez falon és mennyezeten is jobbra tartás. A szembejövők így két sávra válnak.
  - Ha nincs szabad hely, a hangya áll.
  - A célcella sosem tele: a kamraaljzat, a bejárat (portál) és a raktár mindenkit befogad. A munkahely (az élelem pereme) a munka férőhelyeivel van korlátozva, a foglaltság ott nem számít.
- **Sorra kerülés:**
  - A beszorult hangya 1,5 másodperces ablakonként egyszer, a saját pillanatában (hangyánként aranymetszéssel eltolva) akkor is belép a tele cellába (`patienceMs`). Így senki nem vár örökké, a bejáratnál sem.
  - Az ablak a szimulációs órához kötött, nem számlálóhoz. Nincs mit menteni, és a betöltött játék lépésről lépésre ugyanúgy folytatódik.
- **300 hangya (debug):**
  - `?debug&ants=N` (legfeljebb 500) új játékot indít N dolgozóval, ugyanazzal a seeddel. A debug panel „Kolónia” csoportjában négy gomb van: 12, 50, 150, 300.
  - Futás közben a létszám nem nő: a hangyák tömbjei a kolóniához méreteződnek. A kolónia a fiókák kikelésével nő majd (M2-01), és ahhoz kell a növekvő tárolás.
- **Részletességi szint (`CrowdLod`):**
  - A rajzolt hossz szerint vált (képpontban, nem mm-ben, így a felbontás és a látószög is számít):
    - 60 px felett a teljes modell;
    - 18 és 60 px között a középső;
    - 18 px alatt a legegyszerűbb.
  - 15% hiszterézis: a hangya csak akkor vált, ha a határon ennyivel túljutott. Ehhez hangyánként megjegyzi az előző szintet. A frissen látótérbe kerülő hangya rögtön a méretének megfelelő szintet kapja.
  - Szintenként egy rajzolási hívás (régiónként legfeljebb 3, és 3 a cipelt falatoknak). A legegyszerűbb szint nem vet árnyékot: néhány képpontnyi hangya árnyéka még kisebb.
- **Csak a látható hangyák (tömörítés):**
  - A `SnapshotCrowdWriter` szintenként elölről tölti a puffert, és kihagyja a látógúlán kívülieket (4 mm ráhagyással, mert a hangya kilóg a középpontjából). A rajzolt példányszám a látható hangyák száma.
  - Az animációjuk közben is megy, így a visszatérő hangya ott tart a klipjében, ahol kell.
  - A kiválasztás minden szinten keres, és a mutatóhoz legközelebbit adja.
  - A mérőjelenet (`?spike`) változatlanul egy szinttel rajzol.

## Következmények

- **Mért háromszögszámok** a fejlesztői gépen, 300 dolgozóval:
  - a kert áttekintő nézetében 43 kint lévő hangya, mind a legegyszerűbb szinten: 5,2 ezer háromszög;
  - közepes nagyításnál a 44-ből 15 látszik: 4,1 ezer;
  - a teljes fészekszeletben 259 hangya: 31 ezer, ráközelítve 47 ezer.
  - Ugyanez a részletes modellel 60–370 ezer lett volna.
- **Szimuláció:** 300 hangyával, ×8-as sebességen képkockánként átlagosan 0,3 ms, csúcsban 0,8 ms (a keret 1,5 ms).
- **Forgatókönyvteszt:** 10 perc 300 hangyával; a leghosszabb beszorulás 3 s volt. Sorra kerülés nélkül egy hangya 599 s-ig állt egy helyben: a teszt ezt a hibát fogja meg.
- A hangyák útja kicsit más, mint eddig (kitérnek). A meglévő forgatókönyvek és az arany mentések változatlanul zöldek, mert a foglaltság nincs a mentésben, és 12 hangyánál ritkán telik meg cella.
- A rajzolási hívások száma régiónként 2-ről legfeljebb 6-ra nő. A keret (≤ 50–60) bőven elég; az árnyékmenet a legegyszerűbb szintet kihagyja.
- A szintek határai nézeti állandók (`GameScene`). Ha a gyenge gépen mérünk (M5-05), a `PerfGovernor` ezeket is tolhatja.
- A futás közbeni növekedés (M2-01) a hangyatömbök kapacitásával jön; addig a nagy kolónia csak új játékként indítható.

## Elvetett lehetőségek

- **Hangyánkénti várakozásszámláló:** egyszerűbb, de menteni kellene (10-es séma, migráció), különben a betöltött játék eltérne, ha mentéskor valaki épp vár. A szimulációs órához kötött ablak ugyanazt adja állapot nélkül.
- **Foglalás az egész útvonalra vagy sorban állás cellánként:** pontosabb, de 300 hangyánál drága, és a kitérés a mért helyzetekben elég.
- **Szint a kamera távolsága szerint, mm-ben:** a látószög és a felbontás változásával ugyanaz a távolság más rajzolt méretet ad. A képpont a valódi mérce.
- **Egy közös puffer szintenként tartományokkal:** a three.js nem ad kezdő példányt a rajzoláshoz, így külön puffer kell szintenként (300 hangyánál 3 × 14 KB).
- **Futás közbeni létszámnövelés debug-paranccsal:** a hangyatömbök átméretezése vagy előre lefoglalt kapacitás kellene hozzá. Ez a szaporodás feladata (M2-01), nem egy debug gombé.
- **Kiválogatás a GPU-n (compute):** 300 hangyánál a CPU-n egy képkocka töredéke, és WebGL 2-n nem is volna meg.
