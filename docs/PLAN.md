# Hangyavilág – játékterv

2026-12-12 · Viktor

## Összefoglaló

A Hangyavilág egy asztali böngészőre szánt, telepíthető PWA játék: valós időben gondozott, aranyos low-poly 3D hangyakolónia, amelyben a játékos egy hangyát irányítva szabadon áshat is. Magyar nyelvű, erős ismeretterjesztő réteggel. Hobbi- és tanulóprojekt; a kódot teljes egészében Claude írja, a Blender-modelleket te készíted.

| Kérdés | Döntés |
| --- | --- |
| Műfaj | Virtuális játék (Tamagotchi + kolóniaépítő) |
| Közönség | Gyerekek, casual játékosok, hangyatartó hobbisták |
| Korosztály | 3–6 évestől felfelé; a szövegek nem gyerekesek, de érthetők és érdekesek |
| Időkezelés | Valós idő, a játék zárva is telik; a nappal–éjszaka ciklus a valódi napszakot követi |
| Elhanyagolás | Állítható nehézség: gyerekmód (nincs halál) és realisztikus mód |
| Gondozás | Akciógombokkal (etetés, itatás, takarítás) |
| Tartalom | Gondozás, kolónianövekedés, farmbővítés, több faj |
| Kolóniák száma | Egy kolónia, egy mentés; a több kolónia később bővíthető |
| Hangya-mód | Felfedezés, feladatok végzése, szabad ásás, beomlás és visszaépítés |
| Grafika | Valós idejű 3D, aranyos low-poly, Blenderből glTF-ben |
| Zene | Nyugodt, lassú háttérzene és halk környezeti hangok, szabad felhasználású (CC0) forrásból |
| Farm | Homokos üvegfarm és modern formikárium is, választható |
| Platform | Asztali böngésző elsőként (billentyűzet + egér) |
| Bemenet | Billentyűzet és egér, a hangya-módban kattintásos irányítás is; játékvezérlő később, a bemeneti réteg erre előkészítve |
| Stack | React + React Three Fiber + Vite, TypeScript |
| Mentés | Helyben (IndexedDB), később felhő |
| Értesítések | Később, nem az MVP része |
| Futtatás | Az MVP helyben fut, később a viklab.hu alatt |
| Nyelv | Magyar |

## Játékmenet

A fő kör: belépsz, megnézed a kolónia állapotát, gombokkal ellátod, aztán hangyaként bemész dolgozni vagy ásni. A jutalom a kolónia növekedése és új farmrészek.

### Szükségletek

A kolóniának négy mért állapota van, 0–100 skálán. Ezek a valódi hangyatartás alapjait követik, egyszerűsítve.

| Állapot | Mivel javul | Mi rontja |
| --- | --- | --- |
| Cukor (energia) | Méz, cukorvíz gomb | Idő, dolgozók száma |
| Fehérje | Rovar (tücsök, lisztkukac) gomb | Idő, lárvák száma (ők eszik) |
| Páratartalom / víz | Itatás, fészek nedvesítése | Idő, hőség; túl sok víz penészt hoz |
| Tisztaság | Takarítás gomb, szemét kihordása hangyaként | Ételmaradék, elhullott hangyák |

A túletetés is hiba: a maradék rothad és penészt okoz. Ez tanítja, hogy kevés, gyakori etetés a jó.

### Valós idejű idő

- A játék minden megnyitáskor kiszámolja, mennyi idő telt el, és lépésenként (pl. 5 perces lépésekben) lefuttatja a szimulációt.
- A lefutott időt nehézségtől függően korlátozzuk (pl. gyerekmódban legfeljebb 24 órát számol), így egy hosszabb szünet nem végzetes.
- Megnyitáskor egy „Amíg távol voltál…” összefoglaló mutatja, mi történt: kikelt lárvák, elfogyott étel, penészfolt.
- Nappal–éjszaka ciklus: a szoba fénye a gép órája szerinti napszakot követi, éjjel a hangyák lassabbak és többet pihennek a fészekben. Ezt egy `DayCycle` osztály számolja a `GameClock`-ból.

