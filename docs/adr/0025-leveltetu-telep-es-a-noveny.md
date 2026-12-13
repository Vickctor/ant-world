# ADR-0025: Levéltetű-telep a pitypang virágszárán, felmászható növény, fejés a begybe

- **Állapot:** Elfogadva (M1-07)
- **Dátum:** 2026-12-13

## Kontextus

A PLAN szerint a kert állandó cukorforrása egy levéltetű-telep. Az M1-07 ezt hozza el:

- a hangyák felmásznak egy növényre;
- megfejik a levéltetveket;
- a mézharmatot a begyükben hazaviszik.

Az M1-06 munkarendszere ([ADR-0024](0024-gyujtes-es-behordas.md)) megvan: felderítők, munkatábla, férőhelyek, `WorldOps`, `TripStats`. Az M1-06-ból ide került a `carry_walk` és a `feed` klip is.

Ezekben kellett dönteni:

1. Melyik növényen élnek a levéltetvek, és hogyan jut fel rá a hangya?
2. Hogyan nő a telep, és mennyi mézharmatot ad?
3. Hogyan talál rá a kolónia, és hányan gondozzák?
4. Hogyan marad determinisztikus a mentés és a betöltés?
5. Hogyan látszik mindez?

A tulajdonos döntései:

- Növény: „A meglévő pitypangon”, a virágszáron.
- Évszak: egész évben aktív, amíg nincs évszakmodell (M1-től a tél csak később jön).
- Felfedezés: ugyanúgy felderítők és toborzás, mint az élelemnél.
- Animációk: az M1-07-ben.

## Döntés

- **A növény mint régió.**
  - Minden kerti növény saját régiót kap: `REGION_PLANT + k` (a felszín 0, a fészek 1, a növények 2-től).
  - A `PlantStem` a növény alakjából egy egydimenziós utat épít, 2 mm-es mintákkal, három részből:
    - a talajon a portál cellájától a „járólevél” csúcsáig;
    - a levél főerén a csúcstól a tőig: a levél felső lapja, de legalább a talaj; a „fel” irány a lejtéssel dől;
    - a virágszár tengelyén a tőtől (0,12 + 1 mm) a virágfej alatt 4 mm-ig.
  - A `PlantNav` (`NavGraph`) erre 3 mm-es sorokat és soronként 4 sávot tesz (0,8 mm-re egymástól). A száron a sávok körbeérnek, így a hangyák a szár körül is kikerülik egymást.
  - A felület folytonos: a `conform` a levél lapjára vagy a szár palástjára illeszti a hangyát, a „fel” iránya a szárról sugárirányban kifelé mutat. A hangya így fizika nélkül mászik fel a függőleges száron.
  - A régiót egy portál köti a kerthez: a járólevél csúcsához legközelebbi járható felszíni cella ↔ a növény első cellája.
- **Útkeresés több régión át.** A `Pathfinder` régiók közti szélességi kereséssel első lépés-táblát épít: fészekből a növényre a hangya előbb a bejáraton át a kertbe megy, onnan a szár tövéhez. A `portalBetween` mostantól a következő portált adja, nem csak a közvetlent.
- **Egy alak, két helyen.**
  - A növény alakja a recept állandóiból jön (`garden_props.py`: `PATH_LEAF_*`, `LEAF_*`, `FLOWER_STALK*`). A `content/blueprints/plantShapes.ts` ugyanezeket a számokat tartja.
  - Egy teszt a receptből olvassa ki őket, és összeveti.
  - A recept első levele a járólevél: hossza (44 mm) és iránya rögzített, így a hangyák pontosan a látott levélen járnak.
  - A modell a növény alatti legalacsonyabb talajon áll (`GardenGround.plantBase`, 8 minta a sugár felén). Ugyanezt a magasságot használja a díszlet és a szár útja.
