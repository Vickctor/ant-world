# ADR-0004: Voxeltalaj az MVP-től, NPC-ásással

- **Állapot:** Elfogadva (a színteret pontosítja: [ADR-0011](0011-szabadteri-szinter.md); az üvegfarm helyett fészekszelet)
- **Dátum:** 2026-12-12

## Kontextus

Az eredeti terv a voxelrácsot a 4. mérföldkőre tette, a játékos ásásával együtt. Most úgy döntöttünk, hogy a farm már az MVP-ben „él”: a kolónia növekedésével a hangyák maguk ássák a járatokat. A játékos-ásás és a beomlás az MVP után jön, és nem szabad, hogy átírást igényeljen.

## Döntés

- A talaj az első naptól voxelrács (2 mm-es voxel, üvegfarm 150 × 100 × 6), simított felülettel (surface nets, workerben).
- A `VoxelGrid.set` az egyetlen módosítási kapu, `VoxelChangeLog`-gal.
- Az NPC-ásást a `NestArchitect` tervezi (`DigPlan`), a `WorldOps.dig` és `deposit` hajtja végre; a kiásott föld kupacot képez.
- A `SoilMaterial` már most tartalmazza a lazaságot és a fesztávot, a `StabilityRule` pedig az építész korlátja. A beomlást az MVP után kapcsoljuk be.
- A navigáció a voxelrács járható celláin fut, felületi normálisokkal (padló, fal, mennyezet).
- Kockázatkezelés: az M1 gondozási köre előre kiásott fészken készül el; az ásás az M3-ban jön.

## Következmények

- A játékos-ásás, a beomlás és a falon járó hangya-mód ugyanarra a rácsra és navigációra épül.
- A voxel, a háló és a navigáció az MVP kritikus útjára kerül, ezért az M0-ban mérésekkel kezdünk.
- Az építésznek garantálnia kell, hogy minden üreg az elülső üvegtől látható legyen.

## Elvetett lehetőségek

- **Fix, megrajzolt járatok az MVP-ben:** gyorsabb, de a farm nem él, és az ásás bevezetésekor a megjelenítést újra kellene írni.
- **Előre generált, változatlan voxeljáratok:** kevesebb munka, de a fő élmény (növekvő fészek) hiányozna.
