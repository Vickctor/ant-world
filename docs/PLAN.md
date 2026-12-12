# Hangyavilág – játékterv

2026-12-12 · Viktor · 2. változat (a részletes tervezési kör döntéseivel)

## Összefoglaló

A Hangyavilág asztali böngészőre szánt, telepíthető PWA játék. A játékos valós időben gondoz egy aranyos, low-poly 3D hangyakolóniát egy íróasztalon álló üvegfarmban, és az MVP után hangyaként maga is bejárhatja és áshatja a járatokat. A játék magyar nyelvű, és erős ismeretterjesztő réteget kap. Hobbi- és tanulóprojekt: a kódot és a Blender-szkripteket Claude írja, a modelleket te finomíthatod.

Kapcsolódó dokumentumok:

- [ARCHITECTURE.md](ARCHITECTURE.md): kódszerkezet, rétegek, interfészek, szimuláció, teljesítménykeret
- [ASSETS.md](ASSETS.md): Blender-pipeline, modellek, animációk, renderelés
- [MILESTONES.md](MILESTONES.md): a 41 lépéses ütemterv az MVP-ig
- [adr/](adr/): döntésnapló

### Döntések

| Kérdés | Döntés |
| --- | --- |
| Műfaj | Virtuális játék (Tamagotchi + kolóniaépítő) |
| Közönség | Gyerekek, casual játékosok, hangyatartó hobbisták; 3–6 évestől felfelé, nem gyerekes, de érthető szövegekkel |
| MVP | Gondozás, kolónia-életciklus, valós idő, mentés, penész, alap hangok. Hangya-mód és játékos-ásás az MVP után, de az architektúra előkészíti |
| Időkezelés | Valós idő, a játék zárva is telik; távollét-összefoglaló |
| Tempó | Normál módban petétől dolgozóig 2–3 valós nap |
| Kezdés | Királynő kémcsőben; vezetett, gyorsított alapítás 15–20 perc, utána költözés az üvegfarmba |
| Talaj | Voxelrács az elejétől; a járatokat és kamrákat az NPC hangyák ássák a kolónia növekedésével |
| Hangyák | Egyedi, kattintható egyedek névvel, korral, kaszttal, feladattal; az MVP kb. 300 élő hangyára méretezett |
| Gondozás | Fizikai: az étel az arénába kerül, a dolgozók hordják be; külön itató és külön fészeknedvesítés |
| Napszak | A fények mindig a gép óráját követik; beállítás dönti el, hogy a hangyák viselkedése is kövesse-e |
| Nehézség | Gyerekmód (nincs halál), normál, realisztikus |
| Jutalom | Naplóbélyegzők mérföldkövekért; mézcsepp-pénznem és bolt az MVP után |
| Nevek | A királynőt és a kolóniát a játékos nevezi el; a dolgozók átírható magyar nevet kapnak |
| Grafika | Valós idejű 3D, aranyos low-poly; MVP-ben egyszerű megjelenítés, utóeffektek később |
| Modellek | Claude Blender-Python szkriptekkel generálja; te finomíthatsz kézzel |
| Környezet | Íróasztal, napszak szerint változó, elmosott háttér; teljes szoba később |
| Kamera | Szemből, mozgatás + nagyítás, korlátozott billentés (kb. ±30°) |
| Felület | Természetbúvár-napló stílus: papír, tinta, bélyegzők, kézzel rajzolt ikonok |
| Zene | Nyugodt, lassú háttérzene és halk hangeffektek, szabad felhasználású (CC0) forrásból |
| Platform | Asztali böngésző (Chrome/Edge elsődleges), billentyűzet + egér; játékvezérlő később |
| Célgép | Átlagos, 4–5 éves integrált grafikás laptop, 60 fps közepes minőségen |
| Mentés | Helyben (IndexedDB), export/import fájlba; felhő később |
| Futtatás | Az MVP helyben fut; később a viklab.hu alatt |
| Kód | Publikus GitHub repó, minden jog fenntartva; lépésenként PR |
| Nyelv | Magyar felület és dokumentáció; angol kód, komment és commit |

## A fő játékkör

Belépsz, egy „Amíg távol voltál…” naplóoldal összefoglalja a történteket, ránézel az öt mérőre, aztán ételt teszel az arénába, feltöltöd az itatót, nedvesíted a fészket, takarítasz. Közben nézed, ahogy a dolgozók behordják az ételt, ássák a járatokat és gondozzák a fiókákat. Rákattinthatsz bármelyik hangyára, hogy megtudd, ki ő és mit csinál. A jutalom a kolónia növekedése és a terepnaplóba kerülő bélyegzők.

