# ADR-0031: Fiókák kohorszokban, petézés sok tényezőből, hőfüggő fejlődés

- **Állapot:** Elfogadva (M2-01)
- **Dátum:** 2026-12-14

## Kontextus

Az M2-01 hozza a kolónia életciklusát: a királynő petéz, a peték lárvává, bábbá, végül névvel ellátott dolgozóvá fejlődnek. A PLAN szerint normál módban petétől dolgozóig 2–3 valós nap telik el, és az ARCHITECTURE már rögzítette, hogy a fiókák kohorszokban élnek, nem egyedenként.

A tulajdonos döntése a petézésről: állandó, lassú petézés, amely a létszámmal nő, de nem egyszerű szorzással. Függjön a fehérjétől és minden mástól is, ahogy a valóságban.

Az alapértelmezések, amelyeket a tulajdonos elfogadott:

- saját királynőmodell szárnycsonkokkal, nagy potrohhal és `lay` klippel;
- pete-, lárva- és bábkellék, szakaszonként egy kupacban;
- a dajkálás és a fiókák áthordása az M2-02-ben jön.

Ezekben kellett dönteni:

1. Miből áll a petézés üteme, és hogyan marad lépésméret-független?
2. Hogyan függ a fejlődés a hőmérséklettől, és mit esznek a lárvák?
3. Hogyan lesz egy bábból élő, dolgozó hangya, ha a munka tömbjei rögzített méretűek?
4. Mit lát a játékos, és mit ment a mentés?

## Döntés

- **`Brood` (`domain/colony`):** legfeljebb 128 kohorsz, mindegyik szakasszal (pete, lárva, báb), darabszámmal, előrehaladással (0–1) és kezdési idővel.
  - Az egy napon (24 biológiai óra) belül lerakott peték egy kohorszba kerülnek.
  - A `layCredit` a petézés tört részét viszi tovább, így sok rövid lépés ugyanannyit rak le, mint egy hosszú.
  - A mentésben a `world.colony.brood` tartja (11-es séma). A régebbi mentés üres fiókával töltődik be (`v10ToV11`).
- **`QueenLaying` (petézés):** a napi peteszám kilenc tényező szorzata.
  - **Létszám:** `2 + 38 × dolgozók / (dolgozók + 200)`. Kis kolóniában 2–4 pete naponta (Teggers és mtsai. 2021), nagyban legfeljebb 40.
  - **Kor:** az első évben a királynő 30%-ról teljes petézésre áll be, tíz év után csökken, 25 évesen a 40%-án áll meg.
  - **Készletek:** fehérje (üresen 0, 50 felett 1), cukor és víz (üresen 0,4, 30 felett 1).
  - **Fiókakamra:** a páratartalom (üresen 0,3, 50 felett 1) és a meleg a `ThermalResponse` szerint.
  - **Dajkák terhe:** pete és lárva dolgozónként. 4-nél fele, felette négyzetesen csökken.
  - **Hely:** a `COLONY_LIMITS` 300 hangyájának 80%-ától (felnőttek és fiókák együtt) egyenletesen nullára csökken.
  - A tényezők és az eredmény a debug panel „Fiókák” csoportjában látszanak. Az évszak az M4-gyel jön.
- **`ThermalResponse` és a fiókakamra hőmérséklete:**
  - A fejlődés üteme a 24 °C-os referenciához képest: 10 °C alatt 0, 30 °C-ig egyenletesen nő, 36 °C-on nullára esik (Kipyatkov és Lopatina 2015).
  - A kamra hőmérséklete az M4-ig (talajhőmérséklet) az időjárásból jön: derült 23, borult 21, eső 19, szárazság 25, kánikula 28 °C.
- **`BroodDevelopment` (fejlődés):**
  - A szakaszok 24 °C-on: pete 12, lárva 18, báb 14 nap. Petétől dolgozóig ez 44 biológiai nap.
  - A lárva naponta 0,025 mg fehérjét és 0,02 mg cukrot eszik a készletből, a **fejlődéséhez mérten**: a hideg lárva lassabban nő és lassabban is eszik. Így egy lárva útja ugyanannyi élelembe kerül, akármilyen meleg van, és az eredmény nem függ a lépésmérettől.
  - Ha a készlet kevés, a lárvák csak annyit fejlődnek, amennyit ettek (`fed`).
  - A szakaszát egy lépés közben befejező kohorsz a maradék idővel a következő szakaszban folytatja.
  - A kész bábból a `Hatchery` csinál dolgozót: a kolónia következő azonosítójával, a seedelt névfolyam szabad nevével és egy `AntHatched` eseménnyel. Ha nincs hely, a báb vár.
  - A szabályok sorrendje: `Metabolism`, `Hydration`, `Spoilage`, `QueenLaying`, `BroodDevelopment`.
