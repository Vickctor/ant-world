# ADR-0051: Új levéltetű-telep a második pitypangon

- **Állapot:** Elfogadva (M2-08b); az áthordás módját az [ADR-0052](0052-latszo-levelteto-hordas.md) felülírja
- **Dátum:** 2026-12-15

## Kontextus

Az M2-08 (ADR-0049) három fejlesztést hozott. A negyediket, az új levéltetű-telepet a második növénnyel együtt ide tettük át. A kertben eddig egyetlen pitypang volt, a levéltetvek mentése (`world.aphids`, 6-os séma) viszont már a kezdetektől növényenként egy telepet tart. Egy növény, amelyen nincs telep, egyszerűen kimarad a listából. A navigáció (`PlantNav`), a tetvek helyei (`aphidSeats`), a felderítés és a távolléti fejés (`AwayDiscovery`, `AwayWork`) mind a tervrajz növénylistáján fut végig.

A valódi fekete kertihangya gondozza a levéltetveket. A tetveket a növény új részeire, sőt új növényekre is áthordja (Way 1963; Hölldobler és Wilson 1990).

## Döntés

- **Második pitypang** a kert bal oldalán, a fűben: x = −150 mm, z = −95 mm, 40 mm-es tőlevélrózsa. Új játékban tetű nélkül indul (`APHID_BALANCE.plantsWithAphids = 1`). Egy régi mentés ugyanígy, üres második növénnyel töltődik be, mert a telepet a lista nem tartalmazza.
- **Negyedik fejlesztés**, `aphidColony`, a „Levéltetű-gazdálkodás” területen:
  - a „Levéltetvek” bélyeg nyitja (a felderítők megtalálták az első telepet);
  - ára 3 mg cukor és 4 dolgozónap a Többletből, úgy, mint a többi fejlesztésé (ADR-0049).
- **Áthordás:**
  - Amikor a fejlesztés elkészül, az `AphidSystem` a következő kerti résnél 6 tetűt átvisz az első telepről az első üres növényre (`settle`).
  - Az első növényen legalább 4 tetű marad. Ha ennél kevesebb van, a hangyák megvárják, amíg a telep megnő, és csak annyit visznek, amennyit lehet.
  - Az új telepet a kolónia már ismeri, és ugyanúgy nő, ad mézharmatot és kap fejőket, mint az első.
  - A lépés élőben, betöltés után és távollétben ugyanaz, mert a kerti idő réseihez kötött.
- **Mentés:** 24-es séma. A `projects.progress` kapott egy `aphidColony` mezőt, amely régi mentésben 0 (`v23ToV24`). A `world.aphids` szerkezete nem változott, csak két telepet is tarthat.
- **Debug:** a levéltetvek sora azt is mutatja, hány növényen vannak.

### Becslések

Az áthordott 6 és a hátrahagyott 4 tetű becslés: egy kis kezdő telep, amely egy nyári héten a növény eltartóképességének (60 tetű) felére nő. Az ár egy jól ellátott kolónia egy-két napnyi Többlete.

## Következmények

- A kolónia mézharmatforrása idővel kétszeresére nőhet. A fejők igénye is nő, ezért a gondozó csúszka többet ér.
- A mérföldkő eredeti terve szerint az áthordás térbeli munka lett volna: látható hangyák viszik a tetveket, és távollétben a mért útidőből számol. Most a munkát a fejlesztés dolgozónapjai fedik le, maga az áthordás egy pillanat. Így a lépés kisebb, a távolléti pár sem kell hozzá. A látható áthordás (egy `carryAphids` munkafajta a két növény között, távolléti párral és kalibrációval) külön lépés lehet.
- Egy harmadik növényhez elég a tervrajz és a `plantsWithAphids`; a `settle` mindig az első üres növényt választja.

## Elvetett lehetőségek

- **Laza betöltés a sémaváltás nélkül** (a hiányzó mező 0): működne, de a projekt szabálya szerint minden alakváltozás új séma, migrációval és arany mentéssel.
- **Az új telep a semmiből** (az első telep érintetlen): egyszerűbb, de nem igaz. A hangyák a meglévő tetveket hordják át.
- **Látható hordók most:** új munkafajta, útkeresés két növény között, távolléti pár és kalibráció kellene hozzá. Ez kétszer akkora lépés lenne; a fenti következményeknél van a helye.