### Nehézségi módok

|  | Gyerekmód | Normál | Realisztikus |
| --- | --- | --- | --- |
| Hangyák elpusztulhatnak | Nem, csak szomorúak és lassulnak | Igen, lassan | Igen |
| Fogyás sebessége | Nagyon lassú | Közepes | A valósághoz közeli |
| Távollét korlátja | 24 óra | 3 nap | Nincs |
| Kolónia kihalhat | Nem | Csak a királynő halálával | Igen |

### Kolónia növekedése

- Életciklus: királynő → pete → lárva → báb → dolgozó. A valóságban ez hetekig tart; a játékban fajtól függően órákra-napokra gyorsítjuk.
- A királynő petéket rak, ha jól van ellátva. A lárvák fehérjét igényelnek, a dolgozók cukrot.
- Kasztok: dolgozó, nagyobb fajoknál katona (major), később szárnyas ivaros egyedek nászrepüléses eseménnyel.
- A kolónia mérete mérföldköveket nyit meg: új kamrák, új fajok, új dekorációk.

### Fajok

| Faj | Nehézség | Különlegesség |
| --- | --- | --- |
| Lasius niger (fekete kerti hangya) | Kezdő | Gyorsan nő, toleráns; ez az első faj |
| Messor (aratóhangya) | Közepes | Magokat gyűjt és tárol, kevesebb fehérje kell |
| Camponotus (lóhangya) | Haladó | Nagy, lassan nő, major kaszt, fában fészkel |

Később bővíthető (pl. Formica, Pheidole). Minden faj saját adatlapot kap.

### Farmbővítés és jutalmak

- Pénznem: „mézcsepp”, amit gondozásért, feladatokért és mérföldkövekért kapsz.
- Ebből vehetsz új farmmodult (második üvegfarm, formikárium-kamra, aréna), dekorációt (kövek, növények, gyökerek) és új fajt.
- A kétféle farm: klasszikus homokos üvegfarm és modern formikárium. Mindkettő ugyanarra a szimulációra épül, csak a látvány és az ásható anyag más.

### Események

Ritka, kezelhető helyzetek: penészfolt, atka, egy hangya kiszökik az arénából, hőség. Mindegyikhez van egyértelmű teendő gombbal vagy hangyaként.

## Hangya-mód

A játékos egy gombbal átvált a farm külső nézetéről egy saját hangya hátmögötti kamerájára. Ez a játék leglátványosabb és technikailag legnehezebb része, ezért lépcsőzetesen épül.

### Irányítás és kamera

- WASD mozgás, egérrel nézés, bal klikk ás, jobb klikk lerakás, E felvétel / interakció.
- Harmadik személyes kamera, ami a szűk járatokban nem megy bele a falba (kamera-ütközés).
- Első lépésben a hangya a járat alján jár gravitációval; később falon és mennyezeten is, a felülethez igazodva, ahogy a valódi hangyák.
- Hangulat: a járatokban félhomály, a hangya körül lágy fény; a csápok „érzékelés” gombja kiemeli a közeli ételt, lárvákat, szemetet.
- Kattintásos irányítás a kisebbeknek: ahova kattintasz, oda megy a hangya a járatokon át (útkeresés a voxelrácson). A WASD mellett a beállításokban választható.

### Feladatok

A hangyaként végzett munka ugyanazokat az állapotokat javítja, mint a gombok, csak több mézcseppet ad.

- Ételt cipel az arénából a készletkamrába.
- Etetés: lárvákhoz viszi a fehérjét, a királynőhöz a cukrot.
- Szemetet és elhullott hangyát visz a szemétdombra.
- Fiókákat (petét, lárvát, bábot) költöztet a szárazabb vagy nedvesebb kamrába.
- A többi hangya NPC: egyszerű szabályok alapján dolgoznak, és látható feromonnyomot hagynak, amit a játékos is követhet.

### Szabad ásás