- **A munka növekedése:**
  - Az `AntAgents`, a `Locomotion` és a `RouteFollower` tömbjei a `COLONY_LIMITS` méretére (vagy a nagyobb induló kolóniára) előre lefoglaltak. A `count` a használt rész.
  - Az `AgentLabor` minden lépés elején átveszi az új hangyákat. Az új dolgozó a királynő kamrájában, a fiókák mellett kezd, és a következő döntéstől dolgozik.
  - Így a tick útján nincs foglalás, és a pillanatkép puffere is elég.
- **Nézet:**
  - A királynő saját modellel, saját tömegben rajzolódik a szeletben: a dolgozók tömege a 0-s kasztméretű királynőt kihagyja, és fordítva. A kijelölés a nézet tömegei közül a mutatóhoz legközelebbi hangyát választja.
  - A petézés után 4,8 szimulált másodpercig a királynő a `lay` klipet játssza; a dolgozó modellje ehelyett áll (`idle`).
  - A `BroodView` a port `Brood` lekérdezéséből szakaszonként egy kupacot rak a fiókakamra aljára: a peték, a lárvák és a bábok a kamra közepétől balra, középen és jobbra vannak, a vágott felület közelében. A padló magassága a fészek voxeleiből jön.
  - Egy-egy kupac egyetlen háló. Csak akkor épül újra, ha a darabszám változik, vagy egy lárvakohorsz a fejlődésében újabb tizedhez ér. A lárva a fejlődésével nő (a kifejlett méret felétől).
  - A teli kupac dombbá nő. A HUD-on egy sor mutatja a létszámot és a fiókákat.
- **Debug:**
  - A `DebugAddBrood` parancs 1–100 petét, lárvát vagy bábot ad egy új kohorszba; a panelen +5 pete, +5 lárva, +5 báb.
  - A panel a fiókákat, a felnőttek számát a határhoz képest, a petézést a tényezőivel, a kamra melegét és a lárvák ellátottságát mutatja.

## Következmények

- A kolónia magától nő: a Kolónia fázis normál tempójában (×20) egy pete kb. 2,4 valós nap alatt lesz dolgozó. Ezt egy forgatókönyvteszt méri a valódi időjárás-lánccal, 2,35–2,67 nap között.
- A lárvák fehérjeigénye nagyobb, mint a felnőtteké, ezért a fehérjejelző a fiókák számával együtt esik. Ez szándékos: a fehérje a petézés fő fékje, és a játékosnak a rovar etetése így válik fontossá.
- A dajkálás (lárva- és királynőetetés), a fiókák áthordása nedvesebb vagy szárazabb kamrába és a kor szerinti munkamegosztás az M2-02-ben épül erre. A lárvák ellátottsága akkor a dajkák munkájától is függ majd.
- A `COLONY_LIMITS` 300 hangyája ideiglenes; az M2-07 teszi a játék saját létszámszabályozásává.
- A távolléti számítás (M2-05) ugyanezeket a szabályokat futtatja; a kikelt hangyákat ott is a munka veszi át.

## Elvetett lehetőségek

- **Egyedi fiókák:** minden pete külön objektum lenne. Sok száz fiókánál ez feleslegesen drága, és a kohorsz ugyanazt a viselkedést adja.
- **A petézés a létszám egyszerű szorzata:** a tulajdonos kifejezetten nem ezt kérte, és a valóságban sem így működik.
- **A lárva étele idő szerint:** hidegben a lassan fejlődő lárva több élelmet enne meg ugyanazon az úton, és a hosszú lépések eltérnének a rövidektől.
- **A hangyák tömbjeinek átméretezése kikeléskor:** foglalás a tick útján, és minden tömbre hivatkozó nézetet újra kellene kötni.
- **A királynő a dolgozó modelljével, 1,6-szoros méretben:** ez volt az ideiglenes megoldás. A saját modell potroha és `lay` klipje olvashatóbb, és a valóságban is ez a különbség.
