# ADR-0050: Kiegyensúlyozás I – egy nyári hét

- **Állapot:** Elfogadva (M2-09)
- **Dátum:** 2026-12-15

## Kontextus

Az M2-09 célja: módonként egy szimulált nyári héten belül a létszám és a készlet a tűréshatáron belül maradjon. A mérés egy új játék (12 dolgozó, alapbeosztás), amelyet a játékos minden reggel negyedórára megnéz; a nap többi része távollétként telik, négyóránként ránézéssel. A naptár nyár közepi, a nappal és az éjszaka a fali időt követi.

A hangolás előtt (3 seed, mindhárom mód):

- **Cukor:** elszaladt. A hét végére kb. 300 mg többlet gyűlt, ez több száz napnyi fogyasztás. Az almaszeletek (naponta kb. 3,5, egyenként 40 mg cukor) és a kekszmorzsák hozták.
- **Fiókák:** a hét első 5–6 napján a létszám állt. Az üres fészekben az első napon kb. 50 pete lett, a 4–5 dajka nem győzte őket (`care` 0,1–0,3), a lárvák ezért ötször-tízszer lassabban fejlődtek. A hét végén egyszerre ugrott a létszám 13-ról 52-re.
- **Fehérje:** szűkös volt. Normál módban fehérjetöbblet egész héten nem volt, ezért a fehérjét kérő fejlesztések el sem készülhettek.
- A normál és a valósághű mód ugyanígy futott, mert éhezés nem volt.

## Döntés

### Hangolt számok

| Mi | Előtte | Most | Miért |
| --- | --- | --- | --- |
| Kezdő fiókák (új játék) | nincs | 6 pete, 10 lárva, 6 báb, vegyes korban | Egy júniusi fészekben minden fejlődési szakasz megvan; az első dolgozók már az első napon kikelnek. Dolgozónként kb. 1,5 fióka (becslés). |
| A kezdő készlet | a felnőttek 40 napja | a felnőttek és a lárvák 40 napja | Így az új játék mérője teli. |
| `broodPerWorkerHalf` | 4 | 2 | A petézés előbb igazodik ahhoz, amennyit a dajkák győznek (becslés). |
| `larvaePerNurse` | 3 | 4 | Egy dajka négy lárvát lát el (becslés). |
| A petézés fehérjeküszöbe | 50 | 80 | A királynő már a fogyó fehérjénél kevesebbet petézik, nem csak üres raktárnál. |
| A dolgozó napi fehérjéje | 5 µg | 2 µg | A felnőtt dolgozó alig kér fehérjét: a fehérjedús étrenden korán elpusztul (Dussutour és Simpson 2012), a kolónia fehérjéje a királynőé és a lárváké. |
| Az élelem gyakorisága | rovar 24, mag 20, keksz 18, alma 6, mézharmatcsepp 32 | rovar 34, mag 24, keksz 12, alma 2, mézharmatcsepp 28 | A kert fehérjéje adja a kolónia tempóját. Alma kb. kétnaponta, keksz naponta néhányszor. |
| A Többlet határa | 20 napi fogyasztás | 10 napi | A mérő negyede. A mérő felénél normál módban alig volt fehérjetöbblet. |
| A két fehérjés fejlesztés fehérjéje | 1 mg | 0,3 mg | Egy normál kolónia az első hetében el tudja készíteni. |

A faj számainak változását ([ADR-0022](0022-keszletek-es-merok.md)) ez az ADR rögzíti; a forrás a `content/species/lasiusNiger.ts` kommentjében van.

### Elfogadási görbék

Ezek a `tests/support/summerWeekCheck.ts` határai (módonként külön tesztfájl, hogy párhuzamosan fussanak). A `pnpm test` egy seedet futtat módonként, a `pnpm balance` hármat, és kiírja a napi görbét.

| Mód | Létszám a 7. napon | Üres fehérje (63 ránézésből) | Üres cukor | A cukortöbblet felső határa |
| --- | --- | --- | --- | --- |
| Gyerek | 160–280 | legfeljebb 4 | 0 | 220 mg |
| Normál | 90–210 | legfeljebb 26 | legfeljebb 8 | 220 mg |
| Valósághű | 90–210 | legfeljebb 26 | legfeljebb 8 | 220 mg |

Ezen felül minden módban:

- az első napon kikelnek az első dolgozók;
- a víz egyszer sem fogy el (a nyári fészek földje adja);
- a kolónia végig nő;
- normál módban a két fehérjés fejlesztés elkészül a héten belül.

A mért görbe (`pnpm balance`, létszám / fehérjemérő naponta):

- **gyerek:** 19 → 29 → 35 → 73 → 110 → 155 → 218–230, a fehérje 31–73%;
- **normál:** 19 → 29 → 35 → 75 → 103 → 129 → 149–167. A fehérje a 4. naptól 0–29% között jár, a 63 ránézésből 16–20-szor üres. Az egyik seednél a hét végén a cukor is szűkül.

### Egy javítás a mentésben

A kezdő fiókákkal előjött egy régi rés. A dajkák ellátottsága (`Brood.care`) nincs a mentésben, betöltés után 1-ről indult, ezért az első lépésben a lárvák másképp fejlődtek, mint a mentett játékban. Mostantól a betöltés után a munka visszaállításakor azonnal megszámoljuk a dajkákat (`NpcBrain.census`). A séma nem változik.

### A debug-tömeg

A `&ants=N` új játék (mérések, tesztek) kezdő fiókák nélkül indul, mert a számait a mérés adja.

## Következmények

- A cukor már nem szalad el; a növekvő kolóniánál normál módban a hét végére az alapbeosztás kevés gyűjtője szűkösen hozza. A játékosnak ez ok arra, hogy átrendezze a munkát.
- A fehérje a valódi korlát. Normál módban a királynő a hét második felében a fehérje szerint petézik, és a mérő gyakran alacsony. Ez szándékos: a fehérjegyűjtés, az erősebb toborzás és később a vadászat ezen enyhít.
- A gyerekmód bőséges: a fészek a hét végére majdnem megtelik.
- **Nyitott kérdés:** a normál és a valósághű mód egy hétig ugyanúgy fut, mert éhínség nélkül csak a türelem és a halálozás különbözik. A különbség hosszabb távon, ínségben és a királynő öregedésében jön ki (M4 évszakai).

## Elvetett lehetőségek

- **Felső határ a cukorkészletre:** az [ADR-0028](0028-hulladek-es-takaritas.md) szerint a cukor nem romlik. A forrás ritkítása egyszerűbb, és nem kell hozzá új szabály.
- **Lassabb fejlődés vagy petézés a fajadatokban:** a heti kb. tízszeres növekedés a játék tempójával (×20) egy valódi nyár növekedése. A korlátot az élelem adja, nem a biológia lassítása.
- **A pihenő tartalék segít a dajkálásban:** új szabály lenne; a kezdő fiókák és az erősebb petézés-szabályozás megoldotta a megtorpanást.