## Szükségletek

A kolóniának öt mérhető állapota van, 0–100 skálán. A mérők nem önálló számok, hanem a farm tényleges állapotából számolódnak (készletek, nedvesség, hulladék), így mindig azt mutatják, ami a farmban látható.

| Mérő | Miből számolódik | Mivel javul | Mi rontja |
| --- | --- | --- | --- |
| Cukor (energia) | A kolónia cukorkészlete a dolgozók igényéhez képest | Mézcsepp, cukorvíz, amit a dolgozók behordanak | Idő, dolgozók száma, aktivitás |
| Fehérje | A fehérjekészlet a lárvák és a királynő igényéhez képest | Tücsök, lisztkukac, amit a dolgozók behordanak | Idő, lárvák száma, petézés |
| Víz | Az itató töltöttsége és a dolgozók ellátottsága | Itató feltöltése | Ivás, párolgás |
| Páratartalom | A fiókakamrák talajának nedvessége | Fészeknedvesítés pipettával | Párolgás, meleg |
| Tisztaság | Hulladék, ételmaradék, tetemek mennyisége | Takarítás gomb, a hangyák kihordják a szemétdombra | Ételmaradék, elhullott hangyák, penész |

A túletetés és a túlöntözés is hiba: a maradék megromlik, a túl nedves talajon penész nő. Ez tanítja, hogy kevés, gyakori etetés és mértékletes nedvesítés a jó.

### Etetés

- Az étel fizikai tárgy: a gomb az arénába tesz egy mézcseppet, tücsköt vagy lisztkukacot.
- A dolgozók megtalálják, darabolják és behordják. A szilárd falatot a rágójukban viszik, a folyadékot a begyükben (a potrohuk láthatóan megtelik).
- A mérő csak akkor nő, amikor az étel a fészekbe ér. Ami kint marad, idővel megromlik, és rontja a tisztaságot.

### Víz és nedvesség

- **Itató:** vattadugós kémcső az arénában; a hangyák ebből isznak. Feltöltése külön gomb.
- **Fészeknedvesítés:** pipettával a homok egy pontjára csepegtetsz; a nedvesség látható sötétebb foltként szétterjed, és lassan kiszárad.
- A fiókáknak nedves, a készleteknek száraz kamra kell; a hangyák ehhez igazítják, hova viszik őket.
- A nedvesség az MVP után a beomlásra is hat: a túl száraz homok könnyebben omlik.

## Idő

### Valós idő és távollét

- A játék zárva is telik. Megnyitáskor kiszámolja, mennyi idő telt el, és gyorsított, egyszerűsített szimulációval lefuttatja (ugyanazokkal a szabályokkal, mint élőben).
- A lefuttatott idő nehézségtől függően korlátos; a korláton túli időben a kolónia „pihent”.
- Megnyitáskor egy naplóoldal összefoglalja, mi történt: kikelt fiókák, elfogyott étel, új kamra, penészfolt, elhullás.
- A vezetett alapítás alatt az idő zárt játéknál nem telik: a bevezető megvárja a játékost.

### Napszak

- A szoba fénye mindig a gép órája szerinti napszakot követi (reggeli, déli, esti fény, éjjel asztali lámpa).
- A beállításokban kapcsolható, hogy a hangyák viselkedése is kövesse-e a napszakot:
  - **Bekapcsolva:** éjjel kb. 20–30%-kal lassabbak, és többen pihennek a fészekben.
  - **Kikapcsolva:** a fények ugyanúgy változnak, de a hangyák éjjel is nappali tempóban dolgoznak.

### Tempó

| Szakasz | Valós idő |
| --- | --- |
| Alapítás a kémcsőben (pete → első dolgozók) | 15–20 perc, „gyorsítva” jelöléssel |
| Petétől dolgozóig, normál mód | 2–3 nap |
| Gyerek- és realisztikus mód | Kiinduló érték kb. 2 nap, illetve 4 nap; a kiegyensúlyozáskor hangoljuk |

A valóságban a Lasius nigernél ez 6–8 hét; a lexikon és egy kis „gyorsítva” ikon mutatja a valódi értéket.

## Nehézségi módok

|  | Gyerekmód | Normál | Realisztikus |
| --- | --- | --- | --- |
| Hangyák elpusztulhatnak | Nem, csak szomorúak és lassulnak | Igen, lassan | Igen |
| Fogyás sebessége | Nagyon lassú | Közepes | A valósághoz közeli |
| Távollét korlátja | 24 óra | 3 nap | Nincs |
| Kolónia kihalhat | Nem | Csak a királynő halálával | Igen |