- A föld kis kockákból (voxelekból) áll, de nem kockásnak látszik: a felületet simított, low-poly hálóvá alakítjuk (surface nets / marching cubes).
- A homokos üvegfarm vékony, ezért csak néhány voxel mély; így a rács kicsi és gyors. A formikáriumban a gipszkamrák fixek, ott csak a homokkal töltött bővítő modulok áshatók.
- Ásáskor a hangya földgolyót kap a szájába, amit valahol le kell raknia, ahogy a valódi hangyák. A kihordott föld kupacot képez a felszínen.
- A rács darabokban (chunk) frissül, a hálógenerálás külön szálon (Web Worker) fut, hogy ne akadjon a játék.

### Beomlás és visszaépítés

- Minden talajtípusnak van egy maximális alátámasztatlan fesztáv: laza homok kicsi, nedves homok és agyag nagyobb.
- Ásás után a játék ellenőrzi a környező voxeleket: amit nem tart semmi a fesztávon belül, az leomlik és laza földkupaccá válik.
- Előtte figyelmeztet: a mennyezet repedezik és porzik, így van idő abbahagyni.
- A beomlás elzárhat járatot vagy maga alá temethet fiókákat. Gyerekmódban senki nem sérül, csak ki kell ásni.
- Visszaépítés: a hangya földgolyókat rak le (jobb klikk), így oszlopot vagy falat építhet, és elállíthatja a javítást. Az NPC hangyák is besegítenek a közeli omladék elhordásába.
- A nedvesség számít: a túl száraz homok könnyebben omlik, ez összeköti az ásást az itatással.

### Teljesítmény

A szimuláció akár több ezer hangyát számolhat, de egyszerre legfeljebb néhány száz látszik. Ezeket egyetlen példányosított (instanced) hálóval, egyszerű animációval rajzoljuk; távolról még egyszerűbb modell jelenik meg.

## Technikai architektúra

A kód MVC felépítésű és OOP szemléletű: a modell tiszta TypeScript-osztályokból áll, a nézet csak megjelenít, a vezérlők kötik össze a kettőt. Így a játékszabályok tesztelhetők, a távollét gyorsan lefuttatható, és a grafika bármikor cserélhető.

```mermaid
flowchart TB
  UI["Nézet: React felület<br/>gombok, kijelzők, lexikon, menük"]
  SC["Nézet: 3D jelenet (R3F)<br/>farm és hangya-mód, csak megjelenít"]
  CT["Vezérlők (Controller)<br/>parancsot kapnak a nézettől, végrehajtják a modellen"]
  MD["Modell (tiszta TypeScript, OOP)<br/>Colony, Ant, Queen, Species, Farm, Needs, VoxelGrid<br/>nem tud a Reactról és a Three.js-ről"]
  EB["Eseménybusz (Observer)<br/>a modell változásait közli"]
  SR["SaveRepository<br/>IndexedDB, később felhő"]
  VW["Voxel Worker<br/>beomlás-számítás, hálógenerálás"]
  AL["AssetLoader<br/>.glb modellek, lexikon JSON"]
  IM["InputMapper<br/>billentyűzet + egér, kattintás, később gamepad"]
  AS["AudioService<br/>nyugodt zene, hangeffektek"]
  UI -- parancs --> CT
  SC -- parancs --> CT
  CT -- parancs --> MD
  MD -- esemény --> EB
  EB -- feliratkozás --> UI
  EB -- feliratkozás --> SC
  MD <--> SR
  MD <--> VW
  MD <--> AL
  IM -- játékművelet --> CT
  EB --> AS
```

A nézet sosem módosítja közvetlenül a modellt: parancsot küld egy vezérlőnek, a modell pedig eseményt jelez vissza, amire a nézet feliratkozik. A mentés, a voxel-számítás és az assetek betöltése interfészek mögött van, így például a helyi mentés később felhős mentésre cserélhető.

