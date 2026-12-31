# ADR-0176: Nagy állatok: varangy, gyík, sün és mókus

- **Állapot:** Elfogadva
- **Dátum:** 2026-12-31

## Kontextus

Az MV-05 ([ADR-0167](0167-eleven-erdo.md)) négy nagy állatot hoz: kettő hangyát eszik, kettő csak átmegy a tisztáson. Mindegyik a hangyáknál százszor nagyobb, ezért közelről is jól kell kinéznie, de ritkán van jelen.

## Döntés

- **A varangy és a gyík lesben álló** ([ADR-0175](0175-hangyaleso-es-katica.md)): új `AmbushKind`, közös szokással (`SitterHabit`).
  - Varangy: enyhe, nyirkos estén ül a hangyák útja mellé, 35–60 kerti percre. 9 cm-re ér el a nyelve, normál módban legfeljebb 8 hangyát eszik.
  - Gyík: napos délelőtt fekszik egy kőre. Legfeljebb 2 hangyát kap el, mert a homoki gyík a mérések szerint inkább kerüli a hangyát (Crovetto és Salvidio 2013).
  - Mindkettő türelmi idővel kezd (2,5 és 2 kerti perc): addig nem csap, a képernyő szélén jelölés mutatja. Elűzni egyiket sem lehet.
  - Védekezés: ha elkerülő jelölés van rajtuk, csak azt a hangyát kapják el, amelyik bemegy a jelölésbe, bár a nyelvük messzebb érne. A fedett ösvény teteje alatt járót nem látják.
- **A sün és a mókus átmegy** (`domain/roam`): a látogatás előre megírt cselekvések sora, mint a vörösbegyé. A közelükben a hangyák hazaszaladnak, senki nem hal meg. A sün a felforgatott helyeken rovart, a mókus makkot hagyhat.
- **Távollétben** a látogatások ugyanazokra az időrésekre esnek, a hangyák ijedelme nélkül. Amíg a kolónia pihen (a távollét felső határán túl), sem a lesben állók, sem a madarak nem visznek el hangyát.
- **79-es séma:** a varangy és a gyík következő ideje, valamint a `roam` állapot. A régi mentés hangyát nem veszít.
- **A testek kódból rajzoltak**, csontvázzal (`view3d/animal`), ahogy a vörösbegy ([ADR-0170](0170-kismadar-a-tisztason.md)): egy állat egy rajzolási hívás, 14–30 ezer háromszög, és csak akkor készül el, amikor az első ilyen állat megjön.
- **Egy jelölés, egy fűhajlás:** a képernyő szélén és a fűben egyszerre egy állaté az elsőbbség: előbb a veszélyesé.

## Következmények

- A gyík kövei a tisztás négy nagyobb köve. Ha a kövek változnak, a `LIZARD_STONES` határait is nézni kell.
- Ha varangy és sün egyszerre van jelen, a fű csak az egyik alatt hajlik meg.
- A gyakoriságok és a felső korlátok a játék döntései, nem mért adatok.

## Elvetett lehetőségek

- **Blenderben készült modellek:** négy új csontváz és animáció letöltendő fájlként; a kódból rajzolt test kisebb, és a mozgása a szimuláció idejéből számolható.
- **Osztag a varangy ellen:** egy varangyot néhány tucat hangya nem űz el; a döntés itt a kikerülés és a várakozás.
