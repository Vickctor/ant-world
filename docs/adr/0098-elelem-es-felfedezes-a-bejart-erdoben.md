# ADR-0098: Élelem a bejárt erdő körül, felfedezés távollétben, az M7-02c2b kettévágva

- **Állapot:** Elfogadva
- **Dátum:** 2026-12-19

## Kontextus

Az [ADR-0097](0097-kijutas-a-nagy-erdobe.md) után a felderítők kijárnak a 20 m-es erdőbe, és a játék megjegyzi a bejárt 50 cm-es régiókat. A bejárt régiókat viszont még egy szabály sem olvassa. A c2b-be négy dolog tartozott: élelem, rovarok, felfedezés távollétben és a finom rács betöltése. A rovarokhoz a vadászatot és a rovarok mozgását is ki kell vinni a durva rácsra, a finom rácshoz pedig régiók betöltése kell. Ez egy PR-nek sok, ezért a lépés kettévált (2026-12-19).

## Döntés

**M7-02c2b – Élelem és felfedezés (ez a lépés):**

- **Élelem a sávban (`FarFoodBand`):**
  - a nagy erdőben a bejárt régiók körül, legfeljebb kb. 1 m-re tőlük esik élelem, szabad durva cellára, a 2 m-es erdőn kívül;
  - minden időrés saját seedelt húzást kap (`FoodSpawner.drawFar`, a rés 3-as azonosítója), így a tisztás és a 2 m-es erdő élelme nem változik;
  - amíg nincs bejárt régió, nem esik semmi; 24 bejárt régiónál (6 m²) a tisztás esélyének kétszerese, előtte arányosan kevesebb;
  - eső alatt itt sem esik élelem.
- **Felderítők és hordók a durva rácson:**
  - a felderítő a nagy erdőben is körülnéz, és ha élelmet lát, ugyanúgy hírt visz;
  - a hordó a durva rácson megy az élelemhez, és a kijáratokon át viszi haza.
- **Távollétben:**
  - **Felfedezés (`AwayExploring`):** a hatótávon belüli minden felfedezetlen régió gyűjti a felderítők keresését (idő × √felderítők), mint az élelem az `AwayDiscovery`-ben. Ha eléri a saját szükségletét, ismert lesz. A szükséglet a bejárattól mért távolság szerinti átlag, szorozva a régió indexéből húzott szerencsével.
    - A közeli régiók jönnek előbb.
    - Tíz felderítő egy régiót a 2 m-es erdő mellett kb. fél óra alatt ismer meg, negyven felderítő egy 5 m-re lévőt pár óra alatt.
  - **Élelem:** a nagy erdő élelmét a felderítők a saját, szelídebb görbéjük szerint találják meg: tíz felderítő egy 3 m-re lévő darabot kb. tíz perc alatt.
  - **Visszaültetés:** a visszatéréskor a távoli élelemért induló hordók a durva rácsra kerülnek.

**M7-02c2c – Rovarok és finom rács (következő lépés):**

- rovarok a bejárt rész körül, vadászat a nagy erdőben;
- a finom, 5 mm-es rács betöltése a hangyák körül, és elengedése 5 kerti perccel az utolsó hangya után;
- a kis ugrás eltüntetése a kijáratnál.

## Következmények

- A mentés sémája nem változik: a távoli élelem a meglévő `food` listában van, a bejárt régiók a 49-es séma mezőjében.
- Ha a bejárt rész egy hosszú lépés alatt nő, az ott eső élelem a lépés végi állapotot látja. Élőben és távollétben ezért kicsit más helyre eshet. A tisztás és a 2 m-es erdő élelme továbbra is független attól, mi történt előtte.
- A durva rácson a hordó egyenesen lép az élelemhez az utolsó cellán belül. Ezt a c2c finom rácsa simítja el.
- A felfedezés és a távoli élelem számai becslések. A `pnpm calibrate` és a `pnpm balance` a mérföldkő végén fut.