## Kolónia

### Indulás: királynő a kémcsőben

1. Új játéknál elnevezed a kolóniát és a királynőt, és választasz nehézséget.
2. A királynő egy vattadugós kémcsőben kezd, ahogy a valódi hangyatartásban. Lerakja az első petéket, amelyek gyorsítva fejlődnek; a bevezető naplójegyzetekkel magyarázza, mi történik.
3. Kikelnek az első, apró dolgozók. Eleinte a királynő a saját tartalékaiból táplálja őket, ezért az első etetés fontos pillanat.
4. A kémcső az üvegfarm arénájába kerül, a dolgozók kiásnak egy első kamrát, és átköltöztetik a fiókákat és a királynőt. Innentől normál tempóban telik az idő.

### Életciklus és munkamegosztás

- Királynő → pete → lárva → báb → dolgozó. A királynő akkor petézik, ha jól van ellátva; a lárvák fehérjét, a dolgozók cukrot igényelnek.
- A dolgozók kor szerint osztják meg a munkát, ahogy a valóságban: a fiatalok bent dajkálnak, a középkorúak ásnak és takarítanak, az idősebbek gyűjtögetnek.
- Kasztok: az MVP-ben dolgozó és királynő; a nagyobb fajoknál később katona (major), még később szárnyas ivaros egyedek nászrepüléses eseménnyel.

### Egyedek

- Minden hangya egyedi: neve, kora, kasztja, aktuális feladata van. Kattintásra naplóstílusú adatlap nyílik („Morzsa, dolgozó, 4 napos, épp lárvát etet”), ahol átnevezhető.
- A dolgozók nevét egy magyar névlista adja; a királynőt és a kolóniát a játékos nevezi el.
- Az MVP kb. 300 egyszerre élő hangyára van méretezve; a kolónia mérete efölött lassan telítődik. Az ezres nagyságrend később egyszerűsített háttérszimulációval jön.

### A fészek növekedése

- A talaj apró kockákból (voxelekből) áll, de simított, low-poly felületként látszik.
- A kolónia növekedésével a dolgozók maguk ássák az új járatokat és kamrákat (fiókakamra, készletkamra, szemétdomb). A kiásott földet golyókban hordják ki, és az a felszínen kupacot képez.
- A fészek mindig az üveg mögött marad, hogy látható legyen.
- A tervezés már számol a talaj stabilitásával, hogy a későbbi beomlás-szabály ne tegye tönkre a meglévő fészkeket.

### Fajok

| Faj | Nehézség | Különlegesség | Mikor |
| --- | --- | --- | --- |
| Lasius niger (fekete kerti hangya) | Kezdő | Gyorsan nő, toleráns | MVP |
| Messor (aratóhangya) | Közepes | Magokat gyűjt és tárol, kevesebb fehérje kell | MVP után |
| Camponotus (lóhangya) | Haladó | Nagy, lassan nő, major kaszt, fában fészkel | MVP után |

A fajok csak színben, arányokban és adatokban térnek el; mindegyik ugyanarra a csontvázra és ugyanazokra a szabályokra épül.

## Események

- **MVP:** penész. A túletetés vagy a túlöntözés látható penészfoltot okoz, ami terjed és rontja a tisztaságot; a „Penész eltávolítása” akcióval kezelhető.
- **MVP után:** atka, egy hangya kiszökik az arénából, hőség. Mindegyikhez egyértelmű teendő tartozik, gombbal vagy hangyaként.

## Jutalmak

- **MVP:** a terepnaplóba bélyegzők kerülnek mérföldkövekért: első pete, első dolgozó, költözés, 10/25/50/100/200 hangya, első saját kamra, első penész legyőzése.
- **MVP után:** mézcsepp-pénznem gondozásért, feladatokért és mérföldkövekért; ebből új farmmodul (második üvegfarm, formikárium-kamra, aréna), dekoráció (kövek, növények, gyökerek) és új faj vehető.

## Megjelenés és felület

