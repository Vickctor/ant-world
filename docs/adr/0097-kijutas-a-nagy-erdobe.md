# ADR-0097: Kijutás a nagy erdőbe durva ráccsal, az M7-02c2 kettévágva

- **Állapot:** Elfogadva
- **Dátum:** 2026-12-19

## Kontextus

Az [ADR-0096](0096-a-20-meteres-erdo-a-jatekban.md) szerint az M7-02c2-ben jutnak ki a hangyák a 20 m-es erdőbe. Ehhez a lépéshez tartoznak még a régiók, a tömör mentés, az élelem a bejárt rész körül és a hatótáv a létszám szerint. Egy PR-nek ez túl sok, ezért a tulajdonos jóváhagyásával (2026-12-19) a lépés kettévált.

## Döntés

**M7-02c2a – Kijutás (ez a lépés):**

- **Durva rács:** a 20 m-es erdő 10 cm-es rácsa (`CoarseForestNav`) egy újabb navigációs régió, a növények régiói után. A középső 2 m-et kihagyja, mert azt a meglévő 5 mm-es rács járja. A fák, rönkök, bokrok és kövek elzárják a cellákat.
- **Kijáratok:** a 2 m-es erdő mind a négy oldalán három kijárat köti össze a két rácsot. A `Pathfinder` egy régiópárhoz több portált is tarthat. A hangya azt választja (`portalToward`), amelyik a célpontjához a legközelebb esik; ha a célja a fészekben van, akkor a bejárathoz legközelebbit.
- **Felderítők:**
  - a járőrpontjaik negyede (`farShare`) a hatótávon belül bárhová eshet, a közelebbi pontok gyakrabban;
  - a többi a fészek körüli gyűrűn marad, ahol az élelem nagy része előkerül;
  - a hatótáv 10 dolgozónál kb. 1,5 m, és 300 dolgozóig arányosan nő kb. 5 m-ig;
  - a Messzebb felderítés két szintje +0,5 m-t, illetve +1 m-t ad hozzá;
  - ez becslés, mert a vöröshangya-felderítők méterekre járnak.
- **Bejárt régiók (`ForestRegions`):** a látás jegyzi fel, melyik 50 cm-es régióban járt hangya a 2 m-es erdőn túl.
  - A mentésben régiónként egy bit, hexában (400 karakter). A 49-es séma ezt a `world.sight.far` mezőben tárolja.
  - A középső 2 m mindig ismert. A régi mentéseknél a nagy erdő többi része felfedezetlen (migráció: `far: ''`).
- **Az ant card** a nagy erdőben járó hangyáról is azt írja, hogy a földön jár.

**M7-02c2b – Élet a bejárt részen (következő lépés):**

- élelem és rovarok a bejárt rész körül, kb. 1 m-es sávban;
- felfedezés távollétben is;
- a finom, 5 mm-es rács betöltése a hangyák körül, és elengedése 5 kerti perccel az utolsó hangya után.

## Következmények

- A régió-azonosító a növények után következik. Ha egyszer új növény kerül az erdőbe, a mentett hangyák régióit migrálni kell.
- A durva rácson a hangya átléphet egy kis kövön vagy egy rönk végén. A 2 m-es erdő szélén a kijáratnál kb. 6 cm-t ugrik. A finom régiók (c2b) ezt simítják el.
- A felderítők most a növények mellett is elhaladnak, ezért egy hírvivő felderítő akkor is felmászhat a levéltetvekhez, ha a munkamegosztásban nincs fejés.
- A bejárt régiókat a nézet még nem mutatja. A szintek a c3-ban jönnek.
- A távolléti labor egyelőre nem fedez fel régiót; ezt a c2b pótolja. Addig a bejárt régiókat egyetlen szabály sem olvassa.
