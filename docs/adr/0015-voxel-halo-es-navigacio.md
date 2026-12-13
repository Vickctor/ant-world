# ADR-0015: Fészekszelet, hálózás és navigáció – mért keret

- **Állapot:** Elfogadva (az M0-08 mérése alapján)
- **Dátum:** 2026-12-13

## Kontextus

Az [ADR-0004](0004-voxel-talaj-az-mvp-tol.md) szerint a fészek talaja az MVP-től voxelrács, amelyet a hangyák ásnak. Az [ADR-0011](0011-szabadteri-szinter.md) a színteret egy kertfoltra és egy alatta lévő, váltható fészekszeletre osztotta, amelyeket egy portál (a bejárat) köt össze. Ezek a döntések a mérésig nyitva hagytak néhány kérdést:

1. Mekkora legyen a szelet? Belefér-e a hálózása a keretbe, és ásás után csak az érintett rész hálózódik-e újra?
2. Járnak-e a hangyák fizika nélkül padlón, falon és mennyezeten, a felszínen pedig a terepen?
3. Mekkora legyen a felszíni navigációs rács?
4. Belefér-e 300 hangya NPC-tickje átlag 2 ms-ba, és egy távolságmező 1 ms-ba, úgy, hogy az útkeresés szinkron, a szimulációban fut (determinizmus)?
5. Hogyan jut el a hangyák helyzete a nézetbe úgy, hogy a 100 ms-os tick ne látsszon?

Az M0-08 lépés az eredeti voxel- és navigációs mérést egy lépésben végezte el, mert ugyanazt a szeletet és ugyanazt a mérőjelenetet használják.

### A mérés

- **Jelenet** (`/?spike=garden&view=slice&outside=50`), a kerti mérőjelenet ([ADR-0014](0014-kerti-jelenet-es-fu.md)) valódi modellel:
  - a fészekszelet tervrajzból: 150 × 100 × 6 voxel, négy talajréteg hullámzó határral, négy kő, öt kamra, kilenc járat, a bejárat a szelet tetején;
  - a talaj workerben hálózva, 20 chunkban;
  - 300 kóborló helyettesítő hangya, a felük a kertben kezd; a fészek kamráinak padlója és a kert 10 véletlen pontja között járnak, a bejáraton át;
  - ásás és betemetés a `DebugDig` paranccsal (a szeletnézetben kattintással).
- **Gép és böngésző:** ugyanaz, mint az ADR-0007-ben és az ADR-0014-ben: MacBook Pro, Apple M5 Pro; Google Chrome fej nélkül, a valódi GPU-n; 1920 × 1080; three.js 0.187.0.
- **Módszer** (`pnpm test:perf`, „nest spike” változat; kimenet: `perf-results/nest-spike.json` és `nest-spike-dug.png`):
  - 3 s bemelegítés, majd egy új járat kiásása 24 lépésben (150 ms-onként egy 2,5 voxel sugarú korong), miközben a hangyák járnak; utána 8 s mérés;
  - az NPC-tick idejét a `TimedSystem` méri minden futásnál (a teljes `WanderSystem`: navigáció-frissítés, mezők, döntések, mozgás, pillanatkép);
  - a távolságmezőt a mérés végén 24-24 építéssel mérjük mindkét gráfon, a böngészőben;
  - a hálózás idejét a worker méri chunkonként (`meshMs`).
- **CPU-lassítás nélkül.** A Chrome 4×-es CPU-lassítása a rövid (1 ms alatti) feladatokat nem lassítja arányosan: 4×-es lassítással az NPC-tick átlaga kisebb lett, mint lassítás nélkül, és egy szintetikus számolóciklus is csak 1,5-szer lett lassabb. A modell idejeit ezért lassítás nélkül mérjük, és a keret harmadához (`TARGET_SLOWDOWN = 3`) mérjük: a célgép (4–5 éves, integrált grafikás laptop) egyszálas teljesítménye a mérőgépének nagyjából 40%-a. A képkockaidő mérése (ADR-0014) marad a 4×-es lassításnál. A valódi kapu a gyenge gépen az M5-04.

### Eredmények

**A böngészőben** (Chrome, lassítás nélkül, ásás közben és után; 300 hangya, 176 kint és 124 bent; négy futás tartománya):

| Tétel | Mért | Keret | A célgépre becsülve (× 3) |
| --- | --- | --- | --- |
| NPC-tick, átlag | 0,42–0,60 ms | ≤ 2 ms | ≤ 1,8 ms |
| NPC-tick, p99 | 0,8–1,2 ms | ≤ 4 ms | ≤ 3,6 ms |
| Távolságmező a fészekben (1902 járható cella) | 0,10–0,11 ms (max 0,4) | ≤ 1 ms | ≤ 0,34 ms |
| Távolságmező a felszínen (8859 járható cella) | 0,24–0,29 ms (max 0,4) | ≤ 1 ms | ≤ 0,9 ms |
| Hálózás chunkonként, a workerben, átlag | 0,83–1,04 ms (max 1,2–2,2; 32 chunk) | ≤ 1,5 ms | – (nem a fő szálon fut) |
| Képkocka CPU p95 | 1,2–1,6 ms | ≤ 6 ms | – |
| 50 ms feletti akadás | 0 | 0 | – |

