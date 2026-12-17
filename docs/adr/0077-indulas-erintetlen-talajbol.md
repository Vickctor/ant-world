# ADR-0077: Indulás érintetlen talajból

- **Állapot:** Elfogadva (M3-04)
- **Dátum:** 2026-12-17

## Kontextus

Eddig minden új játék kész fészekkel indult: öt kamrával és a járataikkal ([ADR-0011](0011-szabadteri-szinter.md), [ADR-0020](0020-kolonia-es-nevek.md)). Az M3 óta a kolónia ás ([ADR-0053](0053-asas-a-kijelolt-helyen.md), [ADR-0055](0055-feszekepitesz-es-kamrajeloles.md)), és az M3-03 óta távollétben is ([ADR-0076](0076-tavolleti-asas.md)). Így a fészek a kolóniával együtt nőhet. Az M4-05 alapítása is érintetlen talajban ás majd.

A tulajdonos döntései (2026-12-17):

- az új játék **az aknával és az alapítókamrával** indul: ezt a kis kamrát a királynő ásta a nászrepülés után, minden mást a kolónia ás;
- az **első kamrát a kolónia magától kezdi**, egy rögzített, jó helyen: ez egy **fiókakamra**, a többit a játékos jelöli ki, mint eddig;
- az ásók számát **a játékos aránya** adja, de az új játék kezdő arányában **több az ásó**, a tartalékból;
- az új játék **10 dolgozóval** indul;
- az alapítókamrában **a fiókák és a készlet együtt** van, a készletnek kis, valós korlátja van;
- a kis fészek **ugyanúgy lassítja a petézést**, mint eddig (a hely az üregekből jön);
- **ez az alapértelmezés**, a kész fészek debug-opció. A régi mentések megtartják a fészküket.

## Döntés

- **Két tervrajz** (`content/blueprints/nestSlice.ts`):
  - a `NEST_SLICE` a kész fészek, változatlanul;
  - a `FRESH_SLICE` ugyanaz a szelet, talajrétegekkel és kövekkel, de csak az aknával és az alapítókamrával (középpont 72, 15; sugár 7 × 3 voxel, 2,4–3,6 cm mélyen).
  - A `startBlueprint(start)` választ közülük (`domain/nest/NestStart.ts`).
- **A kezdés fajtája a mentésben** (`config.nest`: `fresh` vagy `ready`). Az első zónák a tervrajzból jönnek, ezért a betöltésnek tudnia kell, melyikből. 42-es séma; a `V41_TO_V42` minden régi mentésnek `ready`-t ad.
- **Alapítókamra:** új zónaszerep, a `founding`. A játékos nem jelölheti ki (a `ChamberPurpose` marad három). A `keepsBrood` és a `keepsStores` mondja meg, hogy egy zónában fiókák, illetve élelem van-e; minden korábbi `purpose === 'brood'` / `'store'` vizsgálat ezeket kérdezi.
  - A helye fele a fiókáké, fele a készleté (`foundingShare: 0.5` a `BROOD_BALANCE.room` és a `STORE_ROOM` alatt): 36 fióka, 59 mg cukor és 24 mg fehérje fér el benne.
  - A kezdő készlet ehhez igazodik (az eddigi `startShare` szabály szerint).
  - A kamra lapja a fiókákat és az élelmet is mutatja, és annyira teli, amennyire a fullabbik fele.
- **Az első fiókakamra:** az új, érintetlen talajú játék egy jelöléssel indul. Ez akkora, mint egy kijelölt fiókakamra, és a `FRESH_SLICE.firstChamber` helyén van (60, 38). A járatot a `DigPlan` ássa hozzá a legközelebbi üregből, mint minden jelölésnél. A helyet az építész elfogadja (teszt).
  - **38 voxel mélyen van, az esővíz 36 voxeles elérése alatt** ([ADR-0073](0073-bejarat-lezarasa-es-beazo-eso.md)). Először 30 voxelre tettem, és egy próbán az első eső után megfulladtak benne a fiókák.
- **Kezdő arány:** érintetlen talajban `DIRECTIVES_BALANCE.freshShares` = a régi arány, de az ásás 25, a tartalék 5 (tíz dolgozóból 2–3 ás). Tíz dolgozó: `STARTING_COLONY.freshWorkers`.
- **Az app** (`chooseGame`) érintetlen talajjal indít; a `?debug&nest=ready` adja a kész fészket. A `GameContainer` alapértelmezése a kész fészek, mert a tesztek és a mérések (`calibrate`, `balance`) arra épülnek; az új játékot az app mindig megnevezi.

**Saját döntéseim**, amikről a tulajdonost nem kérdeztük:

- az alapítókamra mérete és mélysége, és hogy a fele a fiókáké;
- az első kamra helye;
- a 25%-os ásóarány;
- hogy a tesztek és a mérések alapértelmezése a kész fészek maradt.

## Forrás

- A *Lasius niger* fiatal királynője a nászrepülés után lehullatja a szárnyait, és egy kis kamrát ás magának a talajban. Ott zárkózik be, és táplálék nélkül neveli fel az első dolgozókat.
- Hogy pontosan milyen mélyen, nem találtam rá megbízható számot; a 2–4 cm a játék becslése.
- A többi szám (fiókahely, készlethely, az esővíz elérése) a korábbi ADR-ek becslései.

**Egyszerűsítés:**

- A kolónia itt sem a semmiből indul: tíz dolgozóval, nyári fiókákkal és két napnyi (de a kamrába férő) készlettel kezd. Az igazi alapítás (a királynő egyedül, a `landing` és a `founding` fázis) az M4-05.

## Következmények

- Az új játék látványosan „üres” fészekkel indul. A kolónia egy napon belül kiássa az első fiókakamráját (a forgatókönyv-tesztben két 8 órás ugrás alatt), aztán a játékos jelöl.
- **Az alapítókamra sekély (2,4–3,6 cm), ezért esőben eláztatja a befolyó víz** (ADR-0073). A dajkák a petéket és a lárvákat a szárazabb, mély fiókakamrába viszik, de a bábok ottmaradhatnak, és megfulladhatnak. A játékos a bejárat lezárásával vagy a fiókamentéssel védheti őket.
- A kevés hangya miatt a tartalékban alig van szabad hangya, ezért az osztagokhoz és a gyülekezéshez eleinte nincs kit hívni.
- Az M4-05 alapítása erre a tervrajzra épülhet.
