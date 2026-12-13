# ADR-0023: Véletlen élelem tízperces résekben, a kert saját idejében

- **Állapot:** Elfogadva (M1-05)
- **Dátum:** 2026-12-13

## Kontextus

Az M1-05-ben először jelenik meg magától élelem a kertben. A gyűjtés még nincs meg (M1-06), így az élelem egyelőre csak ott van, megromlik és eltűnik. A [PLAN](../PLAN.md) és az [ARCHITECTURE](../ARCHITECTURE.md) szerint a véletlen világ a fali idő réseihez kötött, seedelt húzás: élőben és távollétben ugyanannak kell történnie. A lépés elfogadási feltétele: azonos seed mellett élőben és nagy lépésekkel ugyanott, ugyanaz az élelem jelenjen meg. Ezekben kellett dönteni:

1. Melyik órát kövessék a rések, és hogyan gyorsítható a kipróbáláshoz?
2. Milyen gyakran, milyen fajta és mekkora élelem jön?
3. Hová kerülhet?
4. Mikor romlik meg és mikor tűnik el, és melyik idő szerint?
5. Hogyan marad olcsó és egyenértékű egy hosszú távollét?
6. Mi kerül a mentésbe, és mi lesz a régi mentésekkel?
7. Hogyan rajzoljuk?

## Döntés

- **A kert ideje (`worldMs`):**
  - A `GameClock` új órája, amely a fali időt követi: az első lépés fali idejéről indul, és lépésenként a fali idő változása × `worldScale`-lel nő.
  - A `worldScale` 1. Csak a debug világgyorsító (`DebugSetWorldScale`, 1–600) változtat rajta; a `/?debug` panel „Kert ideje” sorában: valós, ×60, ×600. A ×600 mellett egy tízperces rés egy másodperc alatt telik el.
  - A biológiát (`bioScale`) és a mozgást nem érinti. Ez a véletlen világ órája: most az élelemé, az M1-09-től az időjárásé is.
  - A kert ideje sosem megy vissza. A gyorsító kikapcsolása után a fali idő előtt marad, és a debug panel mutatja, mennyivel („…, 5 óra előrébb”).
  - A gyorsító alatt a távollét is gyorsítva telik. Ez csak debugban fordul elő, és a hosszú távollét korlátja (lent) olcsón tartja.
- **Tízperces rések:**
  - Az i-edik rés a kert idejének [i × 10 perc, (i + 1) × 10 perc) szakasza, a Unix-időhöz igazítva.
  - Egy rést akkor húzunk, amikor lezárult; az élelme a rés végén jelenik meg.
  - Minden rés saját véletlenfolyamból húz, amit a játék seedje és a rés sorszáma határoz meg (`SeededRng(hash(seed, 'food-slot', i))`). Így a rés eredménye nem függ attól, mikor, milyen lépésben és milyen sorrendben dolgozzuk fel.
  - Egy új kert a mostani résétől indul; a múltat nem pótolja.
  - Az élelem azonosítója a résből jön (rés × 8, hely a későbbi több darabos réseknek).
- **Gyakoriság, fajták, méretek** (`content/balance/food.ts`):
  - Résenként 40% esély, vagyis óránként 2–3 falat (a tulajdonos választása).
  - Fajták súllyal:

    | Fajta | Súly | Cukor (mg) | Fehérje (mg) | Friss (óra) | Eltűnik (óra) |
    | --- | --- | --- | --- | --- | --- |
    | Mézharmatcsepp | 32 | 0,06 | 0 | 1 | 3 |
    | Elhullott rovar | 24 | 0 | 0,4 | 4 | 10 |
    | Magvak (elaioszómával) | 20 | 0,02 | 0,15 | 8 | 20 |
    | Kekszmorzsa | 18 | 2 | 0,2 | 4 | 10 |
    | Almaszelet | 6 | 40 | 0,1 | 3 | 8 |

  - Méretváltozatok: a modell 0,75-ös, 1-es és 1,3-as méretben, 40/40/20 súllyal. A tápérték a térfogattal, a méret köbével nő.
  - A nagy darab (almaszelet) ritka, de lakoma: egy darabban több mint kétszer annyi cukor van, mint a kezdő tartalékban, ez normál tempóban kb. négy valós nap. A mézharmatcsepp kicsi és gyakori; az igazi forrás a levéltetű-telep lesz (M1-07).
- **Hely:**
  - Csupasz talajon (a gyepborítás legfeljebb 0,35), a kertfolt szélétől 40 mm-re.
  - Távol a kövektől és a növényektől (sugaruk + 4 mm), a lehullott levelektől (22 mm × a levél mérete + 4 mm), a bejárattól (30 mm) és a szemétdombtól.
  - Legfeljebb 16 próba; ha egyik sem jó, a rés nem hoz semmit.
  - Az évszak és az időjárás súlyai később jönnek (M1-08, M1-09).
