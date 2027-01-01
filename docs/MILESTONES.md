# Hangyavilág – ütemterv az MVP-ig

2026-12-12, a szabadtéri irányhoz igazítva 2026-12-13, az M2-02b és az ADR-0034 lépései beszúrva 2026-12-14, az ADR-0040 lépései 2026-12-15, az MS mérföldkő (ADR-0060) 2026-12-16, a Hangyaév-átrendezés (ADR-0074) 2026-12-17; az M4-01 kettébontva 2026-12-17; a hullám-átrendezés (ADR-0083, új mérföldkövek és lépésszámok) 2026-12-17; a nagy erdő (ADR-0088, M7 átírva és az M5-03 elé hozva) 2026-12-18; az M7-02 kettébontva 2026-12-18; a harmat, a fejlesztési fa és a 20 × 20 m-es erdő (ADR-0090) 2026-12-18; az állapot frissítve 2026-12-23; a nászrepülés a végére, az M10 és az MJ az M8 elé (ADR-0126) 2026-12-23; az MV mérföldkő (ADR-0167) és az állapot frissítve 2026-12-30

Minden lépés egy ülésnyi munka, a végén kipróbálható állapottal. Az első szakasz kockázat-első volt:

1. a technikai mérések és az alapok;
2. az élő kert egy előre kiásott fészekkel;
3. az ásás;
4. a stratégiai réteg (MS), mert enélkül a játékban nincs elég tennivaló ([ADR-0060](adr/0060-strategiai-irany-a-kert-mint-ellenfel.md));
5. az MS közepén, az MS-07b után: az M3 maradéka, az évszakok és a telelés ([ADR-0074](adr/0074-hangyaev-evszakok-elore-es-az-elemzes-iranyai.md)).

Innen a sorrend hatás-első ([ADR-0083](adr/0083-hullamok-elobb-latvany-es-jatekelmeny.md)): előbb jön az, ami egyre több látványt és játékélményt ad (hang és nagy események, a nagyobb világ; a hangya-mód az [ADR-0124](adr/0124-hangya-mod-elorehozva.md) óta ezek elé került). Az [ADR-0126](adr/0126-naszrepules-a-vegen.md) óta utána a mélység (M10) és a játékosabb kolónia (MJ) jön, majd az építkezés (M8). Az [ADR-0167](adr/0167-eleven-erdo.md) óta utána az eleven erdő (MV), a lezárás első fele (M11-01 – M11-04), a nászrepülés (M6), végül a kiegyensúlyozás és az átvétel (M11-05, M11-06) következik.

Dátumot nem rendelünk hozzá, mert hobbiprojekt.