- **A telep (`AphidColony`, `content/balance/aphids.ts`):**

  | Mi | Érték | Forrás |
  | --- | --- | --- |
  | Növekedés | logisztikus, r = 0,36 / nap (a kert idejében) | Frazer 1972 (rm = 0,359) |
  | Befogadóképesség | 60 levéltetű egy virágszáron | becslés |
  | Kezdő létszám | 12, hogy az első napon legyen mit találni | játékmenet |
  | Mézharmat | 0,1 mg / levéltetű / óra gondozás nélkül | Fischer et al. 2005 (55–150 µg) |
  | Gondozva | × 2 | Banks & Nixon 1958 |
  | Gondozók igénye | 0,15 hangya / levéltetű | Fischer et al. 2005 (0,09–0,19) |
  | Váró mézharmat | legfeljebb 2 mg, a többi lecsöpög | becslés (kb. két begynyi) |

  - A létszám zárt képlettel lép: `N(t) = K / (1 + (K/N₀ − 1)·e^(−rt))`.
  - A mézharmat a lépés alatti `∫N dt` integrál zárt alakja, szorozva a hozammal és a gondozottsággal: `1 + (2 − 1) × min(1, gondozók ÷ igény)`.
  - A váró mennyiség felső korlátja (`min`) is lépésméret-független, mert a mennyiség két fejés között csak nő.
  - A mézharmat cukortartalma a mézharmatcseppé (`content/balance/food.ts`).
- **Résekhez kötött lépés.**
  - Az `AphidSystem` (gazdasági periódus, 1 s) a telepet mindig a kert idejének (`worldMs`) egész perces réshatáráig viszi előre (`slotMs` = 60 000).
  - A gondozottságot a lépés elején számolja: a fejő lépésben álló hangyák száma (`AntAgents.tendersAt`) ÷ a telep igénye.
  - Így egy betöltött játék ugyanabban a résben ugyanazt számolja, mint a meg nem szakított. Pontos `worldMs`-re lépve egy képkockányi eltérés elég volt a hash eltéréséhez.
- **Felfedezés és toborzás:**
  - A járőröző felderítő a növény szélétől 25 mm-en belül észreveszi az ismeretlen telepet.
  - Csak egy felderítő indul fel (`findersAt`), a többiek élelmet keresnek tovább.
  - A felderítő felmászik, megtölti a begyét, hazaviszi. Hazaérve a telep ismertté válik (`AphidsFound` esemény), és kiíródik a `tendAphids` munka.
- **Gondozás:**
  - A munka férőhelye `round(N × 0,15)`, legalább 1, legfeljebb 8. A tervező másodpercenként újraszámolja. Ismeretlen vagy hiányzó telep munkáját törli.
  - Az elosztó ugyanúgy pontoz, mint a behordásnál. Az igény `1 + cukorhiány`, a hajlandóság a fajadat `workAffinity.tend` görbéje (közepe 30 nap, szélessége 8 nap). A távolság a növény tövéig számít.
  - A fejő 30 másodperces körökben dolgozik. Minden kör végén megissza, ami vár, legfeljebb a begye hiányáig.
  - Hazamegy, ha a begye 90%-ig megtelt, vagy az útja 8 perce tart. Üres begygyel nem megy haza, hanem újra dönt.
  - Megrakodva felszabadítja a helyét; hazaérve újra kér, ha van szabad hely és van felderítő.
  - A gondozóutak külön `TripStats`-sort kapnak (`tendAphids`).
- **Mentés (6-os séma):**
  - Új a `world.aphids`: növényenként a létszám, a váró mézharmat, az ismertség és a telep ideje.
  - A régióazonosító 0..255 lehet.
  - Az 5 → 6 migráció `aphids: null`-t ír (betöltéskor friss, ismeretlen telepek), és az utak közé `tendAphids`-t, nullával.
  - Arany mentés: `tests/golden-saves/v6.hvsave`, három fejő hangyával a száron.
- **Látvány:**
  - Klipek: `carry_walk` (felemelt fej, nyitott rágó), `feed` (szájtól szájig etetés), `tend` (fejés, csápdobolás). A pillanatkép klipkódjai: 0 `idle`, 1 `walk`, 2 `carry_walk`, 3 `feed`, 4 `tend`.
  - Ha egy modellnek nincs meg egy klipje, helyettesítő játszik: `carry_walk` → `walk`, `feed` és `tend` → `idle`.
  - Melyik klip: aki cipel, `carry_walk`; aki lead, `feed`; aki fej vagy cseppből iszik, `tend`.
  - A pillanatkép a növényen járó hangyát a felszín régiójában adja (`shownRegion`), így a nézetnek nem kell a növény régióit ismernie.
  - A levéltetű kb. 2 mm-es, sötét olajzöld modell (`aphid`). Az `AphidView` a látható létszámnyit egy hálóba süti a szár ülőhelyeire, háttal a szártól. Csak akkor süt újra, ha egy egész levéltetűvel több vagy kevesebb látszik.