| Terület | Választás | Miért |
| --- | --- | --- |
| Keret | React + TypeScript + Vite | Gyors fejlesztés, jó eszközök |
| 3D | React Three Fiber + drei | Three.js React-komponensekként |
| Fizika / ütközés | Saját voxel-ütközés, szükség esetén Rapier | A hangya a voxelrácson mozog, nem kell teljes fizika |
| Állapot | Zustand | Csak a nézet saját állapotához (pl. nyitott menü); a játékállapot a modellben él |
| Mentés | IndexedDB (idb) | Nagy voxeladatot is elbír, offline |
| PWA | vite-plugin-pwa (Workbox) | Manifest, telepítés, offline gyorsítótár |
| Asset-feldolgozás | gltf-transform, gltfjsx | Tömörítés, React-komponens a .glb-ből |
| Tesztek | Vitest, Playwright | Szimulációs szabályok és a fő folyamatok |

### MVC rétegek

| Réteg | Feladata | Mit nem tehet |
| --- | --- | --- |
| Modell (`domain`) | Osztályok és játékszabályok: `Colony`, `Ant`, `Queen`, `Brood`, `Species`, `Needs`, `Farm`, `FarmModule`, `VoxelGrid`, `GameClock` | Nem importál Reactot, Three.js-t vagy böngésző-API-t |
| Vezérlő (`controllers`) | Use case-ek: `CareController`, `ColonyController`, `DigController`, `PlayerAntController`, `TimeController`, `SaveController`; parancsokat hajt végre a modellen | Nem rajzol, nem tárol saját játékállapotot |
| Nézet (`views`) | React UI és R3F 3D komponensek; megjelenít, felhasználói bemenetből parancsot küld | Nem tartalmaz játékszabályt, nem írja a modellt |
| Infrastruktúra (`infrastructure`) | Interfészek megvalósításai: `IndexedDbSaveRepository`, `VoxelWorkerClient`, `GltfAssetLoader` | A modell csak az interfészt ismeri, a megvalósítást nem |

Az összeszerelés egyetlen helyen, a `GameContainer`-ben (composition root) történik: itt jönnek létre a modellek, vezérlők és infrastruktúra-objektumok, és itt adjuk át egymásnak őket (dependency injection). A React egy `GameProvider`-en keresztül kapja meg a vezérlőket.

### Tervezési minták

| Minta | Hol | Mire jó |
| --- | --- | --- |
| Command | `FeedCommand`, `WaterCommand`, `CleanCommand`, `DigCommand`, `PlaceSoilCommand` | Minden játékosakció egy objektum: naplózható, tesztelhető, a lerakás visszavonható |
| Observer | `EventBus`, típusos események (`ColonyGrew`, `NeedsChanged`, `TunnelCollapsed`) | A modell nem tud a nézetről, mégis frissül a kép |
| Strategy | `SpeciesProfile` fajonként, `DifficultyPolicy` módonként | Új faj vagy nehézség új osztály, nem újabb if-ág |
| State | Fiókák fejlődése (pete → lárva → báb → dolgozó), NPC-hangya viselkedése (keres, cipel, ás, pihen) | Minden állapot saját osztály, átlátható átmenetekkel |
| Repository | `SaveRepository` interfész, `IndexedDbSaveRepository`, később `CloudSaveRepository` | A mentés helye cserélhető a modell érintése nélkül |
| Factory | `ColonyFactory`, `FarmModuleFactory` | Egy helyen dől el, hogyan jön létre egy új kolónia vagy farmmodul |
| Entity–komponens jelleg a 3D-ben | Kis, egycélú R3F-komponensek (`AntInstances`, `SoilChunkMesh`, `FarmFrame`) | Újrahasznosítható, külön tesztelhető nézetelemek |

### Mappaszerkezet

