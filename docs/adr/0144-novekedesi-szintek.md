# ADR-0144: Növekedési szintek: igény és fejlesztési pont a továbblépéshez

- **Állapot:** Javaslat (az igényeket és az árakat Claude javasolta, a tulajdonos még nem nézte át)
- **Dátum:** 2026-12-24

## Kontextus

Az MJ-02 ([ADR-0123](0123-jatekosabb-kolonia.md)) szerint 40, 80, 150 és 220 hangyánál új igény jelenik meg, és amíg nincs megoldva, a királynő keveset petézik.

## Döntés

| Hangya | Igény | Pont |
| --- | --- | --- |
| 40 | 1 fiókakamra, 1 készletkamra | 2 |
| 80 | 2 fiókakamra, 4 őr | 3 |
| 150 | 2 készletkamra, a gyűjtők a fészektől távolabbi területre járnak | 4 |
| 220 | 3 fiókakamra, 8 őr | 5 |

- Az igény a méret (hangyák és fiókák együtt) 80%-ánál jelenik meg, hogy legyen idő rá. A szintet a játékos lépi meg (`GrowUp`).
- A hiányzó szint a petézés új tényezője: a hangyák és fiókák együttes számával a szint méreténél kezd csökkenni, és 10%-kal fölötte nulla. A kolónia így a szint méreténél megáll, a veszteséget pótolja.
- **Régi mentés** (71-es változat): a kolónia szint nélkül indul, de megkapja a mostani méretét (hangya és fióka) mint alsó határt. Egy hangya sem vész el, csak a további növekedés áll meg.
- Gyerekmódban nincsenek szintek.
- Hulladékkamra-igény nincs, mert ilyen kamra nincs a játékban; helyette fiókakamra és őrség kell.
- A debug panel „Minden szint” gombja minden szintet megad.

## Mérés

40–48 nap, 11/23/37 seed, normál mód. Játékos nélkül a legnagyobb létszám 42, 41 és 42 (a feltétel: legfeljebb 60). Napi egy rövid látogatással 80 hangya kb. 8, 200 kb. 20–24 nap alatt van meg; a legnagyobb létszám 292, 232 és 300.

## Következmények

- A 300-at 4–6 hét alatt csak a legjobb seed érte el; a próbajátékos nem küldetésezik és nem fejleszt.
- A nyári hét tesztje a szintek nélkül fut, mert az élelmet méri.
