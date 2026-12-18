# ADR-0089: A nagy erdő a modellben

- **Állapot:** Elfogadva
- **Dátum:** 2026-12-18

## Kontextus

Az ADR-0088 a régi, 50 × 50 cm-es kertfoltot egy 2 × 2 m-es vegyes erdő közepére tette, tisztásnak. Az M7-01 mérése szerint a teljes erdő egyben nem fér a keretbe: a távolságmező felépítése 400 × 400 cellán 5–6 ms (a keret 0,33 ms), a 4×-esen lassított CPU képkockaideje 6,6–7,8 ms (a keret 6 ms). A tulajdonos 2026-12-18-i döntései:

- a felfedezetlen erdő sötét sziluett;
- a tartalom a mérőjelenet erdeje, és mindenkinek ugyanaz;
- élelem és rovar az egész erdőben;
- a felületen mindenhol „erdő”;
- a rovarok „teljes random helyekről jöjjenek, … ne mindenki központosítva a boly felé menjen”.

Egy kolléga már élesben játszik, ezért egyetlen meglévő kolónia sem veszhet el.

A lépés túl nagy egy PR-nek, ezért kettévált: az M7-02a a modellt és a mentést hozza, az M7-02b a csempéket, a sziluetteket és az átnevezést. Az [ADR-0090](0090-harmat-fejlesztesi-fa-es-20-meteres-erdo.md) óta a második fél az M7-02c: a 20 × 20 m-es erdő régiókkal és részletességi szintekkel, előtte mérés (M7-02b).

## Döntés

- **Az erdő a modellben él.** A `FOREST` tervrajz (`src/content/blueprints/forest.ts`) a régi folt 2 m-re nőtt változata, egy `forest` résszel:
  - a tisztás hullámos körvonala;
  - az erdő talajának borítása;
  - a két nagy törzs;
  - négyzetméterenkénti darabszámok;
  - egy seed.
- **Rögzített elrendezés.** A `ForestLayout` ebből a seedből rakja ki a csemetéket, bokrokat, rönköket, köveket és az aljnövényzetet. Minden játékban ugyanaz az erdő áll, és nem kell menteni.
- **Akadályok és rajz.** A törzsek, csemeték, bokrok, kövek és rönkök körei akadályok a hangyáknak. A nézet ugyanabból az elrendezésből rajzol, minden dolgot a saját seedjével.
- **Lusta távolságmező.** A `DistanceField` csak addig terjed, ameddig a hangyák kérdezik. Az értékei pontosan a teljes építéséi, ezt teszt őrzi.
- **Migráció (v46 → v47).** A régi folt a nagy rács közepére kerül:
  - minden felszíni cella 150 cellával tolódik: a hangyáké, a céljaiké, a rovaroké és a tetemeké;
  - a kupac megemelt mintái a 401 × 401-es magasságrácsra kerülnek;
  - a bejárt 20 mm-es négyzetek fél négyzettel elcsúsznak, ezért minden új négyzet a fedett régiek legkésőbbi idejét kapja; ami felfedezett volt, az marad;
  - a nedvesség újraindul, ahogy eddig is egy más elrendezésű rácson.
  
  A v47-es golden save a v46-osból készült, ezzel a migrációval.