- **Farm-nézet:** az üvegfarmot szemből látod egy íróasztalon; mozgatható, nagyítható, kicsit billenthető kamerával. Kisgyerek sem tud „elveszni” benne.
- **Környezet:** asztallap, keretezett üvegfarm, mellette a kémcső-itató, mögötte elmosott, napszak szerint színeződő háttér.
- **Látvány:** az MVP-ben tiszta low-poly, egy árnyékos fény, utóeffekt nélkül. Később lágy árnyékok, „miniatűr” hatás (tilt-shift) és finom ragyogás, gyengébb gépen kikapcsolva.
- **Hangyák:** aranyosak, de anatómiailag helyesek: nagyobb fej és szem, kerek potroh, de valódi testfelépítés (fej, tor, potrohnyél, potroh, hat láb a toron, térdes csáp, rágók).
- **Felület:** természetbúvár-napló stílus. A mérők, gombok és kártyák papír- és tintahatásúak, a mérföldkövek bélyegzők. Ikonközpontú, hogy olvasni nem tudó gyerek is eligazodjon; az állapotok színnel és ikonnal is látszanak.
- **Beállítások (MVP):** napszakkövetés, hangerő (zene és effektek külön), minőségi fokozat, szövegszint (egyszerű vagy részletes).

## Hangya-mód (MVP után)

A játékos egy gombbal átvált a farm külső nézetéről egy saját hangya hátmögötti kamerájára. Ez a játék leglátványosabb és technikailag legnehezebb része, ezért az MVP után, lépcsőzetesen épül; az MVP architektúrája már úgy készül, hogy ne kelljen újraírni.

### Irányítás és kamera

- WASD mozgás, egérrel nézés, bal klikk ásás, jobb klikk lerakás, E felvétel vagy interakció.
- Harmadik személyes kamera, ami a szűk járatokban nem megy bele a falba.
- A hangya padlón, falon és mennyezeten is jár, a felülethez igazodva (az NPC-k már az MVP-ben így járnak).
- A járatokban félhomály, a hangya körül lágy fény; a csápok „érzékelés” gombja kiemeli a közeli ételt, lárvákat, szemetet.
- Kattintásos irányítás a kisebbeknek: ahova kattintasz, oda megy a hangya a járatokon át.

### Feladatok

- Ételt cipel az arénából a készletkamrába; lárvákhoz viszi a fehérjét, a királynőhöz a cukrot.
- Szemetet és elhullott hangyát visz a szemétdombra; fiókákat költöztet a szárazabb vagy nedvesebb kamrába.
- A többi hangya NPC, és látható feromonnyomot hagy, amit a játékos is követhet.
- A hangyaként végzett munka ugyanazokat az állapotokat javítja, mint a gombok, csak több jutalmat ad.

### Szabad ásás, beomlás és visszaépítés

- Ásáskor a hangya földgolyót kap a szájába, amit valahol le kell raknia.
- Minden talajtípusnak van egy maximális alátámasztatlan fesztávja: laza homok kicsi, nedves homok és agyag nagyobb. Amit nem tart semmi, az leomlik.
- Előtte figyelmeztet: a mennyezet repedezik és porzik.
- A beomlás elzárhat járatot vagy maga alá temethet fiókákat; gyerekmódban senki nem sérül, csak ki kell ásni.
- Visszaépítés: földgolyók lerakásával oszlop vagy fal építhető; az NPC hangyák besegítenek az omladék elhordásába.

## Ismeretterjesztő tartalom

A játék szabályai valódi hangyabiológián alapulnak, és ahol egyszerűsítünk, azt ki is mondjuk.

- **MVP:** a Lasius niger adatai a fajprofilban (méret, fejlődési idők, táplálék, kolóniaméret), forrásokkal; a bevezető naplójegyzetei; a „gyorsítva” jelölés a valódi értékkel.
- **MVP után:**
  - **Hangyalexikon:** fajlapok, amelyek az adott faj megszerzésekor nyílnak meg, és egy általános rész (kasztok, életciklus, feromonok, testfelépítés).
  - **„Tudtad?” kártyák:** betöltéskor, mérföldköveknél és az NPC hangyák szájából (háromtámaszú járás, szociális gyomor, szemétdomb kijelölése).
  - **Hangyatartó tippek** a gondozási mechanikákhoz kötve.
  - **Felelős hangyatartás:** vadon élő kolóniát nem szabad kiszedni, nem minden faj tartható. A magyarországi védett fajokat a szöveg megírása előtt hivatalos forrásból kell ellenőrizni.
- **Tartalomkészítés:** minden tényt Claude ír meg forrással (pl. AntWiki, szakcikkek, magyar természetvédelmi oldalak); a tartalom JSON-fájlokban él; két nyelvi szint (egyszerű és részletes).

## Technikai áttekintés

A részletek az [ARCHITECTURE.md](ARCHITECTURE.md) és az [ASSETS.md](ASSETS.md) fájlban vannak.