```
hangyavilag/
  docs/                    tervek, döntésnapló (ADR)
  assets-src/              Blender .blend forrásfájlok
  public/
    models/                exportált .glb fájlok
    icons/                 PWA ikonok
  src/
    domain/                MODELL: tiszta TS osztályok
      colony/              Colony, Queen, Ant, Brood, brood states
      needs/               Needs, NeedType
      species/             SpeciesProfile + fajonként egy osztály
      farm/                Farm, FarmModule, modultípusok
      soil/                VoxelGrid, SoilType, StabilityRules
      time/                GameClock, OfflineCatchUp
      difficulty/          DifficultyPolicy + módok
      events/              EventBus, domain események
      commands/            Command interfész + parancsok
    controllers/           VEZÉRLŐK: use case-ek
    infrastructure/        mentés, worker, asset betöltés
      persistence/
      workers/
      assets/
      input/               InputMapper, KeyboardMouseSource (később GamepadSource)
      audio/               AudioService, WebAudioService
    views/                 NÉZET
      ui/                  React UI: komponensek, oldalak
        components/        újrahasznosítható UI-elemek (Button, Meter, Card)
        screens/           képernyők (Farm, Lexikon, Beállítások)
      scene/               R3F 3D komponensek
        farm/
        ants/
        soil/
        camera/
      hooks/               useController, useDomainEvent
    content/               lexikon és szövegek (JSON), magyar nyelv
    app/                   GameContainer, GameProvider, belépési pont
  tests/
    domain/                egységtesztek a modellre
    e2e/                   Playwright
```

### Kódszabályok

- Egy osztály, egy felelősség; fájlonként egy fő osztály vagy komponens.
- A függőség iránya kötött: `views` → `controllers` → `domain`; az `infrastructure` a `domain` interfészeit valósítja meg. Ezt egy ESLint-szabály (pl. dependency-cruiser) automatikusan ellenőrzi.
- A modell állapotát csak a saját metódusai változtathatják; kívülről csak olvasható nézetet adunk ki.
- Mágikus számok helyett konfiguráció: fajadatok, időtartamok és szabályok külön konfigurációs fájlokban.
- Szigorú TypeScript (`strict`), ESLint + Prettier, minden modellosztályhoz egységteszt.
- Minden nagyobb döntés egy rövid ADR-fájlba kerül a `docs/adr` mappában.

### Bemenet, hang és bővíthetőség

- **Bemenet:** a nézet és a vezérlők nem billentyűket ismernek, hanem játékműveleteket (`Move`, `Look`, `Dig`, `PlaceSoil`, `Interact`, `Feed`, `ToggleAntMode`). Egy `InputMapper` fordítja a forrásokat műveletekké. Az MVP-ben egy `KeyboardMouseSource` van; a játékvezérlő később egy új `GamepadSource` osztály lesz, a játék többi részének módosítása nélkül.
- **Billentyűkiosztás:** konfigurációs fájlban él, így később a beállításokban átállítható.
- **Hang:** egy `AudioService` interfész mögött (`WebAudioService` megvalósítással). Külön hangerő a zenének és a hangeffekteknek; a zene alapból nyugodt, lassú, ismétlődő aláfestés.
- **Fiatal játékosok:** a felület ikonközpontú, a fontos állapotok színnel és ikonnal is látszanak, nem csak szöveggel. A felolvasás (hangalámondás) később hozzáadható az `AudioService`-en keresztül.
- **Hosztolás:** a build statikus fájlokból áll, ezért helyben (`vite preview`) és a viklab.hu alatt is ugyanúgy fut. Az alap útvonal (`base`) konfigurálható, hogy almappában is működjön.
- **Kattintásos irányítás:** egy `PointClickSource` a kattintásból `MoveTo` műveletet készít; az útvonalat a modell `Pathfinder` osztálya számolja.
- **Zene és licencek:** csak CC0 vagy azzal egyenértékű szabad licencű zene kerül be. A forrást és a licencet egy `CREDITS.md` fájl rögzíti.

### Adatmodell vázlat

- **Kolónia:** faj, királynő, dolgozók száma, fiókák listája fejlődési szakasszal, négy állapotérték, mézcsepp-egyenleg.
- **Farm:** modulok listája (típus, pozíció), modulonként voxelrács (talajtípus, nedvesség).
- **Világidő:** utolsó szimulált időpont; megnyitáskor innen számoljuk a távollétet.
- **Mentési verzió:** a mentés szerkezetének verziója, hogy a későbbi frissítések át tudják alakítani a régi mentéseket.

## Blender-folyamat kezdőknek

