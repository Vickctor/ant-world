# ADR-0052: Látható levéltetű-hordás

- **Állapot:** Elfogadva (M2-08c)
- **Dátum:** 2026-12-15

## Kontextus

Az ADR-0051 szerint az új levéltetű-telep egy pillanat alatt jött létre: amikor a fejlesztés elkészült, 6 tetű átkerült a második pitypangra. A mérföldkő viszont azt kérte, hogy az áthordás térbeli munka legyen, vagyis látható hangyák vigyék a tetveket, távollétben pedig a mért útidőből számoljon. A tulajdonos ezt külön lépésként kérte.

Közben kiderült egy hiba is: élőben az új telepnek nem volt fejőmunkája. A `tendAphids` munkát csak a hírt hozó felderítő teszi ki, az új telepet pedig senki sem „találta meg”.

## Döntés

- **Élőben** (`AphidCarrying`):
  - Az első telep egy fejője a kör végén felvesz egy tetvet, ha a begye még üres, és tetű még kell. Egyszerre annyian indulnak, ahány tetű még hiányzik.
  - A tetvet a rágói között viszi át, egy kis sötét gömbként látszik. Az új száron leteszi (5 másodperc), aztán újra dönt, mit csinál.
  - A tetű csak a letételkor kerül át. Ha a hangya útközben feladja (eső, nincs út, vagy az út a fejőkör leghosszabb idejénél tovább tart), a számok nem változnak.
  - Az első letett tetű után felkerül az új telep fejőmunkája, ahogy a felderítő teszi ki az elsőét.
  - A hangyakártyán: „egy levéltetvet visz a másik pitypangra”, „leteszi a levéltetvet az új szárra”.
- **Távollétben** (`AwayWork`): az első növény fejőinek idejéből `carryAphidShare` = 75% megy az áthordásra, egy útidővel a két növény között. A tört tetű a következő lépésre, sőt a következő távollétre is átmegy, így sok rövid távollét ugyanannyit visz, mint egy hosszú.
- **Közös szabály** (`AphidMove`): addig hordanak, amíg az új telepen 6 tetű nincs, és az elsőn legalább 4 marad. A hordás közben az új telep is nő, és ez beleszámít. Mentett állapot nem kell hozzá, a növényeken lévő számok megmondják, hol tart. A `STEPS` és a `CARRY_KINDS` két új névvel bővült (`carryAphid`, `placeAphid`, `aphid`). Ezeket a mentés név szerint tartja, ezért a régi mentés változatlanul betöltődik, sémaváltás nincs.
- Az ADR-0051 pillanatnyi áttelepítése megszűnt; az `AphidSystem` ismét csak a telepeket lépteti.

### Kalibráció

`tests/scenario/upgrades.test.ts`, seed 3, nappal:

| | 6 tetű áthordása |
| --- | --- |
| Élőben, a sétáló hangyákkal | 10 perc |
| Távollétben, 5 perces ugrásokkal (`carryAphidShare` 0,75) | 10 perc |
| Távollétben, egyetlen hosszú ugrással | ugyanúgy 6 tetű |

A teszt a távolléti időt 5 és 20 perc között fogadja el. A nagy arány oka: a hordás alatt az első telep fejőinek nagy része hordó; a fejőkör végén szinte mindegyik üres begyű, és felvesz egy tetvet.

### Navigációs javítás

Az első mérésnél a hordók egy része órákig állt a második szár tövében. Ok: ahol a tőlevélrózsa a szárba fordul, a megrakott (lassabb) hangya rövid lépését a felszínhez igazítás (`conform`) visszatolta oda, ahonnan indult, így sosem ért a következő cellába. A gyorsabb, üres fejőknél a lépés elég hosszú volt, ezért eddig nem látszott. A `Locomotion.move` mostantól a következő cellába lépteti a hangyát, ha a lépés a hossza tizedénél kevesebbel vitte közelebb. A `pnpm calibrate` (13/13) és a `pnpm balance` (10/10) ezzel is a tűréshatáron belül van; a hordás 47 percről 10-re rövidült.

## Következmények

- A játékos látja, ahogy a hangyák egyesével átviszik a tetveket a fűben álló második pitypangra.
- Az áthordás alatt az első telep kicsit kevesebb mézharmatot ad, mert a fejők egy része úton van.
- Ha az első telepen 10-nél kevesebb tetű van, a hordás lassabban készül el: a hangyák megvárják, amíg elég lesz.
- Egy rakomány tört része nincs mentve. Betöltés után a következő távollét nulláról kezdi, ez legfeljebb egy tetűnyi késés.

## Elvetett lehetőségek

- **Saját munkafajta és csúszka** (`carryAphids`): a hordás egyszeri, legfeljebb hat út. Egy hetedik csúszka a munkamegosztásban nem érné meg, ezért a fejők viszik.
- **A tetű a felvételkor kerül át:** ekkor az útközben feladott vagy betöltéskor újraültetett hangyánál a tetű elveszne vagy kétszer számolódna. Így a felvétel csak jelzés.