> **Most ez következik:** a tulajdonos végigjátssza a 0.1.0-t, utána jöhet, ami [az MVP után](#az-mvp-után) van.

## Hol tartunk

**Mind a 187 lépés kész, az MVP a tulajdonos átvételére vár** (6 új MV lépés, [ADR-0167](adr/0167-eleven-erdo.md); az M5-03 két részben, [ADR-0127](adr/0127-kert-meselo-es-felhoszakadas.md); az M9 egy helyett tizenkét lépés, [ADR-0124](adr/0124-hangya-mod-elorehozva.md); 3 új MJ lépés, [ADR-0123](adr/0123-jatekosabb-kolonia.md); 8 új MR lépés; az M7-03c beleolvadt az MR-05-be; az M10-11 és az M10-12 új, [ADR-0121](adr/0121-kolonia-szabalyok-okok-nyomok-es-orokolt-jelleg.md)). A lépések nem egyforma méretűek, ezért az arány csak közelítés. A táblázat a lépések kipipálásával együtt frissül.

| Mérföldkő | Kész | Hátra | Állapot |
| --- | --- | --- | --- |
| [M0 Alapok és mérések](#m0--alapok-és-kockázatcsökkentő-mérések) | 11 | 0 | kész |
| [M1 Élő kert kész fészekkel](#m1--élő-kert-kész-fészekkel) | 12 | 0 | kész |
| [M2 Kolónia, idő, fejlődés](#m2--kolónia-idő-fejlődés) | 21 | 0 | kész |
| [M3 Ásó kolónia](#m3--ásó-kolónia) | 9 | 0 | kész |
| [MS Stratégia](#ms--stratégia) | 16 | 0 | lezárva; a többi lépése az M5–M11-be került |
| [M4 Évszakok és alapítás](#m4--évszakok-és-alapítás) | 4 | 0 | lezárva; a többi lépése az M10–M11-be került |
| [MR Realisztikus látvány](REALISM.md) | 8 | 0 | kész |
| [M5 Élő kert](#m5--élő-kert) | 17 | 0 | kész |
| [M6 A nászrepülés](#m6--a-nászrepülés) | 2 | 0 | kész ([ADR-0188](adr/0188-naszrepules.md)) |
| [M7 Nagyobb világ](#m7--nagyobb-világ) | 17 | 0 | kész |
| [M8 Építkezés](#m8--építkezés) | 32 | 0 | kész; az M8-17 elvetve |
| [MV Eleven erdő](#mv--eleven-erdő) | 6 | 0 | kész ([ADR-0167](adr/0167-eleven-erdo.md)) |
| [M9 Hangya-mód](#m9--hangya-mód) | 12 | 0 | kész ([ADR-0124](adr/0124-hangya-mod-elorehozva.md)) |
| [M10 Mélység](#m10--mélység) | 11 | 0 | kész |
| [MJ Játékosabb kolónia](#mj--játékosabb-kolónia) | 3 | 0 | kész ([ADR-0123](adr/0123-jatekosabb-kolonia.md)) |
| [M11 Lezárás → MVP](#m11--lezárás--mvp) | 6 | 0 | kész, átvételre vár |

### A hátralévő út, a készítés sorrendjében

A tulajdonos döntése (2026-12-17, [ADR-0083](adr/0083-hullamok-elobb-latvany-es-jatekelmeny.md)): előbb jön az, ami egyre több látványt és játékélményt ad. Ezt az [ADR-0126](adr/0126-naszrepules-a-vegen.md) (2026-12-23) módosítja: a nászrepülés az utolsó játéktartalom, az M10 és az MJ az M8 elé kerül. Az [ADR-0167](adr/0167-eleven-erdo.md) (2026-12-30) az eleven erdőt (MV) teszi elé, a nászrepülést pedig az M11-04 utánra. A mérföldkövek ebben a sorrendben készülnek, mindegyik a saját lépéssorrendjében.

| Mérföldkő | Lépések | Mit ad a játékhoz |
| --- | --- | --- |
| M9 Hangya-mód | M9-01 – M9-08 | egy hangya irányítása a szeméből: séta, fészek, élelem, szagnyom, harc |
| M5 Élő kert | M5-01 – M5-05 | zene, kerti és eseményhangok, mikroanimációk, hadiköd, harmat, fejlesztési fa szintekkel, nagy események a kert-mesélővel |
| M7 Nagyobb világ | M7-01 – M7-08 (az M7-02 hat, az M7-03 három részben) | a nagy erdő (mérés, 20 × 20 m, részletességi szintek, pásztázás, modellek, élet, láthatóság; az M5-03 előtt, [ADR-0088](adr/0088-nagy-erdo.md), [ADR-0090](adr/0090-harmat-fejlesztesi-fa-es-20-meteres-erdo.md)), hálószövő pók, erdőrészek |
| M10 Mélység | M10-01 – M10-12 (az M10-06 nélkül) | tetűtojások a fészekben, téli tennivalók, penész és karantén, csapatvezetők, tetűfarmok, küldetések, a királynő elvesztése, kezdés a dátum szerint, Hangyaév, kolóniaszabályok és látható okok |
| MJ Játékosabb kolónia | MJ-01 – MJ-03 | kimerülő területek és valódi tét, növekedési szintek, döntések belépéskor |
| M8 Építkezés | M8-01 – M8-05 (az M8-01 két részben, előrehozva) | petézési ütem, katonák, fedett út, sánc és raktár, második bejárat, ezer hangya |
| MV Eleven erdő | MV-01 – MV-06 | kismadár, repülők, talajlakók, mozgó környezet, hangyaleső, katica, béka és gyík, nagy látogatók, tápláléklánc, meglesett jelenetek a naplóban |
| M6 A nászrepülés | M6-01, M6-02 | szárnyasok nevelése, nyári nászrepülés csillagokkal: a játék célja |
| M11 Lezárás → MVP | M11-01 – M11-06 | bevezető, telepíthető változat, csiszolás és akadálymentesség, teljesítménykapu, kiegyensúlyozás, MVP-átvétel |

Függőségek az új sorrendben:

- A tulajdonos döntése (2027-01-01): az M8-17 (hangya-mód érintőképernyőn) kimarad, a sorrend többi része marad.
- A tulajdonos döntése (2026-12-30, [ADR-0167](adr/0167-eleven-erdo.md)): MV-01 – MV-06 → M8-17 → M11-01 – M11-04 → M6 → M11-05, M11-06.
- A tulajdonos döntése (2026-12-23, [ADR-0126](adr/0126-naszrepules-a-vegen.md)): M5-03 → M7-06 – M7-08 → M10 → MJ → M8-02 – M8-04 → M6 → M11.
- A tulajdonos döntése (2026-12-23, [ADR-0124](adr/0124-hangya-mod-elorehozva.md)): M9-01 – M9-06 hangya-mód → M5-03, utána a korábbi sorrend.
- A tulajdonos döntése (2026-12-23, [ADR-0125](adr/0125-elethubb-palya.md)): M9-01 → M9-01b – M9-01e élethűbb pálya → M9-02.
- A tulajdonos döntése (2026-12-18, [ADR-0090](adr/0090-harmat-fejlesztesi-fa-es-20-meteres-erdo.md); a beszúrt M5-02e: [ADR-0091](adr/0091-kattinthato-erdo-es-lassan-fogyo-tetemek.md)): M7-02a → M5-02e kattintható erdő → M5-02d harmat → M5-04 fejlesztési fa I → M7-02b – M7-02d a 20 × 20 m-es erdő → M5-05 fejlesztési fa II → M7-03 – M7-05 → M5-03.
- A tulajdonos döntése (2026-12-22, [ADR-0110](adr/0110-katonak-es-petezesi-utem.md)): M7-03b → M8-01a petézés üteme → M8-01b katonák → M7-03c, utána a korábbi sorrend.
- A tulajdonos döntése (2026-12-22, [ADR-0112](adr/0112-realisztikus-latvany-a-pwa-ban-mintajelenettel.md)), az előzőt módosítja: MR-01 – MR-06 → M8-01b katonák, utána a korábbi sorrend.
- A fejlesztési fa ritka anyagai (M5-05) a 20 × 20 m-es erdőre (M7-02c) épülnek.
- Az M7-01 – M7-05 az M5-03 előtt készül ([ADR-0088](adr/0088-nagy-erdo.md)); a nagy események így már az erdőben történnek.
- Az erdőrészek (M7-07, M7-08) a nagy erdőre (M7-02) épülnek.
- A felhőszakadás (M5-03) a bejárat lezárásával hárítható el; a sánc (M8-03) később újabb védelem.
- Az év-album (M10-10) az M6 előtt készül: helyet hagy a nászrepülés csillagainak, amelyeket az M6-02 tesz bele.
- Az MJ a nagy eseményekre (M5-03) és a kolóniaszabályokra (M10-11) épül, és az M11 előtt készül, hogy a bevezető és a kiegyensúlyozás már az új szabályokat kövesse ([ADR-0123](adr/0123-jatekosabb-kolonia.md)).
- A bevezető (M11-01) a kész rendszereket mutatja be, ezért a végén készül; addig az új lépések saját naplójegyzettel mutatják be magukat.

## Munkamód

1. Claude a lépést saját ágon készíti el (`m<mérföldkő>-<sorszám>-<rövid-név>`, pl. `m1-04-needs`).
2. Pull requestet nyit a [PR-sablon](../.github/pull_request_template.md) szerint: magyar összefoglaló, képernyőkép, „így próbáld ki” lista, és amit nem tudott ellenőrizni.
3. Te kipróbálod, és ha rendben van, merge-eled. Csak ezután kezdődik a következő lépés.
4. Ha menet közben kiderül, hogy egy lépés túl nagy, kettébontjuk, és ez a fájl frissül.

### Mikor kész egy lépés

- [ ] A CI zöld: Biome, típusellenőrzés, architektúra-teszt, egység- és forgatókönyvtesztek, build. A füstteszt csak merge után fut (ADR-0156).
- [ ] Minden új modellosztálynak van egységtesztje; minden új szabálynak lépésméret-függetlenségi tesztje.
- [ ] A teljesítménykeret nem romlott (ahol a lépés érinti, a mért számok a PR-ben).
- [ ] Claude a beépített böngészőben futtatta, és képernyőképpel igazolta.
- [ ] Új felületi szöveg csak az `i18n`-ben van.
- [ ] Ha döntés született, van róla ADR; ha a terv változott, a doksik frissültek.
- [ ] Ebben a fájlban a lépés ki van pipálva, és a „Hol tartunk” táblázata frissült.

### Régi lépésszámok

Az M0-06 előtt elfogadott ADR-ek a régi számozásra hivatkoznak. A 2026-12-13-i, szabadtéri ütemterv a lépéseket átszámozta, az M0-08-ban pedig a voxel- és a navigációs mérés egy lépés lett, ezért a későbbi M0-lépések eggyel előrébb kerültek. A megfeleltetés:

| M0-06 előtt | 2026-12-13 | Most | Tartalom |
| --- | --- | --- | --- |
| M0-06 | M0-08 | M0-08 | Mérés: voxel, háló és navigáció (az R3F eltávolítása az M0-07-be került) |
| M0-07 | M0-09 | M0-08 | (a voxelméréssel összevonva) |
| M0-08 | M0-10 | M0-09 | Blender-pipeline |
| M0-09 | M0-11 | M0-10 | Hangyamodell v1 (stílus-jóváhagyás) |
| M0-10 | M0-12 | M0-11 | Mérés: mentés és időugrás |
| M1-09 | M1-11 | M1-11 | Tömeg és részletesség |
| M5-05 | M5-04 | M5-04 | Teljesítménykapu |

A 2026-12-17-i hullám-átrendezés ([ADR-0083](adr/0083-hullamok-elobb-latvany-es-jatekelmeny.md)) a még el nem kezdett lépéseket új mérföldkövekbe tette, új számmal és ágnévvel; az MVP utáni M6–M10 ezért M12–M16 lett. A korábbi ADR-ek és PR-ek a régi számokra hivatkoznak. A megfeleltetés:

| Régi | Új | Tartalom |
| --- | --- | --- |
| M5-01 | M5-01 | Hang |
| M5-01b | M5-02 | Visszajelzések |
| MS-23 | M5-03 | Nagy események |
| MS-24 | M6-01 | Szárnyasok nevelése |
| MS-25 | M6-02 | Nászrepülés |
| MS-02 | M7-01 | Mérés: nagyobb kert (az ADR-0088 óta: nagy erdő) |
| MS-03 | M7-02 | Nagyobb kertfolt (az ADR-0088 óta: a nagy erdő) |
| MS-12 | M7-06 | Hálószövő pók (az ADR-0088 előtt M7-03) |
| MS-19 | M7-07 | Erdőrészek I (az ADR-0088 előtt M7-04 Kertrészek I) |
| MS-20 | M7-08 | Erdőrészek II (az ADR-0088 előtt M7-05 Kertrészek II) |
| MS-13 | M8-01 | Lárvaetetés és nagy dolgozók (az ADR-0110 óta: M8-01a petézés üteme, M8-01b katonák) |
| MS-15 | M8-02 | Fedett út |
| MS-16 | M8-03 | Védősánc és előretolt raktár |
| MS-17 | M8-04 | Második bejárat |
| MS-27 | M9-01 | Egyszerű hangya-mód |
| M4-02c | M10-01 | Tetűtojások a fészekben |
| M4-03 | M10-02 | Téli tennivalók |
| M4-04 | M10-03 | Téli események és penész |
| MS-14 | M10-04 | Csapatvezetők |
| MS-18 | M10-05 | Tetűfarmok |
| MS-21 | M5-04 | Fejlesztési ágak (az ADR-0090 óta: fejlesztési fa I, előbb M10-06) |
| MS-22 | M10-07 | Küldetések |
| MS-26 | M10-08 | A királynő elvesztése |
| M4-05 | M10-09 | Kezdés a dátum szerint |
| M4-07 | M10-10 | Hangyaév |
| M4-06 | M11-01 | Vezetett bevezető |
| M5-02 | M11-02 | PWA |
| M5-03 | M11-03 | Felület-csiszolás |
| M5-04 | M11-04 | Teljesítménykapu |
| MS-28 | M11-05 | Kiegyensúlyozás III |
| M5-05 | M11-06 | MVP-átvétel |
| M6 – M10 (MVP után) | M12 – M16 | Több veszély, teljes hangya-mód, ásás és beomlás, bővítés, csiszolás |

## M0 – Alapok és kockázatcsökkentő mérések

A cél, hogy a legkockázatosabb technikai kérdésekre még a játékmenet előtt mért választ kapjunk. Ilyen a renderer, a tömegrajzolás, a szabadtéri jelenet, a voxelháló, a falon és a régiók között járás, a mentés és a Blender-szkriptelés.

- [x] **M0-01 Dokumentáció és repó** · `m0-01-docs`
  - Git, publikus GitHub repó; átírt `PLAN.md`; új `ARCHITECTURE.md`, `ASSETS.md`, `MILESTONES.md`, ADR-ek, `CLAUDE.md`, PR-sablon.
  - Kipróbálás: átolvasod a doksikat a GitHubon.
- [x] **M0-02 Eszközök és CI** · `m0-02-tooling`
  - Vite 8, TypeScript 7 (`strict`, külön DOM nélküli `domain` tsconfig), Biome, Vitest, Playwright, GitHub Actions, a mappaváz, rétegaliasok, az architektúra-teszt, az egységtípusok és egy füstteszt.
  - Elfogadás: egy szándékosan rossz import (pl. Three.js a `domain`-ben) bukó CI-t ad.
  - Kipróbálás: `pnpm dev` egy üres oldalt nyit; a PR-en zöld a CI.
- [x] **M0-03 Modellmag** · `m0-03-domain-core`
  - `Rng` (seedelt, forkolható) és elnevezett folyamok, debug időparancsok (`DebugSetBioScale`, `DebugSetPhase`), `EventBus`, `GameClock` (`simMs`, `bioMs`), `TimePolicy`, `SystemScheduler`, `Simulation`, parancssor és `CommandProcessor`, `stateHash`.
  - Elfogadás: azonos seed és parancssorozat két futásban azonos hash-t ad; az ütemező a megadott periódusokkal hívja a rendszereket.
  - Kipróbálás: `pnpm test`.
- [x] **M0-04 Alkalmazásváz** · `m0-04-app-shell`
  - `GameContainer`, `SimulationPort` + `LocalSimulationPort`, `GameLoop` (fix lépés, akkumulátor, réskezelés váza), `WallClock`, React HUD-váz, `i18n`, design tokenek, debug panel (időgyorsító, szünet, teljesítménykijelző).
  - Elfogadás: a debug panelen a szimulációs idő gyorsítható és megállítható; a HUD legfeljebb 4 Hz-en frissül.
  - Kipróbálás: `/?debug`.
- [x] **M0-05 Mérés: renderer és 3D réteg** · `m0-05-render-spike`
  - TSL-alapú tömeganyag csonttáblával, TypeScriptben generált helyettesítő hangyával (32 csontos elrendezés, szintetikus `walk` klip); 40 talajchunk kb. 5 ezer háromszöggel, szemcsetextúrával és takarással; üveglap; egy árnyékos fény; mérőpanel (p50/p95/p99, GPU-idő, rajzolási hívások).
  - Útvonal: `/?spike=crowd&n=300|1000&backend=webgpu|webgl2&host=plain|r3f`. A `plain` és az `r3f` gazda ugyanazokat a nézetosztályokat használja.
  - Elfogadás (ideiglenes, a fejlesztőgépen, a Chrome 4× CPU-lassításával): 300 hangyánál a CPU képkockaidő p95 ≤ 6 ms és a GPU ≤ 2 ms 1080p-n mindkét backenden; nincs 50 ms feletti akadás a betöltés után; a két backend képe legfeljebb 1%-ban tér el. A valódi gyenge gépes kapu az M11-04.
  - Kimenet: [ADR-0007](adr/0007-renderer-es-3d-reteg.md) a mért számokkal: renderer és a 3D réteg gazdája.
  - Kipróbálás: megnyitod a mérőoldalt, megnézed a számokat, elolvasod az ADR-t, és jóváhagyod a döntést.
  - Eredmény: `WebGPURenderer` + TSL WebGL2-visszaeséssel, tiszta Three.js osztályokkal; minden feltétel teljesült. A mérés újrafuttatása: `pnpm test:perf`.
- [x] **M0-06 Irányváltás: szabadtéri kolónia** · `m0-06-outdoor-direction`
  - Csak dokumentáció: [ADR-0011](adr/0011-szabadteri-szinter.md) (kertfolt és fészekszelet), [ADR-0012](adr/0012-a-jatekos-szerepe-es-a-fejlodes.md) (a játékos szerepe, fejlődés), [ADR-0013](adr/0013-evszakok-es-teles.md) (évszakok, telelés, dátumfüggő kezdés); átírt `PLAN.md`, `ARCHITECTURE.md`, `ASSETS.md` és ütemterv.
  - Kipróbálás: átolvasod a doksikat, és jóváhagyod az irányt.
- [x] **M0-07 Mérés: szabadtéri jelenet** · `m0-07-garden-spike`
  - Elsőként: az R3F-gazda és a `@react-three/fiber` függőség eltávolítása ([ADR-0007](adr/0007-renderer-es-3d-reteg.md)); a kód igazítása az irányváltáshoz: a `relocation` fázis helyett `landing`, az üveglap és a `GLASS_FARM` helyett kerti tervrajz a mérőjelenetben.
  - `/?spike=garden`:
    - 50 × 50 cm-es szintetikus magasságmezős terep;
    - példányosított fűcsomók állítható sűrűséggel;
    - helyettesítő kövek és növények;
    - perspektivikus kamera (`GardenCameraRig` első változat);
    - 300 és 1000 helyettesítő hangya a felszínen;
    - átváltás a szeletnézetre a meglévő talajchunkokkal.
  - Mérés: a `pnpm test:perf` kiegészítése a kerti jelenettel (CPU p95 4× lassítással, telítéses GPU-mérés, a két backend képének eltérése), fűsűrűség-sorozat.
  - Elfogadás (ideiglenes, a fejlesztőgépen): 300 hangyánál, közepes fűsűrűséggel a CPU p95 ≤ 6 ms és a GPU ≤ 3 ms 1080p-n mindkét backenden; nincs 50 ms feletti akadás; a két backend képe legfeljebb 1%-ban tér el.
  - Kimenet: új ADR a mért számokkal, a fű megoldásával és a minőségi fokozatok fűsűrűségével; az ADR-0007 állapota hivatkozást kap rá.
  - Kipróbálás: megnyitod a kerti mérőoldalt, körbenézel, átváltasz a szeletre, és megnézed a számokat.
  - Eredmény: [ADR-0014](adr/0014-kerti-jelenet-es-fu.md). Az ADR-0007 döntése a kertben is kitart: 300 hangyánál, közepes fűvel a CPU p95 ≤ 1,0 ms, a GPU 0,52 ms (WebGPU) és 0,88 ms (WebGL2) jelenetrajzolásonként. Fű: példányosított csomók, 50 / 120 / 300 csomó/dm² fokozatonként. A képösszevetés szabálya pontosult: a két kép az egypixeles élcsúszásokon túl 0,30%-ban tér el (nyersen 1,43%, a fűszálak élei miatt).
- [x] **M0-08 Mérés: voxel, háló és navigáció** · `m0-08-voxel-nav-spike`
  - Az eredeti M0-08 (voxel és háló) és M0-09 (navigáció és mozgás) egy lépésben, mert ugyanazt a szeletet és ugyanazt a mérőjelenetet használják.
  - Talaj: `VoxelGrid`, `SoilMaterial`, `VoxelChangeLog`, tiszta `surfaceNets()`, `WorkerMeshingService` átadható pufferekkel, `SoilView` egy kézzel rajzolt fészekkel a szelet méretében. A bejárat: a szelet teteje és a felszíni terep találkozása.
  - Navigáció: `NavSpace` felületi pontokkal és normálisokkal a szeletben, `SurfaceNav` a magasságmezőn, `Portal` a bejáratnál, régiókon átívelő `Pathfinder`, `Locomotion`, `RenderSnapshot` → `AntCrowdView` interpolációval; 50–300 kóborló helyettesítő hangya, akik ki- és bejárnak a fészekbe.
  - Elfogadás:
    - a háló zárt (teszt); chunkonként ≤ 1,5 ms a workerben; egy voxel módosítása után csak az érintett chunk(ok) hálózódnak újra; a szelet mérete rögzítve;
    - a hangyák a szeletben padlón, falon és mennyezeten, a felszínen a terepet követve járnak, a fordulók simák;
    - átjutnak a bejáraton;
    - az NPC-tick 300 hangyánál átlag ≤ 2 ms;
    - egy távolságmező ≤ 1 ms;
    - a felszíni rács felbontása rögzítve.
  - Kimenet: [ADR-0015](adr/0015-voxel-halo-es-navigacio.md) a mért számokkal.
  - Kipróbálás: a szeletnézetben kattintással ásol (Shift + kattintással betemetsz), és a járat azonnal változik; nézed, ahogy a hangyák kijárnak a kertbe és visszamennek a fészekbe.
  - Eredmény: [ADR-0015](adr/0015-voxel-halo-es-navigacio.md). Minden feltétel teljesül. A böngészőben, ásás közben: NPC-tick átlag 0,42–0,60 ms, p99 0,8–1,2 ms; egy távolságmező 0,11 ms a fészekben, 0,24–0,29 ms a felszínen; hálózás chunkonként átlag 0,83–1,04 ms a workerben. A felszíni rács 5 mm-es, a szelet 150 × 100 × 6 voxeles. A modell idejeit ezentúl CPU-lassítás nélkül, a keret harmadához mérjük, mert a Chrome lassítása a rövid feladatokat nem lassítja arányosan.
- [x] **M0-09 Blender-pipeline** · `m0-09-asset-pipeline`
  - Blender 5.3 telepítése (`brew install --cask blender`); `assets:doctor`; a `hvart` könyvtár alapjai; paletta; az első kellékek (mézharmatcsepp, elhullott rovar, kekszmorzsa, földgolyó, hulladék, kavics); `assets:build`, `assets:check`; `AssetLoader` + `PlaceholderFactory`; asset-nézegető.
  - Elfogadás: `pnpm assets:doctor` zöld; a CI jelzi az elavult receptet; hiányzó assetnél helyettesítő jelenik meg.
  - Kipróbálás: `/?viewer=props`.
  - Eredmény: [ADR-0016](adr/0016-asset-pipeline-megvalositasa.md). Minden feltétel teljesül.
    - Az `assets:doctor` kb. 2 s alatt zöld (Blender 5.3.1).
    - A hat kellék LOD0-n 1548 háromszög; a nyers `props.glb` 199 KB, optimalizálva 82 KB (gzip 49 KB).
    - A generálás bájtra azonos kimenetet ad.
    - A CI külön lépésben és tesztben is megáll elavult receptnél.
    - A hiányzó vagy hibás modell helyén a manifest méretű, formájú és színű helyettesítője áll (egység- és e2e-teszt).
    - Az `assets:adopt` és az `assets:export` az M0-10-be került, mert ott lesz először kézzel finomítható asset.
- [x] **M0-10 Hangyamodell v1** · `m0-10-ant-model`
  - `AntSpec`, testrész-generátor, `RigBuilder`, háromtámaszú járás IK-val, `idle` és `walk` klip, három részletességi szint, előnézeti képlap filmcsíkkal; `bakeAnim.ts`; a tömeganyag a valódi csonttáblával és a hangyák színtáblájával ([ADR-0017](adr/0017-hangyaszinek-es-csonttabla-adatai.md)).
  - `assets:adopt` és `assets:export` (részenkénti tulajdon, ujjlenyomatok; az M0-09-ből áthozva).
  - Elfogadás: a szerződéstesztek zöldek (nevek, háromszögkeret, hurkolódás, legalább három láb a földön, talpcsúszás < 2%).
  - Kipróbálás: **jóváhagyod a stílust** a `/?viewer=ant_worker` oldalon, valós méretben is, kerti fényben.
- [x] **M0-11 Mérés: mentés és időugrás** · `m0-11-save-spike`
  - `SaveGame` v1, `SaveCodec`, `IndexedDbSaveRepository`, migrációs lánc váza egy arany mentéssel, `WebLocksTabLock`, a `TimeKeeper` rés- és óraugrás-felismerése.
  - Elfogadás: Playwright-teszt `page.clock` segítségével: újratöltés után ugyanaz az állapot; a gép órájának visszaállítása nem ad jóváírást; két fülből csak egy szimulál.
  - Kipróbálás: újratöltöd az oldalt, megnyitod két fülön.
  - Eredmény: [ADR-0018](adr/0018-mentes-es-idougras.md). Minden feltétel teljesül (`tests/e2e/save.spec.ts`).
    - A teljes méretű próbamentés 487 KB, exportfájlként 302 KB. Éles buildben 0,6 ms másolás, 1,8 ms ellenőrzőösszeg, 0,7 ms írás.
    - A játékidő sosem csökken: az óra visszaállítása, majd helyreállítása nem ad jóváírást.
    - A második fül vár, és az első bezárásakor a friss mentésből veszi át a játékot.
    - Az oldal elhagyásakor a `beforeunload` ment, mert a Chromium a `pagehide`-ban indított írást eldobja.
    - Az M2-04-re marad: napi másolat, helyreállító képernyő, export és import a felületen, `navigator.storage.persist()`.

## M1 – Élő kert (kész fészekkel)

A kert, a kolónia és az irányítás egy előre kiásott fészekkel készül el; az ásás az M3-ban, az évszakok az M4-ben jönnek. Addig a kertben állandó, enyhe nyár van.

- [x] **M1-01 Kert és szelet** · `m1-01-garden-scene`
  - A kertfolt tervrajzból (terep, fűcsomók, kövek, lehullott levelek, egy kerti növény, bejárat, szemétdomb helye); a szelet előre kiásott fészekkel (fiókakamra, készletkamra); `GardenCameraRig` (mozgatás, nagyítás, korlátozott forgatás, határokkal), `SliceCameraRig` (szemből, ±30° billentés), `ViewSwitcher` kameraúttal; kerti háttér; a kert assetjei.
  - Kipróbálás: körbenézel a kertben, a bejáratra nagyítva átváltasz a szeletre és vissza; nem lehet „elveszni”.
  - Eredmény: [ADR-0019](adr/0019-kert-hatter-es-nezetvaltas.md).
    - A kert kézzel komponált tervrajz (`GardenGround`), minden játékban ugyanaz; a mérőjelenet is ezt mutatja.
    - Hét új kellék (három kő, három levél, pitypang) és a sütött sövény–kerítés háttér (WebP, 19 KB), 6 m-re, ködben.
    - A váltás kb. 1,1 s-os kameraút a bejáraton át; a bejáratra nagyítva vagy a HUD gombjával indul.
    - A 3D nézet külön darabban töltődik (induló JS 93 KB gzip), és a játékciklus a bemelegítése után indul.
- [x] **M1-02 Kolónia** · `m1-02-colony`
  - `Colony`, `Queen`, `Ant`, `Population`, `NameGenerator` magyar névlistával; induló állapot: királynő + 12 dolgozó; a hangyák a fészekben és a bejárat körül kóborolnak.
  - Kipróbálás: a királynő a fiókakamrában, a dolgozók a fészekben és a kertben mozognak.
  - Eredmény: [ADR-0020](adr/0020-kolonia-es-nevek.md).
    - A nevek kedves magyar szavak; egyik sem anyakönyvezhető utónév. Ha elfogynak, „melléknév + szó” párok jönnek.
    - A kolónia (nevek, korok, a királynő kamrája) a mentés 2-es sémájában van; a régi mentések az induló kolóniát kapják.
    - A hangyák helye az M1-06-ig nem modellállapot: újratöltéskor új helyről indulnak.
    - A királynő a dolgozó modellje másfélszeres méretben, amíg nincs saját modellje (M2-01); a nevek a `/?debug` panelen látszanak.
- [x] **M1-03 Kijelölés és adatlap** · `m1-03-selection`
  - `Picker` (interpolált pozíciókon, ≥ 14 px sugár, mindkét nézetben), kiemelés, követő kamera, `AntCardPresenter`, naplóstílusú adatlap (név, kor, kaszt, feladat), `RenameAnt` parancs.
  - Kipróbálás: rákattintasz egy hangyára, megnyílik az adatlapja, követed, átnevezed.
  - Eredmény: [ADR-0021](adr/0021-kijeloles-es-kovetes.md).
    - A kattintás azonnal követésbe veszi a hangyát; a kamera ráközelít, és vele megy a bejáraton át is. Elhúzásra elengedi, a „Kövesd” gomb újra követi; Esc vagy egy üres helyre kattintás bezárja.
    - Az adatlap egy naplósor: „dolgozó, 15 napos, épp pihen a kertben.” A tevékenység a modellből jön (`Ant` lekérdezés); a munkákkal (M1-06) bővül.
    - A kijelölt hangya alatt aranyszínű gyűrű; az egérmutató kézzé válik a hangyák fölött.
- [x] **M1-04 Készletek és állapotjelzők** · `m1-04-needs`
  - `Stores`, `NeedsEvaluator`, `Metabolism` szabály, a Lasius niger fajprofil forrásokkal, `HudPresenter`, öt állapotjelző ikonnal és színnel.
  - Elfogadás: a lépésméret-függetlenségi teszt zöld.
  - Kipróbálás: időgyorsítással a cukor- és a fehérjejelző csökken.
  - Eredmény: [ADR-0022](adr/0022-keszletek-es-merok.md).
    - A tulajdonos döntése szerint most csak a cukor- és a fehérjejelző van kint; a víz és a páratartalom az M1-09-cel, a tisztaság az M1-10-zel jön.
    - A kezdő tartalék élelem nélkül kb. két valós napig tart normál tempóban (40 biológiai nap); a jelző azt mutatja, hány napra elég a készlet.
    - Az új játék a Kolónia fázisban indul (az alapítás ×200-as tempója órák alatt kiürítené a készletet); mentési séma 3.
- [x] **M1-05 Véletlen élelem** · `m1-05-food` ([ADR-0023](adr/0023-veletlen-elelem-es-a-kert-ideje.md))
  - `FoodSpawner` résekhez kötött, seedelt húzással; ételtárgyak a felszínen (mézharmatcsepp, elhullott rovar, magvak, kekszmorzsa, almaszelet), több méretváltozattal; a kint maradt étel romlása.
  - Elfogadás: azonos seed mellett élőben és nagy lépésekkel ugyanott, ugyanaz az élelem jelenik meg (teszt).
  - Kipróbálás: időgyorsítással nézed, ahogy élelem jelenik meg a kertben.
- [x] **M1-06 Munka I: gyűjtés és behordás** · `m1-06-foraging` ([ADR-0024](adr/0024-gyujtes-es-behordas.md))
  - `JobBoard`, `DemandPlanner`, `LaborAllocator` (hasznossági pontszám), `NpcBrain` akciókkal, `WorldOps`, `TripStats`; szilárd falat a rágóban, folyadék a begyben (potrohteltség).
  - Elfogadás: a jelzők csak a beérkezett élelemmel javulnak; egy munkára legfeljebb annyi hangya megy, ahány férőhelye van.
  - Kipróbálás: a dolgozók megtalálják, ellepik, darabolják és behordják az élelmet.
  - Eredmény:
    - **Felderítés:** felderítők járőröznek a kertben. A megtalált élelemből mintát visznek haza, és munkát írnak ki. A kint dolgozók száma a legidősebbekből jön: a negyedük, ismert élelemnél és fogyó készletnél legfeljebb a felük.
    - **Teher:** egy falat 1 mg; egy begynyi folyadék 0,8 mg, 80 s ivással. A számok a Lasius niger irodalmából vannak, az ADR-ben forrásokkal.
    - **Mentés:** a hangyák helye és munkája modellállapot, 5-ös séma. Betöltés után lépésről lépésre ugyanúgy folytatódik.
    - **Látvány:** a telt begy duzzadó potrohként, a falat a rágók előtt látszik, az élelem zsugorodik.
    - **Debug:** a panelen élelmet lehet ledobni a bejárat közelébe.
    - A `carry_walk` és a `feed` klip a tulajdonos döntése szerint az M1-07-ben készül.
- [x] **M1-07 Levéltetű-telep** · `m1-07-aphids` ([ADR-0025](adr/0025-leveltetu-telep-es-a-noveny.md))
  - `PlantStem` navigációval, `AphidColony` logisztikus növekedéssel, `tendAphids` munka és `tend` klip, mézharmat a begyben; a levéltetű és a növény assetje; a `carry_walk` és a `feed` klip (az M1-06-ból).
  - Kipróbálás: a hangyák felmásznak a növényre, fejik a levéltetveket, és mézharmatot visznek haza.
  - Eredmény:
    - **Növény:** a pitypang (a tulajdonos döntése) saját régió. A hangyák a talajról a rögzített járólevélen át a virágszárra másznak, négy sávon, a szár körül is. Az út a recept állandóiból épül, teszt veti össze őket.
    - **Útkeresés:** a `Pathfinder` több régión át vezet (fészek → kert → növény).
    - **Telep:** logisztikus növekedés (r = 0,36 / nap, legfeljebb 60), levéltetűnként 0,1 mg mézharmat óránként, gondozva kétszer annyi. A kert idejének perces réseiben lép, így a betöltött játék hash-re egyezik.
    - **Munka:** egy felderítő megtalálja és hírt visz (`AphidsFound`), utána a `tendAphids` munka hívja a fejőket (0,15 hangya / levéltetű, legfeljebb 8). A fejők 30 másodperces körökben töltik a begyüket, és hazaviszik.
    - **Mentés:** 6-os séma, `world.aphids`; 5 → 6 migráció és arany mentés.
    - **Látvány:** `carry_walk`, `feed`, `tend` klip; a levéltetvek a száron, a létszámnak megfelelően.
    - **Debug:** a panel mutatja a fejőket, a fejőutakat és a telepet.
    - A mézharmat-bevétel még kicsi a fogyasztáshoz képest; a hangolás az M2-08 dolga.
- [x] **M1-08 Irányítás** · `m1-08-directives` ([ADR-0026](adr/0026-munkamegosztas-es-jelolesek.md))
  - `WorkShares` és `SetWorkShares`, felszíni jelölések (`MarkSurface`, `ClearMark`, `MarkRegistry`, `MarkerView`), `ColonyController`, munkamegosztás-panel.
  - Elfogadás: az arányok eltolása forgatókönyvtesztben eltolja a munkák megoszlását; a „kerüljétek” területre nem kerül munka.
  - Kipróbálás: több gyűjtőt kérsz, megjelölsz egy almaszeletet, és egy követ elkerültetsz.
  - Eredmény:
    - **Arányok:** két csúszka (gyűjtés, levéltetű-gondozás), együtt 100%; az egyik mozgatása arányosan igazítja a másikat. A kint dolgozókból minden munka legfeljebb a saját részét kapja, a 0%-os munkát nem végzik. A felderítés arány nélkül fut.
    - **Gyűjtőhely:** az ottani munkák háromszoros pontszámot kapnak, és a felderítők arra is járnak.
    - **Kerülendő hely:** oda nem kerül munka, és a hangyák kikerülik (többletköltség az útkeresésben, nem fal). A bejárat környéke nem jelölhető.
    - **Kezelés:** az `Irányítás` panel a bal alsó sarokban; bekapcsolt eszköznél célkereszt és előnézeti gyűrű a kertben, kattintásra lekerül a jelölés, Esc-re kikapcsol. A jelölések a talajon zöld és piros korongként látszanak.
    - **Mentés:** 7-es séma, `directives.workShares` és `world.marks`; 6 → 7 migráció és arany mentés.
    - **Mért megoszlás** (13 hangya, három seed): 90%-os gyűjtésnél kb. 3 hordó és szinte nulla fejő, 10%-nál nulla hordó és kb. 2 fejő.
- [x] **M1-09 Időjárás, víz és páratartalom** · `m1-09-weather` ([ADR-0027](adr/0027-idojaras-nedvesseg-es-viz.md))
  - `WeatherSystem` (Markov-lánc 1 órás réseken), eső, szárazság, hőség; `MoistureField` a felszínen és a szeletben (beszivárgás, szétterjedés, párolgás); ivás esőcseppből és nedves földből; behúzódás esőben; `WeatherView` (eső, nedves terep); `DebugSetWeather`.
  - Elfogadás: a véletlen időjárás résfüggetlen (teszt); a szabályok lépésméret-függetlenek.
  - Kipróbálás: a debug panelen esőt kérsz: a hangyák behúzódnak, a talaj nedves lesz, majd kiszárad.
  - Eredmény:
    - **Időjárás:** derült, borult, eső, szárazság, kánikula; Markov-lánc a kert óráin, „nyári átlag” (a tulajdonos döntése): kb. minden harmadik napon egy kétórás zápor, hetente egy száraz és egy forró időszak. Az előrejelzés pontos, a debug panel rögzíthet egy fajtát.
    - **Nedvesség:** két durva mező (a kert 20 mm-es, a szelet 10 mm-es cellákban), tízperces résekben. Az eső áztat, a kő, a levél és a fű takar, a víz a fészekben lefelé szivárog és szétterjed, a párolgás az időjárástól függ.
    - **Víz:** harmadik erőforrás a készletben. A hangyák a nedves fészekföldből isznak, és esőben a cseppeket a begyükben hordják haza; szárazságban és kánikulában többet fogyasztanak.
    - **Jelzők:** víz (hány napra elég) és páratartalom (a fiókakamra nedvessége). A páratartalomnak még nincs hatása: a fiókákkal jön (M2-01, M2-02).
    - **Esőben** a kinti munka szünetel, a hangyák hazamennek. A mézharmat lemosódik, a keksz és az alma elázik, utána több az elhullott rovar.
    - **Látvány:** esővonalak, sötétebb nedves talaj a kertben és a szeletben, időjárás szerinti fények; a HUD-on a mostani időjárás és hat óra előrejelzés.
    - **Mentés:** 8-as séma, `world.weather`, `world.moisture`, `stores.water`; 7 → 8 migráció és arany mentés.
    - A harmat és a déli pihenő a napszakkal jön (M1-12).
- [x] **M1-10 Hulladék és tisztaság** · `m1-10-waste` ([ADR-0028](adr/0028-hulladek-es-takaritas.md))
  - `Spoilage` a fészekben, hulladék és ételmaradék kihordása a felszíni szemétdombra, `clean` munka, tisztaságjelző.
  - A tulajdonos döntése szerint a takarítás harmadik csúszka a munkamegosztásban (gyűjtés, levéltetű-gondozás, takarítás, együtt 100%).
  - Kipróbálás: a fészekben megromlik egy maradék, a hangyák kihordják a szemétdombra.
  - Eredmény:
    - **Hulladék:** a szilárd falat ehetetlen része a gyűjtővel jön haza, és a fészekben hulladék lesz. Egy rovarfalatból 0,8 mg, egy kekszfalatból 0,27 mg. A tele jelzőn felüli fehérje 2 biológiai nap felezési idővel megromlik, és szintén hulladék lesz; a cukor nem romlik (a tulajdonos döntése).
    - **Takarítás:** `cleanNest` munka 0,5 mg hulladéktól, legfeljebb 4 hellyel. A takarító 1 mg-ot visz a raktárkamrából a bejárat melletti szemétdombra; egy út kb. 30–35 s. Esőben hazaviszi, amit cipel. Ha a szemétdomb kerülendő jelölésben van, nem takarítanak.
    - **Harmadik csúszka:** gyűjtés, levéltetű-gondozás, takarítás, új játékban 40/40/20, egész százalékos lépéssel. A kvóták a kint dolgozók létszáma mínusz az első felderítő felett oszlanak el; enélkül a takarítás sosem jutott sorra a hordás mellett.
    - **Tisztaságjelző:** ötödik jelző seprűikonnal; 0, ha hangyánként 0,4 mg hulladék van a fészekben. Még nincs más hatása; a penész és a betegség épít majd rá (M10-03, M5-01).
    - **Szemétdomb:** a kertben a Blenderből jövő `waste` kellék darabjai, 0,25 mg-onként egy, legfeljebb 120; a kupac nő és magasodik.
    - **Debug:** „Hulladék a fészekbe” gomb (+2 mg), hulladék és takarítóutak a panelen.
    - **Mentés:** 9-es séma (`world.colony.waste`, takarítóutak, cipelt hulladék); 8 → 9 migráció (a takarítás 20%, a régi arányok a maradék 80%-on) és arany mentés.
- [x] **M1-11 Tömeg és részletesség** · `m1-11-crowd` ([ADR-0029](adr/0029-tomeg-es-reszletesseg.md))
  - `Occupancy`, sávtartás, holtpontmentes áthaladás (a bejáratnál is); távolság szerinti részletességi szint hiszterézissel; látható példányok tömörítése; debug-parancs a létszám felhúzására.
  - Elfogadás: 300 hangyánál tartja a teljesítménykeretet; 10 perc alatt nincs beragadt hangya (forgatókönyvteszt).
  - Kipróbálás: a debug panelen 300 hangyára állítod a kolóniát.
  - Eredmény:
    - **Foglaltság:** cellánként legfeljebb 2 hangya. Tele cella előtt a hangya másik, továbbvivő cellát vagy kitérést választ, a hangyához képest jobbra; ha nincs hely, áll. 1,5 másodpercenként egyszer, a saját pillanatában akkor is belép, így nincs holtpont. A célcella (kamra, bejárat, raktár) mindenkit befogad. A mentés nem változik.
    - **300 hangya:** a debug panel „Kolónia” csoportjában új játék 12, 50, 150 vagy 300 dolgozóval (`?debug&ants=N`, legfeljebb 500). Futás közben a kolónia a fiókákkal nő majd (M2-01).
    - **Részletesség:** a rajzolt hossz szerint 60 és 18 px-nél vált, 15% hiszterézissel; szintenként egy rajzolási hívás, a legegyszerűbb nem vet árnyékot. Csak a látógúlán belüli hangyák kerülnek a pufferbe.
    - **Mérés** (fejlesztői gép, 300 dolgozó): a kert áttekintésében 5,2 ezer, a teljes szeletben 31 ezer háromszög a hangyákra (eddig 60–370 ezer lett volna); a szimuláció ×8-on képkockánként átlag 0,3 ms, csúcs 0,8 ms.
    - **Forgatókönyv:** 10 perc 300 hangyával, a leghosszabb beszorulás 3 s; sorra kerülés nélkül 599 s lett volna.
- [x] **M1-12 Napszak** · `m1-12-day-night` ([ADR-0030](adr/0030-napszak-harmat-es-beallitasok.md))
  - `Calendar` port (napszak), `DayCycle`, `LightingRig` hat kulcsállással (nap, hold), `rest` klip; Beállítások v1: napszakkövetés kapcsoló, minőségi fokozat.
  - Az M1-09-ből: harmat hajnalban (ivás a fűszálakról), déli pihenő szárazságban és kánikulában.
  - Elfogadás: a fények mindig az órát követik; a kapcsoló csak a viselkedésre hat.
  - Kipróbálás: a debug panelen átállítod a napszakot, ki-be kapcsolod a követést.
  - Eredmény:
    - **Napszak:** a nap valódi magassága és iránya a gép órájából (a nyári időszámítás nélkül), a kert szélességén és az év napján. Decemberben 7:46 és 16:14 között van nappal, júniusban 5:01 és 20:59 között. A mentés csak a kapcsolót és a debug rögzítést tartja.
    - **Éjszaka:** a kint dolgozóknak a fele megy ki, hajnalban és alkonyatkor átmenettel. A bent kóborlók 1–3 percre elszundítanak (`rest` klip, a kártyán „szundít”).
    - **Déli pihenő:** szárazságban és kánikulában 11 és 16 óra között senki nem megy ki; a HUD „déli pihenő” bélyegzővel jelzi.
    - **Harmat:** derült és borult időben napkelte előtt 1,5 órával kezd, napkelte után 2,5 órára felszárad. A fű csúcsa csillog, és a kint járó hangya óránként 0,3 mg vizet iszik belőle, legfeljebb a tele vízjelzőig.
    - **Fények:** hat kulcsállás a napmagasság szerint, holdfénnyel és alsó határral. Az időjárás árnyalata rárakódik. A szelet éjjel legfeljebb 35%-kal halványabb.
    - **Beállítások:** fogaskerék a HUD-on. A napszakkövetés a mentésbe kerül, a minőségi fokozat (alacsony, közepes, magas) a gépen marad, és újratöltés után érvényes.
    - **Debug:** „Napszak” csoport: óra, fázis, harmat, kiküldhetők aránya; rögzítés hajnalra, reggelre, délre, alkonyra, éjfélre vagy vissza a valósra.
    - **Mentés:** 10-es séma (`world.day`), 9 → 10 migráció és arany mentés.

## M2 – Kolónia, idő, fejlődés

- [x] **M2-01 Fiókák és életciklus** · `m2-01-brood` ([ADR-0031](adr/0031-fiokak-es-petezes.md))
  - `Brood` kohorszokkal, `QueenLaying`, `BroodDevelopment`; pete, lárva, báb kellékek; királynőmodell `lay` klippel; kikeléskor új, névvel ellátott dolgozó.
  - Elfogadás: normál módban petétől dolgozóig 2–3 valós nap (forgatókönyvteszt).
  - Kipróbálás: időgyorsítással nézed, ahogy egy petéből dolgozó lesz.
  - Eredmény:
    - **Petétől dolgozóig:** 24 °C-on 12 + 18 + 14 = 44 biológiai nap. A Kolónia fázis normál tempójában (×20), a valódi időjárás-lánccal mérve 2,35–2,67 valós nap.
    - **Petézés:** a tulajdonos döntése szerint nem a létszám szorzata. Naponta 2–40 pete a dolgozók számának telítődő görbéje szerint, szorozva a királynő korával, a fehérje, a cukor és a víz jelzőjével, a fiókakamra páratartalmával és melegével, a dajkák terhével és a hellyel (300 hangyáig). A 12 dolgozós kezdő kolónia királynője naponta kb. 3 petét rak.
    - **Fejlődés:** a fiókakamra hőmérséklete az időjárásból jön (19–28 °C), a fejlődés üteme 10 és 36 °C között ehhez igazodik. A lárvák fehérjét és cukrot esznek a készletből, a fejlődésükkel arányosan; kevés élelemnél lassabban nőnek.
    - **Kikelés:** a kész bábból névvel ellátott dolgozó lesz (`AntHatched` esemény). A fiókakamrában kezd, és a következő döntésétől dolgozik. A munka tömbjei előre 300 hangyára foglaltak.
    - **Királynő:** saját Blender-modell (8,5 mm, nagy potroh, szárnycsonkok) a `lay` klippel, amelyet minden petézés után pár másodpercig játszik. A kijelölés a dolgozók és a királynő tömegéből is választ.
    - **Fiókák a szeletben:** pete-, lárva- és bábkellék, szakaszonként egy kupacban a fiókakamra alján; a lárva a fejlődésével nő, a teli kupac dombbá magasodik.
    - **HUD:** a fejléc alatt a létszám és a fiókák („13 hangya · 30 pete · 0 lárva · 15 báb”).
    - **Debug:** „Fiókák” csoport: a fiókák, a felnőttek a határhoz képest, a petézés tényezőnként, a fejlődés (meleg, a lárvák ellátottsága); +5 pete, +5 lárva, +5 báb.
    - **Mentés:** 11-es séma (`world.colony.brood`), 10 → 11 migráció és arany mentés.
- [x] **M2-02 Dajkálás és munkamegosztás** · `m2-02-nursing`
  - Lárva- és királynőetetés, fiókák áthordása nedvesebb vagy szárazabb kamrába, a `taskAffinity` korgörbéje a játékos arányaival együtt.
  - Elfogadás: a fiatal dolgozók többnyire bent, az idősebbek többnyire kint dolgoznak (forgatókönyvteszt).
  - Kipróbálás: az adatlapokon követed, ki mit csinál.
  - Eredmény: [ADR-0032](adr/0032-dajkalas-es-munkamegosztas.md). Az elfogadási feltétel teljesül.
    - **Munkamegosztás:** a faj korgörbéi döntenek. Kint a kinti munkára legkészebbek (a legidősebbek) dolgoznak, a játékos arányai szerint. Bent a dajkálásra legkészebbek (a legfiatalabbak) dajkálnak, annyian, amennyit a fiókák és a királynő kívánnak: három lárvánként egy, a pete és a báb kevesebb munka, a királynőnek kettő. A forgatókönyvteszt (40 dolgozó, 5 perc): az idősebb harmad ideje több mint felét kint tölti, a fiatalabb harmad kevesebb mint tizedét, és minden dajka fiatalabb minden kint dolgozónál.
    - **Dajkák:** a készletkamrában teleszívják a begyüket, aztán etetik a királynőt (ha kettőnél kevesebb dajkája van), a lárvákat, végül tisztogatják a petéket és a bábokat, a `feed` klippel. Kevés dajkánál a lárvák lassabban nőnek (a `care` arányában esznek), és a királynő is kevesebbet rak (új tényező: „dajkálás”). A dajkakorú dolgozók éjjel és a déli pihenőben sem szunyókálnak, ahogy a valóságban.
    - **Két fiókakamra:** a mély (104 mm, a királynőé) mellé a szelet eddig cél nélküli, sekély kamrája (36 mm) került. A `BroodSiting` szabály a petéknek és a lárváknak a nedvesebbet, a bábnak a szárazabbat választja, hiszterézissel; a dajkák egyenként hordják át őket (a peték hatos csomagban). Tartós szárazságban a sekély kamra kb. 10 kerti óra alatt szárad ki annyira, hogy a bábok helye oda kerüljön; a dajkák ezután egy-két perc alatt felhordják őket.
    - **Adatlap:** „eteti és tisztogatja a fiókákat”, „eteti a királynőt”, „teleszívja a begyét”, „bábot visz a szárazabb fiókakamrába” és társaik; a cipelt fióka a rágóban látszik, saját színnel.
    - **Debug:** „Dajkák” (dajkák / igény, ellátás) és „Fiókakamrák” (mélység, nedvesség, melyik szakasz helye, hány fióka) sor; a petézés tényezői közt a „dajkálás”.
    - **Mentés:** 12-es séma (kohorszonként a kamra, szakaszonként a kijelölt kamra), 11 → 12 migráció és arany mentés egy bábot cipelő dajkával. A futás közbeni mentés–betöltés egy cipelt bábbal is ugyanoda vezet (forgatókönyvteszt).
    - **Mérés** (fej nélkül, 300 dolgozó, 70 fióka, 16 dajka): képkockánként átlag 0,07 ms, p99 0,57 ms (fiókák nélkül 0,05 és 0,50 ms).
- [x] **M2-02b Rendrakás** · `m2-02b-cleanup`
  - Beszúrt lépés az M2-02 utáni áttekintés nyomán: a távollét elve, méretkorlát gépi ellenőrzéssel, és a futás közbeni mentés pontossága. A későbbi lépések sorszáma nem változik.
  - Elfogadás: a játék viselkedése nem változik (az állapot-hash bitre azonos); a futás közbeni mentés–betöltés képkockáról képkockára ugyanoda vezet, szünet és kézi léptetés nélkül is.
  - Kipróbálás: a játék ugyanúgy néz ki és viselkedik; a debug panelen minden csoport megvan.
  - Eredmény: [ADR-0033](adr/0033-tavollet-szaballyal-meretkorlat-es-a-hurok-maradeka.md). Az elfogadási feltétel teljesül.
    - **Távollét:** szabály, ahol a hely nem számít (dajkálás, petézés, fejlődés, fogyasztás: élőben és távollétben ugyanaz a kód), hangyák, ahol a tér számít (gyűjtés, levéltetű-gondozás, takarítás, áthordás: az M2-05 a mért útidőből számol, a kalibrációs teszt veti össze). Minden lépés megnevezi a távolléti párját.
    - **Méretkorlát:** fájl legfeljebb 400 sor, függvény legfeljebb 50 sor és 15-ös kognitív komplexitás; a Biome és a `tests/arch/sizeLimits.test.ts` őrzi. A régi túllépések (7 hosszú fájl, 63 függvény) listája csak fogyhat.
    - **Szétbontva:** az `NpcBrain` 1285 sorról 246-ra (munkánként egy megbízásosztály a `labor/brain/` alatt), a `parseSaveGame` 653-ról 196-ra, a `PlantStem` 551-ről 367-re, a `GameContainer` 528-ról 209-re, a `GameScene` 610-ről 338-ra, a `DebugPanel` 665-ről 55-re. Négy forgatókönyv állapot-hashe 101 ellenőrzőponton azonos az átalakítás előtt és után.
    - **Mentés:** 13-as séma: a hurok még el nem lépett maradéka (`time.pendingMs`), 12 → 13 migráció és arany mentés. A fiókás és a levéltetves betöltési teszt most képkockánként, szünet nélkül fut; a javítás nélkül mindkettő elbukik.
- [x] **M2-03 Nehézség és elhullás** · `m2-03-difficulty`
  - Három `DifficultyPolicy`, `Mortality` (öregség, éhezés, szomjazás), a királynő legyengülése (valósághű módban halála), tetemek kihordása (`dead` klip), új játék párbeszéd (kolónia neve, királynő neve, nehézség).
  - Életrajz ([ADR-0034](adr/0034-fejlesztesek-megfigyelesek-es-kerti-ev.md)): az adatlapon a kikelés napja, a hordott falatok, a fejőutak, az etetett fiókák és néhány „első”; az ismerős (átnevezett, kijelölt vagy követett) hangya halála esemény, amit az M2-06 naplója csendes sorként mutat.
  - Távolléti pár: az elhullás szabály (közös kód); az életrajz számlálói távollétben a `ThroughputLabor` arányában nőnek (M2-05).
  - Elfogadás: gyerekmódban egy hónapnyi szűkösség után sincs elhullás; normál módban éhezésnél van; a királynő csak valósághű módban pusztulhat el.
  - Kipróbálás: új játékot indítasz gyerekmódban és normál módban; egy kijelölt hangya adatlapján látod, mit csinált eddig.
  - Eredmény: [ADR-0035](adr/0035-nehezseg-elhullas-tetemek-es-uj-jatek.md). Az elfogadási feltétel teljesül (forgatókönyvteszt: `tests/scenario/mortality.test.ts`).
    - **Nehézség:** három mód adatként (`content/balance/difficulty`), a kolónia egész életére. Gyerek: fele fogyasztás, senki nem hal meg. Normál: valós fogyasztás, kb. egy valós nap türelem után naponta a dolgozók kb. negyede hullik el, a legidősebbek előbb; a királynő és az utolsó három dolgozó megmarad. Valósághű: fele türelem, másfélszeres ütem, a királynő és a kolónia is elpusztulhat.
    - **Elhullás:** három új szabály. `Privation`: az ínség órái, lassulás, fiókaevés (előbb a peték, aztán a legkisebb lárvák), elhullás, a királynő gyengülése. `Aging`: hangyánként saját élettartam a faj görbéjéből (átlag kb. másfél év, a kinti munka koptat). `CorpseDecay`: a kerti tetem kb. három biológiai nap alatt eltűnik. A szabályok az `economy`-ban a munka előtt futnak, a halál egyetlen kapuja a `Colony.lose`.
    - **Tetemek:** a hangya ott fekszik, ahol meghalt, az új `dead` klippel; a fészekben rontja a tisztaságot, a takarítók kihordják a szemétdombra („egy elhullt társáért megy”, „elhullt társát viszi ki a szemétdombra”).
    - **Búcsú gyerekmódban:** a nagyon öreg hangya kisétál a kert szélére, és eltűnik, tetem nélkül.
    - **Életrajz:** az adatlapon a hazahordott falatok, a fejőutak, az etetések, a takarítóutak és három „első” (ez utóbbiak a játékban kikelt hangyáknál; a kezdő kolónia hangyái a játék előtt is jártak kint). Az ismerős (átnevezett, kijelölt vagy követett) hangya haláláról csendes, 45 másodperc alatt elhalványuló sor szól a kolónia kártyája alatt; az adatlapja emlékkártyaként megmarad, és később is megnyitható, amíg a sor látszik. A kolónia legfeljebb 60 hangyára emlékszik (az M2-06 naplójához).
    - **Új játék:** mentés nélkül párbeszéd kér nevet a kolóniának és a királynőnek (kedves szavakat ajánl), és módot. A beállításokból új kolónia indítható, megerősítéssel; a régi utolsó mentése régebbi másolatként megmarad. A kolónia neve a kártyája élén áll.
    - **Debug:** „Elhullás” csoport (mód, éhség és szomjúság a türelemhez mérve, tempó, a királynő ereje, tetemek és emlékek; „Készletek kiürítése”, „A kijelölt hangya öregítése”); új URL-kapcsoló: `&difficulty=kid|normal|realistic`.
    - **Mentés:** 14-es séma (nehézség, kolónianév, életrajzok, ismerős és búcsúzó jelző, a királynő erőnléte, ínség, tetemek, emlékek), 13 → 14 migráció és arany mentés. A futás közbeni mentés–betöltés tetemmel és megemlékezett hangyával is ugyanoda vezet.
    - **Távolléti pár:** az elhullás szabály (közös kód); a tetemkihordás a takarítás része, az életrajz számlálói távollétben a `ThroughputLabor` arányában nőnek (M2-05). A távollét módonkénti korlátja is az M2-05-é.
    - **Rendrakás:** szétbontva a `LocalSimulationPort` (462 → 322 sor, a válaszok az `application/queries` alatt), a `colonyLabor` (415 → 254), a `startGame`, a `SelectionView.update`, a `tools/assets/validate.ts` (466 sor → tíz kis fájl) és a `tools/assets/build.ts`; a régi mérettúllépések listája ennyivel rövidebb.
- [x] **M2-04 Mentés** · `m2-04-save`
  - A teljes `SaveGame` (kert, szelet, jelölések, levéltetvek, időjárás, utasítások), mentés parancs után, napi másolat, helyreállító képernyő, export és import, `navigator.storage.persist()`. A váz (boríték, ellenőrzés, migrációk, 3 másolatos gyűrű, 60 s-os és elhagyáskori mentés, fülzár) az M0-11-ben elkészült.
  - Elfogadás: a futás közbeni mentés–betöltés ugyanoda vezet, mint a megszakítatlan futás (forgatókönyvteszt).
  - Kipróbálás: bezárod és megnyitod; exportálsz, majd importálsz.
  - Eredmény: [ADR-0036](adr/0036-mentesek-napi-masolat-es-helyreallitas.md). Az elfogadási feltétel teljesül (forgatókönyvteszt: `tests/scenario/saveResume.test.ts`: egy forgalmas kolónia futás közben a tárolón és a fájlon át is mentve, a megszakítatlannal együtt léptetve 90 másodpercig, később kiadott parancsokkal is ugyanazt a hash-t adja).
    - **Tartalom:** a `SaveGame` a 14-es sémával már teljes volt; sémaváltás nem kellett.
    - **Másolatok:** az adatbázis 2-es verziója. A gyűrű mellett a nap első mentése az utolsó öt mentett napról, ugyanabban a tranzakcióban, és egy csere előtti állapot. Minden csere (új kolónia, import, visszatöltés) előtt a futó játék ide kerül, az okával; visszahozni csere.
    - **Mentések oldala:** a beállításokból nyílik („Mentések…”), fölötte egy sor a legutóbbi mentésről és a tartós tárolásról. Export fájlba (`hangyavilag-<kolónia>-<idő>.hvsave`), import fájlból (előbb megmutatja, mi van benne), a napi másolatok és a csere előtti állapot visszatöltése, a gomb után két kérdéssel; a csere újratöltéssel indul.
    - **Betöltési hiba:** ha csak a gyűrű régebbi másolata tölthető be, a játék abból indul, egy 60 másodperces halk sorral. Ha egyik sem, a helyreállító oldal jön (ugyanez az oldal): napi másolat, csere előtti állapot, import vagy új kolónia; a sérült másolatok nyersen letölthetők. Az újabb buildből származó mentésnél csak újratöltést kér.
    - **Mentés parancs után:** 1 másodperccel a játékos utolsó parancsa után.
    - **Tartós tárhely:** minden indulás után kéri, amíg a böngésző meg nem adja; tartósság nélkül a beállítások exportot javasolnak.
    - **Távollét:** az import és a visszatöltés óta eltelt idő távollét; az M2-05-ig eldobott rés, így a kolónia pótlás nélkül folytatódik.
    - **Tesztek:** a napi másolatok terve, az archívum (lista, visszatöltés, csere, import, sérült fájl, 1-es adatbázis frissítése), a `SavesController`, a `SavesPresenter`, a parancs utáni mentés; füstteszt az exportra és importra, a csere előtti állapot visszahozására, a régebbi másolatra visszalépésre és a helyreállító oldalra.
- [x] **M2-05 Távollét** · `m2-05-catch-up`
  - `ThroughputLabor` (gyűjtés, levéltetű-gondozás, dajkálás, takarítás), `CatchUpRun` időszeletelve és a résekhez igazítva, haladásjelző, `AgentReseater`, nehézség szerinti korlát, kalibrációs teszt és `tools/calibrate.ts`.
  - A távollét elve ([ADR-0033](adr/0033-tavollet-szaballyal-meretkorlat-es-a-hurok-maradeka.md)): a szabályok közösek; távolléti párt csak a térbeli munkák kapnak (gyűjtés, levéltetű-gondozás, takarítás, áthordás), a mért útidőből.
  - Elfogadás: a kalibrációs teszt ±25%-on belül; 72 óra kiszámítása ≤ 150 ms; élőben és távollétben ugyanaz az időjárás és élelem.
  - Kipróbálás: a debug panelen 8 órát ugrasz előre; hihető állapot fogad.
  - Eredmény: [ADR-0037](adr/0037-tavollet-visszajatszas-es-atereszto-munka.md). Az elfogadási feltételek teljesülnek:
    - kalibráció: `tests/scenario/calibration.test.ts`; a teljes táblázat a `pnpm calibrate`-tel, az élelem 0,92–1,09;
    - 72 óra 300 dolgozóval kb. 60 ms: `tests/scenario/catchUpPerf.test.ts`;
    - ugyanaz az időjárás és élelem: `tests/scenario/catchUp.test.ts`.
    - **A rés:**
      - 2 percig élő visszajátszás, fölötte távollét 5 perces (legfeljebb 8640) lépésekben;
      - a módonkénti korláton túli részt a kolónia az elején átpihenti, közben a kert ideje megy (gyerek 24 óra, normál 3 nap, valósághű nincs korlát);
      - a leszállás és az alapítás alatt a rés elvész.
    - **Futás:** 8 ms-os szeletek, 100 ms után haladásjelző („Utolérjük a kertet”). Közben nincs élő lépés és mentés, a végén azonnal ment. Az események távollétben a naplóba mennek, nem a felületre.
    - **Távolléti munka** (`domain/labor/away`): beosztás a játékos arányai és az élő pontszám szerint; felderítés a mért távolsággörbével; behordás, fejés, takarítás (előbb a tetemek); dajkálás szabállyal és áthordás csomagokban; az életrajzok tettei sorban a munka hangyáihoz.
    - **Útidő:** fajtánként, a részekből (út, harapás vagy ivás, felmászás, lerakás), nem a `TripStats` kevert átlagából; ez az ADR-0033 pontosítása.
    - **Visszahelyezés:** a pótlás után a gyűjtők a bejárat és a munkájuk között, a fejők a növénynél, a felderítők a járőrpontokon, a dajkák a fiókakamrában állnak.
    - **Debug:** „Távollét” csoport: előreugrás 2 perccel, 1 és 8 órával, 1 és 3 nappal; a rések, az eldobott idő, a legutóbbi pótlás módja, lépései, költsége és eseményei.
    - **Mentés:** nincs sémaváltás.
    - **Rendrakás:** a `DebugPresenter` 400 sor alá került (a nézetmodellek a `debugModels`-ben), lekerült a régi túllépések listájáról.
    - **Távolléti pár:** ez a lépés maga a pár. A gyűjtés, a fejés, a takarítás és az áthordás áteresztő munka (`AwayWork`, `AwayNursing`), a többi szabály közös kóddal.
- [x] **M2-06 „Amíg távol voltál”** · `m2-06-away-summary`
  - `AwayJournal`, `AwaySummaryPresenter`, naplóoldal-összefoglaló (időjárás, talált élelem, kikelt, elpusztult, „pihent” idő).
  - Kipróbálás: előreugrasz az időben, és az összefoglaló felsorolja, mi történt.
  - Eredmény: [ADR-0038](adr/0038-tavollet-osszefoglalo-es-lezaro-oldal.md). Forgatókönyvteszt: `tests/scenario/awaySummary.test.ts`; e2e: `tests/e2e/debug.spec.ts`.
    - **Összefoglaló:** néhány mondat és alatta egy táblázat. A mondatok szólnak:
      - a távollét hosszáról és az átpihent részről;
      - a többnyire jellemző időjárásról és az esős órákról;
      - a megjelent és az elhordott falatokról, a behordott cukorról, fehérjéről és vízről, a mézharmatról, a felfedezett levéltetvekről;
      - a kikeltekről, az elpusztultakról okonként, az elbúcsúzottakról, az ismerősök számáról, a királynőről és a kihalásról;
      - a kihordott hulladékról és tetemekről.

      A táblázat előtte és most mutatja a dolgozókat, a fiókákat, a három készletet, a levéltetveket, a tetemeket, a fészek hulladékát és a királynő erejét.
    - **Mikor:** 2 percig nincs (a visszajátszás élőben szól). Fölötte akkor készül, ha a távollét legalább 15 perc, vagy ha ismerős hangya halt meg vagy ment el, a királynő legyengült (legalább 0,1-del) vagy elpusztult, vagy a kolónia kihalt. Rövid, csendes távollét a korábbit nem írja felül.
    - **Megjelenés:** a pótlás után magától nyílik (indulás, sokáig rejtett fül, debug ugrás); az olvasatlan újratöltés után is. Bezárva a `SeeAbsence` jelzi az olvasást, és ekkor jönnek az elhunyt ismerősök csendes sorai. A beállításokban „Amíg távol voltál – Újra elolvasom”, a következő összefoglalóig.
    - **Lezáró oldal:** ha nem maradt hangya: név, a kertben töltött napok, a legtöbb dolgozó egyszerre, a kikeltek száma, akiket ismertél és mi lett velük; „Új kolónia” és „Mentések”. Bezárható; az új kolónia útja a hírsávban marad.
    - **Mentés:** 15-ös séma (`chronicle.lastAbsence`, `world.colony.record`), 14 → 15 migráció és arany mentés valódi, 8 órás távollét után.
    - **Rendrakás:** a `GameContainer` konstruktora és a `SettingsMenu` 50 sor alatt maradt (a prezenterek csoportosítva, a fogaskerék külön komponens).
    - **Távolléti pár:** nincs új szabály; a napló a távolléti lépések eseményeiből és a kolónia előtte–utána állapotából dolgozik.
- [x] **M2-06b Döntési jegyzetek** · `m2-06b-decision-notes`
  - Beszúrt lépés ([ADR-0034](adr/0034-fejlesztesek-megfigyelesek-es-kerti-ev.md)). Ha alkalom adódik (közelgő eső, sok lárva és kevés fehérje, sok hulladék), a napló csendes jegyzetet ad két-három lehetőséggel; a választás a munkamegosztás ideiglenes eltolása (`ChooseNote`, `TemporaryDirectives`) az alkalom végéig. Válasz nélkül a jegyzet lejár, és nem változik semmi. Egyszerre legfeljebb egy jegyzet; a beállításokban kikapcsolható. Az élelemről nincs jegyzet: azt a hangyáknak kell felderíteniük.
  - Távolléti pár: távollétben nem keletkezik jegyzet; az ideiglenes eltolás lejárata szabály.
  - Elfogadás: az eltolás az alkalom végén visszaáll, élőben és távollétben ugyanakkor (teszt); válasz nélkül az állapot-hash ugyanaz, mint jegyzet nélkül.
  - Kipróbálás: a debug panelen kiüríted a készleteket és lárvákat adsz hozzá; a napló megkérdezi, keressenek-e fehérjét többen, a választásod után a kolónia paneljén megjelenik az ideiglenes eltolás, és ha mozgatod a csúszkákat, véget ér.
  - Eredmény: [ADR-0039](adr/0039-donesi-jegyzetek-es-ideiglenes-eltolas.md). Forgatókönyvteszt: `tests/scenario/decisionNotes.test.ts`; e2e: `tests/e2e/notes.spec.ts`.
    - **Alkalmak és lehetőségek:**
      - eső a következő 2 órában: „Hordjanak be még gyorsan”, „Jöjjenek haza már most”, „Fejjenek még gyorsan”;
      - a fehérje mérője 35 alatt, legalább max(5, 0,2 × dolgozó) lárvával: „Keressenek fehérjét többen”, „A levéltetvek várjanak”;
      - a tisztaság 35 alatt: „Takarítsanak többen”;
      - mindegyiknél „Maradjon így”.
    - **Hatás:** a választott munka legalább 70%-ot kap, a többi arányosan csökken, és a pihenők is kimennek (mozgósítás). „A levéltetvek várjanak” a fejés arányát a gyűjtéshez adja; „Jöjjenek haza” bent tartja őket. A játékos csúszkái közben nem változnak; ha mozgatja őket, az eltolás véget ér.
    - **Vége:** amikor elered az eső, a fehérje mérője eléri az 50-et, vagy a tisztaság a 75-öt; legkésőbb 3 kerti óra után. Szabály, élőben és a pótlásban ugyanúgy.
    - **Gyakoriság:** egy jegyzet 2 valós percig vár; egy alkalom egyszer kérdez, újra csak ha közben véget ért; két jegyzet között legalább 1 kerti óra; eltolás, pótlás és nyitott összefoglaló alatt nincs jegyzet.
    - **Mentés:** 16-os séma (`directives.shift`), 15 → 16 migráció, arany mentés futó takarítási eltolással. A jegyzet maga nincs mentve.
- [x] **M2-07 Bélyegzők** · `m2-07-milestones`
  - `MilestoneTracker`, terepnapló képernyő bélyegzőkkel; a kolónia mérete a létszámkorlát körül lassan telítődik.
  - Kipróbálás: az első dolgozó kikelésekor bélyegzőt kapsz.
  - Eredmény: [ADR-0041](adr/0041-belyegzok-terepnaplo-es-a-feszek-helye.md). Forgatókönyvteszt: `tests/scenario/stamps.test.ts`; e2e: `tests/e2e/debug.spec.ts`.
    - **Bélyegzők** (18, `content/balance/stamps.ts`):
      - fiókák: az első pete, báb és dolgozó;
      - létszám: 25, 50, 100 és 200 dolgozó;
      - a kert: levéltetű-telep, mézharmat, az első falat rovarból, magból, kekszből és almából, átvészelt eső;
      - idő a kertben: 1, 7, 30 és 365 nap.

      A 300-as az M3 nagyobb fészkével jön. A `MilestoneSystem` szabály: élőben és a pótlásban ugyanúgy jár, a bélyegző ideje percre kerekített kerti idő.
    - **Terepnapló:** könyv a HUD-on a fogaskerék mellett, pöttyel, és a J billentyű. Két lapja van:
      - „Bélyegzők”: négy sor, postai bélyegek saját rajzzal; a hiányzó szaggatott üres hely a céljával. Egy bélyegre kattintva a dátum, a napló napja, egy mondatnyi érdekesség és a forrása.
      - „Amíg távol voltál”: ide költözött a beállításokból; az új összefoglaló itt nyitja meg a naplót, és felsorolja a közben kapott bélyegzőket.
    - **Kártya:** élőben azonnal, pecsételő animációval; 45 másodperc alatt elhalványul, kattintásra megnyitja a naplót. A pótlás bélyegzői az összefoglaló után egy kártyán jönnek („N új bélyeg a naplóban”).
    - **A fészek helye** (`NestRoom`): az üregek térfogata hangyánként 60 mm³-rel, a kezdő fészekben 300 hely felnőtteknek és fiókáknak együtt. A petézés tényezője 1 − telítettség²: félig telve 0,75, 90%-nál 0,19. A HUD-on „13 / 300 hangya”, 70% fölött a kolónia paneljén: „A fészek kezd megtelni”.
    - **Érdekességek:** mindegyik a megnevezett cikkel összevetve (`src/ui/i18n/huStamps.ts`); a királynő 28¾ évét és a 40 000-es kolóniát a cikkek számai váltották.
    - **Mentés:** 17-es séma (`progress.stamps`, `chronicle.lastAbsence.stamps`), 16 → 17 migráció, arany mentés 26 órás távollét után.
    - **Távolléti pár:** nincs külön; a bélyegzők szabályból és a közös kóstolási kapuból (`FoodTasting`) járnak.
- [x] **M2-07b Megfigyelések** · `m2-07b-observations`
  - Beszúrt lépés ([ADR-0034](adr/0034-fejlesztesek-megfigyelesek-es-kerti-ev.md)). „Megfigyelések” oldal a terepnaplóban, mindig 3 nyitott feladattal (`content/observations`), abból, amit a kolónia állapota és az évszak lehetővé tesz. A feladat kattintással teljesül: a játékos rákattint egy hangyára, amelyik épp azt csinálja (`RecordObservation`, a modell a tick határán ellenőrzi). Jutalma egy érdekesség a témáról, két szövegszinten, forrással; a teljesítettek visszaolvashatók.
  - Távolléti pár: nincs, csak a játékos teljesítheti.
  - Elfogadás: egy feladat csak akkor teljesül, ha a hangya tényleg azt csinálja (teszt); minden érdekességnek van forrása.
  - Kipróbálás: megnyitod a terepnaplót, kiválasztasz egy feladatot, megkeresed a hangyát, és elolvasod az érdekességet.
  - Eredmény: [ADR-0042](adr/0042-megfigyelesek-a-terepnaploban.md). Forgatókönyvteszt: `tests/scenario/observations.test.ts`; e2e: `tests/e2e/debug.spec.ts`.
    - **Feladatok** (15, `content/observations/observationBook.ts`): lárva- és királynőetetés, pete- és bábcipelés, a készletből merítés, pihenés, szunyókálás, hulladék- és tetemhordás, felderítés a kertben, levéltetű-fejés, mézharmat, rovar és mag hazavitele, ivás az esőből. Csak az kerül elő, ami most lehetséges (fióka, levéltetű, tetem, hulladék, étel a kertben); a nyitott feladat megmarad.
    - **Teljesítés:** bármelyik kattintás egy élő hangyára `RecordObservation`; ha a hangya épp azt csinálja, amit egy nyitott feladat kér, teljesül. Előbb nem kell feladatot választani; a feladat szövege megnevezi a helyet.
    - **Utánpótlás és csere:** a teljesített helyére a következő kerti napon (helyi éjfélkor) jön új; kerti naponta egy csere („Másikat kérek”), a cserélt később visszajöhet. Az osztás seedelt (`observations` folyam), élőben és távollétben ugyanúgy.
    - **Jutalom:** a hangyakártyán „Megfigyelted: …” sáv a rövid érdekességgel, „Bővebben” a hosszabbal, forrással; a napló gombján pötty; a „Megfigyelések” lapon a teljesítettek, a legújabb elöl.
    - **Bélyegzők:** új „Megfigyelő” sor: 1, 5 és 15 megfigyelés (összesen 21 bélyeg).
    - **Érdekességek:** mindegyiknek van forrása (`src/ui/i18n/huObservations.ts`, a teszt őrzi); rokon fajnál „Egy rokon fajnál…” kezdetű, és a forrás latinul megnevezi a fajt.
    - **Mentés:** 18-as séma (`progress.observations`), 17 → 18 migráció, arany mentés két megfigyeléssel és egy cserével.
    - **Szövegszint:** most a rövid mondat és a „Bővebben”; a beállítás az M5-tel jön.
- [x] **M2-07c Krónika és napi adatsor** · `m2-07c-chronicle`
  - Beszúrt lépés ([ADR-0040](adr/0040-kronika-kiralyno-statisztika-vadaszat-es-kertreszek.md)). A `Chronicle` tartós eseménysorokkal bővül: a kiemelt és a fontos események (bélyegzők, „elsők”, létszámhatárok, ínség, ismerős hangya halála vagy búcsúja, nagy eső és szárazság, lakoma, a királynő állapotváltozása) kóddal, paraméterekkel, kerti idővel és az érintett hangyákkal. A terepnaplóban ikonos idővonal, naponként; kattintásra szöveg két szövegszinten és ugrás az adatlapra vagy az emlékkártyára; szűrés kategória szerint.
  - Napi adatsor: kerti naponként egy összesített sor (dolgozók, fiókák szakaszonként, a három készlet, kikeltek, elhullottak, behordott élelem, időjárás). A grafikonok az M2-07e-ben jönnek; a gyűjtés azért indul itt, hogy a korai történet megmaradjon.
  - Időbélyegzők: az első hónap és az első évforduló az M2-07 bélyegzői közé kerül.
  - Távolléti pár: nincs külön; a krónika és az adatsor a közös eseményekből és a kerti nap határán készül, élőben és távollétben ugyanúgy.
  - Elfogadás: ugyanaz az esemény egyszer kerül a krónikába; élőben és távollétben ugyanazok a sorok keletkeznek (teszt); a krónika és az adatsor a mentés–betöltés után megmarad; egy szimulált év mentésmérete a PR-ben.
  - Kipróbálás: előreugrasz néhány napot, megnyitod a krónikát, és egy kikelés ikonjáról megnyitod a hangya adatlapját.
  - Eredmény ([ADR-0043](adr/0043-kronika-sorai-es-a-napi-adatsor.md)): tíz sorfajta (búcsú, ínség kezdete és vége, bélyeg, lakoma, létszámcsúcs, eső, szárazság, kánikula, levéltetvek), kerti naponként legfeljebb 5 sor fontossági sorrendben, a többi „és még N” sorként. Új „Krónika” lap ikonokkal, szűrőkkel, „Bővebben”-nel és „Megnézem” gombbal. Napi sor a teljes történetre, 19-es séma. A kikelés nem kerül a krónikába (túl gyakori; a napi sorban számolva), a hangya kártyájára egy ismerős búcsúsoráról lehet ugrani. A királynő állapotváltozása az M2-07d-ben jön. Egy év a legrosszabb esetben kb. 310 kB.
- [x] **M2-07d Királynő-oldal és kedvencek** · `m2-07d-queen-favourites`
  - Beszúrt lépés ([ADR-0040](adr/0040-kronika-kiralyno-statisztika-vadaszat-es-kertreszek.md)). A királynő saját naplóoldala: név, kor, az alapítás óta eltelt idő, állapot szavakkal, a petézés trendje, a legutóbbi fontos esemény és az élettörténete a krónika soraiból.
  - Öregedés: a királynő kora csökkenti a petézést. Valósághű módban a fajprofil forrással ellátott görbéje szerint, és a kolóniának így természetes vége van; gyerek- és normál módban a tulajdonos döntése szerint láthatóbban, de a királynő ettől nem pusztul el (ADR-0044).
  - Kedvencek: csillaggal jelölhető hangyák öt helyes listája (`SetFavourite`), egy kattintással odavisz. A krónika róluk részletesebben ír, és az emlékkártyájuk a 60-as emlékkorláton felül megmarad. A jelölés nem hat a viselkedésre.
  - Távolléti pár: az öregedés szabály (közös kód); a kedvencek eseményei távollétben az életrajz számlálóiból jönnek.
  - Elfogadás: a kedvenc jelölése nem változtat a szimuláción a jelölés mentett állapotán kívül (teszt); a királynő kora a játékidővel nő, és a petézés tényezője a görbét követi (teszt); a királynő csak valósághű módban pusztulhat el öregségtől.
  - Kipróbálás: megnyitod a királynő oldalát, megjelölsz egy kedvencet, és a listáról visszatalálsz hozzá.
  - Eredmény ([ADR-0044](adr/0044-kiralyno-oldal-lathato-oregedes-es-kedvencek.md)): a tulajdonos kérésére gyerek- és normál módban látható öregedés (kb. egy hónap után kezd, fél év után kb. 75%, egy év után 50%, és ott megáll); valósághű módban a forrásolt görbe és az öregkori halál. Királynő lap a terepnaplóban (név, kor, állapot szavakkal, petézés, élettörténet), a krónikában a királynő sorai (90/70/50%, legyengülés, felépülés) és „Királynő” szűrő. Csillag a hangyakártyán, öt helyes lista a kolónia kártyáján; az elpusztult kedvenc emléke a 60-as korláton felül megmarad, a krónika a megélt napjaival írja le. 20-as séma.
- [x] **M2-07e Statisztika és mérőmagyarázat** · `m2-07e-stats`
  - Beszúrt lépés ([ADR-0040](adr/0040-kronika-kiralyno-statisztika-vadaszat-es-kertreszek.md)). „Statisztika” oldal a terepnaplóban, négy-öt naplóstílusú grafikonnal (létszám, fiókák, készletek, kikelés és elhullás, időjárás), három időtávval (7 nap, 30 nap, teljes történet), pontos értékkel egy pontra mutatva. Minden grafikon alatt egy trendmondat és, ahol van értelme, egy becslésként megfogalmazott előrejelzés.
  - Mérőmagyarázat: az öt mérő négy szintet kap (rendben, figyelendő, gondot okoz, sürgős), a küszöbök adatként. Kattintásra: mit lát a napló, mióta tart, mivel járhat, mi lehet az oka („lehetséges ok” jelöléssel, ha a modell csak valószínűsíti), mit tehetsz. Egy tartós baj egyszer szól, újra csak szintváltáskor.
  - Távolléti pár: nincs; az oldal a mentett adatsorból és a mérők állapotából dolgozik.
  - Elfogadás: a grafikon értékei az adatsorral egyeznek (teszt); a trendmondat csak az adatból következőt állítja; a szint a javulással visszalép, és változatlan állapotnál nem keletkezik új jelzés (teszt).
  - Kipróbálás: kiüríted a készleteket, a fehérje mérője szintet vált, rákattintasz, és elolvasod, mi az ok és mit tehetsz; megnyitod a létszám grafikonját 7 és 30 napra.
  - Eredmény ([ADR-0045](adr/0045-statisztika-es-meromagyarazat.md)): a mérők négy szintje a modellben (`GaugeWatch`, 50/35/15 alatt, 5 pontos visszalépéssel), így a „mióta” és az „egyszer szól” mentés és távollét után is igaz; 21-es séma. A mérőre kattintva buborék nyílik (mit lát a napló, mióta, mivel járhat, lehetséges okok, mit tehetsz), az új, rosszabb szintet pötty és hírsor jelzi. Statisztika lap öt grafikonnal (létszám, fiókák, készletek, kikelés és elhullás, eső), a mai nappal utolsó pontként, 7/30 napra és a teljes történetre, trendmondattal és négy becsléssel (létszám 30 nap múlva, kikelés, készletek kifogyása, eső); gyerekmódban rövidebb mondatok.
- [x] **M2-07f A kolónia teljes munkamegosztása** · `m2-07f-colony-split`
  - Beszúrt lépés a tulajdonos kérésére: „minden legyen állítható, a kolóniát teljes egészében arányában tudja a játékos irányítani”. Hat csúszka egy csoportban, együtt 100%: gyűjtés, fejés, takarítás, felderítés, dajkálás, pihenés (tartalék). A darabszámot a játékos adja, a kor csak a sorrendet (a legidősebbek mennek ki, a legfiatalabbak dajkálnak).
  - Vészhelyzet: sürgős élelem- vagy tisztaságmérőnél a tartalék is kimegy, a játékos aránya nem változik, a panel egy sorban megmondja.
  - Távolléti pár: ugyanaz a beosztás (`CrewPlan`) a távolléti munkában.
  - Elfogadás: a beosztás minden dolgozót elhelyez, éjjel kevesebben, esőben senki nem megy ki (teszt); sürgős mérőnél a tartalék kimegy, és a játékos aránya változatlan (teszt); a 21-es mentés átíródik (teszt); a kalibráció a tűrésen belül.
  - Kipróbálás: megnyitod a kolónia panelt, látod a hat csúszkát és fent, hányan vannak kint, bent és pihenőn; feljebb húzod a gyűjtést, és többen mennek ki.
  - Eredmény ([ADR-0046](adr/0046-a-kolonia-teljes-munkamegosztasa.md)): alapbeosztás 15/10/5/5/35/30. A munka nélküli gyűjtők és fejők felderítenek, a takarítók pihennek; a fiókák igényén felüli dajkák a kamrákban várnak (élőben és távollétben egyformán). A döntési jegyzet emelése a kinti hangyákon belül hat, a mozgósítás a tartalékot küldi ki. A panel fent egy összegző sort, alatta „Kint” és „Bent” csoportot mutat, soronként a hangyák számával és egy magyarázó mondattal. 22-es séma: a régi három arány 30%-ra méretezve, mellé felderítés 5, dajkálás 35, tartalék 30. A tartalék tovább él, mert a kinti idő koptat; a kisebb étvágy az M2-07g-ben jön.
- [x] **M2-07g Tartalék kisebb étvággyal** · `m2-07g-reserve-appetite`
  - A pihenő tartalék kevesebbet eszik, mint a dolgozó hangyák. Előbb a forrás: a kolóniaszintű légzésmérések vegyesek, ezért a mérték becslés lesz, és az ADR-ben így áll.
  - Távolléti pár: a fogyasztás szabálya közös kód; a mérők előrejelzése (ADR-0045) a kisebb fogyasztással számol.
  - Elfogadás: azonos létszámnál nagyobb tartalékkal lassabban fogy a készlet (teszt); az előrejelzés ezt követi.
  - Kipróbálás: feljebb húzod a pihenést, és a készletek becsült kifogyása későbbre tolódik.
  - Eredmény ([ADR-0048](adr/0048-a-pihenok-kisebb-etvagya.md)): a pihenő a rendes adag 40%-át eszi (cukor, fehérje, víz; becslés). A pihenők száma a beosztás tartalék-aránya, egész hangyákban; ha a tartalék kint segít vagy mozgósítják, senki nem pihen. Minden lépés elején a `RuleSystem` számolja az állapotból, így élőben és távollétben ugyanaz. A mérő szintje nem mozdul, a kifogyás becslése a kisebb fogyasztással számol.
- [x] **M2-07h Alulról felnyíló lapok** · `m2-07h-sheets`
  - Beszúrt lépés a tulajdonos kérésére: a munkamegosztás és a terepnapló alulról felnyíló lap, becsukva csak a fejlécük látszik, kattintásra felúsznak.
  - Távolléti pár: nincs, csak felület.
  - Elfogadás: a füstteszt a fülről és a HUD könyv-gombjáról is kinyitja a lapokat; becsukva a tartalom nem rajzolódik ki.
  - Kipróbálás: a képernyő alján a két fülre kattintasz, és a lapok felúsznak; újabb kattintásra visszacsúsznak.
  - Eredmény ([ADR-0047](adr/0047-alulrol-felnyilo-lapok.md)): közös `BottomSheet` (260 ms csúszás, kevesebb mozgásnál nélküle); a két lap egymás mellett a bal alsó részen, a nézetváltó szabadon marad. A napló nem sötétíti el a kertet; az új bélyeg pöttye a fülön is látszik, a futó eltolást a munkamegosztás fülének piros címe jelzi.
- [x] **M2-07i Keskenyebb lapok** · `m2-07i-sheet-tabs`
  - Beszúrt lépés a tulajdonos kérésére: becsukva a fül csak a címnyi széles; a nyitott terepnapló 32 rem széles és alacsonyabb, hogy ne takarja el a kertet. A napló könyvjelzői szükség esetén két sorba törnek.
- [x] **M2-08 Többlet és fejlesztések** · `m2-08-upgrades`
  - `SurplusLedger` (a terv szerint `ReserveLedger`), valósághű fejlesztések ([ADR-0034](adr/0034-fejlesztesek-megfigyelesek-es-kerti-ev.md)): mindegyik egy valódi hangyaviselkedés vagy építmény, leírással és forrással. A hangyák idővel valósítják meg őket: a tartalék az anyag és az energia, a munka a dolgozóké (`ColonyProjects`, `StartProject`); a biológiai fejlesztés a következő nemzedékkel hat. Bélyegzőkapuk, `UpgradesPresenter` és fejlesztési panel négy területtel (fészek és építmények, levéltetű-gazdálkodás, dolgozók és fiókák, gyűjtés és útvonalak).
  - Ebben a lépésben négy fejlesztés (a lista az elején véglegesül): bőven etetett lárvák (nagyobb dolgozók), a királynő kiemelt ellátása, új levéltetű-telep egy másik növényen, erősebb toborzás. A két földből épülő az M3-02b-ben jön.
  - Távolléti pár: a biológiai fejlesztések szabályok; az áthordás és az építés térbeli munka, a mért útidőből.
  - Elfogadás: csak a szükségleten felüli tartalék költhető (teszt); egy épülő fejlesztés munkát és anyagot fogyaszt, a kész a mentésben megmarad; a jobban etetett lárvákból nagyobb dolgozók kelnek (teszt).
  - Kipróbálás: összegyűlik a tartalék, elindítod a bőven etetett lárvákat, és a következő nemzedék dolgozói nagyobbak, többet visznek.
  - Eredmény ([ADR-0049](adr/0049-tobblet-es-fejlesztesek.md)): a tulajdonos döntése szerint a szükségleten felüli készlet neve „Többlet” (20 napi fogyasztás fölött). Három fejlesztés készült el, az új levéltetű-telep a második növénnyel együtt az M2-08b-be került. Egyszerre egy készül, a dolgozók idejének 10%-ából és a Többletből; a „Fejlesztések” a harmadik alsó lap. A bőven etetett lárvákból legfeljebb 25%-kal többet vivő dolgozók kelnek, a királynő két dajkával többet és napi plusz adagot kap (30%-kal több pete), az erősebb toborzásnál egy ételhez másfélszer annyi hordó jut. 23-as séma.
- [x] **M2-08b Új levéltetű-telep** · `m2-08b-aphid-colony`
  - Beszúrt lépés (az M2-08-ból bontva): egy második növény a kertben (navigáció, rajzolás, a levéltetvek mentésének bővítése), és a negyedik fejlesztés: a hangyák levéltetveket hordanak át rá.
  - Távolléti pár: az áthordás térbeli munka, a mért útidőből.
  - Elfogadás: a kész telep a mentésben megmarad, és mézharmatot ad; a régi mentés egy üres második növénnyel töltődik be (teszt).
  - Kipróbálás: elindítod az új telepet, és a hangyák tetveket visznek a másik növényre.
  - Eredmény ([ADR-0051](adr/0051-uj-leveltetu-telep.md)): a kert bal oldalán, a fűben egy második pitypang áll, tetű nélkül. A negyedik fejlesztés („Új levéltetű-telep”, a „Levéltetvek” bélyeg nyitja, 3 mg cukor és 4 dolgozónap) elkészültekor a hangyák 6 tetűt átvisznek rá; az első növényen legalább 4 marad. Az új telep nő, mézharmatot ad, és a mentésben megmarad. 24-es séma; a régi mentés üres második növénnyel töltődik be. Eltérés a tervtől: az áthordás munkáját a fejlesztés dolgozónapjai adják, látható hordók nincsenek, ezért távolléti pár sem kell. A látható áthordás az M2-08c-be került.
- [x] **M2-08c Látható levéltetű-hordás** · `m2-08c-aphid-carriers`
  - Beszúrt lépés (a tulajdonos kérésére az M2-08b után): a hangyák egyesével, láthatóan viszik át a tetveket az új növényre.
  - Távolléti pár: az első növény fejőinek idejéből, a két növény közti útidővel.
  - Elfogadás: élőben és távollétben nagyjából ugyanannyi idő alatt ér át a hat tetű (forgatókönyvteszt), és az új telepnek lesznek fejői.
  - Kipróbálás: elindítod az új telepet, és nézed, ahogy a hangyák rágóval viszik a tetveket a másik pitypangra.
  - Eredmény ([ADR-0052](adr/0052-latszo-levelteto-hordas.md)): az első telep üres begyű fejője felvesz egy tetvet, átviszi, és leteszi; egyszerre annyian mennek, ahány tetű hiányzik. Élőben és távollétben is kb. 10 perc a hat tetű. Az első letételkor felkerül az új telep fejőmunkája (eddig élőben hiányzott). Mellékesen javult a navigáció: a megrakott hangya eddig elakadhatott egy növény tövében, ahol a tőlevél a szárba fordul. Sémaváltás nincs.
- [x] **M2-09 Kiegyensúlyozás I** · `m2-09-balance`
  - Forgatókönyvtesztek módonként egy szimulált nyári hétre; a véletlen élelem, a levéltetvek és a fejlesztések árának hangolása a `content/balance` alatt.
  - Elfogadás: a várt létszám- és tartalékgörbe módonként egy hét alatt a tűréshatáron belül.
  - Kipróbálás: a debug panelen egy hetet futtatsz, és megnézed a létszámot és a tartalékot.
  - Eredmény ([ADR-0050](adr/0050-kiegyensulyozas-egy-nyari-het.md)): `tests/scenario/summerWeek.test.ts` és `pnpm balance` (három seed módonként, napi görbe). A hangolás előtt a cukor elszaladt (kb. 300 mg többlet egy hét alatt), a létszám 5–6 napig állt. Most egy új játék vegyes korú fiókákkal indul, ritkább az alma, gyakoribb a rovar, a dolgozó kevesebb fehérjét eszik, és a petézés előbb igazodik a dajkákhoz és a fehérjéhez. Egy hét alatt gyerekmódban kb. 220–230, normál és valósághű módban kb. 150–170 hangya; a fehérje a valódi korlát. Mellékesen: betöltés után a dajkák ellátottsága most azonnal a mentett állapotot követi.

## M3 – Ásó kolónia

- [x] **M3-00 Rendrakás a navigációban és a talajban** · `m3-00-nav-soil-cleanup`
  - Beszúrt lépés a tulajdonos kérésére: az ásás erre a kódra épül. A navigáció (`NavSpace`, `Pathfinder`, `DistanceField`, `Locomotion`, `RouteFollower`, `SurfaceNav`, `PlantNav`) és a talaj (`VoxelGrid`, `soilCommandHandlers`, `surfaceNets`) régi túl hosszú vagy túl bonyolult függvényei szétbontva, az ADR-0033 régi listája ennyivel fogy.
  - Elfogadás: viselkedésváltozás nincs; négy rögzített futás (élő, távollét, 300 hangya, ásás) állapot-hashe és mentése bitre egyezik a lépés előttivel.
  - Kipróbálás: a játék ugyanúgy fut, mint előtte.
  - Eredmény: 10 fájlból 21 régi méretkivétel tűnt el (a listán 26 maradt, a navigáción és a talajon kívül). Új kis fájlok: `antMotion.ts` (a hangya mozgásának vektormatekja) és `surfaceNetsCell.ts` (a hálózó cellánkénti része); a `Locomotion` 394 sorról 314-re fogyott. Az állapot-hash, a mentés és a talajháló hashe bitre egyezik a lépés előttivel.
- [x] **M3-01 Ásás a kijelölt helyen** · `m3-01-digging`
  - A tulajdonos döntései (2026-12-16) szerint kettébontva. A játékos a szeletben húzással jelöl ki ásnivaló területeket (több is lehet, sorban ássák, a listából törölhetők); egy új, hetedik arány, az „Ásás” (alapértéke 5%) adja meg, a kolónia mekkora része ás. Kijelölt hely nélkül az ásók pihennek.
  - `WorldOps.dig`: valódi, kb. 1 mm-es földgolyók, egy 2 mm-es voxel sok forduló; a golyó a rágóban látszik; `dig` klip. A tempó valósághű: egy kb. 20 × 10 voxeles kamra 3–5 ásóval 1–2 nap. A terület a legközelebbi meglévő üregtől halad, és a metszetsíkhoz ér. Újrahálózás és helyi navigációs frissítés ásás közben.
  - A golyókat a bejárathoz viszik; a térfogatuk mentett kupackészletbe kerül (`WorldOps.deposit`), amiből az M3-01b emeli a talajt.
  - Kipróbálás: a szeletben kihúzol egy területet, felhúzod az ásás arányát, és a hangyák golyónként kiássák; a kártyájukon látszik, hogy ásnak, illetve földet visznek.
  - Eredmény (ADR-0053): `NestDigging` (mentve, séma 25), `DigPlan`, `Digging` errand, `MarkDig` / `ClearDigMark`, az „Ásás a fészekben” panelrész és a `DigMarkView` keret. Mért tempó: egy ásó kb. 34 s-onként hoz ki egy golyót, így egy 20 × 10 × 4 voxeles kamra 4 ásóval kb. 28 óra. Kijelölés nélkül az ásók a tartalékkal pihennek (`WorkShares.quotasIdleDig`), így a játék és a kalibráció ugyanaz, mint előtte. Külön `dig` animációs klip nem készült: a hangya a meglévő mozdulatokkal ás, a golyó földszínű a rágójában.
- [x] **M3-01b Földkupac** · `m3-01b-mound`
  - A tulajdonos döntései (2026-12-16): a kert meglévő, 6 mm-es bejárati kupaca marad, és arra nő az új föld; a felszín rácsa marad 5 mm-es; a legutóbb letett néhány száz golyó egyenként látszik, aztán beleolvad a kupacba; az eső okozta lapulás később, külön lépésben.
  - A kupackészletből kráterszerű kupac a bejárat körül: `SurfaceTerrain.raise`, `GranularSettler` (a lejtő a nyugalmi szög alatt, a térfogat megmarad), a felszín magassága mentve, a felszíni háló helyben frissül, a fű eltűnik a kupac alól, a hangyák a kupacon járnak.
  - Kipróbálás: ásás után a bejárat körül nő a kupac, és a hangyák átmásznak rajta.
  - Eredmény (ADR-0054): `SurfaceRaise` (mentve, séma 26), `EntranceMound`, `GranularSettler`, a golyó ott kerül le, ahol a hangya áll; a nézetben `MoundMirror` (háló és fű) és `MoundPelletsView` (a legutóbbi 300 golyó). Kráter lesz: a lyuk tölcsére nyitva marad, mert a lyuk fölé csúszó föld kifelé kerül. Kipróbálás egy kattintással: `/?debug`, „Föld a kupacra” → „Egy kis kamrányi” (12 000 golyó). A régi mentések kupackészlete nem kerül a talajra; a friss golyók helye nem mentett.
- [x] **M3-02 Fészeképítész és kamrajelölés** · `m3-02-architect`
  - `NestArchitect`, `DigPlan`, `StabilityRule` mint korlát; `MarkChamber` (fiókakamra, készletkamra); az új járatokból és kamrákból zónák lesznek.
  - Elfogadás: az invariánsok tesztje zöld (összefüggő, stabil, minden üreg a metszetsíkhoz ér); a jelölt kamra a jelöléshez közel készül el.
  - Kipróbálás: kijelölsz egy új kamrát a szeletben, és a kolónia kiássa.
  - A tulajdonos döntései (2026-12-16): a játékos kiválasztja a célt (fiókakamra, készletkamra, telelőkamra), és egy pontra kattint; az építész tervezi a kamra alakját (célonként rögzített méret) és a járatot a legközelebbi meglévő üregtől. Rossz helyre (instabil, túl sekély, túl közel egy üreghez) rövid indoklással nem jön létre jelölés. Az M3-01 szabad ásási téglalapja beolvad: a felületről eltűnik, a mentett téglalapokat még kiássák. Több azonos célú kamránál a hangyák a közelebbi, még nem teli kamrát töltik. A telelőkamra az M4-ig csak jelölt kamra; a felület egy rövid mondattal mondja meg, mire való.
  - Eredmény (ADR-0055): `NestArchitect`, `StabilityRule`, `NestZones` (mentve, séma 27), `MarkChamber`; a kiásott kamrát a fiókák, a raktár, a nedvesség és a nézet is használja. Homokba a fesztáv miatt nem ásható kamra. A férőhely szerinti töltés az M3-02c-ben jön: addig a fiókák a nedvesség szerint választanak, az élelem minden készletkamrába megy.
- [x] **M3-02b Építmények: tetűistálló és napkamra** · `m3-02b-structures`
  - Beszúrt lépés ([ADR-0034](adr/0034-fejlesztesek-megfigyelesek-es-kerti-ev.md)): a két földből épülő MVP-fejlesztés. A tetűistálló földgolyókból készülő burok a levéltetvek körül a száron, ami védi őket, és több mézharmatot ad; a napkamra egy napsütötte kő alatti kamra, ahol a fiókák gyorsabban fejlődnek.
  - Távolléti pár: az építés térbeli munka (a mért útidőből, M3-03); a hatás szabály.
  - Kipróbálás: elindítod a tetűistállót, és látod, ahogy a hangyák földet hordanak a szárra, és nő a burok.
  - A tulajdonos döntései (2026-12-16): az istálló az esőtől véd; a napkamra egy kijelölt lapos kő alá kerül, és a hangyák maguktól kiássák.
  - Eredmény ([ADR-0057](adr/0057-tetuistallo-es-napkamra.md)): az eső óránként a tetvek 15%-át lemossa; `BarnBuilding` (60 golyó, élőben és távollétben is a gondozók fordulóival), `SunChamberWorks` és `SunChamber` (napos időben 5 fokkal melegebb, ide viszik a bábokat), séma 28. A napkamra ásása távollétben az M3-03-ig állt.
- [x] **M3-02c Kamra-adatlap és zsúfoltság** · `m3-02c-chambers`
  - Beszúrt lépés ([ADR-0040](adr/0040-kronika-kiralyno-statisztika-vadaszat-es-kertreszek.md)). A szeletben egy kamrára kattintva adatlap nyílik: mire használja a kolónia, férőhely, foglaltság, nedvesség, meleg, állapot. A zsúfolt fiókakamra fokozatosan lassítja a petézést (új tényező a szorzatban); a mérőmagyarázat megnevezi.
  - Távolléti pár: a zsúfoltság szabály (közös kód).
  - Elfogadás: a foglaltság a fiókák tényleges számából jön; a zsúfoltság tényezője lépésméret-független (teszt); egy új fiókakamra kiásása után a petézés visszaáll (forgatókönyvteszt).
  - Kipróbálás: sok fiókát adsz hozzá, a kamra adatlapja zsúfoltat mutat, kijelölsz egy új kamrát, és a kiásása után a jelzés megszűnik.
  - Eredmény ([ADR-0056](adr/0056-kamrak-ferohelye-es-adatlapja.md)): `BroodChambers` (94 + 63 hely a kezdő fészekben, 70%-tól lassuló petézés), `StoreRoom` (119 mg cukor, 48 mg fehérje, külön-külön; teli raktárnál a munka vár), `ChamberCard`. A fészek 300 helye csak a kifejlett hangyákat számolja. Séma marad 27.
- [x] **M3-02d Javaslat új kamrára** · `m3-02d-suggest`
  - Beszúrt lépés (a tulajdonos döntése, 2026-12-16): ha egy fiókakamra vagy a raktár megtelik (az M3-02c férőhelyéből és zsúfoltságából), egy hírsor javasolja, hogy a kolónia új kamrát ásna; a helyet a játékos választja. A kolónia magától nem ás.
  - Kipróbálás: sok fiókát adsz hozzá, megjelenik a hírsor, és egy új fiókakamra kijelölése után nem jön újra.
  - Eredmény ([ADR-0059](adr/0059-javaslat-uj-kamrara.md)): `ChamberSuggestionPresenter` és `ChamberSuggestionCard`. A sor gombja a szeletre vált és elindítja a kijelölést; a „Most nem” a következő megtelésig elhallgattatja. Séma marad 28.

A hátralévő két lépés az MS-07b után, az M4 előtt következik ([ADR-0074](adr/0074-hangyaev-evszakok-elore-es-az-elemzes-iranyai.md)).

- [x] **M3-03 Távolléti ásás** · `m3-03-away-digging`
  - Az ásás a `ThroughputLabor`-ral a távollét alatt is halad, a kupac is nő.
  - Kipróbálás: egy időugrás után nagyobb a fészek és a kupac.
  - A tulajdonos döntései (2026-12-17): élő tempó, a kalibráció méri; ugyanaz a front és sorrend; esőben, déli pihenőben és lezárt bejáratnál áll; az összefoglaló megnevezi a kész kamrát és számmal a kihordott földet; a föld ott hull a kupacra, ahová élőben; visszatéréskor az ásók a fronton; új életút-tett: „Kihordott földgolyó”.
  - Eredmény ([ADR-0076](adr/0076-tavolleti-asas.md)): `AwayDigging` (golyónként a `WorldOps`-on át, a front legjobb voxeleitől, a kupac gyűrűjére seedelt húzással), `AwayTrips.digMs`, az ásók a fronton a visszatéréskor (`AgentReseater`), `pellets` tett, `DigMarkDone.purpose`, az összefoglaló `dug` és `soilMm3` mezője. A kalibráció külön méri az ásást (9 eset, 0,96–1,04, `efficiency.dig = 1,21`). Séma 41.
- [x] **M3-04 Indulás érintetlen talajból** · `m3-04-fresh-soil`
  - A kolónia maga ássa ki az első kamráját érintetlen talajban; a kész fészkes indulás debug-opció marad.
  - Kipróbálás: új játék érintetlen talajjal.
  - A tulajdonos döntései (2026-12-17): akna és alapítókamra; az első fiókakamrát a kolónia magától kezdi egy rögzített helyen; az ásókat a játékos aránya adja, de a kezdő arányban több az ásó; 10 dolgozó; az alapítókamrában fiókák és készlet együtt; a zsúfoltság mint eddig; ez az alapértelmezés, a kész fészek `&nest=ready`.
  - Eredmény ([ADR-0077](adr/0077-indulas-erintetlen-talajbol.md)): `FRESH_SLICE` és `startBlueprint`, `config.nest`, `founding` zónaszerep (`keepsBrood`, `keepsStores`, fele-fele hely), az első fiókakamra jelölése az esővíz elérése alatt, `freshShares` és `freshWorkers`, a kamra lapja mindkét felét mutatja. Séma 42.

## MS – Stratégia

Beszúrt mérföldkő a tulajdonos döntése szerint (2026-12-16, [ADR-0060](adr/0060-strategiai-irany-a-kert-mint-ellenfel.md)): a játék stratégiai irányt kap, a kert az ellenfél. Az M3 hátralévő lépései és az M4 elé került. A hullám-átrendezés óta ([ADR-0083](adr/0083-hullamok-elobb-latvany-es-jatekelmeny.md), 2026-12-17) az MS lezárult: a még el nem kezdett lépései az M5–M11-be kerültek, új számmal. Ágnév volt: `ms-<sorszám>-<rövid-név>`.

A lépések a lenti sorrendben készülnek; a sorszám csak azonosító. A tulajdonos döntése (2026-12-16) szerint a parancsok a nagyobb kert elé kerültek, mert a mostani kertben is működnek.

Minden lépésre igaz:

- a számokat, küszöböket és a valós biológiai forrásokat a lépés elején, a tulajdonos döntéseivel rögzítjük;
- gyerekmódban senki nem pusztul el, a veszély csak elűz vagy feltart;
- az új szabálynak távolléti párja van; ahol a távollét szándékosan enyhébb (ragadozó, harc), azt külön teszt és az összefoglaló egy mondata mutatja.

### Idő

- [x] **MS-01 Sebesség és szünet** · `ms-01-speed`
  - A HUD-on szünet, 1×, 5×, 20×; szünetben is adható parancs (a tick határán érvényesül). A debug panel sebessége erre épül.
  - Döntés ebben a lépésben (ADR): hogyan viszonyul a gyorsított kerti óra a fali időhöz, és hogyan marad a véletlen világ (élelem, időjárás) azonos élőben és távollétben.
  - Elfogadás: 20×-on 300 hangyával a tick a kereten belül marad, vagy a legnagyobb fokozat a mért számhoz igazodik; a gyorsított és a normál futás állapot-hashe azonos kerti időpontban egyezik.
  - Kipróbálás: 20×-ra kapcsolsz, és percek alatt kikel egy dolgozó; szünetben kijelölsz egy kamrát.
  - Eredmény ([ADR-0061](adr/0061-sebesseg-szunet-es-a-kert-oraja.md)): `SpeedPresenter`, `SpeedControl`; a kert órája előrefut vagy áll, az állapot-hash 1×, 5× és 20× mellett egyezik. 300 hangyával a 20× 60 képkocka/mp, 1,3 ms szimuláció (`tests/perf/gameSpeed.perf.ts`). Séma marad 28.

### Parancsok

A sorrend 2026-12-16-án változott ([ADR-0063](adr/0063-gyulekezo-a-szabad-hangyakbol.md)): a vadászat előre került, hogy 20×-on 5–10 percenként legyen valódi döntés. Minden csomag után ugyanazzal a méréssel ellenőrizzük.

- [x] **MS-01b Munkamegosztás egész hangyákkal** · `ms-01b-crew-counts` (beszúrva a tulajdonos visszajelzésére, 2026-12-16)
  - Soronként nyilak és csúszka, csak az elérhető hangyákkal; a többi munka magától nem változik. A be nem osztott hangyák szabadok és pihennek. A beállításokban a kijelzés darabszám vagy százalék.
  - Kipróbálás: a Gyűjtés nyilára kattintasz, és eggyel kevesebb a szabad hangya; ha elfogytak, a nyilak megállnak.
  - Eredmény ([ADR-0062](adr/0062-munkamegosztas-egesz-hangyakkal.md)): `AssignWorkers`, `CrewSystem`, `fitCrew`, `CrewSection`; séma 29.
- [x] **MS-01c Nyilak vagy csúszka** · `ms-01c-crew-control` (a tulajdonos pontosítása, 2026-12-16)
  - A beállítás a vezérlést váltja: nyilak darabszámmal, vagy csúszka százalékkal; egyszerre csak az egyik látszik. A darabszám be is írható.
  - Kipróbálás: Beállítások → A munkamegosztás állítása → csúszka, százalék.
- [x] **MS-01d A mérők magyarázata: mit tehetsz** · `ms-01d-gauge-advice` (a tulajdonos kérése, 2026-12-16)
  - Minden mérő buboréka elmondja, mitől változik, és hogyan hat rá a játékos, akkor is, ha a mérő rendben van. A víznél az esőre várás helyett valódi teendők ([ADR-0045](adr/0045-statisztika-es-meromagyarazat.md)).
  - Kipróbálás: kattints a Víz mérőre derült időben, majd a debug panelen rögzített szárazságban: a harmat helyett a pihentetést ajánlja.
- [x] **MS-05 Gyülekező** · `ms-05-rally`
  - Szabad hangyák egy helyre vagy egy falat élelemre, pontos létszámmal (csúszka). Addig maradnak, amíg kész, de legfeljebb egy kerti óráig; visszahívhatók, és eső előtt hazajönnek. Más munkától senkit nem vesz el.
  - Távolléti pár: távollétben nincs gyülekező, az első távolléti lépés lezárja.
  - Kipróbálás: nagy csapatot küldesz egy almaszeletre, és gyorsabban hordják be.
  - Eredmény ([ADR-0063](adr/0063-gyulekezo-a-szabad-hangyakbol.md)): `RallyCall`, `RallyCrew`, `RallySystem`, `Rallying`, `RallyPanel`; séma 30. Egy almaszelet 15 hangyával kb. 50 kerti perc alatt elfogy, nélküle 90 perc alatt sem.
- [x] **MS-05b Osztagok** · `ms-05b-squads` (a tulajdonos kérése, 2026-12-16)
  - Legfeljebb három osztag szabad hangyákból, saját színnel; kijelölhető egy tagjára, a zászlójára vagy a kártyájára kattintva, és a következő kattintás a célja. Addig él, amíg fel nem oszlatják, vagy el nem fogy, amiért küldték. Puszta helyen őriz; esőben és éjjel a fészekben pihen, együtt.
  - Távolléti pár: az osztag együtt marad, de távollétben nem hord.
  - Kész, ha: két osztag külön célra küldhető, az egyik menet közben átirányítható, és mentés, eső, éjszaka és távollét után is együtt van.
  - Eredmény ([ADR-0064](adr/0064-osztagok-a-szabad-hangyakbol.md)): `Squads`, `SquadSystem`, `SquadRecruits`, `SquadController`, `SquadPanel`, `SquadPointer`, `SquadFlags`, `SquadRings`; séma 31.

### Vadászat és első veszély

- [x] **MS-08 Élő zsákmány** · `ms-08-prey`
  - Négy kis élő rovar (hernyó, poloskalárva, katicalárva, kis futóbogár; a forrás nélküli párosítást az ADR egyszerűsítésként jelöli), saját modellel és mozgással. Egyszerre 2–3 van kint, néhány kerti óráig. A hangyákra fajtánként másképp felelnek; a katicalárva lassan eszi a levéltetveket. Amíg nincs felderítés (MS-04), mindig látszanak.
  - Távolléti pár: ugyanazok a rovarok jönnek és mennek, és a levéltetvek távollétben is fogynak.
  - Kipróbálás: a kertben mászkál egy hernyó, és a hangyák még nem bántják; rákattintasz, és kártya nyílik.
  - Eredmény ([ADR-0065](adr/0065-elo-zsakmany-a-kertben.md)): `PreyVisits`, `PreyMotion`, `AphidHunt`, `PreyLayer`, `PreyCard`; négy recept; séma 32.
- [x] **MS-09 Vadászat** · `ms-09-hunt`
  - Osztag a zsákmányra: az összecsapást a csapat mérete és a zsákmány ereje dönti el (a katonák szerepe az M8-01b-ben jön) (siker, részleges siker, menekülés). Normál módban valódi veszteség, valósághűben több; a zsákmányt darabonként hordják haza.
  - Távolléti pár: távollétben a kolónia nem vadászik.
  - Elfogadás: az összecsapás szabálya lépésméret-független (teszt); a `pnpm balance` görbéi a vadászattal is értelmesek.
  - Kipróbálás: kis csapattal kudarcot vallasz egy hernyón, nagy csapattal elejted.
  - Eredmény ([ADR-0066](adr/0066-vadaszat-osztagokkal.md)): `HuntSystem`, `Struggle`, `HuntEnding`, `Hunting`; esélybecslés a csúszka mellett; négy tetemmodell; séma 33.
- [x] **MS-09b Az ellenfelek jelölése és az osztag esélye** · `ms-09b-foe-odds` (a tulajdonos kérésére beszúrva)
  - Kijelölt osztaggal egy rovarra mutatva mondat jelenik meg az esélyről, és ha kevesen vannak, a tanácsolt létszám. Kattintásra 1–4 hangyarágó és egy becenév jelzi, milyen kemény ellenfél. A rovar kártyájáról bármelyik meglévő osztag támadhat; az osztag kártyája mutatja a harc szakaszait, a rovar erejét és a kiesetteket.
  - Kipróbálás: kis osztaggal egy rovarra mutatsz, és „Szinte esélytelen” áll fölötte; rákattintasz egy rovarra osztag nélkül, és látszik a nehézsége.
  - Eredmény ([ADR-0072](adr/0072-ellenfelek-jelolese-es-eselye.md)): `FoePresenter`, `FoeController`, `ScreenAnchor`, `FoePointer`, `FoeSigns`, `FoeJaws`, `Attackers`, `HuntProgress`; a séma nem változik.
- [x] **MS-11 Portyázó pók** · `ms-11-wolf-spider`
  - Ritka, nagy tétű esemény: a pók bejárja a kertet, és magányos hangyákat kap el. A kinti hangyák, az MS-10 után az őrök észreveszik (a játék 1×-re lassít, hírsor szól); nagy csapat elűzi. Modell, animáció, forrás.
  - Távolléti pár: távollétben legfeljebb néhány dolgozó vész el, a királynő soha.
  - Kipróbálás: megjelenik a pók, hazahívod a gyűjtőket, majd nagy csapattal elűzöd.
  - Az MS-07-ből ide kerül a „Mindenki haza” riadó, mert a pók ad neki értelmet.
  - Eredmény ([ADR-0067](adr/0067-portyazo-pok-es-riado.md)): `SpiderSystem`, `SpiderVisits`, `LoneAnts`, `SpiderBite`; `SetAlarm`, `AlarmPresenter`, `AlarmSection`; nyolclábú csontváz és modell; séma 34.
- [x] **MS-22a Rövid küldetések** · `ms-22a-short-missions` (az M10-07-ből kiemelve)
  - Egyszerre három rövid cél (vadászat, osztag, védekezés). A jutalom a fajtájától függ: a fészek közelében heverő élelem, amit haza kell hordani, vagy fejlesztési pont; az alapítástól a nászrepülésig vezető sor az M10-07-ben marad.
  - Távolléti pár: a kihelyezett őrség ideje és az új küldetésig hátralévő idő távollétben is telik; vadászni a kolónia magától nem megy.
  - Kipróbálás: elejtesz egy hernyót, teljesül a célod, és fél kerti óra múlva új kerül a helyére.
  - Eredmény ([ADR-0068](adr/0068-rovid-kuldetesek.md)): `MissionLog`, `MissionDealer`, `MissionCounter`, `MissionSystem`; „Küldetések” lap a terepnaplóban, pontok a Fejlesztéseknél; séma 35.

### Felderítés, utak, őrség

- [x] **MS-04 Felderítés és rejtett élelem** · `ms-04-scouting`
  - A terep látszik, de az élelem csak akkor, ha egy kereső hangya meglátta; a fészek 10 cm-es körében a munka nélküli gyűjtők is keresnek, azon túl csak felderítők. Az élő rovart bármelyik kint járó hangya észreveszi. A látottak mentettek. A felderítés aránya (már van a csúszkán) valódi döntés lesz; az ismeretlen területet halvány jelölés mutatja.
  - Távolléti pár: a megtalálás esélye a felderítők számából (szabály).
  - Kipróbálás: nullára veszed a felderítést, és a fészektől 10 cm-nél messzebb nem jelenik meg új élelem; megemeled, és sorra előkerülnek.
  - Eredmény ([ADR-0069](adr/0069-felderites-es-rejtett-elelem.md)): `GardenSight`, `SightSystem`, `TASK_SEARCH`, `SightAnswers`, `GardenVeil`; halvány fátyol a rég nem járt terepen; „Minden látszik” debug gomb; séma 36. Az M5-02b ([ADR-0086](adr/0086-hadikod.md)) óta a halvány köd alatt a dinamikus dolgok nem látszanak.
- [x] **MS-06 Feromonút** · `ms-06-trails`
  - A felszínre húzással rajzolt út: a rajta járó hangya gyorsabb, és ezt az utat választja. Használat nélkül halványul, az eső elmossa; az erőssége látszik.
  - Távolléti pár: az út az útidőt rövidíti, amíg él.
  - Kipróbálás: utat rajzolsz a levéltetvekhez, és a fejők arra járnak; eső után eltűnik.
  - Eredmény ([ADR-0070](adr/0070-feromonut.md)): `Trail`, `TrailSystem`, `TrailLaying`, `awayTrails`, `TrailController`, `TrailSection`, `TrailView`; rajzolás húzással (U), szabad hangyák rakják le, a teherrel járók erősítik; séma 37.
- [x] **MS-10 Őrség és őrhelyek** · `ms-10-guards`
  - Nyolcadik arány, az „Őrség”; kijelölhető őrhelyek (bejárat, tetűtelep, út). Az őrök jeleznek, feltartanak, és az osztagokhoz elsőként csatlakoznak.
  - Kipróbálás: őrhelyet teszel a pitypanghoz, és az őrök ott állnak.
  - Eredmény ([ADR-0071](adr/0071-orseg-es-orhelyek.md)): `Post`, `Guards`, `GuardSystem`, `GuardController`, `PostPresenter`, `PostSection`, `PostPointer`; közös létszám egyenlően elosztva, a pók küszöbe 12 helyett 8 hangya, a gyenge őrhely hazaüzen, az őrök elsőként mennek osztagba; séma 38.
- [x] **MS-07 Riadók: a bejárat lezárása** · `ms-07-alarms`
  - A „Mindenki haza” az MS-11-ben készült el. Itt: „Bejárat lezárása” (mindenki hazamegy, aztán földdel eltömik; ez az M10-02 `SealEntrance` parancsa, ide előrehozva). Ára a kieső felszíni munka. Ami ellen véd: a nyitott bejáraton befolyó eső és a pók a bejáratnál.
  - Kipróbálás: eső előtt lezáratod a bejáratot.
  - Eredmény ([ADR-0073](adr/0073-bejarat-lezarasa-es-beazo-eso.md)): `EntranceSeal`, `SealSystem`, `Waterlogging`, `EntrancePresenter`, `EntranceSection`, `SoilPlug`; befolyó víz a sekély kamrákba, fulladó fiókák az átázott kamrában, a pók a nyitott, őrizetlen bejáratnál is vadászik; eső után egy órával magától nyílik; séma 39.
- [x] **MS-07b Fiókamentés és önműködő zárás** · `ms-07b-brood-rescue`
  - „Fiókák mentése”: a fiókák a legmélyebb fiókakamrába kerülnek, közben a többi munka áll; ami nem fér el, marad.
  - Fejlesztés: eső vagy veszély (pók) közeledtével a kolónia magától zárja és nyitja a bejáratot.
  - Kipróbálás: eső előtt mented a fiókákat; a fejlesztés után a bejárat magától zárul.
  - Eredmény ([ADR-0075](adr/0075-fiokamentes-es-onmukodo-zaras.md)): `BroodRescue`, `RescueDepth`, `RescueSystem`, `AutoSealSystem`, `EntranceWatch`, `RescueSection`; `RescueBrood` és `SetAutoSeal` parancs; a mentés az eső végéig plusz egy óráig tart, csak a fészekben dolgozók hordanak, a cél a legmélyebb biztonságos fiókakamra, ennek híján a legmélyebb kamra; a „Magától záródó bejárat” fejlesztés az első esős lezárás után nyílik meg; séma 40.

## M4 – Évszakok és alapítás

Az [ADR-0060](adr/0060-strategiai-irany-a-kert-mint-ellenfel.md) óta a kerti év az alapértelmezés, a valós naptár választható; a bejárat lezárása az MS-07-ben elkészült. A 2026-12-17-i átrendezés óta [ADR-0074](adr/0074-hangyaev-evszakok-elore-es-az-elemzes-iranyai.md) az M4 az M3 maradéka után, az MS-07b után készült. A hullám-átrendezés óta ([ADR-0083](adr/0083-hullamok-elobb-latvany-es-jatekelmeny.md)) az M4 lezárult: a hátralévő lépései az M10-be (a tél részletei, a dátumfüggő kezdés, a Hangyaév) és az M11-be (a bevezető) kerültek.

- [x] **M4-01 Naptár és évszakok** · `m4-01-seasons`
  - `Calendar.dayOfYear`, `SeasonModel` (nappalhossz, napmagasság, léghőmérséklet, évszakos súlyok), debug dátumeltolás (`&date=`); az évszak hat az időjárás és az élelem esélyeire; a havazás mint időjárás.
  - Kerti év ([ADR-0034](adr/0034-fejlesztesek-megfigyelesek-es-kerti-ev.md)): az új játék párbeszédében választható a kerti év (alapértelmezés az [ADR-0060](adr/0060-strategiai-irany-a-kert-mint-ellenfel.md) óta) vagy a valós naptár. A választás játékonként rögzített (`config`); csak az évszak gyorsul, a napszak és a fiókák tempója nem. Az évszak a fali időből számolódik, így élőben és távollétben ugyanaz.
  - A tulajdonos döntései (2026-12-17): egy évszak 10 valós nap; kezdés nyár elején; kerti évben a nap a kerti évszak szerint kel; a régi mentések kerti évet kapnak nyár elejétől; a lépés két részre bomlik (modell, aztán látvány); a hó új időjárás, a havazás; a HUD-on évszakszakasz és fok; az élelem „élethű, de sosem unalmas”.
  - Kipróbálás: a debug panelen télre állítod a dátumot, és rövidebb a nappal, hideg van, többnyire borult vagy havas az idő, és kevesebb az élelem.
  - **Eredmény** ([ADR-0078](adr/0078-naptar-evszakok-es-kerti-ev.md), 43-as séma): `SeasonClock` a játékos naptára fölött; évszakos átmenettáblák a `WeatherChain`-ben, havazással; évszakos élelem; léghőmérséklet a HUD-on; „Évszakok” választás az új játékban; a debug panel „Évszak” csoportja, `&date=` és `&year=real`; a krónika feljegyzi a havazást. A látvány az M4-01b.
- [x] **M4-01b Évszakos látvány** · `m4-01b-season-looks`
  - Évszakos palettasorok a terepen és a növényeken, dér- és hóréteg, hulló hó havazáskor.
  - Évszakos színek [ADR-0074](adr/0074-hangyaev-evszakok-elore-es-az-elemzes-iranyai.md): évszakonkénti színszűrő (tavasz friss zöld, nyár meleg arany, ősz rozsda, tél kékes-szürke) és aranyóra reggel és este; a mélységélesség és a többi utóeffekt az M10-ben marad.
  - Kipróbálás: a debug panelen átállítod a dátumot, és a kert ősszel sárgul, télen havas; havazáskor hull a hó.
  - A tulajdonos döntései (2026-12-17): modellbeli hóvastagság, amely fagypont felett olvad és kint lassítja a hangyákat; dér hideg hajnalokon; a növényeknek csak a színük vált; enyhe színszűrő; napról napra keveredő évszakok; aranyóra; hósáv a szeletben.
  - **Eredmény** ([ADR-0079](adr/0079-evszakos-latvany-es-hotakaro.md), 44-es séma): hóvastagság a `Moisture`-ben (`SnowCover`), a `ClimateSystem` résenként lépteti a levegővel; `outdoorPace` élőben és távollétben; `SeasonLook` a talajon, a füvön és a kellékeken (zöldfordítás, dér, hó); színszűrő és aranyóra a `gardenDaylight`-ban; hulló hó a `WeatherView`-ban; hósáv a `SoilMaterial`-ban.
- [x] **M4-02 Hőmérséklet és telelés** · `m4-02-overwintering`
  - `SoilTemperature` (mélység szerint csillapodó hőhullám), `ThermalResponse`; hidegben lassuló, küszöb alatt pihenő hangyák, megálló fiókafejlődés és petézés, csökkenő fogyasztás.
  - Elfogadás: a szabályok lépésméret-függetlenek; egy szimulált tél forgatókönyvtesztje a várt fogyasztást adja.
  - Kipróbálás: télre állítod a dátumot, és a kolónia lent, mozdulatlanul telel.
  - A tulajdonos döntései (2026-12-17): fiókák módtól függően (valósághű módban a pete és a báb elpusztulhat), a dolgozók a legmelegebb kamrába, élethű Q10-es fogyasztás, tojásos telelés a levéltetveknél, lassabb öregedés, kamrahő a kamralapon és a HUD-on, fagyban hazamennek veszteség nélkül, kb. 5 °C alatt nincs kinti munka.
  - A lépés túl nagy volt: a legmelegebb kamrába gyűlés és a levéltetvek telelése az M4-02b.
  - **Eredmény** ([ADR-0080](adr/0080-talajho-es-teleles.md), 45-ös séma): `soilTemperatureC` és `SeasonClock.soilAt`; `ChamberWarmth` a kamrák mélysége szerint; a fiókák és a királynő a saját kamrájuk hőjével; `Colony.appetite` (Q10) a fogyasztásra és az öregedésre (`AntLife.chillMs`); `BroodChill` valósághű módban; `WeatherPace` a kinti és a benti tempóra és az 5 °C-os határra, élőben és távollétben; „fészek … °C” és „hideg” a HUD-on.
- [x] **M4-02b Telelés a legmelegebb kamrában** · `m4-02b-winter-gathering`
  - Hidegben a dolgozók maguktól a legmelegebb (télen a legmélyebb) kamrába gyűlnek, és ott pihennek; tavasszal szétszélednek.
  - A levéltetű-telep ősszel, a hideggel tojásokra fogy, mézharmatot nem ad; tavasszal a tojásokból kis telep kel ki, és újra nő.
  - Elfogadás: élőben és távollétben ugyanaz a telep és ugyanaz a gyülekezés; forgatókönyvteszt egy tél és egy tavasz lefolyására.
  - Kipróbálás: télre állítod a dátumot, és a dolgozók a mély kamrában tömörülnek, a növényen nincs tetű; tavaszra visszajönnek.
  - A tulajdonos döntései (2026-12-17): csak a dolog nélküliek gyűlnek, 10 °C alatt; a túlzsúfolt kamrában rosszabbul telelnek; a telelőnek jelölt kamra előbbre való; hírsor, krónikasor és kamralap-jelölés; a tetveknél a levegő dönt óránként, a tavaszi telep az őszi nagyságát követi; fekete pöttyök, szám a növény lapján (új növénylap), hírsor ősszel és tavasszal; a tojások behordása külön lépés (M10-01).
  - **Eredmény** ([ADR-0081](adr/0081-teleles-a-legmelegebb-kamraban-es-tetutojasok.md), 46-os séma): `seasonSoilC` és `SeasonClock.seasonSoilAt`; `ChamberWarmth.winterZone` és `winterC`; `WinterQuarters` (`Colony.winterZone`, `winterRoom`, zsúfoltság az étvágyban, `WinterBegan` és `WinterEnded`); gyülekezés az `NpcBrain`-ben és a `Lounging`-ban; `AphidCold` óránként a levegő szerint (`AphidEggsLaid`, `AphidsHatched`, `world.aphids[].eggs`); `SeasonNewsPresenter` és `SeasonNotice`; krónikasorok; kamralap-jelölés; növénylap (`PlantController`, `PlantPresenter`, `PlantCard`, `PlantPointer`); `AphidEggView`.

## M5 – Élő kert

A hullám-átrendezés ([ADR-0083](adr/0083-hullamok-elobb-latvany-es-jatekelmeny.md), 2026-12-17) első mérföldköve: előbb az jön, ami a legtöbb látványt és játékélményt adja, az apró részletek a végére maradnak. A hang és a visszajelzések minden addigi és későbbi lépést élőbbé tesznek; a nagy események adják a drámát.

- [x] **M5-01 Hang** · `m5-01-audio` (korábban M5-01)
  - `AudioPort`, `WebAudioService`, `AudioDirector`, zene és effektek, kerti környezeti hangok (szél, eső, madarak), külön hangerők.
  - Kipróbálás: az első kattintás után szól a kert; esőben kopog, éjjel tücskök ciripelnek, a fészekben minden tompa; pár perc múlva egy nyugodt dallam szól; a hangerő állítható, a HUD-on némítható.
  - A tulajdonos döntései (2026-12-17): minden hang kódból, fájl nélkül; ritka, nyugodt dallamok; a kert hangja az időjárás, a napszak, a nézet és a kamera közelsége szerint; két csúszka a beállításokban és némítás a HUD-on; eseményhang csak veszélyre és sikerre; alapból bekapcsolva, az első kattintásra szól; gyorsításkor ritkítva.
  - **Eredmény** ([ADR-0084](adr/0084-hang-kodbol.md)): `AudioPort`; `AudioDirector`, `ambienceMix`, `MelodyWriter` (`application/audio`); `WebAudioService`, `AmbienceSynth`, `voices`, `noise` (`infrastructure/audio`); `AUDIO_BALANCE`; `CameraRig.closeness` és `SceneViews.closeness`; `DeviceSettings.music`, `effects`, `muted`; `SoundRows` és `MuteButton`. A `CREDITS.md` nem kellett, mert nincs külső hangforrás.
- [x] **M5-02 Visszajelzések** · `m5-02-feedback` (korábban M5-01b)
  - Mikroanimációk és hozzájuk tartozó hangok: csillogó mézharmatcsepp fejéskor, finom villanás kikeléskor, porfelhő a kész kamránál, felragyogó feromonút lerakáskor, bélyegnyomás a naplóban. Minden fontos hangnak vizuális párja van.
  - Kipróbálás: megjelölsz egy kamrát, és amikor elkészül, porfelhő és hang jelzi; egy fejő hangyánál megcsillan a csepp.
  - A tulajdonos döntései (2026-12-18): mind a hét (csepp, villanás, porfelhő, felragyogó út, bélyegnyomás, csillanás a talált élelemnél, „Kevesebb mozgás” kapcsoló); új hang nincs, az M5-01 siker- és veszélyhangja marad; finom erősség.
  - **Eredmény** ([ADR-0085](adr/0085-finom-visszajelzesek.md)): `SparkleView` és `sparkLook` (`view3d/fx`); `FeedbackFeed`, `FeedbackFx` és `feedbackPlaces` (`app/scene`); a `DigMarkDone` a jelölés közepével; bélyegnyomás a napló új bélyegein; `DeviceSettings.calmMotion` és `MotionMark`.
- [x] **M5-02b Hadiköd** · `m5-02b-fog`
  - Beszúrt lépés a tulajdonos kérésére, az Age of Empires mintájára: ahol most nem jár hangya, halvány köd ül, alatta a statikus dolgok látszanak, a dinamikusak nem.
  - Kipróbálás: a bejárattól messze dobott élelem és hívott rovar csak akkor látszik, ha hangya jár ott; ahonnan elmentek, 5 kerti perc után visszaül a köd.
  - A tulajdonos döntései (2026-12-18): halvány köd kb. 5 kerti perc után, a mostaninál kicsit erősebben; statikus dolgok látszanak, dinamikusak nem; a kolónia az élelemről továbbra is csak felderítőtől tud; 10 cm-es kezdőkör; vakon is adható parancs. A vastag felhő elkészült, de lassú volt, ezért egyelőre kimaradt.
  - **Eredmény** ([ADR-0086](adr/0086-hadikod.md)): `GardenSight.explored`, `inSight`, `squareAt`; `SightInfo.explored`, `AphidColonyInfo.seen`; erősebb `GardenVeil`; a pók sem látszik kivétel nélkül; a hívott rovart a kolónia látja. Séma nem változott.
- [x] **M5-02e Kattintható erdő** · `m5-02e-forest-cards` ([ADR-0091](adr/0091-kattinthato-erdo-es-lassan-fogyo-tetemek.md))
  - Beszúrt lépés a tulajdonos kérésére, a harmat előtt: az élelemnek és az erdő minden dolgának kártyája van, a tetemek pedig lassan, sok fordulóban fogynak el.
  - Kipróbálás: egy döglött legyre kattintva a jobb felső sarokban látszik, mennyi fehérje van még benne az egészből, és ahogy a hangyák hordják, fogy; egy fára, kőre vagy gombára kattintva elmondja, mi az, a „Bővebben” alatt egy valós érdekesség forrással.
  - A tulajdonos döntései (2026-12-18): a rajzolt méret marad, de a tetemben tízszer annyi fehérje van, tízszer annyi forduló (a vadászott zsákmányban is); a napi fehérje kb. másfélszeres; a kártyán a tápanyag maradéka az egészből és a frissesség; csak a természet, játékbeli haszon nélkül; rövid szöveg és „Bővebben”, gyerek módban egyszerűbben.
  - **Eredmény** ([ADR-0091](adr/0091-kattinthato-erdo-es-lassan-fogyo-tetemek.md)): `CARCASS_PLENTY`, ritkább döglött légy; `FoodItem` lekérdezés (`FoodItemDetail`, `SightAnswers.foodItem`); `FoodController`, `FoodPresenter`, `FoodCard`; `ThingController`, `ThingPresenter`, `ThingCard`, `NatureFact`, `huNature`; `uprightPick`, `UprightPicker`, `thingSpots`, `GameScene.pickThing`; `GroundCards` a `PlantPointer` helyett; `SquadController.aimAtFoodId`; az élelemre kattintás kártyát nyit, nem csapatot tervez. Séma nem változott.
- [x] **M5-02d Zápor, harmat és tócsák** · `m5-02d-dew` ([ADR-0090](adr/0090-harmat-fejlesztesi-fa-es-20-meteres-erdo.md), [ADR-0092](adr/0092-surubb-zapor-harmat-es-tocsak.md))
  - Az eredeti terv esélyes harmat volt, legfeljebb háromnapos szünettel. A tulajdonos 2026-12-18-án mást kért: „picit sűrűbb zápor és harmat, hogy a víz ne legyen mindig hiány”, és eső után apró tócsa. Utána azt is kérte, hogy a harmat látszódjon az előrejelzésben. Ezért a lépés a gyümölcsös M5-02f elé került.
  - Kipróbálás:
    - `/?debug`, a „tócsa” gomb: a tisztáson kék tócsák fekszenek, a hangyák isznak belőlük.
    - A napszaknál a „hajnal”: a harmat a debug panelen 1,00.
    - A HUD időjárássorában ez áll: „hajnalban harmat”; hajnal előtt a harmatos órák mellett kis csepp.
  - **Eredmény** ([ADR-0092](adr/0092-surubb-zapor-harmat-es-tocsak.md)):
    - nyáron öt napból nagyjából háromszor zápor;
    - a harmat szárazságban és hőségben is megjön, kisebb erővel (`DAY_BALANCE.dew.strength`), fél órával tovább marad, és óránként 0,4 mg vizet ad;
    - a következő hajnal harmata az előrejelzésben (`WeatherInfo.dew`, `weatherBadge`, `WeatherForecast`);
    - új élelemfajta a `puddle` és az új `puddle` prop;
    - a séma nem változott.
- [x] **M5-02f Erdei termések** · `m5-02f-forest-fruit` ([ADR-0093](adr/0093-erdei-termesek-a-termo-noveny-alatt.md))
  - Beszúrt lépés a tulajdonos kérésére: az erdőben ne almaszelet legyen, hanem bogyók, lehullott és rothadó gyümölcs, makk és mogyoró, a termő növény alatt.
  - Kipróbálás:
    - `/?debug&seed=42&nest=ready`, „Nyár”, „Minden látszik”, „1 nap”: a fészek körül szamócafoltok, egy málnabokor és egy vadalmafa áll, alattuk termés fekszik.
    - Egy bokorra, fára vagy szamócafoltra kattintva a kártya megmondja, mi az.
    - Egy rothadó gyümölcs kártyáján ez áll: „Rothad”.
    - `/?viewer=fruit`: a kilenc termés modellje.
  - A tulajdonos döntései (2026-12-18): mind a négy csoport; a termő növény alatt; az almaszelet és a keksz mindenhonnan eltűnik; évszak fajonként.
  - **Eredmény** ([ADR-0093](adr/0093-erdei-termesek-a-termo-noveny-alatt.md)):
    - kilenc új élelemfajta és a `fruit` recept;
    - a növények faja a seedből (`forestSpecies`);
    - a termés a termő növény alatt (`FruitBearers`, `FoodSpawner.drawFruit`), napos termő növények a tisztáson (`clearingPlants`);
    - rothadás futásidőben (`FoodSystem`), a kártyán „Rothad”;
    - a bélyegek, a küldetések és a krónika az új termésekre állítva;
    - a séma nem változott.
- [x] **M5-02g Egységes élelem-mértékegység** · `m5-02g-food-units` ([ADR-0100](adr/0100-egyseges-elelem-mertekegyseg.md))
  - Beszúrt lépés a tulajdonos kérésére: fent %, az osztagon falat, az élelemkártyán mg volt; legyen egységes és könnyen érthető.
  - Kipróbálás:
    - `/?debug&seed=42&phase=established&nest=ready&ants=200`, a debug panelen „elejtett bogár”.
    - Fent minden készlet mellett ott a mg is.
    - A bogárra kattintva a kártyán „… mg (+…%)” áll; „Csapatot küldök érte”, majd az osztag sora „Hord: … falat · … mg (+…%)”.
    - A küldetésben a falatok menet közben nőnek.
  - A tulajdonos döntései (2026-12-19): mg és % egymás mellett mindenhol; a küldetés falatot számol; menet közben.
  - **Eredmény** ([ADR-0100](adr/0100-egyseges-elelem-mertekegyseg.md)):
    - `NeedLevel.fullMg`, `storeShare`;
    - mg a fenti sávok mellett;
    - % az élelemkártyán, az osztagon és az „Amíg távol voltál” oldalon;
    - `Squad.carried`, `SquadTook`;
    - séma 50, migráció és golden save.
- [x] **M5-02h Tetűevés, cukor- és fehérjejelölés, Építmények lap** · `m5-02h-aphid-protein-buildings` ([ADR-0102](adr/0102-tetueves-es-epitmenyek-lap.md))
  - A tulajdonos kérésére beszúrt lépés: a fejők álltak, mert a mézharmat cukor és tele volt a cukorkamra, közben fehérjehiány volt.
  - Kapcsoló a Levéltetű-gondozás sorában (alapból ki): sürgős fehérjehiányban a fejők a 40-nél nagyobb telepekből tetvet visznek haza fehérjének. A sor kiírja, ha a fejők a tele cukorkamra miatt várnak. Cukor- és fehérjejelölés az élelem-, a rovar- és a növénykártyán. Új Építmények lap: kamrák, ásás, tetűistálló, a fa kamrás fejlesztései, az M8 építményei zárva. Séma 52.
  - Kipróbálás: `/?debug&seed=42&phase=established&nest=ready`, a debug panelen a készletek kiürítése, a kapcsoló be: a fejők tetvet hordanak, a telep 40-ig fogy. Az Építmények lapon kamrát jelölsz ki.
  - **Eredmény** ([ADR-0102](adr/0102-tetueves-es-epitmenyek-lap.md)):
    - `AphidPrey` élőben (`Tending`) és távollétben (`AwayWork`), `SetEatAphids` parancs;
    - „N dolgozik, M vár: tele a cukorkamra”;
    - `SourceLine` a kártyákon, `BuildingsSheet`;
    - séma 52, migráció és golden save.
- [x] **M5-04 Fejlesztési fa I** · `m5-04-upgrade-tree` (korábban M10-06, MS-21; [ADR-0090](adr/0090-harmat-fejlesztesi-fa-es-20-meteres-erdo.md), [ADR-0094](adr/0094-fejlesztesi-fa.md))
  - Kb. 25–30 valósághű fejlesztés 4–5 ágban (dolgozók; királynő és fiókák; levéltetvek; fészek; felszín és harc), mindegyik 1–3 szinttel, előfeltételekkel; a lap felnyitva fát mutat. Ár: szintenként növekvő többlet és munka, fejlesztési pont (küldetések, bélyegek és megfigyelések, felfedezés, vadászat és a pók elűzése) és feltételek (létszám, évszak, terület, esemény). A régi mentések kész fejlesztései az 1. szintjükön maradnak (migráció, golden save). A lista és a források a lépés elején.
  - Kipróbálás:
    - `/?debug&seed=42&phase=established&nest=ready`, a munka csoportban néhányszor „+5 pont”.
    - A „Fejlesztések” lapon öt oszlop látszik, vonalakkal; a kártyán a szintek pöttyök.
    - Egy kártyára kattintva jobbra nyílik a részlet: hatás, ár, és hogy mi hiányzik még.
    - Egy nyitott fejlesztést elindítasz: a pont fogy, a kártyán sáv jelzi a haladást. A 2. szintje két pontba és kétszer annyi többletbe kerül; a 3. szint az M5-05-ig zárva.
  - A tulajdonos döntései (2026-12-18): mind a 27 fejlesztés most; a pont az ár (1 / 2 / 4); pont a küldetésért, az új bélyegért, minden 5. megfigyelésért, a sikeres vadászatért és a pók elűzéséért; többlet és munka 1× / 2× / 4×, minden módban ugyanannyi; egyszerre egy; az ág gyökerét bélyeg nyitja, a többit a szülő 1. szintje és egy feltétel; a zárt fejlesztés halványan mindent mutat; öt oszlop felülről lefelé.
  - **Eredmény** ([ADR-0094](adr/0094-fejlesztesi-fa.md)):
    - 27 fejlesztés, 56 szint; a 7 régi az 1. szintjével indul, 20 új;
    - a `ColonyProjects` szintekkel (`levels`) és a következő szint haladásával;
    - pont a `MissionLog`-ban, `DebugAddPoints` a debug panelen;
    - az új hatások a szabályokban, ezért élőben és távollétben ugyanúgy hatnak;
    - fa-nézet a fejlesztési lapon (`UpgradesSheet`, `UpgradeDetails`);
    - 48-as séma: a `V47_TO_V48` és a `v48` golden save.
- [x] **M5-04b A hangyák fejlesztési fája** · `m5-04b-ant-upgrades` ([ADR-0128](adr/0128-hangyak-fejlesztesi-faja.md))
  - 35 új fejlesztés hat ágban, külön „Hangyák” fülön; a korábbiak új, beszédesebb nevei.
  - **Mikor kész:** minden fejlesztésnek van élő és – ahol értelmes – távolléti hatása, forrással; a régi mentések betöltenek.
- [x] **M5-02i Felső sáv és kolónia-konzol** · `ui-console` ([ADR-0105](adr/0105-felso-sav-es-kolonia-konzol.md))
  - Beszúrt lépés a tulajdonos kérésére, az új felületterv („hangyaboly-konzol”, négy képernyő) szerint, egy PR-ben.
  - Kipróbálás:
    - `/?debug&seed=42&phase=established&nest=ready&difficulty=normal`: fent a kolónia, a Fejlesztések és az Építmények, az időjárás, az óra és a sebesség.
    - Alul a térkép, a készletek, a munka, a kolónia-összefoglaló és a parancsrács.
    - Egy osztag a hangyabolyon gombként áll; rákattintva a lapja a kijelölés panelen jelenik meg.
    - A „Fészek” gombbal a parancsrács felső sorai ásóeszközökre váltanak.
    - A debug panel „farkaspók” gombja után piros szalag jelenik meg fent középen.
  - A tulajdonos döntései (2026-12-22): a terv új elemei a meglévő viselkedésre kötve; üres kijelölésnél kolónia-összefoglaló; az élő kártyák a kijelölés panelen, a riadó fent középen, a kedvencek a hírek fölött; 1366 px alatt ikon és billentyű; a terepnapló a sáv jobb szélén lévő könyvből; az Építmények fül csak a kártyát nyitja; riadónál 1×.
  - **Eredmény** ([ADR-0105](adr/0105-felso-sav-es-kolonia-konzol.md)):
    - `TopBar`, `TopWeather`; `Console`, `MoundBar`, `StoresPanel`, `WorkPanel`, `SelectionPanel`, `ColonySummary`, `CommandGrid`, `Commands`, `PanelCard` (`ui/screens/console`);
    - `AlarmBanner`, `MissionsCard`; a Fejlesztések egész oldal (`UpgradesPage`); az Építmények és a terepnapló lebegő kártya;
    - Alegreya helyben; eltolt kameraközép (`SceneRoot`, `src/content/screen.ts`);
    - megszűnt a `BottomSheet`, az `ActionsSheet`, a `ColonyHud`, a `ViewSwitch`, a `CrewSection` és a `WeatherForecast`;
    - a modell és a séma nem változott.
- [x] **M5-02j Konzol-csiszolás** · `m5-02j-console-polish` ([ADR-0105](adr/0105-felso-sav-es-kolonia-konzol.md), kiegészítés)
  - Beszúrt lépés a tulajdonos kérésére, az élő konzol kipróbálása után.
  - Kipróbálás: `/?debug&seed=42&phase=established&nest=ready&difficulty=normal`: a boly alacsony, széles ablakban is. Jobb lent nyílnak a Fejlesztések, az Építmények, a Terepnapló és a Kedvencek. Egy megcsillagozott hangya a Kedvencek lapon látszik. A beállítások címei olvashatók.
  - **Eredmény:** `ConsoleDock`, `PromptCard`, `IconWell`, `SquadPlan`; új `ColonySummary` és `FavouritesList`; `crest.webp`, `hill.webp`; a modell és a séma nem változott.
- [x] **M5-02k Konzol alacsony képernyőn** · `m5-02k-low-screens` ([ADR-0105](adr/0105-felso-sav-es-kolonia-konzol.md), kiegészítés)
  - Beszúrt lépés a tulajdonos kérésére: 13 colos képernyőn a konzol túl sokat takart.
  - Kipróbálás: 860 px-nél alacsonyabb ablakban a felső sáv, a konzol és a gombok vékonyabbak; magasabb ablakban minden a régi.
  - **Eredmény:** `LOW_SCREEN`, `screenFrame` (`src/content/screen.ts`), tömör stílusok; a modell és a séma nem változott.
- M5-05 Fejlesztési fa II: ritka anyagok (az M7-02d után). Két lépésre bontva ([ADR-0106](adr/0106-ritka-anyagok-es-kincskamra.md)):
- [x] **M5-05a Ritka anyagok és kincskamra** · `m5-05a-rare-materials`
  - Gyanta a fenyők tövében, fenyőtű és famorzsa a fenyők alatt, ibolyamag a virágfoltoknál. Állandó fajta helyeken jelennek meg, de mindig véletlenül választott helyen. Felderítés után látszanak. Csak osztag hozhatja el őket.
  - Kincskamra-fejlesztés (fészek ág): utána kincskamra jelölhető ki a fészekben, az osztagok ide hordják az anyagokat. A tárolt gyanta tisztábban tartja a fészket (Chapuisat et al. 2007), és lassan elhasználódik.
  - Távollétben nem hordják az anyagot (az osztagok ilyenkor nem dolgoznak); 53-as séma, `V52_TO_V53` és a `v53` golden save.
  - Kipróbálás: egy fenyő alatt gyantát látsz, kincskamra nélkül az osztag nem indul érte, kincskamrával behordja, és a kamra kártyáján megjelenik.
- [x] **M5-05b Ritka zsákmány és 3. szint** · `m5-05b-rare-prey` ([ADR-0107](adr/0107-ritka-zsakmany-es-harmadik-szint.md))
  - Három új ritka zsákmányfaj, a nagy erdőben gyakrabban (aranyos futrinka, szarvasbogár-lárva, pattanóbogár), és a meglévő bogár meg pók is adhat ritkán ritka részt.
  - A fejlesztések 3. szintje megnyílik, ára téma szerint 1–2 féle anyag néhány darabja.
  - 54-es séma, `V53_TO_V54` és a `v54` golden save.
  - Kipróbálás: elejtesz egy ritka zsákmányt, behordják, és megnyitsz vele egy 3. szintet.
- [x] **M5-03a Nagy események: kert-mesélő és felhőszakadás** · `m5-03-events` (korábban MS-23; [ADR-0127](adr/0127-kert-meselo-es-felhoszakadas.md))
  - Ritka, nagy tétű kerti események közös kerete: előjel, lassítás 1×-re, döntési kártya, következmény a krónikában. Az első a felhőszakadás: nyitott bejáratnál elönti a felső kamrákat.
  - Kert-mesélő ([ADR-0074](adr/0074-hangyaev-evszakok-elore-es-az-elemzes-iranyai.md)): a rossz események esélye az évszakhoz, a nehézséghez és a kolónia állapotához igazodik; gyenge kolóniára nem jön kettő egyszerre, és közöttük szünet van. Gyerekmódban soha nem jön két rossz esemény egymás után (teszt).
  - Távolléti pár: távollétben enyhített változat. 57-es séma, `V56_TO_V57` és a `v57` golden save.
  - Kipróbálás: felhőszakadás jön, lezáratod a bejáratot, és a fészek száraz marad. A sánc (M8-03) később újabb védelem lesz ellene.
- [x] **M5-03b Lakoma és magyarázatok** · `m5-03b-feast` ([ADR-0129](adr/0129-lakoma-es-veszteseg-magyarazatok.md))
  - Nagy lakoma, évszakonként más (tavasszal nagy hernyó, nyáron bogyó, ősszel alma vagy körte), amire a pók is jön. A kert-mesélő csendes alkalmaiból lesz, saját döntési kártyával; távollétben enyhébb.
  - Utólagos magyarázat: minden nagy veszteség (tetűtelep, vadászat, pók, ínség, felhőszakadás) után két mondat a krónikasorban az okról és a biológiáról, forrással. A penészé az M10-03-mal jön, mert addig nincs a játékban.
  - 58-as séma, `V57_TO_V58` és a `v58` golden save.
  - Kipróbálás: lakoma hullik az erdőbe, a hangyák hordják, és megjön rá a pók.

## M6 – A nászrepülés

A játék célja és győzelme: legyen miért játszani. Az M6–M11 lépéseire is az [MS](#ms--stratégia) közös szabályai érvényesek (források és számok a lépés elején, gyerekmódban senki nem pusztul el, minden szabálynak távolléti párja van).

- [x] **M6-01 Szárnyasok nevelése** · `m6-01-alates` (korábban MS-24, [ADR-0188](adr/0188-naszrepules.md))
  - A nászrepülés feltételei (létszám és érett királynő, tartós készletbőség, a szükséges fejlesztések és a nevelőkamra) a királynő oldalán követhetők; ha teljesülnek, a kolónia tavasszal szárnyas királynőket és hímeket nevel, a nyári kirepülésre ([ADR-0074](adr/0074-hangyaev-evszakok-elore-es-az-elemzes-iranyai.md)). Modell és animáció.
  - Kész: a feltételek a királynő lapján, a szárnyas bábok és a kifejlett szárnyasok a fészekben; a debug gomb azonnal adja őket.
- [x] **M6-02 Nászrepülés** · `m6-01-alates`, egy PR-ben az M6-01-gyel (korábban MS-25, [ADR-0188](adr/0188-naszrepules.md))
  - Megfelelő időben (meleg, párás, szélcsendes nap eső után) a játékos indítja a kirepülést; a szárnyasokat a felszínen meg kell védeni. Győzelmi naplóoldal, bélyeg, és a kolónia tovább játszható.
  - Nyárhoz kötve, évente ([ADR-0074](adr/0074-hangyaev-evszakok-elore-es-az-elemzes-iranyai.md)): a kirepülés csak nyáron (június–szeptember, kerti évben a nyári hetekben) lehet, és minden nyáron újra. A győzelmi oldal 1–3 csillagot ad a kirepült és túlélő szárnyasok számából és a nap időjárásából (rossz napon a madarak és az eső sokat elvisznek); a csillagok az év-albumba (M10-10) kerülnek, és a győzelmi oldal is mutatja őket. A csillag szabálya lépésméret-független (teszt).
  - Kész: kártya a jó napon, rajzás a dombon, őrzés osztaggal, győzelmi oldal csillagokkal, bélyeg, krónika és csillagok az Év lapon.

## M7 – Nagyobb világ

Tér a felfedezésre: a régi kertfolt egy 2 × 2 m-es vegyes erdő közepén tisztás lesz ([ADR-0088](adr/0088-nagy-erdo.md)). A tulajdonos döntése (2026-12-18): az M7-01 – M7-05 az M5-03 előtt készül; utána jön az M5-03, majd a mérföldkő maradéka.

- [x] **M7-01 Mérés: nagy erdő** · `m7-01-forest-spike` (korábban MS-02)
  - A `/?spike=garden&size=50|100|200` mérőjelenet a régi folttal, illetve köré rakott erdővel: helyettesítő fák, csemeték, bokrok, rönkök, gyökerek, gombák, páfrányok, moha, virágok, avar a fák tövében és fű mindenhol. Képkockaidő, GPU-költség, NPC-tick, távolságmező, a mentés rácsai és a memória, mindkét háttérrel (`tests/perf/forestSize.perf.ts`).
  - Kipróbálás: megnyitod a `/?spike=garden&size=200` címet, kihúzod a kamerát az egész erdő fölé, és visszajelzed a kijelző számait.
  - A tulajdonos döntései (2026-12-18): 2 × 2 m, az egész vegyes erdő, a régi folt változatlanul a közepén tisztásként, a felületen „erdő”; rönkök és gyökerek, moha és páfrány, gombák, tobozok és tűlevelek, avar a fák tövében, 1–2 nagy fatörzs; kis fák és csemeték lombbal; dús zöld, virágok, mozgó dísz-állatok, szél és fény; szabálytalan, természetes formák; finom területhatások; a kamera az egész erdő fölé húzható; gyengébb laptopon is kb. 60 fps; a fű közelről lapul és széthajlik a hangyák körül; rövid hír a régi játékosoknak.
  - **Eredmény** ([ADR-0088](adr/0088-nagy-erdo.md)): `ForestGround`, `forestProps`, `forestPlants`, `propShapes`, `forestSave`; a `SpikeScene` határai, fénye, kamerája és köde a talaj méretéhez igazodik.
- [x] **M7-02a A nagy erdő a modellben** · `m7-02-forest` (az M7-02 első fele, [ADR-0089](adr/0089-a-nagy-erdo-a-modellben.md))
  - A játék talaja 2 × 2 m: a régi kert a közepén tisztás, körülötte a mérőjelenet erdeje, amelyet a modell rak ki rögzített seedből (`ForestLayout`), így minden játékban ugyanaz. A fák, rönkök, kövek és bokrok akadályok a hangyáknak. A távolságmező lusta: csak addig terjed, ameddig kérdezik. A régi mentések kertje a közepére kerül (v46 → v47 migráció, golden save). Élelem az egész erdőben (a tisztásé változatlan, az erdőé saját húzás), a rovarok véletlen helyen bukkannak fel és kóborolnak, a pók lazán a hangyák felé sodródik. Fű csak a tisztáson.
  - Kipróbálás: egy régi mentés betöltése után a kolónia a tisztáson van, az erdő körülötte áll, és a kamera az egész erdő fölé húzható.
  - **Eredmény** ([ADR-0089](adr/0089-a-nagy-erdo-a-modellben.md)): `FOREST` tervrajz, `ForestLayout`, lusta `DistanceField`, `moistureSteps`, `gardenFraming`, `src/app/scene/forest`; v47-es séma (`v46ToV47`, golden save). A felderítők járőrútja és a csempék, sziluettek, átnevezés az M7-02c-be kerültek.
- [x] **M7-02b Mérés: 20 × 20 m-es erdő** · `m7-02b-big-forest-spike` ([ADR-0090](adr/0090-harmat-fejlesztesi-fa-es-20-meteres-erdo.md), [ADR-0095](adr/0095-20-meteres-erdo-merese.md); az ADR-0088 csempés 2 × 2 m-es M7-02b-je ebbe olvad)
  - Mérőjelenet 20 × 20 m-en: régiók, az 5 mm-es rács csak a betöltött régiókban, másutt durva rács (útkeresés, látás, nedvesség); három részletességi szint; képkockaidő, GPU, memória és mentésméret mindkét háttérrel. Eldönti a régiók méretét, a durva rács lépését és a mentés formáját; ha a keret nem tartható, a méret csökken, nem a részletesség.
  - Kipróbálás: `/?spike=garden&size=2000`, kihúzod a kamerát, és visszajelzed a kijelző számait.
  - A tulajdonos döntései (2026-12-18):
    - új, seedből rakott erdő;
    - 25 cm-es, 50 cm-es és 1 m-es régiók, 5 és 10 cm-es durva rács, mind mérve;
    - a keret a régi (6 + 6 ms);
    - felfedezve egy 3 m-es kör és néhány ösvény;
    - a mentésbe csak az eltérés kerül a seedtől;
    - a kamera az egész erdőt látja;
    - a felfedezetlen rész sziluett és sötét fátyol.
  - **Eredmény** ([ADR-0095](adr/0095-20-meteres-erdo-merese.md)):
    - a 20 × 20 m-es méret marad;
    - 50 cm-es régiók, 10 cm-es durva rács;
    - 5 mm-es rács csak a most látott régiókban;
    - tömör mentés (kb. 550 KB a 3 m-es körre);
    - a jelenet GPU-költsége a 2 m-es erdőével egyezik (0,64 / 1,10 ms).
    - A mérés: `pnpm test:perf tests/perf/bigForest.perf.ts`; a kód: `src/app/spike/bigForest`.
- [x] **M7-02c1 A 20 m-es erdő a játékban** · `m7-02c-forest-detail` ([ADR-0096](adr/0096-a-20-meteres-erdo-a-jatekban.md))
  - A 2 m-es erdő körül 20 × 20 m-es erdő áll, a seedből rakva, enyhén hullámos talajon, egyelőre egészen felfedezetlenül: sötét talaj, nagy fák és rönkök. A kamera az egész fölé kihúzható.
  - Kipróbálás: egy játékban görgővel kihúzod a kamerát, és a 2 m-es erdő körül ott a sötét nagy erdő, a sövény a szélén túl.
  - A tulajdonos döntései (2026-12-18): három PR; élelem és rovar a bejárt rész körül, kb. 1 m-es sávban; a felderítők hatótávja a létszámmal nő (kb. 1,5 → 5 m), a Messzebb felderítés tovább növeli; a régi mentés bejárt 2 m-es erdeje régen látott, a többi sötét; enyhén hullámos talaj; a közép 2 m mindig részletes; egy régió 5 kerti perc után szabadul fel.
  - **Eredmény** ([ADR-0096](adr/0096-a-20-meteres-erdo-a-jatekban.md)):
    - `BigForest` és `BIG_FOREST` a modellben (`FOREST.outer`), a hullámos talaj;
    - `farForestMesh` és `forestViews` a nézetben;
    - a hátsó vágósík és a köd követi a kamerát;
    - a séma nem változott.
- [x] **M7-02c2a Kijutás az erdőbe** · `m7-02c2-forest-regions` ([ADR-0097](adr/0097-kijutas-a-nagy-erdobe.md))
  - A felderítők kijutnak a 2 m-es erdőből a nagy erdőbe, a létszámmal növő hatótávon belül, és a játék megjegyzi, mely 50 cm-es régiókban jártak.
  - Kipróbálás: egy 300 hangyás kolónia (`&ants=300`) felderítői pár kerti perc után kint járnak a 2 m-es erdőn túl, és a mentés újratöltése után is tudja a játék, hol jártak.
  - **Eredmény** ([ADR-0097](adr/0097-kijutas-a-nagy-erdobe.md)):
    - `CoarseForestNav`: a 10 cm-es rács a növények utáni régió;
    - kijáratok: 3 a 2 m-es erdő minden oldalán, `Pathfinder.portalToward`;
    - a felderítők járőrpontjainak negyede a hatótávon belül (kb. 1,5 → 5 m, Messzebb felderítés +0,5/+1 m);
    - `ForestRegions`: a bejárt régiók hexában;
    - 49-es séma (`v48ToV49`, golden save).
- [x] **M7-02c2b Élelem a bejárt részen** · `m7-02c2b-forest-life` ([ADR-0098](adr/0098-elelem-es-felfedezes-a-bejart-erdoben.md))
  - Élelem a bejárt rész körül, kb. 1 m-es sávban. A felderítők a nagy erdőben is észreveszik, a hordók hazaviszik. Felfedezés távollétben is.
  - Kipróbálás: a felderítők a nagy erdőben élelmet találnak és hazahordják, és távollét után is nő a bejárt rész.
  - **Eredmény** ([ADR-0098](adr/0098-elelem-es-felfedezes-a-bejart-erdoben.md)):
    - `ExploredBand` és `FoodSpawner.drawFar`: élelem a bejárt régiók körül, 24 régiónál a tisztás esélyének kétszerese;
    - a felderítő a durva rácson is körülnéz, a hordó ott is jár;
    - `AwayExploring`: a régiók távollétben is ismertté válnak, közelről kifelé;
    - `AwayDiscovery`: a távoli élelem saját görbével kerül elő;
    - a séma nem változott.
- [x] **M7-02c2c1 Rovarok a nagy erdőben** · `m7-02c2c-forest-insects` ([ADR-0099](adr/0099-rovarok-a-nagy-erdoben.md))
  - Rovarok a bejárt rész körül, és vadászat a nagy erdőben.
  - Kipróbálás: egy csapat a nagy erdőben rovart ejt el és hazahordja.
  - **Eredmény** ([ADR-0099](adr/0099-rovarok-a-nagy-erdoben.md)):
    - `PreyVisits.drawFar`: második rovar a sávban (`ExploredBand`);
    - `PreyGround`: a rovarok a 2 m-es vagy a nagy erdő rácsán járnak;
    - a vadászat a nagy erdőben is megy;
    - `NavGraph.open`: pontos cél a durva rácson;
    - a nagy erdőben is látszanak a rovarok és a megtalált élelem;
    - a séma nem változott.
- [x] **M7-02c2c2 Finom rács** · `m7-02c2c2-fine-regions` ([ADR-0101](adr/0101-finom-racs-a-nagy-erdoben.md))
  - A finom, 5 mm-es rács betöltődik a hangyák körül, és 5 kerti perccel az utolsó hangya után szabadul fel. A kijáratnál eltűnik a kis ugrás.
  - Kipróbálás: a hangyák a kijáratnál ugrás nélkül lépnek át, a nagy erdőben kövek és rönkök közt is kerülgetnek; a mérés keretben marad.
  - **Eredmény** ([ADR-0101](adr/0101-finom-racs-a-nagy-erdoben.md)):
    - `FineForest` és `FineForestNav`: 24 kölcsönzött 5 mm-es rács a hangyák céljainak 50 cm-es régióiban, 5 kerti perc után felszabadulnak;
    - `SubRegions` a `Pathfinder`-ben: be- és kilépés a régió szélén, a durva cellák közepén, ugrás nélkül;
    - a kijárat a 2 m-es erdő szélén belüli durva cella közepén van;
    - 51-es séma (`v50ToV51`, golden save).
- [x] **M7-02c3 Részletességi szintek és átnevezés** · `m7-02c3-forest-levels` ([ADR-0103](adr/0103-reszletessegi-szintek-a-nagy-erdoben.md))
  - Felfedezetlen: egyszerű erdő sötét fátyol alatt. Most látott: teljes részlet, fű, élelem, rovarok. Régen látott: vékony fátyol, közepes részlet, fű nélkül. A felületen „kert” helyett mindenhol „erdő” (az időszavakban is), és egy rövid hír bemutatja a régi játékosoknak.
  - Kipróbálás: a felderítők útján részletes lesz az erdő, és ahonnan elmentek, idővel vékony fátyol ül vissza; gyengébb gépen is kb. 60 fps.
  - **Eredmény** ([ADR-0103](adr/0103-reszletessegi-szintek-a-nagy-erdoben.md)):
    - a most látott régiókban aljnövényzet és foltokban fű nő, 5 kerti perccel az utolsó hangya után a vékony fátyol visszaül, és a fű eltűnik;
    - a 2 m-es erdő éle nem látszik, a fátylak egymásba mennek át;
    - a felületen mindenhol „erdő”, a régi kolóniák egyszeri hírt kapnak róla;
    - a séma nem változott.
- [x] **M7-02d Pásztázás és minitérkép** · `m7-02d-pan-minimap` ([ADR-0104](adr/0104-pasztazas-es-minimap.md))
  - A kamera egérhúzással, WASD-vel és nyilakkal csúszik az egész erdő fölött; áttekintő minitérkép a sarokban a felfedezett részekkel, a kolóniával és a csapatokkal, kattintásra odaugrik.
  - Kipróbálás: a minitérképen a távoli felderítőre kattintasz, és a kamera odaugrik; WASD-vel visszacsúszol a bolyhoz.
  - **Eredmény** ([ADR-0104](adr/0104-pasztazas-es-minimap.md)):
    - a kamera az egész 20 m-es erdő fölött mozog, egérrel, WASD-vel és a nyilakkal;
    - bal alul összecsukható minitérkép: felfedezett részek, bejárat, kint járó hangyák, élelem, rovarok, pók, osztagok, őrhelyek és a kamera helye; kattintásra a kamera odasiklik;
    - a séma nem változott; a nagy erdőben a talajra adott parancsok egy későbbi lépésre maradnak.
- [x] **M7-03a Nagy fák és aljzat** · `m7-03a-big-trees` ([ADR-0108](adr/0108-erdei-modellek.md))
  - Erdeifenyő, tölgy, bükk és nyír barázdált kéreggel, mohás gyökerekkel; a törzs kinyúlik a képből, a lomb mozgó árnyéka a talajon látszik.
  - Fajonkénti avar és tobozok, korhadó rönkök, tuskók, letört ágak. A helyek nem változnak.
  - Kipróbálás: nagyíts rá egy nagy fa tövére, aztán ki az egész erdőre.
- [x] **M7-03b Bokrok és kis fák** · `m7-03b-bushes` ([ADR-0109](adr/0109-bokrok-es-kis-fak.md))
  - Mind a kilenc faj saját, felismerhető modellt kap: málna, szeder, áfonya, mogyoró, kökény; fenyő-, tölgy-, vadalma- és vadkörtecsemete.
  - Kipróbálás: a fajok a kártyájuk nélkül is felismerhetők, és a mérés keretben marad.
  - **Eredmény** ([ADR-0109](adr/0109-bokrok-es-kis-fak.md)):
    - kilenc új modell; a 2 m-es erdőben a termés is látszik a növényen, de csak a saját évszakában;
    - a 20 m-es erdőben is mind a kilenc faj megjelenik (eddig csak négy), a helyek nem változtak;
    - a séma nem változott; a mérés a kereten belül maradt.
- **M7-03c Évszakok, szél és áttetszőség**: beleolvadt az MR-05-be ([REALISM.md](REALISM.md)); az alábbi követelményei ott érvényesek
  - Őszi színek és lombhullás, télen csupasz ágak, tavasszal új levél; a fenyő zöld marad. A szél az időjárás szerint mozgatja a lombot, a „Kevesebb mozgás” megállítja. Ami eltakarja a nézett helyet, áttetszővé válik.
  - Kipróbálás: a debug panelen végigléptetve az évszakokat változik az erdő.
- [x] **M7-04 Erdei modellek II és élet** · `m7-04-forest-life`
  - Virágok, gombák, páfrányok, moha; mozgó dísz-állatok (lepkék, katicák, csigák), fényfoltok és porszemek a napfényben. Finom területhatások: a járás sebessége, a talaj, az élelem és a rovarok fajtái erdőrészenként.
  - Kipróbálás: a páfrányos részen lassabban járnak a hangyák, és lepkék szállnak a virágok fölött.
- [x] **M7-05 Láthatóság a fűben és az avarban** · `m7-05-grass-visibility`
  - A fű közelről lapul, és széthajlik a hangyák körül, így a hangyák és az elemek a sűrű fűben és az avarban is látszanak.
  - Kipróbálás: ráközelítesz egy hangyára a sűrű fűben, és jól látod.
  - Kész: a nézett hely körül egy 48 cm-es, képkockánként újraírt mező (`PartingField`) mondja meg, hol lapul és hajlik szét a fű a hangyák, a rovarok és az élelem körül, a kamera felé eső sávban is; a kijelölt hangya körül tágabban. A rájuk boruló levelek pontonként áttetszővé válnak. 75 cm-nél távolabbról a fű a régi. Azóta a tulajdonos kérésére a fű nem mozdul a hangyák, a rovarok és az élelem körül: közelről az egész fű egyformán alacsonyabb, és csak a rájuk boruló levelek áttetszők.
- [x] **M7-06 Hálószövő pók** · `m7-06-web-spider` (korábban M7-03, MS-12)
  - Egy helyen ül, a hálója elzár egy útvonalat; kerülni kell (feromonút, „ezt kerüljétek”), vagy csapattal lebontani a hálót.
  - Kipróbálás: háló kerül a levéltetvekhez vezető útra, és másik utat rajzolsz.
  - Kész ([ADR-0130](adr/0130-haloszovo-pok.md)): törpepók ragadós hálója a tetvekhez vezető úton; kerülőjel, feromonút vagy legalább 8 hangyás osztag a válasz.
- [x] **M7-07 Erdőrészek I** · `m7-07-forest-areas` (korábban M7-04 Kertrészek I, MS-19)
  - Az első különleges erdőrész: a felderítők megtalálják az átjárót, utat kell odavezetni, és egy fejlesztési projekt nyitja meg. Saját talaj, élelem és veszély; a jellegét a lépés elején döntjük el.
  - Kipróbálás: megnyitod az első erdőrészt, és új fajta élelmet találsz.
  - Kész ([ADR-0131](adr/0131-kulonleges-erdoreszek.md)): a korhadó rönk, szúlárvákkal és százlábúval; átjáró, feromonút és egy fejlesztés nyitja.
- [x] **M7-08 Erdőrészek II** · `m7-08-forest-areas-2` (korábban M7-05, MS-20)
  - A második és a harmadik erdőrész, mindegyik más kockázattal és jutalommal.
  - Kipróbálás: választanod kell, melyik erdőrészt nyitod meg előbb.
  - Kész ([ADR-0131](adr/0131-kulonleges-erdoreszek.md)): napos lejtő (nektár, déli hőség) és mohás mélyedés (földigiliszta, esővíz); egyszerre csak egy átjárót lehet nyitni.

## M8 – Építkezés

A kolónia látványosan formálja a kertet, és erősebb dolgozókat nevel.

- [x] **M8-01a Petézés üteme** · `m8-01a-laying-pace` ([ADR-0110](adr/0110-katonak-es-petezesi-utem.md); az M7-03b után, az M7-03c előtt)
  - A királynő lapján három ütem: visszafogott, szokásos, bőséges. A bőségesnél több pete lesz, de több fehérje fogy; a hideg, az éhség és a zsúfoltság továbbra is fékezi. Új parancs, sémaemelés migrációval; a régi mentés a szokásos ütemmel folytatódik.
  - Kipróbálás: bőségesre állítod, és a lapon nő a napi peteszám meg a királynő fogyasztása.
  - **Eredmény** ([ADR-0110](adr/0110-katonak-es-petezesi-utem.md)):
    - három ütem a királynő lapján; 60 dolgozónál napi 4,8 / 8,0 / 11,3 pete;
    - egy nyári hétben egyik ütem sem okoz ínséget, a hatás főleg a fiókák számán látszik (petétől dolgozóig 2–3 valós nap);
    - 55-ös séma: a régi mentés a szokásos ütemmel, változatlan petézéssel folytatódik.
- [x] **M8-01b Katonák nevelése** · `m8-01b-soldiers` ([ADR-0110](adr/0110-katonak-es-petezesi-utem.md); az M8-01a után; korábban M8-01 Lárvaetetés és nagy dolgozók, MS-13)
  - Új „Katonanevelés” fejlesztés három szinttel, és nevelési irány a királynő lapján: csak dolgozók, néhány katona, sok katona. Hogy hány lesz, a fehérjétől és a dajkáktól függ; petétől kb. 3–3,5 valós nap.
  - A katona nagy dolgozó: két dolgozónak számít a harcban és az őrségben, többet eszik, elsőként megy osztagba és őrségbe, egyébként dolgozik, mint a többi. Látszik a modellen és a kártyáján.
  - Kipróbálás: elkészíted a fejlesztést, „sok katona” irányt adsz, gyorsítod az időt, és a kikelő katonák mennek elsőként az új osztagba.
  - **Eredmény** ([ADR-0110](adr/0110-katonak-es-petezesi-utem.md)):
    - a lárvák legfeljebb 20 / 35 / 50%-ából lehet katona a fejlesztés szintje szerint; a lap mutatja, hány nevelődik, mikor kel ki az első, és mi hiányzik;
    - a katona 25%-kal hosszabb, 30%-kal többet visz, harcban és őrségben kettőnek számít; az esélyek és az őrhelyek erőt számolnak;
    - egy nyári hét „sok katona” és bőséges petézés mellett sem okoz ínséget, de 16–24%-kal kevesebb hangyával zárul;
    - 56-os séma: a régi mentés katonák nélkül, változatlanul folytatódik.
- [x] **M8-02 Fedett út** · `m8-02-covered-trail` ([ADR-0146](adr/0146-fedett-ut-a-kupac-foldjebol.md); korábban MS-15)
  - Földből épített védett folyosó egy feromonút fölé: véd az esőtől és a póktól, nem mosódik el. Az anyag a kupackészlet; az építés a meglévő építkezési munkával (`BarnBuilding` mintájára) halad, távollétben is.
  - Kipróbálás: fedett utat kérsz a pitypanghoz, és a fejők esőben is járnak.
- [x] **M8-03 Védősánc és előretolt raktár** · `m8-03-rampart-depot` ([ADR-0147](adr/0147-vedosanc-es-eloretolt-raktar.md); korábban MS-16)
  - A sánc a bejárat körül magasított kráter eső és behatoló ellen; az előretolt raktár lerakóhely a kertben, ahonnan a falat később kerül a fészekbe (rövidebb forduló, de romolhat és el is rabolhatják).
  - Kipróbálás: raktárat teszel egy távoli almaszelet mellé, és gyorsabban fogy.
- [x] **M8-04 Második bejárat** · `m8-04-second-entrance` ([ADR-0148](adr/0148-masodik-bejarat.md); korábban MS-17)
  - A szeletből a felszínre ásott új kijárat a kert egy másik pontján; a navigáció és a kupac mindkettőt kezeli.
  - Kockázat: a szelet vékony (12 mm), ezért a bejárat csak a szelet vonalában lehet; ha ez túl szűk, a lépés elején újratervezzük.
  - Kipróbálás: második bejáratot jelölsz, és a hangyák a közelebbin járnak ki.
- [x] **M8-05 Ezer hangya** · `m8-05-bigger-colony` ([ADR-0149](adr/0149-ezer-hangya.md))
  - Legfeljebb 1000 hangya, négy új növekedési szint, több élelem a kijelölt területen; a pihenők a kamrákban állnak.
  - Kipróbálás: `/?debug&ants=700&nest=ready`, és a szeleten a kamrákban állnak a tétlenek.

### Gyenge gépek (M8-06 – M8-12)

- [x] **M8-06 Mért minőség és töltőképernyő** · `opt-01-weak-machines` ([ADR-0150](adr/0150-gyenge-gepek.md))
  - Az első indulás megméri a gépet, és ahhoz választ szintet; képpontkeret, gyorsabb egyszerűsödés, töltőképernyő, figyelmeztetés videokártya nélküli rajzolásra.
- [x] **M8-07 Olcsóbb alacsony szint** · `opt-02-cheaper-low-tier` ([ADR-0151](adr/0151-olcsobb-alacsony-szint.md))
  - Kevesebb munka képpontonként és háromszögenként: egyszerűbb anyagok, csempékre vágott talaj és aljnövényzet, ritkább lomb, a konzol mögötti rész kihagyása.
- [x] **M8-08 Gyorsabb indulás** · `opt-03-faster-start` ([ADR-0152](adr/0152-gyorsabb-indulas.md))
  - A talaj hálója negyedannyi idő alatt készül el, a rovarok modelljei korábban töltődnek.
- [x] **M8-09 Megtartott fájlok** · `opt-04-offline-cache` ([ADR-0153](adr/0153-megtartott-fajlok.md))
  - A következő indulás a lemezről tölt, és hálózat nélkül is megy; az új változat a következő indításkor látszik.
- [x] **M8-10 „Egyszerű” szint és kevesebb képkocka** · `opt-05-light-tier` ([ADR-0154](adr/0154-egyszeru-szint-es-kevesebb-kepkocka.md))
  - Új minőségi szint az alacsony és a közepes között, és egy kapcsoló kb. 30 kép/s-ra.
- [x] **M8-11 Kisebb modellfájlok** · `opt-06-smaller-files` ([ADR-0155](adr/0155-kisebb-modellfajlok.md))
  - A modellek letöltése 38%-kal kisebb, a képük nem változik.
- [x] **M8-12 Visszajelzés gomb és füstteszt videokártyás gépen** · `m8-12-feedback` ([ADR-0156](adr/0156-visszajelzes-es-fustteszt.md))
  - A hiba leírása a gép és a képkockák adataival a vágólapra másolható; a GitHub füsttesztje videokártyás gépen fut.

### Vadászat

- [x] **M8-13 Több rovar a fészek körül** · `m8-13-more-prey` ([ADR-0157](adr/0157-tobb-rovar-a-feszek-korul.md))
  - Időrésenként két további futóbogár, poloskalárva vagy hernyó jön a tisztásra; szinte mindig van mire vadászni.
- [x] **M8-14 A rovarok jelölése** · `m8-14-insect-marks` ([ADR-0158](adr/0158-rovarok-jelolese.md))
  - Az ismert rovarok fölött messziről is látható, kattintható tű; a farkaspóké piros háromszög.
- [x] **M8-15 Vadászok a kinti munkából** · `m8-15-hunters` ([ADR-0159](adr/0159-vadaszok-a-kinti-munkabol.md))
  - Kevés szabad hangyánál a kinti dolgozók legfeljebb fele átjön a vadászatra, utána visszamegy; a csúszka a jó esélyhez elég hangyánál áll.
- [x] **M8-16 Tablet** · `m8-16-tablet` ([ADR-0160](adr/0160-tablet.md))
  - A kolóniajáték iPaden és Androidon, fektetve: kétujjas kamera, ujjal nyomható konzol, súgó hosszú nyomásra, hang az első érintésre.
  - Kipróbálás: tableten megnyitod a játékot, közelítesz, osztagot küldesz, kamrát jelölsz.
- [x] **M8-16b Tele készletkamra, kamra a homokban** · `fix-stores-and-deep-chambers` ([ADR-0161](adr/0161-kamra-a-nedves-homokban.md))
  - A megtelt készletkamra tele látszik, külön cukor- és fehérjekupaccal; a homokrétegbe és alá is jelölhető kamra.
- [x] **M8-16c A penész oka a kamra kártyáján** · `mould-cause-on-card`
  - A penészes készletkamra kártyája megmondja, melyik kamra ázott be, vagy mennyi a hulladék, és mi segít.
- [x] **M8-18 A növényi élelem jelölése** · `m8-18-food-marks` ([ADR-0162](adr/0162-novenyi-elelem-jelolese.md))
  - A megtalált gyümölcs, makk, mogyoró és mag fölött messziről is látható, kattintható tű áll, mint a rovarok fölött.
  - Kipróbálás: nyáron vagy ősszel kizoomolsz, rákattintasz egy rózsaszín gyümölcsös tűre, és osztagot küldesz érte.
- [x] **M8-19 Evés közelről** · `m8-19-eating-up-close` ([ADR-0163](adr/0163-eves-kozelrol.md))
  - A hangyák a rajzolt falat, tócsa és levéltetű szélén állnak, körben és feléje fordulva; a szilárdat harapják és tépik, a folyadékot isszák.
  - Kipróbálás: eső után közelítesz egy tócsára, majd egy elejtett rovarra, amelyen dolgoznak.
- [x] **M8-20 Vadászok a távoli erdőben** · `m8-20-far-hunters`
  - A vadászok a távoli erdőben is a rovar oldalához lépnek, köré, és nem 5 mm-rel arrébb, egymásban harapnak.
  - Kipróbálás: egy messzi rovarra osztagot küldesz, és közelről nézed a harcot.
- [x] **M8-21 A királynő panelje** · `m8-21-queen-care` ([ADR-0165](adr/0165-a-kiralyno-panelje.md))
  - A királynő kamráról kamrára jár, és elkerüli az elázottat. Saját panelje van: mi gyengíti, mi fogja vissza a petézést, ütem, katonák, etetési elsőbbség, kíséret.
  - Kipróbálás: a lenti sávban megnyitod a „Királynő” lapot, növeled a kíséretet, majd a fészekben a királynőre kattintasz.
- [x] **M8-22 A fészek áttekintője** · `m8-22-nest-overview` ([ADR-0168](adr/0168-a-feszek-attekintoje.md))
  - „Fészek” lap térképpel, mérőkkel és a kamrák listájával; felirat minden kamra fölött; a királynő lapja a valódi foglaltságot írja.
  - Kipróbálás: a lenti sávban megnyitod a „Fészek” lapot, rákattintasz egy kamrára, majd a fészekben egy kamra feliratára.
- [x] **M8-22c Csendesebb feliratok** · `m8-22c-quiet-signs`
  - Felirat csak a kiválasztott kamra fölött van; a „Fészek” lap kapcsolója mindet megmutatja.
  - Kipróbálás: a fészekben rákattintasz egy kamrára, majd a „Fészek” lapon bekapcsolod a feliratokat.
- [x] **M8-25 Cukorbőség** · `m8-25-sugar-plenty` ([ADR-0172](adr/0172-cukorboseg.md))
  - A fölös cukor hasznot hajt: több pete, gyorsabb fejlesztés. A tele cukorkamra zöld, és csak valódi helyhiánynál jön új kamra javaslata.
  - Kipróbálás: `/?debug&nest=ready&ants=150`, majd a „Fészek” lap és a készletkamra kártyája.
- [x] **M8-26 Vergődő zsákmány, rángatott falat** · `m8-26-struggle` ([ADR-0178](adr/0178-vergodo-zsakmany.md))
  - A harcoló hangyák cibálják, harapják és savval fecskendezik a rovart, az pedig rohamokban vergődik, kifulladva egyre ritkábban; elejtve még rángatózik egy kicsit.
  - A könnyű falat megmozdul, ahogy a hangyák tépik. A tetem úgy marad fekve, ahogy a rovar állt.
  - Kipróbálás: `/?debug&nest=ready&ants=120`, hívj egy hernyót a debug-panelen, küldj rá 12 hangyát, és nézd közelről.
- [x] **M8-27 Egyértelmű panelek** · `m8-27-clear-panels` ([ADR-0179](adr/0179-egyertelmu-panelek.md))
  - Az ételnek egy százaléka van, a fészekben mg áll; csak a valóban elkezdhető fejlesztés „Elkezdhető”; az őrhely is számít a két csoportos küldetésbe; a farkaspók körül piros gyűrű van.
  - Kipróbálás: két őrhelyet jelölsz, és nézed a küldetést; megnyitod a „Fejlesztések” oldalt, majd a jobb felső „Bezárás” gombbal kilépsz.
- [x] **M8-28 Felderítés az egész erdőben** · `m8-28-far-scouting` ([ADR-0180](adr/0180-felderites-az-egesz-erdoben.md))
  - Osztag, őrhely és „Gyűjtsetek itt” a sötét, távoli részre is küldhető, és amerre a hangyák járnak, az kiderül. A bejárt területen megmarad a fű és az aljnövényzet, a fátyol halványabb; a zászlók messziről is látszanak.
  - Kipróbálás: kizoomolsz, az „Új osztag” gombbal a sötét részre kattintasz, és nézed, ahogy az osztag útja kivilágosodik.
- [x] **M8-25b Kamránként cukor vagy fehérje** · `m8-25b-store-contents` ([ADR-0181](adr/0181-a-kamrak-beallitasa.md))
  - A készletkamra kártyáján beállítható: vegyes, csak cukor vagy csak fehérje; egyféléből kétszer annyi fér bele. Ami nem odavaló, azt átviszik a többi kamrába. Mentési séma: 81.
  - Kipróbálás: két készletkamra közül az egyiket fehérjére állítod, és nézed, mi kerül bele.
- [x] **M8-23 Pihenőkamra és átalakítás** · `m8-23-rest-chamber` ([ADR-0182](adr/0182-pihenokamra-es-atalakitas.md))
  - Új kamratípus, amely sokkal több hangyának ad helyet; egy meglévő kamra új célt kaphat, a tartalmát előbb kihordják. A kezdőfészek cél nélküli üregei is kaphatnak célt. Mentési séma: 82.
  - Kipróbálás: egy üres fiókakamrát pihenőkamrává alakítasz, és nézed, ahogy nő a hangyák helye.
- [x] **M8-24 Királynőkamra és hulladékkamra** · `m8-24-queen-and-waste-chambers` ([ADR-0183](adr/0183-kiralynokamra-es-hulladekkamra.md))
  - A királynőnek saját kamra jelölhető, a hulladékkamra pedig valódi, kiásott üreg lesz.
  - Kipróbálás: kijelölsz egy királynőkamrát és egy hulladékkamrát, és nézed, ahogy a kolónia használni kezdi őket.
- **M8-17 Hangya-mód tableten:** elvetve, a tulajdonos döntése (2027-01-01). A hangya-mód asztali gépen marad ([ADR-0160](adr/0160-tablet.md)).

## MV – Eleven erdő

Legyen mit nézni és mitől tartani: állandó mozgás, nagy állatok és új veszélyek, még a nászrepülés előtt ([ADR-0167](adr/0167-eleven-erdo.md)). Minden lépésre érvényes: ami a kolóniára hat, a modellben él, távolléti párral; ami csak látvány, a nézetben. A fajokat és a számokat a lépés elején forrásból ellenőrizzük. A régi mentések hangya elvesztése nélkül töltődnek be. A tulajdonos kérésére legfeljebb hat lépés: ha valamelyik túl nagy, a tartalma lesz kevesebb, nem a lépések száma több.

- [x] **MV-01 Kismadár I: a jelenet** · `mv-01-bird`
  - Vörösbegy méretű madár: árnyéka átsuhan, leszáll, ugrál, forgatja a fejét, csipeget, tollászkodik, elrepül. A fű és az avar megmozdul alatta. Hangja van, és a kép szélén kattintható jel mutatja, merre van. Modell, csontváz és mozgás kódból ([ADR-0170](adr/0170-kismadar-a-tisztason.md)); a rajzolási idő mérése.
  - Kipróbálás: a debug panelen madarat hívsz, a jelre kattintasz, és közelről nézed, ahogy csipeget.
  - Kész: a látogatás seedelt, mentés nélkül; mérve egy rajzolás alacsony és közepes szinten nem lassult mérhetően, magas szinten kb. 1,6 ms-mal hosszabb.
- [x] **MV-02 Kismadár II: zsákmány és veszély** · `mv-02-bird-danger` ([ADR-0171](adr/0171-az-ehes-madar.md), 77-es séma)
  - Magot és rovart eszik, néha hangyát. A látogatás többnyire ártalmatlan; a veszélyes ritka, előjellel, normál módban legfeljebb 5–10 hangyával. Riadó, fedett út és őrség segít. A pók elbújik előle. Elejtett falatot és tollat hagy maga után. Gyerekmódban csak magot eszik.
  - Kipróbálás: veszélyes madarat hívsz, riadót fújsz, és utána a hangyák hazahordják, amit elejtett.
- [x] **MV-03 Apró élet és mozgó környezet** · `mv-03-small-life` ([ADR-0174](adr/0174-apro-elet-az-erdoben.md))
  - Repülők: poszméh és méh a virágokon, szitakötő a tócsánál, szúnyograj naplementében, szentjánosbogár nyári éjjel, több lepke.
  - Talajlakók: földigiliszta eső után, ászkák és ezerlábú a korhadt fánál, ugróvillások az avarban, elugró szöcske; kitérnek a hangyák és a kattintás elől.
  - Környezet: egyenként lehulló levél és makk, a virágokról lecseppenő víz, ringó pókfonál, bolyhos magok a szélben, felhőárnyék; az évszakhoz és az időjáráshoz igazodva.
  - Kipróbálás: végignézel egy nyári napot gyorsítva, majd eső után gilisztát keresel.
- [x] **MV-04 Hangyaleső és katica** · `mv-04-antlion-ladybird` ([ADR-0175](adr/0175-hangyaleso-es-katica.md), 78-as séma)
  - Hangyaleső: homoktölcsérek a száraz, laza talajban. A belecsúszó hangyát homokkal dobálja; van, aki kimászik. A tölcsér a térképre kerül, ha látták; elkerülő jelöléssel vagy úttal megkerülhető, eső után újra kell építenie.
  - Kifejlett katica repül a levéltetvekre, és fogyasztja őket; az őrök és az osztagok elkergetik (a Lasius niger valóban elriasztja, Bucher és mtsai., 2026), riadtan felrepül.
  - Kipróbálás: átvezetsz egy utat a tölcsér mellett, és katicát hívsz egy őrzött meg egy őrizetlen telepre.
- [x] **MV-05 Nagy állatok** · `mv-05-big-animals` ([ADR-0176](adr/0176-nagy-allatok.md), 79-es séma)
  - Veszélyesek: nyirkos estén a varangy ül mozdulatlanul, majd kicsapja a nyelvét; napos délelőtt a gyík sütkérezik egy kövön, és villámgyorsan lecsap. Legyőzni nem lehet őket, csak kivárni, elkerülni vagy hazahívni a hangyákat. Nagyon ritkák, legfeljebb 5–10 hangya normál módban.
  - Ártalmatlanok: éjjel sün csörtet át, ősszel mókus ás el egy makkot; reng a fű, hullik az avar, a hangyák szétszaladnak. A mókus makkot, a sün felfordított avart és rovarokat hagy hátra.
  - Kipróbálás: varangy ül az útra, és máshová küldöd a gyűjtőket; majd mókust hívsz, és a hangyák rátalálnak az elejtett makkra.
- [x] **MV-06 Tápláléklánc, meglesett jelenetek, mérés** · `mv-06-food-web` ([ADR-0177](adr/0177-taplaleklanc-es-meglesett-jelenetek.md), 80-as séma)
  - Az állatok egymásra hatnak: a madár hernyót visz el, a szöcske elugrik a béka elől, a pók hálójába lepke akad, a sün gilisztát eszik.
  - Új lap a terepnaplóban: minden meglesett állat és jelenet képet és rövid, forrásolt érdekességet kap; az üres helyek sejtetik, mi van még.
  - A jelenetek gyakoriságának hangolása (pár percenként egy), `pnpm balance`, `pnpm test:perf`, teljes tesztkör.
  - Kipróbálás: tíz percig nézed az erdőt, legalább három jelenetet látsz, és a lapjuk megjelenik a naplóban.

## M9 – Hangya-mód

Egy hangyát magad irányítasz a szeméből, az erdőben és a fészekben. Az M5-03 előtt készül ([ADR-0124](adr/0124-hangya-mod-elorehozva.md)).

- [x] **M9-01 Mérés: hangyaszem** · `m9-01-ant-eye-spike`
  - Debug kamera a valódi játékban, hangyamagasságban, WASD-vel, modellváltozás nélkül. Képek a tisztáson, a fűben, egy szár tövében és a járatban, nappal, éjjel és esőben; képkockaidő a három minőségi szinten.
  - Eldől: látószög, szemmagasság, a közeli talaj és fű élessége, mélységélesség, mi kell még a látványhoz. Ha nem elég jó, itt állunk meg vagy itt bővítjük a tervet.
  - Kipróbálás: végigsétálsz a kamerával a tisztáson, és a képek alapján döntesz.
  - **Eredmény** ([ADR-0124](adr/0124-hangya-mod-elorehozva.md)):
    - a fészek és a tisztás már most jól mutat, a hangyák közelről is részletesek;
    - a legdrágább kép 1,6 / 3,8 / 7,1 ms (alacsony / közepes / magas szint, 95. percentilis), tehát bőven belefér;
    - a sűrű fű nem elég jó: sötét, lapos, egyenesre vágott tövű szálak. Emiatt új lépések kellenek, az M9-01b – M9-01e.
- [x] **M9-01b Csomós fű, talaj, háttér** · `m9-01b-meadow-look`
  - Az élethűbb pálya négy lépése közül az első ([ADR-0125](adr/0125-elethubb-palya.md)). Ugyanannyi fű, de csomókba rendezve, köztük összefüggő talajsávokkal; hajlottabb, erezett, a talajba növő szálak világosabb tővel.
  - Meleg barna talaj, közelről is éles szemcsével; finomabb levélárnyék; hangyaszemből lombos erdő a háttérben, és a felderítetlen részek fátyla nem fakítja a közeli képet. Modellváltozás nincs.
  - Kipróbálás: a debug panel „Tisztás”, „Fű” és „Szár” helyszínén, és felülnézetből is látod a hangyákat a csomók között.
- [x] **M9-01c Valódi domborzat** · `m9-01c-relief`
  - 1–3 cm-es dombok, mélyedés és vízmosás földfallal a tisztáson; a hangyák rajta járnak. A bejárat, a kupac és a fészekszelet sávja nem mozdul. Régi mentéses teszt, `pnpm calibrate`.
  - Kipróbálás: betöltöd a mostani kolóniádat, és a hangyák átkelnek a vízmosáson.
- [x] **M9-01d Növények, gyökerek, kövek** · `m9-01d-ground-things`
  - A növényzet közös hálójába rajzolva, saját Blender-modell nélkül: útifű, lóhere és fiatal hajtások, kiálló gyökerek, gallyak, kéregdarabok, kékesszürke kőcsoportok és kavicsmezők. A nagy kövek akadályok, az apró dolgok csak látványelemek.
  - Kipróbálás: a fészektől az erdőig sétálva végig van mihez igazodni.
- [x] **M9-01e Kis vizek** · `m9-01e-pools`
  - Sekély állandó víz a mélyedésben, iszapos, mohás parttal; a hangyák, az élelem és a rovarok kikerülik. Régi mentéses teszt, `pnpm calibrate`, `pnpm test:perf`.
  - Kipróbálás: a víz túloldalára küldött osztag megkerüli a vizet.
- [x] **M9-02 Séta a felszínen** · `m9-02-ant-walk`
  - „Irányítom” gomb és billentyű a hangya kártyáján, berepülő kamera; WASD, egér, Shift futás, görgővel hátsó nézet, Esc kilépés. 20 ms-os `PlayerMotion`, `PlayerBrain`, a talajon és a növényszárakon.
  - Minimális felület, 1× idő, riadójelzés, halál és gyerekmódos sérülés. Egyelőre a középső 2 × 2 m-en, a fészekbe még nem mehet be.
  - Kipróbálás: átveszel egy gyűjtőt, felmászol a pitypangra, majd kilépsz, és a hangya folytatja a munkáját.
- [x] **M9-03 A fészek belülről** · `m9-03-ant-nest`
  - Átjárás a bejáraton; járatok padlón, falon és mennyezeten, folytonos felületkövetéssel; földfal a szelet elején, lágy fény a hangya körül. A hátsó kamera nem megy a falba.
  - Kipróbálás: besétálsz a bejáraton, és a mennyezeten eljutsz a királynőig.
- [x] **M9-04 Élelem és szaglás** · `m9-04-ant-forage`
  - E: falat felvétele és lerakása a raktárban, levéltetű fejése; ugyanannyit hoz, mint a többi hangya. Q: szaglás. Átjárás a középső 2 m-ről a nagy erdőbe.
  - Kipróbálás: szaglással élelmet találsz, és hazaviszed a raktárba.
- [x] **M9-05 Szagnyom** · `m9-05-ant-trail`
  - Teherrel hazafelé nyomot húzhatsz; az utad a kolónia feromonútja lesz (MS-06), és a társaid követik. Ha mindhárom út foglalt, a játék ezt jelzi, meglévőt nem ír felül.
  - Kipróbálás: nyomot húzol egy távoli élelemtől, és nemsokára egy sor hangya jár rajta.
- [x] **M9-06 Harc és vadászat** · `m9-06-ant-fight`
  - E: harapás és kapaszkodás a zsákmányon vagy a pókon; a közeli osztagod veled támad, az esélyek a meglévő harcszabályokból jönnek.
  - A mérföldkő végén teljes tesztkör: `pnpm check`, e2e, `pnpm calibrate`, `pnpm test:perf`.
  - Kipróbálás: egy osztaggal együtt elejtesz egy bogarat, hangyaként.
- [x] **M9-07 Szilárd tárgyak és tájékozódás** · `m9-07-ant-solid-things`
  - A kövekre, gallyakra, gyökerekre, kéregre és levelekre felmászol; a szárakat, törzseket, bokrokat és a vizet megkerülöd. Rendes iránynyíl a célhoz; bal alul kis térkép (kint a környék, a fészekben a járatok) és a billentyűk, végig.
  - Kipróbálás: átmászol egy kövön, és a térkép alapján hazatalálsz.

- [x] **M9-08 Tapogatás és harapás** · `m9-08-ant-touch-bite`
  - Bal gomb (vagy szóköz) harap, jobb gomb (vagy F) tapogat, járás közben is. A laza tárgyakat felveszed és arrébb viszed, a többiből darabot tépsz; ugróvilla, gömbászka, bársonyatka, katica, csiga és lepke reagál rád.
  - Kipróbálás: menet közben harapj egy levélbe, és lökd meg az összegömbölyödött ászkát.

## M10 – Mélység

Az apró rendszerek és finomítások: a tél részletei, csapatvezetők, tetűfarmok, küldetések, a királynő elvesztése, a dátumfüggő kezdés, a Hangyaév, a kolóniaszabályok és a látható okok. Minden lépés elején rögzítjük, mi történik télen.

- [x] **M10-01 Tetűtojások a fészekben** · `m10-01-aphid-eggs` (korábban M4-02c; [ADR-0132](adr/0132-tetutojasok-a-feszekben.md))
  - Ősszel a fejők behordják a levéltetvek tojásait a fészekbe, egy kamrába (valósághű viselkedés a *Lasius niger*-nél), télen ott gondozzák őket, tavasszal kihordják, és a növényre teszik a kikelő tetveket.
  - Elfogadás: élőben és távollétben ugyanannyi tojás jut be és ki; a behordott tojásból több tetű kel, mint a kint telelőből.
  - Kipróbálás: ősszel a fejők apró tojásokat cipelnek a bejárat felé, tavasszal vissza a pitypangra.
- [x] **M10-02 Téli tennivalók** · `m10-02-winter-directives` (korábban M4-03; [ADR-0133](adr/0133-teli-tennivalok.md))
  - Telelőkamra-jelölés, a királynő és a fiókák átköltöztetése; a bejárat lezárása télre (az MS-07 `SealEntrance` parancsával); `Rationing` és `SetRation`; a tartalék ősszel a teleléshez szükséges részt zárolja.
  - Kipróbálás: ősszel kijelölöd a telelőkamrát, lezáratod a bejáratot, és beállítod az adagolást.
- [x] **M10-03 Téli események és penész** · `m10-03-winter-events` (korábban M4-04; [ADR-0134](adr/0134-teli-esemenyek-penesz-karanten.md))
  - Olvadásos nap, fagyhullám, beszivárgó olvadékvíz; `Mold` szabály (túl nedves talaj, romló készlet), foltok és terjedés, a fertőzött anyag kihordása; penészfolt-asset.
  - Karantén [ADR-0074](adr/0074-hangyaev-evszakok-elore-es-az-elemzes-iranyai.md): kapcsoló, amellyel a fertőzött anyagot hordók és a penészes kamra mellett dolgozók a fészek peremén maradnak; kevesebb a terjedés, de lassabb a munka (a társas immunitás egyszerűsítése, Stroeymeyt és mtsai., 2018).
  - Kipróbálás: télen olvadékvíz szivárog a fészekbe, penész nő, a kolónia kihordja.
- [x] **M10-04 Csapatvezetők** · `m10-04-leaders` (korábban MS-14; [ADR-0135](adr/0135-csapatvezetok.md))
  - Egy kedvenc hangya egy osztag élére állítható; tapasztalatot gyűjt (mentve), a csapata jobban teljesít; elveszhet, és a krónika megemlékezik róla.
  - Kipróbálás: a kedvenced vezet egy vadászatot, és a kártyáján nő a tapasztalata.
- [x] **M10-05 Tetűfarmok** · `m10-05-aphid-farms` (korábban MS-18; [ADR-0136](adr/0136-levelteto-telepek.md))
  - Több növény, több telep (az M2-08b áthordásával), mindegyik saját istállóval és őrhellyel; a telepek adatlapja és hozama.
  - Tetűfajok és „fejés vagy evés” ([ADR-0074](adr/0074-hangyaev-evszakok-elore-es-az-elemzes-iranyai.md)): telepenként más tetűfaj, más mézharmat-hozammal (a Lasius niger a melezitózban gazdagot kedveli, Fischer és mtsai., 2001); telepenként kapcsoló dönti el, hogy fejik, vagy fehérjéért megeszik a tetveket (bő cukor mellett többet esznek belőlük, Offenberg, 2001). A forrásokat és a számokat a lépés elején rögzítjük.
  - Kipróbálás: három telepet tartasz fenn, és a cukor már nem szűk.
- Az M10-06 Fejlesztési ágak az M5-04 és az M5-05 lett ([ADR-0090](adr/0090-harmat-fejlesztesi-fa-es-20-meteres-erdo.md)).
- [x] **M10-07 Küldetések** · `m10-07-missions` (korábban MS-22; [ADR-0137](adr/0137-nagy-kuldetesek.md))
  - Egyszerre 2–3 nyitott cél a terepnaplóban, Többlettel vagy megnyíló fejlesztéssel jutalmazva; a sor az alapítástól a nászrepülésig vezet; az utolsó, a nászrepüléshez vezető célja az M6-ban készül el ([ADR-0126](adr/0126-naszrepules-a-vegen.md)). A megfigyelések megmaradnak mellette.
  - Kipróbálás: teljesítesz egy küldetést, és megnyílik egy fejlesztés.
- [x] **M10-08 A királynő elvesztése** · `m10-08-queen-loss` (korábban MS-26) ([ADR-0138](adr/0138-a-kiralyno-elvesztese.md))
  - A királynő ragadozótól, beázástól vagy ínségtől is elveszhet. Normál módban a kolónia új királynőt nevelhet, ha van elég fiókája és készlete („egyszerűsítés” jelöléssel és a valós tényállással); valósághű módban a lezáró oldal jön; gyerekmódban a királynő nem veszhet el.
  - Ha a kolónia már repült, a valósághű lezáró oldal az M15 utódlásától kezdve felkínálja, hogy egy leánykirálynővel új kolónia induljon ([ADR-0074](adr/0074-hangyaev-evszakok-elore-es-az-elemzes-iranyai.md)).
  - Kipróbálás: a debug panelen elveszted a királynőt, és a kolónia utódot nevel.
- [x] **M10-09 Kezdés a dátum szerint** · `m10-09-start` (korábban M4-05; [ADR-0139](adr/0139-kezdes-a-datum-szerint.md); a `dealate` animáció hátravan)
  - `landing` fázis (a szárnyas királynő leszáll, lehullatja a szárnyait, beássa magát; `dealate` klip), `founding` fázis kb. ×200 `bioScale`-lel és befagyasztott távolléttel, „gyorsítva” jelölés; ősszel és télen telelő kis kolónia (királynő, 5–8 dolgozó, néhány lárva), tavasszal ugyanez ébredéskor.
  - Elfogadás: a nyár végi alapítás 15–20 perc alatt eljut az első dolgozókig (forgatókönyvteszt); mindhárom kezdés érvényes, mentett állapotot ad.
  - Kerti évben a játék nyáron indul; hogy az alapítással a nyár végén vagy egy kis kolóniával a nyár elején, azt ez a lépés dönti el.
  - Kipróbálás: a dátumot átállítva háromféle új játékot indítasz, és egy kerti éveset is.
- [x] **M10-10 Hangyaév** · `m10-10-ant-year` [ADR-0074](adr/0074-hangyaev-evszakok-elore-es-az-elemzes-iranyai.md), [ADR-0140](adr/0140-a-hangyaev.md) (korábban M4-07)
  - Évszakonként 1–2 évszakcél a küldetések mellett (pl. „300 dolgozó nyárra”, „töltsd fel a telelő készletet”), módonként hangolva. Az évszak végén zárókártya a krónika fontos soraiból.
  - Télen év-album: az év krónikája, grafikonjai, bélyegei és (az M6-02 után) a nászrepülés csillagai, évről évre gyűlve. Mellette „tavaszi terv”: kamrajelölés és a tavasszal induló fejlesztések előkészítése.
  - Ha az évben nem volt nászrepülés, „nehéz év” csillag nélkül; az album így is elkészül, büntetés nincs. Az M6 elkészültéig a „nehéz év” felirat nem jelenik meg ([ADR-0126](adr/0126-naszrepules-a-vegen.md)).
  - Távolléti pár: az évszakcélok a távolléti állapotból is teljesülhetnek; az évszakváltás és az album a fali időből számolódik.
  - Kipróbálás: egy kerti éves játékban gyorsítva teljesítesz egy tavaszi célt, és télen lapozod az év-albumot.
- [x] **M10-11 Kolóniaszabályok** · `m10-11-colony-rules` ([ADR-0121](adr/0121-kolonia-szabalyok-okok-nyomok-es-orokolt-jelleg.md), [ADR-0141](adr/0141-a-koloniaszabalyok.md))
  - „Ha ez történik, akkor…” szabályok kész feltételekből és tettekből. Feltétel például: ennyi napnál kevesebbre elég a cukor vagy a fehérje, sok a lárva, sok a hulladék, eső közeleg, a pók a kertben jár. Tett például: ennyi hangyával több egy munkára, mindenki haza, a bejárat lezárása.
  - Legfeljebb néhány szabály, mondatként olvasható, ki- és bekapcsolható. A szabály ideiglenes: a kézi munkamegosztás megmarad, és a feltétel elmúltával visszaáll. Ütközéskor a lista sorrendje dönt; türelmi idő véd a kapkodástól.
  - Elfogadás: élőben és távollétben ugyanakkor lép életbe; szabály nélkül a kolónia pontosan úgy viselkedik, mint eddig; a távolléti összefoglaló megmondja, melyik szabály lépett életbe.
  - Kipróbálás: beállítod, hogy kevés fehérjénél 5 hangyával több gyűjtsön, a debug panelen kiüríted a készletet, és átállnak.
  - Kevés szabályhely ([ADR-0123](adr/0123-jatekosabb-kolonia.md)): induláskor egy, fejlesztéssel legfeljebb négy. A tartalék mostani automatikus segítsége is ilyen szabály lesz (javaslat, a lépés elején dől el).
- [x] **M10-12 Látható okok** · `m10-12-reasons` ([ADR-0121](adr/0121-kolonia-szabalyok-okok-nyomok-es-orokolt-jelleg.md), [ADR-0142](adr/0142-lathato-okok.md); az M10-11 után)
  - A hangyakártyán és a munkamegosztásnál egy mondat az okról: „Gyűjt, mert kevés a fehérje”, „Hazajött, mert esik”, „A te szabályod miatt dajkál”. A modell okkódot és számokat ad, a szöveg az `i18n`-ben van.
  - Elfogadás: az ok a tényleges döntésből jön, nem utólagos becslés; a képkocka és a tick útján nincs új allokáció.
  - Kipróbálás: rákattintasz három különböző munkán lévő hangyára, és érted, miért azt csinálják.

## MJ – Játékosabb kolónia

Hogy a kolónia ne magától menjen: legyen szűkösség, tét és döntés minden belépéskor ([ADR-0123](adr/0123-jatekosabb-kolonia.md)). A számok kiinduló javaslatok; minden lépés elején, méréssel véglegesítjük őket. A gyerekmód békés marad, minden szabálynak távolléti párja van, és a régi mentések hangya elvesztése nélkül töltődnek be.

- [x] **MJ-01 Szűkösség és tét** · `mj-01-scarcity` ([ADR-0143](adr/0143-szukosseg-es-tet.md))
  - Kimerülő területek: ahol sokat gyűjtöttek, ott pár napig kevesebb élelem terem. A térképen látszik, melyik terület gazdag és melyik kimerült; a játékos jelöli ki a következőt.
  - A munkaerő szorít: aki gyűjt, az nem ás és nem őriz.
  - Magára hagyva a kolónia normál módban 2–3 valós napig tartja magát, utána fogy; egy távollét alatt legfeljebb a dolgozók hatoda vész el, nagyjából az 5. napra. A távolléti plafon (72 óra) ehhez igazodik.
  - Elfogadás: normál módban, játékos nélkül a kolónia nem jut 60 hangya fölé; napi negyedóra játékkal kb. 4–6 hét alatt érhető el a 300; a hatodos határ teszttel őrzött; a `pnpm balance` határai újrahangolva (a valósághű mód 37-es seedje 2026-12-23-án 69 hangyával a 75-ös alsó határ alatt volt).
  - Kipróbálás: egy kimerült terület helyett másikat jelölsz ki, és a hangyák oda járnak.
- [x] **MJ-02 Növekedési szintek** · `mj-02-growth-levels` ([ADR-0144](adr/0144-novekedesi-szintek.md))
  - 40, 80, 150 és 220 hangyánál új igény jelenik meg (pl. fiókakamra, hulladékkamra és őrség, második gyűjtőterület). A továbblépéshez ezt meg kell oldani, és fejlesztési pont is kell; addig a királynő keveset petézik.
  - Régi, nagy kolóniánál minden hangya marad, a hiányzó szintek csak a petézést fogják vissza (teszt régi mentéssel).
  - Kipróbálás: elérsz egy küszöböt, megoldod az igényt, és a kolónia újra nő.
- [x] **MJ-03 Döntések belépéskor** · `mj-03-return-decisions` ([ADR-0145](adr/0145-dontesek-belepeskor.md))
  - Távollét után 2–3 valódi helyzet vár (elfogyott a közeli élelem, betelt a kamra, pókot láttak az úton). Mindegyikre több válasz van, mindegyiknek ára van; a helyzet a kolónia tényleges állapotából jön.
  - Elfogadás: belépéskor általában legalább egy mérő vagy helyzet figyelmet kér.
  - Kipróbálás: a debug panelen egy napot ugrasz, és döntesz a felkínált helyzetekről.

## M11 – Lezárás → MVP

A bevezető a kész rendszereket mutatja be, ezért a végén készül; utána a telepíthetőség, a csiszolás, a teljesítménykapu, a kiegyensúlyozás és az átvétel.

- [x] **M11-01 Vezetett bevezető** · `m11-01-tutorial` (korábban M4-06, [ADR-0184](adr/0184-vezetett-bevezeto.md))
  - Naplójegyzetek lépésenként, a kezdő évszakhoz igazítva (nyáron az alapítás, télen a téli tennivalók, tavasszal az ébredés), két szövegszinten.
  - Kipróbálás: egy új játékban a bevezető végigvezet.
  - **Eredmény:** öt kezdéshez (nyár, alapítás, ősz, tél, tavasz) 9–14 jegyzet bal felül, a küldetések helyén; a kért gomb világít, a jegyzet észreveszi, ha megtörtént; a Beállításokból újraindítható.
- [x] **M11-02 PWA** · `m11-02-pwa` (korábban M5-02, [ADR-0185](adr/0185-telepites-es-frissites.md))
  - Manifest, ikonok, frissítési értesítés (az offline gyorsítótár az M8-09-ben elkészült); a mentésformátum verziója és az alkalmazásverzió összehangolása.
  - Kipróbálás: telepíted Chrome-ból, és hálózat nélkül is elindul.
  - **Eredmény:** telepítés a Beállításokból, saját ikonnal; a nyitva hagyott játék szól az új változatról, és a mentéssel megy tovább; a `version.json` a build és a mentésséma számát is közli.
- [x] **M11-03 Felület-csiszolás** · `m11-03-ui-polish` (korábban M5-03, [ADR-0186](adr/0186-olvashatosag-es-akadalymentesseg.md))
  - Végleges naplóstílus, ikonkészlet, ékezetes betűtípus (te hagyod jóvá), billentyűzetes kezelés, egyszerű és részletes szövegszint.
  - Akadálymentesség [ADR-0074](adr/0074-hangyaev-evszakok-elore-es-az-elemzes-iranyai.md), elfogadási feltételként: a feromonutak és az osztagok mintázattal is különböznek, nem csak színnel; mozgáscsökkentés (a részecskék és az utóeffektek kikapcsolhatók); állítható szövegméret; a fontos hangoknak vizuális párjuk van.
  - Kipróbálás: végigkattintod az összes képernyőt.
  - **Eredmény:** az osztagok csíkszámmal, a kerülendő hely szaggatott peremmel is felismerhető; három betűméret, két szövegszint, felirat a hangokhoz, billentyűk a lapokhoz; a halvány betűk sötétebbek. A betűtípus (Alegreya) a te jóváhagyásodra vár.
- [x] **M11-04 Teljesítménykapu** · `m11-04-perf-gate` (korábban M5-04, [ADR-0187](adr/0187-teljesitmenykapu.md))
  - A fokozatok véglegesítése (a `PerfGovernor` az MR-07-ben elkészült) (fűsűrűség, árnyék, felbontás); mérés valódi gyenge gépen; Safari- és Firefox-füstteszt.
  - Elfogadás: 60 fps közepes fokozaton 300 hangyával a gyenge gépen, vagy a mért számok alapján módosított fokozatok.
  - Kipróbálás: a gyenge gépen megnyitod a játékot helyi hálózaton, és visszajelzed a kijelző számait.
  - **Eredmény:** a fokozatok maradnak; négyszer lassabb processzorral is minden fokozat 60 kép/s fölött van; a játék Firefoxban és Safari motorjában hibátlanul fut. **Nyitva:** a valódi gyenge gép mérése, az M11-06 átvételével.
- [x] **M11-05 Kiegyensúlyozás III** · `m11-05-balance` (korábban MS-28, [ADR-0189](adr/0189-kiegyensulyozas-egy-teljes-jatek.md))
  - Egy teljes játék az alapítástól a nászrepülésig, módonként, gyorsítva (`pnpm balance` kibővítve): mennyi aktív játék a győzelem, hol unalmas, hol igazságtalan.
  - Kipróbálás: végigjátszol egy kolóniát a nászrepülésig.
  - **Eredmény:** gyerekmódban az első nyáron, normál módban a második nyáron (41–52. nap, 10–13 óra játék) jön a nászrepülés; realisztikus módban háromból egy kertben. A megfogyatkozott kolónia megtartja a beosztását.
- [x] **M11-06 MVP-átvétel** · `m11-06-mvp` (korábban M5-05)
  - A gyenge gépes mérés (az M11-04-ből maradt).
  - Kiegyensúlyozás II (a tél is), gyorsított végigjátszás módonként egy teljes évre, ismert hibák listája, `v0.1.0` címke.
  - Kipróbálás: az elejétől végigjátszod.
  - **Eredmény:** 0.1.0-s verzió, [ismert hibák](KNOWN_ISSUES.md), végigjátszás legalább egy teljes évig mindhárom módban, a teljes tesztkör. **Nyitva, a tulajdonosnál:** a végigjátszás, a gyenge gép mérése, és a beolvasztás után a `v0.1.0` címke.

## MF – Egy kolónia több eszközön

Kezdőképernyő, profil és belépés, hogy ugyanaz a kolónia több eszközön is folytatható legyen ([ADR-0166](adr/0166-kezdokepernyo-es-profil.md), [ADR-0169](adr/0169-belepes-es-felhomentes.md)). Aki nem lép be, annál a mentés ugyanúgy csak a saját böngészőjében él.

- [x] **MF-02a Kezdőképernyő és profil** · `mf-02-start-and-profile`
  - Folytatás vagy új játék induláskor; név és kép jobb felül, a kezdőképernyőn és a játékban.
  - Kipróbálás: megnyitod a játékot, és a saját kolóniádat látod a „Folytatás” gombon.
- [x] **MF-02b Belépés és háttérmentés** · `mf-02b-sign-in`
  - Belépés meghívóval, a másik eszközön linkkel vagy QR-kóddal; a böngészőben titkosított háttérmentés; átvétel a másik eszközről, ütközésnél a frissebb folytatódik; kijelentkezés, törlés, rövid adatkezelési tájékoztató.
  - Kipróbálás: a laptopon játszol, a tableten ugyanott folytatod.
- [ ] **MF-03 Felhőváltozatok** · `mf-03-cloud-copies`
  - A felhőben megőrzött korábbi állapotok a Mentések oldalon, visszahozhatóan (az ütközésben alulmaradt is); átvételkor az első eszköz még felküldi az utolsó perceit.

## MO – Online szomszédok (az MVP után)

Ismerősök meghívóval összekapcsolják a kolóniájukat, cserélnek, segítenek, és a határvidékért vetélkednek ([ADR-0123](adr/0123-online-szomszedok.md)). A részletek az [ONLINE.md](ONLINE.md) fájlban vannak; az M11 után, az M12 előtt jön.

### 1. hullám – első kiadás: meghívó, felderítés, csere

- [ ] **MO-01 Szerveralap:** `server/`, helyi futtatás, tesztek, CI-telepítés; az ingyenes keret pontos napi határainak ellenőrzése. *Kipróbálás: a játék jelzi, hogy él a kapcsolat.*
- [ ] **MO-02 Becenév, meghívó, kapcsolat:** helyreállító kód, bontás egynapos határidővel, adattörlés. *Két böngésző összekapcsolódik.*
- [ ] **MO-03 Eseménynapló és távol lévő hangyák:** sémaemelés, migráció, `ApplyOnlineEvent`, visszaállítás-teszt.
- [ ] **MO-04 Felderítés és látogatás:** adatok elévüléssel, a szomszéd felszíne felülről.
- [ ] **MO-05 Cserekérések és szállítás:** kérés, teljesítés, természeti hatás, kész üzenetek.
- [ ] **MO-06 Jelenlét és azonnali hírek.** → *kiadás néhány ismerősnek*

### 2. hullám – határvidék

- [ ] **MO-07 Foltok és határőrség:** élelem, ritka anyag, tetűtelep, elalvó határ; gyerekmódban békés határ.
- [ ] **MO-08 Támadás:** csataszabály, esély, előjel, napi korlát, védettség, jelentés.
- [ ] **MO-09 3D visszajátszás és közös határnézet.**
- [ ] **MO-10 Védelmi fejlesztések, bélyegzők és zászló.**

### 3. hullám – együtt

- [ ] **MO-11 Vendégosztag.**
- [ ] **MO-12 Közös gyűjtés, óriási zsákmány és heti verseny.**
- [ ] **MO-13 Közös építmény és közös védelem a vad kolónia ellen.**
- [ ] **MO-14 Böngészőértesítés és kiegyensúlyozás.**

## Az MVP után

Ezeket akkor bontjuk egy ülésnyi lépésekre, amikor sorra kerülnek.

- **M12 Több veszély:** a fátyolka és védekezési fejlesztések (a katica, a hangyaleső, a madár és a veszélytelen látogatók az MV-be kerültek, [ADR-0167](adr/0167-eleven-erdo.md)). Két ritka esemény [ADR-0074](adr/0074-hangyaev-evszakok-elore-es-az-elemzes-iranyai.md): a Lasius umbratus élősködő királynője nyár végén (normál és valósághű módban; gyerekmódban a dolgozók kikísérik), és tavasszal kövezetihangya-határháború (Tetramorium) a kert szélén, ahol a létszám dönt egy sáv területről (gyerekmódban nincs). A pók, a vadászat és az őrség az MS-ben már elkészül ([ADR-0060](adr/0060-strategiai-irany-a-kert-mint-ellenfel.md)); saját fészekkel rendelkező rivális kolónia nem készül.
- **M13 Teljes hangya-mód:** az M9-re építve dajkálás, takarítás és fiókák költöztetése hangyaként, kattintásos irányítás a kisebbeknek.
- **M14 Ásás és beomlás:** játékos-ásás, a `StabilityRule` élesítése, figyelmeztetés, omladék, visszaépítés.
- **M15 Bővítés:** a kolónia nyomai az erdőben ([ADR-0121](adr/0121-kolonia-szabalyok-okok-nyomok-es-orokolt-jelleg.md)): a kint elhagyott magokból tavasszal növény kel (forrást a lépés elején keresünk hozzá), a sokat használt út kitaposódik, a túlvadászott részen egy ideig kevesebb a rovar; az utódláshoz örökölt jelleg, előnnyel és árral (például a merész kolónia messzebb jár, de több hangyát veszít); a fejlesztési ágak további fejlesztései, további kertrészek, az utódlás a nászrepülés után (új kolónia egy leánykirálynővel, családfa; [ADR-0040](adr/0040-kronika-kiralyno-statisztika-vadaszat-es-kertreszek.md)), kinézet, teljes évszakos átalakulás, lexikon és „Tudtad?” kártyák (a megfigyelések érdekességeire építve). Az örökség tudást és kinézetet visz át, erőt nem; a valósághű lezáró oldal egy repült kolóniánál leánykirálynővel folytatást kínál [ADR-0074](adr/0074-hangyaev-evszakok-elore-es-az-elemzes-iranyai.md). A lexikonba mítoszok és tények lapok kerülnek, eseményekhez kötve, és egy „Detektívmunka” lap a királynő vitatott, 28¾ éves rekordjáról. Új fajok: Messor (magtár), Camponotus, Formica rufa (napozó hőmag, Pandora formicae gomba) és Myrmica (a nagy hangyaboglárka hernyója).
- **M16 Csiszolás:** utóeffektek, realisztikusabb látvány, játékvezérlő, felolvasás, felhős mentés, kiadás a viklab.hu alatt, ezres kolónia háttérszimulációval.