A modelleket te készíted Blenderben, a kód nem vár rájuk: Claude először egyszerű helyettesítő formákkal építi meg a játékot, és amikor elkészül egy modelled, a fájlnevek alapján egyszerűen lecseréljük. A talajt nem kell modellezni: azt a kód generálja, Blenderből csak színek és textúrák kellenek hozzá.

### Stílusszabályok

- Aranyos low-poly: nagy fej, nagy fényes szem, kerek potroh, vékony lábak. Hangyánként kb. 500–1500 háromszög.
- Egyetlen közös színpaletta-textúra (pl. 256×256-os színrács). A UV-pontokat a megfelelő színre teszed, így minden modell egy anyagot használ. Ez gyors és egységes.
- Fajonként csak a szín és az arányok változnak, a csontváz ugyanaz marad.

### Modellek listája

| Modell | Csontváz | Animációk | Mikorra kell |
| --- | --- | --- | --- |
| Dolgozó hangya | Igen | Állás, járás, cipelés, ásás, etetés | 1. mérföldkő |
| Királynő | Ugyanaz, nagyobb potrohhal | Állás, petezés | 2. mérföldkő |
| Pete, lárva, báb | Nem | Lárva enyhe mozgása a kódból | 2. mérföldkő |
| Ételek (mézcsepp, tücsök, mag) | Nem | – | 1. mérföldkő |
| Homokos üvegfarm kerete | Nem | – | 1. mérföldkő |
| Formikárium-modulok, aréna | Nem | – | 5. mérföldkő |
| Dekorációk (kő, gyökér, növény) | Nem | – | 5. mérföldkő |
| Asztal, szoba környezet | Nem | – | Később |

### Csontváz és animáció

- Kézzel épített, egyszerű csontváz: test, fej, két csáp (2–2 csont), rágók, hat láb (3–3 csont). A Rigify kezdőként túl bonyolult ehhez.
- Járás: háromtámaszú járás, egyszerre mindig három láb van a földön. Ez valódi hangyajárás, és animálni is ez a legkönnyebb. 24 képkockás ismétlődő ciklus.
- Minden animáció külön Action, értelmes névvel (idle, walk, carry, dig), az NLA-ban eltárolva, hogy az exportáláskor mind benne legyen.

### Exportálás

1. Apply All Transforms, a modell origója a hangya talpánál, előre néz a −Y tengely mentén (Blender-nézetben elől).
2. File → Export → glTF 2.0 (.glb), animációkkal és textúrával együtt.
3. A .glb fájlt bemásolod a projekt `assets/models` mappájába, a megbeszélt néven (pl. `ant_worker.glb`).
4. A tömörítést és a React-komponens generálását egy szkript végzi (gltf-transform, gltfjsx); ezt Claude írja meg.

### Tanulási sorrend

1. Alapok: navigálás, Edit mode, extrude, loop cut, mirror modifier.
2. Gyakorlásnak egy étel (mézcsepp, mag), aztán az üvegfarm kerete.
3. A dolgozó hangya modellje, színpaletta-UV-val.
4. Csontváz, súlyfestés, majd a járási ciklus.
5. A többi animáció, majd a királynő és a fiókák.

Low-poly karakterekhez jó kiindulópont Grant Abbitt és Imphenzia YouTube-csatornája.

## Ismeretterjesztő tartalom

A játék szabályai valódi hangyabiológián alapulnak, és ahol egyszerűsítünk, azt ki is mondjuk. Így a játék közben is tanul a gyerek, a hobbista pedig nem bosszankodik a pontatlanságokon.

- **Hangyalexikon:** fajlapok, amelyek az adott faj megszerzésekor nyílnak meg: életmód, méret, táplálák, fészek, kolóniaméret, érdekességek. Mellé egy általános rész: kasztok, életciklus, feromonok, testfelépítés.
- **„Tudtad?” kártyák:** betöltéskor, mérföldköveknél és az NPC hangyák szájából. Például: a hangyák háromtámaszú járása, a két gyomor (szociális gyomor), a szemétdomb kijelölése.
- **Hangyatartó tippek:** a gondozási mechanikákhoz kötve, pl. kevés, gyakori etetés; nedves és száraz rész a fészekben; a frissen alapított kolóniát nem szabad zavarni.
- **„A játékban gyorsítva” jelölés:** ahol a játék eltér a valóságtól (pl. a fejlődési idők), egy kis ikon mutatja a valós értéket.
- **Felelős hangyatartás:** rövid rész arról, hogy vadon élő kolóniát nem szabad kiszedni, és nem minden faj tartható. Hogy Magyarországon mely fajok védettek, azt a szöveg megírása előtt hivatalos forrásból ellenőrizni kell.