- **Kipróbálás:**
  - Az adatlap: „a levéltetvekhez igyekszik”, „levéltetveket fej a pitypangon”.
  - A `/?debug` panel új sorai: a fejők száma, a fejőutak száma és átlaga, a telep létszáma, a váró mézharmat és az ismertsége.

## Következmények

- A növény régiója általános: egy új növény új `PlantShape`, új portál, és már mászható. Ilyen lesz a PLAN kertbővítése is („új levéltetű-telep”).
- A mézharmat-bevétel most kicsi a fogyasztáshoz képest. A mézharmat cukorsűrűsége (0,04, M1-05) és a 12 dolgozós kolónia együtt ezt adja. A hangolás az M2-08 (Kiegyensúlyozás I) dolga.
- Egy próbafutásban (seed 7):
  - a felderítő kb. 9,5 perc alatt találta meg a telepet;
  - a fejőutak átlaga kb. 9 perc;
  - 40 perc alatt kb. 8 út hozott haza mézharmatot.
- Az évszakmodell (télen tojás) később jön. Addig a telep egész évben aktív, a tulajdonos döntése szerint.
- A `WorldOps.milkAphids` a `ThroughputLabor` (M2-05) számára is kész.
- A növényen nincs `Occupancy` (M1-11): a négy sáv és a 8-as férőhelykorlát egyelőre elég.

## Elvetett lehetőségek

- **Levéltetvek a tőlevélrózsa alatt, a gyökérnyaknál:** valószerűbb (*Aphis taraxacicola*), de nem látszana, és nem kellene mászni. A tulajdonos a virágszárat választotta.
- **Külön, új növénymodell:** a meglévő pitypang elég. A járólevél rögzítése egy receptváltozás.
- **A szár valódi felülete voxelekként vagy háromszöghálóként:** túl drága és felesleges. Az egydimenziós út a sávokkal ugyanazt adja egy szűk szárra.
- **Pontos idejű lépés:** a betöltés utáni hash-egyezést nem tartotta (lásd fent).
- **Gondozottság a munka férőhelyeiből:** a valóban fejő hangyák száma a pontos. Aki útban van, nem gondoz.
- **Mindenki fel, aki meglátja:** egy hírhozó elég. A többi felderítő keresse az élelmet.

## Források

- Frazer, B. D. (1972): Life tables and intrinsic rates of increase of apterous black bean aphids and pea aphids on broad bean. *Can. Entomol.* rm = 0,359 / nap (*Aphis fabae*, 20 °C).
- Oliver, T. H. et al. (2012): öt negyedik stádiumú levéltetűből egy hét alatt 132–147 lett *Lasius niger* mellett. *Insects* 3(1): 120. (Ez gyorsabb a választott r-nél.)
- Fischer, M. K. et al. (2005): a mézharmat mennyisége (55–150 µg / levéltetű / óra) és a gondozók száma (0,09–0,19 hangya / levéltetű). *Eur. J. Entomol.* 102: 155–160.
- Banks, C. J., Nixon, H. L. (1958): Effects of the ant *Lasius niger* on the feeding and excretion of the bean aphid, *Aphis fabae*. Gondozva kb. kétszeres ürítés (³²P-jelölés alapján).
- Stukalyuk, S. et al. (2022): egy ukrajnai *L. niger* fészekkomplexum növényei és levéltetvei; *Taraxacum* nincs köztük.
- Blackman, R. L., Eastop, V. F.: *Aphids on the World's Plants* (aphidsonworldsplants.info). Az *Aphis taraxacicola* a gyökérnyakon él, hangyák gondozzák; az *Uroleucon taraxaci* gondozásáról nincs adat.
- Becslés, forrás nélkül: a befogadóképesség, a váró mézharmat felső korlátja, a fejőkör hossza, az út leghosszabb ideje, a férőhely felső korlátja.
