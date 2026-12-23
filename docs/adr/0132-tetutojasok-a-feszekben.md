# ADR-0132: Tetűtojások a fészekben

- **Állapot:** Javaslat (a számokat Claude javasolta, a tulajdonos még nem nézte át)
- **Dátum:** 2026-12-23

## Kontextus

Az M4-02b óta a tetűtojások a növényen telelnek. A *Lasius niger* a tojásokat a fészkébe viszi, és tavasszal kihordja (M10-01).

## Döntés

- Ősszel és télen a fejők egy útra egy tojást visznek be a telelőkamrába (annak híján a fiókakamrába). Tavasztól induláskor egyet visznek vissza, és a kikelt tetű a növényre kerül.
- A behordott tojások 75%-a él meg, a kint maradtaké továbbra is 50% (becslés).
- A tojás a letételkor mozdul; élőben és távollétben ugyanaz az `AphidEggMove` végzi.
- A „Téli tetűbölcső” fejlesztés már csak a behordott tojások arányát javítja (×1,5, legfeljebb 100%).
- Mentés: 61-es séma, a telepeknél `stored`.

## Következmények

- A nyári napforduló előtt a kint maradt tojások a régi szabály szerint kelnek ki, a fészekben lévőkért a fejőknek kell menniük.
- A tojásoknak nincs külön rajza a fészekben; a növény lapja mutatja a számukat.