### Tartalomkészítés

- Minden tényt Claude ír meg, és mindegyikhez forrást rögzít (pl. AntWiki, szakcikkek, magyar természetvédelmi oldalak). A források a lexikonban is láthatók.
- A tartalom JSON-fájlokban él, nem a kódban, így könnyen bővíthető és javítható.
- Két nyelvi szint: egyszerű (gyerekeknek) és részletes (hobbistáknak), választható a beállításokban.

## Ütemterv

A munka hét mérföldkőben halad, mindegyik végén játszható állapottal. Az MVP az M0–M2: gondozható, valós időben élő kolónia mentéssel, még hangya-mód és ásás nélkül. Dátumot nem rendelünk hozzá, mert hobbiprojekt.

```mermaid
flowchart LR
  M0["M0 · Projektalap<br/>Vite, TS, R3F, PWA<br/>MVC-váz, EventBus, Command, tesztek<br/><i>Blender: alapok</i>"]
  M1["M1 · Farm, gondozás<br/>Üvegfarm 3D nézet, Needs,<br/>gondozógombok, HUD<br/><i>Blender: hangya, keret</i>"]
  M2["M2 · Kolónia és idő<br/>Életciklus, valós idő,<br/>nehézségi módok, mentés és export<br/><i>Blender: királynő</i>"]
  MVP{{"MVP kész"}}
  M3["M3 · Hangya-mód<br/>Irányítás, kamera, feladatok,<br/>NPC-k, feromonnyom<br/><i>Blender: animációk</i>"]
  M4["M4 · Ásás, beomlás<br/>Voxel-rács, worker, sima háló,<br/>stabilitás, visszaépítés<br/><i>Blender: talajszínek</i>"]
  M5["M5 · Bővítés<br/>Fajok, formikárium, mézcsepp-bolt,<br/>dekor, teljes lexikon<br/><i>Blender: modulok</i>"]
  M6["M6 · Csiszolás<br/>Hangok, teljesítmény,<br/>hozzáférhetőség, kiadás<br/><i>Blender: környezet</i>"]
  M0 --> M1 --> M2 --> MVP --> M3 --> M4 --> M5 --> M6
```

Minden mérföldkő alatt látható, melyik Blender-modellre van szükség; addig helyettesítő formák futnak.

## Kockázatok és nyitott kérdések

### Kockázatok

| Kockázat | Miért számít | Kezelés |
| --- | --- | --- |
| Szabad ásás + beomlás + falon járás | Ez a projekt technikailag legnehezebb része | Külön mérföldkövekre bontva; először a vékony üvegfarm, a falon járás a végén |
| Kezdő Blender-tudás | A modellek lassabban készülhetnek, mint a kód | Helyettesítő formák; egyetlen csontváz minden fajhoz |
| A böngésző törölheti a helyi mentést | Az adatok törlésekor elveszik a kolónia | Mentés exportálása / importálása fájlba; tartós tárhely kérése (persistent storage) |
| Nem minden asztali böngésző telepít PWA-t | Firefoxban korlátozott a telepítés | Chrome/Edge az elsődleges cél; telepítés nélkül is működik |
| Sok látható hangya lassít | Gyengébb gépeken akadhat | Példányosítás, távolság szerinti egyszerűsítés, minőségi beállítás |
| Túl nagy terjedelem hobbiprojektnek | Elakadhat félúton | Minden mérföldkő végén játszható állapot |

### Nyitott kérdések

Jelenleg nincs nyitott kérdés; minden döntés az Összefoglaló táblázatában van.
