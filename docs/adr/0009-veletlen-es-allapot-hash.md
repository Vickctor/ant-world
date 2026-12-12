# ADR-0009: Seedelt véletlen és állapot-hash

- **Állapot:** Elfogadva
- **Dátum:** 2026-12-12

## Kontextus

A modell determinisztikus (ADR-0001). Ugyanaz a seed, ugyanazok a fali időbélyegek és ugyanazok a parancsok mindig ugyanahhoz az állapothoz kell, hogy vezessenek. Erre épül:

- a forgatókönyvtesztek ismételhetősége;
- a mentés–betöltés helyessége (a véletlenszám-folyamok állapota is mentésre kerül);
- később a parancsnaplók visszajátszása.

Ehhez kell egy véletlenszám-generátor, amelynek az állapota menthető, és egy olcsó módszer, amivel két futás állapota összehasonlítható.

## Döntés

- **Generátor:** xoshiro128** (Blackman–Vigna), 128 bites állapottal. Az állapot négy 32 bites egész szám, ezért JSON-ban is menthető. A 32 bites seedet egy SplitMix-szerű keverés bontja ki teljes állapottá. Csak 32 bites egész műveleteket használ (`Math.imul`), `BigInt` nélkül.
- **Elnevezett folyamok:** minden rendszer saját folyamot kap (`npc`, `mortality`, `names`…), amely a játék seedjéből és a folyam nevéből származik (`fork(label)`). A folyam nem függ attól, mennyi számot húztak előtte a többiek. Így egy új véletlen húzás az egyik rendszerben nem keveri át a többi rendszer véletlenjét.
- **Állapot-hash:** 32 bites FNV-1a az állapot részein, a végén MurmurHash3-keveréssel. A számok a pontos IEEE-754 bitjeikkel kerülnek bele, így az utolsó bitnyi lebegőpontos eltérés is látszik. Minden állapotot hordozó rész maga adja hozzá a sajátját (`Hashable.hashInto`), rögzített sorrendben.
- Az algoritmusokat referenciaértékes és snapshot-tesztek rögzítik.

## Következmények

- Bármelyik algoritmus megváltoztatása a mentésformátum megváltoztatása. Ugyanabból a seedből más játék lenne, ezért csak új mentésverzióval és migrációval lehet.
- Az új modellrészeknek `hashInto`-t kell adniuk, és be kell kerülniük a `Simulation.stateHash` sorrendjébe. Ha valamelyik kimarad, a determinizmus-teszt nem veszi észre az eltérését.
- A 32 bites hash ütközése elvileg előfordulhat. Teszteléshez elég, biztonsági célra nem használjuk.

## Elvetett lehetőségek

- **`Math.random`:** nem seedelhető, nem menthető.
- **Mulberry32 és más 32 bites állapotú generátorok:** kicsi az állapottér és rövid a periódus; sok rendszer és hosszú játék mellett gyorsan ismétlődnének a minták.
- **PCG32 és xoshiro256:** 64 bites szorzás vagy `BigInt` kellene hozzájuk, ami JavaScriptben lassú vagy körülményes.
- **Teljes állapot-összehasonlítás (mély egyenlőség) hash helyett:** drága, és két futás között nehezen naplózható.