- **A becslés óvatos.** Ugyanez a kód Node-ban, ugyanazon a gépen, ásás közben: NPC-tick átlag 0,13 ms, p99 0,27 ms; fészekmező 0,04 ms, felszíni mező 0,20 ms; chunkonként 0,23 ms. A böngésző tehát már magában kb. négyszeres időt mér. Ennek valószínű oka, hogy a gép a félig tétlen böngészőszálat alacsonyabb órajelen vagy a takarékos magokon futtatja; erre jön rá a × 3. Ezért a becsült oszlop felső korlát.
- **A szigorított kapu szűk.** A `pnpm test:perf` a mért értékeket a keret harmadához méri: az NPC-tick átlaga 0,67 ms, p99-e 1,33 ms lehet. A négy futás ezt legalább 10%-kal teljesítette. Ha egyszer elbukik, előbb a fenti torzítást kell megnézni, nem a kódot.
- **Egy-egy chunk lassabb.** A hálózás átlaga a keretben van, de egy-egy chunk ritkán 1,5 ms fölé megy (legfeljebb 2,2 ms). A workerben ez nem akasztja a képkockát: az új háló legfeljebb egy képkockával később jelenik meg. 4×-es lassítással a worker chunkonként 0,33 ms-ot mért, ami ugyanerre az órajel-hatásra utal.
- **A kerti jelenet** (ADR-0014 módszerével, 4×-es lassítással): a CPU p95 300 hangyánál 1,0 ms-ról 1,5 ms-ra nőtt, 1000 hangyánál 2,4 ms. A hangyák most a valódi szimulációból jönnek, nem a mérőjelenet egyszerű mozgatójából. A szeletnézet 22 rajzolási hívás (20 talajchunk, korábban 40), a GPU-idő és a két backend képének eltérése nem változott (kert 0,29%, szelet 0,04% az egypixeles élcsúszásokon túl).

**A navigáció frissítése ásás után** (Node): egy 5 × 5 voxeles korong kiásása után 0,017 ms, mert csak a változás körüli kis dobozt járja be. A teljes szomszédsági tábla újraépítése 0,17 ms volt.

**A mérés közbeni javítások.** Az első változat (bináris kupacos Dijkstra, a szomszédokat cellánként a gráftól kérve) a böngészőben 0,58 ms-ot (fészek) és 1,08 ms-ot (felszín) mért mezőnként, ásás közben pedig az NPC-tick p99 3,1 ms volt. A végleges változat (vödrös sor és bitmaszkos szomszédság, lent) a felszíni mezőt a negyedére, az ásás közbeni p99-et a harmadára vitte.

**Ellenőrizve, tesztekkel:**

- a háló zárt, a chunkok varratain át is: egy és két simítási menettel minden él pontosan két háromszögé; simítás nélkül nincs lyuk, de néhány átlós érintkezésnél egy él kettőnél több háromszögé;
- egy voxel módosítása után csak a tartalmazó chunk és az a szomszéd hálózódik újra, amelynek a kitöltött ablaka eléri a változást;
- a helyi navigációs frissítés ugyanazt adja, mint a teljes újraépítés;
- a vödrös Dijkstra minden cellára ugyanazt a távolságot adja, mint egy egyszerű referencia-Dijkstra, mindkét gráfon;
- a hangyák átjutnak a portálon mindkét irányban, a szeletben padlón, falon és mennyezeten is állnak, a felszínen a terepre illeszkednek, és a fordulási sebességük korlátos.

## Döntés

**A szelet és a hálózás.**

- A szelet mérete rögzített: 150 × 100 × 6 voxel, 2 mm-es voxellel (300 × 200 × 12 mm). A chunk 32 × 32 × 6 voxel, a szeletben 20 darab.
- A hálózás surface nets egy simítási menettel (a nulla menet néhány nem sokaság élt hagy, a kettő elmossa a kis részleteket). A hálózó minden oldalon 3 voxellel kitöltött ablakot kap (38 × 38 × 12), így a szomszédos chunkok varratcsúcsai egyeznek.
- A hálózás natív module workerben fut, átadható pufferekkel. A `SoilMeshSync` a változásnaplóból csak az érintett chunkokat kéri újra, és az elavult eredményt eldobja.
- A talaj színpalettája egy kis RGBA8 textúra (anyagazonosító → szín), amit az anyag `textureLoad`-dal olvas. Ez mindkét backenden ugyanúgy működik, és később évszakos árnyalásra is cserélhető.

**A navigáció.**

