# ADR-0073: A bejárat lezárása és a befolyó esővíz

- **Állapot:** Elfogadva (MS-07)
- **Dátum:** 2026-12-17

## Kontextus

Az [ADR-0060](0060-strategiai-irany-a-kert-mint-ellenfel.md) riadói közül a „Mindenki haza” az MS-11-ben elkészült ([ADR-0067](0067-portyazo-pok-es-riado.md)). Ebben a lépésben a bejárat lezárása következik. Ehhez kell valami, ami ellen véd. Eddig az eső csak a talajon át nedvesítette a fészket, a pók pedig a bejárat közelében senkit nem bántott.

A tulajdonos döntései (2026-12-16):

- a lezárás az **esővíz** ellen véd, ami a nyitott bejáraton befolyik, és a **pók** ellen, ami a nyitott, őrizetlen bejáratnál lesben áll;
- lezárás előtt **mindenkit hazahívnak, és megvárják** az utolsót is, csak utána tömik be a lyukat;
- **a játékos nyitja ki**, de eső után egy kerti órával magától kinyílik. Erre jön majd egy fejlesztés, ami eső vagy veszély idején magától zár és nyit;
- a fiókák mentése **a legmélyebb fiókakamrába** megy.

A lépést kettébontottam. **MS-07:** a befolyó víz, a pók a bejáratnál és a lezárás. **MS-07b:** a fiókák mentése és az önműködő fejlesztés.

## Döntés

- **Parancs:** `SealEntrance { sealed }`. Ez az M4-03 parancsa, ide előrehozva.
- **Állapot** (`EntranceSeal`) négy fázissal: `open` → `closing` → `sealed` → `opening` → `open`.
  - `closing`: mindenki hazamegy, kint senki nem kezd új munkát (`DirectiveLens.stayIn`). Ha mindenki bent van, de legfeljebb 10 kerti perc múlva, 3 perc alatt betömik a lyukat. Aki addig sem ért haza, kint marad.
  - `sealed`: senki nem megy ki, a felszíni munka áll. Ez a lezárás ára.
  - `opening`: 2 perc alatt kiássák. Ha a játékos a tömés közben gondolja meg magát, a lyuk rögtön nyitva van.
  - A lezárt bejárat az utolsó eső vége után egy kerti órával magától kinyílik (`autoOpenAt`). Ha nem esett, a lezárás után egy órával. Amíg esik, nem nyílik.
- **Befolyó víz** (`MoistureRules`). Amíg esik és a bejárat nincs lezárva, a szájától 36 voxelnyi mélységig a járat és a sekély kamrák gyorsan átáznak: `1 − (1 − v)·e^(−1,6·óra)`.
- **Átázott kamra.** 0,74-es nedvesség fölött:
  - a fióka nem fejlődik (`BroodDevelopment`);
  - a fióka megfullad (`Waterlogging`). A felezési idő 1,5 biológiai nap, szorozva a mód halálozási szorzójával, így gyerekmódban senki nem hal meg. A legrégebbi fiókák fulladnak meg először; a töredék a `hardship.drowned`-ban gyűlik, ezért a szabály lépésméret-független.
  - A küszöb úgy van megválasztva, hogy lezárt bejárattal az eső a talajon át csak kb. 0,66-ig nedvesít, tehát a küszöböt csak a befolyó víz éri el.
- **A pók a bejáratnál** (`LoneAnts`). Eddig a bejárat 45 mm-es körében senkit nem kapott el. Most a nyitott, őrizetlen bejáratnál bárkit elkaphat, és a társaság sem véd. Lezárt bejáratnál vagy erős bejárati őrségnél (MS-10) nem.
- **Távolléti pár:** ugyanaz a rendszer. Hosszú lépésnél a tömés a lezárás kezdetétől számít. Az automatikus nyitás a valós időjárás-történetből jön, ezért távollétben is kinyílik.
- **Mentés:** 39-es séma. Új mező a `directives.seal` (fázis, kezdet, tömés kezdete) és a `hardship.drowned`. Az állapot-hashbe csak akkor kerül, ha a bejárat nincs nyitva.
- **Felület:**
  - „Bejárat lezárása” / „Bejárat kinyitása” gomb (L) a jobb oldali panelen, a fázissal, a hátralévő percekkel és a tömés arányával;
  - figyelmeztető kártya, amíg víz folyik be;
  - hír a lezárásról, a nyitásról és a megfulladt fiókákról.
  - A kertben és a fészekszeletben földdugó tölti ki a lyukat, a tömés arányában.

**Saját döntéseim**, amikről a tulajdonost nem kérdeztük:

- a 10, 3 és 2 perc;
- a 36 voxeles mélység;
- a 0,74-es küszöb és a 1,5 napos felezési idő;
- hogy a lezárásnak nincs talajköltsége a kupacból (a dugó földje a lyuk falából jön);
- hogy egy kézi nyitás után a bejárat magától nem zárul be újra.

## Forrás

- *Diacamma indicum*: monszunban a fészkek 41,9%-ánál földhalom vette körül a bejáratot, jóval többnél, mint előtte és utána; ezek egy részét zápor után építették ([Response to nest flooding during monsoon, 2015](https://www.iiserkol.ac.in/~antlab/publications/Response%20to%20nest%20flooding%20during%20monsoon%202015.pdf)).
- Egy árterületi hangyaközösségben több, távoli rokonságú faj is földgátat épít a bejárat köré. Kísérleti elárasztással kimutatták, hogy a gát elég ahhoz, hogy a víz ne jusson a fészek föld alatti részébe ([Convergent evolution of levee building behavior…](https://repository.si.edu/items/ffbff000-a20e-4ba7-ba0f-48b191c000bf)).
- A *Lasius niger* egy árvíz után is ugyanannyi helyen fészkelt egy európai gyepen, mint előtte ([Hertzog és mtsai 2016](https://lss.ls.tum.de/fileadmin/w00bds/toek/05_Publikationen/PDF_Mittarbeiter/PDF_Lionel_Hertzog/2016-02LH.PDF)).

**Egyszerűsítések:**

- A *Lasius niger*-ről nem találtam olyan mérést, amely szerint eső előtt betömné a bejáratát. Más fajok földdel védekeznek a víz ellen, de azt sem tudjuk, hogy a hangyák előre felkészülnek-e az esőre. A lezárás a játékos döntése, nem utánzott viselkedés.
- A befolyás sebessége, a mélysége és a fulladás felezési ideje becslés, nem mért érték.
- Egy hosszú távolléti lépés a lezárás mostani állapotával számol a teljes lépésre: ha a lépés közben nyílik ki, a víz attól még nem folyik be a lépés hátralévő részében. A hiba legfeljebb egy lépésnyi.

## Mérés

Lásd a PR-t: `pnpm balance` és `pnpm calibrate` az új szabályokkal (az eső most a sekély fiókakamrát is eláztathatja, a pók pedig a bejáratnál is vadászik).

## Következmények

- Az eső most valódi veszély a sekély fiókakamrára. Megéri lezárni a bejáratot, vagy mélyebbre ásni a kamrát (M3-02).
- A lezárás ára a kieső felszíni munka; egy hosszú zápornál ez órákat jelent.
- Az MS-07b erre épít: a fiókák mentése a legmélyebb kamrába, és egy fejlesztés, ami eső vagy veszély idején magától zár és nyit. Az M4 telelése ugyanezt a parancsot használja.
