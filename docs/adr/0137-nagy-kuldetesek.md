# ADR-0137: Nagy küldetések

- **Állapot:** Javaslat (a döntéseket és a számokat Claude javasolta, a tulajdonos még nem nézte át)
- **Dátum:** 2026-12-24

## Kontextus

Az M10-07 az alapítástól a nászrepülésig vezető célsort kér a terepnaplóban. A rövid küldetések ([ADR-0068](0068-rovid-kuldetesek-a-terepnaploban.md)) véletlen, ismétlődő feladatok; ez a mellettük futó, egyszeri sor.

## Döntés

- **Tizenegy cél** rögzített sorrendben, egyszerre három nyitva (`content/missions/chainBook.ts`).
- **Teljesülés:** csak a kolónia által őrzött tényekből (bélyegek, elkészült fejlesztések), ezért távollétben és a régi mentéseknél is ugyanaz.
- **Jutalom:** élelem a készletbe, vagy egy fejlesztés feltétele teljesültnek számít (a fa előző ága akkor is kell).
- A nászrepülés záró célja az M6-tal jön.
- Mentés: 66-os séma (`progress.missions.chain`, `chainSeen`).

## Következmények

- Régi kolónia a betöltés után sorra megkapja a már elért célokat és a jutalmukat.
- A rövid küldetések és a megfigyelések változatlanok.