- **Romlás a kert ideje szerint:**
  - A friss és az eltűnési idő a megjelenéskor rögzül. A friss idő után a darab romlott: sötétebb, és az M1-06-tól a hangyák otthagyják.
  - Az eltűnési időben kikerül a kertből (kiszárad, elrothad, más állat viszi el).
  - Események: `FoodAppeared`, `FoodSpoiled`, `FoodGone`, csak kódokkal.
  - Az eső elmosó hatása az időjárással jön (M1-09).
- **Nincs darabszám-plafon:**
  - Eredetileg 48-as felső korlátot terveztünk. Csakhogy egy plafon a múlttól függ: hogy egy rés hozhat-e még, azon múlik, mi fekszik már ott. Így egy hosszú távollét a korláton keresztül másképp végződhetne, mint az élő játék.
  - Plafon nélkül a darabszámot a ritmus tartja kordában: átlagosan kb. 23 darab (2,4 darab óránként × kb. 9,6 óra átlagos élettartam). A teszt 20 napon át 17 és 29 közötti átlagot vár.
- **Hosszú távollét:**
  - Csak a legutóbbi `ceil(20 óra / 10 perc) + 1 = 121` rést húzzuk. Ami régebbi résből jött, az mostanra biztosan eltűnt.
  - Mivel semmi nem függ a már ott fekvő élelemtől, az eredmény így is pontosan ugyanaz, mint élőben. Egy hónapnyi távollét 121 húzás.
- **Mentés (4-es séma):**
  - Új mezők: `time.worldMs`, `time.worldScaleOverride`, `world.food: { lastSlot, items[] }`.
  - A 3 → 4 migráció a kert idejét a fali időre állítja, gyorsító nélkül. Az élelem `null`, és a játék üres kertet ad, ami a mostani résétől indul.
  - Arany mentés: `tests/golden-saves/v4.hvsave`, 14 darab élelemmel.
- **Nézet:**
  - A `FoodView` fajtánként egy friss és egy romlott hálóba süti a darabokat (a `GardenDecorView` sütőjével), így legfeljebb tíz rajzolási hívás. A romlott háló az anyag sötétebb, barnább másolata.
  - Csak akkor épít újra, ha az élelem változott: a port `Food` lekérdezése verzió szerint gyorsítótáraz, a jelenet másodpercenként négyszer kérdez.
  - Új Blender-kellékek a `props.py`-ban:
    - `seeds`: három ibolyamag a halvány elaioszómával, amiért a hangyák viszik;
    - `apple_slice`: 16 mm-es almacikk, piros héjjal és világos hússal; az új `loft` primitívvel készült.
  - Hét új palettahely a 0. sorban.

## Következmények

- A véletlen világnak saját, gyorsítható órája van. A kert ideje (élelem, később időjárás) és a biológia (fejlődés, fogyasztás) külön gyorsítható.
- Az élelem még nem táplál: a jelzők csak az M1-06-tól, a behordással javulnak. Addig a kezdő tartalék fogy.
- Az M1-06 a `FoodItem` cukor- és fehérjetartalmából vesz: a darab fogyását a nézet a méret csökkentésével mutatja majd.
- Egy palettahely hozzáadása minden assetet elavulttá tesz (a `sourceHash` a teljes `hvart` könyvtárat nézi). A determinisztikus pipeline miatt a többi `.glb` bájtra azonos maradt, csak a paletta és a kellékek változtak.
- Egy új élelemfajta: új sor a táblázatban, egy recept a `props.py`-ban és egy sor a `FOOD_MODELS`-ben.

## Elvetett lehetőségek

- **Rések a biológiai idő szerint:** a fázis tempója (×20, alapításkor ×200) a kert eseményeit is felgyorsítaná. A biológia sebessége nem a világé.
- **Egy közös „food” véletlenfolyam, résenként sorban:** egy átugrott régi rés eltolná a folyamot, így a távollét után más élelem jönne. A résenkénti seed megengedi az átugrást.
- **Darabszám-plafon:** a múlttól függővé tenné az eredményt (lásd fent).
- **Romlás a biológiai idő szerint:** a kint fekvő étel a valós időben szárad és rohad, nem a hangyák biológiájában. A debug biológiai gyorsító mellett azonnal eltűnne.
- **`InstancedMesh` fajtánként:** a romlott színhez példányonkénti színattribútum kellene a TSL-anyagban. A sütés egyszerűbb, a meglévő sütőt használja, és óránként csak néhányszor fut. Ha a darabok száma sokszorosára nő, újragondoljuk.