- **Élelem.** A tisztás húzása változatlan: ugyanazok a darabok jönnek, mint eddig. Az erdő saját húzást kap (`forestChance`, saját só, a rés második azonosítója), egy darabot résenként a tisztáséval azonos eséllyel. Az erdő talaja avar és moha, ezért ott a „gyep” nem zárja ki az élelmet.
- **Rovarok.** A zsákmányállatok a talaj bármely pontján felbukkannak, csak a kupachoz 12 cm-nél közelebb nem, és bárhol el is tűnnek. Össze-vissza kóborolnak, csak a talaj szélénél fordulnak vissza. A debug panel rovarai a régi folt szélén, a bejárattól 18–21,5 cm-re bukkannak fel és tűnnek el, ahol régen besétáltak: a kezdő kamera látja őket, és nem a bejárat körüli hangyák közé érkeznek.
- **A pók.** Vadászként lazán a hangyák bejárata felé sodródik (`driftRad`): egy lépésnél a bejárat iránya körül ±1,3 radiánon belül indul. Különben ritkán találkozna hangyával a 2 × 2 m-en, és a napi pók fenyegetése eltűnne. A többi rovar nem sodródik.
- **A felderítők** járőrútja egyelőre a régi (a bejárattól 23 cm-ig). Kipróbáltam, hogy kiérjenek az erdőbe (60 cm-ig, majd 6 vagy 3 külön erdei útponttal). Mindhárom változat elrontotta a közeli élelem megtalálását és több időzítésre érzékeny forgatókönyvet. Az erdei felderítés ezért az M7-02c-be kerül, a felfedezéssel és a sziluettekkel együtt. Addig az erdő élelmét a távolléti keresés és az arra járó hangyák találják meg.
- **Egy felderítés előtti régi mentés** (36-os séma előtti) a betöltéskor csak a régi foltot kapja felfedezettnek, nem az egész erdőt.
- **Nézet.** Három dolog a régi folthoz igazodik, így a tisztás olyan marad, mint volt: a fű csak a tisztáson nő, a hullámos szélén túl elfogy; az árnyéktérkép a régi folt méretére szól; az eső a tisztás fölött esik. A kamera a fél oldal 2,4-szereséig húzható ki, vagyis 2,4 m-ig.
- **A kupac rajza.** A kupac változásakor csak a megváltozott minták sávja íródik újra és megy fel a GPU-ra. Az egész 401 × 401-es talajháló újraépítése 20×-on 43 fps-re vitte le a képkockát; így 60 fps marad.

## Következmények

- Mérés (`pnpm test:perf gameSpeed`, 300 hangya): 1×, 5× és 20× mind 60 fps, a 4×-esen lassított CPU-val is. 20×-on a kert 20,0–20,1×-es tempóval megy, a szimuláció 1,1 ms, lassítva 2,3 ms.
- A régi mentések betöltenek. A kolónia a tisztáson van, a felfedezett része megmarad.
- A távolléti pótlás (72 óra, 300 dolgozó) kb. 92 ms-ról kb. 130 ms-ra nőtt (a keret 150 ms). A nedvesség és a látás 16-szor annyi cellán fut. A nedvességnél a cellák szorzói időjárásonként előre kiszámolva várnak, ez az eredményt bitre ugyanúgy hagyja. A látás felfedezett négyzetei lépésenként egy `exp`-et kérnek; ezek ritkítása az M7-02c régióival jöhet.
- Az élelem és a rovarok kiszámíthatósága megmarad: a fali idő résein seedelt húzások, élőben és távollétben ugyanaz történik.
- A rovarok testtartásából −0 kerülhetett a mentésbe, és a fájl (JSON) ezt 0-ként adta vissza, így az ellenőrzőösszeg nem egyezett. Ez régi hiba volt, a véletlen helyek hozták elő. A testtartás mentéskor 0-t ír a −0 helyére.
- Hátra van (az ADR-0090 óta az M7-02c-ben):
  - a talaj, a díszek és a fű régiónként;
  - a felfedezetlen erdő sötét sziluettje;
  - az erdő mostantól minden díszével egyben rajzolódik, és a hadiköd fátyla nem takarja;
  - a „kert” → „erdő” átnevezés;
  - a bemutató hír.

## Elvetett lehetőségek

- **A pók is teljesen véletlenül kóborol.** Ez valószerűbb, de a 16-szoros területen napokig nem találna hangyát, és a pók elveszítené a szerepét.
- **Egyetlen húzás az egész erdőre.** A tisztás élelme 16-od részére ritkulna, és a kolónia éhezne. A nyári hét mérése ezt mutatta: 66 dolgozó 90 helyett, és 11 üres fehérjeállás a 4 megengedett helyett.
- **Új seed a migrációban.** Más erdő jutna a régi mentéseknek, mint az újaknak. Az elrendezés helyette a tervrajzban rögzített.