- Egy közös `NavGraph` felület két megvalósítással: a szeletben `NavSpace` (18-as szomszédság a talaj felületén, felületi ponttal és „fel” iránnyal), a felszínen `SurfaceNav`.
- A felszíni rács 5 mm-es (a kertfolton 100 × 100 cella): nagyjából egy hangya szélessége. A hangya 1,5 mm-t tart az akadályoktól, a cellák között egyenesen halad, ameddig a látóvonal engedi (legfeljebb 4 cella előre), és folyamatosan a talajra illeszkedik.
- A szomszédság cellánként egy bitmaszk (irányonként cellaeltolás és lépésköltség). Voxelváltozáskor a `NavSpace` csak a változás körüli dobozt frissíti: a járhatóságot egy, a maszkokat két voxel sugárban.
- A távolságmező egész költségű (10 / 14) Dijkstra, 16 vödrös gyűrűvel (Dial-algoritmus); építés közben nem foglal memóriát. Régiónként 16 mező van LRU-gyorsítótárban, tickenként legfeljebb 2 elavult mező épül újra. Az útkeresés szinkron, a szimulációban fut.
- A régiók között a `Pathfinder` a portálokon át vezet: a másik régióba tartó hangya a portál felé tartó mezőt követi, átlép, és a célja felé folytatja.

**A pillanatkép.**

- A szimuláció minden NPC-tick (100 ms) után pillanatképet ír. A `SnapshotBuffer` kettős puffer: a szimuláció a régebbire ír, utána a kettő helyet cserél.
- A nézet egy NPC-periódussal a szimuláció mögött interpolál, így mindig két ismert póz között van. Régióváltásnál vagy új generációnál nem interpolál.

**A mérés szabálya.** A modell idejeit (tick, mező) lassítás nélkül mérjük, a keret harmadához. A képkockaidőt továbbra is a 4×-es CPU-lassítással.

## Következmények

- A munkarendszer (M1-06) a meglévő `Pathfinder`-mezőkre épülhet; az ásás (M3) a helyi navigációs frissítést és a chunkonkénti újrahálózást már készen kapja.
- A nézet 100 ms-mal a szimuláció mögött jár. Nézéshez ez nem érezhető. A hangya-módban (20 ms-os periódus) ez a késés is kisebb lesz.
- A `WanderSystem` csak a mérőjelenet helyettesítő viselkedése; az M1-02-től a kolónia saját agya (`NpcBrain`) váltja fel, ugyanazon a `Locomotion`-ön és `Pathfinder`-en.
- Figyelni kell:
  - **A mezők száma:** sok egyedi célnál (sok élelemdarab) a 16 elemű gyorsítótár cserélődhet. Ezt az M1-05 és az M1-06 mérje meg; ha kell, a közeli célokat egy mező szolgálja ki, vagy A* jön.
  - **A felszín változása:** a `SurfaceNav` akadályai most rögzítettek. A kupac (M3-01) és a növények mozgása (szél) helyi frissítést kér, ugyanúgy, mint a szeletben.
  - **A torlódás:** az `Occupancy` (cellánként 2 hangya) még nincs; most csak a hangyánként rögzített döntés teríti szét a hangyákat. Az M1-11 hozza.
  - **A célgép:** a becsült számok a gyenge gépes mérésig (M5-04) csak becslések.
- A szelet mérete a mentésformátum része lesz (M2-04): utólagos változtatáshoz migráció kell.

## Elvetett lehetőségek

- **Bináris kupacos Dijkstra, a szomszédokat a gráftól kérve.** Az első változat ez volt; a felszíni mező a böngészőben 1,08 ms-ot mért, ami a célgépen a keret többszöröse lett volna.
- **Sorfolytonos szomszédsági tábla (CSR).** Gyors olvasni, de minden ásás után teljesen újra kell építeni; ásás közben az NPC-tick p99 3,1 ms volt. A bitmaszk helyben frissíthető.
- **Szélességi keresés egységnyi költséggel.** Gyorsabb, de az átlós lépések olcsóbbnak látszanak, és a hangyák cikcakkban járnak. A kis egész költségű Dijkstra a vödrös sorral ugyanolyan olcsó.
- **Finomabb (2,5 mm-es) vagy durvább (10 mm-es) felszíni rács.** A finomabbnál négyszer annyi a cella, és nagyjából a mezőépítés ideje is ennyivel nő; a durvább rács a hangyánál szélesebb, ezért a kövek széle szögletes lenne, a hangyák pedig átfurakodnának a szűk réseken. (Becslés, nem mértük.)
- **Navigációs háló (navmesh) a felszínen.** Simább utakat adna, de bonyolultabb, nehezebb determinisztikusan és helyben frissíteni, amikor a kupac nő. A rács a látóvonalas előretekintéssel elég egyenes utakat ad.
- **A szimuláció workerbe költöztetése.** Ezeknél a számoknál nem kell; a `SimulationPort` miatt később is megtehető.
- **Előrevetítés (extrapoláció) késleltetett interpoláció helyett.** Nem késne, de fordulóknál túllőne, és a hangya visszaugrana.
- **CPU-lassítás a modell idejeinek mérésére.** A rövid feladatoknál nem arányos, ezért félrevezető számot ad.
