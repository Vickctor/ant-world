# ADR-0142: Látható okok: egy mondat a hangyakártyán és a munkamegosztásnál

- **Állapot:** Javaslat (a döntéseket és a szövegeket Claude javasolta, a tulajdonos még nem nézte át)
- **Dátum:** 2026-12-24

## Kontextus

Az M10-12 ([ADR-0121](0121-kolonia-szabalyok-okok-nyomok-es-orokolt-jelleg.md)) azt kéri, hogy a játék megmondja, miért azt csinálja egy hangya.

## Döntés

- A lekérdezés ugyanabból az állapotból adja az okot, amelyből a munka dönt: a bent tartó parancs vagy időjárás (`Shelter.cause`, `DirectiveLens.stayInCause`), a működő szabály, a döntéscetli, a sürgős segítség, a fogytán lévő készlet, végül a játékos beosztása.
- A modell és az alkalmazás kódot és számokat ad, a mondat a `huReasons.ts`-ben van.
- A kártyán egy sor; a munkamegosztás sorai a buboréksúgóban, a „Munka” részleteiben a beosztástól eltérő okok látszanak.
- A hangyánkénti döntéstörténetet nem jegyezzük meg: a szabály küldte hangyák nincsenek egyenként megjelölve, ezért a mondat a munkára vonatkozik.
- Nincs mentésváltozás.

## Következmények

- A tick és a képkocka útján nincs új allokáció; az okokat csak a lekérdezés állítja elő.
