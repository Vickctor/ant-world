# ADR-0024: Gyűjtés felderítőkkel, férőhelyes munkákkal, a munka a mentésben

- **Állapot:** Elfogadva (M1-06); a kint dolgozók korlátját (negyed-fele) felülírta az [ADR-0046](0046-a-kolonia-teljes-munkamegosztasa.md)
- **Dátum:** 2026-12-13

## Kontextus

Az M1-06-ban a kolónia először dolgozik: a kert élelmét (ADR-0023) a dolgozók megtalálják, ellepik, darabolják és hazahordják. Ez váltja le a kóborlást (`WanderSystem`, ADR-0020). Az [ARCHITECTURE](../ARCHITECTURE.md) „Munka: élőben és távollétben” és „NPC-hangyák” fejezete megadja a részeket: `JobBoard`, `DemandPlanner`, `LaborAllocator`, `LaborModel`, `WorldOps`, `TripStats`.

Az elfogadás két feltétele:

- a jelzők csak a beérkezett élelemmel javulnak;
- egy munkára legfeljebb annyi hangya megy, ahány férőhelye van.

Ezekben kellett dönteni:

1. Hányan és kik mennek ki?
2. Hogyan találják meg az élelmet, és hogyan hívnak másokat?
3. Hány hangya dolgozhat egy darabon, és melyik munkát választja egy hangya?
4. Mennyit visz egy hangya, és meddig tartanak egy út részei?
5. Mikor kerül az élelem a készletbe?
6. Mi kerül a mentésbe, és hogyan folytatódik pontosan ugyanúgy egy betöltött játék?
7. Hogyan látszik a teher és a fogyó élelem?
8. Hogyan próbálható ki gyorsan?

A tulajdonos döntései:

- Felfedezés: „Felderítők, toborzás”. A nyomvonalak látványa az MVP után jön.
- Gyűjtők: „Igény szerint”, alapból kb. a dolgozók negyede, ismert élelemnél és fogyó készletnél legfeljebb a fele.
- Teher: „Valósághű”, kb. 1 mg-os falat vagy egy begynyi folyadék. Egy kekszmorzsa 2–3 út, egy almaszelet órákig tart, és előbb romlik meg, mint hogy elfogyna.
- Évszak: egész évben aktív, amíg nincs évszakmodell.
- A `carry_walk` és a `feed` klip az M1-07-be került.

## Döntés

- **A munka a modell része.**
  - A `ColonyLabor` tartja:
    - a hangyák munkaállapotát (`AntAgents`);
    - a mozgásukat (`Locomotion`, `RouteFollower`);
    - a munkákat (`JobBoard`);
    - az utak idejét (`TripStats`).
  - Az `AgentLabor` (`LaborModel`) 100 ms-onként minden hangyára lefuttatja az `NpcBrain`-t, és megírja a pillanatképet.
  - A `DemandPlanner` másodpercenként átnézi a munkákat (`LaborPlanSystem`).
  - A tick útján nincs allokáció.
- **Kik mennek ki (`LaborAllocator`):**
  - Csak a legidősebb dolgozók, legfeljebb `round(W × (0,25 + 0,25 × lökés))`, ahol W a dolgozók száma.
    - Ismert élelem nélkül a lökés 0.
    - Ismert élelemnél a lökés a cukor- és a fehérjejelző nagyobbik hiánya (1 − szint/100), de legalább 0,3.
    - A 12 dolgozós kezdő kolóniában ez 3, ismert élelemnél 4–6.
  - A kor szerinti hajlandóság egy logisztikus görbe a fajadatban (`workAffinity.forage`): közepe 30 nap, szélessége 8 nap. A királynő nem dolgozik.
- **Felfedezés és toborzás:**
  - Ismert élelem nélkül minden kint dolgozó felderítő. Munka mellett a kint lévők legfeljebb fele.
  - Mindig marad legalább egy felderítő. Ha nincs, a következő hazaérő hordó áll át.
  - A felderítő 2–5 pontot jár be a bejárat körüli 30–230 mm-es gyűrűben. A pontok a seedből jönnek.
  - 25 mm-en belül észreveszi a friss, még ismeretlen élelmet. Mintát vesz belőle, hazaviszi és leadja.
  - Ezután kiírja a munkát (`FoodFound` esemény), és maga is beáll hordónak. A többieket a kiírt munka vonzza.
  - Nyomvonal nincs: a hír a fészekben terjed. A feromonnyom és a látványa az MVP után jön.