- **Felépítés:** MVC és OOP. A modell tiszta, determinisztikus TypeScript (nincs benne React, Three.js vagy böngésző-API); a vezérlők parancsokat hajtanak végre; a nézet (React felület és Three.js 3D) csak megjelenít.
- **Eszközök:** Vite 8, TypeScript 7, React 19, three.js (WebGPU-renderer automatikus WebGL2-visszaeséssel), Biome, Vitest, Playwright, IndexedDB, vite-plugin-pwa.
- **Nyitott technikai döntés:** a 3D réteg gazdája (tiszta Three.js osztályok vagy React Three Fiber) és a renderer (WebGPU vagy WebGL2) – egy M0-s mérés dönt ([ADR-0007](adr/0007-renderer-es-3d-reteg.md)).
- **Assetek:** Blender 5.3, headless Python-szkriptek, glTF (.glb), egy közös színpaletta-textúra és néhány sütött textúra.

## Ütemterv

A munka 41 egy ülésnyi lépésben halad az MVP-ig, minden lépés végén kipróbálható állapottal. A teljes lista a [MILESTONES.md](MILESTONES.md) fájlban van.

```mermaid
flowchart LR
  M0["M0 · Alapok és mérések<br/>eszközök, modellmag, renderer-,<br/>voxel-, navigáció- és mentésmérés,<br/>Blender-pipeline, hangyamodell"]
  M1["M1 · Élő farm<br/>kész fészek, kolónia, kijelölés,<br/>mérők, etetés, víz, takarítás, napszak"]
  M2["M2 · Kolónia és idő<br/>életciklus, dajkálás, nehézség,<br/>mentés, távollét, bélyegzők"]
  M3["M3 · Ásó kolónia<br/>ásás, fészeképítész,<br/>földkupac"]
  M4["M4 · Alapítás<br/>kémcső, bevezető,<br/>költözés"]
  M5["M5 · MVP-csiszolás<br/>penész, hang, PWA,<br/>felület, teljesítménykapu"]
  MVP{{"MVP · v0.1.0"}}
  NEXT["Később<br/>hangya-mód, ásás és beomlás,<br/>fajok, bolt, lexikon, effektek"]
  M0 --> M1 --> M2 --> M3 --> M4 --> M5 --> MVP --> NEXT
```

A sorrend kockázat-első: előbb a technikai mérések, aztán a gondozási kör egy előre kiásott fészken, és csak utána az NPC-ásás és a kémcsöves alapítás, mert ezek a legtöbb rendszerre épülnek.

## Kockázatok

| Kockázat | Miért számít | Kezelés |
| --- | --- | --- |
| A WebGPU-renderer még kísérleti jelölésű | Hibák vagy lassú visszaesés gyenge gépen | M0-s mérés; visszalépési út: klasszikus WebGL-renderer ugyanazokkal az anyagokkal; a rendererfüggő kód egy mappába zárva |
| Nincs gyenge tesztgép | A fejlesztőgép minden lassúságot elrejt | Az M0 mérései szigorúbb küszöbbel becsülnek; a valódi ellenőrzés a kiadás előtti teljesítménykapunál |
| Voxel + fészeképítés + NPC-k túlnövik az MVP-t | Elakadhat félúton | A gondozási kör előre kiásott fészken készül el először; az ásás külön szakasz |
| A távollét igazságtalannak érződik | A játékos nem érti, mi történt | Ugyanazok a szabályok élőben és távollétben; kalibrációs teszt; részletes összefoglaló |
| A szkriptelt hangya helyes, de nem elég bájos | A játék varázsa ezen múlik | Stílus-jóváhagyás valós képernyőméretben; kézi finomítás lehetősége |
| Többnapos játékmenet hangolása | Napokig tartó tesztelés kellene | Időgyorsító debug panel, gyorsított forgatókönyvtesztek, adatvezérelt egyensúly |
| A böngésző törölheti a helyi mentést | Elveszik a kolónia | Biztonsági másolatok, export/import, tartós tárhely kérése |
| Az architektúra sok ülés alatt elkopik | Nehezen bővíthető kód | Fordítási szintű tisztaság, automatikus architektúra-teszt, ADR-ek, `CLAUDE.md` |
| Nem minden böngésző telepít PWA-t | Firefoxban korlátozott | Chrome/Edge az elsődleges cél; telepítés nélkül is működik |

## Nyitott kérdések

| Kérdés | Mikor dől el |
| --- | --- |
| 3D réteg gazdája és a renderer | M0-05 mérés |
| Gyenge tesztgép | Később szerzel; legkésőbb az M5-05 teljesítménykapunál kell |
| Betűtípus a naplóstílushoz | M5-04, a te jóváhagyásoddal |
| Zene- és hangforrások | M5-02, a te jóváhagyásoddal |
| Magyarországon védett hangyafajok | A lexikon megírása előtt, hivatalos forrásból |
