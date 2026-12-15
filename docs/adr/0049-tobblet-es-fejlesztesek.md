# ADR-0049: A Többlet és az első fejlesztések

- **Állapot:** Elfogadva (M2-08)
- **Dátum:** 2026-12-15

## Kontextus

Az [ADR-0034](0034-fejlesztesek-megfigyelesek-es-kerti-ev.md) szerint minden fejlesztés valódi hangyaviselkedés vagy építmény. A hangyák idővel valósítják meg: az anyag a szükségleten felüli készletből jön, a munka a dolgozóké. Az M2-08 elején a tulajdonos ezeket döntötte el:

- a javasolt négy fejlesztés jön: bőven etetett lárvák, a királynő kiemelt ellátása, új levéltetű-telep, erősebb toborzás;
- a felület egy harmadik alsó lap, „Fejlesztések” ([ADR-0047](0047-alulrol-felnyilo-lapok.md));
- a szükségleten felüli készlet neve **„Többlet”**, mert a „tartalék” szó az M2-07f óta a pihenő dolgozóké ([ADR-0046](0046-a-kolonia-teljes-munkamegosztasa.md)).

Az új levéltetű-telephez egy második növény kell a kertbe, navigációval, rajzolással és a levéltetvek mentésének bővítésével. Ez külön lépés: **M2-08b**.

## Döntés

### Többlet

- `SurplusLedger`: a készletnek az a része, ami a kolónia **20 biológiai napi** teljes fogyasztásán felül van (dolgozók, királynő, lárvák, a mód szorzójával). Ez a teli mérő fele.
- Fejlesztésbe csak a Többlet mehet. Ha elfogy, a munka áll, a kolónia a maga élelmét nem költi el.

### Építés

- `ColonyProjects` (a kolónián, mentve): fejlesztésenként a haladás 0 és 1 között, a készülő fejlesztés, és hogy mennyire bőven etették mostanában a lárvákat.
- Egyszerre egy fejlesztés készül. A `StartProject` parancs akkor fogadja el, ha a nyitó bélyeg megvan, és semmi más nem készül. Új elutasítási okok: `locked` és `busy`.
- `ProjectWork` szabály (a `Spoilage` után): a dolgozók idejének **10%-a** megy a fejlesztésre (`workerDays` a fejlesztés munkája), és a fejlesztés arányosan veszi el az anyagát a Többletből. Arányos az eltelt idővel, ezért élőben és távollétben ugyanaz. A kész fejlesztés kész marad.

### A három fejlesztés

| Fejlesztés | Nyitja | Anyag | Munka | Hatás |
| --- | --- | --- | --- | --- |
| Bőven etetett lárvák | Az első dolgozó | 2 mg cukor, 1 mg fehérje | 3 dolgozónap | A lárvák 50%-kal több fehérjét esznek. A kikelő dolgozó legfeljebb 25%-kal többet visz, annyival, amennyire a lárvakorában bőven etették. |
| A királynő kiemelt ellátása | 25 dolgozó | 2 mg cukor, 1 mg fehérje | 3 dolgozónap | Két dajkával több marad mellette. Napi plusz adag (0,05 mg cukor, 0,02 mg fehérje); amíg megkapja, 30%-kal többet petézik. |
| Erősebb toborzás | Rovar | 4 mg cukor | 4 dolgozónap | Egy étel körül másfélszer annyi hordó dolgozhat egyszerre (amennyi körbefér, és amennyi út van benne). |

- **A dolgozók mérete:** `Ant.size` (mentve; 1 a szokásos). A kikeléskor a lárvák táplálásának mozgóátlagából jön. Ez lépésméret-független exponenciális átlag, egy lárvakor alatt kb. 95%-ig áll be. Élőben minden hangya a maga méretével visz többet, távollétben a dolgozók átlagos méretével (`Colony.workerSize`). A hangyakártya kiírja: „Bőven etetett lárvából kelt: kb. 25%-kal többet visz.”
- **A királynő mellett maradó dajkák:** a `queenNurses` segéd adja élőben és távollétben is.
- **A toborzás:** a `DemandPlanner.recruitFor(colony)` állítja be a munka előtt.

### Források

- A lárva táplálása dönti el a dolgozó méretét: Wheeler 1986 (*American Naturalist* 128).
- A királynőt a dolgozók etetik, és a petézés az ellátástól is függ: Hölldobler és Wilson 1990 (*The Ants*).
- A fekete kertihangya a jobb és nagyobb ételhez erősebb nyomot húz, és több társat toboroz: Beckers, Deneubourg és Goss 1993 (*J. Insect Behav.* 6); Mailleux, Deneubourg és Detrain 2000 (*Anim. Behav.* 59).
- Minden mérték (árak, a 25%, a 30%, a másfélszeres) **becslés**; az M2-09 hangolja.

### Felület

- A harmadik alsó lap („Fejlesztések”) a Munkamegosztás és a Terepnapló között van. Fent a Többlet, alatta a négy terület. A nem elérhető területek egy mondatot kapnak arról, mikor jönnek: a fészek az ásással, a levéltetvek az M2-08b-vel.
- Soronként: név, állapot (a nyitó bélyeggel, „Elkezdhető”, „Előbb a mostani készül el”, „Készül: N%” sávval, „Kész”), egy rövid mondat, az anyag, „Bővebben” (a magyarázat és a forrás), és az „Elkezdjük” gomb. Amíg valami készül, a lap füle jelölt.
- `Upgrades` lekérdezés (`UpgradeAnswers`), `UpgradesPresenter`.

### Mentés

23-as séma: `world.colony.projects` és hangyánként `size`. A 22 → 23 migráció üres fejlesztéseket és szokásos méretet ad. Új arany mentés: egy kész és egy készülő fejlesztéssel, és egy nagyobb dolgozóval.

## Következmények

- A Többlet a gyűjtés jutalma: a teli készlet fele fölött fejleszteni lehet.
- A fejlesztések kis kolóniában is elérhetők, néhány valós óra alatt készülnek el (×20-as biológiai időnél).
- Az építés nem látszik a kertben: a hangyák nem hordanak semmit sehová, csak a haladás látszik. Az M2-08b-ben a tetvek áthordása, az M3-02b-ben a földből épülő fejlesztések már térbeli munka lesznek.
- A `LocalSimulationPort` a 400 soros korlát alatt maradt: az időjárás válasza külön osztályba került (`WeatherAnswers`).

## Elvetett lehetőségek

- **A Többlet egyszerre levonva az induláskor:** azonnali vásárlás lenne, nem az, hogy a hangyák megvalósítják.
- **A pihenő tartalék építi:** szép kapcsolat lenne, de akkor a munkamegosztás egy csúszkája rejtve a fejlesztést is szabályozná.
- **A dolgozók látható mérete a 3D-ben:** a pillanatkép bővítését kérné; most a kártya és a teherbírás mutatja.
