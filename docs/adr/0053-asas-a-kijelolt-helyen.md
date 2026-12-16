# ADR-0053: Ásás a kijelölt helyen

- **Állapot:** Elfogadva (M3-01)
- **Dátum:** 2026-12-16

## Kontextus

Az M3 a fészek bővítéséről szól. Az első lépésben a játékos dönti el, hol ásson a kolónia. Az építész, amely maga tervez kamrát (`NestArchitect`), az M3-02-ben jön. A tulajdonos döntései (2026-12-16):

- A helyet a szeletben húzással jelöli ki a játékos. Több hely is lehet: sorban ássák őket, és a listából törölhetők.
- Új, hetedik arány, az „Ásás”, 5%-os alapértékkel.
- Valósághű tempó: egy kis kamra 1–2 nap.
- Valódi, kb. 1 mm-es földgolyók.
- A földkupac emeli a talajt, de ez külön lépés (M3-01b).
- Távollétben nem ásnak. A távolléti ásás az M3-03.

## Döntés

### Kijelölés és állapot

- Két új parancs: `MarkDig {x0, y0, x1, y1}` (voxelrács) és `ClearDigMark {markId}`. A `digCommandHandlers` ellenőrzi, hogy:
  - a terület a rácson belül van;
  - legalább `roofVoxels` = 3 voxel föld marad fölötte;
  - a területe legfeljebb 1200 voxel;
  - legfeljebb 6 hely van.

  Ha nem felel meg, az elutasítás kódja az új `outside-nest`, vagy a meglévők közül való.
- A `NestDigging` tartja a helyeket sorrendben, a félig kiásott voxeleket és a kupackészletet (`moundMm3`). Mentett (`world.digging`, séma 25, `V24_TO_V25` migráció), és az állapot-hash része.
- Hogy mit kell kiásni, azt a `DigPlan` számolja ki a helyekből és a rácsból. A hely egy téglalap a metszetsíkon, `chamberDepthVoxels` mélyen, így minden üreg a metszetsíkhoz ér. A front az első hely azon voxelei, amelyek már üreggel érintkeznek, így az ásás a legközelebbi meglévő üregtől halad. Amikor egy hely elkészült, a `LaborPlanSystem` leveszi (`DigMarkDone` esemény), és a következő jön.

### Munka

- `SHARE_KINDS` = gyűjtés, fejés, takarítás, **ásás**, felderítés, dajkálás, tartalék. Az ásás a „Kint” csoportban van, mert a hangya a földet kiviszi a bejárat elé. Az alapfelosztás: 15 / 10 / 5 / 5 / 5 / 35 / 25.
- Kijelölt hely nélkül az ásók a tartalékkal pihennek. A `WorkShares.quotasIdleDig` az ásás arányát a tartalékhoz adja, így ugyanazt teszi a `CrewPlan` élőben és távollétben, és a `ReserveCount` az evésnél is. Az ok: a kis kolóniáknál az 5%-os ásás egy kinti helyet vett el a gyűjtéstől, a `pnpm calibrate` 10 dolgozós esete el is csúszott (1,39). Így kijelölés nélkül a játék pontosan úgy fut, mint az ásás előtt.
- A `DemandPlanner` annyi ásóhelyet ír ki (`dig` munka), ahány voxel a fronton van, legfeljebb `maxSlots` = 12-t.
- A `Digging` errand lépései:
  1. a front egy szabad voxele mellé megy (`stand`);
  2. `digMs` = 12 s alatt kikapar egy golyót (`WorldOps.dig`);
  3. a bejárat körüli gyűrű (`places.mound`, 6–16 mm) egy pontjára viszi;
  4. `dropMs` = 2 s alatt leteszi (`WorldOps.deposit`).

  Utána újra kezdi, amíg a munka megvan és a felosztás engedi. Esőben a golyót elejti, és bemegy.
- Egy voxel `PELLETS_PER_VOXEL` = 15 golyó (8 mm³ / egy 1 mm-es gömb). Az utolsó golyónál a `VoxelGrid.set` levegővé teszi a voxelt, és a háló és a navigáció a meglévő változásnaplóból frissül. Egy golyó 8/15 mm³, így a kupacba pontosan a kiásott térfogat kerül.
- A távolléti munka a `dig` munkát kihagyja (`AwayRoster`), az M3-03-ig.

### Felület

- A munkamegosztás panelen egy „Ásás a fészekben” rész:
  - a „Hely kijelölése” gomb átvált a szeletre, és élesíti az eszközt;
  - húzással téglalap jelölhető ki; Esc vagy a „Mégse” kilép;
  - a helyek listája: „most ássák, 13% kész”, „sorra vár”, törlés gombbal;
  - egy sor arról, hány földgolyót hordtak ki.
- A `DigMarkView` a metszetsíkon keretezi a helyeket: az épp ásottat borostyánszínnel, a többit halványan, a húzás közbenit fehérrel.
- A hangyakártyán négy új tevékenység: ásni megy, golyót kapar ki, földet visz, leteszi. A rágóban vitt golyó földszínű.
- Az „Ásás” sor az épp ásó hangyákat számolja (`LaborInfo.diggers`).

### Tempó (mért)

`tests/scenario/digging.test.ts`:

- egy ásó kb. 34 másodpercenként hoz ki egy golyót (út és kaparás együtt);
- 20 perc alatt 2 ásó 70 golyót hozott ki.

Ebből egy 20 × 10 × 4 voxeles kamra (800 voxel, 12 000 golyó) 4 ásóval kb. 28 óra, vagyis a döntés szerinti 1–2 nap.

## Következmények

- Az 5%-os alapérték egy 13 fős kolóniában egy ásót ad, így egy 20 × 10-es kamra 4–5 nap. A csúszkát felhúzva gyorsabb.
- A kupackészlet egyelőre csak egy szám. A talaj az M3-01b-ben emelkedik.
- Távollétben a kijelölt hely nem halad (M3-03).
- A meglévő mentések ásás 0%-kal töltődnek be, hogy a felosztásuk ne változzon.
- Ásó kijelölt hely nélkül nem dolgozik, és nem eszik többet a pihenőknél.

## Elvetett lehetőségek

- **Az ásók kijelölés nélkül is kint vannak:** a kis kolóniák gyűjtése megcsappant, és a távolléti munka eltért az élőtől (kalibráció).
- **Az ásók kijelölés nélkül gyűjtenek:** a játékos felosztását csendben átírná; a pihenés a tartalékkal érthetőbb.
- **Egy golyó = egy voxel:** gyors, de nem valósághű; a tulajdonos a valódi golyót választotta.
- **Szabadkézi ecsettel jelölés:** a téglalap egyszerűbb, és a kamrák amúgy is nagyjából téglalapok.
