# ADR-0143: Szűkösség és tét: kimerülő gyűjtőterületek, hatodos veszteséghatár, ötnapos plafon

- **Állapot:** Javaslat (a részleteket és a számokat Claude javasolta, a tulajdonos még nem nézte át)
- **Dátum:** 2026-12-24

## Kontextus

Az MJ-01 ([ADR-0123](0123-jatekosabb-kolonia.md)) szerint a kolónia ne magától menjen. A mérés előtte: normál módban, játékos nélkül 14–22 nap alatt elérte a 300 hangyát, csaknem tele készletekkel.

## Döntés

- A 20 m-es erdő 19 × 19 egyméteres **gyűjtőterületre** oszlik (`ForageGrounds`), a fészek a középsőn áll. Minden területnek saját, seedelt termékenysége van (0,6–1,4), a fészek körülié 1.
- Amit a hangyák elvisznek, az fárasztja a területet (400 mg cukor vagy 40 mg fehérje meríti ki); 4 naponta a fáradtság fele elmúlik. A szétszórt élelem a terület gazdagságának arányában jön.
- A játékos a gyűjtőket egy ismert területre küldi (`ChooseGrounds`). Ott saját élelem terem, és a gyűjtők meg a felderítők úgy járnak oda, mint egy „Gyűjtsetek itt” jelöléshez. Alaphelyzetben a fészek körül maradnak.
- **Módonként:** gyerekmódban a föld nem fárad, és ugyanannyi szétszórt élelem van, mint eddig. Normálban és realisztikusban a szétszórt élelem a tizede, a realisztikus föld 1,25-ször gyorsabban fárad.
- **Veszteséghatár:** gyerek- és normál módban egy távollét alatt legfeljebb a dolgozók hatoda vész el, bármi az oka. Az idejüket túlélt, visszatartott dolgozók a játékos visszatérte után nem egyszerre, hanem 40 biológiai nap alatt halnak meg. Realisztikusban nincs határ.
- **Távolléti plafon** normál módban 72 helyett 120 óra, hogy a hanyatlás az 5. napig tartson.
- **Felület:** a „Munka” részleteiben térkép (gazdag, közepes, kimerült); hír, ha a terület kimerült és ismert gazdagabb; a minitérkép is színez.
- **70-es mentésváltozat:** a régi játék kipihent területekkel indul, hangya nem vész el.

## Mérés

40 nap, 3 seed, normál mód: játékos nélkül a csúcs 95–113 hangya, a vége 45–77, a készletek többnyire üresek. Aki naponta egyszer jó területre küldi a gyűjtőket, 145–280 hangyát tart el. Nyári hét normálban, 11/23/37 seed: 107/86/60 hangya a 7. napon.

## Következmények

- A „játékos nélkül legfeljebb 60 hangya” feltételt ez a lépés egyedül nem teljesíti; az MJ-02 petézési korlátja kell hozzá.
- A nyári hét alsó határa normálban 75 → 55, realisztikusban 73 → 45; a próbajátékos reggelente a legjobb ismert területet választja.