- **Férőhelyek és munkaválasztás:**
  - Egy darab munkájának férőhelye a legkisebb ezek közül:
    - ahány hangya elfér a pereme körül (`⌊2π(r + 2,5 mm) / 4 mm⌋`);
    - ahány út még van benne;
    - 12.

    Legalább 1.
  - A `taken` azokat számolja, akik a darabhoz tartanak vagy ott dolgoznak.
    - Aki megrakodott, felszabadítja a helyét. Hazaérve újra kér helyet ugyanarra a darabra, ha van szabad.
    - Így egy kekszmorzsán egyszerre legfeljebb annyian vannak, ahány út maradt benne.
  - A tétlen, kimenő hangya a legjobb pontszámú munkát választja. Szabad helyet kell találnia, különben felderít vagy bent marad.
    - A pontszám: `igény × hajlandóság(kor) ÷ (1 + távolság / 100 mm)`.
    - Az igény: `1 + cukorarány × cukorhiány + fehérjearány × fehérjehiány`.
    - A fészekből a távolság a bejáratig számít, plusz 60 mm.
  - A tervező törli a romlott, elfogyott és eltűnt darab munkáját. A többinek újraszámolja a férőhelyét. Kevesebb hely senkit nem küld el félúton.
- **Teher és idők** (`content/balance/labor.ts`, a források lent):

  | Mi | Érték |
  | --- | --- |
  | Szilárd falat (rovar, magvak, keksz) a rágóban | 1 mg (becslés: kb. a dolgozó saját tömege) |
  | Folyadék (mézharmat, almalé) a begyben | 0,8 mg (0,72–0,98 µl) |
  | Egy falat levágása | 9 s (becslés) |
  | Egy begynyi ivás | 80 s (70–94 s) |
  | Leadás a raktárkamrában | 20 s (két átadás, becslés) |
  | Megrakodva a sebesség | × 0,9 |

  - Egy út tápértéke = a felvett tömeg × a fajta sűrűsége (cukor + fehérje ÷ tömeg).
  - Egy kekszmorzsa három út; egy almaszelet több száz út, így előbb romlik meg, mint hogy elfogyna. Egy út a bejárat közelében kb. 1–2 perc.
- **Csak a beérkezett élelem számít.**
  - A `WorldOps.takeFood` a darabból vesz: arányosan cukrot és fehérjét. A darab `takenMg`-je nő. Ha elfogy (≤ 10⁻⁶ mg), kikerül, és `FoodEaten` esemény jön.
  - A teher a hangyánál van, amíg a raktárkamrában le nem adja. Ott a `WorldOps.depositToStore` teszi a készletbe, és a `TripStats` feljegyzi az utat.
  - A `TripStats` mozgóátlag. A súly `max(0,2, 1/(n + 1))`, így az első utak gyorsan beállítják. A távolléti munka (M2-05) ebből számol.
- **Mentés (5-ös séma):**
  - Új a `world.labor`. Benne:
    - a következő munka azonosítója, a munkák, az utak átlaga;
    - hangyánként a hely: régió, cella, cél, sebesség és 18 szám a pózról, a célponttal együtt;
    - a cél, a feladat, a lépés, az állapot, az időzítő, a munka, a darab, a teher, az út kezdete, a hátralévő járőrpontok.
  - Az élelem darabjai új mezőt kapnak: `takenMg`.
  - A foglalt helyek számát nem mentjük: betöltéskor a hangyákból számoljuk újra.
  - Az agy a mentett `npc` véletlenfolyamból húz. Minden más döntés (kik mennek ki, melyik munka) a modellből számolódik, amikor kell, gyorsítótár nélkül.
    - Így egy betöltött játék lépésről lépésre ugyanazt a hash-t adja, mint a meg nem szakított. Forgatókönyvteszt ellenőrzi.
  - A 4 → 5 migráció az élelemhez `takenMg: 0`-t, a munkához `null`-t ír. Egy régi játék hangyái tétlenül indulnak, a kamrák pontjain.
  - Arany mentés: `tests/golden-saves/v5.hvsave`, félúton lévő hordókkal.
- **Látvány:**
  - A pillanatkép 3. bájtja a cipelt falat kódja (1 + élelemfajta). Az `antCrop` a begy teltsége 0–255 között.
  - A potroh a begy teltségével duzzad (`CrowdMaterial`).
    - A potroh csúcsai az elejétől, a derék felől tolódnak ki: keresztben 32%-kal, hosszában 18%-kal.
    - A forgáspont a hálóból jön, így a helyettesítő és a Blender-modell is jó.
  - A cipelt falat egy második rajzolási hívás ugyanazon a példánypufferen (`CarriedFoodMaterial`).
    - Egy 0,6 mm-es, lapított, 20 háromszöges golyó a rágók előtt, a `socket_mouth` csonton; fajtánként más színű.
    - Aki nem visz semmit, annál egy pontba húzódik.
  - Az élelem a megmaradt térfogattal zsugorodik (`∛(maradék)`), legfeljebb a 30%-áig.
- **Adatlap:** a tevékenység a lépésből és az élelem fajtájából jön, pl. „egy kekszmorzsához siet”, „kekszmorzsát darabol”, „mézharmatot visz haza a begyében”, „élelmet keres a kertben”, „leadja, amit hozott, a raktárkamrában”.
- **Kipróbálás:**
  - Új debug parancs: `DebugDropFood`. Közepes darabot tesz a bejárattól 60–150 mm-re, szabad talajra.
    - A nyitott rés egy tartalék azonosítóját kapja (rés × 8 + 1…7). A kert saját darabja az első azonosítót kapja, így az azonosítók egyediek és időrendben maradnak.
    - A saját, mentett `debug` véletlenfolyamból húz.
  - A `/?debug` panel új „Gyűjtés” csoportja mutatja:
    - a felderítőket, a hordókat és a cipelőket;
    - az ismert élelmet;
    - az utak számát és átlagát;
    - és öt gombot az élelemhez.

