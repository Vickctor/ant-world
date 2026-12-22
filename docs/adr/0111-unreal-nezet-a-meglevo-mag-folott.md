# ADR-0111: Fotorealisztikus Unreal-nézet a meglévő TypeScript-mag fölött

- **Állapot:** Javasolt, elhalasztva: előbb a PWA mintajelenete ([ADR-0112](0112-realisztikus-latvany-a-pwa-ban-mintajelenettel.md))
- **Dátum:** 2026-12-22

## Kontextus

A tulajdonos fotorealisztikus, akadásmentes játékot szeretne Unreal Engine-nel, a mostani koncepcióból kiindulva. Ez felülírná a stilizált low-poly irányt ([PLAN.md](../PLAN.md)), a böngészőt mint célplatformot és a Three.js-nézetet ([ADR-0007](0007-renderer-es-3d-reteg.md)).

A repóban a játék nagy része nem grafika. A `domain`, az `application` és a `content` kb. 55 ezer sor, a `view3d` 9,7 ezer, a `tests` 47 ezer. A nézetek csak a `SimulationPort`-ot és a pillanatképeket látják, ezért a megjelenítő elvben cserélhető.

Mérés (2026-12-22): a teljes `GameContainer` egyetlen fájlba csomagolva, nézet nélkül, szimulált 60 képkocka/s mellett, 3600 képkockán át, felhős Linux gépen, Node 22-ben (V8):

| Dolgozók | Átlag képkockánként | p99 | JIT nélkül: átlag | JIT nélkül: p99 |
| --- | --- | --- | --- | --- |
| 100 | 0,18 ms | 2,0 ms | 1,2 ms | 16 ms |
| 300 | 0,19 ms | 1,9 ms | 2,0 ms | 22 ms |
| 500 | 0,24 ms | 2,2 ms | 3,1 ms | 36 ms |

- A csomag 0,54 MB (gzip után 0,18 MB).
- A mag csupasz V8-környezetben is lefutott, ahol nincs DOM és Node API.
- 300 dolgozóval, 30 másodpercen át a mintavett állapot-hash JIT-tel és JIT nélkül megegyezett.
- A JIT nélküli oszlop az iOS-t közelíti, ahol a beágyazott V8 nem fordíthat gépi kódot. Telefonon nem mértünk.

## Döntés

**Az Unreal Engine 5 új nézet és új felület lesz, a játék magja a mostani TypeScript-modell marad.**

- **Mag:** a `domain`, a `content` és az `application` változatlan rétegekkel egy fájlba csomagolva, V8-ban fut, saját szálon. A lassabb tickek így nem a képkockát akasztják meg.
- **Beágyazás:** egy szűk C++ interfész (`ISimHost`) mögött. Az első jelölt a PuerTS bővítmény; ha nem felel meg, saját V8-beágyazás. A játék többi része nem tudja, melyik van mögötte.
- **Híd:** a `SimulationPort` szerződése. A pózok bináris pufferben, a parancsok, lekérdezések és események szerializált adatként mennek át. A prezenterek a magban maradnak, az Unreal felülete a kész nézetmodelleket rajzolja ki.
- **Az Unreal nem dönt játékszabályról.** Blueprintben csak megjelenés van.
- **Lépték:** 1 mm a modellben 10 cm az Unrealben (100×). Egy 4 mm-es hangya így 40 cm, a 20 m-es erdő 2 km; az árnyékok, a Lumen és a kamera ebben a tartományban működnek jól.
- **Motorverzió:** az 5.8 utolsó javítása, rögzítve. Az 5.9 csak 2026-12-10-én jelent meg; váltani külön lépésben, méréssel lehet.
- **Célgép:** átlagos játékos PC (RTX 3060 vagy laptopos RTX 4060 osztály, 1080p, 60 képkocka/s), Windows elsőként; a tulajdonos döntése. Minimum- és erősebb szint: [UNREAL.md](../UNREAL.md).
- **Grafikai alap:** csak olyan funkció lehet nélkülözhetetlen, aminek van kikapcsolt változata is. A Nanite Foliage, a hardveres sugárkövetés és a MegaLights ráadás; az átlagos szint fénye a Lumen Lite.
- **Repó:** az Unreal-projekt saját forrása (C++, konfiguráció) az `unreal/` mappába kerül. A Fabról (Megascans) származó nyers assetek nem kerülhetnek a publikus repóba; privát tárolót kapnak.
- **A webes változat** referenciaként működőképes marad, de új látványfejlesztést nem kap. A modell új lépései (például a nászrepülés) mindkét nézetet szolgálják.

A részletes terv és a kapuk: [UNREAL.md](../UNREAL.md). A folytatás feltétele a látványszelet átvétele (U2-05).

## Következmények

- Megmarad a 98 kész lépés játékmenete, a tesztek, az egyensúly, a mentésformátum és a determinizmus.
- A szimuláció itt, a felhőben is fejleszthető és tesztelhető. Az Unreal-lépésekhez a tulajdonos gépe és a méréshez egy átlagos Windows PC kell, mert a szerkesztő és a GPU ott van; a CI az Unreal-buildet kezdetben nem futtatja.
- Két nyelv lesz a projektben (TypeScript és C++), és egy külső bővítménytől függünk. Ezt az `ISimHost` korlátozza.
- A felület (kb. 14 ezer sor React) kirajzoló része újraíródik.
- A low-poly modellek nem vihetők tovább végleges assetként: a hangya részletes modellje 1436 háromszög. A csontváz, a klipek és a méretek kiindulásnak jók.
- A játék telepítendő program lesz, a „kattints és játssz” csak a webes változatra igaz.
- A fotorealizmus legnagyobb kockázata a hangyamodell. A környezethez vannak kész szkennelt anyagok, a hangyához egyedi munka vagy vásárolt modell kell.

## Elvetett lehetőségek

- **Teljes átírás C++-ra.** 55 ezer sor és 47 ezer sor teszt újraírása, közben a játék nem fejlődik. A mérés szerint a sebesség ezt nem indokolja. Ha egy rész később szűk lesz, egyenként átvihető, a hash-tesztekkel összevetve.
- **Új játék nulláról a COLONY-terv szerint.** A terv 2–5. fázisának nagy része már kész és tesztelt.
- **Blueprint-alapú játéklogika.** Nehezen tesztelhető, nehezen verziózható, és elveszne a determinizmus.
- **Külön folyamatban futó mag (Node), hálózati kapcsolattal.** Fejlesztéshez jó tartalék, kiadott játékhoz törékeny, és mobilon nem járható.
- **Fotorealizmus Three.js-ben.** Olcsóbb, de nincs benne Nanite-, Lumen- és virtuálisárnyék-megoldás; ezeket magunknak kellene pótolni.