## Következmények

- A hangyák helye és munkája mostantól modellállapot: újratöltés után ott folytatják, ahol abbahagyták. A mozgás bekerült az állapot-hashbe. Az ADR-0020 „Újratöltéskor új helyről indulnak” következménye ezzel megszűnt.
- A távolléti munkához (M2-05) minden adott: közös a tervező, az elosztó, a `WorldOps` és a mért útidő. Csak a `ThroughputLabor` hiányzik.
- Az M1-07 új munkafajtát (`tendAphids`) és új hordott folyadékot (mézharmat a telepről) ad. A `JOB_KINDS`, a `WORK_OF_JOB` és a fajadat `workAffinity` mezője bővül.
- Az M1-08 a munkaarányokat szorzóként teszi a pontszámba. A „kerüljétek” jelölés a felderítők pontjait és a munkákat szűri.
- A 12 dolgozós kolónia valójában túl kicsi a tömeges toborzáshoz (≥ kb. 75 dolgozó kell). A felderítő-hordó modell ezt egyszerűsíti, a játszhatóság kedvéért.
- A játékbeli járássebesség (10–16 mm/s) lassabb a mértnél (18–21 mm/s). Ez a mozgás látványához igazodik; a tömeg és a sávtartás (M1-11) után újranézzük.
- Egy hiányzó felderítő az utak számát is befolyásolja. A hordók újrafoglalása ezért a `countTask`-ot hívja, ami hangyaszámmal arányos. 300 hangyánál is olcsó, mert csak hazaérkezéskor fut.

## Elvetett lehetőségek

- **A készlet már a felvételkor nő:** egyszerűbb, de sérti az elfogadási feltételt, és a távolléti munka is máshogy számolna.
- **A hely a teljes útra foglalt:** a hazafelé tartó hangya feleslegesen kizárná a többieket. Egy kis morzsán csak egy hangya dolgozhatna egyszerre.
- **Mentett elosztási állapot vagy gyorsítótár:** gyorsabb lenne, de minden mentett származtatott adat eltérhet a betöltés után. A kérésre számolás olcsó (kevés munka, kevés hangya), és garantálja az egyezést.
- **Feromonnyom már most:** a tulajdonos döntése szerint az MVP után. A hír a fészekben terjed, a munkatábla viszi.
- **A cipelt falat a CPU-n, a csonttábla alapján:** minden képkockában ki kellene számolni a fej csontjának helyzetét. A GPU ezt amúgy is megteszi a hangyákra. A megosztott példánypuffer egy plusz rajzolási hívás, és nem kell hozzá CPU-munka.
- **Folyadékcsepp a rágókban:** a Lasius niger a begyében viszi a folyadékot, ezt a duzzadó potroh mutatja.

## Források

A balance számai (a kutatás forrásai: a teljes szövegük vagy az összefoglalójuk, ahol jelölve):

- Mailleux, A.-C., Detrain, C., Deneubourg, J.-L. (2006): Starvation drives a threshold triggering communication. *J. Exp. Biol.* 209: 4224–4229.
  - Begy nagy cseppnél: 0,72–0,98 µl.
  - Ivási idő: 70–94 s.
  - Sebesség: kifelé 1,8–2,1, hazafelé 1,6–1,9 cm/s.
  - A nyomot hagyó felderítők aránya.
- Mailleux, A.-C. et al. (2009), *C. R. Biologies* 332: 1–9. A felvett mennyiség és az ivási idő kapcsolata.
- Planckaert, J. et al. (2019): a gyűjtők aránya egy éheztetett, 50 hangyás alkolóniában 20%; az átadások száma és hossza. *PMC6821819*.
- Detrain, C. et al. (2010): a felderítők véletlenül találnak élelmet (preprint, ORBi).
- Quque, M. et al. (2023): kor szerinti munkamegosztás. A fiatalok bent dolgoznak; kis kolóniában néhány egy hónaposnál fiatalabb is gyűjt. *PMC9814961*.
- Kramer, B. H. et al. (2016): a dolgozók élettartama és mérete; a tömeges toborzás kolóniamérete Mailleux et al. 2003 alapján. *Exp. Gerontol.*
- Fischer, M. K. et al. (2005): a mézharmat mennyisége és cukortartalma (27–42 µg/µl). *Eur. J. Entomol.* 102: 155–160. Már a 0023-ban is forrás; az M1-07 is ebből dolgozik.
- Becslés, forrás nélkül:
  - a falat tömege (a dolgozó kb. 1–1,5 mg);
  - a darabolás ideje;
  - a leadás átlagos hossza;
  - a felderítő észlelési távolsága;
  - a gyűjtés kezdetének kora (kb. egy hónap, Quque alapján).
